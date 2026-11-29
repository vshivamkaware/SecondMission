import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export const DEMO_VETERAN_ID = "vet-demo";

const NOW = "2026-11-01T09:00:00.000Z";
const j = (v: unknown): string => JSON.stringify(v);

interface SeedProfile {
  id: string;
  displayName: string;
  branch: string;
  cadre: string;
  roleFamily: string;
  years: number;
  taskIds: string[];
  title: string;
  summary: string;
  competencies: string[];
  bullets: string[];
  published: boolean;
}

const PROFILES: SeedProfile[] = [
  {
    id: DEMO_VETERAN_ID,
    displayName: "Rajesh N.",
    branch: "ARMY",
    cadre: "JCO",
    roleFamily: "LOGISTICS_CONVOY",
    years: 17,
    taskIds: ["t-convoy", "t-inventory", "t-lead", "t-train"],
    title: "Supply Chain & Fleet Operations Lead",
    summary:
      "Logistics professional with 17 years of experience planning transport, controlling inventory and leading teams under tight deadlines.",
    competencies: ["Supply Chain Optimization", "Inventory Control & Accountability", "Cross-Functional Team Leadership", "Learning & Capability Development"],
    bullets: [
      "Planned and scheduled multi-vehicle freight movements across long routes, keeping deliveries on time",
      "Maintained accurate stock records for high-value stores, with zero unexplained losses at audit",
      "Led and mentored a team, setting clear daily priorities and developing junior members into supervisors",
    ],
    published: false,
  },
  {
    id: "vet-peer-1",
    displayName: "Imran S.",
    branch: "NAVY",
    cadre: "OR",
    roleFamily: "FLEET_VEHICLE_MAINTENANCE",
    years: 15,
    taskIds: ["t-maint", "t-electrical", "t-lead"],
    title: "Plant Maintenance Supervisor",
    summary: "Marine engineering technician with 15 years of experience in preventive maintenance and reliability.",
    competencies: ["Preventive Maintenance Planning", "Facilities & Utilities Reliability", "Cross-Functional Team Leadership"],
    bullets: [
      "Ran scheduled preventive maintenance programmes that kept critical equipment available and reduced breakdowns",
      "Maintained electrical and utility infrastructure for a large site, with safe, uninterrupted supply",
    ],
    published: true,
  },
  {
    id: "vet-peer-2",
    displayName: "Gurpreet K.",
    branch: "AIR_FORCE",
    cadre: "JCO",
    roleFamily: "AVIATION_MRO",
    years: 20,
    taskIds: ["t-avionics", "t-risk", "t-train"],
    title: "Aircraft Maintenance Quality Lead",
    summary: "Avionics specialist with 20 years of experience in documented inspection and quality assurance.",
    competencies: ["Airworthiness & Quality Assurance", "Incident & Risk Governance", "Learning & Capability Development"],
    bullets: [
      "Carried out documented inspections and servicing of aircraft systems to strict airworthiness standards",
      "Led structured risk assessments and corrective actions that lowered safety incidents",
    ],
    published: true,
  },
  {
    id: "vet-peer-3",
    displayName: "Meera P.",
    branch: "ARMY",
    cadre: "OFFICER",
    roleFamily: "COMMS_RADAR",
    years: 12,
    taskIds: ["t-comms", "t-infosec", "t-project"],
    title: "Information Security & Systems Manager",
    summary: "Communications officer with 12 years of experience in secure systems and program delivery.",
    competencies: ["Information Security Governance", "Systems Reliability Operations", "Program Delivery Management"],
    bullets: [
      "Enforced information-handling and access-control procedures across a team, preventing data-handling lapses",
      "Planned and delivered multi-stage projects on schedule, managing dependencies and risks across teams",
    ],
    published: true,
  },
  {
    id: "vet-peer-agni",
    displayName: "Karan T.",
    branch: "ARMY",
    cadre: "AGNIVEER",
    roleFamily: "FLEET_VEHICLE_MAINTENANCE",
    years: 4,
    taskIds: ["t-maint", "t-convoy", "t-train"],
    title: "Fleet Maintenance Associate",
    summary: "Four-year Agniveer with hands-on vehicle maintenance, convoy scheduling and peer-training experience.",
    competencies: ["Preventive Maintenance Planning", "Systems Reliability Operations", "Learning & Capability Development"],
    bullets: [
      "Kept a fleet of transport vehicles serviceable through planned preventive maintenance",
      "Planned and scheduled vehicle movements, keeping deliveries on time",
      "Trained new team members on safe maintenance routines",
    ],
    published: true,
  },
];

