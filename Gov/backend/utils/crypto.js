const crypto = require('crypto');
const { getAadhaarHmacSecret } = require('../config/env');

/**
 * Normalize a 12-digit Aadhaar input or return null if invalid.
 */
function normalizeAadhaar(raw) {
  if (raw === undefined || raw === null) return null;
  const digits = String(raw).replace(/[\s-]+/g, '').trim();
  if (!/^[0-9]{12}$/.test(digits)) return null;
  return digits;
}

/**
 * Normalize a 10-digit Indian mobile number or return null if invalid.
 */
function normalizeMobile(raw) {
  if (raw === undefined || raw === null) return null;
  const digits = String(raw).replace(/\D/g, '').trim();
  // Support 10-digit mobile or +91 prefixed 12-digit input cleanly
  const normalized = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^[0-9]{10}$/.test(normalized)) return null;
  return normalized;
}

/**
 * Return display-safe masked Aadhaar representation (e.g., xxxx-xxxx-1234).
 */
function maskAadhaar(digitsOrLast4) {
  if (!digitsOrLast4) return 'xxxx-xxxx-xxxx';
  const clean = String(digitsOrLast4).replace(/\D/g, '');
  if (clean.length < 4) return 'xxxx-xxxx-xxxx';
  return `xxxx-xxxx-${clean.slice(-4)}`;
}

/**
 * Deterministic keyed HMAC-SHA256 digest of a 12-digit Aadhaar for unique indexing and lookup.
 */
function hashAadhaar(digits) {
  const normalized = normalizeAadhaar(digits);
  if (!normalized) {
    throw new Error('Cannot hash invalid Aadhaar number');
  }
  return crypto
    .createHmac('sha256', getAadhaarHmacSecret())
    .update(normalized)
    .digest('hex');
}

/**
 * Cryptographically secure 6-digit numeric OTP.
 */
function generateNumericOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Cryptographically secure temporary officer credential with uppercase, lowercase, and digits.
 */
function generateSecurePassword(length = 12) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const chars = [
    upper[crypto.randomInt(0, upper.length)],
    lower[crypto.randomInt(0, lower.length)],
    digits[crypto.randomInt(0, digits.length)],
  ];
  for (let i = chars.length; i < length; i += 1) {
    chars.push(all[crypto.randomInt(0, all.length)]);
  }
  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/**
 * Compute SHA-256 hex digest for OTPs and single-use verification tokens.
 */
function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

/**
 * Generate cryptographically strong opaque token string.
 */
function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Constant-time hex string equality check.
 */
function timingSafeEqualHex(hexA, hexB) {
  if (!hexA || !hexB || typeof hexA !== 'string' || typeof hexB !== 'string') {
    return false;
  }
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Enforce baseline password policy across citizen registration and password resets.
 */
function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    return { valid: false, message: 'Password must be a text string.' };
  }
  if (password.length < 8 || password.length > 128) {
    return { valid: false, message: 'Password must be between 8 and 128 characters.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one letter and one number.' };
  }
  return { valid: true };
}

module.exports = {
  normalizeAadhaar,
  normalizeMobile,
  maskAadhaar,
  hashAadhaar,
  generateNumericOtp,
  generateSecurePassword,
  sha256Hex,
  generateOpaqueToken,
  timingSafeEqualHex,
  validatePasswordStrength,
};
