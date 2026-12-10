import { useEffect, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import {
  FileText,
  RefreshCw,
  Loader2,
  MessageSquare,
  AlertCircle,
} from "lucide-react";
import { documentsApi, summariesApi, extractApiError } from "../api/client";
import { formatFileSize, formatRelativeDate } from "../utils/formatters";

export default function SummaryPage() {
  const { refreshToken } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlDocId = searchParams.get("doc") || "";

  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(urlDocId);
  const [summary, setSummary] = useState(null);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoadingDocs(true);
    documentsApi
      .list()
      .then((data) => {
        const readyDocs = (data.documents || []).filter((d) => d.status === "ready");
        setDocuments(readyDocs);
        if (!selectedDocId && readyDocs.length > 0) {
          setSelectedDocId(readyDocs[0].id);
        }
      })
      .catch((err) => setError(extractApiError(err, "Failed to load documents.")))
      .finally(() => setLoadingDocs(false));
  }, [refreshToken]);

  useEffect(() => {
    if (!selectedDocId) {
      setSummary(null);
      return;
    }
    setError("");
    setSummary(null);
    summariesApi
      .get(selectedDocId)
      .then((data) => setSummary(data))
      .catch(() => {
        setSummary(null);
      });
  }, [selectedDocId]);

  const handleSelectDoc = (docId) => {
    setSelectedDocId(docId);
    setSearchParams({ doc: docId });
  };

  const handleGenerate = async (regenerate = false) => {
    if (!selectedDocId) return;
    setGenerating(true);
    setError("");
    try {
      const data = await summariesApi.generate(selectedDocId, regenerate);
      setSummary(data);
      setDocuments((prev) =>
        prev.map((d) => (d.id === selectedDocId ? { ...d, has_summary: true } : d))
      );
    } catch (err) {
      setError(extractApiError(err, "Failed to generate summary."));
    } finally {
      setGenerating(false);
    }
  };

  const selectedDoc = documents.find((d) => d.id === selectedDocId);

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Summaries</h1>
        <p className="mt-1 text-sm text-slate-500">
          Concise executive briefs and key takeaways extracted from your uploaded files.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* File List */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-card lg:col-span-4">
          <h2 className="px-2.5 pb-2 pt-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Indexed files ({documents.length})
          </h2>

          {loadingDocs ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : documents.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-slate-500">
              No ready documents yet. Upload a file in the library first.
            </p>
          ) : (
            <div className="space-y-1">
              {documents.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleSelectDoc(doc.id)}
                  className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition ${
                    selectedDocId === doc.id
                      ? "bg-slate-100 text-navy-900"
                      : "text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                  }`}
                >
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-navy-900">{doc.filename}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {doc.file_type} · {formatFileSize(doc.file_size)}
                    </p>
                  </div>
                  {doc.has_summary && (
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Memo Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card lg:col-span-8">
          {!selectedDoc ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <FileText className="mb-2.5 h-6 w-6 text-slate-300" />
              <p className="text-sm font-medium text-navy-900">Select a file</p>
              <p className="mt-1 text-xs text-slate-500">
                Pick a document from the left to view or generate its summary.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-navy-900">
                    {selectedDoc.filename}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {selectedDoc.page_count} page(s) · {selectedDoc.chunk_count} sections
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/chat?doc=${selectedDoc.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-navy-900 transition hover:bg-slate-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
                    Ask about this
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleGenerate(Boolean(summary))}
                    disabled={generating}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-navy-800 disabled:opacity-45"
                  >
                    {generating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : summary ? (
                      <RefreshCw className="h-3.5 w-3.5" />
                    ) : null}
                    {generating
                      ? "Summarizing..."
                      : summary
                      ? "Regenerate"
                      : "Generate summary"}
                  </button>
                </div>
              </div>

              {generating ? (
                <div className="flex h-56 flex-col items-center justify-center gap-2.5 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-navy-900" />
                  <p className="text-xs">Reading sections and drafting summary...</p>
                </div>
              ) : summary ? (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Overview
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-navy-800">
                      {summary.overview}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Key points
                    </h3>
                    <ol className="mt-2.5 space-y-2.5">
                      {summary.key_points.map((point, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 text-sm leading-relaxed text-slate-700"
                        >
                          <span className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {summary.topics?.length > 0 && (
                    <div>
                      <h3 className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        Topics
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {summary.topics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-600"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
                    <span className="font-mono">{summary.model_used}</span>
                    <span>
                      {summary.cached ? "Saved · " : "Updated · "}
                      {formatRelativeDate(summary.generated_at)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
                  <p className="text-sm font-medium text-navy-900">No summary generated yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Click &ldquo;Generate summary&rdquo; to draft an overview and key points from
                    this document.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
