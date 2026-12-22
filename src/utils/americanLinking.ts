/**
 * 美式連音（American English Linking）輕量偵測與對比試聽引擎（$0 純前端）
 *
 * 功能：
 * 1. 自動偵測常見實戰連音組合（如 Check‿it, Get‿off, Wait‿for, Let‿us, Turn‿on）
 *    以及自然的「子音尾 + 母音頭 (C‿V)」連音。
 * 2. 提供輕量連音符號 `‿` 標記位置索引，不破壞單字點擊查詢與卡拉 OK 逐字高亮。
 * 3. 提供「拆字 0.65x → 自然 0.90x」一鍵對比朗讀。
 */

import { SPEECH_RATE_CONFIG } from '../data/ssotAppConfig';
import { cancelSpeech, speakBilingualQueue } from './speech';

export interface LinkingPair {
  /** 左側單字在句子單字陣列中的索引（0-based） */
  leftWordIndex: number;
  /** 右側單字在句子單字陣列中的索引（0-based） */
  rightWordIndex: number;
  leftWord: string;
  rightWord: string;
  displayPair: string;
  tipZh: string;
}

export interface SentenceLinkingAnalysis {
  pairs: LinkingPair[];
  /** 可在該 wordIndex 之後顯示輕量連音符號 `‿` 的索引集合 */
  linkAfterWordIndices: Set<number>;
}

