# User Guide

SecondMission is laid out like a dashboard. On a large screen a dark **sidebar** is always on the left; on a phone it opens from the **menu button** in the top bar. The sidebar has three groups:

- **Demo roles** (the **demo role switcher**): move between the four views below.
- **Workspace shortcuts**: jump straight to the Skill Translator, Resume Studio, Verified Jobs, Reskilling Pathways, Veteran Mentors or Family Hub (from any page; the right tab opens for you).
- **Trust & developers**: Safeguards, How it works, and the API documentation.

The **top bar** stays visible as you scroll. It has a **search box** (also **Ctrl+K**, or **⌘K** on a Mac) that opens a quick-jump palette: type a few letters such as "resume" or "family", use the up and down arrows, and press Enter to open the page or workspace tab. Escape closes it. The top bar also holds the **OPSEC Shield Active** badge (it links to the safeguards) and a **Start translating** shortcut. The **sun/moon button** switches between a light and a dark theme: the first visit follows your device's setting, and your choice is remembered. Your printed or PDF resume is always black on white, whichever theme you are using, and the on-screen resume sheet stays white like a sheet of paper.

SecondMission has four views:

| View | Who it is for | Address |
| --- | --- | --- |
| Veteran Workspace | The veteran | `/` |
| Verified Employer Portal | Hiring employers | `/employer` |
| Family View | Spouse, parents, family | `/family` |
| Impact & SaaS Metrics | Programme owners, judges, sponsors | `/impact` |

The green **OPSEC Shield Active** badge in the top bar is always visible: the app never asks for classified, unit, location, mission or service-number details.

> **Demo note:** the role switcher is a convenience for demonstrations, not a login. There are no accounts in this version.

---

## 0. The home page: overview and workspace

The home page (`/`) is both an introduction and the working tool, so nothing needs an extra click:

- **Top band:** what SecondMission is, plus **Start with the Skill Translator** and **See how it works** buttons, and an *On this page* menu.
- **Veteran Workspace:** the interactive translator, resume studio, matches and family hub (section 1 below).
- **Guide below the workspace:** *Why SecondMission is needed* (the jargon gap, static listings that hide skill gaps, transition as a family project, unsafe portals), *Why use it* (for veterans, employers and families), *How it works* (four steps), *How to use it* (a step-by-step list with quick links) and *Responsible design & data transparency*.

In-page links open the right part of the workspace automatically. You can also share or bookmark a direct link: `/#skill-translator`, `/#resume-studio`, `/#verified-jobs`, `/#reskilling`, `/#mentors` or `/#family-hub`.

---

## 1. Veteran Workspace

At the very top of the workspace, four **headline numbers** summarise where you are: your **Profile** status (Draft, private to you, or Published, visible to verified employers), how many **Skills evidenced** you can claim (and how many gap skills remain), your **Best job match** (its percentage, title and employer), and the **Actions taken** so far (applications, pathways started and mentor intros). They come from the same data as the tabs below and update as you act. While your matches are loading they show a dash rather than a made-up number.

A four-step guide runs above the tabs: **1. OPSEC-guarded input**, **2. Competency translation**, **3. Consent and ATS resume**, **4. Matches and reskilling**. It shows where you are (and ticks steps you have finished), and each step is a link. The tab bar stays pinned to the top of the screen while you scroll, so you can switch sections without scrolling back up.

The workspace has five tabs: **Translator & Resume**, **Verified Jobs**, **Reskilling Pathways**, **Veteran Mentors** and **Family Hub**. Use the mouse or the left/right arrow keys to move between tabs.

### 1.1 Translate your experience

On the **Translator & Resume** tab, fill in the *Guided Skill Translator*:

| Field | What to choose |
| --- | --- |
| Service branch | Indian Army, Indian Navy or Indian Air Force |
| Cadre level | Officer, JCO (Junior Commissioned Officer) or OR (Other Ranks & equivalents) |
| Non-sensitive role family | One of eight broad families, for example *Logistics & Convoy Operations* or *Aviation MRO & Avionics* |
| Years of service | Whole number, 0 to 45 |
| Tasks you performed | Tick every statement that applies (17 non-sensitive tasks such as "Supervised preventive maintenance of equipment") |
| Optional accomplishments | Plain text, up to 2000 characters, for example *Cut vehicle turnaround time by 20 percent* |

