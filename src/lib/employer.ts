import crypto from "node:crypto";
import type { CadreLevel, Job, ServiceBranch } from "../types/domain";
import { all, count, get, run } from "./db";
import { scoreJob } from "./matcher";
import { canEmployerMove, type ApplicationStatus, type EmployerMove, veteranMessage } from "./pipeline";
import { createNotification, getJob, getProfile, toJob, type JobRow } from "./repo";
import type { RoleInput } from "./validate";
import { heldSkills } from "./translator";

/**
 * Everything an employer account works with. An employer account belongs to a company; its roles are the jobs
 * whose employer name matches that company, and it only ever sees applications to those roles.
 */

export function getCompany(userId: string): string | null {
  return get<{ company: string | null }>("SELECT company FROM users WHERE id = ?", userId)?.company ?? null;
}

const SAME_COMPANY = "lower(employer) = lower(?)";

// ---------- roles ----------

export interface ManagedRole {
  job: Job;
  applicants: number;
  newApplicants: number;
  invitesSent: number;
}

/** The company's roles, open ones first, with how many people applied to each. */
export function listManagedRoles(company: string): ManagedRole[] {
  const rows = all<JobRow>(`SELECT * FROM jobs WHERE ${SAME_COMPANY} ORDER BY closed, id`, company);
  return rows.map((row) => ({
    job: toJob(row),
    applicants: count("SELECT COUNT(*) AS n FROM applications WHERE job_id = ? AND kind = 'APPLICATION'", row.id),
    newApplicants: count("SELECT COUNT(*) AS n FROM applications WHERE job_id = ? AND kind = 'APPLICATION' AND status = 'SUBMITTED'", row.id),
    invitesSent: count("SELECT COUNT(*) AS n FROM applications WHERE job_id = ? AND kind = 'EMPLOYER_INVITE'", row.id),
  }));
}

/** The job, only if it belongs to this company (open or closed). */
export function getManagedJob(company: string, jobId: string): Job | undefined {
  const row = get<JobRow>(`SELECT * FROM jobs WHERE id = ? AND ${SAME_COMPANY}`, jobId, company);
  return row ? toJob(row) : undefined;
}

/**
 * Posts a new role for the company. It is clearly labelled as employer-posted: not verified by SecondMission and
 * zero-fee status unverified, so a veteran never mistakes it for curated, verified data.
 */
