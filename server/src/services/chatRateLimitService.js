import { ApiError } from '../utils/ApiError.js';

export const CHAT_RATE_LIMIT_MAX_MESSAGES = 5;
export const CHAT_RATE_LIMIT_WINDOW_MS = 10_000;

/**
 * In-memory sliding-window tracker keyed by `${userId}:${matchId}`.
 * Note: Enforces strict single-process concurrency atomicity within one Node.js
 * instance. Horizontal multi-instance deployments would require a shared atomic
 * store (such as Redis or a coordinated rate-limit store).
 */
const userMatchWindows = new Map();
let checksSinceSweep = 0;

function pruneWindowTimestamps(timestamps, cutoffMs) {
  let firstValidIndex = 0;
  while (firstValidIndex < timestamps.length && timestamps[firstValidIndex] <= cutoffMs) {
    firstValidIndex += 1;
  }
  return firstValidIndex > 0 ? timestamps.slice(firstValidIndex) : timestamps;
}

function sweepExpiredEntries(cutoffMs) {
  for (const [key, timestamps] of userMatchWindows.entries()) {
    const active = pruneWindowTimestamps(timestamps, cutoffMs);
    if (active.length === 0) {
      userMatchWindows.delete(key);
    } else if (active.length !== timestamps.length) {
      userMatchWindows.set(key, active);
    }
  }
}

export function consumeChatRateLimit({
  userId,
  matchId,
  now = Date.now(),
  maxMessages = CHAT_RATE_LIMIT_MAX_MESSAGES,
  windowMs = CHAT_RATE_LIMIT_WINDOW_MS,
}) {
  const key = `${String(userId)}:${String(matchId)}`;
  const cutoffMs = now - windowMs;

  checksSinceSweep += 1;
  if (checksSinceSweep >= 100) {
    checksSinceSweep = 0;
    sweepExpiredEntries(cutoffMs);
  }

  const existing = userMatchWindows.get(key) || [];
  const active = pruneWindowTimestamps(existing, cutoffMs);

  if (active.length >= maxMessages) {
    userMatchWindows.set(key, active);
    const oldestActive = active[0];
    const retryAfterMs = Math.max(1, oldestActive + windowMs - now);
    const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));

    return {
      allowed: false,
      remaining: 0,
      limit: maxMessages,
      windowSeconds: Math.round(windowMs / 1000),
      retryAfterSeconds,
    };
  }

  const updated = [...active, now];
  userMatchWindows.set(key, updated);

  return {
    allowed: true,
    remaining: Math.max(0, maxMessages - updated.length),
    limit: maxMessages,
    windowSeconds: Math.round(windowMs / 1000),
    retryAfterSeconds: 0,
  };
}

export function assertChatRateLimit(params) {
  const result = consumeChatRateLimit(params);
  if (!result.allowed) {
    throw new ApiError(
      429,
      `Rate limit exceeded: maximum ${result.limit} messages per ${result.windowSeconds} seconds. Please wait ${result.retryAfterSeconds}s.`
    );
  }
  return result;
}

export function resetChatRateLimits() {
  userMatchWindows.clear();
  checksSinceSweep = 0;
}
