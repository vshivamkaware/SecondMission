import crypto from "node:crypto";
import { all, count, get, run } from "./db";
import { getCompany } from "./employer";
import { createNotification, logImpact } from "./repo";
import { SUPPORT_CATEGORIES, type SupportCategory, type SupportRequestStatus, type SupportRequestSummary, type SupportResource } from "./support-types";
import type { Parsed } from "./validate";

/**
 * The veteran-support network: curated help (counselling, legal aid, welfare, housing, health, career coaching,
 * education) and the resources that support organisations post. Veterans ask for help through the platform with one
 * short, checked message, so no phone number or email ever has to be published.
 */

export { getCompany };

interface ResourceRow {
  id: string;
  owner_user_id: string | null;
  org_name: string;
  title: string;
  category: SupportCategory;
  city: string;
  description: string;
  closed: number;
  created_at: string;
}

const toResource = (r: ResourceRow): SupportResource => ({
  id: r.id,
  title: r.title,
  organisation: r.org_name,
  category: r.category,
  city: r.city,
  description: r.description,
  closed: r.closed === 1,
  postedByOrganisation: r.owner_user_id !== null && !r.owner_user_id.startsWith("seed:"),
  createdAt: r.created_at,
});

/** Open resources for veterans and families, optionally filtered. */
export function listOpenResources(filter: { category?: string; q?: string } = {}): SupportResource[] {
  const rows = all<ResourceRow>("SELECT * FROM support_resources WHERE closed = 0 ORDER BY id");
  const needle = filter.q?.trim().toLowerCase();
  return rows
    .map(toResource)
    .filter((r) => (!filter.category || r.category === filter.category) && (!needle || [r.title, r.organisation, r.city, r.description].some((t) => t.toLowerCase().includes(needle))));
}

// ---------- organisation side ----------

export interface ResourceInput {
  title: string;
  category: SupportCategory;
  city: string;
  description: string;
}

