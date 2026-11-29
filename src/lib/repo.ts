import crypto from "node:crypto";
import type {
  AppNotification,
  Enrollment,
  InterviewMode,
  MentorRequestSummary,
  MentorSessionType,
  CatalogFreshness,
  FamilyTask,
  ImpactEventType,
  ImpactMetrics,
  Job,
  Mentor,
  ReskillingCourse,
  VeteranProfile,
} from "../types/domain";
import { all, count, get, run } from "./db";
import { summarizeProvenance } from "./provenance";
import { FAMILY_TASKS } from "./seed";
import type { ProfileDraftInput } from "./validate";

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

export function getProfile(id: string): VeteranProfile | undefined {
  const row = get<ProfileRow>("SELECT * FROM veteran_profiles WHERE id = ?", id);
  return row ? toProfile(row) : undefined;
}

/** Saving edits always returns the profile to DRAFT and clears consent. */
export function saveProfileDraft(veteranId: string, input: ProfileDraftInput): VeteranProfile {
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
    veteranId,
  );
  return getProfile(veteranId) as VeteranProfile;
}

export function setPublication(veteranId: string, published: boolean): VeteranProfile {
  run(
    "UPDATE veteran_profiles SET status = ?, consent_given = ?, updated_at = ? WHERE id = ?",
    published ? "PUBLISHED" : "DRAFT",
    published ? 1 : 0,
    new Date().toISOString(),
    veteranId,
  );
  return getProfile(veteranId) as VeteranProfile;
}

/** Only profiles that are published AND carry recorded consent are visible to employers. */
export function listPublishedProfiles(competency?: string): VeteranProfile[] {
  const profiles = all<ProfileRow>(
    "SELECT * FROM veteran_profiles WHERE status = 'PUBLISHED' AND consent_given = 1 AND invites_open = 1 ORDER BY id",
  ).map(toProfile);
  if (!competency) return profiles;
  const needle = competency.toLowerCase();
  return profiles.filter((p) => p.competencies.some((c) => c.toLowerCase() === needle));
}

export function setFamilySharing(veteranId: string, enabled: boolean): void {
  run("UPDATE veteran_profiles SET share_family_progress = ? WHERE id = ?", enabled ? 1 : 0, veteranId);
}

/**
 * Creates the empty profile and family checklist for a newly registered veteran. Every account owns its own rows:
 * ids are generated, family task ids carry the profile suffix so they never collide, and family sharing starts OFF.
 */
export function createVeteranProfile(displayName: string): string {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  const id = `vet-${suffix}`;
  run(
    `INSERT INTO veteran_profiles (id, display_name, branch, cadre, role_family, years_of_service, share_family_progress, updated_at)
     VALUES (?, ?, 'ARMY', 'JCO', 'LOGISTICS_CONVOY', 0, 0, ?)`,
    id,
    displayName.slice(0, 60),
    new Date().toISOString(),
  );
  FAMILY_TASKS.forEach(([taskId, category, title, detail], order) => {
    run(
      "INSERT INTO family_tasks (id, veteran_id, category, title, detail, done, sort_order) VALUES (?,?,?,?,?,0,?)",
      `${taskId}-${suffix}`,
      id,
      category,
      title,
      detail,
      order,
    );
  });
  return id;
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
  closed: number;
  owner_user_id: string | null;
  role_track: Job["roleTrack"];
  inclusion_tags: string;
}

export function toJob(r: JobRow): Job {
  return {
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
    closed: r.closed === 1,
    postedByEmployer: r.owner_user_id !== null,
    roleTrack: r.role_track,
    inclusionTags: list(r.inclusion_tags),
  };
}

export type { JobRow };

/** Open roles by default; pass includeClosed for the employer's own management view. */
export function listJobs(options: { includeClosed?: boolean } = {}): Job[] {
  const where = options.includeClosed ? "" : " WHERE closed = 0";
  return all<JobRow>(`SELECT * FROM jobs${where} ORDER BY id`).map(toJob);
}

/** True only for an existing job that is still open for applications and invites. */
export function jobExists(id: string): boolean {
  return count("SELECT COUNT(*) AS n FROM jobs WHERE id = ? AND closed = 0", id) > 0;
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
  credit_bridge: string | null;
  source_url: string | null;
  provider_user_id: string | null;
  closed: number;
}

