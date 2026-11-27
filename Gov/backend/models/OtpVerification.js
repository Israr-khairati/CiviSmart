const mongoose = require('mongoose');

const otpVerificationSchema = mongoose.Schema(
  {
    mobileNumber: {
      type: String,
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['register', 'reset_password', 'profile_phone'],
      default: 'register',
    },
    otpHash: {
      type: String,
      required: false,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
    },
    verifiedTokenHash: {
      type: String,
      default: null,
    },
    lastSentAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  {
    timestamps: true,
  }
);

otpVerificationSchema.index({ mobileNumber: 1, purpose: 1 });

module.exports = mongoose.model('OtpVerification', otpVerificationSchema);
