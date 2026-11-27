const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const { validateEnv, getAllowedOrigins, getJwtSecret, isProduction } = require('./config/env');
const connectDB = require('./config/db');
const pythonManager = require('./utils/pythonManager');
const { handleChatQuery } = require('./utils/aiPriority');
const { AUTH_COOKIE_NAME } = require('./middleware/authMiddleware');
const User = require('./models/User');
const logger = require('./utils/logger');
const app = require('./app');

function parseCookieHeader(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        cookies[k] = decodeURIComponent(v);
      } catch (_e) {
        cookies[k] = v;
      }
    }
  }
  return cookies;
}

async function startServer() {
  validateEnv();
  await connectDB();

  if (process.env.ENABLE_PYTHON_WORKER !== 'false') {
    pythonManager.init();
  }

  const PORT = parseInt(process.env.PORT, 10) || 5005;
  const server = http.createServer(app);
  const allowedOrigins = getAllowedOrigins();

  const io = new Server(server, {
    cors: {
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const cleanOrigin = origin.replace(/\/+$/, '');
        if (allowedOrigins.includes(cleanOrigin)) return callback(null, true);
        if (!isProduction() && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(cleanOrigin)) {
          return callback(null, true);
        }
        return callback(new Error('Socket origin not allowed'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // Authenticate WebSocket handshake via HttpOnly JWT cookie or auth payload
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers?.cookie);
      const token = cookies[AUTH_COOKIE_NAME] || socket.handshake.auth?.token || null;

      if (!token) {
        socket.data.user = null;
        return next();
      }

      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id).select('_id userType department tokenVersion isSuspended');
      if (!user || user.isSuspended || (decoded.tv || 0) !== (user.tokenVersion || 0)) {
        socket.data.user = null;
        return next();
      }

      socket.data.user = {
        _id: user._id.toString(),
        userType: user.userType,
        department: user.department,
      };
      return next();
    } catch (_err) {
      socket.data.user = null;
      return next();
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.user?._id) {
      socket.join(socket.data.user._id);
    }

    // Only permit joining the authenticated user's own room (prevents notification eavesdropping)
    socket.on('join', () => {
      if (socket.data.user?._id) {
        socket.join(socket.data.user._id);
      }
    });

    socket.on('chatbot_query', async (data = {}) => {
      const rawQuery = typeof data.query === 'string' ? data.query.slice(0, 1000) : '';
      const rawContext = typeof data.context === 'string' ? data.context.slice(0, 500) : '';
      if (!rawQuery.trim()) return;

      // Derive userId solely from verified socket token, never client payload
      const verifiedUserId = socket.data.user?._id || null;
      const interactionId = Date.now().toString();

      try {
        await handleChatQuery(rawQuery, rawContext, verifiedUserId, (chunk) => {
          socket.emit('chatbot_chunk', {
            text: chunk,
            interactionId,
            timestamp: new Date(),
          });
        });

        socket.emit('chatbot_response_complete', { interactionId });
      } catch (error) {
        logger.error('Socket chat processing error', { error: error.message });
        socket.emit('chatbot_response', {
          text: 'I encountered an error processing your request. Please try again.',
          timestamp: new Date(),
        });
      }
    });
  });

  app.set('socketio', io);

  server.listen(PORT, () => {
    logger.info(`CiviSmart server listening on port ${PORT}`, { env: process.env.NODE_ENV || 'development' });
  });

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    pythonManager.stop();
    io.close();
    server.close(async () => {
      try {
        await mongoose.connection.close();
      } catch (_e) {
        // Ignore close error on exit
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (require.main === module) {
  startServer().catch((err) => {
    logger.error('Failed to start CiviSmart server', { error: err.message });
    process.exit(1);
  });
}

module.exports = { app, startServer };
