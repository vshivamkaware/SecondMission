# User Guide

SecondMission is laid out like a dashboard. On a large screen a dark **sidebar** is always on the left; on a phone it opens from the **menu button** in the top bar. The sidebar has three groups:

- **Your workspace**: the pages for your account type (a veteran, employer or family account each see their own).
- **Workspace shortcuts**: jump straight to the Skill Translator, Resume Studio, Verified Jobs, Reskilling Pathways, Veteran Mentors or Family Hub (from any page; the right tab opens for you).
- **Trust & developers**: Safeguards, How it works, and the API documentation.

The **top bar** stays visible as you scroll. It has a **search box** (also **Ctrl+K**, or **⌘K** on a Mac) that opens a quick-jump palette: type a few letters such as "resume" or "family", use the up and down arrows, and press Enter to open the page or workspace tab. Escape closes it. The top bar also holds the **OPSEC Shield Active** badge (it links to the safeguards) and a **Start translating** shortcut. The **sun/moon button** switches between a light and a dark theme: the first visit follows your device's setting, and your choice is remembered. Your printed or PDF resume is always black on white, whichever theme you are using, and the on-screen resume sheet stays white like a sheet of paper.

Sign in or create an account at `/login`. There are three account types, and each has its own private workspace:

Before signing in you see the **front page** (`/`) and three public pages: **How it works** (`/how-it-works`), **Safeguards** (`/safeguards`) and **API** (`/api-docs`). After signing in you land on your own home and see only what your account type needs:

| Account | Home | Who it is for |
| --- | --- | --- |
| Veteran | `/workspace` | The veteran: translator, resume, jobs, reskilling, mentors, family hub |
| Employer | `/employer` | Hiring employers: dashboard, candidates, applications, invites and roles for their company |
| Family | `/family` | Spouse, parents, family: one veteran's checklist, read-only |

Every account can also open **Impact & SaaS Metrics** (`/impact`, anonymous totals), **How it works**, **Safeguards** and the **API** pages from the menu. The front page is for signed-out visitors only; signed in, it sends you to your home.

The green **OPSEC Shield Active** badge in the top bar is always visible: the app never asks for classified, unit, location, mission or service-number details.

> **Separate accounts:** a veteran's profile, resume, applications, mentor requests and checklist belong to that veteran alone. Employers see only profiles that were published with consent, and a family member sees one veteran's checklist only while that veteran shares it. Opening another account type's page sends you back to your own home. To try the app quickly, use the demo accounts listed on the login page (password `demo1234`).

---

## 0. The front page and signing in

The front page (`/`) explains what SecondMission is, who it is for (veterans, employers, families), the four-step flow and the safeguards. **Get started free** opens the registration form; **Sign in** opens the login form. A family account must give the email of the veteran it follows. Demo accounts are listed on the login page (password `demo1234`).

---

