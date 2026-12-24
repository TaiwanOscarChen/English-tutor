/**
 * FSE Studio Pronunciation Coach & Warm Companion Engine ($0 Pure Frontend)
 * - 台式發音地雷嘴型小抄（th / v-f / r-l / 長短母音 / 字尾氣音）
 * - 英文節奏大小點標記（重音內容字 ● vs 輕虛字 ·）
 * - 長單字音節拆拍引擎（>= 3 音節分拍慢唸 + 完整順唸）
 * - 卡關語意半句拆解（兩半 + 500ms 停頓）
 * - 10 秒混淆音耳朵體操題庫
 * - 台灣有溫度防重複鼓勵語池
 */

export interface MouthTipResult {
  id: 'th' | 'vf' | 'rl' | 'vowel' | 'ending';
  badge: string;
  triggerWord: string;
  tipZh: string;
}

export interface RhythmToken {
  raw: string;
  clean: string;
  stressed: boolean;
}

export interface LongSyllableWord {
  word: string;
  syllables: string[];
}

export interface MinimalPairItem {
  id: string;
  left: { word: string; kk: string; zh: string };
  right: { word: string; kk: string; zh: string };
  focusTag: string;
  mouthTipZh: string;
}

const WEAK_FUNCTION_WORDS = new Set([
  'a', 'an', 'the',
  'to', 'in', 'on', 'at', 'of', 'for', 'by', 'with', 'from', 'into', 'onto', 'as', 'up', 'out',
  'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
  'do', 'does', 'did', 'have', 'has', 'had',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
  'and', 'or', 'but', 'so', 'if', 'that', 'than', 'then',
  'i', 'me', 'my', 'you', 'your', 'he', 'him', 'his', 'she', 'her', 'it', 'its',
  'we', 'us', 'our', 'they', 'them', 'their',
  "i'm", "it's", "we're", "you're", "he's", "she's", "that's", "there's", "let's",
]);

