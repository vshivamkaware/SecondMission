import type { DemoRole } from "@/types/domain";
import { getSessionUser } from "./auth";

export type { DemoRole };

export function ok<T>(data: T, status = 200): Response {
  return Response.json(data, { status });
}

export function fail(status: number, error: string, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error, ...extra }, { status });
}

/** Parses a JSON body; returns undefined if it is missing or malformed. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** The signed-in account behind a request. `veteranId` is the profile it works on (null for employers). */
export interface Actor {
  userId: string;
  name: string;
  role: DemoRole;
  veteranId: string | null;
  /** Employer accounts only. */
  company: string | null;
}

export function getActor(request: Request): Actor | null {
  const user = getSessionUser(request);
  return user ? { userId: user.id, name: user.name, role: user.role, veteranId: user.profileId, company: user.company } : null;
}

/**
 * Identity comes only from the signed-in session cookie. Returns the actor, or a ready 401 (not signed in)
 * or 403 (wrong account type) response, so every route enforces ownership on the server.
 */
export function authorize(request: Request, roles: readonly DemoRole[], forbidden?: string): Actor | Response {
  const actor = getActor(request);
  if (!actor) return fail(401, "Sign in to continue.");
  if (!roles.includes(actor.role)) return fail(403, forbidden ?? "This action is not available for your account type.");
  return actor;
}

/** A veteran actor, guaranteed to own a profile. All veteran data is read and written through `veteranId`. */
export type VeteranActor = Actor & { veteranId: string };

export function authorizeVeteran(request: Request, forbidden?: string): VeteranActor | Response {
  const actor = authorize(request, ["veteran"], forbidden);
  if (actor instanceof Response) return actor;
  if (!actor.veteranId) return fail(500, "Your account has no veteran profile.");
  return { ...actor, veteranId: actor.veteranId };
}

/** An employer actor, guaranteed to belong to a company. Roles and applications are always scoped to that company. */
export type EmployerActor = Actor & { company: string };

export function authorizeEmployer(request: Request, forbidden?: string): EmployerActor | Response {
  const actor = authorize(request, ["employer"], forbidden);
  if (actor instanceof Response) return actor;
  if (!actor.company) return fail(403, "Your employer account has no company. Register again with your company name.");
  return { ...actor, company: actor.company };
}
