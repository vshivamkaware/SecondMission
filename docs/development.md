# Developer Guide

## Prerequisites

- **Node.js 22.13 or newer** (the app uses the built-in `node:sqlite`; developed on Node 24). Check with `node -v`.
- npm (bundled with Node) and Git.

## Run it

```bash
git clone https://github.com/vshivamkaware/SecondMission.git
cd SecondMission
npm install
npm run dev
```

Open http://localhost:3000. On the first request the app creates `data/secondmission.db`, applies the schema and seeds demo data.

### npm scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload (port 3000) |
| `npm run build` | Production build (type-checks and compiles) |
| `npm start` | Serve the production build (run `npm run build` first) |
| `npm test` | Run all tests once (Vitest) |
| `npm run lint` | ESLint |
| `npm run db:seed` | Open/seed the database and print the row count of each table |
| `npm run openapi:export` | Regenerate `docs/openapi.json` from `src/lib/openapi.ts` |
| `npm run jobs:sync -- <options>` | Optional offline job-feed sync ([guide](job-sync.md)); never run automatically |
| `npx tsc --noEmit` | Type-check only |

Use another port with `npx next dev -p 3100` or `npx next start -p 3100`.

## Configuration

All optional. Set them in the shell or a `.env.local` file (git-ignored).

| Variable | Default | Purpose |
| --- | --- | --- |
| `SECONDMISSION_DB` | `data/secondmission.db` | SQLite file path. Use `:memory:` for a throwaway database. |
| `OPENAI_API_KEY` | none | Enables AI phrasing polish via OpenAI |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model used with `OPENAI_API_KEY` |
| `GEMINI_API_KEY` | none | Enables AI phrasing polish via Gemini (used only if no OpenAI key) |
| `GEMINI_MODEL` | `gemini-2.0-flash` | Model used with `GEMINI_API_KEY` |

### Optional AI phrasing

Without keys everything works. With a key, `POST /api/translate` sends only the **already-redacted** bullets to the model and asks it to reword them in plain HR language. The reply is accepted only if it is a JSON array with the same number of bullets and it passes the OPSEC scan again. On any problem (timeout of 8 seconds, network error, bad format, sensitive output) the deterministic bullets are returned and `enhancedBy` is `null`. When used, `enhancedBy` is `"openai"` or `"gemini"`.

## Testing

```bash
npm test
```

| File | Covers |
| --- | --- |
| `src/lib/__tests__/core.test.ts` | OPSEC patterns and redaction, translator across branches and cadres, determinism, job/course/mentor ranking |
| `src/lib/__tests__/db.test.ts` | Seed volume, idempotent seeding, number-safe write results, database constraints |
| `src/lib/__tests__/openapi.test.ts` | OpenAPI 3.1 validity, route/method coverage against the real route files, unique operation ids, exported file freshness |
| `src/app/api/__tests__/api.test.ts` | The real route handlers against an in-memory database: consent, OPSEC rejection before writes, role gates, idempotent writes, family lock, BigInt-safe JSON |

Tests use `SECONDMISSION_DB=:memory:`, so they never touch your demo data.

Before a pull request run:

```bash
npx tsc --noEmit && npm run lint && npm test && npm run build
```

## Common changes

### Add a job, course or mentor

Edit the arrays in `src/lib/seed.ts` and keep the ids unique and lowercase (`^[a-z0-9-]{3,64}$`). Seeding uses `INSERT OR IGNORE`, so on an **existing** database new rows are added but existing rows are not changed. To re-read edited rows, reset the database (below). Required skills must use names from `taxonomy.ts` (for example `"Logistics Planning"`) so matching works.

### Add a page or shortcut to the navigation

Edit `NAV_GROUPS` in `src/lib/nav.ts`. The sidebar, the mobile drawer and the Ctrl+K palette all render from it, so one entry updates all three. Give each item a `label`, `description`, `icon` (see `SidebarNav.tsx` for the icon map) and `keywords` for search. A `/#hash` link must be either a workspace target in `src/lib/workspace-hash.ts` or a section id on the home page; `nav.test.ts` fails otherwise.

### Add a task checkbox

Add an entry to `TASKS` in `src/lib/taxonomy.ts`: `id` (`t-…`), `label`, `skills` (existing skill names), `competency` and the resume `bullet`. It appears in the translator automatically and is accepted by the API validator.

### Add a skill, role family or civilian family

A **new skill** starts in `src/data/skills.json`: give it a canonical `name`, a `group` from the list, and a few lowercase `aliases` (a test fails if an alias is used by two skills, or if any task, family, job, course or mentor references a skill that is not in the file). Then reference it from tasks, families, seed jobs or courses.

Update `ROLE_FAMILIES`, `ROLE_DEFAULT_COMPETENCY`, `ROLE_HOME_FAMILY` (and the `RoleFamilyId` type in `src/types/domain.ts`) for a military role family, or `CIVILIAN_FAMILIES` (and `CivilianRoleFamilyId`) for a civilian one. TypeScript will point out every place that needs updating.

### Tune the OPSEC patterns

Edit the `RULES` array in `src/lib/opsec.ts` and add a test case in `core.test.ts`. Prefer specific patterns to avoid flagging ordinary words.

### Add an API endpoint

1. Create `src/app/api/<name>/route.ts` exporting `GET`/`POST`/… functions that take a `Request` and return a `Response`.
2. Validate input in `src/lib/validate.ts`; put SQL in `src/lib/repo.ts`.
3. Resolve the signed-in account with `authorize(request, roles)` (or `authorizeVeteran`) from `src/lib/http.ts`, use `actor.veteranId` for every read and write of veteran data (never a constant id), and run `scanFields` / `scanForSensitiveContent` on any free text before writing.
4. For `GET` handlers export `const dynamic = "force-dynamic";`.
5. Convert any database count or row id with `Number(...)` (the helpers in `db.ts` already do).
6. Add tests to `api.test.ts`.
7. Describe the route in `src/lib/openapi.ts` (paths + schemas), then run `npm run openapi:export`. The OpenAPI test fails if a route or method is missing from the spec, or if `docs/openapi.json` is stale. Add a short note to the [API Reference](api-reference.md) if it needs explanation.