const LONG_SYLLABLE_DICT: Record<string, string[]> = {
  temperature: ['tem', 'per', 'a', 'ture'],
  selective: ['se', 'lec', 'tive'],
  rehearsal: ['re', 'hear', 'sal'],
  thermocouple: ['ther', 'mo', 'cou', 'ple'],
  calibrate: ['cal', 'i', 'brate'],
  calibrated: ['cal', 'i', 'bra', 'ted'],
  calibration: ['cal', 'i', 'bra', 'tion'],
  generator: ['gen', 'er', 'a', 'tor'],
  alignment: ['a', 'lign', 'ment'],
  parameter: ['pa', 'ram', 'e', 'ter'],
  parameters: ['pa', 'ram', 'e', 'ters'],
  equipment: ['e', 'quip', 'ment'],
  controller: ['con', 'trol', 'ler'],
  inspection: ['in', 'spec', 'tion'],
  vibration: ['vi', 'bra', 'tion'],
  conditioner: ['con', 'di', 'tion', 'er'],
  immediately: ['im', 'me', 'di', 'ate', 'ly'],
  production: ['pro', 'duc', 'tion'],
  measurement: ['mea', 'sure', 'ment'],
  resolution: ['res', 'o', 'lu', 'tion'],
  position: ['po', 'si', 'tion'],
  procedure: ['pro', 'ce', 'dure'],
  maintenance: ['main', 'te', 'nance'],
  optical: ['op', 'ti', 'cal'],
  cylinder: ['cyl', 'in', 'der'],
  particle: ['par', 'ti', 'cle'],
  particles: ['par', 'ti', 'cles'],
  operator: ['op', 'er', 'a', 'tor'],
  detector: ['de', 'tec', 'tor'],
  monitor: ['mon', 'i', 'tor'],
  monitoring: ['mon', 'i', 'tor', 'ing'],
  engineer: ['en', 'gi', 'neer'],
  engineering: ['en', 'gi', 'neer', 'ing'],
  indicator: ['in', 'di', 'ca', 'tor'],
  emergency: ['e', 'mer', 'gen', 'cy'],
  customer: ['cus', 'to', 'mer'],
  component: ['com', 'po', 'nent'],
  components: ['com', 'po', 'nents'],
  tomorrow: ['to', 'mor', 'row'],
  together: ['to', 'ge', 'ther'],
  battery: ['bat', 'ter', 'y'],
  memory: ['mem', 'o', 'ry'],
  delivery: ['de', 'liv', 'er', 'y'],
  remember: ['re', 'mem', 'ber'],
  afternoon: ['af', 'ter', 'noon'],
  saturday: ['sat', 'ur', 'day'],
  computer: ['com', 'pu', 'ter'],
  actually: ['ac', 'tu', 'al', 'ly'],
  probably: ['prob', 'a', 'bly'],
  definitely: ['def', 'i', 'nite', 'ly'],
  different: ['dif', 'fer', 'ent'],
  important: ['im', 'por', 'tant'],
  understand: ['un', 'der', 'stand'],
  expensive: ['ex', 'pen', 'sive'],
  comfortable: ['com', 'fort', 'a', 'ble'],
  restaurant: ['res', 'tau', 'rant'],
  hospital: ['hos', 'pi', 'tal'],
  nitrogen: ['ni', 'tro', 'gen'],
  helium: ['he', 'li', 'um'],
  viscosity: ['vis', 'cos', 'i', 'ty'],
  interlock: ['in', 'ter', 'lock'],
  semiconductor: ['sem', 'i', 'con', 'duc', 'tor'],
  photolithography: ['pho', 'to', 'li', 'thog', 'ra', 'phy'],
  camera: ['cam', 'er', 'a'],
  sequence: ['se', 'quence'],
  verify: ['ver', 'i', 'fy'],
  verifies: ['ver', 'i', 'fies'],
  uploaded: ['up', 'load', 'ed'],
  recovery: ['re', 'cov', 'er', 'y'],
  cleaning: ['clean', 'ing'],
  everything: ['ev', 'ery', 'thing'],
  anything: ['an', 'y', 'thing'],
  everyone: ['ev', 'ery', 'one'],
  overtime: ['o', 'ver', 'time'],
  convenient: ['con', 've', 'nient'],
  recommend: ['rec', 'om', 'mend'],
  delicious: ['de', 'li', 'cious'],
  afternooner: ['af', 'ter', 'noon'],
  available: ['a', 'vail', 'a', 'ble'],
  reservation: ['res', 'er', 'va', 'tion'],
  direction: ['di', 'rec', 'tion'],
  accident: ['ac', 'ci', 'dent'],
  attention: ['at', 'ten', 'tion'],
  experience: ['ex', 'pe', 'ri', 'ence'],
  communicate: ['com', 'mu', 'ni', 'cate'],
  communication: ['com', 'mu', 'ni', 'ca', 'tion'],
  automatic: ['au', 'to', 'mat', 'ic'],
  manually: ['man', 'u', 'al', 'ly'],
  regularly: ['reg', 'u', 'lar', 'ly'],
  carefully: ['care', 'ful', 'ly'],
  normally: ['nor', 'mal', 'ly'],
  already: ['al', 'read', 'y'],
  another: ['an', 'oth', 'er'],
  continue: ['con', 'tin', 'ue'],
  problem: ['prob', 'lem'],
};

const LONG_VOWEL_WORDS = new Set([
  'need', 'clean', 'heat', 'feel', 'reel', 'read', 'keep', 'seat', 'beam', 'screen',
  'leak', 'leave', 'sleep', 'check', 'deep', 'meet', 'green', 'speed', 'sheet', 'seal',
  'beat', 'cheap', 'deal', 'meal', 'peak', 'reach', 'teach', 'week', 'wheel',
]);

