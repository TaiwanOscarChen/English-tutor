import { Lesson, DriveMiniStory } from '../types';
import { BUILTIN_MINI_STORIES, getMergedMiniStories } from '../data/driveMiniStories';
import { EPISODIC_MINI_SERIALS, PARALLEL_UNIVERSE_STORIES } from '../data/miniSerialStories';
import {
  ANTI_MISTRANSLATION_CARDS,
  AOI_SMT_FIELD_DIALOGUES,
  CHINGLISH_QUIZ_BANK,
  inferContentDomain,
} from '../data/fieldUpgradesData';
import { safeStorage } from './safeStorage';
import { loadSilentWeakPoints } from './silentWeakPointTracker';
import { loadWeakSentenceMap } from './weakSentenceTracker';
import { getSentenceKKPhonetic } from './wordDictionary';
import { getMandarinPhoneticFromSentence } from './lessonSentenceHelper';

export type PodcastChannelId = 'commute_chill' | 'pure_stories' | 'weak_fab_sprint';
export type ListeningRhythmMode = 'smooth' | 'echo' | 'blind_guess';
export type SentenceLoopMode = 'off' | 'repeat3' | 'ramp';

export interface PodcastChannelMeta {
  id: PodcastChannelId;
  label: string;
  shortDesc: string;
}

export const PODCAST_CHANNELS: PodcastChannelMeta[] = [
  {
    id: 'commute_chill',
    label: '通勤輕鬆聽',
    shortDesc: '70% 生活興趣故事 ＋ 30% 廠區實用句 ＋ 每 5 則穿插抓錯快答',
  },
  {
    id: 'pure_stories',
    label: '純故事連播',
    shortDesc: '只播 4–6 句短劇與連續劇對話，像聽雙語廣播劇（零孤立單字）',
  },
  {
    id: 'weak_fab_sprint',
    label: '弱點＋廠區衝刺',
    shortDesc: '弱點句優先 ＋ AOI/SMT 實戰對話 ＋ 防機翻誤譯卡',
  },
];

export const LISTENING_RHYTHMS: Array<{
  id: ListeningRhythmMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'smooth',
    label: '順聽模式',
    hint: '英文 → 中文 → 呼吸留白 → 自動下一句',
  },
  {
    id: 'echo',
    label: '回音模式',
    hint: '英文 → 靜默 1.5s 回音 → 叮 → 3s 跟讀 → 中文 → 順讀',
  },
  {
    id: 'blind_guess',
    label: '盲聽猜意',
    hint: '英文連唸 2 遍 → 3s 倒數猜意思 → 揭曉中文',
  },
];

export const SENTENCE_LOOP_MODES: Array<{
  id: SentenceLoopMode;
  label: string;
  shortLabel: string;
}> = [
  { id: 'off', label: '播完自動下一句', shortLabel: '續播' },
  { id: 'repeat3', label: '單句循環 3 次', shortLabel: '循環×3' },
  { id: 'ramp', label: '漸進加速 0.65→0.75→0.90', shortLabel: '漸進加速' },
];

export interface PodcastQueueItem {
  id: string;
  kind: 'story_scene' | 'fab_sentence' | 'chinglish_quiz' | 'weak_sentence' | 'anti_mt';
  badge: string;
  groupTitle: string;
  sceneLabel?: string;
  sceneIndex: number;
  totalScenes: number;
  english: string;
  chinese: string;
  kk: string;
  phonetic: string;
  narrationZh?: string;
  /** Only for chinglish_quiz & anti_mt */
  wrongLiteralEn?: string;
  quizPromptZh?: string;
  tipZh?: string;
  lessonId?: string;
  storyId?: string;
  speakerRole?: 'A' | 'B';
}

export interface PodcastCheckpoint {
  channel: PodcastChannelId;
  queueIds: string[];
  currentIndex: number;
  sentenceIndex: number;
  updatedAt: number;
}

export interface PodcastPrefs {
  channel: PodcastChannelId;
  rhythm: ListeningRhythmMode;
  loopMode: SentenceLoopMode;
}

const CHECKPOINT_KEY = 'fse_podcast_checkpoint_v1';
const LAST_PLAYED_KEY = 'fse_podcast_last_played_v1';
const MASTERED_7D_KEY = 'fse_podcast_mastered_7d_v1';
const PREFS_KEY = 'fse_podcast_prefs_v1';
const BATCH_CURSOR_KEY = 'fse_podcast_batch_cursor_v1';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = safeStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    safeStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Non-fatal in private browsing / quota full
  }
}

