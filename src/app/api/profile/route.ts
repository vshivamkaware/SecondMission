import { authorize, authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { scanFields } from "@/lib/opsec";
import { getProfile, listPublishedProfiles, logOpsecCatches, saveProfileDraft, setPublication } from "@/lib/repo";
import { asObject, parseProfileDraft } from "@/lib/validate";
import type { VeteranProfile } from "@/types/domain";

export const dynamic = "force-dynamic";

function profileFields(p: Pick<VeteranProfile, "displayName" | "civilianTitle" | "summary" | "competencies" | "bullets">) {
  return {
    displayName: p.displayName,
    civilianTitle: p.civilianTitle,
    summary: p.summary,
    competencies: p.competencies,
    bullets: p.bullets,
  };
}

/**
 * `?scope=published[&competency=X]` lists consented profiles for signed-in employers;
 * otherwise a veteran gets their own profile (never anyone else's).
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.searchParams.get("scope") === "published") {
    const actor = authorize(request, ["employer"], "Only verified employers can browse published profiles.");
    if (actor instanceof Response) return actor;
    const competency = url.searchParams.get("competency") ?? undefined;
    return ok({ profiles: listPublishedProfiles(competency || undefined) });
  }
  const actor = authorizeVeteran(request, "Only the veteran can read their own draft profile.");
  if (actor instanceof Response) return actor;
  const profile = getProfile(actor.veteranId);
  return profile ? ok({ profile }) : fail(404, "Profile not found.");
}

/** Saves a draft. Rejects any OPSEC finding before the database write. */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only the veteran can edit their profile.");
  if (actor instanceof Response) return actor;
  const parsed = parseProfileDraft(await readJson(request));
  if (!parsed.ok) return fail(400, parsed.error);

  const scan = scanFields(profileFields(parsed.value));
  if (!scan.safe) {
    logOpsecCatches(Object.values(scan.flagged).flatMap((list) => list.map((f) => f.category)));
    return fail(422, "Profile contains sensitive content. Redact flagged terms before saving.", { flagged: scan.flagged });
  }
  return ok({ profile: saveProfileDraft(actor.veteranId, parsed.value) });
}

/** Publishes (explicit consent required) or reverts to DRAFT. */
export async function PUT(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only the veteran can publish their profile.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  if (!body || (body.status !== "PUBLISHED" && body.status !== "DRAFT")) {
    return fail(400, "status must be PUBLISHED or DRAFT.");
  }
  if (body.status === "DRAFT") return ok({ profile: setPublication(actor.veteranId, false) });

  if (body.consent !== true) {
    return fail(400, "Publishing requires explicit consent that the profile contains no classified, unit or deployment details.");
  }
  const profile = getProfile(actor.veteranId);
  if (!profile) return fail(404, "Profile not found.");
  if (!profile.civilianTitle || !profile.summary || profile.bullets.length === 0) {
    return fail(400, "Add a civilian title, summary and at least one bullet before publishing.");
  }
  const scan = scanFields(profileFields(profile));
  if (!scan.safe) {
    return fail(422, "Profile contains sensitive content and cannot be published.", { flagged: scan.flagged });
  }
  return ok({ profile: setPublication(actor.veteranId, true) });
}
