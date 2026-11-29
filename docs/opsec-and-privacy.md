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
| `UNIT_FORMATION` | `5th Battalion`, `Rajput Regiment`, `No. 7 Squadron`, `Brigade`, `Platoon`, `Flotilla`, `INS Vikrant`, `Command HQ`, `HQ`, `5 Para`, `3 GR`, `Sikh Regt`, `Gorkha Rifles`, `Maratha Light Infantry`, `Para (SF)`, `Regt`, `Bn`, `Armd`, `Arty`, `Rif`, `AFB` | Formation words (with an optional leading number), `INS <Name>`, command/corps/division headquarters, unambiguous abbreviations (`Regt`, `Bn`, `Armd`, `Arty`, `Rif`, `AFB`), a number before a regiment name (`5 Para`, `3 GR`), and a regiment name followed by a unit word (`Sikh Regt`, `Gorkha Rifles`) |
| `OPERATIONAL_TERM` | `classified`, `secret`, `top secret`, `deployment`, `deployed`, `Operation Vijay`, `Op Rakshak`, `Op-Parakram`, `patrol coordinates`, `LOC`, `LAC`, `Line of Control`, `Line of Actual Control` | Keywords; `Operation`/`Op` must be followed by a capitalised codename (ordinary phrases such as *Operation Manager* are not flagged), and `LOC`/`LAC` must be uppercase |
| `LOCATION` | `air base`, `naval base`, `forward base`, `forward post`, `army camp`, `border sector`, `sector HQ`, `cantonment sector`, `Siachen`, `Kargil`, `Galwan`, `Doklam`, `Pangong`, `Tawang`, `Sir Creek`, GPS coordinate pairs | Base and post terms, a short list of sensitive geographies, decimal latitude/longitude, and `sector` or `cantonment` **only next to operational words** |
| `PERSONAL_DATA` | `name@example.com`, `+91 98765 43210`, `2345 6789 0123` (Aadhaar), `ABCPE1234F` (PAN), `SBIN0001234` (IFSC); with a label: `passport no K1234567`, `Voter ID ABC1234567`, `A/C No. 123456789012` | Email addresses; Indian mobile numbers (10 digits starting 6-9, optional `+91`/`91`/`0`); Aadhaar as `4-4-4` groups, or as a bare 12-digit number **only if it passes the Verhoeff checksum**; PAN and IFSC shapes; and passport, voter-ID and bank-account numbers **only when preceded by their label** |

Ordinary civilian text is left alone: *"ISO 45001 audits"*, *"logistics operations"*, *"banking sector"*, *"Pune cantonment area"*, *"Operation Manager"* and the cities Pune and Bengaluru are not flagged. Words that are also community names or ordinary vocabulary (`Para`, `GR`, `Jat`, `Sikh`, `Mahar`, `sector`, `cantonment`) are flagged only in clear unit or operational context.

**Why personal data is blocked too.** A resume here never needs a phone number, email or ID: employers reach veterans through the platform (interview invites), so these are rejected as well. Detectors are narrow on purpose: a bare 10-digit number starting 1-5, a 12-digit number with a bad checksum, a pincode, a part number, "account management" or "passport office" are not flagged.

**Known trade-off:** a number directly before a regiment name is read as a unit, so harmless text such as "trained 12 Jat students" is flagged. The veteran can rephrase it.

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

## Keeping the portal for its target users, and spam out

SecondMission is for **veterans, transitioning service members, their families, employers, skilling providers and veteran-support organisations**. Veterans are a target for fake recruiters and paid-job scams, so the portal is built to make unwanted contact hard:

| Safeguard | What it does |
| --- | --- |
| **Verification** | Employer, skilling-provider (and later organisation) accounts start `PENDING`. They can look around but cannot post roles or send invites until an admin verifies them. |
| **Admin review** | The admin queue lists accounts waiting for approval and accounts veterans have reported. |
| **Veteran control** | A veteran can pause all invites (and disappear from the candidate list), decline, **block a sender**, or **report** them. Three reports from different veterans suspend the account automatically. |
| **Daily limits** | At most 15 new invites and 10 new roles per employer account per day; 8 sign-ups per connection per hour; 5 wrong passwords lock an account for 15 minutes. |
| **Scam text checks** | Role titles and interview windows are refused if they ask for a fee, mention UPI or a similar payment route, move the conversation to a chat app, include a link, phone number or email, or promise a guaranteed job. |
| **Sign-up guards** | A hidden honeypot field, no throwaway email domains, and no self-registered admin accounts. |
| **Consent first** | Employers see only profiles published with consent, and a veteran who pauses invites is hidden at once. |
| **Zero-fee labels** | Listings show source, date and zero-fee status; employer-posted roles are labelled unverified. |

## Redaction preview and the anonymous counter

When the shield flags text, the banner shows a **before → after preview**: each flagged span with its category (service number, unit / formation, operational term, location, personal data) and the `[REDACTED]` text that replaces it. **Redact Flagged Terms** applies exactly that.

Every term the server catches in the translator or in a profile save also adds to an **anonymous counter** shown on the Impact page and in `GET /api/impact` (`opsecRedactions`). Only the category name is stored, filed under a fixed `anonymous` id with a random reference: the caught text and the veteran are never recorded, so the counter shows that the shield works without keeping anything sensitive.

## What this demo does not do

Be clear about the limits before using it beyond a demo:

- **Accounts are basic.** Sign-in uses scrypt-hashed passwords, HttpOnly session cookies and a lock after repeated failures, and every account works only on its own data. There is no email verification, password reset, MFA or employer verification, and a family member is linked simply by naming the veteran's email (the veteran's sharing lock, OFF by default, is what protects the checklist). Add those before real use.
- **No encryption at rest, backups or audit trail** for the SQLite file.
- **Employers, mentors and courses are illustrative.** Company names do not imply any hiring relationship; mentors are composite profiles.
- **Eligibility notes are indicative.** Confirm DGR/resettlement terms with DGR or the Zila Sainik Board.
- **The shield cannot catch everything.** Keep the consent step and consider human review for production.
