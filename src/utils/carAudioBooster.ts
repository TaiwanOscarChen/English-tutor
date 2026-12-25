/**
 * 車載抗噪響度增強＋防爆音限幅管線 (Car-Cabin Anti-Noise Loudness Booster)
 *
 * 100% 純前端 $0（Web Audio API + Web Speech API + MediaSession）：
 * 1. 全站強制 `SpeechSynthesisUtterance.volume = 1.0`，杜絕任何頁面被設成 0.7 / 0.8 偏小聲。
 * 2. 「一鍵行車聲音開關」（預設開啟）：
 *    - 開啟時啟用 1.6x（1.4x–1.8x 區間）增益放大 + 防爆音動態壓縮限幅，並透過 MediaSession 取得音訊焦點，
 *      避免背景音樂或導航蓋過英語人聲。
 * 3. Web Audio API 抗噪管線（供提示音與 3 秒自錄回放共用）：
 *    - `GainNode`（1.4x–1.8x，預設 1.6x）→ `DynamicsCompressorNode`（threshold: -18, knee: 12, ratio: 6, attack: 0.003, release: 0.15）→ 喇叭
 *    - 3 秒自錄回放同步串接 `120Hz` 高通濾波器，濾除車內低頻引擎／胎噪轟鳴聲，讓人聲更集中乾淨。
 */

export type CarBoostPreset = 'standard' | 'loud' | 'max';

export const CAR_BOOST_STORAGE_KEY = 'fse_car_audio_boost_preset_v2';
export const DRIVE_LOUD_MODE_STORAGE_KEY = 'fse_drive_loud_mode_enabled_v1';
export const CAR_BOOST_CHANGED_EVENT = 'fse-car-audio-boost-changed';
export const CAR_AUDIO_CHANGED_EVENT = CAR_BOOST_CHANGED_EVENT;

export interface CarBoostPresetMeta {
  id: CarBoostPreset;
  label: string;
  shortLabel: string;
  gain: number;
  desc: string;
}

export const CAR_BOOST_PRESETS: CarBoostPresetMeta[] = [
  {
    id: 'standard',
    label: '標準 1.0x',
    shortLabel: '1.0x',
    gain: 1.0,
    desc: '室內原音（不額外增幅提示音與自錄回放）',
  },
  {
    id: 'loud',
    label: '車載宏亮 1.6x',
    shortLabel: '1.6x',
    gain: 1.6,
    desc: '行車預設：增益 1.6x ＋ 防爆音壓縮限幅，穿透車室噪音',
  },
  {
    id: 'max',
    label: '高速抗噪 1.8x',
    shortLabel: '1.8x',
    gain: 1.8,
    desc: '高速胎噪與冷氣風聲專用：增益 1.8x ＋ 防爆音保護',
  },
];

const BOOST_GAIN_BY_PRESET: Record<CarBoostPreset, number> = {
  standard: 1.0,
  loud: 1.6,
  max: 1.8,
};

/** 依規格精準設定防爆音動態壓縮器參數 */
export const CAR_COMPRESSOR_SPEC = {
  threshold: -18,
  knee: 12,
  ratio: 6,
  attack: 0.003,
  release: 0.15,
} as const;

export const SELF_RECORD_HIGHPASS_HZ = 120;

interface CleanCarBoostChain {
  inputNode: GainNode;
  gainNode: GainNode;
  limiter: DynamicsCompressorNode;
}

interface SelfRecordVoiceChain {
  highpass: BiquadFilterNode;
  gainNode: GainNode;
  limiter: DynamicsCompressorNode;
}

const contextChainMap = new WeakMap<AudioContext, CleanCarBoostChain>();
const selfRecordChainMap = new WeakMap<AudioContext, SelfRecordVoiceChain>();
const hookedMediaElementMap = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();

let isDriveAudioModeActive = false;

let driveLoudModeEnabled: boolean = (() => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return true;
  try {
    const raw = localStorage.getItem(DRIVE_LOUD_MODE_STORAGE_KEY);
    if (raw === 'false') return false;
  } catch {}
  return true; // 預設開啟「一鍵行車聲音開關」
})();

let currentPreset: CarBoostPreset = (() => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'loud';
  try {
    const raw = localStorage.getItem(CAR_BOOST_STORAGE_KEY);
    if (raw === 'standard' || raw === 'loud' || raw === 'max') {
      return raw;
    }
  } catch {}
  return 'loud'; // 預設 1.6x（1.4x–1.8x 抗噪黃金區間）
})();

const activeContexts = new Set<AudioContext>();

function resolveEffectivePreset(): CarBoostPreset {
  if (!driveLoudModeEnabled) return 'standard';
  if (isDriveAudioModeActive && currentPreset === 'standard') {
    return 'loud';
  }
  return currentPreset === 'standard' ? 'loud' : currentPreset;
}

export function isDriveLoudModeEnabled(): boolean {
  return driveLoudModeEnabled;
}

/**
 * 透過 MediaSession 正常取得焦點，避免行車中背景音樂蓋過英語人聲
 */
