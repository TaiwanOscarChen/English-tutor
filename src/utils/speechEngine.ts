/**
 * FSE Studio 廣播級單例語音播放引擎 (Broadcast-Grade Singleton Speech Engine)
 *
 * 100% 純前端 $0 零額外費用（原生 Web Speech API + Web Audio API）。
 * 集中實作 7 大底層穩定性防呆與中英差異化舒適語速：
 *  1. GC Reference Lock：模組級陣列與變數鎖定活躍 SpeechSynthesisUtterance，防止瀏覽器中途回收斷音。
 *  2. cancel() 80ms 冷卻緩衝 + playbackSessionId 防重疊鎖：杜絕同幀 cancel+speak 吞句與雙音重疊爆音。
 *  3. Voice Lock 鎖定單一最穩定聲線：快取 voiceschanged 清單，英／中各鎖定 1 組最佳聲線（含遠端異常即時本機備援）。
 *  4. 車機藍牙 A2DP 防吃字預喚醒：每段英文開始前以 Web Audio API 播放 150ms、gain = 0.001 暖機訊號。
 *  5. 長句超過 100 字元自動依標點切分 + 動態安全看門狗（max(6000ms, len * 180ms / rate)）防 Chrome 15 秒卡死。
 *  6. 句間呼吸停頓常數（英→中 400ms、項目結束 600ms）。
 *  7. 單字與例句點按統一走本引擎（單字自動 0.65x 超慢清晰發音），並以 speechRateRef 即時動態寫入語速。
 */

import { useState, useEffect } from 'react';
import { ensureSharedAudioContextRunning } from './audioEffects';
import {
  getStoredGlobalSpeechSpeed,
  saveGlobalSpeechSpeed,
} from './speechSpeedCalibrator';
import { SPEECH_RATE_CONFIG } from '../data/ssotAppConfig';
import {
  claimCarMediaSessionFocus,
  getEffectiveSpeechSynthesisVolume,
  isDriveLoudModeEnabled,
} from './carAudioBooster';
import {
  humanizeTextForTTS,
  shapeHumanProsodyChunks,
  type ProsodyChunk,
} from './humanProsodyEngine';

export { humanizeTextForTTS };

export type SpeechEngineLang = 'en-US' | 'en-GB' | 'zh-TW';

export interface KaraokeSyncState {
  isSpeaking: boolean;
  lang: SpeechEngineLang | null;
  text: string;
  currentWordIndex: number;
  currentCharIndex: number;
  progress: number;
  totalWords: number;
  updatedAt: number;
}

export const INITIAL_KARAOKE_SYNC_STATE: KaraokeSyncState = {
  isSpeaking: false,
  lang: null,
  text: '',
  currentWordIndex: -1,
  currentCharIndex: 0,
  progress: 0,
  totalWords: 0,
  updatedAt: 0,
};

export const SPEECH_RATE_PRESETS = [
  SPEECH_RATE_CONFIG.ULTRA_SLOW,
  SPEECH_RATE_CONFIG.COMFORT_DRIVE,
  SPEECH_RATE_CONFIG.NATURAL,
] as const;
export const DEFAULT_SPEECH_RATE = SPEECH_RATE_CONFIG.COMFORT_DRIVE; // 0.75x
export const TAP_WORD_SLOW_RATE = SPEECH_RATE_CONFIG.TAP_WORD; // 0.65x
export const CANCEL_COOLDOWN_MS = 80;
export const BLUETOOTH_PREWAKE_MS = 150;
export const BLUETOOTH_PREWAKE_GAIN = 0.0012;
export const EN_TO_ZH_BREATHING_GAP_MS = 450;
export const ITEM_TRANSITION_BREATHING_GAP_MS = 700;
export const DIALOGUE_TURN_BREATHING_GAP_MS = 450;
export const MAX_CHUNK_CHARS_EN = 100;
export const MAX_CHUNK_CHARS_ZH = 50;

const PREFERRED_EN_URI_KEY = 'CLEANROOM_PREFERRED_VOICE_URI';
const PREFERRED_ZH_URI_KEY = 'CLEANROOM_PREFERRED_TAIWAN_VOICE_URI';
const VOICE_FAILURE_COOLDOWN_MS = 5 * 60 * 1000;

