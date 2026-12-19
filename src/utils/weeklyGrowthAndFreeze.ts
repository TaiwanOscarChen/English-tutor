/**
 * Zero-cost ($0) Local Weekly Streak Freeze Shield & 30-Second Growth Report
 * Persists purely in localStorage under `fse_weekly_growth_freeze_v1`.
 * - Weekly 1 free Streak Freeze Shield (auto-refills every Taiwan ISO week).
 * - Auto-preserves streak when the user misses exactly 1 day (2-day gap).
 * - Tracks weekly learned sentences, finished stories, TOEIC Q&As, and top 3 sentences.
 */

export const WEEKLY_GROWTH_STORAGE_KEY = 'fse_weekly_growth_freeze_v1';
export const WEEKLY_GROWTH_UPDATED_EVENT = 'fse-weekly-growth-updated';
export const WEEKLY_FREEZE_LIMIT = 1;
export const STREAK_FREEZE_TOAST_MESSAGE = '昨天忙碌沒關係，保護盾幫你守住連勝了！';

export interface WeeklySentenceHit {
  id: string;
  english: string;
  chinese: string;
  count: number;
  lastPracticedAt: number;
}

export interface WeeklyGrowthAndFreezeState {
  weekKey: string;
  shieldsRemaining: number;
  lastActiveDate: string | null;
  lastFreezeUsedDate: string | null;
  learnedLessons: Record<string, WeeklySentenceHit>;
  storiesFinishedCount: number;
  toeicCompletedCount: number;
}

export interface StreakFreezeEvaluationResult {
  nextStreak: number;
  freezeUsed: boolean;
  freezeMessage: string | null;
  shieldsRemaining: number;
  dayGap: number;
}

export interface WeeklyGrowthSummary {
  weekKey: string;
  learnedCount: number;
  storiesFinishedCount: number;
  toeicCompletedCount: number;
  top3Sentences: WeeklySentenceHit[];
  shieldsRemaining: number;
  weeklyShieldLimit: number;
  lastFreezeUsedDate: string | null;
}

