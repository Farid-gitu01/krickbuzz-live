import { getEnv } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

function sanitizeErrorText(text) {
  if (typeof text !== 'string') {
    return 'Internal server error';
  }
  return text.replace(/\/\/[^@\s]+@/g, '//***:***@');
}

export function createErrorMiddleware(config = getEnv()) {
  return (err, _req, res, _next) => {
    let statusCode = 500;
    let message = 'Internal server error';
    let details = null;

    if (err instanceof ApiError) {
      statusCode = err.statusCode;
      message = sanitizeErrorText(err.message);
      details = statusCode < 500 ? err.details : null;
    } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      statusCode = 400;
      message = 'Invalid JSON payload';
    } else if (err?.name === 'ValidationError') {
      statusCode = 400;
      message = 'Validation failed';
    } else if (err?.name === 'CastError') {
      statusCode = 400;
      message = 'Invalid identifier format';
    } else if (err?.code === 11000) {
      statusCode = 409;
      message = 'Duplicate value already exists';
    } else if (err?.statusCode && Number.isInteger(err.statusCode)) {
      statusCode = err.statusCode;
      if (statusCode < 500) {
        message = sanitizeErrorText(err.message);
      }
    }

    if (statusCode >= 500) {
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'unhandled_request_error',
          statusCode,
          message: sanitizeErrorText(err?.message || 'Unknown error'),
          timestamp: new Date().toISOString(),
        })
      );
    }

    const response = {
      status: statusCode >= 400 && statusCode < 500 ? 'fail' : 'error',
      message,
    };

    if (details) {
      response.details = details;
    }

    res.status(statusCode).json(response);
  };
}

export function errorMiddleware(err, req, res, next) {
  return createErrorMiddleware()(err, req, res, next);
}
