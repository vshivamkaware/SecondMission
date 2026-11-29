"use client";

import { Handshake } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { redactSensitiveContent, scanForSensitiveContent } from "@/lib/opsec";
import { BRANCH_LABELS, SESSION_TYPES, SESSION_TYPE_HELP, SESSION_TYPE_LABEL } from "@/lib/taxonomy";
import type { MatchesResponse } from "@/types/api";
import type { Mentor, MentorSessionType } from "@/types/domain";
import { OpsecBanner } from "./OpsecBanner";

interface Props {
  data: MatchesResponse;
  onChanged: () => void;
}

export function MentorList({ data, onChanged }: Props) {
  const [target, setTarget] = useState<Mentor | null>(null);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-ink">
        Mentors are veterans who completed similar transitions (composite demo profiles), ranked by shared skills and the gaps they have already closed.
      </p>
      <ul className="grid gap-4 md:grid-cols-2">
        {data.mentors.map(({ mentor, sharedSkills, gapSkillsCovered, sameBranch }) => {
          const requested = data.requestedMentorIds.includes(mentor.id);
          const requestedType = data.requestedMentors?.find((r) => r.mentorId === mentor.id)?.sessionType;
          return (
            <li key={mentor.id} className="card flex flex-col gap-3">
              <div>
                <h2 className="text-lg font-bold">{mentor.name}</h2>
                <p className="text-sm font-semibold text-amber-dark">
                  Ex-{BRANCH_LABELS[mentor.fromBranch].replace("Indian ", "")} {mentor.fromRole} → {mentor.toRole}
                </p>
                <p className="text-sm text-slate-ink">{mentor.employer}{sameBranch ? " · Same service branch" : ""}</p>
              </div>
              <p className="text-sm">{mentor.bio}</p>
              <div className="text-sm">
                {sharedSkills.length > 0 ? <p><span className="font-semibold">Shared skills:</span> {sharedSkills.join(", ")}</p> : null}
                {gapSkillsCovered.length > 0 ? <p><span className="font-semibold">Can help with your gaps:</span> {gapSkillsCovered.join(", ")}</p> : null}
              </div>
              {requested && requestedType ? (
                <p><span className="badge-ok font-semibold">Requested: {SESSION_TYPE_LABEL[requestedType]}</span></p>
              ) : null}
              <button type="button" className="btn-primary mt-auto self-start" disabled={requested} onClick={() => setTarget(mentor)}>
                <Handshake aria-hidden className="size-4" />
                {requested ? "Intro requested" : "Request intro"}
              </button>
            </li>
          );
        })}
      </ul>
      {target ? (
        <IntroDialog
          mentor={target}
          onClose={() => setTarget(null)}
          onSent={() => {
            setTarget(null);
            onChanged();
          }}
        />
      ) : null}
    </div>
  );
}

interface DialogProps {
  mentor: Mentor;
  onClose: () => void;
  onSent: () => void;
}

function IntroDialog({ mentor, onClose, onSent }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState(`Hello ${mentor.name.split(" ")[0]}, I would value 20 minutes to learn how you moved into ${mentor.toRole.toLowerCase()}.`);
  const [sessionType, setSessionType] = useState<MentorSessionType>("CAREER_CHAT");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scan = useMemo(() => scanForSensitiveContent(message), [message]);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function send(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await api("/api/mentors/request", { method: "POST", body: { mentorId: mentor.id, message, sessionType } });
      onSent();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send request.");
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="intro-heading"
      onClose={onClose}
      className="m-auto w-[min(32rem,92vw)] rounded-xl border border-line bg-card p-6 text-ink backdrop:bg-navy/60"
    >
      <h2 id="intro-heading" className="text-lg font-bold">Request a session with {mentor.name}</h2>
      <p className="mt-1 text-sm text-slate-ink">Keep it non-sensitive: no unit, location, service number or mission details.</p>
      <label htmlFor="intro-session" className="field-label mt-4">What would you like help with?</label>
      <select id="intro-session" className="field" value={sessionType} onChange={(e) => setSessionType(e.target.value as MentorSessionType)}>
        {SESSION_TYPES.map((t) => <option key={t} value={t}>{SESSION_TYPE_LABEL[t]}</option>)}
      </select>
      <p className="mt-1 text-xs leading-relaxed text-slate-ink">{SESSION_TYPE_HELP[sessionType]}</p>
      <label htmlFor="intro-message" className="field-label mt-4">Your message</label>
      <textarea id="intro-message" rows={4} maxLength={500} className="field" value={message} onChange={(e) => setMessage(e.target.value)} />
      <div className="mt-2">
        <OpsecBanner scan={scan} onRedact={() => setMessage(redactSensitiveContent(message))} />
      </div>
      {error ? <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{error}</p> : null}
      <div className="mt-4 flex justify-end gap-3">
        <button type="button" className="btn-secondary" onClick={() => ref.current?.close()}>Cancel</button>
        <button type="button" className="btn-primary" disabled={busy || !scan.safe || message.trim() === ""} onClick={send}>Send request</button>
      </div>
    </dialog>
  );
}
