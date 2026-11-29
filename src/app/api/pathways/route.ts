import { authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { courseExists, logImpact } from "@/lib/repo";
import { asObject, parseId } from "@/lib/validate";

/** Starts a reskilling pathway for the signed-in veteran; idempotent per course and logged as an impact event. */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only the veteran can start a pathway.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const courseId = parseId(body?.courseId);
  if (!courseId || !courseExists(courseId)) return fail(400, "courseId must reference a pathway.");

  const created = logImpact("PATHWAY_STARTED", actor.veteranId, courseId);
  return ok({ created, courseId }, created ? 201 : 200);
}
