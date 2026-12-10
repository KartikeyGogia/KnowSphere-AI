import { useRef, useState } from "react";
import { Upload, FileText, X, Loader2, AlertCircle, Check } from "lucide-react";
import { documentsApi, extractApiError } from "../api/client";
import { formatFileSize } from "../utils/formatters";

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt"];

export default function UploadModal({ isOpen, onClose, onUploaded }) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  if (!isOpen) return null;

  const validateAndSelect = (file) => {
    setError("");
    setSuccessMsg("");
    if (!file) return;

    const lower = file.name.toLowerCase();
    const isSupported = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!isSupported) {
      setSelectedFile(null);
      setError("Unsupported file type. Choose a PDF, DOCX, or TXT file.");
      return;
    }
    if (file.size === 0) {
      setSelectedFile(null);
      setError("That file appears to be empty.");
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    validateAndSelect(e.dataTransfer.files?.[0]);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    setError("");
    setSuccessMsg("");
    setProgress(15);

    try {
      const doc = await documentsApi.upload(selectedFile, (evt) => {
        if (evt.total) {
          setProgress(Math.min(90, Math.round((evt.loaded * 90) / evt.total)));
        }
      });
      setProgress(100);
      setSuccessMsg(`Added "${doc.filename}" (${doc.chunk_count} sections indexed)`);
      setSelectedFile(null);
      if (onUploaded) onUploaded(doc);
      setTimeout(() => {
        setSuccessMsg("");
        setProgress(0);
        onClose();
      }, 850);
    } catch (err) {
      setError(extractApiError(err, "Upload failed. Please try again."));
      setProgress(0);
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (isUploading) return;
    setSelectedFile(null);
    setError("");
    setSuccessMsg("");
    setProgress(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/35 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between pb-4">
          <div>
            <h3 className="text-base font-semibold text-navy-900">Add a document</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              PDF, DOCX, or TXT up to 25 MB. Duplicates are skipped automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !isUploading && inputRef.current?.click()}
          className={`cursor-pointer rounded-lg border border-dashed px-6 py-8 text-center transition ${
            isDragging
              ? "border-brand-blue bg-blue-50/50"
              : "border-slate-300 bg-slate-50/50 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt"
            className="hidden"
            onChange={(e) => validateAndSelect(e.target.files?.[0])}
          />
          <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs">
            <Upload className="h-4 w-4" />
          </div>
          <p className="text-sm font-medium text-navy-900">
            Drop a file here or <span className="text-brand-blue">browse</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Text is cleaned, split into sections, and indexed locally
          </p>
        </div>

        {selectedFile && (
          <div className="mt-3.5 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0 text-slate-500" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-navy-900">{selectedFile.name}</p>
                <p className="text-xs text-slate-500">{formatFileSize(selectedFile.size)}</p>
              </div>
            </div>
            {!isUploading && (
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="text-xs text-slate-500 hover:text-rose-600"
              >
                Clear
              </button>
            )}
          </div>
        )}

        {isUploading && (
          <div className="mt-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-navy-900" />
                Reading and indexing document...
              </span>
              <span className="font-mono tabular-nums">{progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-navy-900 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3.5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-3.5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isUploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isUploading ? "Indexing..." : "Upload file"}
          </button>
        </div>
      </div>
    </div>
  );
}
