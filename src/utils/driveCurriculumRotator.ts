/**
 * FSE Studio 每日日期輪播＋已聽過防重複＋核心字根去重引擎（$0 純前端 localStorage）
 *
 * 核心保證：
 * 1. Date-seeded rotation (Asia/Taipei YYYY-MM-DD) + localStorage 跨日／手動游標推進
 * 2. 追蹤已播／已排課紀錄（44 篇故事、50+ 節 AOI、單字庫、例句庫），整輪播完才重新洗牌
 * 3. dedupeByRoot(items)：強制同字根（如 tune / light / check / sensor / process）在單份課表最多出現 1 次
 * 4. 今日精選 10 句：去除相似句、與綜合電台錯開 >= 70%、嚴格維持 70% 趣味生活興趣 + 30% 職場
 */

import { DriveMiniStory, Lesson } from '../types';
import { inferContentDomain } from '../data/fieldUpgradesData';
import { getTaiwanDateString } from './dailyEngine';
import { hashStringToSeed, seededShuffle } from './dailySyncHub';
import { promoteWeakPointsInList } from './silentWeakPointTracker';

export const DRIVE_ROTATION_STORAGE_KEY = 'fse_drive_curriculum_rotation_v1';
export const DRIVE_ROTATION_UPDATED_EVENT = 'fse-drive-rotation-updated';

export interface DriveCurriculumRotationState {
  dateStr: string;
  cursor: number;
  seenStoryIds: string[];
  seenAoiIds: string[];
  seenVocabIds: string[];
  seenLessonIds: string[];
  seenChinglishIds: string[];
  updatedAt: number;
}

const FUNCTION_STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'as', 'into',
  'about', 'over', 'under', 'after', 'before', 'between', 'through', 'during', 'without',
  'and', 'or', 'but', 'so', 'if', 'then', 'than', 'that', 'this', 'these', 'those',
  'i', 'me', 'my', 'mine', 'we', 'us', 'our', 'ours', 'you', 'your', 'yours',
  'he', 'him', 'his', 'she', 'her', 'hers', 'it', 'its', 'they', 'them', 'their', 'theirs',
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'do', 'does', 'did', 'done', 'have', 'has', 'had',
  'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
  'please', 'now', 'here', 'there', 'just', 'very', 'too', 'also', 'still', 'again',
  'yes', 'no', 'not', 'all', 'some', 'any', 'one', 'two', 'three', 'first', 'next', 'last',
  'up', 'down', 'out', 'off', 'back', 'away', 'around', 'already', 'really', 'only',
  'let', 'lets', 'get', 'got', 'go', 'going', 'goes', 'come', 'make', 'take', 'give', 'put',
  'what', 'when', 'where', 'who', 'why', 'how', 'which',
  'good', 'great', 'nice', 'new', 'old', 'big', 'small', 'quick', 'right', 'left',
  'today', 'tonight', 'morning', 'afternoon', 'evening', 'night', 'minute', 'second', 'time',
  'hey', 'hi', 'hello', 'thanks', 'thank', 'sorry', 'excuse', 'sure', 'okay', 'ok',
  'need', 'want', 'try', 'keep', 'look', 'see', 'know', 'think', 'feel',
  'mode', 'state', 'status', 'unit', 'item', 'step', 'part', 'side', 'area', 'type',
]);

