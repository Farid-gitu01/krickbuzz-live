import mongoose from 'mongoose';

const historicalInningsSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, trim: true, index: true },
    inningsIndex: { type: Number, required: true, min: 1 },
    team: { type: String, required: true, trim: true },
    superOver: { type: Boolean, default: false },
    ballsPerOver: { type: Number, default: 6 },
    deliveryCount: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true, collection: 'historicalInnings' }
);

historicalInningsSchema.index({ matchId: 1, inningsIndex: 1 }, { unique: true });
historicalInningsSchema.index({ team: 1, superOver: 1 });

export const HistoricalInnings = mongoose.model('HistoricalInnings', historicalInningsSchema);
