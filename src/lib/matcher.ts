import type {
  CadreLevel,
  CourseRecommendation,
  Job,
  JobMatch,
  Mentor,
  MentorMatch,
  ReskillingCourse,
  ServiceBranch,
} from "../types/domain";

/**
 * Transparent scoring: a job's match score is simply the share of its required
 * skills the veteran holds. No hidden weights, so every number can be explained.
 */
export function scoreJob(job: Job, held: readonly string[]): JobMatch {
  const heldSet = new Set(held);
  const matchedSkills = job.requiredSkills.filter((s) => heldSet.has(s));
  const missingSkills = job.requiredSkills.filter((s) => !heldSet.has(s));
  const scorePercent =
    job.requiredSkills.length === 0
      ? 0
      : Math.round((matchedSkills.length / job.requiredSkills.length) * 100);
  return { job, scorePercent, matchedSkills, missingSkills };
}

export function matchJobs(jobs: readonly Job[], held: readonly string[]): JobMatch[] {
  return jobs
    .map((job) => scoreJob(job, held))
    .sort((a, b) => b.scorePercent - a.scorePercent || a.job.id.localeCompare(b.job.id));
}

/** Most frequently missing skills across the best-matching jobs. */
export function topGapSkills(matches: readonly JobMatch[], jobLimit = 5): string[] {
  const freq = new Map<string, number>();
  for (const m of matches.slice(0, jobLimit)) {
    for (const skill of m.missingSkills) freq.set(skill, (freq.get(skill) ?? 0) + 1);
  }
  return [...freq]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([skill]) => skill);
}

/** Courses ranked by how many of the veteran's skill gaps they close. */
export function recommendCourses(
  gaps: readonly string[],
  courses: readonly ReskillingCourse[],
  cadre: CadreLevel,
): CourseRecommendation[] {
  const gapSet = new Set(gaps);
  return courses
    .map((course) => ({
      course,
      closesSkills: course.teachesSkills.filter((s) => gapSet.has(s)),
      eligibleForCadre: course.cadres.includes(cadre),
    }))
    .filter((r) => r.closesSkills.length > 0)
    .sort(
      (a, b) =>
        b.closesSkills.length - a.closesSkills.length ||
        Number(b.eligibleForCadre) - Number(a.eligibleForCadre) ||
        a.course.id.localeCompare(b.course.id),
    );
}

/**
 * The "reskilling bridge" for one job: the courses that close the most of that
 * job's own missing skills (not the veteran's overall gaps), eligible ones first.
 */
export function recommendBridge(
  match: JobMatch,
  courses: readonly ReskillingCourse[],
  cadre: CadreLevel,
  limit = 2,
): CourseRecommendation[] {
  return recommendCourses(match.missingSkills, courses, cadre).slice(0, limit);
}

/** Mentors ranked by shared skills, coverage of the veteran's gaps and branch. */
export function matchMentors(
  mentors: readonly Mentor[],
  held: readonly string[],
  gaps: readonly string[],
  branch: ServiceBranch,
): MentorMatch[] {
  const heldSet = new Set(held);
  const gapSet = new Set(gaps);
  return mentors
    .map((mentor) => {
      const sharedSkills = mentor.skills.filter((s) => heldSet.has(s));
      const gapSkillsCovered = mentor.skills.filter((s) => gapSet.has(s));
      const sameBranch = mentor.fromBranch === branch;
      const relevanceScore =
        sharedSkills.length + 2 * gapSkillsCovered.length + (sameBranch ? 1 : 0);
      return { mentor, sharedSkills, gapSkillsCovered, sameBranch, relevanceScore };
    })
    .sort((a, b) => b.relevanceScore - a.relevanceScore || a.mentor.id.localeCompare(b.mentor.id));
}
