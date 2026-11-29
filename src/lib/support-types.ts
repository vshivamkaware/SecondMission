/** Support-network vocabulary, shared by the server and the browser. Pure data. */

export const SUPPORT_CATEGORIES = ["COUNSELLING", "LEGAL_AID", "WELFARE", "HOUSING", "HEALTH", "EMPLOYMENT_SUPPORT", "EDUCATION"] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_CATEGORY_LABEL: Record<SupportCategory, string> = {
  COUNSELLING: "Counselling & wellbeing",
  LEGAL_AID: "Legal aid, pension & records",
  WELFARE: "Welfare & resettlement",
  HOUSING: "Housing & relocation",
  HEALTH: "Health & ECHS",
  EMPLOYMENT_SUPPORT: "Career coaching",
  EDUCATION: "Education & children",
};

export interface SupportResource {
  id: string;
  title: string;
  organisation: string;
  category: SupportCategory;
  city: string;
  description: string;
  closed: boolean;
  /** True for a resource an organisation account posted itself (unverified); false for curated illustrative data. */
  postedByOrganisation: boolean;
  createdAt: string;
}

export type SupportRequestStatus = "NEW" | "ACKNOWLEDGED";

export interface SupportRequestSummary {
  resourceId: string;
  status: SupportRequestStatus;
}
