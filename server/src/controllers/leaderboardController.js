import {
  getMatchLeaderboard,
  getMyLeaderboardStats,
} from '../services/leaderboardService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateLeaderboardQuery } from '../validators/leaderboardValidator.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';

export const getMatchLeaderboardController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const { page, limit } = validateLeaderboardQuery(req.query);
  const result = await getMatchLeaderboard({ matchId, page, limit });
  res.status(200).json(result);
});

export const getMyLeaderboardController = asyncHandler(async (req, res) => {
  const result = await getMyLeaderboardStats(req.user.id, req.user.name);
  res.status(200).json(result);
});
