/**
 * 全知識庫有聲學習電台引擎 (SSOT Knowledge-Base Audio Radio Engine)
 * 單一資料來源整合：
 * 1. 📻 綜合電台（2 句今日特訓 → 3 個知識庫單字 → 1 篇雙語迷你故事 → 1 段 AOI 短講 → 2 題副駕快問快答）
 * 2. 📅 今日精選（每日同步中樞 10 句＋通勤課表）
 * 3. 🎧 故事館（30 篇＋AI 每日新故事）
 * 4. 📚 單字講堂（直連 FAB_VOCAB ＋ autoVocab ＋ importedVocab ＋ 一字雙世界）
 * 5. 📖 AOI 有聲課（直連 AOI_PDF_CHAPTERS / LECTURE_ITEMS / PROCESS_STATE_STEPS ＋ PRESET_ARTICLES）
 * 6. ⭐ 收藏與筆記（直連收藏金句 ＋ 高優先弱點搶救 ＋ 個人交接筆記 ＋ HUD 標記待複習）
 */

import { Article, ContentDomain, DriveMiniStory, Lesson, VocabItem } from '../types';
import {
  AOI_PDF_CHAPTERS,
  AOI_PDF_LECTURE_ITEMS,
  AOI_PROCESS_STATE_STEPS,
} from '../data/aoiPdfLectureData';
import { PRESET_ARTICLES } from '../data/presetArticles';
import { getDualWorldWordUsage } from './bilingualBridgeEngine';
import { WordVariationEntry, getWordVariations } from '../data/wordVariations';
import { getStressedSyllableParts, SyllableSegment } from './syllableStress';
import { getWordKKPhonetic } from './wordDictionary';
import { getExampleTranslation } from './exampleSentenceTranslator';
import { getMandarinPhoneticFromSentence } from './lessonSentenceHelper';
import { SrsCardState, getHighPriorityLessonIds } from './srsScheduler';
import {
  AOI_SMT_FIELD_DIALOGUES,
  CHINGLISH_QUIZ_BANK,
  ChinglishQuizItem,
  inferContentDomain,
} from '../data/fieldUpgradesData';
import { loadCustomFieldCards } from './customFieldCards';

export type DriveAudioChannelId =
  | 'radio'
  | 'daily'
  | 'stories'
  | 'vocab'
  | 'aoi'
  | 'bookmarks';

export type DriveVocabFilterId = 'daily-core' | 'all' | 'imported' | 'equipment';

export interface DriveChannelMeta {
  id: DriveAudioChannelId;
  icon: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const DRIVE_AUDIO_CHANNELS: DriveChannelMeta[] = [
  {
    id: 'radio',
    icon: 'radio',
    label: '綜合電台',
    shortLabel: '綜合電台',
    description: '2 句今日特訓 → 3 單字 → 1 故事 → 1 AOI 短講 → 2 快問快答',
  },
  {
    id: 'daily',
    icon: 'daily',
    label: '今日精選',
    shortLabel: '今日精選',
    description: '每日同步中樞今日新句＋到期複習與 10/20 分鐘通勤課表',
  },
  {
    id: 'stories',
    icon: 'stories',
    label: '故事館',
    shortLabel: '故事館',
    description: '30+ 篇雙語迷你故事、換主角、4 關鍵詞複述與睡前模式',
  },
  {
    id: 'vocab',
    icon: 'vocab',
    label: '單字講堂',
    shortLabel: '單字講堂',
    description: '直連單字庫與導入單字：0.85x 發音 → 跟讀 → 廠區＋生活用法',
  },
  {
    id: 'aoi',
    icon: 'aoi',
    label: 'AOI 有聲課',
    shortLabel: 'AOI 有聲課',
    description: 'AOI 講義與 SOP 專題切分為 20–40 秒有聲短講與術語跟讀',
  },
  {
    id: 'bookmarks',
    icon: 'bookmarks',
    label: '收藏與筆記',
    shortLabel: '收藏筆記',
    description: '匯聚收藏金句、高頻錯題搶救、交接筆記與 HUD 標記待複習',
  },
];

/**
 * Format compound-word variation label accurately.
 * Strictly displays ONLY the core word that changes meaning:
 * Example: trackCleanWord="Stop Load", entryWord="Stop", meaningZh="站牌／停靠站"
 * -> "Stop = 站牌／停靠站" (never "Stop Load = 站牌／停靠站").
 */
export function formatWordVariationLabel(
  trackCleanWord: string,
  entryWord: string,
  meaningZh: string
): string {
  const cleanCore = String(entryWord || '').trim() || String(trackCleanWord || '').trim();
  const cleanMeaning = String(meaningZh || '').trim();
  if (!cleanMeaning) return cleanCore;
  return `${cleanCore} = ${cleanMeaning}`;
}

export interface DriveLaunchRequest {
  channel: DriveAudioChannelId;
  autoPlay?: boolean;
  vocabFilter?: DriveVocabFilterId;
  vocabSearch?: string;
  aoiChapterId?: string;
  openHud?: boolean;
  timestamp: number;
}

export const DRIVE_LAUNCH_EVENT = 'fse-drive-launch-channel';
const DRIVE_PENDING_LAUNCH_KEY = 'fse_drive_pending_launch_v1';
const DRIVE_MARKED_KB_STORAGE_KEY = 'fse_drive_marked_kb_items_v1';
const LESSON_NOTES_STORAGE_KEY = 'fab_fse_lesson_notes';
const VOCAB_NOTES_STORAGE_KEY = 'fab_fse_vocab_notes';

export function savePendingDriveLaunch(req: DriveLaunchRequest): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DRIVE_PENDING_LAUNCH_KEY, JSON.stringify(req));
    window.dispatchEvent(new CustomEvent(DRIVE_LAUNCH_EVENT, { detail: req }));
  } catch {
    // ignore storage errors
  }
}

