import { DashboardHeader } from "@/components/DashboardHeader";
import { EmployerTabs } from "@/components/EmployerTabs";
import { getCompany, listApplicants } from "@/lib/employer";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Frame for every employer page: the company header and section tabs. Only employer accounts get in. */
export default async function EmployerLayout({ children }: LayoutProps<"/employer">) {
  const user = await requirePageUser("employer");
  const company = getCompany(user.id);
  const newApplications = company ? listApplicants(company).filter((a) => a.status === "SUBMITTED").length : 0;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        kicker="Employer workspace · private to your company"
        title={company ?? `Welcome, ${user.name}`}
        description={
          company
            ? `Signed in as ${user.name}. You see applications to ${company} roles and veterans who published their profile with consent. Nothing else.`
            : "Your account has no company yet. Register again with your company name to manage roles."
        }
        actions={[{ href: "/safeguards", label: "What you can see" }]}
      />
      <EmployerTabs newApplications={newApplications} />
      {children}
    </main>
  );
}