interface SeedProvenance {
  sourceType: "curated_demo" | "dgr_reference" | "partner_feed";
  lastVerifiedAt: string;
  /** 1 = verified to charge the veteran no recruitment or placement fee. */
  zeroFeeVerified: 0 | 1;
}

/** Every seeded job is hand-curated demo data, not a live employer feed. */
const JOB_PROVENANCE: SeedProvenance = { sourceType: "curated_demo", lastVerifiedAt: "2026-11-20", zeroFeeVerified: 1 };

const DEFAULT_COURSE_PROVENANCE: SeedProvenance = { sourceType: "curated_demo", lastVerifiedAt: "2026-11-18", zeroFeeVerified: 1 };

/** Courses modelled on the DGR resettlement catalogue are marked as references, not live listings. */
const COURSE_PROVENANCE: Record<string, SeedProvenance> = {
  "course-dgr-scm": { sourceType: "dgr_reference", lastVerifiedAt: "2026-11-15", zeroFeeVerified: 1 },
  "course-healthadmin": { sourceType: "dgr_reference", lastVerifiedAt: "2026-11-15", zeroFeeVerified: 1 },
  "course-lss": { sourceType: "dgr_reference", lastVerifiedAt: "2026-11-15", zeroFeeVerified: 1 },
};

const JOBS = [
  ["job-flipkart-scm", "Supply Chain Operations Lead", "Flipkart", "Bengaluru", "E-commerce", "SUPPLY_CHAIN", ["Logistics Planning", "Inventory Management", "Team Leadership", "Data Analysis", "Vendor Management"], "14–20"],
  ["job-mahindra-fleet", "Fleet Operations Manager", "Mahindra Logistics", "Pune", "Logistics", "SUPPLY_CHAIN", ["Fleet Management", "Logistics Planning", "Team Leadership", "Preventive Maintenance", "Data Analysis"], "12–18"],
  ["job-lt-reliability", "Plant Reliability Engineer", "Larsen & Toubro", "Vadodara", "Manufacturing", "MANUFACTURING_OPS", ["Preventive Maintenance", "Quality Assurance", "Lean Process Improvement", "Electrical Systems", "Team Leadership"], "10–16"],
  ["job-tatamotors-qa", "Quality Assurance Supervisor", "Tata Motors", "Pune", "Automotive", "MANUFACTURING_OPS", ["Quality Assurance", "Lean Process Improvement", "Safety Compliance", "Team Leadership", "Documentation & Compliance"], "9–14"],
  ["job-tcs-soc", "Security Operations Analyst", "Tata Consultancy Services", "Hyderabad", "IT Services", "CYBERSECURITY", ["Network Security", "Incident Response", "Risk Assessment", "Communications Systems", "Documentation & Compliance"], "10–17"],
  ["job-hdfc-grc", "Governance, Risk & Compliance Analyst", "HDFC Bank", "Mumbai", "Banking", "CYBERSECURITY", ["Risk Assessment", "Documentation & Compliance", "Incident Response", "Data Analysis", "Network Security"], "11–18"],
  ["job-aiesl-ame", "Aircraft Maintenance Engineer (B1)", "Air India Engineering Services", "Mumbai", "Aviation", "AVIATION_MAINTENANCE", ["Avionics Maintenance", "Quality Assurance", "Safety Compliance", "Documentation & Compliance", "Preventive Maintenance"], "12–20"],
  ["job-tasl-avionics", "Avionics Technician", "Tata Advanced Systems", "Hyderabad", "Aerospace", "AVIATION_MAINTENANCE", ["Avionics Maintenance", "Electronics Troubleshooting", "Quality Assurance", "Preventive Maintenance", "Communications Systems"], "8–13"],
  ["job-jsw-ehs", "EHS Manager", "JSW Steel", "Vijayanagar", "Steel & Mining", "FACILITIES_EHS", ["Safety Compliance", "Risk Assessment", "Emergency Response", "Documentation & Compliance", "Team Leadership"], "12–19"],
  ["job-cbre-fm", "Facilities Manager", "CBRE India", "Gurugram", "Real Estate Services", "FACILITIES_EHS", ["Electrical Systems", "Preventive Maintenance", "Vendor Management", "Civil Works Supervision", "Budgeting"], "9–15"],
  ["job-tataprojects-pm", "Program Manager, Infrastructure", "Tata Projects", "Hyderabad", "Infrastructure", "PROGRAM_MANAGEMENT", ["Project Management", "Budgeting", "Risk Assessment", "Team Leadership", "Vendor Management"], "16–24"],
  ["job-infosys-ld", "Learning & Development Manager", "Infosys", "Bengaluru", "IT Services", "HR_LEARNING", ["Training & Development", "HR Administration", "Data Analysis", "Documentation & Compliance", "Team Leadership"], "12–18"],
  ["job-apollo-ops", "Hospital Operations Manager", "Apollo Hospitals", "Chennai", "Healthcare", "HEALTHCARE_OPS", ["Healthcare Administration", "Inventory Management", "Emergency Response", "Documentation & Compliance", "Procurement"], "10–16"],
  ["job-bluedart-wh", "Warehouse Operations Manager", "Blue Dart", "Bhiwandi", "Logistics", "SUPPLY_CHAIN", ["Warehouse Operations", "Inventory Management", "ERP Systems", "Team Leadership", "Safety Compliance"], "10–15"],
  ["job-delhivery-planning", "Demand & Network Planning Analyst", "Delhivery", "Gurugram", "Logistics", "SUPPLY_CHAIN", ["Demand Forecasting", "Route Optimization", "Data Analysis", "Logistics Planning", "ERP Systems"], "9–14"],
  ["job-itc-qms", "Quality Systems Manager", "ITC", "Bengaluru", "FMCG Manufacturing", "MANUFACTURING_OPS", ["Quality Management Systems", "Root Cause Analysis", "Compliance Auditing", "Lean Process Improvement", "Team Leadership"], "12–18"],
  ["job-wipro-bcp", "Business Continuity & Security Operations Lead", "Wipro", "Pune", "IT Services", "CYBERSECURITY", ["Business Continuity Planning", "Security Operations Monitoring", "Access Control", "Risk Assessment", "Incident Response"], "13–20"],
  ["job-tatalogistics-transport", "Regional Transport Manager", "Tata Logistics", "Nagpur", "Logistics", "SUPPLY_CHAIN", ["Fleet Management", "Logistics Planning", "Team Leadership", "Route Optimization", "Documentation & Compliance"], "11–17"],
  ["job-tatalogistics-wh", "Warehouse & Inventory Lead", "Tata Logistics", "Bhiwandi", "Logistics", "SUPPLY_CHAIN", ["Warehouse Operations", "Inventory Management", "ERP Systems", "Team Leadership", "Safety Compliance"], "9–14"],
  ["job-tatalogistics-safety", "Fleet Safety & Compliance Officer", "Tata Logistics", "Pune", "Logistics", "FACILITIES_EHS", ["Safety Compliance", "Fleet Management", "Risk Assessment", "Documentation & Compliance", "Training & Development"], "8–13"],
  ["job-delhivery-fellowship-network", "Pre-Exit Fellowship: Network Planning (12 weeks)", "Delhivery", "Gurugram", "Logistics", "SUPPLY_CHAIN", ["Route Optimization", "Demand Forecasting", "Data Analysis", "Logistics Planning"], "3–5"],
  ["job-infosys-fellowship-secops", "Pre-Exit Fellowship: Security Operations (12 weeks)", "Infosys", "Bengaluru", "IT Services", "CYBERSECURITY", ["Network Security", "Incident Response", "Risk Assessment", "Security Operations Monitoring"], "4–6"],
  ["job-mahindra-fellowship-fleet", "Pre-Exit Fellowship: Fleet Operations (12 weeks)", "Mahindra Logistics", "Pune", "Logistics", "SUPPLY_CHAIN", ["Fleet Management", "Logistics Planning", "Preventive Maintenance", "Data Analysis"], "3–5"],
  ["job-lt-contracts", "Contracts & Vendor Manager", "Larsen & Toubro", "Mumbai", "Infrastructure", "PROGRAM_MANAGEMENT", ["Contract Management", "Stakeholder Management", "Vendor Management", "Budgeting", "Risk Assessment"], "15–22"],
] as const;

