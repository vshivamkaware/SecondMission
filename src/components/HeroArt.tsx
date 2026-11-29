/**
 * Decorative illustration for the front page: a winding path from service to a civilian career, with three
 * waypoints. Pure SVG, themed through the design tokens, hidden from assistive technology.
 */
export function HeroArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 360" role="presentation" aria-hidden className={className}>
      <defs>
        <linearGradient id="hero-path" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#059669" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
        <radialGradient id="hero-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#059669" stopOpacity="0.28" />
          <stop offset="1" stopColor="#059669" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="240" cy="180" r="170" fill="url(#hero-glow)" />
      {/* the path */}
      <path d="M40 300 C 120 300, 120 220, 200 220 S 300 120, 380 110 S 440 60, 450 50" fill="none" stroke="url(#hero-path)" strokeWidth="10" strokeLinecap="round" strokeDasharray="2 18" />
      <path d="M40 300 C 120 300, 120 220, 200 220 S 300 120, 380 110 S 440 60, 450 50" fill="none" stroke="url(#hero-path)" strokeWidth="4" strokeLinecap="round" opacity="0.55" />

      {/* waypoint 1: service */}
      <g transform="translate(60 268)">
        <circle r="34" className="fill-card stroke-line" strokeWidth="2" />
        <path d="M0 -16 L14 -9 V4 C14 12 7 18 0 21 C-7 18 -14 12 -14 4 V-9 Z" className="fill-ok" />
        <path d="M-6 0 L-1 5 L7 -5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* waypoint 2: skills */}
      <g transform="translate(205 215)">
        <circle r="34" className="fill-card stroke-line" strokeWidth="2" />
        <g className="fill-amber-brand">
          <rect x="-16" y="4" width="8" height="12" rx="2" />
          <rect x="-4" y="-6" width="8" height="22" rx="2" />
          <rect x="8" y="-16" width="8" height="32" rx="2" />
        </g>
      </g>
      {/* waypoint 3: career */}
      <g transform="translate(395 105)">
        <circle r="38" className="fill-card stroke-line" strokeWidth="2" />
        <rect x="-18" y="-8" width="36" height="24" rx="5" className="fill-navy" />
        <path d="M-8 -8 V-13 A4 4 0 0 1 -4 -17 H4 A4 4 0 0 1 8 -13 V-8" fill="none" className="stroke-navy" strokeWidth="3" />
        <rect x="-4" y="1" width="8" height="6" rx="1.5" fill="#fbbf24" />
      </g>
      {/* sparkles */}
      <g className="fill-amber-brand" opacity="0.8">
        <path d="M430 150 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 z" />
        <path d="M110 150 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 z" />
        <path d="M300 300 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 z" />
      </g>
      <g className="fill-ink" fontSize="13" fontWeight="700" textAnchor="middle">
        <text x="60" y="326">Service</text>
        <text x="205" y="270">Skills</text>
        <text x="395" y="162">Career</text>
      </g>
    </svg>
  );
}
