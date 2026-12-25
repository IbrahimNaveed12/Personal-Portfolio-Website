import React, { useRef } from 'react';

interface MagneticProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
  href?: string;
  target?: string;
  rel?: string;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  ariaLabel?: string;
}

/**
 * Subtle magnetic pull on fine-pointer desktop devices, instant press feedback on touch.
 */
export function MagneticAction({
  children,
  className = '',
  strength = 0.22,
  href,
  target,
  rel,
  onClick,
  ariaLabel,
}: MagneticProps) {
  const ref = useRef<HTMLElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const handlePointerLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'translate3d(0, 0, 0)';
  };

  const commonProps = {
    className: `tactile-btn ${className}`,
    onPointerMove: handlePointerMove,
    onPointerLeave: handlePointerLeave,
    onClick,
    'aria-label': ariaLabel,
  };

  if (href) {
    return (
      <a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel}
        {...commonProps}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      type="button"
      {...commonProps}
    >
      {children}
    </button>
  );
}
