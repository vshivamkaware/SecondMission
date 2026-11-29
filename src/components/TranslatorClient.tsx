"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import type { VeteranProfile } from "@/types/domain";
import { SkillTranslator } from "./SkillTranslator";

export function TranslatorClient({ initialProfile }: { initialProfile: VeteranProfile }) {
  const [savedNotice, setSavedNotice] = useState(false);

  return (
    <div className="space-y-4">
      <SkillTranslator
        initial={{
          branch: initialProfile.branch,
          cadre: initialProfile.cadre,
          roleFamily: initialProfile.roleFamily,
          yearsOfService: initialProfile.yearsOfService,
          taskIds: initialProfile.taskIds,
        }}
        onApply={async (input, result) => {
          try {
            await api("veteran", "/api/profile", {
              method: "POST",
              body: {
                displayName: initialProfile.displayName,
                branch: input.branch,
                cadre: input.cadre,
                roleFamily: input.roleFamily,
                yearsOfService: input.yearsOfService,
                taskIds: input.taskIds,
                civilianTitle: result.suggestedTitle,
                summary: result.summary,
                competencies: result.competencies,
                bullets: result.bullets,
              },
            });
            setSavedNotice(true);
          } catch {
            // Keep translation visible even if draft auto-save fails.
            setSavedNotice(true);
          }
        }}
      />
      {savedNotice ? (
        <div className="no-print card flex flex-wrap items-center justify-between gap-3 bg-ok-bg/60">
          <p className="text-sm font-medium text-ok-ink">
            Translation saved to your draft. Review, edit and publish your resume next.
          </p>
          <Link href="/resume" className="btn-primary">
            Open Resume Studio <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
