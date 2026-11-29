// Account management: details, name, password, sign out everywhere, and deletion. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { describe, expect, it } from "vitest";
import { setVerification } from "@/lib/auth";
import { clearLoginFailures, getSessionUser, loginLockSeconds } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { DELETE as deleteAccount, GET as getAccount, PATCH as patchAccount } from "../account/route";
import { POST as changePassword } from "../account/password/route";
import { POST as login } from "../auth/login/route";
import { POST as logoutAll } from "../auth/logout-all/route";
import { POST as register } from "../auth/register/route";
import { GET as getFamily } from "../family/route";
import { GET as getMatches } from "../matches/route";
import { POST as postApplication } from "../applications/route";
import { GET as getNotifications } from "../notifications/route";

type Handler = (request: Request) => Promise<Response>;

async function send(handler: Handler, path: string, cookie: string | undefined, method = "GET", body?: unknown) {
  const response = await handler(
    new Request(`http://test${path}`, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    }),
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: response.status, json: (await response.json()) as Record<string, any>, setCookie: response.headers.get("set-cookie") };
}

async function signUp(body: Record<string, unknown>) {
  const res = await register(new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "password123", ...body }) }));
  expect(res.status, JSON.stringify(body)).toBe(201);
  const user = ((await res.json()) as { user: { id: string; profileId: string | null } }).user;
  return { cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", id: user.id, profileId: user.profileId };
}

async function signIn(email: string, password: string): Promise<string> {
  const res = await send(login, "/api/auth/login", undefined, "POST", { email, password });
  expect(res.status).toBe(200);
  return res.setCookie?.split(";")[0] ?? "";
}

describe("account details and name", async () => {
  const vet = await signUp({ name: "Account Vet", email: "acct-vet@example.com", role: "veteran" });
  const emp = await signUp({ name: "Account HR", email: "acct-hr@example.com", role: "employer", company: "Acme Freight" });
  setVerification(emp.id, "VERIFIED");
  const fam = await signUp({ name: "Account Family", email: "acct-fam@example.com", role: "family", veteranEmail: "acct-vet@example.com" });

  it("returns each account's own details and never the password hash", async () => {
    const a = (await send(getAccount, "/api/account", vet.cookie)).json;
    expect(a.account).toMatchObject({ name: "Account Vet", email: "acct-vet@example.com", role: "veteran", company: null });
    expect(JSON.stringify(a)).not.toMatch(/password|hash|scrypt/i);
    expect((await send(getAccount, "/api/account", emp.cookie)).json.account).toMatchObject({ role: "employer", company: "Acme Freight" });
    const f = (await send(getAccount, "/api/account", fam.cookie)).json;
    expect(f.account.role).toBe("family");
    expect(f.following).toBeDefined();
    expect((await send(getAccount, "/api/account", undefined)).status).toBe(401);
  });

  it("changes only the display name, and validates it", async () => {
    const res = await send(patchAccount, "/api/account", vet.cookie, "PATCH", { name: "  Account   Vet Renamed " });
    expect(res.status).toBe(200);
    expect(res.json.account.name).toBe("Account Vet Renamed");
    expect(res.json.account.email).toBe("acct-vet@example.com");
    // Email, role and company cannot be changed through this call.
    const sneaky = await send(patchAccount, "/api/account", emp.cookie, "PATCH", { name: "Acme HR", company: "Other Co", role: "veteran", email: "x@y.co" });
    expect(sneaky.json.account).toMatchObject({ name: "Acme HR", company: "Acme Freight", role: "employer", email: "acct-hr@example.com" });
    for (const name of ["", "A", "x".repeat(61), 5]) {
      expect((await send(patchAccount, "/api/account", vet.cookie, "PATCH", { name })).status, String(name)).toBe(400);
    }
    expect((await send(patchAccount, "/api/account", undefined, "PATCH", { name: "Nope" })).status).toBe(401);
  });
});

