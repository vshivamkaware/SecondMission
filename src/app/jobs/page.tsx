import { Suspense } from "react";
import { MatchesShell } from "@/components/MatchesShell";
import { getProfile } from "@/lib/repo";
import { requireVeteranPage } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const user = await requireVeteranPage();
  const profile = getProfile(user.profileId);
  if (!profile) throw new Error("Veteran profile is missing for this account.");

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Step 4 · Role matching</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Verified Jobs</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Transparent skill-overlap scores, missing competencies, and direct links to courses that close each job’s gap.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-slate-ink">Loading matches…</p>}>
        <MatchesShell view="jobs" cadre={profile.cadre} refreshKey={`${profile.updatedAt}|${profile.taskIds.join(",")}`} />
      </Suspense>
    </main>
  );
}