Click **Translate to civilian profile**. You get:

- **Top civilian role families**: the three best matches with a fit % bar and a one-line reason.
- **Recognised civilian competencies**: for example *Supply Chain Optimization*, with an indicative **NSQF level** for your cadre.
- **Plain-language resume bullets**: military wording rewritten for HR readers.

Translating **replaces** the title, summary, competencies and bullets in your draft below, so translate first and then edit.

### 1.2 The OPSEC Shield

As you type in the accomplishments box, the shield scans the text instantly.

- **Green message**: nothing sensitive found.
- **Amber alert**: it lists each flagged term and why (service number, unit/formation, operational term, location).
- Click **Redact Flagged Terms** to replace each one with `[REDACTED]`.

Email addresses, phone numbers and ID numbers (Aadhaar, PAN, passport and similar) are also blocked: you never need them here. Examples that are flagged: `IC-12345`, `5th Battalion`, `INS Vikrant`, `Command HQ`, `classified`, `deployment`, `Operation Vijay`, `LAC`, `Siachen`. See [OPSEC & Privacy](opsec-and-privacy.md) for the full list.

If you translate without redacting, the server removes the sensitive parts for you and tells you it did.

### 1.3 Edit your resume in the Resume Studio

The left side is the editor, the right side is a live preview of the finished resume.

- Edit your **display name**, **civilian title** and **summary**.
- Add or remove **competencies** (type and press Enter, or click *Add*).
- Edit, add or remove **bullets**.
- The same OPSEC Shield watches every field. While anything is flagged, saving and publishing are disabled.
- An **ATS readiness** panel runs 8 quick checks on how an applicant-tracking system will read your resume: a name and title, a 40-600 character summary, at least 4 skills and 3 bullets, bullets of one or two lines that start with a capital letter, and plain characters. It is **advice only**: it never blocks saving, consent or publishing. The preview uses the standard headings *Summary*, *Skills* and *Experience*.

The badge beside the heading says who can see your profile: `DRAFT (Private)`, `DRAFT (Private, unsaved changes)` or `PUBLISHED (Visible to Verified Employers)`.

The studio has two zones. On the left are the editor and the **Consent and publishing** box (save, consent, publish). On the right is your resume as a one-page sheet, with a small **Your resume** toolbar above it holding the document tools (**Print / Export PDF** and **Copy Plain-Text ATS Resume**). Exporting never changes who can see your profile.

### 1.4 Save, publish and print

| Button | What it does |
| --- | --- |
| **Save draft** | Stores your edits privately. A saved edit always returns the profile to `DRAFT`. |
| Consent checkbox | *"I confirm this profile contains no classified, unit, or deployment details and approve it for publishing."* It unlocks only when the shield is clear and the title, summary and at least one bullet are filled in. |
| **Publish profile** | Saves and publishes. Verified employers can now see it. Requires the consent box. |
| **Unpublish** | Returns the profile to `DRAFT` and hides it from employers. |
| **Copy Plain-Text ATS Resume** | Copies a clean, ASCII-only, single-column version (standard headings, `-` bullets) to your clipboard for online application forms. The button shows *Copied* for a moment. It is disabled while the OPSEC Shield flags anything or the title, summary or bullets are missing. |
| **Print / Export PDF** | Opens the browser print dialog. A print stylesheet hides everything except the resume preview, giving a clean one-page civilian resume in a single plain column (Arial, black text, standard headings, no shadows or boxes). Choose *Save as PDF* as the destination. |

Editing a published profile and saving it makes it a draft again and removes your consent, so you must tick the box again to re-publish.

### 1.5 Verified Jobs

Each job card shows:

