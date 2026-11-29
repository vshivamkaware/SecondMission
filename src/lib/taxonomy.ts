import type {
  InterviewMode,
  MentorSessionType,
  RoleTrack,
  CadreLevel,
  CivilianRoleFamilyId,
  RoleFamilyId,
  ServiceBranch,
} from "../types/domain";

export const BRANCH_LABELS: Record<ServiceBranch, string> = {
  ARMY: "Indian Army",
  NAVY: "Indian Navy",
  AIR_FORCE: "Indian Air Force",
};

export const CADRE_LABELS: Record<CadreLevel, string> = {
  OFFICER: "Officer",
  JCO: "JCO (Junior Commissioned Officer)",
  OR: "OR (Other Ranks & Equivalents)",
  AGNIVEER: "Agniveer (4-year short-service exit)",
};

/** An Agniveer serves a four-year term, so more than this many years is not a valid Agniveer profile. */
export const AGNIVEER_MAX_YEARS = 4;

export const ROLE_FAMILIES: Record<
  RoleFamilyId,
  { label: string; skills: string[] }
> = {
  LOGISTICS_CONVOY: {
    label: "Logistics & Convoy Operations",
    skills: ["Logistics Planning", "Fleet Management", "Inventory Management", "Team Leadership"],
  },
  COMMS_RADAR: {
    label: "Communications & Radar Systems",
    skills: ["Communications Systems", "Electronics Troubleshooting", "Network Security", "Preventive Maintenance"],
  },
  FLEET_VEHICLE_MAINTENANCE: {
    label: "Fleet & Vehicle Maintenance",
    skills: ["Fleet Management", "Preventive Maintenance", "Quality Assurance", "Team Leadership"],
  },
  AVIATION_MRO: {
    label: "Aviation MRO & Avionics",
    skills: ["Avionics Maintenance", "Quality Assurance", "Safety Compliance", "Preventive Maintenance"],
  },
  SECURITY_RISK: {
    label: "Security & Risk Management",
    skills: ["Risk Assessment", "Incident Response", "Safety Compliance", "Team Leadership"],
  },
  MEDICAL_FIELD_LOGISTICS: {
    label: "Medical & Field Logistics",
    skills: ["Healthcare Administration", "Inventory Management", "Emergency Response", "Logistics Planning"],
  },
  PERSONNEL_TRAINING_ADMIN: {
    label: "Personnel & Training Administration",
    skills: ["HR Administration", "Training & Development", "Documentation & Compliance", "Data Analysis"],
  },
  CIVIL_ELECTRICAL_ENGINEERING: {
    label: "Civil/Electrical Engineering Ops",
    skills: ["Electrical Systems", "Civil Works Supervision", "Safety Compliance", "Project Management"],
  },
};

/** Civilian competency every role family earns even before tasks are ticked. */
export const ROLE_DEFAULT_COMPETENCY: Record<RoleFamilyId, string> = {
  LOGISTICS_CONVOY: "Supply Chain Optimization",
  COMMS_RADAR: "Systems Reliability Operations",
  FLEET_VEHICLE_MAINTENANCE: "Preventive Maintenance Planning",
  AVIATION_MRO: "Airworthiness & Quality Assurance",
  SECURITY_RISK: "Incident & Risk Governance",
  MEDICAL_FIELD_LOGISTICS: "Healthcare Operations Coordination",
  PERSONNEL_TRAINING_ADMIN: "HR Operations & Records Governance",
  CIVIL_ELECTRICAL_ENGINEERING: "Engineering Works Supervision",
};

/** The civilian family each military role family most naturally leads into. */
export const ROLE_HOME_FAMILY: Record<RoleFamilyId, CivilianRoleFamilyId> = {
  LOGISTICS_CONVOY: "SUPPLY_CHAIN",
  COMMS_RADAR: "CYBERSECURITY",
  FLEET_VEHICLE_MAINTENANCE: "MANUFACTURING_OPS",
  AVIATION_MRO: "AVIATION_MAINTENANCE",
  SECURITY_RISK: "CYBERSECURITY",
  MEDICAL_FIELD_LOGISTICS: "HEALTHCARE_OPS",
  PERSONNEL_TRAINING_ADMIN: "HR_LEARNING",
  CIVIL_ELECTRICAL_ENGINEERING: "FACILITIES_EHS",
};

