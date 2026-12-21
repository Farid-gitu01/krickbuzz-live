import { isDatabaseReady } from '../config/database.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { broadcastChatMessage } from '../websocket/wsHub.js';
import { isAiModerationConfigured, moderateChatMessage } from './aiModerationService.js';
import { assertChatRateLimit } from './chatRateLimitService.js';

function toSafeDisplayName(rawName) {
  const cleaned = String(rawName || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 80);
  return cleaned || 'Fan';
}

function serializeChatDoc(doc) {
  return {
    id: String(doc._id || doc.id),
    matchId: doc.matchId,
    userId: String(doc.userId),
    displayName: doc.displayName,
    text: doc.text,
    moderationStatus: doc.moderationStatus || 'approved',
    moderationSource: doc.moderationMetadata?.source || doc.moderationSource || 'unconfigured',
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
  };
}

export async function getMatchChatHistory({ matchId, limit = 50, beforeCursor = null }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const matchExists = await Match.exists({ _id: matchId });
  if (!matchExists) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  const filter = {
    matchId,
    moderationStatus: 'approved',
  };

  if (beforeCursor?.type === 'id') {
    filter._id = { $lt: beforeCursor.value };
  } else if (beforeCursor?.type === 'date') {
    filter.createdAt = { $lt: beforeCursor.value };
  }

  const rawDocs = await ChatMessage.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = rawDocs.length > limit;
  const pageDocs = hasMore ? rawDocs.slice(0, limit) : rawDocs;
  const chronological = pageDocs.reverse().map(serializeChatDoc);
  const nextCursor = hasMore && chronological.length > 0 ? chronological[0].id : null;

  return {
    matchId,
    messages: chronological,
    moderationConfigured: isAiModerationConfigured(),
    pagination: {
      limit,
      hasMore,
      nextCursor,
    },
  };
}

export async function postMatchChatMessage({
  matchId,
  user,
  text,
  moderationOptions = {},
}) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const matchExists = await Match.exists({ _id: matchId });
  if (!matchExists) {
    throw new ApiError(404, `Match not found: ${matchId}`);
  }

  // Reserve rate-limit slot atomically in memory before awaiting moderation or persistence.
  const rateLimit = assertChatRateLimit({
    userId: user.id,
    matchId,
  });

  // Evaluate moderation synchronously before any persistence or WebSocket broadcast.
  const moderation = await moderateChatMessage(text, moderationOptions);

  const saved = await ChatMessage.create({
    matchId,
    userId: user.id,
    displayName: toSafeDisplayName(user.name),
    text,
    moderationStatus: 'approved',
    moderationMetadata: {
      source: moderation.moderationSource,
      provider: moderation.provider,
      category: moderation.category,
      checkedAt: new Date(),
    },
  });

  const chatMessage = saved.toJSON();

  // Broadcast strictly AFTER MongoDB persistence succeeds.
  try {
    broadcastChatMessage(matchId, chatMessage);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'ws_chat_broadcast_error',
        matchId,
        message: error.message,
        timestamp: new Date().toISOString(),
      })
    );
  }

  return {
    chatMessage,
    rateLimit,
    moderation: {
      configured: moderation.configured,
      source: moderation.moderationSource,
    },
  };
}
