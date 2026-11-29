import {
  checkPassword,
  clearLoginFailures,
  deleteAccount,
  getAccount,
  loginLockSeconds,
  recordLoginFailure,
  sessionCookieHeader,
  updateAccountName,
} from "@/lib/auth";
import { authorize, fail, ok, readJson } from "@/lib/http";
import { getProfile } from "@/lib/repo";
import { asObject } from "@/lib/validate";

export const dynamic = "force-dynamic";

const ANY = ["veteran", "employer", "family"] as const;

/** The signed-in account: identity, company (employers), and for a family account the veteran it follows. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorize(request, ANY);
  if (actor instanceof Response) return actor;
  const account = getAccount(actor.userId);
  if (!account) return fail(404, "Account not found.");
  const followed = account.role === "family" && account.profileId ? getProfile(account.profileId) : undefined;
  return ok({ account, ...(followed ? { following: { displayName: followed.displayName } } : {}) });
}

/** Updates the account holder's display name. Email, account type and company are fixed after registration. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorize(request, ANY);
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 60) return fail(400, "Name must be 2 to 60 characters.");
  updateAccountName(actor.userId, name);
  return ok({ account: getAccount(actor.userId) });
}

/**
 * Permanently deletes the account and the data it owns. Needs the current password and the exact confirmation text
 * `DELETE`. Wrong passwords count towards the same sign-in lockout.
 */
export async function DELETE(request: Request): Promise<Response> {
  const actor = authorize(request, ANY);
  if (actor instanceof Response) return actor;
  const account = getAccount(actor.userId);
  if (!account) return fail(404, "Account not found.");
  const body = asObject(await readJson(request));
  const password = typeof body?.password === "string" ? body.password : "";
  if (body?.confirm !== "DELETE") return fail(400, "Type DELETE to confirm.");

  const wait = loginLockSeconds(account.email);
  if (wait > 0) return fail(429, `Too many failed attempts. Try again in ${Math.ceil(wait / 60)} minute(s).`);
  if (!password || password.length > 128 || !checkPassword(actor.userId, password)) {
    recordLoginFailure(account.email);
    return fail(401, "Password is incorrect.");
  }
  clearLoginFailures(account.email);
  deleteAccount(actor.userId);
  return Response.json({ ok: true, deleted: true }, { status: 200, headers: { "Set-Cookie": sessionCookieHeader("", 0) } });
}
