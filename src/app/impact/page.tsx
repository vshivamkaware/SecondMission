import { BadgeCheck, Building2, CalendarCheck, GraduationCap, Handshake, ShieldCheck, Trophy, type LucideIcon } from "lucide-react";
import { impactContext, impactMetrics } from "@/lib/repo";
import { buildSaasModel } from "@/lib/saas";

export const dynamic = "force-dynamic";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("en-IN");

const SAFEGUARDS = [
  "OPSEC Shield scans every free-text field live in the browser and again on the server; flagged writes are rejected before they reach the database.",
  "Profiles stay DRAFT until the veteran explicitly confirms no classified, unit or deployment details are present.",
  "Employers only ever see profiles that are published with recorded consent; drafts are never exposed.",
  "Family progress is visible only while the veteran’s sharing lock is ON, enforced by the API, not just the interface.",
  "Skill translation, matching and resume phrasing are deterministic and explainable; no API key is required and no data leaves the server by default.",
  "Veterans use the platform free. Revenue comes from employers and sponsors, never from veterans’ data.",
  "Keyboard-accessible controls, visible focus, labelled form fields and WCAG AA contrast throughout.",
];

export default function ImpactPage() {
  const metrics = impactMetrics();
  const { verifiedEmployers, publishedProfiles } = impactContext();
  const saas = buildSaasModel(metrics, verifiedEmployers);

  const headline: { label: string; value: number; icon: LucideIcon }[] = [
    { label: "Verified Employer Connections", value: metrics.employerConnections, icon: Building2 },
    { label: "Training Pathways Started", value: metrics.pathwaysStarted, icon: GraduationCap },
    { label: "Interviews Scheduled", value: metrics.interviewsScheduled, icon: CalendarCheck },
    { label: "Voluntary Placements Reported", value: metrics.placementsReported, icon: Trophy },
  ];

  const funnel = [
    { label: "Employer connections", value: metrics.employerConnections },
    { label: "Interviews scheduled", value: metrics.interviewsScheduled },
    { label: "Placements reported", value: metrics.placementsReported },
  ];
  const funnelMax = Math.max(...funnel.map((f) => f.value), 1);

  const streams = [
    { label: "Employer hiring subscriptions", detail: `${saas.employerSubscriptions.employers} verified employers × ${inr.format(saas.employerSubscriptions.pricePerYearInr)} / year`, total: saas.employerSubscriptions.totalInr },
    { label: "Sponsored reskilling pathways", detail: `${saas.sponsoredPathways.pathways} pathways × ${inr.format(saas.sponsoredPathways.feePerPathwayInr)} each`, total: saas.sponsoredPathways.totalInr },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-6 py-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight">Impact &amp; SaaS Metrics</h1>
        <p className="mt-2 text-slate-ink">
          Live outcomes from the SecondMission database, plus the B2B model that keeps the service free for veterans.
        </p>
      </div>

      <section aria-labelledby="outcomes-heading" className="space-y-4">
        <h2 id="outcomes-heading" className="text-xl font-bold">Outcomes</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {headline.map(({ label, value, icon: Icon }) => (
            <li key={label} className="card">
              <Icon aria-hidden className="size-6 text-amber-dark" />
              <p className="mt-3 text-4xl font-bold">{num.format(value)}</p>
              <p className="mt-1 text-sm font-semibold text-slate-ink">{label}</p>
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-slate-ink">
          <span className="inline-flex items-center gap-1"><Handshake aria-hidden className="size-4" />{num.format(metrics.mentorRequests)} mentor intros requested</span>
          <span className="inline-flex items-center gap-1"><BadgeCheck aria-hidden className="size-4" />{num.format(publishedProfiles)} veteran-approved profiles</span>
          <span className="inline-flex items-center gap-1"><Building2 aria-hidden className="size-4" />{num.format(verifiedEmployers)} verified employers</span>
        </p>
      </section>

      <section aria-labelledby="funnel-heading" className="card space-y-4">
        <h2 id="funnel-heading" className="text-xl font-bold">Transition funnel</h2>
        <ul className="space-y-3">
          {funnel.map((f) => (
            <li key={f.label}>
              <div className="flex justify-between text-sm font-semibold">
                <span>{f.label}</span>
                <span>{num.format(f.value)}</span>
              </div>
              <div role="progressbar" aria-label={f.label} aria-valuenow={f.value} aria-valuemin={0} aria-valuemax={funnelMax} className="mt-1 h-3 rounded-full bg-slate-200">
                <div className="h-3 rounded-full bg-navy" style={{ width: `${(f.value / funnelMax) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="saas-heading" className="card space-y-4">
        <h2 id="saas-heading" className="text-xl font-bold">SaaS sustainability model</h2>
        <p className="text-sm text-slate-ink">{saas.assumptionsNote}</p>
        <ul className="space-y-4">
          {streams.map((s) => (
            <li key={s.label}>
              <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
                <span>{s.label}</span>
                <span>{inr.format(s.total)}</span>
              </div>
              <div role="progressbar" aria-label={s.label} aria-valuenow={s.total} aria-valuemin={0} aria-valuemax={saas.totalAnnualInr} className="mt-1 h-3 rounded-full bg-slate-200">
                <div className="h-3 rounded-full bg-amber-dark" style={{ width: `${saas.totalAnnualInr ? (s.total / saas.totalAnnualInr) * 100 : 0}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-ink">{s.detail}</p>
            </li>
          ))}
        </ul>
        <p className="border-t border-line pt-3 text-lg font-bold">Projected annual revenue: {inr.format(saas.totalAnnualInr)}</p>
      </section>

      <section aria-labelledby="audit-heading" className="card space-y-3">
        <h2 id="audit-heading" className="flex items-center gap-2 text-xl font-bold">
          <ShieldCheck aria-hidden className="size-5 text-amber-dark" /> Responsible design audit
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          {SAFEGUARDS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
