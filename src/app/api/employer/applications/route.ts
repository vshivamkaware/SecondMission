import { listApplicants, moveApplication } from "@/lib/employer";
import { authorizeEmployer, fail, ok, readJson } from "@/lib/http";
import { logImpact } from "@/lib/repo";
import { asObject } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** Applications to the signed-in employer's company roles, with each applicant's match against that role. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorizeEmployer(request, "Only employer accounts review applications.");
  if (actor instanceof Response) return actor;
  return ok({ applications: listApplicants(actor.company) });
}

/**
 * Moves an application along the pipeline: SUBMITTED to SHORTLISTED or DECLINED, SHORTLISTED to INTERVIEW or DECLINED,
 * INTERVIEW to DECLINED. The server validates every step and the veteran is notified.
 */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorizeEmployer(request, "Only employer accounts review applications.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const applicationId = body?.applicationId;
  const status = body?.status;
  if (!body || typeof applicationId !== "number" || !Number.isInteger(applicationId) || (status !== "SHORTLISTED" && status !== "INTERVIEW" && status !== "DECLINED")) {
    return fail(400, "Provide an integer applicationId and status SHORTLISTED, INTERVIEW or DECLINED.");
  }
  const result = moveApplication(actor.company, applicationId, status);
  if (!result.ok) return fail(result.status, result.error);
  if (status === "INTERVIEW") logImpact("INTERVIEW_SCHEDULED", result.applicant.profile.id, `${result.applicant.job.id}:app-${applicationId}`);
  return ok({ applicant: result.applicant });
}
