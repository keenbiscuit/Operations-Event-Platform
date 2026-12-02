import type { AlertRecord, EventRecord } from "../types";
import StatusBadge from "./StatusBadge";

type DetailPanelProps = {
  mode: "event" | "alert";
  event?: EventRecord;
  alert?: AlertRecord;
  loading: boolean;
  actionLoading: boolean;
  onClose: () => void;
  onOpenAlert: (id: number) => void;
  onAcknowledge: () => void;
  onResolve: () => void;
};

function formatDate(value?: string | null) {
  if (!value) return "Not yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-800 py-3 last:border-0">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-slate-200">{value}</dd>
    </div>
  );
}

export default function DetailPanel({
  mode,
  event,
  alert,
  loading,
  actionLoading,
  onClose,
  onOpenAlert,
  onAcknowledge,
  onResolve,
}: DetailPanelProps) {
  const title = mode === "event" ? "Event details" : "Alert details";

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/70 backdrop-blur-sm" role="presentation">
      <button className="absolute inset-0 cursor-default" aria-label="Close details" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl shadow-black/50" role="dialog" aria-modal="true" aria-label={title}>
        <header className="flex items-start justify-between border-b border-slate-800 px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">{mode === "event" ? "Event record" : "Alert lifecycle"}</p>
            <h2 className="mt-2 text-xl font-semibold text-white">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-400 hover:bg-slate-900 hover:text-white">Close</button>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          {loading && <div className="py-12 text-center text-sm text-slate-500">Loading details…</div>}

          {!loading && mode === "event" && event && (
            <div className="space-y-7">
              <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <p className="font-mono text-xs text-slate-500">EVT-{event.id}</p>
                <h3 className="mt-2 text-xl font-semibold text-white">{event.eventType.replaceAll("_", " ")}</h3>
                <dl className="mt-4">
                  <DetailRow label="Asset" value={event.assetName || "Unknown asset"} />
                  <DetailRow label="Asset ID" value={String(event.assetId)} />
                  <DetailRow label="Value" value={String(event.value)} />
                  <DetailRow label="Occurred" value={formatDate(event.occurredAt)} />
                </dl>
              </section>
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">Related alerts</h3>
                  <span className="text-xs text-slate-500">{event.alerts.length} linked</span>
                </div>
                {event.alerts.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-800 p-5 text-sm text-slate-500">No alerts were created for this event.</p>
                ) : (
                  <div className="space-y-2">
                    {event.alerts.map((item) => (
                      <button key={item.id} type="button" onClick={() => onOpenAlert(item.id)} className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-left transition-colors hover:border-slate-700 hover:bg-slate-900">
                        <span>
                          <span className="block font-medium text-slate-200">ALT-{item.id}</span>
                          <span className="mt-1 block text-xs text-slate-500">Created {formatDate(item.createdAt)}</span>
                        </span>
                        <span className="flex items-center gap-2"><StatusBadge value={item.severity} kind="severity" /><StatusBadge value={item.status} /></span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {!loading && mode === "alert" && alert && (
            <div className="space-y-7">
              <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-slate-500">ALT-{alert.id}</p>
                    <h3 className="mt-2 text-xl font-semibold text-white">{alert.assetName || "Unknown asset"}</h3>
                    <p className="mt-1 text-sm text-slate-500">Asset #{alert.assetId} · Rule #{alert.ruleAssignmentId}</p>
                  </div>
                  <StatusBadge value={alert.severity} kind="severity" />
                </div>
                <div className="mt-4"><StatusBadge value={alert.status} /></div>
                <dl className="mt-4">
                  <DetailRow label="Created" value={formatDate(alert.createdAt)} />
                  <DetailRow label="Acknowledged" value={formatDate(alert.acknowledgedAt)} />
                  <DetailRow label="Resolved" value={formatDate(alert.resolvedAt)} />
                  <DetailRow label="Notifications" value={String(alert.notificationCount)} />
                </dl>
                <div className="mt-5 flex flex-wrap gap-2">
                  {alert.status.toUpperCase() === "OPEN" && (
                    <button type="button" disabled={actionLoading} onClick={onAcknowledge} className="rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50">
                      {actionLoading ? "Updating…" : "Acknowledge"}
                    </button>
                  )}
                  {alert.status.toUpperCase() !== "RESOLVED" && (
                    <button type="button" disabled={actionLoading} onClick={onResolve} className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-50">
                      {actionLoading ? "Updating…" : "Resolve alert"}
                    </button>
                  )}
                </div>
              </section>

              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">Event history</h3>
                  <span className="text-xs text-slate-500">{alert.events.length} linked events</span>
                </div>
                {alert.events.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-800 p-5 text-sm text-slate-500">No linked events are available.</p>
                ) : (
                  <ol className="space-y-0">
                    {alert.events.map((item, index) => (
                      <li key={item.id} className="relative flex gap-4 pb-5 last:pb-0">
                        <div className="flex w-4 flex-col items-center">
                          <span className="mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-cyan-300 bg-slate-950" />
                          {index < alert.events.length - 1 && <span className="mt-1 w-px flex-1 bg-slate-800" />}
                        </div>
                        <div className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                          <p className="font-medium text-slate-200">{item.eventType.replaceAll("_", " ")}</p>
                          <p className="mt-1 text-xs text-slate-500">{item.assetName || "Unknown asset"} · value {item.value}</p>
                          <p className="mt-2 text-xs text-slate-400">Occurred {formatDate(item.occurredAt)}</p>
                          <p className="mt-1 text-xs text-slate-500">Linked {formatDate(item.linkedAt)}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          )}

          {!loading && !event && !alert && (
            <p className="rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">This record could not be loaded.</p>
          )}
        </div>
      </aside>
    </div>
  );
}
