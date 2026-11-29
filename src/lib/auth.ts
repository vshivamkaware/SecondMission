import crypto from "node:crypto";
import type { DemoRole, Verification } from "../types/domain";
import { getDb } from "./db";
import { createVeteranProfile } from "./repo";

export const SESSION_COOKIE = "sm_session";
const SESSION_DAYS = 7;

/**
 * The signed-in account. `profileId` is the veteran profile the account works on:
 * a veteran's own profile, the veteran a family member follows, and null for employers.
 */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
  profileId: string | null;
  /** Employer accounts: the company whose roles and applications the account manages. */
  company: string | null;
  /** Employer, provider and organisation accounts start PENDING until an admin verifies them. */
  verification: Verification;
}

export { MAX_PASSWORD, MIN_PASSWORD } from "./password-policy";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expected, "hex");
  return actual.length === expectedBuf.length && crypto.timingSafeEqual(actual, expectedBuf);
}

/** Verified against when an email is unknown, so a miss costs the same time as a wrong password. */
const DUMMY_HASH = hashPassword("not-a-real-password");
export function verifyAgainstDummy(password: string): void {
  verifyPassword(password, DUMMY_HASH);
}

// ---------- login throttling ----------

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;
const failures = new Map<string, number[]>();

/** Seconds until another attempt is allowed, or 0 when the account is not locked. */
export function loginLockSeconds(email: string, now = Date.now()): number {
  const recent = (failures.get(email.toLowerCase()) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length < MAX_FAILURES) return 0;
  return Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000));
}

export function recordLoginFailure(email: string, now = Date.now()): void {
  const key = email.toLowerCase();
  const recent = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  failures.set(key, recent);
}

export function clearLoginFailures(email: string): void {
  failures.delete(email.toLowerCase());
}

// ---------- accounts ----------

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
  password_hash: string;
  profile_id: string | null;
  company: string | null;
  verification: Verification;
}

export function findUserByEmail(email: string): (SessionUser & { passwordHash: string }) | undefined {
  const row = getDb()
    .prepare("SELECT id, name, email, role, password_hash, profile_id, company, verification FROM users WHERE lower(email) = lower(?)")
    .get(email.trim()) as UserRow | undefined;
  return row
    ? { id: row.id, name: row.name, email: row.email, role: row.role, profileId: row.profile_id, company: row.company, verification: row.verification, passwordHash: row.password_hash }
    : undefined;
}

/** The veteran account a family member asks to follow; undefined when no veteran has that email. */
export function findVeteranProfileByEmail(email: string): string | undefined {
  const row = getDb()
    .prepare("SELECT profile_id FROM users WHERE lower(email) = lower(?) AND role = 'veteran'")
    .get(email.trim()) as { profile_id: string | null } | undefined;
  return row?.profile_id ?? undefined;
}

export class DuplicateEmailError extends Error {}

/** Account types that belong to an organisation and so carry a company name. */
export const hasCompany = (role: DemoRole): boolean => role === "employer" || role === "provider" || role === "organization";

/** True for the account types that must be verified before they can publish anything to veterans. */
export const needsVerification = hasCompany;

/**
 * Creates the account and, for a veteran, their own empty profile and family checklist, atomically.
 * A family account must pass the profile id of the veteran it follows; employers own no profile.
 */
export function createAccount(input: {
  name: string;
  email: string;
  password: string;
  role: DemoRole;
  followProfileId?: string;
  /** Required for an employer, provider or organisation account. */
  company?: string;
  verification?: Verification;
}): SessionUser {
  const db = getDb();
  const id = `user-${crypto.randomUUID()}`;
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password);
  db.exec("BEGIN");
  try {
    if (db.prepare("SELECT 1 FROM users WHERE lower(email) = ?").get(email)) throw new DuplicateEmailError();
    const profileId =
      input.role === "veteran" ? createVeteranProfile(name) : input.role === "family" ? (input.followProfileId ?? null) : null;
    db.prepare("INSERT INTO users (id, name, email, password_hash, role, created_at, profile_id, company, verification) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      id,
      name,
      email,
      passwordHash,
      input.role,
      new Date().toISOString(),
      profileId,
      hasCompany(input.role) ? (input.company?.trim() ?? null) : null,
      input.verification ?? "VERIFIED",
    );
    db.exec("COMMIT");
    return {
      id,
      name,
      email,
      role: input.role,
      profileId,
      company: hasCompany(input.role) ? (input.company?.trim() ?? null) : null,
      verification: input.verification ?? "VERIFIED",
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

// ---------- sessions ----------

export function createSession(userId: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  // Opportunistic cleanup so expired sessions do not pile up.
  getDb().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now.toISOString());
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86_400_000).toISOString();
  getDb()
    .prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .run(token, userId, now.toISOString(), expiresAt);
  return { token, expiresAt };
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return undefined; // a malformed escape must read as "no cookie", never throw
      }
    }
  }
  return undefined;
}

