import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import { validateMatchIdParam } from './matchValidator.js';

const POSITIVE_INT_REGEX = /^\d+$/;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const ALLOWED_USER_ROLE_FILTERS = new Set(['all', 'fan', 'admin']);
const ALLOWED_USER_STATUS_FILTERS = new Set(['all', 'active', 'inactive']);

function parsePagination(query = {}, defaultLimit = 20, maxLimit = 50) {
  let page = 1;
  if (query.page !== undefined && query.page !== '') {
    const rawPage = String(query.page).trim();
    if (!POSITIVE_INT_REGEX.test(rawPage) || Number(rawPage) < 1) {
      throw new ApiError(400, 'page must be a positive integer');
    }
    page = Number(rawPage);
  }

  let limit = defaultLimit;
  if (query.limit !== undefined && query.limit !== '') {
    const rawLimit = String(query.limit).trim();
    if (!POSITIVE_INT_REGEX.test(rawLimit)) {
      throw new ApiError(400, `limit must be an integer between 1 and ${maxLimit}`);
    }
    limit = Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
      throw new ApiError(400, `limit must be an integer between 1 and ${maxLimit}`);
    }
  }

  return { page, limit };
}

export function validateAdminUsersQuery(query = {}) {
  const { page, limit } = parsePagination(query, 20, 50);

  const search =
    query.search !== undefined && query.search !== ''
      ? String(query.search).trim().slice(0, 80)
      : '';

  const role =
    query.role !== undefined && query.role !== ''
      ? String(query.role).trim().toLowerCase()
      : 'all';
  if (!ALLOWED_USER_ROLE_FILTERS.has(role)) {
    throw new ApiError(400, 'role filter must be one of: all, fan, admin');
  }

  const status =
    query.status !== undefined && query.status !== ''
      ? String(query.status).trim().toLowerCase()
      : 'all';
  if (!ALLOWED_USER_STATUS_FILTERS.has(status)) {
    throw new ApiError(400, 'status filter must be one of: all, active, inactive');
  }

  return { search, role, status, page, limit };
}

export function validateUserIdParam(rawId) {
  if (typeof rawId !== 'string' || !OBJECT_ID_REGEX.test(rawId.trim()) || !mongoose.Types.ObjectId.isValid(rawId.trim())) {
    throw new ApiError(400, 'Invalid user ID format');
  }
  return rawId.trim();
}

export function validateUpdateUserStatusPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  if (body.role !== undefined) {
    throw new ApiError(403, 'User roles cannot be modified through this endpoint');
  }

  if (typeof body.isActive !== 'boolean') {
    throw new ApiError(400, 'isActive must be a boolean');
  }

  return { isActive: body.isActive };
}

export function validateAdminChatQuery(query = {}) {
  const { page, limit } = parsePagination(query, 25, 50);

  const matchId =
    query.matchId !== undefined && query.matchId !== '' && query.matchId !== 'all'
      ? validateMatchIdParam(query.matchId)
      : '';

  const search =
    query.search !== undefined && query.search !== ''
      ? String(query.search).trim().slice(0, 80)
      : '';

  return { matchId, search, page, limit };
}
