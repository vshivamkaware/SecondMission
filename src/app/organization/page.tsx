import { HeartHandshake, Inbox } from "lucide-react";
import Link from "next/link";
import { buildOrganizationDashboard, getCompany } from "@/lib/support";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Organisation Dashboard — SecondMission" };

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default async function OrganizationDashboardPage() {
  const user = await requirePageUser("organization");
  const org = getCompany(user.id);
  if (!org) return <p className="card text-sm text-slate-ink">Your account has no organisation name yet.</p>;
  const d = buildOrganizationDashboard(user.id, org);
  const stats = [
    { label: "Open resources", value: d.resources.open, caption: d.resources.closed ? `${d.resources.closed} closed` : "Visible to veterans", icon: HeartHandshake, href: "/organization/resources" },
    { label: "New requests", value: d.requests.newCount, caption: `${d.requests.total} received in total`, icon: Inbox, href: "/organization/requests" },
    { label: "Seen", value: d.requests.acknowledged, caption: "Veterans told you replied", icon: Inbox, href: "/organization/requests" },
  ];
  return (
    <div className="space-y-6">
      <ul className="grid gap-4 sm:grid-cols-3">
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
      {d.requests.newCount > 0 ? (
        <p role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ok/40 bg-ok-bg px-4 py-3 text-sm text-ok-ink">
          <strong className="font-semibold">{d.requests.newCount} {d.requests.newCount === 1 ? "request is" : "requests are"} waiting for you.</strong>
          <Link href="/organization/requests" className="btn-primary min-h-9 px-3 py-1.5">Review</Link>
        </p>
      ) : null}
      <section aria-labelledby="recent-heading" className="card space-y-3">
        <h2 id="recent-heading" className="text-lg font-bold">Recent requests</h2>
        {d.recent.length === 0 ? <p className="text-sm text-slate-ink">Nothing yet. Requests from veterans will be listed here.</p> : (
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
  );
}
