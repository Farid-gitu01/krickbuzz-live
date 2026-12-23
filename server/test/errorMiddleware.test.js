import test from 'node:test';
import assert from 'node:assert/strict';
import { createErrorMiddleware } from '../src/middleware/errorMiddleware.js';

function runMiddleware(config, error) {
  let responseBody;
  let responseStatus;
  const response = {
    status(status) {
      responseStatus = status;
      return this;
    },
    json(body) {
      responseBody = body;
    },
  };

  const originalError = console.error;
  console.error = () => {};
  try {
    createErrorMiddleware(config)(error, {}, response, () => {});
  } finally {
    console.error = originalError;
  }
  return { status: responseStatus, body: responseBody };
}

test('internal errors never expose implementation details or stack traces in development', () => {
  const error = new Error('sensitive backend detail');
  error.stack = 'sensitive stack trace';

  const response = runMiddleware({ isDevelopment: true }, error);

  assert.equal(response.status, 500);
  assert.deepEqual(response.body, {
    status: 'error',
    message: 'Internal server error',
  });
});
