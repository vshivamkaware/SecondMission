/**
 * Curated, remote-friendly and flexible career and skilling pathways for military spouses and dependents.
 * This is guidance, not a live listing: no vacancies, no promises, and every entry tells the reader to confirm
 * current terms. Pure data with no network access, like the rest of the catalogue.
 */

export type SpousePathwayMode = "REMOTE" | "FLEXIBLE" | "SKILLING";

export interface SpousePathway {
  id: string;
  title: string;
  mode: SpousePathwayMode;
  summary: string;
  /** Concrete first steps, written so they can be done this week. */
  firstSteps: string[];
  /** Why it suits a family that relocates. */
  whyItFits: string;
}

export const SPOUSE_MODE_LABEL: Record<SpousePathwayMode, string> = {
  REMOTE: "Remote-friendly",
  FLEXIBLE: "Flexible hours",
  SKILLING: "Skilling",
};

export const SPOUSE_PATHWAYS_NOTE =
  "Curated guidance, not live job listings. Programmes, eligibility and fees change, so confirm current terms with the provider before you commit. Never pay anyone to get a job.";

export const SPOUSE_PATHWAYS: readonly SpousePathway[] = [
  {
    id: "spouse-remote-freelance",
    title: "Remote freelancing",
    mode: "REMOTE",
    summary: "Writing, translation, data entry, bookkeeping or virtual assistance for clients anywhere, paid per project.",
    firstSteps: ["Pick one service you can already do well", "Prepare two or three work samples", "Register on a freelancing platform and set a clear rate", "Agree scope and payment before starting any job"],
    whyItFits: "Moves with the family: all you need is a laptop and a connection.",
  },
  {
    id: "spouse-online-tutoring",
    title: "Online tutoring and teaching",
    mode: "REMOTE",
    summary: "School subjects, languages, music or exam preparation taught over video, on hours you choose.",
    firstSteps: ["List the subjects and levels you can teach", "Try a few trial sessions with families you know", "Join a tutoring platform or build a small student group", "Keep simple records of sessions and payments"],
    whyItFits: "Teaching hours can fit around school runs, and the same students can continue after a posting changes.",
  },
  {
    id: "spouse-digital-skilling",
    title: "Free and low-cost digital skilling",
    mode: "SKILLING",
    summary: "National online learning platforms such as SWAYAM and NPTEL, and the Skill India Digital Hub, offer short courses with certificates.",
    firstSteps: ["Choose one skill with demand: data entry, spreadsheets, digital marketing, basic accounting or coding", "Enrol in one course and block fixed study hours", "Finish it and save the certificate", "Add the skill to a simple one-page resume"],
    whyItFits: "Certificates travel with you, and a short course is a realistic first step during a posting.",
  },
  {
    id: "spouse-welfare-association",
    title: "Welfare association skill centres",
    mode: "FLEXIBLE",
    summary: "The Army, Navy and Air Force wives' welfare associations run skill and livelihood programmes at many stations.",
    firstSteps: ["Ask the station welfare office which programmes run now", "Join one class that matches your interest", "Ask about selling or exhibiting what you make", "Meet other families who have moved before"],
    whyItFits: "Built for service families, so timings and support usually account for postings. Availability varies by station.",
  },
  {
    id: "spouse-job-portals",
    title: "National Career Service and part-time job boards",
    mode: "REMOTE",
    summary: "Register on the National Career Service portal and filter job boards for work-from-home and part-time roles.",
    firstSteps: ["Create a profile and upload a one-page resume", "Filter for work-from-home or part-time", "Check each employer before applying and never pay a fee", "Set up alerts for the two roles you want most"],
    whyItFits: "Remote and part-time roles let you keep working through a change of station.",
  },
  {
    id: "spouse-home-business",
    title: "Home-based micro-business",
    mode: "FLEXIBLE",
    summary: "Tailoring, catering, crafts, baking or reselling, started small and run from home.",
    firstSteps: ["Start with one product and a few known customers", "Keep a notebook of costs and sales", "Ask your bank about small-business loan schemes such as PM MUDRA Yojana and read the terms", "Sell through family, friends and local groups first"],
    whyItFits: "You set the pace, and the business can move with the family or pause during a move.",
  },
];
