/**
 * 車載廣播級乾淨響度增益管線 (Car Audio Clean Loudness Booster)
 *
 * 專為行車環境打造「大聲、溫暖、自然、不刺耳、不破音」的純淨人聲管線：
 * 1. 移除刺耳高頻濾波與低頻切除（不再使用 110Hz highpass 或 2800Hz +3.5dB peaking），
 *    完整保留人聲低中頻自然厚度，徹底告別尖銳乾扁感。
 * 2. GainNode（乾淨線性增益放大）：
 *    - 標準 1.0x
 *    - 宏亮 1.4x（進入駕車隨身聽預設）
 *    - 超響 1.8x（高速公路大聲清晰）
 * 3. DynamicsCompressorNode（柔和防破音限幅器）：
 *    - 平滑保護峰值，確保放大至 1.8x 依然溫暖自然絕不削峰破音。
 * 4. 針對 Web Speech API (`window.speechSynthesis`)：
 *    - 進入駕車模式時強制鎖定 utterance.volume = 1.0，無視室內靜音偏低設定。
 */

export type CarBoostPreset = 'standard' | 'loud' | 'max';

export const CAR_BOOST_STORAGE_KEY = 'fse_car_audio_boost_preset_v2';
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
    desc: '自然原音輸出（無額外放大）',
  },
  {
    id: 'loud',
    label: '宏亮 1.4x',
    shortLabel: '1.4x',
    gain: 1.4,
    desc: '車載預設：溫暖厚實放大 1.4 倍＋柔和防破音限幅',
  },
  {
    id: 'max',
    label: '超響 1.8x',
    shortLabel: '1.8x',
    gain: 1.8,
    desc: '高速公路抗胎噪：乾淨放大 1.8 倍＋柔和防破音保護',
  },
];

const BOOST_GAIN_BY_PRESET: Record<CarBoostPreset, number> = {
  standard: 1.0,
  loud: 1.4,
  max: 1.8,
};

interface CleanCarBoostChain {
  gainNode: GainNode;
  limiter: DynamicsCompressorNode;
}

const contextChainMap = new WeakMap<AudioContext, CleanCarBoostChain>();
const hookedMediaElementMap = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();

let isDriveAudioModeActive = false;
let currentPreset: CarBoostPreset = (() => {
  if (typeof window === 'undefined') return 'loud';
  try {
    const raw = localStorage.getItem(CAR_BOOST_STORAGE_KEY);
    if (raw === 'standard' || raw === 'loud' || raw === 'max') {
      return raw;
    }
  } catch {}
  return 'loud'; // 進入駕車模式預設啟用 1.4x 宏亮自然人聲
})();

const activeContexts = new Set<AudioContext>();

function applyGainToContext(ctx: AudioContext): void {
  const chain = contextChainMap.get(ctx);
  if (!chain || ctx.state === 'closed') return;
  try {
    const targetGain = isDriveAudioModeActive ? BOOST_GAIN_BY_PRESET[currentPreset] : 1.0;
    const now = ctx.currentTime;
    chain.gainNode.gain.cancelScheduledValues(now);
    chain.gainNode.gain.setValueAtTime(Math.max(0.01, chain.gainNode.gain.value), now);
    chain.gainNode.gain.linearRampToValueAtTime(targetGain, now + 0.06);
  } catch {}
}

function getOrCreateBoostChain(ctx: AudioContext): CleanCarBoostChain {
  const existing = contextChainMap.get(ctx);
  if (existing) {
    return existing;
  }

  // 1. 乾淨線性響度增益節點（完整保留溫暖低中頻，不掛載任何刺耳 EQ 濾波）
  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(
    isDriveAudioModeActive ? BOOST_GAIN_BY_PRESET[currentPreset] : 1.0,
    ctx.currentTime
  );

  // 2. 柔和防破音限幅壓縮器 (Soft-Knee Limiter)，大聲依然自然不尖銳、不破音
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(-8, ctx.currentTime);
  limiter.knee.setValueAtTime(18, ctx.currentTime);
  limiter.ratio.setValueAtTime(6, ctx.currentTime);
  limiter.attack.setValueAtTime(0.005, ctx.currentTime);
  limiter.release.setValueAtTime(0.15, ctx.currentTime);

  // 純淨單線串接：GainNode -> Soft Limiter -> Destination
  gainNode.connect(limiter);
  limiter.connect(ctx.destination);

  const chain: CleanCarBoostChain = {
    gainNode,
    limiter,
  };

  contextChainMap.set(ctx, chain);
  activeContexts.add(ctx);
  return chain;
}

/**
 * 取得車載純淨響度放大鏈輸入節點。
 * - 若目前在駕車模式：串接 GainNode (1.0x/1.4x/1.8x) + 柔和防破音限幅器
 * - 若不在駕車模式：直連 ctx.destination（零額外音染）
 */
export function getCarAudioOutputNode(ctx: AudioContext): AudioNode {
  if (!isDriveAudioModeActive) {
    return ctx.destination;
  }
  const chain = getOrCreateBoostChain(ctx);
  applyGainToContext(ctx);
  return chain.gainNode;
}

/**
 * 將任意 <audio> 元素掛載進車載乾淨增益管線（同一個 HTMLAudioElement 安全防重複建立 source）
 */
export function attachAudioElementToCarBooster(
  audioEl: HTMLAudioElement,
  ctx: AudioContext | null
): boolean {
  if (!ctx || ctx.state !== 'running' || !isDriveAudioModeActive) return false;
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

/**
 * 設定是否處於「駕車隨身聽」活躍狀態。
 * - 進入時立即啟用車載響度增益（預設 1.4x 宏亮），並強制 Web Speech 音量鎖定 1.0。
 * - 離開時自動切回標準 1.0x 輸出。
 */
export function setDriveModeAudioActive(active: boolean): void {
  isDriveAudioModeActive = active;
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
  return BOOST_GAIN_BY_PRESET[currentPreset];
}

export function setCarBoostPreset(preset: CarBoostPreset): void {
  currentPreset = preset;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CAR_BOOST_STORAGE_KEY, preset);
      window.dispatchEvent(
        new CustomEvent(CAR_BOOST_CHANGED_EVENT, {
          detail: { preset, gain: BOOST_GAIN_BY_PRESET[preset] },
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
 * 供 Web Speech (`window.speechSynthesis`) 使用：
 * 駕車隨身聽中強制無視室內音量設定，鎖定為最高清晰音量 1.0。
 */
export function getEffectiveSpeechSynthesisVolume(indoorVolume: number): number {
  if (isDriveAudioModeActive) {
    return 1.0;
  }
  return Math.max(0.15, Math.min(1.0, indoorVolume));
}
