import type { Job, RoleTrack } from "../types/domain";

export type TrackFilter = "ALL" | RoleTrack;

/**
 * Track and inclusion filter for the veteran's job list. A track filter keeps only that track. Tag filters are
 * "any of": a job passes when it carries at least one selected tag, so choosing two tags widens rather than narrows.
 */
export function matchesTrackAndTags(job: { roleTrack: Job["roleTrack"]; inclusionTags: readonly string[] }, track: TrackFilter, tags: readonly string[]): boolean {
  if (track !== "ALL" && job.roleTrack !== track) return false;
  if (tags.length > 0 && !tags.some((t) => job.inclusionTags.includes(t))) return false;
  return true;
}
