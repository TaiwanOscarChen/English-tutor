import { Lesson } from '../types';

export type MemoryRating = 'hard' | 'good' | 'easy';

export interface SrsCardState {
  lessonId: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lastRating: MemoryRating;
  lastReviewedAt: number;
  nextReviewAt: number;
  /** 答錯或需重練累積次數（>= 2 自動拉高隔日與駕車優先權重） */
  mistakeCount?: number;
  /** 優先權重（>= 2 自動排入今日任務與駕車隨身聽前兩順位） */
  priorityWeight?: number;
  /** 需以 0.75x 慢速＋視覺圖示加強出現 */
  needsGentleSlow?: boolean;
  /** 本單元常忘單字清單 */
  forgottenWords?: string[];
  /** 1/3/7 天間隔重複：標記待複習的時間戳記 */
  markedAt?: number;
  /** 1/3/7 天間隔重複進度階段（0 -> 1天, 1 -> 3天, 2 -> 7天） */
  spacedStage?: 0 | 1 | 2 | 3;
}

export const SRS_STORAGE_KEY = 'fse_srs_memory_v1';
export const SPACED_REPETITION_INTERVALS_DAYS = [1, 3, 7] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

export function loadSrsMap(): Record<string, SrsCardState> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = localStorage.getItem(SRS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveSrsMap(map: Record<string, SrsCardState>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(map));
    const dispatch = () => {
      try {
        window.dispatchEvent(new CustomEvent('fse-srs-updated'));
      } catch {}
    };
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(dispatch);
    } else {
      window.setTimeout(dispatch, 0);
    }
  } catch {
    // Ignore storage quota errors safely
  }
}

/**
 * SM-2 Spaced Repetition calculation tailored for short FSE cleanroom drills
 * - 點擊「再練」(hard)：自動提高優先權重，排入隔日任務與駕車前兩順位並標記 0.75x 溫柔加強
 * - 點擊「秒懂」(easy)：降回正常間隔並清除常忘權重
 */
export function rateLessonMemory(
  lessonId: string,
  rating: MemoryRating,
  now: number = Date.now()
): { updatedCard: SrsCardState; map: Record<string, SrsCardState> } {
  const map = loadSrsMap();
  const prev = map[lessonId];

  let repetitions = prev?.repetitions ?? 0;
  let easeFactor = prev?.easeFactor ?? 2.5;
  let intervalDays = prev?.intervalDays ?? 0;
  let mistakeCount = prev?.mistakeCount ?? 0;
  let priorityWeight = prev?.priorityWeight ?? 0;
  let needsGentleSlow = prev?.needsGentleSlow ?? false;
  let forgottenWords = Array.isArray(prev?.forgottenWords) ? [...prev.forgottenWords] : [];

  let markedAt = prev?.markedAt;
  let spacedStage: 0 | 1 | 2 | 3 = prev?.spacedStage ?? 0;

  if (rating === 'hard') {
    repetitions = 0;
    // 標記待複習：立即排入今日優先，並啟動 1 / 3 / 7 天間隔重複時間戳
    intervalDays = 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    mistakeCount = Math.max(2, mistakeCount + 1);
    priorityWeight = Math.min(5, Math.max(2, priorityWeight + 2));
    needsGentleSlow = true;
    markedAt = now;
    spacedStage = 0;
  } else if (rating === 'good') {
    repetitions += 1;
    if (repetitions === 1) {
      intervalDays = SPACED_REPETITION_INTERVALS_DAYS[0]; // 1 天
      spacedStage = 1;
    } else if (repetitions === 2) {
      intervalDays = SPACED_REPETITION_INTERVALS_DAYS[1]; // 3 天
      spacedStage = 2;
    } else {
      intervalDays = SPACED_REPETITION_INTERVALS_DAYS[2]; // 7 天
      spacedStage = 3;
    }
    priorityWeight = Math.max(0, priorityWeight - 1);
    mistakeCount = Math.max(0, mistakeCount - 1);
    needsGentleSlow = priorityWeight >= 2;
  } else {
    // 'easy'（秒懂）：跳至 7 天後回溫，解除常忘優先權
    repetitions += 1;
    easeFactor = Math.min(3.0, Number((easeFactor + 0.15).toFixed(2)));
    intervalDays = SPACED_REPETITION_INTERVALS_DAYS[2];
    spacedStage = 3;
    mistakeCount = 0;
    priorityWeight = 0;
    needsGentleSlow = false;
    forgottenWords = [];
  }

  const nextReviewAt = rating === 'hard' ? now : now + intervalDays * DAY_MS;

  const updatedCard: SrsCardState = {
    lessonId,
    intervalDays,
    easeFactor,
    repetitions,
    lastRating: rating,
    lastReviewedAt: now,
    nextReviewAt,
    mistakeCount,
    priorityWeight,
    needsGentleSlow,
    forgottenWords,
    markedAt,
    spacedStage,
  };

  const nextMap = {
    ...map,
    [lessonId]: updatedCard,
  };
  saveSrsMap(nextMap);

  return { updatedCard, map: nextMap };
}

/**
 * 記錄答錯或需加強的單字／句子：
 * 答錯達 2 次時自動拉高優先權重（隔日排進今日任務與駕車隨身聽前兩順位，以 0.75x + 圖示加強）
 */
