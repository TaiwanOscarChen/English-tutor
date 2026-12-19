import { Lesson, LessonQuizQuestion, LessonSentencePattern, LessonWordDetail } from '../types';
import {
  LEARNER_PROFILE,
  canRunDailyAutoAiToday,
  markDailyAutoAiRunToday,
} from '../config/learnerProfile';
import { SrsCardState, isLessonDueForReview, getHighPriorityLessonIds } from './srsScheduler';
import {
  getSentenceComponents,
  getMandarinPhoneticFromSentence,
  isImperativeSentence,
} from './lessonSentenceHelper';
import { convertPhoneticToZhuyin } from './zhuyinHelper';
import { lookupWordDefinition, getWordKKPhonetic } from './wordDictionary';

export const AI_DAILY_UNITS_STORAGE_KEY = 'fse_ai_daily_units';
export const DAILY_ENGINE_STATE_STORAGE_KEY = 'fse_daily_engine_state';
export const DAILY_LAST_DATE_STORAGE_KEY = 'lastDailyDate';
export const DAILY_MISSION_CHANGED_EVENT = 'fse-daily-mission-changed';
export const MAX_AI_DAILY_UNITS = 60;
export const DAILY_MISSION_TARGET_COUNT = 5;
export const DAILY_MICRO_GOAL_COUNT = LEARNER_PROFILE.teachingPhilosophy.antiFrustrationMicroGoalTarget; // 預設 2 句或 1 段對話即達標 (0/2)
export const DAILY_AI_TIMEOUT_MS = 20_000;

export interface WeekdayThemeConfig {
  weekday: number; // 0 = Sun, 1 = Mon, ... 6 = Sat
  weekdayLabel: string;
  themeTitle: string;
  themeFocus: string;
}

export interface DailyEngineState {
  lastDailyDate: string; // YYYY-MM-DD (Asia/Taipei)
  aiAutoRunDate: string | null; // YYYY-MM-DD when auto AI generation already ran today
  missionLessonIds: string[]; // Locked 5 lesson IDs for today
  completedMissionIds: string[]; // Completed lesson IDs for today
  todayAiLessonId: string | null; // First AI unit delivered today
  manualGeneratedAt?: number; // Cooldown timestamp
}

const WEEKDAY_THEMES: Record<number, WeekdayThemeConfig> = {
  1: {
    weekday: 1,
    weekdayLabel: '週一',
    themeTitle: 'AOI 光學與對焦檢測',
    themeFocus: 'AOI光學鏡頭、照明光源、自動對焦、晶圓缺陷偵測與影像比對',
  },
  2: {
    weekday: 2,
    weekdayLabel: '週二',
    themeTitle: '真空系統、腔體與氣體管路',
    themeFocus: '真空腔體抽氣、吹驅氣體、乾式幫浦、壓力錶、流量計與氣體閥門',
  },
  3: {
    weekday: 3,
    weekdayLabel: '週三',
    themeTitle: 'PLC、感測器與機台復歸除錯',
    themeFocus: 'PLC訊號、感測器校正、警報復歸、聯鎖檢查與機台重新初始化',
  },
  4: {
    weekday: 4,
    weekdayLabel: '週四',
    themeTitle: '無塵室輪班交接與維修紀錄',
    themeFocus: '早晚班交接回報、PM保養進度、維修日誌填寫與待追蹤機台狀態',
  },
  5: {
    weekday: 5,
    weekdayLabel: '週五',
    themeTitle: '與外籍原廠／主管簡短回報溝通',
    themeFocus: '向原廠工程師或主管簡短說明異常、請對方確認進度或請求零件支援',
  },
  6: {
    weekday: 6,
    weekdayLabel: '週六',
    themeTitle: '零基礎必備高頻日常與職場短句（4–6 字）',
    themeFocus: '台灣工程師每天必用的超短高頻職場與日常英文短句（4到6字，輕鬆開口）',
  },
  0: {
    weekday: 0,
    weekdayLabel: '週日',
    themeTitle: '零基礎必備高頻日常與職場短句（4–6 字）',
    themeFocus: '台灣工程師每天必用的超短高頻職場與日常英文短句（4到6字，輕鬆開口）',
  },
};

/**
 * 取得台灣當地日期字串 YYYY-MM-DD (Asia/Taipei)
 */
