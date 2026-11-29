import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { ROLE_LABEL } from "@/lib/roles";
import { getPageUser } from "@/lib/session";
import type { DemoRole } from "@/types/domain";

export const dynamic = "force-dynamic";
export const metadata = { title: "How it works — SecondMission" };

interface Step {
  href: string;
  title: string;
  body: string;
  cta: string;
}

const FLOWS: Partial<Record<DemoRole, { heading: string; intro: string; steps: Step[] }>> = {
  veteran: {
    heading: "For veterans",
    intro: "A four-step transition workflow. Everything you create is private to your account until you choose to publish it.",
    steps: [
      {
        href: "/translator",
        title: "1. OPSEC-guarded input and translation",
        body: "Select your branch, cadre, a non-sensitive role family and tasks. Sensitive service numbers, unit names or operational terms typed in free text are flagged live and redacted before translation.",
        cta: "Open Skill Translator",
      },
      {
        href: "/resume",
        title: "2. Plain-language Resume Studio and consent",
        body: "Edit your civilian competencies and bullets. Your profile stays a private draft until you tick the consent box and publish. You can also export a one-page ATS PDF or a plain-text copy.",
        cta: "Open Resume Studio",
      },
      {
        href: "/jobs",
        title: "3. Transparent skill-gap matching and reskilling",
        body: "See skill-overlap percentages for verified roles, the skills you hold and miss, and a direct bridge to DGR-eligible or civilian courses that close each gap. Request mentor intros too.",
        cta: "Browse Verified Jobs",
      },
      {
        href: "/family-hub",
        title: "4. Family Hub you control",
        body: "Track SPARSH, ECHS, Zila Sainik Board, housing and schooling tasks. A linked family member can see the checklist only while you keep sharing switched on.",
        cta: "Open Family Hub",
      },
    ],
  },
  employer: {
    heading: "For employers",
    intro: "Find veterans who chose to be found, and keep track of every invite you send.",
    steps: [
      {
        href: "/employer",
        title: "1. Browse consented profiles",
        body: "You see only profiles that veterans published with explicit consent. Drafts, unpublished profiles and unit or location details are never shown.",
        cta: "Open Employer Portal",
      },
      {
        href: "/employer",
        title: "2. Filter by competency",
        body: "Narrow the list by civilian competency and search by title, branch or name to find the right fit for each role.",
        cta: "Filter profiles",
      },
      {
        href: "/employer",
        title: "3. Send and track invites",
        body: "Invite a veteran to a specific verified job. Invites belong to your account, and you can see each one you sent with its status.",
        cta: "See your invites",
      },
    ],
  },
  provider: {
    heading: "For skilling providers",
    intro: "Reach veterans with pathways that close real skill gaps, and show completions that count.",
    steps: [
      { href: "/provider/pathways", title: "1. Post a pathway", body: "Describe the course, its length, who it suits and the skills it teaches. Veterans see it labelled as provider-posted until SecondMission verifies it, and any request for fees or links is refused.", cta: "Open Pathways" },
      { href: "/provider/learners", title: "2. See who started", body: "Veterans who start your pathway appear with their display name and progress. You never see their resume, applications or contact details.", cta: "See learners" },
      { href: "/provider/learners", title: "3. Confirm completions", body: "Veterans report a completion voluntarily. Confirm the ones you can vouch for so they count as verified training completions in the impact numbers.", cta: "Confirm completions" },
    ],
  },
  organization: {
    heading: "For veteran-support organisations",
    intro: "Offer counselling, legal aid, welfare or housing help to veterans and families, without collecting their data up front.",
    steps: [
      { href: "/organization/resources", title: "1. List what you offer", body: "Post a resource with a category, city and plain description. Phone numbers, links and fees are refused, and new organisations are verified before anything is shown.", cta: "Open Resources" },
      { href: "/organization/requests", title: "2. Receive requests", body: "Veterans and families ask for help with a short message of their choosing. You see only their display name and that message.", cta: "See requests" },
      { href: "/organization/requests", title: "3. Mark requests as seen", body: "Acknowledging a request notifies the veteran inside SecondMission, so nobody waits in silence.", cta: "Review requests" },
    ],
  },
  family: {
    heading: "For families",
    intro: "Follow the transition together, with the veteran’s permission.",
    steps: [
      {
        href: "/family",
        title: "1. Link to one veteran",
        body: "When you register, you give the email of the veteran’s account. You follow that one veteran only.",
        cta: "Open Family View",
      },
      {
        href: "/family",
        title: "2. See the checklist, if shared",
        body: "Housing, schooling, ECHS, SPARSH, Zila Sainik Board and finance tasks appear read-only while the veteran keeps sharing on. If they switch it off, the list is hidden immediately.",
        cta: "View the checklist",
      },
      {
        href: "/family",
        title: "3. Help with what is open",
        body: "The page lists the tasks still open so you know where to lend a hand, without ever seeing the veteran’s resume or applications.",
        cta: "See open tasks",
      },
    ],
  },
};

export default async function HowItWorksPage() {
  const user = await getPageUser();
  // The signed-in account's own flow comes first; everyone can read the others.
  const ALL = ["veteran", "employer", "provider", "organization", "family"] as const;
  const order: DemoRole[] = user ? [user.role, ...ALL.filter((r) => r !== user.role)] : [...ALL];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-10 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Workflow</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">How SecondMission works</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Veterans, employers, skilling providers, support organisations and families each have their own private workspace. Translation, matching and resume phrasing are deterministic and need no API key.
        </p>
        {user ? null : (
          <p className="mt-4 flex flex-wrap gap-3">
            <Link href="/login?mode=register" className="btn-primary">Get started free</Link>
            <Link href="/login" className="btn-secondary">Sign in</Link>
          </p>
        )}
      </div>

      {order.map((role) => {
        const flow = FLOWS[role];
        if (!flow) return null;
        const mine = user?.role === role;
        return (
          <section key={role} aria-labelledby={`flow-${role}`} className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id={`flow-${role}`} className="text-xl font-bold tracking-tight">{flow.heading}</h2>
              {mine ? <span className="badge-ok">Your account</span> : null}
            </div>
            <p className="max-w-prose text-sm leading-relaxed text-slate-ink">{flow.intro}</p>
            <ol className="grid gap-4 md:grid-cols-2">
              {flow.steps.map((s) => (
                <li key={s.title} className="card flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-ok-ink">
                      <CheckCircle2 aria-hidden className="size-5 shrink-0" />
                      <h3 className="text-lg font-bold text-ink">{s.title}</h3>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-ink">{s.body}</p>
                  </div>
                  {mine ? (
                    <Link href={s.href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-dark hover:underline">
                      {s.cta} <ArrowRight aria-hidden className="size-4" />
                    </Link>
                  ) : user ? null : (
                    <Link href={`/login?mode=register&role=${role}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-dark hover:underline">
                      Sign up as {ROLE_LABEL[role].toLowerCase()} to start <ArrowRight aria-hidden className="size-4" />
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </main>
  );
}
