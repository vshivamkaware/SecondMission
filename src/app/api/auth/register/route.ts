import {
  createAccount,
  createSession,
  DuplicateEmailError,
  findVeteranProfileByEmail,
  MAX_PASSWORD,
  MIN_PASSWORD,
  sessionCookieHeader,
} from "@/lib/auth";
import { fail, readJson, type DemoRole } from "@/lib/http";
import { asObject } from "@/lib/validate";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Creates an account and signs it in. A veteran gets a private, empty profile and checklist.
 * A family member must name the veteran they follow by that veteran's account email; they then see only
 * what that veteran chooses to share. Employers own no profile.
 */
export async function POST(request: Request): Promise<Response> {
  const body = asObject(await readJson(request));
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const role: DemoRole = body?.role === "employer" || body?.role === "family" ? body.role : "veteran";
  const veteranEmail = typeof body?.veteranEmail === "string" ? body.veteranEmail.trim().toLowerCase() : "";
  const company = typeof body?.company === "string" ? body.company.trim().replace(/\s+/g, " ") : "";

  if (name.length < 2 || name.length > 60) return fail(400, "Name must be 2 to 60 characters.");
  if (email.length > 254 || !EMAIL.test(email)) return fail(400, "Enter a valid email address.");
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    return fail(400, `Password must be ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`);
  }

  if (role === "employer" && (company.length < 2 || company.length > 80)) {
    return fail(400, "Enter your company name (2 to 80 characters).");
  }

  let followProfileId: string | undefined;
  if (role === "family") {
    if (!EMAIL.test(veteranEmail)) return fail(400, "Enter the email address of the veteran you follow.");
    followProfileId = findVeteranProfileByEmail(veteranEmail);
    if (!followProfileId) return fail(404, "No veteran account uses that email. Ask them to register first.");
  }

  try {
    const user = createAccount({ name, email, password, role, followProfileId, company });
    const session = createSession(user.id);
    return Response.json({ user }, { status: 201, headers: { "Set-Cookie": sessionCookieHeader(session.token) } });
  } catch (error) {
    if (error instanceof DuplicateEmailError) return fail(409, "An account with this email already exists.");
    throw error;
  }
}
