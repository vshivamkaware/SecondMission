process.env.SECONDMISSION_DB = ":memory:";

import { describe, expect, it } from "vitest";
import { count, getDb, run } from "../db";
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
    expect(counts.family_tasks).toBe(8);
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

  it("enforces constraints at the database level", () => {
    expect(() => run("UPDATE veteran_profiles SET status = 'HIDDEN' WHERE id = 'vet-demo'")).toThrow();
    expect(() =>
      run("INSERT INTO applications (job_id, veteran_id, kind, created_at) VALUES ('missing-job', 'vet-demo', 'APPLICATION', 'x')"),
    ).toThrow();
  });
});
