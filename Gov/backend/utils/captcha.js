const axios = require('axios');
const httpError = require('./httpError');
const logger = require('./logger');

/** Check a Cloudflare Turnstile token. Does nothing until TURNSTILE_SECRET_KEY is set. */
async function requireHuman(req) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return;

  const token = req.body?.captchaToken;
  let passed = false;
  if (typeof token === 'string' && token) {
    try {
      const { data } = await axios.post(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        { secret, response: token },
        { timeout: 5000 }
      );
      passed = data.success === true;
    } catch (err) {
      logger.error('Turnstile could not be reached', { error: err.message });
    }
  }
  if (!passed) throw httpError(400, 'Please complete the security check and try again', 'CAPTCHA_FAILED');
}

module.exports = { requireHuman };
