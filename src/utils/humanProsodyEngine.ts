/**
 * FSE Studio 人性化口語前處理與自動語調引擎 (Human Prosody & Natural Pacing Engine)
 *
 * 100% 純前端 $0（原生 Web Speech API 聲學韻律優化），徹底消除機器人念稿感：
 * 1. `humanizeTextForTTS()` 口語化文字前處理：
 *    - 清除純視覺標記：連音弧線 `‿`、括號註解 `(...)` / `[...]`、Emoji、Markdown 符號
 *    - `/` 依語境轉為自然停頓與 `or`（例：`on site / off site` → `on site, or off site`）
 *    - 工程縮寫自然展開：`temp` → `temperature`、`vs.` → `versus`、`sec` → `seconds`、`min` → `minutes`、`e.g.` → `for example`
 *    - 專有縮寫自然拼讀：`AOI` → `A-O-I`、`SMT` → `S-M-T`、`PLC` → `P-L-C`、`DOE` → `D-O-E`、`KPI` → `K-P-I`
 * 2. 全自動微幅語氣變化（不需複雜滑桿）：
 *    - 雙人對話單聲線自動微調音高：A `0.98`、B `1.04`（搭配 450ms 換人呼吸停頓）
 *    - 疑問句（`?`）自動微幅上揚（`pitch + 0.04`）
 *    - 驚嘆句（`!`）略帶精神（清晰不急躁）
 *    - 中文教練旁白維持溫和沈穩（`pitch = 1.0`、`0.90x`）
 *    - 長句在逗號或連接詞（`and` / `but` / `so` / `because`）處注入 `120ms–250ms` 真人呼吸微停頓
 */

export const HUMAN_PROSODY_STORAGE_KEY = 'fse_human_prosody_enabled_v1';
export const HUMAN_PROSODY_CHANGED_EVENT = 'fse-human-prosody-changed';

export type ProsodyLang = 'en-US' | 'en-GB' | 'zh-TW';

export type ProsodyContour =
  | 'question'
  | 'exclamation'
  | 'clause_breath'
  | 'closing_fall'
  | 'statement'
  | 'key_phrase';

export interface ProsodyChunk {
  text: string;
  pitch: number;
  rateDelta: number;
  pauseAfterMs: number;
  contour: ProsodyContour;
}

export interface ShapeProsodyOptions {
  speakerRole?: 'A' | 'B';
  /** 是否有多組不同英文聲線（若只有 1 組，雙人對話自動以 A: 0.98 / B: 1.04 做出立體區分） */
  hasDistinctRoleVoices?: boolean;
  explicitPitch?: number;
  maxChars?: number;
  enableProsody?: boolean;
}

let cachedProsodyEnabled: boolean | null = null;

export function isHumanProsodyEnabled(): boolean {
  if (cachedProsodyEnabled !== null) return cachedProsodyEnabled;
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return true;
  }
  try {
    const raw = localStorage.getItem(HUMAN_PROSODY_STORAGE_KEY);
    if (raw === 'false') {
      cachedProsodyEnabled = false;
      return false;
    }
  } catch {}
  cachedProsodyEnabled = true;
  return true;
}

export function setHumanProsodyEnabled(enabled: boolean): boolean {
  const next = Boolean(enabled);
  cachedProsodyEnabled = next;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HUMAN_PROSODY_STORAGE_KEY, next ? 'true' : 'false');
      window.dispatchEvent(
        new CustomEvent(HUMAN_PROSODY_CHANGED_EVENT, { detail: { enabled: next } })
      );
    } catch {}
  }
  return next;
}

function clampPitch(value: number): number {
  return Number(Math.max(0.94, Math.min(1.08, value)).toFixed(3));
}

function clampRateDelta(value: number): number {
  return Number(Math.max(-0.04, Math.min(0.03, value)).toFixed(3));
}

/**
 * 口語化文字前處理（嚴禁把視覺標記、括號註解或斜線直接丟給 TTS 硬唸）：
 * - `Check‿it` → `Check it`
 * - `on site / off site` → `on site, or off site`
 * - `Check temp (normal)` → `Check temperature`
 * - `AOI` → `A-O-I`、`SMT` → `S-M-T`、`PLC` → `P-L-C`、`DOE` → `D-O-E`、`KPI` → `K-P-I`
 */
