export type DemoRole = "veteran" | "employer" | "family";

export type ServiceBranch = "ARMY" | "NAVY" | "AIR_FORCE";
export type CadreLevel = "OFFICER" | "JCO" | "OR";

export type RoleFamilyId =
  | "LOGISTICS_CONVOY"
  | "COMMS_RADAR"
  | "FLEET_VEHICLE_MAINTENANCE"
  | "AVIATION_MRO"
  | "SECURITY_RISK"
  | "MEDICAL_FIELD_LOGISTICS"
  | "PERSONNEL_TRAINING_ADMIN"
  | "CIVIL_ELECTRICAL_ENGINEERING";

export type CivilianRoleFamilyId =
  | "SUPPLY_CHAIN"
  | "MANUFACTURING_OPS"
  | "CYBERSECURITY"
  | "AVIATION_MAINTENANCE"
  | "FACILITIES_EHS"
  | "PROGRAM_MANAGEMENT"
  | "HR_LEARNING"
  | "HEALTHCARE_OPS";

export type ProfileStatus = "DRAFT" | "PUBLISHED";

export interface OpsecFinding {
  category: "SERVICE_NUMBER" | "UNIT_FORMATION" | "OPERATIONAL_TERM" | "LOCATION" | "PERSONAL_DATA";
  match: string;
  start: number;
  end: number;
}

export interface OpsecScanResult {
  safe: boolean;
  findings: OpsecFinding[];
  redactedText: string;
}

export interface TranslatorInput {
  branch: ServiceBranch;
  cadre: CadreLevel;
  roleFamily: RoleFamilyId;
  yearsOfService: number;
  taskIds: string[];
  accomplishments: string;
}

export interface CivilianRoleMatch {
  familyId: CivilianRoleFamilyId;
  title: string;
  fitPercent: number;
  rationale: string;
}

export interface TranslationResult {
  nsqfEquivalent: string;
  /** Civilian skills recognised in the (redacted) accomplishments text. */
  detectedSkills: string[];
  roleMatches: CivilianRoleMatch[];
  competencies: string[];
  bullets: string[];
  suggestedTitle: string;
  summary: string;
}

export interface VeteranProfile {
  id: string;
  displayName: string;
  branch: ServiceBranch;
  cadre: CadreLevel;
  roleFamily: RoleFamilyId;
  yearsOfService: number;
  taskIds: string[];
  civilianTitle: string;
  summary: string;
  competencies: string[];
  bullets: string[];
  status: ProfileStatus;
  consentGiven: boolean;
  shareFamilyProgress: boolean;
  updatedAt: string;
}

/** Where a listing came from, so demo data is never mistaken for a live feed. */
export type SourceType = "curated_demo" | "dgr_reference" | "partner_feed";

/** Provenance and anti-scam trust metadata shared by jobs and reskilling courses. */
export interface ListingProvenance {
  sourceType: SourceType;
  /** ISO calendar date (YYYY-MM-DD) the listing was last checked. */
  lastVerifiedAt: string;
  /** True when the listing is verified to charge the veteran no recruitment or placement fee. */
  zeroFeeVerified: boolean;
}

export interface Job extends ListingProvenance {
  /** Link to the original listing; null for curated demo data. Set only by the offline sync CLI. */
  sourceUrl: string | null;
  id: string;
  title: string;
  employer: string;
  location: string;
  sector: string;
  familyId: CivilianRoleFamilyId;
  requiredSkills: string[];
  salaryRangeLpa: string;
  verified: boolean;
}

export interface JobMatch {
  job: Job;
  scorePercent: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface ReskillingCourse extends ListingProvenance {
  id: string;
  title: string;
  provider: string;
  durationWeeks: number;
  teachesSkills: string[];
  eligibilityNote: string;
  cadres: CadreLevel[];
}

export interface CourseRecommendation {
  course: ReskillingCourse;
  closesSkills: string[];
  eligibleForCadre: boolean;
}

export interface MentorMatch {
  mentor: Mentor;
  sharedSkills: string[];
  gapSkillsCovered: string[];
  sameBranch: boolean;
  relevanceScore: number;
}

export interface Mentor {
  id: string;
  name: string;
  fromBranch: ServiceBranch;
  fromRole: string;
  toRole: string;
  employer: string;
  skills: string[];
  bio: string;
}

export interface FamilyTask {
  id: string;
  category: "HOUSING" | "SCHOOLING" | "HEALTHCARE" | "ADMIN" | "FINANCE";
  title: string;
  detail: string;
  done: boolean;
}

export type ImpactEventType =
  | "EMPLOYER_CONNECTION"
  | "PATHWAY_STARTED"
  | "INTERVIEW_SCHEDULED"
  | "PLACEMENT_REPORTED"
  | "MENTOR_REQUESTED";

export interface ImpactMetrics {
  employerConnections: number;
  pathwaysStarted: number;
  interviewsScheduled: number;
  placementsReported: number;
  mentorRequests: number;
}
