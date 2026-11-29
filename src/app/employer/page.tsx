import { EmployerPortal } from "@/components/EmployerPortal";
import { listApplications, listJobs, listPublishedProfiles } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default function EmployerPage() {
  const profiles = listPublishedProfiles();
  const invited = Object.fromEntries(
    profiles.map((p) => [p.id, listApplications(p.id, "EMPLOYER_INVITE").map((a) => a.jobId)]),
  );

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-6 py-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight">Verified Employer Portal</h1>
        <p className="mt-2 text-slate-ink">
          Browse veteran profiles that were reviewed and approved for publishing by the veterans themselves. Drafts and unconsented profiles never appear here.
        </p>
      </div>
      <EmployerPortal profiles={profiles} jobs={listJobs()} invited={invited} />
    </main>
  );
}
