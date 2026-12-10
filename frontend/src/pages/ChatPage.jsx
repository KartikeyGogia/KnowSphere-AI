import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowUp,
  Plus,
  Trash2,
  Loader2,
  FileText,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  BookMarked,
} from "lucide-react";
import { chatApi, documentsApi, extractApiError } from "../api/client";
import { formatRelativeDate, formatTimestamp } from "../utils/formatters";

const STARTER_PROMPTS = [
  "What are the main conclusions in the uploaded documents?",
  "Summarize any key policies, metrics, or deadlines mentioned.",
  "What risks or recommendations are highlighted?",
];

function SourceCitations({ sources }) {
  const [expanded, setExpanded] = useState(false);
  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-3.5 border-t border-slate-100 pt-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition hover:text-navy-900"
        >
          <FileText className="h-3 w-3" />
          <span>
            {sources.length} source{sources.length > 1 ? "s" : ""}
          </span>
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>

        {sources.map((src, idx) => (
          <button
            key={`${src.document_id}-${src.chunk_index}-${idx}`}
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
          >
            <span className="max-w-[160px] truncate font-medium">{src.document_name}</span>
            {src.page_number && <span className="text-slate-400">p.{src.page_number}</span>}
          </button>
        ))}
      </div>

      {expanded && (
        <div className="mt-2.5 space-y-2">
          {sources.map((src, idx) => (
            <div
              key={`excerpt-${src.document_id}-${src.chunk_index}-${idx}`}
              className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-600"
            >
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-navy-900">
                  {src.document_name}
                  {src.page_number ? ` · Page ${src.page_number}` : ""}
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {(src.score * 100).toFixed(0)}% match
                </span>
              </div>
              <p className="leading-relaxed text-slate-600">{src.excerpt}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  const [searchParams] = useSearchParams();
  const initialDoc = searchParams.get("doc") || "";

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(initialDoc);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);

  const loadSidebarData = async () => {
    try {
      const [convData, docData] = await Promise.all([
        chatApi.listConversations(),
        documentsApi.list(),
      ]);
      setConversations(convData.conversations || []);
      setDocuments((docData.documents || []).filter((d) => d.status === "ready"));
    } catch (err) {
      setError(extractApiError(err, "Failed to load chat workspace."));
    }
  };

  useEffect(() => {
    loadSidebarData();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const selectConversation = async (convId) => {
    setActiveConvId(convId);
    setLoadingConv(true);
    setError("");
    try {
      const detail = await chatApi.getConversation(convId);
      setMessages(detail.messages || []);
      if (detail.conversation?.document_id) {
        setSelectedDocId(detail.conversation.document_id);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to load conversation history."));
    } finally {
      setLoadingConv(false);
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setError("");
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    try {
      await chatApi.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        handleNewChat();
      }
    } catch (err) {
      setError(extractApiError(err, "Unable to delete conversation."));
    }
  };

  const sendMessage = async (textOverride) => {
    const queryText = (textOverride ?? input).trim();
    if (!queryText || sending) return;

    setError("");
    setSending(true);
    if (!textOverride) setInput("");

    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = {
      id: tempId,
      role: "user",
      content: queryText,
      sources: [],
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const response = await chatApi.ask({
        query: queryText,
        conversation_id: activeConvId,
        document_id: selectedDocId || null,
      });

      setActiveConvId(response.conversation_id);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        response.user_message,
        response.assistant_message,
      ]);

      const convData = await chatApi.listConversations();
      setConversations(convData.conversations || []);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      if (!textOverride) setInput(queryText);
      setError(extractApiError(err, "Failed to get a response."));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="animate-fade-up flex h-[calc(100vh-8rem)] min-h-[540px] flex-col gap-4 lg:flex-row">
      {/* Threads Sidebar */}
      <aside className="flex w-full shrink-0 flex-col rounded-xl border border-slate-200 bg-white shadow-card lg:w-64">
        <div className="border-b border-slate-100 p-3">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-navy-900 transition hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5" />
            New thread
          </button>
        </div>

        <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {conversations.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-slate-400">
              No saved threads yet.
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => selectConversation(conv.id)}
                className={`group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition ${
                  activeConvId === conv.id
                    ? "bg-slate-100 text-navy-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{conv.title}</p>
                  <p className="text-[11px] text-slate-400">
                    {formatRelativeDate(conv.updated_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteConversation(e, conv.id)}
                  className="rounded p-1 text-slate-400 opacity-0 transition hover:text-rose-600 group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Conversation Desk */}
      <section className="flex min-w-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white shadow-card">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <h1 className="text-sm font-semibold text-navy-900">Ask AI</h1>

          <div className="flex items-center gap-2">
            <label htmlFor="doc-scope" className="text-xs text-slate-400">
              Source scope
            </label>
            <select
              id="doc-scope"
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="max-w-[220px] rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs font-medium text-navy-900 outline-none focus:border-slate-400"
            >
              <option value="">All documents ({documents.length})</option>
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.filename}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-2xl space-y-6">
            {loadingConv ? (
              <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
              </div>
            ) : messages.length === 0 ? (
              <div className="relative rounded-2xl border border-slate-100 bg-gradient-to-b from-blue-50/45 via-white to-violet-50/35 px-6 py-12 text-center">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200/70 bg-white text-brand-blue shadow-xs">
                  <BookMarked className="h-4 w-4" />
                </div>
                <h2 className="text-base font-semibold text-navy-900">
                  Ask a question about your files
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                  Answers are grounded in your uploaded documents with page references shown below
                  each response.
                </p>

                <div className="mt-6 space-y-2 text-left">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="block w-full rounded-lg border border-slate-200/80 bg-white/90 px-4 py-2.5 text-xs font-medium text-slate-700 shadow-xs transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === "user";
                if (isUser) {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-lg rounded-xl bg-navy-900 px-4 py-2.5 text-sm leading-relaxed text-white">
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        <span className="mt-1 block text-right text-[10px] text-slate-400">
                          {formatTimestamp(msg.created_at)}
                        </span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-navy-900">
                      <BookMarked className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm leading-relaxed text-navy-900">
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                      <SourceCitations sources={msg.sources} />
                      <span className="mt-1.5 block text-[10px] text-slate-400">
                        {formatTimestamp(msg.created_at)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-navy-900" />
                </div>
                <span>Reading matching sections...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-auto mb-2 flex w-full max-w-2xl items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Composer */}
        <div className="border-t border-slate-100 p-4">
          <div className="mx-auto max-w-2xl">
            <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2 transition focus-within:border-slate-400 focus-within:bg-white">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  documents.length === 0
                    ? "Upload a document first to ask questions..."
                    : "Ask a question about your documents..."
                }
                className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-navy-900 outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={!input.trim() || sending}
                aria-label="Send message"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-35"
              >
                {sending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-1.5 text-right text-[11px] text-slate-400">
              Enter to send · Shift+Enter for new line
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
