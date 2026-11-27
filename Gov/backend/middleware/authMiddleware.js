const jwt = require('jsonwebtoken');
const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const { getJwtSecret, isProduction } = require('../config/env');
const { generateOpaqueToken, timingSafeEqualHex, sha256Hex } = require('../utils/crypto');
const logger = require('../utils/logger');

const AUTH_COOKIE_NAME = 'civismart_token';
const XSRF_COOKIE_NAME = 'XSRF-TOKEN';

function signUserToken(user) {
  return jwt.sign(
    { id: user._id.toString(), tv: user.tokenVersion || 0 },
    getJwtSecret(),
    { expiresIn: '1h' }
  );
}

function getCookieBaseOptions() {
  const prod = isProduction() || process.env.COOKIE_SECURE === 'true';
  return {
    secure: prod,
    sameSite: 'lax',
    path: '/',
  };
}

function setAuthCookies(res, token) {
  const base = getCookieBaseOptions();
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...base,
    httpOnly: true,
    maxAge: 60 * 60 * 1000,
  });

  const csrfToken = generateOpaqueToken(24);
  res.cookie(XSRF_COOKIE_NAME, csrfToken, {
    ...base,
    httpOnly: false,
    maxAge: 60 * 60 * 1000,
  });

  return csrfToken;
}

function clearAuthCookies(res) {
  const base = getCookieBaseOptions();
  res.clearCookie(AUTH_COOKIE_NAME, { ...base, httpOnly: true });
  res.clearCookie(XSRF_COOKIE_NAME, { ...base, httpOnly: false });
}

function extractTokenFromRequest(req) {
  if (req.cookies && req.cookies[AUTH_COOKIE_NAME]) {
    return { token: req.cookies[AUTH_COOKIE_NAME], source: 'cookie' };
  }
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return { token: req.headers.authorization.split(' ')[1], source: 'bearer' };
  }
  return { token: null, source: null };
}

/**
 * Protect route with verified JWT from HttpOnly cookie or Bearer header,
 * plus double-submit CSRF validation for cookie-authenticated mutations.
 */
const protect = asyncHandler(async (req, res, next) => {
  const { token, source } = extractTokenFromRequest(req);

  if (!token) {
    res.status(401);
    throw new Error('Not authorized, no token');
  }

  // Enforce CSRF token header on state-changing cookie-authenticated requests
  const method = req.method.toUpperCase();
  if (source === 'cookie' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const cookieCsrf = req.cookies?.[XSRF_COOKIE_NAME];
    const headerCsrf = req.headers['x-xsrf-token'] || req.headers['x-csrf-token'];
    if (!cookieCsrf || !headerCsrf || !timingSafeEqualHex(sha256Hex(cookieCsrf), sha256Hex(String(headerCsrf)))) {
      res.status(403);
      throw new Error('Invalid CSRF token');
    }
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch (error) {
    logger.warn('Token verification failed', { requestId: req.requestId });
    res.status(401);
    throw new Error('Not authorized, invalid or expired session');
  }

  const user = await User.findById(decoded.id).select('-password -adharHash -adharNumber');
  if (!user) {
    res.status(401);
    throw new Error('Not authorized, user not found');
  }

  if (user.isSuspended) {
    res.status(403);
    throw new Error('Account is suspended. Contact your administrator.');
  }

  const currentVersion = user.tokenVersion || 0;
  if ((decoded.tv || 0) !== currentVersion) {
    res.status(401);
    throw new Error('Session has been revoked. Please sign in again.');
  }

  if (!user.permissions) {
    user.permissions = { canRead: true, canWrite: true, canDelete: false };
  } else {
    if (user.permissions.canRead === undefined) user.permissions.canRead = true;
    if (user.permissions.canWrite === undefined) user.permissions.canWrite = true;
    if (user.permissions.canDelete === undefined) user.permissions.canDelete = false;
  }

  req.user = user;
  logger.debug('Authenticated request', {
    requestId: req.requestId,
    userId: user._id.toString(),
    userType: user.userType,
  });
  next();
});

const admin = (req, res, next) => {
  if (req.user && req.user.userType === 'admin') {
    next();
  } else {
    res.status(403);
    throw new Error('Not authorized as an admin');
  }
};

const officer = (req, res, next) => {
  if (req.user && (req.user.userType === 'officer' || req.user.userType === 'admin')) {
    next();
  } else {
    res.status(403);
    throw new Error('Not authorized as an officer');
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.userType)) {
      res.status(403);
      throw new Error('User role is not authorized to access this route');
    }
    next();
  };
};

module.exports = {
  protect,
  admin,
  officer,
  authorize,
  signUserToken,
  setAuthCookies,
  clearAuthCookies,
  extractTokenFromRequest,
  AUTH_COOKIE_NAME,
  XSRF_COOKIE_NAME,
};
