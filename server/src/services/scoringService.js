import mongoose from 'mongoose';
import { isDatabaseReady } from '../config/database.js';
import { Ball } from '../models/Ball.js';
import { Innings } from '../models/Innings.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';

export const VALID_WICKET_TYPES = new Set([
  'bowled',
  'caught',
  'lbw',
  'run_out',
  'stumped',
  'hit_wicket',
]);

export function calculateOversDisplay(legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInOver = safeBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

export function calculateRunRate(totalRuns, legalBalls) {
  if (!legalBalls || legalBalls <= 0) {
    return 0;
  }
  return Number(((totalRuns * 6) / legalBalls).toFixed(2));
}

export function calculateChaseMetrics({
  totalRuns,
  legalBalls,
  targetRuns = null,
  oversLimit = 20,
  status = 'in_progress',
}) {
  const maxBalls = Math.max(1, oversLimit) * 6;
  const ballsRemaining = Math.max(0, maxBalls - legalBalls);

  if (targetRuns === null || targetRuns === undefined) {
    return {
      targetRuns: null,
      runsRequired: null,
      ballsRemaining,
      requiredRunRate: null,
    };
  }

  const runsRequired = Math.max(0, targetRuns - totalRuns);
  let requiredRunRate = null;

  if (runsRequired === 0 || status === 'completed') {
    requiredRunRate = 0;
  } else if (ballsRemaining > 0) {
    requiredRunRate = Number(((runsRequired * 6) / ballsRemaining).toFixed(2));
  }

  return {
    targetRuns,
    runsRequired,
    ballsRemaining,
    requiredRunRate,
  };
}

export function computeMatchResult({
  battingTeam,
  bowlingTeam,
  secondInningsRuns,
  secondInningsWickets,
  targetRuns,
}) {
  const target = targetRuns ?? 1;
  const firstInningsTotal = target - 1;

  if (secondInningsRuns >= target) {
    const wicketsLeft = Math.max(0, 10 - secondInningsWickets);
    return `${battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}.`;
  }
  if (secondInningsRuns === firstInningsTotal) {
    return 'Match tied.';
  }
  const runsMargin = firstInningsTotal - secondInningsRuns;
  return `${bowlingTeam} won by ${runsMargin} run${runsMargin === 1 ? '' : 's'}.`;
}

export function isValidDismissal(ball) {
  if (!ball?.isWicket) {
    return false;
  }
  return VALID_WICKET_TYPES.has(ball.wicketType);
}

/**
 * Pure score derivation from an ordered list of persisted Ball records for one innings.
 */
export function computeInningsTotalsFromBalls(
  balls = [],
  { oversLimit = 20, targetRuns = null } = {}
) {
  const maxBalls = Math.max(1, oversLimit) * 6;
  let totalRuns = 0;
  let battingRuns = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    total: 0,
  };

  for (const ball of balls) {
    const bRuns = Math.max(0, Number(ball.batterRuns) || 0);
    const eRuns = Math.max(0, Number(ball.extraRuns) || 0);
    const extraType = ball.extraType || 'none';

    const deliveryBatterRuns =
      extraType === 'wide' || extraType === 'bye' || extraType === 'leg_bye' ? 0 : bRuns;

    battingRuns += deliveryBatterRuns;
    totalRuns += deliveryBatterRuns + eRuns;

    if (extraType === 'wide') {
      extras.wides += eRuns;
    } else if (extraType === 'no_ball') {
      extras.noBalls += eRuns;
    } else if (extraType === 'bye') {
      extras.byes += eRuns;
    } else if (extraType === 'leg_bye') {
      extras.legByes += eRuns;
    }
    extras.total += eRuns;

    const legal = extraType !== 'wide' && extraType !== 'no_ball' && ball.isLegalDelivery !== false;
    if (legal) {
      legalBalls += 1;
    }

    if (isValidDismissal(ball) && wickets < 10) {
      wickets += 1;
    }
  }

  const oversDisplay = calculateOversDisplay(legalBalls);
  const runRate = calculateRunRate(totalRuns, legalBalls);
  const targetReached = targetRuns !== null && targetRuns !== undefined && totalRuns >= targetRuns;
  const isCompleted = wickets >= 10 || legalBalls >= maxBalls || targetReached;
  const status = isCompleted
    ? 'completed'
    : balls.length > 0
      ? 'in_progress'
      : 'not_started';

  const chase = calculateChaseMetrics({
    totalRuns,
    legalBalls,
    targetRuns,
    oversLimit,
    status,
  });

  return {
    totalRuns,
    battingRuns,
    wickets,
    legalBalls,
    overs: oversDisplay,
    oversDisplay,
    runRate,
    extras,
    status,
    ...chase,
  };
}

