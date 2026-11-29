"use client";

import { useState } from "react";
import type { VeteranProfile } from "@/types/domain";
import { ResumeStudio, toDraft, type ResumeDraft } from "./ResumeStudio";
import { SkillTranslator } from "./SkillTranslator";

export function Workspace({ initialProfile }: { initialProfile: VeteranProfile }) {
  const [saved, setSaved] = useState(initialProfile);
  const [draft, setDraft] = useState<ResumeDraft>(toDraft(initialProfile));

  return (
    <div className="space-y-8">
      <SkillTranslator
        initial={{
          branch: draft.branch,
          cadre: draft.cadre,
          roleFamily: draft.roleFamily,
          yearsOfService: draft.yearsOfService,
          taskIds: draft.taskIds,
        }}
        onApply={(input, result) =>
          setDraft((d) => ({
            ...d,
            branch: input.branch,
            cadre: input.cadre,
            roleFamily: input.roleFamily,
            yearsOfService: input.yearsOfService,
            taskIds: input.taskIds,
            civilianTitle: result.suggestedTitle,
            summary: result.summary,
            competencies: result.competencies,
            bullets: result.bullets,
          }))
        }
      />
      <ResumeStudio draft={draft} onDraftChange={setDraft} saved={saved} onSaved={setSaved} />
    </div>
  );
}
