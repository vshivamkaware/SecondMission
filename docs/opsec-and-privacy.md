# OPSEC & Privacy

SecondMission is designed so a veteran **cannot accidentally disclose** classified or operational information, and so that the veteran, not the platform, decides who sees their data.

## What the product never asks for

There is no field for unit, battalion, regiment, base, posting, deployment location, mission details, rank-and-service number or any identification number. Inputs are dropdowns, tick boxes of generic tasks, and one optional free-text box, which is guarded by the shield.

## The OPSEC Shield

Implemented in `src/lib/opsec.ts` as pure functions, used in two places:

| Where | Purpose |
| --- | --- |
| Browser (live, as you type) | Instant feedback and the *Redact Flagged Terms* button |
| Server (API routes) | The real enforcement. The browser check can be bypassed, the server one cannot |

### What is flagged

| Category | Examples | Rule |
| --- | --- | --- |
| `SERVICE_NUMBER` | `IC-12345`, `JC 98765`, `1234567A` | Prefixes `IC`, `JC`, `NJ`, `NRS`, `SS`, `MR`, `NR`, `AC`, `AF`, `NA`, `PC` followed by 4–7 digits; or 6–8 digits ending in a letter |
| `UNIT_FORMATION` | `5th Battalion`, `Rajput Regiment`, `No. 7 Squadron`, `Brigade`, `Platoon`, `Flotilla`, `INS Vikrant`, `Command HQ`, `HQ` | Formation words (with an optional leading number), `INS <Name>`, and command/corps/division headquarters |
| `OPERATIONAL_TERM` | `classified`, `secret`, `top secret`, `deployment`, `deployed`, `Operation Vijay`, `patrol coordinates`, `LOC`, `LAC` | Keywords; `Operation` must be followed by a capitalised codename, and `LOC`/`LAC` must be uppercase |
| `LOCATION` | `air base`, `cantonment`, `naval base`, `forward base`, `army camp`, `Siachen`, `Kargil`, `Galwan`, `Doklam`, `Pangong`, `Tawang`, `Sir Creek`, GPS coordinate pairs | Base terms, a short list of sensitive geographies, and decimal latitude/longitude |

Ordinary civilian text is left alone: *"ISO 45001 audits"* and *"logistics operations"* are not flagged.

### Redaction

Each flagged span is replaced by `[REDACTED]`. Overlapping matches (for example `top secret classified`) are merged so nothing partial is left behind. When redaction leaves a dangling phrase such as "Led 30 team members in", the translator trims trailing prepositions before using the text in a bullet.

> The scanner is a **safety net, not a guarantee**. It uses patterns and a keyword list; it cannot recognise every possible sensitive detail. The veteran's consent confirmation (below) is the final human check.

## Where the check is enforced

| Operation | Behaviour on sensitive content |
| --- | --- |
| `POST /api/translate` | Does **not** fail: translates from the redacted text and returns the findings |
| `POST /api/profile` (save draft) | `422`, nothing is written |
| `PUT /api/profile` (publish) | `422`, re-scans the stored profile first |
| `POST /api/mentors/request` | `422`, nothing is written |
| Optional AI polish | Input is redacted first; the model's output is scanned again and discarded if unsafe |

## Consent-gated publishing

- A profile is **`DRAFT`** by default and visible only to the veteran.
- To publish, the veteran must tick: *"I confirm this profile contains no classified, unit, or deployment details and approve it for publishing."* The checkbox stays disabled while the shield finds anything.
- The API requires `consent: true` on the publish call and stores `consent_given = 1`.
- **Any later edit** that is saved returns the profile to `DRAFT` and clears consent, so a changed profile is never published without fresh approval.
- Employers can read only rows that are `PUBLISHED` **and** have consent recorded. An employer cannot invite a veteran who has not published with consent (`403`).

## Veteran-controlled family sharing

- The switch *Share transition progress with family view* belongs to the veteran.
- With the switch **OFF**, `GET /api/family` for any non-veteran role returns `{ shareEnabled: false, tasks: null, progress: null }`. The data is withheld by the server, not merely hidden on screen.
- Only the veteran role can change checklist items or the switch.

## Data minimisation

- Stored about a veteran: display name (for example "Rajesh N."), branch, cadre, role family, years of service, selected generic tasks, and the civilian text the veteran approved.
- No phone, email, address, ID or unit data is collected anywhere.
- No analytics, trackers or third-party scripts. Fonts are fetched at build time.
- The optional AI polish is **off** unless you set an API key. When on, only redacted resume bullets are sent.

## Accessibility as a privacy and dignity feature

Keyboard-accessible controls with visible focus, labelled fields, proper heading order, high-contrast colours and a skip link make the tool usable by veterans with disabilities and on any device.

## What this demo does not do

Be clear about the limits before using it beyond a demo:

- **No real authentication or accounts.** The `x-demo-role` header and role switcher illustrate the rules; anyone who can reach the server can set the header. A real deployment needs identity (sign-in), per-user data ownership and employer verification.
- **No encryption at rest, backups or audit trail** for the SQLite file.
- **Employers, mentors and courses are illustrative.** Company names do not imply any hiring relationship; mentors are composite profiles.
- **Eligibility notes are indicative.** Confirm DGR/resettlement terms with DGR or the Zila Sainik Board.
- **The shield cannot catch everything.** Keep the consent step and consider human review for production.
