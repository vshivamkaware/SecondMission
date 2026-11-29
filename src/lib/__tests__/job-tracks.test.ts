import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { matchesTrackAndTags } from "../job-filters";
import { initializeSchema } from "../db";
import { seedDatabase } from "../seed";
import { INCLUSION_TAGS } from "../taxonomy";
import { parseRoleInput } from "../validate";

const roleBody = {
  title: "Network Planning Fellow",
  location: "Gurugram",
  sector: "Logistics",
  familyId: "SUPPLY_CHAIN",
  requiredSkills: ["Route Optimization", "Demand Forecasting", "Data Analysis"],
  salaryRangeLpa: "3-5",
};

describe("role track and inclusion filter", () => {
  const fellowship = { roleTrack: "PRE_EXIT_FELLOWSHIP", inclusionTags: ["Women Veterans", "Agniveer-Friendly"] } as const;
  const fullTime = { roleTrack: "FULL_TIME", inclusionTags: [] } as const;

  it("filters by track", () => {
    expect(matchesTrackAndTags(fellowship, "ALL", [])).toBe(true);
    expect(matchesTrackAndTags(fellowship, "PRE_EXIT_FELLOWSHIP", [])).toBe(true);
    expect(matchesTrackAndTags(fellowship, "FULL_TIME", [])).toBe(false);
    expect(matchesTrackAndTags(fullTime, "FULL_TIME", [])).toBe(true);
    expect(matchesTrackAndTags(fullTime, "PRE_EXIT_FELLOWSHIP", [])).toBe(false);
  });

  it("treats selected inclusion tags as any-of, so more tags widen the list", () => {
    expect(matchesTrackAndTags(fellowship, "ALL", ["Women Veterans"])).toBe(true);
    expect(matchesTrackAndTags(fellowship, "ALL", ["PwD-Inclusive"])).toBe(false);
    expect(matchesTrackAndTags(fellowship, "ALL", ["PwD-Inclusive", "Agniveer-Friendly"])).toBe(true);
    expect(matchesTrackAndTags(fullTime, "ALL", ["Women Veterans"])).toBe(false);
  });

  it("combines track and tags", () => {
    expect(matchesTrackAndTags(fellowship, "FULL_TIME", ["Women Veterans"])).toBe(false);
    expect(matchesTrackAndTags(fellowship, "PRE_EXIT_FELLOWSHIP", ["Women Veterans"])).toBe(true);
  });
});

describe("posted role validation for track and tags", () => {
  it("defaults to a full-time role with no tags", () => {
    const parsed = parseRoleInput(roleBody);
    expect(parsed.ok && parsed.value).toMatchObject({ roleTrack: "FULL_TIME", inclusionTags: [] });
  });

  it("accepts a fellowship with known tags and removes duplicates", () => {
    const parsed = parseRoleInput({ ...roleBody, roleTrack: "PRE_EXIT_FELLOWSHIP", inclusionTags: ["PwD-Inclusive", "PwD-Inclusive", "Women Veterans"] });
    expect(parsed.ok && parsed.value).toMatchObject({ roleTrack: "PRE_EXIT_FELLOWSHIP", inclusionTags: ["PwD-Inclusive", "Women Veterans"] });
  });

  it("rejects an unknown track, unknown tag or a tag list that is not a list", () => {
    expect(parseRoleInput({ ...roleBody, roleTrack: "INTERNSHIP" }).ok).toBe(false);
    expect(parseRoleInput({ ...roleBody, inclusionTags: ["Everyone"] }).ok).toBe(false);
    expect(parseRoleInput({ ...roleBody, inclusionTags: "Women Veterans" }).ok).toBe(false);
    expect(parseRoleInput({ ...roleBody, inclusionTags: [...INCLUSION_TAGS, "Women Veterans"] }).ok).toBe(false);
  });
});

describe("seeded tracks and the upgrade", () => {
  it("seeds at least three 12-week pre-exit fellowships and inclusion-tagged roles", () => {
    const db = new DatabaseSync(":memory:");
    initializeSchema(db);
    seedDatabase(db);
    const rows = db.prepare("SELECT id, title, role_track, inclusion_tags FROM jobs").all() as { id: string; title: string; role_track: string; inclusion_tags: string }[];
    const fellowships = rows.filter((r) => r.role_track === "PRE_EXIT_FELLOWSHIP");
    expect(fellowships.length).toBeGreaterThanOrEqual(3);
    for (const f of fellowships) expect(f.title).toMatch(/12 weeks/);
    const tagged = rows.filter((r) => (JSON.parse(r.inclusion_tags) as string[]).length > 0);
    expect(tagged.length).toBeGreaterThanOrEqual(5);
    for (const r of tagged) for (const tag of JSON.parse(r.inclusion_tags) as string[]) expect(INCLUSION_TAGS as readonly string[]).toContain(tag);
    for (const tag of INCLUSION_TAGS) expect(tagged.some((r) => (JSON.parse(r.inclusion_tags) as string[]).includes(tag)), tag).toBe(true);
    db.close();
  });

  it("adds the columns to an older jobs table with safe defaults", () => {
    const db = new DatabaseSync(":memory:");
    initializeSchema(db);
    db.exec("INSERT INTO jobs (id, title, employer, location, sector, family_id, required_skills, salary_range_lpa) VALUES ('job-old','Old','Co','City','Logistics','SUPPLY_CHAIN','[]','5–8')");
    // Pretend the track columns never existed.
    db.exec("ALTER TABLE jobs DROP COLUMN role_track");
    db.exec("ALTER TABLE jobs DROP COLUMN inclusion_tags");
    initializeSchema(db);
    expect(db.prepare("SELECT role_track, inclusion_tags FROM jobs WHERE id = 'job-old'").get()).toMatchObject({ role_track: "FULL_TIME", inclusion_tags: "[]" });
    expect(() => db.exec("UPDATE jobs SET role_track = 'GIG' WHERE id = 'job-old'")).toThrow();
    db.close();
  });
});
