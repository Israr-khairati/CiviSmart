/**
 * The main journeys against a real MongoDB, with only the SMS provider replaced.
 * Runs when MONGO_TEST_URI is set, and erases that database, so its name must end in "test".
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const uri = process.env.MONGO_TEST_URI;

test('registration, reporting, department access and deletion work on a real database', { skip: !uri && 'MONGO_TEST_URI is not set' }, async (t) => {
  assert.match(new URL(uri).pathname, /test$/, 'MONGO_TEST_URI must name a database ending in "test"');

  Object.assign(process.env, {
    NODE_ENV: 'test',
    ENABLE_PYTHON_WORKER: 'false',
    JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars-long',
    AADHAAR_HMAC_SECRET: 'test-aadhaar-hmac-secret-at-least-32-chars',
    GEMINI_API_KEY: '',
    TRUST_PROXY_HOPS: '1',
    TWILIO_ACCOUNT_SID: 'ACtest',
    TWILIO_AUTH_TOKEN: 'test',
    TWILIO_PHONE_NUMBER: '+10000000000',
  });
  const messages = [];
  require.cache[require.resolve('twilio')] = {
    exports: () => ({ messages: { create: async (message) => messages.push(message) } }),
  };

  const mongoose = require('mongoose');
  const request = require('supertest');
  const app = require('../app');
  const User = require('../models/User');
  const AuditLog = require('../models/AuditLog');
  const { signUserToken } = require('../middleware/authMiddleware');
  const { migrate } = require('../scripts/migrate');

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await mongoose.connection.dropDatabase();
  assert.ok((await migrate(mongoose.connection.db)).length > 0);
  assert.deepEqual(await migrate(mongoose.connection.db), [], 'migrations run once');
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));

  let visitor = 0;
  const send = (method, url, auth) => {
    const req = request(app)[method](url).set('X-Forwarded-For', `203.0.113.${(visitor += 1)}`);
    return auth ? req.set('Authorization', auth) : req;
  };
  const authFor = (user) => `Bearer ${signUserToken(user)}`;

  // Registration. Two requests at once send only one code.
  const mobileNumber = '9876543210';
  const sent = await Promise.all([1, 2].map(() => send('post', '/api/users/send-otp').send({ mobileNumber })));
  assert.deepEqual(sent.map((res) => res.status).sort(), [200, 429]);
  assert.equal(messages.length, 1);
  const otp = messages[0].body.match(/\d{6}/)[0];
  const proof = await send('post', '/api/users/verify-otp').send({ mobileNumber, otp });
  assert.equal(proof.status, 200);
  assert.equal((await send('post', '/api/users/verify-otp').send({ mobileNumber, otp })).status, 400, 'a code works once');

  const account = {
    name: 'Asha',
    adharNumber: '123456789012',
    mobileNumber,
    password: 'SecurePass1',
    verificationToken: proof.body.verificationToken,
    consent: true,
  };
  assert.equal((await send('post', '/api/users').send(account)).status, 201);
  const login = await send('post', '/api/users/login').send({ adharNumber: account.adharNumber, password: account.password });
  assert.equal(login.status, 200);
  const stored = await User.findById(login.body._id).lean();
  assert.ok(!JSON.stringify(stored).includes(account.adharNumber), 'the full Aadhaar number is never stored');
  const resident = authFor(stored);

  // The same form sent several times at once makes one report
  const report = { category: 'Road', description: 'Pothole', address: 'Station Road', submissionId: 'submission-0000-0001' };
  const repeats = await Promise.all([1, 2, 3].map(() => send('post', '/api/complaints', resident).send(report)));
  assert.ok(repeats.every((res) => [200, 201].includes(res.status)), JSON.stringify(repeats.map((res) => res.body)));
  assert.equal(new Set(repeats.map((res) => res.body._id)).size, 1);
  const list = await send('get', '/api/complaints?paginated=true', resident);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.counts.Pending, 1);

  // Officers only reach their own department
  const officer = (department, number) =>
    User.create({ name: department, mobileNumber: number, password: 'x', userType: 'officer', department });
  const road = authFor(await officer('Road', '9876543211'));
  const water = authFor(await officer('Water Supply', '9876543212'));
  const id = repeats[0].body._id;
  const statusUrl = `/api/complaints/${id}/status`;
  assert.equal((await send('put', statusUrl, water).send({ status: 'In Progress' })).status, 403);
  assert.equal((await send('put', statusUrl, road).send({ status: 'In Progress' })).status, 200);
  const queue = (auth) => send('get', '/api/complaints/admin/all?paginated=true&status=In%20Progress', auth);
  assert.equal((await queue(road)).body.total, 1);
  assert.equal((await queue(water)).body.total, 0);

  const admin = authFor(
    await User.create({ name: 'Admin', mobileNumber: '9876543213', password: 'x', userType: 'admin', mfaEnabled: true })
  );
  const analytics = await send('get', '/api/admin/analytics', admin);
  assert.equal(analytics.body.summary.inProgress, 1);

  // Leaving removes the account and its reports, and the session stops working
  const removed = await send('delete', '/api/users/me', resident).send({ password: account.password });
  assert.equal(removed.status, 200);
  assert.equal((await send('get', '/api/users/me', resident)).status, 401);
  assert.equal(await mongoose.models.Complaint.countDocuments(), 0);
  assert.ok((await AuditLog.countDocuments()) >= 3);
  await assert.rejects(AuditLog.deleteMany({}), 'audit entries cannot be deleted');
});
