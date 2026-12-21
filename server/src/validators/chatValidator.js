import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export const MIN_CHAT_MESSAGE_LENGTH = 1;
export const MAX_CHAT_MESSAGE_LENGTH = 300;
export const DEFAULT_CHAT_HISTORY_LIMIT = 50;
export const MAX_CHAT_HISTORY_LIMIT = 100;

const POSITIVE_INT_REGEX = /^\d+$/;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const UNSAFE_HTML_TAG_REGEX =
  /<\s*\/?\s*(script|iframe|object|embed|svg|style|link|meta|img|body|form|input)\b/i;
const INLINE_EVENT_HANDLER_REGEX = /\bon[a-z]+\s*=/i;
const JAVASCRIPT_URI_REGEX = /javascript\s*:/i;

export function sanitizeChatText(rawText) {
  if (typeof rawText !== 'string') {
    throw new ApiError(400, 'Message text must be a string');
  }

  // Strip ASCII control chars (excluding normal spaces) and normalize whitespace edges.
  const normalized = rawText
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r?\n+/g, ' ')
    .trim();

  if (normalized.length < MIN_CHAT_MESSAGE_LENGTH) {
    throw new ApiError(400, 'Message text cannot be empty');
  }

  if (normalized.length > MAX_CHAT_MESSAGE_LENGTH) {
    throw new ApiError(
      400,
      `Message text cannot exceed ${MAX_CHAT_MESSAGE_LENGTH} characters`
    );
  }

  if (
    UNSAFE_HTML_TAG_REGEX.test(normalized) ||
    INLINE_EVENT_HANDLER_REGEX.test(normalized) ||
    JAVASCRIPT_URI_REGEX.test(normalized)
  ) {
    throw new ApiError(400, 'Message contains unsafe HTML or script markup');
  }

  return normalized;
}

export function validateSendChatPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  if (body.text === undefined || body.text === null) {
    throw new ApiError(400, 'Message text is required');
  }

  const text = sanitizeChatText(body.text);
  return { text };
}

export function validateChatHistoryQuery(query = {}) {
  let limit = DEFAULT_CHAT_HISTORY_LIMIT;
  if (query.limit !== undefined && query.limit !== '') {
    const rawLimit = String(query.limit).trim();
    if (!POSITIVE_INT_REGEX.test(rawLimit)) {
      throw new ApiError(400, `limit must be an integer between 1 and ${MAX_CHAT_HISTORY_LIMIT}`);
    }
    limit = Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_CHAT_HISTORY_LIMIT) {
      throw new ApiError(400, `limit must be an integer between 1 and ${MAX_CHAT_HISTORY_LIMIT}`);
    }
  }

  let beforeCursor = null;
  if (query.before !== undefined && query.before !== '') {
    const rawBefore = String(query.before).trim();
    if (OBJECT_ID_REGEX.test(rawBefore) && mongoose.Types.ObjectId.isValid(rawBefore)) {
      beforeCursor = { type: 'id', value: new mongoose.Types.ObjectId(rawBefore) };
    } else {
      const parsedDate = new Date(rawBefore);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new ApiError(400, 'before must be a valid message ID or ISO timestamp');
      }
      beforeCursor = { type: 'date', value: parsedDate };
    }
  }

  return { limit, beforeCursor };
}
