import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Settings from '@/models/Settings';

async function getOrCreateSettings() {
    let settings = await Settings.findOne({ key: 'global' });
    if (!settings) {
        settings = await Settings.create({ key: 'global' });
    }
    return settings;
}

export async function GET() {
    try {
        await dbConnect();
        const settings = await getOrCreateSettings();
        return NextResponse.json({ success: true, data: settings });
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
        const settings = await getOrCreateSettings();

        if (typeof body.autoModeEnabled === 'boolean') settings.autoModeEnabled = body.autoModeEnabled;
        if (typeof body.autoModeThreshold === 'number') settings.autoModeThreshold = body.autoModeThreshold;
        if (typeof body.autoModeAllowProceed === 'boolean') settings.autoModeAllowProceed = body.autoModeAllowProceed;
        if (typeof body.autoModeAllowRevise === 'boolean') settings.autoModeAllowRevise = body.autoModeAllowRevise;
        if (typeof body.autoModeAllowMoreRound === 'boolean') settings.autoModeAllowMoreRound = body.autoModeAllowMoreRound;
        if (typeof body.autoModeAllowManual === 'boolean') settings.autoModeAllowManual = body.autoModeAllowManual;

        await settings.save();

        return NextResponse.json({ success: true, data: settings });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : String(error) },
            { status: 500 }
        );
    }
}
