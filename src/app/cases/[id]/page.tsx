"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import {
    Play,
    Copy,
    CheckCircle2,
    Edit3,
    RefreshCcw,
    UserSquare2,
    AlertCircle,
    Zap,
    Send,
    AlertTriangle,
    FileText,
    Terminal,
    BarChart3,
} from "lucide-react";
import { CustomModal } from "@/components/CustomModal";
import { useTranslations } from "next-intl";

export default function CaseDetailsPage() {
    const { id } = useParams();
    const t = useTranslations("caseDetail");
    const tm = useTranslations("modals");
    const ts = useTranslations("status");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [caseData, setCaseData] = useState<any>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [turns, setTurns] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [importing, setImporting] = useState(false);
    const [importText, setImportText] = useState("");

    // Modals state
    const [activeModal, setActiveModal] = useState<string | null>(null);
    const [decisionNote, setDecisionNote] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const [copiedField, setCopiedField] = useState<string | null>(null);
    const [bridgeLoading, setBridgeLoading] = useState(false);
    const [bridgeError, setBridgeError] = useState<string | null>(null);

    const fetchCase = useCallback(async () => {
        try {
            const res = await fetch(`/api/cases/${id}`);
            const data = await res.json();
            if (data.success) {
                setCaseData(data.data.case);
                setTurns(data.data.turns);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchCase();
    }, [fetchCase]);

    // Global hotkey for focusing import text area (Ctrl+Shift+I)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'i') {
                e.preventDefault();
                const textarea = document.getElementById("import-response-textarea");
                if (textarea) {
                    textarea.focus();
                }
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    const handleStartCase = async () => {
        try {
            const res = await fetch(`/api/cases/${id}/start`, { method: "POST" });
            const data = await res.json();
            if (data.success) {
                setCaseData(data.data.case);
                setTurns((prev) => [...prev, data.data.turn]);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleCopy = (text: string, fieldId: string) => {
        navigator.clipboard.writeText(text);
        setCopiedField(fieldId);
        setTimeout(() => setCopiedField(null), 2000);
    };

    const handleImportResponse = async () => {
        if (!importText.trim() || turns.length === 0) return;

        setImporting(true);
        const currentTurn = turns[turns.length - 1];

        try {
            const res = await fetch(`/api/cases/${id}/import`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    turnId: currentTurn._id,
                    response: importText.trim()
                }),
            });
            const data = await res.json();
            if (data.success) {
                setImportText("");
                await fetchCase();
            }
        } catch (e) {
            console.error(e);
        } finally {
            setImporting(false);
        }
    };

    const executeAction = async (actionType: string) => {
        setActionLoading(true);
        setBridgeError(null);
        const currentTurn = turns[turns.length - 1];
        try {
            const res = await fetch(`/api/cases/${id}/action`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    turnId: currentTurn._id,
                    decisionType: actionType,
                    decisionNote: decisionNote
                }),
            });
            const data = await res.json();
            if (data.success) {
                setDecisionNote("");
                // Check bridge status
                if (data.data.bridge && data.data.bridge.bridgeStatus === 'failed') {
                    setBridgeError(data.data.bridge.error || 'Bridge send failed');
                }
                await fetchCase();
            }
        } catch (e) {
            console.error(e);
        } finally {
            setActiveModal(null);
            setActionLoading(false);
        }
    };

    const handleManualBridgeSend = async (targetTurn: any) => {
        if (!targetTurn?.finalExecutionPrompt) return;

        setBridgeLoading(true);
        setBridgeError(null);
        try {
            const res = await fetch(`/api/cases/${id}/bridge`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ turnId: targetTurn._id }),
            });
            const data = await res.json();
            if (data.success) {
                await fetchCase();
            } else {
                setBridgeError(data.error || 'Bridge send failed');
            }
        } catch (e) {
            console.error(e);
            setBridgeError('Bridge send failed: network error');
        } finally {
            setBridgeLoading(false);
        }
    };

    const attemptAction = (actionType: string) => {
        const isHidden = localStorage.getItem(`inallm_modal_${actionType}`) === "hidden";
        if (isHidden) {
            executeAction(actionType);
        } else {
            setActiveModal(actionType);
        }
    };

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-green-400';
        if (score >= 60) return 'text-yellow-400';
        return 'text-red-400';
    };

    const getScoreBg = (score: number) => {
        if (score >= 80) return 'bg-green-500/10 border-green-500/30';
        if (score >= 60) return 'bg-yellow-500/10 border-yellow-500/30';
        return 'bg-red-500/10 border-red-500/30';
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
            </div>
        );
    }

    if (!caseData) {
        return <div className="p-8 text-center text-red-400">{t("caseNotFound")}</div>;
    }

    const currentTurn = turns.length > 0 ? turns[turns.length - 1] : null;
    const isAntiGravityBridge = caseData.mode === 'antigravity_bridge';

    return (
        <div className="flex flex-col h-full">
            {/* Header */}
            <header className="border-b border-gray-800 bg-gray-950 p-6 flex-shrink-0">
                <div className="max-w-5xl mx-auto flex justify-between items-start">
                    <div>
                        <div className="flex items-center space-x-3 mb-2">
                            <h1 className="text-2xl font-bold text-white">{caseData.title}</h1>
                            <span className="px-2 py-1 text-xs rounded-full bg-gray-800 text-gray-300 uppercase tracking-wider font-semibold">
                                {ts(caseData.status)}
                            </span>
                            {isAntiGravityBridge && (
                                <span className="px-2 py-1 text-xs rounded-full bg-cyan-900/30 text-cyan-400 border border-cyan-800/30 font-semibold">
                                    AG Bridge
                                </span>
                            )}
                        </div>
                        <p className="text-gray-400 text-sm max-w-3xl">{caseData.goal}</p>
                    </div>

                    {caseData.status === "draft" && (
                        <button
                            onClick={handleStartCase}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg text-sm font-medium flex items-center space-x-2 transition-colors shadow-lg shadow-blue-900/20"
                        >
                            <Play size={16} />
                            <span>{t("startCase")}</span>
                        </button>
                    )}
                </div>
            </header>

            {/* Bridge Warning */}
            {isAntiGravityBridge && (
                <div className="bg-amber-950/20 border-b border-amber-900/30 px-6 py-2">
                    <div className="max-w-5xl mx-auto flex items-center space-x-2 text-xs text-amber-400">
                        <AlertTriangle size={14} />
                        <span>{t("bridgeWarning")}</span>
                    </div>
                </div>
            )}

            {/* Main Content Area */}
            <main className="flex-1 overflow-auto p-6">
                <div className="max-w-5xl mx-auto space-y-8 pb-32">

                    {/* Turns Timeline */}
                    {turns.map((turn, tIdx) => (
                        <div key={turn._id} className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden shadow-sm">
                            <div className="bg-gray-900/80 px-4 py-3 border-b border-gray-800 flex justify-between items-center text-sm">
                                <span className="font-semibold text-gray-300 tracking-wide uppercase">Turn #{turn.turnIndex}</span>
                                <div className="flex items-center space-x-3">
                                    {turn.judgeScore !== undefined && turn.judgeScore !== null && (
                                        <span className={`px-2 py-0.5 text-xs font-mono rounded border ${getScoreBg(turn.judgeScore)} ${getScoreColor(turn.judgeScore)}`}>
                                            {t("judgeScore")}: {turn.judgeScore}/100
                                        </span>
                                    )}
                                    <span className="text-gray-500">{format(new Date(turn.createdAt), "h:mm a")}</span>
                                </div>
                            </div>

                            <div className="p-5 space-y-6">

                                {/* Loop Detection Warning */}
                                {turn.loopDetected && (
                                    <div className="bg-yellow-950/20 border border-yellow-900/30 rounded-lg p-3 flex items-center space-x-2">
                                        <AlertTriangle size={16} className="text-yellow-500 flex-shrink-0" />
                                        <span className="text-sm text-yellow-400">{t("loopWarning")}</span>
                                    </div>
                                )}

                                {/* Builder Prompt */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="text-sm font-medium text-gray-400 uppercase tracking-wider">{t("builderPrompt")}</h3>
                                        <button
                                            onClick={() => handleCopy(turn.builderPrompt, `prompt-${turn._id}`)}
                                            className="text-gray-400 hover:text-white flex items-center space-x-1.5 text-xs bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-md transition-colors"
                                        >
                                            {copiedField === `prompt-${turn._id}` ? <CheckCircle2 size={14} className="text-green-500" /> : <Copy size={14} />}
                                            <span className={copiedField === `prompt-${turn._id}` ? "text-green-500" : ""}>{copiedField === `prompt-${turn._id}` ? t("copied") : t("copyPrompt")}</span>
                                        </button>
                                    </div>
                                    <div className="bg-black/50 border border-gray-800 rounded-lg p-4 text-sm text-gray-300 whitespace-pre-wrap font-mono relative group">
                                        {turn.builderPrompt}
                                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 px-2 py-1 rounded text-xs text-gray-500">
                                            {t("pressF8")}
                                        </div>
                                    </div>
                                </div>

                                {/* Response / Import */}
                                {turn.builderOutput ? (
                                    <div>
                                        <h3 className="text-sm font-medium text-blue-400 uppercase tracking-wider mb-2">{t("antiGravityResponse")}</h3>
                                        <div className="bg-blue-950/20 border border-blue-900/30 rounded-lg p-4 text-sm text-gray-200 whitespace-pre-wrap max-h-60 overflow-y-auto">
                                            {turn.builderOutput}
                                        </div>
                                    </div>
                                ) : caseData.status === "running" && tIdx === turns.length - 1 ? (
                                    <div className="border-t border-gray-800 pt-6 mt-6">
                                        <h3 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-3">{t("importResponse")}</h3>
                                        <textarea
                                            id="import-response-textarea"
                                            className="w-full bg-black border border-gray-800 text-white rounded-lg p-4 text-sm min-h-[120px] focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-gray-600 mb-3"
                                            placeholder={t("importPlaceholder")}
                                            value={importText}
                                            onChange={(e) => setImportText(e.target.value)}
                                        />
                                        <button
                                            onClick={handleImportResponse}
                                            disabled={importing || !importText.trim()}
                                            className="bg-gray-800 hover:bg-gray-700 disabled:bg-gray-900 disabled:text-gray-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium flex items-center space-x-2 transition-colors"
                                        >
                                            {importing ? (
                                                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                            ) : (
                                                <Send size={16} />
                                            )}
                                            <span>{t("importResult")}</span>
                                        </button>
                                    </div>
                                ) : null}

                                {/* === FOUR SEPARATE BLOCKS === */}

                                {/* Block 1: Orchestrator Review (Purple) */}
                                {turn.reviewerOutput && (
                                    <div className="mt-6 pt-6 border-t border-gray-800 border-dashed">
                                        <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-2 flex items-center">
                                            <AlertCircle size={14} className="mr-1.5" /> {t("orchestratorReview")}
                                        </h3>
                                        <div className="bg-purple-900/10 border border-purple-900/20 rounded-lg p-4 text-sm text-gray-300 whitespace-pre-wrap max-h-60 overflow-y-auto">
                                            {turn.reviewerOutput}
                                        </div>
                                    </div>
                                )}

                                {/* Block 2: Orchestrator Judge (Emerald) */}
                                {turn.judgeOutput && (
                                    <div className="mt-4">
                                        <h3 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2 flex items-center">
                                            <BarChart3 size={14} className="mr-1.5" /> {t("orchestratorJudge")}
                                        </h3>
                                        <div className="bg-emerald-900/10 border border-emerald-900/20 rounded-lg p-4">
                                            {turn.judgeScore !== undefined && turn.judgeScore !== null && (
                                                <div className="flex items-center space-x-3 mb-3">
                                                    <div className={`px-3 py-1 rounded-lg font-mono text-lg font-bold border ${getScoreBg(turn.judgeScore)} ${getScoreColor(turn.judgeScore)}`}>
                                                        {turn.judgeScore}
                                                    </div>
                                                    <div className="text-xs text-gray-400">
                                                        {turn.judgeScore >= 80 && "✅ PROCEED"}
                                                        {turn.judgeScore >= 60 && turn.judgeScore < 80 && "🔄 MORE_ROUND"}
                                                        {turn.judgeScore < 60 && "⚠️ REVISE"}
                                                    </div>
                                                </div>
                                            )}
                                            <div className="text-sm text-gray-300 whitespace-pre-wrap max-h-40 overflow-y-auto">
                                                {turn.judgeOutput}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Block 3: Solution Text (Blue) */}
                                {turn.solutionText && (
                                    <div className="mt-4">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-xs font-semibold text-blue-400 uppercase tracking-wider flex items-center">
                                                <FileText size={14} className="mr-1.5" /> {t("solutionText")}
                                            </h3>
                                            <button
                                                onClick={() => handleCopy(turn.solutionText, `solution-${turn._id}`)}
                                                className="text-gray-400 hover:text-white flex items-center space-x-1 text-xs bg-gray-800 hover:bg-gray-700 px-2 py-1 rounded-md transition-colors"
                                            >
                                                {copiedField === `solution-${turn._id}` ? <CheckCircle2 size={12} className="text-green-500" /> : <Copy size={12} />}
                                            </button>
                                        </div>
                                        <div className="bg-blue-950/10 border border-blue-900/20 rounded-lg p-4 text-sm text-gray-300 whitespace-pre-wrap max-h-60 overflow-y-auto">
                                            {turn.solutionText}
                                        </div>
                                    </div>
                                )}

                                {/* Block 4: Final Execution Prompt (Cyan/Teal) */}
                                {turn.finalExecutionPrompt && (
                                    <div className="mt-4">
                                        <div className="flex items-center justify-between mb-2">
                                            <h3 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider flex items-center">
                                                <Terminal size={14} className="mr-1.5" /> {t("executionPrompt")}
                                            </h3>
                                            <div className="flex space-x-2">
                                                {isAntiGravityBridge && currentTurn?.bridgeStatus !== 'success' && !turn.builderOutput && caseData.status === "running" && (
                                                    <button
                                                        onClick={() => handleManualBridgeSend(turn)}
                                                        disabled={bridgeLoading}
                                                        className="text-cyan-400 hover:text-white flex items-center space-x-1.5 text-xs bg-cyan-900/30 hover:bg-cyan-800/50 border border-cyan-800/50 px-2.5 py-1 rounded-md transition-colors"
                                                    >
                                                        {bridgeLoading ? <div className="w-3 h-3 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <Send size={12} />}
                                                        <span>{t("sendToAntiGravity")}</span>
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleCopy(turn.finalExecutionPrompt, `exec-${turn._id}`)}
                                                    className="text-gray-400 hover:text-white flex items-center space-x-1.5 text-xs bg-gray-800 hover:bg-gray-700 px-2.5 py-1 rounded-md transition-colors"
        
                                            >
                                                {copiedField === `exec-${turn._id}` ? <CheckCircle2 size={12} className="text-green-500" /> : <Copy size={12} />}
                                                <span className={copiedField === `exec-${turn._id}` ? "text-green-500" : ""}>{t("copyExecutionPrompt")}</span>
                                            </button>
                                            </div>
                                        </div>
                                        <div className="bg-cyan-950/10 border border-cyan-900/20 rounded-lg p-4 text-sm text-gray-200 whitespace-pre-wrap max-h-60 overflow-y-auto font-mono">
                                            {turn.finalExecutionPrompt}
                                        </div>

                                        {/* Bridge Status */}
                                        {turn.bridgeStatus && (
                                            <div className={`mt-2 px-3 py-2 rounded-lg text-xs flex items-center space-x-2 ${
                                                turn.bridgeStatus === 'success'
                                                    ? 'bg-green-950/20 border border-green-900/30 text-green-400'
                                                    : turn.bridgeStatus === 'failed'
                                                    ? 'bg-red-950/20 border border-red-900/30 text-red-400'
                                                    : 'bg-yellow-950/20 border border-yellow-900/30 text-yellow-400'
                                            }`}>
                                                {turn.bridgeStatus === 'success' && <><CheckCircle2 size={12} /> <span>{t("bridgeSuccess")}</span></>}
                                                {turn.bridgeStatus === 'failed' && <><AlertCircle size={12} /> <span>{t("bridgeFailed")}</span></>}
                                                {turn.bridgeStatus === 'pending' && <><div className="w-3 h-3 border-2 border-yellow-400/30 border-t-yellow-400 rounded-full animate-spin" /> <span>Sending...</span></>}
                                                {turn.sentToBridgeAt && (
                                                    <span className="text-gray-500 ml-auto">{format(new Date(turn.sentToBridgeAt), "h:mm:ss a")}</span>
                                                )}
                                            </div>
                                        )}
                                        
                                        {/* Bridge error display visible globally */}
                                        {bridgeError && tIdx === turns.length - 1 && (
                                            <div className="mt-3 bg-red-950/20 border border-red-900/30 rounded-lg px-4 py-3 text-xs text-red-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                                <div className="flex items-center space-x-2">
                                                    <AlertCircle size={16} className="shrink-0" />
                                                    <span className="font-medium">{bridgeError}</span>
                                                </div>
                                                <button
                                                    onClick={() => handleCopy(turn.finalExecutionPrompt, 'bridge-fallback')}
                                                    className="shrink-0 text-red-300 hover:text-white flex items-center space-x-1 px-3 py-1.5 rounded bg-red-900/20 hover:bg-red-900/50 border border-red-900/50 transition-all font-medium"
                                                >
                                                    <Copy size={12} />
                                                    <span>{t("copyExecutionPrompt")}</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Auto Evaluator Panel */}
                                {turn.evaluator && (
                                    <div className="mt-6 pt-6 border-t border-gray-800 border-dashed">
                                        <div className="bg-amber-950/10 border border-amber-900/20 rounded-lg p-4">
                                            <div className="flex items-center justify-between mb-3">
                                                <div className="flex items-center space-x-2">
                                                    <Zap size={16} className="text-amber-500" />
                                                    <h3 className="text-xs font-semibold text-amber-400 uppercase tracking-wider">{t("autoEvaluator")}</h3>
                                                </div>
                                                <div className="flex items-center space-x-2">
                                                    {turn.evaluator.decidedBy === 'evaluator' && (
                                                        <span className="px-2 py-0.5 text-[10px] rounded-full bg-amber-600/20 text-amber-400 font-semibold uppercase tracking-wider">
                                                            {t("autoApplied")}
                                                        </span>
                                                    )}
                                                    <span className="px-2 py-0.5 text-xs rounded-full bg-gray-800 text-gray-300 font-mono">
                                                        {turn.evaluator.recommendedAction} • {turn.evaluator.confidence}%
                                                    </span>
                                                </div>
                                            </div>
                                            <p className="text-sm text-gray-300 mb-2">{turn.evaluator.summary}</p>
                                            {turn.evaluator.reasons && turn.evaluator.reasons.length > 0 && (
                                                <ul className="text-xs text-gray-400 space-y-1">
                                                    {turn.evaluator.reasons.map((r: string, ri: number) => (
                                                        <li key={ri} className="flex items-start space-x-1.5">
                                                            <span className="text-amber-500 mt-0.5">•</span>
                                                            <span>{r}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}

                </div>
            </main>

            {/* Action Footer */}
            {caseData.status === "needs_approval" && (
                <footer className="bg-gray-900 border-t border-gray-800 p-4 fixed bottom-0 left-0 right-0 md:left-64 z-10 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)]">
                    <div className="max-w-5xl mx-auto flex flex-col items-center">
                        <h3 className="text-sm font-medium text-gray-400 mb-3">{t("bossActionRequired")}</h3>
                        <div className="flex items-center justify-center space-x-3 w-full">
                            <button onClick={() => attemptAction("PROCEED")} disabled={actionLoading} className="flex-1 max-w-xs bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center space-x-2 transition-colors shadow-lg shadow-green-900/20">
                                {actionLoading ? <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <CheckCircle2 size={18} />}
                                <span>{t("proceed")}</span>
                            </button>
                            <button onClick={() => attemptAction("REVISE")} disabled={actionLoading} className="flex-1 max-w-xs bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center space-x-2 transition-colors shadow-lg shadow-orange-900/20">
                                <Edit3 size={18} /><span>{t("revise")}</span>
                            </button>
                            <button onClick={() => attemptAction("MORE_ROUND")} disabled={actionLoading} className="flex-1 max-w-xs bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center space-x-2 transition-colors shadow-lg shadow-blue-900/20">
                                <RefreshCcw size={18} /><span>{t("oneMoreRound")}</span>
                            </button>
                            <button onClick={() => attemptAction("MANUAL")} disabled={actionLoading} className="flex-1 max-w-xs bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center space-x-2 transition-colors shadow-lg shadow-gray-900/20">
                                <UserSquare2 size={18} /><span>{t("iWillApply")}</span>
                            </button>
                        </div>
                    </div>
                </footer>
            )}

            {/* Confirmation Modals */}
            <CustomModal
                isOpen={activeModal === "PROCEED"}
                onClose={() => setActiveModal(null)}
                onConfirm={() => executeAction("PROCEED")}
                title={tm("confirmProceed")}
                description={isAntiGravityBridge
                    ? tm("confirmProceedDesc") + " " + t("bridgeAutoSend")
                    : tm("confirmProceedDesc")
                }
                warning={tm("confirmProceedWarn")}
                confirmText={tm("finalizeCase")}
                modalId="PROCEED"
            />
            <CustomModal
                isOpen={activeModal === "REVISE"}
                onClose={() => setActiveModal(null)}
                onConfirm={() => executeAction("REVISE")}
                title={tm("requestRevision")}
                description={tm("requestRevisionDesc")}
                warning={tm("newTurnWarn")}
                confirmText={tm("requestRevision")}
                modalId="REVISE"
            />
            <CustomModal
                isOpen={activeModal === "MORE_ROUND"}
                onClose={() => setActiveModal(null)}
                onConfirm={() => executeAction("MORE_ROUND")}
                title={tm("oneMoreRoundTitle")}
                description={tm("oneMoreRoundDesc")}
                warning={tm("newTurnWarn")}
                confirmText={tm("startNextRound")}
                modalId="MORE_ROUND"
            />
            <CustomModal
                isOpen={activeModal === "MANUAL"}
                onClose={() => setActiveModal(null)}
                onConfirm={() => executeAction("MANUAL")}
                title={tm("manualApplication")}
                description={tm("manualApplicationDesc")}
                warning={tm("confirmProceedWarn")}
                confirmText={tm("takeControl")}
                modalId="MANUAL"
            />
        </div>
    );
}
