import crypto from 'node:crypto';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { broadcastMatchControlStatus } from '../websocket/wsHub.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function formatMatch(matchDoc) {
  const plain = typeof matchDoc.toJSON === 'function' ? matchDoc.toJSON() : { ...matchDoc };
  if (plain._id !== undefined && plain.id === undefined) {
    plain.id = plain._id;
  }
  delete plain._id;
  delete plain.__v;
  return plain;
}

export async function listMatches({ status, tournament, search, page, limit }) {
  const filter = {};
  if (status) {
    filter.status = status;
  }
  if (tournament) {
    filter.tournament = new RegExp(escapeRegex(tournament), 'i');
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { _id: regex },
      { title: regex },
      { tournament: regex },
      { venue: regex },
      { 'teamA.name': regex },
      { 'teamA.shortName': regex },
      { 'teamB.name': regex },
      { 'teamB.shortName': regex },
    ];
  }

  const skip = (page - 1) * limit;

  const [matches, total] = await Promise.all([
    Match.find(filter)
      .sort({ status: 1, scheduledAt: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Match.countDocuments(filter),
  ]);

  return {
    matches: matches.map(formatMatch),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getMatchById(matchId) {
  const match = await Match.findById(matchId);
  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  return {
    match: formatMatch(match),
  };
}

export async function createMatch(payload) {
  const matchId = payload.id || crypto.randomUUID();
  const existing = await Match.exists({ _id: matchId });
  if (existing) {
    throw new ApiError(409, `Match with ID "${matchId}" already exists`);
  }

  const { id: _unusedId, ...rest } = payload;

  let match;
  try {
    match = await Match.create({
      _id: matchId,
      ...rest,
      isDemo: false,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, `Match with ID "${matchId}" already exists`);
    }
    throw error;
  }

  return {
    match: formatMatch(match),
  };
}

export async function updateMatch(matchId, updates) {
  const match = await Match.findById(matchId);
  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const nextTeamA = updates.teamA ?? match.teamA;
  const nextTeamB = updates.teamB ?? match.teamB;
  if (nextTeamA.shortName === nextTeamB.shortName) {
    throw new ApiError(400, 'teamA.shortName and teamB.shortName must be different');
  }

  const nextFormat = updates.format ?? match.format;
  const nextInnings =
    updates.currentInnings !== undefined ? updates.currentInnings : match.currentInnings;
  const maxInnings = nextFormat === 'Test' ? 4 : 2;
  if (nextInnings !== null && nextInnings > maxInnings) {
    throw new ApiError(
      400,
      `currentInnings cannot exceed ${maxInnings} for ${nextFormat} matches`
    );
  }

  const nextToss = updates.toss !== undefined ? updates.toss : match.toss;
  if (
    nextToss &&
    nextToss.winnerShortName !== nextTeamA.shortName &&
    nextToss.winnerShortName !== nextTeamB.shortName
  ) {
    throw new ApiError(
      400,
      `toss.winnerShortName must match either "${nextTeamA.shortName}" or "${nextTeamB.shortName}"`
    );
  }

  const previousStatus = match.status;
  const previousInnings = match.currentInnings;

  if (updates.status !== undefined && updates.status !== previousStatus) {
    if (previousStatus === 'completed' && updates.status !== 'completed') {
      throw new ApiError(409, 'A completed match cannot revert to upcoming or live status');
    }
    if (previousStatus === 'live' && updates.status === 'upcoming' && (match.lastSequence || 0) > 0) {
      throw new ApiError(409, 'Cannot revert a live match with recorded balls back to upcoming');
    }
  }

  Object.assign(match, updates);
  if (match.status === 'completed' && match.simulationState) {
    match.simulationState.isRunning = false;
    match.simulationState.status = 'stopped';
  }
  await match.save();

  if (match.status !== previousStatus || match.currentInnings !== previousInnings) {
    try {
      broadcastMatchControlStatus(match._id, {
        seq: match.lastSequence ?? 0,
        status: match.status,
        currentInnings: match.currentInnings ?? null,
        completed: match.status === 'completed',
        resultSummary: match.resultSummary || '',
        simulationStatus: match.simulationState?.status || 'idle',
        isRunning: Boolean(match.simulationState?.isRunning),
      });
    } catch {
      // Do not fail update on WS error
    }
  }

  return {
    match: formatMatch(match),
  };
}

export async function deleteMatch(matchId) {
  const match = await Match.findById(matchId);
  if (!match) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  if (match._id === 'demo' || match.isDemo) {
    throw new ApiError(403, 'The permanent demo match cannot be deleted');
  }

  if (match.status === 'live') {
    throw new ApiError(409, 'Cannot delete a live match; update its status before deleting');
  }

  await Match.deleteOne({ _id: matchId });

  return {
    deleted: true,
    id: matchId,
  };
}
