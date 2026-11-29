import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { seedDatabase } from "./seed";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS veteran_profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  branch TEXT NOT NULL CHECK (branch IN ('ARMY','NAVY','AIR_FORCE')),
  cadre TEXT NOT NULL CHECK (cadre IN ('OFFICER','JCO','OR')),
  role_family TEXT NOT NULL,
  years_of_service INTEGER NOT NULL CHECK (years_of_service BETWEEN 0 AND 45),
  task_ids TEXT NOT NULL DEFAULT '[]',
  civilian_title TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  competencies TEXT NOT NULL DEFAULT '[]',
  bullets TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED')),
  consent_given INTEGER NOT NULL DEFAULT 0 CHECK (consent_given IN (0,1)),
  share_family_progress INTEGER NOT NULL DEFAULT 1 CHECK (share_family_progress IN (0,1)),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  employer TEXT NOT NULL,
  location TEXT NOT NULL,
  sector TEXT NOT NULL,
  family_id TEXT NOT NULL,
  required_skills TEXT NOT NULL,
  salary_range_lpa TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 1 CHECK (verified IN (0,1)),
  source_type TEXT NOT NULL DEFAULT 'curated_demo' CHECK (source_type IN ('curated_demo','dgr_reference','partner_feed')),
  last_verified_at TEXT NOT NULL DEFAULT '2026-11-20',
  zero_fee_verified INTEGER NOT NULL DEFAULT 1 CHECK (zero_fee_verified IN (0,1)),
  source_url TEXT
);

CREATE TABLE IF NOT EXISTS reskilling_courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  duration_weeks INTEGER NOT NULL,
  teaches_skills TEXT NOT NULL,
  eligibility_note TEXT NOT NULL,
  cadres TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'curated_demo' CHECK (source_type IN ('curated_demo','dgr_reference','partner_feed')),
  last_verified_at TEXT NOT NULL DEFAULT '2026-11-20',
  zero_fee_verified INTEGER NOT NULL DEFAULT 1 CHECK (zero_fee_verified IN (0,1))
);

CREATE TABLE IF NOT EXISTS mentors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  from_branch TEXT NOT NULL,
  from_role TEXT NOT NULL,
  to_role TEXT NOT NULL,
  employer TEXT NOT NULL,
  skills TEXT NOT NULL,
  bio TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mentorship_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mentor_id TEXT NOT NULL REFERENCES mentors(id),
  veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TEXT NOT NULL,
  UNIQUE (mentor_id, veteran_id)
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT NOT NULL REFERENCES jobs(id),
  veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
  kind TEXT NOT NULL CHECK (kind IN ('APPLICATION','EMPLOYER_INVITE')),
  status TEXT NOT NULL DEFAULT 'SUBMITTED',
  created_at TEXT NOT NULL,
  UNIQUE (job_id, veteran_id, kind)
);

CREATE TABLE IF NOT EXISTS family_tasks (
  id TEXT PRIMARY KEY,
  veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS impact_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('EMPLOYER_CONNECTION','PATHWAY_STARTED','INTERVIEW_SCHEDULED','PLACEMENT_REPORTED','MENTOR_REQUESTED')),
  veteran_id TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (type, veteran_id, ref_id)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('veteran','employer','family')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_status ON veteran_profiles(status);
CREATE INDEX IF NOT EXISTS idx_family_vet ON family_tasks(veteran_id);
CREATE INDEX IF NOT EXISTS idx_impact_type ON impact_events(type);
`;

type DbGlobal = typeof globalThis & { __secondMissionDb?: DatabaseSync };

function resolveDbPath(): string {
  return process.env.SECONDMISSION_DB ?? path.join(process.cwd(), "data", "secondmission.db");
}

/** Columns added after the first release; applied to databases created earlier. */
const PROVENANCE_COLUMNS: ReadonlyArray<readonly [column: string, ddl: string]> = [
  [
    "source_type",
    "TEXT NOT NULL DEFAULT 'curated_demo' CHECK (source_type IN ('curated_demo','dgr_reference','partner_feed'))",
  ],
  ["last_verified_at", "TEXT NOT NULL DEFAULT '2026-11-20'"],
  ["zero_fee_verified", "INTEGER NOT NULL DEFAULT 1 CHECK (zero_fee_verified IN (0,1))"],
];

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === column);
}

/** Idempotent, additive migrations so existing databases keep working. */
export function migrateSchema(db: DatabaseSync): void {
  for (const table of ["jobs", "reskilling_courses"]) {
    for (const [column, ddl] of PROVENANCE_COLUMNS) {
      if (!hasColumn(db, table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
    }
  }
  // Optional link to the original listing, set only by the offline job-sync CLI.
  if (!hasColumn(db, "jobs", "source_url")) db.exec("ALTER TABLE jobs ADD COLUMN source_url TEXT");
}

/** Creates missing tables, then upgrades older databases in place. */
export function initializeSchema(db: DatabaseSync): void {
  db.exec(SCHEMA);
  migrateSchema(db);
}

function openDatabase(): DatabaseSync {
  const dbPath = resolveDbPath();
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  initializeSchema(db);
  seedDatabase(db);
  return db;
}

/** Lazy singleton, cached on globalThis so Next.js dev HMR reuses one handle. */
export function getDb(): DatabaseSync {
  const g = globalThis as DbGlobal;
  g.__secondMissionDb ??= openDatabase();
  return g.__secondMissionDb;
}

export interface RunResult {
  changes: number;
  lastInsertRowid: number;
}

/** Executes a write statement; BigInt driver values become plain numbers. */
export function run(sql: string, ...params: SQLInputValue[]): RunResult {
  const result = getDb().prepare(sql).run(...params);
  return {
    changes: Number(result.changes),
    lastInsertRowid: Number(result.lastInsertRowid),
  };
}

export function all<T>(sql: string, ...params: SQLInputValue[]): T[] {
  return getDb().prepare(sql).all(...params) as T[];
}

export function get<T>(sql: string, ...params: SQLInputValue[]): T | undefined {
  return getDb().prepare(sql).get(...params) as T | undefined;
}

/** Runs a COUNT-style query and returns a safe JSON number. */
export function count(sql: string, ...params: SQLInputValue[]): number {
  const row = get<{ n: number | bigint }>(sql, ...params);
  return Number(row?.n ?? 0);
}
