// The Spouse & Dependent Career track in the Family Hub. In-memory database.
process.env.SECONDMISSION_DB = ":memory:";

import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { initializeSchema } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";
import { SPOUSE_MODE_LABEL, SPOUSE_PATHWAYS, SPOUSE_PATHWAYS_NOTE } from "@/lib/spouse-pathways";
import { GET as getFamily, PATCH as patchFamily } from "../family/route";
import { POST as register } from "../auth/register/route";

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

async function signUp(body: Record<string, unknown>): Promise<string> {
  const res = await register(new Request("http://test/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "password123", ...body }) }));
  expect(res.status).toBe(201);
  return res.headers.get("set-cookie")?.split(";")[0] ?? "";
}

describe("spouse pathway catalogue", () => {
  it("is a well-formed, honest set of remote-friendly and flexible options", () => {
    expect(SPOUSE_PATHWAYS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(SPOUSE_PATHWAYS.map((p) => p.id)).size).toBe(SPOUSE_PATHWAYS.length);
    for (const p of SPOUSE_PATHWAYS) {
      expect(p.id).toMatch(/^spouse-[a-z-]+$/);
      expect(Object.keys(SPOUSE_MODE_LABEL)).toContain(p.mode);
      expect(p.summary.length).toBeGreaterThan(30);
      expect(p.firstSteps.length).toBeGreaterThanOrEqual(3);
      expect(p.whyItFits.length).toBeGreaterThan(20);
      // No invented vacancies, prices or links.
      expect(JSON.stringify(p)).not.toMatch(/https?:\/\/|₹|\bapply now\b/i);
    }
    expect(SPOUSE_PATHWAYS.some((p) => p.mode === "REMOTE")).toBe(true);
    expect(SPOUSE_PATHWAYS.some((p) => p.mode === "FLEXIBLE")).toBe(true);
    expect(SPOUSE_PATHWAYS.some((p) => p.mode === "SKILLING")).toBe(true);
    expect(SPOUSE_PATHWAYS_NOTE).toMatch(/not live job listings/);
    expect(SPOUSE_PATHWAYS_NOTE).toMatch(/Never pay/);
  });
});

describe("SPOUSE_CAREER tasks and the panel data over the API", async () => {
  const vet = await signUp({ name: "Spouse Track Vet", email: "spouse-vet@example.com", role: "veteran" });
  const fam = await signUp({ name: "Spouse", email: "spouse@example.com", role: "family", veteranEmail: "spouse-vet@example.com" });

  it("gives a new veteran SPOUSE_CAREER tasks and the pathways", async () => {
    const data = (await send(getFamily, "/api/family", vet)).json;
    const spouseTasks = (data.tasks as { category: string; done: boolean }[]).filter((t) => t.category === "SPOUSE_CAREER");
    expect(spouseTasks.length).toBeGreaterThanOrEqual(2);
    expect(data.spousePathways).toHaveLength(SPOUSE_PATHWAYS.length);
    expect(data.progress.total).toBe(data.tasks.length);
  });

  it("lets the veteran tick a spouse task like any other", async () => {
    const tasks = (await send(getFamily, "/api/family", vet)).json.tasks as { id: string; category: string }[];
    const id = tasks.find((t) => t.category === "SPOUSE_CAREER")!.id;
    const res = await send(patchFamily, "/api/family", vet, "PATCH", { taskId: id, done: true });
    expect(res.status).toBe(200);
    expect((res.json.tasks as { id: string; done: boolean }[]).find((t) => t.id === id)?.done).toBe(true);
  });

  it("withholds the spouse panel from a family account while sharing is OFF, and shows it when ON", async () => {
    // New accounts start with sharing OFF.
    expect((await send(getFamily, "/api/family", fam)).json).toEqual({ shareEnabled: false, tasks: null, progress: null, spousePathways: null });
    await send(patchFamily, "/api/family", vet, "PATCH", { shareFamilyProgress: true });
    const shared = (await send(getFamily, "/api/family", fam)).json;
    expect(shared.spousePathways).toHaveLength(SPOUSE_PATHWAYS.length);
    expect((shared.tasks as { category: string }[]).some((t) => t.category === "SPOUSE_CAREER")).toBe(true);
    await send(patchFamily, "/api/family", vet, "PATCH", { shareFamilyProgress: false });
    expect((await send(getFamily, "/api/family", fam)).json.spousePathways).toBeNull();
  });
});

describe("seeding the spouse tasks", () => {
  it("adds SPOUSE_CAREER tasks for the demo veteran on a fresh database", () => {
    const db = new DatabaseSync(":memory:");
    initializeSchema(db);
    seedDatabase(db);
    const rows = db.prepare("SELECT id, category FROM family_tasks WHERE veteran_id = 'vet-demo' AND category = 'SPOUSE_CAREER'").all() as { id: string }[];
    expect(rows.length).toBeGreaterThanOrEqual(2);
    // Peers who have no checklist are left alone.
    expect((db.prepare("SELECT COUNT(*) AS n FROM family_tasks WHERE veteran_id = 'vet-peer-1'").get() as { n: number }).n).toBe(0);
    db.close();
  });

  it("backfills an existing veteran's checklist once, with ids that never collide", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    initializeSchema(db);
    seedDatabase(db);
    // An account made before the spouse track existed: a checklist without spouse tasks.
    db.exec("INSERT INTO veteran_profiles (id, display_name, branch, cadre, role_family, years_of_service, updated_at) VALUES ('vet-abc123','Old Account','ARMY','JCO','LOGISTICS_CONVOY',9,'t')");
    db.exec("INSERT INTO family_tasks (id, veteran_id, category, title, detail, done, sort_order) VALUES ('fam-housing-abc123','vet-abc123','HOUSING','Plan relocation','d',0,0)");
    seedDatabase(db);
    seedDatabase(db); // idempotent
    const mine = db.prepare("SELECT id FROM family_tasks WHERE veteran_id = 'vet-abc123' AND category = 'SPOUSE_CAREER'").all() as { id: string }[];
    expect(mine.length).toBe(2);
    for (const r of mine) expect(r.id).toMatch(/-abc123$/);
    const demo = db.prepare("SELECT COUNT(*) AS n FROM family_tasks WHERE veteran_id = 'vet-demo' AND category = 'SPOUSE_CAREER'").get() as { n: number };
    expect(demo.n).toBe(2);
    db.close();
  });
});
