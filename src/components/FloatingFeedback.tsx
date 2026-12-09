import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { GoldStarburst } from './GoldStarburst';
import { isReducedMotionActive } from '../utils/uiSound';

export const FLOATING_FEEDBACK_EVENT = 'fse-floating-feedback';
export const PROGRESS_CHARGE_EVENT = 'fse-progress-charge';

export type FloatingFeedbackVariant = 'gold' | 'emerald' | 'cyan';

export interface FloatingFeedbackOptions {
  text: string;
  targetEl?: HTMLElement | null;
  x?: number;
  y?: number;
  variant?: FloatingFeedbackVariant;
  starburst?: boolean;
  /** Dispatches top progress ring shimmer-scan charge flash (default true) */
  chargeProgress?: boolean;
}

interface FloatingFeedbackPayload {
  text: string;
  x: number;
  y: number;
  variant: FloatingFeedbackVariant;
  starburst: boolean;
}

interface ActiveFloatItem extends FloatingFeedbackPayload {
  id: number;
}

export function triggerFloatingFeedback(options: FloatingFeedbackOptions): void {
  if (typeof window === 'undefined') return;

  if (options.chargeProgress !== false) {
    window.dispatchEvent(new CustomEvent(PROGRESS_CHARGE_EVENT));
  }

  if (isReducedMotionActive()) return;

  let x = options.x;
  let y = options.y;

  if ((x === undefined || y === undefined) && options.targetEl) {
    const rect = options.targetEl.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = Math.max(44, rect.top - 6);
  }

  if (x === undefined || y === undefined) {
    x = window.innerWidth / 2;
    y = Math.max(88, Math.min(220, window.innerHeight * 0.24));
  }

  // Clamp inside safe viewport bounds
  const safeX = Math.max(72, Math.min(window.innerWidth - 72, x));
  const safeY = Math.max(52, Math.min(window.innerHeight - 60, y));

  const payload: FloatingFeedbackPayload = {
    text: options.text,
    x: safeX,
    y: safeY,
    variant: options.variant ?? 'gold',
    starburst: Boolean(options.starburst),
  };

  window.dispatchEvent(new CustomEvent<FloatingFeedbackPayload>(FLOATING_FEEDBACK_EVENT, { detail: payload }));
}

const VARIANT_CLASSES: Record<FloatingFeedbackVariant, string> = {
  gold: 'bg-amber-400/20 text-amber-200 border-amber-300/70 shadow-[0_4px_20px_rgba(251,191,36,0.38)]',
  emerald: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/70 shadow-[0_4px_20px_rgba(16,185,129,0.35)]',
  cyan: 'bg-sky-500/20 text-sky-200 border-sky-400/70 shadow-[0_4px_20px_rgba(56,189,248,0.35)]',
};

export const FloatingFeedbackLayer: React.FC = () => {
  const [items, setItems] = useState<ActiveFloatItem[]>([]);
  const seqRef = useRef(0);

  useEffect(() => {
    const handleEvent = (e: Event) => {
      if (isReducedMotionActive()) return;
      const custom = e as CustomEvent<FloatingFeedbackPayload>;
      if (!custom.detail?.text) return;
      const id = ++seqRef.current;
      const next: ActiveFloatItem = { id, ...custom.detail };
      setItems((prev) => [...prev.slice(-5), next]);

      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 900);
    };

    window.addEventListener(FLOATING_FEEDBACK_EVENT, handleEvent);
    return () => window.removeEventListener(FLOATING_FEEDBACK_EVENT, handleEvent);
  }, []);

  if (typeof document === 'undefined' || items.length === 0) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden" aria-live="polite">
      {items.map((item) => (
        <div
          key={item.id}
          className="fixed"
          style={{ left: `${item.x}px`, top: `${item.y}px` }}
        >
          {item.starburst && (
            <div className="relative -translate-x-1/2 -translate-y-1/2 w-0 h-0">
              <GoldStarburst triggerKey={item.id} />
            </div>
          )}
          <div
            className={`animate-float-up inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-black tracking-wide whitespace-nowrap backdrop-blur-md ${VARIANT_CLASSES[item.variant]}`}
          >
            {item.text}
          </div>
        </div>
      ))}
    </div>,
    document.body
  );
};
