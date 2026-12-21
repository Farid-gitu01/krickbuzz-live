import mongoose from 'mongoose';

export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];
export const PREDICTION_STATUSES = ['open', 'locked', 'settled'];

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    matchId: {
      type: String,
      required: true,
      ref: 'Match',
      trim: true,
    },
    inningsNumber: {
      type: Number,
      required: true,
      enum: [1, 2],
    },
    inningsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Innings',
      default: null,
    },
    overNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    bucket: {
      type: String,
      required: true,
      enum: PREDICTION_BUCKETS,
    },
    actualRuns: {
      type: Number,
      min: 0,
      default: null,
    },
    points: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      required: true,
      enum: PREDICTION_STATUSES,
      default: 'open',
    },
    lockedAt: {
      type: Date,
      default: null,
    },
    settledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        if (ret.inningsId) {
          ret.inningsId = String(ret.inningsId);
        }
        ret.innings = ret.inningsNumber;
        ret.over = ret.overNumber;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

predictionSchema.index(
  { userId: 1, matchId: 1, inningsNumber: 1, overNumber: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, inningsNumber: 1, overNumber: 1, status: 1 });
predictionSchema.index({ matchId: 1, status: 1, userId: 1 });
predictionSchema.index({ userId: 1, matchId: 1, createdAt: -1 });

export const Prediction = mongoose.model('Prediction', predictionSchema);
export default Prediction;
