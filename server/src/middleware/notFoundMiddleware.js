import { ApiError } from '../utils/ApiError.js';

export function notFoundMiddleware(req, _res, next) {
  const path = (req.originalUrl || req.url || '/').split('?')[0];
  next(new ApiError(404, `Route not found: ${req.method} ${path}`));
}