### Change the database schema

The schema is the `SCHEMA` string in `src/lib/db.ts` (`CREATE TABLE IF NOT EXISTS`). To add a column without breaking existing databases, add it to `SCHEMA` **and** to the additive migration `migrateSchema()` (it checks `PRAGMA table_info` and runs `ALTER TABLE ... ADD COLUMN` only if the column is missing; the provenance columns are the worked example). `db.test.ts` has a test that upgrades an old-schema database in place. There is no general migration tool in this demo.

## Resetting the database

Stop the server, then delete the database files and restart:

```bash
rm data/secondmission.db data/secondmission.db-wal data/secondmission.db-shm
```

On Windows PowerShell: `Remove-Item data\secondmission.db*`.

## Design system

Styling lives in `src/app/globals.css`: semantic **tokens** (`--navy`, `--amber`, `--ok`, `--danger`, `--surface`, `--line` and friends, exposed to Tailwind as `bg-navy`, `text-ok-ink`, `bg-warn-bg` and so on) and shared **utilities** (`card`, `card-inset`, `btn-primary` / `btn-secondary` / `btn-ghost`, `badge-ok` / `badge-warn` / `badge-danger` / `badge-muted`, `chip`, `kicker`, `field`, `field-label`). Rules to keep it consistent:

- **Amber is for the one primary action in a zone and for key highlights.** Use `btn-secondary` or `btn-ghost` for everything else.
- **Emerald means verified, consented or matched**; rose and amber mean OPSEC or warnings. Never rely on colour alone: pair it with text or an icon.
- Body text is `text-slate-ink` (#475569) or darker. Text on navy uses `text-white` or `text-amber-on-dark`. Form-control borders use `border-line-strong` so they reach 3:1.
- Use `tabular-nums` for any number that is compared or counted (match %, KPIs), and `max-w-prose` on paragraphs.
- Touch targets are at least 44px (`min-h-11`); keep the global `:focus-visible` ring.
- Anything that must not appear in print gets `no-print`; the resume sheet is `print-resume` (see below).

### Themes (light and dark)

The theme is the `data-theme` attribute on `<html>` (`light` or `dark`). `THEME_INIT_SCRIPT` in `src/lib/theme.ts` sets it in `<head>` before first paint from the saved choice (`localStorage` key `sm-theme`) or the operating-system preference, so there is no flash; `ThemeToggle` switches it.

- Use the **themed tokens**: `text-ink` for text, `bg-card` / `bg-surface` / `bg-surface-muted` for surfaces, `border-line`, and the status tokens (`ok`, `warn`, `danger`, `amber-dark`). Never hard-code `bg-white` or `text-slate-*` on a surface that has to flip.
- `--navy` is the **constant** brand colour (sidebar, hero, avatars, text on the amber button) and never changes with the theme.
- For a document that must stay white in both themes (the resume sheet, the API explorer), add the `paper` class: it re-declares the light tokens for everything inside it.
- Adding or changing a themed token means setting it in **both** the light block (`:root, .paper`) and the `[data-theme="dark"]` block of `globals.css`. `theme-tokens.test.ts` fails if the sets differ, and it checks WCAG contrast (4.5:1 text, 3:1 graphics) for every pair in both themes.
- Dark-theme screens are checked the same way as light ones; note that a hidden or background browser tab does not advance CSS transitions, so audit with `transition: none` if you test that way.

## Printing the resume to PDF

Click **Print / Export PDF** in the Resume Studio. A print stylesheet in `src/app/globals.css` (`@media print`) hides the navigation, forms and tabs; only the preview card remains. Choose *Save as PDF*. The print rules produce one plain column in Arial with black text and no shadows or boxes; `resume-text.test.ts` checks them so a later style change cannot quietly break ATS-friendly output. Never add multi-column layouts, tables or icons to `.print-resume`.

## Deploying

The app is a standard Next.js server (`npm run build` then `npm start`). Notes:

- It writes to a **local SQLite file**, so it needs a host with a persistent disk and a single running instance (a VM, container with a volume, or similar). Serverless platforms with ephemeral file systems will lose data.
- Set `SECONDMISSION_DB` to a path on the persistent volume.
- Before real use, add authentication, per-user data ownership, backups and HTTPS. See [OPSEC & Privacy](opsec-and-privacy.md#what-this-demo-does-not-do).

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Cannot find module 'node:sqlite'` or an experimental-feature error | Upgrade to Node 22.13+ |
| `EADDRINUSE` / port already in use | Use another port (`npx next dev -p 3100`) or stop the other process |
| Page says the demo profile is missing | The database is damaged or empty; reset it (above) |
| Changes to `seed.ts` do not show up | Seeding never overwrites existing rows (only job/course provenance columns are refreshed); reset the database |
| `database is locked` | Make sure only one server uses the same database file |
| Matches tab shows an error with *Retry* | The API call failed; check the server console, then click Retry |
| Resume print shows the whole page | Print from the **Translator & Resume** tab, which is where the print button lives |

## Code conventions

- TypeScript strict mode; shared types in `src/types`.
- Pure logic in `src/lib` with no HTTP or SQL; SQL only in `repo.ts` and `db.ts`.
- No sensitive text in logs. Do not add logging of request bodies.
- Commits follow Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
