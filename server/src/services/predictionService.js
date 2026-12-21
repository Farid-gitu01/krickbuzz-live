import mongoose from 'mongoose';
import { isDatabaseReady } from '../config/database.js';
import { Ball } from '../models/Ball.js';
import { Innings } from '../models/Innings.js';
import { Match } from '../models/Match.js';
import { PREDICTION_BUCKETS, Prediction } from '../models/Prediction.js';
import { ApiError } from '../utils/ApiError.js';
import { broadcastToMatch } from '../websocket/wsHub.js';

export function getBucketForRuns(runs) {
  const safeRuns = Math.max(0, Number(runs) || 0);
  if (safeRuns <= 5) return '0-5';
  if (safeRuns <= 10) return '6-10';
  return '11+';
}

export function calculatePredictionPoints(predictedBucket, actualRuns) {
  const predictedIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
  if (predictedIdx === -1) {
    return 0;
  }
  const actualBucket = getBucketForRuns(actualRuns);
  const actualIdx = PREDICTION_BUCKETS.indexOf(actualBucket);
  const distance = Math.abs(predictedIdx - actualIdx);

  if (distance === 0) return 10;
  if (distance === 1) return 3;
  return 0;
}

export async function resolveOpenPredictionWindow(matchId, session = null) {
  const matchQuery = Match.findById(matchId).lean();
  if (session) matchQuery.session(session);
  const match = await matchQuery;

  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const oversLimit = match.oversLimit || (match.format === 'ODI' ? 50 : 20);

  if (match.status === 'completed') {
    return {
      match,
      oversLimit,
      openWindow: {
        canPredict: false,
        innings: match.currentInnings || 2,
        over: null,
        reason: 'Match has already completed',
      },
    };
  }

  const activeInnings = match.currentInnings || 1;
  const inningsQuery = Innings.findOne({ matchId, inningsNumber: activeInnings }).lean();
  if (session) inningsQuery.session(session);
  const activeInningsDoc = await inningsQuery;

  if (!activeInningsDoc) {
    return {
      match,
      oversLimit,
      openWindow: {
        canPredict: true,
        innings: activeInnings,
        over: 1,
        reason: null,
      },
    };
  }

  if (activeInningsDoc.status === 'completed') {
    if (activeInnings === 1) {
      return {
        match,
        oversLimit,
        openWindow: {
          canPredict: true,
          innings: 2,
          over: 1,
          reason: null,
        },
      };
    }
    return {
      match,
      oversLimit,
      openWindow: {
        canPredict: false,
        innings: 2,
        over: null,
        reason: 'Innings 2 has completed',
      },
    };
  }

  const legalBalls = activeInningsDoc.legalBalls || 0;
  const currentOver = Math.floor(legalBalls / 6) + 1;

  if (currentOver > oversLimit) {
    if (activeInnings === 1) {
      return {
        match,
        oversLimit,
        openWindow: {
          canPredict: true,
          innings: 2,
          over: 1,
          reason: null,
        },
      };
    }
    return {
      match,
      oversLimit,
      openWindow: {
        canPredict: false,
        innings: 2,
        over: null,
        reason: 'No overs remaining in this match',
      },
    };
  }

  const overHasStartedQuery = Ball.exists({
    matchId,
    inningsNumber: activeInnings,
    overNumber: currentOver,
  });
  if (session) overHasStartedQuery.session(session);
  const overHasStarted = Boolean(await overHasStartedQuery);

  if (!overHasStarted) {
    return {
      match,
      oversLimit,
      openWindow: {
        canPredict: true,
        innings: activeInnings,
        over: currentOver,
        reason: null,
      },
    };
  }

  const nextOver = currentOver + 1;
  if (nextOver <= oversLimit) {
    return {
      match,
      oversLimit,
      openWindow: {
        canPredict: true,
        innings: activeInnings,
        over: nextOver,
        reason: null,
      },
    };
  }

  if (activeInnings === 1) {
    return {
      match,
      oversLimit,
      openWindow: {
        canPredict: true,
        innings: 2,
        over: 1,
        reason: null,
      },
    };
  }

  return {
    match,
    oversLimit,
    openWindow: {
      canPredict: false,
      innings: 2,
      over: null,
      reason: 'Final over is already underway',
    },
  };
}

