/**
 * 車載廣播級音量增強管線 (Car Broadcast Audio Booster Pipeline)
 * 專為行車抗胎噪設計：透過 Web Audio API 串接三段廣播級音訊處理：
 * 1. BiquadFilterNode：highpass 110Hz 濾除悶濁低頻 ＋ peaking 2800Hz (+3.5dB) 強化英文子音 s/t/k/p 穿透力
 * 2. GainNode：支援 標準 1.0x / 車載宏亮 1.5x（駕車預設） / 高速公路超響 2.0x 三段即時無縫增益
 * 3. DynamicsCompressorNode：廣播級限幅壓縮防止音量放大後破音削峰
 */

export type CarBoostPreset = 'standard' | 'loud' | 'max';

export interface CarBoostPresetMeta {
  id: CarBoostPreset;
  gain: number;
  label: string;
  shortLabel: string;
  hudLabel: string;
  desc: string;
}

export const CAR_BOOST_PRESETS: CarBoostPresetMeta[] = [
  {
    id: 'standard',
    gain: 1.0,
    label: '標準 1.0x',
    shortLabel: '標準',
    hudLabel: '1.0x',
    desc: '自然原音輸出，適合安靜停等或配戴耳機',
  },
  {
    id: 'loud',
    gain: 1.5,
    label: '宏亮 1.5x',
    shortLabel: '宏亮 1.5x',
    hudLabel: '1.5x',
    desc: '駕車預設！+3.5dB 子音穿透與 1.5 倍響度，市區行車清晰不刺耳',
  },
  {
    id: 'max',
    gain: 2.0,
    label: '超響 2.0x',
    shortLabel: '超響 2.0x',
    hudLabel: '2.0x',
    desc: '高速公路抗胎噪超響模式！2.0 倍響度搭配廣播防破音限幅器',
  },
];

export const CAR_BOOST_STORAGE_KEY = 'fse_car_boost_preset_v1';
export const CAR_AUDIO_CHANGED_EVENT = 'fse-car-audio-changed';

const BOOST_GAIN_BY_PRESET: Record<CarBoostPreset, number> = {
  standard: 1.0,
  loud: 1.5,
  max: 2.0,
};

interface CarBoostChainNodes {
  ctx: AudioContext;
  highpass: BiquadFilterNode;
  presence: BiquadFilterNode;
  gainNode: GainNode;
  limiter: DynamicsCompressorNode;
}

const contextChains = new WeakMap<AudioContext, CarBoostChainNodes>();
const mediaElementSourceMap = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
let lastActiveChain: CarBoostChainNodes | null = null;
let driveModeActive = false;

function readStoredPreset(): CarBoostPreset {
  if (typeof window === 'undefined') return 'loud';
  try {
    const raw = localStorage.getItem(CAR_BOOST_STORAGE_KEY);
    if (raw === 'standard' || raw === 'loud' || raw === 'max') {
      return raw;
    }
  } catch {}
  return 'loud';
}

let currentPreset: CarBoostPreset = readStoredPreset();

function syncChainParameters(chain: CarBoostChainNodes, smooth: boolean = true): void {
  const { ctx, highpass, presence, gainNode } = chain;
  if (ctx.state === 'closed') return;
  const now = ctx.currentTime;
  const targetGain = driveModeActive ? BOOST_GAIN_BY_PRESET[currentPreset] : 1.0;
  const targetHighpassHz = driveModeActive ? 110 : 20;
  const targetPresenceDb = driveModeActive ? 3.5 : 0;

  try {
    if (smooth) {
      highpass.frequency.setTargetAtTime(targetHighpassHz, now, 0.03);
      presence.gain.setTargetAtTime(targetPresenceDb, now, 0.03);
      gainNode.gain.setTargetAtTime(targetGain, now, 0.035);
    } else {
      highpass.frequency.setValueAtTime(targetHighpassHz, now);
      presence.gain.setValueAtTime(targetPresenceDb, now);
      gainNode.gain.setValueAtTime(targetGain, now);
    }
  } catch {}
}