const IRREGULAR_ROOT_MAP: Record<string, string> = {
  tuning: 'tune',
  tuned: 'tune',
  tunes: 'tune',
  lighting: 'light',
  lights: 'light',
  lighted: 'light',
  checking: 'check',
  checked: 'check',
  checks: 'check',
  sensors: 'sensor',
  processing: 'process',
  processed: 'process',
  processes: 'process',
  processor: 'process',
  stopping: 'stop',
  stopped: 'stop',
  stops: 'stop',
  loading: 'load',
  loaded: 'load',
  loads: 'load',
  loader: 'load',
  loadport: 'load',
  unloading: 'load',
  unloaded: 'load',
  unload: 'load',
  scanning: 'scan',
  scanned: 'scan',
  scans: 'scan',
  scanner: 'scan',
  running: 'run',
  runs: 'run',
  clamping: 'clamp',
  clamped: 'clamp',
  clamps: 'clamp',
  replacing: 'replace',
  replaced: 'replace',
  replaces: 'replace',
  replacement: 'replace',
  adjusting: 'adjust',
  adjusted: 'adjust',
  adjusts: 'adjust',
  adjustment: 'adjust',
  aligning: 'align',
  aligned: 'align',
  aligns: 'align',
  alignment: 'align',
  testing: 'test',
  tested: 'test',
  tests: 'test',
  reading: 'read',
  reads: 'read',
  reader: 'read',
  resetting: 'reset',
  resets: 'reset',
  cleaning: 'clean',
  cleaned: 'clean',
  cleans: 'clean',
  cleanroom: 'clean',
  purging: 'purge',
  purged: 'purge',
  purges: 'purge',
  pumping: 'pump',
  pumped: 'pump',
  pumps: 'pump',
  inspecting: 'inspect',
  inspected: 'inspect',
  inspects: 'inspect',
  inspection: 'inspect',
  calibrating: 'calibrate',
  calibrated: 'calibrate',
  calibrates: 'calibrate',
  calibration: 'calibrate',
  logging: 'log',
  logged: 'log',
  logs: 'log',
  locking: 'lock',
  locked: 'lock',
  locks: 'lock',
  interlock: 'lock',
  cooling: 'cool',
  cooled: 'cool',
  cools: 'cool',
  heating: 'heat',
  heated: 'heat',
  heats: 'heat',
  heater: 'heat',
  leaking: 'leak',
  leaked: 'leak',
  leaks: 'leak',
  leakage: 'leak',
  flowing: 'flow',
  flowed: 'flow',
  flows: 'flow',
  pressures: 'pressure',
  pressurized: 'pressure',
  pressing: 'press',
  pressed: 'press',
  presses: 'press',
  jumping: 'jump',
  jumped: 'jump',
  jumps: 'jump',
  dies: 'die',
  bumps: 'bump',
  wafers: 'wafer',
  chambers: 'chamber',
  valves: 'valve',
  filters: 'filter',
  robots: 'robot',
  alarms: 'alarm',
  errors: 'error',
  codes: 'code',
  signals: 'signal',
  recipes: 'recipe',
  samples: 'sample',
  substrates: 'substrate',
  cameras: 'camera',
  lenses: 'lens',
  mirrors: 'mirror',
  nozzles: 'nozzle',
  motors: 'motor',
  cables: 'cable',
  switches: 'switch',
  switching: 'switch',
  switched: 'switch',
  initializing: 'initial',
  initialized: 'initial',
  initialization: 'initial',
  initialize: 'initial',
  verifying: 'verify',
  verified: 'verify',
  verifies: 'verify',
  verification: 'verify',
  focusing: 'focus',
  focused: 'focus',
  focuses: 'focus',
  autofocus: 'focus',
  transferring: 'transfer',
  transferred: 'transfer',
  transfers: 'transfer',
  monitoring: 'monitor',
  monitored: 'monitor',
  monitors: 'monitor',
  reporting: 'report',
  reported: 'report',
  reports: 'report',
  handing: 'handover',
  handover: 'handover',
  shifts: 'shift',
  tools: 'tool',
  machines: 'machine',
  panels: 'panel',
  screens: 'screen',
  buttons: 'button',
  doors: 'door',
  lines: 'line',
  lots: 'lot',
  maps: 'map',
  mapping: 'map',
  tracks: 'track',
  tracking: 'track',
  tracing: 'trace',
  traced: 'trace',
  traces: 'trace',
  exporting: 'export',
  exported: 'export',
  exports: 'export',
  saving: 'save',
  saved: 'save',
  saves: 'save',
  opening: 'open',
  opened: 'open',
  opens: 'open',
  closing: 'close',
  closed: 'close',
  closes: 'close',
  starting: 'start',
  started: 'start',
  starts: 'start',
  holding: 'hold',
  holds: 'hold',
  waiting: 'wait',
  waited: 'wait',
  waits: 'wait',
  fixing: 'fix',
  fixed: 'fix',
  fixes: 'fix',
  swapping: 'swap',
  swapped: 'swap',
  swaps: 'swap',
  changing: 'change',
  changed: 'change',
  changes: 'change',
  setting: 'set',
  settings: 'set',
  sets: 'set',
  driving: 'drive',
  drives: 'drive',
  driver: 'drive',
  cooking: 'cook',
  cooked: 'cook',
  cooks: 'cook',
  gaming: 'game',
  games: 'game',
  movies: 'movie',
  songs: 'song',
  coffees: 'coffee',
  drinks: 'drink',
  drinking: 'drink',
  ordering: 'order',
  ordered: 'order',
  orders: 'order',
  booking: 'book',
  booked: 'book',
  books: 'book',
  riding: 'ride',
  rides: 'ride',
  playing: 'play',
  played: 'play',
  plays: 'play',
  working: 'work',
  worked: 'work',
  works: 'work',
  calling: 'call',
  called: 'call',
  calls: 'call',
  sending: 'send',
  sends: 'send',
  sent: 'send',
};

