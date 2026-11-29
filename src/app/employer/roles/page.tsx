import { RolesManager } from "@/components/RolesManager";
import { getCompany, listManagedRoles } from "@/lib/employer";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Roles — SecondMission" };

export default async function RolesPage() {
  const user = await requirePageUser("employer");
  const company = getCompany(user.id);
  if (!company) return <p className="card text-sm text-slate-ink">Your account has no company yet.</p>;
  return <RolesManager initial={listManagedRoles(company)} company={company} />;
}
