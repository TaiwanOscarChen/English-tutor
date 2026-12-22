/**
 * 無感弱點自動偵測引擎 (Silent Weak-Point Auto-Detector, localStorage)
 *
 * 規則（全自動、無彈窗打擾、$0 本機運作）：
 * 1. 若同一句連按重聽 >= 2 次、拼句/口說測驗答錯、或遮罩反覆偷看 >= 2 次，
 *    自動增加弱點權重並記錄日期。
 * 2. 隔天課表（或排課輪播）自動將尚未解除的弱點句優先排至前段。
 * 3. 只要連續順利完成 2 次（不誤按、不偷看或主動標記已熟），自動解除弱點權重！
 */

export interface SilentWeakPointEntry {
  key: string;
  lessonId?: string;
  sampleEn: string;
  weight: number;
  consecutiveSuccesses: number;
  replayCount: number;
  mistakeCount: number;
  peekCount: number;
  flaggedDate: string; // YYYY-MM-DD
  updatedAt: number;
}

export type SilentWeakPointMap = Record<string, SilentWeakPointEntry>;

const STORAGE_KEY = 'fse_silent_weakpoints_v1';
const MAX_STORED_ENTRIES = 120;

// 暫存當前瀏覽階段的單句連續重聽與偷看計數（不寫滿 localStorage）
const sessionReplayTracker: { lastKey: string; count: number } = {
  lastKey: '',
  count: 0,
};
const sessionPeekCounts = new Map<string, number>();