export function getSessionUserByToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.profile_id, u.company, u.verification, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token) as (Omit<UserRow, "password_hash"> & { expires_at: string }) | undefined;
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    deleteSession(token);
    return null;
  }
  let profileId = row.profile_id;
  if (row.role === "veteran" && !profileId) {
    // A veteran account created before profiles were per-user gets its own profile on first use.
    profileId = createVeteranProfile(row.name);
    db.prepare("UPDATE users SET profile_id = ? WHERE id = ?").run(profileId, row.id);
  }
  return { id: row.id, name: row.name, email: row.email, role: row.role, profileId, company: row.company, verification: row.verification };
}

export function getSessionUser(request: Request): SessionUser | null {
  return getSessionUserByToken(readCookie(request, SESSION_COOKIE));
}

export function deleteSession(token: string): void {
  getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function sessionCookieHeader(token: string, maxAgeSeconds = SESSION_DAYS * 86_400): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

// ---------- account management ----------

export interface Account {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
  company: string | null;
  profileId: string | null;
  verification: Verification;
  createdAt: string;
}

export function getAccount(userId: string): Account | undefined {
  const row = getDb()
    .prepare("SELECT id, name, email, role, company, profile_id, verification, created_at FROM users WHERE id = ?")
    .get(userId) as { id: string; name: string; email: string; role: DemoRole; company: string | null; profile_id: string | null; verification: Verification; created_at: string } | undefined;
  return row
    ? { id: row.id, name: row.name, email: row.email, role: row.role, company: row.company, profileId: row.profile_id, verification: row.verification, createdAt: row.created_at }
    : undefined;
}

export function setVerification(userId: string, verification: Verification): boolean {
  return Number(getDb().prepare("UPDATE users SET verification = ? WHERE id = ?").run(verification, userId).changes) > 0;
}

export function updateAccountName(userId: string, name: string): void {
  getDb().prepare("UPDATE users SET name = ? WHERE id = ?").run(name.trim(), userId);
}

/** True when the password is right for this account. Uses the same cost as sign-in, and a dummy check if the user is gone. */
export function checkPassword(userId: string, password: string): boolean {
  const row = getDb().prepare("SELECT password_hash FROM users WHERE id = ?").get(userId) as { password_hash: string } | undefined;
  if (!row) {
    verifyAgainstDummy(password);
    return false;
  }
  return verifyPassword(password, row.password_hash);
}

export function setPassword(userId: string, newPassword: string): void {
  getDb().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(newPassword), userId);
}

/** Ends every session of the account. Pass keepToken to keep the one in use (after a password change). */
export function deleteSessionsFor(userId: string, keepToken?: string): number {
  const result = keepToken
    ? getDb().prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?").run(userId, keepToken)
    : getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  return Number(result.changes);
}

/**
 * Permanently deletes an account and what it owns, atomically. A veteran's profile, checklist, applications, mentor
 * requests, notifications and activity go with it (family accounts that followed them are kept, unlinked). An employer's
 * posted roles are closed, not deleted, so applicants' history stays consistent.
 */
export function deleteAccount(userId: string): void {
  const db = getDb();
  const account = getAccount(userId);
  if (!account) return;
  db.exec("BEGIN");
  try {
    if (account.role === "veteran" && account.profileId) {
      const pid = account.profileId;
      db.prepare("UPDATE users SET profile_id = NULL WHERE profile_id = ? AND id != ?").run(pid, userId);
      for (const table of ["notifications", "family_tasks", "applications", "mentorship_requests"]) {
        db.prepare(`DELETE FROM ${table} WHERE veteran_id = ?`).run(pid);
      }
      db.prepare("DELETE FROM impact_events WHERE veteran_id = ?").run(pid);
      db.prepare("UPDATE users SET profile_id = NULL WHERE id = ?").run(userId);
      db.prepare("DELETE FROM veteran_profiles WHERE id = ?").run(pid);
    }
    if (account.role === "employer") {
      db.prepare("UPDATE jobs SET closed = 1 WHERE owner_user_id = ?").run(userId);
    }
    db.prepare("DELETE FROM blocked_employers WHERE employer_user_id = ?").run(userId);
    db.prepare("DELETE FROM reports WHERE reporter_user_id = ? OR target_user_id = ?").run(userId, userId);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM users WHERE id = ?").run(userId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