export function recordLessonMistake(
  lessonId: string,
  word?: string,
  now: number = Date.now()
): { updatedCard: SrsCardState; map: Record<string, SrsCardState>; promoted: boolean } {
  const map = loadSrsMap();
  const prev = map[lessonId];
  const nextMistakeCount = (prev?.mistakeCount ?? 0) + 1;
  const promoted = nextMistakeCount >= 2;
  const nextPriorityWeight = promoted
    ? Math.min(5, Math.max(2, (prev?.priorityWeight ?? 0) + 1))
    : prev?.priorityWeight ?? 0;

  const cleanWord = String(word ?? '').trim().toLowerCase();
  const prevWords = Array.isArray(prev?.forgottenWords) ? prev.forgottenWords : [];
  const nextWords = cleanWord
    ? Array.from(new Set([cleanWord, ...prevWords])).slice(0, 6)
    : prevWords;

  const updatedCard: SrsCardState = {
    lessonId,
    intervalDays: promoted ? 0 : prev?.intervalDays ?? 0,
    easeFactor: prev?.easeFactor ?? 2.3,
    repetitions: promoted ? 0 : prev?.repetitions ?? 0,
    lastRating: promoted ? 'hard' : prev?.lastRating ?? 'good',
    lastReviewedAt: now,
    nextReviewAt: promoted ? now : prev?.nextReviewAt ?? now,
    mistakeCount: nextMistakeCount,
    priorityWeight: nextPriorityWeight,
    needsGentleSlow: promoted ? true : prev?.needsGentleSlow ?? false,
    forgottenWords: nextWords,
  };

  const nextMap = { ...map, [lessonId]: updatedCard };
  saveSrsMap(nextMap);
  return { updatedCard, map: nextMap, promoted };
}

/**
 * 當使用者答對該句測驗／盲測時，平順降回正常記憶間隔（解除常忘優先標記）
 */
export function recordLessonCorrectAnswer(
  lessonId: string,
  now: number = Date.now()
): Record<string, SrsCardState> {
  const map = loadSrsMap();
  const prev = map[lessonId];
  if (!prev || ((prev.priorityWeight ?? 0) === 0 && (prev.mistakeCount ?? 0) === 0 && !prev.needsGentleSlow)) {
    return map;
  }

  const nextCard: SrsCardState = {
    ...prev,
    mistakeCount: 0,
    priorityWeight: 0,
    needsGentleSlow: false,
    forgottenWords: [],
    lastRating: prev.lastRating === 'hard' ? 'good' : prev.lastRating,
    intervalDays: Math.max(1, prev.intervalDays || 1),
    nextReviewAt: Math.max(prev.nextReviewAt, now + DAY_MS),
    lastReviewedAt: now,
  };

  const nextMap = { ...map, [lessonId]: nextCard };
  saveSrsMap(nextMap);
  return nextMap;
}

export function isHighPriorityLesson(
  lessonId: string,
  srsMap: Record<string, SrsCardState>
): boolean {
  const entry = srsMap[lessonId];
  if (!entry) return false;
  return Boolean(
    entry.needsGentleSlow ||
      (entry.priorityWeight ?? 0) >= 2 ||
      (entry.mistakeCount ?? 0) >= 2 ||
      entry.lastRating === 'hard'
  );
}

export function getHighPriorityLessonIds(
  srsMap: Record<string, SrsCardState>
): string[] {
  return Object.values(srsMap)
    .filter((entry) =>
      Boolean(
        entry &&
          (entry.needsGentleSlow ||
            (entry.priorityWeight ?? 0) >= 2 ||
            (entry.mistakeCount ?? 0) >= 2 ||
            entry.lastRating === 'hard')
      )
    )
    .sort((a, b) => {
      const weightDiff = (b.priorityWeight ?? 0) - (a.priorityWeight ?? 0);
      if (weightDiff !== 0) return weightDiff;
      const mistakeDiff = (b.mistakeCount ?? 0) - (a.mistakeCount ?? 0);
      if (mistakeDiff !== 0) return mistakeDiff;
      return (b.lastReviewedAt ?? 0) - (a.lastReviewedAt ?? 0);
    })
    .map((e) => e.lessonId);
}

export function isLessonDueForReview(
  lessonId: string,
  srsMap: Record<string, SrsCardState>,
  now: number = Date.now()
): boolean {
  const entry = srsMap[lessonId];
  if (!entry) return true; // Unreviewed lessons are ready for study/review
  return entry.nextReviewAt <= now;
}

export function isLessonMastered(
  lessonId: string,
  srsMap: Record<string, SrsCardState>,
  now: number = Date.now()
): boolean {
  const entry = srsMap[lessonId];
  if (!entry) return false;
  return entry.lastRating !== 'hard' && !entry.needsGentleSlow && entry.nextReviewAt > now;
}

export function getDueLessonsCount(
  lessons: Lesson[],
  srsMap: Record<string, SrsCardState>,
  now: number = Date.now()
): number {
  return lessons.filter((l) => isLessonDueForReview(l.id, srsMap, now)).length;
}

export function formatNextReviewLabel(
  entry?: SrsCardState,
  now: number = Date.now()
): string {
  if (!entry) return '新句型 · 慢慢聽熟即可';
  if (entry.needsGentleSlow || (entry.priorityWeight ?? 0) >= 2 || entry.lastRating === 'hard') {
    return '待複習 · 1/3/7 天自動插播回溫';
  }
  if (entry.nextReviewAt <= now) {
    return '到期複習 · 排入駕車清單前方';
  }
  const diffDays = Math.max(1, Math.ceil((entry.nextReviewAt - now) / DAY_MS));
  return `已記熟 · ${diffDays} 天後再見`;
}
