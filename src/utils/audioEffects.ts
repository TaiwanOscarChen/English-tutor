// Web Audio API Sound Effects Synthesizer for High-Tech Cleanroom Interactive UI
import { getCarAudioOutputNode, isDriveModeAudioActive } from './carAudioBooster';

export type AmbientSoundType = 'fan' | 'alarm' | 'silent';

let audioCtx: AudioContext | null = null;
let masterGainNode: GainNode | null = null;
let masterCompressorNode: DynamicsCompressorNode | null = null;
let pendingResumePromise: Promise<AudioContext | null> | null = null;

// Ambient Loop Management
let ambientNoiseSource: AudioBufferSourceNode | null = null;
let ambientOscHum: OscillatorNode | null = null;
let ambientAlarmTimer: any = null;
let ambientMasterGain: GainNode | null = null;
let ambientAnalyser: AnalyserNode | null = null;
let ambientAnalyserBuffer: Float32Array<ArrayBuffer> | null = null;
let ambientDuckMultiplier: number = 1.0;
let currentPlayingAmbientType: AmbientSoundType = 'silent';

function isContextRecoverableState(state: string): boolean {
  return state === 'suspended' || state === 'interrupted';
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      masterCompressorNode = null;
      masterGainNode = null;
      audioCtx = new AudioContextClass();
      const createdCtx = audioCtx;
      try {
        // 監聽 iOS/Safari 電話打斷或藍牙切換導致的 interrupted / suspended 狀態並於可恢復時自動喚醒
        createdCtx.onstatechange = () => {
          if (audioCtx !== createdCtx) return;
          if (createdCtx.state === 'closed') {
            audioCtx = null;
            masterCompressorNode = null;
            masterGainNode = null;
          }
        };

        // 建立音訊動態壓縮器 (Dynamics Compressor) 與主增益放大總線 (Master Gain Bus)
        // 確保在極致大聲模式下各音效清脆飽滿、穿透力強且完全無破音失真 (Clarity & Anti-Clipping)
        masterCompressorNode = createdCtx.createDynamicsCompressor();
        masterCompressorNode.threshold.setValueAtTime(-14, createdCtx.currentTime);
        masterCompressorNode.knee.setValueAtTime(20, createdCtx.currentTime);
        masterCompressorNode.ratio.setValueAtTime(8, createdCtx.currentTime);
        masterCompressorNode.attack.setValueAtTime(0.003, createdCtx.currentTime);
        masterCompressorNode.release.setValueAtTime(0.2, createdCtx.currentTime);

        masterGainNode = createdCtx.createGain();
        masterGainNode.gain.setValueAtTime(1.45, createdCtx.currentTime); // 145% 響度深度放大

        masterCompressorNode.connect(masterGainNode);
        masterGainNode.connect(createdCtx.destination);
      } catch (e) {
        console.warn("Master audio pipeline init error:", e);
      }
    }
  }
  if (audioCtx && isContextRecoverableState(audioCtx.state)) {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * 確保共享 AudioContext 處於 running 狀態（含 suspended / Safari interrupted 恢復與逾時保護）
 */
export async function ensureSharedAudioContextRunning(timeoutMs: number = 900): Promise<AudioContext | null> {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'running') return ctx;
  if (!isContextRecoverableState(ctx.state)) return ctx;

  if (!pendingResumePromise) {
    pendingResumePromise = (async () => {
      try {
        await Promise.race([
          ctx.resume(),
          new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))
        ]);
      } catch {
        // 瀏覽器若尚未取得使用者手勢可能拒絕 resume，維持安全降級
      } finally {
        pendingResumePromise = null;
      }
      return audioCtx && audioCtx.state !== 'closed' ? audioCtx : null;
    })();
  }
  return pendingResumePromise;
}

export const getSharedAudioContext = getAudioContext;

function getMasterAudioDestination(ctx: AudioContext): AudioNode {
  if (isDriveModeAudioActive()) {
    return getCarAudioOutputNode(ctx);
  }
  if (masterCompressorNode && masterCompressorNode.context === ctx) return masterCompressorNode;
  return ctx.destination;
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return true;
  try {
    return localStorage.getItem('fse_sound_enabled') !== 'false';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem('fse_sound_enabled', enabled ? 'true' : 'false');
  } catch {}
}

export function isHapticEnabled(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return true;
  try {
    return localStorage.getItem('fse_haptic_enabled') !== 'false';
  } catch {
    return true;
  }
}

export function setHapticEnabled(enabled: boolean): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem('fse_haptic_enabled', enabled ? 'true' : 'false');
  } catch {}
}

