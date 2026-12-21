import { getEnv } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const DEFAULT_GEMINI_MODERATION_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_MODERATION_TIMEOUT_MS = 8000;

const MODERATION_CATEGORIES = new Set([
  'safe',
  'abusive',
  'hateful',
  'threatening',
  'harassing',
  'harmful',
]);

const MODERATION_SYSTEM_INSTRUCTION = [
  'You are a strict live sports fan chat safety moderator.',
  'Classify the user message for abusive, hateful, threatening, harassing, sexually explicit, or otherwise clearly harmful content.',
  'Normal cricket excitement, team rivalry, banter, or mild frustration about gameplay without slurs, personal attacks, hate speech, threats, or harassment must be allowed.',
  'Do not rewrite, echo, or generate message text.',
  'Return strictly valid JSON matching: {"allowed": boolean, "category": "safe" | "abusive" | "hateful" | "threatening" | "harassing" | "harmful"}.',
].join(' ');

export function isAiModerationConfigured(config = getEnv()) {
  const rawKey = String(config?.geminiApiKey || '').trim();
  return Boolean(rawKey && !rawKey.startsWith('replace_'));
}

function applyLocalSafetyFallback(text) {
  const normalized = String(text || '').trim().toLowerCase();
  if (!normalized) {
    return { approved: false, category: 'harmful' };
  }

  const abusivePatterns = [
    /\b(kill|hurt|stab|shoot)\s+(?:you|him|her|them)\b/,
    /\b(hate)\s+(?:you|him|her|them|all)\b/,
    /\b(?:stupid|idiot|moron|dumb)\b/,
    /\b(?:bitch|slut|whore)\b/,
  ];

  if (abusivePatterns.some((pattern) => pattern.test(normalized))) {
    return { approved: false, category: 'abusive' };
  }

  return { approved: true, category: 'safe' };
}

function stripJsonCodeFences(rawText) {
  const trimmed = String(rawText || '').trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export function normalizeModerationDecision(providerPayload) {
  if (!providerPayload || typeof providerPayload !== 'object') {
    throw new Error('Empty moderation provider payload');
  }

  // If Gemini safety filters blocked the prompt outright, treat as disallowed harmful content.
  if (providerPayload.promptFeedback?.blockReason) {
    return {
      configured: true,
      approved: false,
      category: 'harmful',
      moderationSource: 'ai',
      provider: 'gemini',
    };
  }

  const candidate = Array.isArray(providerPayload.candidates)
    ? providerPayload.candidates[0]
    : null;

  if (candidate?.finishReason === 'SAFETY' || candidate?.finishReason === 'PROHIBITED_CONTENT') {
    return {
      configured: true,
      approved: false,
      category: 'harmful',
      moderationSource: 'ai',
      provider: 'gemini',
    };
  }

  const parts = candidate?.content?.parts;
  const rawText = Array.isArray(parts)
    ? parts
        .map((part) => (typeof part?.text === 'string' ? part.text : ''))
        .join('')
        .trim()
    : '';

  if (!rawText) {
    throw new Error('Missing structured text output from moderation provider');
  }

  let parsed;
  try {
    parsed = JSON.parse(stripJsonCodeFences(rawText));
  } catch {
    throw new Error('Malformed JSON moderation decision from provider');
  }

  if (!parsed || typeof parsed !== 'object' || typeof parsed.allowed !== 'boolean') {
    throw new Error('Moderation decision missing required boolean "allowed" field');
  }

  const rawCategory = String(parsed.category || '')
    .trim()
    .toLowerCase();
  const category = MODERATION_CATEGORIES.has(rawCategory)
    ? rawCategory
    : parsed.allowed
      ? 'safe'
      : 'harmful';

  return {
    configured: true,
    approved: parsed.allowed,
    category: parsed.allowed ? 'safe' : category === 'safe' ? 'harmful' : category,
    moderationSource: 'ai',
    provider: 'gemini',
  };
}

export async function moderateChatMessage(text, options = {}) {
  const config = options.config || getEnv();
  const configured = isAiModerationConfigured(config);

  if (!configured) {
    const fallback = applyLocalSafetyFallback(text);
    if (!fallback.approved) {
      throw new ApiError(
        422,
        'Your message was blocked because it violates fan chat community guidelines.'
      );
    }
    return {
      configured: false,
      approved: true,
      category: fallback.category,
      moderationSource: 'local-fallback',
      provider: 'local',
    };
  }

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new ApiError(503, 'Chat moderation HTTP client is unavailable.');
  }

  const model = options.model || DEFAULT_GEMINI_MODERATION_MODEL;
  const timeoutMs = Number.isInteger(options.timeoutMs)
    ? options.timeoutMs
    : DEFAULT_MODERATION_TIMEOUT_MS;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: MODERATION_SYSTEM_INSTRUCTION }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: JSON.stringify({ message: text }) }],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 120,
      responseMimeType: 'application/json',
    },
  });

  const deadlineMs = Date.now() + timeoutMs;
  let response = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) {
      throw new ApiError(503, 'Chat moderation timed out. Please try again in a moment.');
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
      console.warn(
        JSON.stringify({
          level: 'warn',
          event: isTimeout ? 'ai_moderation_timeout' : 'ai_moderation_network_error',
          provider: 'gemini',
          timestamp: new Date().toISOString(),
        })
      );
      throw new ApiError(503, 'Chat moderation timed out. Please try again in a moment.');
    }

    const isTransientHttp =
      response.status === 502 || response.status === 503 || response.status === 504;
    if (!response.ok && isTransientHttp && attempt === 0 && deadlineMs - Date.now() >= 1000) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      continue;
    }

    break;
  }

  if (!response.ok) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'ai_moderation_http_error',
        provider: 'gemini',
        statusCode: response.status,
        timestamp: new Date().toISOString(),
      })
    );
    throw new ApiError(503, 'Chat moderation service is temporarily unavailable. Please try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(503, 'Chat moderation received an unreadable response. Please try again.');
  }

  let decision;
  try {
    decision = normalizeModerationDecision(payload);
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'ai_moderation_malformed_response',
        provider: 'gemini',
        message: error.message,
        timestamp: new Date().toISOString(),
      })
    );
    throw new ApiError(503, 'Chat moderation could not verify this message. Please try again.');
  }

  if (!decision.approved) {
    throw new ApiError(
      422,
      'Your message was blocked because it violates fan chat community guidelines.'
    );
  }

  return decision;
}
