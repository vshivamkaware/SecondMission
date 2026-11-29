import { RequestsBoard } from "@/components/RequestsBoard";
import { listRequestsFor } from "@/lib/support";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Requests — SecondMission" };

export default async function RequestsPage() {
  const user = await requirePageUser("organization");
  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm leading-relaxed text-slate-ink">
        Requests from veterans for your resources. You see their display name and the short message they chose to send, nothing else.
      </p>
      <RequestsBoard initial={listRequestsFor(user.id)} />
    </div>
  );
}