## 1. Veteran Workspace (`/workspace`)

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
- The checklist also has a **Spouse & dependent career** group (plan the spouse's skills and goals, then take one career or skilling step), and the same page shows the **Spouse & Dependent Career Support** panel with six remote-friendly and flexible pathways (remote freelancing, online tutoring, free digital skilling, welfare-association skill centres, national job portals, home-based micro-business). Your family sees the panel only while sharing is ON.

The checklist covers *Housing & relocation*, *Children's schooling*, *Healthcare (ECHS)*, *Pension & admin (SPARSH, Zila Sainik Board)* and *Financial planning*. Tick items as you complete them.

---

### Your transition journey

At the top of the Veteran Workspace, the **journey card** shows a **readiness ring** (0 to 100) and a stage from *Just starting* to *Mission ready*. It is built from seven milestones: translate your skills (20), polish your resume (10), publish with consent (25), apply to a role (15), start a pathway (10), meet a mentor (10) and plan the family move (10). The card names your next two steps, and each milestone links straight to the right page. You also earn **badges** (First translation, Consent champion, Applicant, Learner, Connected, Family ready, Noticed). Nothing is invented: while your matches load, the steps that need them simply count as not done yet.

### Staying in control of who contacts you

Only **verified** employers can invite you. In **Profile & account → Who can contact you** you can **pause all invites** (you vanish from the employer candidate list) and lift any blocks. On an invite in **Verified Jobs** you can **Decline**, **Block sender** or **Report as spam**. Three reports from different veterans suspend the sender automatically. No genuine employer, provider or organisation will ever ask you to pay anything or to move to WhatsApp or Telegram: report anyone who does.

### Your account menu, profile and security

Click your **initials** (top right) to open the **account menu**: your name, email and account type, **Profile & account**, **Password & security**, and **Sign out**. Veterans also see shortcuts to **My resume** and **Notifications**. The same page is reachable from the sidebar (**Profile & Account**, or your name at the bottom).

On **Profile & account** you can:

- change your **display name** (your email, account type and company are fixed after registration);
- see your **visibility** (veterans: whether your resume is published and whether family sharing is on, with links to change them);
- **change your password**: you need the current one, and your other devices are signed out;
- **sign out everywhere**, useful after using a shared or lost device;
- **delete your account** permanently: type your password and the word DELETE. A veteran's profile, applications, mentor requests, notifications and checklist are removed; family members who followed you keep their accounts but lose the link. An employer's posted roles are closed.

### Agniveer (4-year exit) and occupation codes

Choose **Agniveer (4-year short-service exit)** as your cadre if you are leaving after the four-year term (years of service must then be 4 or less). The translator shows the **NSQF** level and, next to each civilian role, its **NCO** occupation code (National Classification of Occupations, indicative). In **Reskilling Pathways**, courses with an **NSQF · IGNOU credit bridge** can count towards a diploma or the first year of a degree; confirm the current credit terms with IGNOU and your resettlement cell.

### Notifications and interview invites

When a verified employer invites you to interview, you are told straight away: the **bell** in the top bar shows a red unread count, the workspace shows a **"You have N new notifications"** banner, and the **Notifications** page (sidebar, `/notifications`) lists each invite with the role, the employer and the time, plus **View role** and **Mark read** buttons. The role itself also carries an **Invited** badge in **Verified Jobs**. Only you can see your notifications.

### Interview details on an invite

An employer can add how the interview will be held (**Video call**, **On-site** or **Phone call**) and a short **proposed window** such as *Next Tue–Thu, 11:00–13:00 IST*. You see it on the invite in **Verified Jobs**, in the **Notification**, and the employer sees it on the **Invites** page. The window is checked for sensitive details like any other free text.

### The redaction preview

If you type something sensitive, the red OPSEC banner lists each flagged phrase under its category and shows what it becomes (`[REDACTED]`) before you press **Redact Flagged Terms**. The **Impact** page and the front page show how many sensitive terms have been blocked in total; it is an anonymous count and no text is kept.

### Mentor sessions

When you request a mentor, choose what you want help with: a **Career chat**, a **Mock interview**, a **Resume review** or an **Onboarding buddy** for your first weeks in a job. Your message is still checked for sensitive details. The mentor card then shows a **Requested: …** badge with the type you chose.

### Finding the right job

**Verified Jobs** has a filter bar that stays in view as you scroll. **Role track** switches between *All*, *Full-Time* and *Pre-Exit Fellowship (T-180d)*: a 12-week fellowship you can start about 180 days before you leave service (the pay is a stipend). **Inclusion** chips (*Women Veterans*, *PwD-Inclusive*, *GCC / Tech Fast-Track*, *Agniveer-Friendly*) keep roles that carry **any** of the chips you pick. You can also: search by role, employer or city, filter by sector and minimum match, sort by best match, highest salary or role name, and narrow to *Not applied*, *Applied* or *Invited to interview*. **Reset** clears it.

### Hiding the sidebar

The **panel button** at the left of the top bar hides or shows the sidebar on a large screen, giving pages the full width. The choice is remembered. On a phone, the menu button opens the same navigation as a drawer.

---

## 2. Employer workspace (`/employer`)

> **Verification.** New employer accounts are *pending* until the SecondMission team verifies them. Until then you can browse, but posting roles and sending invites are locked, and a banner says so. Limits: 15 new invites and 10 new roles per day. Role titles and interview windows that ask for a fee, include a link, phone number or chat app, or promise a guaranteed job are refused.

An employer account belongs to a **company**, entered when you register (use the same name as your listings, for example *Tata Logistics*). You manage that company's roles and see applications to them, and nothing else. The tabs along the top (and the sidebar) are:

| Tab | What it is for |
| --- | --- |
| **Dashboard** | Five headline numbers (open roles, new applications, in progress, invites awaiting reply, placements), a *Needs your attention* list, a hiring funnel, the best new applicants, and recent activity. |
| **Candidates** | Veterans who published their profile **with consent**. Search by name, title or skill, filter by competency or branch, sort by experience, then invite one to an open role of your company. |
| **Applications** | Veterans who applied to your roles, with their profile and a skill match against the role. Filter by status or role. **Shortlist**, **Move to interview** or **Decline**: each step is checked by the server and the veteran is notified. |
| **Invites** | Every interview invite you sent, with the interview mode and window and the reply (*Awaiting reply*, *Accepted*, *Declined*). When you invite from **Candidates**, you can set the **Interview mode** and a **Proposed window**. |
| **Roles** | Your roles with application counts. **Close** a role to hide it from veterans at once, **Reopen** it later, or **Post a role** (title, city, sector, role family, role track, inclusion tags, salary range and 3 to 8 required skills). |

**How the pipeline works.** A new application is *New*. You can *Shortlist* or *Decline* it; a shortlisted one can go to *Interview* or be declined; an application at interview can only be declined. *Declined* is final, and *Placed* is reported by the veteran. You cannot skip a step.

**Posted roles are labelled.** A role you post appears to veterans as *Posted directly by your company, not yet verified by SecondMission*, with fee status unverified, so it is never mistaken for curated, verified data. Never ask veterans for a fee.

**What you can and cannot see.** You see published, consented profiles (Candidates) and the profile of a veteran who **applied to your role** (Applications). You never see drafts, other companies' applications, or invites sent by other employer accounts.

Veterans are told about everything you do: an invite, a shortlist, an interview and a decline each create a notification. A veteran answers an invite with **Accept interview** or **Decline** on the role card in *Verified Jobs*, and you see the answer in *Invites* and *Dashboard*.

---

## Skilling provider workspace (`/provider`)

For training institutes and skilling providers. Register as **Skilling provider** with your organisation name; a new account is *pending* until the SecondMission team verifies it (you can look around, but posting is locked). Tabs:

- **Dashboard**: open pathways, learners, reported completions, completion rate, popular pathways, recent activity, and how many completions wait for your confirmation.
- **Pathways**: **Post a pathway** (title, weeks, who it is open to, who it suits, 1 to 6 skills it teaches), close or reopen it. Veterans see it labelled *provider-posted, not yet verified by SecondMission*. Text that asks for a fee, a link, a phone number or WhatsApp is refused.
- **Learners**: veterans who started your pathways, by display name only. When a veteran reports a completion, **Confirm completion** so it counts as verified.

Veterans start a pathway in **Reskilling Pathways**, can press **I completed this** when done, and see *Completion confirmed by the provider* once you confirm.

### Veteran-support organisation workspace (`/organization`)

For welfare trusts, counselling and legal-aid groups and similar. Register as **Veteran-support organisation** with your organisation name; a new account is *pending* until verified. Tabs:

- **Dashboard**: open resources, new requests and recent activity.
- **Resources**: **Post a resource** (title, category, city, plain description), close or reopen it. Phone numbers, links and fees are refused; veterans reach you through SecondMission.
- **Requests**: the display name and short message a veteran chose to send. **Mark as seen** tells the veteran you received it.

Veterans and family members find these under **Support Network**, filter by category, and can ask for help with one short, OPSEC-checked message.

---

## 3. Family View

A **read-only** view of the veteran's transition checklist.

- While the veteran's lock is **ON**: you see the progress bar and each step with a done / not-done icon.
- While it is **OFF**: you see *"Progress is private"* and nothing else. The server withholds the data, so it cannot be seen by other means.
- The **Spouse & Dependent Career Support** panel (below the progress bar) is part of what is shared: it lists remote-friendly and flexible career and skilling ideas for a military spouse or dependent, each with a *Why it fits* line and *First steps*. It is curated guidance, not job listings.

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
