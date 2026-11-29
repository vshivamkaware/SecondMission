import { fail, getDemoRole, ok, readJson } from "@/lib/http";
import { scanForSensitiveContent } from "@/lib/opsec";
import { ACTIVE_VETERAN_ID, createMentorRequest, logImpact, mentorExists } from "@/lib/repo";
import { asObject, parseId, parseMessage } from "@/lib/validate";

export async function POST(request: Request): Promise<Response> {
  if (getDemoRole(request) !== "veteran") return fail(403, "Only the veteran can request a mentor intro.");
  const body = asObject(await readJson(request));
  const mentorId = parseId(body?.mentorId);
  if (!body || !mentorId || !mentorExists(mentorId)) return fail(400, "mentorId must reference a mentor.");

  const message = parseMessage(body.message);
  if (message === undefined) return fail(400, "message must be text up to 500 characters.");
  const scan = scanForSensitiveContent(message);
  if (!scan.safe) {
    return fail(422, "Message contains sensitive content. Redact flagged terms before sending.", { findings: scan.findings });
  }

  const created = createMentorRequest(mentorId, ACTIVE_VETERAN_ID, message);
  logImpact("MENTOR_REQUESTED", ACTIVE_VETERAN_ID, mentorId);
  return ok({ created, mentorId }, created ? 201 : 200);
}
