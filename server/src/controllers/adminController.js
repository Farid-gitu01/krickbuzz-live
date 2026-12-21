import {
  getAdminOverview,
  listAdminChatMessages,
  listAdminUsers,
  updateAdminUserStatus,
} from '../services/adminService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  validateAdminChatQuery,
  validateAdminUsersQuery,
  validateUpdateUserStatusPayload,
  validateUserIdParam,
} from '../validators/adminValidator.js';

export const getAdminOverviewController = asyncHandler(async (_req, res) => {
  const result = await getAdminOverview();
  res.status(200).json(result);
});

export const listAdminUsersController = asyncHandler(async (req, res) => {
  const query = validateAdminUsersQuery(req.query);
  const result = await listAdminUsers(query);
  res.status(200).json(result);
});

export const updateAdminUserStatusController = asyncHandler(async (req, res) => {
  const targetUserId = validateUserIdParam(req.params.id);
  const { isActive } = validateUpdateUserStatusPayload(req.body);
  const result = await updateAdminUserStatus({
    actingAdminId: req.user.id,
    targetUserId,
    isActive,
  });
  res.status(200).json(result);
});

export const listAdminChatMessagesController = asyncHandler(async (req, res) => {
  const query = validateAdminChatQuery(req.query);
  const result = await listAdminChatMessages(query);
  res.status(200).json(result);
});
