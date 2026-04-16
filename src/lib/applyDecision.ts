import mongoose from 'mongoose';
import Case from '@/models/Case';
import Turn from '@/models/Turn';
import BossDecision from '@/models/BossDecision';

export type BossAction = 'PROCEED' | 'REVISE' | 'MORE_ROUND' | 'MANUAL';

interface ApplyDecisionInput {
    caseId: mongoose.Types.ObjectId;
    turnId: mongoose.Types.ObjectId;
    decisionType: BossAction;
    decisionNote?: string;
    decidedBy: 'boss' | 'evaluator';
    score?: number;
    approvedByUser?: boolean;
}

interface ApplyDecisionResult {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    caseDoc: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    decision: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    newTurn: any;
}

export async function applyDecision(input: ApplyDecisionInput): Promise<ApplyDecisionResult> {
    const { caseId, turnId, decisionType, decisionNote, decidedBy, score, approvedByUser } = input;

    const caseDoc = await Case.findById(caseId);
    if (!caseDoc) {
        throw new Error('Case not found');
    }

    const currentTurn = await Turn.findById(turnId);
    if (!currentTurn) {
        throw new Error('Turn not found');
    }

    // Record the decision with new fields
    const decision = await BossDecision.create({
        caseId,
        turnId,
        decisionType,
        decisionNote: decisionNote || '',
        decidedBy,
        score,
        approvedByUser,
    });

    // Update turn evaluator decidedBy
    if (currentTurn.evaluator) {
        currentTurn.evaluator.decidedBy = decidedBy;
        currentTurn.evaluator.decidedAt = new Date();
        currentTurn.markModified('evaluator');
        await currentTurn.save();
    }

    let newTurn = null;

    if (decisionType === 'PROCEED' || decisionType === 'MANUAL') {
        caseDoc.status = 'final';
        await caseDoc.save();
    } else if (decisionType === 'REVISE' || decisionType === 'MORE_ROUND') {
        caseDoc.status = 'running';
        await caseDoc.save();

        const nextTurnIndex = currentTurn.turnIndex + 1;
        const builderPrompt = `Previous Output was reviewed.
Decision: ${decisionType}
Notes from Boss: ${decisionNote || 'None'}
Please address the feedback and provide an updated attempt.`;

        newTurn = await Turn.create({
            caseId,
            turnIndex: nextTurnIndex,
            builderPrompt,
            builderOutput: '',
            reviewerOutput: '',
            judgeOutput: '',
            solutionText: '',
            executionPromptDraft: '',
            finalExecutionPrompt: '',
            reviewerFeedback: '',
        });
    }

    return { caseDoc, decision, newTurn };
}
