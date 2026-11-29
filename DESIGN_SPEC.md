# SecondMission — Design System & UX Upgrade Specification (`DESIGN_SPEC.md`)

**Target Product:** SecondMission (PS 08: Skills-to-Career Transition for Veterans)  
**Stack:** Next.js (App Router) · TypeScript · Tailwind CSS v4 (`@import "tailwindcss";` + `@theme inline`) · `lucide-react`  
**Design Philosophy:** Civic-grade trust, calm authority, zero cognitive overload, WCAG AA+ contrast, and crisp 1-page `@media print` resume precision.

---

## 1. Visual & UX Critique (Grounded in Current Files)

| File(s) | Observed Weakness | UX / Accessibility Impact |
| :--- | :--- | :--- |
| `src/app/globals.css` | Cool `--surface: #f8fafc` paired with harsh `border-slate-400` on `.field` inputs and uniform `.card` styling (`border-line bg-white p-6 shadow-sm`). | Forms feel rigid; all cards have identical visual weight regardless of whether they are primary actions, OPSEC alerts, or passive previews. |
| `src/components/NavBar.tsx`, `src/components/LandingHero.tsx` | `text-amber-brand` (`#d97706`) is rendered directly on `bg-navy` (`#0f172a`) in the `OPSEC Shield Active` pill (`NavBar.tsx`) and hero eyebrow (`LandingHero.tsx`). | `#d97706` on `#0f172a` yields ~4.95:1 contrast—borderline for `text-sm` badges. Switching dark-surface amber text to `#fbbf24` / `#f59e0b` raises contrast above 8:1 (WCAG AAA). |
| `src/app/page.tsx`, `src/components/LandingHero.tsx`, `src/components/LandingGuide.tsx` | `LandingHero` renders a tall `py-10` banner plus 6 pill anchor links above `#workspace`, and `LandingGuide` appends 261 lines of static prose below it. | On 13" laptops and mobile, the primary interactive `SkillTranslator` is pushed below the fold, diluting focus during live demos and first-time veteran onboarding. |
| `src/components/NavBar.tsx` | `OPSEC Shield Active` is a static `<p>` badge with no link to safeguards or live status feedback. | Users cannot tell whether the shield is actively scanning or click it to inspect OPSEC rules. |
| `src/components/Workspace.tsx`, `src/components/ResumeStudio.tsx` | `SkillTranslator` and `ResumeStudio` stack vertically; inside `ResumeStudio`, 5 buttons (`Save draft`, `Publish profile`, `Unpublish`, `Print / Export PDF`, `Copy Plain-Text ATS Resume`) are grouped together inside the consent box. | Mixing export utilities (`Print`, `Copy ATS`) with the consent/publish trust boundary increases decision fatigue. |
| `src/components/JobMatchList.tsx` | `JobCard` packs employer metadata, match progress bar, matched/missing skill chips, `Recommended Reskilling Bridge` box, and 3+ action buttons into one flat container. | High card density makes scanning 5–10 jobs tiring on mobile and small screens. |
| `src/components/EmployerPortal.tsx`, `src/app/impact/page.tsx` | `EmployerPortal` places inline invite controls below dense bullet lists; `impact/page.tsx` tucks `mentorRequests`, `publishedProfiles`, and `verifiedEmployers` into a single `text-sm` paragraph below the 4 headline cards. | Secondary ecosystem metrics lack visual scannability; recruiter actions compete with candidate bullets. |

---

## 2. Cohesive Design System Tokens

Update `:root` and `@theme inline` in `src/app/globals.css` with warm civic-stone surfaces, high-contrast navy/amber pairs, and semantic status tokens:

