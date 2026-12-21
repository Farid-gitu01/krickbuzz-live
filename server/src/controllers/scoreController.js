import { getMatchScore } from '../services/scoringService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';

export const getMatchScoreController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const score = await getMatchScore(matchId);
  res.status(200).json(score);
});
