# SecondMission

**Skills-to-career transition for Indian veterans — without ever asking for anything sensitive.**
Built for *PS 08: Skills-to-Career Transition for Veterans* (Nerds Room Impact-Driven Hackathon).

## The problem

Every year thousands of trained, disciplined service members leave the forces and struggle to explain what they can do in civilian terms. Their experience is full of jargon, much of it cannot be shared, and recruiters cannot map it to jobs. Existing portals ask for unit names, postings and service numbers: exactly the details a veteran should never put into a database.

SecondMission translates **non-sensitive** experience into civilian competencies, resume bullets, verified jobs, reskilling pathways and veteran mentors, and keeps the veteran in control of who sees what.

## What it does

| Capability | Where |
| --- | --- |
| **OPSEC Shield**: live scan + 1-click redaction in the browser, re-enforced on the server before any write | `src/lib/opsec.ts`, `OpsecBanner` |
| **Guided Skill Translator**: branch × cadre × role family × tasks → top-3 civilian role families with fit %, competencies (NSQF-aligned), plain-language bullets, plus skills recognised in your own words from a local 42-skill vocabulary | `src/lib/translator.ts`, `src/lib/skills.ts` |
| **Resume Studio**: editable draft, `DRAFT` until the veteran ticks the consent gate, print-ready one-page PDF, an advisory **ATS readiness** checklist, and a **Copy Plain-Text ATS Resume** button (ASCII-only, standard headings) | `ResumeStudio`, `src/lib/resume-text.ts` |
| **Matcher**: transparent job score (share of required skills held), matched vs missing skills, a per-job **Recommended Reskilling Bridge** (courses that close that job's own gaps, with Start Pathway and a jump to the Reskilling tab), mentor ranking | `src/lib/matcher.ts` |
| **Trust & provenance**: every job and course shows its source, last-verified date and zero-fee status, e.g. *Curated Demo Data · Zero-Fee Verified · Updated 20 Nov 2026*, so demo data is never mistaken for a live feed | `src/lib/provenance.ts`, `ProvenanceBadge` |
| **Dashboard UI**: fixed sidebar (your workspace, workspace shortcuts, trust links), sticky top bar with a **Ctrl/Cmd+K command palette**, mobile drawer, and **light and dark themes** (system default, remembered, WCAG-checked by tests) | `AppShell`, `src/lib/nav.ts`, `src/lib/theme.ts` |
| **Family Transition Hub**: ECHS, SPARSH, Zila Sainik Board, housing, schooling, finance; veteran-owned sharing lock enforced by the API | `FamilyHub`, `/api/family` |
| **Verified Employer Portal** | Consented profiles only, filter by competency, shortlist/interview/decline pipeline, interview invites and role posting (`/employer`) |
| **Provider & Support Portals** | Skilling providers manage pathways and learners (`/provider`); veteran-support organisations manage resources and help requests (`/organization`) |
| **Impact & SaaS Metrics** | Live DB outcomes + B2B sustainability model + responsible-design audit (`/impact`) |

All translation, redaction, matching and phrasing is **deterministic and works with zero API keys**.

## Documentation

| Guide | For |
| --- | --- |
| [User Guide](docs/user-guide.md) | Using every screen, step by step |
| [API Reference](docs/api-reference.md) | Every endpoint with curl examples, errors and valid ids |
| [OpenAPI spec](docs/openapi.json) | OpenAPI 3.1 contract; interactive Swagger UI at `/api-docs` when the app is running |
| [Job sync (optional)](docs/job-sync.md) | Offline CLI that validates a JSON feed and upserts jobs; never scrapes, never runs automatically |
| [Open-source notes](docs/open-source-notes.md) | License review of referenced projects and what was (not) adopted |
| [Architecture](docs/architecture.md) | Design, scoring formulas, database tables |
| [OPSEC & Privacy](docs/opsec-and-privacy.md) | What is blocked, how consent works, current limits |
| [Developer Guide](docs/development.md) | Setup, config, testing, extending, deploying, troubleshooting |
| [Glossary](docs/glossary.md) | JCO, ECHS, SPARSH, NSQF and other terms |

## Quick start

Requires **Node 22.13+** (uses the built-in `node:sqlite`; verified on Node 24).

```bash
npm install
npm run dev
```

Open http://localhost:3000: signed-out visitors see the public front page (with How it works, Safeguards and API docs); signing in opens your own workspace (`/workspace` for veterans, `/employer`, `/family`). The SQLite database (`data/secondmission.db`) is created and seeded automatically on first request.

### Optional configuration

| Variable | Effect |
| --- | --- |
| `OPENAI_API_KEY` or `GEMINI_API_KEY` | Polishes resume-bullet phrasing. Input is OPSEC-redacted first; the output is re-scanned and discarded if unsafe. Any failure falls back to the deterministic bullets. |
| `OPENAI_MODEL`, `GEMINI_MODEL` | Override the default model names. |
| `SECONDMISSION_DB` | Alternative SQLite path (`:memory:` is used by the tests). |

## Optional: sync jobs from a feed (offline workflow)

The demo jobs, courses and mentors come from `src/lib/seed.ts`: curated, loaded offline with **zero network calls**, and always labelled as demo data. To add your own listings there is an optional, manual CLI. It reads a normalised JSON feed that **you supply**, validates it, and upserts it into SQLite. It never scrapes, and it does not run during `npm run dev`, `build`, `test` or any request.

```bash
npm run jobs:sync -- --input examples/jobs-feed.sample.json --dry-run   # validate only; opens no database
npm run jobs:sync -- --input my-feed.json                                # import from a local file (no network)
npm run jobs:sync -- --url https://example.org/feed.json                 # explicit https JSON feed (the only networked option)
```

Every job records `sourceType`, `sourceUrl`, `lastVerifiedAt` and `zeroFeeVerified` (the last defaults to **false**). Seeded demo jobs are never overwritten unless `--overwrite-demo` is passed. See [Job sync](docs/job-sync.md).

An optional Python utility (`python scripts/sync_real_data.py`, standard library only) is also included to verify official Indian portal URLs (DGR, SWAYAM, NIELIT, IGNOU, Skill India Digital) and upsert public job feeds with provenance into `data/secondmission.db`.

## Architecture

```
 BROWSER (React client components)
 ┌────────────────────────────────────────────────────────────────────────┐
 │ AppShell: sidebar roles /  ·  /employer  ·  /family  ·  /impact · ⌘K    │
 │ SkillTranslator · ResumeStudio · Jobs/Reskilling/Mentors · FamilyHub   │
 │ OPSEC Shield (live)  <-- src/lib/opsec.ts, same pure code as server    │
 └──────────────────────────────┬─────────────────────────────────────────┘
                                │ fetch + session cookie
                                v
 NEXT.JS SERVER
 ┌────────────────────────────────────────────────────────────────────────┐
 │ Server pages:  /  /employer  /impact  ── read via repo.ts ──────┐      │
 │ Client page:   /family  ── GET/PATCH /api/family (privacy-gated) │      │
 │                                                                  │      │
 │ /api/* route handlers                                            │      │
 │   validate.ts -> opsec.ts (ENFORCE, 422 before any write)        │      │
 │   translator.ts, matcher.ts : pure, deterministic, offline       │      │
 │   enhanceBullets() : OPTIONAL OpenAI/Gemini polish, only if a    │      │
 │     key is set; input redacted, output re-scanned, else fallback │      │
 │   repo.ts ───────────────────────────────────────────────────────┤      │
 └──────────────────────────────────────────────────────────────────┼──────┘
                                                                    v
                    SQLite via node:sqlite (WAL) · data/secondmission.db
                    schema + additive migrations in db.ts · idempotent seed.ts
```

Data flow in one line: **dropdowns and tasks -> OPSEC Shield -> deterministic translator -> editable draft -> consent gate -> published profile -> employer portal / impact metrics**, with every write re-checked on the server.

Source map: `src/lib` (domain logic and data access), `src/data/skills.json` (local civilian skill vocabulary), `src/app/api` (REST), `src/components` (UI), `src/types` (shared types), `scripts` (`npm run db:seed`, `npm run openapi:export`).

## OPSEC safeguards

1. **Nothing sensitive is requested.** The translator uses dropdowns and task checkboxes, never unit, posting, mission or ID fields.
2. **Live Shield.** Free text is scanned as you type, with a *Redact Flagged Terms* button. It flags service numbers (`IC-12345`, `1234567A`); formations and shorthands (`Battalion`, `Regiment`, `5 Para`, `3 GR`, `Sikh Regt`, `Gorkha Rifles`, `Regt`, `Bn`, `Armd`, `Arty`, `AFB`, `INS …`, `Command HQ`); operations and lines (`Operation Vijay`, `Op Rakshak`, `Op-Parakram`, `Line of Control`, `LAC`, `classified`, `deployment`, `patrol coordinates`); and sensitive places (`forward post`, `border sector`, `sector HQ`, `Siachen`, GPS pairs). Ordinary words are only flagged in unit or operational context, so Pune, Bengaluru, "banking sector" and "Operations Manager" pass. Civilian contact and ID details are blocked too (email, Indian mobile numbers, Aadhaar with a checksum check, PAN, IFSC, and labelled passport, voter-ID and bank-account numbers), because employers reach veterans through the platform and a resume here never needs them. `src/lib/opsec.ts` is a single dependency-free module with no network access.
3. **Server enforcement.** Profile saves, publishing and mentor messages are rejected with `422` and the flagged spans if they contain sensitive content. `/api/translate` redacts before translating.
4. **Consent-gated publishing.** `PUT /api/profile` refuses to publish without explicit consent and re-scans stored fields. Editing a published profile returns it to `DRAFT` and revokes consent.
5. **Employers see only consented, published profiles.** Drafts never leave the veteran workspace.
6. **Veteran-owned family sharing.** When the lock is OFF the API returns no tasks or progress to the family role.
7. **No hidden AI.** The optional LLM sees only redacted text, and its output is re-scanned before use.

**Honest limits.** The shield is a pattern-based safety net, not a guarantee: it cannot recognise every sensitive detail, and a deliberate evasion (for example spelling out a codename in a novel way) can slip through. The veteran's consent confirmation is the final human check. A number directly before a regiment name ("12 Jat") is treated as a unit, which can occasionally flag harmless text.

> Sign-in uses real sessions: all six account types (`veteran`, `employer`, `family`, `provider`, `organization`, `admin`) work only on their own data, enforced by the API (`401` signed out, `403` wrong account type). Seeded demo accounts (password `demo1234`, available via 1-click sign-in on `/login`): `rajesh.veteran@secondmission.in` (Veteran), `hr@tatalogistics.in` (Employer — Tata Logistics), `sunita.family@secondmission.in` (Family), plus seeded Provider, Support Organisation and Admin demo accounts. There is no email verification, password reset or MFA yet.

## 90-second demo script

| Time | Action | What to point out |
| --- | --- | --- |
| 0:00 | Open **Veteran Workspace** | The always-on *OPSEC Shield Active* pill; no sensitive fields exist. |
| 0:10 | Type `Led 30 jawans in 5th Battalion IC-12345 deployment` in accomplishments | Banner flags three terms live. Click **Redact Flagged Terms**. |
| 0:25 | **Translate to civilian profile** | Top-3 role families with fit %, NSQF alignment, plain-language bullets. |
| 0:40 | In **Resume Studio** tick the consent box → **Publish profile** | Status flips to `PUBLISHED`; try typing a unit name and watch consent lock. |
| 0:50 | Click **Copy Plain-Text ATS Resume** | Button flips to *Copied*; the text is ASCII-only with standard headings for application forms. |
| 0:55 | **Verified Jobs** tab → open the top match | Match %, matched vs missing skills, the provenance line (*Curated Demo Data · Zero-Fee Verified · Updated …*), and the **Recommended Reskilling Bridge**: **Start Pathway** or **View in Reskilling**, then **Express Interest / Apply**. |
| 1:05 | **Veteran Mentors** → **Request intro** | Message is OPSEC-guarded; request persists in SQLite. |
| 1:12 | **Family Hub** → switch the lock **OFF**, then use the nav to open **Family View** | The family sees "Progress is private". |
| 1:20 | **Verified Employer Portal** → filter *Supply Chain Optimization* → **Send interview invite** | Only consented profiles appear. |
| 1:30 | **Impact & SaaS Metrics** | Connections, pathways, interviews and placements moved; employer-subscription + sponsored-pathway revenue model. |

## API

| Route | Purpose |
| --- | --- |
| `POST /api/translate` | OPSEC check + civilian mapping, competencies, bullets |
| `GET/POST/PUT /api/profile` | Read own profile or `?scope=published[&competency=]`; save draft; publish with consent |
| `GET /api/matches` | Scored jobs, gap-closing courses, ranked mentors, tracked actions |
| `POST/PATCH /api/applications` | Veteran application or employer invite; voluntary placement report |
| `POST /api/mentors/request` | Mentor intro request |
| `POST /api/pathways` | Start a reskilling pathway |
| `GET/PATCH /api/family` | Role-gated checklist; veteran toggles tasks and the sharing lock |
| `GET /api/impact` | Live outcome metrics and SaaS model |

All GET handlers are `force-dynamic` so demo mutations show immediately. Database counts and row ids are converted with `Number(...)` before JSON serialisation, so BigInt values never reach the client.

## Testing and verification

```bash
npm test            # 427 tests across 33 files: OPSEC + PII, translator, skills vocabulary, NCO/Agniveer, matcher, tracks, bridge, provenance, ATS text, job feed + sync, database migration, API integration, role isolation, OpenAPI contract, theme tokens, nav, offline guards
npx tsc --noEmit    # type check
npm run lint        # ESLint
npm run build       # production Next.js build
```

API integration tests run the real route handlers against an in-memory database and cover consent enforcement, OPSEC rejection before writes, role gates, idempotent writes, the family lock and BigInt-safe JSON.

## Data and assumptions

- Employers, jobs, mentors and courses are **illustrative demo data**; company names do not imply any hiring relationship, and mentors are composite profiles.
- DGR/resettlement eligibility notes are indicative. Veterans should confirm current terms with DGR or their Zila Sainik Board.
- SaaS prices (₹1,20,000 per employer per year; ₹4,000 per sponsored pathway) are assumptions for the sustainability model.
- **Offline by default.** Seed data (`src/lib/seed.ts`) is curated and loads with no network calls. External listings can only enter through the optional, manual `npm run jobs:sync` CLI, which never scrapes.
- **Demo mode vs production.** Every job and course is curated demo data (`curated_demo`) or a DGR-modelled reference (`dgr_reference`); there is no live feed (`partner_feed` is reserved for a future integration). "Zero-Fee Verified" is a seeded demo attribute meaning no recruitment or placement fee is charged to the veteran; a real deployment must verify it per employer and keep `lastVerifiedAt` current. Real use also needs authentication, per-user data ownership, employer verification, backups and HTTPS.
- Seed data includes one sample veteran (`vet-demo`, a draft) and three published peer profiles so the employer portal is populated from the start.
