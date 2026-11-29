// Route handlers run against a private in-memory database; set before the first request.
process.env.SECONDMISSION_DB = ":memory:";

import { describe, expect, it } from "vitest";
import { GET as getImpact } from "../impact/route";
import { GET as getMatches } from "../matches/route";
import { GET as getFamily, PATCH as patchFamily } from "../family/route";
import { PATCH as patchApplication, POST as postApplication } from "../applications/route";
import { POST as postMentorRequest } from "../mentors/request/route";
import { POST as postPathway } from "../pathways/route";
import { GET as getProfile, POST as postProfile, PUT as putProfile } from "../profile/route";
import { POST as postTranslate } from "../translate/route";
import { createSession } from "@/lib/auth";
import type { ImpactMetrics, VeteranProfile } from "@/types/domain";

type Role = "veteran" | "employer" | "family";
type Handler = (request: Request) => Promise<Response>;

// Identity is the session cookie: each role signs in as its seeded demo account. Omitting the role means signed out.
const SEEDED_USER: Record<Role, string> = { veteran: "user-vet", employer: "user-emp", family: "user-fam" };
const cookies = new Map<Role, string>();
function cookieFor(role: Role): string {
  let cookie = cookies.get(role);
  if (!cookie) {
    cookie = `sm_session=${createSession(SEEDED_USER[role]).token}`;
    cookies.set(role, cookie);
  }
  return cookie;
}

