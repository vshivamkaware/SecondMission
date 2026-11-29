import { LearnersBoard } from "@/components/LearnersBoard";
import { listLearners } from "@/lib/provider";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Learners — SecondMission" };

export default async function LearnersPage() {
  const user = await requirePageUser("provider");
  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
        Veterans who started your pathways. Completions are reported by the veteran, voluntarily; confirm the ones you can vouch for so they count as verified.
      </p>
      <LearnersBoard initial={listLearners(user.id)} />
    </div>
  );
}
