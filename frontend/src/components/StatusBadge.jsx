const STATUS_MAP = {
  ready: {
    label: "Indexed",
    dot: "bg-emerald-500",
    text: "text-emerald-700",
    bg: "bg-emerald-50/80",
  },
  processing: {
    label: "Processing",
    dot: "bg-amber-500",
    text: "text-amber-700",
    bg: "bg-amber-50/80",
  },
  failed: {
    label: "Failed",
    dot: "bg-rose-500",
    text: "text-rose-700",
    bg: "bg-rose-50/80",
  },
};

export default function StatusBadge({ status }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.processing;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${cfg.bg} ${cfg.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
