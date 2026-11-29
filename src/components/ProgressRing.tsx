"use client";

import { useEffect, useState } from "react";

interface Props {
  /** 0 to 100. */
  value: number;
  size?: number;
  stroke?: number;
  label: string;
  /** Text in the middle; defaults to the value with a percent sign. */
  center?: string;
  className?: string;
}

/** A circular progress ring that fills in on load. The number is real text, so it never relies on colour alone. */
export function ProgressRing({ value, size = 112, stroke = 10, label, center, className = "" }: Props) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setShown(Math.max(0, Math.min(100, value))));
    return () => window.cancelAnimationFrame(id);
  }, [value]);

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={`relative inline-grid place-items-center ${className}`} style={{ width: size, height: size }} role="img" aria-label={`${label}: ${value} percent`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-line" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown / 100)}
          className="stroke-ok transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute text-center text-2xl font-bold tabular-nums">{center ?? `${value}%`}</span>
    </div>
  );
}
