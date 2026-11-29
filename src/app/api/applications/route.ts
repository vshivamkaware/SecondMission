import { fail, getDemoRole, ok, readJson } from "@/lib/http";
import {
  ACTIVE_VETERAN_ID,
  createApplication,
  getProfile,
  jobExists,
  logImpact,
  markPlaced,
} from "@/lib/repo";
import { asObject, parseId } from "@/lib/validate";

/**
 * Veteran: kind APPLICATION (express interest in a job).
 * Employer: kind EMPLOYER_INVITE for a veteran whose profile is published with consent.
 */
export async function POST(request: Request): Promise<Response> {
  const body = asObject(await readJson(request));
  const jobId = parseId(body?.jobId);
  if (!body || !jobId || !jobExists(jobId)) return fail(400, "jobId must reference a verified job.");

  const role = getDemoRole(request);
  if (role === "veteran") {
    if (body.kind !== undefined && body.kind !== "APPLICATION") return fail(403, "Veterans can only submit applications.");
    const created = createApplication(jobId, ACTIVE_VETERAN_ID, "APPLICATION");
    logImpact("EMPLOYER_CONNECTION", ACTIVE_VETERAN_ID, jobId);
    return ok({ created, kind: "APPLICATION", jobId }, created ? 201 : 200);
  }

  if (role === "employer") {
    const veteranId = parseId(body.veteranId);
    const target = veteranId ? getProfile(veteranId) : undefined;
    if (!veteranId || !target) return fail(400, "veteranId must reference an existing profile.");
    if (target.status !== "PUBLISHED" || !target.consentGiven) {
      return fail(403, "This veteran has not published their profile with consent.");
    }
    const created = createApplication(jobId, veteranId, "EMPLOYER_INVITE");
    logImpact("INTERVIEW_SCHEDULED", veteranId, jobId);
    return ok({ created, kind: "EMPLOYER_INVITE", jobId, veteranId }, created ? 201 : 200);
  }

  return fail(403, "Family viewers cannot create applications.");
}

/** The veteran voluntarily reports a placement for one of their applications or invites. */
export async function PATCH(request: Request): Promise<Response> {
  if (getDemoRole(request) !== "veteran") return fail(403, "Only the veteran can report a placement.");
  const body = asObject(await readJson(request));
  const applicationId = body?.applicationId;
  if (!body || typeof applicationId !== "number" || !Number.isInteger(applicationId) || body.status !== "PLACED") {
    return fail(400, "Provide an integer applicationId and status PLACED.");
  }
  const result = markPlaced(applicationId, ACTIVE_VETERAN_ID);
  if (!result) return fail(404, "Application not found.");
  logImpact("PLACEMENT_REPORTED", ACTIVE_VETERAN_ID, result.jobId);
  return ok({ applicationId, status: "PLACED", alreadyPlaced: result.alreadyPlaced });
}
