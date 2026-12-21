import {
  getUserPredictionHistory,
  getUserPredictionState,
  upsertFanPrediction,
} from '../services/predictionService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';
import { validateCreatePredictionPayload } from '../validators/predictionValidator.js';

export const getPredictionsController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const result = await getUserPredictionState({
    userId: req.user.id,
    matchId,
  });
  res.status(200).json(result);
});

export const submitPredictionController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const { innings, over, bucket } = validateCreatePredictionPayload(req.body);
  const result = await upsertFanPrediction({
    userId: req.user.id,
    matchId,
    innings,
    over,
    bucket,
  });
  res.status(result.created ? 201 : 200).json(result);
});

export const getPredictionHistoryController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const result = await getUserPredictionHistory({
    userId: req.user.id,
    matchId,
  });
  res.status(200).json(result);
});