const SHORT_VOWEL_WORDS = new Set([
  'hit', 'fit', 'bit', 'sit', 'ship', 'slip', 'pick', 'fix', 'big', 'live',
  'bad', 'bed', 'man', 'men', 'pan', 'pen', 'fill', 'still', 'mill', 'bill', 'pin',
]);

/**
 * 1. 台式發音地雷嘴型小抄（每句精準給 1 句超白話中文嘴型／舌位提示）
 */
export function detectTaiwanPronunciationTip(sentence: string): MouthTipResult | null {
  if (!sentence || !sentence.trim()) return null;
  const words = sentence
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-zA-Z']+|[^a-zA-Z']+$/g, ''))
    .filter((w) => w.length >= 2);

  if (words.length === 0) return null;

  // 1) TH 咬舌音（優先抓實詞 th，避免幾乎每句都有 the 蓋掉 v/f、r/l 等重點提示）
  const thWord = words.find((w) => /th/i.test(w) && w.toLowerCase() !== 'the');
  if (thWord) {
    const isVoiced = /^(this|that|these|those|they|them|their|there|with|other|another|together|smooth)/i.test(thWord);
    return {
      id: 'th',
      badge: 'TH 咬舌音',
      triggerWord: thWord,
      tipZh: isVoiced
        ? `「${thWord}」的 th：舌尖輕輕夾在上下門牙中間，同時喉嚨震動送氣，不要唸成「得」或「茲」。`
        : `「${thWord}」的 th：舌尖輕咬在上下門牙中間輕吹氣，不要唸成「斯」。`,
    };
  }

  // 2) V / F 咬下唇音
  const vfWord = words.find((w) => /[vf]/i.test(w));
  if (vfWord) {
    const hasV = /v/i.test(vfWord);
    return {
      id: 'vf',
      badge: hasV ? 'V 咬唇震動' : 'F 輕咬下唇',
      triggerWord: vfWord,
      tipZh: hasV
        ? `「${vfWord}」有 v：上排門牙輕碰下嘴唇並震動喉嚨，不要唸成「ㄨ」或「ㄅ」。`
        : `「${vfWord}」有 f：上門牙輕輕搭在下嘴唇吹出氣流，嘴唇不要完全閉起來。`,
    };
  }

  // 3) 長短母音（ee/ea vs i，a vs e）
  const vowelWord = words.find((w) => {
    const low = w.toLowerCase();
    return LONG_VOWEL_WORDS.has(low) || SHORT_VOWEL_WORDS.has(low);
  });
  if (vowelWord) {
    const low = vowelWord.toLowerCase();
    const isLong = LONG_VOWEL_WORDS.has(low);
    return {
      id: 'vowel',
      badge: '長短母音',
      triggerWord: vowelWord,
      tipZh: isLong
        ? `「${vowelWord}」是長母音：嘴角微微向兩旁拉開像微笑，音拖滿一拍再收尾。`
        : `「${vowelWord}」是短母音：嘴巴放鬆乾脆短促收住，不要拖長才不會聽成別的字。`,
    };
  }

  // 4) R / L 舌位對比
  const rlWord = words.find((w) => /[rl]/i.test(w) && w.length >= 3);
  if (rlWord) {
    const hasL = /l/i.test(rlWord);
    const endsWithL = /l[e]?$/i.test(rlWord);
    return {
      id: 'rl',
      badge: hasL ? 'L 舌尖頂上齒' : 'R 捲舌不碰頂',
      triggerWord: rlWord,
      tipZh: endsWithL
        ? `「${rlWord}」字尾 L：唸完母音後舌尖記得輕抬頂住上排門牙後方，不要直接吞成「歐」。`
        : hasL
        ? `「${rlWord}」的 L：舌尖明確頂住上排門牙後方再放開，發音會更清脆。`
        : `「${rlWord}」的 R：雙唇微微向前嘟起，舌尖往後捲起懸空，千萬別碰到上顎。`,
    };
  }

  // 5) 字尾氣音 t / d / k / s / p
  const endingWord = words.find((w) => /[tdksp]$/i.test(w) && w.length >= 3);
  if (endingWord) {
    const tail = endingWord.slice(-1).toLowerCase();
    return {
      id: 'ending',
      badge: `字尾氣音 -${tail}`,
      triggerWord: endingWord,
      tipZh: `「${endingWord}」字尾有 ${tail}：收尾輕輕吐出一小口氣交代尾音就好，不要整顆吞掉，也別多唸成「${tail === 't' ? '特' : tail === 'd' ? '德' : tail === 'k' ? '克' : tail === 'p' ? '普' : '斯'}」。`,
    };
  }

  // 6) 若整句只含 the 這個 th 虛詞，最後才補充 the 輕咬舌提示
  const theFallback = words.find((w) => w.toLowerCase() === 'the');
  if (theFallback) {
    return {
      id: 'th',
      badge: 'TH 咬舌音',
      triggerWord: theFallback,
      tipZh: `「${theFallback}」的 th：舌尖輕輕碰一下上下門牙之間快速帶過，不要重唸成「勒」。`,
    };
  }

  return null;
}

