import type {
  AlertRecord,
  DashboardSummary,
  EventRecord,
  OnboardingState,
  OrganizationJoinRequest,
  OrganizationMembership,
  PageResponse,
  SearchParameters,
} from "./types";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {},
): Promise<T> {
  if (!accessToken) {
    throw new ApiError("An access token is required.", 401);
  }

  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", "Bearer " + accessToken);

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(API_BASE_URL + path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const responseText = await response.text();
    let message = responseText || response.statusText || "Request failed";

    try {
      const body: unknown = JSON.parse(responseText);
      if (typeof body === "object" && body !== null && "message" in body) {
        const apiMessage = (body as { message?: unknown }).message;
        if (typeof apiMessage === "string") message = apiMessage;
      }
    } catch {
      // Keep plain response text when the server does not return JSON.
    }

    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

function searchPath(
  resource: "events" | "alerts",
  parameters: SearchParameters,
): string {
  const query = new URLSearchParams();
  if (parameters.q) query.set("q", parameters.q);
  if (parameters.status) query.set("status", parameters.status);
  if (parameters.severity) query.set("severity", parameters.severity);
  query.set("page", String(parameters.page));
  query.set("size", String(parameters.size));
  query.set("direction", parameters.direction);
  return "/api/" + resource + "?" + query.toString();
}

export function getDashboardSummary(accessToken: string) {
  return request<DashboardSummary>("/api/dashboard/summary", accessToken);
}

export function getOnboarding(accessToken: string) {
  return request<OnboardingState>("/api/onboarding", accessToken);
}

export function completeProfile(accessToken: string, displayName: string) {
  return request<OnboardingState>("/api/onboarding/profile", accessToken, {
    method: "PUT",
    body: JSON.stringify({ displayName }),
  });
}

export function createOrganization(accessToken: string, name: string) {
  return request<OrganizationMembership>("/api/organizations", accessToken, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function requestToJoin(accessToken: string, organizationId: number) {
  return request<OrganizationJoinRequest>(
    "/api/organizations/" + organizationId + "/join-requests",
    accessToken,
    { method: "POST" },
  );
}

export function getPendingJoinRequests(accessToken: string, organizationId: number) {
  return request<OrganizationJoinRequest[]>(
    "/api/organizations/" + organizationId + "/join-requests",
    accessToken,
  );
}

export function reviewJoinRequest(
  accessToken: string,
  organizationId: number,
  requestId: number,
  decision: "APPROVE" | "REJECT",
) {
  return request<OrganizationJoinRequest>(
    "/api/organizations/" + organizationId + "/join-requests/" + requestId,
    accessToken,
    { method: "PATCH", body: JSON.stringify({ decision }) },
  );
}

export function getEvents(accessToken: string, parameters: SearchParameters) {
  return request<PageResponse<EventRecord>>(
    searchPath("events", parameters),
    accessToken,
  );
}

export function getAlerts(accessToken: string, parameters: SearchParameters) {
  return request<PageResponse<AlertRecord>>(
    searchPath("alerts", parameters),
    accessToken,
  );
}

export function getEvent(accessToken: string, id: number) {
  return request<EventRecord>("/api/events/" + id, accessToken);
}

export function getAlert(accessToken: string, id: number) {
  return request<AlertRecord>("/api/alerts/" + id, accessToken);
}

export function acknowledgeAlert(accessToken: string, id: number) {
  return request<AlertRecord>(
    "/api/alerts/" + id + "/acknowledge",
    accessToken,
    { method: "PATCH" },
  );
}

export function resolveAlert(accessToken: string, id: number) {
  return request<AlertRecord>(
    "/api/alerts/" + id + "/resolve",
    accessToken,
    { method: "PATCH" },
  );
}