function getLocalTaiwanDateString(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value || String(now.getFullYear());
    const m = parts.find((p) => p.type === 'month')?.value || String(now.getMonth() + 1).padStart(2, '0');
    const d = parts.find((p) => p.type === 'day')?.value || String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/**
 * Parse YYYY-MM-DD into a UTC Date at midnight for deterministic day-diff math.
 */
function parseDateKeyToUtc(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

export function getDayGapBetweenDateKeys(fromDateStr: string, toDateStr: string): number {
  const a = parseDateKeyToUtc(fromDateStr);
  const b = parseDateKeyToUtc(toDateStr);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/**
 * Computes ISO week key (e.g. "2026-W51") from a YYYY-MM-DD Taiwan date string.
 * Monday is day 1, Sunday is day 7.
 */
export function getTaiwanWeekKey(dateStr?: string): string {
  const target = parseDateKeyToUtc(dateStr || getLocalTaiwanDateString()) || new Date();
  const utc = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function createFreshState(weekKey: string, lastActiveDate: string | null = null): WeeklyGrowthAndFreezeState {
  return {
    weekKey,
    shieldsRemaining: WEEKLY_FREEZE_LIMIT,
    lastActiveDate,
    lastFreezeUsedDate: null,
    learnedLessons: {},
    storiesFinishedCount: 0,
    toeicCompletedCount: 0,
  };
}

function emitWeeklyGrowthUpdated(): void {
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(WEEKLY_GROWTH_UPDATED_EVENT));
    } catch {}
  }
}

export function loadWeeklyGrowthState(todayDateStr?: string): WeeklyGrowthAndFreezeState {
  const today = todayDateStr || getLocalTaiwanDateString();
  const currentWeek = getTaiwanWeekKey(today);

  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return createFreshState(currentWeek, null);
  }

  try {
    const raw = localStorage.getItem(WEEKLY_GROWTH_STORAGE_KEY);
    if (!raw) {
      return createFreshState(currentWeek, null);
    }
    const parsed = JSON.parse(raw) as Partial<WeeklyGrowthAndFreezeState>;
    if (!parsed || typeof parsed !== 'object') {
      return createFreshState(currentWeek, null);
    }

    // Weekly rollover: auto-replenish 1 free shield and reset weekly counters
    if (parsed.weekKey !== currentWeek) {
      const rolled: WeeklyGrowthAndFreezeState = {
        weekKey: currentWeek,
        shieldsRemaining: WEEKLY_FREEZE_LIMIT,
        lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null,
        lastFreezeUsedDate: typeof parsed.lastFreezeUsedDate === 'string' ? parsed.lastFreezeUsedDate : null,
        learnedLessons: {},
        storiesFinishedCount: 0,
        toeicCompletedCount: 0,
      };
      saveWeeklyGrowthState(rolled, false);
      return rolled;
    }

    return {
      weekKey: currentWeek,
      shieldsRemaining:
        typeof parsed.shieldsRemaining === 'number'
          ? Math.max(0, Math.min(WEEKLY_FREEZE_LIMIT, parsed.shieldsRemaining))
          : WEEKLY_FREEZE_LIMIT,
      lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null,
      lastFreezeUsedDate: typeof parsed.lastFreezeUsedDate === 'string' ? parsed.lastFreezeUsedDate : null,
      learnedLessons:
        parsed.learnedLessons && typeof parsed.learnedLessons === 'object' ? parsed.learnedLessons : {},
      storiesFinishedCount:
        typeof parsed.storiesFinishedCount === 'number' ? Math.max(0, parsed.storiesFinishedCount) : 0,
      toeicCompletedCount:
        typeof parsed.toeicCompletedCount === 'number' ? Math.max(0, parsed.toeicCompletedCount) : 0,
    };
  } catch {
    return createFreshState(currentWeek, null);
  }
}

export function saveWeeklyGrowthState(state: WeeklyGrowthAndFreezeState, emit = true): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(WEEKLY_GROWTH_STORAGE_KEY, JSON.stringify(state));
    if (emit) emitWeeklyGrowthUpdated();
  } catch {}
}

/**
 * Evaluates today's visit against `lastActiveDate` and auto-consumes 1 weekly Streak Freeze Shield
 * if the user missed exactly 1 calendar day (`dayGap === 2`).
 */
export function evaluateStreakOnVisit(
  currentStreak: number,
  todayDateStr?: string
): StreakFreezeEvaluationResult {
  const today = todayDateStr || getLocalTaiwanDateString();
  const safeStreak = Math.max(1, Math.floor(Number(currentStreak) || 1));
  const state = loadWeeklyGrowthState(today);

  if (!state.lastActiveDate) {
    const initialized: WeeklyGrowthAndFreezeState = {
      ...state,
      lastActiveDate: today,
    };
    saveWeeklyGrowthState(initialized);
    return {
      nextStreak: safeStreak,
      freezeUsed: false,
      freezeMessage: null,
      shieldsRemaining: initialized.shieldsRemaining,
      dayGap: 0,
    };
  }

  const dayGap = getDayGapBetweenDateKeys(state.lastActiveDate, today);

  if (dayGap <= 0) {
    return {
      nextStreak: safeStreak,
      freezeUsed: false,
      freezeMessage: null,
      shieldsRemaining: state.shieldsRemaining,
      dayGap: 0,
    };
  }

  if (dayGap === 1) {
    // Consecutive day visit: advance streak by 1 cleanly
    const nextStreak = safeStreak + 1;
    const updated: WeeklyGrowthAndFreezeState = {
      ...state,
      lastActiveDate: today,
    };
    saveWeeklyGrowthState(updated);
    return {
      nextStreak,
      freezeUsed: false,
      freezeMessage: null,
      shieldsRemaining: updated.shieldsRemaining,
      dayGap: 1,
    };
  }

  if (dayGap === 2 && state.shieldsRemaining >= 1) {
    // Missed exactly 1 day -> auto-consume 1 weekly Streak Freeze Shield to protect streak!
    const updated: WeeklyGrowthAndFreezeState = {
      ...state,
      shieldsRemaining: Math.max(0, state.shieldsRemaining - 1),
      lastActiveDate: today,
      lastFreezeUsedDate: today,
    };
    saveWeeklyGrowthState(updated);
    return {
      nextStreak: safeStreak,
      freezeUsed: true,
      freezeMessage: STREAK_FREEZE_TOAST_MESSAGE,
      shieldsRemaining: updated.shieldsRemaining,
      dayGap: 2,
    };
  }

  // Missed >= 2 days (or missed 1 day with 0 shields left): start fresh streak at 1
  const updated: WeeklyGrowthAndFreezeState = {
    ...state,
    lastActiveDate: today,
  };
  saveWeeklyGrowthState(updated);
  return {
    nextStreak: 1,
    freezeUsed: false,
    freezeMessage: null,
    shieldsRemaining: updated.shieldsRemaining,
    dayGap,
  };
}