export function humanizeTextForTTS(rawText: string, lang: ProsodyLang = 'en-US'): string {
  let text = String(rawText || '');
  if (!text.trim()) return '';

  // 1. 移除純視覺標記：連音弧線 ‿、括號註解 (...)/[...]/（...）/【...】、Emoji、Markdown 符號
  text = text
    .replace(/‿/g, ' ')
    .replace(/\([^()]*\)/g, ' ')
    .replace(/\[[^[\]]*\]/g, ' ')
    .replace(/（[^（）]*）/g, ' ')
    .replace(/【[^【】]*】/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[*_`~#•▪▸▹►◆◇■□●○★☆✓✔✕✖]/g, ' ');

  if (lang === 'zh-TW') {
    text = text
      .replace(/\s*[→➜➔⇒]+\s*/g, '，接著')
      .replace(/\s*[\/／|｜]\s*/g, '，')
      .replace(/[「」『』]/g, ' ')
      .replace(/\s*—+\s*/g, '，')
      .replace(/\bAOI\b/g, 'A-O-I')
      .replace(/\bSMT\b/g, 'S-M-T')
      .replace(/\bPLC\b/g, 'P-L-C')
      .replace(/\bDOE\b/g, 'D-O-E')
      .replace(/\bKPI\b/g, 'K-P-I')
      .replace(/，{2,}/g, '，')
      .replace(/\s+/g, ' ')
      .trim();
    return text;
  }

  // 2. 英文口語化處理
  text = text
    .replace(/\s*[→➜➔⇒]+\s*/g, ', then ')
    // 先展開含斜線縮寫
    .replace(/\bw\/o\b/gi, 'without')
    .replace(/\bw\//gi, 'with ')
    // 將語詞或片語間的斜線（例如 on site / off site、check/verify）轉為自然停頓與 or，保留分數 1/3、24/7
    .replace(/([A-Za-z][A-Za-z0-9'-]*)\s*\/\s*([A-Za-z][A-Za-z0-9'-]*)/g, '$1, or $2')
    .replace(/\s+\/\s+/g, ', or ')
    // 常見工程／口語縮寫自然展開
    .replace(/\be\.g\.?(?=\s|$|,)/gi, 'for example')
    .replace(/\bi\.e\.?(?=\s|$|,)/gi, 'that is')
    .replace(/\bapprox\.?(?=\s|$|,)/gi, 'approximately')
    .replace(/\bvs\.?(?=\s|$|,)/gi, 'versus')
    .replace(/\btemp\.?(?=\s|$|[,.;!?])/gi, 'temperature')
    .replace(/\bsecs?\.?(?=\s|$|[,.;!?])/gi, 'seconds')
    .replace(/\bmins?\.?(?=\s|$|[,.;!?])/gi, 'minutes')
    .replace(/\bhrs?\.?(?=\s|$|[,.;!?])/gi, 'hours')
    // 專有縮寫自然拼讀（避免瀏覽器硬拼成怪字）
    .replace(/\bAOI\b/g, 'A-O-I')
    .replace(/\bSMT\b/g, 'S-M-T')
    .replace(/\bPLC\b/g, 'P-L-C')
    .replace(/\bDOE\b/g, 'D-O-E')
    .replace(/\bKPI\b/g, 'K-P-I')
    .replace(/\s*—+\s*/g, ', ')
    .replace(/\s*;\s*/g, ', ')
    .replace(/,{2,}/g, ',')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

/** 向後相容別名 */
export const naturalizeSpokenText = humanizeTextForTTS;

/**
 * 依句末標點與長句呼吸點（逗號或連接詞 and / but / so / because）切分自然段落
 */
function splitIntoBreathSegments(
  text: string,
  lang: ProsodyLang,
  maxChars: number
): string[] {
  const isZh = lang === 'zh-TW';
  // 長句超過 52 字元（英文）或 32 字元（中文）就在逗號或連接詞切出自然換氣點
  const breathTarget = isZh ? Math.min(maxChars, 32) : Math.min(maxChars, 54);

  const sentenceRegex = isZh
    ? /[^。！？!?.]+[。！？!?.]?/g
    : /[^.!?]+[.!?]*/g;
  const rawSentences = (text.match(sentenceRegex) || [text])
    .map((s) => s.trim())
    .filter(Boolean);

  const result: string[] = [];

  const splitLongPiece = (piece: string) => {
    let remaining = piece.trim();
    const separators = isZh
      ? ['。', '！', '？', '；', '，', '、', ' ']
      : [
          '.',
          '!',
          '?',
          ';',
          ',',
          ' because ',
          ' but ',
          ' so ',
          ' and ',
          ' when ',
          ' if ',
          ' ',
        ];

    while (remaining.length > breathTarget) {
      let splitIdx = -1;
      const limit = Math.min(maxChars, remaining.length);
      for (const sep of separators) {
        const idx = remaining.lastIndexOf(sep, limit);
        if (idx >= Math.floor(breathTarget * 0.35)) {
          splitIdx = sep.startsWith(' ') ? idx : idx + sep.length;
          break;
        }
      }
      if (splitIdx <= 0 || splitIdx >= remaining.length) {
        splitIdx = Math.min(maxChars, remaining.length);
      }
      const head = remaining.slice(0, splitIdx).trim();
      if (head) result.push(head);
      remaining = remaining.slice(splitIdx).trim();
    }
    if (remaining) result.push(remaining);
  };

  for (const sent of rawSentences) {
    if (sent.length <= breathTarget) {
      result.push(sent);
    } else {
      splitLongPiece(sent);
    }
  }

  return result;
}

/**
 * 將一段文字塑形為具備自然真人抑揚頓挫、連接詞呼吸微停頓（120ms–250ms）的 ProsodyChunk 陣列
 */
export function shapeHumanProsodyChunks(
  rawText: string,
  lang: ProsodyLang = 'en-US',
  options: ShapeProsodyOptions = {}
): ProsodyChunk[] {
  const isZh = lang === 'zh-TW';
  const maxChars = options.maxChars ?? (isZh ? 50 : 100);
  const prosodyOn =
    typeof options.enableProsody === 'boolean'
      ? options.enableProsody
      : isHumanProsodyEnabled();

  const cleaned = humanizeTextForTTS(rawText, lang);
  if (!cleaned) return [];

  // 中文教練旁白維持溫和沈穩 pitch = 1.0；英文雙人對話單聲線時自動區分 A: 0.98 / B: 1.04
  const baseRolePitch = (() => {
    if (isZh) return 1.0;
    if (
      typeof options.explicitPitch === 'number' &&
      Number.isFinite(options.explicitPitch) &&
      Math.abs(options.explicitPitch - 1.0) > 0.005
    ) {
      return clampPitch(options.explicitPitch);
    }
    if (options.speakerRole === 'A' && !options.hasDistinctRoleVoices) return 0.98;
    if (options.speakerRole === 'B' && !options.hasDistinctRoleVoices) return 1.04;
    return 1.0;
  })();

  if (!prosodyOn) {
    const flatSegments = splitIntoBreathSegments(cleaned, lang, maxChars);
    return flatSegments.map((seg, idx) => ({
      text: seg,
      pitch: baseRolePitch,
      rateDelta: 0,
      pauseAfterMs: idx < flatSegments.length - 1 ? 120 : 0,
      contour: 'statement',
    }));
  }

  const segments = splitIntoBreathSegments(cleaned, lang, maxChars);
  const total = segments.length;

  return segments.map((seg, idx) => {
    const isLast = idx === total - 1;
    const trimmed = seg.trim();
    const endsQuestion = /[?？]$/.test(trimmed);
    const endsExclamation = /[!！]$/.test(trimmed);
    const endsClause = /[,，;；、]$/.test(trimmed);
    const endsSentence = /[.。!！?？]$/.test(trimmed);
    const isShortKeyPhrase = !isZh && total === 1 && trimmed.length <= 24;

    let pitch = baseRolePitch;
    let rateDelta = 0;
    let pauseAfterMs = 0;
    let contour: ProsodyContour = 'statement';

    if (isZh) {
      // 中文旁白溫和沈穩（維持 pitch 1.0，僅保留自然呼吸停頓）
      pitch = 1.0;
      rateDelta = 0;
      contour = endsQuestion ? 'question' : endsClause && !isLast ? 'clause_breath' : 'statement';
      pauseAfterMs = isLast ? 0 : endsSentence ? 240 : 140;
    } else if (endsQuestion) {
      // 疑問句自動微幅上揚 pitch + 0.04
      contour = 'question';
      pitch = clampPitch(baseRolePitch + 0.04);
      rateDelta = clampRateDelta(-0.01);
      pauseAfterMs = isLast ? 0 : 240;
    } else if (endsExclamation) {
      // 重點驚嘆句略帶精神，清楚不急躁
      contour = 'exclamation';
      pitch = clampPitch(baseRolePitch + 0.02);
      rateDelta = clampRateDelta(0.02);
      pauseAfterMs = isLast ? 0 : 220;
    } else if (!isLast && (endsClause || !endsSentence)) {
      // 逗號或連接詞 (and/but/so/because) 處注入 120ms–180ms 真人呼吸微停頓
      contour = 'clause_breath';
      pitch = clampPitch(baseRolePitch + 0.01);
      rateDelta = 0;
      pauseAfterMs = endsClause ? 160 : 135;
    } else if (isLast && total > 1 && endsSentence) {
      contour = 'closing_fall';
      pitch = clampPitch(baseRolePitch - 0.015);
      rateDelta = clampRateDelta(-0.015);
      pauseAfterMs = 0;
    } else if (isShortKeyPhrase) {
      contour = 'key_phrase';
      pitch = clampPitch(baseRolePitch);
      rateDelta = clampRateDelta(-0.02);
      pauseAfterMs = 0;
    } else {
      contour = 'statement';
      pitch = clampPitch(baseRolePitch);
      rateDelta = 0;
      pauseAfterMs = isLast ? 0 : endsSentence ? 230 : 140;
    }

    return {
      text: trimmed,
      pitch,
      rateDelta,
      pauseAfterMs,
      contour,
    };
  });
}
