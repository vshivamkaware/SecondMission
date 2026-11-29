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
const CADRES = ["OFFICER", "JCO", "OR", "AGNIVEER"];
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

export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "SecondMission API",
    version: "1.0.0",
    summary: "Skills-to-career transition for Indian veterans, with OPSEC guarding and veteran-controlled privacy.",
    description: [
      "REST API behind SecondMission. All translation, redaction and matching is deterministic and needs no API key.",
      "",
      "**Authentication & role-isolated accounts.** Sign in via `/api/auth/login` or `/api/auth/register` to receive an HttpOnly `sm_session` cookie; every protected endpoint needs it (`401` when missing or expired). There are six account types, each strictly scoped to its own data: a **veteran** owns one private profile, resume, applications, pathways, mentor requests, notifications and family checklist; an **employer** browses only profiles that veterans published with consent and manages its own company roles and invites; a **family** account follows one veteran and sees their checklist only while that veteran's sharing lock is ON; a **provider** manages its reskilling pathways and learners; an **organization** manages veteran-support resources and help requests; and an **admin** manages platform accounts and trust controls. Wrong account type returns `403`. In Swagger UI, sign in first via `POST /api/auth/login` and the browser sends the session cookie automatically.",
      "",
      "**OPSEC.** Free text is scanned for service numbers, units/formations, operational terms and sensitive locations. Writes containing them are rejected with `422` before reaching the database.",
      "",
      "**Idempotency.** Applications, invites, mentor requests and pathway starts can be repeated safely: the first call returns `201` (`created: true`), repeats return `200` (`created: false`) and never double-count metrics.",
    ].join("\n"),
  },
  externalDocs: {
    description: "SecondMission Safeguards & Source Repository",
    url: "https://github.com/vshivamkaware/SecondMission",
  },
  servers: [{ url: "/", description: "Same origin as this page" }],
  tags: [
    { name: "Auth", description: "Session authentication (login, register, logout, current user)" },
    { name: "Account", description: "The signed-in account: details, display name, password and deletion" },
    { name: "Translation", description: "OPSEC-checked military-to-civilian skill translation" },
    { name: "Profile", description: "The veteran's resume profile, consent and publishing" },
    { name: "Matching", description: "Jobs, reskilling pathways and mentors" },
    { name: "Applications", description: "Applications, employer invites and placements" },
    { name: "Employer", description: "An employer account's roles, applications and hiring pipeline (company-scoped)" },
    { name: "Family", description: "Veteran-controlled family transition hub" },
    { name: "Provider", description: "A skilling-provider account's pathways, learners and completions (account-scoped)" },
    { name: "Support", description: "The veteran-support network: resources and help requests" },
    { name: "Organisation", description: "A veteran-support organisation's resources and incoming requests (account-scoped)" },
    { name: "Notifications", description: "A veteran's own alerts, such as employer interview invites" },
    { name: "Impact", description: "Live outcome metrics and the SaaS model" },
    { name: "Trust", description: "Verification, abuse limits and veteran-controlled contact" },
  ],
  paths: {
    "/api/translate": {
      post: {
        tags: ["Translation"],
        operationId: "translate",
        security: [{ SessionCookie: [] }],
        summary: "Translate non-sensitive experience into civilian roles, competencies and bullets",
        description:
          "Scans `accomplishments` with the OPSEC guard and builds the translation from the **redacted** text. Never fails because of sensitive content; instead the findings are returned. Writes nothing to the database. Veteran accounts only.",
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
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veteran accounts can translate"),
        },
      },
    },
    "/api/profile": {
      get: {
        tags: ["Profile"],
        operationId: "getProfile",
        summary: "Read the veteran's own profile, or list published profiles",
        description:
          "Without `scope`, returns the veteran's own profile (draft or published) and requires the `veteran` role. With `scope=published`, returns only profiles that are `PUBLISHED` **and** have recorded consent; this form needs an employer account.",
        security: [{ SessionCookie: [] }],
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
          "401": errorResponse("Not signed in, or the session expired"),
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
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json(ref("ProfileDraftRequest")) },
        responses: {
          "200": { description: "Draft saved", content: json({ type: "object", required: ["profile"], properties: { profile: ref("VeteranProfile") } }) },
          "400": errorResponse("Invalid input"),
          "401": errorResponse("Not signed in, or the session expired"),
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
        security: [{ SessionCookie: [] }],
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
          "401": errorResponse("Not signed in, or the session expired"),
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
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Matches", content: json(ref("MatchesResponse")) },
          "401": errorResponse("Not signed in, or the session expired"),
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
        security: [{ SessionCookie: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("ApplicationRequest"),
              examples: {
                veteranApplies: { summary: "Veteran applies", value: { jobId: "job-flipkart-scm" } },
                employerInvites: { summary: "Employer invites", value: { jobId: "job-lt-reliability", veteranId: "vet-peer-1", interviewMode: "VIDEO", proposedWindow: "Next Tue–Thu, 11:00–13:00 IST" } },
              },
            },
          },
        },
        responses: {
          "201": { description: "Created", content: json(ref("ApplicationResponse")) },
          "200": { description: "Already existed (nothing new recorded)", content: json(ref("ApplicationResponse")) },
          "400": errorResponse("Unknown job or veteran, or missing fields"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Wrong role, the account is not verified yet, the role is not your company's, the veteran has not published with consent, or the veteran paused invites or blocked you"),
        },
      },
      patch: {
        tags: ["Applications"],
        operationId: "reportPlacement",
        summary: "Report a placement, or answer an employer invite",
        description:
          "Veteran only, and only on their own rows. `PLACED` voluntarily marks an application or invite as placed (logs `PLACEMENT_REPORTED` once). `ACCEPTED` or `DECLINED` answers an **employer invite** that has not been answered yet (`409` if it was).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json(ref("PlacementRequest"), { applicationId: 1, status: "PLACED" }) },
        responses: {
          "200": { description: "Placement recorded", content: json(ref("PlacementResponse")) },
          "400": errorResponse("applicationId must be an integer and status PLACED, ACCEPTED or DECLINED"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only the veteran can report a placement"),
          "404": errorResponse("Application or invite not found"),
          "409": errorResponse("The invite was already answered"),
        },
      },
    },
    "/api/mentors/request": {
      post: {
        tags: ["Matching"],
        operationId: "requestMentorIntro",
        summary: "Request an intro to a mentor",
        description: "The optional message is OPSEC-scanned. One request per mentor; logs `MENTOR_REQUESTED` once.",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json(ref("MentorRequest"), { mentorId: "mentor-army-scm", message: "Could we practise an interview for a supply chain role?", sessionType: "MOCK_INTERVIEW" }) },
        responses: {
          "201": { description: "Request created", content: json(ref("MentorRequestResponse")) },
          "200": { description: "Already requested", content: json(ref("MentorRequestResponse")) },
          "400": errorResponse("Unknown mentor, unknown sessionType, or message longer than 500 characters"),
          "401": errorResponse("Not signed in, or the session expired"),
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
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json(ref("PathwayRequest"), { courseId: "course-dgr-scm" }) },
        responses: {
          "201": { description: "Pathway started", content: json(ref("PathwayResponse")) },
          "200": { description: "Already started", content: json(ref("PathwayResponse")) },
          "400": errorResponse("Unknown course"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only the veteran can start a pathway"),
        },
      },
      patch: {
        tags: ["Matching"],
        operationId: "completePathway",
        summary: "Report that a started pathway was completed",
        description: "Voluntary and veteran-only. Requires that the veteran started the pathway (`404` otherwise). Logs `TRAINING_COMPLETED` once; the provider may then confirm it.",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["courseId", "status"], properties: { courseId: { type: "string" }, status: { type: "string", enum: ["COMPLETED"] } } }, { courseId: "course-dgr-scm", status: "COMPLETED" }) },
        responses: {
          "200": { description: "Recorded", content: json({ type: "object", properties: { courseId: { type: "string" }, status: { type: "string" }, alreadyCompleted: { type: "boolean" }, enrollments: { type: "array", items: ref("Enrollment") } } }) },
          "400": errorResponse("courseId and status COMPLETED are required"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only the veteran can report a completion"),
          "404": errorResponse("The pathway was not started"),
        },
      },
    },
    "/api/provider/courses": {
      get: {
        tags: ["Provider"],
        operationId: "listProviderPathways",
        summary: "The provider's pathways with learner counts",
        description: "Skilling-provider accounts only; never another provider's pathways.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Pathways, open first", content: json({ type: "object", properties: { organisation: { type: "string" }, pathways: { type: "array", items: ref("ManagedPathway") } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only skilling-provider accounts manage pathways"),
        },
      },
      post: {
        tags: ["Provider"],
        operationId: "postProviderPathway",
        summary: "Post a reskilling pathway",
        description: "Needs a verified account (`403` with `verification` otherwise). Veterans see it as provider-posted and unverified. Text that asks for money, includes a link, phone number or email, or moves contact to a chat app is refused (`422` with `reasons`). At most 10 per day (`429`).",
        security: [{ SessionCookie: [] }],
        requestBody: {
          required: true,
          content: json(ref("PathwayInput"), { title: "Warehouse Management Fundamentals", durationWeeks: 8, teachesSkills: ["Warehouse Operations", "Inventory Management"], eligibilityNote: "Suits stores and logistics trades. Weekend batches available.", cadres: ["JCO", "OR", "AGNIVEER"] }),
        },
        responses: {
          "201": { description: "The new pathway", content: json({ type: "object", properties: { course: ref("Course") } }) },
          "400": errorResponse("Validation error; the message names the field"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Not a provider account, or the account is not verified"),
          "422": errorResponse("The text looks like a scam"),
          "429": errorResponse("Daily limit reached"),
        },
      },
      patch: {
        tags: ["Provider"],
        operationId: "setProviderPathwayStatus",
        summary: "Close or reopen a pathway",
        description: "A closed pathway is hidden from veterans and cannot be started. Own pathways only.",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["courseId", "status"], properties: { courseId: { type: "string" }, status: { type: "string", enum: ["OPEN", "CLOSED"] } } }, { courseId: "course-skillbridge-…", status: "CLOSED" }) },
        responses: {
          "200": { description: "Updated pathway", content: json({ type: "object", properties: { course: ref("Course") } }) },
          "400": errorResponse("courseId and status OPEN or CLOSED are required"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only skilling-provider accounts can change pathways"),
          "404": errorResponse("Pathway not found for your account"),
        },
      },
    },
    "/api/provider/learners": {
      get: {
        tags: ["Provider"],
        operationId: "listProviderLearners",
        summary: "Veterans on the provider's pathways",
        description: "Only display names and progress, never profiles.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Learners, newest first", content: json({ type: "object", properties: { learners: { type: "array", items: ref("Learner") } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only skilling-provider accounts see learners"),
        },
      },
      patch: {
        tags: ["Provider"],
        operationId: "confirmCompletion",
        summary: "Confirm a completion a veteran reported",
        description: "Only on the provider's own pathways, and only once the veteran reported the completion (`409` otherwise).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["enrollmentId", "confirmed"], properties: { enrollmentId: { type: "integer" }, confirmed: { type: "boolean", enum: [true] } } }, { enrollmentId: 3, confirmed: true }) },
        responses: {
          "200": { description: "Updated learners", content: json({ type: "object", properties: { learners: { type: "array", items: ref("Learner") } } }) },
          "400": errorResponse("enrollmentId and confirmed: true are required"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only skilling-provider accounts confirm completions"),
          "404": errorResponse("Learner not found on your pathways"),
          "409": errorResponse("The learner has not reported a completion yet"),
        },
      },
    },
    "/api/support": {
      get: {
        tags: ["Support"],
        operationId: "listSupportResources",
        summary: "Open support resources for veterans and families",
        description: "Filter with `category` and `q`. Veterans also receive the requests they already made. No contact details are ever published.",
        security: [{ SessionCookie: [] }],
        parameters: [
          { name: "category", in: "query", required: false, schema: { type: "string", enum: ["COUNSELLING", "LEGAL_AID", "WELFARE", "HOUSING", "HEALTH", "EMPLOYMENT_SUPPORT", "EDUCATION"] } },
          { name: "q", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Open resources", content: json({ type: "object", properties: { resources: { type: "array", items: ref("SupportResource") }, requests: { type: "array", items: { type: "object", properties: { resourceId: { type: "string" }, status: { type: "string", enum: ["NEW", "ACKNOWLEDGED"] } } } } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veterans and their families use the support network"),
        },
      },
    },
    "/api/support/request": {
      post: {
        tags: ["Support"],
        operationId: "requestSupport",
        summary: "Ask a support organisation for help",
        description: "A veteran sends one short message per resource. The message is OPSEC-scanned (`422` with `findings`) and scam-scanned. At most 10 a day (`429`).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["resourceId"], properties: { resourceId: { type: "string" }, message: { type: "string", maxLength: 500 } } }, { resourceId: "support-welfare-1", message: "I would like help with resettlement paperwork." }) },
        responses: {
          "201": { description: "Request created", content: json({ type: "object", properties: { created: { type: "boolean" }, resourceId: { type: "string" } } }) },
          "200": { description: "Already requested", content: json({ type: "object", properties: { created: { type: "boolean" }, resourceId: { type: "string" } } }) },
          "400": errorResponse("Invalid resourceId or message"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veterans can ask for support"),
          "404": errorResponse("Resource not found or closed"),
          "422": errorResponse("Message contains sensitive content or looks like a scam"),
          "429": errorResponse("Daily limit reached"),
        },
      },
    },
    "/api/organization/resources": {
      get: {
        tags: ["Organisation"],
        operationId: "listOrganizationResources",
        summary: "The organisation's resources with request counts",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Resources", content: json({ type: "object", properties: { organisation: { type: "string" }, resources: { type: "array", items: { type: "object", properties: { resource: ref("SupportResource"), requests: { type: "integer" }, newRequests: { type: "integer" } } } } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only support-organisation accounts"),
        },
      },
      post: {
        tags: ["Organisation"],
        operationId: "postOrganizationResource",
        summary: "Post a support resource",
        description: "Needs a verified account. Links, phone numbers, emails and requests for money are refused (`422`). At most 10 per day (`429`).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["title", "category", "city", "description"], properties: { title: { type: "string" }, category: { type: "string", enum: ["COUNSELLING", "LEGAL_AID", "WELFARE", "HOUSING", "HEALTH", "EMPLOYMENT_SUPPORT", "EDUCATION"] }, city: { type: "string" }, description: { type: "string" } } }, { title: "Pension and records help desk", category: "LEGAL_AID", city: "Pune", description: "Volunteer ex-servicemen help families with pension and records paperwork." }) },
        responses: {
          "201": { description: "The new resource", content: json({ type: "object", properties: { resource: ref("SupportResource") } }) },
          "400": errorResponse("Validation error"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Not an organisation account, or not verified"),
          "422": errorResponse("The text looks like a scam"),
          "429": errorResponse("Daily limit reached"),
        },
      },
      patch: {
        tags: ["Organisation"],
        operationId: "setOrganizationResourceStatus",
        summary: "Close or reopen a resource",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["resourceId", "status"], properties: { resourceId: { type: "string" }, status: { type: "string", enum: ["OPEN", "CLOSED"] } } }) },
        responses: {
          "200": { description: "Updated resource", content: json({ type: "object", properties: { resource: ref("SupportResource") } }) },
          "400": errorResponse("resourceId and status are required"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only support-organisation accounts"),
          "404": errorResponse("Resource not found for your account"),
        },
      },
    },
    "/api/organization/requests": {
      get: {
        tags: ["Organisation"],
        operationId: "listOrganizationRequests",
        summary: "Requests for the organisation's resources",
        description: "Display name and the message the veteran chose to send, nothing else.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Requests, newest first", content: json({ type: "object", properties: { requests: { type: "array", items: ref("SupportRequest") } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only support-organisation accounts"),
        },
      },
      patch: {
        tags: ["Organisation"],
        operationId: "acknowledgeSupportRequest",
        summary: "Mark a request as seen",
        description: "Notifies the veteran (notification kind `SUPPORT_UPDATE`).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["requestId", "status"], properties: { requestId: { type: "integer" }, status: { type: "string", enum: ["ACKNOWLEDGED"] } } }, { requestId: 1, status: "ACKNOWLEDGED" }) },
        responses: {
          "200": { description: "Updated requests", content: json({ type: "object", properties: { requests: { type: "array", items: ref("SupportRequest") } } }) },
          "400": errorResponse("requestId and status ACKNOWLEDGED are required"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only support-organisation accounts"),
          "404": errorResponse("Request not found for your organisation"),
        },
      },
    },
    "/api/family": {
      get: {
        tags: ["Family"],
        operationId: "getFamilyHub",
        summary: "Read the family transition checklist (privacy-gated)",
        description:
          "The veteran always sees everything. A family account sees only the veteran it follows, and only while the veteran's sharing lock is ON; otherwise `tasks` and `progress` are `null`. The server withholds the data, not just the interface.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Hub snapshot", content: json(ref("FamilyHub")) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Employers cannot view a family checklist"),
          "404": errorResponse("No veteran is linked to this account"),
        },
      },
      patch: {
        tags: ["Family"],
        operationId: "updateFamilyHub",
        summary: "Tick a checklist item and/or change the sharing lock",
        description: "Veteran only. Send `taskId` with `done`, `shareFamilyProgress`, or both.",
        security: [{ SessionCookie: [] }],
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
          "401": errorResponse("Not signed in, or the session expired"),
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
        description: "Every counter is derived from the `impact_events` table. Aggregate counts only; any signed-in account may call it.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Impact snapshot", content: json(ref("ImpactResponse")) },
          "401": errorResponse("Not signed in, or the session expired"),
        },
      },
    },
    "/api/employer/jobs": {
      get: {
        tags: ["Employer"],
        operationId: "listEmployerRoles",
        summary: "The company's roles with applicant counts",
        description: "Employer accounts only. Roles are the jobs whose employer name matches the account's company, open ones first. Never another company's roles.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Company and its roles", content: json({ type: "object", properties: { company: { type: "string" }, roles: { type: "array", items: ref("ManagedRole") } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only employer accounts manage roles"),
        },
      },
      post: {
        tags: ["Employer"],
        operationId: "postEmployerRole",
        summary: "Post a new role for the company",
        description: "The role is shown to veterans labelled as employer-posted: `verified` false, `zeroFeeVerified` false. Skills must come from the platform vocabulary (3 to 8).",
        security: [{ SessionCookie: [] }],
        requestBody: {
          required: true,
          content: json(ref("RoleInput"), {
            title: "Depot Operations Manager",
            location: "Nagpur",
            sector: "Logistics",
            familyId: "SUPPLY_CHAIN",
            requiredSkills: ["Warehouse Operations", "Inventory Management", "Team Leadership"],
            salaryRangeLpa: "10-15",
          }),
        },
        responses: {
          "201": { description: "The new role", content: json({ type: "object", properties: { job: ref("Job") } }) },
          "400": errorResponse("Validation error; the message names the field"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only employer accounts can post roles"),
        },
      },
      patch: {
        tags: ["Employer"],
        operationId: "setEmployerRoleStatus",
        summary: "Close or reopen a role",
        description: "A closed role disappears from veterans' matches and can take no new applications or invites. Own company only.",
        security: [{ SessionCookie: [] }],
        requestBody: {
          required: true,
          content: json({ type: "object", required: ["jobId", "status"], properties: { jobId: { type: "string" }, status: { type: "string", enum: ["OPEN", "CLOSED"] } } }, { jobId: "job-tatalogistics-transport", status: "CLOSED" }),
        },
        responses: {
          "200": { description: "The updated role", content: json({ type: "object", properties: { job: ref("Job") } }) },
          "400": errorResponse("jobId and status OPEN or CLOSED are required"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only employer accounts can change roles"),
          "404": errorResponse("Role not found for your company"),
        },
      },
    },
    "/api/employer/applications": {
      get: {
        tags: ["Employer"],
        operationId: "listEmployerApplications",
        summary: "Applications to the company's roles",
        description: "Each applicant includes their current profile (applying shares it with the employer) and their skill match against that role. Only applications to this company's roles.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Applicants, newest first", content: json({ type: "object", properties: { applications: { type: "array", items: ref("Applicant") } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only employer accounts review applications"),
        },
      },
      patch: {
        tags: ["Employer"],
        operationId: "moveEmployerApplication",
        summary: "Shortlist, interview or decline an application",
        description:
          "Allowed steps: SUBMITTED to SHORTLISTED or DECLINED; SHORTLISTED to INTERVIEW or DECLINED; INTERVIEW to DECLINED. Any other move returns `409`. The veteran is notified of each decision.",
        security: [{ SessionCookie: [] }],
        requestBody: {
          required: true,
          content: json({ type: "object", required: ["applicationId", "status"], properties: { applicationId: { type: "integer" }, status: { type: "string", enum: ["SHORTLISTED", "INTERVIEW", "DECLINED"] } } }, { applicationId: 4, status: "SHORTLISTED" }),
        },
        responses: {
          "200": { description: "The updated applicant", content: json({ type: "object", properties: { applicant: ref("Applicant") } }) },
          "400": errorResponse("applicationId and a valid status are required"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only employer accounts review applications"),
          "404": errorResponse("Application not found for your company"),
          "409": errorResponse("That move is not allowed from the application's current status"),
        },
      },
    },
    "/api/notifications": {
      get: {
        tags: ["Notifications"],
        operationId: "getNotifications",
        summary: "The signed-in veteran's alerts and unread count",
        description:
          "Veteran accounts only, and only their own alerts, newest first. An alert is created automatically when an employer sends the veteran an interview invite (once per employer, job and veteran) and whenever an employer shortlists, interviews or declines one of their applications.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Alerts and unread count", content: json(ref("NotificationsResponse")) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veterans have notifications"),
        },
      },
      post: {
        tags: ["Notifications"],
        operationId: "markNotificationsRead",
        summary: "Mark one alert, or all alerts, as read",
        description: "Send `{ \"id\": 12 }` for one alert or `{ \"all\": true }` for every unread alert. Only the veteran's own rows are touched.",
        security: [{ SessionCookie: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", properties: { id: { type: "integer", minimum: 1 }, all: { type: "boolean" } } },
              examples: { one: { summary: "One alert", value: { id: 12 } }, all: { summary: "All alerts", value: { all: true } } },
            },
          },
        },
        responses: {
          "200": { description: "Updated alerts and unread count", content: json(ref("NotificationsResponse")) },
          "400": errorResponse("Neither id nor all was sent"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veterans have notifications"),
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        operationId: "login",
        summary: "Sign in with email and password",
        description:
          "Verifies credentials and sets an HttpOnly `sm_session` cookie. After 5 failed attempts for an email the account is locked for 15 minutes (`429` with `Retry-After`). Wrong email and wrong password give the same `401`.",
        requestBody: {
          required: true,
          content: json(
            {
              type: "object",
              required: ["email", "password"],
              properties: { email: { type: "string", format: "email" }, password: { type: "string", maxLength: 128 } },
            },
            { email: "rajesh.veteran@secondmission.in", password: "demo1234" },
          ),
        },
        responses: {
          "200": { description: "Signed in user", content: json({ type: "object" }) },
          "400": errorResponse("Missing email or password"),
          "401": errorResponse("Invalid credentials"),
          "429": errorResponse("Too many failed attempts; retry after the number of seconds in Retry-After"),
        },
      },
    },
    "/api/auth/register": {
      post: {
        tags: ["Auth"],
        operationId: "register",
        summary: "Register a new account",
        description:
          "Creates the account (scrypt-hashed password) and signs it in. A **veteran** account gets its own empty profile and family checklist (family sharing starts OFF). A **family** account must give `veteranEmail`, the email of an existing veteran account, and follows only that veteran. Throwaway email domains and the honeypot field are refused (`400`). **Employer** accounts start `PENDING` (see `verification`) and own no profile; they must give a `company` and then manage that company's roles and applications.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "email", "password"],
                properties: {
                  name: { type: "string", minLength: 2, maxLength: 60 },
                  email: { type: "string", format: "email", maxLength: 254 },
                  password: { type: "string", minLength: 8, maxLength: 128 },
                  role: { type: "string", enum: ["veteran", "employer", "family"], default: "veteran" },
                  veteranEmail: { type: "string", format: "email", description: "Required when role is family." },
                  website: { type: "string", description: "Honeypot: leave empty. Any value is refused." },
                  company: { type: "string", minLength: 2, maxLength: 80, description: "Required when role is employer. The company whose roles and applications the account manages." },
                },
              },
              examples: {
                veteran: { summary: "New veteran", value: { name: "Meera K.", email: "meera@example.com", password: "a-long-password", role: "veteran" } },
                family: { summary: "Family member", value: { name: "Ravi K.", email: "ravi@example.com", password: "a-long-password", role: "family", veteranEmail: "meera@example.com" } },
              },
            },
          },
        },
        responses: {
          "201": { description: "Registered user", content: json({ type: "object" }) },
          "400": errorResponse("Validation error"),
          "404": errorResponse("Family account: no veteran uses that email"),
          "409": errorResponse("Email already exists"),
          "429": errorResponse("Too many sign-ups from this connection (8 per hour)"),
        },
      },
    },
    "/api/auth/logout-all": {
      post: {
        tags: ["Auth"],
        operationId: "logoutEverywhere",
        summary: "Sign out on every device",
        description: "Deletes every session of the signed-in account, this one included, and clears the cookie.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "All sessions ended", content: json({ type: "object", properties: { ok: { type: "boolean" }, sessionsEnded: { type: "integer" } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
        },
      },
    },
    "/api/account/preferences": {
      get: {
        tags: ["Trust"],
        operationId: "getContactPreferences",
        summary: "A veteran's contact preferences",
        description: "Veteran only: whether employers may invite them, and the employers they blocked.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Preferences", content: json(ref("ContactPreferences")) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veterans have contact preferences"),
        },
      },
      patch: {
        tags: ["Trust"],
        operationId: "setContactPreferences",
        summary: "Pause or resume employer invites",
        description: "While paused the veteran is hidden from the employer candidate list and employers cannot invite them (`403`).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["invitesOpen"], properties: { invitesOpen: { type: "boolean" } } }, { invitesOpen: false }) },
        responses: {
          "200": { description: "Updated preferences", content: json(ref("ContactPreferences")) },
          "400": errorResponse("invitesOpen must be a boolean"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veterans have contact preferences"),
        },
      },
    },
    "/api/invites/block": {
      post: {
        tags: ["Trust"],
        operationId: "blockInviteSender",
        summary: "Block, and optionally report, the sender of an invite",
        description: "Veteran only, and only for an invite they received. A blocked employer can no longer invite this veteran. With `report: true` the account is also reported to the admins; three reports from different veterans suspend it (verification `REJECTED`) until an admin reviews it.",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["applicationId"], properties: { applicationId: { type: "integer" }, report: { type: "boolean" }, reason: { type: "string", maxLength: 300 } } }, { applicationId: 5, report: true, reason: "Asked me to pay a fee" }) },
        responses: {
          "200": { description: "Blocked", content: json({ type: "object", properties: { blocked: { type: "boolean" }, reported: { type: "boolean" }, blockedEmployers: { type: "array", items: ref("BlockedEmployer") } } }) },
          "400": errorResponse("applicationId must be an integer"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veterans can block or report"),
          "404": errorResponse("Invite not found"),
        },
      },
      delete: {
        tags: ["Trust"],
        operationId: "unblockEmployer",
        summary: "Lift a block",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["employerId"], properties: { employerId: { type: "string" } } }, { employerId: "user-…" }) },
        responses: {
          "200": { description: "Remaining blocks", content: json({ type: "object", properties: { blockedEmployers: { type: "array", items: ref("BlockedEmployer") } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only veterans can change blocks"),
          "404": errorResponse("That employer is not blocked"),
        },
      },
    },
    "/api/admin/accounts": {
      get: {
        tags: ["Trust"],
        operationId: "listAccountsForReview",
        summary: "Accounts waiting for verification, and reported accounts",
        description: "Admin only.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Review queues", content: json({ type: "object", properties: { pending: { type: "array", items: ref("ReviewAccount") }, reported: { type: "array", items: ref("ReviewAccount") } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only admins review accounts"),
        },
      },
      patch: {
        tags: ["Trust"],
        operationId: "verifyAccount",
        summary: "Verify or reject an employer, provider or organisation account",
        description: "Admin only. Until an account is `VERIFIED` it cannot post roles or send invites (`403` with `verification`).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["userId", "verification"], properties: { userId: { type: "string" }, verification: { type: "string", enum: ["VERIFIED", "REJECTED"] } } }, { userId: "user-…", verification: "VERIFIED" }) },
        responses: {
          "200": { description: "Updated account", content: json({ type: "object", properties: { account: ref("Account") } }) },
          "400": errorResponse("userId and a valid verification are required"),
          "401": errorResponse("Not signed in, or the session expired"),
          "403": errorResponse("Only admins review accounts"),
          "404": errorResponse("No organisation account with that id"),
        },
      },
    },
    "/api/account": {
      get: {
        tags: ["Account"],
        operationId: "getAccount",
        summary: "The signed-in account's details",
        description: "Any account type. Returns identity, company (employers), and for a family account the veteran it follows. Never returns the password hash.",
        security: [{ SessionCookie: [] }],
        responses: {
          "200": { description: "Account details", content: json({ type: "object", properties: { account: ref("Account"), following: { type: "object", properties: { displayName: { type: "string" } } } } }) },
          "401": errorResponse("Not signed in, or the session expired"),
        },
      },
      patch: {
        tags: ["Account"],
        operationId: "updateAccount",
        summary: "Change the display name",
        description: "Email, account type and company are fixed after registration.",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["name"], properties: { name: { type: "string", minLength: 2, maxLength: 60 } } }, { name: "Rajesh Nair" }) },
        responses: {
          "200": { description: "Updated account", content: json({ type: "object", properties: { account: ref("Account") } }) },
          "400": errorResponse("Name must be 2 to 60 characters"),
          "401": errorResponse("Not signed in, or the session expired"),
        },
      },
      delete: {
        tags: ["Account"],
        operationId: "deleteAccount",
        summary: "Permanently delete the account",
        description:
          "Needs the current password and `confirm: \"DELETE\"`. A veteran's profile, applications, mentor requests, notifications, checklist and activity are deleted with it; family accounts that followed them stay, unlinked. An employer's posted roles are closed. Wrong passwords count towards the sign-in lockout (`429`).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["password", "confirm"], properties: { password: { type: "string" }, confirm: { type: "string", enum: ["DELETE"] } } }, { password: "your-password", confirm: "DELETE" }) },
        responses: {
          "200": { description: "Deleted; the session cookie is cleared", content: json({ type: "object", properties: { ok: { type: "boolean" }, deleted: { type: "boolean" } } }) },
          "400": errorResponse("The confirmation text is missing or wrong"),
          "401": errorResponse("Not signed in, or the password is incorrect"),
          "429": errorResponse("Too many failed attempts"),
        },
      },
    },
    "/api/account/password": {
      post: {
        tags: ["Account"],
        operationId: "changePassword",
        summary: "Change the password",
        description: "Needs the current password. Every other session of the account is signed out; the one in use stays. Wrong current passwords count towards the sign-in lockout (`429`).",
        security: [{ SessionCookie: [] }],
        requestBody: { required: true, content: json({ type: "object", required: ["currentPassword", "newPassword"], properties: { currentPassword: { type: "string" }, newPassword: { type: "string", minLength: 8, maxLength: 128 } } }, { currentPassword: "demo1234", newPassword: "a-new-long-password" }) },
        responses: {
          "200": { description: "Changed", content: json({ type: "object", properties: { ok: { type: "boolean" }, otherSessionsSignedOut: { type: "integer" } } }) },
          "400": errorResponse("New password is the wrong length or the same as the current one"),
          "401": errorResponse("Not signed in, or the current password is incorrect"),
          "429": errorResponse("Too many failed attempts"),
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
        description: "Returns `{ user }` (with `profileId`) from the `sm_session` cookie, or `{ user: null }` when signed out. A family account also gets `following.displayName`.",
        responses: { "200": { description: "Current session user", content: json({ type: "object" }) } },
      },
    },
  },
  components: {
    securitySchemes: {
      SessionCookie: {
        type: "apiKey",
        in: "cookie",
        name: "sm_session",
        description:
          "HttpOnly session cookie set by `/api/auth/login` or `/api/auth/register`. Identity and account type come only from this cookie.",
      },
    },
    schemas: {
      Enrollment: {
        type: "object",
        required: ["courseId", "status", "confirmed"],
        properties: { courseId: { type: "string" }, status: { type: "string", enum: ["STARTED", "COMPLETED"] }, confirmed: { type: "boolean", description: "True once the provider confirmed the completion." } },
      },
      SupportResource: {
        type: "object",
        required: ["id", "title", "organisation", "category", "city", "description", "closed", "postedByOrganisation", "createdAt"],
        properties: { id: { type: "string" }, title: { type: "string" }, organisation: { type: "string" }, category: { type: "string", enum: ["COUNSELLING", "LEGAL_AID", "WELFARE", "HOUSING", "HEALTH", "EMPLOYMENT_SUPPORT", "EDUCATION"] }, city: { type: "string" }, description: { type: "string" }, closed: { type: "boolean" }, postedByOrganisation: { type: "boolean", description: "True for a resource an organisation account posted itself (unverified); false for curated illustrative data." }, createdAt: { type: "string", format: "date-time" } },
      },
      SupportRequest: {
        type: "object",
        required: ["requestId", "resourceId", "resourceTitle", "veteranName", "message", "status", "createdAt"],
        properties: { requestId: { type: "integer" }, resourceId: { type: "string" }, resourceTitle: { type: "string" }, veteranName: { type: "string", description: "Display name only." }, message: { type: "string" }, status: { type: "string", enum: ["NEW", "ACKNOWLEDGED"] }, createdAt: { type: "string", format: "date-time" } },
      },
      PathwayInput: {
        type: "object",
        required: ["title", "durationWeeks", "teachesSkills", "eligibilityNote", "cadres"],
        properties: {
          title: { type: "string", minLength: 4, maxLength: 100 },
          durationWeeks: { type: "integer", minimum: 1, maximum: 104 },
          teachesSkills: { type: "array", minItems: 1, maxItems: 6, items: { type: "string" } },
          eligibilityNote: { type: "string", minLength: 10, maxLength: 300 },
          cadres: { type: "array", minItems: 1, items: ref("Cadre") },
        },
      },
      ManagedPathway: {
        type: "object",
        required: ["course", "learners", "completed", "confirmed"],
        properties: { course: ref("Course"), learners: { type: "integer" }, completed: { type: "integer" }, confirmed: { type: "integer" } },
      },
      Learner: {
        type: "object",
        required: ["enrollmentId", "courseId", "courseTitle", "veteranName", "status", "confirmed", "startedAt", "completedAt"],
        properties: {
          enrollmentId: { type: "integer" },
          courseId: { type: "string" },
          courseTitle: { type: "string" },
          veteranName: { type: "string", description: "Display name only." },
          status: { type: "string", enum: ["STARTED", "COMPLETED"] },
          confirmed: { type: "boolean" },
          startedAt: { type: "string", format: "date-time" },
          completedAt: { type: ["string", "null"], format: "date-time" },
        },
      },
      ContactPreferences: {
        type: "object",
        required: ["invitesOpen", "blockedEmployers"],
        properties: { invitesOpen: { type: "boolean" }, blockedEmployers: { type: "array", items: ref("BlockedEmployer") } },
      },
      BlockedEmployer: { type: "object", required: ["employerId", "company"], properties: { employerId: { type: "string" }, company: { type: "string" } } },
      ReviewAccount: {
        type: "object",
        required: ["id", "name", "email", "role", "company", "verification", "createdAt", "reports"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          email: { type: "string" },
          role: { type: "string", enum: ["employer", "provider", "organization"] },
          company: { type: ["string", "null"] },
          verification: { type: "string", enum: ["PENDING", "VERIFIED", "REJECTED"] },
          createdAt: { type: "string", format: "date-time" },
          reports: { type: "integer", description: "Distinct veterans who reported the account." },
        },
      },
      Account: {
        type: "object",
        required: ["id", "name", "email", "role", "company", "profileId", "verification", "createdAt"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          email: { type: "string", format: "email" },
          role: { type: "string", enum: ["veteran", "employer", "family", "provider", "organization", "admin"] },
          company: { type: ["string", "null"], description: "Employer, provider and organisation accounts." },
          verification: { type: "string", enum: ["PENDING", "VERIFIED", "REJECTED"], description: "Employer, provider and organisation accounts start PENDING and cannot publish to veterans until VERIFIED." },
          profileId: { type: ["string", "null"], description: "A veteran's own profile, or the veteran a family account follows." },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      RoleInput: {
        type: "object",
        required: ["title", "location", "sector", "familyId", "requiredSkills", "salaryRangeLpa"],
        properties: {
          title: { type: "string", minLength: 3, maxLength: 80 },
          location: { type: "string", minLength: 2, maxLength: 60 },
          sector: { type: "string", example: "Logistics" },
          familyId: ref("CivilianRoleFamily"),
          requiredSkills: { type: "array", minItems: 3, maxItems: 8, items: { type: "string" } },
          salaryRangeLpa: { type: "string", example: "10-15", description: "Lakh rupees per year, low-high, at most 200. For a fellowship this is the stipend." },
          roleTrack: { type: "string", enum: ["FULL_TIME", "PRE_EXIT_FELLOWSHIP"], default: "FULL_TIME" },
          inclusionTags: { type: "array", maxItems: 4, items: { type: "string", enum: ["Women Veterans", "PwD-Inclusive", "GCC / Tech Fast-Track", "Agniveer-Friendly"] } },
        },
      },
      ManagedRole: {
        type: "object",
        required: ["job", "applicants", "newApplicants", "invitesSent"],
        properties: {
          job: ref("Job"),
          applicants: { type: "integer" },
          newApplicants: { type: "integer", description: "Applications still in SUBMITTED." },
          invitesSent: { type: "integer" },
        },
      },
      Applicant: {
        type: "object",
        required: ["applicationId", "status", "appliedAt", "updatedAt", "job", "scorePercent", "matchedSkills", "missingSkills", "profile"],
        properties: {
          applicationId: { type: "integer" },
          status: { type: "string", enum: ["SUBMITTED", "SHORTLISTED", "INTERVIEW", "DECLINED", "PLACED"] },
          appliedAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          job: { type: "object", properties: { id: { type: "string" }, title: { type: "string" } } },
          scorePercent: { type: "integer", minimum: 0, maximum: 100 },
          matchedSkills: { type: "array", items: { type: "string" } },
          missingSkills: { type: "array", items: { type: "string" } },
          profile: {
            type: "object",
            properties: {
              id: { type: "string" },
              displayName: { type: "string" },
              civilianTitle: { type: "string" },
              summary: { type: "string" },
              branch: { type: "string", enum: BRANCHES },
              cadre: { type: "string", enum: CADRES },
              yearsOfService: { type: "integer" },
              competencies: { type: "array", items: { type: "string" } },
              bullets: { type: "array", items: { type: "string" } },
            },
          },
        },
      },
      Notification: {
        type: "object",
        required: ["id", "kind", "title", "body", "href", "createdAt", "read"],
        properties: {
          id: { type: "integer", example: 3 },
          kind: { type: "string", enum: ["INTERVIEW_INVITE", "APPLICATION_UPDATE", "INVITE_RESPONSE", "SUPPORT_UPDATE"] },
          title: { type: "string", example: "Interview invite: Supply Chain Operations Lead" },
          body: { type: "string" },
          href: { type: "string", example: "/jobs" },
          createdAt: { type: "string", format: "date-time" },
          read: { type: "boolean" },
        },
      },
      NotificationsResponse: {
        type: "object",
        required: ["notifications", "unreadCount"],
        properties: {
          notifications: { type: "array", items: ref("Notification") },
          unreadCount: { type: "integer", example: 1 },
        },
      },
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
      Cadre: { type: "string", enum: CADRES, description: "OFFICER, JCO (Junior Commissioned Officer), OR (Other Ranks) or AGNIVEER (4-year short-service exit; yearsOfService at most 4)" },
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
        required: ["familyId", "title", "fitPercent", "rationale", "ncoCode", "ncoTitle"],
        properties: {
          familyId: ref("CivilianRoleFamily"),
          title: { type: "string" },
          fitPercent: { type: "integer", minimum: 0, maximum: 97 },
          rationale: { type: "string" },
          ncoCode: { type: "string", example: "1324", description: "Nearest National Classification of Occupations (NCO-2015) 4-digit group. Indicative." },
          ncoTitle: { type: "string", example: "Supply, Distribution and Related Managers" },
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
        required: ["id", "title", "employer", "location", "sector", "familyId", "requiredSkills", "salaryRangeLpa", "verified", "closed", "postedByEmployer", "roleTrack", "inclusionTags", "sourceType", "lastVerifiedAt", "zeroFeeVerified", "sourceUrl"],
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
          closed: { type: "boolean", description: "Closed roles are hidden from veterans and take no applications or invites." },
          postedByEmployer: { type: "boolean", description: "True for a role an employer account posted itself: not verified by SecondMission, fee status unverified." },
          roleTrack: { type: "string", enum: ["FULL_TIME", "PRE_EXIT_FELLOWSHIP"], description: "FULL_TIME, or a 12-week PRE_EXIT_FELLOWSHIP that a serving person can start about 180 days before leaving." },
          inclusionTags: { type: "array", items: { type: "string", enum: ["Women Veterans", "PwD-Inclusive", "GCC / Tech Fast-Track", "Agniveer-Friendly"] } },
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
        required: ["id", "title", "provider", "durationWeeks", "teachesSkills", "eligibilityNote", "cadres", "postedByProvider", "closed", "creditBridge", "sourceType", "lastVerifiedAt", "zeroFeeVerified"],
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
          postedByProvider: { type: "boolean", description: "True for a pathway a provider account posted itself: unverified, fee status unverified." },
          closed: { type: "boolean" },
          creditBridge: { type: ["string", "null"], description: "Indicative NSQF / IGNOU credit bridge to a degree or diploma (for example for the 4-year Agniveer exit), or null." },
          sourceUrl: { type: ["string", "null"], description: "Official course or portal URL when verified, or null." },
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
        required: ["id", "jobId", "status", "interviewMode", "proposedWindow"],
        properties: {
          id: { type: "integer" },
          jobId: { type: "string" },
          status: { type: "string", enum: ["SUBMITTED", "SHORTLISTED", "INTERVIEW", "DECLINED", "ACCEPTED", "PLACED"] },
          interviewMode: { type: ["string", "null"], enum: ["VIDEO", "ONSITE", "PHONE", null], description: "On an employer invite: how the interview will be held." },
          proposedWindow: { type: ["string", "null"], description: "On an employer invite: the proposed time window, plain text." },
        },
      },
      MatchesResponse: {
        type: "object",
        required: ["heldSkills", "gapSkills", "jobs", "jobBridges", "catalogue", "courses", "mentors", "applications", "invites", "startedCourseIds", "requestedMentorIds", "requestedMentors", "enrollments"],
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
          enrollments: { type: "array", items: ref("Enrollment"), description: "Progress on every pathway the veteran started." },
          requestedMentorIds: { type: "array", items: { type: "string" } },
          requestedMentors: { type: "array", items: { type: "object", required: ["mentorId", "sessionType"], properties: { mentorId: { type: "string" }, sessionType: { type: "string", enum: ["CAREER_CHAT", "MOCK_INTERVIEW", "RESUME_REVIEW", "ONBOARDING_BUDDY"] } } }, description: "The same requests with the session type asked for." },
        },
      },
      ApplicationRequest: {
        type: "object",
        required: ["jobId"],
        properties: {
          jobId: { type: "string", description: "A verified job id", example: "job-flipkart-scm" },
          kind: { type: "string", enum: ["APPLICATION"], description: "Optional; veterans can only submit applications." },
          veteranId: { type: "string", description: "Employer only: the published, consenting veteran to invite", example: "vet-peer-1" },
          interviewMode: { type: "string", enum: ["VIDEO", "ONSITE", "PHONE"], description: "Employer invite only, optional: how the interview will be held." },
          proposedWindow: { type: "string", minLength: 3, maxLength: 80, description: "Employer invite only, optional: a short time window such as \"Next Tue–Thu, 11:00–13:00 IST\". OPSEC-scanned (`422` if flagged).", example: "Next Tue–Thu, 11:00–13:00 IST" },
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
          status: { type: "string", enum: ["PLACED", "ACCEPTED", "DECLINED"] },
        },
      },
      PlacementResponse: {
        type: "object",
        required: ["applicationId", "status"],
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
          sessionType: { type: "string", enum: ["CAREER_CHAT", "MOCK_INTERVIEW", "RESUME_REVIEW", "ONBOARDING_BUDDY"], default: "CAREER_CHAT", description: "What the veteran wants help with." },
        },
      },
      MentorRequestResponse: {
        type: "object",
        required: ["created", "mentorId", "sessionType"],
        properties: { created: { type: "boolean" }, mentorId: { type: "string" }, sessionType: { type: "string", enum: ["CAREER_CHAT", "MOCK_INTERVIEW", "RESUME_REVIEW", "ONBOARDING_BUDDY"] } },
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
          category: { type: "string", enum: ["HOUSING", "SCHOOLING", "HEALTHCARE", "ADMIN", "FINANCE", "SPOUSE_CAREER"] },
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
          spousePathways: {
            type: ["array", "null"],
            description: "Curated, remote-friendly and flexible career and skilling pathways for military spouses and dependents. Withheld (null) together with the checklist. Guidance, not live listings.",
            items: {
              type: "object",
              required: ["id", "title", "mode", "summary", "firstSteps", "whyItFits"],
              properties: {
                id: { type: "string", example: "spouse-remote-freelance" },
                title: { type: "string" },
                mode: { type: "string", enum: ["REMOTE", "FLEXIBLE", "SKILLING"] },
                summary: { type: "string" },
                firstSteps: { type: "array", items: { type: "string" } },
                whyItFits: { type: "string" },
              },
            },
          },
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
        required: ["metrics", "context", "saas", "catalog"],
        properties: {
          opsecByCategory: { type: "object", additionalProperties: { type: "integer" }, description: "Caught sensitive terms per OPSEC category (SERVICE_NUMBER, UNIT_FORMATION, OPERATIONAL_TERM, LOCATION, PERSONAL_DATA)." },
          metrics: {
            type: "object",
            required: ["employerConnections", "pathwaysStarted", "interviewsScheduled", "placementsReported", "mentorRequests", "opsecRedactions"],
            properties: {
              opsecRedactions: { type: "integer", description: "Sensitive terms the OPSEC shield caught in the translator and profile saves. Anonymous: only a count per category is kept, never the text or the veteran." },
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
          catalog: {
            type: "object",
            required: ["jobsCount", "coursesCount", "totalListings", "zeroFeeCount", "zeroFeePercent", "latestVerifiedAt", "bySource"],
            properties: {
              jobsCount: { type: "integer" },
              coursesCount: { type: "integer" },
              totalListings: { type: "integer" },
              zeroFeeCount: { type: "integer" },
              zeroFeePercent: { type: "integer" },
              latestVerifiedAt: { type: ["string", "null"] },
              bySource: {
                type: "array",
                items: {
                  type: "object",
                  required: ["sourceType", "label", "count"],
                  properties: {
                    sourceType: { type: "string", enum: ["partner_feed", "dgr_reference", "curated_demo"] },
                    label: { type: "string" },
                    count: { type: "integer" },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

export type OpenApiSpec = typeof openApiSpec;
