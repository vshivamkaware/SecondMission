import crypto from "node:crypto";
import type { DemoRole } from "../types/domain";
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
}

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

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
}

export function findUserByEmail(email: string): (SessionUser & { passwordHash: string }) | undefined {
  const row = getDb()
    .prepare("SELECT id, name, email, role, password_hash, profile_id, company FROM users WHERE lower(email) = lower(?)")
    .get(email.trim()) as UserRow | undefined;
  return row
    ? { id: row.id, name: row.name, email: row.email, role: row.role, profileId: row.profile_id, company: row.company, passwordHash: row.password_hash }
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
  /** Required for an employer account. */
  company?: string;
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
    db.prepare("INSERT INTO users (id, name, email, password_hash, role, created_at, profile_id, company) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
      id,
      name,
      email,
      passwordHash,
      input.role,
      new Date().toISOString(),
      profileId,
      input.role === "employer" ? (input.company?.trim() ?? null) : null,
    );
    db.exec("COMMIT");
    return { id, name, email, role: input.role, profileId, company: input.role === "employer" ? (input.company?.trim() ?? null) : null };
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
      `SELECT u.id, u.name, u.email, u.role, u.profile_id, u.company, s.expires_at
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
  return { id: row.id, name: row.name, email: row.email, role: row.role, profileId, company: row.company };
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
