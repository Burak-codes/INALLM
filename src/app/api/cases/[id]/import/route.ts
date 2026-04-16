import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Turn from '@/models/Turn';
import Case from '@/models/Case';
import Settings from '@/models/Settings';
import { evaluateTurn } from '@/lib/evaluator';
import { applyDecision, type BossAction } from '@/lib/applyDecision';

function formatReviewerOutput(
    evalResult: ReturnType<typeof evaluateTurn>
): string {
    const lines: string[] = [];
    lines.push('=== AUTO EVALUATOR REPORT ===');
    lines.push('');
    lines.push(`Summary: ${evalResult.summary}`);
    lines.push(`Recommendation: ${evalResult.recommendedAction} (Confidence: ${evalResult.confidence}%)`);
    lines.push('');
    lines.push('--- Checks ---');
    for (const [key, val] of Object.entries(evalResult.checks)) {
        const status = val.ok ? '✓' : '✗';
        lines.push(`  ${status} ${key}${val.note ? ': ' + val.note : ''}`);
    }
    lines.push('');
    lines.push('--- Reasons ---');
    evalResult.reasons.forEach((r, i) => {
        lines.push(`  ${i + 1}. ${r}`);
    });
    return lines.join('\n');
}

function formatJudgeOutput(
    evalResult: ReturnType<typeof evaluateTurn>
): string {
    return `Recommendation: ${evalResult.recommendedAction} (Confidence ${evalResult.confidence}%)`;
}

export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const resolvedParams = await params;
        const { id } = resolvedParams;
        await dbConnect();
        const body = await req.json();

        if (!body.turnId || !body.response) {
            return NextResponse.json({ success: false, error: 'Missing turnId or response' }, { status: 400 });
        }

        const caseDoc = await Case.findById(id);
        if (!caseDoc) {
            return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 });
        }

        const turn = await Turn.findOne({ _id: body.turnId, caseId: caseDoc._id });
        if (!turn) {
            return NextResponse.json({ success: false, error: 'Turn not found' }, { status: 404 });
        }

        // Save builder output
        turn.builderOutput = body.response;
        await turn.save();

        // Run Reviewer & Judge for multi-LLM flow
        const { runReviewer } = await import('@/lib/orchestrator/runReviewer');
        const { runJudge } = await import('@/lib/orchestrator/runJudge');

        let judgeDecision = 'MORE_ROUND';
        let judgeScore = 50;
        let pMeta = turn.providerMeta || {};

        try {
            const reviewerResult = await runReviewer({
                goal: caseDoc.goal,
                builderOutput: body.response,
                solutionText: turn.solutionText || '',
                executionPromptDraft: turn.executionPromptDraft || '',
            });

            const judgeResult = await runJudge({
                goal: caseDoc.goal,
                builderOutput: body.response,
                solutionText: turn.solutionText || '',
                executionPromptDraft: turn.executionPromptDraft || '',
                reviewerOutput: reviewerResult.text,
            });

            turn.reviewerOutput = reviewerResult.text;
            turn.judgeOutput = judgeResult.fullText;
            turn.judgeScore = judgeResult.score;
            judgeDecision = judgeResult.decision;
            judgeScore = judgeResult.score;
            turn.reviewerFeedback = reviewerResult.text;
            
            pMeta = { ...pMeta, reviewer: reviewerResult.providerMeta, judge: judgeResult.providerMeta };
            turn.providerMeta = pMeta;
        } catch (err) {
            console.error('[Import] Reviewer/Judge failed:', err);
            turn.reviewerOutput = `Reviewer failed: ${err instanceof Error ? err.message : String(err)}`;
            turn.judgeOutput = "Judge failed.";
        }

        // Run evaluator for backward compatibility and loop detection checks
        const evalResult = evaluateTurn({
            caseTitle: caseDoc.title,
            caseGoal: caseDoc.goal,
            caseContext: caseDoc.context,
            builderPrompt: turn.builderPrompt,
            builderOutput: body.response,
        });

        // Save evaluator result, but merging with Judge info
        turn.evaluator = {
            recommendedAction: judgeDecision, // Override with Judge decision
            confidence: judgeScore, // Override with Judge score
            reasons: [turn.judgeOutput || 'No judge output', ...evalResult.reasons],
            summary: `Judge: ${judgeDecision} (Score: ${judgeScore}/100) | Evaluator: ${evalResult.recommendedAction}`,
            checks: evalResult.checks,
        };

        turn.markModified('evaluator');
        turn.markModified('providerMeta');
        await turn.save();

        // Set case to needs_approval
        caseDoc.status = 'needs_approval';
        await caseDoc.save();

        // Check auto-decision
        let autoApplied = false;
        let autoResult = null;

        let settings = await Settings.findOne({ key: 'global' });
        if (!settings) {
            settings = await Settings.create({ key: 'global' });
        }

        if (settings.autoModeEnabled && judgeScore >= settings.autoModeThreshold) {
            const action = judgeDecision as BossAction;
            const allowed =
                (action === 'PROCEED' && settings.autoModeAllowProceed) ||
                (action === 'REVISE' && settings.autoModeAllowRevise) ||
                (action === 'MORE_ROUND' && settings.autoModeAllowMoreRound) ||
                (action === 'MANUAL' && settings.autoModeAllowManual);

            if (allowed) {
                autoResult = await applyDecision({
                    caseId: caseDoc._id,
                    turnId: turn._id,
                    decisionType: action,
                    decisionNote: `Auto-applied by orchestrator (confidence: ${judgeScore}%)`,
                    decidedBy: 'evaluator',
                });
                autoApplied = true;
            }
        }

        // Re-fetch case to get latest status
        const updatedCase = autoApplied && autoResult ? autoResult.caseDoc : caseDoc;
        const updatedTurn = await Turn.findById(turn._id);

        return NextResponse.json({
            success: true,
            data: {
                turn: updatedTurn,
                case: updatedCase,
                autoApplied,
                newTurn: autoApplied && autoResult ? autoResult.newTurn : null,
            },
        });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}
