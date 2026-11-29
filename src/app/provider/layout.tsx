import { DashboardHeader } from "@/components/DashboardHeader";
import { ProviderTabs } from "@/components/ProviderTabs";
import { getAccount } from "@/lib/auth";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Frame for every skilling-provider page: header, verification banner and tabs. Only provider accounts get in. */
export default async function ProviderLayout({ children }: LayoutProps<"/provider">) {
  const user = await requirePageUser("provider");
  const account = getAccount(user.id);
  const verification = account?.verification ?? "PENDING";
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Skilling provider workspace · private to your organisation"
        title={account?.company ?? `Welcome, ${user.name}`}
        description="Post reskilling pathways for veterans, see who started them, and confirm completions. You see only your own pathways and the display names of their learners."
        actions={[{ href: "/safeguards", label: "What you can see" }]}
      />
      {verification !== "VERIFIED" ? (
        <p role="status" className="rounded-xl border border-amber-dark/50 bg-warn-bg px-4 py-3 text-sm leading-relaxed text-warn-ink">
          <strong className="font-semibold">{verification === "REJECTED" ? "Your account is not approved." : "Your account is waiting for verification."}</strong>{" "}
          {verification === "REJECTED" ? "You cannot post pathways. Contact support if you think this is a mistake." : "You can look around now. Posting pathways unlocks once the SecondMission team verifies your organisation."}
        </p>
      ) : null}
      <ProviderTabs />
      {children}
    </main>
  );
}
