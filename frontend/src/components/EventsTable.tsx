import type { EventRecord } from "../types";
import StatusBadge from "./StatusBadge";

type EventsTableProps = {
  events: EventRecord[];
  loading: boolean;
  onSelect: (id: number) => void;
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function EventsTable({ events, loading, onSelect }: EventsTableProps) {
  if (loading) {
    return <div className="px-6 py-16 text-center text-sm text-slate-500">Loading events…</div>;
  }

  if (events.length === 0) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="font-medium text-slate-300">No events match these filters</p>
        <p className="mt-1 text-sm text-slate-500">Try changing the search or clearing a filter.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-slate-950/60 text-[11px] uppercase tracking-[0.16em] text-slate-500">
          <tr>
            <th className="px-6 py-4 font-semibold">Event</th>
            <th className="px-6 py-4 font-semibold">Asset</th>
            <th className="px-6 py-4 font-semibold">Value</th>
            <th className="px-6 py-4 font-semibold">Alerts</th>
            <th className="px-6 py-4 font-semibold">Occurred</th>
            <th className="px-6 py-4"><span className="sr-only">Open event</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/80">
          {events.map((event) => (
            <tr key={event.id} className="group transition-colors hover:bg-slate-800/30">
              <td className="px-6 py-4">
                <button type="button" onClick={() => onSelect(event.id)} className="text-left font-medium text-slate-200 transition-colors hover:text-cyan-300">
                  {event.eventType.replaceAll("_", " ")}
                  <span className="mt-1 block font-mono text-xs text-slate-500">EVT-{event.id}</span>
                </button>
              </td>
              <td className="px-6 py-4">
                <p className="font-medium text-slate-300">{event.assetName || "Unknown asset"}</p>
                <p className="mt-1 text-xs text-slate-500">Asset #{event.assetId}</p>
              </td>
              <td className="px-6 py-4 font-mono text-slate-300">{event.value}</td>
              <td className="px-6 py-4">
                {event.alerts.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {event.alerts.slice(0, 2).map((alert) => (
                      <StatusBadge key={alert.id} value={alert.severity} kind="severity" />
                    ))}
                    {event.alerts.length > 2 && <span className="text-xs text-slate-500">+{event.alerts.length - 2}</span>}
                  </div>
                ) : <span className="text-slate-600">—</span>}
              </td>
              <td className="whitespace-nowrap px-6 py-4 text-slate-400">{formatDate(event.occurredAt)}</td>
              <td className="px-6 py-4 text-right">
                <button type="button" onClick={() => onSelect(event.id)} aria-label={"View event " + event.id} className="rounded-lg px-2 py-1 text-slate-500 transition-colors hover:bg-slate-700 hover:text-white">↗</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
