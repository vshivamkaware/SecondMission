import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { seedDatabase } from "./seed";

const APPLICATIONS_DDL = `
CREATE TABLE applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT NOT NULL REFERENCES jobs(id),
  veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
  kind TEXT NOT NULL CHECK (kind IN ('APPLICATION','EMPLOYER_INVITE')),
  status TEXT NOT NULL DEFAULT 'SUBMITTED',
  created_at TEXT NOT NULL,
  actor_id TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT '',
  interview_mode TEXT CHECK (interview_mode IN ('VIDEO','ONSITE','PHONE')),
  proposed_window TEXT,
  UNIQUE (job_id, veteran_id, kind, actor_id)
);
`;

const USERS_DDL = `
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('veteran','employer','family','provider','organization','admin')),
  created_at TEXT NOT NULL,
  profile_id TEXT REFERENCES veteran_profiles(id),
  company TEXT,
  verification TEXT NOT NULL DEFAULT 'VERIFIED' CHECK (verification IN ('PENDING','VERIFIED','REJECTED'))
);
`;

const USER_COLUMNS = ["id", "name", "email", "password_hash", "role", "created_at", "profile_id", "company", "verification"];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS veteran_profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  branch TEXT NOT NULL CHECK (branch IN ('ARMY','NAVY','AIR_FORCE')),
  cadre TEXT NOT NULL CHECK (cadre IN ('OFFICER','JCO','OR','AGNIVEER')),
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
  updated_at TEXT NOT NULL,
  invites_open INTEGER NOT NULL DEFAULT 1 CHECK (invites_open IN (0,1))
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
  source_url TEXT,
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0,1)),
  owner_user_id TEXT,
  role_track TEXT NOT NULL DEFAULT 'FULL_TIME' CHECK (role_track IN ('FULL_TIME','PRE_EXIT_FELLOWSHIP')),
  inclusion_tags TEXT NOT NULL DEFAULT '[]'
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
  zero_fee_verified INTEGER NOT NULL DEFAULT 1 CHECK (zero_fee_verified IN (0,1)),
  credit_bridge TEXT,
  source_url TEXT,
  provider_user_id TEXT,
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0,1))
);

CREATE TABLE IF NOT EXISTS support_resources (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT,
  org_name TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('COUNSELLING','LEGAL_AID','WELFARE','HOUSING','HEALTH','EMPLOYMENT_SUPPORT','EDUCATION')),
  city TEXT NOT NULL,
  description TEXT NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0,1)),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resource_id TEXT NOT NULL REFERENCES support_resources(id),
  veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','ACKNOWLEDGED')),
  created_at TEXT NOT NULL,
  UNIQUE (resource_id, veteran_id)
);

CREATE TABLE IF NOT EXISTS enrollments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id TEXT NOT NULL REFERENCES reskilling_courses(id),
  veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
  status TEXT NOT NULL DEFAULT 'STARTED' CHECK (status IN ('STARTED','COMPLETED')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  confirmed INTEGER NOT NULL DEFAULT 0 CHECK (confirmed IN (0,1)),
  UNIQUE (course_id, veteran_id)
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
  session_type TEXT NOT NULL DEFAULT 'CAREER_CHAT' CHECK (session_type IN ('CAREER_CHAT','MOCK_INTERVIEW','RESUME_REVIEW','ONBOARDING_BUDDY')),
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TEXT NOT NULL,
  UNIQUE (mentor_id, veteran_id)
);

${APPLICATIONS_DDL.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS")}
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
  type TEXT NOT NULL CHECK (type IN ('EMPLOYER_CONNECTION','PATHWAY_STARTED','INTERVIEW_SCHEDULED','PLACEMENT_REPORTED','MENTOR_REQUESTED','OPSEC_REDACTED','TRAINING_COMPLETED','EMPLOYMENT_RETAINED','SUPPORT_REQUESTED')),
  veteran_id TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (type, veteran_id, ref_id)
);

