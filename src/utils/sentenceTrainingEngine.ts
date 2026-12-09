import { Lesson } from '../types';
import {
  cleanComponentText,
  getMandarinPhoneticFromSentence,
  isImperativeSentence,
} from './lessonSentenceHelper';
import { lookupWordDefinition, getWordKKPhonetic } from './wordDictionary';
import { getStressedSyllableParts } from './syllableStress';

export interface BackchainingStep {
  stepNum: number;
  addedWord: string;
  previousTail: string;
  fullText: string;
  homophone: string;
  kk: string;
}

export interface SnowballStage {
  stageNum: number;
  label: string;
  subLabel: string;
  sentence: string;
  /** Lowercase normalized words newly added in this stage (highlighted in UI) */
  addedWords: string[];
  chineseNote: string;
}

export interface ClozeExercise {
  targetKind: 'verb' | 'object';
  beforeBlank: string;
  afterBlank: string;
  trailingPunct: string;
  answer: string;
  /** Hint 1: First letter + underscores + letter count, e.g. "P _ _ _ _ (5 字母)" */
  hint1FirstLetter: string;
  /** Hint 2: Syllables + KK + Homophone + Chinese meaning */
  hint2SyllableMeaning: {
    syllables: string;
    kk: string;
    homophone: string;
    meaning: string;
  };
  choices: string[];
}

export interface ContextTriggerPrompt {
  sceneBadge: string;
  scenarioPrompt: string;
  hintTip: string;
}

const stripTrailingPunct = (str: string) => str.replace(/[.,!?;:]+$/g, '').trim();

