"use client";

import Link from "next/link";
import { LayoutDashboard, MessageSquare, Settings, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/components/LanguageProvider";

export function Sidebar() {
    const t = useTranslations("nav");
    const { locale, setLocale } = useLanguage();

    return (
        <aside className="w-64 border-r border-gray-800 bg-gray-950 flex flex-col hidden md:flex">
            <div className="p-6 border-b border-gray-800">
                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
                    {t("brand")}
                </h1>
                <p className="text-xs text-gray-500 mt-1">{t("brandSub")}</p>
            </div>

            <nav className="flex-1 p-4 space-y-2">
                <Link href="/" className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-900 transition-colors">
                    <LayoutDashboard size={18} />
                    <span>{t("dashboard")}</span>
                </Link>
                <Link href="/chat" className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-900 transition-colors">
                    <MessageSquare size={18} />
                    <span>{t("chat")}</span>
                </Link>
            </nav>

            <div className="p-4 border-t border-gray-800 space-y-2">
                <Link href="/settings" className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-900 transition-colors">
                    <Settings size={18} />
                    <span>{t("settings")}</span>
                </Link>
                <button
                    onClick={() => setLocale(locale === "tr" ? "en" : "tr")}
                    className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-900 transition-colors w-full text-left"
                >
                    <Globe size={18} />
                    <span>{locale === "tr" ? "EN" : "TR"}</span>
                </button>
            </div>
        </aside>
    );
}
