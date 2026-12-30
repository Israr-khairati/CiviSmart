const mongoose = require('mongoose');

/** Sessions that were signed out before their token expired. */
const revokedSessionSchema = mongoose.Schema({
  _id: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

module.exports = mongoose.model('RevokedSession', revokedSessionSchema);
