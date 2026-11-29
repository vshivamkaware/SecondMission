import type {
  FamilyTask,
  ImpactEventType,
  ImpactMetrics,
  Job,
  Mentor,
  ReskillingCourse,
  VeteranProfile,
} from "../types/domain";
import { all, count, get, run } from "./db";
import { DEMO_VETERAN_ID } from "./seed";
import type { ProfileDraftInput } from "./validate";

export const ACTIVE_VETERAN_ID = DEMO_VETERAN_ID;

const list = (value: string): string[] => JSON.parse(value) as string[];

// ---------- profiles ----------

interface ProfileRow {
  id: string;
  display_name: string;
  branch: VeteranProfile["branch"];
  cadre: VeteranProfile["cadre"];
  role_family: VeteranProfile["roleFamily"];
  years_of_service: number;
  task_ids: string;
  civilian_title: string;
  summary: string;
  competencies: string;
  bullets: string;
  status: VeteranProfile["status"];
  consent_given: number;
  share_family_progress: number;
  updated_at: string;
}

function toProfile(r: ProfileRow): VeteranProfile {
  return {
    id: r.id,
    displayName: r.display_name,
    branch: r.branch,
    cadre: r.cadre,
    roleFamily: r.role_family,
    yearsOfService: Number(r.years_of_service),
    taskIds: list(r.task_ids),
    civilianTitle: r.civilian_title,
    summary: r.summary,
    competencies: list(r.competencies),
    bullets: list(r.bullets),
    status: r.status,
    consentGiven: r.consent_given === 1,
    shareFamilyProgress: r.share_family_progress === 1,
    updatedAt: r.updated_at,
  };
}

export function getProfile(id: string = ACTIVE_VETERAN_ID): VeteranProfile | undefined {
  const row = get<ProfileRow>("SELECT * FROM veteran_profiles WHERE id = ?", id);
  return row ? toProfile(row) : undefined;
}

/** Saving edits always returns the profile to DRAFT and clears consent. */
export function saveProfileDraft(input: ProfileDraftInput): VeteranProfile {
  run(
    `UPDATE veteran_profiles SET display_name = ?, branch = ?, cadre = ?, role_family = ?, years_of_service = ?,
       task_ids = ?, civilian_title = ?, summary = ?, competencies = ?, bullets = ?,
       status = 'DRAFT', consent_given = 0, updated_at = ? WHERE id = ?`,
    input.displayName,
    input.branch,
    input.cadre,
    input.roleFamily,
    input.yearsOfService,
    JSON.stringify(input.taskIds),
    input.civilianTitle,
    input.summary,
    JSON.stringify(input.competencies),
    JSON.stringify(input.bullets),
    new Date().toISOString(),
    ACTIVE_VETERAN_ID,
  );
  return getProfile() as VeteranProfile;
}

export function setPublication(published: boolean): VeteranProfile {
  run(
    "UPDATE veteran_profiles SET status = ?, consent_given = ?, updated_at = ? WHERE id = ?",
    published ? "PUBLISHED" : "DRAFT",
    published ? 1 : 0,
    new Date().toISOString(),
    ACTIVE_VETERAN_ID,
  );
  return getProfile() as VeteranProfile;
}

/** Only profiles that are published AND carry recorded consent are visible to employers. */
export function listPublishedProfiles(competency?: string): VeteranProfile[] {
  const profiles = all<ProfileRow>(
    "SELECT * FROM veteran_profiles WHERE status = 'PUBLISHED' AND consent_given = 1 ORDER BY id",
  ).map(toProfile);
  if (!competency) return profiles;
  const needle = competency.toLowerCase();
  return profiles.filter((p) => p.competencies.some((c) => c.toLowerCase() === needle));
}

export function setFamilySharing(enabled: boolean): void {
  run("UPDATE veteran_profiles SET share_family_progress = ? WHERE id = ?", enabled ? 1 : 0, ACTIVE_VETERAN_ID);
}

