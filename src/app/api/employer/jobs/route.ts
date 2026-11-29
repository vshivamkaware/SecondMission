import { createRole, getManagedJob, listManagedRoles, setRoleClosed } from "@/lib/employer";
import { scamMessage, scamScan } from "@/lib/anti-spam";
import { authorizeEmployer, fail, ok, readJson, requireVerified } from "@/lib/http";
import { DAY, rateLimit } from "@/lib/rate-limit";
import { asObject, parseId, parseRoleInput } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** The signed-in employer's roles (open first) with applicant counts. Never another company's roles. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorizeEmployer(request, "Only employer accounts manage roles.");
  if (actor instanceof Response) return actor;
  return ok({ company: actor.company, roles: listManagedRoles(actor.company) });
}

/**
 * Posts a new role for the employer's company. It is shown to veterans labelled as employer-posted, not yet verified
 * by SecondMission, with fee status unverified.
 */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeEmployer(request, "Only employer accounts can post roles.");
  if (actor instanceof Response) return actor;
  const unverified = requireVerified(actor);
  if (unverified) return unverified;
  const parsed = parseRoleInput(await readJson(request));
  if (!parsed.ok) return fail(400, parsed.error);
  const spam = scamScan(`${parsed.value.title} ${parsed.value.location}`);
  if (!spam.ok) return fail(422, scamMessage("The role", spam), { reasons: spam.reasons });
  const cap = rateLimit(`role:${actor.userId}`, 10, DAY);
  if (!cap.allowed) {
    return Response.json({ error: "Daily limit of 10 new roles reached. Try again tomorrow." }, { status: 429, headers: { "Retry-After": String(cap.retryAfterSeconds) } });
  }
  const job = createRole(actor.userId, actor.company, parsed.value);
  return ok({ job }, 201);
}

/** Closes a role (hidden from veterans, no new applications or invites) or reopens it. Own company only. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorizeEmployer(request, "Only employer accounts can change roles.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const jobId = parseId(body?.jobId);
  if (!body || !jobId || (body.status !== "OPEN" && body.status !== "CLOSED")) {
    return fail(400, "Provide jobId and status OPEN or CLOSED.");
  }
  if (!getManagedJob(actor.company, jobId)) return fail(404, "Role not found for your company.");
  setRoleClosed(actor.company, jobId, body.status === "CLOSED");
  return ok({ job: getManagedJob(actor.company, jobId) });
}