export interface SpeakEngineOptions {
  lang?: SpeechEngineLang;
  /** 若省略或傳 undefined，即時讀取 speechRateRef.current（中文自動套用 Math.min(enRate + 0.15, 0.95)） */
  rate?: number;
  /** 強制使用固定倍率（例如點單字 0.65x、雙速訓練特定段），否則跟著全站 speechRateRef 即時變動 */
  lockRate?: boolean;
  pitch?: number;
  volume?: number;
  speakerRole?: 'A' | 'B';
  /** 是否在本次發音前中斷先前的播音（預設 false 供佇列使用；點擊發音傳 true） */
  interrupt?: boolean;
  /** 結束後額外留白毫秒數 */
  pauseAfterMs?: number;
  /** 外部取消檢查函式 */
  isCancelled?: () => boolean;
  onStart?: () => void;
  onBoundary?: (charIndex: number, totalChars: number) => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export interface LockedVoicesSnapshot {
  enVoice: SpeechSynthesisVoice | null;
  zhVoice: SpeechSynthesisVoice | null;
  dialogueA: SpeechSynthesisVoice | null;
  dialogueB: SpeechSynthesisVoice | null;
  hasDistinctDialogueVoices: boolean;
  totalVoices: number;
}

// ============================================================================
// 1. 模組級 GC Reference Lock（防止 Chrome / Safari 中途回收 SpeechSynthesisUtterance）
// ============================================================================
const activeUtterancesRef: SpeechSynthesisUtterance[] = [];
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;

function pinUtterance(utt: SpeechSynthesisUtterance): void {
  activeUtteranceRef = utt;
  if (!activeUtterancesRef.includes(utt)) {
    activeUtterancesRef.push(utt);
  }
  if (typeof window !== 'undefined') {
    const winSet: Set<SpeechSynthesisUtterance> =
      (window as any).__FSE_ACTIVE_UTTERANCES__ || new Set<SpeechSynthesisUtterance>();
    (window as any).__FSE_ACTIVE_UTTERANCES__ = winSet;
    winSet.add(utt);
    (window as any).__CURRENT_ACTIVE_UTTERANCE__ = utt;
  }
}

function releaseUtterance(utt: SpeechSynthesisUtterance | null): void {
  if (!utt) return;
  const idx = activeUtterancesRef.indexOf(utt);
  if (idx !== -1) {
    activeUtterancesRef.splice(idx, 1);
  }
  if (activeUtteranceRef === utt) {
    activeUtteranceRef = null;
  }
  if (typeof window !== 'undefined') {
    try {
      const winSet = (window as any).__FSE_ACTIVE_UTTERANCES__;
      if (winSet && typeof winSet.delete === 'function') {
        winSet.delete(utt);
      }
      if ((window as any).__CURRENT_ACTIVE_UTTERANCE__ === utt) {
        (window as any).__CURRENT_ACTIVE_UTTERANCE__ = null;
      }
    } catch {}
  }
}

function releaseAllUtterances(): void {
  activeUtterancesRef.length = 0;
  activeUtteranceRef = null;
  if (typeof window !== 'undefined') {
    try {
      const winSet = (window as any).__FSE_ACTIVE_UTTERANCES__;
      if (winSet && typeof winSet.clear === 'function') {
        winSet.clear();
      }
      (window as any).__CURRENT_ACTIVE_UTTERANCE__ = null;
    } catch {}
  }
}

// ============================================================================
// 2. 中英差異化語速與長句切分工具
// ============================================================================

/**
 * 計算中文解說最佳舒適語速：Math.min(speechRate + 0.15, 0.95)
 * 例：英文 0.65x → 中文 0.80x；英文 0.75x → 中文 0.90x；英文 0.90x → 中文 0.95x
 */
export function computeChineseNarrationRate(englishRate: number): number {
  const safeEn = Number.isFinite(englishRate)
    ? Math.max(0.6, Math.min(1.2, englishRate))
    : DEFAULT_SPEECH_RATE;
  return Number(Math.min(safeEn + 0.15, 0.95).toFixed(2));
}

/**
 * 依標點符號（. ? ! ， 。 ； ; ,）將超過上限的長段文字安全切分為短句，防止 Chrome 15 秒斷音卡死
 */
export function splitSafeSpeechChunks(
  rawText: string,
  lang: SpeechEngineLang = 'en-US'
): string[] {
  const normalized = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const maxLen = lang === 'zh-TW' ? MAX_CHUNK_CHARS_ZH : MAX_CHUNK_CHARS_EN;
  if (normalized.length <= maxLen) return [normalized];

  const chunks: string[] = [];
  let remaining = normalized;
  const separators = ['.', '!', '?', '。', '！', '？', '；', ';', '，', ',', ' '];

  while (remaining.length > maxLen) {
    let splitIdx = -1;
    for (const sep of separators) {
      const idx = remaining.lastIndexOf(sep, maxLen);
      if (idx >= Math.floor(maxLen * 0.35)) {
        splitIdx = idx + 1;
        break;
      }
    }
    if (splitIdx <= 0) splitIdx = maxLen;
    const head = remaining.slice(0, splitIdx).trim();
    if (head) chunks.push(head);
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

/**
 * 動態計算單段安全看門狗逾時時間：
 * max(6000ms, text.length * 180ms / rate)（中文每字音節較長給予 320ms/字基準）
 */
export function computeDynamicWatchdogMs(
  text: string,
  rate: number,
  lang: SpeechEngineLang
): number {
  const safeRate = Math.max(0.5, Number.isFinite(rate) ? rate : DEFAULT_SPEECH_RATE);
  const msPerChar = lang === 'zh-TW' ? 320 : 180;
  const computed = Math.ceil((Math.max(1, text.length) * msPerChar) / safeRate);
  return Math.max(6000, Math.min(28000, computed));
}

// ============================================================================
// 3. 固定最穩聲線選擇演算法 (Voice Lock Priority)
// ============================================================================

function isRoboticVoiceName(lowerName: string): boolean {
  return (
    lowerName.includes('espeak') ||
    lowerName.includes('compact') ||
    lowerName.includes('legacy') ||
    lowerName.includes('festival') ||
    lowerName.includes('flite') ||
    lowerName.includes('robot') ||
    lowerName.includes('fred') ||
    lowerName.includes('albert') ||
    lowerName.includes('zarvox') ||
    lowerName.includes('trinoids') ||
    lowerName.includes('boing') ||
    lowerName.includes('bubbles') ||
    lowerName.includes('cellos') ||
    lowerName.includes('whisper')
  );
}

/**
 * 判斷聲線是否屬於高階真人級免費聲線（Natural / Neural / Online / Enhanced / Premium / Studio / Siri / Google）
 */
export function isHighQualityHumanVoice(v: SpeechSynthesisVoice | null | undefined): boolean {
  if (!v) return false;
  const name = (v.name || '').toLowerCase();
  if (isRoboticVoiceName(name)) return false;
  return (
    name.includes('natural') ||
    name.includes('neural') ||
    name.includes('online') ||
    name.includes('enhanced') ||
    name.includes('premium') ||
    name.includes('studio') ||
    name.includes('siri') ||
    name.includes('google us english') ||
    (name.includes('google') && (name.includes('國語') || name.includes('taiwan') || name.includes('臺灣')))
  );
}

/**
 * en-US 真人級免費聲線優先榜：
 * 1. Microsoft Aria Online (Natural) → Microsoft Jenny Online (Natural) → 其他 Natural/Neural/Studio
 * 2. Google US English
 * 3. Ava (Enhanced) / Zoe (Enhanced) / Samantha (Enhanced) / Siri
 * 4. Samantha / Alex → 其他 en-US（大幅降權舊式機械音）
 */
export function rankLockedEnglishVoice(v: SpeechSynthesisVoice): number {
  const name = (v.name || '').toLowerCase();
  const lang = (v.lang || '').toLowerCase();
  if (!lang.startsWith('en') && !name.includes('english')) return -1000;
  if (lang.startsWith('zh') || name.includes('chinese') || name.includes('taiwan') || name.includes('國語')) {
    return -1000;
  }

  const isNeuralOrNatural =
    name.includes('natural') || name.includes('neural') || name.includes('online') || name.includes('studio');
  const isAppleEnhanced =
    name.includes('enhanced') || name.includes('premium') || name.includes('siri');

  let score = 0;
  if (isNeuralOrNatural && name.includes('aria')) {
    score += 740;
  } else if (isNeuralOrNatural && name.includes('jenny')) {
    score += 720;
  } else if (
    isNeuralOrNatural &&
    (name.includes('ava') ||
      name.includes('andrew') ||
      name.includes('emma') ||
      name.includes('brian') ||
      name.includes('guy') ||
      name.includes('steffan') ||
      name.includes('christopher'))
  ) {
    score += 680;
  } else if (name.includes('google us english')) {
    score += 640;
  } else if (isAppleEnhanced && (name.includes('ava') || name.includes('zoe'))) {
    score += 600;
  } else if (isAppleEnhanced && (name.includes('samantha') || name.includes('alex') || name.includes('siri'))) {
    score += 585;
  } else if (isNeuralOrNatural && /^(en[-_]us)$/i.test(v.lang || '')) {
    score += 560;
  } else if (name.includes('samantha') || name.includes('alex')) {
    score += 510;
  } else if (v.localService && /^(en[-_]us)$/i.test(v.lang || '')) {
    score += 370;
  } else if (/^(en[-_]us)$/i.test(v.lang || '')) {
    score += 270;
  } else if (v.localService) {
    score += 200;
  } else {
    score += 100;
  }

  // 關鍵字加權：Natural / Neural / Online / Enhanced / Premium / Studio / Siri
  if (name.includes('natural')) score += 50;
  if (name.includes('neural')) score += 45;
  if (name.includes('online')) score += 30;
  if (name.includes('studio')) score += 40;
  if (name.includes('enhanced')) score += 40;
  if (name.includes('premium')) score += 40;
  if (name.includes('siri')) score += 35;
  if (/^(en[-_]us)$/i.test(v.lang || '') || name.includes('united states')) score += 30;

  if (isRoboticVoiceName(name)) score -= 450;
  if (
    (name.includes('zira') || name.includes('david') || name.includes('mark')) &&
    !name.includes('natural') &&
    !name.includes('neural')
  ) {
    score -= 180;
  }
  return score;
}

/**
 * zh-TW 真人級免費聲線優先榜：
 * 1. Microsoft HsiaoChen Online (Natural) → Microsoft YunJhe Online (Natural) → 其他 Natural/Neural
 * 2. Google 國語（臺灣）
 * 3. Meijia (Enhanced) / Siri → Meijia → 其他 zh-TW
 */
export function rankLockedTaiwanVoice(v: SpeechSynthesisVoice): number {
  const name = (v.name || '').toLowerCase();
  const lang = (v.lang || '').toLowerCase();
  const isTw =
    lang.includes('tw') ||
    lang.includes('taiwan') ||
    name.includes('taiwan') ||
    name.includes('台灣') ||
    name.includes('臺灣') ||
    name.includes('國語') ||
    name.includes('meijia') ||
    name.includes('mei-jia') ||
    name.includes('hsiaochen') ||
    name.includes('yunjhe') ||
    name.includes('hsiaoyu');
  if (!isTw && !lang.startsWith('zh')) return -1000;

  const isNeuralOrNatural =
    name.includes('natural') || name.includes('neural') || name.includes('online') || name.includes('studio');
  const isAppleEnhanced =
    name.includes('enhanced') || name.includes('premium') || name.includes('siri');

  let score = 0;
  if (isNeuralOrNatural && name.includes('hsiaochen')) {
    score += 740;
  } else if (isNeuralOrNatural && name.includes('yunjhe')) {
    score += 720;
  } else if (isNeuralOrNatural && name.includes('hsiaoyu')) {
    score += 680;
  } else if (name.includes('google') && (name.includes('國語') || isTw)) {
    score += 640;
  } else if (isAppleEnhanced && (name.includes('meijia') || name.includes('mei-jia') || name.includes('siri'))) {
    score += 600;
  } else if (name.includes('hsiaochen') || name.includes('yunjhe')) {
    score += 540;
  } else if (name.includes('meijia') || name.includes('mei-jia')) {
    score += 500;
  } else if (v.localService && (lang.includes('tw') || isTw)) {
    score += 370;
  } else if (isTw) {
    score += 270;
  } else if (v.localService) {
    score += 180;
  } else {
    score += 100;
  }

  if (name.includes('natural')) score += 50;
  if (name.includes('neural')) score += 45;
  if (name.includes('online')) score += 30;
  if (name.includes('studio')) score += 40;
  if (name.includes('enhanced')) score += 40;
  if (name.includes('premium')) score += 40;
  if (name.includes('siri')) score += 35;
  if (isTw) score += 30;

  if (isRoboticVoiceName(name)) score -= 420;
  if ((name.includes('hanhan') || name.includes('yating') || name.includes('zhiwei')) && !name.includes('natural')) {
    score -= 160;
  }
  return score;
}

/**
 * 智慧選取最強真人級免費聲線 (Neural / Natural / Google / Enhanced 優先)
 */
export function pickBestHumanVoice(
  lang: SpeechEngineLang,
  explicitVoices?: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  const pool =
    explicitVoices && explicitVoices.length > 0
      ? explicitVoices
      : typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis.getVoices() || []
      : [];
  if (pool.length === 0) return null;

  const ranker = lang === 'zh-TW' ? rankLockedTaiwanVoice : rankLockedEnglishVoice;
  const sorted = pool
    .filter((v) => ranker(v) > -500)
    .sort((a, b) => ranker(b) - ranker(a));
  return sorted[0] || null;
}

/**
 * 取得指定語言高評分聲線清單（最多回傳 limit 個，預設 5 個，供極簡下拉試聽選單使用）
 */
export function getTopHumanVoices(
  lang: SpeechEngineLang,
  limit: number = 5,
  explicitVoices?: SpeechSynthesisVoice[]
): SpeechSynthesisVoice[] {
  const pool =
    explicitVoices && explicitVoices.length > 0
      ? explicitVoices
      : typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis.getVoices() || []
      : [];
  if (pool.length === 0) return [];

  const ranker = lang === 'zh-TW' ? rankLockedTaiwanVoice : rankLockedEnglishVoice;
  const seen = new Set<string>();
  return pool
    .filter((v) => ranker(v) > -500)
    .sort((a, b) => ranker(b) - ranker(a))
    .filter((v) => {
      const key = `${v.voiceURI || ''}::${v.name || ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, Math.max(1, limit));
}

export function getManualPreferredVoiceURI(lang: SpeechEngineLang): string {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return '';
  try {
    const key = lang === 'zh-TW' ? PREFERRED_ZH_URI_KEY : PREFERRED_EN_URI_KEY;
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export function setManualPreferredVoiceURI(lang: SpeechEngineLang, voiceURI: string): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    const key = lang === 'zh-TW' ? PREFERRED_ZH_URI_KEY : PREFERRED_EN_URI_KEY;
    if (voiceURI) {
      localStorage.setItem(key, voiceURI);
    } else {
      localStorage.removeItem(key);
    }
    window.dispatchEvent(new CustomEvent('fse-voice-changed', { detail: { lang, voiceURI } }));
  } catch {}
}

/**
 * 偵測目前裝置是否僅有低階機械聲線（用於在設定頁最下方顯示溫和可關閉的免費真人音質引導）
 */
export function isDeviceUsingLowQualityVoices(explicitVoices?: SpeechSynthesisVoice[]): boolean {
  const pool =
    explicitVoices && explicitVoices.length > 0
      ? explicitVoices
      : typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis.getVoices() || []
      : [];
  if (pool.length === 0) return false;
  const bestEn = pickBestHumanVoice('en-US', pool);
  return Boolean(bestEn && !isHighQualityHumanVoice(bestEn));
}

// ============================================================================
// 4. BroadcastSpeechEngine Singleton 單例類別
// ============================================================================

class BroadcastSpeechEngine {
  /** 全站即時語速 Ref：每次 speak() 前動態讀取，杜絕非同步閉包抓到舊語速 */
  public readonly speechRateRef: { current: number } = {
    current: getStoredGlobalSpeechSpeed(DEFAULT_SPEECH_RATE),
  };

  private playbackSessionId = 0;
  private lastCancelAt = 0;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private lockedEnVoice: SpeechSynthesisVoice | null = null;
  private lockedZhVoice: SpeechSynthesisVoice | null = null;
  private dialogueVoiceA: SpeechSynthesisVoice | null = null;
  private dialogueVoiceB: SpeechSynthesisVoice | null = null;
  private unstableVoiceCooldown = new Map<string, number>();
  private voiceFailures = new Map<string, number>();
  private activePauseWatchdog: ReturnType<typeof setInterval> | null = null;
  private activeAbortResolvers = new Set<() => void>();
  private isListeningVoices = false;
  private karaokeState: KaraokeSyncState = { ...INITIAL_KARAOKE_SYNC_STATE };
  private karaokeListeners = new Set<(state: KaraokeSyncState) => void>();

  constructor() {
    this.initBrowserListeners();
  }

  public getKaraokeState(): KaraokeSyncState {
    return this.karaokeState;
  }

  public subscribeKaraokeSync(listener: (state: KaraokeSyncState) => void): () => void {
    this.karaokeListeners.add(listener);
    try {
      listener(this.karaokeState);
    } catch {}
    return () => {
      this.karaokeListeners.delete(listener);
    };
  }

  public emitKaraokeState(next: Partial<KaraokeSyncState>): void {
    this.karaokeState = {
      ...this.karaokeState,
      ...next,
      updatedAt: Date.now(),
    };
    this.karaokeListeners.forEach((fn) => {
      try {
        fn(this.karaokeState);
      } catch {}
    });
  }

  public resetKaraokeState(): void {
    if (!this.karaokeState.isSpeaking && this.karaokeState.currentWordIndex === -1 && !this.karaokeState.text) {
      return;
    }
    this.karaokeState = { ...INITIAL_KARAOKE_SYNC_STATE, updatedAt: Date.now() };
    this.karaokeListeners.forEach((fn) => {
      try {
        fn(this.karaokeState);
      } catch {}
    });
  }

  private initBrowserListeners(): void {
    if (typeof window === 'undefined') return;

    this.speechRateRef.current = getStoredGlobalSpeechSpeed(DEFAULT_SPEECH_RATE);

    const syncGlobalSpeed = (e?: Event) => {
      const detailSpeed = (e as CustomEvent)?.detail?.speed;
      if (typeof detailSpeed === 'number' && Number.isFinite(detailSpeed) && detailSpeed >= 0.6 && detailSpeed <= 1.25) {
        this.speechRateRef.current = Number(detailSpeed.toFixed(2));
      } else {
        this.speechRateRef.current = getStoredGlobalSpeechSpeed(DEFAULT_SPEECH_RATE);
      }
    };

    try {
      window.addEventListener('fse-global-speed-applied', syncGlobalSpeed);
      window.addEventListener('storage', syncGlobalSpeed);
      window.addEventListener('fse-voice-changed', () => this.refreshLockedVoices());
    } catch {}

    if ('speechSynthesis' in window && !this.isListeningVoices) {
      this.isListeningVoices = true;
      const onVoicesChanged = () => {
        this.refreshLockedVoices();
      };
      try {
        if (typeof window.speechSynthesis.addEventListener === 'function') {
          window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
        }
        window.speechSynthesis.onvoiceschanged = onVoicesChanged;
      } catch {}
      this.refreshLockedVoices();
    }
  }

  /** 取得最新全站語速（即時讀取 ref） */
  public getSpeechRate(): number {
    return this.speechRateRef.current;
  }

  /** 立即更新全站語速並持久化，所有進行中的非同步連播下一句立刻套用 */
  public setSpeechRate(nextRate: number): number {
    const saved = saveGlobalSpeechSpeed(nextRate);
    this.speechRateRef.current = saved;
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(
          new CustomEvent('fse-global-speed-applied', { detail: { speed: saved } })
        );
      } catch {}
    }
    return saved;
  }

  /** 取得中文旁白當下應使用的差異化舒適語速：Math.min(speechRate + 0.15, 0.95) */
  public getChineseNarrationRate(overrideBaseEnRate?: number): number {
    const base =
      typeof overrideBaseEnRate === 'number' && Number.isFinite(overrideBaseEnRate)
        ? overrideBaseEnRate
        : this.speechRateRef.current;
    return computeChineseNarrationRate(base);
  }

  /** 取得目前會話 ID（用於防重疊檢核） */
  public getCurrentSessionId(): number {
    return this.playbackSessionId;
  }

  /** 檢查指定 sessionId 是否仍為最新有效播音會話 */
  public isSessionCurrent(sessionId: number): boolean {
    return sessionId === this.playbackSessionId;
  }

  /** 記錄最後一次 cancel() 時間戳（與外部 speech.ts 共用 80ms 防吞句冷卻） */
  public noteExternalCancel(): void {
    this.lastCancelAt = Date.now();
  }

  /** 取得目前距離上次 cancel() 還需要冷卻的毫秒數（至少 80ms） */
  public getRemainingCancelCooldownMs(): number {
    if (this.lastCancelAt <= 0) return 0;
    const elapsed = Date.now() - this.lastCancelAt;
    if (elapsed < 0 || elapsed >= CANCEL_COOLDOWN_MS) return 0;
    return CANCEL_COOLDOWN_MS - elapsed;
  }

  /** 立即停止所有語音、遞增 playbackSessionId、記錄 80ms 冷卻起點並釋放 GC 鎖 */
  public cancel(): number {
    this.playbackSessionId += 1;
    this.lastCancelAt = Date.now();
    this.stopPauseWatchdog();
    this.resetKaraokeState();

    this.activeAbortResolvers.forEach((abortFn) => {
      try {
        abortFn();
      } catch {}
    });
    this.activeAbortResolvers.clear();

    releaseAllUtterances();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {}
    }

    return this.playbackSessionId;
  }

  private isVoiceCooledDown(voice: SpeechSynthesisVoice): boolean {
    const until = this.unstableVoiceCooldown.get(voice.voiceURI);
    if (!until) return false;
    if (Date.now() >= until) {
      this.unstableVoiceCooldown.delete(voice.voiceURI);
      return false;
    }
    return true;
  }

  public markVoiceFailure(voice: SpeechSynthesisVoice | null | undefined): void {
    if (!voice?.voiceURI) return;
    const key = voice.voiceURI;
    const count = (this.voiceFailures.get(key) || 0) + 1;
    this.voiceFailures.set(key, count);
    if (!voice.localService || count >= 2) {
      this.unstableVoiceCooldown.set(key, Date.now() + VOICE_FAILURE_COOLDOWN_MS);
      this.recomputeLockedVoicesFromCache();
    }
  }

  public markVoiceSuccess(voice: SpeechSynthesisVoice | null | undefined): void {
    if (!voice?.voiceURI) return;
    this.voiceFailures.delete(voice.voiceURI);
    this.unstableVoiceCooldown.delete(voice.voiceURI);
  }

  /** 重新掃描瀏覽器可用聲線並鎖定單一最穩英／中主聲線 */
  public refreshLockedVoices(explicitVoices?: SpeechSynthesisVoice[]): LockedVoicesSnapshot {
    if (explicitVoices && explicitVoices.length > 0) {
      this.cachedVoices = [...explicitVoices];
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const list = window.speechSynthesis.getVoices() || [];
        if (list.length > 0) {
          this.cachedVoices = list;
        }
      } catch {}
    }
    this.recomputeLockedVoicesFromCache();
    return this.getLockedVoicesSnapshot();
  }

  private recomputeLockedVoicesFromCache(): void {
    const all = this.cachedVoices;
    if (!all || all.length === 0) {
      this.lockedEnVoice = null;
      this.lockedZhVoice = null;
      this.dialogueVoiceA = null;
      this.dialogueVoiceB = null;
      return;
    }

    let preferredEnUri: string | null = null;
    let preferredZhUri: string | null = null;
    try {
      if (typeof localStorage !== 'undefined') {
        preferredEnUri = localStorage.getItem(PREFERRED_EN_URI_KEY);
        preferredZhUri = localStorage.getItem(PREFERRED_ZH_URI_KEY);
      }
    } catch {}

    // 1. 鎖定英文主聲線
    const enCandidates = all
      .filter((v) => rankLockedEnglishVoice(v) > -500)
      .sort((a, b) => rankLockedEnglishVoice(b) - rankLockedEnglishVoice(a));
    const healthyEn = enCandidates.filter((v) => !this.isVoiceCooledDown(v));
    const enPool = healthyEn.length > 0 ? healthyEn : enCandidates;
    const manualEn = preferredEnUri ? enPool.find((v) => v.voiceURI === preferredEnUri) : null;
    this.lockedEnVoice = manualEn || enPool[0] || null;

    // 2. 鎖定雙人對話固定 A/B 雙美式聲線（僅供雙人對話使用）
    const usPool = enPool.filter((v) => /^(en[-_]us)$/i.test(v.lang || ''));
    const rolePool = usPool.length >= 2 ? usPool : enPool;
    this.dialogueVoiceA = rolePool[0] || this.lockedEnVoice;
    this.dialogueVoiceB =
      rolePool.find(
        (v) =>
          this.dialogueVoiceA &&
          v.voiceURI !== this.dialogueVoiceA.voiceURI &&
          v.name !== this.dialogueVoiceA.name
      ) || null;

    // 3. 鎖定中文主聲線
    const zhCandidates = all
      .filter((v) => rankLockedTaiwanVoice(v) > -500)
      .sort((a, b) => rankLockedTaiwanVoice(b) - rankLockedTaiwanVoice(a));
    const healthyZh = zhCandidates.filter((v) => !this.isVoiceCooledDown(v));
    const zhPool = healthyZh.length > 0 ? healthyZh : zhCandidates;
    const manualZh = preferredZhUri ? zhPool.find((v) => v.voiceURI === preferredZhUri) : null;
    this.lockedZhVoice = manualZh || zhPool[0] || null;
  }

  public getLockedVoicesSnapshot(): LockedVoicesSnapshot {
    return {
      enVoice: this.lockedEnVoice,
      zhVoice: this.lockedZhVoice,
      dialogueA: this.dialogueVoiceA,
      dialogueB: this.dialogueVoiceB,
      hasDistinctDialogueVoices: Boolean(
        this.dialogueVoiceA &&
          this.dialogueVoiceB &&
          this.dialogueVoiceA.voiceURI !== this.dialogueVoiceB.voiceURI
      ),
      totalVoices: this.cachedVoices.length,
    };
  }

  /** 取得指定語言鎖定好的單一固定聲線 */
  public getLockedVoice(
    lang: SpeechEngineLang,
    options?: { speakerRole?: 'A' | 'B'; preferLocalOnly?: boolean; excludeVoiceURI?: string }
  ): SpeechSynthesisVoice | null {
    if (this.cachedVoices.length === 0) {
      this.refreshLockedVoices();
    }

    if (options?.preferLocalOnly) {
      const isEligible = (v: SpeechSynthesisVoice) =>
        v.localService &&
        (!options.excludeVoiceURI || v.voiceURI !== options.excludeVoiceURI) &&
        !this.isVoiceCooledDown(v);

      if (lang === 'zh-TW') {
        const localZh = this.cachedVoices
          .filter((v) => isEligible(v) && rankLockedTaiwanVoice(v) > -500)
          .sort((a, b) => rankLockedTaiwanVoice(b) - rankLockedTaiwanVoice(a));
        return localZh[0] || null;
      }
      const localEn = this.cachedVoices
        .filter((v) => isEligible(v) && rankLockedEnglishVoice(v) > -500)
        .sort((a, b) => rankLockedEnglishVoice(b) - rankLockedEnglishVoice(a));
      const localUs = localEn.find((v) => /^(en[-_]us)$/i.test(v.lang || ''));
      return localUs || localEn[0] || null;
    }

    if (lang === 'zh-TW') {
      return this.lockedZhVoice;
    }

    if (lang === 'en-GB') {
      const gb = this.cachedVoices
        .filter((v) => /^(en[-_]gb)$/i.test(v.lang || '') && !this.isVoiceCooledDown(v))
        .sort((a, b) => rankLockedEnglishVoice(b) - rankLockedEnglishVoice(a));
      if (gb.length > 0) return gb[0];
    }

    if (options?.speakerRole && this.dialogueVoiceA && this.dialogueVoiceB) {
      return options.speakerRole === 'B' ? this.dialogueVoiceB : this.dialogueVoiceA;
    }

    return this.lockedEnVoice;
  }

  /** 等待 voiceschanged 完成載入（最長 timeoutMs） */
  public async ensureVoicesReady(timeoutMs: number = 750): Promise<SpeechSynthesisVoice[]> {
    if (this.cachedVoices.length > 0) return this.cachedVoices;
    this.refreshLockedVoices();
    if (this.cachedVoices.length > 0) return this.cachedVoices;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          window.speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
        } catch {}
        this.refreshLockedVoices();
        resolve(this.cachedVoices);
      };
      const onVoices = () => {
        this.refreshLockedVoices();
        if (this.cachedVoices.length > 0) finish();
      };
      const timer = setTimeout(finish, timeoutMs);
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', onVoices);
      } catch {}
    });
  }

  /**
   * 4. 車機藍牙 A2DP 防吃字預喚醒：
   * 在英文發音前以 Web Audio API 播放 150ms、gain = 0.001 近乎無聲的暖機訊號，
   * 喚醒車用藍牙與耳機 DAC 音訊通道，確保每個單字開頭子音（Stop / Check / Mount）完整不截斷。
   */
  public async preWakeBluetoothAudio(
    durationMs: number = BLUETOOTH_PREWAKE_MS,
    expectedSessionId?: number,
    isCancelled?: () => boolean
  ): Promise<boolean> {
    if (typeof window === 'undefined') return true;
    const checkAborted = () =>
      (typeof expectedSessionId === 'number' && expectedSessionId !== this.playbackSessionId) ||
      Boolean(isCancelled && isCancelled());

    if (checkAborted()) return false;

    try {
      const ctx = await ensureSharedAudioContextRunning(260);
      if (checkAborted()) return false;
      if (ctx && ctx.state === 'running') {
        const now = ctx.currentTime;
        const durSec = Math.max(0.08, Math.min(0.25, durationMs / 1000));
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        // 使用人耳幾乎不可聞的極低電平 (gain = 0.001) 正弦波並做 6ms 淡入淡出避免爆音
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        gainNode.gain.setValueAtTime(0.00001, now);
        gainNode.gain.linearRampToValueAtTime(BLUETOOTH_PREWAKE_GAIN, now + 0.006);
        gainNode.gain.setValueAtTime(BLUETOOTH_PREWAKE_GAIN, Math.max(now + 0.008, now + durSec - 0.008));
        gainNode.gain.linearRampToValueAtTime(0.00001, now + durSec);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + durSec + 0.01);
        osc.onended = () => {
          try {
            osc.disconnect();
            gainNode.disconnect();
          } catch {}
        };
      }
    } catch {
      // 若瀏覽器尚未解鎖 AudioContext，仍不阻斷發音流程
    }

    await this.cancellableSleep(durationMs, expectedSessionId, isCancelled);
    return !checkAborted();
  }

  private startPauseWatchdog(): void {
    if (this.activePauseWatchdog || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    this.activePauseWatchdog = setInterval(() => {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {}
    }, 3500);
  }

  private stopPauseWatchdog(): void {
    if (this.activePauseWatchdog) {
      clearInterval(this.activePauseWatchdog);
      this.activePauseWatchdog = null;
    }
  }

  public cancellableSleep(
    ms: number,
    expectedSessionId?: number,
    isCancelled?: () => boolean
  ): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      if (
        (typeof expectedSessionId === 'number' && expectedSessionId !== this.playbackSessionId) ||
        (isCancelled && isCancelled())
      ) {
        resolve();
        return;
      }
      const deadline = Date.now() + ms;
      let doneFlag = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let poll: ReturnType<typeof setInterval> | null = null;

      const finish = () => {
        if (doneFlag) return;
        doneFlag = true;
        if (timer) clearTimeout(timer);
        if (poll) clearInterval(poll);
        this.activeAbortResolvers.delete(finish);
        resolve();
      };

      this.activeAbortResolvers.add(finish);
      timer = setTimeout(finish, ms);
      poll = setInterval(() => {
        if (
          (typeof expectedSessionId === 'number' && expectedSessionId !== this.playbackSessionId) ||
          (isCancelled && isCancelled()) ||
          Date.now() >= deadline
        ) {
          finish();
        }
      }, 35);
    });
  }

  /**
   * 透過廣播級單例引擎播放一段語音（支援長句自動切分、藍牙 150ms 預喚醒、80ms cancel 冷卻與即時動態語速）
   */
  public async speak(text: string, options: SpeakEngineOptions = {}): Promise<boolean> {
    const cleaned = String(text || '').trim();
    if (!cleaned || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      options.onEnd?.();
      return false;
    }

    const lang: SpeechEngineLang = options.lang || 'en-US';
    const sessionId = options.interrupt ? this.cancel() : this.playbackSessionId;
    const isAborted = () =>
      sessionId !== this.playbackSessionId || Boolean(options.isCancelled && options.isCancelled());

    if (isAborted()) return false;

    // 2. 嚴格遵守 cancel() 後 80ms 冷卻緩衝，絕不於同一幀立刻 speak()
    const remainingCooldown = this.getRemainingCancelCooldownMs();
    if (remainingCooldown > 0) {
      await this.cancellableSleep(remainingCooldown, sessionId, options.isCancelled);
      if (isAborted()) return false;
    }

    await this.ensureVoicesReady(750);
    if (isAborted()) return false;

    // 若啟用「一鍵行車聲音開關」，自動透過 MediaSession 取得焦點避免背景音樂蓋過英語
    if (isDriveLoudModeEnabled()) {
      claimCarMediaSessionFocus(lang === 'zh-TW' ? '中文解說朗讀' : '英語真人語音跟讀');
    }

    // 4. 每段英文開始發音前，先播放 150ms 微弱底噪暖機訊號（防藍牙休眠吃掉第一個字）
    if (lang === 'en-US' || lang === 'en-GB') {
      const okWake = await this.preWakeBluetoothAudio(
        BLUETOOTH_PREWAKE_MS,
        sessionId,
        options.isCancelled
      );
      if (!okWake || isAborted()) return false;
    }

    const snapshot = this.getLockedVoicesSnapshot();
    // 套用口語化前處理與人性化自然語調引擎（自動清除視覺標記、展開縮寫、切分連接詞呼吸點、賦予自然語氣）
    const prosodyChunks: ProsodyChunk[] = shapeHumanProsodyChunks(cleaned, lang, {
      speakerRole: options.speakerRole,
      hasDistinctRoleVoices: snapshot.hasDistinctDialogueVoices,
      explicitPitch: options.pitch,
      maxChars: lang === 'zh-TW' ? MAX_CHUNK_CHARS_ZH : MAX_CHUNK_CHARS_EN,
    });
    if (prosodyChunks.length === 0) {
      options.onEnd?.();
      return true;
    }

    this.startPauseWatchdog();
    let totalOffset = 0;
    const totalLength = prosodyChunks.reduce((acc, c) => acc + c.text.length, 0) || 1;
    let notifiedStart = false;

    try {
      for (let i = 0; i < prosodyChunks.length; i++) {
        if (isAborted()) return false;
        const chunkMeta = prosodyChunks[i];
        const primaryVoice = this.getLockedVoice(lang, { speakerRole: options.speakerRole });

        const ok = await this.speakSingleChunk(
          chunkMeta.text,
          lang,
          primaryVoice,
          sessionId,
          options,
          chunkMeta,
          true,
          () => {
            if (!notifiedStart) {
              notifiedStart = true;
              options.onStart?.();
            }
          },
          (localChar) => {
            options.onBoundary?.(totalOffset + localChar, totalLength);
          }
        );

        if (!ok || isAborted()) return false;
        totalOffset += chunkMeta.text.length + 1;

        if (i < prosodyChunks.length - 1) {
          const naturalPause = Math.max(120, Math.min(250, chunkMeta.pauseAfterMs || 145));
          await this.cancellableSleep(naturalPause, sessionId, options.isCancelled);
        }
      }

      if (options.pauseAfterMs && options.pauseAfterMs > 0 && !isAborted()) {
        await this.cancellableSleep(options.pauseAfterMs, sessionId, options.isCancelled);
      }

      if (!isAborted()) {
        options.onEnd?.();
        return true;
      }
      return false;
    } finally {
      if (activeUtterancesRef.length === 0) {
        this.stopPauseWatchdog();
      }
    }
  }

  private speakSingleChunk(
    chunkText: string,
    lang: SpeechEngineLang,
    voice: SpeechSynthesisVoice | null,
    sessionId: number,
    options: SpeakEngineOptions,
    prosodyMeta: ProsodyChunk,
    allowLocalFallback: boolean,
    onChunkStart: () => void,
    onChunkBoundary: (charIndex: number) => void
  ): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const isAborted = () =>
        sessionId !== this.playbackSessionId || Boolean(options.isCancelled && options.isCancelled());
      if (isAborted()) {
        resolve(false);
        return;
      }

      try {
        const synth = window.speechSynthesis;
        const utt = new SpeechSynthesisUtterance(chunkText);
        // 1. GC Reference Lock
        pinUtterance(utt);

        if (voice) {
          utt.voice = voice;
          utt.lang = voice.lang || lang;
        } else {
          utt.lang = lang;
        }

        // 動態在每次 speak() 前寫入最新 speechRateRef.current，並疊加極輕微的人性呼吸語速起伏
        const liveBaseRate = this.speechRateRef.current;
        const resolvedRate = options.lockRate && typeof options.rate === 'number'
          ? options.rate
          : lang === 'zh-TW'
          ? this.getChineseNarrationRate(
              typeof options.rate === 'number' ? undefined : liveBaseRate
            )
          : typeof options.rate === 'number'
          ? options.rate
          : liveBaseRate;

        const prosodyRateDelta = options.lockRate ? 0 : prosodyMeta.rateDelta;
        const finalRate = Math.max(0.55, Math.min(1.15, Number((resolvedRate + prosodyRateDelta).toFixed(2))));
        utt.rate = finalRate;
        utt.pitch = Math.max(0.94, Math.min(1.08, prosodyMeta.pitch));
        // 全站強制最大音量輸出 (1.0)，杜絕任何頁面被設成 0.7/0.8 導致行車聽不清楚
        utt.volume = getEffectiveSpeechSynthesisVolume(1.0);

        let settled = false;
        let started = false;
        let lastBoundaryAt = 0;

        // 計算單字索引對照表（供 onboundary 與跨瀏覽器無 boundary 事件時的平滑計時器共用）
        const wordMatches = Array.from(chunkText.matchAll(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g));
        const wordSpans = wordMatches.map((m, idx) => ({
          idx,
          start: m.index ?? 0,
          end: (m.index ?? 0) + m[0].length,
          weight: Math.max(2, m[0].length),
        }));
        const totalWordWeight = wordSpans.reduce((s, w) => s + w.weight, 0) || 1;
        const estimatedChunkMs = Math.max(
          750,
          Math.ceil((chunkText.length * (lang === 'zh-TW' ? 270 : 108)) / Math.max(0.55, finalRate))
        );

        const resolveWordIndexFromChar = (charIdx: number): number => {
          if (wordSpans.length === 0) return -1;
          for (let i = wordSpans.length - 1; i >= 0; i--) {
            if (charIdx >= wordSpans[i].start) return i;
          }
          return 0;
        };

        const resolveWordIndexFromRatio = (ratio: number): number => {
          if (wordSpans.length === 0) return -1;
          const targetWeight = Math.max(0, Math.min(1, ratio)) * totalWordWeight;
          let acc = 0;
          for (let i = 0; i < wordSpans.length; i++) {
            acc += wordSpans[i].weight;
            if (targetWeight <= acc) return i;
          }
          return wordSpans.length - 1;
        };

        const watchdogMs = computeDynamicWatchdogMs(chunkText, finalRate, lang);
        let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
        let startTimer: ReturnType<typeof setTimeout> | null = null;
        let fallbackKaraokeTimer: ReturnType<typeof setInterval> | null = null;

        const cleanup = () => {
          if (watchdogTimer) {
            clearTimeout(watchdogTimer);
            watchdogTimer = null;
          }
          if (startTimer) {
            clearTimeout(startTimer);
            startTimer = null;
          }
          if (fallbackKaraokeTimer) {
            clearInterval(fallbackKaraokeTimer);
            fallbackKaraokeTimer = null;
          }
          this.activeAbortResolvers.delete(handleExternalAbort);
          utt.onstart = null;
          utt.onboundary = null;
          utt.onend = null;
          utt.onerror = null;
          releaseUtterance(utt);
        };

        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (sessionId === this.playbackSessionId) {
            this.resetKaraokeState();
          }
          resolve(ok);
        };

        const handleExternalAbort = () => {
          finish(false);
        };
        this.activeAbortResolvers.add(handleExternalAbort);

        const retryWithLocalFallback = (errorCode: string) => {
          if (settled) return;
          this.markVoiceFailure(voice);
          if (!allowLocalFallback || isAborted()) {
            options.onError?.(errorCode);
            finish(false);
            return;
          }
          settled = true;
          cleanup();
          try {
            synth.cancel();
            this.lastCancelAt = Date.now();
          } catch {}
          const localVoice = this.getLockedVoice(lang, {
            preferLocalOnly: true,
            excludeVoiceURI: voice?.voiceURI,
          });
          setTimeout(() => {
            if (isAborted()) {
              resolve(false);
              return;
            }
            this.speakSingleChunk(
              chunkText,
              lang,
              localVoice,
              sessionId,
              options,
              prosodyMeta,
              false,
              onChunkStart,
              onChunkBoundary
            ).then(resolve);
          }, CANCEL_COOLDOWN_MS + 15);
        };

        const armWatchdog = (ms: number) => {
          if (watchdogTimer) clearTimeout(watchdogTimer);
          watchdogTimer = setTimeout(() => {
            if (settled || isAborted()) return;
            try {
              if (synth.paused) synth.resume();
              synth.cancel();
              this.lastCancelAt = Date.now();
            } catch {}
            // 瀏覽器底層卡死：安全推進下一句，絕不讓駕車連播停擺
            finish(true);
          }, ms);
        };

        startTimer = setTimeout(() => {
          if (!started && !settled && !isAborted()) {
            retryWithLocalFallback('start_timeout');
          }
        }, 3200);

        utt.onstart = () => {
          if (sessionId !== this.playbackSessionId || isAborted()) {
            finish(false);
            return;
          }
          started = true;
          const startedAt = Date.now();
          if (startTimer) {
            clearTimeout(startTimer);
            startTimer = null;
          }
          this.markVoiceSuccess(voice);
          armWatchdog(watchdogMs);
          this.emitKaraokeState({
            isSpeaking: true,
            lang,
            text: chunkText,
            currentWordIndex: wordSpans.length > 0 ? 0 : -1,
            currentCharIndex: 0,
            progress: 2,
            totalWords: wordSpans.length,
          });
          // 跨瀏覽器平滑 Fallback：若瀏覽器／聲線未觸發 onboundary，依字元權重與語速自動推進單字高亮
          fallbackKaraokeTimer = setInterval(() => {
            if (settled || isAborted()) return;
            const now = Date.now();
            if (lastBoundaryAt > 0 && now - lastBoundaryAt < 380) return;
            const elapsed = now - startedAt;
            const ratio = Math.min(0.96, Math.max(0.02, elapsed / estimatedChunkMs));
            const nextWordIdx = resolveWordIndexFromRatio(ratio);
            this.emitKaraokeState({
              isSpeaking: true,
              lang,
              text: chunkText,
              currentWordIndex: nextWordIdx,
              currentCharIndex: Math.round(ratio * chunkText.length),
              progress: Math.round(ratio * 100),
              totalWords: wordSpans.length,
            });
          }, 60);
          onChunkStart();
        };

        utt.onboundary = (e: SpeechSynthesisEvent) => {
          if (sessionId !== this.playbackSessionId || isAborted()) return;
          lastBoundaryAt = Date.now();
          // 確認正在順暢推進中，動態延長看門狗防誤切
          armWatchdog(Math.max(8000, watchdogMs));
          if (typeof e.charIndex === 'number') {
            const wordIdx = resolveWordIndexFromChar(e.charIndex);
            const pct = Math.min(98, Math.round((e.charIndex / Math.max(1, chunkText.length)) * 100));
            this.emitKaraokeState({
              isSpeaking: true,
              lang,
              text: chunkText,
              currentWordIndex: wordIdx,
              currentCharIndex: e.charIndex,
              progress: pct,
              totalWords: wordSpans.length,
            });
            onChunkBoundary(e.charIndex);
          }
        };

        utt.onend = () => {
          if (sessionId !== this.playbackSessionId) {
            finish(false);
            return;
          }
          this.markVoiceSuccess(voice);
          finish(true);
        };

        utt.onerror = (ev) => {
          if (sessionId !== this.playbackSessionId || isAborted()) {
            finish(false);
            return;
          }
          if (ev.error === 'canceled' || ev.error === 'interrupted') {
            finish(false);
            return;
          }
          retryWithLocalFallback(ev.error || 'synthesis_error');
        };

        armWatchdog(watchdogMs + 3200);
        if (synth.paused) {
          synth.resume();
        }
        synth.speak(utt);
      } catch {
        resolve(false);
      }
    });
  }

  /**
   * 7. 點字慢速清晰發音（統一 0.65x 經由單例引擎播放，含藍牙防吃字與 80ms 冷卻防重疊）
   */
  public speakWordSlow(
    rawWord: string,
    onEnd?: () => void
  ): Promise<boolean> {
    const clean = String(rawWord || '').replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '').trim();
    if (!clean) {
      onEnd?.();
      return Promise.resolve(false);
    }
    const wordToSpeak = clean.endsWith('.') ? clean : `${clean}.`;
    return this.speak(wordToSpeak, {
      lang: 'en-US',
      rate: TAP_WORD_SLOW_RATE,
      lockRate: true,
      interrupt: true,
      pauseAfterMs: 100,
      onEnd,
    });
  }

  /**
   * 8. 行車音量一鍵測試（以 volume = 1.0 播放清晰英文＋中文並附柔和提示音，方便駕駛上路前確認車機音量）
   */
  public async playCarVolumeTest(onCue?: () => void): Promise<boolean> {
    this.cancel();
    try {
      onCue?.();
    } catch {}
    const okEn = await this.speak('Check the safety interlock now. Are you ready to drive?', {
      lang: 'en-US',
      volume: 1.0,
      interrupt: false,
      pauseAfterMs: EN_TO_ZH_BREATHING_GAP_MS,
    });
    if (!okEn) return false;
    return this.speak('行車音量測試正常，聲音清晰宏亮。', {
      lang: 'zh-TW',
      volume: 1.0,
      interrupt: false,
    });
  }
}

export const speechEngine = new BroadcastSpeechEngine();

/**
 * React Hook：即時訂閱全站卡拉 OK 雙語同步狀態（英文逐字高亮、中文解說亮燈與即時進度條）
 */
export function useKaraokeSync(): KaraokeSyncState {
  const [state, setState] = useState<KaraokeSyncState>(() => speechEngine.getKaraokeState());

  useEffect(() => {
    return speechEngine.subscribeKaraokeSync(setState);
  }, []);

  return state;
}
