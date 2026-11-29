# Architecture

## Overview

SecondMission is a single **Next.js (App Router) + TypeScript + Tailwind** application with a local **SQLite** database. There is no external service to set up: `npm run dev` is enough.

```
 Browser (React client components)
 ┌──────────────────────────────────────────────────────────────────────┐
 │ AppShell (sidebar · top bar · ⌘K) · SkillTranslator · ResumeStudio · Jobs │
 │ /Mentors · FamilyHub · CandidatesBoard · ApplicationsBoard · RolesManager                                │
 │ live OPSEC scan  ← src/lib/opsec.ts (pure, shared with the server)   │
 └───────────────┬──────────────────────────────────────────────────────┘
                 │ fetch + session cookie
                 ▼
 Next.js App Router (server)
 ┌──────────────────────────────────────────────────────────────────────┐
 │ Server pages  /  /employer  /impact ───────────────┐                 │
 │ Route handlers /api/*                              │                 │
 │   validate.ts → opsec.ts (enforce) → repo.ts ──────┤                 │
 │   translator.ts · matcher.ts (pure, deterministic) │                 │
 │   enhance.ts (optional LLM, OPSEC-gated both ways) │                 │
 └────────────────────────────────────────────────────┼─────────────────┘
                                                      ▼
                         SQLite via node:sqlite (WAL) · data/secondmission.db
                         schema in db.ts · idempotent seed in seed.ts
```

### Design principles

1. **Deterministic by default.** Translation, redaction, matching and bullet writing use plain rules and tables, so results are explainable and repeatable. No API key is needed.
2. **One rule set, two enforcement points.** `opsec.ts` has no Node-only code, so the browser uses it for instant feedback and the API uses it as the real gate.
3. **The server is the authority.** Consent, role permissions and the family lock are enforced in route handlers, not only hidden in the UI.
4. **Separation of concerns.** Pure domain logic (`translator`, `matcher`, `opsec`) knows nothing about HTTP or SQL. `repo.ts` is the only module that writes SQL for the app.

## Request flow example: publishing a profile

1. The browser scans the text with `opsec.ts` and keeps **Publish** disabled until the shield is clear and consent is ticked.
2. It calls `POST /api/profile` (save draft) then `PUT /api/profile` with `{ status: "PUBLISHED", consent: true }`.
3. The handler checks the role header, validates the body (`validate.ts`), **re-scans** every text field (`opsec.ts`), and only then calls `repo.ts` to write.
4. The employer portal later reads `listPublishedProfiles()`, which returns only rows where `status = 'PUBLISHED' AND consent_given = 1`.

## Folder map

```
src/
  app/
    page.tsx, employer/, family/, impact/   Pages (server components load data directly)
    api/*/route.ts                          REST route handlers
    api/__tests__/api.test.ts               API integration tests
  components/                               UI (AppShell, SidebarNav, TopBar, CommandPalette, SkillTranslator, ResumeStudio, …)
  lib/
    opsec.ts        Sensitive-content scanner and redactor (pure, shared)
    translator.ts   Military → civilian skill translation (pure)
    matcher.ts      Job scoring, gaps, course and mentor ranking (pure)
    taxonomy.ts     Role families, tasks, civilian families, NSQF table
    skills.ts       Loads the skill vocabulary; resolves aliases; finds skills in free text
    job-feed.ts     Validates and normalises an operator-supplied job feed (pure, offline)
    job-sync.ts     Offline CLI engine: args, explicit-https fetch, guarded upsert (never imported by the app)
    db.ts           SQLite connection (globalThis singleton), schema, run/get/all/count
    seed.ts         Idempotent demo data
    repo.ts         All data access used by pages and routes
    validate.ts     Request-body validation
    http.ts         Response helpers and the demo-role header
    openapi.ts      OpenAPI 3.1 description of the API (served at /api/openapi.json)
    enhance.ts      Optional OpenAI/Gemini phrasing polish
    saas.ts         SaaS sustainability model
    client.ts       Browser fetch wrapper
    nav.ts          Navigation model: sidebar groups, command-palette search (pure)
    theme.ts        Light/dark helpers and the flash-free init script
    overview.ts     Headline numbers for the workspace overview strip (pure)
    __tests__/      Unit tests
  data/skills.json  Local civilian skill vocabulary (42 skills, 9 groups, aliases)
  types/            Shared TypeScript types (domain.ts, api.ts)
scripts/seed.ts     Prints table counts after seeding (npm run db:seed)
scripts/sync-jobs.ts Optional job-feed sync entry point (npm run jobs:sync)
examples/            Sample job feed for the sync CLI
```

## How scores are calculated

All formulas are intentionally simple so they can be explained to a veteran or an employer.

