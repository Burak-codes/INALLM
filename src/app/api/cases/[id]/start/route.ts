import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Case from '@/models/Case';
import Turn from '@/models/Turn';
import { getExecutionMode } from '@/lib/llm';
import { runOrchestration } from '@/lib/orchestrator/runOrchestration';

export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const resolvedParams = await params;
        const { id } = resolvedParams;
        await dbConnect();

        const caseDoc = await Case.findById(id);
        if (!caseDoc) {
            return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 });
        }

        if (caseDoc.status !== 'draft') {
            return NextResponse.json({ success: false, error: 'Case already started' }, { status: 400 });
        }

        const executionMode = getExecutionMode();

        // Set execution mode on case
        caseDoc.mode = executionMode;
        caseDoc.status = 'running';
        await caseDoc.save();

        // Generate the initial prompt string for the first turn
        const builderPrompt = `We are starting a new case.
Goal: ${caseDoc.goal}
Context: ${JSON.stringify(caseDoc.context || {})}
Please analyze the goal and provide the initial implementation or thoughts.`;

        const turn = await Turn.create({
            caseId: caseDoc._id,
            turnIndex: 1,
            builderPrompt: builderPrompt,
            builderOutput: '',
            reviewerOutput: '',
            judgeOutput: '',
            solutionText: '',
            executionPromptDraft: '',
            finalExecutionPrompt: '',
            reviewerFeedback: '',
        });

        // If direct_api mode, run the full orchestration pipeline
        if (executionMode === 'direct_api') {
            try {
                const orchResult = await runOrchestration({
                    caseId: String(caseDoc._id),
                    turnId: String(turn._id),
                    goal: caseDoc.goal,
                    context: caseDoc.context,
                });

                // Re-fetch updated data
                const updatedCase = await Case.findById(id);
                const updatedTurn = await Turn.findById(turn._id);

                return NextResponse.json({
                    success: true,
                    data: {
                        case: updatedCase,
                        turn: updatedTurn,
                        orchestration: {
                            judgeDecision: orchResult.judgeDecision,
                            judgeScore: orchResult.judgeScore,
                            autoApplied: orchResult.autoApplied,
                            loopDetected: orchResult.loopDetected,
                            newTurn: orchResult.newTurn,
                        },
                    },
                });
            } catch (orchError) {
                console.error('[Start] Orchestration failed:', orchError);
                const updatedTurn = await Turn.findById(turn._id);
                return NextResponse.json({
                    success: true,
                    data: {
                        case: caseDoc,
                        turn: updatedTurn,
                        orchestrationError: orchError instanceof Error ? orchError.message : String(orchError),
                    },
                });
            }
        }

        // if antigravity_bridge mode, only run the Builder to generate the prompt, wait for manual execution/import
        if (executionMode === 'antigravity_bridge') {
            try {
                // Dynamically import runBuilder to avoid circular dependency issues if any
                const { runBuilder } = await import('@/lib/orchestrator/runBuilder');
                const builderResult = await runBuilder({ goal: caseDoc.goal, context: caseDoc.context });
                
                turn.solutionText = builderResult.solutionText;
                turn.finalExecutionPrompt = builderResult.executionPromptDraft;
                turn.executionPromptDraft = builderResult.executionPromptDraft;
                turn.providerMeta = { builder: builderResult.providerMeta };
                await turn.save();

                return NextResponse.json({ success: true, data: { case: caseDoc, turn } });
            } catch (builderError) {
                console.error('[Start] Builder failed:', builderError);
                return NextResponse.json({
                    success: true,
                    data: {
                        case: caseDoc,
                        turn,
                        orchestrationError: builderError instanceof Error ? builderError.message : String(builderError),
                    },
                });
            }
        }

        // ui_bridge mode: return as before, wait for manual import
        return NextResponse.json({ success: true, data: { case: caseDoc, turn } });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}
