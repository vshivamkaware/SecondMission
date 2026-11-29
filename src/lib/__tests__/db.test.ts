process.env.SECONDMISSION_DB = ":memory:";

import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { all, count, getDb, initializeSchema, run } from "../db";
import { seedDatabase } from "../seed";

const TABLES = [
  "veteran_profiles",
  "jobs",
  "reskilling_courses",
  "mentors",
  "family_tasks",
  "impact_events",
] as const;

const snapshot = (): Record<string, number> =>
  Object.fromEntries(TABLES.map((t) => [t, count(`SELECT COUNT(*) AS n FROM ${t}`)]));

describe("database", () => {
  it("seeds the demo ecosystem required by the brief", () => {
    getDb();
    const counts = snapshot();
    expect(counts.veteran_profiles).toBeGreaterThanOrEqual(1);
    expect(counts.jobs).toBeGreaterThanOrEqual(10);
    expect(counts.reskilling_courses).toBeGreaterThanOrEqual(8);
    expect(counts.mentors).toBeGreaterThanOrEqual(6);
    expect(counts.family_tasks).toBe(10);
  });

  it("seeds idempotently", () => {
    const before = snapshot();
    seedDatabase(getDb());
    seedDatabase(getDb());
    expect(snapshot()).toEqual(before);
  });

  it("returns plain numbers for write results so JSON serialisation is safe", () => {
    const result = run(
      "INSERT INTO impact_events (type, veteran_id, ref_id, created_at) VALUES ('PATHWAY_STARTED', 'test', 'ref-1', '2026-01-01T00:00:00.000Z')",
    );
    expect(typeof result.changes).toBe("number");
    expect(typeof result.lastInsertRowid).toBe("number");
    expect(() => JSON.stringify(result)).not.toThrow();
  });

  it("seeds provenance on every job and course, with DGR references marked as such", () => {
    const rows = [
      ...all<{ source_type: string; last_verified_at: string; zero_fee_verified: number }>("SELECT * FROM jobs"),
      ...all<{ source_type: string; last_verified_at: string; zero_fee_verified: number }>("SELECT * FROM reskilling_courses"),
    ];
    for (const r of rows) {
      expect(["curated_demo", "dgr_reference", "partner_feed"]).toContain(r.source_type);
      expect(r.last_verified_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect([0, 1]).toContain(r.zero_fee_verified);
    }
    const dgr = all<{ id: string }>("SELECT id FROM reskilling_courses WHERE source_type = 'dgr_reference'");
    expect(dgr.map((c) => c.id)).toContain("course-dgr-scm");
    expect(count("SELECT COUNT(*) AS n FROM jobs WHERE source_type != 'curated_demo'")).toBe(0);
  });

  it("upgrades a pre-provenance database in place without losing rows, and is repeatable", () => {
    const legacy = new DatabaseSync(":memory:");
    legacy.exec(`
      CREATE TABLE jobs (id TEXT PRIMARY KEY, title TEXT NOT NULL, employer TEXT NOT NULL, location TEXT NOT NULL,
        sector TEXT NOT NULL, family_id TEXT NOT NULL, required_skills TEXT NOT NULL, salary_range_lpa TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE reskilling_courses (id TEXT PRIMARY KEY, title TEXT NOT NULL, provider TEXT NOT NULL,
        duration_weeks INTEGER NOT NULL, teaches_skills TEXT NOT NULL, eligibility_note TEXT NOT NULL, cadres TEXT NOT NULL);
      INSERT INTO jobs VALUES ('old-job','Old Role','Acme','Pune','Logistics','SUPPLY_CHAIN','[]','10-12',1);
      INSERT INTO reskilling_courses VALUES ('course-dgr-scm','Old title','Old provider',4,'[]','old note','[]');
    `);

    initializeSchema(legacy);
    initializeSchema(legacy);
    seedDatabase(legacy);

    const job = { ...(legacy.prepare("SELECT title, source_type, last_verified_at, zero_fee_verified FROM jobs WHERE id = 'old-job'").get() as object) };
    expect(job).toEqual({ title: "Old Role", source_type: "curated_demo", last_verified_at: "2026-11-20", zero_fee_verified: 1 });

    // Existing course content is kept; only provenance is refreshed from the seed.
    const course = { ...(legacy.prepare("SELECT title, source_type FROM reskilling_courses WHERE id = 'course-dgr-scm'").get() as object) };
    expect(course).toEqual({ title: "Old title", source_type: "dgr_reference" });
    legacy.close();
  });

  it("enforces constraints at the database level", () => {
    expect(() => run("UPDATE veteran_profiles SET status = 'HIDDEN' WHERE id = 'vet-demo'")).toThrow();
    expect(() =>
      run("INSERT INTO applications (job_id, veteran_id, kind, created_at) VALUES ('missing-job', 'vet-demo', 'APPLICATION', 'x')"),
    ).toThrow();
  });
});
