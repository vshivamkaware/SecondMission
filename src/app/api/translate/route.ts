import { enhanceBullets } from "@/lib/enhance";
import { authorizeVeteran, fail, ok, readJson } from "@/lib/http";
import { scanForSensitiveContent } from "@/lib/opsec";
import { translateExperience } from "@/lib/translator";
import { parseTranslatorInput } from "@/lib/validate";

/**
 * Runs the OPSEC check on free text, then translates. Sensitive spans are never
 * used: the translation is built from the redacted text and the findings are returned.
 */
export async function POST(request: Request): Promise<Response> {
  const actor = authorizeVeteran(request, "Only veterans can use the skill translator.");
  if (actor instanceof Response) return actor;
  const parsed = parseTranslatorInput(await readJson(request));
  if (!parsed.ok) return fail(400, parsed.error);

  const scan = scanForSensitiveContent(parsed.value.accomplishments);
  const translation = translateExperience(parsed.value);
  const enhanced = await enhanceBullets(translation.bullets);

  return ok({
    ...translation,
    bullets: enhanced.bullets,
    enhancedBy: enhanced.enhancedBy,
    opsec: {
      safe: scan.safe,
      findings: scan.findings,
      redactedAccomplishments: scan.redactedText,
    },
  });
}