export function loadPodcastPrefs(): PodcastPrefs {
  const saved = readJson<Partial<PodcastPrefs>>(PREFS_KEY, {});
  const channel: PodcastChannelId =
    saved.channel === 'pure_stories' || saved.channel === 'weak_fab_sprint'
      ? saved.channel
      : 'commute_chill';
  const rhythm: ListeningRhythmMode =
    saved.rhythm === 'echo' || saved.rhythm === 'blind_guess' ? saved.rhythm : 'smooth';
  const loopMode: SentenceLoopMode =
    saved.loopMode === 'repeat3' || saved.loopMode === 'ramp' ? saved.loopMode : 'off';
  return { channel, rhythm, loopMode };
}

export function savePodcastPrefs(patch: Partial<PodcastPrefs>): PodcastPrefs {
  const next = { ...loadPodcastPrefs(), ...patch };
  writeJson(PREFS_KEY, next);
  return next;
}

export function loadPodcastCheckpoint(): PodcastCheckpoint | null {
  const cp = readJson<PodcastCheckpoint | null>(CHECKPOINT_KEY, null);
  if (!cp || !Array.isArray(cp.queueIds) || cp.queueIds.length === 0) return null;
  const channel: PodcastChannelId =
    cp.channel === 'pure_stories' || cp.channel === 'weak_fab_sprint'
      ? cp.channel
      : 'commute_chill';
  return {
    channel,
    queueIds: cp.queueIds.filter((id) => typeof id === 'string' && id.length > 0),
    currentIndex: Math.max(0, Math.floor(Number(cp.currentIndex) || 0)),
    sentenceIndex: Math.max(0, Math.floor(Number(cp.sentenceIndex) || 0)),
    updatedAt: Number(cp.updatedAt) || Date.now(),
  };
}

export function savePodcastCheckpoint(cp: Omit<PodcastCheckpoint, 'updatedAt'>): void {
  if (!cp.queueIds.length) return;
  writeJson(CHECKPOINT_KEY, {
    ...cp,
    currentIndex: Math.max(0, Math.min(cp.currentIndex, cp.queueIds.length - 1)),
    sentenceIndex: Math.max(0, cp.sentenceIndex),
    updatedAt: Date.now(),
  });
}

export function loadLastPlayedMap(): Record<string, number> {
  return readJson<Record<string, number>>(LAST_PLAYED_KEY, {});
}

export function markPodcastItemPlayed(itemId: string, now = Date.now()): void {
  if (!itemId) return;
  const map = loadLastPlayedMap();
  map[itemId] = now;
  // Cap map size to 600 entries to keep storage tidy
  const entries = Object.entries(map);
  if (entries.length > 600) {
    entries.sort((a, b) => b[1] - a[1]);
    writeJson(LAST_PLAYED_KEY, Object.fromEntries(entries.slice(0, 600)));
  } else {
    writeJson(LAST_PLAYED_KEY, map);
  }
}

export function loadMasteredMap(now = Date.now()): Record<string, number> {
  const raw = readJson<Record<string, number>>(MASTERED_7D_KEY, {});
  const active: Record<string, number> = {};
  let pruned = false;
  for (const [id, until] of Object.entries(raw)) {
    if (typeof until === 'number' && until > now) {
      active[id] = until;
    } else {
      pruned = true;
    }
  }
  if (pruned) {
    writeJson(MASTERED_7D_KEY, active);
  }
  return active;
}

export function markPodcastItemMastered7Days(itemId: string, now = Date.now()): number {
  const map = loadMasteredMap(now);
  const until = now + SEVEN_DAYS_MS;
  map[itemId] = until;
  writeJson(MASTERED_7D_KEY, map);
  return until;
}

export function isPodcastItemMastered(itemId: string, now = Date.now()): boolean {
  const map = loadMasteredMap(now);
  return Boolean(map[itemId] && map[itemId] > now);
}

export function getNextBatchCursor(increment = false): number {
  const current = Number(safeStorage.getItem(BATCH_CURSOR_KEY) || '0') || 0;
  if (!increment) return current;
  const next = (current + 1) % 1000;
  safeStorage.setItem(BATCH_CURSOR_KEY, String(next));
  return next;
}

