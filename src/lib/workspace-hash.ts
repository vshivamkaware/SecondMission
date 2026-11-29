export type WorkspaceTabId = "translator" | "resume" | "jobs" | "courses" | "mentors" | "family";

export interface HashTarget {
  tab: WorkspaceTabId;
  /** Element id to scroll to once the section is visible. */
  scrollTo: string;
}

/**
 * In-page anchors that open a Veteran Workspace section from the sidebar or landing page.
 */
const TARGETS: Record<string, HashTarget> = {
  workspace: { tab: "translator", scrollTo: "workspace" },
  "skill-translator": { tab: "translator", scrollTo: "workspace" },
  "resume-studio": { tab: "resume", scrollTo: "workspace" },
  "verified-jobs": { tab: "jobs", scrollTo: "workspace" },
  reskilling: { tab: "courses", scrollTo: "workspace" },
  mentors: { tab: "mentors", scrollTo: "workspace" },
  "family-hub": { tab: "family", scrollTo: "workspace" },
};

/** Maps a location hash ("#verified-jobs" or "verified-jobs") to a workspace target, or null if unrelated. */
export function resolveWorkspaceHash(hash: string): HashTarget | null {
  const id = hash.replace(/^#/, "");
  return Object.hasOwn(TARGETS, id) ? TARGETS[id] : null;
}
