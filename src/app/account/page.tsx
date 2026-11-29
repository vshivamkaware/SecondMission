import { AccountSettings } from "@/components/AccountSettings";
import { DashboardHeader } from "@/components/DashboardHeader";
import { getAccount } from "@/lib/auth";
import { getProfile } from "@/lib/repo";
import { requirePageUser } from "@/lib/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile & Account — SecondMission" };

/** Account page for every signed-in account type: profile, password and security, and account deletion. */
export default async function AccountPage() {
  const user = await requirePageUser();
  const account = getAccount(user.id);
  if (!account) redirect("/login");

  const profile = account.profileId ? getProfile(account.profileId) : undefined;
  const following = account.role === "family" ? (profile?.displayName ?? null) : null;
  const veteran = account.role === "veteran" && profile ? { published: profile.status === "PUBLISHED", sharing: profile.shareFamilyProgress } : null;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Private to you"
        title="Profile & account"
        description="Your details, password and security. Only you can see this page."
      />
      <AccountSettings account={account} following={following} veteran={veteran} />
    </main>
  );
}
