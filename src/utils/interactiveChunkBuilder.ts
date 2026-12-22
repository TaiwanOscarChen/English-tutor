/**
 * FSE Studio 多元互動學英文核心演算法工具（100% 純前端 $0 靜態運作）
 *
 * 支援：
 *  - 模式 2：角色扮演（英文骨架提示遮罩）
 *  - 模式 3：拼句積木（3~6 塊防重複亂序積木拆解）
 *  - 模式 5：詞塊替換造句（嚴格遵守 domain: 'fab' | 'life' | 'hobby' 語境隔離）
 *  - 可選免費語音辨識（SpeechRecognition 逐字綠／黃比對評分）
 */

export type SentenceDomain = 'fab' | 'life' | 'hobby';

export interface TapBuildBlock {
  id: string;
  text: string;
  orderIndex: number;
}

export interface SwappableChunkOption {
  id: string;
  en: string;
  zh: string;
  tag: string;
  fullEn: string;
  fullZh: string;
}

export interface SwappableSentenceModel {
  domain: SentenceDomain;
  headEn: string;
  headZh: string;
  tailEn: string;
  tailZh: string;
  originalFullEn: string;
  originalFullZh: string;
  swaps: SwappableChunkOption[];
}

export interface SpokenWordComparison {
  token: string;
  clean: string;
  matched: boolean;
}

export interface SpeechComparisonResult {
  words: SpokenWordComparison[];
  matchedCount: number;
  totalCount: number;
  scorePct: number;
}

const HOBBY_KEYWORDS =
  /\b(fish|fishing|rod|reel|bait|lure|hook|cast|tide|harbor|motorcycle|bike|scooter|chain|brake|oil|engine|tire|wrench|helmet|ramen|steak|bbq|coffee|noodle|soup|menu|fry|grill|kitchen|gadget|battery|router|speaker|laptop|gpu|camera|drone|camping|tent|hike)\b/i;

const FAB_KEYWORDS =
  /\b(wafer|foup|aoi|smt|pcb|chamber|sensor|valve|pump|recipe|lot|alarm|interlock|cleanroom|robot|aligner|loadport|load\s*port|vacuum|pressure|nozzle|solder|reflow|feeder|conveyor|camera|lens|focus|calibration|calibrate|pm|loto|defect|bridge|tombstone|misalignment|inspection|tool|station|handler|chuck|stage)\b/i;

/**
 * 自動偵測句子所屬語境領域（若已顯式提供 domain 則嚴格遵守）
 */
export function inferSentenceDomain(
  english: string,
  chinese: string = '',
  explicitDomain?: SentenceDomain
): SentenceDomain {
  if (explicitDomain === 'fab' || explicitDomain === 'life' || explicitDomain === 'hobby') {
    return explicitDomain;
  }
  const combined = `${english} ${chinese}`;
  if (HOBBY_KEYWORDS.test(english) || /釣魚|魚餌|魚竿|浮標|潮汐|重機|機車|機油|煞車|輪胎|拉麵|牛排|夜市|咖啡|露營|相機|電腦|筆電/.test(combined)) {
    return 'hobby';
  }
  if (FAB_KEYWORDS.test(english) || /晶圓|腔體|機台|感測器|閥門|幫浦|無塵室|光學|焊點|錫膏|產線|警報|校準|卡匣|保養/.test(combined)) {
    return 'fab';
  }
  return 'life';
}

function deterministicHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 模式 3「拼句積木」：將任意英文短句切分為 3~6 塊好按的積木，並做非原順序的確定性亂序
 */
