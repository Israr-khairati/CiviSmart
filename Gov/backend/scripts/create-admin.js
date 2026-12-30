/**
 * Create an administrator account from the command line:
 *   npm run create-admin
 *   npm run create-admin -- --force   (when an administrator already exists)
 */
const readline = require('readline');
const { Writable } = require('stream');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const { validateEnv } = require('../config/env');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const {
  normalizeAadhaar,
  normalizeMobile,
  hashAadhaar,
  validatePasswordStrength,
} = require('../utils/crypto');

const ADMIN_EXISTS = 'An administrator already exists. Run again with --force to add another.';

async function createAdmin({ name, adharNumber, mobileNumber, password, force = false }) {
  const cleanName = String(name || '').trim();
  const aadhaar = normalizeAadhaar(adharNumber);
  const mobile = normalizeMobile(mobileNumber);

  if (!cleanName || cleanName.length > 120) throw new Error('Name must be between 1 and 120 characters.');
  if (!aadhaar) throw new Error('Aadhaar number must be exactly 12 digits.');
  if (!mobile) throw new Error('Mobile number must be exactly 10 digits.');
  const strength = validatePasswordStrength(password);
  if (!strength.valid) throw new Error(strength.message);

  if (!force && (await User.exists({ userType: 'admin' }))) throw new Error(ADMIN_EXISTS);

  const adharHash = hashAadhaar(aadhaar);
  if (await User.exists({ $or: [{ adharHash }, { adharNumber: aadhaar }, { mobileNumber: mobile }] })) {
    throw new Error('An account with this Aadhaar or mobile number already exists.');
  }

  const user = await User.create({
    name: cleanName,
    adharHash,
    adharLast4: aadhaar.slice(-4),
    mobileNumber: mobile,
    password: await bcrypt.hash(password, 12),
    userType: 'admin',
    permissions: { canRead: true, canWrite: true, canDelete: true },
  });

  await AuditLog.record({
    actorRole: 'system',
    action: 'ADMIN_CREATED',
    targetType: 'User',
    targetId: user._id.toString(),
    details: { source: 'create-admin command' },
  });

  return user;
}

/** Ask questions in the terminal. Hidden answers are not shown while typing. */
function createPrompter() {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const rl = readline.createInterface({
    input: process.stdin,
    output,
    terminal: Boolean(process.stdin.isTTY),
    historySize: 0,
  });
  rl.on('SIGINT', () => rl.close());
  const lines = rl[Symbol.asyncIterator]();

  return {
    async ask(question, { hidden = false } = {}) {
      rl.setPrompt(question);
      rl.prompt();
      muted = hidden;
      const { value, done } = await lines.next();
      muted = false;
      if (hidden) process.stdout.write('\n');
      if (done) throw new Error('Cancelled.');
      return value;
    },
    close: () => rl.close(),
  };
}

async function main() {
  const force = process.argv.includes('--force');
  validateEnv();
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI environment variable is not defined.');

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  if (!force && (await User.exists({ userType: 'admin' }))) throw new Error(ADMIN_EXISTS);

  const prompter = createPrompter();
  try {
    const name = await prompter.ask('Full name: ');
    const adharNumber = await prompter.ask('Aadhaar number (12 digits, used to sign in): ');
    const mobileNumber = await prompter.ask('Mobile number (10 digits): ');
    const password = await prompter.ask('Password (at least 8 characters, with a letter and a number): ', { hidden: true });
    const repeated = await prompter.ask('Repeat password: ', { hidden: true });
    if (password !== repeated) throw new Error('The passwords do not match.');

    const user = await createAdmin({ name, adharNumber, mobileNumber, password, force });
    console.log(`Administrator "${user.name}" created. Sign in with the Aadhaar number and password.`);
  } finally {
    prompter.close();
  }
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(`Could not create the administrator: ${err.message}`);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { createAdmin };