/**
 * The civilian family each skill group most naturally belongs to. Used only to classify imported jobs whose
 * skills do not overlap a family's core list (for example quality or business-continuity roles).
 */
export const GROUP_HOME_FAMILY: Record<string, CivilianRoleFamilyId> = {
  "supply-logistics": "SUPPLY_CHAIN",
  "operations-maintenance": "MANUFACTURING_OPS",
  "engineering-technical": "FACILITIES_EHS",
  "quality-safety": "MANUFACTURING_OPS",
  "security-risk": "CYBERSECURITY",
  "information-systems": "SUPPLY_CHAIN",
  "management-leadership": "PROGRAM_MANAGEMENT",
  "people-learning": "HR_LEARNING",
  healthcare: "HEALTHCARE_OPS",
};

/** Indicative National Skills Qualifications Framework alignment by cadre. */
export const NSQF_BY_CADRE: Record<CadreLevel, string> = {
  OFFICER: "NSQF Level 7–8 (managerial / strategic)",
  JCO: "NSQF Level 5–6 (supervisory / senior technician)",
  OR: "NSQF Level 4–5 (skilled technician)",
  AGNIVEER: "NSQF Level 4–5 (skilled technician); Agniveer Skill Certificate with credit towards a degree or diploma",
};

export interface TaskDef {
  id: string;
  label: string;
  skills: string[];
  competency: string;
  bullet: string;
}

