import mongoose from 'mongoose';

const historicalImportStatusSchema = new mongoose.Schema(
  {
    source: { type: String, required: true, trim: true, unique: true },
    status: { type: String, enum: ['running', 'completed', 'failed'], required: true },
    startedAt: { type: Date, required: true },
    completedAt: { type: Date, default: null },
    sourceFileCount: { type: Number, min: 0, default: 0 },
    matchCount: { type: Number, min: 0, default: 0 },
    inningsCount: { type: Number, min: 0, default: 0 },
    deliveryCount: { type: Number, min: 0, default: 0 },
    superOverCount: { type: Number, min: 0, default: 0 },
    failedFiles: [{ file: String, error: String }],
  },
  { timestamps: true, collection: 'historicalImportStatus' }
);

export const HistoricalImportStatus = mongoose.model('HistoricalImportStatus', historicalImportStatusSchema);
