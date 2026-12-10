import { Link } from "react-router-dom";
import { BookMarked, ArrowRight, FileText, Check, Search, Layers } from "lucide-react";
import NeatBackground from "../components/NeatBackground";

const CAPABILITIES = [
  {
    title: "Read across PDFs, Word docs, and notes",
    description:
      "Upload PDF, DOCX, and plain text files once. Text is cleaned, split along natural paragraph breaks, and deduplicated by file hash.",
  },
  {
    title: "Answers tied to exact pages",
    description:
      "Every reply searches your indexed passages first and shows the document name, page number, and quoted excerpt underneath.",
  },
  {
    title: "Honest when context is missing",
    description:
      "If your uploaded files do not cover a question, KnowSphere tells you directly instead of guessing from outside knowledge.",
  },
  {
    title: "Search by meaning & summarize",
    description:
      "Jump straight to matching sections with semantic search or generate concise executive briefs for long reports.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-daylight-mesh text-navy-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy-900 text-white shadow-xs">
              <BookMarked className="h-3.5 w-3.5" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-navy-900">
              KnowSphere
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-slate-600 md:flex">
            <Link to="/dashboard" className="transition hover:text-navy-900">
              Overview
            </Link>
            <Link to="/documents" className="transition hover:text-navy-900">
              Library
            </Link>
            <Link to="/chat" className="transition hover:text-navy-900">
              Ask AI
            </Link>
            <Link to="/summaries" className="transition hover:text-navy-900">
              Summaries
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/chat"
              className="hidden rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-600 transition hover:bg-slate-100/80 hover:text-navy-900 sm:inline-flex"
            >
              Open chat
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-[13px] font-medium text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-navy-800"
            >
              Open workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Atmospheric Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-80">
          <NeatBackground id="gradient" reactToScroll />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/55 via-white/70 to-white" />
        <div className="bg-dot-matrix pointer-events-none absolute inset-0 opacity-40" />

        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:pb-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="animate-fade-up lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-700 shadow-xs backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-blue animate-pulse" />
                Intelligent Knowledge Workspace
              </div>

              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-navy-900 sm:text-5xl sm:leading-[1.12]">
                Your files,{" "}
                <span className="font-serif font-medium italic text-brand-blue">
                  ready to answer.
                </span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600">
                Upload reports, handbooks, and research documents. Ask plain questions, search by
                meaning, and verify every claim against the original page.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-navy-800 hover:shadow-md"
                >
                  Go to workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/documents"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white/85 px-5 py-2.5 text-sm font-medium text-navy-900 shadow-xs backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-white"
                >
                  Browse library
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  PDF, DOCX &amp; TXT
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Local vector storage
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Page-level citations
                </span>
              </div>
            </div>

            {/* Layered Glassmorphic Product Showcase */}
            <div className="relative animate-fade-up lg:col-span-6" style={{ animationDelay: "120ms" }}>
              {/* Subtle architectural SVG rings behind card */}
              <svg
                className="pointer-events-none absolute -right-8 -top-8 h-64 w-64 text-blue-300/35"
                viewBox="0 0 200 200"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="100" cy="100" r="88" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                <circle cx="100" cy="100" r="62" stroke="currentColor" strokeWidth="1" />
              </svg>

              {/* Floating top-right status chip */}
              <div className="absolute -right-2 -top-4 z-10 hidden items-center gap-2 rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs shadow-elevated backdrop-blur-md sm:flex animate-float-slow">
                <Search className="h-3.5 w-3.5 text-brand-blue" />
                <span className="font-medium text-navy-900">94% semantic match</span>
              </div>

              {/* Main Preview Card */}
              <div className="relative rounded-2xl border border-white/90 bg-white/90 p-5 shadow-elevated backdrop-blur-md transition duration-300 hover:-translate-y-1 sm:p-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <FileText className="h-3.5 w-3.5 text-brand-blue" />
                    <span>Q4_Engineering_Handbook.pdf</span>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                    Indexed · 18 pages
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  <div className="flex justify-end">
                    <div className="max-w-sm rounded-xl bg-navy-900 px-4 py-2.5 text-xs leading-relaxed text-white shadow-xs">
                      What is our retention policy for remote equipment stipends?
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-[13px] leading-relaxed text-navy-800">
                      Full-time team members receive an annual{" "}
                      <span className="rounded bg-blue-50 px-1 py-0.5 font-medium text-navy-900">
                        ergonomic and internet stipend
                      </span>{" "}
                      after completing week-one onboarding. Hardware purchased through the stipend
                      remains company property for the first 24 months.
                    </p>

                    <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-slate-50/90 to-blue-50/40 p-3.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-navy-900">
                          Q4_Engineering_Handbook.pdf · Page 7
                        </span>
                        <span className="font-mono text-brand-blue">0.84 match</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        &ldquo;...stipends cover ergonomic desks and high-speed internet following
                        onboarding. Equipment transfers after 24 months of service...&rdquo;
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating bottom-left chip */}
              <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-white/80 bg-white/90 px-3 py-2 text-xs shadow-card backdrop-blur-md sm:absolute sm:-bottom-4 sm:-left-4 sm:mt-0 animate-float-reverse">
                <Layers className="h-3.5 w-3.5 text-brand-purple" />
                <span className="font-medium text-slate-700">ChromaDB · all-MiniLM-L6-v2</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="border-t border-slate-200/70 bg-white/80 py-16 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-xl font-semibold tracking-tight text-navy-900 sm:text-2xl">
              Designed for careful reading and quick answers
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              No clutter, no guesswork—just your documents indexed cleanly and searchable on demand.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/60 p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-blue-200/80 hover:shadow-card"
              >
                <h3 className="text-sm font-semibold text-navy-900">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/70 bg-white/60 py-7 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span className="font-medium text-navy-900">KnowSphere AI</span>
          <span>FastAPI · LangChain · Sentence Transformers · ChromaDB · React</span>
        </div>
      </footer>
    </div>
  );
}
