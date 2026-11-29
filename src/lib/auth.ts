import crypto from "node:crypto";
import type { DemoRole } from "./http";
import { getDb } from "./db";

export const SESSION_COOKIE = "sm_session";
const SESSION_DAYS = 7;

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
}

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

export function findUserByEmail(email: string): (SessionUser & { passwordHash: string }) | undefined {
  const row = getDb()
    .prepare("SELECT id, name, email, role, password_hash FROM users WHERE lower(email) = lower(?)")
    .get(email.trim()) as { id: string; name: string; email: string; role: DemoRole; password_hash: string } | undefined;
  return row ? { id: row.id, name: row.name, email: row.email, role: row.role, passwordHash: row.password_hash } : undefined;
}

export function createUser(input: { name: string; email: string; password: string; role: DemoRole }): SessionUser {
  const id = `user-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  getDb()
    .prepare("INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, input.name.trim(), input.email.trim().toLowerCase(), hashPassword(input.password), input.role, now);
  return { id, name: input.name.trim(), email: input.email.trim().toLowerCase(), role: input.role };
}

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
      const raw = rest.join("=");
      try {
        return decodeURIComponent(raw);
      } catch {
        return undefined; // a malformed escape must read as "no cookie", never throw
      }
    }
  }
  return undefined;
}

export function getSessionUser(request: Request): SessionUser | null {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token) as (SessionUser & { expires_at: string }) | undefined;
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    deleteSession(token);
    return null;
  }
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

export function deleteSession(token: string): void {
  getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function sessionCookieHeader(token: string, maxAgeSeconds = SESSION_DAYS * 86_400): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}
