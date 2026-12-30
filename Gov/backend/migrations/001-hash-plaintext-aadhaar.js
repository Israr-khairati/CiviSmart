const { normalizeAadhaar, hashAadhaar } = require('../utils/crypto');

/** Replace Aadhaar numbers stored as plain text by early versions with a keyed hash and the last four digits. */
exports.up = async (db) => {
  const users = db.collection('users');
  let converted = 0;
  let skipped = 0;
  for await (const user of users.find({ adharNumber: { $exists: true } })) {
    const digits = normalizeAadhaar(user.adharNumber);
    if (!digits) {
      skipped += 1;
      continue;
    }
    await users.updateOne(
      { _id: user._id },
      { $set: { adharHash: hashAadhaar(digits), adharLast4: digits.slice(-4) }, $unset: { adharNumber: '' } }
    );
    converted += 1;
  }
  return `${converted} account(s) converted, ${skipped} skipped because the stored number is not valid`;
};
