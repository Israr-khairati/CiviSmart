const crypto = require('crypto');

/**
 * Recursively strip keys beginning with '$' or containing '.' to block NoSQL operator injection.
 */
function stripUnsafeKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item));
  }
  if (value && typeof value === 'object') {
    const cleaned = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      cleaned[key] = stripUnsafeKeys(val);
    }
    return cleaned;
  }
  return value;
}

/**
 * Attach correlation requestId header and sanitize request inputs.
 */
function requestContextAndSanitize(req, res, next) {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(incomingId)
      ? incomingId
      : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  if (req.body && typeof req.body === 'object') {
    req.body = stripUnsafeKeys(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripUnsafeKeys(req.params);
  }
  // Express 5 parses the query again on every read, so replace the getter with the cleaned value
  Object.defineProperty(req, 'query', {
    value: stripUnsafeKeys({ ...req.query }),
    writable: true,
    configurable: true,
    enumerable: true,
  });

  next();
}

module.exports = { requestContextAndSanitize, stripUnsafeKeys };
