import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Turn from '@/models/Turn';
import Case from '@/models/Case';
import { bridgeSend, bridgeCheck } from '@/lib/bridge';

export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const resolvedParams = await params;
        const { id } = resolvedParams;
        await dbConnect();
        const body = await req.json();

        const { turnId, action } = body;

        const caseDoc = await Case.findById(id);
        if (!caseDoc) {
            return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 });
        }

        // Check action — just verify bridge availability
        if (action === 'check') {
            const checkResult = await bridgeCheck();
            return NextResponse.json({
                success: checkResult.success,
                data: {
                    available: checkResult.success,
                    log: checkResult.logContent,
                    stderr: checkResult.stderr,
                },
            });
        }

        // Send action — send the finalExecutionPrompt to AntiGravity
        if (!turnId) {
            return NextResponse.json({ success: false, error: 'Missing turnId' }, { status: 400 });
        }

        const turn = await Turn.findOne({ _id: turnId, caseId: caseDoc._id });
        if (!turn) {
            return NextResponse.json({ success: false, error: 'Turn not found' }, { status: 404 });
        }

        const prompt = turn.finalExecutionPrompt;
        if (!prompt) {
            return NextResponse.json({
                success: false,
                error: 'No finalExecutionPrompt available for this turn',
            }, { status: 400 });
        }

        // Mark as pending
        turn.bridgeStatus = 'pending';
        await turn.save();

        // Execute bridge send
        const sendResult = await bridgeSend(prompt);

        // Update turn with result
        if (sendResult.success) {
            turn.bridgeStatus = 'success';
            turn.sentToBridgeAt = new Date();
        } else {
            turn.bridgeStatus = 'failed';
        }
        await turn.save();

        return NextResponse.json({
            success: sendResult.success,
            data: {
                bridgeStatus: turn.bridgeStatus,
                sentToBridgeAt: turn.sentToBridgeAt,
                log: sendResult.logContent,
                stdout: sendResult.stdout,
                stderr: sendResult.stderr,
            },
            ...(sendResult.success ? {} : { error: 'Bridge send failed. Check logs.' }),
        });
    } catch (error: unknown) {
        // Find turn to revert status if it was stuck
        const body = await req.json().catch(() => ({}));
        if (body.turnId) {
            await Turn.updateOne({ _id: body.turnId }, { $set: { bridgeStatus: 'failed' } }).catch(() => {});
        }
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}
