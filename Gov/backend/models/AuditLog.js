const mongoose = require('mongoose');
const logger = require('../utils/logger');
const { sendAlert } = require('../utils/alerts');

const auditLogSchema = mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorRole: {
      type: String,
      default: 'system',
    },
    action: {
      type: String,
      required: true,
    },
    targetType: {
      type: String,
      default: null,
    },
    targetId: {
      type: String,
      default: null,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: null,
    },
    requestId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

// Entries can only be added. docs/DEPLOYMENT.md adds the same limit to the database user.
const refuse = () => {
  throw new Error('Audit log entries cannot be changed or removed');
};
auditLogSchema.pre(
  ['updateOne', 'updateMany', 'replaceOne', 'findOneAndUpdate', 'findOneAndReplace', 'findOneAndDelete', 'deleteOne', 'deleteMany'],
  refuse
);
auditLogSchema.pre('deleteOne', { document: true, query: false }, refuse);
auditLogSchema.pre('save', function onlyNew() {
  if (!this.isNew) refuse();
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

/**
 * Add an audit entry. A failure does not undo the action, but it is logged and reported.
 */
AuditLog.record = async function record(payload) {
  try {
    await AuditLog.create(payload);
  } catch (err) {
    logger.error('Audit entry was not saved', { action: payload.action, targetId: payload.targetId, error: err.message });
    await sendAlert('audit', 'an audit log entry could not be saved.');
  }
};

module.exports = AuditLog;
