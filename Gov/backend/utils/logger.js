const SENSITIVE_KEY_PATTERN =
  /^(password|passwd|newPassword|currentPassword|generatedPassword|otp|otpHash|token|verificationToken|verificationTokenHash|refreshToken|adharNumber|adharHash|aadhaar|authorization|cookie|secret|apiKey|GEMINI_API_KEY|TWILIO_AUTH_TOKEN)$/i;

/**
 * Recursively redact sensitive values from log metadata objects.
 */
function redactValue(value, keyName = '', depth = 0) {
  if (depth > 5) return '[Truncated]';

  if (SENSITIVE_KEY_PATTERN.test(keyName)) {
    return '[REDACTED]';
  }

  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    // Mask standalone 12-digit numbers that resemble raw Aadhaar values in log messages
    return value.replace(/\b\d{8}(\d{4})\b/g, 'xxxx-xxxx-$1');
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactValue(value.message),
      ...(process.env.NODE_ENV === 'development' && value.stack ? { stack: value.stack } : {}),
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, '', depth + 1));
  }

  if (typeof value === 'object') {
    const sanitized = {};
    for (const [k, v] of Object.entries(value)) {
      sanitized[k] = redactValue(v, k, depth + 1);
    }
    return sanitized;
  }

  return value;
}

function writeLog(level, message, meta = {}) {
  if (level === 'debug' && (process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test')) {
    return;
  }

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: redactValue(String(message)),
    ...(meta && Object.keys(meta).length > 0 ? { meta: redactValue(meta) } : {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error' || level === 'warn') {
    process.stderr.write(`${line}\n`);
  } else {
    process.stdout.write(`${line}\n`);
  }
}

module.exports = {
  info: (msg, meta) => writeLog('info', msg, meta),
  warn: (msg, meta) => writeLog('warn', msg, meta),
  error: (msg, meta) => writeLog('error', msg, meta),
  debug: (msg, meta) => writeLog('debug', msg, meta),
  redactValue,
};