/** 12-week pre-exit fellowships: a serving person can start about 180 days (T-180) before leaving. */
const FELLOWSHIP_IDS: ReadonlySet<string> = new Set(["job-delhivery-fellowship-network", "job-infosys-fellowship-secops", "job-mahindra-fellowship-fleet"]);

/** Inclusion and track tags on curated demo roles. */
const JOB_TAGS: Record<string, readonly string[]> = {
  "job-infosys-ld": ["Women Veterans"],
  "job-hdfc-grc": ["Women Veterans"],
  "job-apollo-ops": ["Women Veterans", "PwD-Inclusive"],
  "job-tcs-soc": ["PwD-Inclusive", "GCC / Tech Fast-Track"],
  "job-cbre-fm": ["PwD-Inclusive"],
  "job-wipro-bcp": ["GCC / Tech Fast-Track"],
  "job-infosys-fellowship-secops": ["GCC / Tech Fast-Track"],
  "job-mahindra-fellowship-fleet": ["Agniveer-Friendly"],
  "job-delhivery-fellowship-network": ["Agniveer-Friendly", "Women Veterans"],
  "job-bluedart-wh": ["Agniveer-Friendly"],
  "job-tatalogistics-wh": ["Agniveer-Friendly"],
};

/** Ids of the curated demo jobs; the offline sync CLI will not overwrite them unless explicitly told to. */
export const SEED_JOB_IDS: ReadonlySet<string> = new Set(JOBS.map((job) => job[0]));