/**
 * 觸覺震動回饋觸發器 (Cleanroom High-Noise Tactile Haptic Feedback)
 * 透過 navigator.vibrate() 在高噪音無塵室環境中提供精準的短脈衝觸覺確認
 */
export function triggerHapticFeedback(pattern: number | number[] = 12): void {
  if (!isHapticEnabled()) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {}
}

export function triggerHapticClick(): void {
  triggerHapticFeedback(10);
}

export function triggerHapticStepPulse(): void {
  triggerHapticFeedback(8);
}

export function triggerHapticPhraseComplete(): void {
  triggerHapticFeedback([14, 38, 22]);
}

export function triggerHapticWarning(): void {
  triggerHapticFeedback([28, 45, 28]);
}

export function getAmbientSoundType(): AmbientSoundType {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'silent';
  try {
    const stored = localStorage.getItem('fse_ambient_sound_type');
    if (stored === 'fan' || stored === 'alarm' || stored === 'silent') {
      return stored;
    }
  } catch {}
  return 'silent';
}

export function setAmbientSoundType(type: AmbientSoundType): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem('fse_ambient_sound_type', type);
  } catch {}
}

export function getAmbientSoundVolume(): number {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 0.25;
  try {
    const stored = localStorage.getItem('fse_ambient_sound_volume');
    if (stored) {
      const parsed = parseFloat(stored);
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 1) {
        return parsed;
      }
    }
  } catch {}
  return 0.25;
}

export function setAmbientSoundVolume(vol: number): void {
  if (typeof window === 'undefined') return;
  const clamped = Math.max(0, Math.min(1, vol));
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('fse_ambient_sound_volume', clamped.toString());
    }
  } catch {}
  if (ambientMasterGain && audioCtx) {
    try {
      const now = audioCtx.currentTime;
      ambientMasterGain.gain.cancelScheduledValues(now);
      ambientMasterGain.gain.setValueAtTime(
        Math.max(0.0001, clamped * 0.16 * ambientDuckMultiplier),
        now
      );
    } catch {}
  }
}

export function playClickSound(): void {
  triggerHapticClick();
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + 0.018);
    
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.018);

    osc.connect(gain);
    gain.connect(getMasterAudioDestination(ctx));

    osc.start();
    osc.stop(ctx.currentTime + 0.018);
  } catch (e) {}
}

export function playWaferSnapSound(): void {
  triggerHapticFeedback(14);
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(460, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(920, ctx.currentTime + 0.045);

    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);

    osc.connect(gain);
    gain.connect(getMasterAudioDestination(ctx));

    osc.start();
    osc.stop(ctx.currentTime + 0.045);
  } catch (e) {}
}

export function playSuccessChime(): void {
  triggerHapticPhraseComplete();
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const dest = getMasterAudioDestination(ctx);
    
    // First note E5
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.14, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc1.connect(gain1);
    gain1.connect(dest);
    osc1.start(now);
    osc1.stop(now + 0.24);

    // Second note B5
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(987.77, now + 0.08);
    gain2.gain.setValueAtTime(0.16, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc2.connect(gain2);
    gain2.connect(dest);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.36);
  } catch (e) {}
}

export function playLaserScanSound(): void {
  triggerHapticFeedback(14);
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.035);

    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);

    osc.connect(gain);
    gain.connect(getMasterAudioDestination(ctx));

    osc.start();
    osc.stop(ctx.currentTime + 0.035);
  } catch (e) {}
}

/**
 * 晶圓半導體無塵室專屬過渡確認音效 (Cleanroom Acoustic Transition & Confirmation Cue)
 * 用於句子朗讀結束時的極短柔和聲學音標，自然區隔語句、提升聽覺專注度並防止連續播放時的聽覺疲勞
 */
export function playCleanroomConfirmationCue(): void {
  triggerHapticFeedback(12);
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const dest = getMasterAudioDestination(ctx);
    
    // 主音頻：柔和純淨的正弦波 880Hz (A5) 柔順滑落至 587.33Hz (D5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now);
    osc1.frequency.exponentialRampToValueAtTime(587.33, now + 0.075);

    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc1.connect(gain1);
    gain1.connect(dest);

    osc1.start(now);
    osc1.stop(now + 0.075);

    // 晶圓高階和聲微晶泛音 (1760Hz 晶瑩感)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1760, now);
    gain2.gain.setValueAtTime(0.05, now);
    gain2.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);

    osc2.connect(gain2);
    gain2.connect(dest);

    osc2.start(now);
    osc2.stop(now + 0.045);
  } catch (e) {}
}

