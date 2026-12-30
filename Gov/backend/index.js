const http = require('http');
const mongoose = require('mongoose');

const { validateEnv } = require('./config/env');
const connectDB = require('./config/db');
const pythonManager = require('./utils/pythonManager');
const { sendAlert } = require('./utils/alerts');
const logger = require('./utils/logger');
const app = require('./app');
const { createSocketServer } = require('./socket');

async function startServer() {
  validateEnv();
  await connectDB();

  if (process.env.ENABLE_PYTHON_WORKER !== 'false') {
    pythonManager.init();
  }

  const PORT = parseInt(process.env.PORT, 10) || 5005;
  const server = http.createServer(app);
  const io = createSocketServer(server);
  app.set('socketio', io);

  server.listen(PORT, () => {
    logger.info(`CiviSmart server listening on port ${PORT}`, { env: process.env.NODE_ENV || 'development' });
  });

  let stopping = false;
  const shutdown = (reason, exitCode = 0) => {
    if (stopping) return;
    stopping = true;
    logger.info(`Shutting down: ${reason}`);
    pythonManager.stop();
    io.close();
    server.close(async () => {
      await mongoose.connection.close().catch(() => {});
      process.exit(exitCode);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  mongoose.connection.on('disconnected', () => {
    if (!stopping) sendAlert('db-down', 'the database connection was lost.');
  });
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  // After an unexpected error the process is in an unknown state: report it, stop, and let the host restart it
  const crash = async (error) => {
    logger.error('Unexpected failure', { error });
    await sendAlert('crash', 'the server stopped after an unexpected error and should restart.');
    shutdown('unexpected failure', 1);
  };
  process.on('uncaughtException', crash);
  process.on('unhandledRejection', crash);
}

if (require.main === module) {
  startServer().catch(async (err) => {
    logger.error('Failed to start CiviSmart server', { error: err.message });
    await sendAlert('start', 'the server could not start.');
    process.exit(1);
  });
}

module.exports = { app, startServer };
