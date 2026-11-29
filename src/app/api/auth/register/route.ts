import { createSession, createUser, findUserByEmail, sessionCookieHeader } from "@/lib/auth";
import { fail, readJson, type DemoRole } from "@/lib/http";
import { asObject } from "@/lib/validate";

export async function POST(request: Request): Promise<Response> {
  const body = asObject(await readJson(request));
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const role: DemoRole =
    body?.role === "veteran" || body?.role === "employer" || body?.role === "family" ? body.role : "veteran";

  if (name.length < 2 || name.length > 60) return fail(400, "Name must be 2 to 60 characters.");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail(400, "Enter a valid email address.");
  if (password.length < 6 || password.length > 128) return fail(400, "Password must be 6 to 128 characters.");
  if (findUserByEmail(email)) return fail(409, "An account with this email already exists.");

  const user = createUser({ name, email, password, role });
  const session = createSession(user.id);
  return Response.json(
    { user },
    {
      status: 201,
      headers: { "Set-Cookie": sessionCookieHeader(session.token) },
    },
  );
}
