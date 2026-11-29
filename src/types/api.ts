import type { CourseRecommendation, JobMatch, MentorMatch, MentorRequestSummary, ReskillingCourse } from "./domain";

export interface TrackedApplication {
  id: number;
  jobId: string;
  status: string;
}

/** Response shape of GET /api/matches. */
export interface MatchesResponse {
  heldSkills: string[];
  gapSkills: string[];
  jobs: JobMatch[];
  /** Job id -> the courses that close that job's own missing skills (best first, eligible first). */
  jobBridges: Record<string, CourseRecommendation[]>;
  catalogue: ReskillingCourse[];
  courses: CourseRecommendation[];
  mentors: MentorMatch[];
  applications: TrackedApplication[];
  invites: TrackedApplication[];
  startedCourseIds: string[];
  requestedMentorIds: string[];
  /** The same requests with the session type the veteran asked for. */
  requestedMentors: MentorRequestSummary[];
}
