import React, { useEffect, useState } from 'react';
import { isReducedMotionActive } from '../utils/uiSound';

interface GoldStarburstProps {
  /** Increment this number to fire a 600ms restrained gold starburst micro-celebration */
  triggerKey: number;
  className?: string;
}

const SPARKS = [
  { angle: 0, dist: 34, size: 5, delay: 0 },
  { angle: 36, dist: 42, size: 4, delay: 20 },
  { angle: 72, dist: 36, size: 6, delay: 10 },
  { angle: 108, dist: 44, size: 4, delay: 25 },
  { angle: 144, dist: 34, size: 5, delay: 5 },
  { angle: 180, dist: 40, size: 4, delay: 18 },
  { angle: 216, dist: 36, size: 6, delay: 8 },
  { angle: 252, dist: 42, size: 4, delay: 22 },
  { angle: 288, dist: 35, size: 5, delay: 12 },
  { angle: 324, dist: 40, size: 4, delay: 15 },
];

export const GoldStarburst: React.FC<GoldStarburstProps> = ({ triggerKey, className = '' }) => {
  const [visibleKey, setVisibleKey] = useState<number>(0);

  useEffect(() => {
    if (triggerKey <= 0 || isReducedMotionActive()) return;
    setVisibleKey(triggerKey);
    const timer = window.setTimeout(() => {
      setVisibleKey((prev) => (prev === triggerKey ? 0 : prev));
    }, 640);
    return () => window.clearTimeout(timer);
  }, [triggerKey]);

  if (visibleKey === 0) return null;

  return (
    <div
      key={visibleKey}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-30 ${className}`}
    >
      {/* Subtle Expanding Gold Halo Ring */}
      <span className="gold-starburst-ring" />
      {/* 10 Crisp GPU-Accelerated Gold Particles */}
      {SPARKS.map((sp, idx) => {
        const rad = (sp.angle * Math.PI) / 180;
        const tx = Math.round(Math.cos(rad) * sp.dist);
        const ty = Math.round(Math.sin(rad) * sp.dist);
        return (
          <span
            key={idx}
            className="gold-starburst-spark"
            style={
              {
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                animationDelay: `${sp.delay}ms`,
                '--spark-x': `${tx}px`,
                '--spark-y': `${ty}px`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
};
