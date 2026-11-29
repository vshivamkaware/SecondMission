import { fail, getDemoRole, ok } from "@/lib/http";
import { matchJobs, matchMentors, recommendCourses, topGapSkills } from "@/lib/matcher";
import {
  ACTIVE_VETERAN_ID,
  getProfile,
  listApplications,
  listCourses,
  listImpactRefs,
  listJobs,
  listMentorRequestIds,
  listMentors,
} from "@/lib/repo";
import { heldSkills } from "@/lib/translator";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  if (getDemoRole(request) !== "veteran") return fail(403, "Matches are visible to the veteran only.");
  const profile = getProfile();
  if (!profile) return fail(404, "Profile not found.");

  const held = heldSkills(profile);
  const jobs = matchJobs(listJobs(), held);
  // Headline gaps come from the best-fitting jobs so courses and mentors stay relevant to the veteran.
  const gapSkills = topGapSkills(jobs);
  const catalogue = listCourses();
  const jobCourseIds = Object.fromEntries(
    jobs.map((m) => [m.job.id, recommendCourses(m.missingSkills, catalogue, profile.cadre).map((r) => r.course.id)]),
  );

  return ok({
    heldSkills: held,
    gapSkills,
    jobs,
    jobCourseIds,
    catalogue,
    courses: recommendCourses(gapSkills, catalogue, profile.cadre),
    mentors: matchMentors(listMentors(), held, gapSkills, profile.branch),
    applications: listApplications(ACTIVE_VETERAN_ID, "APPLICATION"),
    invites: listApplications(ACTIVE_VETERAN_ID, "EMPLOYER_INVITE"),
    startedCourseIds: listImpactRefs("PATHWAY_STARTED", ACTIVE_VETERAN_ID),
    requestedMentorIds: listMentorRequestIds(ACTIVE_VETERAN_ID),
  });
}