export function getLocalDateStamp(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeWeakPointKey(sentenceOrId: string): string {
  return String(sentenceOrId || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function loadSilentWeakPoints(): SilentWeakPointMap {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return {};
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as SilentWeakPointMap;
    }
  } catch {}
  return {};
}

function saveSilentWeakPoints(map: SilentWeakPointMap): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    const entries = Object.values(map);
    if (entries.length > MAX_STORED_ENTRIES) {
      entries.sort((a, b) => b.weight - a.weight || b.updatedAt - a.updatedAt);
      const trimmed: SilentWeakPointMap = {};
      for (const e of entries.slice(0, MAX_STORED_ENTRIES)) {
        trimmed[e.key] = e;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

function upsertWeakPoint(
  sentenceEn: string,
  deltaWeight: number,
  reason: 'replay' | 'mistake' | 'peek',
  lessonId?: string,
  todayOverride?: string
): SilentWeakPointEntry | null {
  const key = normalizeWeakPointKey(sentenceEn);
  if (!key || key.length < 3) return null;

  const map = loadSilentWeakPoints();
  const today = todayOverride || getLocalDateStamp();
  const prev = map[key];

  const next: SilentWeakPointEntry = {
    key,
    lessonId: lessonId || prev?.lessonId,
    sampleEn: sentenceEn.trim(),
    weight: Math.min(10, Number(((prev?.weight || 0) + deltaWeight).toFixed(2))),
    consecutiveSuccesses: 0, // 一旦再次卡關即歸零連續成功次數
    replayCount: (prev?.replayCount || 0) + (reason === 'replay' ? 1 : 0),
    mistakeCount: (prev?.mistakeCount || 0) + (reason === 'mistake' ? 1 : 0),
    peekCount: (prev?.peekCount || 0) + (reason === 'peek' ? 1 : 0),
    flaggedDate: prev?.flaggedDate || today,
    updatedAt: Date.now(),
  };

  map[key] = next;
  saveSilentWeakPoints(map);
  return next;
}

/**
 * 記錄單句重聽：同一句連按重聽 >= 2 次自動加入弱點權重
 */
export function recordSentenceReplay(
  sentenceEn: string,
  lessonId?: string,
  todayOverride?: string
): { flagged: boolean; entry: SilentWeakPointEntry | null } {
  const key = normalizeWeakPointKey(sentenceEn);
  if (!key || key.length < 3) return { flagged: false, entry: null };

  if (sessionReplayTracker.lastKey === key) {
    sessionReplayTracker.count += 1;
  } else {
    sessionReplayTracker.lastKey = key;
    sessionReplayTracker.count = 1;
  }

  if (sessionReplayTracker.count >= 2) {
    const entry = upsertWeakPoint(sentenceEn, 2, 'replay', lessonId, todayOverride);
    return { flagged: true, entry };
  }
  return { flagged: false, entry: null };
}

/**
 * 記錄測驗答錯（拼句點錯、口說比對偏低等）：立刻加入弱點權重
 */
export function recordSentenceMistake(
  sentenceEn: string,
  lessonId?: string,
  todayOverride?: string
): SilentWeakPointEntry | null {
  return upsertWeakPoint(sentenceEn, 2.5, 'mistake', lessonId, todayOverride);
}

/**
 * 記錄遮罩偷看：同一句反覆偷看 >= 2 次自動加入弱點權重
 */
export function recordMaskPeek(
  sentenceEn: string,
  lessonId?: string,
  todayOverride?: string
): { flagged: boolean; entry: SilentWeakPointEntry | null } {
  const key = normalizeWeakPointKey(sentenceEn);
  if (!key || key.length < 3) return { flagged: false, entry: null };

  const count = (sessionPeekCounts.get(key) || 0) + 1;
  sessionPeekCounts.set(key, count);

  if (count >= 2) {
    const entry = upsertWeakPoint(sentenceEn, 1.5, 'peek', lessonId, todayOverride);
    return { flagged: true, entry };
  }
  return { flagged: false, entry: null };
}

/**
 * 記錄順利完成一次練習：連續順利完成 2 次後自動解除弱點權重
 */
export function recordSmoothSuccess(sentenceEn: string): {
  resolved: boolean;
  remainingSuccessesNeeded: number;
} {
  const key = normalizeWeakPointKey(sentenceEn);
  if (!key) return { resolved: false, remainingSuccessesNeeded: 0 };

  const map = loadSilentWeakPoints();
  const existing = map[key];
  if (!existing) {
    return { resolved: false, remainingSuccessesNeeded: 0 };
  }

  const nextSuccesses = (existing.consecutiveSuccesses || 0) + 1;
  if (nextSuccesses >= 2) {
    delete map[key];
    sessionPeekCounts.delete(key);
    saveSilentWeakPoints(map);
    return { resolved: true, remainingSuccessesNeeded: 0 };
  }

  map[key] = {
    ...existing,
    consecutiveSuccesses: nextSuccesses,
    weight: Math.max(1, Number((existing.weight - 1).toFixed(2))),
    updatedAt: Date.now(),
  };
  saveSilentWeakPoints(map);
  return { resolved: false, remainingSuccessesNeeded: 2 - nextSuccesses };
}

/**
 * 查詢某句是否處於待優先複習的弱點狀態，並回傳權重分數（0 表示非弱點）
 */
export function getWeakPointPriorityWeight(
  sentenceEn: string,
  lessonId?: string,
  options?: {
    /** 預設 true：僅優先提升「昨日或更早標記」或權重 >= 3 的高優先弱點到隔天/下一輪課表前段 */
    nextDayPriorityOnly?: boolean;
    todayDate?: string;
    mapOverride?: SilentWeakPointMap;
  }
): number {
  const map = options?.mapOverride || loadSilentWeakPoints();
  const key = normalizeWeakPointKey(sentenceEn);
  let entry = key ? map[key] : undefined;
  if (!entry && lessonId) {
    entry = Object.values(map).find((e) => e.lessonId === lessonId);
  }
  if (!entry || entry.weight <= 0) return 0;

  const today = options?.todayDate || getLocalDateStamp();
  const isFromPreviousDay = entry.flaggedDate < today;
  if (options?.nextDayPriorityOnly && !isFromPreviousDay && entry.weight < 3.5) {
    return 0;
  }
  // 隔天觸發給予額外權重加成，確保排在隔天課表最前段
  return isFromPreviousDay ? entry.weight + 5 : entry.weight;
}

/**
 * 排課輔助函式：將弱點項目無縫提升至清單前段（保留其餘項目原本的日期輪播順序）
 */
export function promoteWeakPointsInList<T>(
  items: readonly T[],
  getEnglish: (item: T) => string,
  getId?: (item: T) => string,
  options?: {
    maxPromoted?: number;
    todayDate?: string;
    mapOverride?: SilentWeakPointMap;
  }
): T[] {
  if (items.length <= 1) return [...items];
  const map = options?.mapOverride || loadSilentWeakPoints();
  if (Object.keys(map).length === 0) return [...items];

  const maxPromoted = options?.maxPromoted ?? 3;
  const scoredWeak: Array<{ item: T; score: number }> = [];
  const rest: T[] = [];

  for (const item of items) {
    const score = getWeakPointPriorityWeight(getEnglish(item), getId?.(item), {
      nextDayPriorityOnly: true,
      todayDate: options?.todayDate,
      mapOverride: map,
    });
    if (score > 0) {
      scoredWeak.push({ item, score });
    } else {
      rest.push(item);
    }
  }

  if (scoredWeak.length === 0) return [...items];

  scoredWeak.sort((a, b) => b.score - a.score);
  const promoted = scoredWeak.slice(0, maxPromoted).map((x) => x.item);
  const overflowWeak = scoredWeak.slice(maxPromoted).map((x) => x.item);
  return [...promoted, ...rest, ...overflowWeak];
}

/**
 * 供單元測試重置記憶體計數器
 */
export function resetSessionWeakPointCounters(): void {
  sessionReplayTracker.lastKey = '';
  sessionReplayTracker.count = 0;
  sessionPeekCounts.clear();
}
