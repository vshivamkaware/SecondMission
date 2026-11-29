import { authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { scanForSensitiveContent } from "@/lib/opsec";
import { createMentorRequest, logImpact, mentorExists } from "@/lib/repo";
import { asObject, parseId, parseMessage, parseSessionType } from "@/lib/validate";

export async function POST(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only the veteran can request a mentor intro.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const mentorId = parseId(body?.mentorId);
  if (!body || !mentorId || !mentorExists(mentorId)) return fail(400, "mentorId must reference a mentor.");

  const sessionType = parseSessionType(body.sessionType);
  if (!sessionType.ok) return fail(400, sessionType.error);

  const message = parseMessage(body.message);
  if (message === undefined) return fail(400, "message must be text up to 500 characters.");
  const scan = scanForSensitiveContent(message);
  if (!scan.safe) {
    return fail(422, "Message contains sensitive content. Redact flagged terms before sending.", { findings: scan.findings });
  }

  const created = createMentorRequest(mentorId, actor.veteranId, message, sessionType.value);
  logImpact("MENTOR_REQUESTED", actor.veteranId, mentorId);
  return ok({ created, mentorId, sessionType: sessionType.value }, created ? 201 : 200);
}
