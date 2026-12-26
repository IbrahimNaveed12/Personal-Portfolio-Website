import type { CSSProperties } from 'react';

interface SignatureProps {
  mode?: 'static' | 'animated';
  playing?: boolean;
  /** Scale factor applied uniformly to all path --d and --w timings (default 1 = 3.99s total). */
  durationScale?: number;
  className?: string;
  strokeWidth?: number;
  ariaLabel?: string;
  decorative?: boolean;
}

const SIGNATURE_PATHS: { d: string; durationSec: number; delaySec: number }[] = [
  {
    d: 'M58 232 C108 205 150 130 178 66 C188 130 208 208 240 252',
    durationSec: 0.55,
    delaySec: 0.0,
  },
  {
    d: 'M232 64 C227 116 229 190 240 252',
    durationSec: 0.35,
    delaySec: 0.61,
  },
  {
    d: 'M262 170 C286 142 312 84 301 62 C286 46 272 112 266 170 C276 134 312 120 314 143 C316 166 288 180 270 166 C292 176 316 158 330 126 C334 138 346 136 358 134 C350 148 340 172 358 170 C372 168 382 146 398 132 C384 120 362 142 366 160 C372 182 396 154 402 130 C396 148 386 174 404 170 C424 162 458 92 450 66 C438 46 428 108 418 172 C430 134 460 118 460 140 C460 154 444 174 466 170 C478 166 488 146 496 128 C490 146 476 174 496 170 C508 166 516 138 524 130 C536 128 522 156 518 172 C528 146 548 122 554 134 C558 146 542 162 544 172 C554 146 576 122 582 136 C586 150 562 174 588 170 C606 168 622 154 636 138',
    durationSec: 2.0,
    delaySec: 1.02,
  },
  {
    d: 'M500 103 L504 97',
    durationSec: 0.12,
    delaySec: 3.08,
  },
  {
    d: 'M229 32 L231 38',
    durationSec: 0.12,
    delaySec: 3.26,
  },
  {
    d: 'M58 232 C150 204 290 218 430 200 C540 186 640 182 712 188',
    durationSec: 0.55,
    delaySec: 3.44,
  },
];

/**
 * Exact hand-drawn signature of Muhammad Ibrahim Naveed (including dots over both i shapes).
 * Stroke follows the active theme accent (--accent).
 */
export function Signature({
  mode = 'static',
  playing = true,
  durationScale = 1,
  className = '',
  strokeWidth = 5.5,
  ariaLabel = 'Ibrahim signature',
  decorative = false,
}: SignatureProps) {
  const strokeClass =
    mode === 'animated' ? (playing ? 's' : 's-waiting') : undefined;
  const safeScale = Number.isFinite(durationScale) && durationScale > 0 ? durationScale : 1;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="40 20 700 252"
      fill="none"
      stroke="var(--accent)"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : ariaLabel}
      aria-hidden={decorative ? 'true' : undefined}
      className={`block shrink-0 ${className}`.trim()}
    >
      {SIGNATURE_PATHS.map((segment, index) => (
        <path
          key={index}
          className={strokeClass}
          pathLength={1}
          style={
            mode === 'animated'
              ? ({
                  '--d': `${(segment.durationSec * safeScale).toFixed(3)}s`,
                  '--w': `${(segment.delaySec * safeScale).toFixed(3)}s`,
                } as CSSProperties)
              : undefined
          }
          d={segment.d}
        />
      ))}
    </svg>
  );
}