export function getTaiwanDateString(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}`;
  } catch {
    const utcMs = date.getTime() + 8 * 60 * 60 * 1000;
    return new Date(utcMs).toISOString().slice(0, 10);
  }
}

/**
 * 取得 MM/DD 顯示字串（例如 12/11）
 */
export function formatTaiwanMonthDay(dateStr: string): string {
  const parts = String(dateStr || '').split('-');
  if (parts.length === 3) {
    return `${parts[1]}/${parts[2]}`;
  }
  return getTaiwanDateString().slice(5).replace('-', '/');
}

/**
 * 取得台灣時間星期幾（0=週日 .. 6=週六）
 */
export function getTaiwanWeekday(date: Date = new Date()): number {
  try {
    const weekdayShort = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Taipei',
      weekday: 'short',
    }).format(date);
    const map: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    return map[weekdayShort] ?? date.getDay();
  } catch {
    return date.getDay();
  }
}

export function getTodayWeekdayTheme(date: Date = new Date()): WeekdayThemeConfig {
  const wd = getTaiwanWeekday(date);
  return WEEKDAY_THEMES[wd] || WEEKDAY_THEMES[1];
}

function normalizeSentenceKey(sentence: unknown): string {
  return String(sentence ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const BROKEN_GLYPH_RE = /[▯▤□■\uFFFD]/;

function hasBrokenGlyphs(obj: unknown): boolean {
  if (typeof obj === 'string') return BROKEN_GLYPH_RE.test(obj);
  if (Array.isArray(obj)) return obj.some(hasBrokenGlyphs);
  if (obj && typeof obj === 'object') {
    return Object.values(obj).some(hasBrokenGlyphs);
  }
  return false;
}

function hasDuplicateConsecutiveArticle(sentence: string): boolean {
  return /\b(the|a|an)\s+\1\b/i.test(sentence);
}

function countWords(sentence: string): number {
  return String(sentence || '')
    .replace(/[^a-zA-Z0-9'\s-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/**
 * 同步載入本機儲存的 AI 每日生成單元（上限 60 組，避免撐爆 localStorage）
 */
export function loadStoredAiDailyUnits(): Lesson[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AI_DAILY_UNITS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Lesson =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof item.id === 'string' &&
              typeof item.english_sentence === 'string' &&
              item.english_sentence.trim()
          )
      )
      .slice(0, MAX_AI_DAILY_UNITS);
  } catch {
    return [];
  }
}

export function saveStoredAiDailyUnits(units: Lesson[]): Lesson[] {
  const trimmed = units.slice(0, MAX_AI_DAILY_UNITS);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(AI_DAILY_UNITS_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {}
  }
  return trimmed;
}

export function loadDailyEngineState(): DailyEngineState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DAILY_ENGINE_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.lastDailyDate !== 'string') {
      return null;
    }
    return {
      lastDailyDate: parsed.lastDailyDate,
      aiAutoRunDate: typeof parsed.aiAutoRunDate === 'string' ? parsed.aiAutoRunDate : null,
      missionLessonIds: Array.isArray(parsed.missionLessonIds)
        ? parsed.missionLessonIds.filter((x: unknown): x is string => typeof x === 'string')
        : [],
      completedMissionIds: Array.isArray(parsed.completedMissionIds)
        ? parsed.completedMissionIds.filter((x: unknown): x is string => typeof x === 'string')
        : [],
      todayAiLessonId: typeof parsed.todayAiLessonId === 'string' ? parsed.todayAiLessonId : null,
      manualGeneratedAt: typeof parsed.manualGeneratedAt === 'number' ? parsed.manualGeneratedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveDailyEngineState(state: DailyEngineState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DAILY_ENGINE_STATE_STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(DAILY_LAST_DATE_STORAGE_KEY, state.lastDailyDate);
    const dispatch = () => {
      try {
        window.dispatchEvent(new CustomEvent(DAILY_MISSION_CHANGED_EVENT, { detail: state }));
      } catch {}
    };
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(dispatch);
    } else {
      window.setTimeout(dispatch, 0);
    }
  } catch {}
}

/**
 * 取得今日已鎖定的 5 句任務 ID（供駕車隨身聽等元件直接同步讀取）
 */
export function getTodayDailyMissionLessonIds(): string[] {
  const today = getTaiwanDateString();
  const state = loadDailyEngineState();
  if (!state || state.lastDailyDate !== today) return [];
  return state.missionLessonIds;
}

/**
 * 判斷今天是否已跨日（或首次啟動尚未建立當日任務）
 */
export function isNewTaiwanDay(todayDate: string = getTaiwanDateString()): boolean {
  const state = loadDailyEngineState();
  if (!state) return true;
  return state.lastDailyDate !== todayDate;
}

export function hasAutoAiRunToday(todayDate: string = getTaiwanDateString()): boolean {
  if (!canRunDailyAutoAiToday(todayDate)) return true;
  const state = loadDailyEngineState();
  return Boolean(state && state.aiAutoRunDate === todayDate);
}

export function lockAutoAiForToday(
  todayDate: string = getTaiwanDateString(),
  kind: 'unit' | 'story' | 'other' = 'unit'
): void {
  markDailyAutoAiRunToday(todayDate, kind);
}

/**
 * 引擎 B：建立或載入「今日專屬 5 句特訓包」
 * - 同日重整保持穩定順序不亂跳
 * - 跨日優先放入：今日 AI 新單元（若離線/未到達則挑 2 個未學過新單元）＋ 3 句到期待複習（SRS）
 */
export function buildOrLoadDailyMission(
  allLessons: Lesson[],
  srsMap: Record<string, SrsCardState>,
  visitedLessonIds: string[],
  aiDailyUnits: Lesson[],
  todayDate: string = getTaiwanDateString()
): DailyEngineState {
  const existing = loadDailyEngineState();
  const validIdSet = new Set(allLessons.map((l) => l.id));
  const todayAiUnits = aiDailyUnits.filter((u) => u.dailyDate === todayDate && validIdSet.has(u.id));
  const latestTodayAiId = todayAiUnits[0]?.id || null;

  // 同日重整：保持任務穩定，僅清理無效 ID 或將新送達的今日 AI 單元補到第 1 格
  if (existing && existing.lastDailyDate === todayDate) {
    let missionIds = existing.missionLessonIds.filter((id) => validIdSet.has(id));
    if (latestTodayAiId && !missionIds.includes(latestTodayAiId)) {
      missionIds = [latestTodayAiId, ...missionIds].slice(0, DAILY_MISSION_TARGET_COUNT);
    }
    if (missionIds.length < DAILY_MISSION_TARGET_COUNT) {
      const used = new Set(missionIds);
      for (const l of allLessons) {
        if (!used.has(l.id)) {
          missionIds.push(l.id);
          used.add(l.id);
          if (missionIds.length >= DAILY_MISSION_TARGET_COUNT) break;
        }
      }
    }
    const nextState: DailyEngineState = {
      ...existing,
      missionLessonIds: missionIds,
      completedMissionIds: existing.completedMissionIds.filter((id) => validIdSet.has(id)),
      todayAiLessonId: latestTodayAiId || existing.todayAiLessonId,
    };
    if (
      nextState.missionLessonIds.join(',') !== existing.missionLessonIds.join(',') ||
      nextState.todayAiLessonId !== existing.todayAiLessonId
    ) {
      saveDailyEngineState(nextState);
    }
    return nextState;
  }

  // 跨日或首次啟動：重新挑選今日專屬 5 句
  const visitedSet = new Set(visitedLessonIds);
  const picked: string[] = [];
  const used = new Set<string>();
  const addId = (id?: string | null) => {
    if (!id || used.has(id) || !validIdSet.has(id)) return false;
    used.add(id);
    picked.push(id);
    return true;
  };

  // 0. 常忘字／答錯2次／點過「再練」的句子，自動排入隔日今日任務前 2 順位（溫柔加強）
  const highPriorityIds = getHighPriorityLessonIds(srsMap);
  let highPriorityAdded = 0;
  for (const hpId of highPriorityIds) {
    if (highPriorityAdded >= 2 || picked.length >= DAILY_MISSION_TARGET_COUNT) break;
    if (addId(hpId)) highPriorityAdded++;
  }

  // 1. 放入今日 AI 新單元（若尚無則挑未學過新單元）
  if (latestTodayAiId) {
    addId(latestTodayAiId);
  }
  const newTargetCount = Math.min(DAILY_MISSION_TARGET_COUNT, highPriorityAdded + 2);
  const unseenPool = allLessons.filter((l) => !visitedSet.has(l.id) && !srsMap[l.id]);
  for (const l of unseenPool) {
    if (picked.length >= newTargetCount) break;
    addId(l.id);
  }

  // 2. 補入到期待複習（SRS）
  const duePool = allLessons.filter((l) => Boolean(srsMap[l.id]) && isLessonDueForReview(l.id, srsMap));
  for (const l of duePool) {
    if (picked.length >= DAILY_MISSION_TARGET_COUNT) break;
    addId(l.id);
  }

  // 3. 若不足 5 句，優先補未學過，再依日期雜湊穩定輪替現有題庫補滿 5 句
  for (const l of unseenPool) {
    if (picked.length >= DAILY_MISSION_TARGET_COUNT) break;
    addId(l.id);
  }
  if (picked.length < DAILY_MISSION_TARGET_COUNT && allLessons.length > 0) {
    const dateSeed = todayDate
      .split('')
      .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 9973, 7);
    const startOffset = dateSeed % allLessons.length;
    for (let i = 0; i < allLessons.length && picked.length < DAILY_MISSION_TARGET_COUNT; i++) {
      addId(allLessons[(startOffset + i) % allLessons.length].id);
    }
  }

  const nextState: DailyEngineState = {
    lastDailyDate: todayDate,
    aiAutoRunDate: existing?.aiAutoRunDate === todayDate ? todayDate : null,
    missionLessonIds: picked.slice(0, DAILY_MISSION_TARGET_COUNT),
    completedMissionIds: [],
    todayAiLessonId: latestTodayAiId,
    manualGeneratedAt: existing?.manualGeneratedAt,
  };
  saveDailyEngineState(nextState);
  return nextState;
}

export function markMissionLessonDone(
  currentState: DailyEngineState,
  lessonId: string
): DailyEngineState {
  if (!lessonId) {
    return currentState;
  }
  if (currentState.completedMissionIds.includes(lessonId)) {
    return currentState;
  }
  const nextState: DailyEngineState = {
    ...currentState,
    completedMissionIds: [...currentState.completedMissionIds, lessonId],
  };
  saveDailyEngineState(nextState);
  return nextState;
}

/**
 * 嚴格 SSOT Schema Validator（前端品質守門員）：
 * 1. 檢查無缺欄位、無 ▯/▤ 缺字元
 * 2. 英文主句不與現有題庫重複
 * 3. 祈使句必為 3 格 V -> B -> O（禁止重複 the、禁止主詞錯置）
 * 4. 完整包含 3 階梯句型、單字詳解（中文/KK/重音/注音/諧音）、口訣與反射選擇題
 */
export function validateAndNormalizeAiDailyUnit(
  raw: any,
  existingSentences: string[],
  dateStr: string,
  theme: WeekdayThemeConfig
): { ok: true; lesson: Lesson } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, reason: '模型回傳格式無效' };
  }
  if (hasBrokenGlyphs(raw)) {
    return { ok: false, reason: '偵測到缺字元（▯/▤），已攔截' };
  }

  const mainEnglish = String(raw.english_sentence || raw.sentencePatterns?.[0]?.english || '').trim();
  const mainChinese = String(raw.chinese_translation || raw.sentencePatterns?.[0]?.chinese || '').trim();
  const scenario = String(raw.scenario || '').trim();
  const memoryTrick = String(raw.memory_trick || '').trim();

  if (!mainEnglish || countWords(mainEnglish) < 3 || countWords(mainEnglish) > 8) {
    return { ok: false, reason: '主句英文字數不符合規範' };
  }
  if (!mainChinese || !scenario || !memoryTrick) {
    return { ok: false, reason: '缺少必要翻譯、情境或記憶口訣欄位' };
  }
  if (hasDuplicateConsecutiveArticle(mainEnglish)) {
    return { ok: false, reason: '主句含重複冠詞 (the the)，已攔截' };
  }

  const existingSet = new Set(existingSentences.map(normalizeSentenceKey).filter(Boolean));
  if (existingSet.has(normalizeSentenceKey(mainEnglish))) {
    return { ok: false, reason: '英文主句與現有題庫重複' };
  }

  // 驗證並正規化 3 階段階梯句型
  const rawPatterns = Array.isArray(raw.sentencePatterns) ? raw.sentencePatterns : [];
  if (rawPatterns.length < 3) {
    return { ok: false, reason: '缺少完整的 3 階段階梯句型' };
  }

  const patternTags: Array<'句型 1 (極簡金句)' | '句型 2 (進階實戰)' | '句型 3 (交接口報)'> = [
    '句型 1 (極簡金句)',
    '句型 2 (進階實戰)',
    '句型 3 (交接口報)',
  ];

  const normalizedPatterns: LessonSentencePattern[] = [];
  for (let i = 0; i < 3; i++) {
    const p = rawPatterns[i];
    const pEng = String(p?.english || (i === 0 ? mainEnglish : '')).trim();
    const pZh = String(p?.chinese || (i === 0 ? mainChinese : '')).trim();
    if (!pEng || !pZh || countWords(pEng) < 3 || hasDuplicateConsecutiveArticle(pEng)) {
      return { ok: false, reason: `句型 ${i + 1} 格式不完整或含重複冠詞` };
    }
    // 透過本站 SSOT 解析器強制驗證字數對齊與祈使句 3 格（V -> B -> O，subject 必為空）
    const validatedComp = getSentenceComponents(
      {
        id: 'tmp',
        scenario,
        english_sentence: pEng,
        chinese_translation: pZh,
        components: p?.components || { subject: '', action: '', object: '' },
        phonetic_taiwan: String(p?.phonetic || ''),
        memory_trick: memoryTrick,
      },
      {
        id: `tmp-s${i + 1}`,
        tag: patternTags[i],
        english: pEng,
        chinese: pZh,
        phonetic: String(p?.phonetic || ''),
        mandarinPhonetic: String(p?.phonetic || ''),
        memoryTrick: String(p?.memoryTrick || memoryTrick),
        components: p?.components,
      }
    );

    if (isImperativeSentence(pEng) && validatedComp.subject.trim() !== '') {
      return { ok: false, reason: `句型 ${i + 1} 為祈使句但誤填主詞` };
    }

    const rawPhonetic = String(p?.phonetic || '').trim();
    const syncedMandarin = getMandarinPhoneticFromSentence(pEng, rawPhonetic);
    normalizedPatterns.push({
      id: `ai-daily-${dateStr}-s${i + 1}`,
      tag: patternTags[i],
      english: pEng,
      chinese: pZh,
      phonetic: syncedMandarin,
      mandarinPhonetic: syncedMandarin,
      memoryTrick: String(p?.memoryTrick || (i === 0 ? memoryTrick : `${pEng} → ${pZh}`)).trim(),
      components: {
        subject: validatedComp.subject,
        action: validatedComp.action,
        bridge: validatedComp.bridge,
        object: validatedComp.object,
      },
    });
  }

  // 主句元件嚴格對齊句型 1（祈使句保證 subject === '' 且無重複 the）
  const stage1 = normalizedPatterns[0];
  const stage1Components = stage1.components || {
    subject: '',
    action: '',
    bridge: '',
    object: '',
  };

  // 驗證單字詳解（中文 / KK / 重音節 / 注音 / 台味諧音）
  const rawWords = Array.isArray(raw.wordDetails) ? raw.wordDetails : [];
  const mainWordTokens = mainEnglish
    .replace(/[.,!?;:]+/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const wordDetails: LessonWordDetail[] = mainWordTokens.map((token) => {
    const clean = token.toLowerCase();
    const matched = rawWords.find(
      (w: any) => String(w?.word || '').trim().toLowerCase() === clean
    );
    const dict = lookupWordDefinition(token);
    const kk = String(matched?.kk || getWordKKPhonetic(token) || dict?.kkPhonetic || `/${clean}/`).trim();
    const homophone = String(
      matched?.homophone || getMandarinPhoneticFromSentence(token).replace(/[【】\s]/g, '') || token
    ).trim();
    const zhuyin = String(matched?.zhuyin || convertPhoneticToZhuyin(homophone) || '').trim();
    const meaningZh = String(
      matched?.meaningZh || dict?.translation?.split('/')[0] || '工程常用字'
    ).trim();
    const stressSyllable = String(matched?.stressSyllable || token).trim();
    return {
      word: token,
      meaningZh,
      kk,
      stressSyllable,
      zhuyin,
      homophone,
    };
  });

  // 驗證無塵室情境反射題
  const rawQuiz = Array.isArray(raw.practiceQuestions) ? raw.practiceQuestions : [];
  const practiceQuestions: LessonQuizQuestion[] = rawQuiz
    .filter(
      (q: any) =>
        q &&
        typeof q.question === 'string' &&
        q.question.trim() &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        typeof q.correctIndex === 'number' &&
        q.correctIndex >= 0 &&
        q.correctIndex < 4
    )
    .slice(0, 3)
    .map((q: any, idx: number) => ({
      id: `ai-daily-q-${dateStr}-${idx + 1}`,
      question: String(q.question).trim(),
      options: q.options.map((o: unknown) => String(o ?? '').trim()),
      correctIndex: q.correctIndex,
      explanation: String(q.explanation || '記住無塵室情境核心動作與目標零件！').trim(),
    }));

  if (practiceQuestions.length === 0) {
    return { ok: false, reason: '缺少有效的無塵室情境反射測驗題' };
  }

  const mmdd = formatTaiwanMonthDay(dateStr);
  const dailyTag = `✨ 今日新句 (${mmdd})`;
  const uid = `ai-daily-${dateStr}-${Date.now().toString(36).slice(-4)}`;

  const rawMicroStory = String(raw.micro_story || '').trim();
  const microStory =
    rawMicroStory ||
    `無塵室執行「${scenario}」時，現場需要迅速與搭檔對焦。你沉著開口說出 ${stage1.english}，立刻順利推進處置步驟！`;

  const normalizedLesson: Lesson = {
    id: uid,
    scenario: scenario.startsWith('🎬') ? scenario : `🎬 【${theme.weekdayLabel}·${theme.themeTitle}】${scenario}`,
    english_sentence: stage1.english,
    chinese_translation: stage1.chinese,
    components: stage1Components,
    phonetic_taiwan: stage1.phonetic,
    mandarin_phonetic: stage1.phonetic,
    memory_trick: memoryTrick,
    micro_story: microStory,
    additional_context: String(raw.additional_context || `${theme.weekdayLabel}主題：${theme.themeTitle}`).trim(),
    category: 'ai-daily',
    isAiDaily: true,
    dailyDate: dateStr,
    dailyTag,
    weekdayTheme: `${theme.weekdayLabel}·${theme.themeTitle}`,
    sentencePatterns: normalizedPatterns,
    wordDetails,
    practiceQuestions,
  };

  return { ok: true, lesson: normalizedLesson };
}

/**
 * 呼叫後端 /api/daily-generate-unit（12 秒逾時保護 + 離線保護 + 前端 SSOT 驗證）
 */
export async function requestDailyAiUnit(options: {
  existingLessons: Lesson[];
  dateStr?: string;
  forceManual?: boolean;
}): Promise<{ ok: true; lesson: Lesson; theme: WeekdayThemeConfig } | { ok: false; error: string; offline?: boolean }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, error: '目前為離線狀態，連線後即可生成全新單元', offline: true };
  }

  const dateStr = options.dateStr || getTaiwanDateString();
  const theme = getTodayWeekdayTheme();
  const existingSentences = Array.from(
    new Set(
      options.existingLessons
        .map((l) => String(l?.english_sentence || '').trim())
        .filter(Boolean)
    )
  );

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), DAILY_AI_TIMEOUT_MS);

  try {
    const res = await fetch('/api/daily-generate-unit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        dateStr,
        weekday: theme.weekday,
        weekdayLabel: theme.weekdayLabel,
        themeTitle: theme.themeTitle,
        themeFocus: theme.themeFocus,
        existingSentences: existingSentences.slice(0, 120),
        forceManual: Boolean(options.forceManual),
      }),
    });
    window.clearTimeout(timeoutId);

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { ok: false, error: String(errData?.error || 'AI 服務忙碌中，請稍後再試') };
    }

    const data = await res.json();
    if (!data?.success || !data?.unit) {
      return { ok: false, error: String(data?.error || '生成結果格式異常，請再試一次') };
    }

    const validated = validateAndNormalizeAiDailyUnit(
      data.unit,
      existingSentences,
      dateStr,
      theme
    );
    if (validated.ok === false) {
      return { ok: false, error: validated.reason };
    }

    return { ok: true, lesson: validated.lesson, theme };
  } catch (err: any) {
    window.clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      return { ok: false, error: '生成逾時（12 秒），已保持現有題庫穩定' };
    }
    return { ok: false, error: '網路連線異常，已靜默降級為本機題庫' };
  }
}
