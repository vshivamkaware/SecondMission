import { scamMessage, scamScan } from "@/lib/anti-spam";
import { authorizeOrganization, fail, ok, readJson, requireVerified } from "@/lib/http";
import { DAY, rateLimit } from "@/lib/rate-limit";
import { createResource, getManagedResource, listManagedResources, parseResourceInput, setResourceClosed } from "@/lib/support";
import { asObject, parseId } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** The signed-in organisation's resources with request counts. Never another organisation's. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorizeOrganization(request, "Only support-organisation accounts manage resources.");
  if (actor instanceof Response) return actor;
  return ok({ organisation: actor.company, resources: listManagedResources(actor.userId) });
}

/**
 * Posts a support resource. Needs a verified account. The text may not ask for money, include a link, phone number or
 * email, or move contact to a chat app: veterans reach the organisation through the platform.
 */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeOrganization(request, "Only support-organisation accounts can post resources.");
  if (actor instanceof Response) return actor;
  const unverified = requireVerified(actor);
  if (unverified) return unverified;
  const parsed = parseResourceInput(asObject(await readJson(request)));
  if (!parsed.ok) return fail(400, parsed.error);
  const spam = scamScan(`${parsed.value.title}. ${parsed.value.description}`);
  if (!spam.ok) return fail(422, scamMessage("The resource text", spam), { reasons: spam.reasons });
  const cap = rateLimit(`resource:${actor.userId}`, 10, DAY);
  if (!cap.allowed) {
    return Response.json({ error: "Daily limit of 10 new resources reached. Try again tomorrow." }, { status: 429, headers: { "Retry-After": String(cap.retryAfterSeconds) } });
  }
  return ok({ resource: createResource(actor.userId, actor.company, parsed.value) }, 201);
}

/** Closes a resource (hidden from veterans) or reopens it. Own resources only. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorizeOrganization(request, "Only support-organisation accounts can change resources.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const id = parseId(body?.resourceId);
  if (!body || !id || (body.status !== "OPEN" && body.status !== "CLOSED")) return fail(400, "Provide resourceId and status OPEN or CLOSED.");
  if (!getManagedResource(actor.userId, id)) return fail(404, "Resource not found for your organisation.");
  setResourceClosed(actor.userId, id, body.status === "CLOSED");
  return ok({ resource: getManagedResource(actor.userId, id) });
}
