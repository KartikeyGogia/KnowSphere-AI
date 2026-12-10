import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  Upload,
  Trash2,
  Search,
  FileText,
  Loader2,
  AlertCircle,
  BookOpen,
} from "lucide-react";
import { documentsApi, searchApi, extractApiError } from "../api/client";
import StatusBadge from "../components/StatusBadge";
import { formatFileSize, formatRelativeDate } from "../utils/formatters";

export default function DocumentsPage() {
  const { refreshToken, triggerRefresh, openUploadModal } = useOutletContext();
  const [activeTab, setActiveTab] = useState("library");
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [filterText, setFilterText] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");

  // Semantic Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchDocId, setSearchDocId] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const loadDocuments = async () => {
    setLoadingDocs(true);
    setError("");
    try {
      const data = await documentsApi.list();
      setDocuments(data.documents || []);
    } catch (err) {
      setError(extractApiError(err, "Failed to load documents."));
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [refreshToken]);

  const filteredDocuments = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (doc) =>
        doc.filename.toLowerCase().includes(q) ||
        doc.file_type.toLowerCase().includes(q) ||
        doc.status.toLowerCase().includes(q)
    );
  }, [documents, filterText]);

  const readyDocuments = useMemo(
    () => documents.filter((doc) => doc.status === "ready"),
    [documents]
  );

  const handleDelete = async (doc) => {
    if (!window.confirm(`Remove "${doc.filename}" and its indexed sections?`)) {
      return;
    }
    setDeletingId(doc.id);
    setError("");
    try {
      await documentsApi.remove(doc.id);
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      triggerRefresh();
    } catch (err) {
      setError(extractApiError(err, "Could not delete document."));
    } finally {
      setDeletingId("");
    }
  };

  const handleSemanticSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setError("");
    setHasSearched(true);

    try {
      const data = await searchApi.query({
        query: searchQuery.trim(),
        top_k: 8,
        document_id: searchDocId || null,
      });
      setSearchResults(data.results || []);
    } catch (err) {
      setError(extractApiError(err, "Semantic search failed."));
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900">
            Library &amp; Search
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage uploaded files or search by meaning across indexed passages.
          </p>
        </div>

        <button
          type="button"
          onClick={openUploadModal}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-navy-800"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload document
        </button>
      </div>

      {/* Underline Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("library")}
          className={`border-b-2 pb-2.5 text-sm font-medium transition ${
            activeTab === "library"
              ? "border-navy-900 text-navy-900"
              : "border-transparent text-slate-500 hover:text-navy-900"
          }`}
        >
          Documents ({documents.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("search")}
          className={`border-b-2 pb-2.5 text-sm font-medium transition ${
            activeTab === "search"
              ? "border-navy-900 text-navy-900"
              : "border-transparent text-slate-500 hover:text-navy-900"
          }`}
        >
          Semantic search
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {activeTab === "library" ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter by file name..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-navy-900 outline-none transition focus:border-slate-400 focus:bg-white"
              />
            </div>
            <span className="text-xs text-slate-400 tabular-nums">
              {readyDocuments.length} ready for Q&amp;A
            </span>
          </div>

          {loadingDocs ? (
            <div className="flex h-52 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <FileText className="mx-auto mb-2.5 h-6 w-6 text-slate-300" />
              <p className="text-sm font-medium text-navy-900">
                {documents.length === 0 ? "No documents uploaded" : "No matching files"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {documents.length === 0
                  ? "Add a PDF, DOCX, or TXT file to start building your library."
                  : "Try a different filter term."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-4 py-3">Length</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Added</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocuments.map((doc) => (
                    <tr key={doc.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="max-w-xs">
                          <p className="truncate text-sm font-medium text-navy-900">
                            {doc.filename}
                          </p>
                          {doc.error_message && (
                            <p className="mt-0.5 truncate text-xs text-rose-600">
                              {doc.error_message}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                        {doc.file_type}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                        {formatFileSize(doc.file_size)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                        {doc.page_count}p · {doc.chunk_count} sections
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={doc.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {formatRelativeDate(doc.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-3 text-xs font-medium">
                          {doc.status === "ready" && (
                            <>
                              <Link
                                to={`/chat?doc=${doc.id}`}
                                className="text-slate-600 transition hover:text-brand-blue"
                              >
                                Ask AI
                              </Link>
                              <Link
                                to={`/summaries?doc=${doc.id}`}
                                className="text-slate-600 transition hover:text-navy-900"
                              >
                                Summary
                              </Link>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(doc)}
                            disabled={deletingId === doc.id}
                            title="Delete document"
                            className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          >
                            {deletingId === doc.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Search Input */}
          <form
            onSubmit={handleSemanticSearch}
            className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-card"
          >
            <div className="flex flex-col gap-2.5 md:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by concept, topic, or question..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-navy-900 outline-none transition focus:border-slate-400 focus:bg-white"
                />
              </div>

              <select
                value={searchDocId}
                onChange={(e) => setSearchDocId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-navy-900 outline-none focus:border-slate-400 focus:bg-white md:w-56"
              >
                <option value="">All documents</option>
                {readyDocuments.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.filename}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-navy-800 disabled:opacity-45"
              >
                {searching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Search
              </button>
            </div>
          </form>

          {/* Search Results */}
          {searching ? (
            <div className="flex h-44 items-center justify-center rounded-xl border border-slate-200 bg-white">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : !hasSearched ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
              <BookOpen className="mx-auto mb-2.5 h-6 w-6 text-slate-300" />
              <p className="text-sm font-medium text-navy-900">Search across your documents</p>
              <p className="mt-1 text-xs text-slate-500">
                Finds relevant passages even when the wording differs from your query.
              </p>
            </div>
          ) : searchResults.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center">
              <p className="text-sm font-medium text-navy-900">No matching passages found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try broader terms or confirm a document is indexed.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {searchResults.map((item, idx) => (
                <div
                  key={`${item.document_id}-${item.chunk_index}-${idx}`}
                  className="rounded-xl border border-slate-200 border-l-2 border-l-brand-blue bg-white p-5 shadow-card"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-navy-900">{item.document_name}</span>
                      {item.page_number && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                          Page {item.page_number}
                        </span>
                      )}
                      <span className="text-slate-400">Section {item.chunk_index + 1}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {(item.score * 100).toFixed(0)}% match
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {item.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
