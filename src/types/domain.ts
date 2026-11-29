/** The people SecondMission serves: veterans, their families, employers, skilling providers and veteran-support organisations; admin runs the platform. */
export type DemoRole = "veteran" | "employer" | "family" | "provider" | "organization" | "admin";

/** New employer, provider and organisation accounts start PENDING until an admin verifies them. */
export type Verification = "PENDING" | "VERIFIED" | "REJECTED";

export type ServiceBranch = "ARMY" | "NAVY" | "AIR_FORCE";
/** AGNIVEER is the 4-year short-service entry: those leaving after the term use the same flow with their own NSQF note. */
export type CadreLevel = "OFFICER" | "JCO" | "OR" | "AGNIVEER";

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
  /** National Classification of Occupations (NCO-2015) 4-digit group for this civilian family. Indicative. */
  ncoCode: string;
  ncoTitle: string;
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
  /** True when the employer closed the role: it is hidden from veterans and cannot take new applications. */
  closed: boolean;
  /** True for a role posted by an employer account (not curated demo data). */
  postedByEmployer: boolean;
  /** FULL_TIME, or a 12-week PRE_EXIT_FELLOWSHIP for people who are still serving (about 180 days before leaving). */
  roleTrack: RoleTrack;
  /** Inclusion tracks the employer supports, from the INCLUSION_TAGS list. */
  inclusionTags: string[];
}

export type RoleTrack = "FULL_TIME" | "PRE_EXIT_FELLOWSHIP";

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
  /** Indicative NSQF / IGNOU credit bridge to a degree or diploma, or null when the course has none. */
  creditBridge: string | null;
  /** Official course or portal URL when verified, or null for illustrative entries. */
  sourceUrl?: string | null;
  /** True when a skilling-provider account posted it: not verified by SecondMission, fee status unverified. */
  postedByProvider: boolean;
  closed: boolean;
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
  category: "HOUSING" | "SCHOOLING" | "HEALTHCARE" | "ADMIN" | "FINANCE" | "SPOUSE_CAREER";
  title: string;
  detail: string;
  done: boolean;
}

export type ImpactEventType =
  | "EMPLOYER_CONNECTION"
  | "PATHWAY_STARTED"
  | "INTERVIEW_SCHEDULED"
  | "PLACEMENT_REPORTED"
  | "MENTOR_REQUESTED"
  /** A veteran said they finished a pathway (voluntary). */
  | "TRAINING_COMPLETED"
  /** A veteran voluntarily reported still being in work after 3, 6 or 12 months. */
  | "EMPLOYMENT_RETAINED"
  /** A veteran asked a support organisation for help. */
  | "SUPPORT_REQUESTED"
  /** An anonymous tally of a sensitive term the OPSEC shield caught. The raw text is never stored. */
  | "OPSEC_REDACTED";

export interface ImpactMetrics {
  employerConnections: number;
  pathwaysStarted: number;
  interviewsScheduled: number;
  placementsReported: number;
  mentorRequests: number;
  /** Sensitive terms caught and blocked so far (anonymous count, no text, no veteran). */
  opsecRedactions: number;
}

export interface CatalogSourceBreakdown {
  sourceType: SourceType;
  label: string;
  count: number;
}

export interface CatalogFreshness {
  jobsCount: number;
  coursesCount: number;
  totalListings: number;
  zeroFeeCount: number;
  zeroFeePercent: number;
  latestVerifiedAt: string | null;
  bySource: CatalogSourceBreakdown[];
}

/** An alert shown to a veteran, for example an interview invite from an employer. */
export interface AppNotification {
  id: number;
  kind: "INTERVIEW_INVITE" | "APPLICATION_UPDATE" | "INVITE_RESPONSE" | "SUPPORT_UPDATE";
  title: string;
  body: string;
  /** Where to go to act on it. */
  href: string;
  createdAt: string;
  read: boolean;
}

/** What a veteran wants from a mentor: a general chat, a practice interview, a resume review, or an onboarding buddy. */
export type MentorSessionType = "CAREER_CHAT" | "MOCK_INTERVIEW" | "RESUME_REVIEW" | "ONBOARDING_BUDDY";

export interface MentorRequestSummary {
  mentorId: string;
  sessionType: MentorSessionType;
}

/** How an interview will be held. */
export type InterviewMode = "VIDEO" | "ONSITE" | "PHONE";

export type EnrollmentStatus = "STARTED" | "COMPLETED";

/** A veteran's progress on one pathway. `confirmed` is true once the provider has confirmed the completion. */
export interface Enrollment {
  courseId: string;
  status: EnrollmentStatus;
  confirmed: boolean;
}
