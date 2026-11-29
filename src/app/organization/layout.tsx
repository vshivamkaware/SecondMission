import { DashboardHeader } from "@/components/DashboardHeader";
import { OrganizationTabs } from "@/components/OrganizationTabs";
import { getAccount } from "@/lib/auth";
import { requirePageUser } from "@/lib/session";
import { listRequestsFor } from "@/lib/support";

export const dynamic = "force-dynamic";

/** Frame for every support-organisation page: header, verification banner and tabs. Only organisation accounts get in. */
export default async function OrganizationLayout({ children }: LayoutProps<"/organization">) {
  const user = await requirePageUser("organization");
  const account = getAccount(user.id);
  const verification = account?.verification ?? "PENDING";
  const newRequests = listRequestsFor(user.id).filter((r) => r.status === "NEW").length;
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Support organisation workspace · private to your organisation"
        title={account?.company ?? `Welcome, ${user.name}`}
        description="Publish the help you offer to veterans and families, and answer the requests they send. Resources carry no phone numbers or emails: people reach you through SecondMission."
        actions={[{ href: "/safeguards", label: "What you can see" }]}
      />
      {verification !== "VERIFIED" ? (
        <p role="status" className="rounded-xl border border-amber-dark/50 bg-warn-bg px-4 py-3 text-sm leading-relaxed text-warn-ink">
          <strong className="font-semibold">{verification === "REJECTED" ? "Your account is not approved." : "Your account is waiting for verification."}</strong>{" "}
          {verification === "REJECTED" ? "You cannot post resources. Contact support if you think this is a mistake." : "You can look around now. Posting resources unlocks once the SecondMission team verifies your organisation."}
        </p>
      ) : null}
      <OrganizationTabs newRequests={newRequests} />
      {children}
    </main>
  );
}
