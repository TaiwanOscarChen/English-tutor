import { Lesson, VocabItem } from '../types';
import {
  getTaiwanDateString,
  getTaiwanWeekday,
  getTodayWeekdayTheme,
  formatTaiwanMonthDay,
  WeekdayThemeConfig,
  MAX_AI_DAILY_UNITS,
  saveStoredAiDailyUnits,
  DAILY_LAST_DATE_STORAGE_KEY,
} from './dailyEngine';
import { SrsCardState, isLessonDueForReview, getHighPriorityLessonIds } from './srsScheduler';

export const FSE_LAST_DAILY_DATE_KEY = 'fse_last_daily_date';
export const FSE_DAILY_PACK_STORAGE_KEY = 'fse_daily_pack_v1';
export const FSE_DAILY_DRIVE_SYNCED_KEY = 'fse_daily_drive_synced_sig';
export const FSE_DAILY_DRILL_SYNCED_KEY = 'fse_daily_drill_synced_sig';
export const DAILY_PACK_UPDATED_EVENT = 'fse-daily-pack-updated';

export const MINIMAL_PAIR_IDS: string[] = [
  'mp-1', 'mp-2', 'mp-3', 'mp-4', 'mp-5',
  'mp-6', 'mp-7', 'mp-8', 'mp-9', 'mp-10',
  'mp-11', 'mp-12', 'mp-13', 'mp-14', 'mp-15',
];

export interface DailyAiCoachTheme {
  weekday: number;
  weekdayLabel: string;
  themeTitle: string;
  scenarioTitle: string;
  quickPrompt: string;
  quickChips: Array<{ category: string; text: string }>;
}

export interface DailyPack {
  dateStr: string; // YYYY-MM-DD (Asia/Taipei)
  mmdd: string; // MM/DD
  batchVersion: number; // Increments when clicking 「🔄 立即換一批今日新句」
  seed: number; // Deterministic integer seed
  updatedAt: number;
  source: 'ai+seeded' | 'seeded';
  weekdayTheme: WeekdayThemeConfig;
  aiCoachTheme: DailyAiCoachTheme;
  newLessonIds: string[]; // 5 new sentences for today
  reviewLessonIds: string[]; // 5 due/high-priority review sentences for today
  driveLessonIds: string[]; // 10 ordered sentences (5 new + 5 review) for 「📅 今日隨車精選」
  longDriveLessonIds?: string[]; // 30 ordered sentences for 「🛣️ 深度長程連播（30 句不間斷）」
  firstNewLessonId: string | null; // Jump target for Daily Drill on new day / manual refresh
  todayAiLessonId: string | null;
  todayAiStoryId?: string | null;
  shadowingTopLessonIds: string[]; // Top 3 pinned sentences for Oral Shadowing
  minimalPairFocusIds: string[]; // 5 daily focus minimal pair IDs
  coreVocabWords: string[]; // Lowercase core vocab words extracted from today's DailyPack + mistake priority
  previousLessonIds?: string[];
  previousFirstPairId?: string | null;
}

