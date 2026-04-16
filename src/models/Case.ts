import mongoose, { Schema, Document } from 'mongoose';

export interface ICase extends Document {
  title: string;
  goal: string;
  context?: Record<string, unknown>;
  mode: 'ui_bridge' | 'direct_api' | 'antigravity_bridge';
  status: 'draft' | 'running' | 'needs_approval' | 'final';
  createdAt: Date;
  updatedAt: Date;
}

const CaseSchema: Schema = new Schema(
  {
    title: { type: String, required: true },
    goal: { type: String, required: true },
    context: { type: Schema.Types.Mixed },
    mode: { type: String, enum: ['ui_bridge', 'direct_api', 'antigravity_bridge'], default: 'ui_bridge' },
    status: {
      type: String,
      enum: ['draft', 'running', 'needs_approval', 'final'],
      default: 'draft',
    },
  },
  { timestamps: true }
);

export default mongoose.models.Case || mongoose.model<ICase>('Case', CaseSchema);