export type { CourseRow };

export function toCourse(r: CourseRow): ReskillingCourse {
  return {
    id: r.id,
    title: r.title,
    provider: r.provider,
    durationWeeks: Number(r.duration_weeks),
    teachesSkills: list(r.teaches_skills),
    eligibilityNote: r.eligibility_note,
    cadres: list(r.cadres) as ReskillingCourse["cadres"],
    creditBridge: r.credit_bridge ?? null,
    sourceUrl: r.source_url ?? null,
    sourceType: r.source_type,
    lastVerifiedAt: r.last_verified_at,
    zeroFeeVerified: r.zero_fee_verified === 1,
    postedByProvider: r.provider_user_id !== null && r.source_type === "partner_feed",
    closed: r.closed === 1,
  };
}

/** Open pathways. Closed ones are hidden from veterans. */
export function listCourses(): ReskillingCourse[] {
  return all<CourseRow>("SELECT * FROM reskilling_courses WHERE closed = 0 ORDER BY id").map(toCourse);
}

export function courseExists(id: string): boolean {
  return count("SELECT COUNT(*) AS n FROM reskilling_courses WHERE id = ? AND closed = 0", id) > 0;
}

/** The veteran's progress on every pathway they started. */
export function listEnrollments(veteranId: string): Enrollment[] {
  return all<{ course_id: string; status: Enrollment["status"]; confirmed: number }>(
    "SELECT course_id, status, confirmed FROM enrollments WHERE veteran_id = ? ORDER BY id",
    veteranId,
  ).map((r) => ({ courseId: r.course_id, status: r.status, confirmed: r.confirmed === 1 }));
}

/** Records the start of a pathway (idempotent). Returns true the first time. */
export function startEnrollment(courseId: string, veteranId: string): boolean {
  return run("INSERT OR IGNORE INTO enrollments (course_id, veteran_id, status, started_at) VALUES (?, ?, 'STARTED', ?)", courseId, veteranId, new Date().toISOString()).changes > 0;
}

export type CompleteResult = "COMPLETED" | "ALREADY" | "NOT_STARTED";