/**
 * Courses that carry an indicative NSQF / IGNOU credit bridge for the 4-year Agniveer exit. The wording is deliberately
 * hedged: credit rules are set by IGNOU and the Services, so every entry tells the veteran to confirm current terms.
 */
const CREDIT_BRIDGE_TEXT =
  "Indicative NSQF / IGNOU bridge: this pathway can count towards an NSQF Level 5 qualification and towards a diploma or the first year of a degree, with up to 50% credit for Agniveer Skill Certificate holders. Confirm current credit terms with IGNOU and your Agniveer or resettlement cell.";
const CREDIT_BRIDGE_COURSES: ReadonlySet<string> = new Set([
  "course-dgr-scm",
  "course-erp",
  "course-hr",
  "course-facilities",
  "course-healthadmin",
  "course-lss",
  "course-iso45001",
]);

/** Illustrative support resources (curated demo data, not real offices). No phone numbers or emails by design. */
const SUPPORT_RESOURCES = [
  ["support-welfare-trust-counselling", "Ex-Servicemen Welfare Trust (demo)", "Transition counselling circle", "COUNSELLING", "Delhi", "Small peer groups and a trained counsellor for veterans and families adjusting to civilian life. Ask for a place through SecondMission."],
  ["support-welfare-trust-pension", "Ex-Servicemen Welfare Trust (demo)", "Pension and records help desk", "LEGAL_AID", "Delhi", "Help with pension paperwork, service records and entitlements, explained in plain language. Bring questions, not documents, to your first message."],
  ["support-zsb-resettlement", "Zila Sainik Board (illustrative)", "Resettlement guidance desk", "WELFARE", "District offices", "Guidance on resettlement schemes, welfare benefits and local programmes for ex-servicemen and dependants. Availability varies by district."],
  ["support-echs-enrolment", "ECHS Polyclinic desk (illustrative)", "ECHS enrolment assistance", "HEALTH", "Station polyclinics", "Step-by-step help enrolling the veteran and dependants in ECHS and understanding what is covered. Confirm current rules with the polyclinic."],
  ["support-housing-cooperative", "Veterans Housing Cooperative (illustrative)", "Relocation and housing guidance", "HOUSING", "Pune", "Neutral advice on renting versus buying, relocating a family and avoiding housing scams in a new city."],
  ["support-wives-association-school", "Wives Welfare Association (illustrative)", "Children's school transfer support", "EDUCATION", "Service stations", "Guidance on transfer certificates, admission timelines and settling children into a new school when a family relocates."],
  ["support-career-coaching-circle", "Ex-Servicemen Welfare Trust (demo)", "Interview coaching circle", "EMPLOYMENT_SUPPORT", "Online", "Volunteer coaches run mock interviews and resume reviews for veterans. No fee, ever."],
] as const;

