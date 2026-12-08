import { afterEach, describe, expect, it, vi } from "vitest";
import {
  acknowledgeAlert,
  completeProfile,
  createOrganization,
  getDashboardSummary,
  getEvents,
  getOnboarding,
  getPendingJoinRequests,
  requestToJoin,
  reviewJoinRequest,
} from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("operations API client", () => {
  it("sends tenant-authenticated event searches with the backend paging contract", async () => {
    const page = {
      content: [],
      page: 2,
      size: 10,
      totalElements: 0,
      totalPages: 0,
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(page), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await getEvents("access-token", {
      q: "CPU usage",
      status: "OPEN",
      severity: "HIGH",
      page: 2,
      size: 10,
      direction: "DESC",
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/events?q=CPU+usage&status=OPEN&severity=HIGH&page=2&size=10&direction=DESC",
    );
    const requestOptions = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(requestOptions.headers).get("Authorization")).toBe("Bearer access-token");
  });

  it("uses PATCH for alert acknowledgment and forwards the bearer token", async () => {
    const updatedAlert = {
      id: 7,
      status: "ACKNOWLEDGED",
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(updatedAlert), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await acknowledgeAlert("access-token", 7);

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/alerts/7/acknowledge");
    const requestOptions = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(requestOptions.method).toBe("PATCH");
    expect(new Headers(requestOptions.headers).get("Authorization")).toBe("Bearer access-token");
  });

  it("loads the signed-in user's organization and join-request state", async () => {
    const state = { displayName: "Operator", organizations: [], joinRequests: [] };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(state), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await getOnboarding("access-token");

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/onboarding");
    const requestOptions = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(requestOptions.headers).get("Authorization")).toBe("Bearer access-token");
  });

  it("completes the authenticated user's profile", async () => {
    const updated = {
      displayName: "Taylor Hudson",
      profileComplete: true,
      organizations: [],
      joinRequests: [],
    };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(updated), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await completeProfile("access-token", "Taylor Hudson");

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/onboarding/profile");
    const requestOptions = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(requestOptions.method).toBe("PUT");
    expect(requestOptions.body).toBe(JSON.stringify({ displayName: "Taylor Hudson" }));
  });

  it("creates an organization with a JSON request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 12, name: "Northstar", role: "OWNER" }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createOrganization("access-token", "Northstar");

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/organizations");
    const requestOptions = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(requestOptions.method).toBe("POST");
    expect(requestOptions.body).toBe(JSON.stringify({ name: "Northstar" }));
  });

  it("submits and reviews organization join requests", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 4, status: "PENDING" }), { status: 201 }))
      .mockResolvedValueOnce(new Response("[]", { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 4, status: "APPROVED" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await requestToJoin("access-token", 12);
    await getPendingJoinRequests("access-token", 12);
    await reviewJoinRequest("access-token", 12, 4, "APPROVE");

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/organizations/12/join-requests",
      "/api/organizations/12/join-requests",
      "/api/organizations/12/join-requests/4",
    ]);
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe("POST");
    const reviewOptions = fetchMock.mock.calls[2]?.[1] as RequestInit;
    expect(reviewOptions.method).toBe("PATCH");
    expect(reviewOptions.body).toBe(JSON.stringify({ decision: "APPROVE" }));
  });

  it("preserves HTTP status and API message for callers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Organization membership required" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getDashboardSummary("access-token")).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
      message: "Organization membership required",
    });
  });

  it("represents non-JSON API errors without losing the HTTP status", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("Service unavailable", { status: 503 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getDashboardSummary("access-token")).rejects.toMatchObject({
      status: 503,
      message: "Service unavailable",
    });
  });

  it("does not send a request when no access token is available", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(getDashboardSummary("")).rejects.toMatchObject({
      status: 401,
      message: "An access token is required.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