const PLAIN = /^[\p{L}\p{N} &,.()/+'’:–-]+$/u;

export function parseResourceInput(body: Record<string, unknown> | undefined): Parsed<ResourceInput> {
  if (!body) return { ok: false, error: "Request body must be a JSON object." };
  const title = typeof body.title === "string" ? body.title.trim().replace(/\s+/g, " ") : "";
  if (title.length < 4 || title.length > 100 || !PLAIN.test(title)) return { ok: false, error: "title must be 4 to 100 plain characters." };
  const category = (SUPPORT_CATEGORIES as readonly string[]).find((c) => c === body.category) as SupportCategory | undefined;
  if (!category) return { ok: false, error: "category must be one of the listed support categories." };
  const city = typeof body.city === "string" ? body.city.trim().replace(/\s+/g, " ") : "";
  if (city.length < 2 || city.length > 60 || !PLAIN.test(city)) return { ok: false, error: "city must be 2 to 60 plain characters." };
  const description = typeof body.description === "string" ? body.description.trim().replace(/\s+/g, " ") : "";
  if (description.length < 20 || description.length > 400) return { ok: false, error: "description must be 20 to 400 characters." };
  return { ok: true, value: { title, category, city, description } };
}

export interface ManagedResource {
  resource: SupportResource;
  requests: number;
  newRequests: number;
}

export function listManagedResources(userId: string): ManagedResource[] {
  return all<ResourceRow>("SELECT * FROM support_resources WHERE owner_user_id = ? ORDER BY closed, id", userId).map((row) => ({
    resource: toResource(row),
    requests: count("SELECT COUNT(*) AS n FROM support_requests WHERE resource_id = ?", row.id),
    newRequests: count("SELECT COUNT(*) AS n FROM support_requests WHERE resource_id = ? AND status = 'NEW'", row.id),
  }));
}

export function getManagedResource(userId: string, id: string): SupportResource | undefined {
  const row = get<ResourceRow>("SELECT * FROM support_resources WHERE id = ? AND owner_user_id = ?", id, userId);
  return row ? toResource(row) : undefined;
}

/** Posts a resource. It carries no contact details by design: veterans reach the organisation through the platform. */
export function createResource(userId: string, organisation: string, input: ResourceInput): SupportResource {
  const slug = organisation.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20) || "org";
  const id = `support-${slug}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
  run(
    "INSERT INTO support_resources (id, owner_user_id, org_name, title, category, city, description, closed, created_at) VALUES (?,?,?,?,?,?,?,0,?)",
    id,
    userId,
    organisation,
    input.title,
    input.category,
    input.city,
    input.description,
    new Date().toISOString(),
  );
  return toResource(get<ResourceRow>("SELECT * FROM support_resources WHERE id = ?", id) as ResourceRow);
}

export function setResourceClosed(userId: string, id: string, closed: boolean): boolean {
  return run("UPDATE support_resources SET closed = ? WHERE id = ? AND owner_user_id = ?", closed ? 1 : 0, id, userId).changes > 0;
}

// ---------- requests ----------

export interface SupportRequestRow {
  requestId: number;
  resourceId: string;
  resourceTitle: string;
  veteranName: string;
  message: string;
  status: SupportRequestStatus;
  createdAt: string;
}

/** Requests for the organisation's own resources. Display name and the message the veteran chose to send. */
export function listRequestsFor(userId: string): SupportRequestRow[] {
  return all<{ id: number; resource_id: string; title: string; display_name: string; message: string; status: SupportRequestStatus; created_at: string }>(
    `SELECT q.id, q.resource_id, r.title, p.display_name, q.message, q.status, q.created_at
     FROM support_requests q
     JOIN support_resources r ON r.id = q.resource_id
     JOIN veteran_profiles p ON p.id = q.veteran_id
     WHERE r.owner_user_id = ? ORDER BY q.id DESC`,
    userId,
  ).map((x) => ({ requestId: Number(x.id), resourceId: x.resource_id, resourceTitle: x.title, veteranName: x.display_name, message: x.message, status: x.status, createdAt: x.created_at }));
}

export type RequestResult = { ok: true; created: boolean } | { ok: false; status: number; error: string };

/** A veteran asks for help from one open resource. One request per resource; logged anonymously for the impact numbers. */
export function createSupportRequest(veteranId: string, resourceId: string, message: string): RequestResult {
  const resource = get<ResourceRow>("SELECT * FROM support_resources WHERE id = ? AND closed = 0", resourceId);
  if (!resource) return { ok: false, status: 400, error: "resourceId must reference an open support resource." };
  const created = run("INSERT OR IGNORE INTO support_requests (resource_id, veteran_id, message, status, created_at) VALUES (?,?,?, 'NEW', ?)", resourceId, veteranId, message, new Date().toISOString()).changes > 0;
  if (created) logImpact("SUPPORT_REQUESTED", veteranId, resourceId);
  return { ok: true, created };
}

export function listMyRequests(veteranId: string): SupportRequestSummary[] {
  return all<{ resource_id: string; status: SupportRequestStatus }>("SELECT resource_id, status FROM support_requests WHERE veteran_id = ? ORDER BY id", veteranId).map((r) => ({ resourceId: r.resource_id, status: r.status }));
}

/** The organisation marks a request as seen. The veteran is told, so they are not left wondering. */
export function acknowledgeRequest(userId: string, requestId: number): RequestResult {
  const row = get<{ veteran_id: string; status: string; title: string; org_name: string }>(
    `SELECT q.veteran_id, q.status, r.title, r.org_name FROM support_requests q JOIN support_resources r ON r.id = q.resource_id WHERE q.id = ? AND r.owner_user_id = ?`,
    requestId,
    userId,
  );
  if (!row) return { ok: false, status: 404, error: "Request not found for your organisation." };
  if (row.status === "ACKNOWLEDGED") return { ok: true, created: false };
  run("UPDATE support_requests SET status = 'ACKNOWLEDGED' WHERE id = ?", requestId);
  createNotification(row.veteran_id, {
    kind: "SUPPORT_UPDATE",
    title: `${row.org_name} received your request`,
    body: `${row.org_name} has seen your request about "${row.title}" and will follow up through SecondMission.`,
    href: "/support",
    refKey: `support:${requestId}`,
  });
  return { ok: true, created: true };
}

export interface OrganizationDashboard {
  organisation: string;
  resources: { open: number; closed: number };
  requests: { total: number; newCount: number; acknowledged: number };
  recent: { at: string; text: string }[];
}

export function buildOrganizationDashboard(userId: string, organisation: string): OrganizationDashboard {
  const resources = listManagedResources(userId);
  const requests = listRequestsFor(userId);
  return {
    organisation,
    resources: { open: resources.filter((r) => !r.resource.closed).length, closed: resources.filter((r) => r.resource.closed).length },
    requests: { total: requests.length, newCount: requests.filter((r) => r.status === "NEW").length, acknowledged: requests.filter((r) => r.status === "ACKNOWLEDGED").length },
    recent: requests.slice(0, 6).map((r) => ({ at: r.createdAt, text: `${r.veteranName} asked about ${r.resourceTitle}` })),
  };
}
