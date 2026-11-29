# Open-source references and license review

SecondMission draws **ideas** from several open-source projects. This page records what was reviewed, under which license each is published, and what was (and was not) adopted.

> **No source code, data files, or text from any project below was copied into SecondMission.** Everything was written independently from general, well-known techniques. Ideas, formats and workflows are not covered by copyright; code and data are, so none were taken. If code is ever adapted in future, the license must be re-checked, a notice added to this page, and the original copyright retained.

Licenses were read from the GitHub API on **2026-11-29**. Always re-check the upstream repository before relying on this table.

| Reference | License | Topic | What SecondMission took | What it deliberately did **not** take |
| --- | --- | --- | --- | --- |
| [xitanggg/open-resume](https://github.com/xitanggg/open-resume) | **AGPL-3.0** | ATS-friendly resumes | The general principle that ATS parsers read single-column, text-based documents with standard section headings and simple bullets | **Any code.** AGPL-3.0 is network copyleft: copying code would oblige this project, including its hosted use, to be released under AGPL-3.0. |
| [reactive-resume/reactive-resume](https://github.com/reactive-resume/reactive-resume) | MIT | Resume builder and print layouts | The same ATS principles; print-friendly layout ideas | Code and templates (not needed) |
| [sam247/openredaction](https://github.com/sam247/openredaction) | MIT | PII redaction | The idea of combining many small, high-precision, offline detectors | Code and regex sets |
| [openmasq/openmasq](https://github.com/openmasq/openmasq) | Apache-2.0 | PII masking | The idea of typed detections with a replacement token | Code and regex sets |
| [maudgrol/Data_driven_skills_taxonomy](https://github.com/maudgrol/Data_driven_skills_taxonomy) | **None found** (all rights reserved by default) | Skills taxonomy | The idea of grouping skills and mapping text phrases to canonical skill names | **Anything.** With no license there is no permission to copy. |
| [alpharomercoma/ts-jobspy](https://github.com/alpharomercoma/ts-jobspy) | MIT (custom header; GitHub shows "other") | Job ingestion | The idea of a normalised job record that a CLI upserts into a database | Code; and the **scraping** itself (see below) |
| [speedyapply/JobSpy](https://github.com/speedyapply/JobSpy) | MIT | Job ingestion | Same normalised-record idea | Code; and the scraping itself |
| [ESCO](https://esco.ec.europa.eu/) (European Commission) | European Commission reuse policy (attribution) | Skill vocabulary | The *concept* of occupation/skill groups and alternative labels | The ESCO dataset. The vocabulary in `src/data/skills.json` is hand-written and compact. |

## Decisions that follow from the review

- **ATS resume layout** is implemented from scratch: a single-column preview, standard headings, plain bullets, ASCII-only copy text, an advisory readiness checklist (`atsChecks()`), and a print stylesheet. No open-resume code is used because of AGPL-3.0.
- **PII and OPSEC detection** (`src/lib/opsec.ts`) stays a single pure TypeScript module with no imports and no network access. Patterns are our own and are covered by tests, including false-positive checks.
- **Skill vocabulary** is a small hand-curated JSON file. It is not derived from ESCO or from the unlicensed taxonomy project.
- **Job ingestion never scrapes.** Scraping job boards such as LinkedIn or Indeed commonly breaches their terms of service and can expose veterans to unverified or fraudulent listings. The sync CLI only reads a **normalised JSON feed that the operator supplies** (a local file, or an explicit `--url` to a JSON endpoint they are entitled to use). It runs only when invoked by hand, never during `npm run build`, `npm test`, a user request or a demo.

## Offline guarantees

| Surface | Network access |
| --- | --- |
| `npm run dev`, `npm start`, all pages and API routes | None (except the optional OpenAI/Gemini bullet polish when a key is set) |
| `npm run build`, `npm test` | None. Tests inject a fake `fetch`; a test also checks the seed and database modules contain no network calls |
| Seed data (`src/lib/seed.ts`) | None. Curated demo data, always labelled as such |
| `npm run jobs:sync` | **Only** when run with an explicit `--url`; a local `--input` file never touches the network |
