import { BadgeCheck, Building2, CalendarCheck, CheckCircle2, Database, GraduationCap, Handshake, ShieldCheck, Trophy, type LucideIcon } from "lucide-react";
import { formatVerifiedDate } from "@/lib/provenance";
import { catalogFreshness, impactContext, impactMetrics } from "@/lib/repo";
import { buildSaasModel } from "@/lib/saas";

export const dynamic = "force-dynamic";
export const metadata = { title: "Impact — SecondMission" };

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
  "Listings are labelled with their source, last-verified date and zero-fee status, so demo data is never mistaken for a live feed.",
];

export default async function ImpactPage() {
  const metrics = impactMetrics();
  const { verifiedEmployers, publishedProfiles } = impactContext();
  const saas = buildSaasModel(metrics, verifiedEmployers);
  const catalog = catalogFreshness();

  const headline: { label: string; value: number; icon: LucideIcon }[] = [
    { label: "Verified Employer Connections", value: metrics.employerConnections, icon: Building2 },
    { label: "Training Pathways Started", value: metrics.pathwaysStarted, icon: GraduationCap },
    { label: "Interviews Scheduled", value: metrics.interviewsScheduled, icon: CalendarCheck },
    { label: "Voluntary Placements Reported", value: metrics.placementsReported, icon: Trophy },
  ];

  const ecosystem: { label: string; value: number; icon: LucideIcon }[] = [
    { label: "Mentor intros requested", value: metrics.mentorRequests, icon: Handshake },
    { label: "Sensitive terms blocked (anonymous)", value: metrics.opsecRedactions, icon: ShieldCheck },
    { label: "Veteran-approved profiles", value: publishedProfiles, icon: BadgeCheck },
    { label: "Verified employers", value: verifiedEmployers, icon: Building2 },
  ];

  const funnel = [
    { label: "Employer connections", value: metrics.employerConnections },
    { label: "Interviews scheduled", value: metrics.interviewsScheduled },
    { label: "Placements reported", value: metrics.placementsReported },
  ];
  const funnelMax = Math.max(...funnel.map((f) => f.value), 1);
  const base = funnel[0].value;

  const streams = [
    { label: "Employer hiring subscriptions", detail: `${saas.employerSubscriptions.employers} verified employers × ${inr.format(saas.employerSubscriptions.pricePerYearInr)} / year`, total: saas.employerSubscriptions.totalInr },
    { label: "Sponsored reskilling pathways", detail: `${saas.sponsoredPathways.pathways} pathways × ${inr.format(saas.sponsoredPathways.feePerPathwayInr)} each`, total: saas.sponsoredPathways.totalInr },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Programme impact</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Impact &amp; SaaS Metrics</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Live outcomes from the SecondMission database, plus the B2B model that keeps the service free for veterans.
        </p>
      </div>

      <section aria-labelledby="outcomes-heading" className="space-y-4">
        <h2 id="outcomes-heading" className="text-xl font-bold tracking-tight">Outcomes</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {headline.map(({ label, value, icon: Icon }) => (
            <li key={label} className="card">
              <span aria-hidden className="grid size-10 place-items-center rounded-lg bg-ok-bg text-ok">
                <Icon className="size-5" />
              </span>
              <p className="mt-4 text-4xl font-bold tracking-tight tabular-nums">{num.format(value)}</p>
              <p className="mt-1 text-sm font-semibold text-slate-ink">{label}</p>
            </li>
          ))}
        </ul>
        <ul aria-label="Ecosystem metrics" className="grid gap-3 sm:grid-cols-3">
          {ecosystem.map(({ label, value, icon: Icon }) => (
            <li key={label} className="card-inset flex items-center gap-3">
              <Icon aria-hidden className="size-5 shrink-0 text-ok" />
              <p>
                <span className="block text-2xl font-bold tabular-nums">{num.format(value)}</span>
                <span className="block text-sm font-medium text-slate-ink">{label}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="funnel-heading" className="card space-y-4">
        <h2 id="funnel-heading" className="text-xl font-bold tracking-tight">Transition funnel</h2>
        <ul className="space-y-4">
          {funnel.map((f, i) => (
            <li key={f.label}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold">
                <span>{f.label}</span>
                <span className="tabular-nums">
                  {num.format(f.value)}
                  {i > 0 && base > 0 ? <span className="ml-2 font-medium text-slate-ink">({Math.round((f.value / base) * 100)}% of connections)</span> : null}
                </span>
              </div>
              <div role="progressbar" aria-label={f.label} aria-valuenow={f.value} aria-valuemin={0} aria-valuemax={funnelMax} className="mt-1.5 h-3 rounded-full bg-surface-muted ring-1 ring-line">
                <div className={`h-full rounded-full ${i === funnel.length - 1 ? "bg-ok" : "bg-bar"}`} style={{ width: `${(f.value / funnelMax) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="saas-heading" className="space-y-4">
        <div>
          <h2 id="saas-heading" className="text-xl font-bold tracking-tight">SaaS sustainability model</h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-slate-ink">{saas.assumptionsNote}</p>
        </div>
        <ul className="grid gap-4 md:grid-cols-2">
          {streams.map((s) => (
            <li key={s.label} className="card">
              <p className="kicker">Revenue pillar</p>
              <p className="mt-1 text-base font-bold">{s.label}</p>
              <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">{inr.format(s.total)}</p>
              <div role="progressbar" aria-label={s.label} aria-valuenow={s.total} aria-valuemin={0} aria-valuemax={saas.totalAnnualInr} className="mt-3 h-2.5 rounded-full bg-surface-muted ring-1 ring-line">
                <div className="h-full rounded-full bg-amber-brand" style={{ width: `${saas.totalAnnualInr ? (s.total / saas.totalAnnualInr) * 100 : 0}%` }} />
              </div>
              <p className="mt-2 text-xs font-medium text-slate-ink tabular-nums">{s.detail}</p>
            </li>
          ))}
        </ul>
        <p className="card-inset text-lg font-bold tabular-nums">Projected annual revenue: {inr.format(saas.totalAnnualInr)}</p>
      </section>

      <section aria-labelledby="provenance-heading" className="card space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="provenance-heading" className="flex items-center gap-2 text-xl font-bold tracking-tight">
              <Database aria-hidden className="size-5 text-ok" /> Catalog freshness &amp; source provenance
            </h2>
            <p className="mt-1 max-w-prose text-sm text-slate-ink">
              Every job and reskilling pathway is tagged with its origin, zero-fee status, and verification date. Seeded data stays offline-safe; live partner feeds sync via <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs">npm run jobs:sync</code>.
            </p>
          </div>
          <span className="badge-ok tabular-nums">
            {catalog.zeroFeePercent}% Zero-Fee Verified
          </span>
        </div>

        <ul className="grid gap-3 sm:grid-cols-3">
          <li className="card-inset">
            <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-ink">Active catalog</span>
            <span className="mt-1 block text-2xl font-bold tabular-nums">{num.format(catalog.totalListings)}</span>
            <span className="mt-0.5 block text-xs text-slate-ink">{catalog.jobsCount} open jobs · {catalog.coursesCount} courses</span>
          </li>
          <li className="card-inset">
            <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-ink">Zero-fee verified</span>
            <span className="mt-1 block text-2xl font-bold tabular-nums">{num.format(catalog.zeroFeeCount)} / {num.format(catalog.totalListings)}</span>
            <span className="mt-0.5 block text-xs text-slate-ink">Anti-scam guarantee for veterans</span>
          </li>
          <li className="card-inset">
            <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-ink">Latest verification</span>
            <span className="mt-1 block text-2xl font-bold tabular-nums">
              {catalog.latestVerifiedAt ? formatVerifiedDate(catalog.latestVerifiedAt) : "—"}
            </span>
            <span className="mt-0.5 block text-xs text-slate-ink">Most recent catalog check</span>
          </li>
        </ul>

        <ul className="space-y-3">
          {catalog.bySource.map((src) => {
            const pct = catalog.totalListings > 0 ? Math.round((src.count / catalog.totalListings) * 100) : 0;
            return (
              <li key={src.sourceType}>
                <div className="flex items-baseline justify-between text-sm font-semibold">
                  <span>{src.label}</span>
                  <span className="tabular-nums text-slate-ink">{num.format(src.count)} ({pct}%)</span>
                </div>
                <div role="progressbar" aria-label={src.label} aria-valuenow={src.count} aria-valuemin={0} aria-valuemax={Math.max(catalog.totalListings, 1)} className="mt-1.5 h-2.5 rounded-full bg-surface-muted ring-1 ring-line">
                  <div className={`h-full rounded-full ${src.sourceType === "partner_feed" ? "bg-ok" : "bg-bar"}`} style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="audit-heading" className="card space-y-4">
        <h2 id="audit-heading" className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <ShieldCheck aria-hidden className="size-5 text-ok" /> Responsible design audit
        </h2>
        <ul className="grid gap-x-8 gap-y-3 md:grid-cols-2">
          {SAFEGUARDS.map((s) => (
            <li key={s} className="flex items-start gap-2.5 text-sm leading-relaxed">
              <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
