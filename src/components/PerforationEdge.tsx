interface PerforationEdgeProps {
  fromBg?: string;
  toBg?: string;
}

/**
 * Clean editorial hairline rule separating sections.
 */
export function PerforationEdge(_props: PerforationEdgeProps) {
  return (
    <div
      className="w-full h-px bg-[var(--rule)]"
      aria-hidden="true"
    />
  );
}

