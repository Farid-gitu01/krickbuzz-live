import { getEnv } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-flash-lite-latest';
export const DEFAULT_GEMINI_TIMEOUT_MS = 15000;

export function isGeminiConfigured(config = getEnv()) {
  const rawKey = String(config?.geminiApiKey || '').trim();
  return Boolean(rawKey && !rawKey.startsWith('replace_'));
}

export async function callGeminiGenerateContent({
  systemInstruction,
  userContent,
  temperature = 0.2,
  maxOutputTokens = 200,
  responseMimeType = 'text/plain',
  timeoutMs = DEFAULT_GEMINI_TIMEOUT_MS,
  model = DEFAULT_GEMINI_MODEL,
  config = getEnv(),
  fetchImpl = globalThis.fetch,
}) {
  if (!isGeminiConfigured(config)) {
    throw new ApiError(503, 'Gemini AI service is not configured.');
  }

  if (typeof fetchImpl !== 'function') {
    throw new ApiError(503, 'HTTP client for Gemini AI is unavailable.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userContent }],
      },
    ],
    generationConfig: {
      temperature,
      maxOutputTokens,
      responseMimeType,
    },
  });

  const deadlineMs = Date.now() + timeoutMs;
  let response = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) {
      throw new ApiError(503, 'AI service request timed out. Please try again shortly.');
    }

    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': config.geminiApiKey,
        },
        body: requestBody,
        signal: AbortSignal.timeout(remainingMs),
      });
    } catch (error) {
      const isTimeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      const err = new ApiError(
        503,
        isTimeout
          ? 'AI service request timed out. Please try again shortly.'
          : 'Unable to reach AI service. Please try again shortly.'
      );
      err.code = isTimeout ? 'GEMINI_TIMEOUT' : 'GEMINI_NETWORK_ERROR';
      throw err;
    }

    const isTransient =
      response.status === 502 || response.status === 503 || response.status === 504;
    if (!response.ok && isTransient && attempt === 0 && deadlineMs - Date.now() >= 1000) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      continue;
    }

    break;
  }

  if (!response.ok) {
    const status = response.status === 429 ? 429 : 503;
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'gemini_http_error',
        model,
        httpStatus: response.status,
        category: status === 429 ? 'RATE_LIMITED' : 'PROVIDER_ERROR',
        timestamp: new Date().toISOString(),
      })
    );
    const message =
      response.status === 429
        ? 'AI service is busy right now. Please wait a moment and try again.'
        : 'AI service is temporarily unavailable. Please try again shortly.';
    const err = new ApiError(status, message);
    err.code = `GEMINI_HTTP_${response.status}`;
    throw err;
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    const err = new ApiError(503, 'AI service returned an unreadable response.');
    err.code = 'GEMINI_INVALID_JSON';
    throw err;
  }

  if (payload?.promptFeedback?.blockReason) {
    const err = new ApiError(422, 'The request could not be processed by AI safety filters.');
    err.code = 'GEMINI_SAFETY_BLOCKED';
    throw err;
  }

  const candidate = Array.isArray(payload?.candidates) ? payload.candidates[0] : null;
  const parts = candidate?.content?.parts;
  const text = Array.isArray(parts)
    ? parts
        .map((part) => (typeof part?.text === 'string' ? part.text : ''))
        .join('')
        .trim()
    : '';

  if (!text) {
    const err = new ApiError(503, 'AI service returned an empty response.');
    err.code = 'GEMINI_EMPTY_RESPONSE';
    throw err;
  }

  return {
    text,
    model,
    finishReason: candidate?.finishReason || 'UNKNOWN',
  };
}
