import mongoose from 'mongoose';

const extrasSchema = new mongoose.Schema(
  {
    wides: { type: Number, min: 0, default: 0 },
    noBalls: { type: Number, min: 0, default: 0 },
    byes: { type: Number, min: 0, default: 0 },
    legByes: { type: Number, min: 0, default: 0 },
    total: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const inningsSchema = new mongoose.Schema(
  {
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
    battingTeam: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    bowlingTeam: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    totalRuns: {
      type: Number,
      min: 0,
      default: 0,
    },
    battingRuns: {
      type: Number,
      min: 0,
      default: 0,
    },
    wickets: {
      type: Number,
      min: 0,
      max: 10,
      default: 0,
    },
    legalBalls: {
      type: Number,
      min: 0,
      default: 0,
    },
    oversDisplay: {
      type: String,
      default: '0.0',
    },
    runRate: {
      type: Number,
      min: 0,
      default: 0,
    },
    targetRuns: {
      type: Number,
      min: 1,
      default: null,
    },
    extras: {
      type: extrasSchema,
      default: () => ({ wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 }),
    },
    currentStrikerId: {
      type: String,
      default: '',
    },
    currentStriker: {
      type: String,
      default: '',
    },
    currentNonStrikerId: {
      type: String,
      default: '',
    },
    currentNonStriker: {
      type: String,
      default: '',
    },
    currentBowlerId: {
      type: String,
      default: '',
    },
    currentBowler: {
      type: String,
      default: '',
    },
    strikerIndex: {
      type: Number,
      min: 0,
      default: 0,
    },
    nonStrikerIndex: {
      type: Number,
      min: 0,
      default: 1,
    },
    nextBatterIndex: {
      type: Number,
      min: 0,
      default: 2,
    },
    bowlerIndex: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed'],
      default: 'not_started',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

inningsSchema.index({ matchId: 1, inningsNumber: 1 }, { unique: true });

export const Innings = mongoose.model('Innings', inningsSchema);
export default Innings;
