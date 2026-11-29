import type { FacilityIcon as IconName } from "@/data/site";

/**
 * Thin gold line icons. Each shape uses pathLength="1" so it can be
 * "drawn" by animating stroke-dashoffset from 1 to 0.
 */
const shapes: Record<IconName, React.ReactNode> = {
  power: <path pathLength={1} d="M13.5 2 4.5 13.5H11L10 22l9.5-12H13z" />,
  security: (
    <>
      <path pathLength={1} d="M12 2.5 20 5.5v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" />
      <path pathLength={1} d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  wifi: (
    <>
      <path pathLength={1} d="M2.5 9a14 14 0 0 1 19 0" />
      <path pathLength={1} d="M5.5 12.5a9.5 9.5 0 0 1 13 0" />
      <path pathLength={1} d="M8.5 16a5 5 0 0 1 7 0" />
      <circle pathLength={1} cx="12" cy="19.5" r="1" />
    </>
  ),
  housekeeping: (
    <>
      <path pathLength={1} d="M11 3l1.7 5.6L18.5 10l-5.8 1.6L11 17.5l-1.7-5.9L3.5 10l5.8-1.4z" />
      <path pathLength={1} d="M18.5 15.5l.8 2.4 2.2.7-2.2.7-.8 2.2-.7-2.2-2.3-.7 2.3-.7z" />
    </>
  ),
  parking: (
    <>
      <rect pathLength={1} x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path pathLength={1} d="M9.5 17V7H13a3 3 0 0 1 0 6H9.5" />
    </>
  ),
  airport: (
    <path
      pathLength={1}
      d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"
    />
  ),
};

export function FacilityIcon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={0.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {shapes[name]}
    </svg>
  );
}