/** Non-sensitive leadership / technical tasks a veteran can tick. */
export const TASKS: TaskDef[] = [
  { id: "t-convoy", label: "Planned vehicle movements and transport schedules", skills: ["Logistics Planning", "Fleet Management"], competency: "Supply Chain Optimization", bullet: "Planned and scheduled multi-vehicle freight movements across long routes, keeping deliveries on time" },
  { id: "t-inventory", label: "Managed stores, spares and inventory accountability", skills: ["Inventory Management", "Documentation & Compliance"], competency: "Inventory Control & Accountability", bullet: "Maintained accurate stock records for high-value stores, with zero unexplained losses at audit" },
  { id: "t-maint", label: "Supervised preventive maintenance of equipment", skills: ["Preventive Maintenance", "Fleet Management", "Quality Assurance"], competency: "Preventive Maintenance Planning", bullet: "Ran scheduled preventive maintenance programmes that kept critical equipment available and reduced breakdowns" },
  { id: "t-comms", label: "Operated and maintained communication and radar systems", skills: ["Communications Systems", "Electronics Troubleshooting"], competency: "Systems Reliability Operations", bullet: "Operated and maintained communication systems with high uptime, diagnosing electronic faults to component level" },
  { id: "t-infosec", label: "Handled secure communication and information procedures", skills: ["Network Security", "Documentation & Compliance"], competency: "Information Security Governance", bullet: "Enforced information-handling and access-control procedures across a team, preventing data-handling lapses" },
  { id: "t-avionics", label: "Performed aircraft and avionics inspections and servicing", skills: ["Avionics Maintenance", "Quality Assurance", "Safety Compliance"], competency: "Airworthiness & Quality Assurance", bullet: "Carried out documented inspections and servicing of aircraft systems to strict airworthiness standards" },
  { id: "t-risk", label: "Led safety, security and risk assessments", skills: ["Risk Assessment", "Safety Compliance", "Incident Response"], competency: "Incident & Risk Governance", bullet: "Led structured risk assessments and corrective actions that lowered safety incidents" },
  { id: "t-emergency", label: "Coordinated emergency and disaster-relief response", skills: ["Emergency Response", "Incident Response", "Team Leadership"], competency: "Crisis & Emergency Management", bullet: "Coordinated multi-team emergency response drills and live relief efforts under time pressure" },
  { id: "t-lead", label: "Led and mentored a team of technicians or staff", skills: ["Team Leadership", "Training & Development"], competency: "Cross-Functional Team Leadership", bullet: "Led and mentored a team, setting clear daily priorities and developing junior members into supervisors" },
  { id: "t-train", label: "Designed and delivered training programmes", skills: ["Training & Development", "Documentation & Compliance"], competency: "Learning & Capability Development", bullet: "Designed and delivered structured training that raised certification pass rates across the team" },
  { id: "t-budget", label: "Prepared budgets and managed procurement", skills: ["Budgeting", "Procurement", "Vendor Management"], competency: "Procurement & Budget Stewardship", bullet: "Prepared annual budgets and managed vendor procurement within approved cost limits" },
  { id: "t-project", label: "Planned and delivered multi-stage projects", skills: ["Project Management", "Risk Assessment"], competency: "Program Delivery Management", bullet: "Planned and delivered multi-stage projects on schedule, managing dependencies and risks across teams" },
  { id: "t-electrical", label: "Maintained power, electrical and utility infrastructure", skills: ["Electrical Systems", "Preventive Maintenance", "Safety Compliance"], competency: "Facilities & Utilities Reliability", bullet: "Maintained electrical and utility infrastructure for a large site, with safe, uninterrupted supply" },
  { id: "t-civil", label: "Supervised construction, repair and engineering works", skills: ["Civil Works Supervision", "Project Management", "Safety Compliance"], competency: "Engineering Works Supervision", bullet: "Supervised repair and construction works to specification, on budget and with safety checks at each stage" },
  { id: "t-medical", label: "Coordinated medical supplies and care logistics", skills: ["Healthcare Administration", "Inventory Management", "Emergency Response"], competency: "Healthcare Operations Coordination", bullet: "Coordinated medical supply chains and patient-support logistics, keeping critical items always in stock" },
  { id: "t-records", label: "Maintained personnel records, rosters and administration", skills: ["HR Administration", "Documentation & Compliance", "Data Analysis"], competency: "HR Operations & Records Governance", bullet: "Maintained accurate personnel records and duty rosters for a large team, meeting every reporting deadline" },
  { id: "t-lean", label: "Improved workflows and reduced turnaround time", skills: ["Lean Process Improvement", "Data Analysis"], competency: "Continuous Improvement", bullet: "Redesigned routine workflows and tracked turnaround times, cutting delays and rework" },
  { id: "t-warehouse", label: "Ran depot, warehouse or ration-store operations", skills: ["Warehouse Operations", "Inventory Management"], competency: "Warehouse & Depot Operations", bullet: "Ran receipt, storage and issue operations for a busy depot, keeping stock accurate and orders moving" },
  { id: "t-forecast", label: "Forecast demand and planned stock levels", skills: ["Demand Forecasting", "Data Analysis"], competency: "Demand & Stock Planning", bullet: "Forecast demand from past usage and planned stock levels, avoiding shortages without over-stocking" },
  { id: "t-quality", label: "Audited work against quality standards and found root causes", skills: ["Quality Management Systems", "Root Cause Analysis", "Compliance Auditing"], competency: "Quality Management & Audit", bullet: "Audited work against documented quality standards and traced recurring faults to their root causes" },
  { id: "t-continuity", label: "Planned for contingencies and continuity of operations", skills: ["Business Continuity Planning", "Risk Assessment"], competency: "Business Continuity Planning", bullet: "Built and rehearsed contingency plans so critical services kept running through disruption" },
  { id: "t-access", label: "Controlled access and monitored security systems", skills: ["Access Control", "Security Operations Monitoring"], competency: "Security Operations & Access Control", bullet: "Controlled site access and monitored security systems around the clock, escalating alerts promptly" },
  { id: "t-contract", label: "Managed contracts, suppliers and stakeholder coordination", skills: ["Contract Management", "Stakeholder Management", "Vendor Management"], competency: "Contract & Stakeholder Management", bullet: "Managed supplier contracts and coordinated stakeholders to deliver on agreed terms and timelines" },
];

export interface CivilianFamilyDef {
  title: string;
  skills: string[];
  /**
   * Nearest National Classification of Occupations (NCO-2015) 4-digit group. NCO-2015 follows ISCO-08 at this level.
   * Indicative only: confirm the exact 6-digit occupation on the NCO portal before using it on an official form.
   */
  nco: { code: string; title: string };
}

