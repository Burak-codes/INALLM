import mongoose, { Schema, Document } from 'mongoose';

export interface ITurn extends Document {
    caseId: mongoose.Types.ObjectId;
    turnIndex: number;
    builderPrompt: string;
    builderOutput: string;
    reviewerOutput: string;
    judgeOutput: string;
    solutionText?: string;
    executionPromptDraft?: string;
    finalExecutionPrompt?: string;
    reviewerFeedback?: string;
    judgeScore?: number;
    bridgeStatus?: 'pending' | 'success' | 'failed';
    sentToBridgeAt?: Date;
    loopDetected?: boolean;
    evaluator?: {
        recommendedAction: string;
        confidence: number;
        reasons: string[];
        summary: string;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        checks: Record<string, any>;
        decidedBy?: 'evaluator' | 'boss';
        decidedAt?: Date;
    };
    providerMeta?: {
        builder?: { provider: string; model: string };
        reviewer?: { provider: string; model: string };
        judge?: { provider: string; model: string };
    };
    createdAt: Date;
}

const TurnSchema: Schema = new Schema(
    {
        caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true },
        turnIndex: { type: Number, required: true },
        builderPrompt: { type: String, default: '' },
        builderOutput: { type: String, default: '' },
        reviewerOutput: { type: String, default: '' },
        judgeOutput: { type: String, default: '' },
        solutionText: { type: String, default: '' },
        executionPromptDraft: { type: String, default: '' },
        finalExecutionPrompt: { type: String, default: '' },
        reviewerFeedback: { type: String, default: '' },
        judgeScore: { type: Number, default: undefined },
        bridgeStatus: { type: String, enum: ['pending', 'success', 'failed'], default: undefined },
        sentToBridgeAt: { type: Date, default: undefined },
        loopDetected: { type: Boolean, default: false },
        evaluator: {
            type: Schema.Types.Mixed,
            default: undefined,
        },
        providerMeta: {
            type: Schema.Types.Mixed,
            default: undefined,
        },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

export default mongoose.models.Turn || mongoose.model<ITurn>('Turn', TurnSchema);
