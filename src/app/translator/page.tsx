import { TranslatorClient } from "@/components/TranslatorClient";
import { getProfile } from "@/lib/repo";
import { requireVeteranPage } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function TranslatorPage() {
  const user = await requireVeteranPage();
  const profile = getProfile(user.profileId);
  if (!profile) throw new Error("Veteran profile is missing for this account.");

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-3xl">
        <p className="kicker">Step 1 &amp; 2 · OPSEC-guarded input</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Skill Translator</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-slate-ink">
          Translate your non-sensitive military experience into civilian competencies, NCO/NSQF equivalents, and plain-language resume bullets.
        </p>
      </div>
      <TranslatorClient initialProfile={profile} />
    </main>
  );
}