/**
 * 產生無塵室層流 FFU 風扇白/粉紅濾波連續背景噪音 (Laminar Flow Fan Noise)
 */
function createCleanroomFanAudioBuffer(ctx: AudioContext): AudioBuffer {
  const bufferSize = ctx.sampleRate * 3; // 3 秒無縫循環緩衝區
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  
  // 生成溫和粉紅噪聲 (Pink Noise)
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return buffer;
}

/**
 * 播放單次機台運轉警示微蜂鳴 (Cleanroom Machine Alert Chime)
 */
export function playMachineryAlertPulse(customVol?: number, routeToAmbientBus: boolean = false): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const useAmbientBus = Boolean(
    routeToAmbientBus && ambientMasterGain && ambientMasterGain.context === ctx
  );
  // 若串接至 ambientMasterGain，由 ambientMasterGain 統一控制主音量與語音側鏈閃避（AGC）
  const baseVol = customVol !== undefined ? customVol : getAmbientSoundVolume();
  const vol = useAmbientBus ? 0.5 : baseVol * 0.08;
  if (baseVol <= 0.001 || vol <= 0.001) return;

  try {
    const now = ctx.currentTime;
    const destination: AudioNode = useAmbientBus && ambientMasterGain
      ? ambientMasterGain
      : getMasterAudioDestination(ctx);

    // 雙音頻晶圓機台警報 (988Hz B5 + 1318.5Hz E6) 兩段節奏蜂鳴
    const playTone = (timeOffset: number) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const toneGain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(988, now + timeOffset);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(1318.5, now + timeOffset);

      toneGain.gain.setValueAtTime(vol, now + timeOffset);
      toneGain.gain.exponentialRampToValueAtTime(0.0005, now + timeOffset + 0.11);

      osc1.connect(toneGain);
      osc2.connect(toneGain);
      toneGain.connect(destination);

      osc1.start(now + timeOffset);
      osc2.start(now + timeOffset);
      osc1.stop(now + timeOffset + 0.11);
      osc2.stop(now + timeOffset + 0.11);
    };

    playTone(0);
    playTone(0.14);
  } catch (e) {}
}

/**
 * 啟動持續背景環境音 (Continuous Cleanroom Ambient Loop)
 */
export function startContinuousAmbient(type?: AmbientSoundType): void {
  const chosenType = type || getAmbientSoundType();
  if (!isSoundEnabled() || chosenType === 'silent') {
    stopContinuousAmbient();
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  stopContinuousAmbient();
  currentPlayingAmbientType = chosenType;

  const vol = getAmbientSoundVolume();
  ambientDuckMultiplier = 1.0;
  ambientMasterGain = ctx.createGain();
  ambientMasterGain.gain.setValueAtTime(vol * 0.16, ctx.currentTime);

  try {
    ambientAnalyser = ctx.createAnalyser();
    ambientAnalyser.fftSize = 256;
    ambientAnalyser.smoothingTimeConstant = 0.72;
    ambientAnalyserBuffer = new Float32Array(new ArrayBuffer(ambientAnalyser.fftSize * 4));
    ambientMasterGain.connect(ambientAnalyser);
    ambientAnalyser.connect(getMasterAudioDestination(ctx));
  } catch {
    ambientAnalyser = null;
    ambientAnalyserBuffer = null;
    ambientMasterGain.connect(getMasterAudioDestination(ctx));
  }

  if (chosenType === 'fan') {
    try {
      const buffer = createCleanroomFanAudioBuffer(ctx);
      ambientNoiseSource = ctx.createBufferSource();
      ambientNoiseSource.buffer = buffer;
      ambientNoiseSource.loop = true;

      // 低通濾波器模擬無塵室層流回風罩 (300Hz 溫和低沉風切白噪音)
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(320, ctx.currentTime);
      lowpass.Q.setValueAtTime(1.0, ctx.currentTime);

      ambientNoiseSource.connect(lowpass);
      lowpass.connect(ambientMasterGain);
      ambientNoiseSource.start();

      // 低頻 55Hz 微震動子聲 (模擬無塵室廠務風機管線共振)
      ambientOscHum = ctx.createOscillator();
      const humGain = ctx.createGain();
      ambientOscHum.type = 'sine';
      ambientOscHum.frequency.setValueAtTime(55, ctx.currentTime);
      humGain.gain.setValueAtTime(0.02, ctx.currentTime);

      ambientOscHum.connect(humGain);
      humGain.connect(ambientMasterGain);
      ambientOscHum.start();
    } catch (e) {}
  } else if (chosenType === 'alarm') {
    // 週期性機台警報模式：經由 ambientMasterGain 輸出以支援 AGC 實測與語音側鏈閃避，背景分頁自動靜音省電
    playMachineryAlertPulse(undefined, true);
    ambientAlarmTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!isSoundEnabled() || currentPlayingAmbientType !== 'alarm') return;
      playMachineryAlertPulse(undefined, true);
    }, 3800);
  }
}