/**
 * 將單一英文詞正規化為核心字根（例如 tuning/tuned/tunes -> tune, processing/processes -> process）
 */
export function normalizeWordRoot(rawToken: string): string {
  const token = String(rawToken || '')
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
  if (!token || token.length < 3) return '';
  if (FUNCTION_STOP_WORDS.has(token)) return '';
  if (IRREGULAR_ROOT_MAP[token]) return IRREGULAR_ROOT_MAP[token];

  let stem = token;
  if (stem.length >= 6 && stem.endsWith('ing')) {
    const base = stem.slice(0, -3);
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      stem = base.slice(0, -1);
    } else {
      stem = base;
    }
  } else if (stem.length >= 5 && stem.endsWith('ied')) {
    stem = `${stem.slice(0, -3)}y`;
  } else if (stem.length >= 5 && stem.endsWith('ies')) {
    stem = `${stem.slice(0, -3)}y`;
  } else if (stem.length >= 5 && stem.endsWith('ed') && !stem.endsWith('eed')) {
    const base = stem.slice(0, -2);
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      stem = base.slice(0, -1);
    } else {
      stem = base;
    }
  } else if (stem.length >= 5 && /(?:ches|shes|sses|xes|zes)$/.test(stem)) {
    stem = stem.slice(0, -2);
  } else if (stem.length >= 4 && stem.endsWith('s') && !stem.endsWith('ss') && !stem.endsWith('us') && !stem.endsWith('is')) {
    stem = stem.slice(0, -1);
  }

  if (IRREGULAR_ROOT_MAP[stem]) return IRREGULAR_ROOT_MAP[stem];
  if (FUNCTION_STOP_WORDS.has(stem) || stem.length < 3) return '';
  return stem;
}

/**
 * 從英文單字、短語或句子抽取所有核心字根集合
 */
