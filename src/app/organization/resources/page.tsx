import { ResourcesManager } from "@/components/ResourcesManager";
import { getCompany, listManagedResources } from "@/lib/support";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resources — SecondMission" };

export default async function ResourcesPage() {
  const user = await requirePageUser("organization");
  const org = getCompany(user.id);
  if (!org) return <p className="card text-sm text-slate-ink">Your account has no organisation name yet.</p>;
  return <ResourcesManager initial={listManagedResources(user.id)} organisation={org} />;
}
