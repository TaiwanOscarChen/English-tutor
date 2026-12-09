import React, { useRef, useState } from 'react';
import { isReducedMotionActive } from '../utils/uiSound';

interface TiltCardProps {
  children: React.ReactNode;
  maxTilt?: number;
  className?: string;
  disabled?: boolean;
}

/**
 * Desktop cursor-tracking 3D tilt wrapper (max ±5deg) with oblique glass reflection sheen (opacity 12%).
 * Automatically disabled on touch/coarse-pointer screens or when reduced-motion is enabled.
 */
export const TiltCard: React.FC<TiltCardProps> = ({
  children,
  maxTilt = 5,
  className = '',
  disabled = false,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});
  const [glareStyle, setGlareStyle] = useState<React.CSSProperties>({ opacity: 0 });

  const isFinePointerDesktop = (): boolean => {
    if (typeof window === 'undefined') return false;
    if (disabled || isReducedMotionActive()) return false;
    return Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isFinePointerDesktop()) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const rotateX = ((0.5 - py) * maxTilt * 2).toFixed(2);
    const rotateY = ((px - 0.5) * maxTilt * 2).toFixed(2);

    setTiltStyle({
      transform: `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
      transition: 'transform 90ms ease-out',
      willChange: 'transform',
    });

    setGlareStyle({
      opacity: 1,
      background: `radial-gradient(240px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255, 255, 255, 0.12), transparent 68%)`,
      transition: 'opacity 140ms ease-out',
    });
  };

  const handleMouseLeave = () => {
    setTiltStyle({
      transform: 'perspective(900px) rotateX(0deg) rotateY(0deg)',
      transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
    });
    setGlareStyle({
      opacity: 0,
      transition: 'opacity 240ms ease-out',
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={tiltStyle}
      className={`relative rounded-xl ${className}`}
    >
      {children}
      {/* Oblique cursor-tracking glass sheen (12% max) */}
      <div
        aria-hidden="true"
        style={glareStyle}
        className="pointer-events-none absolute inset-0 rounded-[inherit] z-10"
      />
    </div>
  );
};