const AI_COACH_WEEKDAY_THEMES: Record<number, DailyAiCoachTheme> = {
  1: {
    weekday: 1,
    weekdayLabel: '週一',
    themeTitle: 'AOI 光學與對焦檢測',
    scenarioTitle: 'AOI 光源調整與對焦偏移排除',
    quickPrompt: '請模擬我在無塵室向領班回報「AOI 光源亮度不足、自動對焦失敗，我先重跑黃金樣品驗證」，請給 3 句超短英文與台味諧音。',
    quickChips: [
      { category: '📅 今日AOI', text: 'AOI 光源亮度異常與重跑 Golden Sample 怎麼用 4 字短句回報？' },
      { category: '對焦異常', text: '怎麼跟原廠說「鏡頭失焦需要重新校正」？請附國小拆解。' },
      { category: '基板檢測', text: '用國小拆解法說明「Inspect substrate and bump」' },
      { category: '諧音記詞', text: '給我 5 個 AOI 必背英文單字與台味諧音記憶法' },
      { category: '交接句型', text: 'AOI 檢測完成、良率正常的交接短句怎麼說？' },
    ],
  },
  2: {
    weekday: 2,
    weekdayLabel: '週二',
    themeTitle: '真空系統、腔體與氣體管路',
    scenarioTitle: '腔體真空測漏與氮氣吹掃回報',
    quickPrompt: '請模擬腔體 B 發生真空微漏，我準備執行 Purge 並檢查乾式幫浦壓力，教我 3 句簡短英文回報與台味諧音。',
    quickChips: [
      { category: '📅 今日真空', text: '「腔體 B 真空外洩，正在吹掃管路」怎麼用簡短英文回報？' },
      { category: '氣體閥門', text: '請用國小拆解法解析「Purge the gas line now」' },
      { category: '壓力異常', text: '乾式幫浦壓力偏高、需要測漏怎麼說？' },
      { category: '諧音記詞', text: 'vacuum、chamber、purge、valve 的台味諧音與重音教學' },
      { category: '安全確認', text: '開腔前確認壓力歸零的簡短英文怎麼說？' },
    ],
  },
  3: {
    weekday: 3,
    weekdayLabel: '週三',
    themeTitle: 'PLC、感測器與機台復歸除錯',
    scenarioTitle: '感測器訊號跳脫與 Interlock 復歸',
    quickPrompt: '請模擬機台跳出 Sensor Alarm 與 Interlock，我檢查完訊號準備 Reset 復歸，給我 3 句現場超短英文與諧音。',
    quickChips: [
      { category: '📅 今日除錯', text: '感測器訊號異常與 Interlock 警報怎麼用 4 字英文匯報？' },
      { category: '機台復歸', text: '「我先重設警報並重新初始化機台」簡短英文怎麼說？' },
      { category: '拆句練習', text: '用國小拆解法說明「Check PLC status and reset」' },
      { category: '感測器詞', text: 'sensor、interlock、calibration 的拆解與記憶口訣' },
      { category: '排錯問答', text: '機台卡片需要手動排除時，怎麼提醒同事注意安全？' },
    ],
  },
  4: {
    weekday: 4,
    weekdayLabel: '週四',
    themeTitle: '無塵室輪班交接與維修紀錄',
    scenarioTitle: '早晚班交接進度與 PM 保養紀錄',
    quickPrompt: '請模擬早晚班交接，我要交代「已完成 PM 保養、更換濾芯，目前等製程工程師放行」，請給超短英文與諧音。',
    quickChips: [
      { category: '📅 今日交接', text: 'PM 保養完工交接最實用的 3 句 4 字超短英文句型' },
      { category: '維修紀錄', text: '「我已更新維修日誌並標記待觀察」簡短英文怎麼寫？' },
      { category: '零件更換', text: '用國小拆解法解析「Replace the filter and check」' },
      { category: '班別銜接', text: '請下一班繼續追蹤機台溫度的禮貌短句怎麼說？' },
      { category: '狀態確認', text: '「機台已恢復量產」的 3 種無塵室簡短說法' },
    ],
  },
  5: {
    weekday: 5,
    weekdayLabel: '週五',
    themeTitle: '與外籍原廠／主管簡短回報溝通',
    scenarioTitle: '向原廠工程師回報異常與請領備品',
    quickPrompt: '請模擬我用英文向外籍原廠工程師簡短說明「目前故障碼已截圖，我們需要一顆新感測器備品」，給我好開口的超短句。',
    quickChips: [
      { category: '📅 今日原廠', text: '怎麼用超短英文向原廠工程師申請備品並請他確認日誌？' },
      { category: '請對方放慢', text: '聽不懂外籍工程師講太快，有哪 3 句禮貌請他放慢的短句？' },
      { category: '拆句練習', text: '用國小拆解法說明「Please check the error log」' },
      { category: '遠端支援', text: '「我們準備好遠端連線檢查」簡短英文怎麼說？' },
      { category: '確認結論', text: '會議結尾用 1 句話確認下一步動作怎麼說？' },
    ],
  },
  6: {
    weekday: 6,
    weekdayLabel: '週六',
    themeTitle: '零基礎必備高頻日常與職場短句（4–6 字）',
    scenarioTitle: '無塵室高頻 4 字萬用動作句特訓',
    quickPrompt: '請幫零基礎工程師設計 3 句今天最萬用的 4–5 字無塵室職場英文（檢查、確認、請稍等），附台味諧音與口訣。',
    quickChips: [
      { category: '📅 今日短句', text: '給我 5 句零基礎馬上能開口的 4 字職場萬用英文' },
      { category: '高頻動詞', text: 'check、clean、replace、align、reset 怎麼快速造短句？' },
      { category: '拆句練習', text: '用國小拆解法說明「Wait a second please」' },
      { category: '禮貌加分', text: '把直接指令變成禮貌請託的最簡單句型是什麼？' },
      { category: '記憶口訣', text: '台灣工程師最常唸錯的 5 個無塵室單字發音提醒' },
    ],
  },
  0: {
    weekday: 0,
    weekdayLabel: '週日',
    themeTitle: '零基礎必備高頻日常與職場短句（4–6 字）',
    scenarioTitle: '本週總複習與輕鬆開口實戰暖身',
    quickPrompt: '請幫我做週日輕鬆總複習：挑選 3 句進晶圓廠最常聽到的簡短英文對話，用國小拆解與台味諧音帶我唸一遍。',
    quickChips: [
      { category: '📅 今日暖身', text: '週日輕鬆複習：進無塵室前最常聽到的 3 句短英文' },
      { category: '聽力辨音', text: 'light / right、leak / lock 這種易混淆音怎麼分辨？' },
      { category: '拆句練習', text: '用國小拆解法說明「The tool is ready now」' },
      { category: '開口公式', text: '教我用「動詞 + 零件 + now」3 秒造出無塵室句子' },
      { category: '職場寒暄', text: '跟外籍工程師打招呼、道謝與道別的超短自然說法' },
    ],
  },
};