async function call(handler: Handler, path: string, options: { method?: string; role?: Role; body?: unknown } = {}) {
  const response = await handler(
    new Request(`http://test${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.role ? { cookie: cookieFor(options.role) } : {}),
        "content-type": "application/json",
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
  );
  // Test helper: response bodies are asserted field-by-field, so a loose JSON type keeps the tests readable.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: response.status, json: (await response.json()) as Record<string, any> };
}

const metrics = async (): Promise<ImpactMetrics> => (await call(getImpact, "/api/impact", { role: "veteran" })).json.metrics;
const ownProfile = async (): Promise<VeteranProfile> => (await call(getProfile, "/api/profile", { role: "veteran" })).json.profile;
const publishedIds = async (): Promise<string[]> =>
  (await call(getProfile, "/api/profile?scope=published", { role: "employer" })).json.profiles.map((p: VeteranProfile) => p.id);

const draftBody = (p: VeteranProfile, overrides: Partial<VeteranProfile> = {}) => ({ ...p, ...overrides });

async function publish() {
  const profile = await ownProfile();
  await call(postProfile, "/api/profile", { method: "POST", role: "veteran", body: draftBody(profile) });
  return call(putProfile, "/api/profile", { method: "PUT", role: "veteran", body: { status: "PUBLISHED", consent: true } });
}

describe("translate API", () => {
  const body = {
    branch: "ARMY",
    cadre: "JCO",
    roleFamily: "LOGISTICS_CONVOY",
    yearsOfService: 12,
    taskIds: ["t-convoy"],
    accomplishments: "Led 30 jawans in 5th Battalion IC-12345 deployment. Cut turnaround by 20 percent.",
  };

  it("reports OPSEC findings and never echoes sensitive text into bullets", async () => {
    const { status, json } = await call(postTranslate, "/api/translate", { method: "POST", role: "veteran", body });
    expect(status).toBe(200);
    expect(json.opsec.safe).toBe(false);
    expect(json.opsec.findings.length).toBeGreaterThanOrEqual(3);
    expect(json.bullets.join(" ")).not.toMatch(/Battalion|IC-12345|deployment/i);
    expect(json.enhancedBy).toBeNull();
  });

  it("rejects invalid input", async () => {
    const { status } = await call(postTranslate, "/api/translate", { method: "POST", role: "veteran", body: { ...body, branch: "SPACE_FORCE" } });
    expect(status).toBe(400);
  });
});

describe("profile consent and OPSEC enforcement", () => {
  it("hides the draft from non-veteran roles and signed-out visitors", async () => {
    expect((await call(getProfile, "/api/profile")).status).toBe(401);
    expect((await call(getProfile, "/api/profile", { role: "family" })).status).toBe(403);
    expect((await call(getProfile, "/api/profile", { role: "employer" })).status).toBe(403);
  });

  it("rejects sensitive content before the database write", async () => {
    const before = await ownProfile();
    const { status, json } = await call(postProfile, "/api/profile", {
      method: "POST",
      role: "veteran",
      body: draftBody(before, { summary: "Served in 5th Battalion near the LAC" }),
    });
    expect(status).toBe(422);
    expect(json.flagged.summary.length).toBeGreaterThan(0);
    expect((await ownProfile()).summary).toBe(before.summary);
  });

  it("rejects contact and ID details (email, phone, Aadhaar) before the database write", async () => {
    const before = await ownProfile();
    for (const summary of ["Mail me at a.b@example.com", "Call +91 98765 43210", "Aadhaar 2345 6789 0123"]) {
      const { status, json } = await call(postProfile, "/api/profile", {
        method: "POST",
        role: "veteran",
        body: draftBody(before, { summary }),
      });
      expect(status).toBe(422);
      expect(json.flagged.summary[0].category).toBe("PERSONAL_DATA");
    }
    expect((await ownProfile()).summary).toBe(before.summary);
  });

  it("refuses to publish without explicit consent", async () => {
    const { status } = await call(putProfile, "/api/profile", { method: "PUT", role: "veteran", body: { status: "PUBLISHED" } });
    expect(status).toBe(400);
    expect((await ownProfile()).status).toBe("DRAFT");
    expect(await publishedIds()).not.toContain("vet-demo");
  });

  it("publishes with consent and revokes it again when the draft is edited", async () => {
    expect((await publish()).status).toBe(200);
    expect(await publishedIds()).toContain("vet-demo");

    const profile = await ownProfile();
    expect(profile.consentGiven).toBe(true);
    await call(postProfile, "/api/profile", { method: "POST", role: "veteran", body: draftBody(profile, { civilianTitle: "Edited Title" }) });
    const edited = await ownProfile();
    expect(edited.status).toBe("DRAFT");
    expect(edited.consentGiven).toBe(false);
    expect(await publishedIds()).not.toContain("vet-demo");
  });

  it("only lets the veteran write", async () => {
    const profile = await ownProfile();
    for (const role of ["family", "employer"] as const) {
      expect((await call(postProfile, "/api/profile", { method: "POST", role, body: draftBody(profile) })).status).toBe(403);
      expect((await call(putProfile, "/api/profile", { method: "PUT", role, body: { status: "PUBLISHED", consent: true } })).status).toBe(403);
    }
  });
});

describe("applications and employer invites", () => {
  it("blocks employer invites to a veteran who has not published with consent", async () => {
    const before = await metrics();
    const { status } = await call(postApplication, "/api/applications", {
      method: "POST",
      role: "employer",
      body: { jobId: "job-tatalogistics-transport", veteranId: "vet-demo" },
    });
    expect(status).toBe(403);
    expect((await metrics()).interviewsScheduled).toBe(before.interviewsScheduled);
  });

  it("creates an invite once and counts it once after publishing", async () => {
    await publish();
    const before = await metrics();
    const body = { jobId: "job-tatalogistics-transport", veteranId: "vet-demo" };
    expect((await call(postApplication, "/api/applications", { method: "POST", role: "employer", body })).status).toBe(201);
    expect((await call(postApplication, "/api/applications", { method: "POST", role: "employer", body })).status).toBe(200);
    expect((await metrics()).interviewsScheduled).toBe(before.interviewsScheduled + 1);
  });

  it("applies idempotently and logs one connection", async () => {
    const before = await metrics();
    const body = { jobId: "job-flipkart-scm" };
    const first = await call(postApplication, "/api/applications", { method: "POST", role: "veteran", body });
    const second = await call(postApplication, "/api/applications", { method: "POST", role: "veteran", body });
    expect([first.status, second.status]).toEqual([201, 200]);
    expect((await metrics()).employerConnections).toBe(before.employerConnections + 1);
  });

  it("rejects family viewers and unknown jobs", async () => {
    expect((await call(postApplication, "/api/applications", { method: "POST", role: "family", body: { jobId: "job-flipkart-scm" } })).status).toBe(403);
    expect((await call(postApplication, "/api/applications", { method: "POST", role: "veteran", body: { jobId: "no-such-job" } })).status).toBe(400);
  });

  it("reports a placement once", async () => {
    const before = await metrics();
    const body = { applicationId: 1, status: "PLACED" };
    const first = await call(patchApplication, "/api/applications", { method: "PATCH", role: "veteran", body });
    const second = await call(patchApplication, "/api/applications", { method: "PATCH", role: "veteran", body });
    expect(first.json.alreadyPlaced).toBe(false);
    expect(second.json.alreadyPlaced).toBe(true);
    expect((await metrics()).placementsReported).toBe(before.placementsReported + 1);
    expect((await call(patchApplication, "/api/applications", { method: "PATCH", role: "veteran", body: { applicationId: 9999, status: "PLACED" } })).status).toBe(404);
  });
});

describe("mentor requests and pathways", () => {
  it("rejects sensitive messages, accepts a clean one once", async () => {
    const before = await metrics();
    const path = "/api/mentors/request";
    expect((await call(postMentorRequest, path, { method: "POST", role: "veteran", body: { mentorId: "mentor-army-scm", message: "I was in Operation Vijay" } })).status).toBe(422);
    const ok = { mentorId: "mentor-army-scm", message: "Would love an intro" };
    expect((await call(postMentorRequest, path, { method: "POST", role: "veteran", body: ok })).status).toBe(201);
    expect((await call(postMentorRequest, path, { method: "POST", role: "veteran", body: ok })).status).toBe(200);
    expect((await metrics()).mentorRequests).toBe(before.mentorRequests + 1);
  });

  it("starts a pathway idempotently", async () => {
    const before = await metrics();
    const body = { courseId: "course-dgr-scm" };
    expect((await call(postPathway, "/api/pathways", { method: "POST", role: "veteran", body })).status).toBe(201);
    expect((await call(postPathway, "/api/pathways", { method: "POST", role: "veteran", body })).status).toBe(200);
    expect((await call(postPathway, "/api/pathways", { method: "POST", role: "veteran", body: { courseId: "nope-nope" } })).status).toBe(400);
    expect((await metrics()).pathwaysStarted).toBe(before.pathwaysStarted + 1);
  });
});

describe("family hub privacy lock", () => {
  it("lets only the veteran change the checklist or lock", async () => {
    expect((await call(patchFamily, "/api/family", { method: "PATCH", role: "family", body: { shareFamilyProgress: false } })).status).toBe(403);
    const ticked = await call(patchFamily, "/api/family", { method: "PATCH", role: "veteran", body: { taskId: "fam-echs", done: true } });
    expect(ticked.json.progress).toEqual({ done: 1, total: 10 });
    expect((await call(patchFamily, "/api/family", { method: "PATCH", role: "veteran", body: {} })).status).toBe(400);
    expect((await call(patchFamily, "/api/family", { method: "PATCH", role: "veteran", body: { taskId: "unknown-task", done: true } })).status).toBe(404);
  });

  it("shows progress to family only while sharing is ON", async () => {
    expect((await call(getFamily, "/api/family", { role: "family" })).json.progress).toEqual({ done: 1, total: 10 });

    await call(patchFamily, "/api/family", { method: "PATCH", role: "veteran", body: { shareFamilyProgress: false } });
    const hidden = await call(getFamily, "/api/family", { role: "family" });
    expect(hidden.json).toEqual({ shareEnabled: false, tasks: null, progress: null, spousePathways: null });
    expect((await call(getFamily, "/api/family")).status).toBe(401);
    expect((await call(getFamily, "/api/family", { role: "veteran" })).json.tasks).toHaveLength(10);

    await call(patchFamily, "/api/family", { method: "PATCH", role: "veteran", body: { shareFamilyProgress: true } });
    expect((await call(getFamily, "/api/family", { role: "family" })).json.tasks).toHaveLength(10);
  });
});

describe("matches payload", () => {
  it("returns provenance on every job and course, plus a per-job reskilling bridge", async () => {
    const { status, json } = await call(getMatches, "/api/matches", { role: "veteran" });
    expect(status).toBe(200);
    for (const { job } of json.jobs) {
      expect(job.sourceType).toBe("curated_demo");
      expect(job.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(job.zeroFeeVerified).toBe(true);
    }
    for (const course of json.catalogue) {
      expect(["curated_demo", "dgr_reference", "partner_feed"]).toContain(course.sourceType);
      expect(typeof course.zeroFeeVerified).toBe("boolean");
    }

    expect(Object.keys(json.jobBridges).sort()).toEqual(json.jobs.map((m: { job: { id: string } }) => m.job.id).sort());
    for (const m of json.jobs) {
      const bridge = json.jobBridges[m.job.id];
      expect(bridge.length).toBeLessThanOrEqual(2);
      if (m.missingSkills.length === 0) expect(bridge).toEqual([]);
      // Every bridge course must close at least one of THIS job's own missing skills.
      for (const rec of bridge) {
        expect(rec.closesSkills.length).toBeGreaterThan(0);
        for (const skill of rec.closesSkills) expect(m.missingSkills).toContain(skill);
      }
    }
  });

  it("keeps matches visible to the veteran only", async () => {
    expect((await call(getMatches, "/api/matches", { role: "employer" })).status).toBe(403);
  });
});

describe("impact metrics", () => {
  it("returns plain JSON numbers (no BigInt) for every counter and revenue figure", async () => {
    const { status, json } = await call(getImpact, "/api/impact", { role: "family" });
    expect(status).toBe(200);
    for (const value of Object.values(json.metrics)) expect(typeof value).toBe("number");
    expect(typeof json.saas.totalAnnualInr).toBe("number");
    expect(json.saas.totalAnnualInr).toBe(json.saas.employerSubscriptions.totalInr + json.saas.sponsoredPathways.totalInr);
  });
});
