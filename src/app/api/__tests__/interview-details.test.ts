// Interview mode and proposed window on employer invites. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { DatabaseSync } from "node:sqlite";
import { setVerification } from "@/lib/auth";
import { describe, expect, it } from "vitest";
import { initializeSchema } from "@/lib/db";
import { listInvitesSentBy } from "@/lib/repo";
import { describeInterview } from "@/lib/taxonomy";
import { parseInterviewDetails } from "@/lib/validate";
import { POST as postApplication } from "../applications/route";
import { POST as register } from "../auth/register/route";
import { GET as getMatches } from "../matches/route";
import { GET as getNotifications } from "../notifications/route";
import { POST as postProfile, PUT as putProfile } from "../profile/route";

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
  const res = await register(new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "password123", ...body }) }));
  expect(res.status).toBe(201);
  const user = ((await res.json()) as { user: { id: string; profileId: string | null } }).user;
  return { cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", id: user.id, profileId: user.profileId };
}

describe("interview detail parsing", () => {
  it("accepts a mode and a plain window, trims and collapses spaces, and allows neither", () => {
    expect(parseInterviewDetails({})).toEqual({ ok: true, value: { interviewMode: null, proposedWindow: null } });
    expect(parseInterviewDetails({ interviewMode: "VIDEO", proposedWindow: "  Next   Tue–Thu, 11:00–13:00 IST " })).toEqual({
      ok: true,
      value: { interviewMode: "VIDEO", proposedWindow: "Next Tue–Thu, 11:00–13:00 IST" },
    });
    expect(parseInterviewDetails({ proposedWindow: "   " })).toEqual({ ok: true, value: { interviewMode: null, proposedWindow: null } });
  });

  it("rejects unknown modes, markup, odd lengths and non-text", () => {
    for (const body of [{ interviewMode: "TELEPATHY" }, { interviewMode: "video" }, { proposedWindow: "<b>now</b>" }, { proposedWindow: "ab" }, { proposedWindow: "x".repeat(81) }, { proposedWindow: 5 }]) {
      expect(parseInterviewDetails(body).ok, JSON.stringify(body)).toBe(false);
    }
  });

  it("describes the interview in one line", () => {
    expect(describeInterview("VIDEO", "Next Tue 11:00 IST")).toBe("Video call · proposed window Next Tue 11:00 IST");
    expect(describeInterview("ONSITE", null)).toBe("On-site");
    expect(describeInterview(null, "Next Tue 11:00 IST")).toBe("proposed window Next Tue 11:00 IST");
    expect(describeInterview(null, null)).toBeNull();
  });
});

