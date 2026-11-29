import { AdminReview } from "@/components/AdminReview";
import { DashboardHeader } from "@/components/DashboardHeader";
import { requirePageUser } from "@/lib/session";
import { listAccountsForReview } from "@/lib/trust";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account review — SecondMission" };

export default async function AdminPage() {
  await requirePageUser("admin");
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Admin · trust and safety"
        title="Account review"
        description="Employers, skilling providers and support organisations can publish to veterans only after you verify them. Veterans can report an account; three separate reports suspend it until you review it."
      />
      <AdminReview initial={listAccountsForReview()} />
    </main>
  );
}
