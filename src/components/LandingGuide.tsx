import {
  ArrowUp,
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FileText,
  Languages,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

const PROBLEMS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Languages,
    title: "Service jargon is invisible to recruiters",
    body: "Trades, ranks and appointments don’t map to civilian job titles, so strong veterans get filtered out before anyone reads their experience.",
  },
  {
    icon: Workflow,
    title: "Static listings hide the skill gap",
    body: "A job board says “apply”. It doesn’t say which skills you already hold, which you’re missing, or which course closes the gap.",
  },
  {
    icon: Users,
    title: "Transition is a family project",
    body: "ECHS, SPARSH, Zila Sainik Board, housing and schooling are scattered across offices, and families can’t see what’s done or pending.",
  },
  {
    icon: ShieldCheck,
    title: "Most portals ask for the wrong details",
    body: "Unit, posting and service numbers should never sit in a database. SecondMission never asks for them and blocks them if typed.",
  },
];

const AUDIENCES: { title: string; points: string[] }[] = [
  {
    title: "For veterans",
    points: [
      "Translate your experience into civilian competencies and resume bullets in minutes, no jargon.",
      "See exactly which skills each job needs, which you hold, and which course closes the gap.",
      "You approve before anything is published, and you control what your family sees.",
    ],
  },
  {
    title: "For employers",
    points: [
      "Browse only profiles the veteran reviewed and approved for publishing.",
      "Filter by civilian competency and send interview invites in one click.",
      "Every listing is labelled with its source, last-verified date and zero-fee status.",
    ],
  },
  {
    title: "For families",
    points: [
      "Follow the transition checklist: housing, schooling, ECHS, SPARSH, Zila Sainik Board, finance.",
      "A read-only view that shows progress only while the veteran leaves sharing ON.",
      "One shared picture of what is done and what is pending.",
    ],
  },
];

const STEPS: { title: string; body: string }[] = [
  {
    title: "OPSEC scan & redaction",
    body: "Everything you type is scanned live for service numbers, units, operations and sensitive places, with a one-click redact. The server repeats the check, so it cannot be bypassed.",
  },
  {
    title: "Deterministic translation & consent review",
    body: "Your branch, cadre, role family and tasks become competencies, role-family fit and resume bullets using transparent rules: same input, same output, no API key. You edit the result, then tick a consent box before publishing.",
  },
  {
    title: "Skill-gap matching",
    body: "Each verified job shows a match %, the skills you hold and the ones you lack, plus a Recommended Reskilling Bridge to the course that closes them, and mentors who made similar moves.",
  },
  {
    title: "Family checklist & outcome tracking",
    body: "A veteran-controlled family checklist, and an impact dashboard counting connections, pathways, interviews and placements from real activity.",
  },
];

const USAGE: { text: string; href: string; cta: string }[] = [
  { text: "Pick your branch, cadre and non-sensitive role family, tick the tasks you performed, and add accomplishments if you like.", href: "#skill-translator", cta: "Open the Skill Translator" },
  { text: "Watch the OPSEC Shield, click Redact Flagged Terms if it warns you, then Translate to a civilian profile.", href: "#skill-translator", cta: "Go to the translator" },
  { text: "Edit your resume, tick the consent box and Publish, or Copy the plain-text ATS version or Print to PDF.", href: "#resume-studio", cta: "Open the Resume Studio" },
  { text: "Check Verified Jobs for your match and skill gaps, start a Reskilling Pathway, and request a Mentor intro.", href: "#verified-jobs", cta: "See your matches" },
  { text: "Tick off your Family Hub checklist and choose whether family can see it.", href: "#family-hub", cta: "Open the Family Hub" },
];

const QUICK_LINKS: { href: string; label: string; detail: string; icon: LucideIcon; route: boolean }[] = [
  { href: "#skill-translator", label: "Skill Translator", detail: "Translate your experience", icon: Languages, route: false },
  { href: "#resume-studio", label: "Resume Studio", detail: "Edit, consent, publish, print", icon: FileText, route: false },
  { href: "/employer", label: "Verified Employer Portal", detail: "Consented profiles and invites", icon: Briefcase, route: true },
  { href: "/family", label: "Family View", detail: "Read-only transition checklist", icon: Users, route: true },
  { href: "/impact", label: "Impact & SaaS Metrics", detail: "Live outcomes and model", icon: BarChart3, route: true },
  { href: "/api-docs", label: "API Documentation", detail: "OpenAPI 3.1 explorer", icon: BookOpen, route: true },
];

const linkClass = "font-semibold text-navy underline underline-offset-2 hover:text-amber-dark";

