import fs from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import type { SourceType } from "../types/domain";
import { normalizeFeed, type NormalizedJob } from "./job-feed";
import { SEED_JOB_IDS } from "./seed";

/**
 * Offline job-feed sync: reads a normalised JSON feed that the operator supplies and upserts it into SQLite.
 *
 * Safety rules (see docs/job-sync.md):
 *  - Nothing is scraped. A feed is a JSON file, or an explicit https `--url` to a JSON endpoint the operator may use.
 *  - Nothing here is imported by any page, API route, build step or test run that needs the network.
 *  - The seeded demo jobs are never overwritten unless `--overwrite-demo` is passed.
 */

const MAX_FEED_BYTES = 2_000_000;
const FETCH_TIMEOUT_MS = 15_000;
const SOURCE_TYPES: readonly SourceType[] = ["curated_demo", "dgr_reference", "partner_feed"];

export const USAGE = `Usage: npm run jobs:sync -- (--input <file.json> | --url <https-url>) [options]

Reads a normalised job feed and upserts it into the SecondMission database.
Never scrapes: the feed is a JSON file you supply, or an https URL you explicitly pass.

Options:
  --input <file>        Local JSON feed (no network access).
  --url <https-url>     Fetch a JSON feed over https (the only option that uses the network).
  --source-type <type>  curated_demo | dgr_reference | partner_feed (default: partner_feed).
  --dry-run             Validate and report; do not open or write the database.
  --overwrite-demo      Allow the feed to replace the seeded demo jobs (default: skipped).
  --strict              Exit with code 1 if any entry is rejected.
  --db <path>           SQLite file (default: data/secondmission.db, or $SECONDMISSION_DB).
  --help                Show this help.`;

export interface SyncOptions {
  input?: string;
  url?: string;
  sourceType: SourceType;
  dryRun: boolean;
  overwriteDemo: boolean;
  strict: boolean;
  db?: string;
  help: boolean;
}

export type ParsedArgs = { ok: true; value: SyncOptions } | { ok: false; error: string };

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const value: SyncOptions = { sourceType: "partner_feed", dryRun: false, overwriteDemo: false, strict: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = (): string | undefined => argv[++i];
    switch (arg) {
      case "--input": {
        const v = next();
        if (!v) return { ok: false, error: "--input needs a file path" };
        value.input = v;
        break;
      }
      case "--url": {
        const v = next();
        if (!v) return { ok: false, error: "--url needs an https URL" };
        value.url = v;
        break;
      }
      case "--db": {
        const v = next();
        if (!v) return { ok: false, error: "--db needs a file path" };
        value.db = v;
        break;
      }
      case "--source-type": {
        const v = next();
        if (!v || !(SOURCE_TYPES as readonly string[]).includes(v)) return { ok: false, error: `--source-type must be one of ${SOURCE_TYPES.join(", ")}` };
        value.sourceType = v as SourceType;
        break;
      }
      case "--dry-run": value.dryRun = true; break;
      case "--overwrite-demo": value.overwriteDemo = true; break;
      case "--strict": value.strict = true; break;
      case "--help": case "-h": value.help = true; break;
      default: return { ok: false, error: `Unknown option: ${arg}` };
    }
  }
  if (value.help) return { ok: true, value };
  if (Boolean(value.input) === Boolean(value.url)) return { ok: false, error: "Provide exactly one of --input or --url" };
  return { ok: true, value };
}