// ---------- catalogue ----------

interface JobRow {
  id: string;
  title: string;
  employer: string;
  location: string;
  sector: string;
  family_id: Job["familyId"];
  required_skills: string;
  salary_range_lpa: string;
  verified: number;
  source_type: Job["sourceType"];
  last_verified_at: string;
  zero_fee_verified: number;
  source_url: string | null;
}

export function listJobs(): Job[] {
  return all<JobRow>("SELECT * FROM jobs ORDER BY id").map((r) => ({
    id: r.id,
    title: r.title,
    employer: r.employer,
    location: r.location,
    sector: r.sector,
    familyId: r.family_id,
    requiredSkills: list(r.required_skills),
    salaryRangeLpa: r.salary_range_lpa,
    verified: r.verified === 1,
    sourceType: r.source_type,
    lastVerifiedAt: r.last_verified_at,
    zeroFeeVerified: r.zero_fee_verified === 1,
    sourceUrl: r.source_url ?? null,
  }));
}

export function jobExists(id: string): boolean {
  return count("SELECT COUNT(*) AS n FROM jobs WHERE id = ?", id) > 0;
}

interface CourseRow {
  id: string;
  title: string;
  provider: string;
  duration_weeks: number;
  teaches_skills: string;
  eligibility_note: string;
  cadres: string;
  source_type: ReskillingCourse["sourceType"];
  last_verified_at: string;
  zero_fee_verified: number;
}

export function listCourses(): ReskillingCourse[] {
  return all<CourseRow>("SELECT * FROM reskilling_courses ORDER BY id").map((r) => ({
    id: r.id,
    title: r.title,
    provider: r.provider,
    durationWeeks: Number(r.duration_weeks),
    teachesSkills: list(r.teaches_skills),
    eligibilityNote: r.eligibility_note,
    cadres: list(r.cadres) as ReskillingCourse["cadres"],
    sourceType: r.source_type,
    lastVerifiedAt: r.last_verified_at,
    zeroFeeVerified: r.zero_fee_verified === 1,
  }));
}

export function courseExists(id: string): boolean {
  return count("SELECT COUNT(*) AS n FROM reskilling_courses WHERE id = ?", id) > 0;
}

interface MentorRow {
  id: string;
  name: string;
  from_branch: Mentor["fromBranch"];
  from_role: string;
  to_role: string;
  employer: string;
  skills: string;
  bio: string;
}

export function listMentors(): Mentor[] {
  return all<MentorRow>("SELECT * FROM mentors ORDER BY id").map((r) => ({
    id: r.id,
    name: r.name,
    fromBranch: r.from_branch,
    fromRole: r.from_role,
    toRole: r.to_role,
    employer: r.employer,
    skills: list(r.skills),
    bio: r.bio,
  }));
}

export function mentorExists(id: string): boolean {
  return count("SELECT COUNT(*) AS n FROM mentors WHERE id = ?", id) > 0;
}

// ---------- applications, mentor requests, impact ----------

export type ApplicationKind = "APPLICATION" | "EMPLOYER_INVITE";

/** Returns true when a new row was created, false when it already existed. */
export function createApplication(jobId: string, veteranId: string, kind: ApplicationKind): boolean {
  const result = run(
    "INSERT OR IGNORE INTO applications (job_id, veteran_id, kind, created_at) VALUES (?,?,?,?)",
    jobId,
    veteranId,
    kind,
    new Date().toISOString(),
  );
  return result.changes > 0;
}

export function listApplications(veteranId: string, kind: ApplicationKind): { id: number; jobId: string; status: string }[] {
  return all<{ id: number; job_id: string; status: string }>(
    "SELECT id, job_id, status FROM applications WHERE veteran_id = ? AND kind = ? ORDER BY id",
    veteranId,
    kind,
  ).map((r) => ({ id: Number(r.id), jobId: r.job_id, status: r.status }));
}

