import { authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { isAcceptingInvites, listBlockedEmployers, setInvitesOpen } from "@/lib/trust";
import { asObject } from "@/lib/validate";

export const dynamic = "force-dynamic";

function snapshot(veteranId: string) {
  return { invitesOpen: isAcceptingInvites(veteranId), blockedEmployers: listBlockedEmployers(veteranId) };
}

/** A veteran's contact preferences: whether employers may invite them, and who they have blocked. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only veterans have contact preferences.");
  if (actor instanceof Response) return actor;
  return ok(snapshot(actor.veteranId));
}

/** Pause or resume employer invites. While paused, the veteran is hidden from the employer candidate list. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only veterans have contact preferences.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  if (typeof body?.invitesOpen !== "boolean") return fail(400, "Send { \"invitesOpen\": true | false }.");
  setInvitesOpen(actor.veteranId, body.invitesOpen);
  return ok(snapshot(actor.veteranId));
}