export const CIVILIAN_FAMILIES: Record<CivilianRoleFamilyId, CivilianFamilyDef> = {
  SUPPLY_CHAIN: { nco: { code: "1324", title: "Supply, Distribution and Related Managers" }, title: "Supply Chain & Logistics", skills: ["Logistics Planning", "Inventory Management", "Fleet Management", "Procurement", "Vendor Management", "Data Analysis"] },
  MANUFACTURING_OPS: { nco: { code: "1321", title: "Manufacturing Managers" }, title: "Manufacturing & Plant Operations", skills: ["Preventive Maintenance", "Quality Assurance", "Lean Process Improvement", "Team Leadership", "Safety Compliance"] },
  CYBERSECURITY: { nco: { code: "2529", title: "Database and Network Professionals n.e.c. (ICT security)" }, title: "Cybersecurity & Information Risk", skills: ["Network Security", "Risk Assessment", "Incident Response", "Documentation & Compliance", "Communications Systems"] },
  AVIATION_MAINTENANCE: { nco: { code: "7232", title: "Aircraft Engine Mechanics and Repairers" }, title: "Aviation Maintenance (MRO)", skills: ["Avionics Maintenance", "Quality Assurance", "Safety Compliance", "Preventive Maintenance", "Documentation & Compliance"] },
  FACILITIES_EHS: { nco: { code: "2263", title: "Environmental and Occupational Health and Hygiene Professionals" }, title: "Facilities & EHS", skills: ["Safety Compliance", "Electrical Systems", "Preventive Maintenance", "Risk Assessment", "Emergency Response", "Civil Works Supervision"] },
  PROGRAM_MANAGEMENT: { nco: { code: "1219", title: "Business Services and Administration Managers n.e.c." }, title: "Program & Project Management", skills: ["Project Management", "Budgeting", "Team Leadership", "Risk Assessment", "Vendor Management"] },
  HR_LEARNING: { nco: { code: "1212", title: "Human Resource Managers" }, title: "HR & Learning Development", skills: ["HR Administration", "Training & Development", "Documentation & Compliance", "Data Analysis", "Team Leadership"] },
  HEALTHCARE_OPS: { nco: { code: "1342", title: "Health Services Managers" }, title: "Healthcare Operations", skills: ["Healthcare Administration", "Inventory Management", "Emergency Response", "Documentation & Compliance", "Procurement"] },
};

/** Role tracks: a normal job, or a 12-week fellowship a serving person can start about 180 days before leaving. */
export const ROLE_TRACKS: readonly RoleTrack[] = ["FULL_TIME", "PRE_EXIT_FELLOWSHIP"];

export const ROLE_TRACK_LABEL: Record<RoleTrack, string> = {
  FULL_TIME: "Full-time",
  PRE_EXIT_FELLOWSHIP: "Pre-exit fellowship (T-180 days)",
};

/** Inclusion and track tags an employer can attach to a role. */
export const INCLUSION_TAGS = ["Women Veterans", "PwD-Inclusive", "GCC / Tech Fast-Track", "Agniveer-Friendly"] as const;

export const SESSION_TYPES: readonly MentorSessionType[] = ["CAREER_CHAT", "MOCK_INTERVIEW", "RESUME_REVIEW", "ONBOARDING_BUDDY"];

export const SESSION_TYPE_LABEL: Record<MentorSessionType, string> = {
  CAREER_CHAT: "Career chat",
  MOCK_INTERVIEW: "Mock interview",
  RESUME_REVIEW: "Resume review",
  ONBOARDING_BUDDY: "Onboarding buddy",
};

export const SESSION_TYPE_HELP: Record<MentorSessionType, string> = {
  CAREER_CHAT: "A short conversation about how the mentor moved into a civilian career.",
  MOCK_INTERVIEW: "A practice interview with feedback, for a role you are aiming at.",
  RESUME_REVIEW: "The mentor reads your civilian resume and suggests improvements.",
  ONBOARDING_BUDDY: "A friendly guide for your first weeks in a new civilian job.",
};

export const INTERVIEW_MODES: readonly InterviewMode[] = ["VIDEO", "ONSITE", "PHONE"];

export const INTERVIEW_MODE_LABEL: Record<InterviewMode, string> = {
  VIDEO: "Video call",
  ONSITE: "On-site",
  PHONE: "Phone call",
};

/** One line the veteran and employer both see: mode and proposed window, whichever were given. */
export function describeInterview(mode: InterviewMode | null | undefined, window: string | null | undefined): string | null {
  const parts = [mode ? INTERVIEW_MODE_LABEL[mode] : null, window ? `proposed window ${window}` : null].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}
