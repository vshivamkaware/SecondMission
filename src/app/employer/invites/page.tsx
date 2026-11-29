import { Send } from "lucide-react";
import Link from "next/link";
import { INVITE_LABEL, type ApplicationStatus } from "@/lib/pipeline";
import { listInvitesSentBy } from "@/lib/repo";
import { describeInterview } from "@/lib/taxonomy";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invites — SecondMission" };

function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default async function InvitesPage() {
  const user = await requirePageUser("employer");
  const sent = listInvitesSentBy(user.id);
  const awaiting = sent.filter((i) => i.status === "SUBMITTED").length;
  const accepted = sent.filter((i) => i.status === "ACCEPTED").length;
  const declined = sent.filter((i) => i.status === "DECLINED").length;

  return (
    <div className="space-y-5">
      <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
        Interview invites you sent. Each veteran is notified straight away and can accept or decline. These are visible only to you and the veteran.
      </p>

      <ul className="grid gap-4 sm:grid-cols-4">
        {[
          ["Sent", sent.length],
          ["Awaiting reply", awaiting],
          ["Accepted", accepted],
          ["Declined", declined],
        ].map(([label, value]) => (
          <li key={label} className="card p-4 sm:p-4">
            <span className="block text-xs font-medium text-slate-ink">{label}</span>
            <span className="mt-1.5 block text-3xl font-bold tabular-nums">{value}</span>
          </li>
        ))}
      </ul>

      {sent.length === 0 ? (
        <div className="card mx-auto max-w-lg space-y-2 py-10 text-center">
          <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-full bg-surface-muted ring-1 ring-line"><Send className="size-6 text-slate-ink" /></span>
          <p className="text-lg font-bold">No invites sent yet</p>
          <p className="text-sm leading-relaxed text-slate-ink">Browse veterans who published their profile, then invite one to an open role.</p>
          <Link href="/employer/candidates" className="btn-primary mt-2">Find candidates</Link>
        </div>
      ) : (
        <section aria-labelledby="sent-heading" className="card space-y-1">
          <h2 id="sent-heading" className="sr-only">Invites you sent</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-slate-ink">
                  <th scope="col" className="py-2 pr-3 font-semibold">Veteran</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Role</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Interview</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Sent</th>
                  <th scope="col" className="py-2 pl-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {sent.map((i) => {
                  const label = INVITE_LABEL[i.status as ApplicationStatus] ?? i.status;
                  return (
                    <tr key={i.id} className="border-b border-line last:border-0">
                      <th scope="row" className="py-2.5 pr-3 font-semibold">{i.veteranName}</th>
                      <td className="px-3 py-2.5">{i.jobTitle} <span className="text-slate-ink">· {i.employer}</span></td>
                      <td className="px-3 py-2.5">{describeInterview(i.interviewMode, i.proposedWindow) ?? <span className="text-slate-ink">Not set</span>}</td>
                      <td className="px-3 py-2.5 text-slate-ink"><time dateTime={i.createdAt}>{when(i.createdAt)}</time></td>
                      <td className="py-2.5 pl-3">
                        <span className={i.status === "ACCEPTED" || i.status === "PLACED" ? "badge-ok" : i.status === "DECLINED" ? "badge-muted" : "badge-warn"}>{label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
