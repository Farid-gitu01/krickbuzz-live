import { ApiError } from '../utils/ApiError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

export function validateEmail(email, fieldLabel = 'email') {
  if (typeof email !== 'string' || !email.trim()) {
    throw new ApiError(400, `Valid ${fieldLabel} is required`);
  }

  const normalized = normalizeEmail(email);
  if (!EMAIL_REGEX.test(normalized)) {
    throw new ApiError(400, `Invalid ${fieldLabel} format`);
  }

  return normalized;
}

export function validateName(name, fieldLabel = 'name') {
  if (typeof name !== 'string' || !name.trim()) {
    throw new ApiError(400, `Valid ${fieldLabel} is required`);
  }

  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 80) {
    throw new ApiError(400, `${fieldLabel} must be between 2 and 80 characters`);
  }

  return trimmed;
}

export function validatePassword(password, fieldLabel = 'password') {
  if (typeof password !== 'string' || password.length === 0) {
    throw new ApiError(400, `${fieldLabel} is required`);
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new ApiError(400, `${fieldLabel} must be at least ${MIN_PASSWORD_LENGTH} characters long`);
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new ApiError(400, `${fieldLabel} must not exceed ${MAX_PASSWORD_LENGTH} characters`);
  }

  return password;
}

export function validateSignupPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  // Only allow explicit public signup fields; never allow role or isActive assignment.
  return {
    name: validateName(body.name, 'name'),
    email: validateEmail(body.email, 'email'),
    password: validatePassword(body.password, 'password'),
  };
}

export function validateLoginPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  const email = validateEmail(body.email, 'email');
  if (typeof body.password !== 'string' || body.password.length === 0) {
    throw new ApiError(400, 'Password is required');
  }

  return {
    email,
    password: body.password,
  };
}
