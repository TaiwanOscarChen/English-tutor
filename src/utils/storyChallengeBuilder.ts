import {
  PlaylistItem,
  DriveStoryScript,
  buildDriveStoryScript,
} from './drivingAudioPlayer';
import { cleanEnglishText } from './speech';

export interface StoryFillBlankChallenge {
  beforeBlank: string;
  afterBlank: string;
  targetWord: string;
  targetHintZh: string;
  fullSentence: string;
  chineseTranslation: string;
  options: string[];
}

export interface ScrambleTile {
  id: string;
  text: string;
}

export interface StoryScrambleChallenge {
  promptContextEn: string;
  promptContextZh: string;
  chineseTarget: string;
  targetSentence: string;
  orderedChunks: string[];
  shuffledChunks: ScrambleTile[];
}

export interface StoryInteractiveEpisode {
  item: PlaylistItem;
  script: DriveStoryScript;
  fillBlank: StoryFillBlankChallenge;
  scramble: StoryScrambleChallenge;
}

const FALLBACK_FAB_DISTRACTORS = [
  'sensor',
  'chamber',
  'wafer',
  'recipe',
  'valve',
  'pressure',
  'vacuum',
  'alarm',
  'robot',
  'verify',
  'check',
  'reset',
  'calibrate',
  'inspect',
  'adjust',
  'confirm',
  'monitor',
  'signal',
  'alignment',
  'module',
  'substrate',
  'handler',
  'manual',
  'status',
];

const STOP_WORDS = new Set([
  'i',
  'we',
  'you',
  'he',
  'she',
  'it',
  'they',
  'the',
  'a',
  'an',
  'is',
  'am',
  'are',
  'was',
  'were',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'with',
  'and',
  'or',
  'my',
  'our',
  'your',
  'this',
  'that',
  'please',
  'now',
  'before',
  'after',
]);

/**
 * 確定性洗牌（使用 seed 避免同一次 render 閃爍，又能確保選項與打散詞塊分布均勻）
 */