const DEMO_PROVIDER_COURSES = ["course-erp", "course-iso9001"] as const;

const COURSES = [
  ["course-dgr-scm", "Logistics, Fleet & Supply Chain Management (DGR Resettlement)", "DGR-empanelled training partner", 12, ["Procurement", "Vendor Management", "Inventory Management", "Fleet Management", "Data Analysis"], "Resettlement courses are typically subsidised for JCO/OR; Officers usually self-fund. Confirm current terms with DGR / Zila Sainik Board.", ["JCO", "OR", "OFFICER"]],
  ["course-pmp", "PMP Certification Prep", "PMI Authorized Training Partner", 6, ["Project Management", "Budgeting", "Risk Assessment", "Vendor Management"], "Officer and senior JCO pathway; 35 contact hours satisfy the PMP prerequisite. Self-funded, partly DGR-assisted.", ["OFFICER", "JCO"]],
  ["course-lss", "Lean Six Sigma Green Belt", "Quality Council of India partner", 8, ["Lean Process Improvement", "Quality Assurance", "Data Analysis"], "Open to all cadres; DGR-empanelled batches are available for JCO/OR.", ["OFFICER", "JCO", "OR"]],
  ["course-sec", "CompTIA Security+ with AWS Cloud Foundations", "Industry training partner", 10, ["Network Security", "Risk Assessment", "Incident Response", "Communications Systems"], "Strong fit for Signals/communications trades; subsidised seats for JCO/OR through resettlement tie-ups.", ["JCO", "OR", "OFFICER"]],
  ["course-iso45001", "ISO 45001 Lead Auditor (OH&S)", "IRCA-recognised provider", 5, ["Safety Compliance", "Risk Assessment", "Documentation & Compliance", "Emergency Response"], "All cadres; Officers often use it to move into EHS leadership roles.", ["OFFICER", "JCO", "OR"]],
  ["course-car66", "DGCA CAR-66 AME Licence Preparation", "DGCA-approved maintenance training organisation", 24, ["Avionics Maintenance", "Quality Assurance", "Documentation & Compliance", "Electronics Troubleshooting"], "Aimed at JCO/OR with aircraft or avionics trade backgrounds; trade experience may offset part of the prerequisites.", ["JCO", "OR"]],
  ["course-healthadmin", "Hospital & Healthcare Administration", "DGR-empanelled institute", 16, ["Healthcare Administration", "Procurement", "Emergency Response", "Documentation & Compliance"], "Subsidised for JCO/OR medical and field logistics trades; Officers can join self-funded batches.", ["JCO", "OR", "OFFICER"]],
  ["course-hr", "HR Analytics & Labour Law for Managers", "Management institute extension programme", 8, ["HR Administration", "Training & Development", "Data Analysis", "Team Leadership"], "Suitable for Personnel & Training Administration trades across all cadres.", ["OFFICER", "JCO", "OR"]],
  ["course-facilities", "Facilities & Electrical Systems Management", "Skill-council certified provider", 10, ["Electrical Systems", "Preventive Maintenance", "Civil Works Supervision", "Safety Compliance"], "NSQF-aligned; subsidised seats for JCO/OR from engineering trades.", ["JCO", "OR"]],
  ["course-erp", "ERP Foundations for Supply Chain (SAP MM/WM)", "Industry training partner", 8, ["ERP Systems", "Warehouse Operations", "Inventory Management", "Demand Forecasting"], "Open to all cadres; hands-on with stock, warehouse and planning transactions. Self-funded unless a sponsor covers it.", ["OFFICER", "JCO", "OR"]],
  ["course-iso9001", "ISO 9001 Lead Auditor & Root Cause Analysis", "IRCA-recognised provider", 5, ["Quality Management Systems", "Compliance Auditing", "Root Cause Analysis"], "Open to all cadres; a common step from maintenance and inspection trades into quality roles.", ["OFFICER", "JCO", "OR"]],
  ["course-bcm", "Business Continuity & Security Operations Foundations", "Industry training partner", 6, ["Business Continuity Planning", "Security Operations Monitoring", "Access Control"], "Suits security, signals and risk-management trades; subsidised seats may be available for JCO/OR through resettlement tie-ups.", ["OFFICER", "JCO", "OR"]],
  ["course-contracts", "Contract & Stakeholder Management for Procurement Professionals", "Management institute extension programme", 6, ["Contract Management", "Stakeholder Management", "Vendor Management"], "Aimed at Officers and senior JCOs moving into procurement or programme roles; self-funded.", ["OFFICER", "JCO"]],
] as const;