/** The veteran says they finished a pathway they started. It stays voluntary: the provider may later confirm it. */
export function completeEnrollment(courseId: string, veteranId: string): CompleteResult {
  const row = get<{ status: string }>("SELECT status FROM enrollments WHERE course_id = ? AND veteran_id = ?", courseId, veteranId);
  if (!row) return "NOT_STARTED";
  if (row.status === "COMPLETED") return "ALREADY";
  run("UPDATE enrollments SET status = 'COMPLETED', completed_at = ? WHERE course_id = ? AND veteran_id = ?", new Date().toISOString(), courseId, veteranId);
  return "COMPLETED";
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
/** actorId is the employer account for an invite and empty for a veteran's own application. */
export function createApplication(
  jobId: string,
  veteranId: string,
  kind: ApplicationKind,
  actorId = "",
  interview: { interviewMode: InterviewMode | null; proposedWindow: string | null } = { interviewMode: null, proposedWindow: null },
): boolean {
  const result = run(
    "INSERT OR IGNORE INTO applications (job_id, veteran_id, kind, created_at, updated_at, actor_id, interview_mode, proposed_window) VALUES (?,?,?,?,?,?,?,?)",
    jobId,
    veteranId,
    kind,
    new Date().toISOString(),
    new Date().toISOString(),
    actorId,
    interview.interviewMode,
    interview.proposedWindow,
  );
  return result.changes > 0;
}

/** Pass actorId to see only the invites one employer account sent. */
export function listApplications(
  veteranId: string,
  kind: ApplicationKind,
  actorId?: string,
): { id: number; jobId: string; status: string; interviewMode: InterviewMode | null; proposedWindow: string | null }[] {
  return all<{ id: number; job_id: string; status: string; interview_mode: InterviewMode | null; proposed_window: string | null }>(
    `SELECT id, job_id, status, interview_mode, proposed_window FROM applications WHERE veteran_id = ? AND kind = ?${actorId === undefined ? "" : " AND actor_id = ?"} ORDER BY id`,
    veteranId,
    kind,
    ...(actorId === undefined ? [] : [actorId]),
  ).map((r) => ({ id: Number(r.id), jobId: r.job_id, status: r.status, interviewMode: r.interview_mode, proposedWindow: r.proposed_window }));
}

/** Marks one of the veteran's applications as placed. Returns the job id, or undefined if not found. */
export function markPlaced(applicationId: number, veteranId: string): { jobId: string; alreadyPlaced: boolean } | undefined {
  const row = get<{ job_id: string; status: string }>(
    "SELECT job_id, status FROM applications WHERE id = ? AND veteran_id = ?",
    applicationId,
    veteranId,
  );
  if (!row) return undefined;
  if (row.status !== "PLACED") run("UPDATE applications SET status = 'PLACED', updated_at = ? WHERE id = ?", new Date().toISOString(), applicationId);
  return { jobId: row.job_id, alreadyPlaced: row.status === "PLACED" };
}

export type InviteResponse = { ok: true; jobId: string } | { ok: false; status: number; error: string };

/** The veteran answers one of their own employer invites. Only an open (not yet answered) invite can be answered. */
export function respondToInvite(applicationId: number, veteranId: string, to: "ACCEPTED" | "DECLINED"): InviteResponse {
  const row = get<{ job_id: string; status: string }>(
    "SELECT job_id, status FROM applications WHERE id = ? AND veteran_id = ? AND kind = 'EMPLOYER_INVITE'",
    applicationId,
    veteranId,
  );
  if (!row) return { ok: false, status: 404, error: "Invite not found." };
  if (row.status !== "SUBMITTED") return { ok: false, status: 409, error: "This invite has already been answered." };
  run("UPDATE applications SET status = ?, updated_at = ? WHERE id = ?", to, new Date().toISOString(), applicationId);
  return { ok: true, jobId: row.job_id };
}

export function createMentorRequest(mentorId: string, veteranId: string, message: string, sessionType: MentorSessionType = "CAREER_CHAT"): boolean {
  const result = run(
    "INSERT OR IGNORE INTO mentorship_requests (mentor_id, veteran_id, message, session_type, created_at) VALUES (?,?,?,?,?)",
    mentorId,
    veteranId,
    message,
    sessionType,
    new Date().toISOString(),
  );
  return result.changes > 0;
}

/** The veteran's own mentor requests with the session type each asked for. */
export function listMentorRequests(veteranId: string): MentorRequestSummary[] {
  return all<{ mentor_id: string; session_type: MentorSessionType }>(
    "SELECT mentor_id, session_type FROM mentorship_requests WHERE veteran_id = ? ORDER BY id",
    veteranId,
  ).map((r) => ({ mentorId: r.mentor_id, sessionType: r.session_type }));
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

/**
 * Counts sensitive terms the shield caught, anonymously. Only the category is kept (never the text, never the veteran):
 * each event is filed under a fixed "anonymous" id with a random reference, so one catch is one row.
 */
export function logOpsecCatches(categories: readonly string[]): number {
  let logged = 0;
  for (const category of categories) {
    if (!/^[A-Z_]{3,24}$/.test(category)) continue; // defensive: only a category name may ever be stored
    run(
      "INSERT INTO impact_events (type, veteran_id, ref_id, created_at) VALUES ('OPSEC_REDACTED', 'anonymous', ?, ?)",
      `${category}:${crypto.randomUUID()}`,
      new Date().toISOString(),
    );
    logged += 1;
  }
  return logged;
}

/** Caught terms per category, for the impact page. */
export function opsecRedactionsByCategory(): Record<string, number> {
  const rows = all<{ category: string; n: number | bigint }>(
    "SELECT substr(ref_id, 1, instr(ref_id, ':') - 1) AS category, COUNT(*) AS n FROM impact_events WHERE type = 'OPSEC_REDACTED' GROUP BY category ORDER BY category",
  );
  return Object.fromEntries(rows.map((r) => [r.category, Number(r.n)]));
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
    opsecRedactions: n("OPSEC_REDACTED"),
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

/** Summarizes source provenance and verification freshness across all open jobs and reskilling courses. */
export function catalogFreshness(): CatalogFreshness {
  const jobs = listJobs();
  const courses = listCourses();
  const summary = summarizeProvenance([...jobs, ...courses]);
  return {
    jobsCount: jobs.length,
    coursesCount: courses.length,
    totalListings: summary.total,
    zeroFeeCount: summary.zeroFeeCount,
    zeroFeePercent: summary.zeroFeePercent,
    latestVerifiedAt: summary.latestVerifiedAt,
    bySource: summary.bySource,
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

export interface SentInvite {
  id: number;
  veteranId: string;
  veteranName: string;
  jobId: string;
  jobTitle: string;
  employer: string;
  status: string;
  createdAt: string;
  interviewMode: InterviewMode | null;
  proposedWindow: string | null;
}

/** The interview invites one employer account has sent, newest first. Never includes another employer's invites. */
export function listInvitesSentBy(actorId: string): SentInvite[] {
  return all<{
    id: number;
    veteran_id: string;
    display_name: string;
    job_id: string;
    title: string;
    employer: string;
    status: string;
    created_at: string;
    interview_mode: InterviewMode | null;
    proposed_window: string | null;
  }>(
    `SELECT a.id, a.veteran_id, p.display_name, a.job_id, j.title, j.employer, a.status, a.created_at, a.interview_mode, a.proposed_window
     FROM applications a
     JOIN veteran_profiles p ON p.id = a.veteran_id
     JOIN jobs j ON j.id = a.job_id
     WHERE a.kind = 'EMPLOYER_INVITE' AND a.actor_id = ?
     ORDER BY a.id DESC`,
    actorId,
  ).map((r) => ({
    id: Number(r.id),
    veteranId: r.veteran_id,
    veteranName: r.display_name,
    jobId: r.job_id,
    jobTitle: r.title,
    employer: r.employer,
    status: r.status,
    createdAt: r.created_at,
    interviewMode: r.interview_mode,
    proposedWindow: r.proposed_window,
  }));
}

// ---------- notifications ----------

export function getJob(id: string): Job | undefined {
  const row = get<JobRow>("SELECT * FROM jobs WHERE id = ?", id);
  return row ? toJob(row) : undefined;
}

interface NotificationRow {
  id: number;
  kind: AppNotification["kind"];
  title: string;
  body: string;
  href: string;
  created_at: string;
  read_at: string | null;
}

/** Idempotent per (veteran, kind, refKey): returns true only when a new alert was created. */
export function createNotification(
  veteranId: string,
  n: { kind: AppNotification["kind"]; title: string; body: string; href: string; refKey: string },
): boolean {
  return (
    run(
      "INSERT OR IGNORE INTO notifications (veteran_id, kind, title, body, href, ref_key, created_at) VALUES (?,?,?,?,?,?,?)",
      veteranId,
      n.kind,
      n.title,
      n.body,
      n.href,
      n.refKey,
      new Date().toISOString(),
    ).changes > 0
  );
}

/** A veteran's own alerts, newest first. */
export function listNotifications(veteranId: string, limit = 50): AppNotification[] {
  return all<NotificationRow>(
    "SELECT id, kind, title, body, href, created_at, read_at FROM notifications WHERE veteran_id = ? ORDER BY id DESC LIMIT ?",
    veteranId,
    limit,
  ).map((r) => ({
    id: Number(r.id),
    kind: r.kind,
    title: r.title,
    body: r.body,
    href: r.href,
    createdAt: r.created_at,
    read: r.read_at !== null,
  }));
}

export function countUnreadNotifications(veteranId: string): number {
  return count("SELECT COUNT(*) AS n FROM notifications WHERE veteran_id = ? AND read_at IS NULL", veteranId);
}

/** Marks one alert (by id) or all of a veteran's alerts as read. Never touches another veteran's rows. */
export function markNotificationsRead(veteranId: string, id?: number): void {
  const now = new Date().toISOString();
  if (id === undefined) {
    run("UPDATE notifications SET read_at = ? WHERE veteran_id = ? AND read_at IS NULL", now, veteranId);
  } else {
    run("UPDATE notifications SET read_at = ? WHERE id = ? AND veteran_id = ? AND read_at IS NULL", now, id, veteranId);
  }
}