function formatInningsSummary(derived, inningsDoc, match) {
  const inningsNumber = inningsDoc.inningsNumber;
  const defaultBatting = inningsNumber === 1 ? match.teamA.shortName : match.teamB.shortName;
  const defaultBowling = inningsNumber === 1 ? match.teamB.shortName : match.teamA.shortName;

  return {
    inningsNumber,
    battingTeam: inningsDoc.battingTeam || defaultBatting,
    bowlingTeam: inningsDoc.bowlingTeam || defaultBowling,
    totalRuns: derived.totalRuns,
    battingRuns: derived.battingRuns,
    wickets: derived.wickets,
    legalBalls: derived.legalBalls,
    overs: derived.oversDisplay,
    oversDisplay: derived.oversDisplay,
    runRate: derived.runRate,
    extras: derived.extras,
    status: derived.status,
    targetRuns: derived.targetRuns,
    runsRequired: derived.runsRequired,
    ballsRemaining: derived.ballsRemaining,
    requiredRunRate: derived.requiredRunRate,
    currentStriker: inningsDoc.currentStriker || '',
    currentNonStriker: inningsDoc.currentNonStriker || '',
    currentBowler: inningsDoc.currentBowler || '',
  };
}

/**
 * Computes authoritative live match score strictly from persisted Ball records,
 * combined with Match and Innings metadata.
 */
export async function getMatchScore(matchId) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const [match, inningsDocs, allBalls] = await Promise.all([
    Match.findById(matchId).lean(),
    Innings.find({ matchId }).sort({ inningsNumber: 1 }).lean(),
    Ball.find({ matchId }).sort({ sequence: 1 }).lean(),
  ]);

  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const oversLimit = match.oversLimit || (match.format === 'ODI' ? 50 : 20);
  const innings1Balls = allBalls.filter((b) => b.inningsNumber === 1);
  const innings2Balls = allBalls.filter((b) => b.inningsNumber === 2);

  const innings1Doc = inningsDocs.find((i) => i.inningsNumber === 1);
  const innings2Doc = inningsDocs.find((i) => i.inningsNumber === 2);

  const inningsSummaries = [];
  let targetRuns = null;

  if (innings1Doc || innings1Balls.length > 0) {
    const derived1 = computeInningsTotalsFromBalls(innings1Balls, {
      oversLimit,
      targetRuns: null,
    });
    const doc1 = innings1Doc || {
      inningsNumber: 1,
      battingTeam: match.teamA.shortName,
      bowlingTeam: match.teamB.shortName,
    };
    inningsSummaries.push(formatInningsSummary(derived1, doc1, match));
    if (derived1.status === 'completed' || innings2Doc || innings2Balls.length > 0) {
      targetRuns = derived1.totalRuns + 1;
    }
  }

  if (innings2Doc || innings2Balls.length > 0) {
    const effectiveTarget = innings2Doc?.targetRuns ?? targetRuns ?? 1;
    const derived2 = computeInningsTotalsFromBalls(innings2Balls, {
      oversLimit,
      targetRuns: effectiveTarget,
    });
    const doc2 = innings2Doc || {
      inningsNumber: 2,
      battingTeam: match.teamB.shortName,
      bowlingTeam: match.teamA.shortName,
    };
    inningsSummaries.push(formatInningsSummary(derived2, doc2, match));
  }

  const activeInningsNumber = match.currentInnings || (inningsSummaries.length > 0 ? inningsSummaries[inningsSummaries.length - 1].inningsNumber : null);
  const currentScore =
    inningsSummaries.find((i) => i.inningsNumber === activeInningsNumber) ||
    inningsSummaries[inningsSummaries.length - 1] ||
    null;

  return {
    matchId: match._id,
    title: match.title,
    format: match.format,
    oversLimit,
    status: match.status,
    currentInnings: match.currentInnings ?? null,
    lastSequence: match.lastSequence ?? 0,
    resultSummary: match.resultSummary || '',
    toss: match.toss || null,
    teamA: match.teamA,
    teamB: match.teamB,
    currentScore,
    innings: inningsSummaries,
  };
}

