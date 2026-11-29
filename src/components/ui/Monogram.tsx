/**
 * The Elicris monogram: a thin "E" standing inside an arched doorway.
 * Drawn with strokes (not fills) so the preloader can "draw" it.
 */
export function Monogram({
  className,
  strokeWidth = 1,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 120 140"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Arched doorway */}
      <path data-draw d="M14 134 V58 A46 46 0 0 1 106 58 V134" />
      {/* Inner arch, a hairline echo */}
      <path data-draw d="M22 134 V60 A38 38 0 0 1 98 60 V134" opacity="0.45" />
      {/* The E */}
      <path data-draw d="M80 52 H44 V112 H80" />
      <path data-draw d="M44 82 H72" />
      {/* Serif ticks */}
      <path data-draw d="M80 52 V58 M80 112 V106 M72 79 V85" />
      {/* Threshold */}
      <path data-draw d="M6 134 H114" />
    </svg>
  );
}
