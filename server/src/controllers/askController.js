import { askMatchQuestion } from '../services/askMatchService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateAskMatchPayload } from '../validators/aiValidator.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';

export const askMatchController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const { question } = validateAskMatchPayload(req.body);
  const geminiOptions = req.app?.locals?.askGeminiOptions || {};

  const result = await askMatchQuestion({
    matchId,
    question,
    geminiOptions,
  });

  res.status(200).json(result);
});
