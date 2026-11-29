import { ok } from "@/lib/http";
import { impactContext, impactMetrics } from "@/lib/repo";
import { buildSaasModel } from "@/lib/saas";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const metrics = impactMetrics();
  const context = impactContext();
  return ok({ metrics, context, saas: buildSaasModel(metrics, context.verifiedEmployers) });
}