/** Longer explanation placed below the interactive workspace so the tools stay one click away. */
export function LandingGuide() {
  return (
    // overflow-anchor: none stops the browser from keeping this guide in view when the workspace
    // above it grows (for example when the jobs list finishes loading), which would jump the page.
    <div className="no-print space-y-10 [overflow-anchor:none]">
      <section id="why-needed" aria-labelledby="why-needed-heading" className="scroll-mt-20 space-y-4">
        <h2 id="why-needed-heading" className="text-2xl font-bold">Why SecondMission is needed</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROBLEMS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="card space-y-2 p-5">
              <Icon aria-hidden className="size-6 text-amber-dark" />
              <h3 className="text-base font-bold">{title}</h3>
              <p className="text-sm leading-relaxed text-slate-ink">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="why-use" aria-labelledby="why-use-heading" className="scroll-mt-20 space-y-4">
        <h2 id="why-use-heading" className="text-2xl font-bold">Why use SecondMission</h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {AUDIENCES.map((a) => (
            <li key={a.title} className="card space-y-3">
              <h3 className="text-lg font-bold">{a.title}</h3>
              <ul className="space-y-2 text-sm leading-relaxed">
                {a.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section id="how-it-works" aria-labelledby="how-it-works-heading" className="scroll-mt-20 space-y-4">
        <h2 id="how-it-works-heading" className="text-2xl font-bold">How it works</h2>
        <ol className="grid gap-4 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card flex gap-4">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-navy text-base font-bold text-white">
                {i + 1}
              </span>
              <div>
                <h3 className="text-lg font-bold">
                  <span className="sr-only">Step {i + 1}: </span>
                  {s.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-ink">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="how-to-use" aria-labelledby="how-to-use-heading" className="scroll-mt-20 space-y-4">
        <h2 id="how-to-use-heading" className="text-2xl font-bold">How to use it</h2>
        <div className="grid gap-6 lg:grid-cols-2">
          <ol className="card list-decimal space-y-3 pl-10 text-sm leading-relaxed marker:font-bold">
            {USAGE.map((u) => (
              <li key={u.text}>
                {u.text}{" "}
                <a href={u.href} className={linkClass}>{u.cta}</a>
              </li>
            ))}
            <li>
              Employers open the <Link href="/employer" className={linkClass}>Employer Portal</Link>; families open the{" "}
              <Link href="/family" className={linkClass}>Family View</Link>; programme owners watch the{" "}
              <Link href="/impact" className={linkClass}>Impact dashboard</Link>.
            </li>
          </ol>

          <div>
            <h3 className="text-base font-bold">Quick links</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {QUICK_LINKS.map(({ href, label, detail, icon: Icon, route }) => {
                const body = (
                  <>
                    <Icon aria-hidden className="size-5 shrink-0 text-amber-dark" />
                    <span>
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-xs text-slate-ink">{detail}</span>
                    </span>
                  </>
                );
                const cls = "flex min-h-14 items-center gap-3 rounded-lg border border-line bg-white p-3 text-sm hover:border-navy hover:bg-slate-50";
                return (
                  <li key={href}>
                    {route ? <Link href={href} className={cls}>{body}</Link> : <a href={href} className={cls}>{body}</a>}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <p>
          <a href="#workspace" className={linkClass}>
            <ArrowUp aria-hidden className="mr-1 inline size-4" />Back to the Veteran Workspace
          </a>
        </p>
      </section>

      <section id="responsible-design" aria-labelledby="responsible-design-heading" className="scroll-mt-20 space-y-4">
        <h2 id="responsible-design-heading" className="text-2xl font-bold">Responsible design &amp; data transparency</h2>

        <div role="note" className="flex gap-3 rounded-xl border-2 border-amber-dark/50 bg-warn-bg p-5">
          <ShieldAlert aria-hidden className="mt-0.5 size-6 shrink-0 text-amber-dark" />
          <div>
            <p className="font-bold">Never enter classified, unit, location or service-number details.</p>
            <p className="mt-1 text-sm leading-relaxed">
              Use only general, non-sensitive descriptions of what you did. The OPSEC Shield flags and redacts sensitive terms, but it is a safety net, not a
              guarantee. You are the final check.
            </p>
          </div>
        </div>

        <ul className="grid gap-4 md:grid-cols-3">
          <li className="card space-y-2">
            <Lock aria-hidden className="size-5 text-amber-dark" />
            <h3 className="text-base font-bold">Consent-first publishing</h3>
            <p className="text-sm leading-relaxed text-slate-ink">
              Your profile stays a private draft until you tick the consent box. Editing it afterwards returns it to draft and removes consent. Employers only ever
              see profiles you approved.
            </p>
          </li>
          <li className="card space-y-2">
            <Users aria-hidden className="size-5 text-amber-dark" />
            <h3 className="text-base font-bold">You control family sharing</h3>
            <p className="text-sm leading-relaxed text-slate-ink">
              Family sees your checklist only while sharing is ON. When it is OFF, the server withholds the data, not just the screen.
            </p>
          </li>
          <li className="card space-y-2">
            <FileText aria-hidden className="size-5 text-amber-dark" />
            <h3 className="text-base font-bold">Demo data, clearly labelled</h3>
            <p className="text-sm leading-relaxed text-slate-ink">
              Jobs, employers, courses and mentors are <strong>curated and seeded demo data</strong>, not live feeds. Each listing shows its source, last-verified date and
              zero-fee status. Mentors are composite profiles, and DGR eligibility notes are indicative, so confirm them with DGR or your Zila Sainik Board.
            </p>
          </li>
        </ul>

        <p className="text-sm text-slate-ink">
          This demo has no sign-in: the role switcher at the top is a demonstration device, not authentication. Read the full{" "}
          <a className={linkClass} href="https://github.com/vshivamkaware/SecondMission#readme" rel="noopener noreferrer" target="_blank">
            documentation on GitHub
          </a>{" "}
          or explore the <Link href="/api-docs" className={linkClass}>OpenAPI reference</Link>.
        </p>
      </section>
    </div>
  );
}
