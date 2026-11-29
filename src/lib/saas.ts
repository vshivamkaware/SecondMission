import type { ImpactMetrics } from "../types/domain";

/** Illustrative pricing assumptions for the B2B sustainability model (INR, whole rupees). */
export const EMPLOYER_SUBSCRIPTION_INR_PER_YEAR = 120_000;
export const SPONSORED_PATHWAY_FEE_INR = 4_000;

export interface SaasModel {
  assumptionsNote: string;
  employerSubscriptions: { employers: number; pricePerYearInr: number; totalInr: number };
  sponsoredPathways: { pathways: number; feePerPathwayInr: number; totalInr: number };
  totalAnnualInr: number;
}

export function buildSaasModel(metrics: ImpactMetrics, verifiedEmployers: number): SaasModel {
  const subscriptionTotal = verifiedEmployers * EMPLOYER_SUBSCRIPTION_INR_PER_YEAR;
  const sponsoredTotal = metrics.pathwaysStarted * SPONSORED_PATHWAY_FEE_INR;
  return {
    assumptionsNote:
      "Illustrative assumptions: verified employers pay an annual hiring subscription; training providers and employers sponsor veteran reskilling pathways. Veterans always use the platform free.",
    employerSubscriptions: {
      employers: verifiedEmployers,
      pricePerYearInr: EMPLOYER_SUBSCRIPTION_INR_PER_YEAR,
      totalInr: subscriptionTotal,
    },
    sponsoredPathways: {
      pathways: metrics.pathwaysStarted,
      feePerPathwayInr: SPONSORED_PATHWAY_FEE_INR,
      totalInr: sponsoredTotal,
    },
    totalAnnualInr: subscriptionTotal + sponsoredTotal,
  };
}
