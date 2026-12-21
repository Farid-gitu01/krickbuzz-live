import { ApiError } from '../utils/ApiError.js';

const POSITIVE_INT_REGEX = /^\d+$/;

export const DEFAULT_LEADERBOARD_LIMIT = 20;
export const MAX_LEADERBOARD_LIMIT = 100;

export function validateLeaderboardQuery(query = {}) {
  let page = 1;
  if (query.page !== undefined && query.page !== '') {
    const rawPage = String(query.page).trim();
    if (!POSITIVE_INT_REGEX.test(rawPage) || Number(rawPage) < 1) {
      throw new ApiError(400, 'page must be a positive integer');
    }
    page = Number(rawPage);
  }

  let limit = DEFAULT_LEADERBOARD_LIMIT;
  if (query.limit !== undefined && query.limit !== '') {
    const rawLimit = String(query.limit).trim();
    if (!POSITIVE_INT_REGEX.test(rawLimit)) {
      throw new ApiError(400, `limit must be an integer between 1 and ${MAX_LEADERBOARD_LIMIT}`);
    }
    limit = Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LEADERBOARD_LIMIT) {
      throw new ApiError(400, `limit must be an integer between 1 and ${MAX_LEADERBOARD_LIMIT}`);
    }
  }

  return { page, limit };
}
