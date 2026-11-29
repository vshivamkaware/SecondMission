import { ApplicationsBoard } from "@/components/ApplicationsBoard";
import { getCompany, listApplicants, listManagedRoles } from "@/lib/employer";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Applications — SecondMission" };

export default async function ApplicationsPage() {
  const user = await requirePageUser("employer");
  const company = getCompany(user.id);
  if (!company) return <p className="card text-sm text-slate-ink">Your account has no company yet.</p>;
  const applicants = listApplicants(company);
  const roles = listManagedRoles(company).map((r) => ({ id: r.job.id, title: r.job.title }));

  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
        Veterans who applied to your roles. Shortlist, move to interview or decline: the veteran is notified of each decision. You see only applications to {company} roles.
      </p>
      <ApplicationsBoard initial={applicants} roles={roles} />
    </div>
  );
}