export async function getUserPredictionState({ userId, matchId }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const { match, oversLimit, openWindow } = await resolveOpenPredictionWindow(matchId);

  const userPredictions = await Prediction.find({ userId, matchId })
    .sort({ inningsNumber: -1, overNumber: -1, createdAt: -1 })
    .exec();

  const jsonPredictions = userPredictions.map((p) => p.toJSON());

  const currentPrediction = openWindow.over
    ? jsonPredictions.find(
        (p) => p.innings === openWindow.innings && p.over === openWindow.over
      ) || null
    : null;

  const activePredictions = jsonPredictions.filter((p) => p.status !== 'settled');
  const latestSettled = jsonPredictions.find((p) => p.status === 'settled') || null;

  return {
    matchId,
    matchStatus: match.status,
    currentInnings: match.currentInnings || 1,
    oversLimit,
    buckets: PREDICTION_BUCKETS,
    openWindow,
    currentPrediction,
    activePredictions,
    latestSettled,
  };
}

export async function upsertFanPrediction({ userId, matchId, innings, over, bucket }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const session = await mongoose.startSession();
  let output = null;

  try {
    await session.withTransaction(async () => {
      const match = await Match.findById(matchId).session(session);
      if (!match) {
        throw new ApiError(404, `Match not found: ${matchId}`);
      }

      if (match.status === 'completed') {
        throw new ApiError(400, 'Predictions are closed because the match is completed');
      }

      const oversLimit = match.oversLimit || (match.format === 'ODI' ? 50 : 20);
      if (over > oversLimit) {
        throw new ApiError(400, `over cannot exceed ${oversLimit} for this match`);
      }

      const activeInnings = match.currentInnings || 1;
      if (innings < activeInnings) {
        throw new ApiError(400, `Innings ${innings} has already completed`);
      }

      const inningsDoc = await Innings.findOne({ matchId, inningsNumber: innings }).session(session);
      if (inningsDoc?.status === 'completed') {
        throw new ApiError(400, `Innings ${innings} has already completed`);
      }

      const overStarted = await Ball.exists({
        matchId,
        inningsNumber: innings,
        overNumber: over,
      }).session(session);

      if (overStarted) {
        throw new ApiError(
          400,
          `Over ${over} in innings ${innings} has already started and predictions are locked`
        );
      }

      const existing = await Prediction.findOne({
        userId,
        matchId,
        inningsNumber: innings,
        overNumber: over,
      }).session(session);

      if (existing) {
        if (existing.status !== 'open') {
          throw new ApiError(400, `Prediction is ${existing.status} and cannot be modified`);
        }

        existing.bucket = bucket;
        if (inningsDoc?._id) {
          existing.inningsId = inningsDoc._id;
        }
        await existing.save({ session });

        output = {
          created: false,
          prediction: existing.toJSON(),
        };
        return;
      }

      const [created] = await Prediction.create(
        [
          {
            userId,
            matchId,
            inningsNumber: innings,
            inningsId: inningsDoc?._id || null,
            overNumber: over,
            bucket,
            actualRuns: null,
            points: 0,
            status: 'open',
          },
        ],
        { session }
      );

      output = {
        created: true,
        prediction: created.toJSON(),
      };
    });
  } finally {
    await session.endSession();
  }

  return output;
}

export async function getUserPredictionHistory({ userId, matchId }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const matchExists = await Match.exists({ _id: matchId });
  if (!matchExists) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const predictions = await Prediction.find({ userId, matchId })
    .sort({ inningsNumber: -1, overNumber: -1, createdAt: -1 })
    .exec();

  const items = predictions.map((p) => p.toJSON());
  let settledCount = 0;
  let totalPoints = 0;

  for (const item of items) {
    if (item.status === 'settled') {
      settledCount += 1;
      totalPoints += item.points || 0;
    }
  }

  return {
    matchId,
    summary: {
      totalPredictions: items.length,
      settledCount,
      totalPoints,
    },
    predictions: items,
  };
}

