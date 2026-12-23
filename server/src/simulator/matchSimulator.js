import { isDatabaseReady } from '../config/database.js';
import { Innings } from '../models/Innings.js';
import { Match } from '../models/Match.js';
import { queueAiCommentaryForBall } from '../services/aiCommentaryService.js';
import { persistDeliveryTransaction } from '../services/ballService.js';
import {
  processPredictionLifecycleAfterDelivery,
  recoverPendingPredictions,
} from '../services/predictionService.js';
import { calculateChaseMetrics, reconcileMatchScore } from '../services/scoringService.js';
import { ApiError } from '../utils/ApiError.js';
import { broadcastDeliveryEvents, broadcastMatchControlStatus, broadcastPulseIqUpdate } from '../websocket/wsHub.js';
import { buildPulseIqSnapshot } from '../services/pulseIqService.js';
import {
  applyDeliveryToState,
  generateDeliveryOutcome,
  getSquadForTeam,
  resolveInningsTeams,
} from './cricketRules.js';

const activeSimulators = new Map();
const matchLocks = new Map();

function withMatchLock(matchId, task) {
  const prev = matchLocks.get(matchId) || Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  const tracked = next.finally(() => {
    if (matchLocks.get(matchId) === tracked) {
      matchLocks.delete(matchId);
    }
  });
  matchLocks.set(matchId, tracked);
  return tracked;
}

function buildInitialInningsData(match, inningsNumber, targetRuns = null) {
  const { battingTeam, bowlingTeam } = resolveInningsTeams(match, inningsNumber);
  const battingSquad = getSquadForTeam(battingTeam);
  const bowlingSquad = getSquadForTeam(bowlingTeam);
  const initialBowlerIndex = Math.max(0, bowlingSquad.length - 1);

  return {
    matchId: match._id,
    inningsNumber,
    battingTeam,
    bowlingTeam,
    totalRuns: 0,
    battingRuns: 0,
    wickets: 0,
    legalBalls: 0,
    oversDisplay: '0.0',
    runRate: 0,
    targetRuns,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    currentStrikerId: battingSquad[0].id,
    currentStriker: battingSquad[0].name,
    currentNonStrikerId: battingSquad[1].id,
    currentNonStriker: battingSquad[1].name,
    currentBowlerId: bowlingSquad[initialBowlerIndex].id,
    currentBowler: bowlingSquad[initialBowlerIndex].name,
    strikerIndex: 0,
    nonStrikerIndex: 1,
    nextBatterIndex: 2,
    bowlerIndex: initialBowlerIdxOrZero(bowlingSquad),
    status: 'in_progress',
  };
}

function initialBowlerIdxOrZero(bowlingSquad) {
  return Math.max(0, bowlingSquad.length - 1);
}

