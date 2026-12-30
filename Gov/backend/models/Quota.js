const mongoose = require('mongoose');

/** Counts how often something happened in a fixed time window. MongoDB removes old windows itself. */
const quotaSchema = mongoose.Schema({
  _id: { type: String, required: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

const Quota = mongoose.model('Quota', quotaSchema);

const windowId = (key, windowMs) => `${key}:${Math.floor(Date.now() / windowMs)}`;

/** Add one to the current window and return the new count. */
Quota.hit = async function hit(key, windowMs) {
  const add = () =>
    Quota.findOneAndUpdate(
      { _id: windowId(key, windowMs) },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + windowMs * 2) } },
      { upsert: true, returnDocument: 'after' }
    );
  try {
    return (await add()).count;
  } catch (err) {
    if (err.code !== 11000) throw err;
    return (await add()).count; // Two first hits raced to create the window
  }
};

Quota.peek = async function peek(key, windowMs) {
  return (await Quota.findById(windowId(key, windowMs)).lean())?.count || 0;
};

Quota.clear = async function clear(key, windowMs) {
  await Quota.deleteOne({ _id: windowId(key, windowMs) });
};

module.exports = Quota;
