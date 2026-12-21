import { ApiError } from '../utils/ApiError.js';

const NON_NEGATIVE_INT_REGEX = /^\d+$/;

export const DEFAULT_BALLS_LIMIT = 100;
export const MAX_BALLS_LIMIT = 500;

export function validateGetBallsQuery(query = {}) {
  let since = 0;
  if (query.since !== undefined && query.since !== '') {
    const rawSince = String(query.since).trim();
    if (!NON_NEGATIVE_INT_REGEX.test(rawSince)) {
      throw new ApiError(400, 'since must be a non-negative integer');
    }
    since = Number(rawSince);
    if (!Number.isSafeInteger(since) || since < 0) {
      throw new ApiError(400, 'since must be a valid non-negative integer');
    }
  }

  let limit = DEFAULT_BALLS_LIMIT;
  if (query.limit !== undefined && query.limit !== '') {
    const rawLimit = String(query.limit).trim();
    if (!NON_NEGATIVE_INT_REGEX.test(rawLimit)) {
      throw new ApiError(400, `limit must be an integer between 1 and ${MAX_BALLS_LIMIT}`);
    }
    limit = Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_BALLS_LIMIT) {
      throw new ApiError(400, `limit must be an integer between 1 and ${MAX_BALLS_LIMIT}`);
    }
  }

  let innings = null;
  if (query.innings !== undefined && query.innings !== '') {
    const rawInnings = String(query.innings).trim();
    if (rawInnings !== '1' && rawInnings !== '2') {
      throw new ApiError(400, 'innings must be 1 or 2');
    }
    innings = Number(rawInnings);
  }

  return {
    since,
    limit,
    innings,
  };
}
