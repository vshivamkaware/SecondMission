import { authorizeVeteran, fail, ok } from "@/lib/http";
import { matchJobs, matchMentors, recommendBridge, recommendCourses, topGapSkills } from "@/lib/matcher";
import {
  getProfile,
  listApplications,
  listCourses,
  listEnrollments,
  listImpactRefs,
  listJobs,
  listMentorRequestIds,
  listMentorRequests,
  listMentors,
} from "@/lib/repo";
import { heldSkills } from "@/lib/translator";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Matches are visible to the veteran only.");
  if (actor instanceof Response) return actor;
  const veteranId = actor.veteranId;
  const profile = getProfile(veteranId);
  if (!profile) return fail(404, "Profile not found.");

  // The veteran's own approved wording counts as evidence too, not just the ticked tasks.
  const held = heldSkills({ ...profile, evidenceText: [profile.summary, ...profile.bullets].join("\n") });
  const jobs = matchJobs(listJobs(), held);
  // Headline gaps come from the best-fitting jobs so courses and mentors stay relevant to the veteran.
  const gapSkills = topGapSkills(jobs);
  const catalogue = listCourses();
  const jobBridges = Object.fromEntries(jobs.map((m) => [m.job.id, recommendBridge(m, catalogue, profile.cadre)]));

  return ok({
    heldSkills: held,
    gapSkills,
    jobs,
    jobBridges,
    catalogue,
    courses: recommendCourses(gapSkills, catalogue, profile.cadre),
    mentors: matchMentors(listMentors(), held, gapSkills, profile.branch),
    applications: listApplications(veteranId, "APPLICATION"),
    invites: listApplications(veteranId, "EMPLOYER_INVITE"),
    startedCourseIds: listImpactRefs("PATHWAY_STARTED", veteranId),
    requestedMentorIds: listMentorRequestIds(veteranId),
    requestedMentors: listMentorRequests(veteranId),
    enrollments: listEnrollments(veteranId),
  });
}
