/**
 * 一秒三態轉換引擎 (Affirmative / Negative / Question Polarity Transformer)
 * 專為零基礎成人與晶圓廠 FSE 每日特訓「4. 變換」設計：
 * - 自動辨識祈使句、Be 動詞狀態句、現在進行式、情態助動詞句、一般現在式與過去式
 * - 即使輸入原句本身已是否定句或疑問句，也能精準產出互異且文法正確的三態（肯定 / 否定 / 疑問）
 * - 明確標註變動高亮詞（如 Don't、not、Can、you、Is、Are、Do、Does、?），全程零 dangerouslySetInnerHTML
 */

export type SentencePolarityMode = 'affirmative' | 'negative' | 'question';

export interface PolarityToken {
  text: string;
  changed: boolean;
}

export interface SentencePolarityForm {
  mode: SentencePolarityMode;
  label: string;
  shortLabel: string;
  english: string;
  chinese: string;
  tokens: PolarityToken[];
  grammarHintZh: string;
}

export interface SentencePolaritySet {
  affirmative: SentencePolarityForm;
  negative: SentencePolarityForm;
  question: SentencePolarityForm;
}

const MODAL_AUX = new Set([
  'can',
  'could',
  'will',
  'would',
  'should',
  'shall',
  'must',
  'may',
  'might',
]);

const BE_VERBS = new Set(['am', 'is', 'are', 'was', 'were']);

const SUBJECT_PRONOUNS = new Set(['i', 'you', 'we', 'they', 'he', 'she', 'it', 'there']);

const DETERMINERS = new Set([
  'the',
  'this',
  'that',
  'these',
  'those',
  'my',
  'your',
  'our',
  'their',
  'his',
  'her',
  'its',
  'a',
  'an',
  'each',
  'every',
  'all',
]);

const COMMON_IMPERATIVE_VERBS = new Set([
  'check',
  'reset',
  'clean',
  'open',
  'close',
  'start',
  'stop',
  'hold',
  'swap',
  'tighten',
  'loosen',
  'replace',
  'verify',
  'inspect',
  'calibrate',
  'align',
  'adjust',
  'tune',
  'set',
  'lock',
  'unlock',
  'load',
  'unload',
  'mark',
  'log',
  'note',
  'record',
  'send',
  'show',
  'give',
  'take',
  'wait',
  'call',
  'ask',
  'tell',
  'speak',
  'talk',
  'listen',
  'watch',
  'look',
  'see',
  'turn',
  'push',
  'pull',
  'press',
  'click',
  'run',
  'test',
  'pass',
  'cool',
  'warm',
  'heat',
  'change',
  'clear',
  'wipe',
  'wash',
  'wear',
  'put',
  'get',
  'grab',
  'bring',
  'carry',
  'drive',
  'shift',
  'park',
  'keep',
  'stay',
  'move',
  'step',
  'come',
  'go',
  'follow',
  'confirm',
  'report',
  'update',
  'save',
  'print',
  'scan',
  'hand',
  'read',
  'write',
  'fix',
  'repair',
  'touch',
  'drop',
  'leave',
  'enjoy',
  'have',
  'make',
  'do',
  'try',
  'use',
  'power',
  'shut',
  'switch',
  'pause',
  'resume',
  'retry',
  'reboot',
  'restart',
  'recheck',
]);

const IRREGULAR_PAST_TO_BASE: Record<string, string> = {
  went: 'go',
  came: 'come',
  saw: 'see',
  had: 'have',
  did: 'do',
  got: 'get',
  made: 'make',
  took: 'take',
  gave: 'give',
  found: 'find',
  told: 'tell',
  sent: 'send',
  left: 'leave',
  kept: 'keep',
  held: 'hold',
  ran: 'run',
  drove: 'drive',
  broke: 'break',
  spoke: 'speak',
  wrote: 'write',
  read: 'read',
  set: 'set',
  put: 'put',
  shut: 'shut',
  hit: 'hit',
  cut: 'cut',
  fit: 'fit',
};

