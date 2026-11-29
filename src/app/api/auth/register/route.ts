import {
  createAccount,
  createSession,
  DuplicateEmailError,
  findVeteranProfileByEmail,
  hasCompany,
  MAX_PASSWORD,
  MIN_PASSWORD,
  needsVerification,
  sessionCookieHeader,
} from "@/lib/auth";
import { isDisposableEmail } from "@/lib/anti-spam";
import { fail, readJson, type DemoRole } from "@/lib/http";
import { clientKey, HOUR, rateLimit } from "@/lib/rate-limit";
import { REGISTRABLE_ROLES } from "@/lib/roles";
import { asObject } from "@/lib/validate";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Creates an account and signs it in. A veteran gets a private, empty profile and checklist. A family member must name
 * the veteran they follow. Employer, provider and organisation accounts give a company and start PENDING: they can
 * look around but cannot publish to veterans until an admin verifies them.
 *
 * Spam guards: a hidden honeypot field, no throwaway email domains, and a limit on sign-ups per connection per hour.
 */
export async function POST(request: Request): Promise<Response> {
  const body = asObject(await readJson(request));
  // A real person never sees or fills the hidden "website" field.
  if (typeof body?.website === "string" && body.website.trim() !== "") return fail(400, "Could not create the account.");

  const limit = rateLimit(`register:${clientKey(request)}`, 8, HOUR);
  if (!limit.allowed) {
    return Response.json({ error: "Too many sign-ups from this connection. Try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const role: DemoRole = REGISTRABLE_ROLES.includes(body?.role as DemoRole) ? (body?.role as DemoRole) : "veteran";
  const veteranEmail = typeof body?.veteranEmail === "string" ? body.veteranEmail.trim().toLowerCase() : "";
  const company = typeof body?.company === "string" ? body.company.trim().replace(/\s+/g, " ") : "";

  if (name.length < 2 || name.length > 60) return fail(400, "Name must be 2 to 60 characters.");
  if (email.length > 254 || !EMAIL.test(email)) return fail(400, "Enter a valid email address.");
  if (isDisposableEmail(email)) return fail(400, "Use a real, permanent email address. Temporary mailboxes are not accepted.");
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    return fail(400, `Password must be ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`);
  }
  if (hasCompany(role) && (company.length < 2 || company.length > 80)) {
    return fail(400, "Enter your organisation name (2 to 80 characters).");
  }

  let followProfileId: string | undefined;
  if (role === "family") {
    if (!EMAIL.test(veteranEmail)) return fail(400, "Enter the email address of the veteran you follow.");
    followProfileId = findVeteranProfileByEmail(veteranEmail);
    if (!followProfileId) return fail(404, "No veteran account uses that email. Ask them to register first.");
  }

  try {
    const user = createAccount({ name, email, password, role, followProfileId, company, verification: needsVerification(role) ? "PENDING" : "VERIFIED" });
    const session = createSession(user.id);
    return Response.json({ user }, { status: 201, headers: { "Set-Cookie": sessionCookieHeader(session.token) } });
  } catch (error) {
    if (error instanceof DuplicateEmailError) return fail(409, "An account with this email already exists.");
    throw error;
  }
}