### 1. Skill evidence (translator)

Every civilian skill gets an evidence weight:

| Source | Weight added to each skill it lists |
| --- | --- |
| The chosen role family | +3 |
| Each ticked task | +2 |
| Cadre boost (Officer: Project Management, Budgeting, Team Leadership; JCO: Team Leadership, Training & Development, Quality Assurance; OR: none) | +1 |
| Branch boost (Army: Logistics Planning, Team Leadership; Navy: Preventive Maintenance, Electrical Systems; Air Force: Quality Assurance, Safety Compliance) | +1 |
| 15+ years of service → Team Leadership (8–14 years → +0.5) | +1 |
| A skill the veteran names in their own words (redacted accomplishments when translating; approved summary and bullets when matching), recognised from the local vocabulary | +2 |

A skill is **held** (claimable) when its weight is **≥ 2**. A single boost on its own is never enough, so being a JCO does not grant skills you have no evidence for.

### 2. Civilian role-family fit (translator)

For each of the eight civilian families with `n` skills:

```
coverage = min(1, Σ min(weight/5, 1) over the family's skills ÷ ceil(0.6 × n))
fit %    = 100 × (0.75 × coverage + 0.25 if this is the role family's "home" family)
```

`fit %` is capped at **97** and the top three are returned. Each military role family has one natural "home" civilian family (for example Logistics & Convoy → Supply Chain), worth a fixed 25% so generic skills such as leadership cannot outrank a veteran's actual trade.

### 3. Job match score (matcher)

```
score % = round(100 × matched required skills ÷ total required skills)
```

`matchedSkills` and `missingSkills` are listed so every percentage can be checked by eye. Ties are broken by job id so ordering is stable.

### 4. Headline skill gaps, courses and mentors

- **Gaps:** the skills most often missing across the **5 best-matching jobs**.
- **Courses:** ranked by how many gap skills they teach; courses open to the veteran's cadre rank above equal ones that are not.
- **Mentors:** `relevance = shared skills + 2 × gap skills they cover + 1 if same branch`.

### 5. Reskilling bridge (per job)

`recommendBridge(match, courses, cadre)` ranks courses by how many of **that job's own** missing skills they teach (ties: cadre-eligible first, then id) and returns the top two. It is separate from the headline gaps in step 4, which rank courses for the veteran overall.

### 6. Resume bullets

Each ticked task has a fixed HR-ready bullet. A sentence from which too little real content survives redaction (fewer than 3 meaningful words) is dropped rather than shown as a fragment. The **plain-text ATS resume** (`resume-text.ts`) is built from the same draft: standard headings, `-` bullets and ASCII-only punctuation. The headings are shared constants (`ATS_HEADINGS`: Summary, Skills, Experience) used by the preview and the copy text, and `atsChecks()` in the same file drives the advisory ATS readiness panel. Both were written from general ATS principles, not adapted from any resume project (see [Open-source notes](open-source-notes.md)). Accomplishment text is **redacted first**, split into sentences, stripped of dangling phrases left by redaction, and jargon is rewritten (for example *jawans / troops* → *team members*, *SOP* → *standard operating procedures*). At least three bullets are always produced; the first mentions the years of service.

## Skill vocabulary

`src/data/skills.json` is a compact, hand-written list of **42 civilian skills** in 9 groups (supply chain & logistics, operations & maintenance, engineering & technical, quality/health/safety, security & risk, information & systems, management & leadership, people & learning, healthcare). Each skill has a canonical name and a few lowercase plain-English **aliases**. It is written for this project and is not an extract of ESCO or any other dataset (see [Open-source notes](open-source-notes.md)).

`src/lib/skills.ts` exposes it offline:

- `findSkillsInText(text)` returns the canonical skills mentioned (whole phrases, case-insensitive, plural-tolerant, no duplicates).
- `resolveSkillName(raw)` maps a name or alias to the canonical skill (used when normalising job feeds).
- `skillGroupLabel(name)` returns the group label.

The translator credits skills found in the **redacted** accomplishments text (+2, like a ticked task), and the matcher credits skills found in the veteran's approved summary and bullets, so job matches reflect what the veteran actually wrote. A test checks that every skill used by tasks, families, seeded jobs, courses and mentors exists in the vocabulary, so the data cannot drift.

## Data model

SQLite file `data/secondmission.db` (WAL mode, foreign keys ON). JSON arrays are stored as text.

