interface PerforationEdgeProps {
  fromBg: string;
  toBg: string;
}

/**
 * Continuous-feed computer printout perforated tear edge.
 * Renders subtle semicircular tear notches on left/right edges with a crisp dashed line.
 */
export function PerforationEdge({ fromBg, toBg }: PerforationEdgeProps) {
  return (
    <div
      className="relative w-full h-6 overflow-hidden select-none pointer-events-none"
      aria-hidden="true"
      style={{
        background: `linear-gradient(to bottom, ${fromBg} 0%, ${fromBg} 50%, ${toBg} 50%, ${toBg} 100%)`,
      }}
    >
      {/* Left semicircular tear notch */}
      <div
        className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full border border-[var(--rule-strong)]"
        style={{ backgroundColor: fromBg }}
      />
      {/* Dashed horizontal perforation line */}
      <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 perforation-line" />
      {/* Right semicircular tear notch */}
      <div
        className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-4 h-4 rounded-full border border-[var(--rule-strong)]"
        style={{ backgroundColor: fromBg }}
      />
    </div>
  );
}