export async function generateNextDelivery(matchId, forcedOutcome = null) {
  return withMatchLock(matchId, async () => {
    const result = await persistDeliveryTransaction(matchId, async ({ match, sequence, session }) => {
      if (!match.oversLimit) {
        match.oversLimit = match.format === 'ODI' ? 50 : 20;
      }

      if (match.status === 'upcoming') {
        match.status = 'live';
        match.currentInnings = 1;
      }

      const inningsNumber = match.currentInnings || 1;
      let innings = await Innings.findOne({ matchId, inningsNumber }).session(session);

      if (!innings) {
        let targetRuns = null;
        if (inningsNumber === 2) {
          const firstInnings = await Innings.findOne({ matchId, inningsNumber: 1 }).session(session);
          targetRuns = firstInnings ? firstInnings.totalRuns + 1 : 1;
        }
        const created = await Innings.create(
          [buildInitialInningsData(match, inningsNumber, targetRuns)],
          { session }
        );
        innings = created[0];
      }

      if (innings.status === 'not_started') {
        innings.status = 'in_progress';
      }

      const battingSquad = getSquadForTeam(innings.battingTeam);
      const bowlingSquad = getSquadForTeam(innings.bowlingTeam);
      const outcome = forcedOutcome || generateDeliveryOutcome();

      const transition = applyDeliveryToState({
        match,
        innings,
        outcome,
        battingSquad,
        bowlingSquad,
        sequence,
      });

      match.simulationState = {
        ...(match.simulationState?.toObject?.() ?? match.simulationState ?? {}),
        isRunning: transition.matchCompleted ? false : Boolean(activeSimulators.has(matchId)),
        status: transition.matchCompleted
          ? 'stopped'
          : activeSimulators.has(matchId)
            ? 'running'
            : match.simulationState?.status || 'idle',
        lastTickAt: new Date(),
      };

      let createSecondInningsData = null;
      if (transition.transitionToSecondInnings) {
        match.currentInnings = 2;
        createSecondInningsData = buildInitialInningsData(
          match,
          2,
          transition.nextTargetRuns
        );
      }

      if (transition.matchCompleted) {
        match.status = 'completed';
        match.resultSummary = transition.resultSummary;
        match.simulationState.isRunning = false;
        match.simulationState.status = 'stopped';
      }

      const oversLimit = match.oversLimit || (match.format === 'ODI' ? 50 : 20);
      const chase = calculateChaseMetrics({
        totalRuns: transition.inningsUpdates.totalRuns,
        legalBalls: transition.inningsUpdates.legalBalls,
        targetRuns: innings.targetRuns ?? null,
        oversLimit,
        status: transition.inningsUpdates.status,
      });

      return {
        ballDoc: transition.ballDoc,
        innings,
        inningsUpdates: transition.inningsUpdates,
        createSecondInningsData,
        metadata: {
          completed: transition.matchCompleted,
          transitionedInnings: transition.transitionToSecondInnings,
          resultSummary: transition.resultSummary || '',
          scoreSummary: {
            inningsNumber: innings.inningsNumber,
            battingTeam: innings.battingTeam,
            bowlingTeam: innings.bowlingTeam,
            totalRuns: transition.inningsUpdates.totalRuns,
            battingRuns: transition.inningsUpdates.battingRuns,
            wickets: transition.inningsUpdates.wickets,
            legalBalls: transition.inningsUpdates.legalBalls,
            oversDisplay: transition.inningsUpdates.oversDisplay,
            runRate: transition.inningsUpdates.runRate,
            extras: transition.inningsUpdates.extras,
            status: transition.inningsUpdates.status,
            ...chase,
          },
        },
      };
    });

    // Broadcast strictly after MongoDB transaction commit succeeds.
    if (result?.generated) {
      try {
        broadcastDeliveryEvents(matchId, result);
      } catch (error) {
        console.error(
          JSON.stringify({
            level: 'error',
            event: 'ws_broadcast_error',
            matchId,
            message: error.message,
            timestamp: new Date().toISOString(),
          })
        );
      }

      setImmediate(() => {
        buildPulseIqSnapshot(matchId)
          .then((snapshot) => broadcastPulseIqUpdate(matchId, snapshot))
          .catch((error) => {
            console.warn(
              JSON.stringify({
                level: 'warn',
                event: 'pulseiq_realtime_update_failed',
                matchId,
                message: error.message,
                timestamp: new Date().toISOString(),
              })
            );
          });
      });

      // Queue AI commentary asynchronously so Gemini latency never delays live balls.
      queueAiCommentaryForBall(matchId, result.ball);

      try {
        await processPredictionLifecycleAfterDelivery(matchId, result);
      } catch (error) {
        console.error(
          JSON.stringify({
            level: 'error',
            event: 'prediction_lifecycle_error',
            matchId,
            message: error.message,
            timestamp: new Date().toISOString(),
          })
        );
      }
    }

    if (result?.completed) {
      await stopSimulator(matchId);
    }

    return result;
  });
}

