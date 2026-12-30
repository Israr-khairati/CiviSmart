const axios = require('axios');
const logger = require('./logger');

const REPEAT_AFTER_MS = 10 * 60 * 1000;
const lastSent = new Map();

/**
 * Tell the operators about a failure through a webhook (Slack, Discord, Teams workflow or similar).
 * Never pass personal data: include only what is needed to find the entry in the logs.
 */
async function sendAlert(key, text) {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url || Date.now() - (lastSent.get(key) || 0) < REPEAT_AFTER_MS) return false;
  lastSent.set(key, Date.now());
  const message = `CiviSmart: ${text}`;
  try {
    await axios.post(url, { text: message, content: message }, { timeout: 5000 });
    return true;
  } catch (err) {
    logger.warn('Alert could not be delivered', { error: err.message });
    return false;
  }
}

module.exports = { sendAlert };