${USERS_DDL.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS")}
CREATE TABLE IF NOT EXISTS blocked_employers (
  veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
  employer_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (veteran_id, employer_user_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (reporter_user_id, target_user_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_status ON veteran_profiles(status);
CREATE INDEX IF NOT EXISTS idx_family_vet ON family_tasks(veteran_id);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  veteran_id TEXT NOT NULL REFERENCES veteran_profiles(id),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT NOT NULL DEFAULT '/jobs',
  ref_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT,
  UNIQUE (veteran_id, kind, ref_key)
);

CREATE INDEX IF NOT EXISTS idx_impact_type ON impact_events(type);
CREATE INDEX IF NOT EXISTS idx_notifications_vet ON notifications(veteran_id, read_at);
`;

/**
 * Bump when the schema or migrations change. A dev server keeps its database handle across hot reloads, so without
 * this a handle opened by older code would never receive the new migration and queries would fail.
 */
const SCHEMA_VERSION = 13;

type DbGlobal = typeof globalThis & { __secondMissionDb?: DatabaseSync; __secondMissionDbVersion?: number };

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

/** Rebuilds veteran_profiles with the widened cadre CHECK, keeping every row and every table that references it. */
function rebuildVeteranProfiles(db: DatabaseSync, oldSql: string): void {
  const fkWasOn = (db.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number }).foreign_keys === 1;
  const widened = oldSql.replace("CHECK (cadre IN ('OFFICER','JCO','OR'))", "CHECK (cadre IN ('OFFICER','JCO','OR','AGNIVEER'))");
  if (widened === oldSql) return; // unknown shape: leave it alone rather than risk the data
  db.exec("PRAGMA foreign_keys = OFF");
  try {
    db.exec("BEGIN");
    db.exec(widened.replace("CREATE TABLE veteran_profiles", "CREATE TABLE veteran_profiles_new").replace('CREATE TABLE "veteran_profiles"', "CREATE TABLE veteran_profiles_new"));
    db.exec("INSERT INTO veteran_profiles_new SELECT * FROM veteran_profiles");
    db.exec("DROP TABLE veteran_profiles");
    db.exec("ALTER TABLE veteran_profiles_new RENAME TO veteran_profiles");
    db.exec("CREATE INDEX IF NOT EXISTS idx_profiles_status ON veteran_profiles(status)");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    if (fkWasOn) db.exec("PRAGMA foreign_keys = ON");
  }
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

  // A new event type for the anonymous OPSEC counter. The CHECK is widened by rebuilding this one table (nothing references it).
  const impactSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'impact_events'").get() as { sql: string } | undefined)?.sql ?? "";
  if (impactSql && !impactSql.includes("SUPPORT_REQUESTED")) {
    const widened = impactSql.replace(/CHECK \(type IN \([^)]*\)\)/, "CHECK (type IN ('EMPLOYER_CONNECTION','PATHWAY_STARTED','INTERVIEW_SCHEDULED','PLACEMENT_REPORTED','MENTOR_REQUESTED','OPSEC_REDACTED','TRAINING_COMPLETED','EMPLOYMENT_RETAINED','SUPPORT_REQUESTED'))");
    if (widened !== impactSql) {
      db.exec("BEGIN");
      try {
        db.exec(widened.replace("CREATE TABLE impact_events", "CREATE TABLE impact_events_new").replace('CREATE TABLE "impact_events"', "CREATE TABLE impact_events_new"));
        db.exec("INSERT INTO impact_events_new SELECT * FROM impact_events");
        db.exec("DROP TABLE impact_events");
        db.exec("ALTER TABLE impact_events_new RENAME TO impact_events");
        db.exec("CREATE INDEX IF NOT EXISTS idx_impact_type ON impact_events(type)");
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
  }

  // Agniveer is a new cadre. SQLite cannot widen a CHECK, so an older table is rebuilt once (foreign keys off while swapping).
  const profilesSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'veteran_profiles'").get() as { sql: string } | undefined)?.sql ?? "";
  if (profilesSql && !profilesSql.includes("AGNIVEER")) rebuildVeteranProfiles(db, profilesSql);
  if (!hasColumn(db, "reskilling_courses", "credit_bridge")) db.exec("ALTER TABLE reskilling_courses ADD COLUMN credit_bridge TEXT");
  if (!hasColumn(db, "reskilling_courses", "source_url")) db.exec("ALTER TABLE reskilling_courses ADD COLUMN source_url TEXT");

  // Account ownership: a veteran owns one profile; a family member is linked to the veteran they follow.
  if (!hasColumn(db, "users", "profile_id")) db.exec("ALTER TABLE users ADD COLUMN profile_id TEXT REFERENCES veteran_profiles(id)");

  // Employer invites are per employer account, so the uniqueness key gains actor_id (SQLite cannot alter a constraint).
  if (!hasColumn(db, "applications", "actor_id")) {
    db.exec("BEGIN");
    try {
      db.exec("ALTER TABLE applications RENAME TO applications_old");
      db.exec(APPLICATIONS_DDL);
      db.exec(
        "INSERT INTO applications (id, job_id, veteran_id, kind, status, created_at, actor_id, updated_at) SELECT id, job_id, veteran_id, kind, status, created_at, '', created_at FROM applications_old",
      );
      db.exec("DROP TABLE applications_old");
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  // Employer workspace: a company on employer accounts, open/closed and ownership on jobs, and a last-change time on applications.
  if (!hasColumn(db, "users", "company")) db.exec("ALTER TABLE users ADD COLUMN company TEXT");
  if (!hasColumn(db, "jobs", "closed")) db.exec("ALTER TABLE jobs ADD COLUMN closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0,1))");
  if (!hasColumn(db, "jobs", "owner_user_id")) db.exec("ALTER TABLE jobs ADD COLUMN owner_user_id TEXT");
  // Interview details an employer can attach to an invite.
  if (!hasColumn(db, "applications", "interview_mode")) {
    db.exec("ALTER TABLE applications ADD COLUMN interview_mode TEXT CHECK (interview_mode IN ('VIDEO','ONSITE','PHONE'))");
  }
  if (!hasColumn(db, "applications", "proposed_window")) db.exec("ALTER TABLE applications ADD COLUMN proposed_window TEXT");
  // Mentorship session types.
  if (!hasColumn(db, "mentorship_requests", "session_type")) {
    db.exec("ALTER TABLE mentorship_requests ADD COLUMN session_type TEXT NOT NULL DEFAULT 'CAREER_CHAT' CHECK (session_type IN ('CAREER_CHAT','MOCK_INTERVIEW','RESUME_REVIEW','ONBOARDING_BUDDY'))");
  }
  // Role tracks and inclusion tags.
  if (!hasColumn(db, "jobs", "role_track")) {
    db.exec("ALTER TABLE jobs ADD COLUMN role_track TEXT NOT NULL DEFAULT 'FULL_TIME' CHECK (role_track IN ('FULL_TIME','PRE_EXIT_FELLOWSHIP'))");
  }
  if (!hasColumn(db, "jobs", "inclusion_tags")) db.exec("ALTER TABLE jobs ADD COLUMN inclusion_tags TEXT NOT NULL DEFAULT '[]'");
  if (!hasColumn(db, "applications", "updated_at")) db.exec("ALTER TABLE applications ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
  db.exec("UPDATE applications SET updated_at = created_at WHERE updated_at = ''");

  // Skilling providers own pathways they post, and enrollments track each veteran's progress on them.
  if (!hasColumn(db, "reskilling_courses", "provider_user_id")) db.exec("ALTER TABLE reskilling_courses ADD COLUMN provider_user_id TEXT");
  if (!hasColumn(db, "reskilling_courses", "closed")) db.exec("ALTER TABLE reskilling_courses ADD COLUMN closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0,1))");
  // Pathways started before enrollments existed become STARTED enrollments (cohort baseline rows are not real veterans).
  db.exec(`
    INSERT OR IGNORE INTO enrollments (course_id, veteran_id, status, started_at)
    SELECT e.ref_id, e.veteran_id, 'STARTED', e.created_at
    FROM impact_events e
    JOIN reskilling_courses c ON c.id = e.ref_id
    JOIN veteran_profiles p ON p.id = e.veteran_id
    WHERE e.type = 'PATHWAY_STARTED'
  `);

  // Veterans can pause employer invites.
  if (!hasColumn(db, "veteran_profiles", "invites_open")) {
    db.exec("ALTER TABLE veteran_profiles ADD COLUMN invites_open INTEGER NOT NULL DEFAULT 1 CHECK (invites_open IN (0,1))");
  }

  // New account types and verification. SQLite cannot widen a CHECK, so an older users table is rebuilt once, with the
  // same copy-then-swap used elsewhere (foreign keys off, referencing tables keep pointing at the name "users").
  const usersSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get() as { sql: string } | undefined)?.sql ?? "";
  if (usersSql && !usersSql.includes("'organization'")) rebuildUsers(db);
  if (!hasColumn(db, "users", "verification")) {
    db.exec("ALTER TABLE users ADD COLUMN verification TEXT NOT NULL DEFAULT 'VERIFIED' CHECK (verification IN ('PENDING','VERIFIED','REJECTED'))");
  }
}

function rebuildUsers(db: DatabaseSync): void {
  const fkWasOn = (db.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number }).foreign_keys === 1;
  db.exec("PRAGMA foreign_keys = OFF");
  try {
    db.exec("BEGIN");
    db.exec(USERS_DDL.replace("CREATE TABLE users", "CREATE TABLE users_new"));
    const have = (db.prepare("PRAGMA table_info(users)").all() as { name: string }[]).map((c) => c.name);
    const cols = USER_COLUMNS.filter((c) => have.includes(c)).join(", ");
    db.exec(`INSERT INTO users_new (${cols}) SELECT ${cols} FROM users`);
    db.exec("DROP TABLE users");
    db.exec("ALTER TABLE users_new RENAME TO users");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    if (fkWasOn) db.exec("PRAGMA foreign_keys = ON");
  }
}

/** Creates missing tables, then upgrades older databases in place. */
export function initializeSchema(db: DatabaseSync): void {
  db.exec(SCHEMA);
  migrateSchema(db);
  // Invites sent before notifications existed still reach the veteran. Idempotent (unique per veteran, kind and invite).
  db.exec(`
    INSERT OR IGNORE INTO notifications (veteran_id, kind, title, body, href, ref_key, created_at)
    SELECT a.veteran_id, 'INTERVIEW_INVITE', 'Interview invite: ' || j.title,
           COALESCE(u.name, 'A verified employer') || ' invited you to interview for ' || j.title || ' at ' || j.employer || '. Review the role and your skill match.',
           '/jobs', a.job_id || ':' || a.actor_id, a.created_at
    FROM applications a
    JOIN jobs j ON j.id = a.job_id
    LEFT JOIN users u ON u.id = a.actor_id
    WHERE a.kind = 'EMPLOYER_INVITE'
  `);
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
  if (g.__secondMissionDb && g.__secondMissionDbVersion !== SCHEMA_VERSION) {
    try {
      g.__secondMissionDb.close();
    } catch {
      // already closed
    }
    g.__secondMissionDb = undefined;
  }
  if (!g.__secondMissionDb) {
    g.__secondMissionDb = openDatabase();
    g.__secondMissionDbVersion = SCHEMA_VERSION;
  }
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
