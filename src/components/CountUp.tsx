"use client";

import { useEffect, useRef, useState } from "react";

const fmt = new Intl.NumberFormat("en-IN");

/** A number that counts up once when it scrolls into view. Shows the real value straight away if motion is reduced. */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || value === 0) return;
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const run = (now: number): void => {
          const t = Math.min((now - start) / 900, 1);
          setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
          if (t < 1) frame = window.requestAnimationFrame(run);
        };
        setShown(0);
        frame = window.requestAnimationFrame(run);
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [value]);

  return <span ref={ref} className={`tabular-nums ${className}`}>{fmt.format(shown)}</span>;
}
