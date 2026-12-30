const { Server } = require('socket.io');
const { getAllowedOrigins, getTrustProxyHops, isProduction } = require('./config/env');
const { handleChatQuery } = require('./utils/aiPriority');
const { AUTH_COOKIE_NAME, verifySession } = require('./middleware/authMiddleware');
const logger = require('./utils/logger');

const CHAT_WINDOW_MS = 60 * 1000;
const CHAT_MAX_PER_WINDOW = 15;
const MAX_TIMER_MS = 2 ** 31 - 1;

function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) {
      try {
        return decodeURIComponent(part.slice(at + 1).trim());
      } catch (_err) {
        return null;
      }
    }
  }
  return null;
}

/** The visitor's address, trusting only as many proxies as Express does. */
function clientAddress(handshake) {
  const forwarded = String(handshake.headers['x-forwarded-for'] || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const chain = [handshake.address, ...forwarded.reverse()];
  return chain[Math.min(getTrustProxyHops(), chain.length - 1)];
}

function createChatLimiter() {
  const windows = new Map();
  setInterval(() => {
    for (const [key, entry] of windows) if (entry.until < Date.now()) windows.delete(key);
  }, CHAT_WINDOW_MS).unref();

  return (key) => {
    let entry = windows.get(key);
    if (!entry || entry.until < Date.now()) {
      entry = { count: 0, until: Date.now() + CHAT_WINDOW_MS };
      windows.set(key, entry);
    }
    entry.count += 1;
    return entry.count <= CHAT_MAX_PER_WINDOW;
  };
}

function createSocketServer(server) {
  const allowedOrigins = getAllowedOrigins();
  const allowChat = createChatLimiter();

  const io = new Server(server, {
    maxHttpBufferSize: 1e5,
    cors: {
      origin(origin, callback) {
        const clean = (origin || '').replace(/\/+$/, '');
        const local = !isProduction() && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(clean);
        if (!origin || allowedOrigins.includes(clean) || local) return callback(null, true);
        return callback(new Error('Socket origin not allowed'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // A visitor without a valid session may only use the chat assistant
  io.use(async (socket, next) => {
    socket.data.user = null;
    const token = readCookie(socket.handshake.headers.cookie, AUTH_COOKIE_NAME) || socket.handshake.auth?.token;
    if (token) {
      try {
        const { user, decoded } = await verifySession(token);
        socket.data.user = { _id: user._id.toString() };
        socket.data.session = { id: decoded.jti, expiresAt: decoded.exp * 1000 };
      } catch (_err) {
        // Continue as an anonymous visitor
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    const { user, session } = socket.data;
    if (user) {
      socket.join([user._id, `session:${session.id}`]);
      const timer = setTimeout(
        () => socket.disconnect(true),
        Math.min(Math.max(session.expiresAt - Date.now(), 0), MAX_TIMER_MS)
      );
      socket.on('disconnect', () => clearTimeout(timer));
    }

    socket.on('chatbot_query', async (data) => {
      const query = typeof data?.query === 'string' ? data.query.slice(0, 1000) : '';
      const context = typeof data?.context === 'string' ? data.context.slice(0, 500) : '';
      if (!query.trim()) return;

      if (!allowChat(user?._id || clientAddress(socket.handshake))) {
        socket.emit('chatbot_response', {
          text: 'You are sending messages too quickly. Please wait a minute.',
          timestamp: new Date(),
        });
        return;
      }

      const interactionId = Date.now().toString();
      try {
        await handleChatQuery(query, context, user?._id || null, (chunk) => {
          socket.emit('chatbot_chunk', { text: chunk, interactionId, timestamp: new Date() });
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

  return io;
}

module.exports = { createSocketServer, clientAddress };
