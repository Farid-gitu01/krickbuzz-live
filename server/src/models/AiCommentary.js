import mongoose from 'mongoose';

export const AI_COMMENTARY_STATUSES = ['generated', 'failed'];

const aiCommentarySchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      ref: 'Match',
      trim: true,
    },
    ballId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'Ball',
    },
    inningsNumber: {
      type: Number,
      required: true,
      enum: [1, 2],
    },
    ballSequence: {
      type: Number,
      required: true,
      min: 1,
    },
    commentary: {
      type: String,
      trim: true,
      default: '',
      maxlength: 320,
    },
    status: {
      type: String,
      required: true,
      enum: AI_COMMENTARY_STATUSES,
      default: 'generated',
    },
    provider: {
      type: String,
      trim: true,
      default: 'gemini',
    },
    model: {
      type: String,
      trim: true,
      default: 'gemini-3.5-flash-lite',
    },
    attempts: {
      type: Number,
      min: 1,
      default: 1,
    },
    errorCode: {
      type: String,
      trim: true,
      default: '',
      maxlength: 80,
    },
    lastErrorAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'aiCommentaries',
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.ballId = String(ret.ballId);
        ret.seq = ret.ballSequence;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

aiCommentarySchema.index({ ballId: 1 }, { unique: true });
aiCommentarySchema.index({ matchId: 1, ballSequence: 1 }, { unique: true });
aiCommentarySchema.index({ matchId: 1, status: 1, ballSequence: 1 });

export const AiCommentary = mongoose.model('AiCommentary', aiCommentarySchema);
export default AiCommentary;