export function getDailyAiCoachTheme(date: Date = new Date()): DailyAiCoachTheme {
  const wd = getTaiwanWeekday(date);
  return AI_COACH_WEEKDAY_THEMES[wd] || AI_COACH_WEEKDAY_THEMES[1];
}

/**
 * Deterministic 32-bit FNV-1a hash from string -> unsigned uint32 seed
 */
export function hashStringToSeed(input: string): number {
  let h = 2166136261;
  const str = String(input ?? '');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1337;
}

/**
 * Mulberry32 deterministic PRNG
 */
export function createSeededRandom(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic Fisher-Yates shuffle driven by integer seed + optional salt
 */
export function seededShuffle<T>(items: readonly T[], seed: number, salt: string = ''): T[] {
  const copy = [...items];
  const combinedSeed = salt ? hashStringToSeed(`${seed}:${salt}`) : seed;
  const rand = createSeededRandom(combinedSeed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getDailyPackSignature(pack: Pick<DailyPack, 'dateStr' | 'batchVersion'>): string {
  return `${pack.dateStr}#b${pack.batchVersion}`;
}

export function loadStoredDailyPack(): DailyPack | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(FSE_DAILY_PACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.dateStr !== 'string') {
      return null;
    }
    if (
      !Array.isArray(parsed.newLessonIds) ||
      !Array.isArray(parsed.reviewLessonIds) ||
      !Array.isArray(parsed.driveLessonIds) ||
      !Array.isArray(parsed.shadowingTopLessonIds) ||
      !Array.isArray(parsed.minimalPairFocusIds) ||
      !Array.isArray(parsed.coreVocabWords) ||
      !parsed.weekdayTheme ||
      typeof parsed.weekdayTheme.themeTitle !== 'string' ||
      !parsed.aiCoachTheme ||
      typeof parsed.aiCoachTheme.scenarioTitle !== 'string'
    ) {
      return null;
    }
    return parsed as DailyPack;
  } catch {
    return null;
  }
}

export function saveDailyPack(pack: DailyPack): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FSE_DAILY_PACK_STORAGE_KEY, JSON.stringify(pack));
    localStorage.setItem(FSE_LAST_DAILY_DATE_KEY, pack.dateStr);
    localStorage.setItem(DAILY_LAST_DATE_STORAGE_KEY, pack.dateStr);
    const dispatch = () => {
      try {
        window.dispatchEvent(new CustomEvent(DAILY_PACK_UPDATED_EVENT, { detail: pack }));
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
 * Prune AI-generated daily units to MAX_AI_DAILY_UNITS (60),
 * evicting oldest NON-bookmarked items first to prevent localStorage overflow.
 */
export function pruneAiDailyUnitsSafely(
  units: Lesson[],
  bookmarkedIds: string[] = [],
  maxCount: number = MAX_AI_DAILY_UNITS
): Lesson[] {
  if (units.length <= maxCount) {
    return saveStoredAiDailyUnits(units);
  }
  const bmSet = new Set(bookmarkedIds);
  const kept: Lesson[] = [];
  const bookmarkedOverflow: Lesson[] = [];
  const nonBookmarked: Lesson[] = [];

  for (const unit of units) {
    if (bmSet.has(unit.id)) {
      bookmarkedOverflow.push(unit);
    } else {
      nonBookmarked.push(unit);
    }
  }

  // Keep newest items while protecting bookmarked units up to maxCount
  const remainingSlots = Math.max(0, maxCount - Math.min(bookmarkedOverflow.length, maxCount));
  const allowedIds = new Set<string>([
    ...bookmarkedOverflow.slice(0, maxCount).map((u) => u.id),
    ...nonBookmarked.slice(0, remainingSlots).map((u) => u.id),
  ]);

  for (const unit of units) {
    if (allowedIds.has(unit.id) && kept.length < maxCount) {
      kept.push(unit);
    }
  }

  return saveStoredAiDailyUnits(kept);
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'to', 'of', 'in', 'on', 'at', 'for',
  'and', 'or', 'we', 'i', 'you', 'it', 'this', 'that', 'my', 'your', 'our', 'please', 'now',
  'can', 'will', 'do', 'does', 'did', 'has', 'have', 'had', 'with', 'from', 'by', 'as', 'not',
  'need', 'let', 'me', 'us', 'here', 'there', 'still', 'just', 'very', 'all', 'after', 'before',
]);

function extractDailyCoreVocabWords(
  packLessons: Lesson[],
  allVocab: VocabItem[],
  srsMap: Record<string, SrsCardState>,
  seed: number
): string[] {
  const vocabWordMap = new Map<string, string>();
  for (const v of allVocab) {
    const key = String(v?.word ?? '').trim().toLowerCase();
    if (key) vocabWordMap.set(key, key);
  }

  const picked: string[] = [];
  const seen = new Set<string>();
  const addWord = (raw: string) => {
    const clean = String(raw ?? '').trim().toLowerCase();
    if (!clean || clean.length < 2 || STOP_WORDS.has(clean) || seen.has(clean)) return;
    seen.add(clean);
    picked.push(clean);
  };

  // 1. Prioritize words from high-priority SRS mistake lessons
  const highPriorityIds = new Set(getHighPriorityLessonIds(srsMap));
  const priorityLessons = packLessons.filter((l) => highPriorityIds.has(l.id));

  const scanLessonForVocab = (lesson: Lesson) => {
    const sentenceLower = String(lesson?.english_sentence ?? '').toLowerCase();
    // Exact vocab match (including multi-word terms like "vacuum leak", "jump sensor")
    for (const vocabKey of vocabWordMap.keys()) {
      if (vocabKey.length >= 3 && sentenceLower.includes(vocabKey)) {
        addWord(vocabKey);
      }
    }
    // Single tokens fallback
    const tokens = sentenceLower
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
    for (const token of tokens) {
      if (vocabWordMap.has(token)) {
        addWord(token);
      }
    }
  };

  priorityLessons.forEach(scanLessonForVocab);
  packLessons.forEach(scanLessonForVocab);

  // 2. Fill up to 6 daily core words from seeded vocab bank so 「📅 今日核心單字」 is always rich
  if (picked.length < 6 && allVocab.length > 0) {
    const shuffledVocab = seededShuffle(allVocab, seed, 'daily-core-vocab');
    for (const v of shuffledVocab) {
      if (picked.length >= 6) break;
      const key = String(v?.word ?? '').trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        picked.push(key);
      }
    }
  }

  return picked.slice(0, 8);
}

