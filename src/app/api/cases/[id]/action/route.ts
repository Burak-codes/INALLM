import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Case from '@/models/Case';
import Turn from '@/models/Turn';
import { applyDecision, type BossAction } from '@/lib/applyDecision';
import { getExecutionMode } from '@/lib/llm';
import { runOrchestration } from '@/lib/orchestrator/runOrchestration';
import { bridgeSend } from '@/lib/bridge';

export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const resolvedParams = await params;
        const { id } = resolvedParams;
        await dbConnect();
        const body = await req.json();

        const { turnId, decisionType, decisionNote } = body;

        if (!turnId || !decisionType) {
            return NextResponse.json({ success: false, error: 'Missing turnId or decisionType' }, { status: 400 });
        }

        const validDecisions = ['PROCEED', 'REVISE', 'MORE_ROUND', 'MANUAL'];
        if (!validDecisions.includes(decisionType)) {
            return NextResponse.json({ success: false, error: 'Invalid decisionType' }, { status: 400 });
        }

        const caseDoc = await Case.findById(id);
        if (!caseDoc) {
            return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 });
        }

        const currentTurn = await Turn.findOne({ _id: turnId, caseId: caseDoc._id });
        if (!currentTurn) {
            return NextResponse.json({ success: false, error: 'Turn not found' }, { status: 404 });
        }

        // Record the judge score in the decision
        const judgeScore = currentTurn.judgeScore;

        const result = await applyDecision({
            caseId: caseDoc._id,
            turnId: currentTurn._id,
            decisionType: decisionType as BossAction,
            decisionNote: decisionNote || '',
            decidedBy: 'boss',
            score: judgeScore,
            approvedByUser: decisionType === 'PROCEED',
        });

        // Bridge integration: if PROCEED and antigravity_bridge mode, send to bridge
        const executionMode = getExecutionMode();
        let bridgeData = null;

        if (decisionType === 'PROCEED' && executionMode === 'antigravity_bridge') {
            const prompt = currentTurn.finalExecutionPrompt;
            if (prompt) {
                currentTurn.bridgeStatus = 'pending';
                await currentTurn.save();

                try {
                    const bridgeResult = await bridgeSend(prompt);
                    if (bridgeResult.success) {
                        currentTurn.bridgeStatus = 'success';
                        currentTurn.sentToBridgeAt = new Date();
                    } else {
                        currentTurn.bridgeStatus = 'failed';
                    }
                    await currentTurn.save();

                    // Update BossDecision
                    if (result.decision) {
                        result.decision.sentToBridge = bridgeResult.success;
                        await result.decision.save();
                    }

                    bridgeData = {
                        bridgeStatus: currentTurn.bridgeStatus,
                        sentToBridgeAt: currentTurn.sentToBridgeAt,
                        log: bridgeResult.logContent,
                    };
                } catch (bridgeError) {
                    console.error('[Action] Bridge send failed:', bridgeError);
                    currentTurn.bridgeStatus = 'failed';
                    await currentTurn.save();

                    bridgeData = {
                        bridgeStatus: 'failed',
                        error: bridgeError instanceof Error ? bridgeError.message : String(bridgeError),
                    };
                }
            }
        }

        // If REVISE or MORE_ROUND in direct_api or antigravity_bridge mode, auto-run orchestration
        let orchestrationData = null;

        if (
            executionMode === 'direct_api' &&
            result.newTurn &&
            (decisionType === 'REVISE' || decisionType === 'MORE_ROUND')
        ) {
            try {
                const orchResult = await runOrchestration({
                    caseId: String(caseDoc._id),
                    turnId: String(result.newTurn._id),
                    goal: caseDoc.goal,
                    context: caseDoc.context,
                    previousFeedback: decisionNote || `Decision: ${decisionType}`,
                });

                orchestrationData = {
                    judgeDecision: orchResult.judgeDecision,
                    judgeScore: orchResult.judgeScore,
                    autoApplied: orchResult.autoApplied,
                    loopDetected: orchResult.loopDetected,
                    newTurn: orchResult.newTurn,
                };
            } catch (orchError) {
                console.error('[Action] Orchestration failed on new turn:', orchError);
                orchestrationData = {
                    error: orchError instanceof Error ? orchError.message : String(orchError),
                };
            }
        }

        if (
            executionMode === 'antigravity_bridge' &&
            result.newTurn &&
            (decisionType === 'REVISE' || decisionType === 'MORE_ROUND')
        ) {
            try {
                const { runBuilder } = await import('@/lib/orchestrator/runBuilder');
                const builderResult = await runBuilder({
                    goal: caseDoc.goal,
                    context: caseDoc.context,
                    previousFeedback: decisionNote || `Decision: ${decisionType}`,
                });
                
                result.newTurn.solutionText = builderResult.solutionText;
                result.newTurn.finalExecutionPrompt = builderResult.executionPromptDraft;
                result.newTurn.executionPromptDraft = builderResult.executionPromptDraft;
                result.newTurn.providerMeta = { builder: builderResult.providerMeta };
                await result.newTurn.save();
                
            } catch (builderError) {
                console.error('[Action] Builder failed on new turn:', builderError);
            }
        }

        // Re-fetch to get latest state
        const updatedCase = await Case.findById(id);
        const updatedTurns = await Turn.find({ caseId: id }).sort({ turnIndex: 1 });

        return NextResponse.json({
            success: true,
            data: {
                decision: result.decision,
                case: updatedCase,
                newTurn: result.newTurn,
                turns: updatedTurns,
                ...(orchestrationData ? { orchestration: orchestrationData } : {}),
                ...(bridgeData ? { bridge: bridgeData } : {}),
            },
        });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}
