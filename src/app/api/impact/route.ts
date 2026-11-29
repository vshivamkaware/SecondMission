import { authorize, ok } from "@/lib/http";
import { catalogFreshness, impactContext, impactMetrics, opsecRedactionsByCategory } from "@/lib/repo";
import { buildSaasModel } from "@/lib/saas";

export const dynamic = "force-dynamic";

/** Aggregate, anonymous counts; any signed-in account may read them. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorize(request, ["veteran", "employer", "family"]);
  if (actor instanceof Response) return actor;
  const metrics = impactMetrics();
  const context = impactContext();
  return ok({
    metrics,
    context,
    saas: buildSaasModel(metrics, context.verifiedEmployers),
    opsecByCategory: opsecRedactionsByCategory(),
    catalog: catalogFreshness(),
  });
}
