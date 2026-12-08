type MetricCardProps = {
  label: string;
  value: number | undefined;
  hint: string;
  tone: "cyan" | "amber" | "violet" | "emerald";
};

const toneStyles = {
  cyan: "bg-cyan-400/10 text-cyan-300 ring-cyan-400/20",
  amber: "bg-amber-400/10 text-amber-300 ring-amber-400/20",
  violet: "bg-violet-400/10 text-violet-300 ring-violet-400/20",
  emerald: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
};

export default function MetricCard({ label, value, hint, tone }: MetricCardProps) {
  return (
    <article className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg shadow-black/10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-400">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-white">
            {value === undefined ? "—" : value.toLocaleString()}
          </p>
        </div>
        <span className={"rounded-xl p-3 ring-1 " + toneStyles[tone]} aria-hidden="true">
          <span className="block h-2 w-2 rounded-full bg-current" />
        </span>
      </div>
      <p className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-500">{hint}</p>
    </article>
  );
}
