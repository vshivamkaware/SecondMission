import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initializeSchema } from "../db";
import type { NormalizedJob } from "../job-feed";
import { fetchFeed, parseArgs, runJobSync, upsertJobs } from "../job-sync";
import { seedDatabase } from "../seed";

const SAMPLE = "examples/jobs-feed.sample.json";

function freshDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  initializeSchema(db);
  seedDatabase(db);
  return db;
}

const jobCount = (db: DatabaseSync): number => Number((db.prepare("SELECT COUNT(*) AS n FROM jobs").get() as { n: number | bigint }).n);

const job = (overrides: Partial<NormalizedJob> = {}): NormalizedJob => ({
  id: "job-test-1",
  title: "Test Role",
  employer: "Test Co",
  location: "Pune",
  sector: "Logistics",
  familyId: "SUPPLY_CHAIN",
  requiredSkills: ["Warehouse Operations"],
  salaryRangeLpa: "8-10",
  verified: false,
  sourceType: "partner_feed",
  sourceUrl: "https://example.com/j/1",
  lastVerifiedAt: "2026-11-25",
  zeroFeeVerified: false,
  ...overrides,
});

const jsonResponse = (body: unknown, init: ResponseInit = {}): Response =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    ...init,
  });

afterEach(() => vi.unstubAllGlobals());

describe("parseArgs", () => {
  it("requires exactly one of --input or --url", () => {
    expect(parseArgs([])).toMatchObject({ ok: false });
    expect(parseArgs(["--input", "a.json", "--url", "https://x.test/f.json"])).toMatchObject({ ok: false });
    expect(parseArgs(["--input", "a.json"])).toMatchObject({ ok: true });
    expect(parseArgs(["--url", "https://x.test/f.json"])).toMatchObject({ ok: true });
  });

  it("defaults to the safest behaviour", () => {
    const parsed = parseArgs(["--input", "a.json"]);
    expect(parsed).toEqual({
      ok: true,
      value: { input: "a.json", sourceType: "partner_feed", dryRun: false, overwriteDemo: false, strict: false, help: false },
    });
  });

  it("parses flags and validates values", () => {
    const parsed = parseArgs(["--input", "a.json", "--dry-run", "--strict", "--overwrite-demo", "--source-type", "dgr_reference", "--db", "x.db"]);
    expect(parsed).toMatchObject({ ok: true, value: { dryRun: true, strict: true, overwriteDemo: true, sourceType: "dgr_reference", db: "x.db" } });
    expect(parseArgs(["--input", "a.json", "--source-type", "scraped"])).toMatchObject({ ok: false });
    expect(parseArgs(["--input"])).toMatchObject({ ok: false });
    expect(parseArgs(["--input", "a.json", "--nope"])).toMatchObject({ ok: false, error: "Unknown option: --nope" });
    expect(parseArgs(["--help"])).toMatchObject({ ok: true, value: { help: true } });
  });
});

describe("fetchFeed (explicit --url only; fetch is always injected here)", () => {
  it("fetches https JSON with no redirects and a timeout signal", async () => {
    const fake = vi.fn(async () => jsonResponse({ jobs: [] }));
    const data = await fetchFeed("https://feeds.example.com/jobs.json", fake as unknown as typeof fetch);
    expect(data).toEqual({ jobs: [] });
    const [url, init] = fake.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe("https://feeds.example.com/jobs.json");
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ["http://feeds.example.com/jobs.json", /https/],
    ["https://user:pw@feeds.example.com/jobs.json", /credentials/],
    ["not a url", /valid URL/],
    ["file:///etc/passwd", /https/],
  ])("refuses %s before any request", async (url, message) => {
    const fake = vi.fn();
    await expect(fetchFeed(url, fake as unknown as typeof fetch)).rejects.toThrow(message);
    expect(fake).not.toHaveBeenCalled();
  });

  it("rejects error statuses, non-JSON content, oversize bodies and invalid JSON", async () => {
    const f = (r: Response) => vi.fn(async () => r) as unknown as typeof fetch;
    await expect(fetchFeed("https://x.test/f", f(new Response("no", { status: 503 })))).rejects.toThrow(/HTTP 503/);
    await expect(fetchFeed("https://x.test/f", f(new Response("<html>", { headers: { "content-type": "text/html" } })))).rejects.toThrow(/JSON/);
    await expect(
      fetchFeed("https://x.test/f", f(jsonResponse("{}", { headers: { "content-type": "application/json", "content-length": "9999999" } }))),
    ).rejects.toThrow(/2 MB/);
    await expect(fetchFeed("https://x.test/f", f(jsonResponse(`"${"a".repeat(2_000_001)}"`)))).rejects.toThrow(/2 MB/);
    await expect(fetchFeed("https://x.test/f", f(jsonResponse("{not json")))).rejects.toThrow(/not valid JSON/);
  });
});

