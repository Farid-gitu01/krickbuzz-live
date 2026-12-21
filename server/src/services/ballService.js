import mongoose from 'mongoose';
import { isDatabaseReady } from '../config/database.js';
import { Ball } from '../models/Ball.js';
import { Innings } from '../models/Innings.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { generateBallCommentary } from './commentaryService.js';

export function formatBall(ballDoc) {
  const plain = typeof ballDoc.toJSON === 'function' ? ballDoc.toJSON() : { ...ballDoc };
  if (plain._id !== undefined && plain.id === undefined) {
    plain.id = String(plain._id);
  }
  plain.seq = plain.sequence;
  if (plain.inningsId !== undefined && plain.inningsId !== null) {
    plain.inningsId = String(plain.inningsId);
  }
  plain.commentary = generateBallCommentary(plain);
  delete plain._id;
  delete plain.__v;
  return plain;
}

/**
 * Atomically allocates the next match-level sequence number inside a Mongoose
 * transaction session by incrementing Match.lastSequence under a document write lock
 * and reconciling against the highest stored Ball sequence if out of sync.
 */
export async function allocateNextMatchSequence(matchId, session) {
  if (!session) {
    throw new Error('allocateNextMatchSequence requires an active Mongoose session');
  }

  const updatedMatch = await Match.findOneAndUpdate(
    { _id: matchId, status: { $ne: 'completed' } },
    { $inc: { lastSequence: 1 } },
    { returnDocument: 'after', session }
  );

  if (!updatedMatch) {
    const existing = await Match.findById(matchId).select('_id status').session(session).lean();
    if (!existing) {
      throw new ApiError(404, `Match not found: ${matchId}`);
    }
    return {
      match: null,
      sequence: null,
      completed: true,
      matchStatus: existing.status,
    };
  }

  const latestBall = await Ball.findOne({ matchId })
    .sort({ sequence: -1 })
    .select('sequence')
    .session(session);

  const highestStoredSequence = latestBall?.sequence || 0;
  const allocatedSequence = Math.max(updatedMatch.lastSequence, highestStoredSequence + 1);

  if (updatedMatch.lastSequence !== allocatedSequence) {
    updatedMatch.lastSequence = allocatedSequence;
  }

  return {
    match: updatedMatch,
    sequence: allocatedSequence,
    completed: false,
  };
}

/**
 * Safely reconciles Match.lastSequence with the highest persisted Ball sequence
 * without modifying or deleting any existing ball documents.
 */
export async function reconcileMatchSequence(matchId) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const [match, latestBall] = await Promise.all([
    Match.findById(matchId).select('_id lastSequence'),
    Ball.findOne({ matchId }).sort({ sequence: -1 }).select('sequence').lean(),
  ]);

  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const highestSeq = latestBall?.sequence || 0;
  if (match.lastSequence !== highestSeq) {
    const previous = match.lastSequence;
    await Match.updateOne({ _id: matchId }, { $set: { lastSequence: highestSeq } });
    return {
      reconciled: true,
      matchId,
      previousLastSequence: previous,
      lastSequence: highestSeq,
    };
  }

  return {
    reconciled: false,
    matchId,
    lastSequence: highestSeq,
  };
}

/**
 * Runs a single transactional unit of work that allocates the next sequence,
 * persists the Ball, updates Innings and Match atomically, and rolls back
 * completely if any persistence step fails.
 */
export async function persistDeliveryTransaction(matchId, prepareDelivery) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const session = await mongoose.startSession();
  let result = null;

  try {
    await session.withTransaction(async () => {
      const allocation = await allocateNextMatchSequence(matchId, session);

      if (allocation.completed || !allocation.match) {
        result = { generated: false, completed: true, matchStatus: allocation.matchStatus || 'completed' };
        return;
      }

      const { match, sequence } = allocation;
      const prepared = await prepareDelivery({ match, sequence, session });

      if (!prepared || prepared.skip) {
        throw new Error('Delivery preparation aborted');
      }

      const [savedBall] = await Ball.create([prepared.ballDoc], { session });

      Object.assign(prepared.innings, prepared.inningsUpdates);
      await prepared.innings.save({ session });

      if (prepared.createSecondInningsData) {
        const existingSecond = await Innings.findOne({
          matchId,
          inningsNumber: 2,
        }).session(session);
        if (!existingSecond) {
          await Innings.create([prepared.createSecondInningsData], { session });
        }
      }

      await match.save({ session });

      result = {
        ...prepared.metadata,
        generated: true,
        ball: formatBall(savedBall),
        matchStatus: match.status,
        currentInnings: match.currentInnings,
        lastSequence: match.lastSequence,
      };
    });
  } finally {
    await session.endSession();
  }

  return result;
}

export async function getBallsAfterSequence({ matchId, since = 0, limit = 100, innings = null }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const match = await Match.findById(matchId).select('_id lastSequence').lean();
  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const filter = {
    matchId,
    sequence: { $gt: since },
  };
  if (innings !== null) {
    filter.inningsNumber = innings;
  }

  const docs = await Ball.find(filter)
    .sort({ sequence: 1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const pageDocs = hasMore ? docs.slice(0, limit) : docs;
  const balls = pageDocs.map(formatBall);
  const nextSince = balls.length > 0 ? balls[balls.length - 1].seq : since;

  return {
    matchId,
    since,
    lastSequence: match.lastSequence ?? 0,
    balls,
    pagination: {
      limit,
      count: balls.length,
      hasMore,
      nextSince,
    },
  };
}

export async function getLatestPersistedSequence(matchId) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const latestBall = await Ball.findOne({ matchId })
    .sort({ sequence: -1 })
    .select('sequence')
    .lean();

  return latestBall?.sequence || 0;
}

export async function getReplayBatch({ matchId, afterSeq, upToSeq, limit = 100 }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const docs = await Ball.find({
    matchId,
    sequence: { $gt: afterSeq, $lte: upToSeq },
  })
    .sort({ sequence: 1 })
    .limit(limit)
    .lean();

  return docs.map(formatBall);
}