/**
 * 3. 英文節奏大小點視覺化（重音實詞 ● vs 輕虛字 ·）
 */
export function getEnglishRhythmTokens(sentence: string): RhythmToken[] {
  if (!sentence || !sentence.trim()) return [];
  const rawTokens = sentence.trim().split(/\s+/).filter(Boolean);
  const tokens: RhythmToken[] = rawTokens.map((raw) => {
    const clean = raw.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
    const isWeak = !clean || WEAK_FUNCTION_WORDS.has(clean);
    return {
      raw,
      clean,
      stressed: !isWeak,
    };
  });
  // Ensure at least one word in very short function-only phrases gets a main beat
  if (tokens.length > 0 && tokens.every((t) => !t.stressed)) {
    tokens[tokens.length - 1].stressed = true;
  }
  return tokens;
}

/**
 * 啟發式音節切分（針對未收錄字典的長單字）
 */
function heuristicSplitSyllables(rawWord: string): string[] {
  const clean = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return [];
  if (LONG_SYLLABLE_DICT[clean]) return LONG_SYLLABLE_DICT[clean];
  if (clean.length < 7) return [clean];

  // Count vowel groups (ignoring silent trailing 'e' unless ending in 'le')
  const body = clean.endsWith('e') && !clean.endsWith('le') ? clean.slice(0, -1) : clean;
  const matches = body.match(/[aeiouy]+/g);
  if (!matches || matches.length < 3) return [clean];

  const chunks: string[] = [];
  const regex = /[^aeiouy]*[aeiouy]+(?:[^aeiouy](?=[^aeiouy]))?/g;
  let m: RegExpExecArray | null;
  let lastIndex = 0;
  while ((m = regex.exec(clean)) !== null) {
    if (m[0]) {
      chunks.push(m[0]);
      lastIndex = regex.lastIndex;
    }
  }
  if (lastIndex < clean.length && chunks.length > 0) {
    chunks[chunks.length - 1] += clean.slice(lastIndex);
  }
  return chunks.length >= 3 ? chunks : [clean];
}

/**
 * 4. 取得句中所有 >= 3 音節長單字（供「分拍唸」按鈕使用）
 */
export function getLongSyllableWords(sentence: string): LongSyllableWord[] {
  if (!sentence || !sentence.trim()) return [];
  const seen = new Set<string>();
  const results: LongSyllableWord[] = [];

  const tokens = sentence
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, ''))
    .filter((w) => w.length >= 6);

  for (const token of tokens) {
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    const syllables = heuristicSplitSyllables(token);
    if (syllables.length >= 3) {
      seen.add(key);
      results.push({ word: token, syllables });
    }
  }
  return results;
}

