# Job sync (optional, offline-first)

SecondMission ships with **curated demo jobs** in `src/lib/seed.ts`. They are loaded offline, with zero network calls, and are always labelled *Curated Demo Data* in the app. 

If you want your own listings in the database, the optional CLI `npm run jobs:sync` reads a **normalised JSON feed that you supply**, validates every entry, and upserts the result into SQLite. It is a manual, one-shot command. It is not part of the app.

## What it will and will not do

| It does | It does not |
| --- | --- |
| Read a local JSON file (no network at all) | **Scrape** any website, job board or search page |
| Fetch a JSON feed over **https** only when you pass an explicit `--url` | Run during `npm run dev`, `build`, `start`, `test`, a page view, an API request or a demo |
| Validate and normalise each job, and report every rejection with a reason | Guess: unknown skills, bad dates, bad URLs and contact details cause a rejection, not a silent fix |
| Record `sourceType`, `sourceUrl`, `lastVerifiedAt` and `zeroFeeVerified` for every job | Claim a listing is zero-fee or employer-verified unless the feed says so (both default to **false**) |
| Leave the seeded demo jobs untouched unless you pass `--overwrite-demo` | Delete anything |

> **Why no scraping?** Scraping job boards such as LinkedIn or Indeed commonly breaches their terms of service, and scraped listings can include unverified or fraudulent offers. Veterans are a target for recruitment scams, so every listing here must come from a source you are entitled to use and can vouch for. Tools like JobSpy exist for scraping; this project deliberately does not use them (see [Open-source notes](open-source-notes.md)).

## Quick start

Validate the sample feed without touching any database (safe to run anywhere):

```bash
npm run jobs:sync -- --input examples/jobs-feed.sample.json --dry-run
```

Import it into a throwaway database to see the result:

```bash
npm run jobs:sync -- --input examples/jobs-feed.sample.json --source-type curated_demo --db data/try-sync.db
```

Then import your own feed into the real database (default `data/secondmission.db`):

```bash
npm run jobs:sync -- --input my-feed.json
```

The new jobs appear in the **Verified Jobs** tab with their provenance line, and a *View the original listing* link when `sourceUrl` is set. Run the same command again to update them in place.

## Options

| Option | Meaning |
| --- | --- |
| `--input <file>` | Local JSON feed. No network access. |
| `--url <https-url>` | Fetch a JSON feed over https. The only option that uses the network. Exactly one of `--input` or `--url` is required. |
| `--source-type <type>` | `curated_demo`, `dgr_reference` or `partner_feed` for jobs that do not state their own. Default `partner_feed`. |
| `--dry-run` | Validate and report only. The database is **not opened or created**. |
| `--overwrite-demo` | Allow the feed to replace the seeded demo jobs. By default those ids are skipped. |
| `--strict` | Exit with code 1 if any entry is rejected (useful in scripts). |
| `--db <path>` | SQLite file to use. Default `data/secondmission.db`, or `$SECONDMISSION_DB`. |
| `--help` | Show usage. |

**Exit codes:** `0` success (rejected entries are reported but do not fail the run unless `--strict`); `1` for bad usage, an unreadable or invalid feed, a network or HTTP error, or `--strict` with rejections.

### The `--url` safety rules

- `https` only; credentials in the URL are refused; redirects are refused.
- 15-second timeout and a 2 MB size limit; the response must be served as JSON.
- Only the host is printed, never the path or query string, because query strings often hold access tokens.
- Use it only for a JSON feed you are entitled to use. It does not parse web pages.

## Feed format

A bare array, or an object with a `jobs` array. Up to 1,000 jobs per run.

```json
{
  "jobs": [
    {
      "title": "Cold-Chain Warehouse Supervisor",
      "employer": "Example Cold Storage Pvt Ltd",
      "location": "Nashik",
      "sector": "Logistics",
      "requiredSkills": ["warehouse", "Inventory Management", "erp"],
      "salaryRangeLpa": "6–9",
      "sourceUrl": "https://example.com/careers/cold-chain-warehouse-supervisor",
      "lastVerifiedAt": "2026-11-25",
      "zeroFeeVerified": true,
      "employerVerified": false,
      "sourceType": "partner_feed"
    }
  ]
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `title` | yes | Up to 120 characters |
| `employer` | yes | Up to 80 characters |
| `location` | yes | Up to 80 characters |
| `sector` | yes | Up to 60 characters |
| `requiredSkills` | yes | 1 to 12 entries. Each may be a canonical skill name **or any alias** from `src/data/skills.json` (`"erp"` becomes `ERP Systems`). **Unknown skills reject the job**: add the skill to the vocabulary first. |
| `familyId` | no | A civilian role family (`SUPPLY_CHAIN`, `MANUFACTURING_OPS`, `CYBERSECURITY`, `AVIATION_MAINTENANCE`, `FACILITIES_EHS`, `PROGRAM_MANAGEMENT`, `HR_LEARNING`, `HEALTHCARE_OPS`). Inferred from the skills if omitted; rejected if it cannot be inferred. |
| `id` | no | 3 to 64 characters of `a-z`, `0-9`, `-`. Derived from employer and title if omitted. |
| `salaryRangeLpa` | no | Up to 20 characters. Default `Not disclosed`. |
| `sourceUrl` | no | `http` or `https`, no credentials, up to 500 characters. The `#fragment` is removed. |
| `lastVerifiedAt` | no | A real date `YYYY-MM-DD`, not in the future. Default: today (UTC). |
| `zeroFeeVerified` | no | `true` or `false`. **Default `false`.** Only set `true` if you have verified that the employer charges candidates no recruitment or placement fee. |
| `employerVerified` | no | `true` or `false`. Default `false`. Controls the *Verified employer* badge. |
| `sourceType` | no | `curated_demo`, `dgr_reference` or `partner_feed`. Defaults to `--source-type`. Anything other than `partner_feed` is labelled *(not a live feed)* in the app. |

### Rejection reasons you may see

A rejected entry never stops the others. Typical reasons: a missing required field, an unknown skill, an invalid `familyId`/`sourceType`/date/URL, a future `lastVerifiedAt`, a duplicate id inside the feed, or **personal data** (an email address, phone number or ID number in the title, employer, location or sector). Recruiter contact details do not belong in a listing here: veterans are contacted through the platform.

## How it fits the rest of the app

- The command writes only to the `jobs` table (inserts new rows, updates rows that already came from a feed) inside one transaction: if any row fails, nothing from that run is written.
- The seeded demo ids (for example `job-flipkart-scm`) are skipped unless `--overwrite-demo` is passed, and re-seeding never reverts a row a feed has taken over.
- Matching, scoring and the *Recommended Reskilling Bridge* work on imported jobs exactly as on demo ones, because skills are canonicalised against the same vocabulary.
- `data/*.db*` is git-ignored: imported listings stay on your machine.

## Keeping it fresh

The app does not refresh listings by itself. Run the command on your own schedule (for example from a cron job or CI step on a server you control) and keep `lastVerifiedAt` honest: it is shown to veterans next to each listing.

## Tests

`job-feed.test.ts` (validation and normalisation), `job-sync.test.ts` (arguments, the https fetch limits using an injected fake, the guarded upsert, and full runs of the sample feed) and `offline-guard.test.ts` (no network calls in the seed, database, repository, translator, matcher or `opsec.ts`; and no page, route, component or npm script other than `jobs:sync` can reach the sync code). The tests never use the real network.
