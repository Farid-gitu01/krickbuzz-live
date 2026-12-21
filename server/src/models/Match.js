import mongoose from 'mongoose';

export const MATCH_FORMATS = ['T20', 'ODI', 'Test'];
export const MATCH_STATUSES = ['upcoming', 'live', 'completed'];
export const TOSS_DECISIONS = ['bat', 'bowl'];
export const MATCH_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,63}$/;

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team name is required'],
      trim: true,
      minlength: [2, 'Team name must be at least 2 characters'],
      maxlength: [80, 'Team name cannot exceed 80 characters'],
    },
    shortName: {
      type: String,
      required: [true, 'Team short name is required'],
      trim: true,
      uppercase: true,
      minlength: [2, 'Team short name must be at least 2 characters'],
      maxlength: [10, 'Team short name cannot exceed 10 characters'],
    },
    logo: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Team logo URL cannot exceed 500 characters'],
    },
  },
  { _id: false }
);

const tossSchema = new mongoose.Schema(
  {
    winnerShortName: {
      type: String,
      required: [true, 'Toss winner short name is required'],
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 10,
    },
    decision: {
      type: String,
      required: [true, 'Toss decision is required'],
      enum: TOSS_DECISIONS,
    },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: [true, 'Match ID is required'],
      trim: true,
      match: [MATCH_ID_REGEX, 'Match ID must be 2-64 alphanumeric characters, hyphens, or underscores'],
    },
    title: {
      type: String,
      required: [true, 'Match title is required'],
      trim: true,
      minlength: [3, 'Match title must be at least 3 characters'],
      maxlength: [140, 'Match title cannot exceed 140 characters'],
    },
    teamA: {
      type: teamSchema,
      required: [true, 'Team A is required'],
    },
    teamB: {
      type: teamSchema,
      required: [true, 'Team B is required'],
    },
    format: {
      type: String,
      required: true,
      enum: MATCH_FORMATS,
      default: 'T20',
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
      minlength: [2, 'Venue must be at least 2 characters'],
      maxlength: [120, 'Venue cannot exceed 120 characters'],
    },
    location: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Location cannot exceed 120 characters'],
    },
    tournament: {
      type: String,
      required: [true, 'Tournament name is required'],
      trim: true,
      minlength: [2, 'Tournament name must be at least 2 characters'],
      maxlength: [120, 'Tournament name cannot exceed 120 characters'],
    },
    status: {
      type: String,
      enum: MATCH_STATUSES,
      default: 'upcoming',
    },
    scheduledAt: {
      type: Date,
      required: [true, 'Scheduled start date/time is required'],
    },
    currentInnings: {
      type: Number,
      min: 1,
      max: 4,
      default: null,
    },
    toss: {
      type: tossSchema,
      default: null,
    },
    oversLimit: {
      type: Number,
      min: 1,
      max: 50,
      default: 20,
    },
    lastSequence: {
      type: Number,
      min: 0,
      default: 0,
    },
    resultSummary: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Result summary cannot exceed 200 characters'],
    },
    simulationState: {
      isRunning: {
        type: Boolean,
        default: false,
      },
      status: {
        type: String,
        enum: ['idle', 'running', 'paused', 'stopped'],
        default: 'idle',
      },
      intervalMs: {
        type: Number,
        min: 100,
        default: 3000,
      },
      lastTickAt: {
        type: Date,
        default: null,
      },
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

matchSchema.index({ status: 1, scheduledAt: 1 });
matchSchema.index({ tournament: 1, scheduledAt: -1 });
matchSchema.index({ createdAt: -1 });
matchSchema.index({ updatedAt: -1 });

export const Match = mongoose.model('Match', matchSchema);
export default Match;
