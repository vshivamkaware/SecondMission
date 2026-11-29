// The skilling-provider workspace: pathways, learners and confirmed completions. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { setVerification } from "@/lib/auth";
import { initializeSchema } from "@/lib/db";
import { buildProviderDashboard, parsePathwayInput } from "@/lib/provider";
import { impactMetrics } from "@/lib/repo";
import { POST as register } from "../auth/register/route";
import { GET as getMatches } from "../matches/route";
import { POST as startPathway, PATCH as completePathway } from "../pathways/route";
import { GET as getCourses, PATCH as patchCourse, POST as postCourse } from "../provider/courses/route";
import { GET as getLearners, PATCH as confirmLearner } from "../provider/learners/route";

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
  expect(res.status, JSON.stringify(body)).toBe(201);
  const user = ((await res.json()) as { user: { id: string; verification: string } }).user;
  return { cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", id: user.id, verification: user.verification };
}

const pathway = {
  title: "Warehouse Management Fundamentals",
  durationWeeks: 8,
  teachesSkills: ["Warehouse Operations", "Inventory Management"],
  eligibilityNote: "Suits stores and logistics trades. Weekend batches available.",
  cadres: ["JCO", "OR", "AGNIVEER"],
};

describe("pathway validation", () => {
  it("accepts a good pathway and normalises skills", () => {
    const ok = parsePathwayInput({ ...pathway, teachesSkills: ["warehouse operations", "Warehouse Operations"] });
    expect(ok.ok && ok.value.teachesSkills).toEqual(["Warehouse Operations"]);
  });

  it("rejects bad titles, durations, skills, notes and cadres", () => {
    const bad = [
      { ...pathway, title: "abc" }, { ...pathway, title: "Learn <b>now</b>" }, { ...pathway, durationWeeks: 0 }, { ...pathway, durationWeeks: 105 },
      { ...pathway, durationWeeks: 2.5 }, { ...pathway, teachesSkills: [] }, { ...pathway, teachesSkills: ["Basket Weaving"] },
      { ...pathway, teachesSkills: ["Data Analysis", "Procurement", "Budgeting", "Fleet Management", "Team Leadership", "Risk Assessment", "Safety Compliance"] },
      { ...pathway, eligibilityNote: "short" }, { ...pathway, cadres: [] }, { ...pathway, cadres: ["GENERAL"] },
    ];
    for (const body of bad) expect(parsePathwayInput(body).ok, JSON.stringify(body)).toBe(false);
  });
});

