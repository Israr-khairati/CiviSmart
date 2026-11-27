const dotenv = require('dotenv');

dotenv.config();

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
];

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

function isTest() {
  return process.env.NODE_ENV === 'test';
}

/**
 * Resolve required JWT signing secret; throws in production if missing or default.
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (isProduction()) {
    throw new Error('FATAL: JWT_SECRET must be set (>= 16 chars) in production.');
  }
  if (secret) return secret;
  return 'civismart-local-dev-jwt-secret-change-me';
}

/**
 * Resolve keyed HMAC secret used to hash Aadhaar numbers without plaintext storage.
 */
function getAadhaarHmacSecret() {
  const secret = process.env.AADHAAR_HMAC_SECRET || process.env.JWT_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (isProduction()) {
    throw new Error('FATAL: AADHAAR_HMAC_SECRET (or strong JWT_SECRET) must be set in production.');
  }
  if (secret) return secret;
  return 'civismart-local-dev-aadhaar-hmac-change-me';
}

/**
 * Parse allowed CORS origins from CORS_ORIGINS comma-separated env variable.
 * Refuses wildcard origins in production.
 */
function getAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS;
  if (!raw || !raw.trim()) {
    return isProduction() ? [] : DEFAULT_DEV_ORIGINS;
  }

  const parsed = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => Boolean(origin) && origin !== '*');

  return parsed;
}

/**
 * Validate critical runtime environment configuration before starting the HTTP server.
 */
function validateEnv() {
  if (isTest()) return;

  if (isProduction()) {
    const required = ['MONGO_URI', 'JWT_SECRET', 'CORS_ORIGINS'];
    const missing = required.filter((key) => !process.env[key] || !process.env[key].trim());
    if (missing.length > 0) {
      throw new Error(`FATAL: Missing required production environment variables: ${missing.join(', ')}`);
    }
    if (process.env.JWT_SECRET.length < 32) {
      throw new Error('FATAL: JWT_SECRET must be at least 32 characters in production.');
    }
    if (getAllowedOrigins().length === 0) {
      throw new Error('FATAL: CORS_ORIGINS must specify at least one explicit origin in production (wildcards disallowed).');
    }
  }
}

module.exports = {
  isProduction,
  isTest,
  getJwtSecret,
  getAadhaarHmacSecret,
  getAllowedOrigins,
  validateEnv,
};
