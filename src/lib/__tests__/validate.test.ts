import { describe, expect, it } from "vitest";
import { TASKS } from "../taxonomy";
import { parseTranslatorInput } from "../validate";

const base = { branch: "ARMY", cadre: "JCO", roleFamily: "LOGISTICS_CONVOY", yearsOfService: 17 };

describe("translator input validation", () => {
  it("accepts every known task at once (the form lets a veteran tick them all)", () => {
    const result = parseTranslatorInput({ ...base, taskIds: TASKS.map((t) => t.id) });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.taskIds).toHaveLength(TASKS.length);
  });

  it("de-duplicates repeated task ids and rejects unknown ones", () => {
    const dup = parseTranslatorInput({ ...base, taskIds: [TASKS[0].id, TASKS[0].id] });
    expect(dup.ok && dup.value.taskIds).toEqual([TASKS[0].id]);
    expect(parseTranslatorInput({ ...base, taskIds: ["t-nope"] }).ok).toBe(false);
  });

  it("rejects more task ids than the catalogue holds", () => {
    const tooMany = Array.from({ length: TASKS.length + 1 }, (_, i) => `t-x${i}`);
    expect(parseTranslatorInput({ ...base, taskIds: tooMany }).ok).toBe(false);
  });
});
