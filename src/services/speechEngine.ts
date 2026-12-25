/**
 * FSE Studio 鐵壁級單例語音引擎 (Ironclad Singleton Speech Engine)
 *
 * 100% 純前端 $0（原生 Web Speech API + Web Audio API），全站唯一允許呼叫 speechSynthesis.speak() 的入口：
 *  1. 單一 FIFO Promise 佇列：所有播音排隊執行，interrupt=true 時遞增 sessionId++ → cancel() → 強制冷卻 120ms。
 *  2. 模組級 currentUtterance 全域參照鎖：徹底防 Chrome / iOS Safari GC 回收中途斷音。
 *  3. 9 秒心跳（pause → resume）＋ 動態安全 Watchdog：根治 Chrome 15 秒靜音卡死。
 *  4. 首次點擊自動解鎖 iOS / Android AudioContext 與 Web Speech 暖機。
 *  5. 嚴格「語種 ↔ 聲線」雙重配對（優先吃 iPhone Enhanced / Premium / Natural / Neural / Ava / Zoe / Samantha / Google US English 與 Meijia / HsiaoChen / Google 國語（臺灣），寧可留空也不錯配異語種）。
 *  6. 監聽 voiceschanged ＋ 最多 4 次輪詢（200 / 500 / 1000 / 2000ms），逾時即結束偵測並回報明確狀態，絕不卡在 0 組可用。
 *  7. 預設語速 0.75x（三段 0.65 / 0.75 / 0.90，中文自動 Math.min(rate + 0.15, 0.90)）、全站滿音量 1.0、口語前處理 humanizeTextForTTS()。
 *  8. 監聽 visibilitychange / pagehide 切背景或接電話時自動安全暫停並廣播狀態，不卡在假的「播放中」。
 */

import { useState, useEffect } from 'react';
import { ensureSharedAudioContextRunning } from '../utils/audioEffects';
import {
  getStoredGlobalSpeechSpeed,
  saveGlobalSpeechSpeed,
} from '../utils/speechSpeedCalibrator';
import { SPEECH_RATE_CONFIG } from '../data/ssotAppConfig';
import {
  claimCarMediaSessionFocus,
  getEffectiveSpeechSynthesisVolume,
  isDriveLoudModeEnabled,
} from '../utils/carAudioBooster';
import {
  humanizeTextForTTS,
  shapeHumanProsodyChunks,
  type ProsodyChunk,
} from '../utils/humanProsodyEngine';

export { humanizeTextForTTS };

export type SpeechEngineLang = 'en-US' | 'en-GB' | 'zh-TW';
export type VoiceScanStatus = 'scanning' | 'ready' | 'fallback';

export const SPEECH_BACKGROUND_PAUSED_EVENT = 'fse-speech-background-paused';
export const SPEECH_VOICES_STATUS_EVENT = 'fse-speech-voices-status';