export function consumePendingDriveLaunch(): DriveLaunchRequest | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DRIVE_PENDING_LAUNCH_KEY);
    if (!raw) return null;
    localStorage.removeItem(DRIVE_PENDING_LAUNCH_KEY);
    const parsed = JSON.parse(raw) as DriveLaunchRequest;
    if (!parsed || typeof parsed !== 'object' || !parsed.channel) return null;
    // Ignore stale requests older than 30 seconds
    if (Date.now() - Number(parsed.timestamp || 0) > 30000) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface DriveVocabAudioTrack {
  id: string;
  word: string;
  cleanWord: string;
  stressedParts: SyllableSegment[] | null;
  kkPhonetic: string;
  taiwanSound: string;
  translation: string;
  partOfSpeech: string;
  category: string;
  domain: ContentDomain;
  isImported: boolean;
  isDailyCore: boolean;
  fabExample: {
    en: string;
    zh: string;
    contextTag: string;
  };
  lifeExample: {
    en: string;
    zh: string;
    contextTag: string;
  } | null;
  /** 一字多用變身（同字 3 句不同位置／詞性對照） */
  wordVariations: WordVariationEntry | null;
  memoryTip: string;
}

export interface DriveAoiAudioKeyTerm {
  en: string;
  spokenEn: string;
  zh: string;
  kk?: string;
}

export interface DriveAoiAudioChapter {
  id: string;
  sourceId: string;
  aliases: string[];
  sourceKind: 'aoi-lecture' | 'aoi-sop-article';
  sourceBadge: string;
  chapterTitle: string;
  subtitle: string;
  zhNarration: string;
  keyTerms: DriveAoiAudioKeyTerm[];
  exampleEn: string;
  exampleZh: string;
  durationSec: number;
}

export interface DriveMarkedKbItem {
  id: string;
  kind: 'bookmark-vocab' | 'bookmark-aoi';
  title: string;
  english: string;
  chinese: string;
  badge: string;
  sourceRefId: string;
  markedAt: number;
}

export interface DriveSavedReviewTrack {
  id: string;
  kind:
    | 'bookmark-lesson'
    | 'mistake-rescue'
    | 'handover-note'
    | 'bookmark-vocab'
    | 'bookmark-aoi';
  badge: string;
  title: string;
  english: string;
  chinese: string;
  noteZh?: string;
  lessonId?: string;
  sourceRefId?: string;
}

export type RadioSegmentKind =
  | 'daily-sentence'
  | 'vocab-spot'
  | 'mini-story'
  | 'aoi-brief'
  | 'copilot-quiz'
  | 'chinglish-quiz';

export interface RadioBroadcastSegment {
  id: string;
  blockIndex: number;
  kind: RadioSegmentKind;
  segmentBadge: string;
  hostIntroZh?: string;
  playTransitionCue: boolean;
  lesson?: Lesson;
  vocabTrack?: DriveVocabAudioTrack;
  miniStory?: DriveMiniStory;
  aoiChapter?: DriveAoiAudioChapter;
  quizPromptZh?: string;
  quizAnswerEn?: string;
  quizScenario?: string;
  chinglishQuiz?: ChinglishQuizItem;
}

function cleanDisplayWord(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\s*[\(（][^\)）]*[\)）]/g, '')
    .trim();
}

function cleanDisplayZh(raw: unknown): string {
  return String(raw ?? '').replace(/\s+/g, ' ').trim();
}

function safeReadJsonRecord(key: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const val = String(v ?? '').trim();
      if (val) out[String(k)] = val;
    }
    return out;
  } catch {
    return {};
  }
}

export function loadDriveMarkedKbItems(): DriveMarkedKbItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(DRIVE_MARKED_KB_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DriveMarkedKbItem =>
        Boolean(item && typeof item === 'object' && item.id && item.english)
    );
  } catch {
    return [];
  }
}

export function isDriveMarkedKbItem(id: string): boolean {
  return loadDriveMarkedKbItems().some((item) => item.id === id);
}

export function toggleDriveMarkedKbItem(
  item: Omit<DriveMarkedKbItem, 'markedAt'>
): { marked: boolean; items: DriveMarkedKbItem[] } {
  const current = loadDriveMarkedKbItems();
  const exists = current.some((x) => x.id === item.id);
  const next = exists
    ? current.filter((x) => x.id !== item.id)
    : [{ ...item, markedAt: Date.now() }, ...current].slice(0, 80);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DRIVE_MARKED_KB_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return { marked: !exists, items: next };
}

