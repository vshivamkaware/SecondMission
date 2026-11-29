import { scamMessage, scamScan } from "@/lib/anti-spam";
import { authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { scanForSensitiveContent } from "@/lib/opsec";
import { DAY, rateLimit } from "@/lib/rate-limit";
import { createSupportRequest } from "@/lib/support";
import { asObject, parseId, parseMessage } from "@/lib/validate";

/**
 * A veteran asks a support organisation for help with one short message. The message is OPSEC-checked (no unit,
 * location or personal details). One request per resource; at most 10 a day.
 */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only veterans can ask the support network for help.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const resourceId = parseId(body?.resourceId);
  if (!body || !resourceId) return fail(400, "resourceId must reference a support resource.");
  const message = parseMessage(body.message);
  if (message === undefined) return fail(400, "message must be text up to 500 characters.");
  const scan = scanForSensitiveContent(message);
  if (!scan.safe) return fail(422, "Message contains sensitive content. Redact flagged terms before sending.", { findings: scan.findings });
  const spam = scamScan(message);
  if (!spam.ok) return fail(422, scamMessage("Your message", spam), { reasons: spam.reasons });

  const cap = rateLimit(`support:${actor.userId}`, 10, DAY);
  if (!cap.allowed) {
    return Response.json({ error: "Daily limit of 10 support requests reached. Try again tomorrow." }, { status: 429, headers: { "Retry-After": String(cap.retryAfterSeconds) } });
  }
  const result = createSupportRequest(actor.veteranId, resourceId, message);
  if (!result.ok) return fail(result.status, result.error);
  return ok({ created: result.created, resourceId }, result.created ? 201 : 200);
}
