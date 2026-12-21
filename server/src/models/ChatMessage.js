import mongoose from 'mongoose';

export const MODERATION_STATUSES = ['approved'];
export const MODERATION_SOURCES = ['ai', 'unconfigured'];

const moderationMetadataSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      required: true,
      enum: MODERATION_SOURCES,
    },
    provider: {
      type: String,
      trim: true,
      default: 'none',
    },
    category: {
      type: String,
      trim: true,
      default: 'safe',
    },
    checkedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      ref: 'Match',
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 300,
    },
    moderationStatus: {
      type: String,
      required: true,
      enum: MODERATION_STATUSES,
      default: 'approved',
    },
    moderationMetadata: {
      type: moderationMetadataSchema,
      required: true,
    },
  },
  {
    collection: 'chatMessages',
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        ret.moderationSource = ret.moderationMetadata?.source || 'unconfigured';
        delete ret._id;
        delete ret.__v;
        delete ret.moderationMetadata;
        return ret;
      },
    },
  }
);

chatMessageSchema.index({ matchId: 1, moderationStatus: 1, createdAt: -1, _id: -1 });
chatMessageSchema.index({ matchId: 1, createdAt: -1, _id: -1 });
chatMessageSchema.index({ userId: 1, matchId: 1, createdAt: -1 });

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);
export default ChatMessage;