/** Marks one of the veteran's applications as placed. Returns the job id, or undefined if not found. */
export function markPlaced(applicationId: number, veteranId: string): { jobId: string; alreadyPlaced: boolean } | undefined {
  const row = get<{ job_id: string; status: string }>(
    "SELECT job_id, status FROM applications WHERE id = ? AND veteran_id = ?",
    applicationId,
    veteranId,
  );
  if (!row) return undefined;
  if (row.status !== "PLACED") run("UPDATE applications SET status = 'PLACED' WHERE id = ?", applicationId);
  return { jobId: row.job_id, alreadyPlaced: row.status === "PLACED" };
}

export function createMentorRequest(mentorId: string, veteranId: string, message: string): boolean {
  const result = run(
    "INSERT OR IGNORE INTO mentorship_requests (mentor_id, veteran_id, message, created_at) VALUES (?,?,?,?)",
    mentorId,
    veteranId,
    message,
    new Date().toISOString(),
  );
  return result.changes > 0;
}

export function listMentorRequestIds(veteranId: string): string[] {
  return all<{ mentor_id: string }>(
    "SELECT mentor_id FROM mentorship_requests WHERE veteran_id = ?",
    veteranId,
  ).map((r) => r.mentor_id);
}

/** Idempotent: returns true only the first time (type, veteran, ref) is logged. */
export function logImpact(type: ImpactEventType, veteranId: string, refId: string): boolean {
  return (
    run(
      "INSERT OR IGNORE INTO impact_events (type, veteran_id, ref_id, created_at) VALUES (?,?,?,?)",
      type,
      veteranId,
      refId,
      new Date().toISOString(),
    ).changes > 0
  );
}

export function listImpactRefs(type: ImpactEventType, veteranId: string): string[] {
  return all<{ ref_id: string }>(
    "SELECT ref_id FROM impact_events WHERE type = ? AND veteran_id = ?",
    type,
    veteranId,
  ).map((r) => r.ref_id);
}

export function impactMetrics(): ImpactMetrics {
  const byType = new Map(
    all<{ type: string; n: number | bigint }>("SELECT type, COUNT(*) AS n FROM impact_events GROUP BY type").map(
      (r) => [r.type, Number(r.n)] as const,
    ),
  );
  const n = (type: ImpactEventType): number => byType.get(type) ?? 0;
  return {
    employerConnections: n("EMPLOYER_CONNECTION"),
    pathwaysStarted: n("PATHWAY_STARTED"),
    interviewsScheduled: n("INTERVIEW_SCHEDULED"),
    placementsReported: n("PLACEMENT_REPORTED"),
    mentorRequests: n("MENTOR_REQUESTED"),
  };
}

export function impactContext(): { verifiedEmployers: number; publishedProfiles: number } {
  return {
    verifiedEmployers: count("SELECT COUNT(DISTINCT employer) AS n FROM jobs WHERE verified = 1"),
    publishedProfiles: count(
      "SELECT COUNT(*) AS n FROM veteran_profiles WHERE status = 'PUBLISHED' AND consent_given = 1",
    ),
  };
}

// ---------- family hub ----------

interface FamilyRow {
  id: string;
  category: FamilyTask["category"];
  title: string;
  detail: string;
  done: number;
}

export function listFamilyTasks(veteranId: string): FamilyTask[] {
  return all<FamilyRow>(
    "SELECT id, category, title, detail, done FROM family_tasks WHERE veteran_id = ? ORDER BY sort_order",
    veteranId,
  ).map((r) => ({ id: r.id, category: r.category, title: r.title, detail: r.detail, done: r.done === 1 }));
}

/** Returns false when the task does not belong to the veteran. */
export function setFamilyTaskDone(taskId: string, veteranId: string, done: boolean): boolean {
  return (
    run("UPDATE family_tasks SET done = ? WHERE id = ? AND veteran_id = ?", done ? 1 : 0, taskId, veteranId)
      .changes > 0
  );
}
