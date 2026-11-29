import type { CourseRecommendation, Enrollment, InterviewMode, JobMatch, MentorMatch, MentorRequestSummary, ReskillingCourse } from "./domain";

export interface TrackedApplication {
  id: number;
  jobId: string;
  status: string;
  /** Set on employer invites: how the interview will be held. */
  interviewMode: InterviewMode | null;
  /** Set on employer invites: the employer's proposed time window, plain text. */
  proposedWindow: string | null;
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
  /** Progress on every pathway the veteran started. */
  enrollments: Enrollment[];
}
