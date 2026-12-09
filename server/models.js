import mongoose from 'mongoose';

const { Schema } = mongoose;

const accountSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    displayName: { type: String, required: true, trim: true },
    phone: { type: String, default: '' },
    role: { type: String, enum: ['user', 'executive'], default: 'user' },
  },
  { timestamps: true }
);

const privateDetailsSchema = new Schema(
  {
    summary: { type: String, default: '' },
    keywords: { type: [String], default: [] },
    defaultQuestions: { type: [String], default: [] },
  },
  { _id: false }
);

const lostItemSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    ownerUsername: { type: String, required: true, default: 'anonymous' },
    title: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, default: '' },
    timestamp: { type: String, default: 'Just now' },
    hoursAgo: { type: Number, default: 0 },
    location: { type: String, default: '' },
    locationDetail: { type: String, default: '' },
    image: { type: String, default: null },
    reporterName: { type: String, default: 'Reporter' },
    reporterPhone: { type: String, default: '' },
    status: {
      type: String,
      enum: ['searching', 'potential_match', 'recovered'],
      default: 'searching',
    },
    matchedFoundId: { type: String, default: null },
    matchConfidence: { type: Number, default: null },
    matchSummary: { type: String, default: null },
    executiveStatus: {
      type: String,
      enum: ['none', 'pending_verification', 'verified', 'handed_over'],
      default: 'none',
    },
    callLogged: { type: Boolean, default: false },
    handedOverAt: { type: String, default: null },
    privateDetails: { type: privateDetailsSchema, default: () => ({}) },
    handoffCode: { type: String, default: null },
  },
  { timestamps: true }
);

const foundItemSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    ownerUsername: { type: String, required: true, default: 'anonymous' },
    title: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, default: '' },
    location: { type: String, default: '' },
    timestamp: { type: String, default: 'Just now' },
    hoursAgo: { type: Number, default: 0 },
    image: { type: String, default: null },
    reporterName: { type: String, default: 'Reporter' },
    reporterPhone: { type: String, default: '' },
    finderName: { type: String, default: 'Reporter' },
    handoffLocation: { type: String, default: '' },
    executiveStatus: {
      type: String,
      enum: ['none', 'pending_verification', 'verified', 'handed_over'],
      default: 'none',
    },
    callLogged: { type: Boolean, default: false },
    handedOverAt: { type: String, default: null },
  },
  { timestamps: true }
);

const executiveCaseSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    lostItem: { type: Schema.Types.Mixed, required: true },
    foundItem: { type: Schema.Types.Mixed, required: true },
    confidence: { type: Number, default: 85 },
    matchReason: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending_verification', 'verified', 'handed_over'],
      default: 'pending_verification',
    },
    callLogged: { type: Boolean, default: false },
    callTimestamp: { type: String, default: null },
    verifiedAt: { type: String, default: null },
    handedOverAt: { type: String, default: null },
    handoffCode: { type: String, default: null },
  },
  { timestamps: true }
);

const notificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    audience: { type: String, enum: ['user', 'executive'], default: 'user' },
    ownerUsername: { type: String, default: '' },
    targetUsernames: { type: [String], default: [] },
    caseId: { type: String, default: null },
    lostItemId: { type: String, default: null },
    foundItemId: { type: String, default: null },
    title: { type: String, required: true },
    message: { type: String, required: true },
    timestamp: { type: String, default: 'Just now' },
    unread: { type: Boolean, default: true },
    type: { type: String, default: 'match' },
  },
  { timestamps: true }
);

const activityLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    ownerUsername: { type: String, required: true },
    type: { type: String, default: 'report' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    timestamp: { type: String, default: 'Just now' },
    itemId: { type: String, default: null },
    unread: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Account = mongoose.model('Account', accountSchema);
export const LostItem = mongoose.model('LostItem', lostItemSchema);
export const FoundItem = mongoose.model('FoundItem', foundItemSchema);
export const ExecutiveCase = mongoose.model('ExecutiveCase', executiveCaseSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
