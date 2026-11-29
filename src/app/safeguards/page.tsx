import { CheckCircle2, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";

const GUARANTEES = [
  {
    icon: ShieldCheck,
    title: "1. Zero sensitive fields requested",
    body: "SecondMission never asks for unit designations, regiment numbers, deployment coordinates, or operational histories. Dropdowns and task checkboxes are strictly non-sensitive.",
  },
  {
    icon: ShieldAlert,
    title: "2. Live + server-side OPSEC Shield",
    body: "Free text is scanned in the browser as you type and re-enforced on the server before any database write or optional AI rephrasing. Flagged writes are rejected with HTTP 422.",
  },
  {
    icon: CheckCircle2,
    title: "3. Consent-gated publishing",
    body: "Profiles stay in DRAFT until the veteran explicitly checks the confirmation box. Editing a published profile automatically reverts it to DRAFT and revokes consent.",
  },
  {
    icon: Lock,
    title: "4. Veteran-controlled family sharing",
    body: "The Family View only receives checklist tasks when the veteran's sharing lock is ON—enforced server-side by /api/family, not just hidden in CSS.",
  },
];

export default function SafeguardsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Responsible Design &amp; OPSEC</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Safeguards &amp; Privacy Architecture</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Every workflow in SecondMission is built around operational security, explicit consent, and honest data provenance.
        </p>
      </div>

      <ul className="grid gap-4 md:grid-cols-2">
        {GUARANTEES.map(({ icon: Icon, title, body }) => (
          <li key={title} className="card space-y-2">
            <Icon aria-hidden className="size-6 text-ok" />
            <h2 className="text-lg font-bold text-ink">{title}</h2>
            <p className="text-sm leading-relaxed text-slate-ink">{body}</p>
          </li>
        ))}
      </ul>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold text-ink">Honest limits &amp; demo data disclosure</h2>
        <p className="text-sm leading-relaxed text-slate-ink">
          Pattern-based OPSEC rules catch common service numbers, regiment shorthands, operations, and sensitive places, while your manual consent review remains the final human check. Employer listings, courses, and mentors in this demo are curated illustrative data—clearly badged on every card.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/translator" className="btn-primary">Test OPSEC Shield in Translator</Link>
          <Link href="/impact" className="btn-secondary">View Impact &amp; Audit</Link>
        </div>
      </section>
    </main>
  );
}