export async function startSimulator(matchId, options = {}) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Cannot start simulator before MongoDB connection is ready');
  }

  const intervalMs = options.intervalMs ?? 3000;
  if (!Number.isInteger(intervalMs) || intervalMs < 100 || intervalMs > 60000) {
    throw new ApiError(400, 'intervalMs must be an integer between 100 and 60000');
  }

  if (activeSimulators.has(matchId)) {
    return {
      started: false,
      alreadyRunning: true,
      status: await getSimulatorStatus(matchId),
    };
  }

  const reconciled = await reconcileMatchScore(matchId);
  await recoverPendingPredictions(matchId);

  if (reconciled.status === 'completed') {
    await Match.updateOne(
      { _id: matchId },
      {
        $set: {
          'simulationState.isRunning': false,
          'simulationState.status': 'stopped',
        },
      }
    );
    return {
      started: false,
      completed: true,
      status: await getSimulatorStatus(matchId),
    };
  }

  await Match.updateOne(
    { _id: matchId },
    {
      $set: {
        'simulationState.isRunning': true,
        'simulationState.status': 'running',
        'simulationState.intervalMs': intervalMs,
      },
    }
  );

  const state = {
    timerId: null,
    intervalMs,
    stopped: false,
  };
  activeSimulators.set(matchId, state);

  const scheduleNextTick = (delayMs) => {
    if (state.stopped || activeSimulators.get(matchId) !== state) {
      return;
    }

    state.timerId = setTimeout(async () => {
      if (state.stopped || activeSimulators.get(matchId) !== state) {
        return;
      }

      const tickStart = Date.now();
      let shouldContinue = true;

      try {
        const res = await generateNextDelivery(matchId);
        if (res?.completed) {
          shouldContinue = false;
        }
      } catch (error) {
        console.error(
          JSON.stringify({
            level: 'error',
            event: 'simulator_tick_error',
            matchId,
            message: error.message,
            timestamp: new Date().toISOString(),
          })
        );
      }

      if (shouldContinue && !state.stopped && activeSimulators.get(matchId) === state) {
        const elapsedMs = Date.now() - tickStart;
        const nextDelay = Math.max(100, intervalMs - elapsedMs);
        scheduleNextTick(nextDelay);
      }
    }, delayMs);
  };

  scheduleNextTick(intervalMs);

  console.log(
    JSON.stringify({
      level: 'info',
      event: 'simulator_started',
      matchId,
      intervalMs,
      lastSequence: reconciled.lastSequence || 0,
      timestamp: new Date().toISOString(),
    })
  );

  const statusSnapshot = await getSimulatorStatus(matchId);
  try {
    broadcastMatchControlStatus(matchId, {
      seq: statusSnapshot.lastSequence,
      status: statusSnapshot.matchStatus,
      currentInnings: statusSnapshot.currentInnings,
      simulationStatus: 'running',
      isRunning: true,
      resultSummary: statusSnapshot.resultSummary,
    });
  } catch {}

  return {
    started: true,
    alreadyRunning: false,
    status: statusSnapshot,
  };
}

export async function pauseSimulator(matchId) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Cannot pause simulator before MongoDB connection is ready');
  }

  const match = await Match.findById(matchId).lean();
  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  if (match.status === 'completed') {
    throw new ApiError(409, 'Completed matches cannot be paused');
  }

  const entry = activeSimulators.get(matchId);
  if (!entry) {
    throw new ApiError(409, 'Simulator is not currently running and cannot be paused');
  }

  entry.stopped = true;
  if (entry.timerId) {
    clearTimeout(entry.timerId);
  }
  activeSimulators.delete(matchId);

  const pendingLock = matchLocks.get(matchId);
  if (pendingLock) {
    await pendingLock.catch(() => {});
  }

  await Match.updateOne(
    { _id: matchId },
    {
      $set: {
        'simulationState.isRunning': false,
        'simulationState.status': 'paused',
      },
    }
  );

  const statusSnapshot = await getSimulatorStatus(matchId);
  try {
    broadcastMatchControlStatus(matchId, {
      seq: statusSnapshot.lastSequence,
      status: statusSnapshot.matchStatus,
      currentInnings: statusSnapshot.currentInnings,
      simulationStatus: 'paused',
      isRunning: false,
      resultSummary: statusSnapshot.resultSummary,
    });
  } catch {}

  return {
    paused: true,
    matchId,
    status: statusSnapshot,
  };
}

