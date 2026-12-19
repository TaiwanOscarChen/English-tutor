/**
 * Smart Weak-Sentence Auto-Slowdown Tracker ($0 localStorage)
 *
 * Rules:
 * - Tracks how many times each sentence is marked "沒聽懂／再練" (weakCount).
 * - Once weakCount >= 2, automatically activates slow reinforcement mode:
 *   - Playback rate drops to 0.75x (both Daily Drill & Car Audio)
 *   - Repeats +1 extra time automatically
 *   - Displays a minimal corner badge "慢速強化中"
 * - Automatically clears/restores normal speed as soon as:
 *   - User clicks "秒懂" (recordInstantKnow), OR
 *   - User answers correctly 2 times (recordCorrectAnswer reaches correctStreak >= 2).
 */

export const WEAK_SENTENCE_STORAGE_KEY = 'fse_weak_sentence_map_v1';
export const WEAK_SENTENCE_UPDATED_EVENT = 'fse-weak-sentence-updated';
export const WEAK_SLOW_THRESHOLD = 2;
export const WEAK_SLOW_RATE = 0.75;
export const WEAK_CLEAR_CORRECT_COUNT = 2;

export interface WeakSentenceRecord {
  lessonId: string;
  weakCount: number;
  correctStreak: number;
  updatedAt: number;
}

export type WeakSentenceMap = Record<string, WeakSentenceRecord>;

function getStore(storage?: Storage): Storage | undefined {
  if (storage) return storage;
  if (typeof window !== 'undefined') return window.localStorage;
  return undefined;
}

export function loadWeakSentenceMap(storage?: Storage): WeakSentenceMap {
  const store = getStore(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(WEAK_SENTENCE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as WeakSentenceMap;
    }
  } catch {}
  return {};
}

function saveWeakSentenceMap(map: WeakSentenceMap, storage?: Storage): void {
  const store = getStore(storage);
  if (!store) return;
  try {
    store.setItem(WEAK_SENTENCE_STORAGE_KEY, JSON.stringify(map));
    if (typeof window !== 'undefined' && !storage) {
      window.dispatchEvent(new CustomEvent(WEAK_SENTENCE_UPDATED_EVENT));
    }
  } catch {}
}

export function isWeakSlowReinforced(
  lessonId: string | undefined | null,
  map?: WeakSentenceMap,
  storage?: Storage
): boolean {
  if (!lessonId) return false;
  const source = map || loadWeakSentenceMap(storage);
  const rec = source[lessonId];
  return Boolean(rec && rec.weakCount >= WEAK_SLOW_THRESHOLD);
}

export function getWeakSentenceRecord(
  lessonId: string | undefined | null,
  storage?: Storage
): WeakSentenceRecord | null {
  if (!lessonId) return null;
  const map = loadWeakSentenceMap(storage);
  return map[lessonId] || null;
}

/**
 * 標記「沒聽懂／再練」：累計次數 +1 並重置連對紀錄。達 2 次自動啟用 0.75x 慢速強化 + 多播 1 次。
 */
export function recordWeakMark(lessonId: string, storage?: Storage): WeakSentenceRecord {
  const map = loadWeakSentenceMap(storage);
  const prev = map[lessonId];
  const next: WeakSentenceRecord = {
    lessonId,
    weakCount: (prev?.weakCount || 0) + 1,
    correctStreak: 0,
    updatedAt: Date.now(),
  };
  map[lessonId] = next;
  saveWeakSentenceMap(map, storage);
  return next;
}

/**
 * 標記「秒懂」：立即清除慢速強化狀態並恢復原速。
 */
export function recordInstantKnow(lessonId: string, storage?: Storage): WeakSentenceRecord {
  const map = loadWeakSentenceMap(storage);
  const next: WeakSentenceRecord = {
    lessonId,
    weakCount: 0,
    correctStreak: 0,
    updatedAt: Date.now(),
  };
  delete map[lessonId];
  saveWeakSentenceMap(map, storage);
  return next;
}

/**
 * 答對一次（聽力測驗／句子積木／昨日快篩）：若處於弱句紀錄中，累計答對 2 次即自動解除慢速強化並恢復原速。
 */
export function recordCorrectAnswer(lessonId: string, storage?: Storage): {
  cleared: boolean;
  record: WeakSentenceRecord | null;
} {
  const map = loadWeakSentenceMap(storage);
  const prev = map[lessonId];
  if (!prev || prev.weakCount <= 0) {
    return { cleared: false, record: null };
  }
  const nextCorrect = (prev.correctStreak || 0) + 1;
  if (nextCorrect >= WEAK_CLEAR_CORRECT_COUNT) {
    delete map[lessonId];
    saveWeakSentenceMap(map, storage);
    return { cleared: true, record: null };
  }
  const next: WeakSentenceRecord = {
    ...prev,
    correctStreak: nextCorrect,
    updatedAt: Date.now(),
  };
  map[lessonId] = next;
  saveWeakSentenceMap(map, storage);
  return { cleared: false, record: next };
}

/**
 * 取得有效朗讀速度：弱句達 2 次以上自動套用 0.75x，其餘維持使用者設定語速。
 */
export function getEffectiveWeakAwareRate(
  lessonId: string | undefined | null,
  baseRate: number,
  storage?: Storage
): number {
  if (isWeakSlowReinforced(lessonId, undefined, storage)) {
    return WEAK_SLOW_RATE;
  }
  return baseRate;
}

/**
 * 取得額外重複朗讀次數：弱句達 2 次以上自動 +1 次。
 */
export function getWeakExtraRepeatCount(
  lessonId: string | undefined | null,
  storage?: Storage
): number {
  return isWeakSlowReinforced(lessonId, undefined, storage) ? 1 : 0;
}