- Title, employer, city, sector, salary range (₹ lakh per annum) and a *Verified employer* badge.
- A **provenance line**, for example *Curated Demo Data · Zero-Fee Verified · Updated 20 Nov 2026 (not a live feed)*: where the listing came from, when it was last checked, and whether it is verified to charge you no recruitment or placement fee. Demo listings are never presented as live jobs. A listing imported from a feed may also show a *View the original listing* link.
- **Match %**: the share of the job's required skills you hold, for example "3 of 5 required skills = 60%".
- **Skills you match** (green with a tick) and **Skill gaps** (amber with an alert icon).
- **Recommended Reskilling Bridge**: up to two courses that close *this job's* missing skills, showing which gaps each closes (for example "Closes 2 of 2 gaps"), whether it is open to your cadre, its own provenance line, a **Start Pathway** button, and **View in Reskilling**, which jumps to the Reskilling tab and highlights that course.
- **Express Interest / Apply**: sends your interest to the employer. After applying, **I got this job** lets you voluntarily report a placement.
- A note **Interview invite received** appears if an employer invited you.

### 1.6 Reskilling Pathways

Courses are ranked by how many of your top skill gaps they close. Each card shows the provider, duration, the gaps it closes, and an eligibility note. A badge tells you whether the course is open to your cadre. Click **Start Pathway** to record that you have begun. Resettlement terms change, so always confirm eligibility with DGR or your Zila Sainik Board.

### 1.7 Veteran Mentors

Mentors are veterans who made similar transitions (demo data uses composite profiles). Cards show their journey, shared skills and the gaps they can help with. Click **Request intro**, review or edit the message (the shield checks it, and **Send request** is disabled while anything is flagged), then send. Each mentor can be requested once.

### 1.8 Family Hub (veteran side)

- The switch **Share transition progress with family view: ON/OFF** is yours alone. OFF hides all progress from the Family View immediately.
- The checklist covers *Housing & relocation*, *Children's schooling*, *Healthcare (ECHS)*, *Pension & admin (SPARSH, Zila Sainik Board)* and *Financial planning*. Tick items as you complete them.

---

## 2. Verified Employer Portal

Employers see **only profiles that are published with consent**. Drafts never appear.

1. Use **Filter by civilian competency** to narrow the list. The counter shows *Showing N of M consented profiles*.
2. Each card shows the display name, civilian title, branch, cadre, years of service, summary, competencies and highlights.
3. Choose the role to interview for, then click **Send interview invite**. A veteran can be invited once per role. The invite appears in the veteran's *Verified Jobs* tab.

---

## 3. Family View

A **read-only** view of the veteran's transition checklist.

- While the veteran's lock is **ON**: you see the progress bar and each step with a done / not-done icon.
- While it is **OFF**: you see *"Progress is private"* and nothing else. The server withholds the data, so it cannot be seen by other means.

---

## 4. Impact & SaaS Metrics

All numbers come live from the database.

- **Outcomes**: Verified Employer Connections (applications), Training Pathways Started, Interviews Scheduled (employer invites), Voluntary Placements Reported, plus mentor intros requested, veteran-approved profiles and verified employers.
- **Transition funnel**: connections, interviews and placements as bars.
- **SaaS sustainability model**: annual revenue from *employer hiring subscriptions* (verified employers × ₹1,20,000) and *sponsored reskilling pathways* (pathways started × ₹4,000). Veterans always use the service free. These prices are illustrative assumptions.
- **Responsible design audit**: the safeguards built into the product.

Seeded baseline counts (for example 24 connections) represent earlier cohort activity so the dashboard is meaningful on first run; every action you take adds to them.

---

## A 90-second walkthrough

1. Open **Veteran Workspace**. Type `Led 30 jawans in 5th Battalion IC-12345 deployment` into accomplishments, see the alert, click **Redact Flagged Terms**.
2. Click **Translate to civilian profile**.
3. In the Resume Studio tick the consent box and **Publish profile**.
4. **Verified Jobs**: open the top match, **Start Pathway** on a suggested course, then **Express Interest / Apply**.
5. **Veteran Mentors**: **Request intro**.
6. **Family Hub**: switch sharing **OFF**, open **Family View** and see it locked.
7. **Verified Employer Portal**: filter by *Supply Chain Optimization* and **Send interview invite**.
8. **Impact & SaaS Metrics**: watch the counters move.

## Resetting the demo

Stop the server and delete `data/secondmission.db`, `data/secondmission.db-wal` and `data/secondmission.db-shm`. The next start recreates and reseeds everything.
