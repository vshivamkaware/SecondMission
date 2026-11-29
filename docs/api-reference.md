# API Reference

All endpoints live under `/api`, speak JSON, and are served by the same Next.js app (default `http://localhost:3000`).

## OpenAPI specification

The API is described by an **OpenAPI 3.1** document, the machine-readable source of truth for this page.

| Resource | Where |
| --- | --- |
| Interactive explorer (Swagger UI, with *Try it out*) | http://localhost:3000/api-docs |
| Raw spec served by the running app | http://localhost:3000/api/openapi.json |
| Committed copy for tools and code generators | [`docs/openapi.json`](openapi.json) |
| Source (TypeScript) | `src/lib/openapi.ts` |

**Try it in the browser:** open `/api-docs`, click **Authorize**, enter `veteran` (or `employer` / `family`) as the `x-demo-role` value, then expand any operation and press **Try it out → Execute**.

**Use it with tools:** import `docs/openapi.json` (or the `/api/openapi.json` URL) into Postman, Insomnia or Bruno, or generate a client, for example `npx openapi-typescript docs/openapi.json -o api-types.ts`.

The spec cannot silently drift from the code: `npm test` validates it against the OpenAPI 3.1 schema, checks that every route file and HTTP method is documented (and nothing extra is), and checks that `docs/openapi.json` is up to date. After changing `src/lib/openapi.ts` run `npm run openapi:export`.

