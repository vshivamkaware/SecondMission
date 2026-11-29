import { authorizeOrganization, fail, ok, readJson } from "@/lib/http";
import { acknowledgeRequest, listRequestsFor } from "@/lib/support";
import { asObject } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** Requests for the organisation's own resources: the veteran's display name and the message they chose to send. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorizeOrganization(request, "Only support-organisation accounts see requests.");
  if (actor instanceof Response) return actor;
  return ok({ requests: listRequestsFor(actor.userId) });
}

/** Marks a request as seen. The veteran is notified that the organisation received it. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorizeOrganization(request, "Only support-organisation accounts handle requests.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const id = body?.requestId;
  if (typeof id !== "number" || !Number.isInteger(id) || body?.status !== "ACKNOWLEDGED") return fail(400, "Provide an integer requestId and status ACKNOWLEDGED.");
  const result = acknowledgeRequest(actor.userId, id);
  if (!result.ok) return fail(result.status, result.error);
  return ok({ requests: listRequestsFor(actor.userId) });
}
