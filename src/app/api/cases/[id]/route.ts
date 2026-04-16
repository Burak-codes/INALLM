import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Case from '@/models/Case';
import Turn from '@/models/Turn';
import BossDecision from '@/models/BossDecision';

export async function GET(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const resolvedParams = await params;
        const { id } = resolvedParams;
        await dbConnect();
        const caseDoc = await Case.findById(id);

        if (!caseDoc) {
            return NextResponse.json(
                { success: false, error: 'Case not found' },
                { status: 404 }
            );
        }

        const turns = await Turn.find({ caseId: id }).sort({ turnIndex: 1 });
        const decisions = await BossDecision.find({ caseId: id }).sort({ createdAt: 1 });

        return NextResponse.json({
            success: true,
            data: {
                case: caseDoc,
                turns,
                decisions,
            },
        });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}
