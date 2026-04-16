import mongoose, { Schema, Document } from 'mongoose';

export interface IBossDecision extends Document {
    caseId: mongoose.Types.ObjectId;
    turnId: mongoose.Types.ObjectId;
    decisionType: 'PROCEED' | 'REVISE' | 'MORE_ROUND' | 'MANUAL';
    decisionNote: string;
    decidedBy: 'boss' | 'evaluator';
    score?: number;
    approvedByUser?: boolean;
    sentToBridge?: boolean;
    createdAt: Date;
}

const BossDecisionSchema: Schema = new Schema(
    {
        caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true },
        turnId: { type: Schema.Types.ObjectId, ref: 'Turn', required: true },
        decisionType: {
            type: String,
            enum: ['PROCEED', 'REVISE', 'MORE_ROUND', 'MANUAL'],
            required: true,
        },
        decisionNote: { type: String, default: '' },
        decidedBy: { type: String, enum: ['boss', 'evaluator'], default: 'boss' },
        score: { type: Number, default: undefined },
        approvedByUser: { type: Boolean, default: undefined },
        sentToBridge: { type: Boolean, default: undefined },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

export default mongoose.models.BossDecision ||
    mongoose.model<IBossDecision>('BossDecision', BossDecisionSchema);
