"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowRight, Activity, CheckCircle, Clock } from "lucide-react";
import { useTranslations } from "next-intl";

export default function Home() {
  const [cases, setCases] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const t = useTranslations("dashboard");
  const ts = useTranslations("status");

  useEffect(() => {
    fetch("/api/cases")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setCases(data.data);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const getStatusBadge = (status: string) => {
    const label = ts(status as "draft" | "running" | "needs_approval" | "final");
    switch (status) {
      case "draft":
        return <span className="px-2 py-1 text-xs rounded-full bg-gray-500/20 text-gray-400 border border-gray-500/30">{label}</span>;
      case "running":
        return <span className="px-2 py-1 text-xs rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">{label}</span>;
      case "needs_approval":
        return <span className="px-2 py-1 text-xs rounded-full bg-orange-500/20 text-orange-400 border border-orange-500/30">{label}</span>;
      case "final":
        return <span className="px-2 py-1 text-xs rounded-full bg-green-500/20 text-green-400 border border-green-500/30">{label}</span>;
      default:
        return <span className="px-2 py-1 text-xs rounded-full bg-gray-800 text-gray-400">{status}</span>;
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <header className="mb-8 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">{t("title")}</h1>
          <p className="text-gray-400 mt-2">{t("subtitle")}</p>
        </div>
        <Link
          href="/chat"
          className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-lg shadow-blue-900/20"
        >
          {t("newCase")}
        </Link>
      </header>

      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-gray-900 border border-gray-800 p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-400 text-sm font-medium">{t("activeCases")}</h3>
            <Activity size={18} className="text-blue-500" />
          </div>
          <span className="text-3xl font-bold text-white">
            {cases.filter(c => c.status === 'running' || c.status === 'needs_approval').length}
          </span>
        </div>
        <div className="bg-gray-900 border border-gray-800 p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-400 text-sm font-medium">{t("pendingReview")}</h3>
            <Clock size={18} className="text-orange-500" />
          </div>
          <span className="text-3xl font-bold text-white">
            {cases.filter(c => c.status === 'needs_approval').length}
          </span>
        </div>
        <div className="bg-gray-900 border border-gray-800 p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-400 text-sm font-medium">{t("completed")}</h3>
            <CheckCircle size={18} className="text-green-500" />
          </div>
          <span className="text-3xl font-bold text-white">
            {cases.filter(c => c.status === 'final').length}
          </span>
        </div>
      </div>

      <h2 className="text-xl font-semibold text-white mb-4">{t("recentCases")}</h2>

      {loading ? (
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-gray-900 rounded-xl border border-gray-800"></div>
          ))}
        </div>
      ) : cases.length === 0 ? (
        <div className="text-center py-12 bg-gray-900/50 rounded-xl border border-gray-800 border-dashed">
          <p className="text-gray-500">{t("noCases")}</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {cases.map((c) => (
            <Link
              key={String(c._id)}
              href={`/cases/${String(c._id)}`}
              className="bg-gray-900 border border-gray-800 p-5 rounded-xl hover:border-gray-700 transition-all group block shadow-sm"
            >
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-medium text-gray-100 group-hover:text-blue-400 transition-colors">
                      {String(c.title)}
                    </h3>
                    {getStatusBadge(String(c.status))}
                  </div>
                  <p className="text-gray-400 text-sm line-clamp-1 max-w-2xl">{String(c.goal)}</p>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-xs text-gray-500 mb-2">
                    {format(new Date(String(c.updatedAt)), "MMM d, h:mm a")}
                  </span>
                  <div className="text-gray-600 group-hover:text-blue-500 transition-colors">
                    <ArrowRight size={18} />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
