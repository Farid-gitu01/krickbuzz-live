import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverEnvPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: serverEnvPath, quiet: true });

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'production']);

function parsePort(rawPort) {
  if (rawPort === undefined || rawPort === '') {
    return 5000;
  }

  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid PORT "${rawPort}". Must be an integer between 1 and 65535.`);
  }

  return parsed;
}

function parseClientUrl(rawUrl, nodeEnv) {
  const value = (rawUrl || '').trim();
  if (!value) {
    if (nodeEnv === 'production') {
      throw new Error('CLIENT_URL is required in production.');
    }
    return 'http://localhost:5173';
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid CLIENT_URL "${value}". Must be a valid HTTP or HTTPS URL.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid CLIENT_URL "${value}". Protocol must be http or https.`);
  }

  return parsed.origin;
}

function parseMongoUri(rawUri, nodeEnv) {
  const value = (rawUri || '').trim();
  if (!value) {
    if (nodeEnv === 'production') {
      throw new Error('MONGODB_URI is required in production.');
    }
    return '';
  }

  if (!value.startsWith('mongodb://') && !value.startsWith('mongodb+srv://')) {
    throw new Error('Invalid MONGODB_URI. Must start with "mongodb://" or "mongodb+srv://".');
  }

  return value;
}

function parseJwtSecret(rawSecret, nodeEnv) {
  const value = (rawSecret || '').trim();
  if (!value) {
    if (nodeEnv === 'production') {
      throw new Error('JWT_SECRET is required in production.');
    }
    return 'dev-only-jwt-secret-change-in-production';
  }

  if (nodeEnv === 'production' && value.length < 16) {
    throw new Error('JWT_SECRET must be at least 16 characters long in production.');
  }

  return value;
}

function parseBooleanFlag(rawValue, defaultValue, fieldName) {
  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }

  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') {
    return true;
  }
  if (normalized === 'false' || normalized === '0') {
    return false;
  }

  throw new Error(`Invalid ${fieldName} "${rawValue}". Must be "true" or "false".`);
}

function parseSimulatorInterval(rawInterval) {
  if (rawInterval === undefined || rawInterval === '') {
    return 3000;
  }

  const parsed = Number(rawInterval);
  if (!Number.isInteger(parsed) || parsed < 100 || parsed > 60000) {
    throw new Error(
      `Invalid SIMULATOR_INTERVAL_MS "${rawInterval}". Must be an integer between 100 and 60000.`
    );
  }

  return parsed;
}

export function loadEnv(source = process.env) {
  const nodeEnv = (source.NODE_ENV || 'development').trim();
  if (!ALLOWED_NODE_ENVS.has(nodeEnv)) {
    throw new Error(
      `Invalid NODE_ENV "${nodeEnv}". Allowed values: ${Array.from(ALLOWED_NODE_ENVS).join(', ')}.`
    );
  }

  return Object.freeze({
    nodeEnv,
    isProduction: nodeEnv === 'production',
    isDevelopment: nodeEnv === 'development',
    port: parsePort(source.PORT),
    clientUrl: parseClientUrl(source.CLIENT_URL, nodeEnv),
    mongoUri: parseMongoUri(source.MONGODB_URI, nodeEnv),
    jwtSecret: parseJwtSecret(source.JWT_SECRET, nodeEnv),
    geminiApiKey: (source.GEMINI_API_KEY || '').trim(),
    simulatorEnabled: parseBooleanFlag(
      source.SIMULATOR_ENABLED,
      nodeEnv === 'development',
      'SIMULATOR_ENABLED'
    ),
    simulatorIntervalMs: parseSimulatorInterval(source.SIMULATOR_INTERVAL_MS),
  });
}

let cachedEnv = null;

export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = loadEnv();
  }
  return cachedEnv;
}