export function claimCarMediaSessionFocus(title?: string): void {
  if (!driveLoudModeEnabled || typeof navigator === 'undefined') return;
  try {
    if ('mediaSession' in navigator && navigator.mediaSession) {
      navigator.mediaSession.playbackState = 'playing';
      if (typeof MediaMetadata !== 'undefined' && title) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title,
          artist: 'FSE Studio 駕車英語教練',
          album: '行車抗噪大音量模式',
        });
      }
    }
  } catch {}
}

export function setDriveLoudModeEnabled(enabled: boolean): boolean {
  driveLoudModeEnabled = Boolean(enabled);
  if (driveLoudModeEnabled && currentPreset === 'standard') {
    currentPreset = 'loud';
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DRIVE_LOUD_MODE_STORAGE_KEY, driveLoudModeEnabled ? 'true' : 'false');
      localStorage.setItem(CAR_BOOST_STORAGE_KEY, currentPreset);
      window.dispatchEvent(
        new CustomEvent(CAR_BOOST_CHANGED_EVENT, {
          detail: {
            enabled: driveLoudModeEnabled,
            preset: currentPreset,
            gain: getCarBoostGain(),
          },
        })
      );
    } catch {}
  }
  if (driveLoudModeEnabled) {
    claimCarMediaSessionFocus('FSE Studio 行車抗噪語音');
  }
  activeContexts.forEach((ctx) => {
    if (ctx.state === 'closed') {
      activeContexts.delete(ctx);
    } else {
      applyGainToContext(ctx);
    }
  });
  return driveLoudModeEnabled;
}

export function isCarLoudnessBoostActive(): boolean {
  return driveLoudModeEnabled && BOOST_GAIN_BY_PRESET[resolveEffectivePreset()] > 1.0;
}

function createCarDynamicsCompressor(ctx: AudioContext): DynamicsCompressorNode {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(CAR_COMPRESSOR_SPEC.threshold, ctx.currentTime);
  limiter.knee.setValueAtTime(CAR_COMPRESSOR_SPEC.knee, ctx.currentTime);
  limiter.ratio.setValueAtTime(CAR_COMPRESSOR_SPEC.ratio, ctx.currentTime);
  limiter.attack.setValueAtTime(CAR_COMPRESSOR_SPEC.attack, ctx.currentTime);
  limiter.release.setValueAtTime(CAR_COMPRESSOR_SPEC.release, ctx.currentTime);
  return limiter;
}

function applyGainToContext(ctx: AudioContext): void {
  if (ctx.state === 'closed') return;
  const effPreset = resolveEffectivePreset();
  const targetGain = BOOST_GAIN_BY_PRESET[effPreset];
  const now = ctx.currentTime;

  const chain = contextChainMap.get(ctx);
  if (chain) {
    try {
      chain.gainNode.gain.cancelScheduledValues(now);
      chain.gainNode.gain.setValueAtTime(Math.max(0.01, chain.gainNode.gain.value), now);
      chain.gainNode.gain.linearRampToValueAtTime(targetGain, now + 0.03);
    } catch {}
  }

  const voiceChain = selfRecordChainMap.get(ctx);
  if (voiceChain) {
    try {
      voiceChain.gainNode.gain.cancelScheduledValues(now);
      voiceChain.gainNode.gain.setValueAtTime(Math.max(0.01, voiceChain.gainNode.gain.value), now);
      voiceChain.gainNode.gain.linearRampToValueAtTime(Math.max(1.4, targetGain), now + 0.03);
    } catch {}
  }
}

function getOrCreateBoostChain(ctx: AudioContext): CleanCarBoostChain {
  const existing = contextChainMap.get(ctx);
  if (existing) return existing;

  const effPreset = resolveEffectivePreset();
  const now = ctx.currentTime;

  // GainNode (1.4x–1.8x) 搭配 30ms 淡入防爆音 -> DynamicsCompressorNode -> destination
  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(0.01, now);
  gainNode.gain.linearRampToValueAtTime(BOOST_GAIN_BY_PRESET[effPreset], now + 0.03);

  const limiter = createCarDynamicsCompressor(ctx);

  gainNode.connect(limiter);
  limiter.connect(ctx.destination);

  const chain: CleanCarBoostChain = {
    inputNode: gainNode,
    gainNode,
    limiter,
  };

  contextChainMap.set(ctx, chain);
  activeContexts.add(ctx);
  return chain;
}

function getOrCreateSelfRecordVoiceChain(ctx: AudioContext): SelfRecordVoiceChain {
  const existing = selfRecordChainMap.get(ctx);
  if (existing) return existing;

  const now = ctx.currentTime;
  // 120Hz 高通濾波：濾除車內低頻轟鳴聲，讓人聲更集中乾淨
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(SELF_RECORD_HIGHPASS_HZ, now);
  highpass.Q.setValueAtTime(0.7, now);

  // GainNode (1.6x–1.8x) 搭配 30ms 淡入防爆音
  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(0.01, now);
  gainNode.gain.linearRampToValueAtTime(Math.max(1.5, getCarBoostGain()), now + 0.03);

  // DynamicsCompressorNode (-18, 12, 6, 0.003, 0.15)
  const limiter = createCarDynamicsCompressor(ctx);

  highpass.connect(gainNode);
  gainNode.connect(limiter);
  limiter.connect(ctx.destination);

  const chain: SelfRecordVoiceChain = { highpass, gainNode, limiter };
  selfRecordChainMap.set(ctx, chain);
  activeContexts.add(ctx);
  return chain;
}

