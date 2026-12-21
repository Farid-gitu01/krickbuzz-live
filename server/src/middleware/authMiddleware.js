import { User } from '../models/User.js';
import { formatSafeUser, verifyAuthToken } from '../services/authService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token is required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token is required');
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired authentication token');
  }

  const userId = payload?.sub || payload?.userId;
  if (!userId) {
    throw new ApiError(401, 'Invalid authentication token payload');
  }

  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'User account is inactive or no longer exists');
  }

  req.user = formatSafeUser(user);
  next();
});

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'Forbidden: insufficient permissions'));
    }

    return next();
  };
}
