const mongoose = require('mongoose');

const feedbackSchema = mongoose.Schema(
  {
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
    },
    comment: {
      type: String,
      maxlength: 1000,
      default: '',
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const complaintSchema = mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    complaintId: {
      type: String,
      unique: true,
      required: true,
    },
    category: {
      type: String,
      required: [true, 'Please add a category'],
      enum: ['Road', 'Electricity', 'Garbage', 'Sewage', 'Water Supply', 'Other Issue'],
    },
    description: {
      type: String,
      maxlength: 2000,
      required: false,
    },
    address: {
      type: String,
      maxlength: 400,
      required: [true, 'Please add an address'],
    },
    location: {
      latitude: {
        type: Number,
        min: -90,
        max: 90,
        required: false,
      },
      longitude: {
        type: Number,
        min: -180,
        max: 180,
        required: false,
      },
    },
    status: {
      type: String,
      required: true,
      enum: ['Pending', 'In Progress', 'Resolved'],
      default: 'Pending',
    },
    priority: {
      type: String,
      required: true,
      enum: ['Low', 'Medium', 'High'],
      default: 'Medium',
    },
    prioritySource: {
      type: String,
      enum: ['default', 'ai', 'staff'],
      default: 'default',
    },
    submissionId: {
      type: String,
      match: /^[A-Za-z0-9-]{16,64}$/,
    },
    aiPriorityReasoning: {
      type: String,
      required: false,
    },
    image: {
      type: String,
      required: false,
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
    isAuthentic: {
      type: Boolean,
      default: false,
    },
    authenticityScore: {
      type: Number,
      default: 0,
    },
    resolvedImage: {
      type: String,
      required: false,
    },
    isDuplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      default: null,
    },
    reRaisedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      default: null,
    },
    aiRecommendations: [
      {
        type: String,
      },
    ],
    detectedLanguage: {
      type: String,
      default: 'English',
    },
    feedback: {
      type: feedbackSchema,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

complaintSchema.index({ user: 1, createdAt: -1 });
// Sending the same form twice must not create two reports
complaintSchema.index(
  { user: 1, submissionId: 1 },
  { unique: true, partialFilterExpression: { submissionId: { $type: 'string' } } }
);
// Newest first across the whole city
complaintSchema.index({ createdAt: -1 });
complaintSchema.index({ image: 1 }, { sparse: true });
complaintSchema.index({ resolvedImage: 1 }, { sparse: true });
complaintSchema.index({ category: 1, status: 1, createdAt: -1 });
complaintSchema.index({ status: 1, createdAt: -1 });
complaintSchema.index({ 'location.latitude': 1, 'location.longitude': 1 });

module.exports = mongoose.model('Complaint', complaintSchema);
