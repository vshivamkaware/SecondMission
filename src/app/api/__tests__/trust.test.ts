// Keeping the portal for its target users and out of the hands of spammers. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { isDisposableEmail, scamScan } from "@/lib/anti-spam";
import { getAccount, setVerification } from "@/lib/auth";
import { initializeSchema } from "@/lib/db";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";
import { AUTO_SUSPEND_REPORTS } from "@/lib/trust";
import { GET as adminList, PATCH as adminPatch } from "../admin/accounts/route";
import { POST as postApplication } from "../applications/route";
import { POST as login } from "../auth/login/route";
import { POST as register } from "../auth/register/route";
import { POST as postJob } from "../employer/jobs/route";
import { GET as getEmployerJobs } from "../employer/jobs/route";
import { GET as getPublished } from "../profile/route";
import { GET as getMatches } from "../matches/route";
import { GET as getPrefs, PATCH as patchPrefs } from "../account/preferences/route";
import { DELETE as unblock, POST as blockInvite } from "../invites/block/route";
import { POST as postProfile, PUT as putProfile } from "../profile/route";

type Handler = (request: Request) => Promise<Response>;

async function send(handler: Handler, path: string, cookie: string | undefined, method = "GET", body?: unknown, headers: Record<string, string> = {}) {
  const response = await handler(
    new Request(`http://test${path}`, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    }),
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: response.status, json: (await response.json()) as Record<string, any>, headers: response.headers };
}

async function signUp(body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const res = await send(register, "/api/auth/register", undefined, "POST", { password: "password123", ...body }, headers);
  return { res, cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", id: (res.json.user?.id as string) ?? "", profileId: (res.json.user?.profileId as string | null) ?? null };
}

const roleBody = { title: "Depot Operations Manager", location: "Nagpur", sector: "Logistics", familyId: "SUPPLY_CHAIN", requiredSkills: ["Warehouse Operations", "Inventory Management", "Team Leadership"], salaryRangeLpa: "10-15" };
const profileBody = { branch: "ARMY", cadre: "JCO", roleFamily: "LOGISTICS_CONVOY", yearsOfService: 10, taskIds: ["t-maint"], displayName: "Trust V.", civilianTitle: "Lead", summary: "Keeps plant running well.", competencies: ["Preventive Maintenance Planning"], bullets: ["Kept equipment serviceable."] };

afterEach(() => {
  process.env.SECONDMISSION_DISABLE_RATE_LIMITS = "1";
  resetRateLimits();
});

describe("anti-spam text checks", () => {
  it("catches fees, chat-app moves, links, phone numbers and guaranteed-job promises", () => {
    const bad = [
      "Pay a registration fee of 5000 to confirm your seat",
      "Send ₹2000 via UPI to apply",
      "Contact me on WhatsApp for the interview",
      "Apply at https://example.com/join now",
      "Call 9876543210 after 5",
      "100% guaranteed job placement",
      "Earn 5000 per day working from home",
      "Pay processing fee",
    ];
    for (const text of bad) expect(scamScan(text).ok, text).toBe(false);
    expect(scamScan("Pay a registration fee and WhatsApp me").reasons.length).toBeGreaterThanOrEqual(2);
  });

  it("lets ordinary role and schedule text through", () => {
    for (const text of ["Depot Operations Manager Nagpur", "Next Tue–Thu, 11:00–13:00 IST", "Fleet Safety & Compliance Officer", "Salary paid monthly by bank on the last working day"]) {
      expect(scamScan(text).ok, text).toBe(true);
    }
  });

  it("recognises throwaway email domains", () => {
    expect(isDisposableEmail("x@mailinator.com")).toBe(true);
    expect(isDisposableEmail("X@Yopmail.com")).toBe(true);
    expect(isDisposableEmail("hr@company.com")).toBe(false);
    expect(isDisposableEmail("nonsense")).toBe(false);
  });
});

describe("rate limiter", () => {
  it("allows up to the limit in a window, then refuses with a retry time, then recovers", () => {
    process.env.SECONDMISSION_DISABLE_RATE_LIMITS = "0";
    resetRateLimits();
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i += 1) expect(rateLimit("k", 3, 60_000, t0 + i).allowed).toBe(true);
    const blocked = rateLimit("k", 3, 60_000, t0 + 10);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(rateLimit("other", 3, 60_000, t0 + 10).allowed).toBe(true);
    expect(rateLimit("k", 3, 60_000, t0 + 61_000).allowed).toBe(true);
  });
});

