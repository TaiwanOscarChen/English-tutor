import { isSoundEnabled, setSoundEnabled } from './audioEffects';

export const UI_SOUND_CHANGED_EVENT = 'fse-ui-sound-changed';
export const ANNOTATION_LEVEL_CHANGED_EVENT = 'fse-annotation-level-changed';
export const LINKING_HINTS_CHANGED_EVENT = 'fse-linking-hints-changed';
export const DAILY_ACTIVITY_CHANGED_EVENT = 'fse-daily-activity-changed';

export type StoredAnnotationLevel = 'full' | 'kk' | 'raw';

const ANNOTATION_STORAGE_KEY = 'fse_annotation_level';
const LINKING_STORAGE_KEY = 'fse_show_linking_hints';
const DAILY_ACTIVITY_STORAGE_KEY = 'fse_daily_activity_log_v1';

let sharedUiAudioCtx: AudioContext | null = null;

function getUiAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedUiAudioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      try {
        sharedUiAudioCtx = new AudioCtx();
      } catch {
        return null;
      }
    }
  }
  if (sharedUiAudioCtx && sharedUiAudioCtx.state === 'suspended') {
    sharedUiAudioCtx.resume().catch(() => {});
  }
  return sharedUiAudioCtx;
}

export function isUiSoundEnabled(): boolean {
  return isSoundEnabled();
}

export function setUiSoundEnabled(enabled: boolean): void {
  setSoundEnabled(enabled);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(UI_SOUND_CHANGED_EVENT, { detail: { enabled } }));
  }
}

export function isReducedMotionActive(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  return (
    Boolean(document.documentElement?.classList?.contains('reduced-motion')) ||
    document.documentElement?.getAttribute?.('data-reduced-motion') === 'true' ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

/**
 * 輕脆機械式扣合音（積木歸位 / 單字按鈕 / 分頁切換）
 */
export function playSnap(): void {
  if (!isUiSoundEnabled()) return;
  try {
    const ctx = getUiAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.058);
  } catch {
    // Graceful silent fallback
  }
}

/**
 * 柔和清亮上行和弦（盲測通關 / 測驗滿分 / 搶答 Combo）
 */
export function playSuccess(): void {
  if (!isUiSoundEnabled()) return;
  try {
    const ctx = getUiAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66]; // D5 -> F#5 -> A5 -> D6 soft major triad

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  } catch {
    // Graceful silent fallback
  }
}

/**
 * 溫和低沉提示音（選錯積木 / 答錯題目）
 */
export function playError(): void {
  if (!isUiSoundEnabled()) return;
  try {
    const ctx = getUiAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(168, now + 0.13);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.155);
  } catch {
    // Graceful silent fallback
  }
}

// =========================================================================
// Shared Preferences Sync (Annotation Level & Linking Hints)
// =========================================================================

export function getStoredAnnotationLevel(): StoredAnnotationLevel {
  if (typeof window === 'undefined') return 'full';
  try {
    const saved = localStorage.getItem(ANNOTATION_STORAGE_KEY);
    if (saved === 'full' || saved === 'kk' || saved === 'raw') return saved;
  } catch {}
  return 'full';
}

export function setStoredAnnotationLevel(level: StoredAnnotationLevel): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ANNOTATION_STORAGE_KEY, level);
    window.dispatchEvent(new CustomEvent(ANNOTATION_LEVEL_CHANGED_EVENT, { detail: { level } }));
  } catch {}
}

export function getStoredLinkingHints(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(LINKING_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setStoredLinkingHints(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LINKING_STORAGE_KEY, enabled ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent(LINKING_HINTS_CHANGED_EVENT, { detail: { enabled } }));
  } catch {}
}

// =========================================================================
// 7-Day Study Activity Dots Log (for Top SVG Ring Popover)
// =========================================================================

function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function recordTodayActivity(increment: number = 1): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(DAILY_ACTIVITY_STORAGE_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    const todayKey = formatLocalDateKey(new Date());
    map[todayKey] = (typeof map[todayKey] === 'number' ? map[todayKey] : 0) + increment;
    // Prune entries older than 30 days
    const cutoff = Date.now() - 30 * 86_400_000;
    for (const k of Object.keys(map)) {
      const ts = new Date(`${k}T00:00:00`).getTime();
      if (Number.isFinite(ts) && ts < cutoff) {
        delete map[k];
      }
    }
    localStorage.setItem(DAILY_ACTIVITY_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(DAILY_ACTIVITY_CHANGED_EVENT));
  } catch {}
}

export interface DayActivityDot {
  dateKey: string;
  weekdayLabel: string;
  dayNumber: string;
  count: number;
  isToday: boolean;
}

const WEEKDAY_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function getLast7DaysActivity(): DayActivityDot[] {
  let map: Record<string, number> = {};
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(DAILY_ACTIVITY_STORAGE_KEY);
      if (raw) map = JSON.parse(raw);
    } catch {}
  }

  const today = new Date();
  const result: DayActivityDot[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = formatLocalDateKey(d);
    result.push({
      dateKey: key,
      weekdayLabel: WEEKDAY_ZH[d.getDay()],
      dayNumber: `${d.getMonth() + 1}/${d.getDate()}`,
      count: typeof map[key] === 'number' ? map[key] : 0,
      isToday: offset === 0,
    });
  }
  return result;
}
