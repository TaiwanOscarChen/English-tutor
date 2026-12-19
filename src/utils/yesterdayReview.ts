/**
 * Next-Day "10-Second Yesterday Quick-Review" Tracker ($0 localStorage)
 *
 * Records practiced lessonIds keyed by Taiwan local date (Asia/Taipei, YYYY-MM-DD).
 * On the first visit after a Taiwan date rollover, if the user practiced >= 1 sentence
 * on the previous day (or most recent prior active day), surfaces up to 2 sentences
 * for a lightweight, non-blocking 10-second check-in.
 */

export const YESTERDAY_REVIEW_STORAGE_KEY = 'fse_yesterday_review_v1';
export const YESTERDAY_REVIEW_UPDATED_EVENT = 'fse-yesterday-review-updated';

export interface YesterdayReviewStore {
  /** Map of Taiwan YYYY-MM-DD -> ordered list of practiced lessonIds */
  historyByDate: Record<string, string[]>;
  /** Taiwan YYYY-MM-DD on which the user completed or dismissed the quick-review card */
  handledOnDate?: string;
}

function getStore(storage?: Storage): Storage | undefined {
  if (storage) return storage;
  if (typeof window !== 'undefined') return window.localStorage;
  return undefined;
}

/**
 * Returns current date string in Asia/Taipei timezone (YYYY-MM-DD).
 */
export function getTaiwanDateString(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  // Fallback: UTC+8 offset
  const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return utc8.toISOString().slice(0, 10);
}

/**
 * Returns the Taiwan YYYY-MM-DD date string for N days before the given YYYY-MM-DD.
 */
export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function loadYesterdayReviewStore(storage?: Storage): YesterdayReviewStore {
  const store = getStore(storage);
  if (!store) return { historyByDate: {} };
  try {
    const raw = store.getItem(YESTERDAY_REVIEW_STORAGE_KEY);
    if (!raw) return { historyByDate: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.historyByDate && typeof parsed.historyByDate === 'object') {
      return {
        historyByDate: parsed.historyByDate,
        handledOnDate: typeof parsed.handledOnDate === 'string' ? parsed.handledOnDate : undefined,
      };
    }
  } catch {}
  return { historyByDate: {} };
}

function saveYesterdayReviewStore(data: YesterdayReviewStore, storage?: Storage): void {
  const store = getStore(storage);
  if (!store) return;
  try {
    // Keep only the most recent 14 active dates to keep localStorage tiny
    const sortedDates = Object.keys(data.historyByDate).sort().slice(-14);
    const trimmed: Record<string, string[]> = {};
    for (const d of sortedDates) {
      trimmed[d] = data.historyByDate[d];
    }
    store.setItem(
      YESTERDAY_REVIEW_STORAGE_KEY,
      JSON.stringify({
        historyByDate: trimmed,
        handledOnDate: data.handledOnDate,
      })
    );
    if (typeof window !== 'undefined' && !storage) {
      window.dispatchEvent(new CustomEvent(YESTERDAY_REVIEW_UPDATED_EVENT));
    }
  } catch {}
}

/**
 * Records a lesson practiced on the given Taiwan date (defaults to today Asia/Taipei).
 */
export function recordPracticedLessonForDate(
  lessonId: string,
  taiwanDate: string = getTaiwanDateString(),
  storage?: Storage
): void {
  if (!lessonId) return;
  const data = loadYesterdayReviewStore(storage);
  const existing = Array.isArray(data.historyByDate[taiwanDate]) ? data.historyByDate[taiwanDate] : [];
  const nextList = [lessonId, ...existing.filter((id) => id !== lessonId)].slice(0, 12);
  data.historyByDate[taiwanDate] = nextList;
  saveYesterdayReviewStore(data, storage);
}

/**
 * Returns up to 2 lesson IDs practiced yesterday (Taiwan date = today - 1 day)
 * if today's quick-review has not yet been completed or dismissed.
 */
export function getYesterdayQuickReviewLessonIds(
  todayTaiwanDate: string = getTaiwanDateString(),
  maxCount: number = 2,
  storage?: Storage
): string[] {
  const data = loadYesterdayReviewStore(storage);
  if (data.handledOnDate === todayTaiwanDate) {
    return [];
  }

  const yesterdayDate = shiftDateString(todayTaiwanDate, -1);
  const yesterdayIds = data.historyByDate[yesterdayDate];
  if (Array.isArray(yesterdayIds) && yesterdayIds.length > 0) {
    return yesterdayIds.slice(0, maxCount);
  }
  return [];
}

/**
 * Marks today's yesterday quick-review card as completed or dismissed so it collapses smoothly.
 */
export function markYesterdayQuickReviewHandled(
  todayTaiwanDate: string = getTaiwanDateString(),
  storage?: Storage
): void {
  const data = loadYesterdayReviewStore(storage);
  data.handledOnDate = todayTaiwanDate;
  saveYesterdayReviewStore(data, storage);
}
