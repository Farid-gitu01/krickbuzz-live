import { getMatchAiCommentary } from '../services/aiCommentaryService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateGetAiCommentaryQuery } from '../validators/aiValidator.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';

export const getMatchAiCommentaryController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const { since, limit } = validateGetAiCommentaryQuery(req.query);
  const result = await getMatchAiCommentary({ matchId, since, limit });
  res.status(200).json(result);
});