describe("password change and sign out everywhere", async () => {
  const user = await signUp({ name: "Secure User", email: "secure@example.com", role: "veteran" });

  it("needs the current password, enforces length, and signs out other devices only", async () => {
    clearLoginFailures("secure@example.com");
    const phone = await signIn("secure@example.com", "password123");
    expect(getSessionUser(new Request("http://t", { headers: { cookie: phone } }))).not.toBeNull();

    expect((await send(changePassword, "/api/account/password", user.cookie, "POST", { currentPassword: "wrong-pass", newPassword: "another-pass-1" })).status).toBe(401);
    expect((await send(changePassword, "/api/account/password", user.cookie, "POST", { currentPassword: "password123", newPassword: "short" })).status).toBe(400);
    expect((await send(changePassword, "/api/account/password", user.cookie, "POST", { currentPassword: "password123", newPassword: "password123" })).status).toBe(400);
    expect((await send(changePassword, "/api/account/password", undefined, "POST", { currentPassword: "x", newPassword: "another-pass-1" })).status).toBe(401);

    const ok = await send(changePassword, "/api/account/password", user.cookie, "POST", { currentPassword: "password123", newPassword: "another-pass-1" });
    expect(ok.status).toBe(200);
    expect(ok.json.otherSessionsSignedOut).toBeGreaterThanOrEqual(1);

    // The device in use stays signed in; the other one is out.
    expect((await send(getAccount, "/api/account", user.cookie)).status).toBe(200);
    expect((await send(getAccount, "/api/account", phone)).status).toBe(401);
    // Old password no longer works, the new one does.
    expect((await send(login, "/api/auth/login", undefined, "POST", { email: "secure@example.com", password: "password123" })).status).toBe(401);
    clearLoginFailures("secure@example.com");
    expect(await signIn("secure@example.com", "another-pass-1")).toContain("sm_session=");
  });

  it("counts wrong current passwords towards the sign-in lockout", async () => {
    clearLoginFailures("secure@example.com");
    for (let i = 0; i < 5; i += 1) {
      await send(changePassword, "/api/account/password", user.cookie, "POST", { currentPassword: `wrong-pass-${i}`, newPassword: "yet-another-pass" });
    }
    expect(loginLockSeconds("secure@example.com")).toBeGreaterThan(0);
    expect((await send(changePassword, "/api/account/password", user.cookie, "POST", { currentPassword: "another-pass-1", newPassword: "yet-another-pass" })).status).toBe(429);
    clearLoginFailures("secure@example.com");
  });

  it("signs the account out on every device and clears the cookie", async () => {
    clearLoginFailures("secure@example.com");
    const a = await signIn("secure@example.com", "another-pass-1");
    const b = await signIn("secure@example.com", "another-pass-1");
    const res = await send(logoutAll, "/api/auth/logout-all", a, "POST");
    expect(res.status).toBe(200);
    expect(res.json.sessionsEnded).toBeGreaterThanOrEqual(2);
    expect(res.setCookie).toMatch(/Max-Age=0/);
    for (const cookie of [a, b, user.cookie]) expect((await send(getAccount, "/api/account", cookie)).status).toBe(401);
    expect((await send(logoutAll, "/api/auth/logout-all", undefined, "POST")).status).toBe(401);
  });
});

