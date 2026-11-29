import { getManagedJob } from "@/lib/employer";
import { scamMessage, scamScan } from "@/lib/anti-spam";
import { authorize, fail, ok, readJson, requireVerified } from "@/lib/http";
import { DAY, rateLimit } from "@/lib/rate-limit";
import { isAcceptingInvites, isBlocked } from "@/lib/trust";
import { canVeteranRespond } from "@/lib/pipeline";
import {
  createApplication,
  createNotification,
  getJob,
  getProfile,
  jobExists,
  logImpact,
  markPlaced,
  respondToInvite,
} from "@/lib/repo";
import { scanForSensitiveContent } from "@/lib/opsec";
import { describeInterview } from "@/lib/taxonomy";
import { asObject, parseId, parseInterviewDetails } from "@/lib/validate";

/**
 * Veteran: kind APPLICATION (express interest in an open job), always for their own profile. Applying shares the
 * veteran's current profile with that job's employer.
 * Employer: kind EMPLOYER_INVITE, only for an open role of the employer's own company and only for a veteran whose
 * profile is published with consent. The invite belongs to that employer account.
 */
export async function POST(request: Request): Promise<Response> {
  const actor = authorize(request, ["veteran", "employer"], "Family viewers cannot create applications.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const jobId = parseId(body?.jobId);
  if (!body || !jobId || !jobExists(jobId)) return fail(400, "jobId must reference an open, verified job.");

  if (actor.role === "veteran") {
    if (!actor.veteranId) return fail(500, "Your account has no veteran profile.");
    if (body.kind !== undefined && body.kind !== "APPLICATION") return fail(403, "Veterans can only submit applications.");
    const created = createApplication(jobId, actor.veteranId, "APPLICATION");
    logImpact("EMPLOYER_CONNECTION", actor.veteranId, jobId);
    return ok({ created, kind: "APPLICATION", jobId }, created ? 201 : 200);
  }

  const unverified = requireVerified(actor);
  if (unverified) return unverified;
  if (!actor.company || !getManagedJob(actor.company, jobId)) {
    return fail(403, "You can only invite for an open role of your own company.");
  }
  const veteranId = parseId(body.veteranId);
  const target = veteranId ? getProfile(veteranId) : undefined;
  if (!veteranId || !target) return fail(400, "veteranId must reference an existing profile.");
  if (target.status !== "PUBLISHED" || !target.consentGiven) {
    return fail(403, "This veteran has not published their profile with consent.");
  }
  // A veteran who paused invites or blocked this employer is not contactable. The answer is the same either way.
  if (!isAcceptingInvites(veteranId) || isBlocked(veteranId, actor.userId)) {
    return fail(403, "This veteran is not accepting invites from you right now.");
  }
  const interview = parseInterviewDetails(body);
  if (!interview.ok) return fail(400, interview.error);
  if (interview.value.proposedWindow) {
    // The window is free text the veteran will read, so it gets the same OPSEC scan as every other free-text field.
    const scan = scanForSensitiveContent(interview.value.proposedWindow);
    if (!scan.safe) return fail(422, "The proposed window contains sensitive content. Use only a day and time range.", { findings: scan.findings });
  }
  if (interview.value.proposedWindow) {
    const spam = scamScan(interview.value.proposedWindow);
    if (!spam.ok) return fail(422, scamMessage("The proposed window", spam), { reasons: spam.reasons });
  }
  // At most 15 new invites per employer account per day, so an account cannot mass-message veterans.
  const cap = rateLimit(`invite:${actor.userId}`, 15, DAY);
  if (!cap.allowed) {
    return Response.json({ error: "Daily invite limit reached (15). Try again tomorrow." }, { status: 429, headers: { "Retry-After": String(cap.retryAfterSeconds) } });
  }
  const created = createApplication(jobId, veteranId, "EMPLOYER_INVITE", actor.userId, interview.value);
  logImpact("INTERVIEW_SCHEDULED", veteranId, `${jobId}:${actor.userId}`);
  if (created) {
    // Tell the veteran: they otherwise would never learn about the invite.
    const job = getJob(jobId);
    const when = describeInterview(interview.value.interviewMode, interview.value.proposedWindow);
    createNotification(veteranId, {
      kind: "INTERVIEW_INVITE",
      title: `Interview invite: ${job?.title ?? "a verified role"}`,
      body: `${actor.name} invited you to interview for ${job?.title ?? "a role"}${job ? ` at ${job.employer}` : ""}. ${when ? `Interview: ${when}. ` : ""}Review the role and your skill match.`,
      href: "/jobs",
      refKey: `${jobId}:${actor.userId}`,
    });
  }
  return ok({ created, kind: "EMPLOYER_INVITE", jobId, veteranId, ...interview.value }, created ? 201 : 200);
}

/**
 * The veteran updates one of their own rows:
 * `PLACED` (voluntarily reports a placement) or, for an employer invite, `ACCEPTED` / `DECLINED`.
 */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorize(request, ["veteran"], "Only the veteran can update their applications and invites.");
  if (actor instanceof Response) return actor;
  if (!actor.veteranId) return fail(500, "Your account has no veteran profile.");
  const body = asObject(await readJson(request));
  const applicationId = body?.applicationId;
  const status = body?.status;
  if (!body || typeof applicationId !== "number" || !Number.isInteger(applicationId) || (status !== "PLACED" && status !== "ACCEPTED" && status !== "DECLINED")) {
    return fail(400, "Provide an integer applicationId and status PLACED, ACCEPTED or DECLINED.");
  }

  if (status === "PLACED") {
    const result = markPlaced(applicationId, actor.veteranId);
    if (!result) return fail(404, "Application not found.");
    logImpact("PLACEMENT_REPORTED", actor.veteranId, result.jobId);
    return ok({ applicationId, status: "PLACED", alreadyPlaced: result.alreadyPlaced });
  }

  if (!canVeteranRespond("SUBMITTED", status)) return fail(400, "Invalid response.");
  const result = respondToInvite(applicationId, actor.veteranId, status);
  if (!result.ok) return fail(result.status, result.error);
  return ok({ applicationId, status });
}