function getOrCreateChain(ctx: AudioContext): CarBoostChainNodes {
  const existing = contextChains.get(ctx);
  if (existing && existing.ctx === ctx && ctx.state !== 'closed') {
    lastActiveChain = existing;
    return existing;
  }

  // Stage 1A: Highpass 110Hz — 濾除車室共鳴與悶濁低頻
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(driveModeActive ? 110 : 20, ctx.currentTime);
  highpass.Q.setValueAtTime(0.707, ctx.currentTime);

  // Stage 1B: Peaking 2800Hz +3.5dB — 強化英文子音 s / t / k / p 清晰穿透力
  const presence = ctx.createBiquadFilter();
  presence.type = 'peaking';
  presence.frequency.setValueAtTime(2800, ctx.currentTime);
  presence.Q.setValueAtTime(1.15, ctx.currentTime);
  presence.gain.setValueAtTime(driveModeActive ? 3.5 : 0, ctx.currentTime);

  // Stage 2: GainNode — 1.0x / 1.5x / 2.0x 三段車載響度增益
  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(
    driveModeActive ? BOOST_GAIN_BY_PRESET[currentPreset] : 1.0,
    ctx.currentTime
  );

  // Stage 3: DynamicsCompressorNode — 廣播級限幅壓縮防止放大後破音失真
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(-10, ctx.currentTime);
  limiter.knee.setValueAtTime(10, ctx.currentTime);
  limiter.ratio.setValueAtTime(12, ctx.currentTime);
  limiter.attack.setValueAtTime(0.002, ctx.currentTime);
  limiter.release.setValueAtTime(0.12, ctx.currentTime);

  highpass.connect(presence);
  presence.connect(gainNode);
  gainNode.connect(limiter);
  limiter.connect(ctx.destination);

  const chain: CarBoostChainNodes = {
    ctx,
    highpass,
    presence,
    gainNode,
    limiter,
  };
  contextChains.set(ctx, chain);
  lastActiveChain = chain;
  return chain;
}

export function isDriveModeAudioActive(): boolean {
  return driveModeActive;
}

export function setDriveModeAudioActive(active: boolean): void {
  driveModeActive = active;
  if (lastActiveChain && lastActiveChain.ctx.state !== 'closed') {
    syncChainParameters(lastActiveChain, true);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(CAR_AUDIO_CHANGED_EVENT, {
        detail: { driveModeActive, preset: currentPreset, gain: getCarBoostGainValue() },
      })
    );
  }
}

export function getCarBoostPreset(): CarBoostPreset {
  return currentPreset;
}

export function getCarBoostGainValue(): number {
  return driveModeActive ? BOOST_GAIN_BY_PRESET[currentPreset] : 1.0;
}

export function setCarBoostPreset(preset: CarBoostPreset): void {
  currentPreset = preset;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CAR_BOOST_STORAGE_KEY, preset);
    } catch {}
  }
  if (lastActiveChain && lastActiveChain.ctx.state !== 'closed') {
    syncChainParameters(lastActiveChain, true);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(CAR_AUDIO_CHANGED_EVENT, {
        detail: { driveModeActive, preset: currentPreset, gain: getCarBoostGainValue() },
      })
    );
  }
}

export function cycleCarBoostPreset(): CarBoostPreset {
  const next: CarBoostPreset =
    currentPreset === 'standard' ? 'loud' : currentPreset === 'loud' ? 'max' : 'standard';
  setCarBoostPreset(next);
  return next;
}

/**
 * 取得車載廣播增益管線入口節點（若處於駕車模式則回傳三段廣播鏈入口，否則回傳 ctx.destination）
 */
export function getCarAudioOutputNode(ctx: AudioContext): AudioNode {
  if (!driveModeActive || ctx.state === 'closed') {
    return ctx.destination;
  }
  try {
    const chain = getOrCreateChain(ctx);
    syncChainParameters(chain, false);
    return chain.highpass;
  } catch {
    return ctx.destination;
  }
}

/**
 * 將 HTMLAudioElement (<audio>) 安全串接至車載三段廣播響度增益管線
 * 失敗時自動安全降級回原生直接輸出，絕不影響發音穩定度
 */
export function attachHtmlAudioToCarBooster(
  audio: HTMLAudioElement,
  ctx: AudioContext | null
): { connected: boolean; cleanup: () => void } {
  if (!driveModeActive || !ctx || ctx.state === 'closed') {
    return { connected: false, cleanup: () => {} };
  }

  try {
    let sourceNode = mediaElementSourceMap.get(audio);
    if (!sourceNode) {
      sourceNode = ctx.createMediaElementSource(audio);
      mediaElementSourceMap.set(audio, sourceNode);
    }
    const boosterInput = getCarAudioOutputNode(ctx);
    sourceNode.connect(boosterInput);

    return {
      connected: true,
      cleanup: () => {
        try {
          sourceNode?.disconnect();
        } catch {}
      },
    };
  } catch {
    return { connected: false, cleanup: () => {} };
  }
}
