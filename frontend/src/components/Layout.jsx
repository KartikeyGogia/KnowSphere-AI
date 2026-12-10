import { useEffect, useState } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import {
  Home,
  Files,
  MessageSquare,
  FileText,
  Menu,
  X,
  Plus,
  BookMarked,
  AlertTriangle,
} from "lucide-react";
import { healthApi } from "../api/client";
import UploadModal from "./UploadModal";
import NeatBackground from "./NeatBackground";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: Home },
  { to: "/documents", label: "Library & Search", icon: Files },
  { to: "/chat", label: "Ask AI", icon: MessageSquare },
  { to: "/summaries", label: "Summaries", icon: FileText },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [health, setHealth] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    healthApi
      .check()
      .then((data) => setHealth(data))
      .catch(() => setHealth(null));
  }, [refreshToken]);

  const handleUploaded = () => {
    setRefreshToken((prev) => prev + 1);
  };

  return (
    <div className="relative flex min-h-screen bg-[#F5F7FB] text-navy-900">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22]">
        <NeatBackground id="workspace-gradient" reactToScroll />
      </div>
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-white/45 via-white/65 to-[#F5F7FB]/90" />
      <div className="bg-dot-matrix pointer-events-none fixed inset-0 opacity-35" />
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy-950/25 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200/80 bg-white/80 backdrop-blur-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy-900 text-white">
              <BookMarked className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-navy-900">
              KnowSphere
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-200/60 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3 pb-3 pt-1">
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-navy-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add document
          </button>
        </div>

        <div className="px-4 pb-1.5 pt-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Workspace
          </span>
        </div>

        <nav className="flex-1 space-y-0.5 px-2.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                  isActive
                    ? "border border-slate-200/90 bg-white text-navy-900 shadow-xs"
                    : "border border-transparent text-slate-600 hover:bg-slate-200/50 hover:text-navy-900"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0 opacity-75" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200/80 px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="flex items-center gap-2 font-medium">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
              {health ? "Index online" : "Connecting..."}
            </span>
            {health && (
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {health.vector_store_chunks} chunks
              </span>
            )}
          </div>
          {health && !health.llm_configured && (
            <p className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Add {health.llm_provider === "openai" ? "OPENAI_API_KEY" : "GEMINI_API_KEY"} in{" "}
                <code className="font-mono">.env</code>
              </span>
            </p>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/" className="text-sm font-semibold text-navy-900">
            KnowSphere
          </Link>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="rounded-md bg-navy-900 p-1.5 text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-6xl">
            <Outlet
              context={{
                refreshToken,
                triggerRefresh: handleUploaded,
                openUploadModal: () => setUploadOpen(true),
                health,
              }}
            />
          </div>
        </main>
      </div>

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={handleUploaded}
      />
    </div>
  );
}
