import { ApiError } from '../utils/ApiError.js';

export const MIN_ASK_QUESTION_LENGTH = 3;
export const MAX_ASK_QUESTION_LENGTH = 300;
export const DEFAULT_AI_COMMENTARY_LIMIT = 50;
export const MAX_AI_COMMENTARY_LIMIT = 100;

const NON_NEGATIVE_INT_REGEX = /^\d+$/;

export function validateGetAiCommentaryQuery(query = {}) {
  let since = 0;
  if (query.since !== undefined && query.since !== '') {
    const rawSince = String(query.since).trim();
    if (!NON_NEGATIVE_INT_REGEX.test(rawSince)) {
      throw new ApiError(400, 'since must be a non-negative integer');
    }
    since = Number(rawSince);
    if (!Number.isSafeInteger(since) || since < 0) {
      throw new ApiError(400, 'since must be a non-negative integer');
    }
  }

  let limit = DEFAULT_AI_COMMENTARY_LIMIT;
  if (query.limit !== undefined && query.limit !== '') {
    const rawLimit = String(query.limit).trim();
    if (!NON_NEGATIVE_INT_REGEX.test(rawLimit)) {
      throw new ApiError(
        400,
        `limit must be an integer between 1 and ${MAX_AI_COMMENTARY_LIMIT}`
      );
    }
    limit = Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_AI_COMMENTARY_LIMIT) {
      throw new ApiError(
        400,
        `limit must be an integer between 1 and ${MAX_AI_COMMENTARY_LIMIT}`
      );
    }
  }

  return { since, limit };
}

export function validateAskMatchPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  if (typeof body.question !== 'string') {
    throw new ApiError(400, 'question must be a non-empty string');
  }

  const question = body.question
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (question.length < MIN_ASK_QUESTION_LENGTH) {
    throw new ApiError(
      400,
      `question must be at least ${MIN_ASK_QUESTION_LENGTH} characters long`
    );
  }

  if (question.length > MAX_ASK_QUESTION_LENGTH) {
    throw new ApiError(
      400,
      `question cannot exceed ${MAX_ASK_QUESTION_LENGTH} characters`
    );
  }

  return { question };
}
