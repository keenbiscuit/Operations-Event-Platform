import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "react-oidc-context";
import {
  acknowledgeAlert,
  ApiError,
  getAlert,
  getAlerts,
  getDashboardSummary,
  getEvent,
  getEvents,
  completeProfile,
  getOnboarding,
  resolveAlert,
} from "./api";
import AlertsTable from "./components/AlertsTable";
import DetailPanel from "./components/DetailPanel";
import EventsTable from "./components/EventsTable";
import MetricCard from "./components/MetricCard";
import OrganizationAccessPanel from "./components/OrganizationAccessPanel";
import type {
  AlertRecord,
  DashboardSummary,
  EventRecord,
  OnboardingState,
  PageResponse,
  SearchParameters,
} from "./types";

type View = "events" | "alerts";
type SelectedRecord = { mode: "event" | "alert"; id: number };
type Filters = { q: string; status: string; severity: string };

const PAGE_SIZE = 10;

function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session is no longer authorized. Sign in again to refresh access.";
    if (error.status === 403) return "Your account is signed in but does not have access to this organization.";
    if (error.status === 404) return "That record is no longer available in your organization.";
    return "The API returned an error: " + error.message;
  }
  return error instanceof Error ? error.message : "The request could not be completed.";
}

function pageParameters(filters: Filters, page: number): SearchParameters {
  return {
    q: filters.q || undefined,
    status: filters.status || undefined,
    severity: filters.severity || undefined,
    page,
    size: PAGE_SIZE,
    direction: "DESC",
  };
}

function formatToday() {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
}