/**
 * 停止持續背景環境音
 */
export function stopContinuousAmbient(): void {
  if (ambientAlarmTimer) {
    clearInterval(ambientAlarmTimer);
    ambientAlarmTimer = null;
  }
  if (ambientNoiseSource) {
    try {
      ambientNoiseSource.stop();
      ambientNoiseSource.disconnect();
    } catch (e) {}
    ambientNoiseSource = null;
  }
  if (ambientOscHum) {
    try {
      ambientOscHum.stop();
      ambientOscHum.disconnect();
    } catch (e) {}
    ambientOscHum = null;
  }
  if (ambientMasterGain) {
    try {
      ambientMasterGain.disconnect();
    } catch (e) {}
    ambientMasterGain = null;
  }
  if (ambientAnalyser) {
    try {
      ambientAnalyser.disconnect();
    } catch (e) {}
    ambientAnalyser = null;
  }
  ambientAnalyserBuffer = null;
  ambientDuckMultiplier = 1.0;
  currentPlayingAmbientType = 'silent';
}

/**
 * 取得當前持續播放中的背景環境音類型
 */
export function getCurrentPlayingAmbientType(): AmbientSoundType {
  return currentPlayingAmbientType;
}

export interface ContinuousAmbientTelemetry {
  active: boolean;
  type: AmbientSoundType;
  nominalGain: number;
  measuredRms: number;
  effectiveEnergy: number;
  duckMultiplier: number;
}

/**
 * 即時偵測持續背景環境音（無塵室風扇／機台警報）的聲學能量，供語音 AGC 自動增益與混音平衡參考
 */
export function getContinuousAmbientTelemetry(): ContinuousAmbientTelemetry {
  const active = currentPlayingAmbientType !== 'silent';
  if (!active) {
    return {
      active: false,
      type: 'silent',
      nominalGain: 0,
      measuredRms: 0,
      effectiveEnergy: 0,
      duckMultiplier: 1.0
    };
  }

  const vol = getAmbientSoundVolume();
  const nominalGain =
    currentPlayingAmbientType === 'alarm' ? vol * 0.24 : vol * 0.16;

  let measuredRms = 0;
  if (ambientAnalyser && ambientAnalyserBuffer && audioCtx && audioCtx.state === 'running') {
    try {
      ambientAnalyser.getFloatTimeDomainData(ambientAnalyserBuffer);
      let sumSq = 0;
      for (let i = 0; i < ambientAnalyserBuffer.length; i++) {
        const s = ambientAnalyserBuffer[i];
        sumSq += s * s;
      }
      measuredRms = Math.sqrt(sumSq / ambientAnalyserBuffer.length);
    } catch {
      measuredRms = 0;
    }
  }

  // 警報模式屬週期脈衝，靜默空檔仍保留對應能量基線以確保人聲提前預留增益餘裕
  const nominalFloor =
    currentPlayingAmbientType === 'alarm' ? nominalGain * 0.48 : nominalGain * 0.36;
  const effectiveEnergy = Math.max(measuredRms, nominalFloor * ambientDuckMultiplier);

  return {
    active: true,
    type: currentPlayingAmbientType,
    nominalGain,
    measuredRms,
    effectiveEnergy,
    duckMultiplier: ambientDuckMultiplier
  };
}

/**
 * 語音側鏈閃避 (Sidechain Ducking)：當 AI 人聲開始朗讀或警報情境觸發時，
 * 平滑壓低持續背景環境音音量，並在語音結束後柔和恢復，避免任何爆音或抽吸感
 */
export function setContinuousAmbientDucking(multiplier: number, rampSec: number = 0.14): void {
  const clamped = Math.max(0.16, Math.min(1.0, Number.isFinite(multiplier) ? multiplier : 1.0));
  ambientDuckMultiplier = clamped;

  if (!ambientMasterGain || !audioCtx || audioCtx.state === 'closed') return;

  const targetGain = Math.max(0.0001, getAmbientSoundVolume() * 0.16 * clamped);
  try {
    const now = audioCtx.currentTime;
    const safeRamp = Math.max(0.03, Math.min(0.6, rampSec));
    ambientMasterGain.gain.cancelScheduledValues(now);
    ambientMasterGain.gain.setValueAtTime(Math.max(0.0001, ambientMasterGain.gain.value), now);
    ambientMasterGain.gain.linearRampToValueAtTime(targetGain, now + safeRamp);
  } catch {}
}