/**
 * 4. 📚 單字講堂 SSOT 音軌建立器
 * 直連知識庫單字庫（FAB_VOCAB + autoVocab + importedVocab），並自動串接「一字雙世界」廠區＋生活例句
 */
export function buildDriveVocabTracks(params: {
  allVocab: VocabItem[];
  importedVocab?: VocabItem[];
  dailyCoreWords?: string[];
  filter?: DriveVocabFilterId;
  searchTerm?: string;
}): DriveVocabAudioTrack[] {
  const {
    allVocab = [],
    importedVocab = [],
    dailyCoreWords = [],
    filter = 'all',
    searchTerm = '',
  } = params;

  const importedIdSet = new Set(
    importedVocab.map((v) => String(v?.id ?? '')).filter(Boolean)
  );
  const importedWordSet = new Set(
    importedVocab.map((v) => cleanDisplayWord(v?.word).toLowerCase()).filter(Boolean)
  );
  const dailyCoreSet = new Set(
    dailyCoreWords.map((w) => cleanDisplayWord(w).toLowerCase()).filter(Boolean)
  );

  const normalized: DriveVocabAudioTrack[] = [];
  const seenKey = new Set<string>();

  const customDriveVocab: VocabItem[] = loadCustomFieldCards()
    .filter((c) => c.includeInDrive)
    .map((c) => ({
      id: c.id,
      word: c.en,
      partOfSpeech: 'phrase',
      translation: c.zh,
      taiwanPhonetic: getMandarinPhoneticFromSentence(c.en),
      memoryTrick: `我的現場生字（${c.domain === 'fab' ? '廠區實戰' : c.domain === 'hobby' ? '興趣生活' : '日常對話'}）：${c.zh}`,
      exampleSentence: c.exampleEn,
      exampleTranslation: c.zh,
      exampleSentenceZh: c.zh,
      cleanroomContext: c.domain === 'fab' ? '我的現場生字' : c.domain === 'hobby' ? '興趣休閒' : '生活日常',
      category: 'imported' as const,
      isImported: true,
      domain: c.domain,
    }));

  for (const rawItem of [...customDriveVocab, ...importedVocab, ...allVocab]) {
    if (!rawItem) continue;
    const rawWord = String(rawItem.word ?? '').trim();
    const cleanWord = cleanDisplayWord(rawWord);
    if (!cleanWord) continue;
    const dedupKey = cleanWord.toLowerCase();
    if (seenKey.has(dedupKey)) continue;
    seenKey.add(dedupKey);

    const domain = inferContentDomain({
      domain: rawItem.domain,
      category: rawItem.category,
      scenario: rawItem.cleanroomContext,
      title: rawWord,
      text: `${rawItem.translation || ''} ${rawItem.exampleSentence || ''}`,
    });

    const translation =
      cleanDisplayZh(rawItem.translation) ||
      (domain === 'hobby' ? '興趣實用語彙' : domain === 'life' ? '日常實用語彙' : '廠區關鍵詞');
    const isDecomposerSaved =
      String(rawItem.id ?? '').startsWith('decomposer-vocab-') ||
      String(rawItem.id ?? '').startsWith('custom-field-');
    const isImported = Boolean(
      rawItem.isImported ||
        rawItem.category === 'imported' ||
        isDecomposerSaved ||
        importedIdSet.has(String(rawItem.id ?? '')) ||
        importedWordSet.has(dedupKey)
    );
    const isDailyCore =
      isDecomposerSaved ||
      dailyCoreSet.has(dedupKey) ||
      Array.from(dailyCoreSet).some(
        (core) => core.length >= 3 && (dedupKey.includes(core) || core.includes(dedupKey))
      );

    const dualWorld = getDualWorldWordUsage(cleanWord);
    const wordVariations = getWordVariations(cleanWord);
    const rawExampleEn = String(rawItem.exampleSentence ?? '').trim();
    const rawExampleZh = cleanDisplayZh(
      rawItem.exampleSentenceZh || rawItem.exampleTranslation || ''
    );
    const isNonFab = domain === 'hobby' || domain === 'life';
    const fallbackFabEn =
      (isDecomposerSaved && rawExampleEn) ||
      (isNonFab ? rawExampleEn || dualWorld?.life.en : dualWorld?.fab.en || rawExampleEn) ||
      wordVariations?.variations[0]?.en ||
      (isNonFab
        ? `Let's check the ${cleanWord.toLowerCase()}.`
        : `Check the ${cleanWord.toLowerCase()} now.`);
    const fallbackFabZh =
      (isDecomposerSaved && (rawExampleZh || translation)) ||
      (isNonFab ? rawExampleZh || dualWorld?.life.zh : dualWorld?.fab.zh || rawExampleZh) ||
      (rawExampleEn ? getExampleTranslation(rawExampleEn, translation) : '') ||
      wordVariations?.variations[0]?.zh ||
      (isNonFab ? `我們來看一下「${translation}」。` : `請確認「${translation}」狀態。`);

    const lifeExample =
      dualWorld && !isNonFab
        ? {
            en: String(dualWorld.life.en ?? ''),
            zh: String(dualWorld.life.zh ?? ''),
            contextTag: '生活日常',
          }
        : null;

    const kkPhonetic =
      String(rawItem.kkPhonetic ?? '').trim() || getWordKKPhonetic(cleanWord) || '';
    const rawPhoneticCandidate = String(
      rawItem.taiwanPhonetic ||
        rawItem.mandarinPhonetic ||
        (rawItem as unknown as Record<string, unknown>).phoneticTaiwan ||
        (rawItem as unknown as Record<string, unknown>).phonetic ||
        ''
    ).trim();
    const taiwanSound =
      rawPhoneticCandidate || getMandarinPhoneticFromSentence(cleanWord);
    const customMemoryTrick = cleanDisplayZh(rawItem.memoryTrick || '');
    const customContextTag = cleanDisplayZh(rawItem.cleanroomContext || '');
    const primaryContextTag =
      isDecomposerSaved && customContextTag
        ? customContextTag
        : domain === 'hobby'
        ? '興趣生活'
        : domain === 'life'
        ? '日常情境'
        : '廠區實戰';

    normalized.push({
      id: String(rawItem.id ?? `vocab-${dedupKey}`),
      word: rawWord,
      cleanWord,
      stressedParts: getStressedSyllableParts(cleanWord, undefined, kkPhonetic),
      kkPhonetic,
      taiwanSound,
      translation,
      partOfSpeech: String(rawItem.partOfSpeech ?? 'n.').trim() || 'n.',
      category: String(rawItem.category ?? 'equipment').trim() || 'equipment',
      domain,
      isImported,
      isDailyCore,
      fabExample: {
        en: fallbackFabEn,
        zh: fallbackFabZh,
        contextTag: primaryContextTag,
      },
      lifeExample,
      wordVariations,
      memoryTip:
        isDecomposerSaved && customMemoryTrick
          ? customMemoryTrick
          : wordVariations?.summaryZh
          ? `一字變身（${wordVariations.summaryZh}）：換位置就變意思，一次連聽 3 句最深刻！`
          : !isNonFab && dualWorld?.zhCore
          ? `核心畫面「${dualWorld.zhCore}」：廠區與生活同一套語感，開口唸出重音就記住！`
          : customMemoryTrick || `把「${cleanWord}」跟畫面「${translation}」綁在一起，唸出重音就記住！`,
    });
  }

  let filtered = normalized;
  if (filter === 'daily-core') {
    const cores = normalized.filter((t) => t.isDailyCore);
    // 若當日核心詞不足，優先補入帶有一字多用變身／一字雙世界的高頻字
    if (cores.length >= 6) {
      filtered = cores;
    } else {
      const variationExtras = normalized.filter(
        (t) => !t.isDailyCore && (Boolean(t.wordVariations) || Boolean(t.lifeExample))
      );
      variationExtras.sort((a, b) => {
        if (Boolean(a.wordVariations) !== Boolean(b.wordVariations)) {
          return a.wordVariations ? -1 : 1;
        }
        return 0;
      });
      filtered = [...cores, ...variationExtras.slice(0, Math.max(10, 14 - cores.length))];
    }
  } else if (filter === 'imported') {
    filtered = normalized.filter((t) => t.isImported);
  } else if (filter === 'equipment') {
    filtered = normalized.filter(
      (t) => t.category === 'equipment' || t.category === 'process'
    );
  }

  const q = String(searchTerm ?? '').trim().toLowerCase();
  if (q) {
    const matched = filtered.filter(
      (t) =>
        t.cleanWord.toLowerCase().includes(q) ||
        t.translation.toLowerCase().includes(q) ||
        t.fabExample.en.toLowerCase().includes(q) ||
        Boolean(
          t.wordVariations &&
            (String(t.wordVariations.summaryZh ?? '').toLowerCase().includes(q) ||
              t.wordVariations.variations.some(
                (v) =>
                  String(v.en ?? '').toLowerCase().includes(q) ||
                  String(v.zh ?? '').toLowerCase().includes(q) ||
                  String(v.meaningZh ?? '').toLowerCase().includes(q)
              ))
        )
    );
    if (matched.length > 0) {
      filtered = matched;
    }
  }

  // 使用者剛從「拆句器」存入單字講堂的詞條最優先，其後依今日核心詞、一字多用變身與一字雙世界排序
  return filtered.sort((a, b) => {
    const aUserSaved = a.id.startsWith('decomposer-vocab-');
    const bUserSaved = b.id.startsWith('decomposer-vocab-');
    if (aUserSaved !== bUserSaved) return aUserSaved ? -1 : 1;
    if (a.isDailyCore !== b.isDailyCore) return a.isDailyCore ? -1 : 1;
    if (Boolean(a.wordVariations) !== Boolean(b.wordVariations)) return a.wordVariations ? -1 : 1;
    if (Boolean(a.lifeExample) !== Boolean(b.lifeExample)) return a.lifeExample ? -1 : 1;
    return 0;
  });
}