function cleanSentence(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalizeFirst(text: string): string {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function lowercaseFirstUnlessI(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  // 保留單獨人稱 I 或縮寫（如 AOI, FOUP, QA, PLC, RF, MFC）
  const firstToken = trimmed.split(/\s+/)[0] || '';
  if (firstToken === 'I' || /^[A-Z0-9-]{2,}$/.test(firstToken)) {
    return trimmed;
  }
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function stripEndPunct(text: string): string {
  return text.replace(/[.!?。！？]+$/g, '').trim();
}

function ensurePeriod(text: string): string {
  const core = stripEndPunct(text);
  return core ? `${capitalizeFirst(core)}.` : '';
}

function ensureQuestionMark(text: string): string {
  const core = stripEndPunct(text);
  return core ? `${capitalizeFirst(core)}?` : '';
}

function toBaseVerbFromThirdPerson(verb: string): { base: string; wasThirdPerson: boolean } {
  const lower = verb.toLowerCase();
  if (lower === 'has') return { base: 'have', wasThirdPerson: true };
  if (lower === 'does') return { base: 'do', wasThirdPerson: true };
  if (lower === 'goes') return { base: 'go', wasThirdPerson: true };
  if (lower.endsWith('ies') && lower.length > 4) {
    return { base: `${lower.slice(0, -3)}y`, wasThirdPerson: true };
  }
  if (/(ches|shes|xes|zes|sses)$/.test(lower) && lower.length > 4) {
    return { base: lower.slice(0, -2), wasThirdPerson: true };
  }
  if (lower.endsWith('s') && !lower.endsWith('ss') && !lower.endsWith('us') && lower.length > 2) {
    return { base: lower.slice(0, -1), wasThirdPerson: true };
  }
  return { base: verb, wasThirdPerson: false };
}

function toBaseVerbFromPast(verb: string): { base: string; wasPast: boolean } {
  const lower = verb.toLowerCase();
  if (IRREGULAR_PAST_TO_BASE[lower]) {
    return { base: IRREGULAR_PAST_TO_BASE[lower], wasPast: true };
  }
  if (lower.endsWith('ied') && lower.length > 4) {
    return { base: `${lower.slice(0, -3)}y`, wasPast: true };
  }
  if (lower.endsWith('pped') || lower.endsWith('tted') || lower.endsWith('gged') || lower.endsWith('nned')) {
    return { base: lower.slice(0, -3), wasPast: true };
  }
  if (lower.endsWith('ed') && lower.length > 4) {
    if (/(aked|ated|osed|used|ived|oved|anged|aced|aved|ined|ired)$/.test(lower)) {
      return { base: lower.slice(0, -1), wasPast: true };
    }
    return { base: lower.slice(0, -2), wasPast: true };
  }
  return { base: verb, wasPast: false };
}

function tokenizeWithHighlight(sentence: string, highlightWords: string[]): PolarityToken[] {
  const cleaned = cleanSentence(sentence);
  if (!cleaned) return [];
  const targetSet = new Set(
    highlightWords
      .map((w) => String(w ?? '').trim().toLowerCase())
      .filter(Boolean)
  );
  // 保留單字與結尾標點分開，以便精準高亮 ? 與變動助動詞
  const rawParts = cleaned.match(/[A-Za-z0-9]+(?:'[A-Za-z]+)?|[?!.,]/g) || [cleaned];
  const tokens: PolarityToken[] = [];
  let hasHighlightedAny = false;
  for (let i = 0; i < rawParts.length; i++) {
    const part = rawParts[i];
    const lower = part.toLowerCase();
    const shouldHighlight = targetSet.has(lower);
    if (shouldHighlight) hasHighlightedAny = true;
    tokens.push({ text: part, changed: shouldHighlight });
  }
  if (!hasHighlightedAny && targetSet.size > 0 && tokens.length > 0) {
    tokens[0].changed = true;
  }
  return tokens;
}

function makeNegativeChinese(zh: string, kind: 'imperative' | 'be' | 'modal' | 'general'): string {
  const base = stripEndPunct(cleanSentence(zh));
  if (!base) return '不要這樣做。';

  if (kind === 'imperative') {
    if (/^(千萬)?(不要|別|請勿|請不要)/.test(base)) {
      return `${base}。`;
    }
    if (base.startsWith('請先')) {
      return `請先別${base.slice(2)}。`;
    }
    if (base.startsWith('請')) {
      return `請別${base.slice(1)}。`;
    }
    if (base.startsWith('讓我們') || base.startsWith('我們一起')) {
      return `我們先別${base.replace(/^(讓我們|我們一起)/, '')}。`;
    }
    return `別${base}。`;
  }

  if (base.includes('還沒') || base.includes('沒有') || base.includes('不是') || base.includes('不能') || base.includes('不要')) {
    return `${base}。`;
  }
  if (base.includes('正在')) {
    return `${base.replace('正在', '沒有正在')}。`;
  }
  if (base.includes('已經')) {
    return `${base.replace('已經', '還沒')}。`;
  }
  if (base.includes('太')) {
    return `${base.replace('太', '不會太')}。`;
  }
  if (base.includes('需要')) {
    return `${base.replace('需要', '不需要')}。`;
  }
  if (base.includes('有')) {
    return `${base.replace('有', '沒有')}。`;
  }
  if (base.includes('可以')) {
    return `${base.replace('可以', '不可以')}。`;
  }
  if (base.includes('必須')) {
    return `${base.replace('必須', '不必')}。`;
  }
  if (base.includes('應該')) {
    return `${base.replace('應該', '不應該')}。`;
  }
  if (/(?<![主重必需概摘紀提])要/.test(base)) {
    return `${base.replace(/(?<![主重必需概摘紀提])要/, '不要')}。`;
  }
  if (/(?<![開機誤體])會(?!議)/.test(base)) {
    return `${base.replace(/(?<![開機誤體])會(?!議)/, '不會')}。`;
  }
  if (base.includes('好了') || base.includes('就緒')) {
    return `${base.replace(/好了|就緒/, '還沒好')}。`;
  }
  if (/(?<![總是])是(?!否)/.test(base)) {
    return `${base.replace(/(?<![總是])是(?!否)/, '不是')}。`;
  }
  if (base.includes('很')) {
    return `${base.replace('很', '不太')}。`;
  }
  // 若原中文以「我們 / 你們 / 他們 / 她們 / 它們 / 我 / 你 / 他 / 她 / 它」開頭，將「沒有 / 不要」自然插在主詞後面
  const subjectMatch = base.match(/^(我們|你們|他們|她們|它們|大家|我|你|他|她|它)(.+)$/);
  if (subjectMatch) {
    const [, subject, predicate] = subjectMatch;
    const negWord = kind === 'modal' ? '不要' : '沒有';
    return `${subject}${negWord}${predicate}。`;
  }
  return `沒有${base}。`;
}

function makeQuestionChinese(zh: string, kind: 'imperative' | 'be' | 'modal' | 'general'): string {
  const base = stripEndPunct(cleanSentence(zh));
  if (!base) return '可以這樣做嗎？';

  if (base.endsWith('嗎') || base.endsWith('呢')) {
    return `${base}？`;
  }

  if (kind === 'imperative') {
    const cleanedImp = base
      .replace(/^(請先|請|幫我|麻煩|千萬別|不要|別)/, '')
      .trim();
    if (base.startsWith('讓我們') || base.startsWith('我們一起')) {
      return `${base.replace(/^讓我們/, '我們')}好嗎？`;
    }
    return `你能${cleanedImp || base}嗎？`;
  }

  return `${base}嗎？`;
}

function makeAffirmativeChineseFromNegative(zh: string): string {
  const base = stripEndPunct(cleanSentence(zh));
  if (!base) return '';
  return `${base
    .replace(/^(千萬別|請不要|請勿|不要|別)/, '')
    .replace('沒有正在', '正在')
    .replace('不是', '是')
    .replace('沒有', '有')
    .replace('不需要', '需要')
    .replace('還沒', '已經')}。`;
}

/**
 * 將任意英文句子轉換為「✅ 肯定 / ❌ 否定 / ❓ 疑問」三態
 */
export function buildSentencePolarityForms(
  rawEnglish: unknown,
  rawChinese: unknown
): SentencePolaritySet {
  const inputEn = cleanSentence(rawEnglish);
  const inputZh = cleanSentence(rawChinese);

  if (!inputEn) {
    return {
      affirmative: {
        mode: 'affirmative',
        label: '✅ 肯定',
        shortLabel: '肯定',
        english: 'Check the sensor.',
        chinese: '檢查感測器。',
        tokens: tokenizeWithHighlight('Check the sensor.', []),
        grammarHintZh: '肯定句直接講出動作或狀態。',
      },
      negative: {
        mode: 'negative',
        label: '❌ 否定',
        shortLabel: '否定',
        english: "Don't check the sensor.",
        chinese: '別檢查感測器。',
        tokens: tokenizeWithHighlight("Don't check the sensor.", ["Don't"]),
        grammarHintZh: "祈使句前面加上 Don't，立刻變成「別／不要」。",
      },
      question: {
        mode: 'question',
        label: '❓ 疑問',
        shortLabel: '疑問',
        english: 'Can you check the sensor?',
        chinese: '你能檢查感測器嗎？',
        tokens: tokenizeWithHighlight('Can you check the sensor?', ['Can', 'you', '?']),
        grammarHintZh: '祈使句前面加上 Can you，立刻變成禮貌詢問。',
      },
    };
  }

  const coreEn = stripEndPunct(inputEn);
  const words = coreEn.split(/\s+/);
  const firstLower = (words[0] || '').toLowerCase();
  const secondLower = (words[1] || '').toLowerCase();

  // Case A: 已經是否定祈使句 (Don't / Do not ...)
  if (
    firstLower === "don't" ||
    (firstLower === 'do' && secondLower === 'not') ||
    (firstLower === 'please' && (secondLower === "don't" || (secondLower === 'do' && (words[2] || '').toLowerCase() === 'not')))
  ) {
    let bodyStart = firstLower === "don't" ? 1 : 2;
    if (firstLower === 'please') {
      bodyStart = secondLower === "don't" ? 2 : 3;
    }
    const body = words.slice(bodyStart).join(' ');
    const affEn = ensurePeriod(body);
    const negEn = ensurePeriod(`Don't ${lowercaseFirstUnlessI(body)}`);
    const queEn = ensureQuestionMark(`Can you ${lowercaseFirstUnlessI(body)}`);
    const affZh = makeAffirmativeChineseFromNegative(inputZh) || `${stripEndPunct(inputZh)}。`;
    return {
      affirmative: {
        mode: 'affirmative',
        label: '✅ 肯定',
        shortLabel: '肯定',
        english: affEn,
        chinese: affZh,
        tokens: tokenizeWithHighlight(affEn, []),
        grammarHintZh: "拿掉 Don't，直接用原形動詞開頭下指令。",
      },
      negative: {
        mode: 'negative',
        label: '❌ 否定',
        shortLabel: '否定',
        english: negEn,
        chinese: `${stripEndPunct(inputZh)}。`,
        tokens: tokenizeWithHighlight(negEn, ["Don't"]),
        grammarHintZh: "動作前加 Don't，清楚提醒對方「千萬別做」。",
      },
      question: {
        mode: 'question',
        label: '❓ 疑問',
        shortLabel: '疑問',
        english: queEn,
        chinese: makeQuestionChinese(affZh, 'imperative'),
        tokens: tokenizeWithHighlight(queEn, ['Can', 'you', '?']),
        grammarHintZh: '開頭加 Can you，語氣瞬間變客氣詢問。',
      },
    };
  }

  // Case B: Let's / Let us ...
  if (firstLower === "let's" || (firstLower === 'let' && secondLower === 'us')) {
    const body = words.slice(firstLower === "let's" ? 1 : 2).join(' ');
    const affEn = ensurePeriod(`Let's ${lowercaseFirstUnlessI(body)}`);
    const negEn = ensurePeriod(`Let's not ${lowercaseFirstUnlessI(body)}`);
    const queEn = ensureQuestionMark(`Shall we ${lowercaseFirstUnlessI(body)}`);
    return {
      affirmative: {
        mode: 'affirmative',
        label: '✅ 肯定',
        shortLabel: '肯定',
        english: affEn,
        chinese: `${stripEndPunct(inputZh)}。`,
        tokens: tokenizeWithHighlight(affEn, []),
        grammarHintZh: "Let's ＋ 原形動詞＝揪搭檔一起做。",
      },
      negative: {
        mode: 'negative',
        label: '❌ 否定',
        shortLabel: '否定',
        english: negEn,
        chinese: makeNegativeChinese(inputZh, 'imperative'),
        tokens: tokenizeWithHighlight(negEn, ['not']),
        grammarHintZh: "Let's 後面直接加 not，表示「我們先別…」。",
      },
      question: {
        mode: 'question',
        label: '❓ 疑問',
        shortLabel: '疑問',
        english: queEn,
        chinese: makeQuestionChinese(inputZh, 'imperative'),
        tokens: tokenizeWithHighlight(queEn, ['Shall', 'we', '?']),
        grammarHintZh: '換成 Shall we 開頭，禮貌詢問大家意見。',
      },
    };
  }

  // Case C: Let me ...
  if (firstLower === 'let' && secondLower === 'me' && words.length >= 3) {
    const body = words.slice(2).join(' ');
    const affEn = ensurePeriod(coreEn);
    const negEn = ensurePeriod(`I won't ${lowercaseFirstUnlessI(body)}`);
    const queEn = ensureQuestionMark(`Can I ${lowercaseFirstUnlessI(body)}`);
    return {
      affirmative: {
        mode: 'affirmative',
        label: '✅ 肯定',
        shortLabel: '肯定',
        english: affEn,
        chinese: `${stripEndPunct(inputZh)}。`,
        tokens: tokenizeWithHighlight(affEn, []),
        grammarHintZh: 'Let me ＋ 動作＝主動表示「讓我來…」。',
      },
      negative: {
        mode: 'negative',
        label: '❌ 否定',
        shortLabel: '否定',
        english: negEn,
        chinese: `我先不${stripEndPunct(inputZh).replace(/^(讓我|我來)/, '')}。`,
        tokens: tokenizeWithHighlight(negEn, ["won't"]),
        grammarHintZh: "改成 I won't，清楚表明先不執行這個動作。",
      },
      question: {
        mode: 'question',
        label: '❓ 疑問',
        shortLabel: '疑問',
        english: queEn,
        chinese: `我可以${stripEndPunct(inputZh).replace(/^(讓我|我來)/, '')}嗎？`,
        tokens: tokenizeWithHighlight(queEn, ['Can', 'I', '?']),
        grammarHintZh: '換成 Can I 開頭，禮貌徵詢對方同意。',
      },
    };
  }

  // Case D: 祈使句 (Please <verb>... 或 動詞原形開頭)
  const startsWithPlease = firstLower === 'please' && words.length >= 2;
  const imperativeCandidate = startsWithPlease ? secondLower : firstLower;
  const isImperative =
    startsWithPlease ||
    (COMMON_IMPERATIVE_VERBS.has(imperativeCandidate) &&
      !SUBJECT_PRONOUNS.has(firstLower) &&
      !BE_VERBS.has(secondLower) &&
      !MODAL_AUX.has(secondLower));

  if (isImperative) {
    const body = startsWithPlease ? words.slice(1).join(' ') : coreEn;
    const affEn = ensurePeriod(coreEn);
    const negEn = startsWithPlease
      ? ensurePeriod(`Please don't ${lowercaseFirstUnlessI(body)}`)
      : ensurePeriod(`Don't ${lowercaseFirstUnlessI(body)}`);
    const queEn = ensureQuestionMark(`Can you ${lowercaseFirstUnlessI(body)}`);
    return {
      affirmative: {
        mode: 'affirmative',
        label: '✅ 肯定',
        shortLabel: '肯定',
        english: affEn,
        chinese: `${stripEndPunct(inputZh)}。`,
        tokens: tokenizeWithHighlight(affEn, []),
        grammarHintZh: '動詞直接放最前面，最乾脆的現場動作指令。',
      },
      negative: {
        mode: 'negative',
        label: '❌ 否定',
        shortLabel: '否定',
        english: negEn,
        chinese: makeNegativeChinese(inputZh, 'imperative'),
        tokens: tokenizeWithHighlight(negEn, ["Don't", "don't"]),
        grammarHintZh: "動詞前面加 Don't，一秒變成「別／請勿」。",
      },
      question: {
        mode: 'question',
        label: '❓ 疑問',
        shortLabel: '疑問',
        english: queEn,
        chinese: makeQuestionChinese(inputZh, 'imperative'),
        tokens: tokenizeWithHighlight(queEn, ['Can', 'you', '?']),
        grammarHintZh: '前面加上 Can you，立刻變成禮貌詢問句！',
      },
    };
  }

  // Case E: 尋找 Be 動詞或情態助動詞的位置 (主詞 + is/are/am/was/were/can/will/should/must ...)
  const auxIdx = words.findIndex((w, i) => {
    if (i === 0) return false;
    const lw = w.toLowerCase();
    return BE_VERBS.has(lw) || MODAL_AUX.has(lw);
  });

  if (auxIdx > 0) {
    const subject = words.slice(0, auxIdx).join(' ');
    const auxWord = words[auxIdx];
    const auxLower = auxWord.toLowerCase();
    const restTokens = words.slice(auxIdx + 1);
    const alreadyNeg = (restTokens[0] || '').toLowerCase() === 'not';
    const cleanRest = alreadyNeg ? restTokens.slice(1).join(' ') : restTokens.join(' ');

    const affEn = ensurePeriod(`${subject} ${auxLower} ${cleanRest}`);
    const negEn = ensurePeriod(`${subject} ${auxLower} not ${cleanRest}`);
    const queEn = ensureQuestionMark(
      `${capitalizeFirst(auxLower)} ${lowercaseFirstUnlessI(subject)} ${cleanRest}`
    );

    const isBe = BE_VERBS.has(auxLower);
    const affZh = alreadyNeg
      ? makeAffirmativeChineseFromNegative(inputZh) || `${stripEndPunct(inputZh)}。`
      : `${stripEndPunct(inputZh)}。`;
    const negZh = alreadyNeg
      ? `${stripEndPunct(inputZh)}。`
      : makeNegativeChinese(affZh, isBe ? 'be' : 'modal');
    const queZh = makeQuestionChinese(affZh, isBe ? 'be' : 'modal');

    return {
      affirmative: {
        mode: 'affirmative',
        label: '✅ 肯定',
        shortLabel: '肯定',
        english: affEn,
        chinese: affZh,
        tokens: tokenizeWithHighlight(affEn, []),
        grammarHintZh: `標準「主詞 ＋ ${auxLower} ＋ 狀態／動作」肯定句。`,
      },
      negative: {
        mode: 'negative',
        label: '❌ 否定',
        shortLabel: '否定',
        english: negEn,
        chinese: negZh,
        tokens: tokenizeWithHighlight(negEn, ['not']),
        grammarHintZh: `只要在 ${auxLower} 後面直接加一個 not，就是否定句！`,
      },
      question: {
        mode: 'question',
        label: '❓ 疑問',
        shortLabel: '疑問',
        english: queEn,
        chinese: queZh,
        tokens: tokenizeWithHighlight(queEn, [capitalizeFirst(auxLower), '?']),
        grammarHintZh: `把 ${capitalizeFirst(auxLower)} 直接搬到句首、句尾加 ?，就是疑問句！`,
      },
    };
  }

  // Case F: 已經是疑問句 (Is / Are / Do / Does / Can ...)
  if (BE_VERBS.has(firstLower) || MODAL_AUX.has(firstLower)) {
    // 簡易還原主詞（預設第 2 字為主詞，如 Is it / Can we / Are you）
    const subj = words[1] || 'it';
    const rest = words.slice(2).join(' ');
    const affEn = ensurePeriod(`${capitalizeFirst(subj)} ${firstLower} ${rest}`);
    const negEn = ensurePeriod(`${capitalizeFirst(subj)} ${firstLower} not ${rest}`);
    const queEn = ensureQuestionMark(coreEn);
    const affZh = `${stripEndPunct(inputZh).replace(/[嗎呢]$/, '')}。`;
    return {
      affirmative: {
        mode: 'affirmative',
        label: '✅ 肯定',
        shortLabel: '肯定',
        english: affEn,
        chinese: affZh,
        tokens: tokenizeWithHighlight(affEn, []),
        grammarHintZh: `把 ${firstLower} 放回主詞後面，就變回肯定句。`,
      },
      negative: {
        mode: 'negative',
        label: '❌ 否定',
        shortLabel: '否定',
        english: negEn,
        chinese: makeNegativeChinese(affZh, 'be'),
        tokens: tokenizeWithHighlight(negEn, ['not']),
        grammarHintZh: `在 ${firstLower} 後面加 not 就是否定句。`,
      },
      question: {
        mode: 'question',
        label: '❓ 疑問',
        shortLabel: '疑問',
        english: queEn,
        chinese: makeQuestionChinese(inputZh, 'be'),
        tokens: tokenizeWithHighlight(queEn, [capitalizeFirst(firstLower), '?']),
        grammarHintZh: `${capitalizeFirst(firstLower)} 放句首直接發問！`,
      },
    };
  }

  // Case G: 一般主動詞句 (Subject + Verb + Object，如 "We have a leak.", "The line runs well.", "Pressure dropped too fast.")
  // 推算主詞結束位置（代名詞佔 1 格；冠詞/限定詞＋名詞佔 2 格；其餘佔 1 格）
  let verbIdx = 1;
  if (DETERMINERS.has(firstLower) && words.length >= 3) {
    verbIdx = 2;
  }
  const subject = words.slice(0, verbIdx).join(' ');
  const verbWord = words[verbIdx] || '';
  const tail = words.slice(verbIdx + 1).join(' ');

  const pastCheck = toBaseVerbFromPast(verbWord);
  const thirdCheck = !pastCheck.wasPast
    ? toBaseVerbFromThirdPerson(verbWord)
    : { base: verbWord, wasThirdPerson: false };

  const subjLower = subject.toLowerCase();
  const isThirdPersonSubject =
    thirdCheck.wasThirdPerson ||
    subjLower === 'he' ||
    subjLower === 'she' ||
    subjLower === 'it' ||
    (!SUBJECT_PRONOUNS.has(subjLower) && !subjLower.endsWith('s'));

  let negAux = "don't";
  let queAux = 'Do';
  let baseVerb = verbWord.toLowerCase();

  if (pastCheck.wasPast) {
    negAux = "didn't";
    queAux = 'Did';
    baseVerb = pastCheck.base;
  } else if (isThirdPersonSubject && thirdCheck.wasThirdPerson) {
    negAux = "doesn't";
    queAux = 'Does';
    baseVerb = thirdCheck.base;
  }

  const affEn = ensurePeriod(coreEn);
  const negEn = ensurePeriod(`${subject} ${negAux} ${baseVerb}${tail ? ` ${tail}` : ''}`);
  const queEn = ensureQuestionMark(
    `${queAux} ${lowercaseFirstUnlessI(subject)} ${baseVerb}${tail ? ` ${tail}` : ''}`
  );

  return {
    affirmative: {
      mode: 'affirmative',
      label: '✅ 肯定',
      shortLabel: '肯定',
      english: affEn,
      chinese: `${stripEndPunct(inputZh)}。`,
      tokens: tokenizeWithHighlight(affEn, []),
      grammarHintZh: '一般現在／過去式肯定句，直接照「誰 ＋ 做什麼」說出來。',
    },
    negative: {
      mode: 'negative',
      label: '❌ 否定',
      shortLabel: '否定',
      english: negEn,
      chinese: makeNegativeChinese(inputZh, 'general'),
      tokens: tokenizeWithHighlight(negEn, [negAux]),
      grammarHintZh: `一般動詞否定：前面請出助動詞 ${negAux}，後面動詞恢復原形！`,
    },
    question: {
      mode: 'question',
      label: '❓ 疑問',
      shortLabel: '疑問',
      english: queEn,
      chinese: makeQuestionChinese(inputZh, 'general'),
      tokens: tokenizeWithHighlight(queEn, [queAux, '?']),
      grammarHintZh: `一般動詞疑問：句首加上 ${queAux}、句尾加 ?，後面動詞恢復原形！`,
    },
  };
}
