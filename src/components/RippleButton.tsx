import React, { useState, useRef, forwardRef } from 'react';
import { isReducedMotionActive } from '../utils/uiSound';

interface RippleItem {
  id: number;
  x: number;
  y: number;
  diameter: number;
}

export interface RippleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  rippleColor?: string;
}

/**
 * True-coordinate click ripple button.
 * Measures pointer offset relative to button bounds and expands a 500ms ripple (@keyframes ripple).
 * Automatically bypassed when disabled or when 極速無動畫模式 (reduced-motion) is active.
 */
export const RippleButton = forwardRef<HTMLButtonElement, RippleButtonProps>(
  ({ children, className = '', rippleColor = 'rgba(255, 255, 255, 0.35)', onPointerDown, disabled, ...rest }, ref) => {
    const [ripples, setRipples] = useState<RippleItem[]>([]);
    const seqRef = useRef(0);

    const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!disabled && !isReducedMotionActive()) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const diameter = Math.max(rect.width, rect.height, 44);
        const id = ++seqRef.current;

        setRipples((prev) => [...prev.slice(-3), { id, x, y, diameter }]);
        window.setTimeout(() => {
          setRipples((prev) => prev.filter((item) => item.id !== id));
        }, 520);
      }
      onPointerDown?.(e);
    };

    return (
      <button
        ref={ref}
        disabled={disabled}
        onPointerDown={handlePointerDown}
        className={`relative overflow-hidden ${className}`}
        {...rest}
      >
        {children}
        {ripples.map((r) => (
          <span
            key={r.id}
            aria-hidden="true"
            className="ripple-wave"
            style={{
              left: `${r.x}px`,
              top: `${r.y}px`,
              width: `${r.diameter}px`,
              height: `${r.diameter}px`,
              backgroundColor: rippleColor,
            }}
          />
        ))}
      </button>
    );
  }
);

RippleButton.displayName = 'RippleButton';
