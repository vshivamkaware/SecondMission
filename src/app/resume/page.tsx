import { ResumeClient } from "@/components/ResumeClient";
import { getProfile } from "@/lib/repo";
import { requireVeteranPage } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ResumePage() {
  const user = await requireVeteranPage();
  const profile = getProfile(user.profileId);
  if (!profile) throw new Error("Veteran profile is missing for this account.");

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="no-print max-w-3xl">
        <p className="kicker">Step 3 · Consent &amp; ATS export</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Resume Studio</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Edit your civilian summary and bullets, confirm no sensitive details are present, publish to Verified Employers, or export a 1-page ATS resume.
        </p>
      </div>
      <ResumeClient initialProfile={profile} />
    </main>
  );
}
