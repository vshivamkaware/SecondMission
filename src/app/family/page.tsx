import { DashboardHeader } from "@/components/DashboardHeader";
import { FamilyHub } from "@/components/FamilyHub";
import { getProfile } from "@/lib/repo";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function FamilyPage() {
  const user = await requirePageUser("family");
  const veteran = user.profileId ? getProfile(user.profileId) : undefined;
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Family workspace · read-only"
        title={veteran ? `Following ${veteran.displayName}` : "Family view"}
        description="A read-only look at the veteran’s transition checklist. What you see is always the veteran’s choice, and they can switch it off at any time. You never see their resume or applications."
        actions={[{ href: "/safeguards", label: "What you can see" }]}
      />
      <FamilyHub mode="family" veteranName={veteran?.displayName} />
    </main>
  );
}
