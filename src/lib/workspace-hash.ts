export type WorkspaceTabId = "studio" | "jobs" | "courses" | "mentors" | "family";

export interface HashTarget {
  tab: WorkspaceTabId;
  /** Element id to scroll to once the tab is visible. */
  scrollTo: string;
}

/**
 * In-page anchors that open a Veteran Workspace tab, so landing-page links can
 * point straight at a feature (for example "/#verified-jobs").
 */
const TARGETS: Record<string, HashTarget> = {
  workspace: { tab: "studio", scrollTo: "workspace" },
  "skill-translator": { tab: "studio", scrollTo: "skill-translator" },
  "resume-studio": { tab: "studio", scrollTo: "resume-studio" },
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
