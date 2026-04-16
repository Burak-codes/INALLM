"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, TerminalSquare } from "lucide-react";
import { useTranslations } from "next-intl";

export default function ChatPage() {
    const [goal, setGoal] = useState("");
    const [title, setTitle] = useState("");
    const [loading, setLoading] = useState(false);
    const router = useRouter();
    const t = useTranslations("chat");

    const handleCreateCase = async () => {
        if (!goal.trim() || !title.trim()) return;

        setLoading(true);
        try {
            const res = await fetch("/api/cases", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: title.trim(),
                    goal: goal.trim(),
                    context: { source: "chat_ui" }
                }),
            });
            const data = await res.json();
            if (data.success) {
                router.push(`/cases/${data.data._id}`);
            }
        } catch (e) {
            console.error(e);
            setLoading(false);
        }
    };

    return (
        <div className="h-full flex flex-col items-center justify-center p-6">
            <div className="w-full max-w-2xl bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl overflow-hidden p-8 relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-500"></div>

                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-blue-500/10 text-blue-400 mb-6 mx-auto">
                    <TerminalSquare size={24} />
                </div>

                <h1 className="text-2xl font-bold text-center text-white mb-2">{t("title")}</h1>
                <p className="text-center text-gray-400 mb-8 text-sm">
                    {t("subtitle")}
                </p>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">{t("caseTitle")}</label>
                        <input
                            type="text"
                            className="w-full bg-black border border-gray-800 text-white rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-gray-600"
                            placeholder={t("caseTitlePlaceholder")}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wider">{t("detailedGoal")}</label>
                        <textarea
                            className="w-full bg-black border border-gray-800 text-white rounded-lg p-4 text-sm min-h-[160px] resize-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder:text-gray-600"
                            placeholder={t("goalPlaceholder")}
                            value={goal}
                            onChange={(e) => setGoal(e.target.value)}
                        />
                    </div>

                    <button
                        onClick={handleCreateCase}
                        disabled={loading || !goal.trim() || !title.trim()}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-800 disabled:text-gray-500 text-white font-medium py-3 rounded-lg flex items-center justify-center space-x-2 transition-all"
                    >
                        {loading ? (
                            <span className="flex items-center space-x-2">
                                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                <span>{t("creating")}</span>
                            </span>
                        ) : (
                            <>
                                <span>{t("convertToCase")}</span>
                                <Sparkles size={16} />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
