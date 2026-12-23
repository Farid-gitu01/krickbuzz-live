import mongoose from 'mongoose';

const wicketSchema = new mongoose.Schema(
  {
    kind: { type: String, required: true, trim: true },
    playerOut: { type: String, trim: true, default: '' },
    playerOutId: { type: String, trim: true, default: '' },
    fielders: [{ name: { type: String, trim: true }, registryId: { type: String, trim: true, default: '' } }],
  },
  { _id: false }
);

const historicalDeliverySchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, trim: true },
    inningsIndex: { type: Number, required: true, min: 1 },
    superOver: { type: Boolean, default: false },
    team: { type: String, required: true, trim: true },
    overIndex: { type: Number, required: true, min: 0 },
    deliveryIndex: { type: Number, required: true, min: 1 },
    sequence: { type: Number, required: true, min: 1 },
    actualDelivery: { type: String, trim: true, default: '' },
    batter: { type: String, required: true, trim: true },
    batterId: { type: String, trim: true, default: '' },
    bowler: { type: String, required: true, trim: true },
    bowlerId: { type: String, trim: true, default: '' },
    nonStriker: { type: String, trim: true, default: '' },
    nonStrikerId: { type: String, trim: true, default: '' },
    batterRuns: { type: Number, min: 0, default: 0 },
    extraRuns: { type: Number, min: 0, default: 0 },
    totalRuns: { type: Number, min: 0, default: 0 },
    extras: { type: mongoose.Schema.Types.Mixed, default: {} },
    wickets: { type: [wicketSchema], default: [] },
    isLegal: { type: Boolean, required: true },
    isWide: { type: Boolean, default: false },
    isNoBall: { type: Boolean, default: false },
    isBye: { type: Boolean, default: false },
    isLegBye: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'historicalDeliveries' }
);

historicalDeliverySchema.index(
  { matchId: 1, inningsIndex: 1, overIndex: 1, deliveryIndex: 1 },
  { unique: true }
);
historicalDeliverySchema.index({ matchId: 1, sequence: 1 }, { unique: true });
historicalDeliverySchema.index({ batterId: 1, matchId: 1, inningsIndex: 1 });
historicalDeliverySchema.index({ bowlerId: 1, matchId: 1, inningsIndex: 1 });
historicalDeliverySchema.index({ batterId: 1, bowlerId: 1 });
historicalDeliverySchema.index({ superOver: 1, matchId: 1 });
historicalDeliverySchema.index({ batter: 1, matchId: 1 });
historicalDeliverySchema.index({ bowler: 1, matchId: 1 });

export const HistoricalDelivery = mongoose.model('HistoricalDelivery', historicalDeliverySchema);