describe("registration guards", () => {
  it("refuses the honeypot, throwaway email and a missing organisation name", async () => {
    expect((await signUp({ name: "Bot", email: "bot@example.com", role: "veteran", website: "http://spam.example" })).res.status).toBe(400);
    const throwaway = await signUp({ name: "Temp", email: "temp@mailinator.com", role: "veteran" });
    expect(throwaway.res.status).toBe(400);
    expect(throwaway.res.json.error).toMatch(/permanent/);
    expect((await signUp({ name: "Co", email: "co@example.com", role: "employer" })).res.status).toBe(400);
    // Admin accounts cannot be self-registered: the role falls back to veteran.
    const sneaky = await signUp({ name: "Sneaky", email: "sneaky@example.com", role: "admin" });
    expect(sneaky.res.json.user.role).toBe("veteran");
  });

  it("limits sign-ups per connection per hour", async () => {
    process.env.SECONDMISSION_DISABLE_RATE_LIMITS = "0";
    resetRateLimits();
    const ip = { "x-forwarded-for": "203.0.113.9" };
    let last = 0;
    for (let i = 0; i < 9; i += 1) last = (await signUp({ name: "Burst User", email: `burst${i}@example.com`, role: "veteran" }, ip)).res.status;
    expect(last).toBe(429);
  });
});

describe("verification gate for employers", async () => {
  const emp = await signUp({ name: "New HR", email: "hr@newco.example.com", role: "employer", company: "Larsen & Toubro" });
  const vet = await signUp({ name: "Gate Vet", email: "gate-vet@example.com", role: "veteran" });
  const admin = await send(login, "/api/auth/login", undefined, "POST", { email: "admin@secondmission.in", password: "demo1234" });
  const adminCookie = admin.headers.get("set-cookie")?.split(";")[0] ?? "";

  it("starts pending, can look around, but cannot post roles or invite until verified", async () => {
    expect(getAccount(emp.id)?.verification).toBe("PENDING");
    expect((await send(getEmployerJobs, "/api/employer/jobs", emp.cookie)).status).toBe(200);
    const post = await send(postJob, "/api/employer/jobs", emp.cookie, "POST", roleBody);
    expect(post.status).toBe(403);
    expect(post.json.verification).toBe("PENDING");

    await send(postProfile, "/api/profile", vet.cookie, "POST", profileBody);
    await send(putProfile, "/api/profile", vet.cookie, "PUT", { status: "PUBLISHED", consent: true });
    const invite = await send(postApplication, "/api/applications", emp.cookie, "POST", { jobId: "job-lt-reliability", veteranId: vet.profileId });
    expect(invite.status).toBe(403);
    expect(invite.json.verification).toBe("PENDING");
  });

  it("lets only an admin verify, and unlocks publishing afterwards", async () => {
    expect((await send(adminList, "/api/admin/accounts", emp.cookie)).status).toBe(403);
    expect((await send(adminList, "/api/admin/accounts", vet.cookie)).status).toBe(403);
    expect((await send(adminList, "/api/admin/accounts", undefined)).status).toBe(401);
    const queue = (await send(adminList, "/api/admin/accounts", adminCookie)).json.pending as { id: string }[];
    expect(queue.map((a) => a.id)).toContain(emp.id);

    expect((await send(adminPatch, "/api/admin/accounts", emp.cookie, "PATCH", { userId: emp.id, verification: "VERIFIED" })).status).toBe(403);
    expect((await send(adminPatch, "/api/admin/accounts", adminCookie, "PATCH", { userId: emp.id, verification: "MAYBE" })).status).toBe(400);
    expect((await send(adminPatch, "/api/admin/accounts", adminCookie, "PATCH", { userId: vet.id, verification: "VERIFIED" })).status).toBe(404);
    const ok = await send(adminPatch, "/api/admin/accounts", adminCookie, "PATCH", { userId: emp.id, verification: "VERIFIED" });
    expect(ok.status).toBe(200);

    expect((await send(postJob, "/api/employer/jobs", emp.cookie, "POST", roleBody)).status).toBe(201);
    expect((await send(adminList, "/api/admin/accounts", adminCookie)).json.pending.map((a: { id: string }) => a.id)).not.toContain(emp.id);
  });

  it("rejects scammy role text and scammy interview windows, even from a verified employer", async () => {
    const title = await send(postJob, "/api/employer/jobs", emp.cookie, "POST", { ...roleBody, title: "Depot Manager pay registration fee" });
    expect(title.status).toBe(422);
    expect(title.json.reasons).toContain("asks for a fee or payment");
    const window = await send(postApplication, "/api/applications", emp.cookie, "POST", { jobId: "job-lt-reliability", veteranId: vet.profileId, proposedWindow: "WhatsApp me tomorrow" });
    expect(window.status).toBe(422);
  });

  it("caps new invites and new roles per day", async () => {
    process.env.SECONDMISSION_DISABLE_RATE_LIMITS = "0";
    resetRateLimits();
    // Invites: the cap is 15 per account per day; the 16th attempt is refused.
    const jobs = ["job-lt-reliability", "job-lt-contracts"];
    let status = 0;
    for (let i = 0; i < 16; i += 1) status = (await send(postApplication, "/api/applications", emp.cookie, "POST", { jobId: jobs[i % 2], veteranId: vet.profileId })).status;
    expect(status).toBe(429);
    let roleStatus = 0;
    for (let i = 0; i < 11; i += 1) roleStatus = (await send(postJob, "/api/employer/jobs", emp.cookie, "POST", { ...roleBody, title: `Depot Role ${i}` })).status;
    expect(roleStatus).toBe(429);
  });
});

