"use client";

import { useState } from "react";
import type { VeteranProfile } from "@/types/domain";
import { ResumeStudio, toDraft, type ResumeDraft } from "./ResumeStudio";

export function ResumeClient({ initialProfile }: { initialProfile: VeteranProfile }) {
  const [saved, setSaved] = useState(initialProfile);
  const [draft, setDraft] = useState<ResumeDraft>(toDraft(initialProfile));

  return <ResumeStudio draft={draft} onDraftChange={setDraft} saved={saved} onSaved={setSaved} />;
}
