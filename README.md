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
| **Guided Skill Translator**: branch × cadre × role family × tasks → top-3 civilian role families with fit %, competencies (NSQF-aligned), plain-language bullets | `src/lib/translator.ts` |
| **Resume Studio**: editable draft, `DRAFT` until the veteran ticks the consent gate, print-ready one-page PDF | `ResumeStudio` + `@media print` |
| **Matcher**: transparent job score (share of required skills held), skill gaps → gap-closing courses, mentor ranking | `src/lib/matcher.ts` |
| **Family Transition Hub**: ECHS, SPARSH, Zila Sainik Board, housing, schooling, finance; veteran-owned sharing lock enforced by the API | `FamilyHub`, `/api/family` |
| **Verified Employer Portal**: consented profiles only, filter by competency, interview invites | `/employer` |
| **Impact & SaaS Metrics**: live DB outcomes + B2B sustainability model + responsible-design audit | `/impact` |

All translation, redaction, matching and phrasing is **deterministic and works with zero API keys**.

## Documentation

| Guide | For |
| --- | --- |
| [User Guide](docs/user-guide.md) | Using every screen, step by step |
| [API Reference](docs/api-reference.md) | Every endpoint with curl examples, errors and valid ids |
| [OpenAPI spec](docs/openapi.json) | OpenAPI 3.1 contract; interactive Swagger UI at `/api-docs` when the app is running |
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

Open http://localhost:3000. The SQLite database (`data/secondmission.db`) is created and seeded automatically on first request.

### Optional configuration

| Variable | Effect |
| --- | --- |
| `OPENAI_API_KEY` or `GEMINI_API_KEY` | Polishes resume-bullet phrasing. Input is OPSEC-redacted first; the output is re-scanned and discarded if unsafe. Any failure falls back to the deterministic bullets. |
| `OPENAI_MODEL`, `GEMINI_MODEL` | Override the default model names. |
| `SECONDMISSION_DB` | Alternative SQLite path (`:memory:` is used by the tests). |

## Architecture

```
 Browser (React client components)
 ┌──────────────────────────────────────────────────────────────────────┐
 │ NavBar role switcher · SkillTranslator · ResumeStudio · Jobs/Courses │
 │ /Mentors · FamilyHub · EmployerPortal                                │
 │ live OPSEC scan  ← src/lib/opsec.ts (pure, shared with the server)   │
 └───────────────┬──────────────────────────────────────────────────────┘
                 │ fetch + x-demo-role header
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

Source map: `src/lib` (domain logic and data access), `src/app/api` (REST), `src/components` (UI), `src/types` (shared types), `scripts/seed.ts` (`npm run db:seed` prints table counts).

## OPSEC safeguards

1. **Nothing sensitive is requested.** The translator uses dropdowns and task checkboxes, never unit, posting, mission or ID fields.
2. **Live Shield.** Free text is scanned as you type. Service numbers (`IC-12345`, `1234567A`), formations (`Battalion`, `Regiment`, `Squadron`, `Brigade`, `INS …`, `Command HQ`), operational terms (`classified`, `secret`, `deployment`, `Operation …`, `patrol coordinates`, `LOC`/`LAC`) and sensitive locations are flagged, with a *Redact Flagged Terms* button.
3. **Server enforcement.** Profile saves, publishing and mentor messages are rejected with `422` and the flagged spans if they contain sensitive content. `/api/translate` redacts before translating.
4. **Consent-gated publishing.** `PUT /api/profile` refuses to publish without explicit consent and re-scans stored fields. Editing a published profile returns it to `DRAFT` and revokes consent.
5. **Employers see only consented, published profiles.** Drafts never leave the veteran workspace.
6. **Veteran-owned family sharing.** When the lock is OFF the API returns no tasks or progress to the family role.
7. **No hidden AI.** The optional LLM sees only redacted text, and its output is re-scanned before use.

> The role switcher is a **demo device**, not authentication. The API honours an `x-demo-role` header only to prove the cross-role rules above (unknown or missing = family, the least privileged role). A production system would use real identity.

## 90-second demo script

| Time | Action | What to point out |
| --- | --- | --- |
| 0:00 | Open **Veteran Workspace** | The always-on *OPSEC Shield Active* pill; no sensitive fields exist. |
| 0:10 | Type `Led 30 jawans in 5th Battalion IC-12345 deployment` in accomplishments | Banner flags three terms live. Click **Redact Flagged Terms**. |
| 0:25 | **Translate to civilian profile** | Top-3 role families with fit %, NSQF alignment, plain-language bullets. |
| 0:40 | In **Resume Studio** tick the consent box → **Publish profile** | Status flips to `PUBLISHED`; try typing a unit name and watch consent lock. |
| 0:55 | **Verified Jobs** tab → open the top match → **Express Interest / Apply** | Transparent score, matched vs missing skills, linked gap-closing course → **Start Pathway**. |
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
npm test            # 62 tests: OPSEC, translator, matcher, database, API integration, OpenAPI contract
npx tsc --noEmit    # type check
npm run lint
npm run build
```

API integration tests run the real route handlers against an in-memory database and cover consent enforcement, OPSEC rejection before writes, role gates, idempotent writes, the family lock and BigInt-safe JSON.

## Data and assumptions

- Employers, jobs, mentors and courses are **illustrative demo data**; company names do not imply any hiring relationship, and mentors are composite profiles.
- DGR/resettlement eligibility notes are indicative. Veterans should confirm current terms with DGR or their Zila Sainik Board.
- SaaS prices (₹1,20,000 per employer per year; ₹4,000 per sponsored pathway) are assumptions for the sustainability model.
- Seed data includes one sample veteran (`vet-demo`, a draft) and three published peer profiles so the employer portal is populated from the start.