const KNOWN_LINKING_PAIRS: ReadonlyArray<{
  left: string;
  right: string;
  tipZh: string;
}> = [
  { left: 'check', right: 'it', tipZh: '子音 k 連到母音 i → 唸起來像「切-ki-t」' },
  { left: 'check', right: 'out', tipZh: '子音 k 滑向母音 out → 順口連讀' },
  { left: 'get', right: 'off', tipZh: 't 輕彈音滑到 off → 像「給-doff」' },
  { left: 'get', right: 'on', tipZh: 't 輕彈音連到 on → 像「給-don」' },
  { left: 'get', right: 'up', tipZh: 't 輕彈音連到 up → 像「給-dup」' },
  { left: 'get', right: 'out', tipZh: 't 輕彈音連到 out → 像「給-dout」' },
  { left: 'get', right: 'it', tipZh: 't 彈音連到 it → 像「給-dit」' },
  { left: 'wait', right: 'for', tipZh: 't 弱化收尾直接滑向 for → 自然不停頓' },
  { left: 'wait', right: 'a', tipZh: 't 彈音連到 a → 像「威-da」' },
  { left: 'let', right: 'us', tipZh: 't 彈音連到 us → 像「雷-dus」' },
  { left: 'let', right: 'it', tipZh: 't 彈音連到 it → 像「雷-dit」' },
  { left: 'turn', right: 'on', tipZh: 'n 鼻音自然滑入 on → 像「特-non」' },
  { left: 'turn', right: 'off', tipZh: 'n 鼻音自然滑入 off → 像「特-noff」' },
  { left: 'pick', right: 'up', tipZh: 'k 連到 up → 像「皮-kup」' },
  { left: 'pick', right: 'it', tipZh: 'k 連到 it → 像「皮-kit」' },
  { left: 'look', right: 'at', tipZh: 'k 連到 at → 像「路-kat」' },
  { left: 'plug', right: 'in', tipZh: 'g 連到 in → 像「普拉-gin」' },
  { left: 'log', right: 'in', tipZh: 'g 連到 in → 像「洛-gin」' },
  { left: 'log', right: 'out', tipZh: 'g 連到 out → 像「洛-gout」' },
  { left: 'put', right: 'on', tipZh: 't 彈音連到 on → 像「普-don」' },
  { left: 'put', right: 'it', tipZh: 't 彈音連到 it → 像「普-dit」' },
  { left: 'take', right: 'off', tipZh: 'k 連到 off → 像「鐵-koff」' },
  { left: 'take', right: 'a', tipZh: 'k 連到 a → 像「鐵-ka」' },
  { left: 'take', right: 'it', tipZh: 'k 連到 it → 像「鐵-kit」' },
  { left: 'set', right: 'up', tipZh: 't 彈音連到 up → 像「塞-dup」' },
  { left: 'clean', right: 'up', tipZh: 'n 連到 up → 像「克林-nup」' },
  { left: 'back', right: 'up', tipZh: 'k 連到 up → 像「拜-kup」' },
  { left: 'hold', right: 'on', tipZh: 'd 連到 on → 像「侯-don」' },
  { left: 'come', right: 'in', tipZh: 'm 連到 in → 像「康-min」' },
  { left: 'come', right: 'on', tipZh: 'm 連到 on → 像「康-mon」' },
  { left: 'find', right: 'out', tipZh: 'd 連到 out → 像「范-dout」' },
  { left: 'work', right: 'on', tipZh: 'k 連到 on → 像「沃-kon」' },
  { left: 'work', right: 'out', tipZh: 'k 連到 out → 像「沃-kout」' },
  { left: 'run', right: 'out', tipZh: 'n 連到 out → 像「軟-nout」' },
  { left: 'cut', right: 'off', tipZh: 't 彈音連到 off → 像「卡-doff」' },
  { left: 'power', right: 'on', tipZh: 'r 捲舌滑入 on → 像「帕歐-ron」' },
  { left: 'power', right: 'off', tipZh: 'r 捲舌滑入 off → 像「帕歐-roff」' },
  { left: 'switch', right: 'on', tipZh: 'ch 連到 on → 順口連讀' },
  { left: 'switch', right: 'off', tipZh: 'ch 連到 off → 順口連讀' },
  { left: 'fill', right: 'in', tipZh: 'l 滑入 in → 像「菲-lin」' },
  { left: 'fill', right: 'out', tipZh: 'l 滑入 out → 像「菲-lout」' },
  { left: 'hand', right: 'over', tipZh: 'd 滑入 over → 像「漢-dover」' },
  { left: 'pass', right: 'on', tipZh: 's 滑入 on → 像「派-son」' },
  { left: 'fix', right: 'it', tipZh: 's 滑入 it → 像「菲克-sit」' },
  { left: 'stop', right: 'it', tipZh: 'p 滑入 it → 像「史塔-pit」' },
  { left: 'test', right: 'it', tipZh: 't 連到 it → 像「泰斯-tit」' },
  { left: 'open', right: 'it', tipZh: 'n 連到 it → 像「歐噴-nit」' },
  { left: 'close', right: 'it', tipZh: 'z 連到 it → 像「克洛-zit」' },
  { left: 'lock', right: 'it', tipZh: 'k 連到 it → 像「拉-kit」' },
  { left: 'reset', right: 'it', tipZh: 't 彈音連到 it → 像「瑞塞-dit」' },
  { left: 'send', right: 'it', tipZh: 'd 連到 it → 像「仙-dit」' },
  { left: 'need', right: 'a', tipZh: 'd 連到 a → 像「尼-da」' },
  { left: 'have', right: 'a', tipZh: 'v 連到 a → 像「哈-va」' },
  { left: 'make', right: 'a', tipZh: 'k 連到 a → 像「美-ka」' },
  { left: 'for', right: 'a', tipZh: 'r 滑入 a → 像「佛-ra」' },
  { left: 'in', right: 'a', tipZh: 'n 滑入 a → 像「因-na」' },
  { left: 'on', right: 'a', tipZh: 'n 滑入 a → 像「昂-na」' },
  { left: 'at', right: 'a', tipZh: 't 彈音滑入 a → 像「愛-da」' },
  { left: 'is', right: 'it', tipZh: 'z 滑入 it → 像「依-zit」' },
  { left: 'not', right: 'a', tipZh: 't 彈音滑入 a → 像「納-da」' },
  { left: 'what', right: 'is', tipZh: 't 彈音滑入 is → 像「瓦-diz」' },
  { left: 'that', right: 'is', tipZh: 't 彈音滑入 is → 像「雷-diz」' },
  { left: 'it', right: 'is', tipZh: 't 彈音滑入 is → 像「依-diz」' },
  { left: 'an', right: 'alarm', tipZh: 'n 滑入 alarm → 像「安-nalarm」' },
  { left: 'an', right: 'error', tipZh: 'n 滑入 error → 像「安-nerror」' },
  { left: 'an', right: 'order', tipZh: 'n 滑入 order → 像「安-norder」' },
];

const KNOWN_PAIR_MAP = new Map<string, string>(
  KNOWN_LINKING_PAIRS.map((p) => [`${p.left}|${p.right}`, p.tipZh])
);

const ENDS_WITH_CONSONANT_SOUND = /[bcdfgklmnprstvz]$/i;
const STARTS_WITH_VOWEL_SOUND = /^[aeiou]/i;
const HAS_HARD_PUNCTUATION_END = /[.,!?;:()—–]$/;

function cleanTokenWord(token: string): string {
  return token.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '');
}

/**
 * 分析英文句子中的美式連音組合（優先精準常用組，輔以自然 C‿V 連音，上限 3 組維持畫面清爽）
 */