function seededShuffle<T>(arr: T[], seed: number): T[] {
  const result = [...arr];
  let s = Math.abs(seed) + 1337;
  for (let i = result.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 拆解故事重點單字為「單字填空」挑戰
 */
function buildFillBlankChallenge(
  item: PlaylistItem,
  allItems: PlaylistItem[],
  seed: number
): StoryFillBlankChallenge {
  const fullSentence = cleanEnglishText(item.english || '').trim() || item.english.trim();
  const chineseTranslation = item.chinese || '';

  const verbCandidate = cleanEnglishText(item.cleanSvo.verbEn || '').trim();
  const objCandidate = cleanEnglishText(item.cleanSvo.objectEn || '').trim();
  const verbZh = item.cleanSvo.verbZh || '';
  const objZh = item.cleanSvo.objectZh || '';

  let targetWord = '';
  let targetHintZh = '';
  let matchIndex = -1;
  let matchLength = 0;

  // 優先挑選高價值的受詞關鍵詞或動詞（能精準出現在原句中的短詞 1~2 字）
  const candidates: Array<{ phrase: string; hintZh: string }> = [];
  if (objCandidate) {
    const objWords = objCandidate.split(/\s+/).filter(Boolean);
    if (objWords.length <= 2) {
      candidates.push({ phrase: objCandidate, hintZh: objZh || '核心元件/對象' });
    } else {
      const meaningful = objWords.filter((w) => !STOP_WORDS.has(w.toLowerCase()));
      if (meaningful.length > 0) {
        candidates.push({
          phrase: meaningful[meaningful.length - 1],
          hintZh: objZh || '核心關鍵字',
        });
      }
    }
  }
  if (verbCandidate) {
    const verbWords = verbCandidate.split(/\s+/).filter(Boolean);
    if (verbWords.length <= 2 && !STOP_WORDS.has(verbWords[0].toLowerCase())) {
      candidates.push({ phrase: verbCandidate, hintZh: verbZh || '核心動作' });
    }
  }

  // 依 seed 交替考受詞與動詞，讓每次挑戰更有變化
  const orderedCandidates =
    seed % 2 === 1 && candidates.length > 1
      ? [candidates[1], candidates[0]]
      : candidates;

  for (const cand of orderedCandidates) {
    const regex = new RegExp(`\\b${escapeRegExp(cand.phrase)}\\b`, 'i');
    const m = regex.exec(fullSentence);
    if (m && m.index >= 0) {
      targetWord = m[0];
      targetHintZh = cand.hintZh;
      matchIndex = m.index;
      matchLength = m[0].length;
      break;
    }
  }

  // 若 SVO 短語沒直接命中原句，從原句挑選最長的有意義關鍵單字
  if (!targetWord || matchIndex < 0) {
    const tokens = fullSentence.match(/[A-Za-z0-9-]+/g) || [];
    const contentTokens = tokens.filter(
      (t) => t.length >= 3 && !STOP_WORDS.has(t.toLowerCase())
    );
    const chosen =
      contentTokens.sort((a, b) => b.length - a.length)[0] ||
      tokens[tokens.length - 1] ||
      'check';
    const regex = new RegExp(`\\b${escapeRegExp(chosen)}\\b`, 'i');
    const m = regex.exec(fullSentence);
    if (m) {
      targetWord = m[0];
      matchIndex = m.index;
      matchLength = m[0].length;
    } else {
      targetWord = chosen;
      matchIndex = 0;
      matchLength = 0;
    }
    targetHintZh = objZh || verbZh || '故事重點字彙';
  }

  const beforeBlank = matchLength > 0 ? fullSentence.slice(0, matchIndex) : '';
  const afterBlank =
    matchLength > 0 ? fullSentence.slice(matchIndex + matchLength) : fullSentence;

  // 從其他課程的 SVO 收集同類型干擾選項，再以通用半導體字彙補齊至 4 個
  const isTargetMultiWord = targetWord.includes(' ');
  const distractorPool: string[] = [];
  const seen = new Set<string>([targetWord.toLowerCase()]);

  for (const other of allItems) {
    if (other.lessonId === item.lessonId) continue;
    const rawCands = [
      cleanEnglishText(other.cleanSvo.objectEn || '').trim(),
      cleanEnglishText(other.cleanSvo.verbEn || '').trim(),
    ];
    for (const c of rawCands) {
      if (!c) continue;
      const words = c.split(/\s+/).filter(Boolean);
      const picked = isTargetMultiWord
        ? words.length <= 2
          ? c
          : words.slice(-2).join(' ')
        : words.find((w) => w.length >= 3 && !STOP_WORDS.has(w.toLowerCase())) || '';
      const normalized = picked.replace(/[.,?!]+$/g, '').trim();
      if (
        normalized &&
        normalized.length >= 3 &&
        !seen.has(normalized.toLowerCase())
      ) {
        seen.add(normalized.toLowerCase());
        distractorPool.push(normalized);
      }
    }
  }

  for (const fb of FALLBACK_FAB_DISTRACTORS) {
    if (!seen.has(fb.toLowerCase())) {
      seen.add(fb.toLowerCase());
      distractorPool.push(fb);
    }
  }

  const pickedDistractors = seededShuffle(distractorPool, seed + 17).slice(0, 3);
  const options = seededShuffle([targetWord, ...pickedDistractors], seed + 41);

  return {
    beforeBlank,
    afterBlank,
    targetWord,
    targetHintZh,
    fullSentence,
    chineseTranslation,
    options,
  };
}

/**
 * 將關鍵英文句切分為 4~7 個自然語塊，建立「關鍵句重組」挑戰
 */
function buildScrambleChallenge(
  item: PlaylistItem,
  script: DriveStoryScript,
  seed: number
): StoryScrambleChallenge {
  const targetSentence =
    cleanEnglishText(item.english || '').trim() || item.english.trim();
  const rawWords = targetSentence
    .replace(/\s+([.,?!])/g, '$1')
    .split(/\s+/)
    .filter(Boolean);

  // 若字數 > 6，智慧合併短冠詞/介系詞與下一個字，讓重組維持在 4~6 個流暢語塊
  let orderedChunks: string[] = [];
  if (rawWords.length <= 6) {
    orderedChunks = rawWords;
  } else {
    let i = 0;
    while (i < rawWords.length) {
      const w = rawWords[i];
      const low = w.toLowerCase().replace(/[^a-z']/g, '');
      const shouldMergeWithNext =
        i + 1 < rawWords.length &&
        (STOP_WORDS.has(low) || w.length <= 2) &&
        orderedChunks.length < 6;
      if (shouldMergeWithNext) {
        orderedChunks.push(`${w} ${rawWords[i + 1]}`);
        i += 2;
      } else {
        orderedChunks.push(w);
        i += 1;
      }
    }
  }

  if (orderedChunks.length < 2) {
    orderedChunks = rawWords.length >= 2 ? rawWords : [targetSentence];
  }

  const baseTiles: ScrambleTile[] = orderedChunks.map((text, idx) => ({
    id: `chunk-${seed}-${idx}`,
    text,
  }));

  let shuffled = seededShuffle(baseTiles, seed + 83);
  // 保證洗牌結果與正確順序不同（避免還沒重組就已經排好）
  if (
    shuffled.length >= 2 &&
    shuffled.every((tile, idx) => tile.text === orderedChunks[idx])
  ) {
    shuffled = [...shuffled.slice(1), shuffled[0]];
  }

  return {
    promptContextEn: script.colleagueDialogue.questionEn,
    promptContextZh: script.colleagueDialogue.questionZh,
    chineseTarget: item.chinese || '',
    targetSentence,
    orderedChunks,
    shuffledChunks: shuffled,
  };
}

const ELEMENTARY_EASY_DISTRACTORS = [
  'check',
  'fix',
  'stop',
  'open',
  'clean',
  'reset',
  'test',
  'pump',
  'valve',
  'sensor',
  'wafer',
  'tool',
  'alarm',
  'power',
];

function buildElementaryFillBlankChallenge(
  script: DriveStoryScript,
  seed: number
): StoryFillBlankChallenge {
  const elem = script.elementary;
  const fullSentence = elem.simpleEnglish;
  // 挑選第 2 塊(動作)或第 3 塊(東西)作為超簡單填空題
  const pickIdx = seed % 2 === 0 ? 1 : 2;
  const targetBlock = elem.blocks[pickIdx] || elem.blocks[1] || elem.blocks[0];
  const targetWord = targetBlock.en;
  const targetHintZh = `${targetBlock.zh}（唸作：${targetBlock.taiwanSound}）`;

  const regex = new RegExp(`\\b${escapeRegExp(targetWord)}\\b`, 'i');
  const m = regex.exec(fullSentence);
  const beforeBlank = m ? fullSentence.slice(0, m.index) : '';
  const afterBlank = m ? fullSentence.slice(m.index + m[0].length) : '';

  const seen = new Set<string>([targetWord.toLowerCase()]);
  const pool = ELEMENTARY_EASY_DISTRACTORS.filter((w) => {
    const low = w.toLowerCase();
    if (seen.has(low)) return false;
    seen.add(low);
    return true;
  });
  const pickedDistractors = seededShuffle(pool, seed + 19).slice(0, 3);
  const options = seededShuffle([targetWord, ...pickedDistractors], seed + 43);

  return {
    beforeBlank,
    afterBlank,
    targetWord,
    targetHintZh,
    fullSentence,
    chineseTranslation: elem.simpleChinese,
    options,
  };
}

function buildElementaryScrambleChallenge(
  script: DriveStoryScript,
  seed: number
): StoryScrambleChallenge {
  const elem = script.elementary;
  // 僅用 3 個超簡單積木（1. 誰 + 2. 做什麼 + 3. 東西），讓英文零基礎秒懂成就感滿滿
  const orderedChunks = elem.blocks.map((b, idx) =>
    idx === elem.blocks.length - 1 ? `${b.en}.` : b.en
  );
  const baseTiles: ScrambleTile[] = orderedChunks.map((text, idx) => ({
    id: `elem-chunk-${seed}-${idx}`,
    text,
  }));

  let shuffled = seededShuffle(baseTiles, seed + 89);
  if (
    shuffled.length >= 2 &&
    shuffled.every((tile, idx) => tile.text === orderedChunks[idx])
  ) {
    shuffled = [...shuffled.slice(1), shuffled[0]];
  }

  return {
    promptContextEn: elem.easyUpgradeEn,
    promptContextZh: `照順序排「1.誰 → 2.做什麼 → 3.東西」：${elem.simpleChinese}`,
    chineseTarget: elem.simpleChinese,
    targetSentence: elem.simpleEnglish,
    orderedChunks,
    shuffledChunks: shuffled,
  };
}

/**
 * 建立單集完整「故事中學習」互動闖關包（故事劇本 + 單字填空 + 關鍵句重組）
 * 預設開啟 elementaryMode（國小 3 字超簡單模式），零文法負擔
 */
export function buildStoryInteractiveEpisode(
  item: PlaylistItem,
  allItems: PlaylistItem[],
  trackIndex: number,
  elementaryMode: boolean = true
): StoryInteractiveEpisode {
  const totalTracks = Math.max(1, allItems.length);
  const script = buildDriveStoryScript(item, trackIndex, totalTracks);
  const seed =
    trackIndex * 31 +
    item.lessonId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  return {
    item,
    script,
    fillBlank: elementaryMode
      ? buildElementaryFillBlankChallenge(script, seed)
      : buildFillBlankChallenge(item, allItems, seed),
    scramble: elementaryMode
      ? buildElementaryScrambleChallenge(script, seed + 7)
      : buildScrambleChallenge(item, script, seed + 7),
  };
}
