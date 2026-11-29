import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  FileText,
  GraduationCap,
  Handshake,
  Languages,
  Lock,
  ShieldCheck,
  Target,
  Trophy,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ImpactMetrics } from "@/types/domain";
import { CountUp } from "./CountUp";
import { HeroArt } from "./HeroArt";


const PROBLEMS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Languages,
    title: "Service jargon is invisible to recruiters",
    body: "Trades, ranks and appointments do not map to civilian job titles, so strong veterans are filtered out before anyone reads their experience.",
  },
  {
    icon: Workflow,
    title: "Job boards hide the skill gap",
    body: "A listing says “apply”. It does not say which skills you already hold, which you lack, or which course closes the gap.",
  },
  {
    icon: Users,
    title: "Transition is a family project",
    body: "Housing, schooling, ECHS and pension tasks pile up with no shared, private checklist the veteran controls.",
  },
  {
    icon: ShieldCheck,
    title: "Most portals ask for too much",
    body: "Many ask for unit, location or service details. That is an operational-security risk, and SecondMission never asks for it.",
  },
];

const ACCOUNTS: {
  role: "veteran" | "employer" | "family";
  icon: LucideIcon;
  title: string;
  tagline: string;
  points: string[];
  cta: string;
}[] = [
  {
    role: "veteran",
    icon: Languages,
    title: "Veterans",
    tagline: "Turn service into a civilian career.",
    points: [
      "Translate non-sensitive tasks into civilian skills and NSQF levels",
      "Edit, consent to and publish a plain-language resume, or export an ATS-safe copy",
      "See exactly which skills each job needs, and the course that closes each gap",
      "Request mentor intros and keep a private family checklist",
    ],
    cta: "Join as a veteran",
  },
  {
    role: "employer",
    icon: Briefcase,
    title: "Verified employers",
    tagline: "Hire veterans who chose to be found.",
    points: [
      "Browse only profiles that veterans published with explicit consent",
      "Filter by civilian competency and see matched skills",
      "Send interview invites and track every invite you sent",
      "No access to drafts, unit details or private data",
    ],
    cta: "Join as an employer",
  },
  {
    role: "family",
    icon: Users,
    title: "Families",
    tagline: "Follow the move together, with permission.",
    points: [
      "See the veteran’s transition checklist: housing, schooling, ECHS, SPARSH, ZSB",
      "Read-only, and only while the veteran keeps sharing switched on",
      "Link to one veteran by their account email",
      "The veteran can turn sharing off at any moment",
    ],
    cta: "Join as family",
  },
];

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Languages, title: "Translate", body: "Pick your branch, cadre and tasks. Nothing sensitive is ever asked." },
  { icon: FileText, title: "Review & consent", body: "Edit your resume and publish only when you tick the consent box." },
  { icon: Target, title: "Match", body: "Transparent skill-overlap scores for verified roles, with the gap named." },
  { icon: CheckCircle2, title: "Bridge the gap", body: "Courses and mentors ranked by the exact skills you are missing." },
];

const TRUST: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: ShieldCheck, title: "OPSEC Shield", body: "Service numbers, units, locations and contact details are caught as you type and again on the server." },
  { icon: Lock, title: "You control sharing", body: "Profiles stay private drafts until you consent. Family sees your checklist only while you allow it." },
  { icon: Users, title: "Private by account", body: "Every account works only on its own data. Nobody sees another account’s workspace." },
];

interface ImpactSnapshot {
  metrics: ImpactMetrics;
  verifiedEmployers: number;
  publishedProfiles: number;
}

const STORIES = [
  {
    name: "ravi",
    who: "Army JCO · 17 years · Logistics",
    from: "Convoy and stores planning",
    to: "Supply chain operations lead",
    tone: "bg-navy",
    skills: ["Logistics Planning", "Inventory Management", "Team Leadership"],
    helped: "The translator mapped convoy tasks to supply chain skills, the job match showed one gap, and a short reskilling pathway closed it before applying.",
  },
  {
    name: "karan",
    who: "Agniveer · 4-year exit · Vehicle maintenance",
    from: "Fleet maintenance and training",
    to: "Fleet maintenance associate",
    tone: "bg-[#047857]",
    skills: ["Preventive Maintenance", "Safety Compliance", "Training & Development"],
    helped: "A 12-week pre-exit fellowship started before leaving service, and an NSQF credit bridge kept the door to a degree open.",
  },
  {
    name: "neha",
    who: "Military spouse · relocating family",
    from: "Moves every few years",
    to: "Remote tutoring and skilling",
    tone: "bg-amber-brand",
    skills: ["Online tutoring", "Digital skilling", "Flexible hours"],
    helped: "With the veteran's permission, the family hub showed remote-friendly pathways that move with a posting.",
  },
] as const;

