import type { AlertRecord } from "../types";
import StatusBadge from "./StatusBadge";

type AlertsTableProps = {
  alerts: AlertRecord[];
  loading: boolean;
  onSelect: (id: number) => void;
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function AlertsTable({ alerts, loading, onSelect }: AlertsTableProps) {
  if (loading) {
    return <div className="px-6 py-16 text-center text-sm text-slate-500">Loading alerts…</div>;
  }

  if (alerts.length === 0) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="font-medium text-slate-300">No alerts match these filters</p>
        <p className="mt-1 text-sm text-slate-500">Try changing the search or clearing a filter.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-slate-950/60 text-[11px] uppercase tracking-[0.16em] text-slate-500">
          <tr>
            <th className="px-6 py-4 font-semibold">Alert</th>
            <th className="px-6 py-4 font-semibold">Severity</th>
            <th className="px-6 py-4 font-semibold">Asset</th>
            <th className="px-6 py-4 font-semibold">Status</th>
            <th className="px-6 py-4 font-semibold">Created</th>
            <th className="px-6 py-4 font-semibold">Events</th>
            <th className="px-6 py-4"><span className="sr-only">Open alert</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/80">
          {alerts.map((alert) => (
            <tr key={alert.id} className="group cursor-pointer transition-colors hover:bg-slate-800/30" onClick={() => onSelect(alert.id)}>
              <td className="px-6 py-4">
                <span className="font-medium text-slate-200">ALT-{alert.id}</span>
                <span className="mt-1 block text-xs text-slate-500">Rule #{alert.ruleAssignmentId}</span>
              </td>
              <td className="px-6 py-4"><StatusBadge value={alert.severity} kind="severity" /></td>
              <td className="px-6 py-4">
                <p className="font-medium text-slate-300">{alert.assetName || "Unknown asset"}</p>
                <p className="mt-1 text-xs text-slate-500">Asset #{alert.assetId}</p>
              </td>
              <td className="px-6 py-4"><StatusBadge value={alert.status} /></td>
              <td className="whitespace-nowrap px-6 py-4 text-slate-400">{formatDate(alert.createdAt)}</td>
              <td className="px-6 py-4 text-slate-400">{alert.events.length}</td>
              <td className="px-6 py-4 text-right">
                <button type="button" onClick={(event) => { event.stopPropagation(); onSelect(alert.id); }} aria-label={"View alert " + alert.id} className="rounded-lg px-2 py-1 text-slate-500 transition-colors hover:bg-slate-700 hover:text-white">↗</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
