import mongoose, { Schema, Document } from 'mongoose';

export interface ISettings extends Document {
    key: string;
    autoModeEnabled: boolean;
    autoModeThreshold: number;
    autoModeAllowProceed: boolean;
    autoModeAllowRevise: boolean;
    autoModeAllowMoreRound: boolean;
    autoModeAllowManual: boolean;
}

const SettingsSchema: Schema = new Schema(
    {
        key: { type: String, default: 'global', unique: true },
        autoModeEnabled: { type: Boolean, default: false },
        autoModeThreshold: { type: Number, default: 85 },
        autoModeAllowProceed: { type: Boolean, default: false },
        autoModeAllowRevise: { type: Boolean, default: true },
        autoModeAllowMoreRound: { type: Boolean, default: true },
        autoModeAllowManual: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export default mongoose.models.Settings || mongoose.model<ISettings>('Settings', SettingsSchema);
