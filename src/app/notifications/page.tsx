import { DashboardHeader } from "@/components/DashboardHeader";
import { NotificationsList } from "@/components/NotificationsList";
import { requireVeteranPage } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications — SecondMission" };

export default async function NotificationsPage() {
  await requireVeteranPage();
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Private to you"
        title="Notifications"
        description="Interview invites from verified employers appear here as soon as they are sent. Only you can see them."
        actions={[{ href: "/jobs", label: "See matching jobs" }]}
      />
      <NotificationsList />
    </main>
  );
}