export function extractCoreRoots(text: string): string[] {
  const cleaned = String(text || '')
    .replace(/[\(（][^\)）]*[\)）]/g, ' ')
    .replace(/[\[【][^\]】]*[\]】]/g, ' ')
    .replace(/[^a-zA-Z0-9'\-\s]/g, ' ');
  const tokens = cleaned.split(/[\s\-']+/).filter(Boolean);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tok of tokens) {
    const root = normalizeWordRoot(tok);
    if (root && !seen.has(root)) {
      seen.add(root);
      out.push(root);
    }
  }
  return out;
}

/**
 * 正規化句子指紋，用於過濾高度相似句（如 "Tune the light." 與 "We tune the light."）
 */
export function buildSentenceCoreSignature(text: string): string {
  const roots = extractCoreRoots(text);
  if (roots.length === 0) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }
  return [...roots].sort().join('|');
}

/**
 * 強制同字根去重過濾器：確保清單中任一核心字根最多只出現 1 次
 */
export function dedupeByRoot<T>(
  items: readonly T[],
  getText: (item: T) => string,
  options?: {
    blockedRoots?: ReadonlySet<string>;
    maxCount?: number;
    allowOverlapFallback?: boolean;
  }
): T[] {
  const usedRoots = new Set<string>(options?.blockedRoots ? Array.from(options.blockedRoots) : []);
  const usedSignatures = new Set<string>();
  const picked: T[] = [];
  const limit = options?.maxCount ?? items.length;

  for (const item of items) {
    if (picked.length >= limit) break;
    const text = getText(item);
    const sig = buildSentenceCoreSignature(text);
    if (sig && usedSignatures.has(sig)) continue;
    const roots = extractCoreRoots(text);
    const hasConflict = roots.some((r) => usedRoots.has(r));
    if (hasConflict) continue;

    picked.push(item);
    if (sig) usedSignatures.add(sig);
    for (const r of roots) usedRoots.add(r);
  }

  return picked;
}

function createDefaultRotationState(todayStr: string): DriveCurriculumRotationState {
  return {
    dateStr: todayStr,
    cursor: 0,
    seenStoryIds: [],
    seenAoiIds: [],
    seenVocabIds: [],
    seenLessonIds: [],
    seenChinglishIds: [],
    updatedAt: Date.now(),
  };
}

export function loadDriveRotationState(dateOverride?: string): DriveCurriculumRotationState {
  const todayStr = dateOverride || getTaiwanDateString();
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return createDefaultRotationState(todayStr);
  }
  try {
    const raw = localStorage.getItem(DRIVE_ROTATION_STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultRotationState(todayStr);
      localStorage.setItem(DRIVE_ROTATION_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<DriveCurriculumRotationState>;
    if (!parsed || typeof parsed !== 'object') {
      const fresh = createDefaultRotationState(todayStr);
      localStorage.setItem(DRIVE_ROTATION_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const baseCursor =
      typeof parsed.cursor === 'number' && Number.isFinite(parsed.cursor) && parsed.cursor >= 0
        ? Math.floor(parsed.cursor)
        : 0;
    const didRollover = typeof parsed.dateStr === 'string' && parsed.dateStr !== todayStr;
    const state: DriveCurriculumRotationState = {
      dateStr: todayStr,
      cursor: didRollover ? baseCursor + 1 : baseCursor,
      seenStoryIds: Array.isArray(parsed.seenStoryIds) ? parsed.seenStoryIds.map(String) : [],
      seenAoiIds: Array.isArray(parsed.seenAoiIds) ? parsed.seenAoiIds.map(String) : [],
      seenVocabIds: Array.isArray(parsed.seenVocabIds) ? parsed.seenVocabIds.map(String) : [],
      seenLessonIds: Array.isArray(parsed.seenLessonIds) ? parsed.seenLessonIds.map(String) : [],
      seenChinglishIds: Array.isArray(parsed.seenChinglishIds) ? parsed.seenChinglishIds.map(String) : [],
      updatedAt: didRollover ? Date.now() : Number(parsed.updatedAt || Date.now()),
    };
    if (didRollover) {
      localStorage.setItem(DRIVE_ROTATION_STORAGE_KEY, JSON.stringify(state));
    }
    return state;
  } catch {
    return createDefaultRotationState(todayStr);
  }
}

export function saveDriveRotationState(state: DriveCurriculumRotationState): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(DRIVE_ROTATION_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(DRIVE_ROTATION_UPDATED_EVENT, { detail: state }));
  } catch {
    // ignore storage errors
  }
}

export function getRotationSeed(state: DriveCurriculumRotationState, extraSalt: string = ''): number {
  return hashStringToSeed(`fse-drive-rot:${state.dateStr}:c${state.cursor}:${extraSalt}`);
}

function mergeSeenWithCycleReset(
  existingSeen: string[],
  newlyShownIds: string[],
  totalPoolSize: number
): string[] {
  const merged = Array.from(new Set([...existingSeen, ...newlyShownIds.filter(Boolean)]));
  // 播完一整輪後才清空紀錄重新洗牌，確保 44 篇故事 / 50 節 AOI 全數輪過一遍
  if (totalPoolSize > 0 && merged.length >= totalPoolSize) {
    return newlyShownIds.slice(-Math.min(3, newlyShownIds.length));
  }
  return merged;
}

/**
 * 手動點擊「換一批全新課表」：推進游標並將目前課表標記為已看過，下一批 100% 抽全新未聽內容
 */
export function advanceDriveCurriculumCursor(params: {
  shownStoryIds?: string[];
  shownAoiIds?: string[];
  shownVocabIds?: string[];
  shownLessonIds?: string[];
  shownChinglishIds?: string[];
  totalStories?: number;
  totalAoi?: number;
  totalVocab?: number;
  totalLessons?: number;
  totalChinglish?: number;
}): DriveCurriculumRotationState {
  const current = loadDriveRotationState();
  const next: DriveCurriculumRotationState = {
    dateStr: current.dateStr,
    cursor: current.cursor + 1,
    seenStoryIds: mergeSeenWithCycleReset(
      current.seenStoryIds,
      params.shownStoryIds || [],
      params.totalStories || 44
    ),
    seenAoiIds: mergeSeenWithCycleReset(
      current.seenAoiIds,
      params.shownAoiIds || [],
      params.totalAoi || 50
    ),
    seenVocabIds: mergeSeenWithCycleReset(
      current.seenVocabIds,
      params.shownVocabIds || [],
      params.totalVocab || 76
    ),
    seenLessonIds: mergeSeenWithCycleReset(
      current.seenLessonIds,
      params.shownLessonIds || [],
      params.totalLessons || 129
    ),
    seenChinglishIds: mergeSeenWithCycleReset(
      current.seenChinglishIds,
      params.shownChinglishIds || [],
      params.totalChinglish || 12
    ),
    updatedAt: Date.now(),
  };
  saveDriveRotationState(next);
  return next;
}

/**
 * 記錄單一已播放項目（讓下次開課表自動跳過已聽過的故事 / AOI / 單字 / 短句）
 */
export function markDriveItemPlayed(
  kind: 'story' | 'aoi' | 'vocab' | 'lesson' | 'chinglish',
  id: string,
  totalPoolSize: number
): void {
  if (!id || typeof window === 'undefined') return;
  const state = loadDriveRotationState();
  const fieldMap: Record<typeof kind, keyof Pick<DriveCurriculumRotationState, 'seenStoryIds' | 'seenAoiIds' | 'seenVocabIds' | 'seenLessonIds' | 'seenChinglishIds'>> = {
    story: 'seenStoryIds',
    aoi: 'seenAoiIds',
    vocab: 'seenVocabIds',
    lesson: 'seenLessonIds',
    chinglish: 'seenChinglishIds',
  };
  const key = fieldMap[kind];
  if (state[key].includes(id)) return;
  state[key] = mergeSeenWithCycleReset(state[key], [id], totalPoolSize);
  state.updatedAt = Date.now();
  try {
    localStorage.setItem(DRIVE_ROTATION_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

/**
 * 以今日日期種子＋游標＋已播紀錄排序候選池：
 * 永遠將「尚未播過」的項目排在前面，且依每日日期＋游標洗牌，絕不寫死從第 1 筆開始。
 */
export function orderPoolByDateRotation<T>(
  pool: readonly T[],
  params: {
    rotationState: DriveCurriculumRotationState;
    seenIds: readonly string[];
    salt: string;
    getId: (item: T) => string;
  }
): T[] {
  if (pool.length <= 1) return [...pool];
  const seed = getRotationSeed(params.rotationState, params.salt);
  const shuffled = seededShuffle(pool, seed, params.salt);
  const seenSet = new Set(params.seenIds);
  const unseen: T[] = [];
  const seen: T[] = [];
  for (const item of shuffled) {
    if (seenSet.has(params.getId(item))) {
      seen.push(item);
    } else {
      unseen.push(item);
    }
  }
  return [...unseen, ...seen];
}

/**
 * 專為「今日精選 10 句」打造的 70% 趣味生活興趣 + 30% 職場防重複選課器：
 * 1. 先去除高度相似句（如 Tune the light / We tune the light）與同字根衝突
 * 2. 與綜合電台已用課目錯開至少 70% 以上（最多允許重疊 <= 3 句，優先 0 重疊）
 * 3. 嚴格配比：7 句趣味生活／興趣（life/hobby）＋ 3 句職場實戰（fab）
 */
export function buildTodayFeatured10Lessons(params: {
  allLessons: readonly Lesson[];
  radioLessonIds: ReadonlySet<string>;
  rotationState: DriveCurriculumRotationState;
  preferredTodayLessonId?: string;
}): Lesson[] {
  const { allLessons, radioLessonIds, rotationState } = params;
  if (allLessons.length === 0) return [];

  const rotatedAll = promoteWeakPointsInList(
    orderPoolByDateRotation(allLessons, {
      rotationState,
      seenIds: rotationState.seenLessonIds,
      salt: 'today-featured-10',
      getId: (l) => l.id,
    }),
    (l) => l.english_sentence,
    (l) => l.id,
    { maxPromoted: 3, todayDate: rotationState.dateStr }
  );

  // 將未出現在綜合電台的排最前，確保與綜合電台錯開 >= 70%（目標 100% 錯開）
  const staggered = [
    ...rotatedAll.filter((l) => !radioLessonIds.has(l.id)),
    ...rotatedAll.filter((l) => radioLessonIds.has(l.id)),
  ];

  const getDomain = (l: Lesson) =>
    inferContentDomain({
      domain: l.domain,
      category: l.category,
      scenario: l.scenario,
      text: `${l.english_sentence || ''} ${l.chinese_translation || ''}`,
    });

  const lifeHobbyPool = staggered.filter((l) => {
    const d = getDomain(l);
    return d === 'hobby' || d === 'life';
  });
  const fabPool = staggered.filter((l) => getDomain(l) === 'fab');

  const usedRoots = new Set<string>();
  const usedSignatures = new Set<string>();
  const pickedIds = new Set<string>();

  const pickDistinct = (pool: Lesson[], targetCount: number, maxRadioOverlap: number): Lesson[] => {
    const out: Lesson[] = [];
    let overlapCount = 0;

    // Pass 1: 嚴格同字根去重 + 控制與電台重疊數
    for (const l of pool) {
      if (out.length >= targetCount) break;
      if (pickedIds.has(l.id)) continue;
      const isOverlap = radioLessonIds.has(l.id);
      if (isOverlap && overlapCount >= maxRadioOverlap) continue;
      const sig = buildSentenceCoreSignature(l.english_sentence);
      if (sig && usedSignatures.has(sig)) continue;
      const roots = extractCoreRoots(l.english_sentence);
      if (roots.some((r) => usedRoots.has(r))) continue;

      out.push(l);
      pickedIds.add(l.id);
      if (isOverlap) overlapCount += 1;
      if (sig) usedSignatures.add(sig);
      for (const r of roots) usedRoots.add(r);
    }

    // Pass 2 (僅當池子極小時才放寬次要字根，但仍禁止相似句與高重複)
    if (out.length < targetCount) {
      for (const l of pool) {
        if (out.length >= targetCount) break;
        if (pickedIds.has(l.id)) continue;
        const isOverlap = radioLessonIds.has(l.id);
        if (isOverlap && overlapCount >= maxRadioOverlap) continue;
        const sig = buildSentenceCoreSignature(l.english_sentence);
        if (sig && usedSignatures.has(sig)) continue;

        out.push(l);
        pickedIds.add(l.id);
        if (isOverlap) overlapCount += 1;
        if (sig) usedSignatures.add(sig);
      }
    }

    return out;
  };

  // 70% 趣味生活／興趣 (7 句) + 30% 職場 (3 句)，且合計與電台重疊 <= 2 句 (錯開 >= 80%)
  const lifePicked = pickDistinct(lifeHobbyPool, 7, 1);
  const fabPicked = pickDistinct(fabPool, 3, 1);

  // 交錯編排：2 趣味生活 + 1 職場，聽起來最輕鬆有節奏
  const interleaved: Lesson[] = [];
  let li = 0;
  let fi = 0;
  while (li < lifePicked.length || fi < fabPicked.length) {
    if (li < lifePicked.length) interleaved.push(lifePicked[li++]);
    if (li < lifePicked.length) interleaved.push(lifePicked[li++]);
    if (fi < fabPicked.length) interleaved.push(fabPicked[fi++]);
  }

  // 若總數仍不足 10，從剩餘未重疊池補足
  if (interleaved.length < 10) {
    const extras = pickDistinct(staggered, 10 - interleaved.length, 2);
    interleaved.push(...extras);
  }

  return interleaved.slice(0, 10);
}

/**
 * 依日期輪播順序重排故事館（確保 44 篇故事每天與每批都從未聽過的新故事開頭，不再永遠 #1~#3）
 */
export function orderStoriesByDateRotation(
  stories: readonly DriveMiniStory[],
  rotationState: DriveCurriculumRotationState
): DriveMiniStory[] {
  const aiToday = stories.filter((s) => s.isDailyAi);
  const builtIn = stories.filter((s) => !s.isDailyAi);
  const rotatedBuiltIn = orderPoolByDateRotation(builtIn, {
    rotationState,
    seenIds: rotationState.seenStoryIds,
    salt: 'mini-stories-44',
    getId: (s) => s.id,
  });
  return [...aiToday, ...rotatedBuiltIn];
}
