import { TASKS } from "./taxonomy";

/**
 * OpenAPI 3.1 description of the SecondMission REST API.
 * Served at /api/openapi.json, rendered at /api-docs, exported to docs/openapi.json,
 * and checked against the real route files by a test so it cannot drift.
 */

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object, example?: unknown) => ({
  "application/json": { schema, ...(example === undefined ? {} : { example }) },
});
const errorResponse = (description: string, schema: object = ref("Error")) => ({
  description,
  content: json(schema),
});

const BRANCHES = ["ARMY", "NAVY", "AIR_FORCE"];
const CADRES = ["OFFICER", "JCO", "OR"];
const ROLE_FAMILIES = [
  "LOGISTICS_CONVOY",
  "COMMS_RADAR",
  "FLEET_VEHICLE_MAINTENANCE",
  "AVIATION_MRO",
  "SECURITY_RISK",
  "MEDICAL_FIELD_LOGISTICS",
  "PERSONNEL_TRAINING_ADMIN",
  "CIVIL_ELECTRICAL_ENGINEERING",
];
const CIVILIAN_FAMILIES = [
  "SUPPLY_CHAIN",
  "MANUFACTURING_OPS",
  "CYBERSECURITY",
  "AVIATION_MAINTENANCE",
  "FACILITIES_EHS",
  "PROGRAM_MANAGEMENT",
  "HR_LEARNING",
  "HEALTHCARE_OPS",
];

const roleParam = "x-demo-role";

