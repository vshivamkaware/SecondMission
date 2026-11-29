/**
 * The hiring pipeline shared by the API, the employer workspace and the veteran's job cards.
 * Pure data and functions: no database, no React.
 *
 * An APPLICATION (a veteran applied to a job) moves: SUBMITTED -> SHORTLISTED -> INTERVIEW, or to DECLINED
 * from any open step. The veteran can report PLACED at any time.
 * An EMPLOYER_INVITE (an employer invited a veteran) starts SUBMITTED, and the veteran answers ACCEPTED or DECLINED.
 */

export type ApplicationStatus = "SUBMITTED" | "SHORTLISTED" | "INTERVIEW" | "DECLINED" | "ACCEPTED" | "PLACED";

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  SUBMITTED: "New",
  SHORTLISTED: "Shortlisted",
  INTERVIEW: "Interview",
  DECLINED: "Declined",
  ACCEPTED: "Accepted",
  PLACED: "Placed",
};

/** What the veteran sees for their own application. */
export const VETERAN_APPLICATION_LABEL: Record<ApplicationStatus, string> = {
  SUBMITTED: "Applied: waiting for the employer",
  SHORTLISTED: "Shortlisted by the employer",
  INTERVIEW: "Moved to interview",
  DECLINED: "Not taken forward",
  ACCEPTED: "Accepted",
  PLACED: "Placement reported",
};

/** What the employer sees for an invite they sent. */
export const INVITE_LABEL: Record<ApplicationStatus, string> = {
  SUBMITTED: "Awaiting reply",
  SHORTLISTED: "Awaiting reply",
  INTERVIEW: "Awaiting reply",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  PLACED: "Placed",
};

export type EmployerMove = "SHORTLISTED" | "INTERVIEW" | "DECLINED";

const EMPLOYER_TRANSITIONS: Record<string, readonly EmployerMove[]> = {
  SUBMITTED: ["SHORTLISTED", "DECLINED"],
  SHORTLISTED: ["INTERVIEW", "DECLINED"],
  INTERVIEW: ["DECLINED"],
};

/** The next steps an employer may take from a status. Terminal statuses (DECLINED, PLACED) allow none. */
export function employerMoves(from: string): readonly EmployerMove[] {
  return Object.hasOwn(EMPLOYER_TRANSITIONS, from) ? EMPLOYER_TRANSITIONS[from] : [];
}

export function canEmployerMove(from: string, to: string): boolean {
  return (employerMoves(from) as readonly string[]).includes(to);
}

/** A veteran answers an invite only while it is still open. */
export function canVeteranRespond(from: string, to: string): boolean {
  return from === "SUBMITTED" && (to === "ACCEPTED" || to === "DECLINED");
}

export function isApplicationStatus(value: unknown): value is ApplicationStatus {
  return typeof value === "string" && Object.hasOwn(STATUS_LABEL, value);
}

/** Plain-language message sent to the veteran when an employer moves their application. */
export function veteranMessage(move: EmployerMove, jobTitle: string, employer: string): { title: string; body: string } {
  const role = `${jobTitle} at ${employer}`;
  switch (move) {
    case "SHORTLISTED":
      return { title: `Shortlisted: ${jobTitle}`, body: `${employer} shortlisted your application for ${role}. Keep an eye out for the next step.` };
    case "INTERVIEW":
      return { title: `Interview stage: ${jobTitle}`, body: `${employer} moved your application for ${role} to the interview stage.` };
    case "DECLINED":
      return { title: `Application update: ${jobTitle}`, body: `${employer} is not taking your application for ${role} forward. Other roles may still fit your skills.` };
  }
}
