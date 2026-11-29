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

**Try it in the browser:** sign in at `/login` first (the explorer then sends your session cookie automatically), open `/api-docs`, expand any operation and press **Try it out → Execute**. Operations answer for the account you are signed in as.

**Use it with tools:** import `docs/openapi.json` (or the `/api/openapi.json` URL) into Postman, Insomnia or Bruno, or generate a client, for example `npx openapi-typescript docs/openapi.json -o api-types.ts`.

The spec cannot silently drift from the code: `npm test` validates it against the OpenAPI 3.1 schema, checks that every route file and HTTP method is documented (and nothing extra is), and checks that `docs/openapi.json` is up to date. After changing `src/lib/openapi.ts` run `npm run openapi:export`.

- [Conventions](#conventions) · [Translate](#post-apitranslate) · [Profile](#profile) · [Matches](#get-apimatches) · [Applications](#applications) · [Mentor requests](#post-apimentorsrequest) · [Pathways](#post-apipathways) · [Family](#family) · [Impact](#get-apiimpact)
- [Reference tables](#reference-tables): valid ids and enums

## Conventions

### Accounts and separate workspaces

Identity comes **only** from the HttpOnly `sm_session` cookie that `/api/auth/login` and `/api/auth/register` set. A request without a valid session gets `401`; a signed-in account of the wrong type gets `403`. The old `x-demo-role` header is **ignored**.

Each account works only on its own data, enforced by the server:

| Account | May do | Sees |
| --- | --- | --- |
| `veteran` | Edit and publish **own** profile, read matches, apply, report placement, request mentors, start pathways, edit **own** family hub | Only their own profile, applications, pathways, mentor requests and checklist |
| `employer` | Manage the company's roles, review and move applications, read published profiles, send interview invites for the company's open roles | Their company's roles and applications, published consented profiles, and the invites **that employer account** sent |
| `family` | Read one veteran's family hub **only if that veteran allows it** | The single veteran named at registration (`veteranEmail`) |

A new veteran account gets a private, empty profile and a private family checklist, with family sharing **OFF** until the veteran turns it on. After 5 failed sign-ins for an email the account is locked for 15 minutes (`429` with `Retry-After`).

### Signing in with curl

```bash
curl -s -c cookies.txt http://localhost:3000/api/auth/login \
  -H "content-type: application/json" \
  -d '{"email":"rajesh.veteran@secondmission.in","password":"demo1234"}'
```

Add `-b cookies.txt` to every following request. Demo accounts (all with password `demo1234`): `rajesh.veteran@secondmission.in` (veteran), `hr@tatalogistics.in` (employer for **Tata Logistics**, which owns three seeded roles), `sunita.family@secondmission.in` (family, follows Rajesh).

Registering an **employer** needs a `company` (2 to 80 characters): `{ "name": "…", "email": "…", "password": "…", "role": "employer", "company": "Acme Freight" }`.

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
| `cadre` | string | `OFFICER`, `JCO`, `OR`, `AGNIVEER` (4-year short-service exit; `yearsOfService` must then be 4 or less) |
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
      "rationale": "Your experience maps to Fleet Management, Logistics Planning, ...",
      "ncoCode": "1324", "ncoTitle": "Supply, Distribution and Related Managers" }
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

- `roleMatches` always holds the top 3, sorted by `fitPercent` (max 97). Each carries the nearest **NCO-2015** 4-digit occupation group (`ncoCode`, `ncoTitle`); it is indicative, so confirm the exact occupation on the NCO portal.
- Courses in `/api/matches` carry `creditBridge`: an indicative NSQF / IGNOU credit note (for example up to 50% credit for Agniveer Skill Certificate holders) or `null`. Courses open to `OR` are open to `AGNIVEER` too.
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
curl -s http://localhost:3000/api/profile -b cookies.txt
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
  -b cookies.txt -H "content-type: application/json" \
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
  -b cookies.txt -H "content-type: application/json" \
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
curl -s http://localhost:3000/api/matches -b cookies.txt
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
  -b cookies.txt -H "content-type: application/json" -d '{"jobId":"job-flipkart-scm"}'

# employer invites a published veteran
curl -s -X POST http://localhost:3000/api/applications \
  -b employer-cookies.txt -H "content-type: application/json" \
  -d '{"jobId":"job-lt-reliability","veteranId":"vet-peer-1"}'
```

### PATCH /api/applications

The veteran updates one of their own rows. **Role:** `veteran`.

| Body `status` | Meaning | Response |
| --- | --- | --- |
| `PLACED` | Voluntarily report a placement (application or invite) | `{ "applicationId": 1, "status": "PLACED", "alreadyPlaced": false }`; logs `PLACEMENT_REPORTED` once |
| `ACCEPTED` / `DECLINED` | Answer an **employer invite** | `{ "applicationId": 5, "status": "ACCEPTED" }` |

`applicationId` is the integer `id` from `/api/matches` (`applications` or `invites`). `404` if the row is not the veteran's (or, for `ACCEPTED` / `DECLINED`, is not an invite); `409` if the invite was already answered.

Employer invites (`POST` with an employer session) are limited to **open roles of the employer's own company** and to veterans who published with consent; anything else is `403`.

**Interview details (optional, employer invites only).** Add `interviewMode` (`VIDEO`, `ONSITE` or `PHONE`) and `proposedWindow` (3 to 80 plain characters, for example `"Next Tue–Thu, 11:00–13:00 IST"`) to the invite body. A bad mode or odd characters is `400`; a window that trips the OPSEC scan (a phone number, a place name from the sensitive list, and so on) is `422` with `findings`. The details are saved on the invite, returned in the response, shown to the veteran in the `invites` list of `GET /api/matches` and in the notification text, and listed for the employer on the Invites page. A repeated invite keeps its first details.

---

## POST /api/mentors/request

Requests an intro to a mentor. **Role:** `veteran`.

Body: `{ "mentorId": "mentor-army-scm", "message": "Could we practise an interview?", "sessionType": "MOCK_INTERVIEW" }`. `message` is optional, ≤ 500 chars, and OPSEC-scanned. `sessionType` is optional and one of `CAREER_CHAT` (default), `MOCK_INTERVIEW`, `RESUME_REVIEW` or `ONBOARDING_BUDDY`; the first request for a mentor keeps its type. `GET /api/matches` returns the same requests as `requestedMentors: [{ mentorId, sessionType }]`.

| Response | When |
| --- | --- |
| `201 { "created": true, "mentorId": "…", "sessionType": "MOCK_INTERVIEW" }` | first request for that mentor |
| `200 { "created": false, … }` | repeat |
| `400` | unknown mentor, unknown `sessionType`, or message too long |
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
| anyone else, sharing **OFF** | `{ "shareEnabled": false, "tasks": null, "progress": null, "spousePathways": null }` |

```json
{
  "shareEnabled": true,
  "tasks": [ { "id": "fam-echs", "category": "HEALTHCARE", "title": "Enrol family in ECHS",
               "detail": "…", "done": false } ],
  "progress": { "done": 0, "total": 10 },
  "spousePathways": [ { "id": "spouse-remote-freelance", "title": "Remote freelancing", "mode": "REMOTE",
                        "summary": "…", "firstSteps": ["…"], "whyItFits": "…" } ]
}
```

Task `category` is one of `HOUSING`, `SCHOOLING`, `HEALTHCARE`, `ADMIN`, `FINANCE` or **`SPOUSE_CAREER`** (two tasks for planning and taking a first career or skilling step). `spousePathways` is a curated list of remote-friendly and flexible career and skilling pathways for military spouses and dependents (`mode` is `REMOTE`, `FLEXIBLE` or `SKILLING`). It is guidance, not live listings, and it is withheld (`null`) together with the checklist when the sharing lock is OFF.

### PATCH /api/family

**Role:** `veteran` only (others `403`). Send a task update, the sharing lock, or both:

| Body | Effect |
| --- | --- |
| `{ "taskId": "fam-echs", "done": true }` | Ticks or unticks a checklist item |
| `{ "shareFamilyProgress": false }` | Turns the family sharing lock OFF (or `true` for ON) |

Response: the same shape as `GET` (full hub). `400` if neither is sent or types are wrong; `404` for an unknown task.

```bash
curl -s -X PATCH http://localhost:3000/api/family \
  -b cookies.txt -H "content-type: application/json" \
  -d '{"shareFamilyProgress":false}'
```

---

## Skilling providers

Provider accounts (register with `role: "provider"` and an organisation name) start `PENDING` like employers and cannot post until verified. They only ever reach their own pathways and those pathways' learners.

| Call | What it does |
| --- | --- |
| `GET /api/provider/courses` | The provider's pathways, open first, with `learners`, `completed` and `confirmed` counts |
| `POST /api/provider/courses` | Post a pathway: `{ title, durationWeeks, teachesSkills[1-6], eligibilityNote, cadres[] }`. `201`; veterans see it labelled provider-posted and unverified. `403` until verified, `422` with `reasons` for fees, links, phone numbers or chat-app contact, `429` after 10 a day |
| `PATCH /api/provider/courses` | `{ courseId, status: "OPEN" \| "CLOSED" }`. A closed pathway is hidden and cannot be started (`400`) |
| `GET /api/provider/learners` | Veterans on the provider's pathways: `enrollmentId`, `courseTitle`, `veteranName` (display name only), `status`, `confirmed` |
| `PATCH /api/provider/learners` | `{ enrollmentId, confirmed: true }` confirms a completion the veteran reported (`409` if not yet reported, `404` if not the provider's learner) |

### PATCH /api/pathways: report a completion

**Veteran only.** `{ "courseId": "course-dgr-scm", "status": "COMPLETED" }`. The veteran must have started the pathway (`404` otherwise). It is voluntary, counted once (`TRAINING_COMPLETED`), and the provider may then confirm it. `GET /api/matches` returns `enrollments: [{ courseId, status, confirmed }]`.

## Veteran-support organisations and the support network

Organisation accounts (register with `role: "organization"` and an organisation name) start `PENDING` and cannot post until verified. They reach only their own resources and the requests made to them. Veterans and families browse open resources; veterans may ask for help.

| Endpoint | Purpose |
|---|---|
| `GET /api/support?category=&q=` | Open resources for veterans and families. A veteran also gets `requests: [{ resourceId, status }]`. `403` for other accounts |
| `POST /api/support/request` | Veteran only. `{ resourceId, message? }` (max 500 chars). One request per resource (`201`, then `200`). `400` for a closed or unknown resource, `422` for OPSEC findings or scam text, `429` after 10 a day. Logs `SUPPORT_REQUESTED` |
| `GET /api/organization/resources` | The organisation's resources with `requests` and `newRequests` counts |
| `POST /api/organization/resources` | `{ title, category, city, description }`. `201`; shown as organisation-posted and unverified. `403` until verified, `422` for fees, links, phone numbers or chat-app contact, `429` after 10 a day |
| `PATCH /api/organization/resources` | `{ resourceId, status: "OPEN" | "CLOSED" }`. A closed resource is hidden from veterans |
| `GET /api/organization/requests` | Requests for the organisation's resources: display name, resource and message only |
| `PATCH /api/organization/requests` | `{ requestId, status: "ACKNOWLEDGED" }`. Notifies the veteran (kind `SUPPORT_UPDATE`). `404` if the request is not for this organisation |

Categories: `COUNSELLING`, `LEGAL_AID`, `WELFARE`, `HOUSING`, `HEALTH`, `EMPLOYMENT_SUPPORT`, `EDUCATION`.

## Trust and abuse limits

| Limit | Value | Response |
| --- | --- | --- |
| Sign-ups per connection | 8 per hour | `429` with `Retry-After` |
| New invites per employer account | 15 per day | `429` |
| New roles per employer account | 10 per day | `429` |
| Wrong passwords per email | 5 per 15 minutes | `429` |

Employer accounts start `verification: "PENDING"`. Posting a role or sending an invite then returns `403` with `{ "verification": "PENDING" }` until an admin verifies the account (`REJECTED` stays blocked). Role titles and interview windows that look like scams (fees or payment routes, chat-app contact, links, phone numbers or emails, guaranteed-job promises) return `422` with `reasons`. Registration refuses throwaway email domains and any value in the hidden `website` field (`400`).

### GET and PATCH /api/account/preferences

**Veteran only.** `GET` returns `{ "invitesOpen": true, "blockedEmployers": [ { "employerId", "company" } ] }`. `PATCH { "invitesOpen": false }` pauses invites: the veteran is hidden from the candidate list and invites to them return `403`.

### POST /api/invites/block

**Veteran only.** Body `{ "applicationId": 5, "report": true, "reason": "Asked me to pay a fee" }` blocks the employer behind that invite (404 if the invite is not theirs) and, with `report: true`, reports them. Three reports from different veterans set the account to `REJECTED`. `DELETE` with `{ "employerId" }` lifts a block.

### GET and PATCH /api/admin/accounts

**Admin only** (demo: `admin@secondmission.in`). `GET` returns `{ "pending": [...], "reported": [...] }`. `PATCH { "userId", "verification": "VERIFIED" | "REJECTED" }` decides an account.

## Account

Every signed-in account (veteran, employer or family) manages its own account. All calls need the session cookie (`401` otherwise) and act only on the signed-in account.

### GET /api/account

Returns `{ "account": { "id", "name", "email", "role", "company", "profileId", "createdAt" } }`; a family account also gets `"following": { "displayName" }`. The password hash is never returned.

### PATCH /api/account

Body `{ "name": "Rajesh Nair" }` (2 to 60 characters, else `400`). Only the display name changes: email, account type and company are fixed after registration, and extra fields are ignored.

### POST /api/account/password

Body `{ "currentPassword": "…", "newPassword": "…" }`. The new password is 8 to 128 characters and must differ from the current one (`400`). A wrong current password is `401` and counts towards the same lockout as sign-in (5 failures lock the account for 15 minutes, `429`). On success every **other** session is ended and the response is `{ "ok": true, "otherSessionsSignedOut": 1 }`; the session in use stays.

### POST /api/auth/logout-all

Ends every session of the account, this one included, and clears the cookie: `{ "ok": true, "sessionsEnded": 3 }`.

### DELETE /api/account

Body `{ "password": "…", "confirm": "DELETE" }`. Permanently deletes the account: `400` without the exact confirmation text, `401` for a wrong password (counted towards the lockout). A **veteran's** profile, applications, mentor requests, notifications, checklist and activity are deleted with it, family accounts that followed them are kept but unlinked, and the email can be registered again. An **employer's** posted roles are closed, not deleted. The cookie is cleared.

## Employer workspace

All three endpoints need an **employer** session with a company (`403` otherwise). Roles are the jobs whose employer name matches the account's company; an employer never reaches another company's roles or applications.

### GET /api/employer/jobs

```bash
curl -s http://localhost:3000/api/employer/jobs -b employer-cookies.txt
```

Returns `{ "company": "Tata Logistics", "roles": [ { "job": {…}, "applicants": 2, "newApplicants": 1, "invitesSent": 0 } ] }`, open roles first.

### POST /api/employer/jobs: post a role

```bash
curl -s -X POST http://localhost:3000/api/employer/jobs -b employer-cookies.txt \
  -H "content-type: application/json" \
  -d '{"title":"Depot Operations Manager","location":"Nagpur","sector":"Logistics","familyId":"SUPPLY_CHAIN","requiredSkills":["Warehouse Operations","Inventory Management","Team Leadership"],"salaryRangeLpa":"10-15"}'
```

Optional fields: `roleTrack` (`FULL_TIME` default, or `PRE_EXIT_FELLOWSHIP`: a 12-week fellowship a serving person can start about 180 days before leaving; the salary is then a stipend) and `inclusionTags` (any of `Women Veterans`, `PwD-Inclusive`, `GCC / Tech Fast-Track`, `Agniveer-Friendly`; others are `400`). Every job returned by the API carries `roleTrack` and `inclusionTags`.

`201` with `{ "job": {…} }`. The job is `verified: false`, `zeroFeeVerified: false`, `postedByEmployer: true`, so veterans see it labelled as unverified. Validation (`400`): title 3 to 80 plain characters, city 2 to 60, `sector` from the sector list, `familyId` a civilian role family, **3 to 8** different skills from the platform vocabulary, salary `low-high` in lakh rupees (low at least 1, high at most 200, high not below low).

### PATCH /api/employer/jobs: close or reopen

Body `{ "jobId": "job-tatalogistics-transport", "status": "CLOSED" }` (or `"OPEN"`). A closed role disappears from veterans' `/api/matches` and takes no applications or invites (`400`). `404` if the role is not the company's.

### GET /api/employer/applications

`{ "applications": [ Applicant ] }`, newest first. Each applicant has `applicationId`, `status`, `appliedAt`, `updatedAt`, `job`, `scorePercent`, `matchedSkills`, `missingSkills` and the applicant's current `profile`. A veteran who applies shares their current profile with that role's employer.

### PATCH /api/employer/applications: move an application

Body `{ "applicationId": 4, "status": "SHORTLISTED" }`. Allowed steps:

| From | To |
| --- | --- |
| `SUBMITTED` | `SHORTLISTED`, `DECLINED` |
| `SHORTLISTED` | `INTERVIEW`, `DECLINED` |
| `INTERVIEW` | `DECLINED` |

Any other move is `409`; an unknown status is `400`; an application of another company is `404`. Each move creates an `APPLICATION_UPDATE` [notification](#notifications) for the veteran.

## Notifications

Veteran accounts only, and only their own alerts. An alert is created automatically when an employer sends the veteran an **interview invite** (once per employer, job and veteran; repeating the invite does not add another) and whenever an employer **shortlists, interviews or declines** one of their applications (`kind` `APPLICATION_UPDATE`). The veteran sees a bell with an unread count in the top bar, a banner on the workspace, and the `/notifications` page.

### GET /api/notifications

```bash
curl -s http://localhost:3000/api/notifications -b cookies.txt
```

```json
{
  "notifications": [
    {
      "id": 3,
      "kind": "INTERVIEW_INVITE",
      "title": "Interview invite: Supply Chain Operations Lead",
      "body": "Priya Menon (Employer) invited you to interview for Supply Chain Operations Lead at Flipkart. Review the role and your skill match.",
      "href": "/jobs",
      "createdAt": "2026-11-29T09:30:00.000Z",
      "read": false
    }
  ],
  "unreadCount": 1
}
```

Errors: `401` signed out, `403` not a veteran account.

### POST /api/notifications

Mark one alert read with `{ "id": 3 }` or every alert with `{ "all": true }`. Returns the same shape as GET. `400` if neither is sent. Only the signed-in veteran's own rows can change.

## GET /api/impact

**Role:** any. Live outcome metrics, the SaaS model, and catalog freshness/provenance breakdown.

`metrics.opsecRedactions` is an **anonymous** count of sensitive terms the OPSEC shield caught in `POST /api/translate` and rejected `POST /api/profile` saves, with `opsecByCategory` splitting it by category. Only the category is stored: never the text, never which veteran. Each caught term is one row of type `OPSEC_REDACTED` in `impact_events`, filed under a fixed `anonymous` id.

```json
{
  "metrics": { "employerConnections": 24, "pathwaysStarted": 17, "interviewsScheduled": 9,
               "placementsReported": 4, "mentorRequests": 11, "opsecRedactions": 6 },
  "opsecByCategory": { "LOCATION": 2, "SERVICE_NUMBER": 1, "UNIT_FORMATION": 3 },
  "context": { "verifiedEmployers": 13, "publishedProfiles": 3 },
  "saas": {
    "assumptionsNote": "Illustrative assumptions: …",
    "employerSubscriptions": { "employers": 13, "pricePerYearInr": 120000, "totalInr": 1560000 },
    "sponsoredPathways": { "pathways": 17, "feePerPathwayInr": 4000, "totalInr": 68000 },
    "totalAnnualInr": 1628000
  },
  "catalog": {
    "jobsCount": 18,
    "coursesCount": 13,
    "totalListings": 31,
    "zeroFeeCount": 31,
    "zeroFeePercent": 100,
    "latestVerifiedAt": "2026-11-20",
    "bySource": [
      { "sourceType": "partner_feed", "label": "Partner Feed", "count": 0 },
      { "sourceType": "dgr_reference", "label": "DGR Reference Data", "count": 8 },
      { "sourceType": "curated_demo", "label": "Curated Demo Data", "count": 23 }
    ]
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
