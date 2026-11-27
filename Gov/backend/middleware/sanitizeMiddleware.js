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
  // Mutate req.query keys in-place in Express 5 where req.query is a getter
  if (req.query && typeof req.query === 'object') {
    for (const key of Object.keys(req.query)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete req.query[key];
      } else {
        req.query[key] = stripUnsafeKeys(req.query[key]);
      }
    }
  }

  next();
}

module.exports = { requestContextAndSanitize, stripUnsafeKeys };