function App() {
  const auth = useAuth();
  const accessToken = auth.user?.access_token ?? "";
  const profile = auth.user?.profile;
  const identityDisplayName =
    typeof profile?.email === "string" && profile.email.trim()
      ? profile.email.trim()
      : typeof profile?.name === "string" && profile.name.trim()
        ? profile.name.trim()
        : undefined;
  const [onboarding, setOnboarding] = useState<OnboardingState>();
  const [onboardingLoading, setOnboardingLoading] = useState(true);
  const [onboardingError, setOnboardingError] = useState<string>();
  const [view, setView] = useState<View>("events");
  const [summary, setSummary] = useState<DashboardSummary>();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [filters, setFilters] = useState<Filters>({ q: "", status: "", severity: "" });
  const [draftFilters, setDraftFilters] = useState<Filters>({ q: "", status: "", severity: "" });
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState<PageResponse<EventRecord> | PageResponse<AlertRecord>>();
  const [isLoading, setIsLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [apiError, setApiError] = useState<string>();
  const [selected, setSelected] = useState<SelectedRecord>();
  const [detailEvent, setDetailEvent] = useState<EventRecord>();
  const [detailAlert, setDetailAlert] = useState<AlertRecord>();
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string>();

  const refreshOnboarding = useCallback(async () => {
    if (!accessToken) {
      setOnboardingLoading(false);
      return;
    }

    if (!onboarding) setOnboardingLoading(true);
    setOnboardingError(undefined);
    try {
      setOnboarding(await getOnboarding(accessToken));
    } catch (error) {
      setOnboardingError(errorMessage(error));
    } finally {
      setOnboardingLoading(false);
    }
  }, [accessToken, onboarding]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    void (async () => {
      let state = await getOnboarding(accessToken);
      if (!active) return;

      // Some providers keep profile claims in the signed ID token rather than
      // the API access token. Sync a display label only; access remains keyed
      // to the API-validated subject.
      if (!state.profileComplete && identityDisplayName) {
        state = await completeProfile(accessToken, identityDisplayName);
      }
      if (active) setOnboarding(state);
    })()
      .catch((error: unknown) => {
        if (active) setOnboardingError(errorMessage(error));
      })
      .finally(() => {
        if (active) setOnboardingLoading(false);
      });
    return () => { active = false; };
  }, [accessToken, identityDisplayName]);

  const hasOrganization = (onboarding?.organizations.length ?? 0) > 0;

  const loadData = useCallback(async (active: () => boolean) => {
    if (!accessToken || !hasOrganization) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setApiError(undefined);
    try {
      const summaryRequest = getDashboardSummary(accessToken);
      const parameters = pageParameters(filters, page);
      const listRequest = view === "events"
        ? getEvents(accessToken, parameters)
        : getAlerts(accessToken, parameters);
      const [summaryResult, listResult] = await Promise.all([summaryRequest, listRequest]);

      if (!active()) return;
      setSummary(summaryResult);
      setPageInfo(listResult);
      if (view === "events") {
        setEvents(listResult.content as EventRecord[]);
      } else {
        setAlerts(listResult.content as AlertRecord[]);
      }
    } catch (error) {
      if (active()) setApiError(errorMessage(error));
    } finally {
      if (active()) setIsLoading(false);
    }
  }, [accessToken, filters, hasOrganization, page, view]);

  useEffect(() => {
    let current = true;
    void Promise.resolve().then(() => loadData(() => current));
    return () => { current = false; };
  }, [loadData, refreshVersion]);

  useEffect(() => {
    if (!selected || !accessToken) return;
    let current = true;

    void Promise.resolve()
      .then(async () => {
        if (!current) return;
        setDetailLoading(true);
        setActionError(undefined);
        if (selected.mode === "event") {
          const record = await getEvent(accessToken, selected.id);
          if (current) setDetailEvent(record);
        } else {
          const record = await getAlert(accessToken, selected.id);
          if (current) setDetailAlert(record);
        }
      })
      .catch((error: unknown) => {
        if (current) setActionError(errorMessage(error));
      })
      .finally(() => {
        if (current) setDetailLoading(false);
      });

    return () => { current = false; };
  }, [accessToken, selected]);

  const title = view === "events" ? "Event stream" : "Alert queue";
  const totalCount = pageInfo?.totalElements ?? 0;
  const totalPages = pageInfo?.totalPages ?? 0;
  const userLabel = useMemo(() => {
    const profile = auth.user?.profile;
    return profile?.email ?? profile?.name ?? "Signed in";
  }, [auth.user]);

  function switchView(nextView: View) {
    setView(nextView);
    setPage(0);
    setSelected(undefined);
  }

  function submitFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters(draftFilters);
    setPage(0);
  }

  function clearFilters() {
    const cleared = { q: "", status: "", severity: "" };
    setDraftFilters(cleared);
    setFilters(cleared);
    setPage(0);
  }

  function refresh() {
    setRefreshVersion((version) => version + 1);
  }

  async function runAlertAction(action: "acknowledge" | "resolve") {
    if (!selected || selected.mode !== "alert" || !accessToken) return;
    setActionLoading(true);
    setActionError(undefined);
    try {
      const updated = action === "acknowledge"
        ? await acknowledgeAlert(accessToken, selected.id)
        : await resolveAlert(accessToken, selected.id);
      setDetailAlert(updated);
      refresh();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setActionLoading(false);
    }
  }

  if (auth.isLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-300">
        <p className="text-sm">Checking your sign-in…</p>
      </main>
    );
  }

  if (!auth.isAuthenticated || !accessToken) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 px-6 py-12 text-slate-100">
        <section className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl shadow-black/30">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 3 4.5 6v5.5c0 4.4 3.2 7.8 7.5 9.5 4.3-1.7 7.5-5.1 7.5-9.5V6L12 3Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <p className="mt-7 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">Operations Event Platform</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">Your operations, in focus.</h1>
          <p className="mt-3 leading-7 text-slate-400">Sign in through your organization to view its events and alerts.</p>
          {auth.error && <p role="alert" className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-sm text-rose-200">{auth.error.message}</p>}
          <button type="button" onClick={() => void auth.signinRedirect()} className="mt-7 w-full rounded-xl bg-cyan-300 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-200">
            Sign in with OIDC
          </button>
          <p className="mt-4 text-center text-xs text-slate-600">Access is scoped to your provisioned organization membership.</p>
        </section>
      </main>
    );
  }

  if (onboardingLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-300">
        <p className="text-sm">Loading your organization access…</p>
      </main>
    );
  }

  if (onboardingError || !onboarding) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 px-6 py-12 text-slate-100">
        <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-7">
          <h1 className="text-xl font-semibold text-white">We couldn’t load your organization access</h1>
          <p role="alert" className="mt-3 text-sm text-rose-200">{onboardingError ?? "The API returned an unexpected response."}</p>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => void refreshOnboarding()} className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950">Try again</button>
            <button type="button" onClick={() => void auth.signoutRedirect()} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">Sign out</button>
          </div>
        </section>
      </main>
    );
  }

  if (!onboarding.profileComplete || !hasOrganization) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 px-5 py-10 text-slate-100 sm:px-8">
        <div className="w-full max-w-3xl">
          <div className="mb-5 flex justify-end">
            <button type="button" onClick={() => void auth.signoutRedirect()} className="rounded-xl border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white">Sign out</button>
          </div>
          <OrganizationAccessPanel
            accessToken={accessToken}
            onboarding={onboarding}
            onRefresh={refreshOnboarding}
            expanded
          />
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/80 bg-slate-950 px-5 py-6 lg:flex">
          <a href="#" className="flex items-center gap-3" aria-label="Operations Event Platform home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-300 text-slate-950">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M12 3 4.5 6v5.5c0 4.4 3.2 7.8 7.5 9.5 4.3-1.7 7.5-5.1 7.5-9.5V6L12 3Z" />
                <path d="M8 13h2l1.5-4 2 7 1.5-3H17" />
              </svg>
            </span>
            <span>
              <span className="block text-sm font-semibold text-white">Ops Platform</span>
              <span className="block text-xs text-slate-500">Event intelligence</span>
            </span>
          </a>

          <p className="mb-3 mt-10 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-600">Workspace</p>
          <nav aria-label="Main navigation" className="space-y-1">
            <button type="button" onClick={() => switchView("events")} className={"flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition " + (view === "events" ? "bg-cyan-300/10 text-cyan-200 ring-1 ring-inset ring-cyan-300/15" : "text-slate-400 hover:bg-slate-900 hover:text-white")}>
              <span aria-hidden="true">◈</span> Overview & events
            </button>
            <button type="button" onClick={() => switchView("alerts")} className={"flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition " + (view === "alerts" ? "bg-cyan-300/10 text-cyan-200 ring-1 ring-inset ring-cyan-300/15" : "text-slate-400 hover:bg-slate-900 hover:text-white")}>
              <span aria-hidden="true">⌁</span> Alert queue
              {summary && summary.activeAlerts > 0 && <span className="ml-auto rounded-full bg-rose-400/10 px-2 py-0.5 text-[10px] font-semibold text-rose-300">{summary.activeAlerts}</span>}
            </button>
          </nav>

          <div className="mt-auto rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.55)]" />
              <span className="text-xs font-medium text-slate-300">Tenant isolation enabled</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">All records are scoped by your authenticated organization membership.</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/90 px-5 py-4 backdrop-blur-xl sm:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-300 text-slate-950" aria-hidden="true">◈</span>
              <span className="text-sm font-semibold text-white">Ops Platform</span>
            </div>
            <div className="hidden lg:block">
              <p className="text-xs text-slate-500">{formatToday()}</p>
              <h1 className="mt-1 text-lg font-semibold text-white">Operations overview</h1>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <span className="hidden max-w-48 truncate text-sm text-slate-400 sm:block">{userLabel}</span>
              <button type="button" onClick={() => void auth.signoutRedirect()} className="rounded-xl border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-900 hover:text-white">Sign out</button>
            </div>
          </header>

          <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
            <OrganizationAccessPanel
              accessToken={accessToken}
              onboarding={onboarding}
              onRefresh={refreshOnboarding}
            />
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">Live operations</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{view === "events" ? "Monitor your event stream" : "Triage your alert queue"}</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Review incoming signals, follow alert lifecycles, and investigate the events behind each alert.</p>
              </div>
              <button type="button" onClick={refresh} disabled={isLoading} className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-slate-700 hover:text-white disabled:opacity-50">
                <span aria-hidden="true" className={isLoading ? "animate-spin" : ""}>↻</span> Refresh
              </button>
            </div>

            <section aria-label="Tenant metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard label="Total events" value={summary?.totalEvents} hint="Events recorded for this organization" tone="cyan" />
              <MetricCard label="Active alerts" value={summary?.activeAlerts} hint="Open alerts awaiting action" tone="amber" />
              <MetricCard label="Acknowledged" value={summary?.acknowledgedAlerts} hint="Alerts being investigated" tone="violet" />
              <MetricCard label="Resolved" value={summary?.resolvedAlerts} hint="Alerts closed by the team" tone="emerald" />
            </section>

            {(apiError || auth.error) && (
              <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-sm text-rose-200">
                <span>{apiError ?? auth.error?.message}</span>
                {apiError?.includes("Sign in again") && <button type="button" onClick={() => void auth.signinRedirect()} className="font-semibold underline underline-offset-4">Sign in again</button>}
              </div>
            )}

            <section className="mt-8 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50 shadow-xl shadow-black/10">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-5 sm:px-6">
                <div>
                  <h2 className="text-base font-semibold text-white">{title}</h2>
                  <p className="mt-1 text-xs text-slate-500">{totalCount.toLocaleString()} records in this organization</p>
                </div>
                <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1" role="tablist" aria-label="Record type">
                  <button type="button" role="tab" aria-selected={view === "events"} onClick={() => switchView("events")} className={"rounded-lg px-3 py-1.5 text-xs font-medium " + (view === "events" ? "bg-slate-800 text-white" : "text-slate-500 hover:text-slate-300")}>Events</button>
                  <button type="button" role="tab" aria-selected={view === "alerts"} onClick={() => switchView("alerts")} className={"rounded-lg px-3 py-1.5 text-xs font-medium " + (view === "alerts" ? "bg-slate-800 text-white" : "text-slate-500 hover:text-slate-300")}>Alerts</button>
                </div>
              </div>

              <form onSubmit={submitFilters} className="flex flex-col gap-3 border-b border-slate-800 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                <label className="relative min-w-52 flex-1">
                  <span className="sr-only">Search {view}</span>
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" aria-hidden="true">⌕</span>
                  <input value={draftFilters.q} onChange={(event) => setDraftFilters({ ...draftFilters, q: event.target.value })} placeholder={view === "events" ? "Search event or asset…" : "Search asset or event type…"} className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10" />
                </label>
                <label>
                  <span className="sr-only">Filter by severity</span>
                  <select value={draftFilters.severity} onChange={(event) => setDraftFilters({ ...draftFilters, severity: event.target.value })} className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-cyan-300/50 sm:w-40">
                    <option value="">All severities</option>
                    <option value="CRITICAL">Critical</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </label>
                <label>
                  <span className="sr-only">Filter by status</span>
                  <select value={draftFilters.status} onChange={(event) => setDraftFilters({ ...draftFilters, status: event.target.value })} className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-cyan-300/50 sm:w-44">
                    <option value="">All statuses</option>
                    <option value="OPEN">Open</option>
                    <option value="ACKNOWLEDGED">Acknowledged</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                </label>
                <button type="submit" className="rounded-xl bg-cyan-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200">Apply filters</button>
                <button type="button" onClick={clearFilters} className="rounded-xl px-3 py-2.5 text-sm text-slate-400 transition hover:bg-slate-800 hover:text-white">Clear</button>
              </form>

              {view === "events"
                ? <EventsTable events={events} loading={isLoading} onSelect={(id) => { setSelected({ mode: "event", id }); setDetailEvent(undefined); setDetailAlert(undefined); }} />
                : <AlertsTable alerts={alerts} loading={isLoading} onSelect={(id) => { setSelected({ mode: "alert", id }); setDetailEvent(undefined); setDetailAlert(undefined); }} />}

              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-5 py-4 sm:px-6">
                <p className="text-xs text-slate-500">Showing {totalCount === 0 ? 0 : page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} of {totalCount}</p>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={page === 0 || isLoading} onClick={() => setPage((current) => Math.max(0, current - 1))} className="rounded-lg border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                  <span className="px-2 text-xs text-slate-500">Page {totalPages === 0 ? 0 : page + 1} of {totalPages}</span>
                  <button type="button" disabled={totalPages === 0 || page + 1 >= totalPages || isLoading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
                </div>
              </footer>
            </section>
            <p className="mt-5 text-center text-xs text-slate-600">Your browser never selects a tenant. The API scopes every query to your authenticated membership.</p>
          </div>
        </main>
      </div>

      {selected && (
        <DetailPanel
          mode={selected.mode}
          event={detailEvent}
          alert={detailAlert}
          loading={detailLoading}
          actionLoading={actionLoading}
          onClose={() => setSelected(undefined)}
          onOpenAlert={(id) => { setSelected({ mode: "alert", id }); setDetailEvent(undefined); setDetailAlert(undefined); }}
          onAcknowledge={() => void runAlertAction("acknowledge")}
          onResolve={() => void runAlertAction("resolve")}
        />
      )}
      {actionError && selected && <div role="alert" className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-rose-400/20 bg-slate-900 px-4 py-3 text-sm text-rose-200 shadow-2xl">{actionError}</div>}
    </div>
  );
}

export default App;
