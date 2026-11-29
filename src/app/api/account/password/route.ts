import {
  checkPassword,
  clearLoginFailures,
  deleteSessionsFor,
  getAccount,
  loginLockSeconds,
  MAX_PASSWORD,
  MIN_PASSWORD,
  readCookie,
  recordLoginFailure,
  SESSION_COOKIE,
  setPassword,
} from "@/lib/auth";
import { authorize, fail, ok, readJson } from "@/lib/http";
import { asObject } from "@/lib/validate";

/**
 * Changes the password. Needs the current password. Every other session of the account is signed out, so a stolen
 * session stops working; the one in use stays. Wrong current passwords count towards the sign-in lockout.
 */
export async function POST(request: Request): Promise<Response> {
  const actor = authorize(request, ["veteran", "employer", "family"]);
  if (actor instanceof Response) return actor;
  const account = getAccount(actor.userId);
  if (!account) return fail(404, "Account not found.");
  const body = asObject(await readJson(request));
  const current = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const next = typeof body?.newPassword === "string" ? body.newPassword : "";

  if (next.length < MIN_PASSWORD || next.length > MAX_PASSWORD) return fail(400, `New password must be ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`);
  if (next === current) return fail(400, "Choose a new password that differs from the current one.");

  const wait = loginLockSeconds(account.email);
  if (wait > 0) return fail(429, `Too many failed attempts. Try again in ${Math.ceil(wait / 60)} minute(s).`);
  if (!current || current.length > MAX_PASSWORD || !checkPassword(actor.userId, current)) {
    recordLoginFailure(account.email);
    return fail(401, "Current password is incorrect.");
  }
  clearLoginFailures(account.email);
  setPassword(actor.userId, next);
  const signedOut = deleteSessionsFor(actor.userId, readCookie(request, SESSION_COOKIE));
  return ok({ ok: true, otherSessionsSignedOut: signedOut });
}
