import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Case from '@/models/Case';
import { getExecutionMode } from '@/lib/llm';

export async function GET() {
    try {
        await dbConnect();
        const cases = await Case.find().sort({ createdAt: -1 });
        return NextResponse.json({ success: true, data: cases });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        await dbConnect();
        const body = await req.json();
        const executionMode = getExecutionMode();
        const newCase = await Case.create({
            title: body.title || 'Untitled Case',
            goal: body.goal,
            mode: executionMode,
            status: 'draft',
            context: body.context || {},
        });
        return NextResponse.json({ success: true, data: newCase }, { status: 201 });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : String(error) },
            { status: 400 }
        );
    }
}