export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "SecondMission API",
    version: "1.0.0",
    summary: "Skills-to-career transition for Indian veterans, with OPSEC guarding and veteran-controlled privacy.",
    description: [
      "REST API behind SecondMission. All translation, redaction and matching is deterministic and needs no API key.",
      "",
      "**Authentication & Roles.** Sign in via `/api/auth/login` or `/api/auth/register` to receive an HttpOnly `sm_session` cookie. For automated tests or Swagger UI exploration without signing in, you may also send the `x-demo-role` header (`veteran`, `employer` or `family`).",
      "",
      "**OPSEC.** Free text is scanned for service numbers, units/formations, operational terms and sensitive locations. Writes containing them are rejected with `422` before reaching the database.",
      "",
      "**Idempotency.** Applications, invites, mentor requests and pathway starts can be repeated safely: the first call returns `201` (`created: true`), repeats return `200` (`created: false`) and never double-count metrics.",
    ].join("\n"),
  },
  servers: [{ url: "/", description: "Same origin as this page" }],
  tags: [
    { name: "Auth", description: "Session authentication (login, register, logout, current user)" },
    { name: "Translation", description: "OPSEC-checked military-to-civilian skill translation" },
    { name: "Profile", description: "The veteran's resume profile, consent and publishing" },
    { name: "Matching", description: "Jobs, reskilling pathways and mentors" },
    { name: "Applications", description: "Applications, employer invites and placements" },
    { name: "Family", description: "Veteran-controlled family transition hub" },
    { name: "Impact", description: "Live outcome metrics and the SaaS model" },
  ],
  paths: {
    "/api/translate": {
      post: {
        tags: ["Translation"],
        operationId: "translate",
        summary: "Translate non-sensitive experience into civilian roles, competencies and bullets",
        description:
          "Scans `accomplishments` with the OPSEC guard and builds the translation from the **redacted** text. Never fails because of sensitive content; instead the findings are returned. Writes nothing to the database. Any role may call it.",
        requestBody: {
          required: true,
          content: json(ref("TranslateRequest"), {
            branch: "ARMY",
            cadre: "JCO",
            roleFamily: "LOGISTICS_CONVOY",
            yearsOfService: 17,
            taskIds: ["t-convoy", "t-lead"],
            accomplishments: "Led 30 jawans in 5th Battalion IC-12345 deployment. Cut turnaround by 20 percent.",
          }),
        },
        responses: {
          "200": { description: "Translation result", content: json(ref("TranslateResponse")) },
          "400": errorResponse("Invalid input; the message names the field"),
        },
      },
    },
    "/api/profile": {
      get: {
        tags: ["Profile"],
        operationId: "getProfile",
        summary: "Read the veteran's own profile, or list published profiles",
        description:
          "Without `scope`, returns the veteran's own profile (draft or published) and requires the `veteran` role. With `scope=published`, returns only profiles that are `PUBLISHED` **and** have recorded consent; any role may call this form.",
        security: [{ DemoRole: [] }],
        parameters: [
          {
            name: "scope",
            in: "query",
            required: false,
            description: "Set to `published` to list consented, published profiles.",
            schema: { type: "string", enum: ["published"] },
          },
          {
            name: "competency",
            in: "query",
            required: false,
            description: "With `scope=published`: keep only profiles holding this competency (case-insensitive exact match).",
            schema: { type: "string" },
            example: "Supply Chain Optimization",
          },
        ],
        responses: {
          "200": {
            description: "Own profile, or the published list",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { type: "object", required: ["profile"], properties: { profile: ref("VeteranProfile") } },
                    { type: "object", required: ["profiles"], properties: { profiles: { type: "array", items: ref("VeteranProfile") } } },
                  ],
                },
              },
            },
          },
          "403": errorResponse("Only the veteran can read their own draft"),
          "404": errorResponse("Profile not found"),
        },
      },
      post: {
        tags: ["Profile"],
        operationId: "saveProfileDraft",
        summary: "Save the profile as a draft",
        description:
          "Rejects any OPSEC finding **before** the database write. Saving always sets `status` to `DRAFT` and clears consent, so an edited profile is never published without fresh approval.",
        security: [{ DemoRole: [] }],
        requestBody: { required: true, content: json(ref("ProfileDraftRequest")) },
        responses: {
          "200": { description: "Draft saved", content: json({ type: "object", required: ["profile"], properties: { profile: ref("VeteranProfile") } }) },
          "400": errorResponse("Invalid input"),
          "403": errorResponse("Only the veteran can edit their profile"),
          "422": errorResponse("Sensitive content found; nothing was saved", ref("FlaggedError")),
        },
      },
      put: {
        tags: ["Profile"],
        operationId: "setPublication",
        summary: "Publish with consent, or return to draft",
        description:
          "Publishing requires `consent: true`, a civilian title, a summary and at least one bullet, and re-scans the stored fields. `{status: DRAFT}` unpublishes and clears consent.",
        security: [{ DemoRole: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("PublicationRequest"),
              examples: {
                publish: { summary: "Publish", value: { status: "PUBLISHED", consent: true } },
                unpublish: { summary: "Back to draft", value: { status: "DRAFT" } },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated profile", content: json({ type: "object", required: ["profile"], properties: { profile: ref("VeteranProfile") } }) },
          "400": errorResponse("Invalid status, missing consent, or incomplete profile"),
          "403": errorResponse("Only the veteran can publish"),
          "404": errorResponse("Profile not found"),
          "422": errorResponse("Stored profile contains sensitive content", ref("FlaggedError")),
        },
      },
    },
    "/api/matches": {
      get: {
        tags: ["Matching"],
        operationId: "getMatches",
        summary: "Scored jobs, gap-closing courses, ranked mentors and tracked actions",
        description:
          "Computed from the saved profile. `scorePercent` is the share of a job's required skills the veteran holds. Veteran role only.",
        security: [{ DemoRole: [] }],
        responses: {
          "200": { description: "Matches", content: json(ref("MatchesResponse")) },
          "403": errorResponse("Matches are visible to the veteran only"),
          "404": errorResponse("Profile not found"),
        },
      },
    },
    "/api/applications": {
      post: {
        tags: ["Applications"],
        operationId: "createApplication",
        summary: "Apply to a job (veteran) or invite a veteran to interview (employer)",
        description:
          "**Veteran:** records an application and logs an `EMPLOYER_CONNECTION` impact event. **Employer:** records an interview invite for a veteran who is published with consent and logs `INTERVIEW_SCHEDULED`. Idempotent per job (and veteran).",
        security: [{ DemoRole: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("ApplicationRequest"),
              examples: {
                veteranApplies: { summary: "Veteran applies", value: { jobId: "job-flipkart-scm" } },
                employerInvites: { summary: "Employer invites", value: { jobId: "job-lt-reliability", veteranId: "vet-peer-1" } },
              },
            },
          },
        },
        responses: {
          "201": { description: "Created", content: json(ref("ApplicationResponse")) },
          "200": { description: "Already existed (nothing new recorded)", content: json(ref("ApplicationResponse")) },
          "400": errorResponse("Unknown job or veteran, or missing fields"),
          "403": errorResponse("Wrong role, or the veteran has not published with consent"),
        },
      },
      patch: {
        tags: ["Applications"],
        operationId: "reportPlacement",
        summary: "Voluntarily report a placement",
        description: "The veteran marks one of their applications or invites as placed. Logs `PLACEMENT_REPORTED` once.",
        security: [{ DemoRole: [] }],
        requestBody: { required: true, content: json(ref("PlacementRequest"), { applicationId: 1, status: "PLACED" }) },
        responses: {
          "200": { description: "Placement recorded", content: json(ref("PlacementResponse")) },
          "400": errorResponse("applicationId must be an integer and status PLACED"),
          "403": errorResponse("Only the veteran can report a placement"),
          "404": errorResponse("Application not found"),
        },
      },
    },
    "/api/mentors/request": {
      post: {
        tags: ["Matching"],
        operationId: "requestMentorIntro",
        summary: "Request an intro to a mentor",
        description: "The optional message is OPSEC-scanned. One request per mentor; logs `MENTOR_REQUESTED` once.",
        security: [{ DemoRole: [] }],
        requestBody: { required: true, content: json(ref("MentorRequest"), { mentorId: "mentor-army-scm", message: "Would love an intro" }) },
        responses: {
          "201": { description: "Request created", content: json(ref("MentorRequestResponse")) },
          "200": { description: "Already requested", content: json(ref("MentorRequestResponse")) },
          "400": errorResponse("Unknown mentor or message longer than 500 characters"),
          "403": errorResponse("Only the veteran can request an intro"),
          "422": errorResponse("Message contains sensitive content", ref("FindingsError")),
        },
      },
    },
    "/api/pathways": {
      post: {
        tags: ["Matching"],
        operationId: "startPathway",
        summary: "Start a reskilling pathway",
        description: "Idempotent per course; logs `PATHWAY_STARTED` once.",
        security: [{ DemoRole: [] }],
        requestBody: { required: true, content: json(ref("PathwayRequest"), { courseId: "course-dgr-scm" }) },
        responses: {
          "201": { description: "Pathway started", content: json(ref("PathwayResponse")) },
          "200": { description: "Already started", content: json(ref("PathwayResponse")) },
          "400": errorResponse("Unknown course"),
          "403": errorResponse("Only the veteran can start a pathway"),
        },
      },
    },
    "/api/family": {
      get: {
        tags: ["Family"],
        operationId: "getFamilyHub",
        summary: "Read the family transition checklist (privacy-gated)",
        description:
          "The veteran always sees everything. Any other role sees the checklist only while the veteran's sharing lock is ON; otherwise `tasks` and `progress` are `null`. The server withholds the data, not just the interface.",
        security: [{ DemoRole: [] }],
        responses: { "200": { description: "Hub snapshot", content: json(ref("FamilyHub")) } },
      },
      patch: {
        tags: ["Family"],
        operationId: "updateFamilyHub",
        summary: "Tick a checklist item and/or change the sharing lock",
        description: "Veteran only. Send `taskId` with `done`, `shareFamilyProgress`, or both.",
        security: [{ DemoRole: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("FamilyPatch"),
              examples: {
                tick: { summary: "Tick an item", value: { taskId: "fam-echs", done: true } },
                lockOff: { summary: "Turn sharing OFF", value: { shareFamilyProgress: false } },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated hub snapshot", content: json(ref("FamilyHub")) },
          "400": errorResponse("Nothing to update, or wrong types"),
          "403": errorResponse("Only the veteran controls the family hub"),
          "404": errorResponse("Task not found"),
        },
      },
    },
    "/api/impact": {
      get: {
        tags: ["Impact"],
        operationId: "getImpact",
        summary: "Live outcome metrics and the SaaS sustainability model",
        description: "Every counter is derived from the `impact_events` table. Any role may call it.",
        responses: { "200": { description: "Impact snapshot", content: json(ref("ImpactResponse")) } },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        operationId: "login",
        summary: "Sign in with email and password",
        description: "Verifies credentials against SQLite `users` and sets an HttpOnly `sm_session` cookie.",
        responses: {
          "200": { description: "Signed in user", content: json({ type: "object" }) },
          "400": errorResponse("Missing email or password"),
          "401": errorResponse("Invalid credentials"),
        },
      },
    },
    "/api/auth/register": {
      post: {
        tags: ["Auth"],
        operationId: "register",
        summary: "Register a new account",
        description: "Creates a new user with scrypt-hashed password and starts an HttpOnly session.",
        responses: {
          "201": { description: "Registered user", content: json({ type: "object" }) },
          "400": errorResponse("Validation error"),
          "409": errorResponse("Email already exists"),
        },
      },
    },
    "/api/auth/logout": {
      post: {
        tags: ["Auth"],
        operationId: "logout",
        summary: "Sign out and clear session",
        description: "Deletes the active session token from SQLite and clears the `sm_session` cookie.",
        responses: { "200": { description: "Logged out", content: json({ type: "object" }) } },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"],
        operationId: "getCurrentUser",
        summary: "Read the currently signed-in user",
        description: "Returns `{ user }` from the `sm_session` cookie, or `{ user: null }` when signed out.",
        responses: { "200": { description: "Current session user", content: json({ type: "object" }) } },
      },
    },
  },
  components: {
    securitySchemes: {
      DemoRole: {
        type: "apiKey",
        in: "header",
        name: roleParam,
        description:
          "Demo role: `veteran`, `employer` or `family`. Missing or unknown = `family`. This is NOT authentication; it demonstrates the cross-role rules.",
      },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error"],
        properties: { error: { type: "string", example: "Human-readable message" } },
      },
      OpsecFinding: {
        type: "object",
        required: ["category", "match", "start", "end"],
        properties: {
          category: { type: "string", enum: ["SERVICE_NUMBER", "UNIT_FORMATION", "OPERATIONAL_TERM", "LOCATION", "PERSONAL_DATA"] },
          match: { type: "string", example: "5th Battalion" },
          start: { type: "integer", description: "Start offset in the scanned text" },
          end: { type: "integer", description: "End offset (exclusive)" },
        },
      },
      FlaggedError: {
        type: "object",
        required: ["error", "flagged"],
        properties: {
          error: { type: "string" },
          flagged: {
            type: "object",
            description: "Field name to findings, only for fields containing sensitive content",
            additionalProperties: { type: "array", items: ref("OpsecFinding") },
          },
        },
      },
      FindingsError: {
        type: "object",
        required: ["error", "findings"],
        properties: { error: { type: "string" }, findings: { type: "array", items: ref("OpsecFinding") } },
      },
      Branch: { type: "string", enum: BRANCHES },
      Cadre: { type: "string", enum: CADRES, description: "OFFICER, JCO (Junior Commissioned Officer) or OR (Other Ranks)" },
      RoleFamily: { type: "string", enum: ROLE_FAMILIES },
      CivilianRoleFamily: { type: "string", enum: CIVILIAN_FAMILIES },
      TaskId: {
        type: "string",
        enum: TASKS.map((t) => t.id),
        description: TASKS.map((t) => `${t.id}: ${t.label}`).join("; "),
      },
      TranslateRequest: {
        type: "object",
        required: ["branch", "cadre", "roleFamily", "yearsOfService", "taskIds"],
        properties: {
          branch: ref("Branch"),
          cadre: ref("Cadre"),
          roleFamily: ref("RoleFamily"),
          yearsOfService: { type: "integer", minimum: 0, maximum: 45 },
          taskIds: { type: "array", maxItems: 20, items: ref("TaskId") },
          accomplishments: { type: "string", maxLength: 2000, description: "Optional plain text; OPSEC-scanned." },
        },
      },
      RoleMatch: {
        type: "object",
        required: ["familyId", "title", "fitPercent", "rationale"],
        properties: {
          familyId: ref("CivilianRoleFamily"),
          title: { type: "string" },
          fitPercent: { type: "integer", minimum: 0, maximum: 97 },
          rationale: { type: "string" },
        },
      },
      TranslateResponse: {
        type: "object",
        required: ["nsqfEquivalent", "detectedSkills", "roleMatches", "competencies", "bullets", "suggestedTitle", "summary", "enhancedBy", "opsec"],
        properties: {
          nsqfEquivalent: { type: "string", example: "NSQF Level 5–6 (supervisory / senior technician)" },
          detectedSkills: {
            type: "array",
            items: { type: "string" },
            description:
              "Civilian skills recognised in the redacted accomplishments text, using the local vocabulary (src/data/skills.json). Each counts as evidence like a ticked task.",
            example: ["Demand Forecasting", "Warehouse Operations"],
          },
          roleMatches: { type: "array", minItems: 3, maxItems: 3, items: ref("RoleMatch"), description: "Top three civilian role families, best first" },
          competencies: { type: "array", items: { type: "string" } },
          bullets: { type: "array", items: { type: "string" }, minItems: 3 },
          suggestedTitle: { type: "string" },
          summary: { type: "string" },
          enhancedBy: { type: ["string", "null"], enum: ["openai", "gemini", null], description: "Set only when an optional AI key polished the phrasing." },
          opsec: {
            type: "object",
            required: ["safe", "findings", "redactedAccomplishments"],
            properties: {
              safe: { type: "boolean" },
              findings: { type: "array", items: ref("OpsecFinding") },
              redactedAccomplishments: { type: "string" },
            },
          },
        },
      },
      VeteranProfile: {
        type: "object",
        required: [
          "id", "displayName", "branch", "cadre", "roleFamily", "yearsOfService", "taskIds", "civilianTitle",
          "summary", "competencies", "bullets", "status", "consentGiven", "shareFamilyProgress", "updatedAt",
        ],
        properties: {
          id: { type: "string", example: "vet-demo" },
          displayName: { type: "string", example: "Rajesh N." },
          branch: ref("Branch"),
          cadre: ref("Cadre"),
          roleFamily: ref("RoleFamily"),
          yearsOfService: { type: "integer" },
          taskIds: { type: "array", items: { type: "string" } },
          civilianTitle: { type: "string" },
          summary: { type: "string" },
          competencies: { type: "array", items: { type: "string" } },
          bullets: { type: "array", items: { type: "string" } },
          status: { type: "string", enum: ["DRAFT", "PUBLISHED"] },
          consentGiven: { type: "boolean" },
          shareFamilyProgress: { type: "boolean" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ProfileDraftRequest: {
        type: "object",
        required: ["displayName", "civilianTitle", "summary", "branch", "cadre", "roleFamily", "yearsOfService", "taskIds", "competencies", "bullets"],
        properties: {
          displayName: { type: "string", maxLength: 60 },
          civilianTitle: { type: "string", maxLength: 120 },
          summary: { type: "string", maxLength: 2000 },
          competencies: { type: "array", maxItems: 20, items: { type: "string", maxLength: 120 } },
          bullets: { type: "array", maxItems: 20, items: { type: "string", maxLength: 400 } },
          branch: ref("Branch"),
          cadre: ref("Cadre"),
          roleFamily: ref("RoleFamily"),
          yearsOfService: { type: "integer", minimum: 0, maximum: 45 },
          taskIds: { type: "array", maxItems: 20, items: ref("TaskId") },
        },
      },
      PublicationRequest: {
        type: "object",
        required: ["status"],
        properties: {
          status: { type: "string", enum: ["PUBLISHED", "DRAFT"] },
          consent: {
            type: "boolean",
            description: "Must be exactly `true` to publish: the veteran confirms no classified, unit or deployment details are present.",
          },
        },
      },
      SourceType: {
        type: "string",
        enum: ["curated_demo", "dgr_reference", "partner_feed"],
        description: "Where the listing came from. `curated_demo` and `dgr_reference` are not live feeds.",
      },
      Job: {
        type: "object",
        required: ["id", "title", "employer", "location", "sector", "familyId", "requiredSkills", "salaryRangeLpa", "verified", "sourceType", "lastVerifiedAt", "zeroFeeVerified", "sourceUrl"],
        properties: {
          sourceType: ref("SourceType"),
          lastVerifiedAt: { type: "string", format: "date", example: "2026-11-20" },
          zeroFeeVerified: { type: "boolean", description: "Verified to charge the veteran no recruitment or placement fee." },
          sourceUrl: {
            type: ["string", "null"],
            format: "uri",
            description: "Link to the original listing (http/https). Null for curated demo data; set only by the offline job-sync CLI.",
          },
          id: { type: "string", example: "job-flipkart-scm" },
          title: { type: "string" },
          employer: { type: "string" },
          location: { type: "string" },
          sector: { type: "string" },
          familyId: ref("CivilianRoleFamily"),
          requiredSkills: { type: "array", items: { type: "string" } },
          salaryRangeLpa: { type: "string", example: "14–20", description: "Lakh rupees per annum" },
          verified: { type: "boolean" },
        },
      },
      JobMatch: {
        type: "object",
        required: ["job", "scorePercent", "matchedSkills", "missingSkills"],
        properties: {
          job: ref("Job"),
          scorePercent: { type: "integer", minimum: 0, maximum: 100, description: "round(100 × matched ÷ required skills)" },
          matchedSkills: { type: "array", items: { type: "string" } },
          missingSkills: { type: "array", items: { type: "string" } },
        },
      },
      Course: {
        type: "object",
        required: ["id", "title", "provider", "durationWeeks", "teachesSkills", "eligibilityNote", "cadres", "sourceType", "lastVerifiedAt", "zeroFeeVerified"],
        properties: {
          sourceType: ref("SourceType"),
          lastVerifiedAt: { type: "string", format: "date", example: "2026-11-15" },
          zeroFeeVerified: { type: "boolean", description: "Verified to charge the veteran no recruitment or placement fee." },
          id: { type: "string", example: "course-dgr-scm" },
          title: { type: "string" },
          provider: { type: "string" },
          durationWeeks: { type: "integer" },
          teachesSkills: { type: "array", items: { type: "string" } },
          eligibilityNote: { type: "string" },
          cadres: { type: "array", items: ref("Cadre") },
        },
      },
      CourseRecommendation: {
        type: "object",
        required: ["course", "closesSkills", "eligibleForCadre"],
        properties: {
          course: ref("Course"),
          closesSkills: { type: "array", items: { type: "string" } },
          eligibleForCadre: { type: "boolean" },
        },
      },
      Mentor: {
        type: "object",
        required: ["id", "name", "fromBranch", "fromRole", "toRole", "employer", "skills", "bio"],
        properties: {
          id: { type: "string", example: "mentor-army-scm" },
          name: { type: "string" },
          fromBranch: ref("Branch"),
          fromRole: { type: "string" },
          toRole: { type: "string" },
          employer: { type: "string" },
          skills: { type: "array", items: { type: "string" } },
          bio: { type: "string" },
        },
      },
      MentorMatch: {
        type: "object",
        required: ["mentor", "sharedSkills", "gapSkillsCovered", "sameBranch", "relevanceScore"],
        properties: {
          mentor: ref("Mentor"),
          sharedSkills: { type: "array", items: { type: "string" } },
          gapSkillsCovered: { type: "array", items: { type: "string" } },
          sameBranch: { type: "boolean" },
          relevanceScore: { type: "integer", description: "shared skills + 2 × gap skills covered + 1 if same branch" },
        },
      },
      TrackedApplication: {
        type: "object",
        required: ["id", "jobId", "status"],
        properties: {
          id: { type: "integer" },
          jobId: { type: "string" },
          status: { type: "string", enum: ["SUBMITTED", "PLACED"] },
        },
      },
      MatchesResponse: {
        type: "object",
        required: ["heldSkills", "gapSkills", "jobs", "jobBridges", "catalogue", "courses", "mentors", "applications", "invites", "startedCourseIds", "requestedMentorIds"],
        properties: {
          heldSkills: { type: "array", items: { type: "string" }, description: "Skills with evidence weight of at least 2" },
          gapSkills: { type: "array", items: { type: "string" }, description: "Most often missing skills across the 5 best-matching jobs" },
          jobs: { type: "array", items: ref("JobMatch"), description: "Every job, best match first" },
          jobBridges: {
            type: "object",
            additionalProperties: { type: "array", items: ref("CourseRecommendation") },
            description:
              "Recommended reskilling bridge per job id: up to 2 courses closing that job's own missing skills, best first (empty when there are no gaps or no matching course). `closesSkills` is relative to that job.",
          },
          catalogue: { type: "array", items: ref("Course") },
          courses: { type: "array", items: ref("CourseRecommendation") },
          mentors: { type: "array", items: ref("MentorMatch") },
          applications: { type: "array", items: ref("TrackedApplication") },
          invites: { type: "array", items: ref("TrackedApplication") },
          startedCourseIds: { type: "array", items: { type: "string" } },
          requestedMentorIds: { type: "array", items: { type: "string" } },
        },
      },
      ApplicationRequest: {
        type: "object",
        required: ["jobId"],
        properties: {
          jobId: { type: "string", description: "A verified job id", example: "job-flipkart-scm" },
          kind: { type: "string", enum: ["APPLICATION"], description: "Optional; veterans can only submit applications." },
          veteranId: { type: "string", description: "Employer only: the published, consenting veteran to invite", example: "vet-peer-1" },
        },
      },
      ApplicationResponse: {
        type: "object",
        required: ["created", "kind", "jobId"],
        properties: {
          created: { type: "boolean", description: "false when this already existed" },
          kind: { type: "string", enum: ["APPLICATION", "EMPLOYER_INVITE"] },
          jobId: { type: "string" },
          veteranId: { type: "string", description: "Present for employer invites" },
        },
      },
      PlacementRequest: {
        type: "object",
        required: ["applicationId", "status"],
        properties: {
          applicationId: { type: "integer", description: "`id` from `/api/matches` applications or invites" },
          status: { type: "string", enum: ["PLACED"] },
        },
      },
      PlacementResponse: {
        type: "object",
        required: ["applicationId", "status", "alreadyPlaced"],
        properties: {
          applicationId: { type: "integer" },
          status: { type: "string", enum: ["PLACED"] },
          alreadyPlaced: { type: "boolean" },
        },
      },
      MentorRequest: {
        type: "object",
        required: ["mentorId"],
        properties: {
          mentorId: { type: "string" },
          message: { type: "string", maxLength: 500, description: "Optional; OPSEC-scanned." },
        },
      },
      MentorRequestResponse: {
        type: "object",
        required: ["created", "mentorId"],
        properties: { created: { type: "boolean" }, mentorId: { type: "string" } },
      },
      PathwayRequest: {
        type: "object",
        required: ["courseId"],
        properties: { courseId: { type: "string" } },
      },
      PathwayResponse: {
        type: "object",
        required: ["created", "courseId"],
        properties: { created: { type: "boolean" }, courseId: { type: "string" } },
      },
      FamilyTask: {
        type: "object",
        required: ["id", "category", "title", "detail", "done"],
        properties: {
          id: { type: "string", example: "fam-echs" },
          category: { type: "string", enum: ["HOUSING", "SCHOOLING", "HEALTHCARE", "ADMIN", "FINANCE"] },
          title: { type: "string" },
          detail: { type: "string" },
          done: { type: "boolean" },
        },
      },
      FamilyHub: {
        type: "object",
        required: ["shareEnabled", "tasks", "progress"],
        properties: {
          shareEnabled: { type: "boolean" },
          tasks: { type: ["array", "null"], items: ref("FamilyTask"), description: "null when withheld by the sharing lock" },
          progress: {
            type: ["object", "null"],
            required: ["done", "total"],
            properties: { done: { type: "integer" }, total: { type: "integer" } },
          },
        },
      },
      FamilyPatch: {
        type: "object",
        description: "Send `taskId` with `done`, or `shareFamilyProgress`, or both.",
        properties: {
          taskId: { type: "string" },
          done: { type: "boolean" },
          shareFamilyProgress: { type: "boolean" },
        },
      },
      ImpactResponse: {
        type: "object",
        required: ["metrics", "context", "saas"],
        properties: {
          metrics: {
            type: "object",
            required: ["employerConnections", "pathwaysStarted", "interviewsScheduled", "placementsReported", "mentorRequests"],
            properties: {
              employerConnections: { type: "integer" },
              pathwaysStarted: { type: "integer" },
              interviewsScheduled: { type: "integer" },
              placementsReported: { type: "integer" },
              mentorRequests: { type: "integer" },
            },
          },
          context: {
            type: "object",
            required: ["verifiedEmployers", "publishedProfiles"],
            properties: { verifiedEmployers: { type: "integer" }, publishedProfiles: { type: "integer" } },
          },
          saas: {
            type: "object",
            required: ["assumptionsNote", "employerSubscriptions", "sponsoredPathways", "totalAnnualInr"],
            properties: {
              assumptionsNote: { type: "string" },
              employerSubscriptions: {
                type: "object",
                properties: { employers: { type: "integer" }, pricePerYearInr: { type: "integer" }, totalInr: { type: "integer" } },
              },
              sponsoredPathways: {
                type: "object",
                properties: { pathways: { type: "integer" }, feePerPathwayInr: { type: "integer" }, totalInr: { type: "integer" } },
              },
              totalAnnualInr: { type: "integer" },
            },
          },
        },
      },
    },
  },
};

export type OpenApiSpec = typeof openApiSpec;