/**
 * 語句與語句之間混音疊加環境音效 (Inter-sentence Ambient Transition Cue)
 */
export function playAmbientInterSentenceCue(type?: AmbientSoundType): void {
  const chosenType = type || getAmbientSoundType();
  if (!isSoundEnabled() || chosenType === 'silent') return;

  const ctx = getAudioContext();
  if (!ctx) return;

  const vol = getAmbientSoundVolume();

  if (chosenType === 'fan') {
    // 短暫柔和風切流動聲
    try {
      const buffer = createCleanroomFanAudioBuffer(ctx);
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, ctx.currentTime);

      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.08, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.32);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(getMasterAudioDestination(ctx));

      src.start(now);
      src.stop(now + 0.35);
    } catch (e) {}
  } else if (chosenType === 'alarm') {
    // 疊加機台警報提示音
    playMachineryAlertPulse(vol);
  }
}

/**
 * 短暫試聽背景環境音 (Preview Ambient Sound with customizable duration)
 */
export function previewAmbientSound(type: AmbientSoundType, durationMs: number = 2600, onEnd?: () => void): () => void {
  if (type === 'silent') {
    stopContinuousAmbient();
    if (onEnd) onEnd();
    return () => {};
  }

  startContinuousAmbient(type);
  const timer = setTimeout(() => {
    stopContinuousAmbient();
    if (onEnd) onEnd();
  }, durationMs);

  return () => {
    clearTimeout(timer);
    stopContinuousAmbient();
  };
}

/**
 * 晶圓無塵室廣播與重大警報廣播提示音 (Cleanroom PA Intercom Broadcast Chime)
 * 4段溫和優雅穿透性叮咚和弦 (C5 -> E5 -> G5 -> C6)
 */
export function playCleanroomAlarmChime(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const startTime = now + idx * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.18, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.45);

      osc.connect(gain);
      gain.connect(getMasterAudioDestination(ctx));

      osc.start(startTime);
      osc.stop(startTime + 0.46);
    });
  } catch (e) {}
}

/**
 * SVO 積木卡榫吸附成功機械卡扣音效 (Robotic Mechanical Lock Chime)
 */
export function playSvoAssembleChime(): void {
  triggerHapticFeedback(14);
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(getMasterAudioDestination(ctx));

    osc.start(now);
    osc.stop(now + 0.16);
  } catch (e) {}
}

/**
 * 駕車隨身聽「準備開口唸（停頓開始）」輕脆高音「叮」（Web Audio API 合成，極輕柔不刺耳）
 * 讓駕駛免看螢幕即知「現在輪到我講，不是藍牙斷線」
 */
export function playDriveSpeakStartCue(): void {
  triggerHapticFeedback(10);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const dest = getMasterAudioDestination(ctx);

    // 主音：清亮柔和 C6 (1046.5Hz) 正弦波，平滑起音避免爆音
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1046.5, now);

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.linearRampToValueAtTime(0.095, now + 0.012);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc1.connect(gain1);
    gain1.connect(dest);
    osc1.start(now);
    osc1.stop(now + 0.29);

    // 極輕微泛音 G6 (1567.98Hz) 增加通透質感但不刺耳
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1567.98, now);

    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.linearRampToValueAtTime(0.028, now + 0.01);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc2.connect(gain2);
    gain2.connect(dest);
    osc2.start(now);
    osc2.stop(now + 0.17);
  } catch (e) {}
}

/**
 * 駕車隨身聽「停頓結束／切換下一句」柔和低音「咚」（Web Audio API 合成）
 */
export function playDriveStepEndCue(): void {
  triggerHapticFeedback(8);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const dest = getMasterAudioDestination(ctx);

    // 溫潤低音：A4 (440Hz) 柔滑落至 E4 (329.63Hz)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(329.63, now + 0.18);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.25);
  } catch (e) {}
}

/**
 * 駕車 HUD 盲操「標記待複習」溫和雙音確認提示
 */
export function playDriveMarkReviewCue(): void {
  triggerHapticFeedback([14, 30, 18]);
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const dest = getMasterAudioDestination(ctx);
    const notes = [659.25, 880.0]; // E5 -> A5

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.095, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.23);
    });
  } catch (e) {}
}

/**
 * 三段式聽力節奏跟讀留白前的「柔和低音量正弦波提示音（叮）」
 * 100% Web Audio API 原生合成，零外部音效檔、溫和不刺耳
 */
export function playSoftFollowDing(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const dest = getMasterAudioDestination(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.26);
  } catch {}
}