/**
 * Idempotently rebuilds Innings and Match score state from persisted Ball documents.
 * Never deletes balls or resets existing match history.
 */
export async function reconcileMatchScore(matchId) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const session = await mongoose.startSession();
  let reconciliationResult = null;

  try {
    await session.withTransaction(async () => {
      const match = await Match.findById(matchId).session(session);
      if (!match) {
        throw new ApiError(404, `Match not found: ${matchId}`);
      }

      const oversLimit = match.oversLimit || (match.format === 'ODI' ? 50 : 20);
      const allBalls = await Ball.find({ matchId }).sort({ sequence: 1 }).session(session);
      const highestSeq = allBalls.length > 0 ? allBalls[allBalls.length - 1].sequence : 0;

      const innings1Balls = allBalls.filter((b) => b.inningsNumber === 1);
      const innings2Balls = allBalls.filter((b) => b.inningsNumber === 2);

      const innings1Doc = await Innings.findOne({ matchId, inningsNumber: 1 }).session(session);
      const innings2Doc = await Innings.findOne({ matchId, inningsNumber: 2 }).session(session);

      let derived1 = null;
      let derived2 = null;

      if (innings1Doc || innings1Balls.length > 0) {
        derived1 = computeInningsTotalsFromBalls(innings1Balls, { oversLimit, targetRuns: null });
        if (innings1Doc) {
          innings1Doc.totalRuns = derived1.totalRuns;
          innings1Doc.battingRuns = derived1.battingRuns;
          innings1Doc.wickets = derived1.wickets;
          innings1Doc.legalBalls = derived1.legalBalls;
          innings1Doc.oversDisplay = derived1.oversDisplay;
          innings1Doc.runRate = derived1.runRate;
          innings1Doc.extras = derived1.extras;
          innings1Doc.status = derived1.status;
          await innings1Doc.save({ session });
        }
      }

      if (innings2Doc || innings2Balls.length > 0) {
        const targetRuns = derived1 ? derived1.totalRuns + 1 : innings2Doc?.targetRuns ?? 1;
        derived2 = computeInningsTotalsFromBalls(innings2Balls, { oversLimit, targetRuns });
        if (innings2Doc) {
          innings2Doc.totalRuns = derived2.totalRuns;
          innings2Doc.battingRuns = derived2.battingRuns;
          innings2Doc.wickets = derived2.wickets;
          innings2Doc.legalBalls = derived2.legalBalls;
          innings2Doc.oversDisplay = derived2.oversDisplay;
          innings2Doc.runRate = derived2.runRate;
          innings2Doc.extras = derived2.extras;
          innings2Doc.targetRuns = targetRuns;
          innings2Doc.status = derived2.status;
          await innings2Doc.save({ session });
        }
      }

      match.lastSequence = highestSeq;

      if (derived2?.status === 'completed' && innings2Doc) {
        match.status = 'completed';
        match.currentInnings = 2;
        match.resultSummary = computeMatchResult({
          battingTeam: innings2Doc.battingTeam,
          bowlingTeam: innings2Doc.bowlingTeam,
          secondInningsRuns: derived2.totalRuns,
          secondInningsWickets: derived2.wickets,
          targetRuns: derived2.targetRuns,
        });
      } else if (derived2 || derived1?.status === 'completed') {
        if (match.status === 'upcoming') {
          match.status = 'live';
        }
        match.currentInnings = 2;
      } else if (allBalls.length > 0) {
        if (match.status === 'upcoming') {
          match.status = 'live';
        }
        match.currentInnings = 1;
      }

      await match.save({ session });

      reconciliationResult = {
        matchId,
        lastSequence: match.lastSequence,
        status: match.status,
        currentInnings: match.currentInnings,
        innings1Runs: derived1?.totalRuns ?? null,
        innings2Runs: derived2?.totalRuns ?? null,
      };
    });
  } finally {
    await session.endSession();
  }

  return reconciliationResult;
}