- [Conventions](#conventions) · [Translate](#post-apitranslate) · [Profile](#profile) · [Matches](#get-apimatches) · [Applications](#applications) · [Mentor requests](#post-apimentorsrequest) · [Pathways](#post-apipathways) · [Family](#family) · [Impact](#get-apiimpact)
- [Reference tables](#reference-tables): valid ids and enums

## Conventions

### Roles (demo gate)

There are no accounts. Cross-role rules are demonstrated with a request header:

```
x-demo-role: veteran | employer | family
```

A missing or unrecognised value is treated as **`family`** (least privilege). This header is a **demo device, not authentication**; a production system would use real identity.

| Role | May do |
| --- | --- |
| `veteran` | Read/edit/publish own profile, read matches, apply, report placement, request mentors, start pathways, edit family hub |
| `employer` | Read published profiles, send interview invites |
| `family` | Read the family hub **only if the veteran allows it** |

### Content type and errors

Send `content-type: application/json` on requests with a body. Errors always look like:

```json
{ "error": "Human-readable message" }
```

| Status | Meaning |
| --- | --- |
| `200` | Success (or an idempotent repeat of an earlier success) |
| `201` | A new record was created |
| `400` | Invalid or missing input, or a missing consent |
| `403` | Your role is not allowed to do this |
| `404` | Record not found |
| `422` | **OPSEC rejection**: the text contains sensitive content. The body adds `flagged` (per field) or `findings` |

### Idempotency

Applications, invites, mentor requests and pathway starts are safe to repeat. The first call returns `201` with `"created": true`; repeats return `200` with `"created": false` and do not double-count impact metrics.

### Numbers and freshness

All counts are plain JSON numbers (never BigInt). Every `GET` route is `force-dynamic`, so changes appear immediately.

### Sensitive-finding object

```json
{ "category": "UNIT_FORMATION", "match": "5th Battalion", "start": 10, "end": 23 }
```

`category` is one of `SERVICE_NUMBER`, `UNIT_FORMATION`, `OPERATIONAL_TERM`, `LOCATION`, `PERSONAL_DATA`. `start`/`end` are character offsets in the scanned text.

---

## POST /api/translate

Runs the OPSEC check and translates non-sensitive experience. Writes nothing to the database. **Role:** any.

**Body**

| Field | Type | Rules |
| --- | --- | --- |
| `branch` | string | `ARMY`, `NAVY`, `AIR_FORCE` |
| `cadre` | string | `OFFICER`, `JCO`, `OR` |
| `roleFamily` | string | see [role families](#role-families) |
| `yearsOfService` | integer | 0 to 45 |
| `taskIds` | string[] | known [task ids](#task-ids), max 20 (duplicates ignored) |
| `accomplishments` | string | optional, max 2000 chars |

**Example**

```bash
curl -s -X POST http://localhost:3000/api/translate \
  -H "content-type: application/json" \
  -d '{
    "branch": "ARMY", "cadre": "JCO", "roleFamily": "LOGISTICS_CONVOY",
    "yearsOfService": 17, "taskIds": ["t-convoy","t-lead"],
    "accomplishments": "Led 30 jawans in 5th Battalion IC-12345 deployment. Cut turnaround by 20 percent."
  }'
```

**Response 200**

```json
{
  "nsqfEquivalent": "NSQF Level 5–6 (supervisory / senior technician)",
  "detectedSkills": ["Logistics Planning"],
  "roleMatches": [
    { "familyId": "SUPPLY_CHAIN", "title": "Supply Chain & Logistics", "fitPercent": 74,
      "rationale": "Your experience maps to Fleet Management, Logistics Planning, ..." }
  ],
  "competencies": ["Supply Chain Optimization", "Cross-Functional Team Leadership"],
  "bullets": ["Planned and scheduled multi-vehicle freight movements ... across 17 years of service",
              "Led 30 team members", "Cut turnaround by 20 percent"],
  "suggestedTitle": "Supply Chain Lead",
  "summary": "Results-driven supply chain & logistics professional with 17 years ...",
  "enhancedBy": null,
  "opsec": {
    "safe": false,
    "findings": [ { "category": "UNIT_FORMATION", "match": "5th Battalion", "start": 17, "end": 30 } ],
    "redactedAccomplishments": "Led 30 jawans in [REDACTED] [REDACTED] [REDACTED]. Cut turnaround by 20 percent."
  }
}
```

- `roleMatches` always holds the top 3, sorted by `fitPercent` (max 97).
- Translation is built from the **redacted** text; sensitive spans never reach `bullets`.
- `detectedSkills` lists civilian skills recognised in that redacted text from the local vocabulary; each counts as evidence like a ticked task.
- `enhancedBy` is `"openai"`, `"gemini"` or `null` (see [optional AI polish](development.md#optional-ai-phrasing)).

**Errors:** `400` for invalid input (the message names the field).

---

## Profile

The veteran has exactly one profile (the demo veteran `vet-demo`).

### GET /api/profile

| Query | Result | Role |
| --- | --- | --- |
| *(none)* | `{ "profile": { … } }`, the veteran's own profile (draft or published) | `veteran` (others get `403`) |
| `?scope=published` | `{ "profiles": [ … ] }`, only profiles that are `PUBLISHED` **and** carry consent | any |
| `?scope=published&competency=Supply%20Chain%20Optimization` | same, filtered by exact competency (case-insensitive) | any |

**Profile object**

```json
{
  "id": "vet-demo", "displayName": "Rajesh N.",
  "branch": "ARMY", "cadre": "JCO", "roleFamily": "LOGISTICS_CONVOY",
  "yearsOfService": 17, "taskIds": ["t-convoy", "t-inventory"],
  "civilianTitle": "Supply Chain & Fleet Operations Lead",
  "summary": "…", "competencies": ["…"], "bullets": ["…"],
  "status": "DRAFT", "consentGiven": false,
  "shareFamilyProgress": true, "updatedAt": "2026-11-01T09:00:00.000Z"
}
```

```bash
curl -s http://localhost:3000/api/profile -H "x-demo-role: veteran"
curl -s "http://localhost:3000/api/profile?scope=published"
```

### POST /api/profile: save a draft

**Role:** `veteran`. Rejects sensitive content **before** the database write. Saving **always** sets `status` to `DRAFT` and clears consent.

| Field | Type | Rules |
| --- | --- | --- |
| `displayName` | string | required, ≤ 60 chars |
| `civilianTitle` | string | required, ≤ 120 chars |
| `summary` | string | required, ≤ 2000 chars |
| `competencies` | string[] | ≤ 20 items, each ≤ 120 chars |
| `bullets` | string[] | ≤ 20 items, each ≤ 400 chars |
| `branch`, `cadre`, `roleFamily`, `yearsOfService`, `taskIds` | | same rules as `/api/translate` |

```bash
curl -s -X POST http://localhost:3000/api/profile \
  -H "x-demo-role: veteran" -H "content-type: application/json" \
  -d '{"displayName":"Rajesh N.","branch":"ARMY","cadre":"JCO","roleFamily":"LOGISTICS_CONVOY",
       "yearsOfService":17,"taskIds":["t-convoy"],"civilianTitle":"Supply Chain Lead",
       "summary":"Logistics professional.","competencies":["Supply Chain Optimization"],
       "bullets":["Planned freight movements"]}'
```

**Response 200:** `{ "profile": { … } }`.
**Response 422** (sensitive text):

```json
{ "error": "Profile contains sensitive content. Redact flagged terms before saving.",
  "flagged": { "summary": [ { "category": "UNIT_FORMATION", "match": "5th Battalion", "start": 10, "end": 23 } ] } }
```

### PUT /api/profile: publish or unpublish

**Role:** `veteran`.

| Body | Effect |
| --- | --- |
| `{ "status": "PUBLISHED", "consent": true }` | Publishes. `consent` must be exactly `true`. Requires a title, summary and ≥ 1 bullet. Stored fields are re-scanned. |
| `{ "status": "DRAFT" }` | Unpublishes and clears consent. |

| Error | When |
| --- | --- |
| `400` | `status` invalid; `consent` missing/false when publishing; title, summary or bullets missing |
| `403` | not the veteran |
| `422` | stored profile contains sensitive content (`flagged` lists fields) |

```bash
curl -s -X PUT http://localhost:3000/api/profile \
  -H "x-demo-role: veteran" -H "content-type: application/json" \
  -d '{"status":"PUBLISHED","consent":true}'
```

---

## GET /api/matches

**Role:** `veteran` only. Returns everything the matching tabs need, computed from the saved profile.

| Field | Meaning |
| --- | --- |
| `heldSkills` | Skills the veteran can credibly claim |
| `gapSkills` | Most frequently missing skills across the 5 best-matching jobs |
| `jobs` | Every job as `{ job, scorePercent, matchedSkills, missingSkills }`, best first |
| `jobBridges` | Job id → the **Recommended Reskilling Bridge**: up to 2 `{ course, closesSkills, eligibleForCadre }` that close that job's *own* missing skills (best first; empty when there are no gaps or no matching course) |
| `catalogue` | All reskilling courses |
| `courses` | Courses ranked by gaps closed: `{ course, closesSkills, eligibleForCadre }` |
| `mentors` | Mentors ranked: `{ mentor, sharedSkills, gapSkillsCovered, sameBranch, relevanceScore }` |
| `applications` / `invites` | `{ id, jobId, status }`, the veteran's applications and received invites (`status` is `SUBMITTED` or `PLACED`) |
| `startedCourseIds` | Pathways already started |
| `requestedMentorIds` | Mentors already requested |

Every `job` and `course` carries **provenance** fields: `sourceType` (`curated_demo`, `dgr_reference` or `partner_feed`), `lastVerifiedAt` (`YYYY-MM-DD`) and `zeroFeeVerified` (no recruitment or placement fee charged to the veteran). Jobs also carry `sourceUrl` (link to the original listing, or `null` for demo data). Seeded data is `curated_demo` or `dgr_reference`; neither is a live feed. Jobs imported with the optional [job-sync CLI](job-sync.md) can be `partner_feed`.

```bash
curl -s http://localhost:3000/api/matches -H "x-demo-role: veteran"
```

See [Architecture → Scoring](architecture.md#how-scores-are-calculated) for the formulas.

---

## Applications

### POST /api/applications

Creates an application (veteran) or an interview invite (employer). Idempotent.

| Role | Body | Effect | Impact event |
| --- | --- | --- | --- |
| `veteran` | `{ "jobId": "job-flipkart-scm" }` (optional `"kind": "APPLICATION"`) | Records an application | `EMPLOYER_CONNECTION` |
| `employer` | `{ "jobId": "…", "veteranId": "vet-peer-1" }` | Records an invite. The veteran must be published **with consent** | `INTERVIEW_SCHEDULED` |
| `family` | any | `403` | |

**Response:** `201` or `200` with

```json
{ "created": true, "kind": "APPLICATION", "jobId": "job-flipkart-scm" }
```

(employer responses also include `veteranId`).

| Error | When |
| --- | --- |
| `400` | `jobId` missing/unknown; employer `veteranId` missing or unknown |
| `403` | wrong role, or the target veteran has not published with consent |

```bash
# veteran applies
curl -s -X POST http://localhost:3000/api/applications \
  -H "x-demo-role: veteran" -H "content-type: application/json" -d '{"jobId":"job-flipkart-scm"}'

# employer invites a published veteran
curl -s -X POST http://localhost:3000/api/applications \
  -H "x-demo-role: employer" -H "content-type: application/json" \
  -d '{"jobId":"job-lt-reliability","veteranId":"vet-peer-1"}'
```

### PATCH /api/applications

The veteran voluntarily reports a placement. **Role:** `veteran`.

Body: `{ "applicationId": 1, "status": "PLACED" }` (`applicationId` is the integer `id` from `/api/matches`).
Response: `{ "applicationId": 1, "status": "PLACED", "alreadyPlaced": false }`. Logs `PLACEMENT_REPORTED` once. `404` if the application is not the veteran's.

---

## POST /api/mentors/request

Requests an intro to a mentor. **Role:** `veteran`.

Body: `{ "mentorId": "mentor-army-scm", "message": "Would love an intro" }`. `message` is optional, ≤ 500 chars, and OPSEC-scanned.

| Response | When |
| --- | --- |
| `201 { "created": true, "mentorId": "…" }` | first request for that mentor |
| `200 { "created": false, … }` | repeat |
| `400` | unknown mentor, or message too long |
| `422 { "error", "findings": [ … ] }` | message contains sensitive content |

Logs `MENTOR_REQUESTED` once per mentor.

---

## POST /api/pathways

Starts a reskilling pathway. **Role:** `veteran`. Body: `{ "courseId": "course-dgr-scm" }`.
Response `201`/`200`: `{ "created": true, "courseId": "course-dgr-scm" }`. Logs `PATHWAY_STARTED` once per course. `400` for an unknown course.

---

## Family

### GET /api/family

**Role:** any. The server decides what you may see.

| Caller | Result |
| --- | --- |
| `veteran` | always the full hub |
| anyone else, sharing **ON** | the full hub |
| anyone else, sharing **OFF** | `{ "shareEnabled": false, "tasks": null, "progress": null }` |

```json
{
  "shareEnabled": true,
  "tasks": [ { "id": "fam-echs", "category": "HEALTHCARE", "title": "Enrol family in ECHS",
               "detail": "…", "done": false } ],
  "progress": { "done": 0, "total": 8 }
}
```

### PATCH /api/family

**Role:** `veteran` only (others `403`). Send a task update, the sharing lock, or both:

| Body | Effect |
| --- | --- |
| `{ "taskId": "fam-echs", "done": true }` | Ticks or unticks a checklist item |
| `{ "shareFamilyProgress": false }` | Turns the family sharing lock OFF (or `true` for ON) |

Response: the same shape as `GET` (full hub). `400` if neither is sent or types are wrong; `404` for an unknown task.

```bash
curl -s -X PATCH http://localhost:3000/api/family \
  -H "x-demo-role: veteran" -H "content-type: application/json" \
  -d '{"shareFamilyProgress":false}'
```

---

## GET /api/impact

**Role:** any. Live outcome metrics and the SaaS model.

```json
{
  "metrics": { "employerConnections": 24, "pathwaysStarted": 17, "interviewsScheduled": 9,
               "placementsReported": 4, "mentorRequests": 11 },
  "context": { "verifiedEmployers": 13, "publishedProfiles": 3 },
  "saas": {
    "assumptionsNote": "Illustrative assumptions: …",
    "employerSubscriptions": { "employers": 13, "pricePerYearInr": 120000, "totalInr": 1560000 },
    "sponsoredPathways": { "pathways": 17, "feePerPathwayInr": 4000, "totalInr": 68000 },
    "totalAnnualInr": 1628000
  }
}
```

---

## Reference tables

### Role families

`LOGISTICS_CONVOY`, `COMMS_RADAR`, `FLEET_VEHICLE_MAINTENANCE`, `AVIATION_MRO`, `SECURITY_RISK`, `MEDICAL_FIELD_LOGISTICS`, `PERSONNEL_TRAINING_ADMIN`, `CIVIL_ELECTRICAL_ENGINEERING`

### Task ids

| Id | Task |
| --- | --- |
| `t-convoy` | Planned vehicle movements and transport schedules |
| `t-inventory` | Managed stores, spares and inventory accountability |
| `t-maint` | Supervised preventive maintenance of equipment |
| `t-comms` | Operated and maintained communication and radar systems |
| `t-infosec` | Handled secure communication and information procedures |
| `t-avionics` | Performed aircraft and avionics inspections and servicing |
| `t-risk` | Led safety, security and risk assessments |
| `t-emergency` | Coordinated emergency and disaster-relief response |
| `t-lead` | Led and mentored a team of technicians or staff |
| `t-train` | Designed and delivered training programmes |
| `t-budget` | Prepared budgets and managed procurement |
| `t-project` | Planned and delivered multi-stage projects |
| `t-electrical` | Maintained power, electrical and utility infrastructure |
| `t-civil` | Supervised construction, repair and engineering works |
| `t-medical` | Coordinated medical supplies and care logistics |
| `t-records` | Maintained personnel records, rosters and administration |
| `t-lean` | Improved workflows and reduced turnaround time |
| `t-warehouse` | Ran depot, warehouse or ration-store operations |
| `t-forecast` | Forecast demand and planned stock levels |
| `t-quality` | Audited work against quality standards and found root causes |
| `t-continuity` | Planned for contingencies and continuity of operations |
| `t-access` | Controlled access and monitored security systems |
| `t-contract` | Managed contracts, suppliers and stakeholder coordination |

### Civilian role families (output of `roleMatches`)

`SUPPLY_CHAIN`, `MANUFACTURING_OPS`, `CYBERSECURITY`, `AVIATION_MAINTENANCE`, `FACILITIES_EHS`, `PROGRAM_MANAGEMENT`, `HR_LEARNING`, `HEALTHCARE_OPS`

### Seed ids you can use in examples

- **Veterans:** `vet-demo` (draft), `vet-peer-1`, `vet-peer-2`, `vet-peer-3` (published)
- **Jobs:** `job-flipkart-scm`, `job-mahindra-fleet`, `job-lt-reliability`, `job-tatamotors-qa`, `job-tcs-soc`, `job-hdfc-grc`, `job-aiesl-ame`, `job-tasl-avionics`, `job-jsw-ehs`, `job-cbre-fm`, `job-tataprojects-pm`, `job-infosys-ld`, `job-apollo-ops`, `job-bluedart-wh`, `job-delhivery-planning`, `job-itc-qms`, `job-wipro-bcp`, `job-lt-contracts`
- **Courses:** `course-dgr-scm`, `course-pmp`, `course-lss`, `course-sec`, `course-iso45001`, `course-car66`, `course-healthadmin`, `course-hr`, `course-facilities`, `course-erp`, `course-iso9001`, `course-bcm`, `course-contracts`
- **Mentors:** `mentor-army-scm`, `mentor-navy-reliability`, `mentor-iaf-ame`, `mentor-army-soc`, `mentor-army-fleet`, `mentor-navy-pm`, `mentor-iaf-ld`
- **Family tasks:** `fam-housing`, `fam-school`, `fam-echs`, `fam-sparsh`, `fam-zsb`, `fam-finance`, `fam-insurance`, `fam-docs`

### Impact event types

| Event | Logged when |
| --- | --- |
| `EMPLOYER_CONNECTION` | a veteran applies to a job |
| `PATHWAY_STARTED` | a veteran starts a course |
| `INTERVIEW_SCHEDULED` | an employer invites a veteran |
| `PLACEMENT_REPORTED` | a veteran reports a placement |
| `MENTOR_REQUESTED` | a veteran requests a mentor intro |