export async function resumeSimulator(matchId, options = {}) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Cannot resume simulator before MongoDB connection is ready');
  }

  const match = await Match.findById(matchId).lean();
  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  if (match.status === 'completed') {
    throw new ApiError(409, 'Completed matches cannot be resumed');
  }

  if (activeSimulators.has(matchId)) {
    throw new ApiError(409, 'Simulator is already running');
  }

  if (match.simulationState?.status !== 'paused') {
    throw new ApiError(
      409,
      'Simulator is not paused; use start instead'
    );
  }

  const intervalMs = options.intervalMs ?? match.simulationState?.intervalMs ?? 3000;
  const startedResult = await startSimulator(matchId, { intervalMs });
  return {
    resumed: Boolean(startedResult.started),
    ...startedResult,
  };
}

export async function stopSimulator(matchId) {
  const entry = activeSimulators.get(matchId);
  if (entry) {
    entry.stopped = true;
    if (entry.timerId) {
      clearTimeout(entry.timerId);
    }
    activeSimulators.delete(matchId);
  }

  const pendingLock = matchLocks.get(matchId);
  if (pendingLock) {
    await pendingLock.catch(() => {});
  }

  let updatedMatch = null;
  if (isDatabaseReady()) {
    updatedMatch = await Match.findByIdAndUpdate(
      matchId,
      {
        $set: {
          'simulationState.isRunning': false,
          'simulationState.status': 'stopped',
        },
      },
      { returnDocument: 'after' }
    ).lean();
  }

  if (entry) {
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'simulator_stopped',
        matchId,
        timestamp: new Date().toISOString(),
      })
    );
  }

  if (updatedMatch) {
    try {
      broadcastMatchControlStatus(matchId, {
        seq: updatedMatch.lastSequence ?? 0,
        status: updatedMatch.status,
        currentInnings: updatedMatch.currentInnings ?? null,
        completed: updatedMatch.status === 'completed',
        simulationStatus: 'stopped',
        isRunning: false,
        resultSummary: updatedMatch.resultSummary || '',
      });
    } catch {}
  }

  return {
    stopped: Boolean(entry),
    matchId,
    isRunning: false,
    simulationStatus: 'stopped',
  };
}

export async function stopAllSimulators() {
  const matchIds = Array.from(activeSimulators.keys());
  for (const matchId of matchIds) {
    const entry = activeSimulators.get(matchId);
    if (entry) {
      entry.stopped = true;
      if (entry.timerId) {
        clearTimeout(entry.timerId);
      }
      activeSimulators.delete(matchId);
    }
  }

  // Wait for any in-flight persistence step to complete before DB disconnect.
  const pendingLocks = Array.from(matchLocks.values());
  if (pendingLocks.length > 0) {
    await Promise.allSettled(pendingLocks);
  }

  if (isDatabaseReady() && matchIds.length > 0) {
    await Match.updateMany(
      { _id: { $in: matchIds } },
      { $set: { 'simulationState.isRunning': false } }
    ).catch(() => {});
  }

  return { stoppedCount: matchIds.length };
}

export async function getSimulatorStatus(matchId) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const match = await Match.findById(matchId).lean();
  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const activeInnings = match.currentInnings
    ? await Innings.findOne({ matchId, inningsNumber: match.currentInnings }).lean()
    : null;

  const runtimeEntry = activeSimulators.get(matchId);
  const persistedStatus = match.simulationState?.status;
  const simulationStatus = runtimeEntry
    ? 'running'
    : match.status === 'completed'
      ? 'stopped'
      : persistedStatus === 'paused'
        ? 'paused'
        : persistedStatus === 'stopped'
          ? 'stopped'
          : 'idle';

  return {
    matchId,
    isRunning: Boolean(runtimeEntry),
    simulationStatus,
    intervalMs: runtimeEntry?.intervalMs ?? match.simulationState?.intervalMs ?? 3000,
    lastTickAt: match.simulationState?.lastTickAt ?? null,
    matchStatus: match.status,
    currentInnings: match.currentInnings ?? null,
    lastSequence: match.lastSequence ?? 0,
    resultSummary: match.resultSummary ?? '',
    score: activeInnings
      ? {
          battingTeam: activeInnings.battingTeam,
          totalRuns: activeInnings.totalRuns,
          wickets: activeInnings.wickets,
          oversDisplay: activeInnings.oversDisplay,
          runRate: activeInnings.runRate,
        }
      : null,
  };
}

export function getActiveSimulatorCount() {
  return activeSimulators.size;
}
