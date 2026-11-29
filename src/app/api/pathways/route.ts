import { fail, getDemoRole, ok, readJson } from "@/lib/http";
import { ACTIVE_VETERAN_ID, courseExists, logImpact } from "@/lib/repo";
import { asObject, parseId } from "@/lib/validate";

/** Starts a reskilling pathway; idempotent per course and logged as an impact event. */
export async function POST(request: Request): Promise<Response> {
  if (getDemoRole(request) !== "veteran") return fail(403, "Only the veteran can start a pathway.");
  const body = asObject(await readJson(request));
  const courseId = parseId(body?.courseId);
  if (!courseId || !courseExists(courseId)) return fail(400, "courseId must reference a pathway.");

  const created = logImpact("PATHWAY_STARTED", ACTIVE_VETERAN_ID, courseId);
  return ok({ created, courseId }, created ? 201 : 200);
}