const MENTORS = [
  ["mentor-army-scm", "Anil K.", "ARMY", "Logistics (JCO)", "Supply Chain Lead", "Flipkart", ["Logistics Planning", "Inventory Management", "Team Leadership", "Data Analysis"], "Moved from army logistics to e-commerce supply chain in 14 months; mentors on resume translation and interview practice."],
  ["mentor-navy-reliability", "Suresh M.", "NAVY", "Artificer (OR)", "Plant Reliability Manager", "Larsen & Toubro", ["Preventive Maintenance", "Quality Assurance", "Electrical Systems", "Lean Process Improvement"], "Navy artificer who transitioned into heavy-engineering plant reliability; mentors on maintenance careers."],
  ["mentor-iaf-ame", "Harpreet S.", "AIR_FORCE", "Avionics (JCO)", "AME Quality Manager", "Air India Engineering Services", ["Avionics Maintenance", "Quality Assurance", "Documentation & Compliance"], "Completed CAR-66 licensing after service; guides veterans through DGCA requirements."],
  ["mentor-army-soc", "Neha R.", "ARMY", "Signals (Officer)", "Security Operations Lead", "Tata Consultancy Services", ["Network Security", "Incident Response", "Communications Systems", "Risk Assessment"], "Moved from signals into cybersecurity operations; mentors on certifications and SOC career paths."],
  ["mentor-army-fleet", "Vikram T.", "ARMY", "Vehicle Maintenance (JCO)", "Fleet Operations Head", "Mahindra Logistics", ["Fleet Management", "Preventive Maintenance", "Team Leadership", "Logistics Planning"], "Built a regional fleet operation after service; mentors on logistics management roles."],
  ["mentor-navy-pm", "Kavita D.", "NAVY", "Logistics (Officer)", "Program Director", "Tata Projects", ["Project Management", "Budgeting", "Vendor Management", "Risk Assessment"], "Naval logistics officer turned infrastructure program director; mentors on PMP and leadership roles."],
  ["mentor-iaf-ld", "Ramesh P.", "AIR_FORCE", "Training & Admin (JCO)", "Learning & Development Manager", "Infosys", ["Training & Development", "HR Administration", "Data Analysis"], "Moved from personnel and training administration into corporate L&D."],
] as const;

export const FAMILY_TASKS = [
  ["fam-housing", "HOUSING", "Plan relocation and housing", "Shortlist the post-service city, compare rent versus purchase, and book a relocation date."],
  ["fam-school", "SCHOOLING", "Arrange children's school transfer", "Collect transfer certificates and apply to schools in the new city before the academic session."],
  ["fam-echs", "HEALTHCARE", "Enrol family in ECHS", "Apply for ECHS membership and smart cards for the veteran and dependants at the nearest polyclinic."],
  ["fam-sparsh", "ADMIN", "Complete SPARSH pension registration", "Verify pension details on SPARSH and submit pending documents."],
  ["fam-zsb", "ADMIN", "Register with the Zila Sainik Board", "Register at the district Zila Sainik Board to access veteran welfare and resettlement schemes."],
  ["fam-finance", "FINANCE", "Build a post-service budget", "List income from pension and savings, then set a six-month expense plan."],
  ["fam-insurance", "FINANCE", "Review insurance cover", "Review life and health cover for the family after service and fill any gaps."],
  ["fam-docs", "ADMIN", "Gather identity and service documents", "Collect certified copies of discharge papers, ID cards and certificates in one folder."],
  ["fam-spouse-plan", "SPOUSE_CAREER", "Map the spouse’s skills and goals", "List qualifications, interests and the hours that suit the family, then pick one remote or flexible pathway to explore."],
  ["fam-spouse-step", "SPOUSE_CAREER", "Take one career or skilling step", "Enrol in a short course, register on a job portal, or visit the station welfare association’s skill centre."],
] as const;

