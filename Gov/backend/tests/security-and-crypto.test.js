const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('events');
const { PassThrough } = require('stream');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long';
process.env.AADHAAR_HMAC_SECRET = 'test-aadhaar-hmac-secret-at-least-32-chars';

const {
  normalizeAadhaar,
  normalizeMobile,
  maskAadhaar,
  hashAadhaar,
  generateNumericOtp,
  generateSecurePassword,
  sha256Hex,
  timingSafeEqualHex,
  validatePasswordStrength,
} = require('../utils/crypto');
const { redactValue } = require('../utils/logger');
const { stripUnsafeKeys } = require('../middleware/sanitizeMiddleware');
const { isImageMagicValid, isAudioMagicValid } = require('../middleware/uploadMiddleware');
const { sanitizePublicArea, parseValidCoordinate } = require('../controllers/complaintController');
const { PythonManager } = require('../utils/pythonManager');

test('crypto helpers normalize, hash deterministically, and mask Aadhaar without storing plaintext', () => {
  const raw = '1234 5678 9012';
  const normalized = normalizeAadhaar(raw);
  assert.equal(normalized, '123456789012');
  assert.equal(normalizeAadhaar('12345'), null);
  assert.equal(maskAadhaar(normalized), 'xxxx-xxxx-9012');

  const h1 = hashAadhaar(normalized);
  const h2 = hashAadhaar('123456789012');
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
  assert.notEqual(h1, normalized);
});

test('mobile normalization, OTP CSPRNG, secure password, and constant-time comparison work', () => {
  assert.equal(normalizeMobile('+91 98765-43210'), '9876543210');
  assert.equal(normalizeMobile('12345'), null);

  const otp = generateNumericOtp();
  assert.match(otp, /^[0-9]{6}$/);

  const pwd = generateSecurePassword(12);
  assert.equal(pwd.length, 12);
  assert.match(pwd, /[A-Z]/);
  assert.match(pwd, /[a-z]/);
  assert.match(pwd, /[0-9]/);

  assert.equal(validatePasswordStrength('weak').valid, false);
  assert.equal(validatePasswordStrength('onlyletters').valid, false);
  assert.equal(validatePasswordStrength('StrongPass1').valid, true);

  const digest = sha256Hex('secret-otp');
  assert.equal(timingSafeEqualHex(digest, sha256Hex('secret-otp')), true);
  assert.equal(timingSafeEqualHex(digest, sha256Hex('wrong-otp')), false);
});

test('logger redacts credentials, OTPs, tokens, and 12-digit Aadhaar patterns', () => {
  const sanitized = redactValue({
    password: 'MySecretPassword123',
    otp: '654321',
    token: 'jwt.token.here',
    note: 'Aadhaar 123456789012 entered',
  });
  assert.equal(sanitized.password, '[REDACTED]');
  assert.equal(sanitized.otp, '[REDACTED]');
  assert.equal(sanitized.token, '[REDACTED]');
  assert.equal(sanitized.note, 'Aadhaar xxxx-xxxx-9012 entered');
});

test('sanitizeMiddleware strips MongoDB operator keys recursively', () => {
  const dirty = {
    adharNumber: { $ne: '' },
    nested: { 'user.role': 'admin', safe: 'ok' },
    items: [{ $gt: 0, value: 42 }],
  };
  const clean = stripUnsafeKeys(dirty);
  assert.deepEqual(clean, {
    adharNumber: {},
    nested: { safe: 'ok' },
    items: [{ value: 42 }],
  });
});

test('upload magic-byte validators reject disguised executables and allow valid JPEG/PNG/WAV/OGG', () => {
  assert.equal(isImageMagicValid(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), true);
  assert.equal(isImageMagicValid(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
  assert.equal(isImageMagicValid(Buffer.from('4d5a9000', 'hex')), false); // PE EXE header disguised
  assert.equal(isImageMagicValid(Buffer.from('<script>alert(1)</script>')), false);

  assert.equal(isAudioMagicValid(Buffer.from('RIFF\x24\x00\x00\x00WAVE')), true);
  assert.equal(isAudioMagicValid(Buffer.from('OggS\x00\x02')), true);
  assert.equal(isAudioMagicValid(Buffer.from('<html>evil</html>')), false);
});

test('complaint helpers sanitize public address and validate coordinates cleanly', () => {
  assert.equal(sanitizePublicArea('42 MG Road, Ward 14, Hubballi'), 'Ward 14, Hubballi');
  assert.equal(parseValidCoordinate('15.3647', -90, 90), 15.3647);
  assert.equal(parseValidCoordinate('999', -90, 90), null);
  assert.equal(parseValidCoordinate('not-a-number', -90, 90), null);
  assert.equal(parseValidCoordinate(undefined, -90, 90), null);
});

test('PythonManager rejects pending tasks on worker timeout and worker exit', async () => {
  const manager = new PythonManager();
  const fakeChild = new EventEmitter();
  fakeChild.stdin = { writable: true, write: () => {} };
  fakeChild.stdout = new PassThrough();
  fakeChild.stderr = new PassThrough();
  fakeChild.kill = () => {};

  manager.attachWorker(fakeChild);
  manager.ready = true;
  manager.explicitlyStopped = true;

  await assert.rejects(
    () => manager.sendTask('ping', {}, 40),
    /timed out/
  );

  const pendingPromise = manager.sendTask('ping', {}, 5000);
  await new Promise((resolve) => setTimeout(resolve, 10));
  fakeChild.emit('close', 1);
  await assert.rejects(() => pendingPromise, /exited unexpectedly/);
});
