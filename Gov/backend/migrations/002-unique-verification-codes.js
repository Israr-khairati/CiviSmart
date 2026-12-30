/** Allow one verification code per number and purpose. Codes last ten minutes, so old ones are simply removed. */
exports.up = async (db) => {
  const name = 'otpverifications';
  if ((await db.listCollections({ name }).toArray()).length === 0) return 'nothing to change';
  const codes = db.collection(name);
  await codes.deleteMany({});
  const old = (await codes.indexes()).find((index) => index.name === 'mobileNumber_1_purpose_1' && !index.unique);
  if (old) await codes.dropIndex(old.name);
  await codes.createIndex({ mobileNumber: 1, purpose: 1 }, { unique: true });
  return 'unique index created';
};