const BASELINE_EVENTS: ReadonlyArray<readonly [string, number]> = [
  ["EMPLOYER_CONNECTION", 24],
  ["PATHWAY_STARTED", 17],
  ["INTERVIEW_SCHEDULED", 9],
  ["PLACEMENT_REPORTED", 4],
  ["MENTOR_REQUESTED", 11],
];

/** Idempotent: every insert is INSERT OR IGNORE on a stable key. */
export function seedDatabase(db: DatabaseSync): void {
  db.exec("BEGIN");
  try {
    const profile = db.prepare(
      `INSERT OR IGNORE INTO veteran_profiles
       (id, display_name, branch, cadre, role_family, years_of_service, task_ids, civilian_title, summary,
        competencies, bullets, status, consent_given, share_family_progress, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`,
    );
    for (const p of PROFILES) {
      profile.run(
        p.id, p.displayName, p.branch, p.cadre, p.roleFamily, p.years, j(p.taskIds), p.title, p.summary,
        j(p.competencies), j(p.bullets), p.published ? "PUBLISHED" : "DRAFT", p.published ? 1 : 0, NOW,
      );
    }

    // Catalogue rows keep their content on re-seed, but provenance is refreshed so
    // databases created before these columns existed pick up the correct labels.
    const job = db.prepare(
      `INSERT INTO jobs (id, title, employer, location, sector, family_id, required_skills, salary_range_lpa, verified,
         source_type, last_verified_at, zero_fee_verified, role_track, inclusion_tags)
       VALUES (?,?,?,?,?,?,?,?,1,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET source_type = excluded.source_type,
         last_verified_at = excluded.last_verified_at, zero_fee_verified = excluded.zero_fee_verified,
         role_track = excluded.role_track, inclusion_tags = excluded.inclusion_tags
         WHERE jobs.source_type = 'curated_demo'`,
    );
    // The WHERE above means a row later taken over by the offline sync CLI is never reset by the seed.
    for (const [id, title, employer, location, sector, family, skills, salary] of JOBS) {
      job.run(id, title, employer, location, sector, family, j(skills), salary, JOB_PROVENANCE.sourceType, JOB_PROVENANCE.lastVerifiedAt, JOB_PROVENANCE.zeroFeeVerified, FELLOWSHIP_IDS.has(id) ? "PRE_EXIT_FELLOWSHIP" : "FULL_TIME", j(JOB_TAGS[id] ?? []));
    }

    const course = db.prepare(
      `INSERT INTO reskilling_courses (id, title, provider, duration_weeks, teaches_skills, eligibility_note, cadres,
         source_type, last_verified_at, zero_fee_verified, credit_bridge)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET source_type = excluded.source_type,
         last_verified_at = excluded.last_verified_at, zero_fee_verified = excluded.zero_fee_verified,
         cadres = excluded.cadres, credit_bridge = excluded.credit_bridge
         WHERE reskilling_courses.source_type IN ('curated_demo', 'dgr_reference')`,
    );
    for (const [id, title, provider, weeks, skills, note, cadres] of COURSES) {
      const p = COURSE_PROVENANCE[id] ?? DEFAULT_COURSE_PROVENANCE;
      // Courses open to Other Ranks are open to Agniveers too (same trades, same skill-council certificates).
      const open = (cadres as readonly string[]).includes("OR") ? [...cadres, "AGNIVEER"] : [...cadres];
      course.run(id, title, provider, weeks, j(skills), note, j(open), p.sourceType, p.lastVerifiedAt, p.zeroFeeVerified, CREDIT_BRIDGE_COURSES.has(id) ? CREDIT_BRIDGE_TEXT : null);
    }

    const mentor = db.prepare(
      `INSERT OR IGNORE INTO mentors (id, name, from_branch, from_role, to_role, employer, skills, bio)
       VALUES (?,?,?,?,?,?,?,?)`,
    );
    for (const [id, name, branch, from, to, employer, skills, bio] of MENTORS) {
      mentor.run(id, name, branch, from, to, employer, j(skills), bio);
    }

    const task = db.prepare(
      `INSERT OR IGNORE INTO family_tasks (id, veteran_id, category, title, detail, done, sort_order)
       VALUES (?,?,?,?,?,0,?)`,
    );
    FAMILY_TASKS.forEach(([id, category, title, detail], order) => {
      task.run(id, DEMO_VETERAN_ID, category, title, detail, order);
    });

    // Veterans who already have a checklist (accounts made before the spouse track existed) get the spouse tasks too.
    // Peers with no checklist are left alone. Ids carry the profile suffix like createVeteranProfile does.
    const owners = db.prepare("SELECT DISTINCT veteran_id AS id FROM family_tasks").all() as { id: string }[];
    const hasSpouse = db.prepare("SELECT 1 FROM family_tasks WHERE veteran_id = ? AND category = 'SPOUSE_CAREER'");
    const spouseTask = db.prepare(
      `INSERT OR IGNORE INTO family_tasks (id, veteran_id, category, title, detail, done, sort_order) VALUES (?,?,?,?,?,0,?)`,
    );
    // Decide who needs them before inserting, so the first task does not make the second look unnecessary.
    const needing = owners.filter(({ id }) => id === DEMO_VETERAN_ID || !hasSpouse.get(id));
    FAMILY_TASKS.forEach(([taskId, category, title, detail], order) => {
      if (category !== "SPOUSE_CAREER") return;
      for (const { id } of needing) {
        spouseTask.run(id === DEMO_VETERAN_ID ? taskId : `${taskId}-${id.replace(/^vet-/, "")}`, id, category, title, detail, order);
      }
    });

    const event = db.prepare(
      `INSERT OR IGNORE INTO impact_events (type, veteran_id, ref_id, created_at) VALUES (?,?,?,?)`,
    );
    for (const [type, total] of BASELINE_EVENTS) {
      for (let i = 1; i <= total; i += 1) {
        event.run(type, "cohort", `baseline-${i}`, NOW);
      }
    }

    const demoPassHash = `secondmission_demo_salt:${crypto.scryptSync("demo1234", "secondmission_demo_salt", 64).toString("hex")}`;
    const userStmt = db.prepare(
      `INSERT OR IGNORE INTO users (id, name, email, password_hash, role, created_at) VALUES (?,?,?,?,?,?)`,
    );
    userStmt.run("user-vet", "Rajesh N.", "rajesh.veteran@secondmission.in", demoPassHash, "veteran", NOW);
    userStmt.run("user-emp", "Priya Menon (Employer)", "hr@tatalogistics.in", demoPassHash, "employer", NOW);
    userStmt.run("user-fam", "Sunita N. (Family)", "sunita.family@secondmission.in", demoPassHash, "family", NOW);
    userStmt.run("user-admin", "Platform Admin", "admin@secondmission.in", demoPassHash, "admin", NOW);
    userStmt.run("user-org", "Col. Mehra (Retd) (Support organisation)", "org@secondmission.in", demoPassHash, "organization", NOW);
    userStmt.run("user-prov", "Asha Rao (Skilling provider)", "provider@secondmission.in", demoPassHash, "provider", NOW);
    db.prepare("UPDATE users SET company = 'Ex-Servicemen Welfare Trust (demo)' WHERE id = 'user-org' AND company IS NULL").run();
    const resource = db.prepare("INSERT OR IGNORE INTO support_resources (id, owner_user_id, org_name, title, category, city, description, closed, created_at) VALUES (?,?,?,?,?,?,?,0,?)");
    for (const [id, org, title, category, city, description] of SUPPORT_RESOURCES) {
      // The demo organisation owns the resources published under its name, so its workspace is not empty.
      resource.run(id, org.startsWith("Ex-Servicemen Welfare Trust") ? "user-org" : null, org, title, category, city, description, NOW);
    }
    // The demo provider owns two pathways so its workspace is not empty.
    db.prepare("UPDATE users SET company = 'SkillBridge Academy (demo)' WHERE id = 'user-prov' AND company IS NULL").run();
    const ownedCourse = db.prepare("UPDATE reskilling_courses SET provider_user_id = 'user-prov' WHERE id = ? AND provider_user_id IS NULL");
    for (const id of DEMO_PROVIDER_COURSES) ownedCourse.run(id);
    // The demo employer works for Tata Logistics, which owns three seeded roles.
    db.prepare("UPDATE users SET company = 'Tata Logistics' WHERE id = 'user-emp' AND company IS NULL").run();
    // Demo accounts: the veteran owns the demo profile and the family member follows that same veteran.
    db.prepare("UPDATE users SET profile_id = ? WHERE id IN ('user-vet','user-fam') AND profile_id IS NULL").run(DEMO_VETERAN_ID);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
