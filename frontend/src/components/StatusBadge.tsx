type StatusBadgeProps = {
  value: string;
  kind?: "status" | "severity";
};

export default function StatusBadge({ value, kind = "status" }: StatusBadgeProps) {
  const normalized = value.toUpperCase();
  const style = kind === "severity"
    ? normalized === "CRITICAL" || normalized === "HIGH"
      ? "bg-rose-400/10 text-rose-300 ring-rose-400/20"
      : normalized === "MEDIUM"
        ? "bg-amber-400/10 text-amber-300 ring-amber-400/20"
        : "bg-slate-700/70 text-slate-300 ring-slate-600"
    : normalized === "OPEN" || normalized === "ACTIVE"
      ? "bg-rose-400/10 text-rose-300 ring-rose-400/20"
      : normalized === "ACKNOWLEDGED"
        ? "bg-amber-400/10 text-amber-300 ring-amber-400/20"
        : "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20";

  return (
    <span className={"inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ring-1 ring-inset " + style}>
      {value.replaceAll("_", " ")}
    </span>
  );
}
