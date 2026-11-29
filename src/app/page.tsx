import { redirect } from "next/navigation";
import { PublicLanding } from "@/components/PublicLanding";
import { impactContext, impactMetrics } from "@/lib/repo";
import { getPageUser, roleHome } from "@/lib/session";

export const dynamic = "force-dynamic";

/** The front page. A signed-in account never sees it: it goes straight to that account's own workspace. */
export default async function FrontPage() {
  const user = await getPageUser();
  if (user) redirect(roleHome(user.role));
  const context = impactContext();
  return <PublicLanding impact={{ metrics: impactMetrics(), ...context }} />;
}
