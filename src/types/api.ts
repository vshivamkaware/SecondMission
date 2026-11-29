import type { CourseRecommendation, JobMatch, MentorMatch, ReskillingCourse } from "./domain";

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
  /** Job id -> ids of courses that close at least one of that job's missing skills. */
  jobCourseIds: Record<string, string[]>;
  catalogue: ReskillingCourse[];
  courses: CourseRecommendation[];
  mentors: MentorMatch[];
  applications: TrackedApplication[];
  invites: TrackedApplication[];
  startedCourseIds: string[];
  requestedMentorIds: string[];
}
