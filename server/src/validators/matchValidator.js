import {
  MATCH_FORMATS,
  MATCH_ID_REGEX,
  MATCH_STATUSES,
  TOSS_DECISIONS,
} from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';

const IMMUTABLE_FIELDS = new Set([
  '_id',
  'id',
  'isDemo',
  'lastSequence',
  'simulationState',
  'createdAt',
  'updatedAt',
]);

function requireNonEmptyString(value, fieldName, minLen, maxLen) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ApiError(400, `${fieldName} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    throw new ApiError(400, `${fieldName} must be between ${minLen} and ${maxLen} characters`);
  }
  return trimmed;
}

function validateOptionalLogo(logo, fieldName) {
  if (logo === undefined || logo === null || logo === '') {
    return '';
  }
  if (typeof logo !== 'string') {
    throw new ApiError(400, `${fieldName} must be a string URL`);
  }
  const trimmed = logo.trim();
  if (!trimmed) {
    return '';
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ApiError(400, `${fieldName} must be a valid HTTP or HTTPS URL`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ApiError(400, `${fieldName} must use HTTP or HTTPS`);
  }
  return trimmed;
}

function validateTeam(team, label) {
  if (!team || typeof team !== 'object' || Array.isArray(team)) {
    throw new ApiError(400, `${label} must be an object`);
  }

  return {
    name: requireNonEmptyString(team.name, `${label}.name`, 2, 80),
    shortName: requireNonEmptyString(team.shortName, `${label}.shortName`, 2, 10).toUpperCase(),
    logo: validateOptionalLogo(team.logo, `${label}.logo`),
  };
}

function validateScheduledAt(value) {
  if (value === undefined || value === null || value === '') {
    throw new ApiError(400, 'scheduledAt is required');
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, 'scheduledAt must be a valid ISO date/time');
  }
  return date;
}

function validateCurrentInnings(value, format) {
  if (value === undefined || value === null) {
    return null;
  }
  if (!Number.isInteger(value) || value < 1) {
    throw new ApiError(400, 'currentInnings must be an integer >= 1 or null');
  }
  const maxInnings = format === 'Test' ? 4 : 2;
  if (value > maxInnings) {
    throw new ApiError(400, `currentInnings cannot exceed ${maxInnings} for ${format} matches`);
  }
  return value;
}

function validateToss(toss, teamAShort, teamBShort) {
  if (toss === undefined || toss === null) {
    return null;
  }
  if (typeof toss !== 'object' || Array.isArray(toss)) {
    throw new ApiError(400, 'toss must be an object or null');
  }

  const winnerShortName = requireNonEmptyString(
    toss.winnerShortName,
    'toss.winnerShortName',
    2,
    10
  ).toUpperCase();

  if (teamAShort && teamBShort && winnerShortName !== teamAShort && winnerShortName !== teamBShort) {
    throw new ApiError(
      400,
      `toss.winnerShortName must match either "${teamAShort}" or "${teamBShort}"`
    );
  }

  if (typeof toss.decision !== 'string' || !TOSS_DECISIONS.includes(toss.decision)) {
    throw new ApiError(400, `toss.decision must be one of: ${TOSS_DECISIONS.join(', ')}`);
  }

  return {
    winnerShortName,
    decision: toss.decision,
  };
}

export function validateMatchIdParam(rawId) {
  if (typeof rawId !== 'string' || !MATCH_ID_REGEX.test(rawId.trim())) {
    throw new ApiError(400, 'Invalid match ID format');
  }
  return rawId.trim();
}

export function validateListMatchesQuery(query = {}) {
  const filters = {};

  if (query.status !== undefined && query.status !== '') {
    const status = String(query.status).trim();
    if (!MATCH_STATUSES.includes(status)) {
      throw new ApiError(400, `Invalid status filter. Allowed: ${MATCH_STATUSES.join(', ')}`);
    }
    filters.status = status;
  }

  if (query.tournament !== undefined && query.tournament !== '') {
    filters.tournament = String(query.tournament).trim();
  }

  if (query.search !== undefined && query.search !== '') {
    filters.search = String(query.search).trim().slice(0, 80);
  }

  const rawPage = query.page ?? '1';
  const page = Number(rawPage);
  if (!Number.isInteger(page) || page < 1) {
    throw new ApiError(400, 'page must be a positive integer');
  }

  const rawLimit = query.limit ?? '20';
  const limit = Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError(400, 'limit must be an integer between 1 and 50');
  }

  return {
    ...filters,
    page,
    limit,
  };
}

export function validateCreateMatchPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  let customId;
  if (body.id !== undefined && body.id !== '') {
    customId = validateMatchIdParam(body.id);
    if (customId === 'demo') {
      throw new ApiError(409, 'Match ID "demo" is reserved for the permanent demo match');
    }
  }

  const teamA = validateTeam(body.teamA, 'teamA');
  const teamB = validateTeam(body.teamB, 'teamB');

  if (teamA.shortName === teamB.shortName) {
    throw new ApiError(400, 'teamA.shortName and teamB.shortName must be different');
  }

  const format = body.format === undefined ? 'T20' : String(body.format).trim();
  if (!MATCH_FORMATS.includes(format)) {
    throw new ApiError(400, `format must be one of: ${MATCH_FORMATS.join(', ')}`);
  }

  const status = body.status === undefined ? 'upcoming' : String(body.status).trim();
  if (!MATCH_STATUSES.includes(status)) {
    throw new ApiError(400, `status must be one of: ${MATCH_STATUSES.join(', ')}`);
  }

  const location =
    body.location === undefined || body.location === null
      ? ''
      : requireNonEmptyString(String(body.location), 'location', 1, 120);

  const oversLimit =
    body.oversLimit === undefined || body.oversLimit === null
      ? format === 'ODI'
        ? 50
        : 20
      : Number(body.oversLimit);
  if (!Number.isInteger(oversLimit) || oversLimit < 1 || oversLimit > 50) {
    throw new ApiError(400, 'oversLimit must be an integer between 1 and 50');
  }

  return {
    ...(customId ? { id: customId } : {}),
    title: requireNonEmptyString(body.title, 'title', 3, 140),
    teamA,
    teamB,
    format,
    oversLimit,
    venue: requireNonEmptyString(body.venue, 'venue', 2, 120),
    location,
    tournament: requireNonEmptyString(body.tournament, 'tournament', 2, 120),
    status,
    scheduledAt: validateScheduledAt(body.scheduledAt),
    currentInnings: validateCurrentInnings(body.currentInnings, format),
    toss: validateToss(body.toss, teamA.shortName, teamB.shortName),
  };
}

export function validateUpdateMatchPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  const attemptedImmutable = Object.keys(body).filter((key) => IMMUTABLE_FIELDS.has(key));
  if (attemptedImmutable.length > 0) {
    throw new ApiError(
      400,
      `Immutable field(s) cannot be modified: ${attemptedImmutable.join(', ')}`
    );
  }

  const updates = {};

  if (body.title !== undefined) {
    updates.title = requireNonEmptyString(body.title, 'title', 3, 140);
  }
  if (body.teamA !== undefined) {
    updates.teamA = validateTeam(body.teamA, 'teamA');
  }
  if (body.teamB !== undefined) {
    updates.teamB = validateTeam(body.teamB, 'teamB');
  }
  if (body.format !== undefined) {
    const format = String(body.format).trim();
    if (!MATCH_FORMATS.includes(format)) {
      throw new ApiError(400, `format must be one of: ${MATCH_FORMATS.join(', ')}`);
    }
    updates.format = format;
  }
  if (body.venue !== undefined) {
    updates.venue = requireNonEmptyString(body.venue, 'venue', 2, 120);
  }
  if (body.location !== undefined) {
    updates.location =
      body.location === null || body.location === ''
        ? ''
        : requireNonEmptyString(String(body.location), 'location', 1, 120);
  }
  if (body.tournament !== undefined) {
    updates.tournament = requireNonEmptyString(body.tournament, 'tournament', 2, 120);
  }
  if (body.status !== undefined) {
    const status = String(body.status).trim();
    if (!MATCH_STATUSES.includes(status)) {
      throw new ApiError(400, `status must be one of: ${MATCH_STATUSES.join(', ')}`);
    }
    updates.status = status;
  }
  if (body.scheduledAt !== undefined) {
    updates.scheduledAt = validateScheduledAt(body.scheduledAt);
  }
  if (body.currentInnings !== undefined) {
    updates.currentInnings = validateCurrentInnings(
      body.currentInnings,
      updates.format ?? 'Test'
    );
  }
  if (body.toss !== undefined) {
    updates.toss = validateToss(body.toss);
  }
  if (body.oversLimit !== undefined) {
    const oversLimit = Number(body.oversLimit);
    if (!Number.isInteger(oversLimit) || oversLimit < 1 || oversLimit > 50) {
      throw new ApiError(400, 'oversLimit must be an integer between 1 and 50');
    }
    updates.oversLimit = oversLimit;
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, 'At least one valid updatable field is required');
  }

  return updates;
}