/** Front page for signed-out visitors. Everything leads to sign in or to a public trust page. */
export function PublicLanding({ impact }: { impact: ImpactSnapshot }) {
  const { metrics } = impact;
  const outcomes: { label: string; value: number; icon: LucideIcon }[] = [
    { label: "Verified employer connections", value: metrics.employerConnections, icon: Building2 },
    { label: "Training pathways started", value: metrics.pathwaysStarted, icon: GraduationCap },
    { label: "Interviews scheduled", value: metrics.interviewsScheduled, icon: CalendarCheck },
    { label: "Voluntary placements reported", value: metrics.placementsReported, icon: Trophy },
  ];
  const ecosystem: { label: string; value: number; icon: LucideIcon }[] = [
    { label: "Mentor intros requested", value: metrics.mentorRequests, icon: Handshake },
    { label: "Veteran-approved profiles", value: impact.publishedProfiles, icon: BadgeCheck },
    { label: "Sensitive terms blocked", value: metrics.opsecRedactions, icon: ShieldCheck },
    { label: "Verified employers", value: impact.verifiedEmployers, icon: Building2 },
  ];

  return (
    <main className="flex-1">
      <section className="border-b border-line bg-gradient-to-b from-ok-bg/60 to-transparent">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-10 px-4 py-14 sm:px-6 sm:py-20">
          <div className="min-w-72 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ok-ink">SecondMission · Skills-to-career transition for veterans</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-ink sm:text-5xl">
            Your service already built a civilian career. Let’s translate it.
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-ink">
            SecondMission turns non-sensitive military experience into civilian skills, shows exactly which jobs fit and what to learn next,
            and lets verified employers and your family help, only with your permission.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/login?mode=register" className="btn-primary px-6">
              Get started free <ArrowRight aria-hidden className="size-4" />
            </Link>
            <Link href="/login" className="btn-secondary px-6">Sign in</Link>
            <Link href="/how-it-works" className="btn-ghost">See how it works</Link>
          </div>
          <p className="mt-4 text-sm text-slate-ink">Free for veterans. Works offline in demo mode: no API keys, no tracking.</p>
          </div>
          <HeroArt className="mx-auto w-full max-w-md shrink-0" />
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6">
        <section aria-labelledby="problem-heading" className="space-y-6">
          <div className="max-w-2xl">
            <h2 id="problem-heading" className="text-2xl font-bold tracking-tight">Why SecondMission is needed</h2>
            <p className="mt-2 text-slate-ink">Veterans leave service with deep skills that civilian hiring cannot read. Four things get in the way.</p>
          </div>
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

        <section aria-labelledby="who-heading" className="space-y-6">
          <div className="max-w-2xl">
            <h2 id="who-heading" className="text-2xl font-bold tracking-tight">One platform, three private workspaces</h2>
            <p className="mt-2 text-slate-ink">Choose how you will use it. After you sign in you see only the tools for your account.</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-3">
            {ACCOUNTS.map(({ role, icon: Icon, title, tagline, points, cta }) => (
              <li key={role} className="card flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-ok-bg text-ok">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold">{title}</h3>
                    <p className="text-sm font-medium text-ok-ink">{tagline}</p>
                  </div>
                  <ul className="space-y-2 text-sm leading-relaxed">
                    {points.map((p) => (
                      <li key={p} className="flex gap-2">
                        <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link href={`/login?mode=register&role=${role}`} className="btn-secondary w-full">
                  {cta} <ArrowRight aria-hidden className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="stories-heading" className="space-y-6">
          <div className="max-w-2xl">
            <h2 id="stories-heading" className="text-2xl font-bold tracking-tight">What a transition can look like</h2>
            <p className="mt-2 text-slate-ink">Three illustrative journeys, not real people. Each starts with non-sensitive experience only.</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-3">
            {STORIES.map((story) => (
              <li key={story.name} className="card space-y-3 overflow-hidden p-0">
                <div className={`px-5 py-4 text-white ${story.tone}`}>
                  <p className="text-xs font-semibold uppercase tracking-wide opacity-90">{story.who}</p>
                  <p className="mt-1 text-lg font-bold leading-snug">{story.from}</p>
                  <p className="flex items-center gap-1.5 text-sm font-semibold opacity-95"><ArrowRight aria-hidden className="size-4" /> {story.to}</p>
                </div>
                <div className="space-y-3 px-5 pb-5">
                  <ul className="flex flex-wrap gap-1.5" aria-label="Skills recognised">
                    {story.skills.map((skill) => <li key={skill} className="chip">{skill}</li>)}
                  </ul>
                  <p className="text-sm leading-relaxed text-slate-ink">{story.helped}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="steps-heading" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="steps-heading" className="text-2xl font-bold tracking-tight">How it works for a veteran</h2>
            <Link href="/how-it-works" className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-dark hover:underline">
              Full walkthrough for every account <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className="card space-y-2 p-5">
                <div className="flex items-center gap-2 text-ok-ink">
                  <span aria-hidden className="grid size-7 place-items-center rounded-full bg-ok-bg text-xs font-bold">{i + 1}</span>
                  <Icon aria-hidden className="size-4" />
                  <h3 className="font-bold text-ink">{title}</h3>
                </div>
                <p className="text-sm leading-relaxed text-slate-ink">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="impact-heading" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="max-w-2xl">
              <h2 id="impact-heading" className="text-2xl font-bold tracking-tight">Impact so far</h2>
              <p className="mt-2 text-slate-ink">
                Live, anonymous totals from the SecondMission database. No names, no private details.
              </p>
            </div>
            <Link href="/impact" className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-dark hover:underline">
              Outcomes and sustainability model <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {outcomes.map(({ label, value, icon: Icon }) => (
              <li key={label} className="card border-t-4 border-t-navy p-5">
                <span aria-hidden className="grid size-10 place-items-center rounded-lg bg-surface-muted ring-1 ring-line">
                  <Icon className="size-5 text-ink" />
                </span>
                <p className="mt-4 text-4xl font-bold tracking-tight"><CountUp value={value} /></p>
                <p className="mt-1 text-sm font-semibold text-slate-ink">{label}</p>
              </li>
            ))}
          </ul>
          <ul aria-label="Ecosystem" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ecosystem.map(({ label, value, icon: Icon }) => (
              <li key={label} className="card-inset flex items-center gap-3">
                <Icon aria-hidden className="size-5 shrink-0 text-ok" />
                <span className="text-sm text-slate-ink">
                  <strong className="mr-1.5 text-lg font-bold text-ink"><CountUp value={value} /></strong>
                  {label}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-ink">
            Numbers include an illustrative starting baseline for the demo and grow as real actions happen. Veterans use the platform free;
            employers and sponsors fund it.
          </p>
        </section>

        <section aria-labelledby="trust-heading" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="trust-heading" className="text-2xl font-bold tracking-tight">Built to protect you</h2>
            <Link href="/safeguards" className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-dark hover:underline">
              Read every safeguard <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
          <ul className="grid gap-4 md:grid-cols-3">
            {TRUST.map(({ icon: Icon, title, body }) => (
              <li key={title} className="card space-y-2 p-5">
                <Icon aria-hidden className="size-6 text-ok" />
                <h3 className="font-bold">{title}</h3>
                <p className="text-sm leading-relaxed text-slate-ink">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="dev-heading" className="card flex flex-wrap items-center justify-between gap-4">
          <div className="flex max-w-2xl items-start gap-3">
            <BookOpen aria-hidden className="mt-1 size-6 shrink-0 text-amber-dark" />
            <div>
              <h2 id="dev-heading" className="text-lg font-bold">For developers</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-ink">
                A documented REST API (OpenAPI 3.1) with session sign-in, per-account data and idempotent writes. Read the reference without an account.
              </p>
            </div>
          </div>
          <Link href="/api-docs" className="btn-secondary">Open API documentation</Link>
        </section>

        <section className="rounded-2xl bg-navy px-6 py-10 text-center text-white sm:px-10">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to start your second mission?</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
            Create a free account in under a minute, or try a demo account to look around.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/login?mode=register" className="btn-primary px-6">Create your account</Link>
            <Link href="/login" className="btn bg-white/10 px-6 text-white hover:bg-white/20">Sign in</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
