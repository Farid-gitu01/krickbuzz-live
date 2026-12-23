import mongoose from 'mongoose';

const pulseIqExplanationSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, trim: true },
    sourceSequence: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['generated', 'failed', 'unavailable'], required: true },
    explanation: { type: String, trim: true, maxlength: 1200, default: '' },
    supportingSequences: [{ type: Number, min: 1 }],
    model: { type: String, trim: true, default: '' },
    errorCode: { type: String, trim: true, default: '' },
    generatedAt: { type: Date, default: null },
  },
  {
    collection: 'pulseIqExplanations',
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

pulseIqExplanationSchema.index({ matchId: 1, sourceSequence: 1 }, { unique: true });

export const PulseIqExplanation = mongoose.model('PulseIqExplanation', pulseIqExplanationSchema);
