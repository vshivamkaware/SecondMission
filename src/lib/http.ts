import type { DemoRole, Verification } from "@/types/domain";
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
  /** Employer, provider and organisation accounts. */
  company: string | null;
  verification: Verification;
}

export function getActor(request: Request): Actor | null {
  const user = getSessionUser(request);
  return user ? { userId: user.id, name: user.name, role: user.role, veteranId: user.profileId, company: user.company, verification: user.verification } : null;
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

/**
 * Publishing to veterans (posting a role, sending an invite) needs a verified account, so a fake recruiter cannot
 * start contacting people the moment they register. Returns a ready 403, or null when the account is verified.
 */
export function requireVerified(actor: Actor): Response | null {
  if (actor.verification === "VERIFIED") return null;
  return fail(
    403,
    actor.verification === "REJECTED"
      ? "Your account was not approved, so it cannot publish to veterans. Contact support if you think this is a mistake."
      : "Your account is waiting for verification by the SecondMission team. You can look around now; posting roles and sending invites unlock once you are verified.",
    { verification: actor.verification },
  );
}

/** A skilling-provider actor, guaranteed to belong to an organisation. Pathways and learners are scoped to the account. */
export type ProviderActor = Actor & { company: string };

export function authorizeProvider(request: Request, forbidden?: string): ProviderActor | Response {
  const actor = authorize(request, ["provider"], forbidden);
  if (actor instanceof Response) return actor;
  if (!actor.company) return fail(403, "Your provider account has no organisation name.");
  return { ...actor, company: actor.company };
}

/** A veteran-support organisation actor, guaranteed to have an organisation name. Resources and requests are scoped to the account. */
export type OrganizationActor = Actor & { company: string };

export function authorizeOrganization(request: Request, forbidden?: string): OrganizationActor | Response {
  const actor = authorize(request, ["organization"], forbidden);
  if (actor instanceof Response) return actor;
  if (!actor.company) return fail(403, "Your organisation account has no organisation name.");
  return { ...actor, company: actor.company };
}
