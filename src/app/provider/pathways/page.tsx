import { PathwaysManager } from "@/components/PathwaysManager";
import { getCompany, listManagedPathways } from "@/lib/provider";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pathways — SecondMission" };

export default async function PathwaysPage() {
  const user = await requirePageUser("provider");
  const org = getCompany(user.id);
  if (!org) return <p className="card text-sm text-slate-ink">Your account has no organisation name yet.</p>;
  return <PathwaysManager initial={listManagedPathways(user.id)} organisation={org} />;
}
