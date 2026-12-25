import { Lesson } from '../types';
import { isSelfTalkLesson } from '../data/driveExpandedLessons';
import {
  cleanEnglishText,
  preprocessSpeechText,
  prepareTaiwanPhoneticForSpeech,
  extractBilingualComponent,
  globalAudioScheduler,
} from './speech';
import { getSentenceKKPhonetic, getWordKKPhonetic, lookupWordDefinition } from './wordDictionary';
import { getMandarinPhoneticFromSentence } from './lessonSentenceHelper';

export type AudioPlaybackMode =
  | 'radio_mix'       // 電台綜合模式：迷你故事 ➔ 2 句快問快答抽考 ➔ 雙速衝擊 ➔ 下一篇故事（打破單調）
  | 'toeic_qa'        // 多益問答闖關：超短 Part 1/2 英文提問 ➔ 2.5 秒開口搶答 ➔ 精簡正解＋中文解析 ➔ 累積職場英語力 XP
  | 'story_mode'      // 情境拆解故事聽（預設）：自然情境導入 ➔ 慢速完整句 ➔ 逐塊字義與發音拆解 ➔ 禮貌實用句延伸 ➔ 開口跟讀 + 原速定型
  | 'pimsleur_recall' // Pimsleur 車用主動回想：中文情境提示 ➔ 「叮」停頓自主回想 ➔ 標準英文正解 ➔ 「叮」停頓跟唸定型
  | 'backchain_drive' // 隨車倒推連讀：從句尾一步步往前疊加帶讀（例：chamber ➔ the chamber ➔ Purge the chamber）➔ 原速整句
  | 'dual_speed_shock'// 雙速聽力衝擊：0.90x 自然原音刺激 ➔ 停 0.8s ➔ 0.65x 超慢拆音 ➔ 「叮」3s 跟唸 ➔ 0.75x 舒適定型
  | 'full_flow'       // 英學五步精聽：慢速拆解 ➔ 核心字彙重點 ➔ 簡潔中文理解 ➔ 節奏跟讀留白 ➔ 原速美語強化
  | 'follow_repeat'   // 開口跟讀特訓：慢速示範 ➔ 中文輔助 ➔ 原速示範 ➔ 靜音跟讀 ➔ 原速確認
  | 'bilingual'       // 英➔中➔英 三明治：清晰英文 ➔ 簡潔中文釋義 ➔ 母語原速強化（結尾留在英文）
  | 'svo_breakdown'   // SVO 句構精煉：主角 ➔ 動作 ➔ 受詞 ➔ 完整金句兩遍
  | 'english_repeat'; // 純英沉浸磨耳朵：慢速清晰 ➔ 原速流暢（零中文干擾）

export interface PlaybackModeMeta {
  id: AudioPlaybackMode;
  label: string;
  shortLabel: string;
  desc: string;
  steps: string[];
}

export const DRIVE_PLAYBACK_MODES: PlaybackModeMeta[] = [
  {
    id: 'radio_mix',
    label: '電台綜合模式',
    shortLabel: '電台綜合',
    desc: '打破單調！迷你故事（雙聲線＋Lo-Fi 底音）→ 2 句快問快答抽考 → 雙速衝擊 → 下一篇全新故事自動串播',
    steps: ['迷你故事', '快問快答', '雙速衝擊', '下篇故事'],
  },
  {
    id: 'toeic_qa',
    label: '多益問答闖關',
    shortLabel: '多益問答',
    desc: '專攻多益 Part 1/2！播超短英文提問 → 2.5 秒開口搶答 → 播精簡自然正解與中文重點 → 累積職場英語力 XP 邁向多益 550 加薪門檻',
    steps: ['多益提問', '2.5s 搶答', '標準正解', 'XP 升級'],
  },
  {
    id: 'story_mode',
    label: '情境故事聽',
    shortLabel: '情境故事聽',
    desc: '情境導入 → 慢速原句 → 逐塊語義拆解 → 禮貌延伸 → 回音跟讀與原速定型',
    steps: ['情境導入', '慢速原句', '逐塊拆解', '禮貌延伸', '回音定型'],
  },
  {
    id: 'pimsleur_recall',
    label: 'Pimsleur 主動回想',
    shortLabel: 'Pimsleur 回想',
    desc: '播中文情境提示 → 「叮」停頓憑記憶說英文 → 播標準英文正解 → 「叮」再跟唸定型',
    steps: ['中文提示', '主動回想', '英文正解', '跟唸定型'],
  },
  {
    id: 'backchain_drive',
    label: '隨車倒推連讀',
    shortLabel: '隨車倒推',
    desc: '專治唸不順！從句尾往回一步步疊加帶讀（chamber → the chamber → 整句）再接原速',
    steps: ['句意快覽', '尾端倒推', '跟讀停頓', '原速整句'],
  },
  {
    id: 'dual_speed_shock',
    label: '雙速聽力衝擊',
    shortLabel: '雙速衝擊',
    desc: '0.90x 自然原音刺激 → 停 0.8 秒 → 0.65x 超慢清晰拆音 → 「叮」停頓 3 秒跟唸 → 0.75x 舒適定型',
    steps: ['0.90x 刺激', '0.65x 慢拆', '跟唸 3s', '0.75x 定型'],
  },
  {
    id: 'full_flow',
    label: '英文精聽五步',
    shortLabel: '精聽 5步',
    desc: '先聽慢速英文 → 核心字詞焦點 → 簡潔中文理解 → 跟讀留白 → 原速強化收尾',
    steps: ['慢速清晰', '關鍵字音', '中文點撥', '跟讀記憶', '原速強化'],
  },
  {
    id: 'english_repeat',
    label: '純英磨耳朵',
    shortLabel: '純英磨耳',
    desc: '零中文干擾！自動關閉中文旁白，慢速抓準音節 → 腦中回音 → 母語原速定型',
    steps: ['慢速抓音', '腦中回音', '原速強化'],
  },
  {
    id: 'bilingual',
    label: '英中英三明治',
    shortLabel: '英-中-英',
    desc: '英文先入耳 → 簡短中文點出意思 → 立刻補上原速英文定型',
    steps: ['清晰英文', '簡潔釋義', '原速定型'],
  },
  {
    id: 'follow_repeat',
    label: '回音跟讀',
    shortLabel: '回音跟讀',
    desc: '慢速示範 → 原速聽音 → 腦中回音 → 「叮」大聲跟讀 → 原速確認',
    steps: ['慢速示範', '重點理解', '原速回音', '開口跟讀', '原速確認'],
  },
  {
    id: 'svo_breakdown',
    label: 'SVO 句構拆解',
    shortLabel: 'SVO 拆解',
    desc: '先聽中文提示自主回想英文 → 逐塊拆解「主角 S + 動作 V + 對象 O」 → 原速校正定型',
    steps: ['中文回想', '語塊拆解', '結構對齊', '原速校正'],
  },
];

export interface PlaylistItem {
  lessonId: string;
  scenario: string;
  english: string;
  chinese: string;
  taiwanPhonetic: string;
  rawLesson: Lesson;
  svo: {
    subject: string;
    verb: string;
    object: string;
    bridge?: string;
  };
  cleanSvo: {
    subjectEn: string;
    subjectZh: string;
    verbEn: string;
    verbZh: string;
    objectEn: string;
    objectZh: string;
    bridgeEn: string;
    bridgeZh: string;
  };
}

export interface StorySpeechSegment {
  text: string;
  lang: 'en-US' | 'zh-TW';
  bufferAfterMs: number;
}

export interface PracticalVariation {
  tag: string;
  english: string;
  chineseTranslation: string;
  chineseCue: string;
}

export interface ColleagueDialogueCue {
  promptZh: string;
  questionEn: string;
  questionZh: string;
  answerEn: string;
}

export interface ElementaryBlock {
  stepLabel: string;
  role: 'subject' | 'verb' | 'object' | 'modifier';
  en: string;
  zh: string;
  kkPhonetic: string;
  taiwanSound: string;
}

export interface ElementaryLessonPlan {
  simpleEnglish: string;
  simpleChinese: string;
  blocks: ElementaryBlock[];
  easyUpgradeEn: string;
  easyUpgradeTranslationZh: string;
  easyUpgradeZh: string;
  buddyIntroZh: string;
  batchedBreakdownZh: string;
  followAlongPromptZh: string;
}

