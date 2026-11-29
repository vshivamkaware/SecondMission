import { createSession, findUserByEmail, sessionCookieHeader, verifyPassword } from "@/lib/auth";
import { fail, readJson } from "@/lib/http";
import { asObject } from "@/lib/validate";

export async function POST(request: Request): Promise<Response> {
  const body = asObject(await readJson(request));
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return fail(400, "Email and password are required.");
  }
  if (email.length > 254 || password.length > 128) return fail(401, "Invalid email or password.");

  const user = findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return fail(401, "Invalid email or password.");
  }

  const session = createSession(user.id);
  return Response.json(
    { user: { id: user.id, name: user.name, email: user.email, role: user.role } },
    {
      status: 200,
      headers: { "Set-Cookie": sessionCookieHeader(session.token) },
    },
  );
}