describe("invites carry interview details", async () => {
  const employer = await signUp({ name: "Details HR", email: "hr@details.example.com", role: "employer", company: "Larsen & Toubro" });
  setVerification(employer.id, "VERIFIED");
  const vet = await signUp({ name: "Detail Vet", email: "detail@example.com", role: "veteran" });
  const window = "Next Tue–Thu, 11:00–13:00 IST";

  it("saves the mode and window, tells the veteran, and lists them for both sides", async () => {
    await send(postProfile, "/api/profile", vet.cookie, "POST", {
      branch: "ARMY", cadre: "JCO", roleFamily: "LOGISTICS_CONVOY", yearsOfService: 10, taskIds: ["t-maint"], displayName: "Detail V.",
      civilianTitle: "Maintenance Lead", summary: "Keeps plant running.", competencies: ["Preventive Maintenance Planning"], bullets: ["Kept equipment serviceable."],
    });
    await send(putProfile, "/api/profile", vet.cookie, "PUT", { status: "PUBLISHED", consent: true });

    const res = await send(postApplication, "/api/applications", employer.cookie, "POST", { jobId: "job-lt-reliability", veteranId: vet.profileId, interviewMode: "VIDEO", proposedWindow: window });
    expect(res.status).toBe(201);
    expect(res.json).toMatchObject({ interviewMode: "VIDEO", proposedWindow: window });

    const invites = (await send(getMatches, "/api/matches", vet.cookie)).json.invites as { interviewMode: string; proposedWindow: string }[];
    expect(invites).toHaveLength(1);
    expect(invites[0]).toMatchObject({ interviewMode: "VIDEO", proposedWindow: window });

    const note = (await send(getNotifications, "/api/notifications", vet.cookie)).json.notifications[0] as { body: string };
    expect(note.body).toContain("Video call");
    expect(note.body).toContain(window);

    const sent = listInvitesSentBy(employer.id);
    expect(sent[0]).toMatchObject({ interviewMode: "VIDEO", proposedWindow: window });
  });

  it("keeps invites without details working, and keeps the first details on a repeat", async () => {
    const other = await send(postApplication, "/api/applications", employer.cookie, "POST", { jobId: "job-lt-contracts", veteranId: vet.profileId });
    expect(other.status).toBe(201);
    expect(other.json).toMatchObject({ interviewMode: null, proposedWindow: null });
    const again = await send(postApplication, "/api/applications", employer.cookie, "POST", { jobId: "job-lt-reliability", veteranId: vet.profileId, interviewMode: "PHONE" });
    expect(again.status).toBe(200);
    expect(again.json.created).toBe(false);
    const first = (await send(getMatches, "/api/matches", vet.cookie)).json.invites.find((i: { jobId: string }) => i.jobId === "job-lt-reliability");
    expect(first.interviewMode).toBe("VIDEO");
  });

  it("rejects a bad mode, odd text, and a window carrying sensitive details", async () => {
    const base = { jobId: "job-lt-reliability", veteranId: vet.profileId };
    expect((await send(postApplication, "/api/applications", employer.cookie, "POST", { ...base, interviewMode: "FAX" })).status).toBe(400);
    expect((await send(postApplication, "/api/applications", employer.cookie, "POST", { ...base, proposedWindow: "<script>" })).status).toBe(400);
    const flagged = await send(postApplication, "/api/applications", employer.cookie, "POST", { ...base, proposedWindow: "Call 9876543210 after 5" });
    expect(flagged.status).toBe(422);
    expect(flagged.json.findings.length).toBeGreaterThan(0);
    // Veterans cannot attach details; only the employer invite carries them.
    const apply = await send(postApplication, "/api/applications", vet.cookie, "POST", { jobId: "job-flipkart-scm", interviewMode: "VIDEO" });
    expect(apply.status).toBe(201);
    expect((await send(getMatches, "/api/matches", vet.cookie)).json.applications[0].interviewMode).toBeNull();
  });
});

describe("upgrading an older applications table", () => {
  it("adds the interview columns with safe defaults and a CHECK", () => {
    const db = new DatabaseSync(":memory:");
    initializeSchema(db);
    db.exec("INSERT INTO veteran_profiles (id, display_name, branch, cadre, role_family, years_of_service, updated_at) VALUES ('v1','V','ARMY','JCO','LOGISTICS_CONVOY',5,'t')");
    db.exec("INSERT INTO jobs (id, title, employer, location, sector, family_id, required_skills, salary_range_lpa) VALUES ('j1','T','C','L','Logistics','SUPPLY_CHAIN','[]','5–8')");
    db.exec("INSERT INTO applications (job_id, veteran_id, kind, created_at) VALUES ('j1','v1','APPLICATION','t')");
    db.exec("ALTER TABLE applications DROP COLUMN interview_mode");
    db.exec("ALTER TABLE applications DROP COLUMN proposed_window");
    initializeSchema(db);
    expect(db.prepare("SELECT interview_mode, proposed_window FROM applications").get()).toMatchObject({ interview_mode: null, proposed_window: null });
    expect(() => db.exec("UPDATE applications SET interview_mode = 'FAX'")).toThrow();
    db.close();
  });
});
