import { BadgeCheck, CheckCircle2, KeyRound, Lock, ShieldAlert, ShieldCheck, UserLock, XCircle } from "lucide-react";
import Link from "next/link";
import { getPageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Safeguards — SecondMission" };

const GUARANTEES = [
  {
    icon: ShieldCheck,
    title: "1. Nothing sensitive is requested",
    body: "SecondMission never asks for unit designations, regiment numbers, deployment coordinates or operational histories. Dropdowns and task checkboxes are strictly non-sensitive.",
  },
  {
    icon: ShieldAlert,
    title: "2. Live and server-side OPSEC Shield",
    body: "Free text is scanned in the browser as you type and enforced again on the server before any database write. Flagged writes are rejected with HTTP 422 and never stored.",
  },
  {
    icon: CheckCircle2,
    title: "3. Consent-gated publishing",
    body: "A profile stays a private draft until the veteran ticks the confirmation box. Editing a published profile reverts it to draft and withdraws consent.",
  },
  {
    icon: Lock,
    title: "4. Veteran-controlled family sharing",
    body: "A family account receives checklist tasks only while the veteran’s sharing lock is ON, and sharing starts OFF for new accounts. The server withholds the data, not just the screen.",
  },
  {
    icon: UserLock,
    title: "5. Every account is separate",
    body: "A veteran’s profile, resume, applications, pathways, mentor requests and checklist belong to that account alone. Employers see only consented profiles, and a family member follows exactly one veteran.",
  },
  {
    icon: KeyRound,
    title: "6. Careful sign-in",
    body: "Passwords are stored as salted scrypt hashes, sessions use HttpOnly cookies, and five wrong passwords lock an account for 15 minutes. Wrong email and wrong password give the same message.",
  },
  {
    icon: BadgeCheck,
    title: "7. Honest data labels",
    body: "Every job and course shows its source, last-verified date and zero-fee status, so illustrative demo data is never mistaken for a live feed.",
  },
];

const ACCESS: { what: string; veteran: string; employer: string; family: string }[] = [
  { what: "Draft resume and profile", veteran: "Own only", employer: "Never", family: "Never" },
  { what: "Published profile (with consent)", veteran: "Own only", employer: "All consented profiles", family: "Never" },
  { what: "Applications, pathways, mentor requests", veteran: "Own only", employer: "Never", family: "Never" },
  { what: "Interview invites", veteran: "Invites sent to them", employer: "Invites that employer sent", family: "Never" },
  { what: "Family checklist", veteran: "Own, can edit", employer: "Never", family: "One veteran, read-only, if shared" },
  { what: "Impact numbers", veteran: "Anonymous totals", employer: "Anonymous totals", family: "Anonymous totals" },
];

const NEVER_ASK = ["Service or personal numbers", "Unit, formation or regiment names", "Deployment locations or operations", "Phone, email or ID numbers in free text", "Payment or card details"];

export default async function SafeguardsPage() {
  const user = await getPageUser();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Responsible design &amp; OPSEC</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Safeguards &amp; privacy</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Every workflow in SecondMission is built around operational security, explicit consent, separate accounts and honest data labels.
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

      <section aria-labelledby="access-heading" className="card space-y-3">
        <h2 id="access-heading" className="text-lg font-bold text-ink">Who can see what</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <caption className="sr-only">What each account type can see</caption>
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-slate-ink">
                <th scope="col" className="py-2 pr-3 font-semibold">Data</th>
                <th scope="col" className="px-3 py-2 font-semibold">Veteran</th>
                <th scope="col" className="px-3 py-2 font-semibold">Employer</th>
                <th scope="col" className="py-2 pl-3 font-semibold">Family</th>
              </tr>
            </thead>
            <tbody>
              {ACCESS.map((row) => (
                <tr key={row.what} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2.5 pr-3 font-medium text-ink">{row.what}</th>
                  {[row.veteran, row.employer, row.family].map((cell, i) => (
                    <td key={i} className={`px-3 py-2.5 ${cell === "Never" ? "text-slate-ink" : "text-ink"} ${i === 2 ? "pl-3" : ""}`}>
                      {cell === "Never" ? <span className="inline-flex items-center gap-1"><XCircle aria-hidden className="size-3.5" /> Never</span> : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="never-heading" className="card space-y-3">
        <h2 id="never-heading" className="text-lg font-bold text-ink">What SecondMission never asks for</h2>
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {NEVER_ASK.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <XCircle aria-hidden className="size-4 shrink-0 text-danger" /> {item}
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold text-ink">Honest limits and demo data</h2>
        <p className="text-sm leading-relaxed text-slate-ink">
          Pattern-based OPSEC rules catch common service numbers, regiment shorthands, operations, sensitive places and contact details, while your own consent review remains the final human check.
          Accounts have no email verification, password reset or multi-factor sign-in yet. Employers, courses and mentors in this demo are curated illustrative data, badged on every card.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          {user?.role === "veteran" ? <Link href="/translator" className="btn-primary">Test the OPSEC Shield in the Translator</Link> : null}
          {user ? <Link href="/impact" className="btn-secondary">View impact and audit</Link> : <Link href="/login?mode=register" className="btn-primary">Create a free account</Link>}
          <Link href="/how-it-works" className="btn-secondary">How it works</Link>
        </div>
      </section>
    </main>
  );
}