describe("provider workspace", async () => {
  const provider = await signUp({ name: "Training HR", email: "hr@trainco.example.com", role: "provider", company: "TrainCo Institute" });
  const rival = await signUp({ name: "Rival Provider", email: "hr@rival-training.example.com", role: "provider", company: "Rival Institute" });
  const vet = await signUp({ name: "Learner Vet", email: "learner@example.com", role: "veteran" });
  const vet2 = await signUp({ name: "Second Vet", email: "learner2@example.com", role: "veteran" });
  let courseId = "";

  it("starts pending and cannot post until verified; only providers can use the API", async () => {
    expect(provider.verification).toBe("PENDING");
    expect((await send(getCourses, "/api/provider/courses", provider.cookie)).json.pathways).toEqual([]);
    const blocked = await send(postCourse, "/api/provider/courses", provider.cookie, "POST", pathway);
    expect(blocked.status).toBe(403);
    expect(blocked.json.verification).toBe("PENDING");
    expect((await send(getCourses, "/api/provider/courses", vet.cookie)).status).toBe(403);
    expect((await send(getLearners, "/api/provider/learners", undefined)).status).toBe(401);
    setVerification(provider.id, "VERIFIED");
    setVerification(rival.id, "VERIFIED");
  });

  it("posts a labelled, unverified pathway, refuses scam text, and validates input", async () => {
    const res = await send(postCourse, "/api/provider/courses", provider.cookie, "POST", pathway);
    expect(res.status).toBe(201);
    courseId = res.json.course.id as string;
    expect(res.json.course).toMatchObject({ provider: "TrainCo Institute", postedByProvider: true, zeroFeeVerified: false, sourceType: "partner_feed", closed: false });

    const scam = await send(postCourse, "/api/provider/courses", provider.cookie, "POST", { ...pathway, eligibilityNote: "Pay a registration fee on UPI to confirm your seat" });
    expect(scam.status).toBe(422);
    expect(scam.json.reasons).toContain("asks for a fee or payment");
    expect((await send(postCourse, "/api/provider/courses", provider.cookie, "POST", { ...pathway, durationWeeks: 0 })).status).toBe(400);
  });

  it("shows the pathway to veterans, tracks start and completion, and keeps it private to the provider", async () => {
    const m = (await send(getMatches, "/api/matches", vet.cookie)).json;
    expect((m.catalogue as { id: string; postedByProvider: boolean }[]).find((c) => c.id === courseId)?.postedByProvider).toBe(true);

    expect((await send(startPathway, "/api/pathways", vet.cookie, "POST", { courseId })).status).toBe(201);
    await send(startPathway, "/api/pathways", vet2.cookie, "POST", { courseId });
    expect((await send(getMatches, "/api/matches", vet.cookie)).json.enrollments).toEqual([{ courseId, status: "STARTED", confirmed: false }]);

    // Completion needs a start, is voluntary, and is counted once.
    expect((await send(completePathway, "/api/pathways", vet.cookie, "PATCH", { courseId: "course-erp", status: "COMPLETED" })).status).toBe(404);
    const before = impactMetrics();
    expect((await send(completePathway, "/api/pathways", vet.cookie, "PATCH", { courseId, status: "COMPLETED" })).json.alreadyCompleted).toBe(false);
    expect((await send(completePathway, "/api/pathways", vet.cookie, "PATCH", { courseId, status: "COMPLETED" })).json.alreadyCompleted).toBe(true);
    expect((await send(completePathway, "/api/pathways", vet.cookie, "PATCH", { courseId, status: "FINISHED" })).status).toBe(400);
    expect(impactMetrics().pathwaysStarted).toBe(before.pathwaysStarted);
  });

  it("lists only the provider's own learners (display names only) and lets only that provider confirm", async () => {
    const learners = (await send(getLearners, "/api/provider/learners", provider.cookie)).json.learners as { enrollmentId: number; veteranName: string; status: string; confirmed: boolean }[];
    expect(learners).toHaveLength(2);
    expect(learners.map((l) => l.veteranName).sort()).toEqual(["Learner Vet", "Second Vet"].sort().map((n) => (n === "Learner Vet" ? "Learner Vet" : "Second Vet")).sort());
    expect(JSON.stringify(learners)).not.toMatch(/email|@|profile/i);
    expect((await send(getLearners, "/api/provider/learners", rival.cookie)).json.learners).toEqual([]);

    const done = learners.find((l) => l.status === "COMPLETED")!;
    const started = learners.find((l) => l.status === "STARTED")!;
    expect((await send(confirmLearner, "/api/provider/learners", rival.cookie, "PATCH", { enrollmentId: done.enrollmentId, confirmed: true })).status).toBe(404);
    expect((await send(confirmLearner, "/api/provider/learners", provider.cookie, "PATCH", { enrollmentId: started.enrollmentId, confirmed: true })).status).toBe(409);
    expect((await send(confirmLearner, "/api/provider/learners", provider.cookie, "PATCH", { enrollmentId: "x", confirmed: true })).status).toBe(400);
    const ok = await send(confirmLearner, "/api/provider/learners", provider.cookie, "PATCH", { enrollmentId: done.enrollmentId, confirmed: true });
    expect(ok.status).toBe(200);
    expect(ok.json.learners.find((l: { enrollmentId: number }) => l.enrollmentId === done.enrollmentId).confirmed).toBe(true);
    expect((await send(getMatches, "/api/matches", vet.cookie)).json.enrollments[0]).toMatchObject({ status: "COMPLETED", confirmed: true });
  });

  it("summarises the dashboard and lets the provider close a pathway, hiding it from veterans", async () => {
    const d = buildProviderDashboard(provider.id, "TrainCo Institute");
    expect(d.pathways).toEqual({ open: 1, closed: 0 });
    expect(d.learners).toMatchObject({ total: 2, completed: 1, confirmed: 1, completionRate: 50 });
    expect(d.recent.length).toBeGreaterThanOrEqual(3);

    expect((await send(patchCourse, "/api/provider/courses", rival.cookie, "PATCH", { courseId, status: "CLOSED" })).status).toBe(404);
    expect((await send(patchCourse, "/api/provider/courses", provider.cookie, "PATCH", { courseId, status: "BOGUS" })).status).toBe(400);
    expect((await send(patchCourse, "/api/provider/courses", provider.cookie, "PATCH", { courseId, status: "CLOSED" })).json.course.closed).toBe(true);
    const hidden = ((await send(getMatches, "/api/matches", vet.cookie)).json.catalogue as { id: string }[]).some((c) => c.id === courseId);
    expect(hidden).toBe(false);
    expect((await send(startPathway, "/api/pathways", vet2.cookie, "POST", { courseId })).status).toBe(400);
    expect((await send(patchCourse, "/api/provider/courses", provider.cookie, "PATCH", { courseId, status: "OPEN" })).json.course.closed).toBe(false);
  });
});

describe("upgrading enrollments from older pathway starts", () => {
  it("backfills enrollments from PATHWAY_STARTED events for real veterans only", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    initializeSchema(db);
    db.exec("INSERT INTO veteran_profiles (id, display_name, branch, cadre, role_family, years_of_service, updated_at) VALUES ('v1','V','ARMY','JCO','LOGISTICS_CONVOY',5,'t')");
    db.exec("INSERT INTO reskilling_courses (id, title, provider, duration_weeks, teaches_skills, eligibility_note, cadres) VALUES ('c1','C','P',4,'[]','n','[]')");
    db.exec("INSERT INTO impact_events (type, veteran_id, ref_id, created_at) VALUES ('PATHWAY_STARTED','v1','c1','2026-01-01'), ('PATHWAY_STARTED','cohort','baseline-1','2026-01-01'), ('PATHWAY_STARTED','ghost','c1','2026-01-01')");
    db.exec("DELETE FROM enrollments");
    initializeSchema(db);
    const rows = db.prepare("SELECT course_id, veteran_id, status FROM enrollments").all();
    expect(rows).toEqual([{ course_id: "c1", veteran_id: "v1", status: "STARTED" }]);
    initializeSchema(db);
    expect((db.prepare("SELECT COUNT(*) AS n FROM enrollments").get() as { n: number }).n).toBe(1);
    db.close();
  });
});