function pickDailyMinimalPairs(
  seed: number,
  previousFirstPairId?: string | null
): string[] {
  let shuffled = seededShuffle(MINIMAL_PAIR_IDS, seed, 'minimal-pairs');
  // Guarantee consecutive days / refreshes never start with the exact same pair
  if (previousFirstPairId && shuffled[0] === previousFirstPairId && shuffled.length > 1) {
    shuffled = [...shuffled.slice(1), shuffled[0]];
  }
  return shuffled.slice(0, 5);
}

export interface BuildDailyPackParams {
  allLessons: Lesson[];
  allVocab: VocabItem[];
  srsMap: Record<string, SrsCardState>;
  visitedLessonIds: string[];
  aiDailyUnits: Lesson[];
  dateStr?: string;
  forceRefresh?: boolean;
}

/**
 * Build or load today's unified site-wide DailyPack (Single Source of Truth for all 5 tabs).
 */
export function buildOrLoadDailyPack(params: BuildDailyPackParams): {
  pack: DailyPack;
  didRollover: boolean;
} {
  const {
    allLessons,
    allVocab,
    srsMap,
    visitedLessonIds,
    aiDailyUnits,
    forceRefresh = false,
  } = params;
  const todayDate = params.dateStr || getTaiwanDateString();
  const mmdd = formatTaiwanMonthDay(todayDate);
  const existing = loadStoredDailyPack();
  const lastSavedDate =
    typeof window !== 'undefined'
      ? localStorage.getItem(FSE_LAST_DAILY_DATE_KEY) || existing?.dateStr || null
      : null;

  const validLessonMap = new Map(allLessons.map((l) => [l.id, l]));
  const todayAiUnits = aiDailyUnits.filter(
    (u) => u.dailyDate === todayDate && validLessonMap.has(u.id)
  );
  const latestTodayAiId = todayAiUnits[0]?.id || null;

  const isSameDayStable =
    !forceRefresh &&
    existing &&
    existing.dateStr === todayDate &&
    lastSavedDate === todayDate &&
    existing.driveLessonIds.some((id) => validLessonMap.has(id));

  const buildLongDriveIds = (seedIds: string[], seedVal: number): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const id of seedIds) {
      if (id && !seen.has(id) && validLessonMap.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    const extraPool = seededShuffle(allLessons, seedVal, 'long-drive-30');
    for (const l of extraPool) {
      if (out.length >= 30) break;
      if (!seen.has(l.id)) {
        seen.add(l.id);
        out.push(l.id);
      }
    }
    return out.slice(0, 30);
  };

  if (isSameDayStable && existing) {
    // Keep same-day pack stable on reload; upgrade legacy 5-item packs to 10-item (5 new + 5 review) & inject newly arrived AI unit
    let newIds = existing.newLessonIds.filter((id) => validLessonMap.has(id));
    let reviewIds = existing.reviewLessonIds.filter((id) => validLessonMap.has(id));
    let driveIds = existing.driveLessonIds.filter((id) => validLessonMap.has(id));
    let changed = false;

    if (latestTodayAiId && !newIds.includes(latestTodayAiId)) {
      newIds = [latestTodayAiId, ...newIds].slice(0, 5);
      driveIds = Array.from(new Set([latestTodayAiId, ...driveIds])).slice(0, 10);
      changed = true;
    }

    if (newIds.length < 5 || reviewIds.length < 5 || driveIds.length < 10) {
      const used = new Set([...newIds, ...reviewIds, ...driveIds]);
      const dueRepair = seededShuffle(
        allLessons.filter((l) => Boolean(srsMap[l.id]) && isLessonDueForReview(l.id, srsMap)),
        existing.seed,
        'repair-due'
      );
      for (const l of dueRepair) {
        if (reviewIds.length >= 5) break;
        if (!used.has(l.id)) {
          reviewIds.push(l.id);
          used.add(l.id);
          changed = true;
        }
      }
      const fallbackPool = seededShuffle(allLessons, existing.seed, 'repair-fill-10');
      for (const l of fallbackPool) {
        if (newIds.length < 5 && !used.has(l.id)) {
          newIds.push(l.id);
          used.add(l.id);
          changed = true;
        } else if (reviewIds.length < 5 && !used.has(l.id)) {
          reviewIds.push(l.id);
          used.add(l.id);
          changed = true;
        }
        if (newIds.length >= 5 && reviewIds.length >= 5) break;
      }
      driveIds = Array.from(new Set([...newIds, ...reviewIds, ...driveIds])).slice(0, 10);
      changed = true;
    }

    const existingLong = Array.isArray(existing.longDriveLessonIds)
      ? existing.longDriveLessonIds.filter((id) => validLessonMap.has(id))
      : [];
    const longDriveIds =
      existingLong.length >= Math.min(30, allLessons.length)
        ? existingLong.slice(0, 30)
        : buildLongDriveIds(driveIds, existing.seed);
    if (longDriveIds.length !== existingLong.length) {
      changed = true;
    }

    const packLessons = driveIds
      .map((id) => validLessonMap.get(id))
      .filter((l): l is Lesson => Boolean(l));

    const repairedPack: DailyPack = {
      ...existing,
      mmdd,
      weekdayTheme: getTodayWeekdayTheme(),
      aiCoachTheme: getDailyAiCoachTheme(),
      newLessonIds: newIds.slice(0, 5),
      reviewLessonIds: reviewIds.slice(0, 5),
      driveLessonIds: driveIds.slice(0, 10),
      longDriveLessonIds: longDriveIds,
      firstNewLessonId: newIds[0] || driveIds[0] || null,
      todayAiLessonId: latestTodayAiId || existing.todayAiLessonId,
      shadowingTopLessonIds: newIds.slice(0, 3),
      coreVocabWords:
        changed || !existing.coreVocabWords?.length
          ? extractDailyCoreVocabWords(packLessons, allVocab, srsMap, existing.seed)
          : existing.coreVocabWords,
      source: latestTodayAiId ? 'ai+seeded' : existing.source,
    };

    if (changed) {
      saveDailyPack(repairedPack);
    }
    return { pack: repairedPack, didRollover: false };
  }

  // New Taiwan day (00:00 rollover), first visit, or manual 「🔄 立即換一批今日新句」
  const didRollover = !existing || existing.dateStr !== todayDate || lastSavedDate !== todayDate;
  const batchVersion =
    forceRefresh && existing && existing.dateStr === todayDate
      ? (existing.batchVersion || 0) + 1
      : 0;
  const seed = hashStringToSeed(`fse-daily-pack:${todayDate}#b${batchVersion}`);

  const prevIds = new Set<string>(existing?.driveLessonIds || []);
  const visitedSet = new Set(visitedLessonIds);

  const newIds: string[] = [];
  const reviewIds: string[] = [];
  const used = new Set<string>();

  const pushUnique = (target: string[], id?: string | null): boolean => {
    if (!id || used.has(id) || !validLessonMap.has(id)) return false;
    used.add(id);
    target.push(id);
    return true;
  };

  // --- Pick 5 NEW sentences (AI today unit first, then unseen not in previous batch, then seeded rotation) ---
  if (latestTodayAiId && (!forceRefresh || !prevIds.has(latestTodayAiId))) {
    pushUnique(newIds, latestTodayAiId);
  }

  const unseenFresh = seededShuffle(
    allLessons.filter((l) => !visitedSet.has(l.id) && !srsMap[l.id] && !prevIds.has(l.id)),
    seed,
    'unseen-fresh'
  );
  for (const l of unseenFresh) {
    if (newIds.length >= 5) break;
    pushUnique(newIds, l.id);
  }

  const unseenAll = seededShuffle(
    allLessons.filter((l) => !visitedSet.has(l.id) && !srsMap[l.id]),
    seed,
    'unseen-all'
  );
  for (const l of unseenAll) {
    if (newIds.length >= 5) break;
    pushUnique(newIds, l.id);
  }

  const allRotatedFresh = seededShuffle(
    allLessons.filter((l) => !prevIds.has(l.id)),
    seed,
    'all-fresh'
  );
  for (const l of allRotatedFresh) {
    if (newIds.length >= 5) break;
    pushUnique(newIds, l.id);
  }

  const allRotated = seededShuffle(allLessons, seed, 'all-fallback');
  for (const l of allRotated) {
    if (newIds.length >= 5) break;
    pushUnique(newIds, l.id);
  }

  // --- Pick 5 DUE / HIGH-PRIORITY REVIEW sentences ---
  const highPriority = getHighPriorityLessonIds(srsMap);
  for (const hpId of highPriority) {
    if (reviewIds.length >= 5) break;
    pushUnique(reviewIds, hpId);
  }

  const duePool = seededShuffle(
    allLessons.filter((l) => Boolean(srsMap[l.id]) && isLessonDueForReview(l.id, srsMap)),
    seed,
    'due-review'
  );
  for (const l of duePool) {
    if (reviewIds.length >= 5) break;
    pushUnique(reviewIds, l.id);
  }

  // Fallback for review slots when user is brand new (zero due SRS cards yet)
  for (const l of allRotatedFresh) {
    if (reviewIds.length >= 5) break;
    pushUnique(reviewIds, l.id);
  }
  for (const l of allRotated) {
    if (reviewIds.length >= 5) break;
    pushUnique(reviewIds, l.id);
  }

  const driveLessonIds = [...newIds, ...reviewIds].slice(0, 10);
  const longDriveLessonIds = buildLongDriveIds(driveLessonIds, seed);
  const packLessons = driveLessonIds
    .map((id) => validLessonMap.get(id))
    .filter((l): l is Lesson => Boolean(l));

  const minimalPairFocusIds = pickDailyMinimalPairs(
    seed,
    existing?.minimalPairFocusIds?.[0] || existing?.previousFirstPairId || null
  );

  const coreVocabWords = extractDailyCoreVocabWords(packLessons, allVocab, srsMap, seed);

  const nextPack: DailyPack = {
    dateStr: todayDate,
    mmdd,
    batchVersion,
    seed,
    updatedAt: Date.now(),
    source: latestTodayAiId ? 'ai+seeded' : 'seeded',
    weekdayTheme: getTodayWeekdayTheme(),
    aiCoachTheme: getDailyAiCoachTheme(),
    newLessonIds: newIds,
    reviewLessonIds: reviewIds,
    driveLessonIds,
    longDriveLessonIds,
    firstNewLessonId: newIds[0] || driveLessonIds[0] || null,
    todayAiLessonId: latestTodayAiId,
    todayAiStoryId: existing?.dateStr === todayDate ? existing.todayAiStoryId || null : null,
    shadowingTopLessonIds: newIds.slice(0, 3),
    minimalPairFocusIds,
    coreVocabWords,
    previousLessonIds: existing?.driveLessonIds || [],
    previousFirstPairId: existing?.minimalPairFocusIds?.[0] || null,
  };

  saveDailyPack(nextPack);
  return { pack: nextPack, didRollover };
}

