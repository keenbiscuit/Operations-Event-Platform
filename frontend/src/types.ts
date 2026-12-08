export type DashboardSummary = {
  totalEvents: number;
  activeAlerts: number;
  acknowledgedAlerts: number;
  resolvedAlerts: number;
};

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type EventAlertSummary = {
  id: number;
  status: string;
  severity: string;
  createdAt: string;
};

export type EventRecord = {
  id: number;
  assetId: number;
  assetName: string;
  eventType: string;
  value: number;
  occurredAt: string;
  alerts: EventAlertSummary[];
};

export type AlertEventSummary = {
  id: number;
  assetId: number;
  assetName: string;
  eventType: string;
  value: number;
  occurredAt: string;
  linkedAt: string;
};

export type AlertRecord = {
  id: number;
  ruleAssignmentId: number;
  assetId: number;
  assetName: string;
  status: string;
  severity: string;
  notificationCount: number;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  lastNotifiedAt: string | null;
  events: AlertEventSummary[];
};

export type SearchParameters = {
  q?: string;
  status?: string;
  severity?: string;
  page: number;
  size: number;
  direction: "DESC" | "ASC";
};

export type OrganizationMembership = {
  id: number;
  name: string;
  role: string;
};

export type OrganizationJoinRequest = {
  id: number;
  organizationId: number;
  organizationName: string;
  requesterName: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedAt: string;
  reviewedAt: string | null;
};

export type OnboardingState = {
  displayName: string;
  profileComplete: boolean;
  organizations: OrganizationMembership[];
  joinRequests: OrganizationJoinRequest[];
};
