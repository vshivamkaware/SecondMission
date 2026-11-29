# SecondMission Documentation

SecondMission helps Indian veterans turn **non-sensitive** military experience into a civilian career: a plain-language resume, matched jobs, reskilling courses and mentors, with the veteran in control of who sees what.

## Start here

| I want to… | Read |
| --- | --- |
| Understand what the product does and how to use it | [User Guide](user-guide.md) |
| Call the REST API (curl examples, request/response shapes, errors) | [API Reference](api-reference.md) |
| Browse and try the API interactively, or import it into Postman / generate a client | OpenAPI 3.1: `/api-docs` in the running app, [`openapi.json`](openapi.json) |
| Understand how it is built, how scores are calculated, what is in the database | [Architecture](architecture.md) |
| See exactly how sensitive information is blocked and how consent works | [OPSEC & Privacy](opsec-and-privacy.md) |
| Run it, test it, change it, deploy it | [Developer Guide](development.md) |
| Decode a term (JCO, ECHS, SPARSH, NSQF…) | [Glossary](glossary.md) |
| Import your own job listings from a JSON feed (optional, offline) | [Job sync](job-sync.md) |
| See which open-source ideas were used and why no code was copied | [Open-source notes](open-source-notes.md) |

## The product in 60 seconds

1. **A veteran** picks their branch, cadre and role family from dropdowns, ticks the tasks they performed, and optionally adds plain-text accomplishments. No unit, location, mission or service-number fields exist.
2. An **OPSEC Shield** scans every piece of free text live. Anything sensitive is flagged and can be redacted in one click. The server repeats the check, so the rule cannot be bypassed from the browser.
3. The **translator** turns the input into civilian role families (with a fit %), competencies, and resume bullets. It is deterministic: same input, same output, no API key needed.
4. The veteran edits the draft in the **Resume Studio**. The profile stays a private `DRAFT` until they tick a consent box confirming it holds no classified, unit or deployment details.
5. The **matcher** scores verified jobs (share of required skills the veteran holds), shows skill gaps, suggests courses that close those gaps, and ranks mentors who made similar transitions.
6. A **Family Hub** checklist (housing, schooling, ECHS, SPARSH, Zila Sainik Board, finance) can be shared with family, but only while the veteran leaves the sharing lock ON.
7. **Employers** see only profiles the veteran approved, can filter by competency and send interview invites.
8. An **Impact dashboard** reports live outcomes and the SaaS model that keeps the service free for veterans.

## Quick start

Requires **Node 22.13+** (uses the built-in `node:sqlite`).

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is created and filled with demo data on first use.