/**
 * 5. 📖 AOI 有聲課 SSOT 短講章節建立器
 * 將「AOI 講義 4 大章節＋五態流程」與「SOP 實戰專題文章」自動切分為 20–40 秒有聲微章節
 */
export function buildDriveAoiAudioChapters(autoArticles?: Article[]): DriveAoiAudioChapter[] {
  const chapters: DriveAoiAudioChapter[] = [];

  // 0. 新增實戰對話單元：AOI 光學排錯 & SMT/DIP 選擇性焊錫與氣管檢修（3-6字/句，支援整篇連播與逐句點播）
  for (const dlg of AOI_SMT_FIELD_DIALOGUES) {
    chapters.push({
      id: `aoi-field-${dlg.id}`,
      sourceId: dlg.id,
      aliases: [dlg.id, dlg.title, ...(dlg.keywordsZh || [])],
      sourceKind: 'aoi-lecture',
      sourceBadge: '實戰雙人對話',
      chapterTitle: dlg.title,
      subtitle: dlg.summaryZh,
      zhNarration: dlg.storyOpeningZh || dlg.summaryZh,
      keyTerms: dlg.scenes.map((sc) => ({
        en: sc.english,
        spokenEn: sc.english,
        zh: `${sc.speakerLabel ? `${sc.speakerLabel}：` : ''}${sc.chinese}`,
        kk: sc.kk,
      })),
      exampleEn: dlg.scenes[0]?.english || 'Adjust the top lighting.',
      exampleZh: dlg.scenes[0]?.chinese || '調整一下頂部光源。',
      durationSec: 36,
    });
  }

  // A. AOI 講義 4 大核心章節（依章節 + 子群組切分為 20-40 秒精簡短講）
  for (const chMeta of AOI_PDF_CHAPTERS) {
    const chItems = AOI_PDF_LECTURE_ITEMS.filter((it) => it.chapterId === chMeta.id);

    // A-1. 章節總覽短講
    const previewTerms = chItems.slice(0, 3).map((it) => ({
      en: String(it.english ?? ''),
      spokenEn: String(it.spokenEnglish ?? it.english ?? ''),
      zh: String(it.chinese ?? ''),
      kk: String(it.kkPhonetic ?? ''),
    }));
    const firstItem = chItems[0];
    chapters.push({
      id: `aoi-ch-overview-${chMeta.id}`,
      sourceId: chMeta.id,
      aliases: [chMeta.id, `aoi-chapter-${chMeta.id}`],
      sourceKind: 'aoi-lecture',
      sourceBadge: `AOI ${chMeta.indexLabel}`,
      chapterTitle: `${chMeta.indexLabel}導讀：${chMeta.shortTitle}`,
      subtitle: String(chMeta.subtitle ?? ''),
      zhNarration: String(chMeta.overviewNarrationZh ?? chMeta.subtitle ?? ''),
      keyTerms: previewTerms,
      exampleEn: String(firstItem?.exampleSentence ?? 'Check the alarm log first.'),
      exampleZh: String(firstItem?.exampleTranslation ?? '先檢查警報紀錄。'),
      durationSec: 30,
    });

    // A-2. 第三章專屬：五階段製程狀態短講
    if (chMeta.id === 'secs-plc' && AOI_PROCESS_STATE_STEPS.length > 0) {
      chapters.push({
        id: 'aoi-ch-plc-5states',
        sourceId: 'secs-plc',
        aliases: ['plc-5states', ...AOI_PROCESS_STATE_STEPS.map((s) => s.id)],
        sourceKind: 'aoi-lecture',
        sourceBadge: 'AOI 五態流程',
        chapterTitle: '機台五階段製程狀態：No Wafer 到 End Process',
        subtitle: '一口氣聽懂進料、待機、開工掃描到製程結束的 5 個標準狀態',
        zhNarration:
          '機台跑貨一定依序走完五個狀態：從空載待命 No Wafer，進料未開工 No Process，就緒等派工 Wait Process，全速拍照檢測 Processing，最後進入 End Process 產出良率圖準備下料。',
        keyTerms: AOI_PROCESS_STATE_STEPS.map((s) => ({
          en: String(s.english ?? ''),
          spokenEn: String(s.english ?? ''),
          zh: String(s.chinese ?? ''),
          kk: String(s.kkPhonetic ?? ''),
        })),
        exampleEn: 'Wait for processing to reach end process.',
        exampleZh: '等待機台完成光學檢測並進入製程結束狀態。',
        durationSec: 38,
      });
    }

    // A-3. 按小群組切分成 3-4 項一組的 25-35 秒實務短講
    const groupMap = new Map<string, typeof chItems>();
    for (const item of chItems) {
      const grp = String(item.group ?? '核心術語');
      if (!groupMap.has(grp)) groupMap.set(grp, []);
      groupMap.get(grp)!.push(item);
    }

    let grpIdx = 0;
    for (const [groupName, items] of groupMap.entries()) {
      // 每 3 筆切一節，確保聽感控制在 25-40 秒不疲勞
      for (let offset = 0; offset < items.length; offset += 3) {
        const chunk = items.slice(offset, offset + 3);
        const lead = chunk[0];
        if (!lead) continue;
        grpIdx += 1;
        const partSuffix = items.length > 3 ? ` (${Math.floor(offset / 3) + 1})` : '';
        const narrationParts = chunk.map((it) => {
          const tip = String(it.fieldTip ?? '').trim();
          const base = `${String(it.chinese ?? '')}，英文叫做 ${String(it.english ?? '')}，${String(it.description ?? '')}`;
          return tip ? `${base}` : base;
        });

        chapters.push({
          id: `aoi-grp-${chMeta.id}-${grpIdx}`,
          sourceId: chMeta.id,
          aliases: [
            chMeta.id,
            ...chunk.map((c) => String(c.id ?? '')),
            ...chunk.map((c) => String(c.english ?? '').toLowerCase()),
          ],
          sourceKind: 'aoi-lecture',
          sourceBadge: `AOI ${chMeta.indexLabel}`,
          chapterTitle: `${groupName}${partSuffix}`,
          subtitle: chunk.map((c) => `${c.english} (${c.chinese})`).join(' · '),
          zhNarration: narrationParts.join('。') + '。',
          keyTerms: chunk.map((c) => ({
            en: String(c.english ?? ''),
            spokenEn: String(c.spokenEnglish ?? c.english ?? ''),
            zh: String(c.chinese ?? ''),
            kk: String(c.kkPhonetic ?? ''),
          })),
          exampleEn: String(lead.exampleSentence ?? lead.spokenEnglish ?? lead.english ?? ''),
          exampleZh: String(lead.exampleTranslation ?? lead.chinese ?? ''),
          durationSec: Math.min(40, Math.max(22, chunk.length * 10)),
        });
      }
    }
  }

  // B. SOP 與無塵室實戰專題文章（PRESET_ARTICLES + autoArticles）
  const mergedArticles: Article[] = [];
  const seenArtIds = new Set<string>();
  for (const art of [...PRESET_ARTICLES, ...(autoArticles || [])]) {
    if (!art || !art.id || seenArtIds.has(art.id)) continue;
    seenArtIds.add(art.id);
    mergedArticles.push(art);
  }

  for (const art of mergedArticles) {
    const sections = Array.isArray(art.contentSections) ? art.contentSections : [];
    if (sections.length === 0) continue;

    // 每 2 個段落組成一節 25-35 秒的 SOP 有聲短講
    for (let i = 0; i < sections.length; i += 2) {
      const pair = sections.slice(i, i + 2);
      const firstSec = pair[0];
      const partNo = Math.floor(i / 2) + 1;
      const totalParts = Math.ceil(sections.length / 2);
      const cleanTitle = String(art.title ?? 'SOP 實戰有聲課').replace(/^【[^】]+】\s*/, '');

      const zhNarration = pair
        .map((sec) => String(sec.chineseTranslation ?? '').trim())
        .filter(Boolean)
        .join(' 接著，');

      const keyTerms: DriveAoiAudioKeyTerm[] = pair
        .map((sec) => ({
          en: String(sec.englishText ?? '').trim(),
          spokenEn: String(sec.englishText ?? '').trim(),
          zh: String(sec.chineseTranslation ?? '').trim().slice(0, 36),
        }))
        .filter((t) => Boolean(t.en));

      chapters.push({
        id: `sop-${art.id}-p${partNo}`,
        sourceId: art.id,
        aliases: [art.id, ...pair.map((s) => String(s.id ?? ''))],
        sourceKind: 'aoi-sop-article',
        sourceBadge: `SOP · ${String(art.category ?? '實戰')}`,
        chapterTitle:
          totalParts > 1 ? `${cleanTitle}（第 ${partNo}/${totalParts} 段）` : cleanTitle,
        subtitle: String(art.summary ?? '').slice(0, 68),
        zhNarration: zhNarration || String(art.summary ?? ''),
        keyTerms,
        exampleEn: String(firstSec?.englishText ?? ''),
        exampleZh: String(firstSec?.chineseTranslation ?? ''),
        durationSec: Math.min(38, Math.max(20, pair.length * 14)),
      });
    }
  }

  return chapters;
}

