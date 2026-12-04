import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ApiError,
  completeProfile,
  createOrganization,
  getPendingJoinRequests,
  requestToJoin,
  reviewJoinRequest,
} from "../api";
import type { OnboardingState, OrganizationJoinRequest } from "../types";

type Props = {
  accessToken: string;
  onboarding: OnboardingState;
  onRefresh: () => Promise<void>;
  expanded?: boolean;
};

function errorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 404) {
    return "We couldn’t find an organization with that ID.";
  }
  if (error instanceof ApiError && error.status === 409) {
    return error.message;
  }
  return error instanceof Error ? error.message : "The request could not be completed.";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export default function OrganizationAccessPanel({
  accessToken,
  onboarding,
  onRefresh,
  expanded = false,
}: Props) {
  const [profileName, setProfileName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [pendingByOrganization, setPendingByOrganization] = useState<Record<number, OrganizationJoinRequest[]>>({});
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const manageableOrganizationIds = useMemo(
    () => onboarding.organizations
      .filter((organization) => organization.role === "OWNER" || organization.role === "ADMIN")
      .map((organization) => organization.id),
    [onboarding.organizations],
  );

  const reloadQueue = useCallback(async () => {
    setLoadingQueue(true);
    try {
      const entries = await Promise.all(manageableOrganizationIds.map(async (id) => [
        id,
        await getPendingJoinRequests(accessToken, id),
      ] as const));
      setPendingByOrganization(Object.fromEntries(entries));
    } catch (queueError) {
      setError(errorMessage(queueError));
    } finally {
      setLoadingQueue(false);
    }
  }, [accessToken, manageableOrganizationIds]);

  useEffect(() => {
    let active = true;
    if (manageableOrganizationIds.length === 0) {
      return () => { active = false; };
    }

    void Promise.all(manageableOrganizationIds.map(async (id) => [
      id,
      await getPendingJoinRequests(accessToken, id),
    ] as const))
      .then((entries) => {
        if (active) setPendingByOrganization(Object.fromEntries(entries));
      })
      .catch((queueError: unknown) => {
        if (active) setError(errorMessage(queueError));
      })
      .finally(() => {
        if (active) setLoadingQueue(false);
      });

    return () => { active = false; };
  }, [accessToken, manageableOrganizationIds]);

  async function submitProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = profileName.trim();
    if (!displayName) {
      setError("Enter your name to continue.");
      return;
    }

    setBusy("profile");
    setError(undefined);
    try {
      await completeProfile(accessToken, displayName);
      await onRefresh();
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setBusy(undefined);
    }
  }

  async function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    setError(undefined);
    setNotice(undefined);
    try {
      await createOrganization(accessToken, organizationName.trim());
      setOrganizationName("");
      setNotice("Organization created. You’re its owner and can review join requests.");
      await onRefresh();
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setBusy(undefined);
    }
  }

  async function submitJoin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = Number(organizationId);
    if (!Number.isSafeInteger(id) || id < 1) {
      setError("Enter a valid organization ID.");
      return;
    }

    setBusy("join");
    setError(undefined);
    setNotice(undefined);
    try {
      await requestToJoin(accessToken, id);
      setOrganizationId("");
      setNotice("Request sent. An organization owner or admin must approve it before you can access data.");
      await onRefresh();
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setBusy(undefined);
    }
  }

  async function decideRequest(organizationId: number, requestId: number, decision: "APPROVE" | "REJECT") {
    const key = `${organizationId}:${requestId}`;
    setBusy(key);
    setError(undefined);
    setNotice(undefined);
    try {
      await reviewJoinRequest(accessToken, organizationId, requestId, decision);
      setPendingByOrganization((current) => ({
        ...current,
        [organizationId]: (current[organizationId] ?? []).filter((request) => request.id !== requestId),
      }));
      setNotice(decision === "APPROVE" ? "Join request approved." : "Join request rejected.");
      await onRefresh();
    } catch (reviewError) {
      setError(errorMessage(reviewError));
      await reloadQueue();
    } finally {
      setBusy(undefined);
    }
  }

  const content = (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <form onSubmit={(event) => void submitCreate(event)} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <h3 className="text-sm font-semibold text-white">Create an organization</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">You’ll become its owner and can approve future members.</p>
          <label className="mt-4 block text-xs font-medium text-slate-400" htmlFor="new-organization-name">Organization name</label>
          <input
            id="new-organization-name"
            value={organizationName}
            onChange={(event) => setOrganizationName(event.target.value)}
            maxLength={120}
            required
            className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-300/50"
            placeholder="e.g. Northstar Operations"
          />
          <button type="submit" disabled={busy !== undefined} className="mt-3 rounded-lg bg-cyan-300 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50">
            {busy === "create" ? "Creating…" : "Create organization"}
          </button>
        </form>

        <form onSubmit={(event) => void submitJoin(event)} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <h3 className="text-sm font-semibold text-white">Request to join</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">An organization ID identifies the destination; an owner or admin still has to approve access.</p>
          <label className="mt-4 block text-xs font-medium text-slate-400" htmlFor="join-organization-id">Organization ID</label>
          <input
            id="join-organization-id"
            inputMode="numeric"
            value={organizationId}
            onChange={(event) => setOrganizationId(event.target.value)}
            required
            className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-300/50"
            placeholder="Ask an organization member for its ID"
          />
          <button type="submit" disabled={busy !== undefined} className="mt-3 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50">
            {busy === "join" ? "Sending…" : "Send join request"}
          </button>
        </form>
      </div>

      {onboarding.organizations.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-white">Your organizations</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {onboarding.organizations.map((organization) => (
              <li key={organization.id} className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300">
                {organization.name} <span className="ml-1 text-slate-500">· {organization.role.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {onboarding.joinRequests.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-white">Your join requests</h3>
          <ul className="mt-2 space-y-2">
            {onboarding.joinRequests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs">
                <span className="text-slate-300">{request.organizationName}</span>
                <span className={request.status === "APPROVED" ? "text-emerald-300" : request.status === "REJECTED" ? "text-rose-300" : "text-amber-300"}>
                  {request.status.toLowerCase()} · {formatDate(request.requestedAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {onboarding.organizations.length === 0 && onboarding.joinRequests.some((request) => request.status === "PENDING") && (
        <button
          type="button"
          disabled={busy !== undefined}
          onClick={() => void onRefresh()}
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          Refresh approval status
        </button>
      )}

      {manageableOrganizationIds.map((id) => {
        const organization = onboarding.organizations.find((item) => item.id === id);
        const requests = pendingByOrganization[id] ?? [];
        return (
          <div key={id}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Requests for {organization?.name}</h3>
              <span className="text-xs text-slate-500">{loadingQueue ? "Loading…" : `${requests.length} pending`}</span>
            </div>
            {requests.length === 0 ? (
              <p className="mt-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-3 text-xs text-slate-500">No join requests need review.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {requests.map((request) => (
                  <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 px-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-200">{request.requesterName}</p>
                      <p className="mt-1 text-xs text-slate-500">Requested {formatDate(request.requestedAt)}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" disabled={busy !== undefined} onClick={() => void decideRequest(id, request.id, "REJECT")} className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 disabled:opacity-50">Reject</button>
                      <button type="button" disabled={busy !== undefined} onClick={() => void decideRequest(id, request.id, "APPROVE")} className="rounded-md bg-emerald-300 px-3 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-50">Approve</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 px-3 py-2 text-sm text-rose-200">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 px-3 py-2 text-sm text-emerald-200">{notice}</p>}
    </div>
  );

  if (expanded) {
    return (
      <section className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-black/20 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
          {onboarding.profileComplete ? "Workspace setup" : "Finish your profile"}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          {onboarding.profileComplete ? "Welcome, " + onboarding.displayName : "Welcome"}
        </h1>
        {onboarding.profileComplete ? (
          <>
            <p className="mt-2 mb-6 text-sm leading-6 text-slate-400">Create a workspace or request to join one. You’ll see its events only after you have an approved membership.</p>
            {content}
          </>
        ) : (
          <form onSubmit={(event) => void submitProfile(event)} className="mt-5 max-w-xl">
            <p className="mb-5 text-sm leading-6 text-slate-400">
              Your identity provider didn’t share an email or name. Add your name to finish setting up your account. Organization owners will see it when you request access.
            </p>
            <label htmlFor="profile-display-name" className="block text-sm font-medium text-slate-300">Full name</label>
            <input
              id="profile-display-name"
              type="text"
              autoComplete="name"
              maxLength={255}
              required
              value={profileName}
              onChange={(event) => setProfileName(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-300/50"
              placeholder="e.g. Taylor Hudson"
            />
            {error && <p role="alert" className="mt-4 rounded-lg border border-rose-400/20 bg-rose-400/5 px-3 py-2 text-sm text-rose-200">{error}</p>}
            <button type="submit" disabled={busy !== undefined} className="mt-4 rounded-lg bg-cyan-300 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-50">
              {busy === "profile" ? "Saving…" : "Continue"}
            </button>
          </form>
        )}
      </section>
    );
  }

  return (
    <details className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/60">
      <summary className="cursor-pointer px-5 py-4 text-sm font-semibold text-slate-200">Organization access and membership requests</summary>
      <div className="border-t border-slate-800 p-5">{content}</div>
    </details>
  );
}
