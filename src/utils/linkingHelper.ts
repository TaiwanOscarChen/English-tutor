/**
 * 母語連音（Linking ‿）與弱讀功能字（Weak Form）偵測引擎
 * 協助零基礎學習者一眼看懂為何母語人士講話時相鄰單字會黏在一起、哪些機能詞會輕唸弱化。
 */

const WEAK_FORM_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'am',
  'to', 'for', 'of', 'in', 'on', 'at', 'by', 'as', 'from', 'with',
  'and', 'or', 'but', 'if', 'that', 'this', 'it', 'its',
  'has', 'have', 'had', 'can', 'will', 'do', 'does', 'we', 'i', 'you', 'he', 'she', 'they',
]);

const FLUENT_LINK_LEFT = new Set([
  'check', 'clean', 'tune', 'test', 'reset', 'replace', 'inspect', 'align',
  'calibrate', 'verify', 'adjust', 'purge', 'start', 'stop', 'open', 'close',
  'place', 'lock', 'fix', 'read', 'save', 'scan', 'pass', 'passed',
  'is', 'are', 'was', 'has', 'have', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'and',
]);

const FLUENT_LINK_RIGHT = new Set([
  'the', 'a', 'an', 'it', 'in', 'on', 'at', 'to', 'up', 'off', 'out', 'all', 'alarm', 'error', 'ready', 'normal', 'ok',
]);

function cleanWord(raw: string): string {
  return raw.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '').toLowerCase();
}

function endsWithConsonantSound(word: string): boolean {
  if (!word) return false;
  // Silent final 'e' preceded by consonant (e.g., tune, replace, make, pipe, valve, stage)
  if (word.length >= 3 && word.endsWith('e') && !/[aeiou]e$/.test(word)) {
    const prev = word[word.length - 2];
    return /[bcdfghjklmnpqrstvwxyz]/.test(prev);
  }
  const last = word[word.length - 1];
  return /[bcdfghjklmnpqrstvwxz]/.test(last);
}

function startsWithVowelSound(word: string): boolean {
  if (!word) return false;
  if (/^(hour|honest|honor)/.test(word)) return true;
  if (/^(uni|use|user|unit|eu)/.test(word)) return false;
  return /^[aeiou]/.test(word);
}

/**
 * 判斷單字是否屬於英文常見弱讀功能字（Weak Form）
 */
export function isWeakFormWord(rawWord: string): boolean {
  const clean = cleanWord(rawWord);
  return Boolean(clean && WEAK_FORM_WORDS.has(clean));
}

/**
 * 判斷相鄰兩字之間在母語自然口語中是否會產生連音（Linking ‿）
 */
export function shouldLinkWords(rawLeft: string, rawRight: string): boolean {
  if (!rawLeft || !rawRight) return false;
  // 若前字尾端已有句點、逗號、分號或冒號，不跨停頓連音
  if (/[.,!?;:]$/.test(rawLeft.trim())) return false;

  const left = cleanWord(rawLeft);
  const right = cleanWord(rawRight);
  if (!left || !right) return false;

  // 1. 最經典母語連音：子音結尾 + 母音開頭（e.g., check‿it, has‿an, is‿ok, pump‿is, tune‿a）
  if (endsWithConsonantSound(left) && startsWithVowelSound(right)) {
    return true;
  }

  // 2. 常見高頻動作/介系詞 + 功能詞／狀態詞連讀（e.g., Check‿the, tune‿the, is‿ready, in‿the）
  if (FLUENT_LINK_LEFT.has(left) && FLUENT_LINK_RIGHT.has(right)) {
    return true;
  }

  // 3. 相同或同部位子音省音連讀（e.g., vacuum‿motor, light‿source, check‿camera, bad‿die）
  const lastChar = left[left.length - 1];
  const firstChar = right[0];
  if (lastChar === firstChar && /[bcdfghjklmnpqrstvwxz]/.test(lastChar)) {
    return true;
  }

  return false;
}

/**
 * 產生附帶 ‿ 連音弧線的純文字句型（供造句工廠、教學提示使用）
 */
export function formatSentenceWithLinkingArcs(sentence: string): string {
  const rawTokens = sentence.trim().split(/\s+/).filter(Boolean);
  if (rawTokens.length <= 1) return sentence.trim();
  let out = rawTokens[0];
  for (let i = 1; i < rawTokens.length; i++) {
    const linked = shouldLinkWords(rawTokens[i - 1], rawTokens[i]);
    out += (linked ? ' ‿ ' : ' ') + rawTokens[i];
  }
  return out;
}
