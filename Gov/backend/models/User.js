const mongoose = require('mongoose');

const userSchema = mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    adharHash: {
      type: String,
      unique: true,
      sparse: true,
    },
    adharLast4: {
      type: String,
      match: /^[0-9]{4}$/,
    },
    // Legacy migration support only — new registrations store adharHash + adharLast4 only
    adharNumber: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    citizenId: {
      type: String,
      unique: true,
      sparse: true,
    },
    mobileNumber: {
      type: String,
      required: true,
      unique: true,
      match: /^[0-9]{10}$/,
    },
    password: {
      type: String,
      required: true,
    },
    userType: {
      type: String,
      required: true,
      enum: ['citizen', 'officer', 'admin'],
      default: 'citizen',
    },
    department: {
      type: String,
      enum: ['Road', 'Electricity', 'Sewage', 'Garbage', 'Water Supply', 'None'],
      default: 'None',
    },
    permissions: {
      canRead: {
        type: Boolean,
        default: true,
      },
      canWrite: {
        type: Boolean,
        default: true,
      },
      canDelete: {
        type: Boolean,
        default: false,
      },
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    mfaEnabled: {
      type: Boolean,
      default: false,
    },
    mfaSecret: {
      type: String,
      select: false,
    },
    mfaLastStep: {
      type: Number,
      select: false,
    },
    mfaRecoveryHashes: {
      type: [String],
      default: undefined,
      select: false,
    },
    consentAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ userType: 1, department: 1 });

const User = mongoose.model('User', userSchema);

module.exports = User;
