import { authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { completeEnrollment, courseExists, listEnrollments, logImpact, startEnrollment } from "@/lib/repo";
import { asObject, parseId } from "@/lib/validate";

/** Starts a reskilling pathway for the signed-in veteran; idempotent per course, tracked as an enrollment and logged as an impact event. */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only the veteran can start a pathway.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const courseId = parseId(body?.courseId);
  if (!courseId || !courseExists(courseId)) return fail(400, "courseId must reference an open pathway.");

  startEnrollment(courseId, actor.veteranId);
  const created = logImpact("PATHWAY_STARTED", actor.veteranId, courseId);
  return ok({ created, courseId }, created ? 201 : 200);
}

/**
 * The veteran voluntarily reports that they completed a pathway they started. Counted once for the impact numbers;
 * the skilling provider can then confirm it. Never required, never shared beyond the provider of that pathway.
 */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only the veteran can report a completion.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const courseId = parseId(body?.courseId);
  if (!courseId || body?.status !== "COMPLETED") return fail(400, "Provide a courseId and status COMPLETED.");
  const result = completeEnrollment(courseId, actor.veteranId);
  if (result === "NOT_STARTED") return fail(404, "Start this pathway before reporting that you completed it.");
  if (result === "COMPLETED") logImpact("TRAINING_COMPLETED", actor.veteranId, courseId);
  return ok({ courseId, status: "COMPLETED", alreadyCompleted: result === "ALREADY", enrollments: listEnrollments(actor.veteranId) });
}
