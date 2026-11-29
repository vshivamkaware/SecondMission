// Every account works only on its own data. Routes run against a private in-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { DatabaseSync } from "node:sqlite";
import { setVerification } from "@/lib/auth";
import { describe, expect, it } from "vitest";
import { POST as register } from "../auth/register/route";
import { GET as getMatches } from "../matches/route";
import { GET as getFamily, PATCH as patchFamily } from "../family/route";
import { GET as getNotifications, POST as postNotifications } from "../notifications/route";
import { PATCH as patchApplication, POST as postApplication } from "../applications/route";
import { POST as postMentorRequest } from "../mentors/request/route";
import { POST as postPathway } from "../pathways/route";
import { GET as getProfile, POST as postProfile, PUT as putProfile } from "../profile/route";
import { initializeSchema } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";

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
  return { status: response.status, json: (await response.json()) as Record<string, any> };
}

async function signUp(body: Record<string, unknown>): Promise<{ cookie: string; profileId: string | null; id: string }> {
  const res = await register(
    new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  );
  expect(res.status, JSON.stringify(body)).toBe(201);
  const user = ((await res.json()) as { user: { profileId: string | null; id: string } }).user;
  return { cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", profileId: user.profileId, id: user.id };
}

const PASSWORD = "password123";
const draft = {
  branch: "ARMY",
  cadre: "JCO",
  roleFamily: "LOGISTICS_CONVOY",
  yearsOfService: 10,
  taskIds: ["t-convoy"],
  displayName: "Alpha V.",
  civilianTitle: "Fleet Supervisor",
  summary: "Runs transport operations for large teams.",
  competencies: ["Fleet Management"],
  bullets: ["Managed a fleet of 40 vehicles."],
};

describe("separate logins keep their work apart", async () => {
  const alpha = await signUp({ name: "Alpha V.", email: "alpha@example.com", password: PASSWORD, role: "veteran" });
  const bravo = await signUp({ name: "Bravo V.", email: "bravo@example.com", password: PASSWORD, role: "veteran" });
  const alphaFamily = await signUp({ name: "Alpha Spouse", email: "alpha.fam@example.com", password: PASSWORD, role: "family", veteranEmail: "alpha@example.com" });
  const bravoFamily = await signUp({ name: "Bravo Spouse", email: "bravo.fam@example.com", password: PASSWORD, role: "family", veteranEmail: "bravo@example.com" });
  const employerOne = await signUp({ name: "Employer One", email: "one@corp.example.com", password: PASSWORD, role: "employer", company: "Larsen & Toubro" });
  setVerification(employerOne.id, "VERIFIED");
  const employerTwo = await signUp({ name: "Employer Two", email: "two@corp.example.com", password: PASSWORD, role: "employer", company: "Larsen & Toubro" });
  setVerification(employerTwo.id, "VERIFIED");

  it("starts each veteran with their own blank profile", async () => {
    expect(alpha.profileId).not.toBe(bravo.profileId);
    const a = await send(getProfile, "/api/profile", alpha.cookie);
    const b = await send(getProfile, "/api/profile", bravo.cookie);
    expect(a.json.profile.id).toBe(alpha.profileId);
    expect(b.json.profile.id).toBe(bravo.profileId);
    expect(a.json.profile.displayName).toBe("Alpha V.");
    expect(b.json.profile.displayName).toBe("Bravo V.");
    expect(a.json.profile.civilianTitle).toBe("");
    expect(a.json.profile.shareFamilyProgress).toBe(false);
  });

  it("saves and publishes one veteran's profile without touching another's", async () => {
    expect((await send(postProfile, "/api/profile", alpha.cookie, "POST", draft)).status).toBe(200);
    expect((await send(putProfile, "/api/profile", alpha.cookie, "PUT", { status: "PUBLISHED", consent: true })).status).toBe(200);

    const bravoProfile = (await send(getProfile, "/api/profile", bravo.cookie)).json.profile;
    expect(bravoProfile.civilianTitle).toBe("");
    expect(bravoProfile.status).toBe("DRAFT");

    const listed = (await send(getProfile, "/api/profile?scope=published", employerOne.cookie)).json.profiles.map((p: { id: string }) => p.id);
    expect(listed).toContain(alpha.profileId);
    expect(listed).not.toContain(bravo.profileId);
    // Only employers may browse the published list.
    expect((await send(getProfile, "/api/profile?scope=published", alpha.cookie)).status).toBe(403);
    expect((await send(getProfile, "/api/profile?scope=published", undefined)).status).toBe(401);
  });

  it("keeps applications, pathways, mentor requests and matches per veteran", async () => {
    await send(postApplication, "/api/applications", alpha.cookie, "POST", { jobId: "job-flipkart-scm" });
    await send(postPathway, "/api/pathways", alpha.cookie, "POST", { courseId: "course-dgr-scm" });
    await send(postMentorRequest, "/api/mentors/request", alpha.cookie, "POST", { mentorId: "mentor-army-scm", message: "Hello" });

    const a = (await send(getMatches, "/api/matches", alpha.cookie)).json;
    const b = (await send(getMatches, "/api/matches", bravo.cookie)).json;
    expect(a.applications).toHaveLength(1);
    expect(a.startedCourseIds).toEqual(["course-dgr-scm"]);
    expect(a.requestedMentorIds).toEqual(["mentor-army-scm"]);
    expect(b.applications).toEqual([]);
    expect(b.startedCourseIds).toEqual([]);
    expect(b.requestedMentorIds).toEqual([]);

    // Bravo can also apply to the same job: it is a separate application.
    expect((await send(postApplication, "/api/applications", bravo.cookie, "POST", { jobId: "job-flipkart-scm" })).status).toBe(201);
  });

  it("does not let a veteran report a placement for someone else's application", async () => {
    const alphaApp = (await send(getMatches, "/api/matches", alpha.cookie)).json.applications[0].id;
    const bravoApp = (await send(getMatches, "/api/matches", bravo.cookie)).json.applications[0].id;
    expect(alphaApp).not.toBe(bravoApp);
    expect((await send(patchApplication, "/api/applications", bravo.cookie, "PATCH", { applicationId: alphaApp, status: "PLACED" })).status).toBe(404);
    expect((await send(patchApplication, "/api/applications", alpha.cookie, "PATCH", { applicationId: alphaApp, status: "PLACED" })).status).toBe(200);
  });

  it("gives each veteran a private family checklist and a lock of their own", async () => {
    const aTasks = (await send(getFamily, "/api/family", alpha.cookie)).json.tasks as { id: string }[];
    const bTasks = (await send(getFamily, "/api/family", bravo.cookie)).json.tasks as { id: string }[];
    expect(aTasks).toHaveLength(10);
    expect(aTasks.map((t) => t.id).filter((id) => bTasks.some((t) => t.id === id))).toEqual([]);

    // Bravo cannot tick one of Alpha's tasks.
    expect((await send(patchFamily, "/api/family", bravo.cookie, "PATCH", { taskId: aTasks[0].id, done: true })).status).toBe(404);
    expect((await send(patchFamily, "/api/family", alpha.cookie, "PATCH", { taskId: aTasks[0].id, done: true })).json.progress.done).toBe(1);

    // Sharing starts OFF for a new account, so the follower sees nothing until the veteran opts in.
    expect((await send(getFamily, "/api/family", alphaFamily.cookie)).json).toEqual({ shareEnabled: false, tasks: null, progress: null, spousePathways: null });
    await send(patchFamily, "/api/family", alpha.cookie, "PATCH", { shareFamilyProgress: true });
    const shared = (await send(getFamily, "/api/family", alphaFamily.cookie)).json;
    expect(shared.progress).toEqual({ done: 1, total: 10 });
    expect(shared.tasks.map((t: { id: string }) => t.id)).toEqual(aTasks.map((t) => t.id));

    // Bravo's follower is unaffected by Alpha's lock and sees only Bravo's data.
    expect((await send(getFamily, "/api/family", bravoFamily.cookie)).json.tasks).toBeNull();
    // A family account can never change the checklist or lock.
    expect((await send(patchFamily, "/api/family", alphaFamily.cookie, "PATCH", { shareFamilyProgress: false })).status).toBe(403);
  });

  it("keeps employer invites per employer account", async () => {
    const body = { jobId: "job-lt-reliability", veteranId: alpha.profileId };
    expect((await send(postApplication, "/api/applications", employerOne.cookie, "POST", body)).status).toBe(201);
    expect((await send(postApplication, "/api/applications", employerOne.cookie, "POST", body)).status).toBe(200);
    // A second employer inviting the same veteran to the same job is its own invite, not a duplicate.
    expect((await send(postApplication, "/api/applications", employerTwo.cookie, "POST", body)).status).toBe(201);
    // Bravo never published, so nobody can invite them.
    expect((await send(postApplication, "/api/applications", employerOne.cookie, "POST", { jobId: "job-lt-reliability", veteranId: bravo.profileId })).status).toBe(403);
    // The veteran sees invites sent to them only.
    expect((await send(getMatches, "/api/matches", alpha.cookie)).json.invites.length).toBeGreaterThanOrEqual(1);
    expect((await send(getMatches, "/api/matches", bravo.cookie)).json.invites).toEqual([]);
  });

  it("notifies a veteran of an employer invite, once, and only that veteran", async () => {
    // The invites from the previous test already reached Alpha: one per employer account.
    const a = (await send(getNotifications, "/api/notifications", alpha.cookie)).json;
    expect(a.unreadCount).toBe(2);
    expect(a.notifications).toHaveLength(2);
    expect(a.notifications[0]).toMatchObject({ kind: "INTERVIEW_INVITE", read: false, href: "/jobs" });
    expect(a.notifications.map((n: { body: string }) => n.body).join(" ")).toMatch(/Employer One/);
    expect(a.notifications.map((n: { body: string }) => n.body).join(" ")).toMatch(/Employer Two/);

    // Repeating an invite does not create another alert.
    await send(postApplication, "/api/applications", employerOne.cookie, "POST", { jobId: "job-lt-reliability", veteranId: alpha.profileId });
    expect((await send(getNotifications, "/api/notifications", alpha.cookie)).json.notifications).toHaveLength(2);

    // Bravo got nothing.
    expect((await send(getNotifications, "/api/notifications", bravo.cookie)).json).toEqual({ notifications: [], unreadCount: 0 });

    // Reading is per veteran: Bravo cannot mark Alpha's alert, Alpha can.
    const id = a.notifications[0].id as number;
    await send(postNotifications, "/api/notifications", bravo.cookie, "POST", { id });
    expect((await send(getNotifications, "/api/notifications", alpha.cookie)).json.unreadCount).toBe(2);
    expect((await send(postNotifications, "/api/notifications", alpha.cookie, "POST", { id })).json.unreadCount).toBe(1);
    expect((await send(postNotifications, "/api/notifications", alpha.cookie, "POST", { all: true })).json.unreadCount).toBe(0);
    expect((await send(postNotifications, "/api/notifications", alpha.cookie, "POST", {})).status).toBe(400);

    // Only veterans have an inbox.
    expect((await send(getNotifications, "/api/notifications", employerOne.cookie)).status).toBe(403);
    expect((await send(getNotifications, "/api/notifications", alphaFamily.cookie)).status).toBe(403);
    expect((await send(getNotifications, "/api/notifications", undefined)).status).toBe(401);
  });

  it("refuses requests that are signed out or from the wrong account type", async () => {
    for (const [handler, path, method] of [
      [getMatches, "/api/matches", "GET"],
      [getFamily, "/api/family", "GET"],
      [postPathway, "/api/pathways", "POST"],
      [postMentorRequest, "/api/mentors/request", "POST"],
      [postApplication, "/api/applications", "POST"],
    ] as const) {
      expect((await send(handler, path, undefined, method, {})).status, `${method} ${path} signed out`).toBe(401);
    }
    expect((await send(getMatches, "/api/matches", employerOne.cookie)).status).toBe(403);
    expect((await send(getMatches, "/api/matches", alphaFamily.cookie)).status).toBe(403);
    expect((await send(getFamily, "/api/family", employerOne.cookie)).status).toBe(403);
  });
});

describe("upgrading an older database", () => {
  it("rebuilds applications with the per-actor key and keeps existing rows", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    initializeSchema(db);
    seedDatabase(db);
    // Recreate the pre-upgrade shape: no actor_id column, no profile link on users.
    db.exec(`
      DROP TABLE applications;
      CREATE TABLE applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        job_id TEXT NOT NULL REFERENCES jobs(id),
        veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
        kind TEXT NOT NULL CHECK (kind IN ('APPLICATION','EMPLOYER_INVITE')),
        status TEXT NOT NULL DEFAULT 'SUBMITTED',
        created_at TEXT NOT NULL,
        UNIQUE (job_id, veteran_id, kind)
      );
      INSERT INTO applications (job_id, veteran_id, kind, created_at) VALUES ('job-flipkart-scm','vet-demo','APPLICATION','2026-01-01');
    `);
    initializeSchema(db);
    const row = db.prepare("SELECT id, job_id, actor_id FROM applications").get() as { id: number; job_id: string; actor_id: string };
    expect(row).toMatchObject({ job_id: "job-flipkart-scm", actor_id: "" });
    // Two different employers may now invite the same veteran to the same job.
    const insert = db.prepare("INSERT INTO applications (job_id, veteran_id, kind, created_at, actor_id) VALUES (?,?,?,?,?)");
    insert.run("job-flipkart-scm", "vet-demo", "EMPLOYER_INVITE", "2026-01-02", "user-a");
    insert.run("job-flipkart-scm", "vet-demo", "EMPLOYER_INVITE", "2026-01-02", "user-b");
    expect(() => insert.run("job-flipkart-scm", "vet-demo", "EMPLOYER_INVITE", "2026-01-02", "user-a")).toThrow();
    db.close();
  });
});
