/**
 * Motion & Accessibility Preferences Utility
 * Supports both OS `prefers-reduced-motion` and explicit user toggle ("極速無動畫模式").
 */

export const REDUCED_MOTION_STORAGE_KEY = 'fse_reduced_motion_mode';
export const MOTION_PREF_CHANGED_EVENT = 'fse-motion-pref-changed';

export function getSystemPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function getStoredReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return localStorage.getItem(REDUCED_MOTION_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function isEffectiveReducedMotion(): boolean {
  return getStoredReducedMotion() || getSystemPrefersReducedMotion();
}

export function applyReducedMotionToDocument(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (enabled) {
    root.setAttribute('data-reduced-motion', 'true');
  } else {
    root.removeAttribute('data-reduced-motion');
  }
}

export function setStoredReducedMotion(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(REDUCED_MOTION_STORAGE_KEY, enabled ? 'true' : 'false');
    }
  } catch {}
  applyReducedMotionToDocument(enabled || getSystemPrefersReducedMotion());
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MOTION_PREF_CHANGED_EVENT, { detail: { enabled } }));
  }
}