```css
:root {
  /* Core Brand & Surface */
  --navy: #0f172a;          /* Primary headers, navbar, primary dark ink */
  --navy-soft: #1e293b;     /* Elevated dark surface */
  --slate: #475569;         /* Secondary body copy (>= 7:1 on white) */
  --surface: #fafaf9;       /* Warm stone-50 canvas (reduces sterile glare) */
  --surface-muted: #f5f5f4; /* Warm stone-100 inset panels */
  --card: #ffffff;          /* Elevated card surface */
  --line: #e2e8f0;          /* Hairline card divider */
  --line-strong: #94a3b8;   /* Form control border */

  /* Brand Accent (WCAG-paired) */
  --amber: #d97706;         /* Primary CTA fill (paired with #0f172a text) */
  --amber-dark: #b45309;    /* Amber text/icons on white/stone surfaces */
  --amber-on-dark: #fbbf24; /* Amber text/icons on #0f172a navy surfaces */

  /* Semantic Status */
  --ok-bg: #ecfdf5;
  --ok-ink: #065f46;
  --warn-bg: #fffbeb;
  --warn-ink: #92400e;
  --danger-bg: #fef2f2;
  --danger-ink: #991b1b;
}
```

### Type Scale, Elevation & Button Hierarchy
- **Typography (`Geist Sans`):**
  - Page `h1`: `text-2xl sm:text-3xl font-bold tracking-tight text-navy`
  - Section `h2`: `text-xl font-bold tracking-tight text-navy`
  - Card `h3`: `text-base sm:text-lg font-bold text-navy`
  - Body / Form Labels: `text-sm leading-relaxed text-slate-ink` / `text-sm font-semibold text-navy`
  - Micro-meta / Provenance: `text-xs font-medium text-slate-ink`
- **Card Elevation:**
  - Standard Card (`.card`): `rounded-xl border border-line bg-white p-5 sm:p-6 shadow-xs`
  - Inset Trust/Consent Panel: `rounded-lg border border-line bg-stone-100/80 p-4`
  - Print Sheet (`.print-resume`): `rounded-xl border-2 border-navy/15 bg-white p-6 sm:p-8 shadow-sm` (border/shadow stripped in `@media print`)
- **Button Hierarchy (min `44px` / `min-h-11` touch target):**
  - **Primary (`.btn-primary`):** `bg-amber-brand text-navy hover:bg-amber-500` — reserved for 1 main action per zone (*Translate*, *Publish profile*, *Send invite*).
  - **Secondary (`.btn-secondary`):** `border border-navy/30 bg-white text-navy hover:bg-stone-100` — for *Save draft*, *Print / Export PDF*, *Copy Plain-Text ATS Resume*.
  - **Subtle / Ghost:** `text-navy hover:bg-stone-100` — for *View in Reskilling*, *Unpublish*, *Retry*.

---

## 3. Screen-by-Screen Upgrade Blueprint

### A. Global Navbar & Persistent OPSEC Shield (`src/components/NavBar.tsx`)
- Replace `text-amber-brand` on the dark navy pill with `text-amber-300 border-amber-400/50 bg-amber-400/10` for crisp WCAG AAA contrast.
- Convert the static `<p>` into an accessible `<Link href="/#responsible-design">` (or status button) showing `OPSEC Shield Active` so judges and veterans can inspect safeguards in 1 click.
- Keep `ROLE_VIEWS` (`Veteran Workspace`, `Verified Employer`, `Family View`, `Impact & SaaS`) with `aria-current="page"`.

### B. Landing Overview & Veteran Workspace (`src/app/page.tsx`, `LandingHero.tsx`, `Workspace.tsx`)
- **Compact Hero:** Reduce `LandingHero` padding from `py-10` to `py-6 sm:py-8` and keep anchor pills to 3 high-signal jumps (`#skill-translator`, `#how-it-works`, `#responsible-design`) so `#workspace` starts above/near the fold.
- **Sticky Tab Bar:** Give `[role="tablist"]` in `Workspace.tsx` `sticky top-2 z-20 shadow-xs` so switching between *Translator & Resume*, *Verified Jobs*, *Reskilling Pathways*, *Veteran Mentors*, and *Family Hub* works without scrolling back up.
- **Collapsible Guide:** Wrap `LandingGuide` in a clean `<details>` or compact 3-card summary below the workspace so `/` stays scannable.

