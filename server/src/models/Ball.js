import mongoose from 'mongoose';

export const EXTRA_TYPES = ['none', 'wide', 'no_ball', 'bye', 'leg_bye'];
export const WICKET_TYPES = ['none', 'bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket'];

const scoreSnapshotSchema = new mongoose.Schema(
  {
    totalRuns: { type: Number, required: true, min: 0 },
    wickets: { type: Number, required: true, min: 0, max: 10 },
    oversDisplay: { type: String, required: true },
    runRate: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      ref: 'Match',
      trim: true,
    },
    inningsId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'Innings',
    },
    inningsNumber: {
      type: Number,
      required: true,
      enum: [1, 2],
    },
    sequence: {
      type: Number,
      required: true,
      min: 1,
    },
    overNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    ballInOver: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },
    ballDisplay: {
      type: String,
      required: true,
      trim: true,
    },
    isLegalDelivery: {
      type: Boolean,
      required: true,
      default: true,
    },
    batterId: {
      type: String,
      required: true,
      trim: true,
    },
    batterName: {
      type: String,
      required: true,
      trim: true,
    },
    nonStrikerId: {
      type: String,
      required: true,
      trim: true,
    },
    nonStrikerName: {
      type: String,
      required: true,
      trim: true,
    },
    bowlerId: {
      type: String,
      required: true,
      trim: true,
    },
    bowlerName: {
      type: String,
      required: true,
      trim: true,
    },
    batterRuns: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
      default: 0,
    },
    extraType: {
      type: String,
      required: true,
      enum: EXTRA_TYPES,
      default: 'none',
    },
    extraRuns: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    totalRuns: {
      type: Number,
      required: true,
      min: 0,
    },
    isBoundary: {
      type: Boolean,
      default: false,
    },
    isWicket: {
      type: Boolean,
      default: false,
    },
    wicketType: {
      type: String,
      enum: WICKET_TYPES,
      default: 'none',
    },
    dismissedPlayer: {
      type: String,
      default: '',
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 280,
    },
    scoreSnapshot: {
      type: scoreSnapshotSchema,
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.seq = ret.sequence;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.seq = ret.sequence;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

ballSchema.index({ matchId: 1, inningsNumber: 1, sequence: 1 }, { unique: true });
ballSchema.index({ matchId: 1, sequence: 1 }, { unique: true });
ballSchema.index({ matchId: 1, inningsNumber: 1, overNumber: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
export default Ball;