describe("veteran-controlled contact", async () => {
  const vet = await signUp({ name: "Careful Vet", email: "careful@example.com", role: "veteran" });
  const other = await signUp({ name: "Other Vet", email: "other-careful@example.com", role: "veteran" });
  const bad = await signUp({ name: "Shady HR", email: "shady@shadyco.example.com", role: "employer", company: "Larsen & Toubro" });
  const good = await signUp({ name: "Good HR", email: "good@goodco.example.com", role: "employer", company: "Larsen & Toubro" });
  setVerification(bad.id, "VERIFIED");
  setVerification(good.id, "VERIFIED");

  it("hides a veteran who pauses invites, and refuses invites to them", async () => {
    await send(postProfile, "/api/profile", vet.cookie, "POST", profileBody);
    await send(putProfile, "/api/profile", vet.cookie, "PUT", { status: "PUBLISHED", consent: true });
    const ids = async () => ((await send(getPublished, "/api/profile?scope=published", good.cookie)).json.profiles as { id: string }[]).map((p) => p.id);
    expect(await ids()).toContain(vet.profileId);

    expect((await send(patchPrefs, "/api/account/preferences", vet.cookie, "PATCH", { invitesOpen: false })).json.invitesOpen).toBe(false);
    expect(await ids()).not.toContain(vet.profileId);
    expect((await send(postApplication, "/api/applications", good.cookie, "POST", { jobId: "job-lt-reliability", veteranId: vet.profileId })).status).toBe(403);
    expect((await send(patchPrefs, "/api/account/preferences", vet.cookie, "PATCH", { invitesOpen: "no" })).status).toBe(400);
    expect((await send(patchPrefs, "/api/account/preferences", good.cookie, "PATCH", { invitesOpen: true })).status).toBe(403);

    await send(patchPrefs, "/api/account/preferences", vet.cookie, "PATCH", { invitesOpen: true });
    expect(await ids()).toContain(vet.profileId);
  });

  it("blocks and reports an invite sender, and lets the veteran lift the block", async () => {
    expect((await send(postApplication, "/api/applications", bad.cookie, "POST", { jobId: "job-lt-reliability", veteranId: vet.profileId })).status).toBe(201);
    const inviteId = (await send(getMatches, "/api/matches", vet.cookie)).json.invites[0].id as number;

    // Only the invited veteran can act on it.
    expect((await send(blockInvite, "/api/invites/block", other.cookie, "POST", { applicationId: inviteId })).status).toBe(404);
    expect((await send(blockInvite, "/api/invites/block", bad.cookie, "POST", { applicationId: inviteId })).status).toBe(403);
    expect((await send(blockInvite, "/api/invites/block", vet.cookie, "POST", { applicationId: "x" })).status).toBe(400);

    const blocked = await send(blockInvite, "/api/invites/block", vet.cookie, "POST", { applicationId: inviteId, report: true, reason: "Asked about a fee" });
    expect(blocked.status).toBe(200);
    expect(blocked.json.blockedEmployers).toHaveLength(1);
    expect((await send(getPrefs, "/api/account/preferences", vet.cookie)).json.blockedEmployers[0].company).toBe("Larsen & Toubro");

    // The blocked sender cannot invite again; the other employer still can.
    expect((await send(postApplication, "/api/applications", bad.cookie, "POST", { jobId: "job-lt-contracts", veteranId: vet.profileId })).status).toBe(403);
    expect((await send(postApplication, "/api/applications", good.cookie, "POST", { jobId: "job-lt-contracts", veteranId: vet.profileId })).status).toBe(201);

    const employerId = blocked.json.blockedEmployers[0].employerId as string;
    expect((await send(unblock, "/api/invites/block", vet.cookie, "DELETE", { employerId: "user-nobody" })).status).toBe(404);
    expect((await send(unblock, "/api/invites/block", vet.cookie, "DELETE", { employerId })).json.blockedEmployers).toEqual([]);
  });

  it("suspends an account automatically after reports from three different veterans", async () => {
    const reporters = [vet];
    for (let i = 0; i < AUTO_SUSPEND_REPORTS - 1; i += 1) reporters.push(await signUp({ name: `Reporter ${i}`, email: `reporter${i}@example.com`, role: "veteran" }));
    for (const r of reporters.slice(1)) {
      await send(postProfile, "/api/profile", r.cookie, "POST", profileBody);
      await send(putProfile, "/api/profile", r.cookie, "PUT", { status: "PUBLISHED", consent: true });
      await send(postApplication, "/api/applications", bad.cookie, "POST", { jobId: "job-lt-reliability", veteranId: r.profileId });
    }
    // The first reporter already reported "bad"; the invite from "bad" to them was sent earlier.
    for (const r of reporters.slice(1)) {
      const id = (await send(getMatches, "/api/matches", r.cookie)).json.invites[0].id as number;
      await send(blockInvite, "/api/invites/block", r.cookie, "POST", { applicationId: id, report: true, reason: "spam" });
    }
    expect(getAccount(bad.id)?.verification).toBe("REJECTED");
    expect((await send(postJob, "/api/employer/jobs", bad.cookie, "POST", roleBody)).status).toBe(403);
    expect(getAccount(good.id)?.verification).toBe("VERIFIED");
  });
});

