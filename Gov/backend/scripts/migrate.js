/**
 * Apply the database changes that have not run yet: npm run migrate
 * Each file in migrations/ exports an async `up(db)` that must be safe to run twice.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { validateEnv } = require('../config/env');

const DIR = path.join(__dirname, '..', 'migrations');

async function migrate(db) {
  const done = db.collection('migrations');
  const applied = new Set((await done.find().toArray()).map((entry) => entry._id));
  const pending = fs.readdirSync(DIR).filter((name) => name.endsWith('.js') && !applied.has(name)).sort();
  for (const name of pending) {
    console.log(`${name}: ${await require(path.join(DIR, name)).up(db)}`);
    await done.insertOne({ _id: name, appliedAt: new Date() });
  }
  return pending;
}

if (require.main === module) {
  (async () => {
    validateEnv();
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000, autoIndex: false });
    const ran = await migrate(mongoose.connection.db);
    console.log(ran.length ? `${ran.length} migration(s) applied.` : 'The database is up to date.');
  })()
    .catch((err) => {
      console.error(`Migration failed: ${err.message}`);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { migrate };
