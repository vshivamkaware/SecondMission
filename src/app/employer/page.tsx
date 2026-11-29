import { ArrowRight, Briefcase, CheckCircle2, FileText, Send, Trophy, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { buildDashboard, getCompany } from "@/lib/employer";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Employer Dashboard — SecondMission" };

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default async function EmployerDashboardPage() {
  const user = await requirePageUser("employer");
  const company = getCompany(user.id);
  if (!company) return <p className="card text-sm text-slate-ink">Your account has no company yet.</p>;
  const d = buildDashboard(user.id, company);

  const stats: { label: string; value: number; caption: string; icon: LucideIcon; href: string; stroke: string; path: string }[] = [
    {
      label: "Open roles",
      value: d.roles.open,
      caption: d.roles.closed > 0 ? `${d.roles.closed} closed` : "Visible to veterans",
      icon: Briefcase,
      href: "/employer/roles",
      stroke: "#059669",
      path: "M2 22 C 30 20, 60 14, 100 16 C 140 18, 170 8, 200 5",
    },
    {
      label: "Applications",
      value: d.applications.total,
      caption: `${d.applications.newCount} new · ${d.applications.shortlisted} shortlisted`,
      icon: FileText,
      href: "/employer/applications",
      stroke: "#0d9488",
      path: "M2 24 C 40 20, 75 18, 110 12 C 145 8, 175 10, 200 4",
    },
    {
      label: "Interviews & invites",
      value: d.applications.interview + d.invites.awaiting,
      caption: `${d.applications.interview} interviews · ${d.invites.awaiting} awaiting reply`,
      icon: Send,
      href: "/employer/invites",
      stroke: "#0284c7",
      path: "M2 20 C 35 14, 70 16, 110 14 C 150 12, 175 8, 200 6",
    },
    {
      label: "Placements",
      value: d.applications.placed,
      caption: "Reported by veterans",
      icon: Trophy,
      href: "/employer/applications",
      stroke: "#d97706",
      path: "M2 25 C 45 23, 85 19, 125 16 C 165 12, 185 7, 200 3",
    },
  ];

  const attention: { text: string; href: string; cta: string }[] = [];
  if (d.roles.open === 0) attention.push({ text: "You have no open roles, so veterans cannot apply.", href: "/employer/roles", cta: "Post a role" });
  if (d.applications.newCount > 0) {
    attention.push({ text: `${d.applications.newCount} new ${d.applications.newCount === 1 ? "application needs" : "applications need"} a decision.`, href: "/employer/applications", cta: "Review" });
  }
  if (d.invites.awaiting > 0) attention.push({ text: `${d.invites.awaiting} ${d.invites.awaiting === 1 ? "invite is" : "invites are"} still waiting for the veteran to reply.`, href: "/employer/invites", cta: "See invites" });
  if (d.consentedProfiles > 0 && d.invites.sent === 0) attention.push({ text: `${d.consentedProfiles} veterans have published profiles. You have not invited anyone yet.`, href: "/employer/candidates", cta: "Browse candidates" });

  const funnelMax = Math.max(...d.funnel.map((f) => f.value), 1);

  return (
    <div className="space-y-6">
      <section aria-label="Overview">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map(({ label, value, caption, icon: Icon, href, stroke, path }) => (
            <li key={label}>
              <Link href={href} className="card relative flex h-full items-start justify-between gap-3 overflow-hidden p-5 pb-8 transition-colors hover:border-ok/50 sm:p-5 sm:pb-8">
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-slate-ink">{label}</span>
                  <span className="mt-1.5 block text-3xl font-bold tracking-tight tabular-nums">{value}</span>
                  <span className="mt-1 block text-xs leading-snug text-slate-ink">{caption}</span>
                </div>
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-ok-bg text-ok"><Icon className="size-4" /></span>
                <svg
                  aria-hidden
                  viewBox="0 0 202 28"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-7 w-full opacity-75"
                >
                  <path d={path} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <section aria-labelledby="attention-heading" className="card space-y-3 lg:col-span-2">
          <h2 id="attention-heading" className="text-lg font-bold">Needs your attention</h2>
          {attention.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-slate-ink">
              <CheckCircle2 aria-hidden className="size-4 text-ok" /> You are all caught up. New applications and replies will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {attention.map((a) => (
                <li key={a.text} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>{a.text}</span>
                  <Link href={a.href} className="inline-flex items-center gap-1 font-semibold text-amber-dark hover:underline">
                    {a.cta} <ArrowRight aria-hidden className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="quick-heading" className="card space-y-3">
          <h2 id="quick-heading" className="text-lg font-bold">Quick actions</h2>
          <div className="grid gap-2">
            <Link href="/employer/roles" className="btn-secondary justify-start"><Briefcase aria-hidden className="size-4" /> Post or manage roles</Link>
            <Link href="/employer/candidates" className="btn-secondary justify-start"><Users aria-hidden className="size-4" /> Find candidates</Link>
            <Link href="/employer/applications" className="btn-secondary justify-start"><FileText aria-hidden className="size-4" /> Review applications</Link>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="funnel-heading" className="card space-y-4">
          <h2 id="funnel-heading" className="text-lg font-bold">Hiring funnel</h2>
          <ul className="space-y-3">
            {d.funnel.map((step) => (
              <li key={step.label}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium">{step.label}</span>
                  <span className="font-bold tabular-nums">{step.value}</span>
                </div>
                <div role="presentation" className="mt-1 h-2.5 rounded-full bg-surface-muted ring-1 ring-line">
                  <div className="h-full rounded-full bg-ok" style={{ width: `${Math.round((step.value / funnelMax) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="top-heading" className="card space-y-3">
          <h2 id="top-heading" className="text-lg font-bold">Best new applicants</h2>
          {d.topApplicants.length === 0 ? (
            <p className="text-sm text-slate-ink">No new applications yet. When a veteran applies to one of your roles, the best skill matches appear here.</p>
          ) : (
            <ul className="divide-y divide-line">
              {d.topApplicants.map((a) => (
                <li key={a.applicationId} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>
                    <strong className="font-semibold">{a.profile.displayName}</strong>
                    <span className="block text-slate-ink">{a.job.title}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="badge-ok tabular-nums">{a.scorePercent}% match</span>
                    <Link href="/employer/applications" className="font-semibold text-amber-dark hover:underline">Review</Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="activity-heading" className="card space-y-3">
        <h2 id="activity-heading" className="text-lg font-bold">Recent activity</h2>
        {d.activity.length === 0 ? (
          <p className="text-sm text-slate-ink">Nothing yet. Applications, invites and replies will be listed here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {d.activity.map((e, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  <span aria-hidden className={`size-2 shrink-0 rounded-full ${e.tone === "good" ? "bg-ok" : e.tone === "new" ? "bg-amber-brand" : "bg-slate-400"}`} />
                  {e.text}
                </span>
                <time dateTime={e.at} className="text-xs text-slate-ink">{when(e.at)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
