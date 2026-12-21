import { PREDICTION_BUCKETS } from '../models/Prediction.js';
import { ApiError } from '../utils/ApiError.js';

export function validateCreatePredictionPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  const innings = Number(body.innings);
  if (innings !== 1 && innings !== 2) {
    throw new ApiError(400, 'innings must be 1 or 2');
  }

  const over = Number(body.over);
  if (!Number.isInteger(over) || over < 1) {
    throw new ApiError(400, 'over must be a positive integer');
  }

  if (typeof body.bucket !== 'string' || !PREDICTION_BUCKETS.includes(body.bucket)) {
    throw new ApiError(
      400,
      `Invalid prediction bucket. Allowed values: ${PREDICTION_BUCKETS.join(', ')}`
    );
  }

  return {
    innings,
    over,
    bucket: body.bucket,
  };
}
