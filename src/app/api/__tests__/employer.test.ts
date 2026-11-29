// The employer workspace: roles, applications, invites and the pipeline. Runs against a private in-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { describe, expect, it } from "vitest";
import { setVerification } from "@/lib/auth";
import { POST as register } from "../auth/register/route";
import { GET as getEmployerApplications, PATCH as patchEmployerApplication } from "../employer/applications/route";
import { GET as getEmployerJobs, PATCH as patchEmployerJob, POST as postEmployerJob } from "../employer/jobs/route";
import { GET as getMatches } from "../matches/route";
import { GET as getNotifications } from "../notifications/route";
import { PATCH as patchApplication, POST as postApplication } from "../applications/route";
import { POST as postProfile, PUT as putProfile } from "../profile/route";
import { buildDashboard } from "@/lib/employer";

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

async function signUp(body: Record<string, unknown>) {
  const res = await register(
    new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  );
  expect(res.status, JSON.stringify(body)).toBe(201);
  const user = ((await res.json()) as { user: { id: string; profileId: string | null } }).user;
  return { cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", id: user.id, profileId: user.profileId };
}

const PASSWORD = "password123";
const profileBody = {
  branch: "ARMY",
  cadre: "JCO",
  roleFamily: "LOGISTICS_CONVOY",
  yearsOfService: 12,
  taskIds: ["t-convoy", "t-inventory", "t-lead"],
  displayName: "Test Vet",
  civilianTitle: "Warehouse Supervisor",
  summary: "Runs stores and teams.",
  competencies: ["Inventory Control"],
  bullets: ["Led a team of 12 and kept stock records accurate."],
};
const roleBody = {
  title: "Depot Operations Manager",
  location: "Nagpur",
  sector: "Logistics",
  familyId: "SUPPLY_CHAIN",
  requiredSkills: ["Warehouse Operations", "Inventory Management", "Team Leadership"],
  salaryRangeLpa: "10-15",
};

describe("employer workspace", async () => {
  const acme = await signUp({ name: "Acme HR", email: "hr@acme.example.com", password: PASSWORD, role: "employer", company: "Acme Freight" });
  setVerification(acme.id, "VERIFIED");
  const rival = await signUp({ name: "Rival HR", email: "hr@rival.example.com", password: PASSWORD, role: "employer", company: "Rival Movers" });
  setVerification(rival.id, "VERIFIED");
  const vet = await signUp({ name: "Test Vet", email: "vet@example.com", password: PASSWORD, role: "veteran" });
  const other = await signUp({ name: "Other Vet", email: "other@example.com", password: PASSWORD, role: "veteran" });
  let jobId = "";

  it("starts a new company with no roles and cannot invite for someone else's role", async () => {
    expect((await send(getEmployerJobs, "/api/employer/jobs", acme.cookie)).json).toMatchObject({ company: "Acme Freight", roles: [] });
    await send(postProfile, "/api/profile", vet.cookie, "POST", profileBody);
    await send(putProfile, "/api/profile", vet.cookie, "PUT", { status: "PUBLISHED", consent: true });
    const invite = await send(postApplication, "/api/applications", acme.cookie, "POST", { jobId: "job-lt-reliability", veteranId: vet.profileId });
    expect(invite.status).toBe(403);
    expect(invite.json.error).toMatch(/own company/);
  });

  it("validates a posted role on the server", async () => {
    const bad = [
      { ...roleBody, title: "x" },
      { ...roleBody, requiredSkills: ["Warehouse Operations"] },
      { ...roleBody, requiredSkills: ["Warehouse Operations", "Inventory Management", "Basket Weaving"] },
      { ...roleBody, salaryRangeLpa: "20-10" },
      { ...roleBody, salaryRangeLpa: "abc" },
      { ...roleBody, sector: "Pirates" },
      { ...roleBody, familyId: "NOPE" },
      { ...roleBody, title: "Call me <script>" },
    ];
    for (const body of bad) expect((await send(postEmployerJob, "/api/employer/jobs", acme.cookie, "POST", body)).status, JSON.stringify(body)).toBe(400);
    expect((await send(postEmployerJob, "/api/employer/jobs", vet.cookie, "POST", roleBody)).status).toBe(403);
    expect((await send(postEmployerJob, "/api/employer/jobs", undefined, "POST", roleBody)).status).toBe(401);
  });

  it("posts a role that veterans see labelled as employer-posted, then hides it when closed", async () => {
    const created = await send(postEmployerJob, "/api/employer/jobs", acme.cookie, "POST", roleBody);
    expect(created.status).toBe(201);
    jobId = created.json.job.id as string;
    expect(created.json.job).toMatchObject({ employer: "Acme Freight", verified: false, zeroFeeVerified: false, postedByEmployer: true, closed: false, salaryRangeLpa: "10–15" });

    const seen = (await send(getMatches, "/api/matches", vet.cookie)).json.jobs.find((m: { job: { id: string } }) => m.job.id === jobId);
    expect(seen.job.postedByEmployer).toBe(true);

    // Another company cannot touch it.
    expect((await send(patchEmployerJob, "/api/employer/jobs", rival.cookie, "PATCH", { jobId, status: "CLOSED" })).status).toBe(404);
    expect((await send(getEmployerJobs, "/api/employer/jobs", rival.cookie)).json.roles).toEqual([]);

    expect((await send(patchEmployerJob, "/api/employer/jobs", acme.cookie, "PATCH", { jobId, status: "CLOSED" })).json.job.closed).toBe(true);
    const hidden = (await send(getMatches, "/api/matches", vet.cookie)).json.jobs.some((m: { job: { id: string } }) => m.job.id === jobId);
    expect(hidden).toBe(false);
    expect((await send(postApplication, "/api/applications", vet.cookie, "POST", { jobId })).status).toBe(400);

    expect((await send(patchEmployerJob, "/api/employer/jobs", acme.cookie, "PATCH", { jobId, status: "OPEN" })).json.job.closed).toBe(false);
    expect((await send(patchEmployerJob, "/api/employer/jobs", acme.cookie, "PATCH", { jobId, status: "BOGUS" })).status).toBe(400);
  });

  it("shows an employer only applications to its own roles, with a skill match", async () => {
    expect((await send(postApplication, "/api/applications", vet.cookie, "POST", { jobId })).status).toBe(201);
    const mine = (await send(getEmployerApplications, "/api/employer/applications", acme.cookie)).json.applications;
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ status: "SUBMITTED", job: { id: jobId }, profile: { displayName: "Test Vet" } });
    expect(mine[0].scorePercent).toBeGreaterThan(0);
    expect(mine[0].matchedSkills.length + mine[0].missingSkills.length).toBe(3);
    expect((await send(getEmployerApplications, "/api/employer/applications", rival.cookie)).json.applications).toEqual([]);
    expect((await send(getEmployerApplications, "/api/employer/applications", vet.cookie)).status).toBe(403);
  });

  it("moves an application along the pipeline, validates each step and notifies the veteran", async () => {
    const id = (await send(getEmployerApplications, "/api/employer/applications", acme.cookie)).json.applications[0].applicationId as number;

    // Skipping a step, a bad status, and another company are all refused.
    expect((await send(patchEmployerApplication, "/api/employer/applications", acme.cookie, "PATCH", { applicationId: id, status: "INTERVIEW" })).status).toBe(409);
    expect((await send(patchEmployerApplication, "/api/employer/applications", acme.cookie, "PATCH", { applicationId: id, status: "PLACED" })).status).toBe(400);
    expect((await send(patchEmployerApplication, "/api/employer/applications", rival.cookie, "PATCH", { applicationId: id, status: "SHORTLISTED" })).status).toBe(404);

    const shortlisted = await send(patchEmployerApplication, "/api/employer/applications", acme.cookie, "PATCH", { applicationId: id, status: "SHORTLISTED" });
    expect(shortlisted.json.applicant.status).toBe("SHORTLISTED");
    expect((await send(patchEmployerApplication, "/api/employer/applications", acme.cookie, "PATCH", { applicationId: id, status: "SHORTLISTED" })).status).toBe(409);

    // The veteran sees the new status and a notification.
    const matches = (await send(getMatches, "/api/matches", vet.cookie)).json;
    expect(matches.applications.find((a: { id: number }) => a.id === id).status).toBe("SHORTLISTED");
    const notes = (await send(getNotifications, "/api/notifications", vet.cookie)).json.notifications as { kind: string; title: string }[];
    expect(notes.some((n) => n.kind === "APPLICATION_UPDATE" && /Shortlisted/.test(n.title))).toBe(true);
    expect((await send(getNotifications, "/api/notifications", other.cookie)).json.notifications).toEqual([]);

    expect((await send(patchEmployerApplication, "/api/employer/applications", acme.cookie, "PATCH", { applicationId: id, status: "INTERVIEW" })).json.applicant.status).toBe("INTERVIEW");
    expect((await send(patchEmployerApplication, "/api/employer/applications", acme.cookie, "PATCH", { applicationId: id, status: "DECLINED" })).json.applicant.status).toBe("DECLINED");
    // Declined is final.
    expect((await send(patchEmployerApplication, "/api/employer/applications", acme.cookie, "PATCH", { applicationId: id, status: "SHORTLISTED" })).status).toBe(409);
  });

  it("lets a veteran answer an invite once, and only their own", async () => {
    const invite = await send(postApplication, "/api/applications", acme.cookie, "POST", { jobId, veteranId: vet.profileId });
    expect(invite.status).toBe(201);
    const inviteId = (await send(getMatches, "/api/matches", vet.cookie)).json.invites[0].id as number;

    // Other veterans cannot answer it; employers cannot answer for the veteran.
    expect((await send(patchApplication, "/api/applications", other.cookie, "PATCH", { applicationId: inviteId, status: "ACCEPTED" })).status).toBe(404);
    expect((await send(patchApplication, "/api/applications", acme.cookie, "PATCH", { applicationId: inviteId, status: "ACCEPTED" })).status).toBe(403);

    expect((await send(patchApplication, "/api/applications", vet.cookie, "PATCH", { applicationId: inviteId, status: "ACCEPTED" })).status).toBe(200);
    expect((await send(patchApplication, "/api/applications", vet.cookie, "PATCH", { applicationId: inviteId, status: "DECLINED" })).status).toBe(409);
    // An application (not an invite) cannot be "accepted".
    const appId = (await send(getMatches, "/api/matches", vet.cookie)).json.applications[0].id as number;
    expect((await send(patchApplication, "/api/applications", vet.cookie, "PATCH", { applicationId: appId, status: "ACCEPTED" })).status).toBe(404);
  });

  it("summarises the pipeline on the dashboard", () => {
    const d = buildDashboard(acme.id, "Acme Freight");
    expect(d.roles).toEqual({ open: 1, closed: 0 });
    expect(d.applications).toMatchObject({ total: 1, declined: 1, newCount: 0, placed: 0 });
    expect(d.invites).toMatchObject({ sent: 1, accepted: 1, awaiting: 0 });
    expect(d.funnel[0]).toEqual({ label: "Applications received", value: 1 });
    expect(d.activity.length).toBeGreaterThanOrEqual(3);
    // A company that never received anything has an empty dashboard.
    const empty = buildDashboard(rival.id, "Rival Movers");
    expect(empty.applications.total).toBe(0);
    expect(empty.activity).toEqual([]);
  });
});