export function recordWeeklyLessonPracticed(
  lessonId: string,
  english: string,
  chinese: string,
  todayDateStr?: string
): WeeklyGrowthAndFreezeState {
  const today = todayDateStr || getLocalTaiwanDateString();
  const state = loadWeeklyGrowthState(today);
  const cleanId = String(lessonId || '').trim();
  const cleanEn = String(english || '').trim();
  if (!cleanId || !cleanEn) return state;

  const existing = state.learnedLessons[cleanId];
  const updated: WeeklyGrowthAndFreezeState = {
    ...state,
    lastActiveDate: today,
    learnedLessons: {
      ...state.learnedLessons,
      [cleanId]: {
        id: cleanId,
        english: cleanEn,
        chinese: String(chinese || existing?.chinese || '').trim(),
        count: (existing?.count || 0) + 1,
        lastPracticedAt: Date.now(),
      },
    },
  };
  saveWeeklyGrowthState(updated);
  return updated;
}

export function recordWeeklyStoryFinished(todayDateStr?: string): WeeklyGrowthAndFreezeState {
  const today = todayDateStr || getLocalTaiwanDateString();
  const state = loadWeeklyGrowthState(today);
  const updated: WeeklyGrowthAndFreezeState = {
    ...state,
    lastActiveDate: today,
    storiesFinishedCount: state.storiesFinishedCount + 1,
  };
  saveWeeklyGrowthState(updated);
  return updated;
}

export function recordWeeklyToeicCompleted(todayDateStr?: string): WeeklyGrowthAndFreezeState {
  const today = todayDateStr || getLocalTaiwanDateString();
  const state = loadWeeklyGrowthState(today);
  const updated: WeeklyGrowthAndFreezeState = {
    ...state,
    lastActiveDate: today,
    toeicCompletedCount: state.toeicCompletedCount + 1,
  };
  saveWeeklyGrowthState(updated);
  return updated;
}

export function getWeeklyGrowthSummary(todayDateStr?: string): WeeklyGrowthSummary {
  const state = loadWeeklyGrowthState(todayDateStr);
  const hits = Object.values(state.learnedLessons);
  const top3Sentences = [...hits]
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.lastPracticedAt - a.lastPracticedAt;
    })
    .slice(0, 3);

  return {
    weekKey: state.weekKey,
    learnedCount: hits.length,
    storiesFinishedCount: state.storiesFinishedCount,
    toeicCompletedCount: state.toeicCompletedCount,
    top3Sentences,
    shieldsRemaining: state.shieldsRemaining,
    weeklyShieldLimit: WEEKLY_FREEZE_LIMIT,
    lastFreezeUsedDate: state.lastFreezeUsedDate,
  };
}