/**
 * 取得車載抗噪響度放大鏈輸入節點（GainNode -> DynamicsCompressorNode -> destination）
 */
export function getCarAudioOutputNode(ctx: AudioContext): AudioNode {
  if (!isCarLoudnessBoostActive()) {
    return ctx.destination;
  }
  const chain = getOrCreateBoostChain(ctx);
  applyGainToContext(ctx);
  return chain.inputNode;
}

/**
 * 將任意 <audio> 元素掛載進車載響度增益管線
 */
export function attachAudioElementToCarBooster(
  audioEl: HTMLAudioElement,
  ctx: AudioContext | null
): boolean {
  if (!ctx || ctx.state !== 'running' || !isCarLoudnessBoostActive()) return false;
  try {
    let source = hookedMediaElementMap.get(audioEl);
    if (!source) {
      source = ctx.createMediaElementSource(audioEl);
      hookedMediaElementMap.set(audioEl, source);
    }
    const outputNode = getCarAudioOutputNode(ctx);
    try {
      source.disconnect();
    } catch {}
    source.connect(outputNode);
    return true;
  } catch {
    return false;
  }
}

/**
 * 3 秒自錄回放專用抗噪管線：
 * 120Hz 高通濾波（去車內低頻轟鳴）→ GainNode (1.6x–1.8x) → DynamicsCompressorNode → destination
 */
export function attachSelfRecordingToCarBooster(
  audioEl: HTMLAudioElement,
  ctx: AudioContext | null
): boolean {
  if (!ctx || ctx.state !== 'running') return false;
  try {
    let source = hookedMediaElementMap.get(audioEl);
    if (!source) {
      source = ctx.createMediaElementSource(audioEl);
      hookedMediaElementMap.set(audioEl, source);
    }
    const voiceChain = getOrCreateSelfRecordVoiceChain(ctx);
    applyGainToContext(ctx);
    try {
      source.disconnect();
    } catch {}
    source.connect(voiceChain.highpass);
    return true;
  } catch {
    return false;
  }
}

export function attachHtmlAudioToCarBooster(
  audioEl: HTMLAudioElement,
  ctx: AudioContext | null
): { connected: boolean; cleanup: () => void } {
  const connected = attachAudioElementToCarBooster(audioEl, ctx);
  return {
    connected,
    cleanup: () => {
      if (!connected) return;
      try {
        const source = hookedMediaElementMap.get(audioEl);
        source?.disconnect();
      } catch {}
    },
  };
}

export function setDriveModeAudioActive(active: boolean): void {
  isDriveAudioModeActive = active;
  if (active && driveLoudModeEnabled) {
    claimCarMediaSessionFocus('FSE Studio 駕車隨身聽');
  }
  activeContexts.forEach((ctx) => {
    if (ctx.state === 'closed') {
      activeContexts.delete(ctx);
    } else {
      applyGainToContext(ctx);
    }
  });
}

export function isDriveModeAudioActive(): boolean {
  return isDriveAudioModeActive;
}

export function getCarBoostPreset(): CarBoostPreset {
  return currentPreset;
}

export function getCarBoostGain(): number {
  return BOOST_GAIN_BY_PRESET[resolveEffectivePreset()];
}

export function setCarBoostPreset(preset: CarBoostPreset): void {
  currentPreset = preset;
  driveLoudModeEnabled = preset !== 'standard';
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CAR_BOOST_STORAGE_KEY, preset);
      localStorage.setItem(DRIVE_LOUD_MODE_STORAGE_KEY, driveLoudModeEnabled ? 'true' : 'false');
      window.dispatchEvent(
        new CustomEvent(CAR_BOOST_CHANGED_EVENT, {
          detail: { enabled: driveLoudModeEnabled, preset, gain: BOOST_GAIN_BY_PRESET[preset] },
        })
      );
    } catch {}
  }
  activeContexts.forEach((ctx) => {
    if (ctx.state === 'closed') {
      activeContexts.delete(ctx);
    } else {
      applyGainToContext(ctx);
    }
  });
}

export function cycleCarBoostPreset(): CarBoostPreset {
  const next: CarBoostPreset =
    currentPreset === 'standard' ? 'loud' : currentPreset === 'loud' ? 'max' : 'standard';
  setCarBoostPreset(next);
  return next;
}

/**
 * 全站強制最大音量輸出：所有 SpeechSynthesisUtterance.volume 一律鎖定為 1.0，
 * 徹底杜絕任何單字卡、點字發音或提示被壓低至 0.7 / 0.8 導致行車聽不清楚。
 */
export function getEffectiveSpeechSynthesisVolume(_indoorVolume?: number): number {
  return 1.0;
}