/**
 * 依三段慢速標準退一階語速（HUD 左側盲按「慢一階重聽」專用）
 * 0.90x -> 0.75x -> 0.65x -> 0.65x
 */
export function getOneStepSlowerRate(currentRate: number): 0.65 | 0.75 | 0.9 {
  if (currentRate > 0.8) return 0.75;
  return 0.65;
}

export function cycleSentenceLoopMode(current: SentenceLoopMode): SentenceLoopMode {
  if (current === 'off') return 'repeat3';
  if (current === 'repeat3') return 'ramp';
  return 'off';
}

function normalizeSentenceText(text: string): string {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildStoryScenes(story: DriveMiniStory): PodcastQueueItem[] {
  const scenes = story.scenes || [];
  return scenes
    .filter((sc) => sc && sc.english && sc.english.trim().length > 0)
    .map((sc, idx) => {
      const en = normalizeSentenceText(sc.english);
      return {
        id: `pod-story:${story.id}:s${idx}`,
        kind: 'story_scene' as const,
        badge: story.themeLabel || '雙語短劇',
        groupTitle: story.title,
        sceneLabel: `第 ${idx + 1}/${scenes.length} 幕`,
        sceneIndex: idx,
        totalScenes: scenes.length,
        english: en,
        chinese: normalizeSentenceText(sc.chinese),
        kk: sc.kk || getSentenceKKPhonetic(en),
        phonetic: sc.phonetic || getMandarinPhoneticFromSentence(en),
        narrationZh: sc.narrationZh,
        storyId: story.id,
        speakerRole: idx % 2 === 0 ? 'A' : 'B',
      };
    });
}

function buildSerialDramaScenes(): PodcastQueueItem[][] {
  const groups: PodcastQueueItem[][] = [];

  for (const serial of PARALLEL_UNIVERSE_STORIES) {
    const items: PodcastQueueItem[] = [];
    const themeTag =
      serial.theme === 'fishing'
        ? '海邊釣魚趣'
        : serial.theme === 'moto_diy'
        ? '重機 DIY'
        : serial.theme === 'food'
        ? '夜市美食'
        : serial.theme === 'funny'
        ? '搞笑日常'
        : '廠區實戰';
    (serial.lines || []).forEach((line, idx) => {
      const en = normalizeSentenceText(line.en);
      if (!en) return;
      items.push({
        id: `pod-parallel:${serial.id}:s${idx}`,
        kind: 'story_scene',
        badge: themeTag,
        groupTitle: serial.title,
        sceneLabel: `第 ${idx + 1}/${serial.lines.length} 句`,
        sceneIndex: idx,
        totalScenes: serial.lines.length,
        english: en,
        chinese: normalizeSentenceText(line.zh),
        kk: getSentenceKKPhonetic(en),
        phonetic: getMandarinPhoneticFromSentence(en),
        narrationZh: `${line.speaker}：${line.zh}`,
        storyId: serial.id,
        speakerRole: line.speaker === 'B' ? 'B' : 'A',
      });
    });
    if (items.length >= 3) groups.push(items);
  }

  for (const series of EPISODIC_MINI_SERIALS) {
    for (const ep of series.episodes || []) {
      const items: PodcastQueueItem[] = [];
      (ep.lines || []).forEach((line, idx) => {
        const en = normalizeSentenceText(line.en);
        if (!en) return;
        items.push({
          id: `pod-ep:${series.id}:e${ep.episodeNumber}:s${idx}`,
          kind: 'story_scene',
          badge: `連續劇 · ${series.seriesTitle}`,
          groupTitle: ep.episodeTitle,
          sceneLabel: `第 ${idx + 1}/${ep.lines.length} 句`,
          sceneIndex: idx,
          totalScenes: ep.lines.length,
          english: en,
          chinese: normalizeSentenceText(line.zh),
          kk: getSentenceKKPhonetic(en),
          phonetic: getMandarinPhoneticFromSentence(en),
          narrationZh: `${line.speaker}：${line.zh}`,
          storyId: `${series.id}-e${ep.episodeNumber}`,
          speakerRole: line.speaker === 'B' ? 'B' : 'A',
        });
      });
      if (items.length >= 3) groups.push(items);
    }
  }

  return groups;
}

function buildChinglishQuizItems(): PodcastQueueItem[] {
  return CHINGLISH_QUIZ_BANK.map((q) => {
    const en = normalizeSentenceText(q.exampleEn || q.nativeEn);
    return {
      id: `pod-chinglish:${q.id}`,
      kind: 'chinglish_quiz',
      badge: `中式直譯抓錯 · ${q.categoryTag}`,
      groupTitle: q.promptZh,
      sceneLabel: '快問快答',
      sceneIndex: 0,
      totalScenes: 1,
      english: en,
      chinese: normalizeSentenceText(q.exampleZh),
      kk: q.kkPhonetic || getSentenceKKPhonetic(en),
      phonetic: getMandarinPhoneticFromSentence(en),
      quizPromptZh: q.promptZh,
      wrongLiteralEn: q.wrongLiteralEn,
      tipZh: q.whyWrongZh,
      narrationZh: `${q.promptZh} 常見中式說法是 ${q.wrongLiteralEn}，想想看道地怎麼說？`,
    };
  });
}

function buildAntiMtItems(): PodcastQueueItem[] {
  return ANTI_MISTRANSLATION_CARDS.map((card) => {
    const en = normalizeSentenceText(card.rightEn);
    return {
      id: `pod-antimt:${card.id}`,
      kind: 'anti_mt',
      badge: `防機翻誤譯 · ${card.sceneTag}`,
      groupTitle: card.term,
      sceneLabel: '防誤譯卡',
      sceneIndex: 0,
      totalScenes: 1,
      english: en,
      chinese: normalizeSentenceText(card.rightZh),
      kk: card.kkPhonetic || getSentenceKKPhonetic(en),
      phonetic: getMandarinPhoneticFromSentence(en),
      wrongLiteralEn: card.wrongLiteralEn,
      tipZh: card.wrongNoteZh,
      narrationZh: card.wrongNoteZh,
    };
  });
}

function buildLessonItem(
  lesson: Lesson,
  kind: 'fab_sentence' | 'weak_sentence',
  badgeOverride?: string
): PodcastQueueItem {
  const en = normalizeSentenceText(lesson.english_sentence);
  return {
    id: `pod-${kind === 'weak_sentence' ? 'weak' : 'fab'}:${lesson.id}`,
    kind,
    badge: badgeOverride || (kind === 'weak_sentence' ? '弱點優先複習' : `廠區實用句 · ${lesson.scenario || '現場溝通'}`),
    groupTitle: lesson.scenario || '廠區實戰句',
    sceneIndex: 0,
    totalScenes: 1,
    english: en,
    chinese: normalizeSentenceText(lesson.chinese_translation || ''),
    kk: getSentenceKKPhonetic(en),
    phonetic: getMandarinPhoneticFromSentence(en, lesson.phonetic_taiwan || lesson.mandarin_phonetic),
    narrationZh: lesson.memory_trick || undefined,
    lessonId: lesson.id,
  };
}

function getGroupLastPlayedAt(
  group: PodcastQueueItem[],
  lastPlayed: Record<string, number>
): number {
  let latest = 0;
  for (const item of group) {
    const byId = lastPlayed[item.id] || 0;
    const byStory = item.storyId ? lastPlayed[item.storyId] || 0 : 0;
    if (byId > latest) latest = byId;
    if (byStory > latest) latest = byStory;
  }
  return latest;
}

function sortByUnplayedFirst<T>(
  list: T[],
  getKey: (item: T) => string,
  lastPlayed: Record<string, number>,
  batchOffset: number,
  getPlayedAtOverride?: (item: T) => number
): T[] {
  if (list.length <= 1) return [...list];
  const indexed = list.map((item, idx) => ({
    item,
    idx,
    playedAt: getPlayedAtOverride ? getPlayedAtOverride(item) : lastPlayed[getKey(item)] || 0,
  }));
  indexed.sort((a, b) => {
    if (a.playedAt !== b.playedAt) return a.playedAt - b.playedAt;
    // Deterministic batch rotation among equally-unplayed items so "換一批" gives fresh order
    const rotA = (a.idx + batchOffset * 3) % list.length;
    const rotB = (b.idx + batchOffset * 3) % list.length;
    return rotA - rotB;
  });
  return indexed.map((x) => x.item);
}

function collectAllCandidateStories(): DriveMiniStory[] {
  const merged = getMergedMiniStories();
  const seen = new Set<string>();
  const out: DriveMiniStory[] = [];
  for (const s of [...merged, ...BUILTIN_MINI_STORIES, ...AOI_SMT_FIELD_DIALOGUES]) {
    if (!s || !s.id || seen.has(s.id)) continue;
    if (!Array.isArray(s.scenes) || s.scenes.length < 2) continue;
    seen.add(s.id);
    out.push(s);
  }
  return out;
}

/**
 * 建構所有可用項目的索引字典（供斷點 queueIds 精準還原）
 */
export function buildAllPodcastCatalogMap(
  lessons: Lesson[],
  bookmarkedLessonIds: string[] = []
): Map<string, PodcastQueueItem> {
  const map = new Map<string, PodcastQueueItem>();

  for (const story of collectAllCandidateStories()) {
    for (const item of buildStoryScenes(story)) {
      map.set(item.id, item);
    }
  }
  for (const group of buildSerialDramaScenes()) {
    for (const item of group) {
      map.set(item.id, item);
    }
  }
  for (const item of buildChinglishQuizItems()) {
    map.set(item.id, item);
  }
  for (const item of buildAntiMtItems()) {
    map.set(item.id, item);
  }
  for (const lesson of lessons) {
    const fabItem = buildLessonItem(lesson, 'fab_sentence');
    map.set(fabItem.id, fabItem);
    const weakItem = buildLessonItem(lesson, 'weak_sentence');
    map.set(weakItem.id, weakItem);
  }

  // Also index silent weak points that might not directly map to a lessonId
  const silentWeak = Object.values(loadSilentWeakPoints()).filter((wp) => wp && wp.weight > 0);
  for (const wp of silentWeak) {
    const id = `pod-weak-custom:${wp.key}`;
    if (!map.has(id)) {
      const en = normalizeSentenceText(wp.sampleEn);
      const matchedLesson = lessons.find(
        (l) => l.id === wp.lessonId || normalizeSentenceText(l.english_sentence).toLowerCase() === en.toLowerCase()
      );
      map.set(id, {
        id,
        kind: 'weak_sentence',
        badge: '弱點自動偵測',
        groupTitle: '重聽 / 待複習弱點句',
        sceneIndex: 0,
        totalScenes: 1,
        english: en,
        chinese: matchedLesson?.chinese_translation || '請集中聆聽並跟讀本弱點句',
        kk: getSentenceKKPhonetic(en),
        phonetic: getMandarinPhoneticFromSentence(
          en,
          matchedLesson?.phonetic_taiwan || matchedLesson?.mandarin_phonetic
        ),
        lessonId: wp.lessonId || matchedLesson?.id,
      });
    }
  }

  // Bookmarked lessons as weak_sentence priority
  const bookmarkedSet = new Set(bookmarkedLessonIds);
  for (const lesson of lessons) {
    if (bookmarkedSet.has(lesson.id)) {
      const bmItem = buildLessonItem(lesson, 'weak_sentence', '收藏待複習');
      map.set(`pod-bm:${lesson.id}`, { ...bmItem, id: `pod-bm:${lesson.id}` });
    }
  }

  return map;
}

export interface BuildPodcastQueueOptions {
  lessons: Lesson[];
  bookmarkedLessonIds?: string[];
  batchOffset?: number;
  now?: number;
}

/**
 * 依據 3 大 Podcast 情境頻道組裝不重複佇列：
 * 1. commute_chill：70% 生活興趣故事 + 30% 廠區實用句 + 每 5 則穿插 1 題中式直譯抓錯快答
 * 2. pure_stories：純 4–6 句短劇與連續劇對話（零孤立單字）
 * 3. weak_fab_sprint：弱點句優先 + AOI/SMT 實戰對話 + 防機翻誤譯卡
 */
export function buildPodcastQueue(
  channel: PodcastChannelId,
  options: BuildPodcastQueueOptions
): PodcastQueueItem[] {
  const { lessons, bookmarkedLessonIds = [], batchOffset = getNextBatchCursor(false), now = Date.now() } = options;
  const lastPlayed = loadLastPlayedMap();
  const mastered = loadMasteredMap(now);
  const isAllowed = (id: string) => !(mastered[id] && mastered[id] > now);

  const allStories = collectAllCandidateStories();
  const serialDramaGroups = buildSerialDramaScenes();

  if (channel === 'pure_stories') {
    // 100% 4-6 line short dramas & episodic serial dialogues (ZERO isolated vocab)
    const dramaGroups: PodcastQueueItem[][] = [
      ...allStories
        .filter((s) => s.scenes.length >= 3)
        .map((s) => buildStoryScenes(s).filter((item) => isAllowed(item.id)))
        .filter((g) => g.length >= 2),
      ...serialDramaGroups
        .map((g) => g.filter((item) => isAllowed(item.id)))
        .filter((g) => g.length >= 2),
    ];

    const sortedGroups = sortByUnplayedFirst(
      dramaGroups,
      (g) => g[0]?.storyId || g[0]?.id || '',
      lastPlayed,
      batchOffset,
      (g) => getGroupLastPlayedAt(g, lastPlayed)
    );

    const queue: PodcastQueueItem[] = [];
    const seenIds = new Set<string>();
    for (const group of sortedGroups) {
      if (queue.length >= 28) break;
      for (const scene of group) {
        if (!seenIds.has(scene.id)) {
          seenIds.add(scene.id);
          queue.push(scene);
        }
      }
    }
    return queue;
  }

  if (channel === 'weak_fab_sprint') {
    const queue: PodcastQueueItem[] = [];
    const seenEn = new Set<string>();
    const pushUnique = (item: PodcastQueueItem) => {
      if (!isAllowed(item.id)) return;
      const key = item.english.toLowerCase();
      if (seenEn.has(key)) return;
      seenEn.add(key);
      queue.push(item);
    };

    // 1. Weak sentences from silentWeakPointTracker + weakSentenceTracker + bookmarks
    const weakCandidates: PodcastQueueItem[] = [];
    const silentWeak = Object.values(loadSilentWeakPoints())
      .filter((wp) => wp && wp.weight > 0)
      .sort((a, b) => b.weight - a.weight);
    for (const wp of silentWeak) {
      const en = normalizeSentenceText(wp.sampleEn);
      const matched = lessons.find(
        (l) => l.id === wp.lessonId || normalizeSentenceText(l.english_sentence).toLowerCase() === en.toLowerCase()
      );
      if (matched) {
        weakCandidates.push(buildLessonItem(matched, 'weak_sentence', '弱點優先複習'));
      } else if (en) {
        weakCandidates.push({
          id: `pod-weak-custom:${wp.key}`,
          kind: 'weak_sentence',
          badge: '弱點優先複習',
          groupTitle: '重聽 / 答錯弱點句',
          sceneIndex: 0,
          totalScenes: 1,
          english: en,
          chinese: '重聽或待加強句，請跟著節奏朗讀',
          kk: getSentenceKKPhonetic(en),
          phonetic: getMandarinPhoneticFromSentence(en),
        });
      }
    }

    const weakRecordMap = loadWeakSentenceMap();
    for (const rec of Object.values(weakRecordMap)) {
      if (rec.weakCount >= 1) {
        const matched = lessons.find((l) => l.id === rec.lessonId);
        if (matched) {
          weakCandidates.push(buildLessonItem(matched, 'weak_sentence', '高頻弱點加強'));
        }
      }
    }

    const bmSet = new Set(bookmarkedLessonIds);
    for (const lesson of lessons) {
      if (bmSet.has(lesson.id)) {
        weakCandidates.push({
          ...buildLessonItem(lesson, 'weak_sentence', '收藏待複習'),
          id: `pod-bm:${lesson.id}`,
        });
      }
    }

    const sortedWeak = sortByUnplayedFirst(weakCandidates, (i) => i.id, lastPlayed, batchOffset);
    sortedWeak.slice(0, 8).forEach(pushUnique);

    // 2. AOI/SMT practical dialogues
    const fabStories = allStories.filter(
      (s) =>
        s.domain === 'fab' ||
        s.theme === 'cleanroom' ||
        AOI_SMT_FIELD_DIALOGUES.some((d) => d.id === s.id)
    );
    const sortedFabStories = sortByUnplayedFirst(fabStories, (s) => s.id, lastPlayed, batchOffset);
    for (const story of sortedFabStories.slice(0, 3)) {
      for (const scene of buildStoryScenes(story)) {
        pushUnique(scene);
      }
    }

    // 3. Anti-machine-translation cards (防機翻誤譯卡)
    const antiMtSorted = sortByUnplayedFirst(buildAntiMtItems(), (i) => i.id, lastPlayed, batchOffset);
    antiMtSorted.slice(0, 6).forEach(pushUnique);

    // 4. Fill remaining with practical fab lessons up to 24 items
    const fabLessons = lessons.filter(
      (l) =>
        inferContentDomain({ category: l.category, scenario: l.scenario, text: l.english_sentence }) === 'fab'
    );
    const sortedFabLessons = sortByUnplayedFirst(
      fabLessons.map((l) => buildLessonItem(l, 'fab_sentence')),
      (i) => i.id,
      lastPlayed,
      batchOffset
    );
    for (const item of sortedFabLessons) {
      if (queue.length >= 24) break;
      pushUnique(item);
    }

    return queue;
  }

  // Default: 'commute_chill'
  // 70% life/hobby mini-stories + 30% practical fab sentences + every 5 items insert 1 Chinglish-trap quick Q&A
  const lifeHobbyStories = allStories.filter((s) => {
    const dom = inferContentDomain({ domain: s.domain, theme: s.theme, title: s.title });
    return dom === 'life' || dom === 'hobby';
  });

  const lifeGroups: PodcastQueueItem[][] = [
    ...lifeHobbyStories
      .map((s) => buildStoryScenes(s).filter((i) => isAllowed(i.id)))
      .filter((g) => g.length >= 2),
    ...serialDramaGroups
      .filter((g) => {
        const badge = g[0]?.badge || '';
        return !/AOI|廠區|無塵/i.test(badge);
      })
      .map((g) => g.filter((i) => isAllowed(i.id)))
      .filter((g) => g.length >= 2),
  ];

  const sortedLifeGroups = sortByUnplayedFirst(
    lifeGroups,
    (g) => g[0]?.storyId || g[0]?.id || '',
    lastPlayed,
    batchOffset,
    (g) => getGroupLastPlayedAt(g, lastPlayed)
  );

  // Gather ~14 life/hobby story scenes (70% of 20 core items)
  const lifeScenes: PodcastQueueItem[] = [];
  const seenEn = new Set<string>();
  for (const group of sortedLifeGroups) {
    if (lifeScenes.length >= 14) break;
    for (const sc of group) {
      const k = sc.english.toLowerCase();
      if (!seenEn.has(k)) {
        seenEn.add(k);
        lifeScenes.push(sc);
      }
    }
  }

  // Gather ~6 practical fab sentences (30% of 20 core items)
  const fabPool = lessons
    .filter(
      (l) =>
        inferContentDomain({ category: l.category, scenario: l.scenario, text: l.english_sentence }) === 'fab'
    )
    .map((l) => buildLessonItem(l, 'fab_sentence'))
    .filter((i) => isAllowed(i.id));

  const sortedFab = sortByUnplayedFirst(fabPool, (i) => i.id, lastPlayed, batchOffset);
  const fabSelected: PodcastQueueItem[] = [];
  for (const item of sortedFab) {
    if (fabSelected.length >= 6) break;
    const k = item.english.toLowerCase();
    if (!seenEn.has(k)) {
      seenEn.add(k);
      fabSelected.push(item);
    }
  }

  // Interleave ~70% life/hobby stories (chunks of 3-4 scenes) and ~30% fab sentences (1-2 items)
  const coreQueue: PodcastQueueItem[] = [];
  let lIdx = 0;
  let fIdx = 0;
  while (lIdx < lifeScenes.length || fIdx < fabSelected.length) {
    for (let k = 0; k < 3 && lIdx < lifeScenes.length; k++) {
      coreQueue.push(lifeScenes[lIdx++]);
    }
    if (fIdx < fabSelected.length) {
      coreQueue.push(fabSelected[fIdx++]);
    }
    if (lIdx >= lifeScenes.length && fIdx < fabSelected.length) {
      coreQueue.push(fabSelected[fIdx++]);
    }
  }

  // Insert 1 Chinglish-trap quick Q&A every 5 items
  const quizzes = sortByUnplayedFirst(
    buildChinglishQuizItems().filter((i) => isAllowed(i.id)),
    (i) => i.id,
    lastPlayed,
    batchOffset
  );
  let qIdx = 0;
  const finalQueue: PodcastQueueItem[] = [];
  for (let i = 0; i < coreQueue.length; i++) {
    finalQueue.push(coreQueue[i]);
    if ((i + 1) % 5 === 0 && qIdx < quizzes.length) {
      finalQueue.push(quizzes[qIdx++]);
    }
  }

  return finalQueue;
}

/**
 * 嘗試以儲存的 queueIds 還原上次完整佇列（保留完全一致的順序與斷點位置）
 */
export function restorePodcastQueueFromCheckpoint(
  checkpoint: PodcastCheckpoint | null,
  lessons: Lesson[],
  bookmarkedLessonIds: string[] = [],
  now = Date.now()
): { queue: PodcastQueueItem[]; currentIndex: number } | null {
  if (!checkpoint || checkpoint.queueIds.length === 0) return null;
  const catalog = buildAllPodcastCatalogMap(lessons, bookmarkedLessonIds);
  const mastered = loadMasteredMap(now);
  const restored: PodcastQueueItem[] = [];
  for (const id of checkpoint.queueIds) {
    if (mastered[id] && mastered[id] > now) continue;
    const item = catalog.get(id);
    if (item) restored.push(item);
  }
  if (restored.length === 0) return null;
  const clampedIndex = Math.max(0, Math.min(checkpoint.currentIndex, restored.length - 1));
  return { queue: restored, currentIndex: clampedIndex };
}

/**
 * 依剩餘句數、字數、語速、聽力節奏與循環模式估算剩餘播放分鐘數
 */
export function estimateRemainingMinutes(
  queue: PodcastQueueItem[],
  currentIndex: number,
  speechRate: number,
  rhythmMode: ListeningRhythmMode,
  loopMode: SentenceLoopMode
): number {
  if (!queue.length) return 0;
  const safeRate = Math.max(0.55, Math.min(1.2, speechRate || 0.75));
  const start = Math.max(0, Math.min(currentIndex, queue.length - 1));
  let totalSeconds = 0;

  for (let i = start; i < queue.length; i++) {
    const item = queue[i];
    const words = Math.max(2, item.english.split(/\s+/).filter(Boolean).length);
    const zhChars = Math.max(4, item.chinese.length);
    // ~2.3 words/sec at 1.0x for clear speech; ~3.8 zh chars/sec at 1.0x
    const enSec = (words / 2.3) / safeRate;
    const zhSec = (zhChars / 3.8) / Math.min(safeRate + 0.15, 0.9);

    if (item.kind === 'chinglish_quiz') {
      totalSeconds += enSec * 1.5 + zhSec * 1.6 + 4.0;
      continue;
    }

    let perPassSec = 0;
    if (rhythmMode === 'echo') {
      // EN + 1.5s mental echo + 3s speak-out + ZH + EN wrap-up
      perPassSec = enSec * 2 + zhSec + 5.2;
    } else if (rhythmMode === 'blind_guess') {
      // EN x2 + 3s guess + ZH
      perPassSec = enSec * 2 + zhSec + 3.8;
    } else {
      // smooth: EN + ZH + 0.6s breathing pause
      perPassSec = enSec + zhSec + 0.8;
    }

    if (loopMode === 'repeat3') {
      totalSeconds += perPassSec + enSec * 2 + 1.2;
    } else if (loopMode === 'ramp') {
      // 0.65x + 0.75x + 0.90x + ZH
      const rampEn =
        (words / 2.3) / 0.65 + (words / 2.3) / 0.75 + (words / 2.3) / 0.9;
      totalSeconds += rampEn + zhSec + 1.6;
    } else {
      totalSeconds += perPassSec;
    }
  }

  return Math.max(1, Math.ceil(totalSeconds / 60));
}

/**
 * 同步鎖屏 / 藍牙方向盤 Media Session API（安全降級、不報錯）
 */
export function syncDriveMediaSession(params: {
  title: string;
  artist: string;
  album: string;
  isPlaying: boolean;
}): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    const ms = navigator.mediaSession;
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: params.title || 'FSE 駕車隨身聽',
        artist: params.artist || '英中雙語慢速聽學',
        album: params.album || 'FSE Studio Podcast',
      });
    }
    ms.playbackState = params.isPlaying ? 'playing' : 'paused';
  } catch {
    // Silent fallback when browser restricts MediaSession
  }
}

export function bindDriveMediaSessionHandlers(handlers: {
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
}): () => void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return () => {};
  }
  const ms = navigator.mediaSession;
  const safeSet = (action: MediaSessionAction, fn: (() => void) | null) => {
    try {
      ms.setActionHandler(action, fn);
    } catch {
      // Unsupported MediaSessionAction on some browsers
    }
  };
  safeSet('play', handlers.onPlay);
  safeSet('pause', handlers.onPause);
  safeSet('previoustrack', handlers.onPrev);
  safeSet('nexttrack', handlers.onNext);

  return () => {
    safeSet('play', null);
    safeSet('pause', null);
    safeSet('previoustrack', null);
    safeSet('nexttrack', null);
  };
}
