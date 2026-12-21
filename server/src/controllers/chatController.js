import {
  getMatchChatHistory,
  postMatchChatMessage,
} from '../services/chatService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  validateChatHistoryQuery,
  validateSendChatPayload,
} from '../validators/chatValidator.js';
import { validateMatchIdParam } from '../validators/matchValidator.js';

export const getMatchChatController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const { limit, beforeCursor } = validateChatHistoryQuery(req.query);
  const result = await getMatchChatHistory({ matchId, limit, beforeCursor });
  res.status(200).json(result);
});

export const postMatchChatController = asyncHandler(async (req, res) => {
  const matchId = validateMatchIdParam(req.params.id);
  const { text } = validateSendChatPayload(req.body);
  const moderationOptions = req.app?.locals?.chatModerationOptions || {};

  const result = await postMatchChatMessage({
    matchId,
    user: req.user,
    text,
    moderationOptions,
  });

  res.status(201).json(result);
});