describe("upsertJobs", () => {
  it("inserts, then updates in place, and reports counts", () => {
    const db = freshDb();
    const before = jobCount(db);
    expect(upsertJobs(db, [job(), job({ id: "job-test-2", title: "Second" })], { overwriteDemo: false })).toEqual({ inserted: 2, updated: 0, skippedDemo: [] });
    expect(jobCount(db)).toBe(before + 2);

    expect(upsertJobs(db, [job({ title: "Renamed", zeroFeeVerified: true })], { overwriteDemo: false })).toEqual({ inserted: 0, updated: 1, skippedDemo: [] });
    const row = db.prepare("SELECT title, source_type, source_url, last_verified_at, zero_fee_verified, verified, required_skills FROM jobs WHERE id = 'job-test-1'").get() as Record<string, unknown>;
    expect({ ...row }).toEqual({
      title: "Renamed", source_type: "partner_feed", source_url: "https://example.com/j/1",
      last_verified_at: "2026-11-25", zero_fee_verified: 1, verified: 0, required_skills: '["Warehouse Operations"]',
    });
    expect(jobCount(db)).toBe(before + 2);
  });

  it("never overwrites seeded demo jobs unless explicitly allowed", () => {
    const db = freshDb();
    const clash = job({ id: "job-flipkart-scm", title: "Hijacked" });
    expect(upsertJobs(db, [clash], { overwriteDemo: false })).toEqual({ inserted: 0, updated: 0, skippedDemo: ["job-flipkart-scm"] });
    expect((db.prepare("SELECT title FROM jobs WHERE id = 'job-flipkart-scm'").get() as { title: string }).title).toBe("Supply Chain Operations Lead");

    expect(upsertJobs(db, [clash], { overwriteDemo: true })).toMatchObject({ updated: 1, skippedDemo: [] });
    expect((db.prepare("SELECT title FROM jobs WHERE id = 'job-flipkart-scm'").get() as { title: string }).title).toBe("Hijacked");
  });

  it("re-seeding does not revert a demo row that a feed has taken over", () => {
    const db = freshDb();
    upsertJobs(db, [job({ id: "job-flipkart-scm", title: "Taken over" })], { overwriteDemo: true });
    seedDatabase(db);
    const row = db.prepare("SELECT title, source_type FROM jobs WHERE id = 'job-flipkart-scm'").get() as { title: string; source_type: string };
    expect({ ...row }).toEqual({ title: "Taken over", source_type: "partner_feed" });
  });

  it("is atomic: a failing row rolls back the whole batch", () => {
    const db = freshDb();
    const before = jobCount(db);
    const bad = job({ id: "job-test-bad", sourceType: "bogus" as never });
    expect(() => upsertJobs(db, [job(), bad], { overwriteDemo: false })).toThrow();
    expect(jobCount(db)).toBe(before);
  });
});