export interface DriveStoryScript {
  chapterTag: string;
  episodeTitle: string;
  openingNarration: string;
  breakdownNarration: string;
  breakdownSegments: StorySpeechSegment[];
  variations: PracticalVariation[];
  colleagueDialogue: ColleagueDialogueCue;
  closingCue: string;
  storyCardSummary: string;
  elementary: ElementaryLessonPlan;
}

/**
 * 清理畫面顯示用的真實英文句子：保留 2D / C4 / PLC / SECS / AOI / OCV / OCR / FOUP 等正確書寫縮寫與標點，
 * 絕不套用 TTS 發音展開（避免顯示 two d / p l / o i / foop）。
 */
export function cleanDisplayEnglish(input: string): string {
  if (!input) return '';
  return input
    .replace(/[\(（][^\)）]*[\)）]/g, ' ')
    .replace(/[\[【][^\]】]*[\]】]/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, ' ')
    .replace(/[\u4e00-\u9fff\u3100-\u312f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 清理情境標題（去除冗餘前置符號與括號標記，保留易懂文字）
 */
export function cleanScenarioLabel(scenario: string): string {
  if (!scenario) return '無塵室實戰情境';
  return (
    scenario
      .replace(/^🎬\s*情境[:：]?\s*/g, '')
      .replace(/公開光學檢測單元\s*\d+\s*[·・\-]\s*/g, '')
      .replace(/\s*[\(（][^\)）]*[\)）]/g, '')
      .trim() || '無塵室實戰情境'
  );
}

/**
 * 清理口播與顯示中文，去除括號、多餘標點與斜線重複字詞，絕不硬截斷字詞
 */
function sanitizeSpokenChinese(text: string): string {
  if (!text) return '';
  let cleaned = text
    .replace(/[【】\[\]「」『』（）()]/g, ' ')
    .replace(/[·・｜|➔→⚡🔁💡🎯🎬✅⭐]/g, '，')
    .replace(/\s+/g, ' ')
    .replace(/，+/g, '，')
    .replace(/^[，。、\s]+|[，。、.?!！？\s]+$/g, '')
    .trim();

  if (cleaned.includes('/') || cleaned.includes('／')) {
    const firstPart = cleaned
      .split(/[/／]/)
      .map((s) => s.trim())
      .find((s) => /[\u4e00-\u9fff]/.test(s));
    if (firstPart) cleaned = firstPart;
  }
  return cleaned;
}

/**
 * 將第三人稱單數或變化型動詞精準還原為原形動詞（用於 Please ... / Could you ... / V-ing），
 * 徹底杜絕 "Please replaces..."、"Please tunes..."、"Please clamps..." 等文法錯誤。
 */
export function toBaseVerb(verbRaw: string): string {
  const raw = verbRaw.trim();
  const lower = raw.toLowerCase();
  if (!lower) return '';

  const exactMap: Record<string, string> = {
    is: 'be',
    are: 'be',
    am: 'be',
    was: 'be',
    were: 'be',
    has: 'have',
    does: 'do',
    goes: 'go',
    replaces: 'replace',
    tunes: 'tune',
    clamps: 'clamp',
    swaps: 'swap',
    aligns: 'align',
    resets: 'reset',
    verifies: 'verify',
    submits: 'submit',
    detects: 'detect',
    checks: 'check',
    tests: 'test',
    scans: 'scan',
    calibrates: 'calibrate',
    adjusts: 'adjust',
    cleans: 'clean',
    locks: 'lock',
    closes: 'close',
    opens: 'open',
    purges: 'purge',
    inspects: 'inspect',
    fixes: 'fix',
    teaches: 'teach',
    runs: 'run',
    reads: 'read',
    saves: 'save',
    fills: 'fill',
    stops: 'stop',
    starts: 'start',
    presses: 'press',
    traces: 'trace',
    exports: 'export',
    switches: 'switch',
    matches: 'match',
    reboots: 'reboot',
    wipes: 'wipe',
    vents: 'vent',
    looks: 'look',
    places: 'place',
    loads: 'load',
    unloads: 'unload',
    holds: 'hold',
    sets: 'set',
    waits: 'wait',
    monitors: 'monitor',
    enables: 'enable',
    disables: 'disable',
    isolates: 'isolate',
    turns: 'turn',
    keeps: 'keep',
    controls: 'control',
  };
  if (exactMap[lower]) return exactMap[lower];

  if (lower.endsWith('ies') && lower.length > 4) {
    return `${lower.slice(0, -3)}y`;
  }
  if (/(?:ches|shes|sses|xes|zes)$/.test(lower) && lower.length > 4) {
    return lower.slice(0, -2);
  }
  if (lower.endsWith('s') && !lower.endsWith('ss') && !lower.endsWith('us') && lower.length > 3) {
    return lower.slice(0, -1);
  }
  return lower;
}

/**
 * 將英文動詞轉為自然進行式（V-ing），用於產生即時回報實戰句
 */
function toNaturalGerund(verbRaw: string): string {
  const verb = toBaseVerb(verbRaw);
  const irregular: Record<string, string> = {
    run: 'running',
    stop: 'stopping',
    set: 'setting',
    reset: 'resetting',
    get: 'getting',
    put: 'putting',
    cut: 'cutting',
    log: 'logging',
    scan: 'scanning',
    map: 'mapping',
    swap: 'swapping',
    trim: 'trimming',
    drop: 'dropping',
    shut: 'shutting',
    spin: 'spinning',
    see: 'seeing',
    be: 'being',
    fix: 'fixing',
    mix: 'mixing',
    submit: 'submitting',
    top: 'topping',
  };
  if (irregular[verb]) return irregular[verb];
  if (verb.endsWith('ie')) return `${verb.slice(0, -2)}ying`;
  if (verb.endsWith('e') && !verb.endsWith('ee') && verb.length > 2) {
    return `${verb.slice(0, -1)}ing`;
  }
  return `${verb}ing`;
}

/**
 * 判斷一個詞是否為全大寫縮寫或含數字代號（例如 2D, C4, PLC, SECS, AOI, OCV, OCR, FOUP, RF, MFC）
 */
function isTechnicalAcronym(word: string): boolean {
  const clean = word.replace(/[^a-zA-Z0-9]/g, '');
  if (!clean) return false;
  return /^[A-Z0-9]{2,}$/.test(clean) || /^\d+[A-Za-z]+$/.test(clean) || /^[A-Z]\d+$/.test(clean);
}

/**
 * 將英文短語首字轉為句中小寫（但保留縮寫與專有名詞原樣，例如 2D / C4 / FOUP / AOI / OCV）
 */
function lowercasePhraseStart(phrase: string): string {
  const trimmed = phrase.trim();
  if (!trimmed) return '';
  const firstSpace = trimmed.indexOf(' ');
  const firstToken = firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace);
  if (firstToken === 'I' || isTechnicalAcronym(firstToken)) {
    return trimmed;
  }
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

/**
 * 去掉中文句首的主詞（「我」「我們」「他」「她」「他們」「你」），方便組裝「請幫忙...」或「我現在正在...」
 */
function stripChineseSubjectPrefix(zh: string): string {
  return zh
    .replace(/^(?:我們|他們|她們|你們|我|他|她|你)(?:先|要|正|正在|會|來)?/, '')
    .replace(/[。！!]+$/, '')
    .trim();
}

/**
 * 從任意實戰句自動延伸 2 句無塵室高頻應用句型（禮貌請託 / 現場即時回報 / 交接確認），
 * 保留真實縮寫、確保動詞時態 100% 正確，並附精準繁體中文翻譯。
 */
export function buildPracticalVariations(item: PlaylistItem): PracticalVariation[] {
  const displayEn = cleanDisplayEnglish(item.english || '').replace(/[.?!]+$/, '').trim();
  const cleanZh = sanitizeSpokenChinese(item.chinese || '');
  const actionZh = stripChineseSubjectPrefix(cleanZh) || cleanZh;

  const rawSubj = cleanDisplayEnglish(item.cleanSvo.subjectEn || '').trim();
  const rawVerb = cleanDisplayEnglish(item.cleanSvo.verbEn || '').trim();
  const rawBridge = cleanDisplayEnglish(item.cleanSvo.bridgeEn || '').trim();
  const rawObj = cleanDisplayEnglish(item.cleanSvo.objectEn || '').trim();

  // 偵測是否為「非人稱主詞」主動句（例如 "The robot clamps the FOUP."）
  const isNonHumanSubjectSentence =
    /^(?:the|this|that|our|my)\s+/i.test(displayEn) &&
    !/\b(?:is|are|was|were)\b/i.test(displayEn);

  if (isNonHumanSubjectSentence) {
    const lowerSentence = lowercasePhraseStart(displayEn);
    const baseV = toBaseVerb(rawVerb.split(/\s+/)[0] || '');
    const remainderAfterVerb =
      rawVerb && displayEn.toLowerCase().includes(rawVerb.toLowerCase())
        ? displayEn.slice(displayEn.toLowerCase().indexOf(rawVerb.toLowerCase()) + rawVerb.length).trim()
        : [rawBridge, rawObj].filter(Boolean).join(' ').trim();
    const politeVerbPhrase = baseV && remainderAfterVerb ? `${baseV} ${remainderAfterVerb}` : '';

    return [
      {
        tag: '跟同事確認狀態',
        english: `Could you check if ${lowerSentence}?`,
        chineseTranslation: `請問可以幫忙確認「${cleanZh}」嗎？`,
        chineseCue: '如果想請同事幫忙確認機台有沒有完成這個動作，可以這樣問：',
      },
      politeVerbPhrase
        ? {
            tag: '請同事手動執行',
            english: `Please ${politeVerbPhrase}.`,
            chineseTranslation: `請協助手動${sanitizeSpokenChinese(item.cleanSvo.verbZh || '')}${sanitizeSpokenChinese(item.cleanSvo.objectZh || '')}。`,
            chineseCue: '如果需要請現場同事直接操作，改用原形動詞最自然：',
          }
        : {
            tag: '交接主動提醒',
            english: `Just a heads up, ${lowerSentence}.`,
            chineseTranslation: `先提醒一下，${cleanZh}。`,
            chineseCue: '換班交接時想順口提醒下一班，可以加上開頭說：',
          },
    ];
  }

  // 擷取動詞開頭的動作片語（保留真實書寫縮寫如 2D, C4, PLC, SECS, AOI, OCV, OCR, FOUP）
  let actionPhrase = '';
  const subjectActionMatch = displayEn.match(
    /^(?:I|We|You|He|She|They|Please|Let's)\s+(?:will\s+|need\s+to\s+|want\s+to\s+|can\s+|should\s+)?([a-zA-Z][a-zA-Z-]*)\s+(.+)$/i
  );
  const imperativeMatch = displayEn.match(/^([a-zA-Z][a-zA-Z-]*)\s+(.+)$/);

  if (subjectActionMatch) {
    const rawV = subjectActionMatch[1];
    const rest = subjectActionMatch[2].trim();
    if (!/^(?:am|is|are|was|were|have|has|had|do|does|did)$/i.test(rawV)) {
      actionPhrase = `${toBaseVerb(rawV)} ${rest}`;
    }
  } else if (
    imperativeMatch &&
    !/^(?:the|this|that|there|it|my|our|a|an|he|she|they|i|we|you)$/i.test(imperativeMatch[1])
  ) {
    const rawV = imperativeMatch[1];
    const rest = imperativeMatch[2].trim();
    if (!/^(?:am|is|are|was|were|be)$/i.test(rawV)) {
      actionPhrase = `${toBaseVerb(rawV)} ${rest}`;
    }
  } else if (rawVerb && rawObj) {
    const firstV = rawVerb.split(/\s+/)[0];
    if (!/^(?:am|is|are|was|were|be)$/i.test(firstV) && !/^(?:the|this|that)\b/i.test(rawSubj)) {
      actionPhrase = [toBaseVerb(firstV), rawBridge, rawObj]
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
  }

  actionPhrase = actionPhrase.replace(/\s*[.?!,;:]+\s*$/g, '').replace(/\s+/g, ' ').trim();

  // 若為狀態描述句（例如 "The vacuum is stable" / "The sensor signal is back"）
  if (!actionPhrase) {
    const statusTarget = lowercasePhraseStart(displayEn);
    return [
      {
        tag: '跟同事確認',
        english: `Can you confirm if ${statusTarget}?`,
        chineseTranslation: `請問可以確認「${cleanZh}」嗎？`,
        chineseCue: '如果想找同事一起確認這個狀態，可以這樣問：',
      },
      {
        tag: '交接主動回報',
        english: `Just a heads up, ${statusTarget}.`,
        chineseTranslation: `先提醒一下，${cleanZh}。`,
        chineseCue: '換班交接時想順口提醒下一班，可以加上開頭說：',
      },
    ];
  }

  const parts = actionPhrase.split(/\s+/);
  const baseVerb = toBaseVerb(parts[0]);
  const restPhrase = parts.slice(1).join(' ');
  const normalizedAction = `${baseVerb}${restPhrase ? ` ${restPhrase}` : ''}`;
  const gerundRest = restPhrase.replace(/\s+\b(?:right\s+now|now|immediately)\b$/i, '').trim();
  const gerundPhrase = `${toNaturalGerund(baseVerb)}${gerundRest ? ` ${gerundRest}` : ''}`;
  const progressiveActionZh = actionZh.replace(/^(?:立即|立刻|馬上)/, '').trim() || actionZh;

  return [
    {
      tag: '請同事幫忙',
      english: `Could you ${normalizedAction}?`,
      chineseTranslation: `請問可以幫忙${actionZh}嗎？`,
      chineseCue: '換個場景，想禮貌請同事幫忙處理，直接套用：',
    },
    {
      tag: '現場即時回報',
      english: `I'm ${gerundPhrase} right now.`,
      chineseTranslation: `我現在正在${progressiveActionZh}。`,
      chineseCue: '如果人已經在機台前動手做，跟班長即時回報可以說：',
    },
  ];
}

/**
 * 依情境產生自然道地的「老外同事現場提問」，訓練開車時的真實英文接話反射力
 */
function buildColleagueDialogue(
  item: PlaylistItem,
  domain: string,
  trackIndex: number
): ColleagueDialogueCue {
  const answerEn = cleanDisplayEnglish(item.english || '');
  const domainQuestions: Record<string, Array<{ qEn: string; qZh: string }>> = {
    log: [
      { qEn: 'Hey, what are you checking in the system right now?', qZh: '嘿，你現在正在系統裡查什麼？' },
      { qEn: 'Did we find anything unusual in the communication log?', qZh: '我們在通訊日誌裡有發現什麼異常嗎？' },
    ],
    panel: [
      { qEn: 'Before we start the next lot, what is our next step on the panel?', qZh: '跑下一批前，面板上我們下一步要做什麼？' },
      { qEn: 'What button or setting do we need to handle here?', qZh: '這裡我們需要操作哪個功能或設定？' },
    ],
    aoi: [
      { qEn: 'The inspection tool flagged something. What should we do next?', qZh: '光學檢測機跳出提示了，我們接下來要怎麼處理？' },
      { qEn: 'Hey, how are we verifying the optical inspection issue?', qZh: '嘿，我們要怎麼確認這個光學檢測狀況？' },
    ],
    foup: [
      { qEn: 'The load port is ready. What are you doing with the wafer transfer?', qZh: '晶圓裝載口準備好了，傳送這邊你要怎麼處理？' },
      { qEn: 'Quick check before the robot moves, what is your action?', qZh: '手臂動作前快速確認一下，你接下來要做什麼？' },
    ],
    vacuum: [
      { qEn: 'How is the chamber status looking? What is the next move?', qZh: '腔體狀態看起來怎樣？下一步要做什麼？' },
      { qEn: 'Pressure just shifted. What are you going to check?', qZh: '壓力剛剛跳動了，你打算先檢查什麼？' },
    ],
    rf: [
      { qEn: 'RF power looks a bit unstable. What do we need to adjust?', qZh: '射頻功率有點不穩，我們需要調整什麼？' },
      { qEn: 'Before running plasma, what is your check?', qZh: '起電漿之前，你會先做什麼確認？' },
    ],
    gas: [
      { qEn: 'Gas flow needs attention. What are you checking first?', qZh: '氣體流量要注意一下，你會先確認什麼？' },
      { qEn: 'How should we handle the valve and flow line right now?', qZh: '閥門跟氣體管路現在要怎麼處理？' },
    ],
    alarm: [
      { qEn: 'An alarm just popped up before shift handover. What is the plan?', qZh: '交接前剛好跳警報了，你打算怎麼處理？' },
      { qEn: 'For the next shift, what is the key update here?', qZh: '要交接給下一班的話，這邊重點是什麼？' },
    ],
    general: [
      { qEn: 'Hey, quick update on the tool. What are you doing right now?', qZh: '嘿，快速同步一下機台進度，你現在在做什麼？' },
      { qEn: 'Got a minute? What do we need to handle on this station?', qZh: '有空嗎？這站我們需要處理什麼？' },
    ],
  };

  const pool = domainQuestions[domain] || domainQuestions.general;
  const safeIdx = Number.isFinite(trackIndex) ? Math.max(0, Math.floor(trackIndex)) : 0;
  const picked = pool[safeIdx % pool.length] || pool[0];

  return {
    promptZh: '現在換你實戰接話，聽聽同事怎麼問，再自己開口回答：',
    questionEn: picked.qEn,
    questionZh: picked.qZh,
    answerEn,
  };
}

// 核心單字「自然台味諧音 + 白話中文」精準對照表（完整涵蓋 AOI、機台面板與無塵室全課程）
const ELEMENTARY_WORD_GUIDE: Record<string, { sound: string; zh: string }> = {
  i: { sound: '艾', zh: '我' },
  we: { sound: '威', zh: '我們' },
  you: { sound: '優', zh: '你' },
  he: { sound: '希', zh: '他' },
  she: { sound: '許', zh: '她' },
  they: { sound: '賊', zh: '他們' },
  it: { sound: '伊特', zh: '它' },
  the: { sound: '得', zh: '這個' },
  a: { sound: '額', zh: '一個' },
  an: { sound: '安', zh: '一個' },
  for: { sound: '佛', zh: '等待/為了' },
  and: { sound: '安德', zh: '與' },
  to: { sound: '吐', zh: '到' },
  in: { sound: '因', zh: '在內' },
  on: { sound: '昂', zh: '在上' },
  at: { sound: '艾特', zh: '在' },
  with: { sound: '威斯', zh: '搭配' },
  please: { sound: '普利斯', zh: '請' },
  check: { sound: '卻克', zh: '檢查' },
  checks: { sound: '卻克斯', zh: '檢查' },
  fix: { sound: '菲克斯', zh: '修復' },
  fixes: { sound: '菲克斯', zh: '修復' },
  test: { sound: '鐵斯特', zh: '測試' },
  tests: { sound: '鐵斯特斯', zh: '測試' },
  stop: { sound: '史托普', zh: '停止' },
  start: { sound: '史塔特', zh: '啟動' },
  open: { sound: '歐盆', zh: '打開' },
  close: { sound: '克羅茲', zh: '關閉' },
  clean: { sound: '克林', zh: '清潔' },
  reset: { sound: '瑞賽特', zh: '重設' },
  resets: { sound: '瑞賽特斯', zh: '重設' },
  lock: { sound: '洛克', zh: '上鎖' },
  change: { sound: '圈橘', zh: '更換' },
  swap: { sound: '史瓦普', zh: '替換' },
  swaps: { sound: '史瓦普斯', zh: '替換' },
  replace: { sound: '瑞普雷斯', zh: '更換' },
  replaces: { sound: '瑞普雷斯', zh: '更換' },
  run: { sound: '潤', zh: '執行' },
  runs: { sound: '潤斯', zh: '運轉' },
  hold: { sound: '吼德', zh: '暫停' },
  need: { sound: '尼德', zh: '需要' },
  help: { sound: '黑爾普', zh: '幫忙' },
  call: { sound: '扣', zh: '呼叫' },
  wait: { sound: '威特', zh: '等待' },
  send: { sound: '仙德', zh: '送出' },
  load: { sound: '洛德', zh: '載入/上料' },
  unload: { sound: '安洛德', zh: '下料' },
  port: { sound: '珀特', zh: '裝載口' },
  loadport: { sound: '洛德珀特', zh: '裝載口' },
  scan: { sound: '史肯', zh: '掃描' },
  log: { sound: '洛格', zh: '日誌' },
  save: { sound: '賽夫', zh: '儲存' },
  read: { sound: '瑞德', zh: '讀取' },
  set: { sound: '賽特', zh: '設定' },
  adjust: { sound: '阿賈斯特', zh: '調整' },
  verify: { sound: '威瑞發', zh: '驗證' },
  verifies: { sound: '威瑞發斯', zh: '驗證' },
  inspect: { sound: '因斯佩克特', zh: '檢測' },
  inspection: { sound: '因斯佩克遜', zh: '檢測' },
  calibrate: { sound: '凱利布瑞特', zh: '校正' },
  align: { sound: '額賴恩', zh: '對位' },
  aligns: { sound: '額賴恩斯', zh: '對齊' },
  purge: { sound: '珀居', zh: '吹掃' },
  pump: { sound: '潘普', zh: '幫浦' },
  valve: { sound: '伐爾夫', zh: '閥門' },
  sensor: { sound: '森-瑟', zh: '感測器' },
  wafer: { sound: '威弗', zh: '晶圓' },
  tool: { sound: '圖爾', zh: '機台' },
  machine: { sound: '馬興', zh: '機台' },
  alarm: { sound: '額浪', zh: '警報' },
  error: { sound: '艾惹', zh: '錯誤' },
  code: { sound: '扣得', zh: '條碼/代碼' },
  power: { sound: '拋爾', zh: '電源' },
  laser: { sound: '雷澤', zh: '雷射' },
  chamber: { sound: '錢伯', zh: '腔體' },
  robot: { sound: '羅伯特', zh: '機械手臂' },
  arm: { sound: '阿姆', zh: '手臂' },
  filter: { sound: '菲爾特', zh: '濾網' },
  gas: { sound: '蓋斯', zh: '氣體' },
  flow: { sound: '佛羅', zh: '流量' },
  pressure: { sound: '普累雪', zh: '壓力' },
  vacuum: { sound: '威Q姆', zh: '真空' },
  temp: { sound: '坦普', zh: '溫度' },
  leak: { sound: '莉克', zh: '洩漏' },
  part: { sound: '帕特', zh: '零件' },
  line: { sound: '賴恩', zh: '產線/管路' },
  door: { sound: '多爾', zh: '艙門' },
  screen: { sound: '史克林', zh: '螢幕' },
  panel: { sound: '潘諾', zh: '面板' },
  recipe: { sound: '瑞西披', zh: '參數配方' },
  foup: { sound: '伏普', zh: '晶圓盒' },
  lot: { sound: '洛特', zh: '貨批' },
  shift: { sound: '雪夫特', zh: '班別' },
  map: { sound: '麥普', zh: '圖譜' },
  result: { sound: '瑞佐特', zh: '結果' },
  signal: { sound: '席格諾', zh: '訊號' },
  status: { sound: '斯塔特斯', zh: '狀態' },
  state: { sound: '斯戴特', zh: '狀態' },
  control: { sound: '肯綽', zh: '控制' },
  remote: { sound: '瑞莫特', zh: '遠端' },
  mode: { sound: '莫德', zh: '模式' },
  manual: { sound: '曼紐歐', zh: '手動' },
  auto: { sound: '歐透', zh: '自動' },
  initial: { sound: '以尼秀', zh: '復歸初始化' },
  press: { sound: '普瑞斯', zh: '按下' },
  timer: { sound: '太默', zh: '計時器' },
  trace: { sound: '吹斯', zh: '追蹤' },
  export: { sound: '艾克斯珀特', zh: '匯出' },
  report: { sound: '瑞珀特', zh: '報告' },
  main: { sound: '梅恩', zh: '主畫面' },
  end: { sound: '恩德', zh: '結束' },
  process: { sound: '普羅賽斯', zh: '製程' },
  position: { sound: '珀西遜', zh: '位置' },
  surface: { sound: '瑟菲斯', zh: '表面' },
  present: { sound: '普瑞森特', zh: '在席' },
  placement: { sound: '普雷斯門特', zh: '放置位置' },
  place: { sound: '普雷斯', zh: '放置' },
  light: { sound: '賴特', zh: '光源' },
  tune: { sound: '圖恩', zh: '調校' },
  tunes: { sound: '吞斯', zh: '調校' },
  tuning: { sound: '吞寧', zh: '調校' },
  layout: { sound: '雷奧特', zh: '排版' },
  die: { sound: '代', zh: '晶粒' },
  dies: { sound: '代斯', zh: '晶粒' },
  jump: { sound: '醬普', zh: '跳晶' },
  jig: { sound: '吉格', zh: '治具' },
  golden: { sound: '勾登', zh: '黃金' },
  sample: { sound: '山波', zh: '樣品' },
  couple: { sound: '卡波', zh: '耦合' },
  underfill: { sound: '安德菲歐', zh: '底部填充膠' },
  substrate: { sound: '薩伯斯特瑞特', zh: '基板' },
  bump: { sound: '邦普', zh: '錫球' },
  bumps: { sound: '邦普斯', zh: '錫球' },
  pad: { sound: '派德', zh: '研磨墊/焊墊' },
  pads: { sound: '派德斯', zh: '研磨墊' },
  lid: { sound: '利德', zh: '上蓋' },
  cu: { sound: '卡珀', zh: '銅柱' },
  '2d': { sound: '兔迪', zh: '二維' },
  c4: { sound: '西佛', zh: 'C4 覆晶' },
  plc: { sound: '批艾歐西', zh: 'PLC 控制器' },
  secs: { sound: '賽克斯', zh: 'SECS 通訊' },
  aoi: { sound: '欸歐愛', zh: 'AOI 光學檢測' },
  ocv: { sound: '歐西微', zh: '字元驗證' },
  ocr: { sound: '歐西阿爾', zh: '字元辨識' },
  rf: { sound: '阿爾艾夫', zh: '射頻' },
  plasma: { sound: '普拉茲瑪', zh: '電漿' },
  mfc: { sound: '艾姆艾夫西', zh: '質量流量計' },
  pc: { sound: '批西', zh: '電腦' },
  clamp: { sound: '克藍普', zh: '夾持' },
  clamps: { sound: '克藍普斯', zh: '夾持' },
  cylinder: { sound: '西林德', zh: '氣壓缸' },
  generator: { sound: '哲內瑞特', zh: '產生器' },
  scrubber: { sound: '斯克拉伯', zh: '洗滌塔' },
  slurry: { sound: '斯勒瑞', zh: '研磨液' },
  notch: { sound: '諾奇', zh: '晶圓缺口' },
  seal: { sound: '希歐', zh: '密封圈' },
  ring: { sound: '瑞英', zh: '環' },
  'o-ring': { sound: '歐瑞英', zh: 'O型環' },
  barcode: { sound: '吧扣得', zh: '條碼' },
  oil: { sound: '歐伊歐', zh: '潤滑油' },
  fill: { sound: '費歐', zh: '加滿' },
  teach: { sound: '梯奇', zh: '教導' },
  point: { sound: '珀因特', zh: '點位' },
  count: { sound: '康特', zh: '計數' },
  particle: { sound: '帕提口', zh: '微塵顆粒' },
  submit: { sound: '薩伯密特', zh: '提交' },
  submits: { sound: '薩伯密特斯', zh: '提交' },
  switch: { sound: '斯威奇', zh: '切換' },
  transfer: { sound: '川斯弗', zh: '傳送' },
  detect: { sound: '迪泰克特', zh: '偵測' },
  detects: { sound: '迪泰克茨', zh: '偵測' },
  empty: { sound: '恩普替', zh: '空盤' },
  mark: { sound: '馬克', zh: '對位點' },
  data: { sound: '戴塔', zh: '資料' },
  file: { sound: '發爾', zh: '檔案' },
  host: { sound: '吼斯特', zh: '主機' },
  done: { sound: '當', zh: '完成' },
  ready: { sound: '瑞迪', zh: '就緒' },
  ok: { sound: '歐K', zh: '正常' },
  now: { sound: '鬧', zh: '立刻' },
  here: { sound: '希爾', zh: '這裡' },
  high: { sound: '嗨', zh: '偏高' },
  low: { sound: '羅', zh: '偏低' },
  bad: { sound: '貝德', zh: '異常' },
  good: { sound: '古德', zh: '良好' },
  normal: { sound: '諾莫爾', zh: '正常' },
  stable: { sound: '斯特波', zh: '穩定' },
  motor: { sound: '摩特', zh: '馬達' },
  dry: { sound: '抓愛', zh: '乾式' },
  back: { sound: '貝克', zh: '恢復' },
  is: { sound: '伊斯', zh: '是' },
  are: { sound: '阿爾', zh: '是' },
};

const FUNCTION_WORDS = new Set([
  'the', 'a', 'an', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'and', 'or',
]);

/**
 * 為任意單字或英文片語取得精準「自然諧音 + KK 音標 + 精簡中文」
 */
function getChunkPhoneticMeta(
  rawPhrase: string,
  preferredZh?: string
): { sound: string; kk: string; zh: string } {
  const cleanedPhrase = cleanDisplayEnglish(rawPhrase).replace(/[.?!,;:"']+$/g, '').trim();
  if (!cleanedPhrase) {
    return { sound: '', kk: '', zh: preferredZh || '' };
  }

  const tokens = cleanedPhrase.split(/\s+/).filter(Boolean);
  const kk =
    tokens.length > 1
      ? getSentenceKKPhonetic(cleanedPhrase).replace(/\s*｜\s*/g, ' ')
      : getWordKKPhonetic(cleanedPhrase);

  const tokenSounds = tokens.map((tok) => {
    const key = tok.replace(/[^a-zA-Z0-9-]/g, '').toLowerCase();
    if (!key) return '';
    if (ELEMENTARY_WORD_GUIDE[key]) {
      return ELEMENTARY_WORD_GUIDE[key].sound;
    }
    const fromSentence = getMandarinPhoneticFromSentence(key)
      .replace(/[【】\[\]()（）]/g, '')
      .trim();
    if (fromSentence && fromSentence.toLowerCase() !== key) {
      return fromSentence;
    }
    const dict = lookupWordDefinition(key);
    return (
      (dict?.mandarinPhonetic || dict?.taiwanPhonetic || '')
        .replace(/[【】\[\]()（）\s-]/g, '')
        .trim() || tok
    );
  });

  const sound = tokenSounds.filter(Boolean).join(' · ');

  let zh = sanitizeSpokenChinese(preferredZh || '');
  if (!zh) {
    const meaningfulTokens = tokens.filter((t) => !FUNCTION_WORDS.has(t.toLowerCase()));
    const sourceTokens = meaningfulTokens.length > 0 ? meaningfulTokens : tokens;
    zh = sourceTokens
      .map((tok) => {
        const key = tok.replace(/[^a-zA-Z0-9-]/g, '').toLowerCase();
        if (ELEMENTARY_WORD_GUIDE[key]) return ELEMENTARY_WORD_GUIDE[key].zh.split('/')[0];
        const dict = lookupWordDefinition(key);
        const trans = (dict?.translation || '').split(/[/／、，,(（]/)[0].trim();
        return trans && trans !== '工程術語' ? trans : '';
      })
      .filter(Boolean)
      .join('');
  }

  return {
    sound: sound || cleanedPhrase,
    kk: kk || '',
    zh: zh || cleanedPhrase,
  };
}

/**
 * 檢查 fullLower 是否以 prefixLower 為開頭（以單字邊界比對，避免誤切）
 */
function stripLeadingPhrase(sentence: string, prefix: string): { matched: string; rest: string } | null {
  const s = sentence.trim();
  const p = prefix.trim();
  if (!s || !p) return null;
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const re = new RegExp(`^(${escaped})(?:\\s+|$)`, 'i');
  const m = s.match(re);
  if (!m) return null;
  return {
    matched: m[1].trim(),
    rest: s.slice(m[0].length).trim(),
  };
}

/**
 * 情境拆解學習法（取代舊版會破壞縮寫與文法的 3 字裁剪）：
 * 1. 100% 保留真實道地的英文原句（保留 2D / C4 / PLC / SECS / AOI / OCV / OCR / FOUP 與正確冠詞、動詞）
 * 2. 依原句結構精準拆解為 2~3 個一對一對齊的語塊（blocks），確保「畫面英文 = 發音英文 = 中文釋義 = KK 音標 = 自然諧音」
 * 3. 自動將動詞還原原形產生正確文法的 Please 禮貌實戰句
 */
function buildElementaryLessonPlan(
  item: PlaylistItem,
  sceneBackdrop: string,
  trackIndex: number
): ElementaryLessonPlan {
  const displayEn = cleanDisplayEnglish(item.english || '');
  const sentenceNoPunct = displayEn.replace(/[.?!]+$/, '').trim();
  const cleanZh = sanitizeSpokenChinese(item.chinese || '');

  const subjEn = cleanDisplayEnglish(item.cleanSvo.subjectEn || '');
  const subjZh = sanitizeSpokenChinese(item.cleanSvo.subjectZh || '');
  const verbEn = cleanDisplayEnglish(item.cleanSvo.verbEn || '');
  const verbZh = sanitizeSpokenChinese(item.cleanSvo.verbZh || '');
  const bridgeEn = cleanDisplayEnglish(item.cleanSvo.bridgeEn || '');
  const bridgeZh = sanitizeSpokenChinese(item.cleanSvo.bridgeZh || '');
  const objEn = cleanDisplayEnglish(item.cleanSvo.objectEn || '');
  const objZh = sanitizeSpokenChinese(item.cleanSvo.objectZh || '');

  const blocks: ElementaryBlock[] = [];
  let cursor = sentenceNoPunct;

  // 1. 若原句真的以明確主詞開頭（例如 "I test the sensor"、"The robot clamps the FOUP"、"He replaces the cylinder"）
  const subjMatch =
    subjEn && subjEn.toLowerCase() !== verbEn.toLowerCase()
      ? stripLeadingPhrase(cursor, subjEn)
      : null;

  if (subjMatch && subjMatch.rest.length > 0) {
    const meta = getChunkPhoneticMeta(subjMatch.matched, subjZh);
    blocks.push({
      stepLabel: '1. 主角 S',
      role: 'subject',
      en: subjMatch.matched,
      zh: meta.zh,
      kkPhonetic: meta.kk,
      taiwanSound: meta.sound,
    });
    cursor = subjMatch.rest;
  }

  // 2. 匹配動作動詞 V（從目前 cursor 開頭精準取出）
  let matchedVerb = '';
  const verbMatch = verbEn ? stripLeadingPhrase(cursor, verbEn) : null;
  if (verbMatch) {
    matchedVerb = verbMatch.matched;
    cursor = verbMatch.rest;
  } else if (cursor) {
    const firstSpace = cursor.indexOf(' ');
    if (firstSpace > 0) {
      matchedVerb = cursor.slice(0, firstSpace);
      cursor = cursor.slice(firstSpace + 1).trim();
    } else {
      matchedVerb = cursor;
      cursor = '';
    }
  }

  if (matchedVerb) {
    const stepNum = blocks.length + 1;
    const meta = getChunkPhoneticMeta(matchedVerb, verbZh);
    blocks.push({
      stepLabel: `${stepNum}. 動作 V`,
      role: 'verb',
      en: matchedVerb,
      zh: meta.zh,
      kkPhonetic: meta.kk,
      taiwanSound: meta.sound,
    });
  }

  // 3. 剩餘受詞與補充（保留完整目標，絕不丟掉 bridge 關鍵字如 "stop load"、"machine"、"control state"、"die jump"）
  if (cursor) {
    const isContentBridge =
      Boolean(bridgeEn) &&
      !FUNCTION_WORDS.has(bridgeEn.toLowerCase()) &&
      bridgeEn.toLowerCase() !== objEn.toLowerCase();

    // 若原本尚未超過 2 塊，且 bridge 與 object 皆為獨立實義詞（例如 "Press | stop load | now" 或 "Set | control state | remote"）
    const bridgeMatch = isContentBridge && blocks.length <= 1 ? stripLeadingPhrase(cursor, bridgeEn) : null;

    if (bridgeMatch && bridgeMatch.rest.length > 0) {
      const bMeta = getChunkPhoneticMeta(bridgeMatch.matched, bridgeZh);
      blocks.push({
        stepLabel: `${blocks.length + 1}. 目標 O`,
        role: 'object',
        en: bridgeMatch.matched,
        zh: bMeta.zh,
        kkPhonetic: bMeta.kk,
        taiwanSound: bMeta.sound,
      });

      const oMeta = getChunkPhoneticMeta(bridgeMatch.rest, objZh);
      blocks.push({
        stepLabel: `${blocks.length + 1}. 補充重點`,
        role: 'modifier',
        en: bridgeMatch.rest,
        zh: oMeta.zh,
        kkPhonetic: oMeta.kk,
        taiwanSound: oMeta.sound,
      });
    } else {
      // 合併為完整對象片語（例如 "the 2D code"、"the C4 bumps"、"the FOUP"、"OCV and OCR"、"machine initial"）
      let combinedObjZh = objZh;
      if (isContentBridge && bridgeZh && (!combinedObjZh || !combinedObjZh.includes(bridgeZh))) {
        combinedObjZh = `${bridgeZh}${combinedObjZh}`;
      }
      const oMeta = getChunkPhoneticMeta(cursor, combinedObjZh);
      blocks.push({
        stepLabel: `${blocks.length + 1}. 目標 O`,
        role: 'object',
        en: cursor,
        zh: oMeta.zh,
        kkPhonetic: oMeta.kk,
        taiwanSound: oMeta.sound,
      });
    }
  }

  // 保底：若極罕見句子無法拆出至少 2 塊，至少保留完整原句塊
  if (blocks.length === 0 && sentenceNoPunct) {
    const meta = getChunkPhoneticMeta(sentenceNoPunct, cleanZh);
    blocks.push({
      stepLabel: '核心金句',
      role: 'object',
      en: sentenceNoPunct,
      zh: cleanZh || meta.zh,
      kkPhonetic: meta.kk,
      taiwanSound: meta.sound,
    });
  }

  const simpleEnglish = displayEn || `${blocks.map((b) => b.en).join(' ')}.`;
  const simpleChinese = cleanZh || blocks.map((b) => b.zh).join('');

  // 4. 產生 100% 文法正確的「加一個 Please 禮貌請託句」（自動將 3rd-person -s 還原為原形動詞）
  const verbBlock = blocks.find((b) => b.role === 'verb');
  const postVerbBlocks = blocks.filter((b) => b.role === 'object' || b.role === 'modifier');
  const postVerbEn = postVerbBlocks.map((b) => b.en).join(' ').trim();
  const postVerbZh = postVerbBlocks.map((b) => b.zh).join('').trim();

  let easyUpgradeEn = '';
  let easyUpgradeTranslationZh = '';

  const isBeVerb = verbBlock ? /^(?:is|are|am|was|were)$/i.test(verbBlock.en) : false;

  if (verbBlock && !isBeVerb && postVerbEn) {
    const baseV = toBaseVerb(verbBlock.en);
    easyUpgradeEn = `Please ${baseV} ${postVerbEn}.`.replace(/\s+/g, ' ').trim();
    const politeCoreZh = stripChineseSubjectPrefix(simpleChinese) || `${verbBlock.zh}${postVerbZh}`;
    easyUpgradeTranslationZh = `請${politeCoreZh}。`;
  } else if (isBeVerb) {
    easyUpgradeEn = `Please confirm ${lowercasePhraseStart(sentenceNoPunct)}.`;
    easyUpgradeTranslationZh = `請確認${simpleChinese}。`;
  } else {
    easyUpgradeEn = `Please ${lowercasePhraseStart(sentenceNoPunct)}.`;
    easyUpgradeTranslationZh = `請${stripChineseSubjectPrefix(simpleChinese) || simpleChinese}。`;
  }

  const easyUpgradeZh = `前面加一個 Please，就變成「${easyUpgradeTranslationZh.replace(/。$/, '')}」，現場請同事幫忙超自然。`;

  // 5. 自然口語情境導入（像資深同事在副駕聊天，自言自語句集則啟動專屬實況轉播引導）
  const isSelfTalk = isSelfTalkLesson(item.rawLesson);
  const buddyIntros = [
    `開車放輕鬆，想像一下，${sceneBackdrop}，這時候想表達「${simpleChinese}」，先聽這句道地英文怎麼唸。`,
    `來，帶入一下現場畫面，${sceneBackdrop}，要跟同事說「${simpleChinese}」，我們拆開來聽超好記。`,
    `這句在現場非常實用，當${sceneBackdrop}，你想說「${simpleChinese}」，先跟著耳朵聽一次。`,
  ];
  const buddyIntroZh = isSelfTalk
    ? preprocessSpeechText(
        `試著跟著現在的動作，用英文轉播給自己聽！想說「${simpleChinese}」，先聽這句道地英文。`,
        false
      )
    : preprocessSpeechText(buddyIntros[trackIndex % buddyIntros.length], false);

  // 6. 逐塊對應的流暢中文統整（精準對應 2 塊或 3 塊，絕不硬湊不存在的第三拍）
  const beatLabels = ['第一塊', '第二塊', '第三塊', '第四塊'];
  const breakdownClause = blocks
    .map((b, i) => `${beatLabels[i] || `第${i + 1}塊`}是「${b.zh}」`)
    .join('，');
  const batchedBreakdownZh = preprocessSpeechText(
    `我們把這句拆成${blocks.length}塊記：${breakdownClause}，合起來順順講就是「${simpleChinese}」。`,
    false
  );

  const followAlongPrompts = [
    '換你跟著節奏大聲唸一遍，把每個字塊連起來講。',
    '來，試著自己順口講一次，唸順了在無塵室就能直接開口。',
    '換你開口跟讀一遍，專注把關鍵字的發音唸清楚。',
  ];
  const followAlongPromptZh = preprocessSpeechText(followAlongPrompts[trackIndex % followAlongPrompts.length], false);

  return {
    simpleEnglish,
    simpleChinese,
    blocks,
    easyUpgradeEn,
    easyUpgradeTranslationZh,
    easyUpgradeZh: preprocessSpeechText(easyUpgradeZh, false),
    buddyIntroZh,
    batchedBreakdownZh,
    followAlongPromptZh,
  };
}

/**
 * 將任意一筆晶圓設備教材轉換成「自然男聲微情境 + 精準語塊拆解 + 一句多用實戰變化」劇本
 */
export function buildDriveStoryScript(
  item: PlaylistItem,
  trackIndex: number = 0,
  totalTracks: number = 1
): DriveStoryScript {
  const safeTrackIndex = Number.isFinite(trackIndex) ? Math.max(0, Math.floor(trackIndex)) : 0;
  const safeTotalTracks = Number.isFinite(totalTracks) ? Math.max(1, Math.floor(totalTracks)) : 1;
  const combined = `${item.scenario} ${item.english} ${item.chinese}`.toLowerCase();
  const cleanScene = cleanScenarioLabel(item.scenario);
  const cleanZh = sanitizeSpokenChinese(item.chinese);
  const { verbEn, verbZh, bridgeEn, bridgeZh, objectEn, objectZh } = item.cleanSvo;

  let domain = 'general';
  let chapterTag = '無塵室現場應用';
  let sceneBackdrop = '剛巡檢到機台旁邊，正好要跟同事確認進度';

  const isSelfTalk = isSelfTalkLesson(item.rawLesson);
  if (isSelfTalk) {
    domain = 'self-talk';
    chapterTag = '🗣️ 自言自語';
    sceneBackdrop = '就在當下，把眼前正在做的動作直接用英文講給自己聽';
  } else if (combined.includes('log') || combined.includes('secs') || combined.includes('cim') || combined.includes('日誌') || combined.includes('通訊')) {
    domain = 'log';
    chapterTag = '日誌與連線查修';
    sceneBackdrop = '機台跟主機剛好不同步，你正盯著電腦翻查紀錄';
  } else if (combined.includes('manual') || combined.includes('initial') || combined.includes('stop load') || combined.includes('recipe') || combined.includes('操作') || combined.includes('復歸') || combined.includes('上料')) {
    domain = 'panel';
    chapterTag = '機台面板操作';
    sceneBackdrop = '你正站在觸控螢幕前準備調機收尾，要精準操作面板';
  } else if (combined.includes('aoi') || combined.includes('jump') || combined.includes('result map') || combined.includes('present') || combined.includes('placement') || combined.includes('bump') || combined.includes('substrate') || combined.includes('golden') || combined.includes('光學') || combined.includes('跳晶') || combined.includes('錫球') || combined.includes('基板')) {
    domain = 'aoi';
    chapterTag = 'AOI 光學檢測實戰';
    sceneBackdrop = '光學檢測機剛抓到一個異常訊號，現場馬上要處理';
  } else if (combined.includes('foup') || combined.includes('arm') || combined.includes('robot') || combined.includes('wafer') || combined.includes('傳送') || combined.includes('手臂')) {
    domain = 'foup';
    chapterTag = '晶圓傳送與手臂';
    sceneBackdrop = '晶圓盒剛上載，機械手臂正準備取片';
  } else if (combined.includes('vacuum') || combined.includes('chamber') || combined.includes('pressure') || combined.includes('pump') || combined.includes('真空') || combined.includes('腔體')) {
    domain = 'vacuum';
    chapterTag = '真空腔體巡檢';
    sceneBackdrop = '腔體正在抽真空，你盯著壓力表準備跟班長回報';
  } else if (combined.includes('rf') || combined.includes('plasma') || combined.includes('match') || combined.includes('power') || combined.includes('電漿') || combined.includes('射頻')) {
    domain = 'rf';
    chapterTag = 'RF 電漿調校';
    sceneBackdrop = '電漿剛啟動，反射功率稍微跳動了一下';
  } else if (combined.includes('mfc') || combined.includes('gas') || combined.includes('flow') || combined.includes('valve') || combined.includes('氣體') || combined.includes('閥門')) {
    domain = 'gas';
    chapterTag = '氣體流量與閥門';
    sceneBackdrop = '氣體管路開始供氣，你正在核對流量跟閥門狀態';
  } else if (combined.includes('alarm') || combined.includes('error') || combined.includes('hold') || combined.includes('handover') || combined.includes('警報') || combined.includes('交接')) {
    domain = 'alarm';
    chapterTag = '警報排除與交接';
    sceneBackdrop = '換班前機台跳出提醒，你正要清楚交接給下一班';
  }

  const epNum = safeTrackIndex + 1;
  const episodeTitle = isSelfTalk ? `🗣️ 自言自語 ${epNum} · ${cleanScene}` : `實戰 ${epNum} · ${cleanScene}`;

  // 第 1 拍：自然口語情境引入
  const openingStyles = [
    `想像一下，${sceneBackdrop}，這時想表達「${cleanZh}」，先聽道地英文怎麼說。`,
    `現場情境：${sceneBackdrop}，當你要講「${cleanZh}」，英文這樣說最自然。`,
    `帶入一下畫面，${sceneBackdrop}，要跟同事說「${cleanZh}」，來聽聽看。`,
  ];
  const openingNarration = isSelfTalk
    ? `試著跟著現在的動作，用英文轉播給自己聽！想表達「${cleanZh}」，先聽一次道地英文。`
    : openingStyles[safeTrackIndex % openingStyles.length];

  // 情境語塊拆解法（預設輕鬆學習模式，確保每個語塊 100% 與真實英文原句逐字對齊）
  const elementary = buildElementaryLessonPlan(item, sceneBackdrop, safeTrackIndex);

  // 第 2 拍：中英聲道完全分離的核心字塊拆解（直接由已對齊原句的 elementary.blocks 產生，杜絕漏字、重複 the/and 或殘留句點）
  const rawTrick = (item.rawLesson?.memory_trick || '')
    .replace(/^\d+字極簡句[:：]?\s*/g, '')
    .replace(/極簡\s*\d+\s*字句[:：]?\s*/g, '')
    .trim();
  const cleanTrick = sanitizeSpokenChinese(rawTrick);

  const breakdownSegments: StorySpeechSegment[] = [];
  let breakdownNarration = '';

  const elemVerb = elementary.blocks.find((b) => b.role === 'verb');
  const elemTargets = elementary.blocks.filter((b) => b.role === 'object' || b.role === 'modifier');
  const displayVerbEn = elemVerb ? cleanDisplayEnglish(elemVerb.en) : cleanDisplayEnglish(verbEn || '');
  const displayTargetEn = elemTargets.length > 0
    ? elemTargets.map((b) => cleanDisplayEnglish(b.en)).filter(Boolean).join(' ').trim()
    : cleanDisplayEnglish(objectEn || '');
  const cleanVerbZh = sanitizeSpokenChinese(elemVerb?.zh || verbZh || '');
  const cleanTargetZh = sanitizeSpokenChinese(
    elemTargets.length > 0
      ? elemTargets.map((b) => b.zh).filter(Boolean).join('')
      : objectZh || ''
  );

  if (displayVerbEn && displayTargetEn) {
    breakdownNarration = `抓兩個關鍵字，${displayVerbEn} 代表${cleanVerbZh || '動作'}，搭配 ${displayTargetEn}，也就是${cleanTargetZh || '目標'}。`;
    breakdownSegments.push({
      text: `${displayVerbEn} ${displayTargetEn}`.replace(/\s+/g, ' ').trim(),
      lang: 'en-US',
      bufferAfterMs: 140,
    });
    breakdownSegments.push({
      text: preprocessSpeechText(
        `前面是${cleanVerbZh || '動作'}，後面是${cleanTargetZh || '目標'}，兩個合起來就是${cleanZh}。`,
        false
      ),
      lang: 'zh-TW',
      bufferAfterMs: 160,
    });
  } else {
    const pureChineseTrick =
      cleanTrick && !/[a-zA-Z]/.test(cleanTrick) && cleanTrick.length <= 30
        ? `這句意思是，${cleanZh}。小提醒，${cleanTrick}。`
        : `這句很直覺，就是${cleanZh}。`;
    breakdownNarration = pureChineseTrick;
    breakdownSegments.push({
      text: preprocessSpeechText(pureChineseTrick, false),
      lang: 'zh-TW',
      bufferAfterMs: 160,
    });
  }

  // 第 3 拍：一句多用（實戰變化運用，附精準中文翻譯）
  const variations = buildPracticalVariations(item);

  // 第 4 拍：老外同事提問 ➔ 開口接話練習
  const colleagueDialogue = buildColleagueDialogue(item, domain, safeTrackIndex);

  // 第 5 拍：輕鬆簡短收尾
  const closingCues = [
    '最後再聽一次自然原速，讓語感留在耳朵裡。',
    '再順一次原速英文，下次現場就能脫口而出。',
    '最後原速收尾，把節奏記起來。',
  ];
  const closingCue = closingCues[safeTrackIndex % closingCues.length];

  const storyCardSummary = `${sceneBackdrop}——先拆解核心語塊掌握發音，再延伸現場實戰句型。`;

  return {
    chapterTag: `${chapterTag} (${epNum}/${safeTotalTracks})`,
    episodeTitle,
    openingNarration: preprocessSpeechText(openingNarration, false),
    breakdownNarration: preprocessSpeechText(breakdownNarration, false),
    breakdownSegments: breakdownSegments.filter((seg) => seg.text.trim().length > 0),
    variations,
    colleagueDialogue,
    closingCue: preprocessSpeechText(closingCue, false),
    storyCardSummary,
    elementary,
  };
}

/**
 * 取得某集故事實戰多運用需要預載快取的語音清單（支援開車預先快取零延遲）
 */
export function getStoryPrefetchTargets(
  item: PlaylistItem,
  trackIndex: number,
  totalTracks: number,
  elementaryMode: boolean = true
): Array<{ text: string; lang: 'en-US' | 'zh-TW' }> {
  const story = buildDriveStoryScript(item, trackIndex, totalTracks);
  const targets: Array<{ text: string; lang: 'en-US' | 'zh-TW' }> = [];

  if (elementaryMode) {
    if (story.elementary.buddyIntroZh) {
      targets.push({ text: story.elementary.buddyIntroZh, lang: 'zh-TW' });
    }
    if (story.elementary.simpleEnglish) {
      targets.push({ text: story.elementary.simpleEnglish, lang: 'en-US' });
    }
    story.elementary.blocks.forEach((b) => {
      if (b.en) targets.push({ text: b.en, lang: 'en-US' });
    });
    if (story.elementary.batchedBreakdownZh) {
      targets.push({ text: story.elementary.batchedBreakdownZh, lang: 'zh-TW' });
    }
    if (story.elementary.easyUpgradeEn) {
      targets.push({ text: story.elementary.easyUpgradeEn, lang: 'en-US' });
    }
    return targets;
  }

  if (story.openingNarration) {
    targets.push({ text: story.openingNarration, lang: 'zh-TW' });
  }
  story.breakdownSegments.forEach((seg) => {
    if (seg.text) targets.push({ text: seg.text, lang: seg.lang });
  });
  story.variations.forEach((v) => {
    if (v.chineseCue) targets.push({ text: preprocessSpeechText(v.chineseCue, false), lang: 'zh-TW' });
    if (v.english) targets.push({ text: v.english, lang: 'en-US' });
  });
  if (story.colleagueDialogue.promptZh) {
    targets.push({ text: preprocessSpeechText(story.colleagueDialogue.promptZh, false), lang: 'zh-TW' });
  }
  if (story.colleagueDialogue.questionEn) {
    targets.push({ text: story.colleagueDialogue.questionEn, lang: 'en-US' });
  }
  if (story.closingCue) {
    targets.push({ text: story.closingCue, lang: 'zh-TW' });
  }
  return targets;
}

/**
 * 抽出該句最核心的英文焦點短語（直接由真實原句精準切片，絕不重複 the/and 或夾雜殘留句點）
 */
export function buildFocusEnglishPhrase(item: PlaylistItem): string {
  const displayFull = cleanDisplayEnglish(item.english).replace(/[.?!]+$/, '').trim();
  if (!displayFull) return '';

  const { subjectEn, verbEn } = item.cleanSvo;

  // 若句子以明確主詞開頭（如 "I test the sensor" / "The robot clamps the FOUP"），切出主詞後的「動詞＋對象」核心片語
  if (subjectEn && subjectEn.toLowerCase() !== (verbEn || '').toLowerCase()) {
    const stripped = stripLeadingPhrase(displayFull, subjectEn);
    if (stripped && stripped.rest.length > 0) {
      return stripped.rest;
    }
  }

  // 若句子為祈使句（如 "Check the jump sensor" / "Run OCV and OCR"），切出動詞後的核心受詞片語作為聽力焦點
  if (verbEn) {
    const strippedVerb = stripLeadingPhrase(displayFull, verbEn);
    if (strippedVerb && strippedVerb.rest.length > 0) {
      return strippedVerb.rest;
    }
  }

  const words = displayFull.split(/\s+/).filter(Boolean);
  if (words.length >= 3) {
    return words.slice(1).join(' ');
  }
  return displayFull;
}

/**
 * 從課程清單建構單一對應、清晰明確的隨身聽播放清單
 */
export function buildDrivePlaylist(lessons: Lesson[]): PlaylistItem[] {
  if (!lessons || lessons.length === 0) return [];

  return lessons.map((lesson) => {
    const eng = lesson.english_sentence || '';
    const chi = lesson.chinese_translation || '';
    const pho = lesson.phonetic_taiwan || '';
    const subj = lesson.components?.subject || '';
    const act = lesson.components?.action || '';
    const obj = lesson.components?.object || '';
    const bri = lesson.components?.bridge || '';

    const s = extractBilingualComponent(subj);
    const v = extractBilingualComponent(act);
    const o = extractBilingualComponent(obj);
    const b = extractBilingualComponent(bri);

    return {
      lessonId: lesson.id,
      scenario: lesson.scenario || '無塵室實戰情境',
      english: eng,
      chinese: chi,
      taiwanPhonetic: pho,
      rawLesson: lesson,
      svo: {
        subject: subj,
        verb: act,
        object: obj,
        bridge: bri,
      },
      cleanSvo: {
        subjectEn: s.english,
        subjectZh: s.chinese,
        verbEn: v.english,
        verbZh: v.chinese,
        objectEn: o.english,
        objectZh: o.chinese,
        bridgeEn: b.english,
        bridgeZh: b.chinese,
      },
    };
  });
}

export function getCleanSpeechSegments(item: PlaylistItem) {
  return {
    english: cleanDisplayEnglish(item.english),
    spokenEnglish: cleanEnglishText(item.english),
    chinese: preprocessSpeechText(item.chinese || '', false),
    phonetic: prepareTaiwanPhoneticForSpeech(item.taiwanPhonetic || ''),
    scenarioZh: preprocessSpeechText(cleanScenarioLabel(item.scenario), false),
    focusEnglish: buildFocusEnglishPhrase(item),
  };
}

/**
 * 透過 AudioScheduler 執行排程語音播放（含語音預處理與強制 Buffer Time）
 */
export function speakAsync(
  text: string,
  lang: 'en-US' | 'en-GB' | 'zh-TW',
  speed: number = 0.75,
  isCancelled?: () => boolean,
  bufferAfterMs: number = 420,
  pitch?: number
): Promise<void> {
  return globalAudioScheduler.enqueue(text, lang, speed, bufferAfterMs, isCancelled, pitch);
}

/**
 * 清空佇列並停止播放
 */
export function clearSpeechQueue(): void {
  globalAudioScheduler.clear();
}

/**
 * 可精準即時中斷的間隔停頓延遲（採用真實系統時鐘 Date.now()，防止背景分頁 / 鎖屏節流造成數十秒卡死）
 */
export function sleepWithCancel(ms: number, isCancelled?: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0 || (isCancelled && isCancelled())) {
      resolve();
      return;
    }

    const deadline = Date.now() + ms;
    let settled = false;
    let mainTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelCheckInterval: ReturnType<typeof setInterval> | null = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (mainTimer) {
        clearTimeout(mainTimer);
        mainTimer = null;
      }
      if (cancelCheckInterval) {
        clearInterval(cancelCheckInterval);
        cancelCheckInterval = null;
      }
      resolve();
    };

    mainTimer = setTimeout(finish, ms);

    if (isCancelled) {
      cancelCheckInterval = setInterval(() => {
        if (isCancelled() || Date.now() >= deadline) {
          finish();
        }
      }, 40);
    }
  });
}
