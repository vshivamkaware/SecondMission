import { DashboardHeader } from "@/components/DashboardHeader";
import { SupportNetwork } from "@/components/SupportNetwork";
import { listMyRequests, listOpenResources } from "@/lib/support";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support network — SecondMission" };

export default async function SupportPage() {
  const user = await requirePageUser("veteran", "family");
  const isVeteran = user.role === "veteran" && Boolean(user.profileId);
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Veterans and families"
        title="Support network"
        description="Counselling, legal and pension help, welfare and resettlement, housing, health, career coaching and education, from organisations that serve the veteran community. Ask for help through SecondMission; no contact details are published."
      />
      <SupportNetwork resources={listOpenResources()} requests={isVeteran ? listMyRequests(user.profileId as string) : []} canRequest={isVeteran} />
    </main>
  );
}