describe("runJobSync", () => {
  const capture = () => {
    const lines: string[] = [];
    return { lines, log: (l: string) => lines.push(l) };
  };

  it("dry run validates the sample feed without ever opening the database or the network", async () => {
    const network = vi.fn(() => {
      throw new Error("network must not be used for --input");
    });
    vi.stubGlobal("fetch", network);
    const getDb = vi.fn(() => freshDb());
    const { lines, log } = capture();
    const code = await runJobSync(["--input", SAMPLE, "--dry-run"], { getDb, today: "2026-11-29", log });
    expect(code).toBe(0);
    expect(getDb).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
    expect(lines.join("\n")).toContain("Accepted 3, rejected 0.");
    expect(lines.join("\n")).toContain("no network access");
    expect(lines.join("\n")).toContain("Dry run");
  });

  it("writes the sample feed with provenance, source URL and conservative fee flags, then updates idempotently", async () => {
    vi.stubGlobal("fetch", vi.fn(() => { throw new Error("no network"); }));
    const db = freshDb();
    const before = jobCount(db);
    const first = capture();
    expect(await runJobSync(["--input", SAMPLE, "--source-type", "curated_demo"], { getDb: () => db, today: "2026-11-29", log: first.log })).toBe(0);
    expect(first.lines.join("\n")).toContain("Inserted 3, updated 0.");
    expect(jobCount(db)).toBe(before + 3);

    const rows = db.prepare("SELECT id, source_type, source_url, last_verified_at, zero_fee_verified, verified, required_skills FROM jobs WHERE employer LIKE 'Example %' ORDER BY id").all() as Record<string, unknown>[];
    expect(rows).toHaveLength(3);
    const planner = rows.find((r) => r.id === "job-example-fleet-planner");
    expect({ ...planner }).toMatchObject({
      source_type: "curated_demo",
      source_url: "https://example.com/careers/fleet-route-planner?ref=veterans",
      last_verified_at: "2026-11-29",
      zero_fee_verified: 0,
      verified: 0,
      required_skills: '["Route Optimization","Fleet Management","Data Analysis"]',
    });
    expect(rows.every((r) => r.verified === 0)).toBe(true);

    const second = capture();
    await runJobSync(["--input", SAMPLE, "--source-type", "curated_demo"], { getDb: () => db, today: "2026-11-30", log: second.log });
    expect(second.lines.join("\n")).toContain("Inserted 0, updated 3.");
    expect(jobCount(db)).toBe(before + 3);
  });

  it("skips seeded demo jobs by default and says so", async () => {
    const db = freshDb();
    const feed = JSON.stringify([{ id: "job-flipkart-scm", title: "X", employer: "Y", location: "Z", sector: "S", requiredSkills: ["erp"] }]);
    const { lines, log } = capture();
    const code = await runJobSync(["--input", "feed.json"], { getDb: () => db, readFile: () => feed, today: "2026-11-29", log });
    expect(code).toBe(0);
    expect(lines.join("\n")).toContain("Skipped 1 seeded demo job(s)");
  });

  it("reports rejected entries and exits 1 only with --strict", async () => {
    const feed = JSON.stringify({ jobs: [{ title: "No skills", employer: "E", location: "L", sector: "S", requiredSkills: ["juggling"] }] });
    const run = async (extra: string[]) => {
      const { lines, log } = capture();
      const code = await runJobSync(["--input", "f.json", "--dry-run", ...extra], { getDb: () => freshDb(), readFile: () => feed, today: "2026-11-29", log });
      return { code, text: lines.join("\n") };
    };
    const lenient = await run([]);
    expect(lenient.code).toBe(0);
    expect(lenient.text).toContain('rejected #1 "No skills": unknown skills');
    expect((await run(["--strict"])).code).toBe(1);
  });

  it("fails cleanly (exit 1, no throw) on bad usage, missing files, invalid JSON and malformed feeds", async () => {
    const run = async (argv: string[], readFile?: (p: string) => string) => {
      const { lines, log } = capture();
      const code = await runJobSync(argv, { getDb: () => freshDb(), readFile, today: "2026-11-29", log });
      return { code, text: lines.join("\n") };
    };
    expect((await run([])).code).toBe(1);
    expect((await run(["--input", "missing.json"])).code).toBe(1);
    expect((await run(["--input", "f.json"], () => "{broken")).text).toContain("not valid JSON");
    expect((await run(["--input", "f.json"], () => '{"nope": 1}')).text).toContain("array of jobs");
    expect((await run(["--help"])).code).toBe(0);
  });

  it("uses the network only for an explicit --url, through the injected fetch", async () => {
    const global = vi.fn(() => { throw new Error("global fetch must not be used"); });
    vi.stubGlobal("fetch", global);
    const fake = vi.fn(async () => jsonResponse({ jobs: [{ title: "T", employer: "E", location: "L", sector: "S", requiredSkills: ["warehouse"], zeroFeeVerified: true }] }));
    const db = freshDb();
    const { lines, log } = capture();
    const code = await runJobSync(["--url", "https://feeds.example.com/jobs.json?token=secret"], { getDb: () => db, fetchImpl: fake as unknown as typeof fetch, today: "2026-11-29", log });
    expect(code).toBe(0);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(global).not.toHaveBeenCalled();
    const text = lines.join("\n");
    expect(text).toContain("https://feeds.example.com (explicit --url; network access)");
    expect(text).not.toContain("secret"); // query strings may hold tokens and are never logged
    expect(text).toContain("Inserted 1");
  });

  it("refuses a non-https --url without touching the network", async () => {
    const fake = vi.fn();
    const { lines, log } = capture();
    const code = await runJobSync(["--url", "http://feeds.example.com/jobs.json"], { getDb: () => freshDb(), fetchImpl: fake as unknown as typeof fetch, log });
    expect(code).toBe(1);
    expect(fake).not.toHaveBeenCalled();
    expect(lines.join("\n")).toContain("https");
  });
});
