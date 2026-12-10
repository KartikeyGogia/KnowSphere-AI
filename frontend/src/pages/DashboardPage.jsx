import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  Upload,
  MessageSquare,
  ArrowRight,
  Loader2,
  AlertCircle,
  FileText,
} from "lucide-react";
import { dashboardApi, extractApiError } from "../api/client";
import StatusBadge from "../components/StatusBadge";
import NeatBackground from "../components/NeatBackground";
import { formatFileSize, formatRelativeDate } from "../utils/formatters";

export default function DashboardPage() {
  const { refreshToken, openUploadModal } = useOutletContext();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    dashboardApi
      .getStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, "Unable to load workspace overview."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshToken]);

  const metrics = [
    {
      label: "Documents",
      value: stats?.total_documents ?? 0,
      hint: `${stats?.ready_documents ?? 0} indexed`,
    },
    {
      label: "Conversations",
      value: stats?.total_conversations ?? 0,
      hint: "Saved chat threads",
    },
    {
      label: "Indexed sections",
      value: stats?.total_chunks ?? 0,
      hint: "Searchable chunks",
    },
    {
      label: "Processing health",
      value: stats ? `${stats.ready_documents}/${stats.total_documents || 0}` : "—",
      hint: stats?.failed_documents ? `${stats.failed_documents} failed` : "All clear",
    },
  ];

  return (
    <div className="animate-fade-up space-y-7">
      {/* Featured Gradient Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 p-6 shadow-elevated">
        <div className="pointer-events-none absolute inset-0">
          <NeatBackground id="dashboard-gradient" />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-navy-950/70 via-navy-900/45 to-navy-900/25" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Overview</h1>
            <p className="mt-1 text-sm text-slate-100/90">
              Your document library, recent chats, and indexing activity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/chat"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white/25"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Ask AI
            </Link>
            <button
              type="button"
              onClick={openUploadModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 shadow-xs transition hover:-translate-y-0.5 hover:bg-slate-100"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload document
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Unified Metrics Strip */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {metrics.map((item) => (
            <div key={item.label} className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-navy-900 tabular-nums">
                {loading ? <Loader2 className="h-5 w-5 animate-spin text-slate-300" /> : item.value}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{item.hint}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Main Split */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Files */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-navy-900">Recent documents</h2>
            <Link
              to="/documents"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-blue hover:underline"
            >
              All files
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : stats?.recent_documents?.length ? (
            <div className="divide-y divide-slate-100">
              {stats.recent_documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50/60 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 font-mono text-[10px] font-medium text-slate-600">
                      {doc.file_type}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-navy-900">{doc.filename}</p>
                      <p className="text-xs text-slate-400">
                        {formatFileSize(doc.file_size)} · {doc.chunk_count} sections ·{" "}
                        {formatRelativeDate(doc.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <StatusBadge status={doc.status} />
                    {doc.status === "ready" && (
                      <Link
                        to={`/summaries?doc=${doc.id}`}
                        className="text-xs font-medium text-slate-500 transition hover:text-navy-900"
                      >
                        Summary
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <FileText className="mx-auto mb-2.5 h-6 w-6 text-slate-300" />
              <p className="text-sm font-medium text-navy-900">No documents yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload a PDF, DOCX, or TXT file to begin asking questions.
              </p>
              <button
                type="button"
                onClick={openUploadModal}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-navy-800"
              >
                <Upload className="h-3.5 w-3.5" />
                Add first document
              </button>
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-card">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-navy-900">Activity</h2>
          </div>

          <div className="p-5">
            {loading ? (
              <div className="flex h-40 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
              </div>
            ) : stats?.recent_activity?.length ? (
              <div className="space-y-4">
                {stats.recent_activity.map((item) => (
                  <div key={item.id} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs leading-relaxed text-slate-700">{item.description}</p>
                      <span className="mt-0.5 block text-[11px] text-slate-400">
                        {formatRelativeDate(item.created_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-10 text-center text-xs text-slate-400">
                Uploads, chats, and summaries will appear here.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
