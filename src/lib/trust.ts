import type { DemoRole, Verification } from "../types/domain";
import { getDb } from "./db";
import { setVerification } from "./auth";

/**
 * Trust and safety: who may publish to veterans, and how a veteran keeps unwanted contact out.
 * Veterans can pause invites, block an employer, or report one. Repeated reports from different veterans suspend
 * the account until an admin reviews it.
 */

/** Distinct veterans who must report an account before it is suspended automatically. */
export const AUTO_SUSPEND_REPORTS = 3;

export function isAcceptingInvites(veteranId: string): boolean {
  const row = getDb().prepare("SELECT invites_open FROM veteran_profiles WHERE id = ?").get(veteranId) as { invites_open: number } | undefined;
  return row ? row.invites_open === 1 : false;
}

export function setInvitesOpen(veteranId: string, open: boolean): void {
  getDb().prepare("UPDATE veteran_profiles SET invites_open = ? WHERE id = ?").run(open ? 1 : 0, veteranId);
}

export function isBlocked(veteranId: string, employerUserId: string): boolean {
  return Boolean(getDb().prepare("SELECT 1 FROM blocked_employers WHERE veteran_id = ? AND employer_user_id = ?").get(veteranId, employerUserId));
}

export interface BlockedEmployer {
  employerId: string;
  company: string;
}

export function listBlockedEmployers(veteranId: string): BlockedEmployer[] {
  return (
    getDb()
      .prepare(
        `SELECT b.employer_user_id AS id, COALESCE(u.company, u.name, 'Employer') AS company
         FROM blocked_employers b LEFT JOIN users u ON u.id = b.employer_user_id
         WHERE b.veteran_id = ? ORDER BY b.created_at DESC`,
      )
      .all(veteranId) as { id: string; company: string }[]
  ).map((r) => ({ employerId: r.id, company: r.company }));
}

export function unblockEmployer(veteranId: string, employerUserId: string): boolean {
  return Number(getDb().prepare("DELETE FROM blocked_employers WHERE veteran_id = ? AND employer_user_id = ?").run(veteranId, employerUserId).changes) > 0;
}

export type BlockResult = { ok: true; reportedCount: number; suspended: boolean } | { ok: false; status: number; error: string };

/**
 * The veteran blocks the employer behind one of their invites and can also report it. The employer is found from the
 * invite, so a veteran can only act on someone who really contacted them.
 */
export function blockInviteSender(veteranId: string, veteranUserId: string, applicationId: number, report: boolean, reason: string): BlockResult {
  const db = getDb();
  const row = db
    .prepare("SELECT actor_id FROM applications WHERE id = ? AND veteran_id = ? AND kind = 'EMPLOYER_INVITE'")
    .get(applicationId, veteranId) as { actor_id: string } | undefined;
  if (!row || !row.actor_id) return { ok: false, status: 404, error: "Invite not found." };

  db.prepare("INSERT OR IGNORE INTO blocked_employers (veteran_id, employer_user_id, created_at) VALUES (?, ?, ?)").run(veteranId, row.actor_id, new Date().toISOString());
  let reportedCount = 0;
  let suspended = false;
  if (report) {
    db.prepare("INSERT OR IGNORE INTO reports (reporter_user_id, target_user_id, reason, created_at) VALUES (?, ?, ?, ?)").run(veteranUserId, row.actor_id, reason.slice(0, 300), new Date().toISOString());
    reportedCount = countReportsAgainst(row.actor_id);
    if (reportedCount >= AUTO_SUSPEND_REPORTS) suspended = setVerification(row.actor_id, "REJECTED");
  }
  return { ok: true, reportedCount, suspended };
}

export function countReportsAgainst(userId: string): number {
  return (getDb().prepare("SELECT COUNT(DISTINCT reporter_user_id) AS n FROM reports WHERE target_user_id = ?").get(userId) as { n: number }).n;
}

export interface ReviewAccount {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
  company: string | null;
  verification: Verification;
  createdAt: string;
  reports: number;
}

/** Accounts an admin should look at: new organisation accounts waiting for approval, and any that have been reported. */
export function listAccountsForReview(): { pending: ReviewAccount[]; reported: ReviewAccount[] } {
  const rows = getDb()
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.company, u.verification, u.created_at,
              (SELECT COUNT(DISTINCT reporter_user_id) FROM reports r WHERE r.target_user_id = u.id) AS reports
       FROM users u
       WHERE u.role IN ('employer','provider','organization') AND (u.verification = 'PENDING' OR EXISTS (SELECT 1 FROM reports r WHERE r.target_user_id = u.id))
       ORDER BY u.created_at DESC`,
    )
    .all() as { id: string; name: string; email: string; role: DemoRole; company: string | null; verification: Verification; created_at: string; reports: number }[];
  const all = rows.map((r) => ({ id: r.id, name: r.name, email: r.email, role: r.role, company: r.company, verification: r.verification, createdAt: r.created_at, reports: Number(r.reports) }));
  return { pending: all.filter((a) => a.verification === "PENDING"), reported: all.filter((a) => a.reports > 0) };
}
