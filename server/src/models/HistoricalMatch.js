import mongoose from 'mongoose';

const historicalMatchSchema = new mongoose.Schema(
  {
    cricsheetId: { type: String, required: true, trim: true, unique: true },
    dataVersion: { type: String, trim: true, default: '' },
    season: { type: String, trim: true, default: '' },
    matchType: { type: String, trim: true, default: '' },
    gender: { type: String, trim: true, default: '' },
    eventName: { type: String, trim: true, default: '' },
    matchNumber: { type: Number, default: null },
    dateStart: { type: Date, default: null },
    dateEnd: { type: Date, default: null },
    venue: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    teams: [{ type: String, trim: true }],
    tossWinner: { type: String, trim: true, default: '' },
    tossDecision: { type: String, trim: true, default: '' },
    winner: { type: String, trim: true, default: '' },
    result: { type: mongoose.Schema.Types.Mixed, default: {} },
    playerOfMatch: [{ type: String, trim: true }],
    players: { type: mongoose.Schema.Types.Mixed, default: {} },
    registry: { type: mongoose.Schema.Types.Mixed, default: {} },
    officials: { type: mongoose.Schema.Types.Mixed, default: {} },
    inningsCount: { type: Number, min: 0, default: 0 },
    deliveryCount: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true, collection: 'historicalMatches' }
);

historicalMatchSchema.index({ dateStart: 1, cricsheetId: 1 });
historicalMatchSchema.index({ teams: 1, dateStart: -1 });
historicalMatchSchema.index({ venue: 1, dateStart: -1 });
historicalMatchSchema.index({ season: 1 });

export const HistoricalMatch = mongoose.model('HistoricalMatch', historicalMatchSchema);
