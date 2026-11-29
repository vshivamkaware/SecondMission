import { scanForSensitiveContent } from "./opsec";

export type Enhancer = "openai" | "gemini" | null;

export interface EnhanceResult {
  bullets: string[];
  enhancedBy: Enhancer;
}

const TIMEOUT_MS = 8000;

const INSTRUCTION =
  "Rewrite each resume bullet in clear, plain civilian HR language. Keep the same number of bullets and the same facts. " +
  "Never add unit names, locations, operation names or numbers that are not already present. " +
  "Reply with ONLY a JSON array of strings.";

async function callOpenAI(key: string, bullets: string[]): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: INSTRUCTION },
        { role: "user", content: JSON.stringify(bullets) },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`OpenAI responded ${response.status}`);
  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? "";
}

async function callGemini(key: string, bullets: string[]): Promise<string> {
  const model = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${INSTRUCTION}\n${JSON.stringify(bullets)}` }] }],
        generationConfig: { temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!response.ok) throw new Error(`Gemini responded ${response.status}`);
  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

/** Accepts the model output only if it is a same-length string array that passes the OPSEC scan. */
function parseSafeBullets(raw: string, expected: number): string[] | undefined {
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return undefined;
  try {
    const parsed: unknown = JSON.parse(match[0]);
    if (!Array.isArray(parsed) || parsed.length !== expected) return undefined;
    if (!parsed.every((b): b is string => typeof b === "string" && b.trim().length > 0)) return undefined;
    const cleaned = parsed.map((b) => b.trim());
    return scanForSensitiveContent(cleaned.join("\n")).safe ? cleaned : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Optional phrasing upgrade. Input must already be OPSEC-redacted. Any failure
 * (no key, network, bad output, unsafe output) falls back to the deterministic bullets.
 */
export async function enhanceBullets(bullets: string[]): Promise<EnhanceResult> {
  const fallback: EnhanceResult = { bullets, enhancedBy: null };
  if (bullets.length === 0) return fallback;

  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const provider: Enhancer = openaiKey ? "openai" : geminiKey ? "gemini" : null;
  if (!provider) return fallback;

  try {
    const raw =
      provider === "openai"
        ? await callOpenAI(openaiKey as string, bullets)
        : await callGemini(geminiKey as string, bullets);
    const improved = parseSafeBullets(raw, bullets.length);
    return improved ? { bullets: improved, enhancedBy: provider } : fallback;
  } catch {
    return fallback;
  }
}
