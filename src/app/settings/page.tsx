"use client";

import { useEffect, useState } from "react";
import {
    Settings as SettingsIcon,
    ShieldAlert,
    RotateCcw,
    Zap,
    AlertTriangle,
    Globe,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/components/LanguageProvider";

interface AutoSettings {
    autoModeEnabled: boolean;
    autoModeThreshold: number;
    autoModeAllowProceed: boolean;
    autoModeAllowRevise: boolean;
    autoModeAllowMoreRound: boolean;
    autoModeAllowManual: boolean;
}

const DEFAULT_AUTO: AutoSettings = {
    autoModeEnabled: false,
    autoModeThreshold: 85,
    autoModeAllowProceed: false,
    autoModeAllowRevise: true,
    autoModeAllowMoreRound: true,
    autoModeAllowManual: false,
};

const MODAL_IDS = ["PROCEED", "REVISE", "MORE_ROUND", "MANUAL"] as const;

export default function SettingsPage() {
    const [preferences, setPreferences] = useState<Record<string, boolean>>({});
    const [auto, setAuto] = useState<AutoSettings>(DEFAULT_AUTO);
    const [autoSaving, setAutoSaving] = useState(false);
    const [autoSaved, setAutoSaved] = useState(false);

    const t = useTranslations("settings");
    const tms = useTranslations("modalsSettings");
    const { locale, setLocale } = useLanguage();

    useEffect(() => {
        loadPreferences();
        loadAutoSettings();
    }, []);

    const loadPreferences = () => {
        const prefs: Record<string, boolean> = {};
        MODAL_IDS.forEach((m) => {
            prefs[m] = localStorage.getItem(`inallm_modal_${m}`) !== "hidden";
        });
        setPreferences(prefs);
    };

    const loadAutoSettings = async () => {
        try {
            const res = await fetch("/api/settings");
            const data = await res.json();
            if (data.success) {
                setAuto({
                    autoModeEnabled: data.data.autoModeEnabled ?? false,
                    autoModeThreshold: data.data.autoModeThreshold ?? 85,
                    autoModeAllowProceed: data.data.autoModeAllowProceed ?? false,
                    autoModeAllowRevise: data.data.autoModeAllowRevise ?? true,
                    autoModeAllowMoreRound: data.data.autoModeAllowMoreRound ?? true,
                    autoModeAllowManual: data.data.autoModeAllowManual ?? false,
                });
            }
        } catch (e) {
            console.error("Failed to load auto settings", e);
        }
    };

    const saveAutoSettings = async (updated: AutoSettings) => {
        setAutoSaving(true);
        try {
            await fetch("/api/settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updated),
            });
            setAutoSaved(true);
            setTimeout(() => setAutoSaved(false), 2000);
        } catch (e) {
            console.error("Failed to save auto settings", e);
        } finally {
            setAutoSaving(false);
        }
    };

    const updateAuto = (key: keyof AutoSettings, value: boolean | number) => {
        const updated = { ...auto, [key]: value };
        setAuto(updated);
        saveAutoSettings(updated);
    };

    const handleToggle = (id: string, currentlyShowing: boolean) => {
        if (currentlyShowing) {
            localStorage.setItem(`inallm_modal_${id}`, "hidden");
        } else {
            localStorage.removeItem(`inallm_modal_${id}`);
        }
        loadPreferences();
    };

    const handleResetAll = () => {
        MODAL_IDS.forEach((m) => {
            localStorage.removeItem(`inallm_modal_${m}`);
        });
        loadPreferences();
    };

    return (
        <div className="p-8 max-w-4xl mx-auto h-full flex flex-col space-y-6 overflow-auto">
            <header className="mb-2 flex items-center space-x-3 pb-6 border-b border-gray-800">
                <div className="p-2 bg-gray-900 rounded-lg">
                    <SettingsIcon size={24} className="text-gray-400" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">{t("title")}</h1>
                    <p className="text-gray-400 text-sm mt-1">{t("subtitle")}</p>
                </div>
            </header>

            {/* Language Section */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden shadow-sm">
                <div className="p-6 border-b border-gray-800">
                    <div className="flex items-center space-x-2 mb-2">
                        <Globe size={18} className="text-indigo-500" />
                        <h2 className="text-lg font-semibold text-white">{t("language")}</h2>
                    </div>
                    <p className="text-gray-400 text-sm">{t("languageDesc")}</p>
                </div>
                <div className="p-6">
                    <select
                        value={locale}
                        onChange={(e) => setLocale(e.target.value as "en" | "tr")}
                        className="bg-black border border-gray-800 text-white rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                    >
                        <option value="tr">{t("languageTR")}</option>
                        <option value="en">{t("languageEN")}</option>
                    </select>
                </div>
            </div>

            {/* Auto Evaluator Section */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden shadow-sm">
                <div className="p-6 border-b border-gray-800">
                    <div className="flex items-center space-x-2 mb-2">
                        <Zap size={18} className="text-amber-500" />
                        <h2 className="text-lg font-semibold text-white">{t("autoEvaluator")}</h2>
                        {autoSaved && (
                            <span className="ml-2 text-xs text-green-500 font-medium">{t("saved")}</span>
                        )}
                        {autoSaving && (
                            <span className="ml-2 text-xs text-gray-500 font-medium">{t("saving")}</span>
                        )}
                    </div>
                    <p className="text-gray-400 text-sm">{t("autoEvaluatorDesc")}</p>
                </div>

                <div className="divide-y divide-gray-800">
                    {/* Master Toggle */}
                    <div className="p-6 flex items-center justify-between hover:bg-gray-800/50 transition-colors">
                        <div>
                            <h3 className="text-gray-200 font-medium">{t("enableAutoMode")}</h3>
                            <p className="text-gray-500 text-sm mt-1">{t("enableAutoModeDesc")}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={auto.autoModeEnabled}
                                onChange={() => updateAuto("autoModeEnabled", !auto.autoModeEnabled)}
                            />
                            <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                        </label>
                    </div>

                    {/* Threshold Slider */}
                    <div className="p-6 hover:bg-gray-800/50 transition-colors">
                        <div className="flex items-center justify-between mb-3">
                            <div>
                                <h3 className="text-gray-200 font-medium">{t("confidenceThreshold")}</h3>
                                <p className="text-gray-500 text-sm mt-1">{t("confidenceThresholdDesc")}</p>
                            </div>
                            <span className="text-amber-500 font-mono font-bold text-lg">{auto.autoModeThreshold}%</span>
                        </div>
                        <input
                            type="range"
                            min={50}
                            max={100}
                            step={5}
                            value={auto.autoModeThreshold}
                            onChange={(e) => updateAuto("autoModeThreshold", Number(e.target.value))}
                            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                        />
                    </div>

                    {/* Allowed actions */}
                    <div className="p-6 hover:bg-gray-800/50 transition-colors">
                        <h3 className="text-gray-200 font-medium mb-3">{t("allowedAutoActions")}</h3>
                        <div className="space-y-3">
                            <label className="flex items-center space-x-3 cursor-pointer">
                                <input type="checkbox" checked={auto.autoModeAllowRevise} onChange={() => updateAuto("autoModeAllowRevise", !auto.autoModeAllowRevise)} className="w-4 h-4 accent-amber-500 rounded" />
                                <span className="text-gray-300 text-sm">{t("allowAutoRevise")}</span>
                            </label>
                            <label className="flex items-center space-x-3 cursor-pointer">
                                <input type="checkbox" checked={auto.autoModeAllowMoreRound} onChange={() => updateAuto("autoModeAllowMoreRound", !auto.autoModeAllowMoreRound)} className="w-4 h-4 accent-amber-500 rounded" />
                                <span className="text-gray-300 text-sm">{t("allowAutoMoreRound")}</span>
                            </label>
                            <label className="flex items-center space-x-3 cursor-pointer">
                                <input type="checkbox" checked={auto.autoModeAllowProceed} onChange={() => updateAuto("autoModeAllowProceed", !auto.autoModeAllowProceed)} className="w-4 h-4 accent-amber-500 rounded" />
                                <div>
                                    <span className="text-gray-300 text-sm">{t("allowAutoProceed")}</span>
                                    <span className="ml-2 text-xs text-yellow-600 font-medium">{t("allowAutoProceedSafety")}</span>
                                </div>
                            </label>
                            <label className="flex items-center space-x-3 cursor-pointer">
                                <input type="checkbox" checked={auto.autoModeAllowManual} onChange={() => updateAuto("autoModeAllowManual", !auto.autoModeAllowManual)} className="w-4 h-4 accent-amber-500 rounded" />
                                <span className="text-gray-300 text-sm">{t("allowAutoManual")}</span>
                            </label>
                        </div>
                    </div>

                    {!auto.autoModeAllowProceed && auto.autoModeEnabled && (
                        <div className="p-4 bg-yellow-900/10 border-t border-yellow-900/20">
                            <div className="flex items-center space-x-2 text-yellow-500 text-sm">
                                <AlertTriangle size={16} />
                                <span>{t("autoProceedWarning")}</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Confirmation Modals Section */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden shadow-sm">
                <div className="p-6 border-b border-gray-800">
                    <div className="flex items-center space-x-2 mb-2">
                        <ShieldAlert size={18} className="text-blue-500" />
                        <h2 className="text-lg font-semibold text-white">{t("confirmationModals")}</h2>
                    </div>
                    <p className="text-gray-400 text-sm">{t("confirmationModalsDesc")}</p>
                </div>

                <div className="divide-y divide-gray-800">
                    {MODAL_IDS.map((modalId) => (
                        <div key={modalId} className="p-6 flex items-center justify-between hover:bg-gray-800/50 transition-colors">
                            <div>
                                <h3 className="text-gray-200 font-medium">{tms(`${modalId}.label`)}</h3>
                                <p className="text-gray-500 text-sm mt-1">{tms(`${modalId}.desc`)}</p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={preferences[modalId] ?? true}
                                    onChange={() => handleToggle(modalId, preferences[modalId])}
                                />
                                <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                        </div>
                    ))}
                </div>

                <div className="p-6 bg-gray-950/50 border-t border-gray-800 flex justify-between items-center">
                    <div>
                        <p className="text-sm font-medium text-gray-300">{t("resetAll")}</p>
                        <p className="text-xs text-gray-500 mt-1">{t("resetAllDesc")}</p>
                    </div>
                    <button
                        onClick={handleResetAll}
                        className="bg-gray-800 hover:bg-gray-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 border border-gray-700 hover:border-gray-600"
                    >
                        <RotateCcw size={16} />
                        <span>{t("resetDefaults")}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