/**
 * 根據 AOI 章節 ID、條目 ID 或文章 ID 找到對應有聲課索引
 */
export function findAoiChapterIndex(
  chapters: DriveAoiAudioChapter[],
  targetId?: string
): number {
  if (!targetId || chapters.length === 0) return 0;
  const q = String(targetId).trim().toLowerCase();
  const exactIdx = chapters.findIndex(
    (c) =>
      c.id.toLowerCase() === q ||
      c.sourceId.toLowerCase() === q ||
      c.aliases.some((a) => a.toLowerCase() === q)
  );
  if (exactIdx >= 0) return exactIdx;
  const partialIdx = chapters.findIndex(
    (c) =>
      c.chapterTitle.toLowerCase().includes(q) ||
      c.aliases.some((a) => a.toLowerCase().includes(q))
  );
  return partialIdx >= 0 ? partialIdx : 0;
}

/**
 * 6. ⭐ 收藏與筆記 SSOT 音軌建立器
 * 彙聚：★ 收藏金句 ＋ 高優先弱點錯題搶救 ＋ 個人交接筆記（句型／單字）＋ HUD 標記待複習單字與 AOI 章節
 */
export function buildDriveSavedReviewTracks(params: {
  bookmarkedLessons: Lesson[];
  allLessons: Lesson[];
  allVocab: VocabItem[];
  srsMap: Record<string, SrsCardState>;
}): DriveSavedReviewTrack[] {
  const { bookmarkedLessons = [], allLessons = [], allVocab = [], srsMap = {} } = params;
  const tracks: DriveSavedReviewTrack[] = [];
  const seenIds = new Set<string>();

  const lessonById = new Map(allLessons.map((l) => [String(l.id), l]));
  const vocabById = new Map(allVocab.map((v) => [String(v.id), v]));
  const lessonNotes = safeReadJsonRecord(LESSON_NOTES_STORAGE_KEY);
  const vocabNotes = safeReadJsonRecord(VOCAB_NOTES_STORAGE_KEY);

  // 0. 我的現場生字（勾選「加入駕車播放清單」者最優先排在前方）
  for (const card of loadCustomFieldCards()) {
    if (!card.includeInDrive) continue;
    if (seenIds.has(card.id)) continue;
    seenIds.add(card.id);
    tracks.push({
      id: card.id,
      kind: 'bookmark-vocab',
      badge:
        card.domain === 'fab'
          ? '我的現場生字 · 廠區'
          : card.domain === 'hobby'
          ? '我的現場生字 · 興趣'
          : '我的現場生字 · 生活',
      title: `${card.en} · ${card.zh}`,
      english: card.exampleEn || card.en,
      chinese: card.zh,
      sourceRefId: card.id,
    });
  }

  // 1. HUD 標記的單字與 AOI 有聲課待複習項目（最新優先）
  const hudMarkedItems = loadDriveMarkedKbItems();
  for (const item of hudMarkedItems) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    tracks.push({
      id: item.id,
      kind: item.kind,
      badge: item.badge || (item.kind === 'bookmark-vocab' ? 'HUD 標記單字' : 'HUD 標記 AOI'),
      title: String(item.title ?? ''),
      english: String(item.english ?? ''),
      chinese: String(item.chinese ?? ''),
      sourceRefId: item.sourceRefId,
    });
  }

  // 2. 個人收藏金句
  for (const lesson of bookmarkedLessons) {
    if (!lesson || !lesson.id) continue;
    const key = `saved-lesson-${lesson.id}`;
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    const note = lessonNotes[lesson.id];
    tracks.push({
      id: key,
      kind: 'bookmark-lesson',
      badge: note ? '收藏金句 · 含筆記' : '收藏金句',
      title: String(lesson.scenario ?? '個人收藏金句'),
      english: String(lesson.english_sentence ?? ''),
      chinese: String(lesson.chinese_translation ?? ''),
      noteZh: note,
      lessonId: lesson.id,
    });
  }

  // 3. 高優先弱點／錯題搶救清單（1/3/7 天間隔重複到期最優先）
  const highPriorityIds = getHighPriorityLessonIds(srsMap);
  for (const lessonId of highPriorityIds) {
    const key = `saved-lesson-${lessonId}`;
    if (seenIds.has(key)) continue;
    const lesson = lessonById.get(lessonId);
    if (!lesson) continue;
    seenIds.add(key);
    tracks.push({
      id: `rescue-${lesson.id}`,
      kind: 'mistake-rescue',
      badge: '弱點搶救待複習',
      title: String(lesson.scenario ?? '待複習弱點句'),
      english: String(lesson.english_sentence ?? ''),
      chinese: String(lesson.chinese_translation ?? ''),
      noteZh: lessonNotes[lesson.id],
      lessonId: lesson.id,
    });
  }

  // 4. 個人句型交接筆記（尚未出現在收藏或搶救清單中）
  for (const [lessonId, noteText] of Object.entries(lessonNotes)) {
    const key = `saved-lesson-${lessonId}`;
    if (seenIds.has(key)) continue;
    const lesson = lessonById.get(lessonId);
    if (!lesson) continue;
    seenIds.add(key);
    tracks.push({
      id: `note-lesson-${lessonId}`,
      kind: 'handover-note',
      badge: '交接筆記',
      title: String(lesson.scenario ?? '個人交接筆記'),
      english: String(lesson.english_sentence ?? ''),
      chinese: String(lesson.chinese_translation ?? ''),
      noteZh: noteText,
      lessonId: lesson.id,
    });
  }

  // 5. 個人單字筆記
  for (const [vocabId, noteText] of Object.entries(vocabNotes)) {
    const v = vocabById.get(vocabId);
    if (!v) continue;
    const id = `note-vocab-${vocabId}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const cleanWord = cleanDisplayWord(v.word);
    tracks.push({
      id,
      kind: 'handover-note',
      badge: '單字筆記',
      title: `${cleanWord} · ${cleanDisplayZh(v.translation)}`,
      english: String(v.exampleSentence ?? cleanWord),
      chinese: cleanDisplayZh(v.translation),
      noteZh: noteText,
      sourceRefId: vocabId,
    });
  }

  return tracks;
}

/**
 * 1. 📻 綜合電台自動編排課表建立器
 * 嚴格循環節奏：2 句今日特訓新句 → 3 個知識庫單字 → 1 篇雙語迷你故事 → 1 段 AOI/機台知識短講 → 2 題副駕快問快答
 */
export function buildMixedRadioProgram(params: {
  dailyLessons: Lesson[];
  allLessons: Lesson[];
  vocabTracks: DriveVocabAudioTrack[];
  miniStories: DriveMiniStory[];
  aoiChapters: DriveAoiAudioChapter[];
  blocks?: number;
}): RadioBroadcastSegment[] {
  const {
    dailyLessons = [],
    allLessons = [],
    vocabTracks = [],
    miniStories = [],
    aoiChapters = [],
    blocks = 3,
  } = params;

  const lessonPool = dailyLessons.length > 0 ? dailyLessons : allLessons;
  const quizPool = allLessons.length > 0 ? allLessons : lessonPool;
  const segments: RadioBroadcastSegment[] = [];

  for (let b = 0; b < blocks; b += 1) {
    // 1) 2 句今日特訓新句
    for (let i = 0; i < 2; i += 1) {
      if (lessonPool.length === 0) break;
      const lesson = lessonPool[(b * 2 + i) % lessonPool.length];
      segments.push({
        id: `radio-b${b}-daily-${i}-${lesson.id}`,
        blockIndex: b,
        kind: 'daily-sentence',
        segmentBadge: '綜合電台 · 今日特訓',
        hostIntroZh:
          i === 0
            ? b === 0
              ? '歡迎收聽 FSE 英文電台！先來暖身兩句今日特訓新句。'
              : '新的一輪電台循環開始，先聽兩句今日特訓新句！'
            : undefined,
        playTransitionCue: i === 0,
        lesson,
      });
    }

    // 2) 3 個知識庫單字（含一字雙世界）
    for (let i = 0; i < 3; i += 1) {
      if (vocabTracks.length === 0) break;
      const track = vocabTracks[(b * 3 + i) % vocabTracks.length];
      segments.push({
        id: `radio-b${b}-vocab-${i}-${track.id}`,
        blockIndex: b,
        kind: 'vocab-spot',
        segmentBadge: '綜合電台 · 單字時間',
        hostIntroZh:
          i === 0 ? '接下來進入單字時間，一起掌握廠區與生活雙世界用法！' : undefined,
        playTransitionCue: i === 0,
        vocabTrack: track,
      });
    }

    // 3) 1 篇雙語迷你故事
    if (miniStories.length > 0) {
      const story = miniStories[b % miniStories.length];
      segments.push({
        id: `radio-b${b}-story-${story.id}`,
        blockIndex: b,
        kind: 'mini-story',
        segmentBadge: '綜合電台 · 迷你故事',
        hostIntroZh: `接下來放鬆耳朵，收聽雙語迷你故事，${String(story.title ?? '')}！`,
        playTransitionCue: true,
        miniStory: story,
      });
    }

    // 4) 1 段 AOI / 機台知識短講
    if (aoiChapters.length > 0) {
      const chapter = aoiChapters[b % aoiChapters.length];
      segments.push({
        id: `radio-b${b}-aoi-${chapter.id}`,
        blockIndex: b,
        kind: 'aoi-brief',
        segmentBadge: '綜合電台 · AOI 短講',
        hostIntroZh: '進入 AOI 與機台實務小講堂，掌握關鍵英文術語！',
        playTransitionCue: true,
        aoiChapter: chapter,
      });
    }

    // 5) 1 題中式英文抓錯駕車抽考（趣味避雷）
    if (CHINGLISH_QUIZ_BANK.length > 0) {
      const daySeed = Math.floor(Date.now() / 86_400_000);
      const quizItem = CHINGLISH_QUIZ_BANK[(daySeed + b) % CHINGLISH_QUIZ_BANK.length];
      segments.push({
        id: `radio-b${b}-chinglish-${quizItem.id}`,
        blockIndex: b,
        kind: 'chinglish-quiz',
        segmentBadge: `綜合電台 · 中式英文抓錯`,
        hostIntroZh: '進入中式英文抓錯挑戰！先聽聽常犯的直譯錯誤，三秒後揭曉道地說法！',
        playTransitionCue: true,
        chinglishQuiz: quizItem,
        quizPromptZh: quizItem.promptZh,
        quizAnswerEn: quizItem.nativeEn,
        quizScenario: quizItem.categoryTag,
      });
    }

    // 6) 1 題副駕快問快答
    if (quizPool.length > 0) {
      const quizLesson = quizPool[(b * 2 + 2) % quizPool.length];
      segments.push({
        id: `radio-b${b}-quiz-0-${quizLesson.id}`,
        blockIndex: b,
        kind: 'copilot-quiz',
        segmentBadge: '綜合電台 · 副駕快問快答',
        hostIntroZh: '最後來到副駕快問快答時間，聽完中文直接說出英文！',
        playTransitionCue: true,
        lesson: quizLesson,
        quizPromptZh: String(quizLesson.chinese_translation ?? ''),
        quizAnswerEn: String(quizLesson.english_sentence ?? ''),
        quizScenario: String(quizLesson.scenario ?? '現場快問快答'),
      });
    }
  }

  return segments;
}
