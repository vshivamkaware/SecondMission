import { CheckCircle2, GraduationCap, Percent, Users } from "lucide-react";
import Link from "next/link";
import { buildProviderDashboard, getCompany } from "@/lib/provider";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Provider Dashboard — SecondMission" };

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default async function ProviderDashboardPage() {
  const user = await requirePageUser("provider");
  const org = getCompany(user.id);
  if (!org) return <p className="card text-sm text-slate-ink">Your account has no organisation name yet.</p>;
  const d = buildProviderDashboard(user.id, org);

  const stats = [
    { label: "Open pathways", value: d.pathways.open, caption: d.pathways.closed ? `${d.pathways.closed} closed` : "Visible to veterans", icon: GraduationCap, href: "/provider/pathways" },
    { label: "Learners", value: d.learners.total, caption: "Veterans who started", icon: Users, href: "/provider/learners" },
    { label: "Reported complete", value: d.learners.completed, caption: `${d.learners.confirmed} confirmed by you`, icon: CheckCircle2, href: "/provider/learners" },
    { label: "Completion rate", value: `${d.learners.completionRate}%`, caption: "Of learners who started", icon: Percent, href: "/provider/learners" },
  ];
  const toConfirm = d.learners.completed - d.learners.confirmed;

  return (
    <div className="space-y-6">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, caption, icon: Icon, href }) => (
          <li key={label}>
            <Link href={href} className="card flex h-full items-start justify-between gap-3 p-4 transition-colors hover:border-ok/50 sm:p-4">
              <div>
                <span className="block text-xs font-medium text-slate-ink">{label}</span>
                <span className="mt-1.5 block text-3xl font-bold tabular-nums">{value}</span>
                <span className="mt-1 block text-xs text-slate-ink">{caption}</span>
              </div>
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-ok-bg text-ok"><Icon className="size-4" /></span>
            </Link>
          </li>
        ))}
      </ul>

      {toConfirm > 0 ? (
        <p role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ok/40 bg-ok-bg px-4 py-3 text-sm text-ok-ink">
          <span><strong className="font-semibold">{toConfirm} {toConfirm === 1 ? "completion is" : "completions are"} waiting for your confirmation.</strong></span>
          <Link href="/provider/learners" className="btn-primary min-h-9 px-3 py-1.5">Review</Link>
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="top-heading" className="card space-y-3">
          <h2 id="top-heading" className="text-lg font-bold">Most popular pathways</h2>
          {d.topPathways.length === 0 ? (
            <p className="text-sm text-slate-ink">No pathways yet. <Link href="/provider/pathways" className="font-semibold text-amber-dark hover:underline">Post one</Link>.</p>
          ) : (
            <ul className="divide-y divide-line">
              {d.topPathways.map((p) => (
                <li key={p.title} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="font-medium">{p.title}</span>
                  <span className="tabular-nums text-slate-ink">{p.learners} learners · {p.completed} complete</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="recent-heading" className="card space-y-3">
          <h2 id="recent-heading" className="text-lg font-bold">Recent activity</h2>
          {d.recent.length === 0 ? (
            <p className="text-sm text-slate-ink">Nothing yet. Starts and completions will be listed here.</p>
          ) : (
            <ul className="divide-y divide-line">
              {d.recent.map((e, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>{e.text}</span>
                  <time dateTime={e.at} className="text-xs text-slate-ink">{when(e.at)}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