/** Fetches a JSON feed over https with a timeout, a size limit, and no redirects. Network use happens only here. */
export async function fetchFeed(rawUrl: string, fetchImpl: typeof fetch = fetch): Promise<unknown> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("--url is not a valid URL");
  }
  if (url.protocol !== "https:") throw new Error("--url must use https");
  if (url.username || url.password) throw new Error("--url must not contain credentials");

  const response = await fetchImpl(url, {
    redirect: "error",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Feed server responded with HTTP ${response.status}`);
  if (!/json/i.test(response.headers.get("content-type") ?? "")) throw new Error("Feed must be served as JSON (content-type application/json)");
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_FEED_BYTES) throw new Error("Feed is larger than the 2 MB limit");
  const text = await response.text();
  if (text.length > MAX_FEED_BYTES) throw new Error("Feed is larger than the 2 MB limit");
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Feed is not valid JSON");
  }
}

export interface UpsertResult {
  inserted: number;
  updated: number;
  /** Seeded demo jobs left untouched because --overwrite-demo was not given. */
  skippedDemo: string[];
}

export function upsertJobs(db: DatabaseSync, jobs: readonly NormalizedJob[], options: { overwriteDemo: boolean }): UpsertResult {
  const exists = db.prepare("SELECT 1 AS found FROM jobs WHERE id = ?");
  const upsert = db.prepare(
    `INSERT INTO jobs (id, title, employer, location, sector, family_id, required_skills, salary_range_lpa, verified,
       source_type, source_url, last_verified_at, zero_fee_verified)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, employer = excluded.employer, location = excluded.location,
       sector = excluded.sector, family_id = excluded.family_id, required_skills = excluded.required_skills,
       salary_range_lpa = excluded.salary_range_lpa, verified = excluded.verified, source_type = excluded.source_type,
       source_url = excluded.source_url, last_verified_at = excluded.last_verified_at, zero_fee_verified = excluded.zero_fee_verified`,
  );
  const result: UpsertResult = { inserted: 0, updated: 0, skippedDemo: [] };

  db.exec("BEGIN");
  try {
    for (const job of jobs) {
      if (SEED_JOB_IDS.has(job.id) && !options.overwriteDemo) {
        result.skippedDemo.push(job.id);
        continue;
      }
      const existed = exists.get(job.id) !== undefined;
      upsert.run(
        job.id, job.title, job.employer, job.location, job.sector, job.familyId, JSON.stringify(job.requiredSkills),
        job.salaryRangeLpa, job.verified ? 1 : 0, job.sourceType, job.sourceUrl, job.lastVerifiedAt, job.zeroFeeVerified ? 1 : 0,
      );
      if (existed) result.updated += 1;
      else result.inserted += 1;
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return result;
}

export interface SyncDeps {
  /** Opens the database lazily, so a dry run never creates or touches a database file. */
  getDb: () => DatabaseSync | Promise<DatabaseSync>;
  fetchImpl?: typeof fetch;
  readFile?: (path: string) => string;
  /** YYYY-MM-DD; injected for deterministic tests. */
  today?: string;
  log?: (line: string) => void;
}

/** Runs the whole workflow and returns the process exit code. */
export async function runJobSync(argv: readonly string[], deps: SyncDeps): Promise<number> {
  const log = deps.log ?? ((line: string) => console.log(line));
  const parsed = parseArgs(argv);
  if (!parsed.ok) {
    log(`Error: ${parsed.error}\n\n${USAGE}`);
    return 1;
  }
  const opts = parsed.value;
  if (opts.help) {
    log(USAGE);
    return 0;
  }

  let raw: unknown;
  try {
    if (opts.input) {
      log(`Source: local file ${opts.input} (no network access)`);
      raw = JSON.parse((deps.readFile ?? ((p: string) => fs.readFileSync(p, "utf8")))(opts.input));
    } else {
      const host = new URL(opts.url as string).host;
      log(`Source: https://${host} (explicit --url; network access)`);
      raw = await fetchFeed(opts.url as string, deps.fetchImpl);
    }
  } catch (error) {
    log(`Error: ${error instanceof SyntaxError ? "feed is not valid JSON" : (error as Error).message}`);
    return 1;
  }

  const today = deps.today ?? new Date().toISOString().slice(0, 10);
  let report;
  try {
    report = normalizeFeed(raw, { today, defaultSourceType: opts.sourceType });
  } catch (error) {
    log(`Error: ${(error as Error).message}`);
    return 1;
  }

  log(`Accepted ${report.accepted.length}, rejected ${report.rejected.length}.`);
  for (const r of report.rejected) log(`  rejected #${r.index + 1}${r.title ? ` "${r.title}"` : ""}: ${r.reason}`);

  if (opts.dryRun) {
    log("Dry run: the database was not opened and nothing was written.");
  } else if (report.accepted.length > 0) {
    const { inserted, updated, skippedDemo } = upsertJobs(await deps.getDb(), report.accepted, { overwriteDemo: opts.overwriteDemo });
    log(`Inserted ${inserted}, updated ${updated}.`);
    if (skippedDemo.length > 0) log(`Skipped ${skippedDemo.length} seeded demo job(s) (use --overwrite-demo to replace): ${skippedDemo.join(", ")}`);
  } else {
    log("Nothing to write.");
  }
  return opts.strict && report.rejected.length > 0 ? 1 : 0;
}
