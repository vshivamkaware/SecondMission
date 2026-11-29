import {
  clearLoginFailures,
  createSession,
  findUserByEmail,
  loginLockSeconds,
  recordLoginFailure,
  sessionCookieHeader,
  verifyAgainstDummy,
  verifyPassword,
} from "@/lib/auth";
import { fail, readJson } from "@/lib/http";
import { asObject } from "@/lib/validate";

export async function POST(request: Request): Promise<Response> {
  const body = asObject(await readJson(request));
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) return fail(400, "Email and password are required.");
  if (email.length > 254 || password.length > 128) return fail(401, "Invalid email or password.");

  const wait = loginLockSeconds(email);
  if (wait > 0) {
    return Response.json(
      { error: `Too many failed attempts. Try again in ${Math.ceil(wait / 60)} minute(s).` },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }

  const user = findUserByEmail(email);
  const valid = user ? verifyPassword(password, user.passwordHash) : (verifyAgainstDummy(password), false);
  if (!user || !valid) {
    recordLoginFailure(email);
    return fail(401, "Invalid email or password.");
  }

  clearLoginFailures(email);
  const session = createSession(user.id);
  const { passwordHash: _hash, ...safe } = user;
  void _hash;
  return Response.json({ user: safe }, { status: 200, headers: { "Set-Cookie": sessionCookieHeader(session.token) } });
}