### C. `SkillTranslator` + `ResumeStudio` (`SkillTranslator.tsx`, `ResumeStudio.tsx`)
- **Two-Zone Separation in `ResumeStudio`:**
  1. **Left Column (Editor + Consent Gate):** Keep `displayName`, `civilianTitle`, `summary`, `competencies`, `bullets`, `OpsecBanner`, and the **Consent & Publish** box (`Save draft`, `Publish profile`, `Unpublish`).
  2. **Right Column (Live ATS Resume Sheet):** Add a compact **Utility Toolbar** directly above `article.print-resume` containing `Print / Export PDF` and `Copy Plain-Text ATS Resume` (`Copied` confirmation state), visually separating document export from database publishing.
- **Publish Status Pill:** Show a clear `DRAFT (Private)` vs `PUBLISHED (Visible to Verified Employers)` badge in the `ResumeStudio` header.

### D. `JobMatchList` (`src/components/JobMatchList.tsx`)
- Structure each `JobCard` into 3 scannable bands separated by `border-t border-line pt-3`:
  1. **Header:** Job Title, Employer, Sector, Location, Salary, `Verified employer` badge, and right-aligned Match `%` progress bar.
  2. **Skill-Gap Split (`grid sm:grid-cols-2 gap-3`):** Left = `Matched skills` (emerald chips); Right = `Missing skills` (amber chips).
  3. **Action & Reskilling Bridge Footer:** `Apply` / `Mark Placed` buttons + compact `Recommended Reskilling Bridge` inset panel (`bg-stone-50`) with `Start Pathway` and `View in Reskilling →`.

### E. `EmployerPortal`, `FamilyHub`, and `Impact`
- **`EmployerPortal.tsx`:** Separate candidate summary/bullets from the `Send Interview Invite` bar using a `bg-stone-50 border-t border-line -mx-6 -mb-6 px-6 py-4 rounded-b-xl` footer strip.
- **`FamilyHub.tsx`:** Keep the server-gated `Lock` state prominent with a centered `max-w-md` card explaining that the veteran controls sharing (`Share transition progress: ON/OFF`).
- **`src/app/impact/page.tsx`:** Promote `mentorRequests`, `publishedProfiles`, and `verifiedEmployers` into a 3-column secondary KPI strip (`grid gap-3 sm:grid-cols-3`) above the Transition Funnel, and group `SAFEGUARDS` into a 2-column checklist grid.

---

## 4. Do-Not-Break Checklist

Before committing any CSS or JSX refactor from this spec, verify every item below:

- [ ] **All API Endpoints & Contracts Preserved:** `/api/translate`, `/api/profile`, `/api/matches`, `/api/applications`, `/api/mentors/request`, `/api/pathways`, `/api/family`, `/api/impact`, and `/api/openapi.json` remain untouched in shape and `x-demo-role` behavior.
- [ ] **Form Labels, IDs & ARIA Roles Intact:** Preserve `htmlFor` / `id` pairs (`branch`, `cadre`, `roleFamily`, `years`, `competency`, `bullet-${i}`), `role="tablist"`, `role="tab"`, `role="tabpanel"`, `role="switch"`, `role="alert"`, `role="status"`, and `role="progressbar"` attributes.
- [ ] **OPSEC & Consent Gates Unchanged:** `OpsecBanner`, `CONSENT_TEXT` checkbox gating `Publish profile`, and `FamilyHub` server-gated lock behavior remain enforced.
- [ ] **`@media print` Rules Preserved:** `.no-print`, `.print-layout`, and `.print-resume` classes in `src/app/globals.css` and `ResumeStudio.tsx` continue to output a clean, borderless 1-page black-on-white resume.
- [ ] **Automated Checks Pass:** `npx tsc --noEmit`, `npm test` (117+ Vitest tests), and `npm run build` all exit `0`.
