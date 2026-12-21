import { MATCH_ID_REGEX } from '../models/Match.js';

const NON_NEGATIVE_INT_REGEX = /^\d+$/;

export function parseAndValidateWsRequest(rawUrl) {
  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl || '/', 'http://localhost');
  } catch {
    return { valid: false, statusCode: 400, reason: 'Malformed WebSocket URL' };
  }

  if (parsedUrl.pathname !== '/ws') {
    return { valid: false, statusCode: 404, reason: 'WebSocket endpoint not found' };
  }

  const rawMatchId = parsedUrl.searchParams.get('matchId');
  if (!rawMatchId || !MATCH_ID_REGEX.test(rawMatchId.trim())) {
    return { valid: false, statusCode: 400, reason: 'Valid matchId query parameter is required' };
  }

  const rawSince = parsedUrl.searchParams.get('since');
  let since = 0;
  if (rawSince !== null && rawSince !== '') {
    const trimmed = rawSince.trim();
    if (!NON_NEGATIVE_INT_REGEX.test(trimmed)) {
      return { valid: false, statusCode: 400, reason: 'since must be a non-negative integer' };
    }
    since = Number(trimmed);
    if (!Number.isSafeInteger(since) || since < 0) {
      return { valid: false, statusCode: 400, reason: 'since must be a valid non-negative integer' };
    }
  }

  return {
    valid: true,
    matchId: rawMatchId.trim(),
    since,
  };
}

export function isOriginAllowed(origin, config) {
  if (!config?.isProduction) {
    if (!origin) {
      return true;
    }
    try {
      const parsed = new URL(origin);
      return (
        parsed.origin === config.clientUrl ||
        parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1'
      );
    } catch {
      return false;
    }
  }

  if (!origin) {
    return false;
  }

  try {
    return new URL(origin).origin === config.clientUrl;
  } catch {
    return false;
  }
}