describe("deleting an account", async () => {
  const vet = await signUp({ name: "Leaving Vet", email: "leaving@example.com", role: "veteran" });
  const other = await signUp({ name: "Staying Vet", email: "staying@example.com", role: "veteran" });
  const fam = await signUp({ name: "Leaving Family", email: "leaving-fam@example.com", role: "family", veteranEmail: "leaving@example.com" });
  const emp = await signUp({ name: "Leaving HR", email: "leaving-hr@example.com", role: "employer", company: "Larsen & Toubro" });
  setVerification(emp.id, "VERIFIED");

  it("refuses without the password or the exact confirmation, and keeps the account", async () => {
    clearLoginFailures("leaving@example.com");
    expect((await send(deleteAccount, "/api/account", vet.cookie, "DELETE", { password: "password123", confirm: "delete" })).status).toBe(400);
    expect((await send(deleteAccount, "/api/account", vet.cookie, "DELETE", { password: "nope-nope-1", confirm: "DELETE" })).status).toBe(401);
    expect((await send(deleteAccount, "/api/account", vet.cookie, "DELETE", { confirm: "DELETE" })).status).toBe(401);
    expect((await send(deleteAccount, "/api/account", undefined, "DELETE", { password: "password123", confirm: "DELETE" })).status).toBe(401);
    expect((await send(getAccount, "/api/account", vet.cookie)).status).toBe(200);
    clearLoginFailures("leaving@example.com");
  });

  it("deletes a veteran and what they own, leaves other veterans alone, and unlinks followers", async () => {
    // Give the leaving veteran some data and a notification.
    await send(postApplication, "/api/applications", vet.cookie, "POST", { jobId: "job-flipkart-scm" });
    expect((await send(getMatches, "/api/matches", vet.cookie)).json.applications).toHaveLength(1);
    await send(postApplication, "/api/applications", other.cookie, "POST", { jobId: "job-flipkart-scm" });

    const res = await send(deleteAccount, "/api/account", vet.cookie, "DELETE", { password: "password123", confirm: "DELETE" });
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ ok: true, deleted: true });
    expect(res.setCookie).toMatch(/Max-Age=0/);

    const db = getDb();
    const count = (sql: string, ...p: string[]): number => (db.prepare(sql).get(...p) as { n: number }).n;
    expect(count("SELECT COUNT(*) AS n FROM users WHERE id = ?", vet.id)).toBe(0);
    for (const table of ["veteran_profiles"]) expect(count(`SELECT COUNT(*) AS n FROM ${table} WHERE id = ?`, vet.profileId!)).toBe(0);
    for (const table of ["family_tasks", "applications", "notifications", "mentorship_requests", "impact_events"]) {
      expect(count(`SELECT COUNT(*) AS n FROM ${table} WHERE veteran_id = ?`, vet.profileId!), table).toBe(0);
    }
    expect(count("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?", vet.id)).toBe(0);
    expect((db.prepare("PRAGMA foreign_key_check").all() as unknown[]).length).toBe(0);

    // The session is gone; the email can be registered again; other veterans keep their data.
    expect((await send(getAccount, "/api/account", vet.cookie)).status).toBe(401);
    expect((await send(getMatches, "/api/matches", other.cookie)).json.applications).toHaveLength(1);
    expect(await signUp({ name: "Leaving Vet Again", email: "leaving@example.com", role: "veteran" })).toBeTruthy();

    // The family account that followed the veteran survives without a link.
    expect((await send(getAccount, "/api/account", fam.cookie)).json.account.profileId).toBeNull();
    expect((await send(getFamily, "/api/family", fam.cookie)).status).toBe(404);
  });

  it("deletes an employer and closes the roles they posted", async () => {
    const { POST: postJob } = await import("../employer/jobs/route");
    const job = await send(postJob, "/api/employer/jobs", emp.cookie, "POST", {
      title: "Depot Lead", location: "Pune", sector: "Logistics", familyId: "SUPPLY_CHAIN", requiredSkills: ["Warehouse Operations", "Inventory Management", "Team Leadership"], salaryRangeLpa: "8-12",
    });
    expect(job.status).toBe(201);
    const jobId = job.json.job.id as string;
    expect((await send(deleteAccount, "/api/account", emp.cookie, "DELETE", { password: "password123", confirm: "DELETE" })).status).toBe(200);
    expect(getDb().prepare("SELECT closed FROM jobs WHERE id = ?").get(jobId)).toMatchObject({ closed: 1 });
    expect((await send(getNotifications, "/api/notifications", emp.cookie)).status).toBe(401);
  });
});
