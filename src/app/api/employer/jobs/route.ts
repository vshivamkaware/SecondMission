import { createRole, getManagedJob, listManagedRoles, setRoleClosed } from "@/lib/employer";
import { authorizeEmployer, fail, ok, readJson } from "@/lib/http";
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
  const parsed = parseRoleInput(await readJson(request));
  if (!parsed.ok) return fail(400, parsed.error);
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
