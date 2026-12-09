// Font Size & Responsive Fluid Readability Management for FSE Web

export type FontSizeLevel = 'sm' | 'md' | 'lg' | 'xl';

export interface FontSizeOption {
  level: FontSizeLevel;
  label: string;
  shortLabel: string;
  multiplier: number;
  description: string;
}

export const FONT_SIZE_OPTIONS: FontSizeOption[] = [
  {
    level: 'sm',
    label: '緊湊 (小)',
    shortLabel: '小',
    multiplier: 0.88,
    description: '預設緊湊視圖，版面精煉高密度'
  },
  {
    level: 'md',
    label: '標準 (中)',
    shortLabel: '中',
    multiplier: 1.0,
    description: '標準自適應流體字級'
  },
  {
    level: 'lg',
    label: '放大 (大)',
    shortLabel: '大',
    multiplier: 1.12,
    description: '提升字體對比與遠距閱讀'
  },
  {
    level: 'xl',
    label: '特大 (特大)',
    shortLabel: '特大',
    multiplier: 1.25,
    description: '適合平板立架或無塵室站姿遠看'
  }
];

export function getStoredFontSize(): FontSizeLevel {
  if (typeof window === 'undefined') return 'sm';
  try {
    const saved = localStorage.getItem('fse_font_size_level');
    if (saved === 'sm' || saved === 'md' || saved === 'lg' || saved === 'xl') {
      return saved;
    }
  } catch (e) {}
  return 'sm';
}

export function applyFontSizeToDocument(level: FontSizeLevel): void {
  if (typeof document === 'undefined') return;
  try {
    document.documentElement.setAttribute('data-font-size', level);
    const opt = FONT_SIZE_OPTIONS.find(o => o.level === level) || FONT_SIZE_OPTIONS[0];
    document.documentElement.style.setProperty('--font-scale', opt.multiplier.toString());
    localStorage.setItem('fse_font_size_level', level);
  } catch (e) {}
}

export function cycleNextFontSize(current: FontSizeLevel): FontSizeLevel {
  const levels: FontSizeLevel[] = ['sm', 'md', 'lg', 'xl'];
  const idx = levels.indexOf(current);
  const nextIdx = (idx + 1) % levels.length;
  return levels[nextIdx];
}

// =========================================================
// Study-Only Text Scale (標準 / 放大護眼)
// Scales ONLY English sentences, word cards, KK phonetics,
// and Chinese translations via --study-scale without bloating
// header/buttons/containers.
// =========================================================
export type StudyTextScale = 'standard' | 'large';
export const STUDY_SCALE_STORAGE_KEY = 'fse_study_text_scale';
export const STUDY_SCALE_CHANGED_EVENT = 'fse-study-scale-changed';

export function getStoredStudyTextScale(): StudyTextScale {
  if (typeof window === 'undefined') return 'standard';
  try {
    const saved = localStorage.getItem(STUDY_SCALE_STORAGE_KEY);
    if (saved === 'standard' || saved === 'large') return saved;
  } catch (e) {}
  return 'standard';
}

export function applyStudyTextScaleToDocument(scale: StudyTextScale): void {
  if (typeof document === 'undefined') return;
  try {
    document.documentElement.setAttribute('data-study-scale', scale);
    document.documentElement.style.setProperty('--study-scale', scale === 'large' ? '1.15' : '1');
    localStorage.setItem(STUDY_SCALE_STORAGE_KEY, scale);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(STUDY_SCALE_CHANGED_EVENT, { detail: scale }));
    }
  } catch (e) {}
}

// =========================================================
// Desktop Viewport-Fit Mode (緊湊一屏 / 舒適模式)
// Default ON (true) so desktop >= 1024px fits cleanly in 100dvh.
// =========================================================
export const VIEWPORT_FIT_STORAGE_KEY = 'fse_viewport_fit_mode';
export const VIEWPORT_FIT_CHANGED_EVENT = 'fse-viewport-fit-changed';

export function getStoredViewportFitMode(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = localStorage.getItem(VIEWPORT_FIT_STORAGE_KEY);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
  } catch (e) {}
  return true;
}

export function applyViewportFitMode(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  try {
    document.documentElement.setAttribute('data-viewport-fit', enabled ? 'true' : 'false');
    localStorage.setItem(VIEWPORT_FIT_STORAGE_KEY, enabled ? 'true' : 'false');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(VIEWPORT_FIT_CHANGED_EVENT, { detail: enabled }));
    }
  } catch (e) {}
}

