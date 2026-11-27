const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const multer = require('multer');

const { getAllowedOrigins, isProduction } = require('./config/env');
const { requestContextAndSanitize } = require('./middleware/sanitizeMiddleware');
const pythonManager = require('./utils/pythonManager');
const logger = require('./utils/logger');

const app = express();

app.set('trust proxy', 1);

// Security headers & CSP
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          'https://unpkg.com',
          'https://maps.googleapis.com',
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://unpkg.com',
          'https://fonts.googleapis.com',
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https://*.tile.openstreetmap.org',
          'https://*.basemaps.cartocdn.com',
          'https://maps.gstatic.com',
          'https://maps.googleapis.com',
          'https://unpkg.com',
        ],
        connectSrc: [
          "'self'",
          'ws:',
          'wss:',
          'https://nominatim.openstreetmap.org',
          'https://maps.googleapis.com',
        ],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);

// Explicit origin allowlist CORS (no wildcard '*')
const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(cleanOrigin)) {
        return callback(null, true);
      }
      if (!isProduction() && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(cleanOrigin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-XSRF-TOKEN', 'X-CSRF-TOKEN', 'X-Request-Id'],
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(requestContextAndSanitize);

// Global API baseline rate limiter
const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || process.env.NODE_ENV === 'test',
  message: { message: 'Too many requests, please try again later.' },
});
app.use('/api', globalApiLimiter);

app.use((req, _res, next) => {
  logger.debug(`${req.method} ${req.path}`, { requestId: req.requestId });
  next();
});

app.get('/', (_req, res) => {
  res.json({ service: 'CiviSmart API', status: 'running' });
});

app.get('/api/test', (_req, res) => {
  res.json({ message: 'API is working properly!', status: 'ok' });
});

app.get('/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const workerHealth = pythonManager.getHealth();
  const payload = {
    status: dbReady ? 'ok' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
    worker: workerHealth,
    uptimeSeconds: Math.round(process.uptime()),
  };
  res.status(dbReady ? 200 : 503).json(payload);
});

app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/complaints', require('./routes/complaintRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.use((req, res, next) => {
  res.status(404);
  next(new Error(`Not Found - ${req.originalUrl}`));
});

app.use((err, req, res, _next) => {
  let statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  let message = err.message || 'Server error';

  if (err instanceof multer.MulterError) {
    statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size limit.'
        : err.message;
  } else if (err.name === 'ValidationError' || err.name === 'CastError') {
    statusCode = 400;
    message = err.name === 'CastError' ? 'Invalid resource identifier' : err.message;
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'A record with those unique details already exists.';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON request payload';
  } else if (err.message && err.message.includes('CORS')) {
    statusCode = 403;
  }

  if (statusCode >= 500) {
    logger.error('Unhandled request error', {
      requestId: req.requestId,
      statusCode,
      error: err,
    });
    if (isProduction()) {
      message = 'Internal server error';
    }
  }

  res.status(statusCode).json({
    message,
    requestId: req.requestId,
    ...(process.env.NODE_ENV === 'development' && err.stack ? { stack: err.stack } : {}),
  });
});

module.exports = app;