| Table | Purpose | Key columns |
| --- | --- | --- |
| `veteran_profiles` | One row per veteran profile | `id`, `display_name`, `branch`, `cadre`, `role_family`, `years_of_service`, `task_ids`, `civilian_title`, `summary`, `competencies`, `bullets`, `status` (`DRAFT`/`PUBLISHED`), `consent_given`, `share_family_progress`, `updated_at` |
| `jobs` | Verified employer roles | `id`, `title`, `employer`, `location`, `sector`, `family_id`, `required_skills`, `salary_range_lpa`, `verified`, plus provenance: `source_type`, `last_verified_at`, `zero_fee_verified`, and optional `source_url`, `closed` (hidden from veterans when 1), `owner_user_id` (set for roles an employer posted) |
| `reskilling_courses` | Pathways | `id`, `title`, `provider`, `duration_weeks`, `teaches_skills`, `eligibility_note`, `cadres`, plus provenance: `source_type`, `last_verified_at`, `zero_fee_verified` |
| `mentors` | Veteran mentors | `id`, `name`, `from_branch`, `from_role`, `to_role`, `employer`, `skills`, `bio` |
| `mentorship_requests` | Intro requests | `mentor_id`, `veteran_id`, `message`, `status`; **unique** per mentor + veteran |
| `applications` | Applications and employer invites | `job_id`, `veteran_id`, `kind` (`APPLICATION`/`EMPLOYER_INVITE`), `status` (`SUBMITTED`, `SHORTLISTED`, `INTERVIEW`, `DECLINED`, `ACCEPTED`, `PLACED`; the allowed moves live in `src/lib/pipeline.ts`), `actor_id` (the employer account for an invite), `updated_at`; **unique** per job + veteran + kind + actor |
| `users` | Accounts | `id`, `email`, `password_hash`, `role`, `profile_id` (a veteran's own profile, or the veteran a family account follows), `company` (employer accounts) |
| `notifications` | A veteran's alerts (invites, application updates) | `veteran_id`, `kind`, `title`, `body`, `href`, `read_at`; **unique** per veteran + kind + `ref_key` |
| `family_tasks` | Family checklist | `id`, `veteran_id`, `category`, `title`, `detail`, `done`, `sort_order` |
| `impact_events` | Source of every dashboard metric | `type`, `veteran_id`, `ref_id`; **unique** per type + veteran + ref |

Database-level `CHECK` constraints and foreign keys protect integrity independently of the API (status values, branch/cadre values, years 0–45, boolean flags, valid job/mentor references).

### Employer workspace

An employer account has a `company`. `src/lib/employer.ts` scopes everything to it: the company's **roles** are the jobs whose `employer` name matches (case-insensitively), **applications** are those to those roles, and **invites** are the rows whose `actor_id` is the account. Every employer route resolves the company from the session (`authorizeEmployer`), never from the request, so one company can never read or change another's data. Pipeline moves are validated by `canEmployerMove`, and each decision writes a notification for the veteran in the same request. Roles an employer posts are stored with `verified = 0`, `zero_fee_verified = 0` and an `owner_user_id`, and the UI labels them as unverified.

### Why metrics are idempotent

Every action that counts towards impact inserts into `impact_events` with `INSERT OR IGNORE` on `(type, veteran_id, ref_id)`. Clicking *Apply* twice, or sending the same request twice, can therefore never inflate the numbers. The seeded baseline (65 events from the demo cohort) uses the veteran id `cohort`.

### Provenance and migrations

Jobs and courses carry `source_type` (`curated_demo` | `dgr_reference` | `partner_feed`), `last_verified_at` and `zero_fee_verified`. Databases created before these columns existed are upgraded in place by `migrateSchema()` in `db.ts`: it checks `PRAGMA table_info` and runs `ALTER TABLE ... ADD COLUMN` only when a column is missing, so it is safe to run repeatedly and never loses rows.

### Seed data

`seed.ts` inserts 4 profiles (1 draft demo veteran + 3 published peers), 18 jobs, 13 courses, 7 mentors, 8 family tasks and baseline impact events. It runs inside one transaction. Rows are inserted with `INSERT OR IGNORE` (or, for jobs and courses, an upsert that refreshes only the three provenance columns), so running it repeatedly changes nothing and never overwrites veteran data.

## Pages versus API

- `/` (front page), `/workspace`, `/employer`, `/family` and `/impact` are **server components** that read through `repo.ts` and are `force-dynamic`.
- `/family` and the interactive tabs use client components that call the API, which exercises the same server-side rules a real client would hit.

## Known limitations

- Accounts and sessions are simple and local (scrypt passwords, SQLite sessions, no email verification or password reset). Every route resolves the account from the session cookie and reads or writes only that account's rows (see [OPSEC & Privacy](opsec-and-privacy.md#what-this-demo-does-not-do)).
- One veteran profile (`vet-demo`) is editable; peers are read-only seed data.
- SQLite on local disk suits a demo or single-node deployment; see [Deploying](development.md#deploying).