const lowerFirstIfNotAcronym = (str: string): string => {
  const trimmed = str.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/^([A-Za-z0-9'-]+)(.*)$/);
  if (!match) return trimmed;
  const first = match[1];
  const rest = match[2];
  const keepCase =
    first === 'I' ||
    first.startsWith("I'") ||
    /^[A-Z0-9]{2,}(?:-[A-Za-z0-9]+)?$/.test(first) ||
    /^[A-Z]-/.test(first);
  return keepCase ? trimmed : `${first.charAt(0).toLowerCase()}${first.slice(1)}${rest}`;
};

const capitalizeFirst = (str: string): string => {
  const trimmed = str.trim();
  if (!trimmed) return '';
  return `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}`;
};

const normalizeWordKey = (token: string): string =>
  token.replace(/^[^a-zA-Z0-9-]+|[^a-zA-Z0-9-]+$/g, '').toLowerCase();

const getCleanHomophone = (text: string): string =>
  getMandarinPhoneticFromSentence(text)
    .replace(/^【\s*|\s*】$/g, '')
    .trim();

const getCleanKK = (text: string): string => {
  const words = stripTrailingPunct(text).split(/\s+/).filter(Boolean);
  return words
    .map((w) => {
      const clean = w.replace(/^[^a-zA-Z0-9-]+|[^a-zA-Z0-9-]+$/g, '');
      if (!clean) return '';
      const def = lookupWordDefinition(clean);
      const raw = def?.kkPhonetic || getWordKKPhonetic(clean, def?.ipa) || '';
      return raw.replace(/ˋ/g, 'ˈ').replace(/͵/g, 'ˌ').replace(/^\[|\]$/g, '');
    })
    .filter(Boolean)
    .join(' ');
};

/**
 * 1. 倒推連讀法（Backchaining）
 * 從句尾往回一步步疊加詞塊：
 * 例：Purge the chamber. ->
 *   Step 1: chamber.
 *   Step 2: the chamber.
 *   Step 3: Purge the chamber.
 */
export function buildBackchainingSteps(sentence: string): BackchainingStep[] {
  const raw = (sentence || '').trim();
  if (!raw) return [];
  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const steps: BackchainingStep[] = [];
  for (let startIdx = words.length - 1; startIdx >= 0; startIdx--) {
    const addedWord = words[startIdx];
    const previousTail = startIdx < words.length - 1 ? words.slice(startIdx + 1).join(' ') : '';
    const fullText = words.slice(startIdx).join(' ');
    steps.push({
      stepNum: steps.length + 1,
      addedWord,
      previousTail,
      fullText,
      homophone: getCleanHomophone(fullText),
      kk: getCleanKK(fullText),
    });
  }
  return steps;
}

/**
 * 2. 雪球擴句法（Sentence Snowball）
 * 動態展示當前句型如何從 2~3 字核心骨幹，逐步擴展成標準句、禮貌現場句與完整交接句。
 */
export function buildSnowballStages(
  sentence: string,
  chinese: string,
  components: { subject: string; action: string; bridge?: string; object: string }
): SnowballStage[] {
  const trimmed = (sentence || '').trim();
  const isQuestion = trimmed.endsWith('?');
  const endPunct = isQuestion ? '?' : '.';
  const baseBody = stripTrailingPunct(trimmed);
  const imperative = isImperativeSentence(trimmed);

  const sub = cleanComponentText(components.subject);
  const act = cleanComponentText(components.action);
  const br = cleanComponentText(components.bridge || '');
  const obj = cleanComponentText(components.object);

  const zhClean = (chinese || '').replace(/[。！？.!?]+$/g, '').trim();

  // Stage 1: 核心骨幹 (strip bridge/determiner to reveal bare skeleton)
  let stage1Sentence = '';
  let stage2Added: string[] = [];

  if (imperative) {
    const bareObj = obj.replace(/^(the|a|an|this|that)\s+/i, '').trim() || obj;
    const objWords = bareObj.split(/\s+/).filter(Boolean);
    const coreObj = objWords.length > 2 ? objWords.slice(-2).join(' ') : bareObj;
    stage1Sentence = `${capitalizeFirst(act)} ${coreObj}${endPunct}`.replace(/\s+/g, ' ');
    stage2Added = br
      ? br.split(/\s+/).map(normalizeWordKey).filter(Boolean)
      : objWords.slice(0, Math.max(0, objWords.length - 2)).map(normalizeWordKey);
  } else if (sub && act && obj) {
    const bareSub = sub.replace(/^(the|a|an|this|that)\s+/i, '').trim() || sub;
    const bareObj = obj.replace(/^(the|a|an|this|that)\s+/i, '').trim() || obj;
    stage1Sentence = `${capitalizeFirst(bareSub)} ${act} ${bareObj}${endPunct}`.replace(/\s+/g, ' ');
    const s1Keys = new Set(stripTrailingPunct(stage1Sentence).split(/\s+/).map(normalizeWordKey));
    stage2Added = baseBody
      .split(/\s+/)
      .map(normalizeWordKey)
      .filter((k) => k && !s1Keys.has(k));
  } else {
    const words = baseBody.split(/\s+/).filter(Boolean);
    stage1Sentence = `${words.slice(0, Math.max(2, words.length - 1)).join(' ')}${endPunct}`;
    stage2Added = words.slice(-1).map(normalizeWordKey);
  }

  // If stage1 accidentally identical to stage2, drop trailing word or article to still show growth
  if (stripTrailingPunct(stage1Sentence).toLowerCase() === baseBody.toLowerCase()) {
    const words = baseBody.split(/\s+/).filter(Boolean);
    if (words.length >= 3) {
      stage1Sentence = `${words[0]} ${words[words.length - 1]}${endPunct}`;
      stage2Added = words.slice(1, -1).map(normalizeWordKey);
    }
  }

  // Stage 2: 標準句
  const stage2Sentence = `${baseBody}${endPunct}`;

  // Stage 3: 禮貌現場句
  let stage3Sentence = '';
  let stage3Added: string[] = [];
  let stage3Note = '';

  if (imperative) {
    if (/^please\b/i.test(baseBody)) {
      stage3Sentence = `${baseBody}, please${endPunct}`;
      stage3Added = ['please'];
      stage3Note = '加上禮貌語氣，現場請同仁協助更順耳';
    } else {
      stage3Sentence = `Please ${lowerFirstIfNotAcronym(baseBody)}${endPunct}`;
      stage3Added = ['please'];
      stage3Note = `句首加 Please → 現場禮貌請託：「請${zhClean}」`;
    }
  } else if (isQuestion) {
    stage3Sentence = `Could you confirm: ${lowerFirstIfNotAcronym(baseBody)}?`;
    stage3Added = ['could', 'you', 'confirm'];
    stage3Note = `加上 Could you confirm → 禮貌確認機台資訊`;
  } else if (/^(I|We)\b/i.test(baseBody)) {
    const restAfterSubj = baseBody.replace(/^(I|We)\s+/i, '');
    const subjWord = /^we\b/i.test(baseBody) ? 'We' : 'I';
    stage3Sentence = `${subjWord} will ${lowerFirstIfNotAcronym(restAfterSubj)}${endPunct}`;
    stage3Added = ['will'];
    stage3Note = `加上 will → 主動回報即將執行的動作`;
  } else {
    stage3Sentence = `Currently, ${lowerFirstIfNotAcronym(baseBody)}${endPunct}`;
    stage3Added = ['currently'];
    stage3Note = `句首加 Currently → 專業口報目前設備狀態`;
  }

  // Stage 4: 完整交接句 (avoid duplicating "now" if already present)
  const hasNow = /\bnow\b/i.test(stage3Sentence);
  const stage3Body = stripTrailingPunct(stage3Sentence);
  let stage4Sentence = '';
  let stage4Added: string[] = [];
  let stage4Note = '';

  if (imperative) {
    if (hasNow) {
      stage4Sentence = `${stage3Body} right away.`;
      stage4Added = ['right', 'away'];
      stage4Note = '補上時間副詞 right away，明確交代優先順序';
    } else {
      stage4Sentence = `${stage3Body} now.`;
      stage4Added = ['now'];
      stage4Note = `句尾加 now → 完整無塵室即時交接指令`;
    }
  } else if (isQuestion) {
    stage4Sentence = `${stage3Body} right now?`;
    stage4Added = ['right', 'now'];
    stage4Note = '加上 right now → 確認當前即時狀態';
  } else if (hasNow) {
    stage4Sentence = `${stage3Body} for shift handover.`;
    stage4Added = ['for', 'shift', 'handover'];
    stage4Note = '加上 for shift handover → 完整交班標準匯報';
  } else {
    stage4Sentence = `${stage3Body} now.`;
    stage4Added = ['now'];
    stage4Note = '句尾加 now → 標註即時進度，交接零誤會';
  }

  return [
    {
      stageNum: 1,
      label: '核心骨幹',
      subLabel: '先抓關鍵動作與目標',
      sentence: stage1Sentence,
      addedWords: stripTrailingPunct(stage1Sentence).split(/\s+/).map(normalizeWordKey),
      chineseNote: '去掉虛詞，一眼看懂最核心的動作與零件',
    },
    {
      stageNum: 2,
      label: '標準句',
      subLabel: '補齊語法橋樑',
      sentence: stage2Sentence,
      addedWords: stage2Added,
      chineseNote: zhClean || '本單元標準無塵室短句',
    },
    {
      stageNum: 3,
      label: '禮貌現場句',
      subLabel: '加上現場語氣詞',
      sentence: stage3Sentence,
      addedWords: stage3Added,
      chineseNote: stage3Note,
    },
    {
      stageNum: 4,
      label: '完整交接句',
      subLabel: '加上時間／交班收尾',
      sentence: stage4Sentence,
      addedWords: stage4Added,
      chineseNote: stage4Note,
    },
  ];
}

const VERB_DISTRACTOR_POOL = [
  'purge', 'check', 'clean', 'reset', 'align', 'replace', 'inspect',
  'calibrate', 'verify', 'adjust', 'scan', 'tune', 'lock', 'test', 'open', 'stop'
];

const NOUN_DISTRACTOR_POOL = [
  'chamber', 'sensor', 'valve', 'wafer', 'nozzle', 'interlock', 'pump',
  'motor', 'robot', 'laser', 'pad', 'scrubber', 'barcode', 'report', 'filter', 'alarm'
];

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 3. 漸進提示克漏字（Cloze Active Recall）
 * 每次只挖 1 個最核心的「動詞 (V)」或「關鍵設備名詞 (O)」，並提供 3 階漸進提示與 4 選 1 選項。
 */
export function buildClozeExercise(
  sentence: string,
  _chinese: string,
  components: { subject: string; action: string; bridge?: string; object: string },
  targetKind: 'verb' | 'object' = 'verb'
): ClozeExercise {
  const raw = (sentence || '').trim();
  const tokens = raw.split(/\s+/).filter(Boolean);
  const actWords = cleanComponentText(components.action).split(/\s+/).filter(Boolean);
  const objWords = cleanComponentText(components.object).split(/\s+/).filter(Boolean);

  // Locate target token index inside the sentence
  let targetIdx = 0;
  if (targetKind === 'verb') {
    const primaryAct = (actWords[actWords.length - 1] || actWords[0] || '').toLowerCase();
    const found = tokens.findIndex((t) => normalizeWordKey(t) === primaryAct);
    targetIdx = found >= 0 ? found : 0;
  } else {
    // Pick the most salient noun (usually the last word of object)
    const primaryObj = (objWords[objWords.length - 1] || '').toLowerCase();
    const found = tokens.findIndex((t) => normalizeWordKey(t) === primaryObj);
    targetIdx = found >= 0 ? found : Math.max(0, tokens.length - 1);
  }

  const rawTarget = tokens[targetIdx] || tokens[0] || 'check';
  const punctMatch = rawTarget.match(/([.,!?;:]+)$/);
  const trailingPunct = punctMatch ? punctMatch[1] : '';
  const cleanAnswer = rawTarget.replace(/[.,!?;:]+$/g, '');

  const beforeBlank = tokens.slice(0, targetIdx).join(' ');
  const afterBlank = tokens.slice(targetIdx + 1).join(' ');

  // Hint 1: First letter + underscores + character count
  const letters = cleanAnswer.split('');
  const maskedChars = letters
    .map((ch, idx) => {
      if (idx === 0 || ch === '-') return ch;
      return '_';
    })
    .join(' ');
  const hint1FirstLetter = `${maskedChars} (${cleanAnswer.replace(/-/g, '').length} 字母)`;

  // Hint 2: Syllables + KK + Homophone + Chinese meaning
  const def = lookupWordDefinition(cleanAnswer);
  const stressedParts = getStressedSyllableParts(cleanAnswer);
  const syllables = stressedParts
    ? stressedParts.map((p) => p.text).join('·')
    : def?.syllables || cleanAnswer;
  const kk = (def?.kkPhonetic || getWordKKPhonetic(cleanAnswer, def?.ipa) || '')
    .replace(/ˋ/g, 'ˈ')
    .replace(/͵/g, 'ˌ');
  const homophone = getCleanHomophone(cleanAnswer);
  const meaning =
    def?.translation
      ?.replace(/\s*[\(（][^\)）]*[\)）]/g, '')
      .split('/')[0]
      .trim() || (targetKind === 'verb' ? '核心動作' : '關鍵零件');

  // Build 4 deterministic choices preserving capitalization of the answer slot
  const isCapitalized = /^[A-Z]/.test(cleanAnswer) && !/^[A-Z0-9]{2,}$/.test(cleanAnswer);
  const pool = targetKind === 'verb' ? VERB_DISTRACTOR_POOL : NOUN_DISTRACTOR_POOL;
  const filteredPool = pool.filter((w) => w.toLowerCase() !== cleanAnswer.toLowerCase());
  const seedBase = deterministicHash(`${raw}-${targetKind}`);
  const distractors: string[] = [];
  for (let i = 0; i < filteredPool.length && distractors.length < 3; i++) {
    const pick = filteredPool[(seedBase + i * 5) % filteredPool.length];
    if (!distractors.some((d) => d.toLowerCase() === pick.toLowerCase())) {
      distractors.push(isCapitalized ? capitalizeFirst(pick) : pick);
    }
  }
  const allChoices = [cleanAnswer, ...distractors];
  // Deterministic shuffle
  for (let i = allChoices.length - 1; i > 0; i--) {
    const j = deterministicHash(`${raw}-${targetKind}-${i}`) % (i + 1);
    const tmp = allChoices[i];
    allChoices[i] = allChoices[j];
    allChoices[j] = tmp;
  }

  return {
    targetKind,
    beforeBlank,
    afterBlank,
    trailingPunct,
    answer: cleanAnswer,
    hint1FirstLetter,
    hint2SyllableMeaning: {
      syllables,
      kk,
      homophone,
      meaning,
    },
    choices: allChoices,
  };
}

interface ScenarioRule {
  pattern: RegExp;
  badge: string;
  prompt: (zhClean: string) => string;
  tip: string;
}

const FAB_CONTEXT_RULES: ScenarioRule[] = [
  {
    pattern: /\bpurge\b.*\bchamber\b/i,
    badge: 'PM 復機前吹掃',
    prompt: () => 'PM 換完管路準備復機，要請同仁先吹掃腔體清除殘留氣體，你會脫口說出哪一句？',
    tip: '提示：祈使句直接從動詞「吹掃」開頭（3 個字）',
  },
  {
    pattern: /\breplace\b.*\bo-?ring\b/i,
    badge: '真空密封件保養',
    prompt: () => '開腔檢查發現腔蓋密封環已硬化龜裂，要請夥伴立刻更換 O 型環，你會怎麼說？',
    tip: '提示：動作「更換」＋橋樑＋密封件名稱',
  },
  {
    pattern: /\bclean\b.*\bnozzle\b/i,
    badge: '噴嘴結晶保養',
    prompt: () => '製程噴嘴口出現微粒結晶堆積影響均勻度，要請同仁先清潔噴嘴，你會怎麼開口？',
    tip: '提示：祈使句 3 個字，直接從「清潔」開始',
  },
  {
    pattern: /\breset\b.*\binterlock\b/i,
    badge: '安全連鎖復歸',
    prompt: () => '安全門確認關閉且異常排除完畢，要請夥伴重置安全連鎖開關，你會怎麼說？',
    tip: '提示：動作「重置」＋橋樑＋安全互鎖',
  },
  {
    pattern: /\bjump sensor\b/i,
    badge: 'AOI 感測器排查',
    prompt: () => '機台入料時出現跳晶異常警示，現場要立即確認跳晶感測器狀態，你會怎麼說？',
    tip: '提示：從「檢查」開頭，帶出跳晶感測器',
  },
  {
    pattern: /\bjig\b/i,
    badge: '治具定位校正',
    prompt: () => '光學機台準備進入校正程序，需要先放上 JIG 定位治具板，你會怎麼指令？',
    tip: '提示：從「放置」開始說起',
  },
  {
    pattern: /\blight\b/i,
    badge: 'AOI 光源調校',
    prompt: () => '檢測影像對比偏暗、抓不到邊緣，需要調整光學檢測光源亮度，你會怎麼回報？',
    tip: '提示：關鍵動作「調整（微調）」搭配「光源」',
  },
  {
    pattern: /\b2d\b|\bbarcode\b/i,
    badge: '批號條碼核對',
    prompt: () => '晶圓盒剛送到 Loadport，開跑前要先掃描條碼確認批號帳務，你會怎麼說？',
    tip: '提示：關鍵動詞「掃描」＋條碼',
  },
  {
    pattern: /\bc4\b|\bbump/i,
    badge: '覆晶錫球檢測',
    prompt: () => '這批先進封裝基板懷疑有錫球缺漏，要請同仁重點檢查 C4 覆晶錫球，你會怎麼說？',
    tip: '提示：從「檢查」開頭＋ C4 bumps',
  },
  {
    pattern: /\bunderfill\b/i,
    badge: '底膠填縫檢測',
    prompt: () => '封裝點膠站送來的晶粒邊緣疑似溢膠，要確認底膠塗佈狀態，你會怎麼開口？',
    tip: '提示：3 個字祈使句，先講動作再接底膠',
  },
  {
    pattern: /\bplc\b/i,
    badge: 'PLC 控制器巡檢',
    prompt: () => '機台卡在等待訊號畫面，需要立即確認 PLC 控制器的連線與運作狀態，你會怎麼說？',
    tip: '提示：鎖定關鍵詞 PLC 與 status',
  },
  {
    pattern: /\bgolden sample\b/i,
    badge: '黃金樣本驗證',
    prompt: () => '機台剛修完準備 Release，依 SOP 必須先跑一片黃金標準樣本驗證準確度，你會怎麼說？',
    tip: '提示：動詞「測試」＋黃金樣本',
  },
  {
    pattern: /\bsecs\b/i,
    badge: 'CIM / SECS 通訊排查',
    prompt: () => '廠務主機回報帳務未上傳，需要調出 SECS 通訊日誌追查封包，你會怎麼說？',
    tip: '提示：搭配 SECS log 說出排查動作',
  },
  {
    pattern: /\bmanual mode\b/i,
    badge: '手動調機模式',
    prompt: () => '要進入單步機構排查前，必須先把機台從自動切換成手動模式，你會怎麼交代？',
    tip: '提示：切換（Switch）＋ to ＋手動模式',
  },
  {
    pattern: /\bremote\b/i,
    badge: '恢復遠端自動派工',
    prompt: () => '修機驗證全部過關，準備把機台交回 CIM 自動派工，需要切回遠端連線模式，你會怎麼說？',
    tip: '提示：把控制狀態設定為 remote',
  },
  {
    pattern: /\balarm\b|\berror\b|\bcode\b/i,
    badge: '跳機警報初判',
    prompt: () => '無塵室黃燈亮起、蜂鳴器作響，趕到機台前第一步要確認警報代碼與紀錄，你會怎麼說？',
    tip: '提示：鎖定檢查／讀取警報代碼或紀錄',
  },
  {
    pattern: /\bvacuum\b|\bleak\b/i,
    badge: '真空測漏排除',
    prompt: () => '抽真空時間明顯拉長、壓力降不下來，懷疑管路有微漏，向值班主管說明處理動作，你會怎麼說？',
    tip: '提示：鎖定修復／排除洩漏的關鍵字',
  },
  {
    pattern: /\bvalve\b|\bgas\b|\bpipe\b/i,
    badge: '氣體管路安全管控',
    prompt: () => '進場保養前要確認氣體閥門狀態與管路安全，向搭檔確認動作時你會怎麼說？',
    tip: '提示：先講動作，再指定那個閥門／管路',
  },
  {
    pattern: /\bpump\b|\boil\b|\blube\b/i,
    badge: '真空幫浦保養',
    prompt: () => 'Sub-fab 巡檢發現乾式幫浦異常／油位偏低，交接保養作業時你會怎麼開口？',
    tip: '提示：結合幫浦／潤滑油關鍵字直接講出處置',
  },
  {
    pattern: /\brobot\b|\bwafer\b|\bfoup\b/i,
    badge: '手臂傳片與晶圓盒',
    prompt: () => '傳片手臂剛完成定位校正或夾取晶圓盒，向產線帶班工程師回報狀態時你會怎麼說？',
    tip: '提示：抓住手臂／晶圓／FOUP 核心名詞',
  },
  {
    pattern: /\bmotor\b|\blaser\b|\bplasma\b|\bscrubber\b|\bpad\b/i,
    badge: '核心製程模組維護',
    prompt: (zhClean) => `現場剛輪到這台機台的關鍵模組保養，需要向工程師明確表達「${zhClean}」，你會脫口說出哪一句？`,
    tip: '提示：套用「主角＋動作＋目標」或直接動詞開頭',
  },
  {
    pattern: /\bpower\b|\bbreaker\b/i,
    badge: '電源異常復歸',
    prompt: () => '機台瞬間壓降跳脫，確認安全無虞後要處理電源重置與供電穩定，你會怎麼說？',
    tip: '提示：圍繞電源（power）或斷路器（breaker）',
  },
  {
    pattern: /\bparticle\b|\bcount\b/i,
    badge: '微塵粒子驗證',
    prompt: () => '復機測片剛掃完雷射表面掃描，要核對微塵顆粒計數是否達標，你會怎麼說？',
    tip: '提示：鎖定檢查／驗證計數（count / particles）',
  },
  {
    pattern: /\breport\b|\blog\b/i,
    badge: '交班紀錄與報告',
    prompt: (zhClean) => `維修告一段落、準備與下一班交接，需要完成「${zhClean}」，你會怎麼向主管口報？`,
    tip: '提示：先說動作（儲存／提交／匯出／檢查）＋報告或日誌',
  },
];

/**
 * 4. 無塵室情境反射題（Context Trigger）
 * 動態為全站 69 個單元的每一句產生「不劇透英文」的真實廠區情境反射題。
 */
export function buildContextTrigger(
  lesson: Lesson,
  sentence: string,
  chinese: string,
  components: { subject: string; action: string; bridge?: string; object: string }
): ContextTriggerPrompt {
  const zhClean = (chinese || lesson.chinese_translation || '').replace(/[。！？.!?]+$/g, '').trim();
  const imperative = isImperativeSentence(sentence);
  const wordCount = stripTrailingPunct(sentence).split(/\s+/).filter(Boolean).length;

  for (const rule of FAB_CONTEXT_RULES) {
    if (rule.pattern.test(sentence)) {
      return {
        sceneBadge: rule.badge,
        scenarioPrompt: rule.prompt(zhClean),
        hintTip: rule.tip,
      };
    }
  }

  // Clean scenario title without English spoilers
  const cleanScenario = (lesson.scenario || '')
    .replace(/[A-Za-z0-9/_-]+/g, '')
    .replace(/公開光學檢測單元\s*[·・]?/g, '')
    .replace(/🎬|【[^】]*】|情境：/g, '')
    .replace(/[()（）·・]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const hasSubj = Boolean(cleanComponentText(components.subject));
  const structureHint = imperative
    ? `提示：祈使句（共 ${wordCount} 字），省略主詞直接從動作開頭`
    : hasSubj
    ? `提示：共 ${wordCount} 字，依序說出「主角 → 動作 → 目標」`
    : `提示：簡短 ${wordCount} 字現場口報句`;

  const scenarioPrompt = cleanScenario
    ? `正在無塵室處理「${cleanScenario}」作業，現場要立刻表達「${zhClean}」，你會脫口說出哪一句？`
    : `無塵室現場交接中，需要立刻向同事表達「${zhClean}」，你會脫口說出哪一句？`;

  return {
    sceneBadge: cleanScenario || '無塵室即時交接',
    scenarioPrompt,
    hintTip: structureHint,
  };
}