export function detectLinkingPairs(englishSentence: string): SentenceLinkingAnalysis {
  const tokens = String(englishSentence || '')
    .trim()
    .split(/\s+/)
    .filter((t) => /[A-Za-z0-9]/.test(t));

  const pairs: LinkingPair[] = [];
  const linkAfterWordIndices = new Set<number>();

  if (tokens.length < 2) {
    return { pairs, linkAfterWordIndices };
  }

  for (let i = 0; i < tokens.length - 1; i++) {
    if (pairs.length >= 3) break;
    const rawLeft = tokens[i];
    const rawRight = tokens[i + 1];

    // 遇到標點符號斷句不連音
    if (HAS_HARD_PUNCTUATION_END.test(rawLeft)) continue;

    const leftWord = cleanTokenWord(rawLeft);
    const rightWord = cleanTokenWord(rawRight);
    if (!leftWord || !rightWord) continue;

    const leftLower = leftWord.toLowerCase();
    const rightLower = rightWord.toLowerCase();

    const knownTip = KNOWN_PAIR_MAP.get(`${leftLower}|${rightLower}`);
    if (knownTip) {
      pairs.push({
        leftWordIndex: i,
        rightWordIndex: i + 1,
        leftWord,
        rightWord,
        displayPair: `${leftWord}‿${rightWord}`,
        tipZh: knownTip,
      });
      linkAfterWordIndices.add(i);
      continue;
    }

    // 自然 C‿V 連音（子音結尾 + 母音開頭，避免前一個已被標記造成整句過密）
    if (
      !linkAfterWordIndices.has(i - 1) &&
      leftLower.length >= 2 &&
      rightLower.length >= 2 &&
      ENDS_WITH_CONSONANT_SOUND.test(leftLower) &&
      STARTS_WITH_VOWEL_SOUND.test(rightLower) &&
      !/^(i|you)$/i.test(rightLower)
    ) {
      pairs.push({
        leftWordIndex: i,
        rightWordIndex: i + 1,
        leftWord,
        rightWord,
        displayPair: `${leftWord}‿${rightWord}`,
        tipZh: '前字子音尾自然滑入後字母音頭',
      });
      linkAfterWordIndices.add(i);
    }
  }

  return { pairs, linkAfterWordIndices };
}

/**
 * 將句子輸出含輕量連音符號 `‿` 的純文字（供工具與驗證用）
 */
export function formatSentenceWithLinkingMarks(englishSentence: string): string {
  const analysis = detectLinkingPairs(englishSentence);
  const rawTokens = String(englishSentence || '').split(/(\s+)/);
  let wordCounter = 0;
  let result = '';

  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];
    const isWord = /[A-Za-z0-9]/.test(tok);
    if (isWord) {
      const idx = wordCounter++;
      result += tok;
      if (analysis.linkAfterWordIndices.has(idx) && i + 1 < rawTokens.length && /^\s+$/.test(rawTokens[i + 1])) {
        result += '‿';
        i++; // 跳過原本空白，改以輕量連音弧線連接
      }
    } else {
      result += tok;
    }
  }

  return result;
}

/**
 * 一鍵「拆字 0.65x → 自然 0.90x」美式連音對比試聽
 * 先用 0.65x 拆開讀出重點連音詞塊（或慢速整句），停頓 380ms 後再用 0.90x 自然流暢朗讀整句。
 */
export function playLinkingComparison(
  englishSentence: string,
  callbacks?: {
    onPhaseChange?: (phase: 'split' | 'natural' | 'idle') => void;
  }
): { cancel: () => void; promise: Promise<void> } {
  const cleaned = String(englishSentence || '').trim();
  if (!cleaned) {
    callbacks?.onPhaseChange?.('idle');
    return { cancel: () => {}, promise: Promise.resolve() };
  }

  const analysis = detectLinkingPairs(cleaned);
  // 若有偵測到連音詞組，第 1 段先以逗號微隔拆讀該句讓耳朵聽清單字邊界，第 2 段以 0.90x 自然連讀整句
  const splitVersion =
    analysis.pairs.length > 0
      ? cleaned.replace(/\s+/g, ', ')
      : cleaned;

  cancelSpeech();
  callbacks?.onPhaseChange?.('split');

  let cancelled = false;
  const { cancel: cancelQueue, promise } = speakBilingualQueue(
    [
      {
        text: splitVersion,
        lang: 'en-US',
        rate: SPEECH_RATE_CONFIG.LINKING_SPLIT,
        pauseAfterMs: 420,
      },
      {
        text: cleaned,
        lang: 'en-US',
        rate: SPEECH_RATE_CONFIG.LINKING_NATURAL,
        pauseAfterMs: 120,
      },
    ],
    {
      onStartSegment: (idx) => {
        if (cancelled) return;
        callbacks?.onPhaseChange?.(idx === 0 ? 'split' : 'natural');
      },
    }
  );

  const wrappedPromise: Promise<void> = promise
    .then(() => undefined)
    .finally(() => {
      if (!cancelled) {
        callbacks?.onPhaseChange?.('idle');
      }
    });

  return {
    cancel: () => {
      cancelled = true;
      cancelQueue();
      callbacks?.onPhaseChange?.('idle');
    },
    promise: wrappedPromise,
  };
}
