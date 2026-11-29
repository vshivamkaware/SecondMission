import { CandidatesBoard } from "@/components/CandidatesBoard";
import { getCompany, listManagedRoles } from "@/lib/employer";
import { listApplications, listPublishedProfiles } from "@/lib/repo";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Candidates — SecondMission" };

export default async function CandidatesPage() {
  const user = await requirePageUser("employer");
  const company = getCompany(user.id);
  const roles = company ? listManagedRoles(company).filter((r) => !r.job.closed).map((r) => r.job) : [];
  const profiles = listPublishedProfiles();
  const invited = Object.fromEntries(
    profiles.map((p) => [p.id, listApplications(p.id, "EMPLOYER_INVITE", user.id).map((a) => a.jobId)]),
  );

  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
        Veterans listed here published their profile with explicit consent. Drafts and private profiles never appear. Invites can only be sent for your own open roles.
      </p>
      <CandidatesBoard profiles={profiles} roles={roles} invited={invited} />
    </div>
  );
}
