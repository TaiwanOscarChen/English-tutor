import React, { useId } from 'react';
import { isReducedMotionActive } from '../utils/uiSound';

export type VoiceOrbState = 'idle' | 'speaking' | 'echo-pause' | 'listening';

interface VoiceOrbProps {
  state: VoiceOrbState;
  size?: 'sm' | 'md' | 'lg';
  /** Remaining fraction 0..1 during echo-pause countdown */
  echoProgress?: number;
  /** Optional integer seconds left to display in echo-pause */
  echoSecondsLeft?: number | null;
  /** Real-time Web Audio AnalyserNode normalized loudness 0..1 during listening */
  audioLevel?: number;
  /** Optional short caption under/beside orb */
  caption?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 42, view: 64, coreR: 13, ringR: 25, eqH: 14, eqW: 2.5 },
  md: { box: 64, view: 84, coreR: 17, ringR: 34, eqH: 20, eqW: 3 },
  lg: { box: 96, view: 112, coreR: 23, ringR: 46, eqH: 28, eqW: 3.8 },
};

const EQ_DELAYS = ['0ms', '110ms', '220ms', '140ms', '60ms'];
const EQ_HEIGHTS = [0.55, 0.92, 1, 0.8, 0.5];

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  state,
  size = 'md',
  echoProgress = 0.65,
  echoSecondsLeft = null,
  audioLevel = 0,
  caption,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const reduced = isReducedMotionActive();
  const cfg = SIZE_MAP[size];
  const cx = cfg.view / 2;
  const cy = cfg.view / 2;
  const clampedAudio = Math.max(0, Math.min(1, audioLevel));
  const clampedProgress = Math.max(0, Math.min(1, echoProgress));

  const circumference = 2 * Math.PI * cfg.ringR;
  const dashOffset = circumference * (1 - clampedProgress);

  // Listening state dynamically scales core radius by live AnalyserNode volume
  const listeningCoreScale = reduced ? 1 : 1 + clampedAudio * 0.42;
  const listeningHaloScale = reduced ? 1.05 : 1.08 + clampedAudio * 0.55;

  const ariaLabel =
    state === 'speaking'
      ? '語音朗讀中'
      : state === 'echo-pause'
      ? '回音停頓，準備開口跟讀'
      : state === 'listening'
      ? '麥克風即時收音中'
      : '晶圓聲波核心待命中';

  return (
    <div
      className={`inline-flex flex-col items-center justify-center shrink-0 select-none ${className}`}
      role="status"
      aria-label={ariaLabel}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: cfg.box, height: cfg.box }}
      >
        <svg
          width={cfg.box}
          height={cfg.box}
          viewBox={`0 0 ${cfg.view} ${cfg.view}`}
          className="overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`orb-idle-${uid}`} cx="38%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#1d4ed8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
            </radialGradient>

            <radialGradient id={`orb-speak-${uid}`} cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="1" />
              <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#b45309" stopOpacity="0.95" />
            </radialGradient>

            <radialGradient id={`orb-echo-${uid}`} cx="42%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#0284c7" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.96" />
            </radialGradient>

            <radialGradient id={`orb-listen-${uid}`} cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#fda4af" stopOpacity="1" />
              <stop offset="52%" stopColor="#e11d48" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#4c0519" stopOpacity="0.96" />
            </radialGradient>

            <linearGradient id={`orb-echo-stroke-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>

            <filter id={`orb-glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* STATE 1: IDLE — Soft deep-blue breathing halo */}
          {state === 'idle' && (
            <>
              <circle
                cx={cx}
                cy={cy}
                r={cfg.ringR}
                fill="none"
                stroke="rgba(56, 189, 248, 0.28)"
                strokeWidth="1.5"
                className="orb-idle-ring"
              />
              <circle
                cx={cx}
                cy={cy}
                r={cfg.ringR * 0.78}
                fill="none"
                stroke="rgba(96, 165, 250, 0.42)"
                strokeWidth="1.2"
                strokeDasharray="3 4"
                className="orb-idle-ring"
                style={{ animationDelay: '450ms' }}
              />
              <circle
                cx={cx}
                cy={cy}
                r={cfg.coreR}
                fill={`url(#orb-idle-${uid})`}
                stroke="rgba(125, 211, 252, 0.65)"
                strokeWidth="1.2"
              />
              <circle
                cx={cx - cfg.coreR * 0.28}
                cy={cy - cfg.coreR * 0.28}
                r={cfg.coreR * 0.24}
                fill="rgba(224, 242, 254, 0.55)"
              />
            </>
          )}

          {/* STATE 2: SPEAKING — Multi-layer concentric amber-gold wave rings + glowing core */}
          {state === 'speaking' && (
            <>
              {!reduced && (
                <>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cfg.ringR * 0.82}
                    fill="none"
                    stroke="rgba(251, 191, 36, 0.72)"
                    strokeWidth="2"
                    className="orb-wave-ring"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cfg.ringR * 0.82}
                    fill="none"
                    stroke="rgba(245, 158, 11, 0.55)"
                    strokeWidth="1.6"
                    className="orb-wave-ring"
                    style={{ animationDelay: '420ms' }}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cfg.ringR * 0.82}
                    fill="none"
                    stroke="rgba(253, 224, 71, 0.4)"
                    strokeWidth="1.2"
                    className="orb-wave-ring"
                    style={{ animationDelay: '840ms' }}
                  />
                </>
              )}
              <circle
                cx={cx}
                cy={cy}
                r={cfg.coreR * 1.18}
                fill={`url(#orb-speak-${uid})`}
                filter={`url(#orb-glow-${uid})`}
                stroke="rgba(254, 240, 138, 0.85)"
                strokeWidth="1.4"
              />
            </>
          )}

          {/* STATE 3: ECHO-PAUSE — Smooth depleting SVG circular countdown halo (stroke-dashoffset) */}
          {state === 'echo-pause' && (
            <>
              <circle
                cx={cx}
                cy={cy}
                r={cfg.ringR}
                fill="none"
                stroke="rgba(51, 65, 85, 0.7)"
                strokeWidth={size === 'lg' ? 4.5 : 3.2}
              />
              <circle
                cx={cx}
                cy={cy}
                r={cfg.ringR}
                fill="none"
                stroke={`url(#orb-echo-stroke-${uid})`}
                strokeWidth={size === 'lg' ? 4.5 : 3.2}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
                filter={`url(#orb-glow-${uid})`}
                style={{
                  transition: reduced ? 'none' : 'stroke-dashoffset 220ms linear',
                }}
              />
              <circle
                cx={cx}
                cy={cy}
                r={cfg.coreR * 1.12}
                fill={`url(#orb-echo-${uid})`}
                stroke="rgba(103, 232, 249, 0.72)"
                strokeWidth="1.4"
                className="orb-idle-ring"
              />
            </>
          )}

          {/* STATE 4: LISTENING — Web Audio AnalyserNode real-time volume scaling */}
          {state === 'listening' && (
            <>
              <circle
                cx={cx}
                cy={cy}
                r={cfg.coreR * listeningHaloScale}
                fill="rgba(244, 63, 94, 0.2)"
                stroke="rgba(251, 113, 133, 0.58)"
                strokeWidth="1.5"
                style={{
                  transition: reduced ? 'none' : 'r 55ms ease-out',
                }}
              />
              <circle
                cx={cx}
                cy={cy}
                r={cfg.ringR}
                fill="none"
                stroke="rgba(56, 189, 248, 0.35)"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <circle
                cx={cx}
                cy={cy}
                r={cfg.coreR * listeningCoreScale}
                fill={`url(#orb-listen-${uid})`}
                filter={`url(#orb-glow-${uid})`}
                stroke="rgba(254, 205, 211, 0.9)"
                strokeWidth="1.5"
                style={{
                  transition: reduced ? 'none' : 'r 45ms ease-out',
                }}
              />
            </>
          )}
        </svg>

        {/* Speaking Overlay: 5 staggered dancing amber-gold equalizer bars */}
        {state === 'speaking' && (
          <div
            className="absolute inset-0 flex items-center justify-center gap-[2.5px] pointer-events-none"
            aria-hidden="true"
          >
            {EQ_DELAYS.map((delay, idx) => (
              <span
                key={idx}
                className="orb-eq-bar rounded-full bg-slate-950/90 shadow-[0_0_6px_rgba(254,240,138,0.85)]"
                style={{
                  width: cfg.eqW,
                  height: Math.round(cfg.eqH * EQ_HEIGHTS[idx]),
                  animationDelay: delay,
                }}
              />
            ))}
          </div>
        )}

        {/* Echo-Pause Center Indicator */}
        {state === 'echo-pause' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span
              className={`font-black tabular-nums text-amber-200 leading-none ${
                size === 'lg' ? 'text-xl' : size === 'md' ? 'text-sm' : 'text-[11px]'
              }`}
            >
              {typeof echoSecondsLeft === 'number' && echoSecondsLeft > 0 ? `${echoSecondsLeft}s` : '回音'}
            </span>
          </div>
        )}

        {/* Listening Center Level Dot */}
        {state === 'listening' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span
              className="rounded-full bg-white/90 shadow-[0_0_8px_rgba(255,255,255,0.9)]"
              style={{
                width: size === 'lg' ? 10 : size === 'md' ? 7 : 5,
                height: size === 'lg' ? 10 : size === 'md' ? 7 : 5,
                transform: `scale(${reduced ? 1 : 0.85 + clampedAudio * 0.75})`,
                transition: reduced ? 'none' : 'transform 45ms ease-out',
              }}
            />
          </div>
        )}
      </div>

      {caption && (
        <span
          className={`mt-1 text-[10px] font-bold tracking-wide whitespace-nowrap ${
            state === 'speaking'
              ? 'text-amber-300'
              : state === 'echo-pause'
              ? 'text-cyan-300'
              : state === 'listening'
              ? 'text-rose-300'
              : 'text-slate-400'
          }`}
        >
          {caption}
        </span>
      )}
    </div>
  );
};
