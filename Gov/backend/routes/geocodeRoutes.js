const express = require('express');
const { rateLimit } = require('express-rate-limit');
const asyncHandler = require('express-async-handler');
const { protect } = require('../middleware/authMiddleware');
const { reverseGeocode, searchPlaces } = require('../utils/geocoder');
const httpError = require('../utils/httpError');
const logger = require('../utils/logger');

const router = express.Router();

router.use(
  protect,
  rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user._id.toString(),
    message: { message: 'Too many address lookups. Please wait a minute.' },
  })
);

const lookup = (run) =>
  asyncHandler(async (req, res) => {
    try {
      res.json(await run(req));
    } catch (err) {
      if (err.status) throw err;
      logger.warn('Address lookup failed', { requestId: req.requestId, error: err.message });
      throw httpError(503, 'Address lookup is unavailable right now', 'GEOCODER_UNAVAILABLE');
    }
  });

router.get(
  '/search',
  lookup(async (req) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < 3 || query.length > 200) throw httpError(400, 'Enter 3 to 200 characters to search');
    return searchPlaces(query);
  })
);

router.get(
  '/reverse',
  lookup(async (req) => {
    const latitude = Number(req.query.lat ?? NaN);
    const longitude = Number(req.query.lng ?? NaN);
    if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) throw httpError(400, 'Invalid coordinates');
    return { address: await reverseGeocode(latitude, longitude) };
  })
);

module.exports = router;