/**
 * Inject a newly generated Gemini AI unit immediately into today's DailyPack
 * so Drive Mode, Daily Drill, Shadowing, Vocab Bank, and Games reflect it right away.
 */
export function injectAiLessonIntoDailyPack(
  currentPack: DailyPack,
  aiLesson: Lesson,
  allLessons: Lesson[],
  allVocab: VocabItem[],
  srsMap: Record<string, SrsCardState>
): DailyPack {
  const nextNewIds = Array.from(new Set([aiLesson.id, ...currentPack.newLessonIds])).slice(0, 5);
  const nextReviewIds = currentPack.reviewLessonIds.filter((id) => id !== aiLesson.id).slice(0, 5);
  const nextDriveIds = Array.from(
    new Set([aiLesson.id, ...nextNewIds, ...nextReviewIds, ...currentPack.driveLessonIds])
  ).slice(0, 10);
  const nextLongDriveIds = Array.from(
    new Set([aiLesson.id, ...nextDriveIds, ...(currentPack.longDriveLessonIds || [])])
  ).slice(0, 30);

  const lessonMap = new Map(allLessons.map((l) => [l.id, l]));
  lessonMap.set(aiLesson.id, aiLesson);
  const packLessons = nextDriveIds
    .map((id) => lessonMap.get(id))
    .filter((l): l is Lesson => Boolean(l));

  const nextPack: DailyPack = {
    ...currentPack,
    updatedAt: Date.now(),
    source: 'ai+seeded',
    newLessonIds: nextNewIds,
    reviewLessonIds: nextReviewIds,
    driveLessonIds: nextDriveIds,
    longDriveLessonIds: nextLongDriveIds,
    firstNewLessonId: aiLesson.id,
    todayAiLessonId: aiLesson.id,
    shadowingTopLessonIds: nextNewIds.slice(0, 3),
    coreVocabWords: extractDailyCoreVocabWords(packLessons, allVocab, srsMap, currentPack.seed),
  };

  saveDailyPack(nextPack);
  return nextPack;
}

/**
 * Helpers for checking/marking whether a view has already synced for the current DailyPack signature
 */
export function hasViewSyncedForDailyPack(storageKey: string, pack: DailyPack): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(storageKey) === getDailyPackSignature(pack);
  } catch {
    return false;
  }
}

export function markViewSyncedForDailyPack(storageKey: string, pack: DailyPack): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey, getDailyPackSignature(pack));
  } catch {}
}