/**
 * 6a. 卡關自動拆半句（依標點或語意介系詞／動詞邊界切為兩段）
 */
export function splitSentenceIntoTwoHalves(sentence: string): [string, string] | null {
  const cleaned = sentence.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  const words = cleaned.split(' ');
  if (words.length < 2) return null;
  if (words.length === 2) return [words[0], words[1]];

  // 1) Check comma / semicolon near center
  const punctIdx = words.findIndex((w, i) => i >= 1 && i < words.length - 1 && /[,;—–]$/.test(w));
  if (punctIdx >= 1 && punctIdx < words.length - 1) {
    return [words.slice(0, punctIdx + 1).join(' '), words.slice(punctIdx + 1).join(' ')];
  }

  // 2) Semantic phrase boundary closest to midpoint
  const BOUNDARY_WORDS = new Set([
    'to', 'for', 'with', 'on', 'in', 'at', 'from', 'about', 'before', 'after',
    'when', 'if', 'and', 'or', 'but', 'because', 'the', 'a', 'an', 'my', 'your', 'this', 'that',
  ]);
  const mid = words.length / 2;
  let bestIdx = -1;
  let bestDist = Infinity;

  for (let i = 1; i < words.length - 1; i++) {
    const low = words[i].toLowerCase().replace(/[^a-z']/g, '');
    if (BOUNDARY_WORDS.has(low)) {
      const dist = Math.abs(i - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
  }

  const splitAt = bestIdx >= 1 ? bestIdx : Math.ceil(words.length / 2);
  return [words.slice(0, splitAt).join(' '), words.slice(splitAt).join(' ')];
}

/**
 * 5. 10 秒「混淆音耳朵體操」精選台灣人易混淆對比組
 */
export const MINIMAL_PAIR_EAR_GYM_ITEMS: MinimalPairItem[] = [
  {
    id: 'light-right',
    left: { word: 'light', kk: '[laɪt]', zh: '光線／輕的' },
    right: { word: 'right', kk: '[raɪt]', zh: '右邊／正確' },
    focusTag: 'L vs R',
    mouthTipZh: 'light 舌尖要頂上排門牙後方；right 嘟嘴捲舌、舌尖懸空不碰上顎。',
  },
  {
    id: 'lock-rock',
    left: { word: 'lock', kk: '[lɑk]', zh: '上鎖／鎖具' },
    right: { word: 'rock', kk: '[rɑk]', zh: '岩石／搖滾' },
    focusTag: 'L vs R',
    mouthTipZh: 'lock 開頭舌尖先頂住牙背再放下；rock 嘴唇先微嘟捲舌再張開。',
  },
  {
    id: 'heat-hit',
    left: { word: 'heat', kk: '[hit]', zh: '加熱／高溫' },
    right: { word: 'hit', kk: '[hɪt]', zh: '撞擊／按下' },
    focusTag: '長 i vs 短 ɪ',
    mouthTipZh: 'heat 嘴角拉開微笑拉長 1 拍；hit 嘴巴放鬆短促唸完立刻收住。',
  },
  {
    id: 'bad-bed',
    left: { word: 'bad', kk: '[bæd]', zh: '壞的／異常' },
    right: { word: 'bed', kk: '[bɛd]', zh: '床／機台底座' },
    focusTag: '大口 æ vs 小口 ɛ',
    mouthTipZh: 'bad 嘴巴上下張大（可放進兩根手指）；bed 嘴巴輕輕微開就好。',
  },
  {
    id: 'fill-feel',
    left: { word: 'fill', kk: '[fɪl]', zh: '填滿／補充' },
    right: { word: 'feel', kk: '[fil]', zh: '感覺／覺得' },
    focusTag: '短 ɪ vs 長 i',
    mouthTipZh: 'fill 短促收尾再頂 L；feel 微笑拉長「費—歐」的母音再頂 L。',
  },
  {
    id: 'check-jack',
    left: { word: 'check', kk: '[tʃɛk]', zh: '檢查／確認' },
    right: { word: 'jack', kk: '[dʒæk]', zh: '千斤頂／插孔' },
    focusTag: '無聲 ch vs 有聲 j',
    mouthTipZh: 'check 只有氣音不震喉、嘴微開；jack 喉嚨要震動且嘴巴張大。',
  },
  {
    id: 'live-leave',
    left: { word: 'live', kk: '[lɪv]', zh: '居住／即時' },
    right: { word: 'leave', kk: '[liv]', zh: '離開／留下' },
    focusTag: '短 ɪ vs 長 i',
    mouthTipZh: 'live 短促乾脆、咬下唇收 v；leave 微笑把母音拉長再輕咬下唇。',
  },
  {
    id: 'thin-sin',
    left: { word: 'thin', kk: '[θɪn]', zh: '薄的（晶圓薄）' },
    right: { word: 'sin', kk: '[sɪn]', zh: '罪過' },
    focusTag: 'TH vs S',
    mouthTipZh: 'thin 舌尖輕夾在門牙間吹氣；sin 舌頭藏在牙齒後方送氣。',
  },
];

/**
 * 6b. 有溫度台灣鼓勵短語池（防連續重複）
 */
const WARM_TAIWAN_ENCOURAGEMENTS: Record<'general' | 'quiz' | 'shadow' | 'halfsplit', string[]> = {
  general: [
    '很順喔！節奏聽起來越來越自然了！',
    '太讚了，剛剛那句已經變你的了！',
    '穩穩練最有效，耳朵真的越來越靈！',
    '漂亮！咬字跟停頓都抓得剛剛好！',
    '超棒的，每天累積這幾句其實進步超快！',
    '聽起來超有自信，繼續保持這個節奏！',
    '厲害耶，這句唸起來很有母語感喔！',
    '辛苦了，這樣慢慢磨耳朵最不會忘！',
  ],
  quiz: [
    '耳朵超靈！一眼就聽出差別了！',
    '答對囉！混淆音完全騙不了你！',
    '準到不行！剛剛那題反應超快！',
    '太強了，這組發音細節你已經抓到了！',
    '沒錯！就是這個音，聽力越來越敏銳囉！',
  ],
  shadow: [
    '回音跟讀完成！大腦剛剛已經記下這句的旋律囉！',
    '很穩喔！先聽、回音、再開口，這招記憶最深！',
    '節奏跟上了！剛剛那句開口超順！',
    '超棒！就算剛開始慢一點，嘴巴已經在記肌肉記憶了！',
  ],
  halfsplit: [
    '拆成兩半慢慢唸是不是輕鬆很多？再順一次就穩了！',
    '先半句、再整句，卡關的句子這樣最容易收服！',
    '很好喔！兩段都過關了，等等連起來就會超順口！',
  ],
};

const recentEncouragements: string[] = [];

export function getWarmTaiwanEncouragement(
  category: 'general' | 'quiz' | 'shadow' | 'halfsplit' = 'general'
): string {
  const pool = WARM_TAIWAN_ENCOURAGEMENTS[category] || WARM_TAIWAN_ENCOURAGEMENTS.general;
  const fresh = pool.filter((msg) => !recentEncouragements.includes(msg));
  const candidates = fresh.length > 0 ? fresh : pool;
  const picked = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
  recentEncouragements.push(picked);
  if (recentEncouragements.length > 5) {
    recentEncouragements.shift();
  }
  return picked;
}

/**
 * 15 分鐘駕車連播防疲勞溫和中文語音提示
 */
export const DRIVE_15_MIN_REST_VOICE_ZH =
  '已經專心聽滿十五分鐘囉，今天的累積非常足夠了，記得讓耳朵和眼睛適度休息一下，明天我們再一起輕鬆聊英文！';