export async function lockOverPredictions({ matchId, inningsNumber, overNumber }) {
  if (!isDatabaseReady()) {
    return { lockedCount: 0 };
  }

  const res = await Prediction.updateMany(
    {
      matchId,
      inningsNumber,
      overNumber,
      status: 'open',
    },
    {
      $set: {
        status: 'locked',
        lockedAt: new Date(),
      },
    }
  );

  return { lockedCount: res.modifiedCount || 0 };
}

export async function settleOverPredictions({
  matchId,
  inningsNumber,
  overNumber,
  unbowled = false,
}) {
  if (!isDatabaseReady()) {
    return { settledCount: 0, actualRuns: 0, results: [] };
  }

  let actualRuns = 0;
  if (!unbowled) {
    const overBalls = await Ball.find({
      matchId,
      inningsNumber,
      overNumber,
    })
      .select('totalRuns')
      .lean();
    actualRuns = overBalls.reduce((sum, b) => sum + (Number(b.totalRuns) || 0), 0);
  }

  const winningBucket = getBucketForRuns(actualRuns);
  const candidates = await Prediction.find({
    matchId,
    inningsNumber,
    overNumber,
    status: { $in: ['open', 'locked'] },
  }).lean();

  const settledResults = [];
  const settledAt = new Date();

  for (const pred of candidates) {
    const points = unbowled ? 0 : calculatePredictionPoints(pred.bucket, actualRuns);

    // Atomic conditional update guarantees duplicate settlement cannot double-award points.
    const updated = await Prediction.findOneAndUpdate(
      {
        _id: pred._id,
        status: { $in: ['open', 'locked'] },
      },
      {
        $set: {
          status: 'settled',
          actualRuns,
          points,
          settledAt,
        },
      },
      { returnDocument: 'after' }
    );

    if (updated) {
      settledResults.push({
        predictionId: String(updated._id),
        userId: String(updated.userId),
        bucket: updated.bucket,
        actualRuns,
        points,
      });
    }
  }

  return {
    settledCount: settledResults.length,
    actualRuns,
    winningBucket,
    results: settledResults,
  };
}

export async function closeRemainingUnbowledPredictions(matchId, inningsNumber) {
  const pending = await Prediction.find({
    matchId,
    inningsNumber,
    status: { $in: ['open', 'locked'] },
  })
    .select('overNumber')
    .lean();

  const overs = Array.from(new Set(pending.map((p) => p.overNumber))).sort((a, b) => a - b);
  for (const overNumber of overs) {
    const hasBalls = Boolean(
      await Ball.exists({ matchId, inningsNumber, overNumber })
    );
    const settled = await settleOverPredictions({
      matchId,
      inningsNumber,
      overNumber,
      unbowled: !hasBalls,
    });
    if (settled.settledCount > 0) {
      const timestamp = new Date().toISOString();
      broadcastToMatch(matchId, {
        type: 'prediction_settled',
        matchId,
        innings: inningsNumber,
        over: overNumber,
        actualRuns: settled.actualRuns,
        winningBucket: settled.winningBucket,
        settledCount: settled.settledCount,
        results: settled.results,
        timestamp,
      });
      broadcastToMatch(matchId, {
        type: 'leaderboard_updated',
        matchId,
        innings: inningsNumber,
        over: overNumber,
        settledCount: settled.settledCount,
        timestamp,
      });
    }
  }
}

