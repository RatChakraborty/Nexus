/** Perimeter's mark, redrawn as SVG from the pitch deck: a blue square guarded by an orange half-disc. */
export function PerimeterLogo({ size = 56, title = "Perimeter" }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 47 47" role="img" aria-label={title}>
      <rect x="0" y="0" width="47" height="47" fill="#253A8B" />
      <g fill="var(--paper)">
        <circle cx="19" cy="19" r="28" />
        <rect x="0" y="0" width="19" height="47" />
      </g>
      <g fill="#F2912F">
        <circle cx="19" cy="19" r="19" />
        <rect x="0" y="0" width="19" height="38" />
      </g>
    </svg>
  );
}