describe("upgrading an older users table", () => {
  it("widens the role CHECK, adds verification as VERIFIED for existing accounts, and keeps sessions linked", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('veteran','employer','family')), created_at TEXT NOT NULL
      );
      CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
      INSERT INTO users VALUES ('user-old','Old HR','old@example.com','h','employer','2026-01-01');
      INSERT INTO sessions VALUES ('tok','user-old','t','t');
    `);
    expect(() => db.exec("INSERT INTO users (id,name,email,password_hash,role,created_at) VALUES ('u2','n','e2','h','provider','t')")).toThrow();
    initializeSchema(db);
    expect(db.prepare("SELECT id, role, verification FROM users WHERE id = 'user-old'").get()).toMatchObject({ role: "employer", verification: "VERIFIED" });
    db.exec("INSERT INTO users (id,name,email,password_hash,role,created_at,verification) VALUES ('u2','n','e2','h','organization','t','PENDING')");
    expect(() => db.exec("UPDATE users SET verification = 'MAYBE' WHERE id = 'u2'")).toThrow();
    expect(db.prepare("SELECT COUNT(*) AS n FROM sessions").get()).toMatchObject({ n: 1 });
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    initializeSchema(db);
    expect(db.prepare("SELECT COUNT(*) AS n FROM users").get()).toMatchObject({ n: 2 });
    db.close();
  });
});