export interface KaraokeSyncState {
  isSpeaking: boolean;
  lang: SpeechEngineLang | null;
  text: string;
  /** 整句原始文字（多段切分或口語前處理時仍可 100% 對回 UI 畫面原句） */
  fullText: string;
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
  fullText: '',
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
export const CANCEL_COOLDOWN_MS = 120;
export const CHROME_HEARTBEAT_MS = 9000;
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
const VOICE_POLL_SCHEDULE_MS = [200, 500, 1000, 2000] as const;

export interface SpeakEngineOptions {
  lang?: SpeechEngineLang;
  /** 若省略或傳 undefined，即時讀取 speechRateRef.current（中文自動套用 Math.min(enRate + 0.15, 0.90)） */
  rate?: number;
  /** 強制使用固定倍率（例如點單字 0.65x、雙速訓練特定段），否則跟著全站 speechRateRef 即時變動 */
  lockRate?: boolean;
  pitch?: number;
  volume?: number;
  speakerRole?: 'A' | 'B';
  /** 是否在本次發音前中斷先前的播音（預設 false 走 FIFO 佇列；點擊單句發音可傳 true） */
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
  enCount: number;
  zhCount: number;
  scanStatus: VoiceScanStatus;
}

// ============================================================================
// 1. 模組級 currentUtterance 全域 GC 參照鎖（防 Chrome / iOS Safari 回收斷音）
// ============================================================================
let currentUtterance: SpeechSynthesisUtterance | null = null;
const activeUtterancesRef: SpeechSynthesisUtterance[] = [];

function pinUtterance(utt: SpeechSynthesisUtterance): void {
  currentUtterance = utt;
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
  if (currentUtterance === utt) {
    currentUtterance = activeUtterancesRef[activeUtterancesRef.length - 1] || null;
  }
  if (typeof window !== 'undefined') {
    try {
      const winSet = (window as any).__FSE_ACTIVE_UTTERANCES__;
      if (winSet && typeof winSet.delete === 'function') {
        winSet.delete(utt);
      }
      if ((window as any).__CURRENT_ACTIVE_UTTERANCE__ === utt) {
        (window as any).__CURRENT_ACTIVE_UTTERANCE__ = currentUtterance;
      }
    } catch {}
  }
}

function releaseAllUtterances(): void {
  activeUtterancesRef.length = 0;
  currentUtterance = null;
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
// 2. 中英差異化語速、長句切分與動態 Watchdog 工具
// ============================================================================

/**
 * 計算中文解說最佳舒適語速：Math.min(speechRate + 0.15, 0.90)
 * 例：英文 0.65x → 中文 0.80x；英文 0.75x → 中文 0.90x；英文 0.90x → 中文 0.90x
 */
export function computeChineseNarrationRate(englishRate: number): number {
  const safeEn = Number.isFinite(englishRate)
    ? Math.max(0.6, Math.min(1.2, englishRate))
    : DEFAULT_SPEECH_RATE;
  return Number(Math.min(safeEn + 0.15, 0.9).toFixed(2));
}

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

export function computeDynamicWatchdogMs(
  text: string,
  rate: number,
  lang: SpeechEngineLang
): number {
  const safeRate = Math.max(0.5, Number.isFinite(rate) ? rate : DEFAULT_SPEECH_RATE);
  const msPerChar = lang === 'zh-TW' ? 340 : 190;
  const computed = Math.ceil((Math.max(1, text.length) * msPerChar) / safeRate);
  return Math.max(6000, Math.min(28000, computed));
}

// ============================================================================
// 3. 嚴格「語種 ↔ 聲線」雙重配對演算法（優先吃 iPhone 增強版聲音）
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

/** 嚴格確認為英文聲線（lang 必須為 en 開頭，絕不接受任何 zh / 中文聲線） */
export function isStrictEnglishVoice(v: SpeechSynthesisVoice | null | undefined): boolean {
  if (!v) return false;
  const lang = (v.lang || '').trim().toLowerCase();
  const name = (v.name || '').toLowerCase();
  if (!lang.startsWith('en')) return false;
  if (
    lang.startsWith('zh') ||
    name.includes('chinese') ||
    name.includes('taiwan') ||
    name.includes('國語') ||
    name.includes('中文') ||
    name.includes('meijia') ||
    name.includes('hsiaochen')
  ) {
    return false;
  }
  return true;
}

/** 嚴格確認為中文聲線（lang 必須為 zh 開頭，絕不接受英文聲線） */
export function isStrictChineseVoice(v: SpeechSynthesisVoice | null | undefined): boolean {
  if (!v) return false;
  const lang = (v.lang || '').trim().toLowerCase();
  if (!lang.startsWith('zh')) return false;
  return true;
}

export function isHighQualityHumanVoice(v: SpeechSynthesisVoice | null | undefined): boolean {
  if (!v) return false;
  const name = (v.name || '').toLowerCase();
  if (isRoboticVoiceName(name)) return false;
  return (
    name.includes('enhanced') ||
    name.includes('premium') ||
    name.includes('natural') ||
    name.includes('neural') ||
    name.includes('online') ||
    name.includes('studio') ||
    name.includes('siri') ||
    name.includes('google us english') ||
    (name.includes('google') && (name.includes('國語') || name.includes('taiwan') || name.includes('臺灣')))
  );
}

/**
 * 英文聲線優先榜（嚴格限 en 開頭）：
 * 優先吃 iPhone 已下載增強版（Enhanced / Premium）與 Natural / Neural：
 * Enhanced/Premium (Ava / Zoe / Samantha / Siri) & Natural/Neural (Aria / Jenny / Ava) → Google US English → Samantha → 其他 en-US → 其他 en
 */
export function rankLockedEnglishVoice(v: SpeechSynthesisVoice): number {
  if (!isStrictEnglishVoice(v)) return -1000;
  const name = (v.name || '').toLowerCase();
  const lang = (v.lang || '').toLowerCase();
  const isUS = /^en[-_]us$/i.test(lang) || name.includes('united states');

  const isEnhancedOrPremium =
    name.includes('enhanced') || name.includes('premium') || name.includes('siri');
  const isNaturalOrNeural =
    name.includes('natural') || name.includes('neural') || name.includes('online') || name.includes('studio');

  let score = 0;

  // iPhone 增強版 / Premium（本地離線零延遲且極度接近真人）與 Edge Neural 並列最高層
  if (isEnhancedOrPremium && (name.includes('ava') || name.includes('zoe'))) {
    score += 780;
  } else if (isEnhancedOrPremium && (name.includes('samantha') || name.includes('alex') || name.includes('siri'))) {
    score += 750;
  } else if (isNaturalOrNeural && (name.includes('aria') || name.includes('ava'))) {
    score += 740;
  } else if (isNaturalOrNeural && name.includes('jenny')) {
    score += 720;
  } else if (isEnhancedOrPremium && isUS) {
    score += 700;
  } else if (isNaturalOrNeural && isUS) {
    score += 680;
  } else if (name.includes('google us english')) {
    score += 650;
  } else if (name.includes('ava') || name.includes('zoe')) {
    score += 610;
  } else if (name.includes('samantha') || name.includes('alex')) {
    score += 560;
  } else if (v.localService && isUS) {
    score += 390;
  } else if (isUS) {
    score += 300;
  } else if (v.localService) {
    score += 210;
  } else {
    score += 120;
  }

  if (name.includes('enhanced')) score += 60;
  if (name.includes('premium')) score += 60;
  if (name.includes('natural')) score += 50;
  if (name.includes('neural')) score += 45;
  if (name.includes('siri')) score += 40;
  if (name.includes('studio')) score += 35;
  if (name.includes('online')) score += 20;
  if (isUS) score += 35;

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
 * 中文聲線優先榜（嚴格限 zh 開頭）：
 * Meijia (Enhanced / Premium) / HsiaoChen (Natural) → Google 國語（臺灣）→ Meijia → 其他 zh-TW → 其他 zh
 */
export function rankLockedTaiwanVoice(v: SpeechSynthesisVoice): number {
  if (!isStrictChineseVoice(v)) return -1000;
  const name = (v.name || '').toLowerCase();
  const lang = (v.lang || '').toLowerCase();
  const isTw =
    lang.includes('tw') ||
    lang.includes('hant') ||
    name.includes('taiwan') ||
    name.includes('台灣') ||
    name.includes('臺灣') ||
    name.includes('國語') ||
    name.includes('meijia') ||
    name.includes('mei-jia') ||
    name.includes('hsiaochen') ||
    name.includes('yunjhe') ||
    name.includes('hsiaoyu');

  const isEnhancedOrPremium =
    name.includes('enhanced') || name.includes('premium') || name.includes('siri');
  const isNaturalOrNeural =
    name.includes('natural') || name.includes('neural') || name.includes('online') || name.includes('studio');

  let score = 0;
  if (isEnhancedOrPremium && (name.includes('meijia') || name.includes('mei-jia'))) {
    score += 780;
  } else if (isNaturalOrNeural && name.includes('hsiaochen')) {
    score += 750;
  } else if (isNaturalOrNeural && name.includes('yunjhe')) {
    score += 720;
  } else if (isEnhancedOrPremium && isTw) {
    score += 700;
  } else if (name.includes('google') && (name.includes('國語') || isTw)) {
    score += 660;
  } else if (name.includes('meijia') || name.includes('mei-jia')) {
    score += 610;
  } else if (name.includes('hsiaochen') || name.includes('yunjhe') || name.includes('hsiaoyu')) {
    score += 560;
  } else if (v.localService && isTw) {
    score += 400;
  } else if (isTw) {
    score += 300;
  } else if (v.localService) {
    score += 180;
  } else {
    score += 100;
  }

  if (name.includes('enhanced')) score += 60;
  if (name.includes('premium')) score += 60;
  if (name.includes('natural')) score += 50;
  if (name.includes('neural')) score += 45;
  if (name.includes('siri')) score += 35;
  if (isTw) score += 45;

  if (isRoboticVoiceName(name)) score -= 420;
  if ((name.includes('hanhan') || name.includes('yating') || name.includes('zhiwei')) && !name.includes('natural')) {
    score -= 160;
  }
  return score;
}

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

export function getTopHumanVoices(
  lang: SpeechEngineLang,
  limit: number = 8,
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
// 4. BroadcastSpeechEngine Singleton 單例類別（FIFO 佇列＋鐵壁防護）
// ============================================================================

class BroadcastSpeechEngine {
  /** 全站即時語速 Ref：每次 speak() 前動態讀取，杜絕非同步閉包抓到舊語速 */
  public readonly speechRateRef: { current: number } = {
    current: getStoredGlobalSpeechSpeed(DEFAULT_SPEECH_RATE),
  };

  private playbackSessionId = 0;
  private lastCancelAt = 0;
  private fifoTail: Promise<void> = Promise.resolve();
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voiceScanStatus: VoiceScanStatus = 'scanning';
  private voicePollTimers: Array<ReturnType<typeof setTimeout>> = [];
  private lockedEnVoice: SpeechSynthesisVoice | null = null;
  private lockedZhVoice: SpeechSynthesisVoice | null = null;
  private dialogueVoiceA: SpeechSynthesisVoice | null = null;
  private dialogueVoiceB: SpeechSynthesisVoice | null = null;
  private unstableVoiceCooldown = new Map<string, number>();
  private voiceFailures = new Map<string, number>();
  private activeHeartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private activeAbortResolvers = new Set<() => void>();
  private isListeningBrowser = false;
  private mobileUnlocked = false;
  private wasInterruptedByBackground = false;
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

  public getVoiceScanStatus(): VoiceScanStatus {
    return this.voiceScanStatus;
  }

  public consumeBackgroundPauseFlag(): boolean {
    const val = this.wasInterruptedByBackground;
    this.wasInterruptedByBackground = false;
    return val;
  }

  private emitVoiceStatusEvent(): void {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(
        new CustomEvent(SPEECH_VOICES_STATUS_EVENT, {
          detail: this.getLockedVoicesSnapshot(),
        })
      );
    } catch {}
  }

  /**
   * 啟動 4 次輪詢（200 / 500 / 1000 / 2000ms），逾時即結束「偵測中…」並切為明確狀態，絕不卡在 0 組可用
   */
  private startBoundedVoicePolling(): void {
    this.clearVoicePollTimers();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.voiceScanStatus = 'fallback';
      this.emitVoiceStatusEvent();
      return;
    }

    const immediate = window.speechSynthesis.getVoices() || [];
    if (immediate.length > 0) {
      this.cachedVoices = immediate;
      this.voiceScanStatus = 'ready';
      this.recomputeLockedVoicesFromCache();
      this.emitVoiceStatusEvent();
      return;
    }

    this.voiceScanStatus = 'scanning';
    this.emitVoiceStatusEvent();

    VOICE_POLL_SCHEDULE_MS.forEach((delayMs, idx) => {
      const isLast = idx === VOICE_POLL_SCHEDULE_MS.length - 1;
      const t = setTimeout(() => {
        try {
          const list = window.speechSynthesis.getVoices() || [];
          if (list.length > 0) {
            this.cachedVoices = list;
            this.voiceScanStatus = 'ready';
            this.clearVoicePollTimers();
            this.recomputeLockedVoicesFromCache();
            this.emitVoiceStatusEvent();
            return;
          }
          if (isLast && this.voiceScanStatus === 'scanning') {
            this.voiceScanStatus = 'fallback';
            this.emitVoiceStatusEvent();
          }
        } catch {
          if (isLast) {
            this.voiceScanStatus = 'fallback';
            this.emitVoiceStatusEvent();
          }
        }
      }, delayMs);
      this.voicePollTimers.push(t);
    });
  }

  private clearVoicePollTimers(): void {
    this.voicePollTimers.forEach((t) => clearTimeout(t));
    this.voicePollTimers = [];
  }

  /**
   * 首次點擊自動解鎖 iOS / Android AudioContext 與 Web Speech 暖機
   */
  public unlockAudioOnGesture(): void {
    if (this.mobileUnlocked || typeof window === 'undefined') return;
    this.mobileUnlocked = true;
    try {
      void ensureSharedAudioContextRunning(200);
    } catch {}
    try {
      if ('speechSynthesis' in window) {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        // iOS Safari 首次互動時呼叫 getVoices() 觸發系統聲線列舉
        const list = window.speechSynthesis.getVoices() || [];
        if (list.length > 0) {
          this.cachedVoices = list;
          this.voiceScanStatus = 'ready';
          this.recomputeLockedVoicesFromCache();
          this.emitVoiceStatusEvent();
        }
      }
    } catch {}
  }

  private initBrowserListeners(): void {
    if (typeof window === 'undefined' || this.isListeningBrowser) return;
    this.isListeningBrowser = true;

    this.speechRateRef.current = getStoredGlobalSpeechSpeed(DEFAULT_SPEECH_RATE);

    const syncGlobalSpeed = (e?: Event) => {
      const detailSpeed = (e as CustomEvent)?.detail?.speed;
      if (typeof detailSpeed === 'number' && Number.isFinite(detailSpeed) && detailSpeed >= 0.6 && detailSpeed <= 1.25) {
        this.speechRateRef.current = Number(detailSpeed.toFixed(2));
      } else {
        this.speechRateRef.current = getStoredGlobalSpeechSpeed(DEFAULT_SPEECH_RATE);
      }
    };

    const handleFirstGesture = () => {
      this.unlockAudioOnGesture();
      try {
        window.removeEventListener('pointerdown', handleFirstGesture, true);
        window.removeEventListener('touchstart', handleFirstGesture, true);
        window.removeEventListener('click', handleFirstGesture, true);
      } catch {}
    };

    const handleBackgroundHide = () => {
      const isActive =
        this.karaokeState.isSpeaking ||
        activeUtterancesRef.length > 0 ||
        ('speechSynthesis' in window &&
          (window.speechSynthesis.speaking || window.speechSynthesis.pending));
      if (!isActive) return;

      this.wasInterruptedByBackground = true;
      this.cancel();
      try {
        window.dispatchEvent(
          new CustomEvent(SPEECH_BACKGROUND_PAUSED_EVENT, {
            detail: { reason: document.visibilityState === 'hidden' ? 'visibilitychange' : 'pagehide' },
          })
        );
      } catch {}
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        handleBackgroundHide();
      }
    };

    try {
      window.addEventListener('fse-global-speed-applied', syncGlobalSpeed);
      window.addEventListener('storage', syncGlobalSpeed);
      window.addEventListener('fse-voice-changed', () => this.refreshLockedVoices());
      window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
      window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
      window.addEventListener('click', handleFirstGesture, { capture: true, passive: true });
      window.addEventListener('pagehide', handleBackgroundHide);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityChange);
      }
    } catch {}

