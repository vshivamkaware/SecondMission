import { authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { blockInviteSender, listBlockedEmployers, unblockEmployer } from "@/lib/trust";
import { asObject } from "@/lib/validate";

/**
 * The veteran blocks the employer behind one of their own invites, and may also report it as spam or a scam.
 * Blocked employers can no longer invite this veteran. Three reports from different veterans suspend the account
 * until an admin reviews it.
 */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only veterans can block or report an employer.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const applicationId = body?.applicationId;
  if (typeof applicationId !== "number" || !Number.isInteger(applicationId)) return fail(400, "Provide the integer applicationId of the invite.");
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  const result = blockInviteSender(actor.veteranId, actor.userId, applicationId, body?.report === true, reason);
  if (!result.ok) return fail(result.status, result.error);
  return ok({ blocked: true, reported: body?.report === true, blockedEmployers: listBlockedEmployers(actor.veteranId) });
}

/** The veteran lifts a block they set. */
export async function DELETE(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only veterans can change their blocked employers.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const employerId = typeof body?.employerId === "string" ? body.employerId : "";
  if (!employerId || !unblockEmployer(actor.veteranId, employerId)) return fail(404, "That employer is not blocked.");
  return ok({ blockedEmployers: listBlockedEmployers(actor.veteranId) });
}
