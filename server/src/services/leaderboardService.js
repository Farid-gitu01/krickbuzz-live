import mongoose from 'mongoose';
import { isDatabaseReady } from '../config/database.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Assigns standard competition ranks (1, 2, 2, 4) based on totalPoints descending.
 */
export function assignCompetitionRanks(sortedEntries = []) {
  let currentRank = 0;
  let previousPoints = null;

  return sortedEntries.map((entry, idx) => {
    if (previousPoints === null || entry.totalPoints < previousPoints) {
      currentRank = idx + 1;
      previousPoints = entry.totalPoints;
    }
    return {
      ...entry,
      rank: currentRank,
    };
  });
}

export function calculateAccuracyPercentage(exactPredictions, settledPredictions) {
  if (!settledPredictions || settledPredictions <= 0) {
    return 0;
  }
  return Number(((exactPredictions / settledPredictions) * 100).toFixed(1));
}

async function aggregateMatchEntries(matchId) {
  const rows = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$userId',
        totalPredictions: { $sum: 1 },
        settledPredictions: {
          $sum: { $cond: [{ $eq: ['$status', 'settled'] }, 1, 0] },
        },
        totalPoints: {
          $sum: { $cond: [{ $eq: ['$status', 'settled'] }, '$points', 0] },
        },
        exactPredictions: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'settled'] }, { $eq: ['$points', 10] }] },
              1,
              0,
            ],
          },
        },
        adjacentPredictions: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'settled'] }, { $eq: ['$points', 3] }] },
              1,
              0,
            ],
          },
        },
        incorrectPredictions: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'settled'] }, { $eq: ['$points', 0] }] },
              1,
              0,
            ],
          },
        },
      },
    },
    { $match: { settledPredictions: { $gt: 0 } } },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        pipeline: [{ $project: { _id: 1, name: 1, isActive: 1 } }],
        as: 'userDoc',
      },
    },
    {
      $unwind: {
        path: '$userDoc',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $addFields: {
        displayName: { $ifNull: ['$userDoc.name', 'Fan'] },
      },
    },
    {
      $addFields: {
        displayNameLower: { $toLower: '$displayName' },
      },
    },
    {
      $sort: {
        totalPoints: -1,
        exactPredictions: -1,
        adjacentPredictions: -1,
        displayNameLower: 1,
        _id: 1,
      },
    },
    {
      $project: {
        _id: 0,
        userId: { $toString: '$_id' },
        displayName: 1,
        totalPoints: 1,
        totalPredictions: 1,
        settledPredictions: 1,
        exactPredictions: 1,
        adjacentPredictions: 1,
        incorrectPredictions: 1,
      },
    },
  ]);

  const withAccuracy = rows.map((row) => ({
    ...row,
    accuracyPercentage: calculateAccuracyPercentage(
      row.exactPredictions,
      row.settledPredictions
    ),
  }));

  return assignCompetitionRanks(withAccuracy);
}

export async function getMatchLeaderboard({ matchId, page = 1, limit = 20 }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const matchExists = await Match.exists({ _id: matchId });
  if (!matchExists) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const rankedEntries = await aggregateMatchEntries(matchId);
  const totalEntries = rankedEntries.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / limit));
  const skip = (page - 1) * limit;
  const leaderboard = rankedEntries.slice(skip, skip + limit);

  return {
    matchId,
    rankingMethod: 'competition',
    leaderboard,
    pagination: {
      page,
      limit,
      totalEntries,
      totalPages,
    },
  };
}

export async function getMyLeaderboardStats(userId, displayName = 'Fan') {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const objectUserId = new mongoose.Types.ObjectId(userId);

  const perMatchStats = await Prediction.aggregate([
    { $match: { userId: objectUserId } },
    {
      $group: {
        _id: '$matchId',
        totalPredictions: { $sum: 1 },
        settledPredictions: {
          $sum: { $cond: [{ $eq: ['$status', 'settled'] }, 1, 0] },
        },
        totalPoints: {
          $sum: { $cond: [{ $eq: ['$status', 'settled'] }, '$points', 0] },
        },
        exactPredictions: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'settled'] }, { $eq: ['$points', 10] }] },
              1,
              0,
            ],
          },
        },
        adjacentPredictions: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'settled'] }, { $eq: ['$points', 3] }] },
              1,
              0,
            ],
          },
        },
          incorrectPredictions: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$status', 'settled'] }, { $eq: ['$points', 0] }] },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { totalPoints: -1, _id: 1 } },
    ]);

  const settledMatchStats = perMatchStats.filter((stat) => stat.settledPredictions > 0);
  const matchIds = settledMatchStats.map((m) => m._id);
  const matchDocs = matchIds.length
    ? await Match.find({ _id: { $in: matchIds } })
        .select('_id title status')
        .lean()
    : [];
  const matchMap = new Map(matchDocs.map((m) => [m._id, m]));

  const matchResults = await Promise.all(
    settledMatchStats.map(async (stat) => {
      const matchId = stat._id;
      const ranked = await aggregateMatchEntries(matchId);
      const myEntry = ranked.find((entry) => entry.userId === String(userId));
      const matchDoc = matchMap.get(matchId);

      return {
        matchId,
        matchTitle: matchDoc?.title || matchId,
        matchStatus: matchDoc?.status || 'unknown',
        rank: myEntry?.rank ?? null,
        totalParticipants: ranked.length,
        totalPoints: stat.totalPoints,
        totalPredictions: stat.totalPredictions,
        settledPredictions: stat.settledPredictions,
        exactPredictions: stat.exactPredictions,
        adjacentPredictions: stat.adjacentPredictions,
        incorrectPredictions: stat.incorrectPredictions,
        accuracyPercentage: calculateAccuracyPercentage(
          stat.exactPredictions,
          stat.settledPredictions
        ),
      };
    })
  );

  const totals = perMatchStats.reduce(
    (acc, item) => {
      acc.totalPoints += item.totalPoints;
      acc.totalPredictions += item.totalPredictions;
      acc.settledPredictions += item.settledPredictions;
      acc.exactPredictions += item.exactPredictions;
      acc.adjacentPredictions += item.adjacentPredictions;
      acc.incorrectPredictions += item.incorrectPredictions;
      return acc;
    },
    {
      totalPoints: 0,
      totalPredictions: 0,
      settledPredictions: 0,
      exactPredictions: 0,
      adjacentPredictions: 0,
      incorrectPredictions: 0,
    }
  );

  return {
    userId: String(userId),
    displayName,
    summary: {
      matchesParticipated: matchResults.length,
      ...totals,
      accuracyPercentage: calculateAccuracyPercentage(
        totals.exactPredictions,
        totals.settledPredictions
      ),
    },
    matches: matchResults,
  };
}