export function buildTapToBuildBlocks(englishSentence: string): {
  ordered: TapBuildBlock[];
  shuffled: TapBuildBlock[];
} {
  const cleaned = String(englishSentence || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return { ordered: [], shuffled: [] };
  }

  const rawWords = cleaned.split(' ').filter(Boolean);
  let chunks: string[] = [];

  if (rawWords.length <= 6) {
    chunks = rawWords;
  } else {
    // 超過 6 字時合併成 4~6 塊自然片語積木，確保手機大拇指好按不雜亂
    const targetBlocks = rawWords.length >= 10 ? 6 : 5;
    const baseSize = Math.floor(rawWords.length / targetBlocks);
    let extra = rawWords.length % targetBlocks;
    let cursor = 0;
    for (let i = 0; i < targetBlocks && cursor < rawWords.length; i++) {
      const take = baseSize + (extra > 0 ? 1 : 0);
      if (extra > 0) extra--;
      chunks.push(rawWords.slice(cursor, cursor + take).join(' '));
      cursor += take;
    }
  }

  const ordered: TapBuildBlock[] = chunks.map((text, idx) => ({
    id: `blk-${idx}-${text.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    text,
    orderIndex: idx,
  }));

  if (ordered.length <= 1) {
    return { ordered, shuffled: [...ordered] };
  }

  // 確定性 Fisher-Yates 亂序（保證與原順序不同）
  const shuffled = [...ordered];
  let seed = deterministicHash(cleaned) || 1337;
  for (let i = shuffled.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  const isSameOrder = shuffled.every((item, idx) => item.orderIndex === idx);
  if (isSameOrder && shuffled.length >= 2) {
    const first = shuffled.shift()!;
    shuffled.push(first);
  }

  return { ordered, shuffled };
}

/**
 * 模式 2「角色扮演」：遮罩關鍵實詞骨架提示（保留冠詞、介系詞、開頭字母與字長）
 */
const FUNCTION_WORDS = new Set([
  'i', 'you', 'we', 'he', 'she', 'it', 'they', 'my', 'your', 'our', 'the', 'a', 'an',
  'is', 'are', 'am', 'was', 'were', 'be', 'to', 'of', 'in', 'on', 'at', 'for', 'with',
  'and', 'or', 'but', 'please', 'let', 'me', 'us', 'this', 'that', 'here', 'there', 'now',
]);

export function buildEnglishSkeletonHint(englishSentence: string): string {
  const words = String(englishSentence || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return words.map((w) => `${w[0]}${'_'.repeat(Math.max(2, w.length - 1))}`).join(' ');
  }

  let maskedCount = 0;
  const result = words.map((word, idx) => {
    const clean = word.replace(/[^A-Za-z]/g, '').toLowerCase();
    const punct = word.match(/[.,?!]+$/)?.[0] || '';
    const stem = word.replace(/[.,?!]+$/, '');
    if (
      clean.length >= 4 &&
      !FUNCTION_WORDS.has(clean) &&
      (idx % 2 === 1 || maskedCount < 2)
    ) {
      maskedCount++;
      return `${stem[0]}${'_'.repeat(Math.min(5, Math.max(2, stem.length - 1)))}${punct}`;
    }
    return word;
  });

  if (maskedCount === 0 && words.length > 0) {
    const last = words[words.length - 1];
    result[result.length - 1] = `${last[0]}____`;
  }

  return result.join(' ');
}

/**
 * 模式 5「詞塊替換造句 (Chunking)」：嚴格遵守 domain 隔離的替換資料庫
 */
const DOMAIN_SWAP_CHUNKS: Record<
  SentenceDomain,
  Array<{ en: string; zh: string; tag: string }>
> = {
  fab: [
    { en: 'the optical sensor', zh: '光學感測器', tag: '廠區 AOI' },
    { en: 'the vacuum valve', zh: '真空閥門', tag: '廠區氣動' },
    { en: 'the solder joint', zh: '焊點位置', tag: 'SMT 檢測' },
    { en: 'the feeder alignment', zh: '供料器對位', tag: '產線校準' },
    { en: 'the camera focus', zh: '鏡頭焦距', tag: '光學對焦' },
    { en: 'the wafer stage', zh: '晶圓載台', tag: '機台模組' },
  ],
  life: [
    { en: 'the front door', zh: '前門', tag: '居家生活' },
    { en: 'the bus stop', zh: '公車站牌', tag: '日常通勤' },
    { en: 'the coffee cup', zh: '咖啡杯', tag: '日常生活' },
    { en: 'the train schedule', zh: '火車時刻表', tag: '通勤出行' },
    { en: 'the shopping list', zh: '採買清單', tag: '超市日常' },
    { en: 'the weather report', zh: '天氣預報', tag: '生活資訊' },
  ],
  hobby: [
    { en: 'the fishing reel', zh: '釣魚捲線器', tag: '釣魚裝備' },
    { en: 'the brake pad', zh: '煞車來令片', tag: '重機保養' },
    { en: 'the engine oil', zh: '機油油量', tag: '車輛 DIY' },
    { en: 'the tire pressure', zh: '胎壓數值', tag: '騎車安全' },
    { en: 'the ramen broth', zh: '拉麵湯頭', tag: '美食嚐鮮' },
    { en: 'the camera lens', zh: '相機鏡頭', tag: '科技興趣' },
  ],
};

const ACTION_VERB_ZH_HINTS: Array<{ match: RegExp; zhAction: string }> = [
  { match: /^(please\s+)?check\b/i, zhAction: '檢查' },
  { match: /^(please\s+)?clean\b/i, zhAction: '清潔' },
  { match: /^(please\s+)?adjust\b/i, zhAction: '微調' },
  { match: /^(please\s+)?replace\b/i, zhAction: '更換' },
  { match: /^(please\s+)?verify\b/i, zhAction: '確認' },
  { match: /^(please\s+)?inspect\b/i, zhAction: '檢視' },
  { match: /^(please\s+)?tighten\b/i, zhAction: '鎖緊' },
  { match: /^(please\s+)?open\b/i, zhAction: '打開' },
  { match: /^(please\s+)?close\b/i, zhAction: '關上' },
  { match: /^(please\s+)?reset\b/i, zhAction: '重置' },
  { match: /^(please\s+)?hold\b/i, zhAction: '握穩' },
  { match: /^(please\s+)?wait\b/i, zhAction: '等待' },
  { match: /^i\s+need\s+to\s+(\w+)/i, zhAction: '我需要處理' },
  { match: /^we\s+need\s+to\s+(\w+)/i, zhAction: '我們需要處理' },
  { match: /^let'?s\s+(\w+)/i, zhAction: '我們來處理' },
];

function extractChineseHead(englishHead: string, originalZh: string): string {
  for (const hint of ACTION_VERB_ZH_HINTS) {
    if (hint.match.test(englishHead)) {
      return `請${hint.zhAction}`.replace(/^請(我|我們)/, '$1');
    }
  }
  const cleanZh = String(originalZh || '').replace(/[。！？.!?]+$/, '').trim();
  if (cleanZh.length >= 4) {
    return cleanZh.slice(0, Math.min(4, Math.floor(cleanZh.length / 2)));
  }
  return '套用結構';
}

/**
 * 將目前例句拆成 [動詞／結構塊] + [名詞／情境塊]，並生成 3 個嚴格符合同領域 (fab/life/hobby) 的一鍵替換詞塊
 */
export function buildSwappableChunks(
  english: string,
  chinese: string,
  explicitDomain?: SentenceDomain
): SwappableSentenceModel {
  const cleanEn = String(english || '').replace(/\s+/g, ' ').trim();
  const cleanZh = String(chinese || '').trim();
  const domain = inferSentenceDomain(cleanEn, cleanZh, explicitDomain);
  const punct = cleanEn.match(/[.!?]+$/)?.[0] || '.';
  const body = cleanEn.replace(/[.!?]+$/, '').trim();
  const words = body.split(' ').filter(Boolean);

  // 尋找最自然的名詞／受詞切分點（the / a / an / my / your / this / at / for / on / in）
  let splitIdx = -1;
  const splitMarkers = new Set(['the', 'a', 'an', 'my', 'your', 'our', 'this', 'that']);
  for (let i = 1; i < words.length; i++) {
    if (splitMarkers.has(words[i].toLowerCase())) {
      splitIdx = i;
      break;
    }
  }
  if (splitIdx === -1) {
    splitIdx = Math.max(1, Math.min(words.length - 1, Math.ceil(words.length * 0.45)));
  }

  const headEn = words.length > 1 ? words.slice(0, splitIdx).join(' ') : 'Check';
  const tailEn = words.length > 1 ? words.slice(splitIdx).join(' ') : body || 'the status';
  const headZh = extractChineseHead(headEn, cleanZh);
  const tailZh =
    cleanZh.replace(/[。！？.!?]+$/, '').slice(headZh.length).trim() || cleanZh || tailEn;

  const pool = DOMAIN_SWAP_CHUNKS[domain];
  const lowerTail = tailEn.toLowerCase();
  const filteredPool = pool.filter((opt) => opt.en.toLowerCase() !== lowerTail);
  const seed = deterministicHash(`${domain}:${cleanEn}`);
  const picked: SwappableChunkOption[] = [];

  for (let i = 0; i < Math.min(3, filteredPool.length); i++) {
    const opt = filteredPool[(seed + i) % filteredPool.length];
    if (picked.some((p) => p.en === opt.en)) continue;
    const rebuiltEn = `${headEn} ${opt.en}${punct}`;
    const rebuiltZh = `${headZh}${opt.zh}。`;
    picked.push({
      id: `swap-${domain}-${i}-${opt.en.replace(/\s+/g, '_')}`,
      en: opt.en,
      zh: opt.zh,
      tag: opt.tag,
      fullEn: rebuiltEn,
      fullZh: rebuiltZh,
    });
  }

  return {
    domain,
    headEn,
    headZh,
    tailEn: `${tailEn}${punct}`,
    tailZh,
    originalFullEn: cleanEn,
    originalFullZh: cleanZh,
    swaps: picked,
  };
}

/**
 * 免費瀏覽器語音辨識比對器：比對使用者唸出的 transcript 與目標英文句子，回傳逐字命中結果
 */
export function compareSpokenSentence(
  targetEn: string,
  transcript: string
): SpeechComparisonResult {
  const targetTokens = String(targetEn || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const spokenSet = new Set(
    String(transcript || '')
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );

  const words: SpokenWordComparison[] = targetTokens.map((token) => {
    const clean = token.toLowerCase().replace(/[^a-z0-9']/g, '');
    const matched =
      !clean ||
      spokenSet.has(clean) ||
      (clean.length >= 4 &&
        Array.from(spokenSet).some(
          (s) => s.startsWith(clean.slice(0, 4)) || clean.startsWith(s.slice(0, 4))
        ));
    return { token, clean, matched };
  });

  const countable = words.filter((w) => w.clean.length > 0);
  const matchedCount = countable.filter((w) => w.matched).length;
  const totalCount = countable.length || 1;
  const scorePct = Math.round((matchedCount / totalCount) * 100);

  return {
    words,
    matchedCount,
    totalCount,
    scorePct,
  };
}