export async function processPredictionLifecycleAfterDelivery(matchId, deliveryResult) {
  if (!deliveryResult?.generated || !deliveryResult?.ball) {
    return;
  }

  const ball = deliveryResult.ball;
  const seq = ball.seq ?? ball.sequence;
  const inningsNumber = ball.inningsNumber;
  const overNumber = ball.overNumber;
  const timestamp = ball.createdAt || new Date().toISOString();

  // 1. Lock open predictions for the active over immediately on any delivery.
  const lockRes = await lockOverPredictions({ matchId, inningsNumber, overNumber });
  const overBallCount = await Ball.countDocuments({ matchId, inningsNumber, overNumber });
  if (lockRes.lockedCount > 0 || overBallCount === 1) {
    broadcastToMatch(matchId, {
      type: 'prediction_locked',
      matchId,
      innings: inningsNumber,
      over: overNumber,
      lockedCount: lockRes.lockedCount,
      seq,
      timestamp,
    });
  }

  // 2. Settle completed over (6th legal ball) or ended innings/match.
  const legalBallsInInnings = deliveryResult.scoreSummary?.legalBalls || 0;
  const overCompletedNormally = Boolean(ball.isLegalDelivery) && legalBallsInInnings % 6 === 0;
  const inningsEnded = Boolean(deliveryResult.transitionedInnings || deliveryResult.completed);

  if (overCompletedNormally || inningsEnded) {
    const settled = await settleOverPredictions({
      matchId,
      inningsNumber,
      overNumber,
      unbowled: false,
    });

    broadcastToMatch(matchId, {
      type: 'prediction_settled',
      matchId,
      innings: inningsNumber,
      over: overNumber,
      actualRuns: settled.actualRuns,
      winningBucket: settled.winningBucket,
      settledCount: settled.settledCount,
      results: settled.results,
      seq,
      timestamp,
    });

    if (settled.settledCount > 0) {
      broadcastToMatch(matchId, {
        type: 'leaderboard_updated',
        matchId,
        innings: inningsNumber,
        over: overNumber,
        settledCount: settled.settledCount,
        seq,
        timestamp,
      });
    }

    if (inningsEnded) {
      await closeRemainingUnbowledPredictions(matchId, inningsNumber);
    }
    if (deliveryResult.completed) {
      await closeRemainingUnbowledPredictions(matchId, 2);
    }

    if (!deliveryResult.completed) {
      const { openWindow } = await resolveOpenPredictionWindow(matchId);
      if (openWindow.canPredict) {
        broadcastToMatch(matchId, {
          type: 'prediction_window_open',
          matchId,
          innings: openWindow.innings,
          over: openWindow.over,
          seq,
          timestamp,
        });
      }
    }
  }
}

export async function recoverPendingPredictions(matchId) {
  if (!isDatabaseReady()) {
    return { recoveredLocked: 0, recoveredSettled: 0 };
  }

  const [match, inningsDocs, pendingPredictions] = await Promise.all([
    Match.findById(matchId).lean(),
    Innings.find({ matchId }).lean(),
    Prediction.find({ matchId, status: { $in: ['open', 'locked'] } }).lean(),
  ]);

  if (!match || pendingPredictions.length === 0) {
    return { recoveredLocked: 0, recoveredSettled: 0 };
  }

  const oversLimit = match.oversLimit || (match.format === 'ODI' ? 50 : 20);
  const inningsMap = new Map(inningsDocs.map((i) => [i.inningsNumber, i]));

  const keys = Array.from(
    new Set(pendingPredictions.map((p) => `${p.inningsNumber}:${p.overNumber}`))
  );

  let recoveredLocked = 0;
  let recoveredSettled = 0;

  for (const key of keys) {
    const [innStr, overStr] = key.split(':');
    const inningsNumber = Number(innStr);
    const overNumber = Number(overStr);

    const overBalls = await Ball.find({ matchId, inningsNumber, overNumber })
      .select('isLegalDelivery')
      .lean();

    const legalBallsInOver = overBalls.filter((b) => b.isLegalDelivery !== false).length;
    const inningsDoc = inningsMap.get(inningsNumber);
    const inningsCompleted = inningsDoc?.status === 'completed';
    const matchCompleted = match.status === 'completed';

    if (legalBallsInOver >= 6 || inningsCompleted || matchCompleted || overNumber > oversLimit) {
      const settled = await settleOverPredictions({
        matchId,
        inningsNumber,
        overNumber,
        unbowled: overBalls.length === 0,
      });
      recoveredSettled += settled.settledCount;
    } else if (overBalls.length > 0) {
      const locked = await lockOverPredictions({ matchId, inningsNumber, overNumber });
      recoveredLocked += locked.lockedCount;
    }
  }

  return { recoveredLocked, recoveredSettled };
}
