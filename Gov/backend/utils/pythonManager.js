const { spawn } = require('child_process');
const path = require('path');
const readline = require('readline');
const logger = require('./logger');

const DEFAULT_TASK_TIMEOUT_MS = parseInt(process.env.PYTHON_TASK_TIMEOUT_MS, 10) || 15000;
const READY_TIMEOUT_MS = parseInt(process.env.PYTHON_READY_TIMEOUT_MS, 10) || 60000;
const MAX_CONSECUTIVE_CRASHES = 5;

class PythonManager {
  constructor() {
    this.worker = null;
    this.ready = false;
    this.pendingRequests = new Map();
    this.requestIdCounter = 0;
    this.isInitializing = false;
    this.explicitlyStopped = false;
    this.consecutiveCrashes = 0;
    this.restartTimer = null;
  }

  init() {
    if (process.env.ENABLE_PYTHON_WORKER === 'false' || process.env.NODE_ENV === 'test') {
      return;
    }
    if (this.worker || this.isInitializing) return;
    if (this.consecutiveCrashes >= MAX_CONSECUTIVE_CRASHES) {
      logger.warn('Python worker exceeded max restart retries; staying degraded');
      return;
    }

    this.explicitlyStopped = false;
    this.isInitializing = true;

    const scriptPath = path.join(__dirname, '..', 'python_worker.py');
    const pythonCmd = process.env.PYTHON_PATH || 'python';
    logger.info('Starting Python ML/NLP worker', { pythonCmd });

    const child = spawn(pythonCmd, [scriptPath]);
    this.attachWorker(child);
  }

  attachWorker(child) {
    this.worker = child;

    const rl = readline.createInterface({
      input: child.stdout,
      terminal: false,
    });

    rl.on('line', (line) => {
      if (line === 'READY') {
        this.ready = true;
        this.isInitializing = false;
        this.consecutiveCrashes = 0;
        logger.info('Python worker ready');
        return;
      }

      try {
        const response = JSON.parse(line);
        const { id } = response;
        if (id !== undefined && id !== null && this.pendingRequests.has(id)) {
          const pending = this.pendingRequests.get(id);
          clearTimeout(pending.timer);
          this.pendingRequests.delete(id);
          if (response.error && !response.success) {
            pending.reject(new Error(response.error));
          } else {
            pending.resolve(response);
          }
        }
      } catch (_err) {
        logger.warn('Discarded non-JSON line from Python worker stdout');
      }
    });

    if (child.stderr) {
      child.stderr.on('data', (data) => {
        const msg = data.toString().trim();
        if (msg) {
          logger.debug('Python worker stderr', { msg: msg.slice(0, 400) });
        }
      });
    }

    child.on('error', (err) => {
      logger.error('Python worker spawn error', { error: err.message });
      this.drainPending(new Error(`Python worker error: ${err.message}`));
      this.ready = false;
      this.worker = null;
      this.isInitializing = false;
    });

    child.on('close', (code) => {
      logger.warn('Python worker exited', { code });
      this.drainPending(new Error(`Python worker exited unexpectedly (code ${code})`));
      this.ready = false;
      this.worker = null;
      this.isInitializing = false;

      if (!this.explicitlyStopped) {
        this.consecutiveCrashes += 1;
        if (this.consecutiveCrashes < MAX_CONSECUTIVE_CRASHES) {
          const delayMs = Math.min(5000 * Math.pow(2, this.consecutiveCrashes - 1), 60000);
          this.restartTimer = setTimeout(() => this.init(), delayMs);
          if (this.restartTimer.unref) this.restartTimer.unref();
        }
      }
    });
  }

  drainPending(error) {
    for (const [id, pending] of this.pendingRequests.entries()) {
      clearTimeout(pending.timer);
      pending.reject(error);
      this.pendingRequests.delete(id);
    }
  }

  stop() {
    this.explicitlyStopped = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    this.drainPending(new Error('Python worker stopped'));
    if (this.worker) {
      this.worker.kill();
      this.worker = null;
    }
    this.ready = false;
    this.isInitializing = false;
  }

  restart() {
    this.consecutiveCrashes = 0;
    if (this.worker) {
      this.explicitlyStopped = false;
      this.worker.kill();
    } else {
      this.init();
    }
  }

  getHealth() {
    return {
      enabled: process.env.ENABLE_PYTHON_WORKER !== 'false',
      running: Boolean(this.worker),
      ready: Boolean(this.ready),
      consecutiveCrashes: this.consecutiveCrashes,
      pendingRequests: this.pendingRequests.size,
    };
  }

  async waitForReady(timeoutMs = READY_TIMEOUT_MS) {
    if (this.ready) return true;
    if (!this.worker) this.init();
    if (!this.worker) return false;

    const start = Date.now();
    while (!this.ready && Date.now() - start < timeoutMs) {
      if (!this.worker && !this.isInitializing) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    return this.ready;
  }

  async sendTask(task, params, timeoutMs = DEFAULT_TASK_TIMEOUT_MS) {
    const ready = await this.waitForReady();
    if (!ready || !this.worker || !this.worker.stdin.writable) {
      throw new Error('Python worker is unavailable');
    }

    const id = this.requestIdCounter++;
    const request = { id, task, ...params };

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error(`Python worker task '${task}' timed out after ${timeoutMs}ms`));
        }
      }, timeoutMs);

      this.pendingRequests.set(id, { resolve, reject, timer });

      try {
        this.worker.stdin.write(`${JSON.stringify(request)}\n`);
      } catch (err) {
        clearTimeout(timer);
        this.pendingRequests.delete(id);
        reject(err);
      }
    });
  }

  async verifyImage(imagePath, categories) {
    const result = await this.sendTask('image_verify', { image_path: imagePath, categories });
    return result.scores || {};
  }

  async verifyAuthenticity(imagePath) {
    const result = await this.sendTask('authenticity', { image_path: imagePath });
    return result.auth || { score: 0, is_authentic: false };
  }

  async analyzeImage(imagePath, categories) {
    const result = await this.sendTask('analyze_image', { image_path: imagePath, categories });
    return result.analysis || { scores: {}, auth: { score: 0, is_authentic: false } };
  }

  async handleNLPQuery(query, context = '') {
    try {
      const result = await this.sendTask('nlp_query', { query, context });
      return result.response || null;
    } catch (error) {
      logger.debug('Python NLP query fallback triggered', { error: error.message });
      return null;
    }
  }
}

const pythonManager = new PythonManager();

module.exports = pythonManager;
module.exports.PythonManager = PythonManager;