export function createRole(userId: string, company: string, input: RoleInput): Job {
  const slug = company.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "employer";
  const id = `job-${slug}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
  run(
    `INSERT INTO jobs (id, title, employer, location, sector, family_id, required_skills, salary_range_lpa, verified,
       source_type, last_verified_at, zero_fee_verified, closed, owner_user_id, role_track, inclusion_tags)
     VALUES (?,?,?,?,?,?,?,?,0,'partner_feed',?,0,0,?,?,?)`,
    id,
    input.title,
    company,
    input.location,
    input.sector,
    input.familyId,
    JSON.stringify(input.requiredSkills),
    input.salaryRangeLpa,
    new Date().toISOString().slice(0, 10),
    userId,
    input.roleTrack,
    JSON.stringify(input.inclusionTags),
  );
  return getJob(id) as Job;
}

export function setRoleClosed(company: string, jobId: string, closed: boolean): boolean {
  return run(`UPDATE jobs SET closed = ? WHERE id = ? AND ${SAME_COMPANY}`, closed ? 1 : 0, jobId, company).changes > 0;
}

// ---------- applicants ----------

export interface Applicant {
  applicationId: number;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt: string;
  job: { id: string; title: string };
  scorePercent: number;
  matchedSkills: string[];
  missingSkills: string[];
  profile: {
    id: string;
    displayName: string;
    civilianTitle: string;
    summary: string;
    branch: ServiceBranch;
    cadre: CadreLevel;
    yearsOfService: number;
    competencies: string[];
    bullets: string[];
  };
}

interface ApplicantRow {
  id: number;
  status: ApplicationStatus;
  created_at: string;
  updated_at: string;
  veteran_id: string;
  job_id: string;
}

function toApplicant(row: ApplicantRow, job: Job): Applicant | undefined {
  const profile = getProfile(row.veteran_id);
  if (!profile) return undefined;
  // Same evidence rule the veteran's own match view uses, so both sides see the same percentage.
  const held = heldSkills({ ...profile, evidenceText: [profile.summary, ...profile.bullets].join("\n") });
  const match = scoreJob(job, held);
  return {
    applicationId: Number(row.id),
    status: row.status,
    appliedAt: row.created_at,
    updatedAt: row.updated_at,
    job: { id: job.id, title: job.title },
    scorePercent: match.scorePercent,
    matchedSkills: match.matchedSkills,
    missingSkills: match.missingSkills,
    profile: {
      id: profile.id,
      displayName: profile.displayName,
      civilianTitle: profile.civilianTitle,
      summary: profile.summary,
      branch: profile.branch,
      cadre: profile.cadre,
      yearsOfService: profile.yearsOfService,
      competencies: profile.competencies,
      bullets: profile.bullets,
    },
  };
}

/** Applications to this company's roles, newest first. Only the veteran's own application opens their profile. */
export function listApplicants(company: string): Applicant[] {
  const rows = all<ApplicantRow>(
    `SELECT a.id, a.status, a.created_at, a.updated_at, a.veteran_id, a.job_id
     FROM applications a JOIN jobs j ON j.id = a.job_id
     WHERE a.kind = 'APPLICATION' AND lower(j.employer) = lower(?)
     ORDER BY a.id DESC`,
    company,
  );
  const jobs = new Map<string, Job>();
  const out: Applicant[] = [];
  for (const row of rows) {
    let job = jobs.get(row.job_id);
    if (!job) {
      job = getJob(row.job_id);
      if (job) jobs.set(row.job_id, job);
    }
    const applicant = job ? toApplicant(row, job) : undefined;
    if (applicant) out.push(applicant);
  }
  return out;
}

export type MoveResult = { ok: true; applicant: Applicant } | { ok: false; status: number; error: string };

/** Moves an application one step along the pipeline, validated on the server, and tells the veteran. */
export function moveApplication(company: string, applicationId: number, to: EmployerMove): MoveResult {
  const row = get<ApplicantRow>(
    `SELECT a.id, a.status, a.created_at, a.updated_at, a.veteran_id, a.job_id
     FROM applications a JOIN jobs j ON j.id = a.job_id
     WHERE a.id = ? AND a.kind = 'APPLICATION' AND lower(j.employer) = lower(?)`,
    applicationId,
    company,
  );
  if (!row) return { ok: false, status: 404, error: "Application not found for your company." };
  if (!canEmployerMove(row.status, to)) {
    return { ok: false, status: 409, error: `An application that is ${row.status.toLowerCase()} cannot move to ${to.toLowerCase()}.` };
  }
  const now = new Date().toISOString();
  run("UPDATE applications SET status = ?, updated_at = ? WHERE id = ?", to, now, applicationId);

  const job = getJob(row.job_id) as Job;
  const message = veteranMessage(to, job.title, job.employer);
  createNotification(row.veteran_id, {
    kind: "APPLICATION_UPDATE",
    title: message.title,
    body: message.body,
    href: "/jobs",
    refKey: `${applicationId}:${to}`,
  });
  const updated = toApplicant({ ...row, status: to, updated_at: now }, job);
  return updated ? { ok: true, applicant: updated } : { ok: false, status: 404, error: "Applicant profile is missing." };
}

// ---------- dashboard ----------

export interface ActivityEvent {
  at: string;
  text: string;
  tone: "new" | "good" | "neutral";
}

export interface EmployerDashboard {
  company: string;
  roles: { open: number; closed: number };
  applications: { total: number; newCount: number; shortlisted: number; interview: number; declined: number; placed: number };
  invites: { sent: number; awaiting: number; accepted: number; declined: number };
  consentedProfiles: number;
  /** Applications received, shortlisted or beyond, at interview or beyond, placed. */
  funnel: { label: string; value: number }[];
  topApplicants: Applicant[];
  activity: ActivityEvent[];
}

export function buildDashboard(userId: string, company: string): EmployerDashboard {
  const roles = listManagedRoles(company);
  const applicants = listApplicants(company);
  const by = (...statuses: ApplicationStatus[]): number => applicants.filter((a) => statuses.includes(a.status)).length;

  const invites = all<{ id: number; status: string; created_at: string; updated_at: string; display_name: string; title: string }>(
    `SELECT a.id, a.status, a.created_at, a.updated_at, p.display_name, j.title
     FROM applications a
     JOIN veteran_profiles p ON p.id = a.veteran_id
     JOIN jobs j ON j.id = a.job_id
     WHERE a.kind = 'EMPLOYER_INVITE' AND a.actor_id = ?
     ORDER BY a.id DESC`,
    userId,
  );

  const activity: ActivityEvent[] = [];
  for (const a of applicants) {
    activity.push({ at: a.appliedAt, text: `${a.profile.displayName} applied for ${a.job.title}`, tone: "new" });
    if (a.status === "PLACED") activity.push({ at: a.updatedAt, text: `${a.profile.displayName} reported a placement for ${a.job.title}`, tone: "good" });
  }
  for (const i of invites) {
    activity.push({ at: i.created_at, text: `You invited ${i.display_name} to interview for ${i.title}`, tone: "neutral" });
    if (i.status === "ACCEPTED") activity.push({ at: i.updated_at, text: `${i.display_name} accepted your invite for ${i.title}`, tone: "good" });
    if (i.status === "DECLINED") activity.push({ at: i.updated_at, text: `${i.display_name} declined your invite for ${i.title}`, tone: "neutral" });
  }
  activity.sort((x, y) => y.at.localeCompare(x.at));

  const placedOrBeyond = by("PLACED");
  const interviewOrBeyond = by("INTERVIEW", "PLACED");
  const shortlistedOrBeyond = by("SHORTLISTED", "INTERVIEW", "PLACED");

  return {
    company,
    roles: { open: roles.filter((r) => !r.job.closed).length, closed: roles.filter((r) => r.job.closed).length },
    applications: {
      total: applicants.length,
      newCount: by("SUBMITTED"),
      shortlisted: by("SHORTLISTED"),
      interview: by("INTERVIEW"),
      declined: by("DECLINED"),
      placed: placedOrBeyond,
    },
    invites: {
      sent: invites.length,
      awaiting: invites.filter((i) => i.status === "SUBMITTED").length,
      accepted: invites.filter((i) => i.status === "ACCEPTED").length,
      declined: invites.filter((i) => i.status === "DECLINED").length,
    },
    consentedProfiles: count("SELECT COUNT(*) AS n FROM veteran_profiles WHERE status = 'PUBLISHED' AND consent_given = 1"),
    funnel: [
      { label: "Applications received", value: applicants.length },
      { label: "Shortlisted or beyond", value: shortlistedOrBeyond },
      { label: "At interview or beyond", value: interviewOrBeyond },
      { label: "Placed", value: placedOrBeyond },
    ],
    topApplicants: applicants.filter((a) => a.status === "SUBMITTED").sort((x, y) => y.scorePercent - x.scorePercent).slice(0, 3),
    activity: activity.slice(0, 8),
  };
}