    if ('speechSynthesis' in window) {
      const onVoicesChanged = () => {
        this.refreshLockedVoices();
      };
      try {
        if (typeof window.speechSynthesis.addEventListener === 'function') {
          window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
        }
        window.speechSynthesis.onvoiceschanged = onVoicesChanged;
      } catch {}
      this.startBoundedVoicePolling();
    } else {
      this.voiceScanStatus = 'fallback';
    }
  }

  public getSpeechRate(): number {
    return this.speechRateRef.current;
  }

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

  public getChineseNarrationRate(overrideBaseEnRate?: number): number {
    const base =
      typeof overrideBaseEnRate === 'number' && Number.isFinite(overrideBaseEnRate)
        ? overrideBaseEnRate
        : this.speechRateRef.current;
    return computeChineseNarrationRate(base);
  }

  public getCurrentSessionId(): number {
    return this.playbackSessionId;
  }

  public isSessionCurrent(sessionId: number): boolean {
    return sessionId === this.playbackSessionId;
  }

  public noteExternalCancel(): void {
    this.lastCancelAt = Date.now();
  }

  public getRemainingCancelCooldownMs(): number {
    if (this.lastCancelAt <= 0) return 0;
    const elapsed = Date.now() - this.lastCancelAt;
    if (elapsed < 0 || elapsed >= CANCEL_COOLDOWN_MS) return 0;
    return CANCEL_COOLDOWN_MS - elapsed;
  }

  /**
   * 立即停止所有語音、遞增 playbackSessionId、記錄 120ms 冷卻起點並清空進行中 FIFO 任務
   */
  public cancel(): number {
    this.playbackSessionId += 1;
    this.lastCancelAt = Date.now();
    this.stopHeartbeatWatchdog();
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

  /**
   * 一鍵「重置語音」：清空佇列、清除異常冷卻、重掃系統聲線，並以 0.75x / volume 1.0 測試播放 "System ready."
   */
  public async resetSpeechSystem(): Promise<LockedVoicesSnapshot> {
    this.cancel();
    this.unstableVoiceCooldown.clear();
    this.voiceFailures.clear();
    this.unlockAudioOnGesture();
    this.startBoundedVoicePolling();
    await this.ensureVoicesReady(800);
    const snap = this.refreshLockedVoices();
    void this.speak('System ready.', {
      lang: 'en-US',
      rate: DEFAULT_SPEECH_RATE,
      lockRate: true,
      volume: 1.0,
      interrupt: true,
    });
    return snap;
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

  public refreshLockedVoices(explicitVoices?: SpeechSynthesisVoice[]): LockedVoicesSnapshot {
    if (explicitVoices && explicitVoices.length > 0) {
      this.cachedVoices = [...explicitVoices];
      this.voiceScanStatus = 'ready';
      this.clearVoicePollTimers();
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const list = window.speechSynthesis.getVoices() || [];
        if (list.length > 0) {
          this.cachedVoices = list;
          this.voiceScanStatus = 'ready';
          this.clearVoicePollTimers();
        }
      } catch {}
    }
    this.recomputeLockedVoicesFromCache();
    const snap = this.getLockedVoicesSnapshot();
    this.emitVoiceStatusEvent();
    return snap;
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

    // 1. 英文嚴格限 en 開頭
    const enCandidates = all
      .filter((v) => isStrictEnglishVoice(v) && rankLockedEnglishVoice(v) > -500)
      .sort((a, b) => rankLockedEnglishVoice(b) - rankLockedEnglishVoice(a));
    const healthyEn = enCandidates.filter((v) => !this.isVoiceCooledDown(v));
    const enPool = healthyEn.length > 0 ? healthyEn : enCandidates;
    const manualEn = preferredEnUri
      ? enPool.find((v) => v.voiceURI === preferredEnUri && isStrictEnglishVoice(v))
      : null;
    this.lockedEnVoice = manualEn || enPool[0] || null;

    // 2. 雙人對話固定 A/B 雙美式聲線
    const usPool = enPool.filter((v) => /^en[-_]us$/i.test(v.lang || ''));
    const rolePool = usPool.length >= 2 ? usPool : enPool;
    this.dialogueVoiceA = rolePool[0] || this.lockedEnVoice;
    this.dialogueVoiceB =
      rolePool.find(
        (v) =>
          this.dialogueVoiceA &&
          v.voiceURI !== this.dialogueVoiceA.voiceURI &&
          v.name !== this.dialogueVoiceA.name
      ) || null;

    // 3. 中文嚴格限 zh 開頭
    const zhCandidates = all
      .filter((v) => isStrictChineseVoice(v) && rankLockedTaiwanVoice(v) > -500)
      .sort((a, b) => rankLockedTaiwanVoice(b) - rankLockedTaiwanVoice(a));
    const healthyZh = zhCandidates.filter((v) => !this.isVoiceCooledDown(v));
    const zhPool = healthyZh.length > 0 ? healthyZh : zhCandidates;
    const manualZh = preferredZhUri
      ? zhPool.find((v) => v.voiceURI === preferredZhUri && isStrictChineseVoice(v))
      : null;
    this.lockedZhVoice = manualZh || zhPool[0] || null;
  }

  public getLockedVoicesSnapshot(): LockedVoicesSnapshot {
    const enCount = this.cachedVoices.filter((v) => isStrictEnglishVoice(v)).length;
    const zhCount = this.cachedVoices.filter((v) => isStrictChineseVoice(v)).length;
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
      enCount,
      zhCount,
      scanStatus: this.voiceScanStatus,
    };
  }

  /** 取得嚴格配對語種的鎖定聲線（寧可回傳 null 也絕不配錯語種） */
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
          .filter((v) => isEligible(v) && isStrictChineseVoice(v) && rankLockedTaiwanVoice(v) > -500)
          .sort((a, b) => rankLockedTaiwanVoice(b) - rankLockedTaiwanVoice(a));
        return localZh[0] || null;
      }
      const localEn = this.cachedVoices
        .filter((v) => isEligible(v) && isStrictEnglishVoice(v) && rankLockedEnglishVoice(v) > -500)
        .sort((a, b) => rankLockedEnglishVoice(b) - rankLockedEnglishVoice(a));
      const localUs = localEn.find((v) => /^en[-_]us$/i.test(v.lang || ''));
      return localUs || localEn[0] || null;
    }

    if (lang === 'zh-TW') {
      return this.lockedZhVoice && isStrictChineseVoice(this.lockedZhVoice) ? this.lockedZhVoice : null;
    }

    if (lang === 'en-GB') {
      const gb = this.cachedVoices
        .filter((v) => /^en[-_]gb$/i.test(v.lang || '') && isStrictEnglishVoice(v) && !this.isVoiceCooledDown(v))
        .sort((a, b) => rankLockedEnglishVoice(b) - rankLockedEnglishVoice(a));
      if (gb.length > 0) return gb[0];
    }

    if (options?.speakerRole && this.dialogueVoiceA && this.dialogueVoiceB) {
      const picked = options.speakerRole === 'B' ? this.dialogueVoiceB : this.dialogueVoiceA;
      return isStrictEnglishVoice(picked) ? picked : null;
    }

    return this.lockedEnVoice && isStrictEnglishVoice(this.lockedEnVoice) ? this.lockedEnVoice : null;
  }

  public async ensureVoicesReady(timeoutMs: number = 900): Promise<SpeechSynthesisVoice[]> {
    if (this.cachedVoices.length > 0) return this.cachedVoices;
    this.refreshLockedVoices();
    if (this.cachedVoices.length > 0) return this.cachedVoices;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.voiceScanStatus = 'fallback';
      return [];
    }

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
        if (this.cachedVoices.length === 0 && this.voiceScanStatus === 'scanning') {
          this.voiceScanStatus = 'fallback';
          this.emitVoiceStatusEvent();
        }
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
        // 30ms 柔順淡入淡出避免藍牙爆音
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        gainNode.gain.setValueAtTime(0.00001, now);
        gainNode.gain.linearRampToValueAtTime(BLUETOOTH_PREWAKE_GAIN, now + 0.03);
        gainNode.gain.setValueAtTime(BLUETOOTH_PREWAKE_GAIN, Math.max(now + 0.035, now + durSec - 0.03));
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
    } catch {}

    await this.cancellableSleep(durationMs, expectedSessionId, isCancelled);
    return !checkAborted();
  }

  /**
   * Chrome 15 秒卡死防護：每 9 秒針對正在朗讀中的語音執行一次 pause() → resume() 心跳
   */
  private startHeartbeatWatchdog(): void {
    if (this.activeHeartbeatTimer || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    this.activeHeartbeatTimer = setInterval(() => {
      try {
        const synth = window.speechSynthesis;
        if (synth.paused) {
          synth.resume();
        } else if (synth.speaking) {
          synth.pause();
          synth.resume();
        }
      } catch {}
    }, CHROME_HEARTBEAT_MS);
  }

  private stopHeartbeatWatchdog(): void {
    if (this.activeHeartbeatTimer) {
      clearInterval(this.activeHeartbeatTimer);
      this.activeHeartbeatTimer = null;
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
   * 透過單一 FIFO Promise 佇列播放語音：
   * - interrupt: true → 立即遞增 sessionId++、cancel()、強制冷卻 120ms 後播新句
   * - interrupt: false → 排入 FIFO 佇列依序播放，絕不重疊爆音
   */
  public speak(text: string, options: SpeakEngineOptions = {}): Promise<boolean> {
    const cleaned = String(text || '').trim();
    if (!cleaned || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      options.onEnd?.();
      return Promise.resolve(false);
    }

    this.unlockAudioOnGesture();
    this.wasInterruptedByBackground = false;

    const sessionId = options.interrupt ? this.cancel() : this.playbackSessionId;

    const runTask = () => this.executeSpeakTask(cleaned, options, sessionId);

    if (options.interrupt) {
      const p = runTask();
      this.fifoTail = p.then(() => undefined, () => undefined);
      return p;
    }

    const queued = this.fifoTail.then(runTask, runTask);
    this.fifoTail = queued.then(() => undefined, () => undefined);
    return queued;
  }

  private async executeSpeakTask(
    cleaned: string,
    options: SpeakEngineOptions,
    sessionId: number
  ): Promise<boolean> {
    const lang: SpeechEngineLang = options.lang || 'en-US';
    const isAborted = () =>
      sessionId !== this.playbackSessionId || Boolean(options.isCancelled && options.isCancelled());

    if (isAborted()) return false;

    // 強制冷卻 120ms 防吞字
    const remainingCooldown = this.getRemainingCancelCooldownMs();
    if (remainingCooldown > 0) {
      await this.cancellableSleep(remainingCooldown, sessionId, options.isCancelled);
      if (isAborted()) return false;
    }

    await this.ensureVoicesReady(750);
    if (isAborted()) return false;

    if (isDriveLoudModeEnabled()) {
      claimCarMediaSessionFocus(lang === 'zh-TW' ? '中文解說朗讀' : '英語真人語音跟讀');
    }

    if (lang === 'en-US' || lang === 'en-GB') {
      const okWake = await this.preWakeBluetoothAudio(
        BLUETOOTH_PREWAKE_MS,
        sessionId,
        options.isCancelled
      );
      if (!okWake || isAborted()) return false;
    }

    const snapshot = this.getLockedVoicesSnapshot();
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

    this.startHeartbeatWatchdog();
    let totalCharOffset = 0;
    let totalWordOffset = 0;
    const totalLength = prosodyChunks.reduce((acc, c) => acc + c.text.length, 0) || 1;
    const fullWordTotal =
      Array.from(cleaned.matchAll(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g)).length || 0;
    let notifiedStart = false;

    try {
      for (let i = 0; i < prosodyChunks.length; i++) {
        if (isAborted()) return false;
        const chunkMeta = prosodyChunks[i];
        const primaryVoice = this.getLockedVoice(lang, { speakerRole: options.speakerRole });
        const chunkWordCount = Array.from(
          chunkMeta.text.matchAll(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g)
        ).length;

        const ok = await this.speakSingleChunk(
          chunkMeta.text,
          cleaned,
          totalWordOffset,
          fullWordTotal,
          totalCharOffset,
          totalLength,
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
            options.onBoundary?.(totalCharOffset + localChar, totalLength);
          }
        );

        if (!ok || isAborted()) return false;
        totalCharOffset += chunkMeta.text.length + 1;
        totalWordOffset += chunkWordCount;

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
        this.stopHeartbeatWatchdog();
      }
    }
  }

  private speakSingleChunk(
    chunkText: string,
    fullOriginalText: string,
    wordOffsetBase: number,
    fullWordTotal: number,
    charOffsetBase: number,
    fullCharTotal: number,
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
        // 全域 currentUtterance GC 鎖
        pinUtterance(utt);

        // 嚴格「語種 ↔ 聲線」雙重配對：寧可留空也不錯配異語種聲線
        const targetLang = lang === 'zh-TW' ? 'zh-TW' : lang === 'en-GB' ? 'en-GB' : 'en-US';
        utt.lang = targetLang;
        if (voice) {
          const voiceMatchesLang =
            targetLang === 'zh-TW' ? isStrictChineseVoice(voice) : isStrictEnglishVoice(voice);
          if (voiceMatchesLang) {
            utt.voice = voice;
          }
        }

        const liveBaseRate = this.speechRateRef.current;
        const resolvedRate =
          options.lockRate && typeof options.rate === 'number'
            ? options.rate
            : lang === 'zh-TW'
            ? this.getChineseNarrationRate(
                typeof options.rate === 'number' ? undefined : liveBaseRate
              )
            : typeof options.rate === 'number'
            ? options.rate
            : liveBaseRate;

        const prosodyRateDelta = options.lockRate ? 0 : prosodyMeta.rateDelta;
        const finalRate = Math.max(
          0.55,
          Math.min(1.15, Number((resolvedRate + prosodyRateDelta).toFixed(2)))
        );
        utt.rate = finalRate;
        utt.pitch = Math.max(0.94, Math.min(1.08, prosodyMeta.pitch));
        // 所有 utterance.volume 強制 1.0
        utt.volume = getEffectiveSpeechSynthesisVolume(1.0);

        let settled = false;
        let started = false;
        let lastBoundaryAt = 0;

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
              fullOriginalText,
              wordOffsetBase,
              fullWordTotal,
              charOffsetBase,
              fullCharTotal,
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
            fullText: fullOriginalText,
            currentWordIndex: wordSpans.length > 0 ? wordOffsetBase : -1,
            currentCharIndex: charOffsetBase,
            progress: Math.max(2, Math.round((charOffsetBase / Math.max(1, fullCharTotal)) * 100)),
            totalWords: fullWordTotal || wordSpans.length,
          });

          // 跨瀏覽器平滑 Fallback：無 onboundary 時依語速與字長自動推進逐字高亮
          fallbackKaraokeTimer = setInterval(() => {
            if (settled || isAborted()) return;
            const now = Date.now();
            if (lastBoundaryAt > 0 && now - lastBoundaryAt < 380) return;
            const elapsed = now - startedAt;
            const ratio = Math.min(0.96, Math.max(0.02, elapsed / estimatedChunkMs));
            const localWordIdx = resolveWordIndexFromRatio(ratio);
            const globalChar = charOffsetBase + Math.round(ratio * chunkText.length);
            this.emitKaraokeState({
              isSpeaking: true,
              lang,
              text: chunkText,
              fullText: fullOriginalText,
              currentWordIndex: localWordIdx >= 0 ? wordOffsetBase + localWordIdx : -1,
              currentCharIndex: globalChar,
              progress: Math.min(98, Math.round((globalChar / Math.max(1, fullCharTotal)) * 100)),
              totalWords: fullWordTotal || wordSpans.length,
            });
          }, 60);
          onChunkStart();
        };

        utt.onboundary = (e: SpeechSynthesisEvent) => {
          if (sessionId !== this.playbackSessionId || isAborted()) return;
          lastBoundaryAt = Date.now();
          armWatchdog(Math.max(8000, watchdogMs));
          if (typeof e.charIndex === 'number') {
            const localWordIdx = resolveWordIndexFromChar(e.charIndex);
            const globalChar = charOffsetBase + e.charIndex;
            const pct = Math.min(98, Math.round((globalChar / Math.max(1, fullCharTotal)) * 100));
            this.emitKaraokeState({
              isSpeaking: true,
              lang,
              text: chunkText,
              fullText: fullOriginalText,
              currentWordIndex: localWordIdx >= 0 ? wordOffsetBase + localWordIdx : -1,
              currentCharIndex: globalChar,
              progress: pct,
              totalWords: fullWordTotal || wordSpans.length,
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

  public speakWordSlow(rawWord: string, onEnd?: () => void): Promise<boolean> {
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

export function useKaraokeSync(): KaraokeSyncState {
  const [state, setState] = useState<KaraokeSyncState>(() => speechEngine.getKaraokeState());

  useEffect(() => {
    return speechEngine.subscribeKaraokeSync(setState);
  }, []);

  return state;
}
