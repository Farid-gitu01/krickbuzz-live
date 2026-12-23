import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import {
  getHistoricalCoverage,
  getMatchupHistoricalStats,
  getPlayerHistoricalStats,
  getTeamHeadToHead,
  getVenueHistoricalStats,
} from '../services/historicalIplService.js';

function cleanText(value, field) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new ApiError(400, `${field} is required`);
  if (text.length > 120) throw new ApiError(400, `${field} is too long`);
  return text;
}

export const getHistoricalCoverageController = asyncHandler(async (_req, res) => {
  res.status(200).json(await getHistoricalCoverage());
});

export const getPlayerHistoricalStatsController = asyncHandler(async (req, res) => {
  const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
  const registryId = typeof req.query.registryId === 'string' ? req.query.registryId.trim() : null;
  if (!name && !registryId) throw new ApiError(400, 'Player name or registryId is required');
  res.status(200).json(await getPlayerHistoricalStats({ name, registryId, role: req.query.role || 'all' }));
});

export const getMatchupHistoricalStatsController = asyncHandler(async (req, res) => {
  const batter = cleanText(req.query.batter, 'batter');
  const bowler = cleanText(req.query.bowler, 'bowler');
  res.status(200).json(await getMatchupHistoricalStats({
    batter,
    bowler,
    batterId: typeof req.query.batterId === 'string' ? req.query.batterId.trim() : null,
    bowlerId: typeof req.query.bowlerId === 'string' ? req.query.bowlerId.trim() : null,
  }));
});

export const getVenueHistoricalStatsController = asyncHandler(async (req, res) => {
  const venue = cleanText(req.query.venue, 'venue');
  res.status(200).json(await getVenueHistoricalStats({ venue, page: req.query.page, limit: req.query.limit }));
});

export const getTeamHeadToHeadController = asyncHandler(async (req, res) => {
  const teamA = cleanText(req.query.teamA, 'teamA');
  const teamB = cleanText(req.query.teamB, 'teamB');
  res.status(200).json(await getTeamHeadToHead({ teamA, teamB }));
});
