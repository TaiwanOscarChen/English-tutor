/**
 * FSE 英文電台引擎 (Car Radio Podcast Engine)
 * 1. 雙聲線／角色音高立體區分（中文說書主持人 0.95 / 英文主角 1.06 / 搭檔或原廠工程師 0.88）
 * 2. 純前端 Web Audio API 溫暖 Lo-Fi 電台氛圍底音（100% 離線可用、無外部 mp3）
 * 3. 自動閃避 (Audio Ducking)：人聲開口平滑壓低至 20%，跟讀停頓或轉場浮起至 50%
 * 4. 0.4 秒電台三音過場音效與開播 Jingle
 */

import { getAudioContext } from './audioEffects';
import { getCarAudioOutputNode } from './carAudioBooster';

export type RadioVoiceRole = 'host' | 'protagonist' | 'partner';

export const RADIO_VOICE_PITCH: Record<RadioVoiceRole, number> = {
  host: 0.95,        // 中文說書主持人：沉穩溫潤
  protagonist: 1.06, // 英文主角：清亮有精神
  partner: 0.88,     // 對話搭檔／原廠工程師：低沉穩健
};

export const LOFI_BED_STORAGE_KEY = 'fse_lofi_radio_bed_v1';
export const LOFI_BED_CHANGED_EVENT = 'fse-lofi-radio-bed-changed';

// Lo-Fi 基礎音量保持極輕柔溫暖，絕不搶人聲戲份
const BASE_LOFI_GAIN = 0.052;
const DUCK_SPEAKING_RATIO = 0.20; // 人聲朗讀時壓低至 20%
const DUCK_PAUSE_RATIO = 0.50;    // 跟讀停頓／轉場浮起至 50%

// 溫暖 Lo-Fi 爵士和弦進行（Fmaj7 -> Em7 -> Dm9 -> Cmaj7）
const LOFI_CHORD_PROGRESSION: number[][] = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
  [130.81, 196.0, 246.94, 329.63], // Cmaj7
];

let lofiEnabled: boolean = (() => {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(LOFI_BED_STORAGE_KEY);
    if (raw === 'false') return false;
    return true; // 預設開啟，極輕柔氛圍底音
  } catch {
    return true;
  }
})();

let isBedRunning = false;
let isCurrentlyDuckedForSpeech = false;
let bedMasterGain: GainNode | null = null;
let bedWarmFilter: BiquadFilterNode | null = null;
let bedVinylSource: AudioBufferSourceNode | null = null;
let bedVinylGain: GainNode | null = null;
let bedChordTimer: ReturnType<typeof setInterval> | null = null;
let bedChordStep = 0;
let activeBedCtx: AudioContext | null = null;

export function isLoFiRadioBedEnabled(): boolean {
  return lofiEnabled;
}

export function setLoFiRadioBedEnabled(enabled: boolean): void {
  lofiEnabled = enabled;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LOFI_BED_STORAGE_KEY, enabled ? 'true' : 'false');
      window.dispatchEvent(
        new CustomEvent(LOFI_BED_CHANGED_EVENT, { detail: { enabled } })
      );
    } catch {}
  }
  if (!enabled) {
    stopLoFiRadioBed();
  }
}

export function isLoFiRadioBedPlaying(): boolean {
  return isBedRunning;
}

function createWarmVinylNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 2.5);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    // 極輕柔黑膠空氣感暖噪，完全不刺耳
    data[i] = (b0 + b1 + b2) * 0.16;
  }
  return buffer;
}

function triggerWarmLoFiChord(ctx: AudioContext, dest: AudioNode): void {
  if (!isBedRunning || ctx.state !== 'running') return;
  const chord = LOFI_CHORD_PROGRESSION[bedChordStep % LOFI_CHORD_PROGRESSION.length];
  bedChordStep = (bedChordStep + 1) % LOFI_CHORD_PROGRESSION.length;

  const now = ctx.currentTime;
  const chordDuration = 3.6;

  chord.forEach((freq, idx) => {
    try {
      // 主暖音（Sine）＋微失諧 Rhodes 泛音（Triangle），營造真實 Lo-Fi 電鋼琴質感
      const osc = ctx.createOscillator();
      const voiceGain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      // 些微類比漂移（±3 cents）避免死板電子音
      const detuneCents = (idx % 2 === 0 ? 1 : -1) * (2 + idx * 0.7);
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(detuneCents, now);

      const perVoiceAmp = (idx === 0 ? 0.24 : 0.14) / Math.sqrt(chord.length);
      const stagger = idx * 0.032;
      const startAt = now + stagger;

      voiceGain.gain.setValueAtTime(0.0001, startAt);
      voiceGain.gain.linearRampToValueAtTime(perVoiceAmp, startAt + 0.42);
      voiceGain.gain.exponentialRampToValueAtTime(perVoiceAmp * 0.55, startAt + 1.8);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, startAt + chordDuration);

      osc.connect(voiceGain);
      voiceGain.connect(dest);

      osc.start(startAt);
      osc.stop(startAt + chordDuration + 0.05);
    } catch {}
  });
}

function applyBedGainTarget(ratio: number, rampSec: number): void {
  if (!bedMasterGain || !activeBedCtx || activeBedCtx.state === 'closed') return;
  try {
    const now = activeBedCtx.currentTime;
    const target = Math.max(0.0001, BASE_LOFI_GAIN * ratio);
    bedMasterGain.gain.cancelScheduledValues(now);
    bedMasterGain.gain.setValueAtTime(Math.max(0.0001, bedMasterGain.gain.value), now);
    bedMasterGain.gain.linearRampToValueAtTime(target, now + Math.max(0.04, rampSec));
  } catch {}
}

/**
 * 啟動純前端溫暖 Lo-Fi 電台氛圍底音（預設開啟，完全離線）
 */
export function startLoFiRadioBed(): void {
  if (!lofiEnabled) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'closed') return;

  if (isBedRunning && activeBedCtx === ctx && bedMasterGain) {
    // 確保處於平滑浮起狀態
    applyBedGainTarget(isCurrentlyDuckedForSpeech ? DUCK_SPEAKING_RATIO : DUCK_PAUSE_RATIO, 0.28);
    return;
  }

  stopLoFiRadioBed();

  try {
    activeBedCtx = ctx;
    isBedRunning = true;

    bedWarmFilter = ctx.createBiquadFilter();
    bedWarmFilter.type = 'lowpass';
    bedWarmFilter.frequency.setValueAtTime(920, ctx.currentTime);
    bedWarmFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    bedMasterGain = ctx.createGain();
    const initialRatio = isCurrentlyDuckedForSpeech ? DUCK_SPEAKING_RATIO : DUCK_PAUSE_RATIO;
    bedMasterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    bedMasterGain.gain.linearRampToValueAtTime(
      BASE_LOFI_GAIN * initialRatio,
      ctx.currentTime + 0.45
    );

    bedWarmFilter.connect(bedMasterGain);
    // Lo-Fi 底音獨立直連輸出，不經過 2.0x 人聲高倍增幅，確保永遠柔和不搶戲
    bedMasterGain.connect(ctx.destination);

    // 極輕柔類比暖氣流黑膠底噪
    const vinylBuf = createWarmVinylNoiseBuffer(ctx);
    bedVinylSource = ctx.createBufferSource();
    bedVinylSource.buffer = vinylBuf;
    bedVinylSource.loop = true;

    const vinylFilter = ctx.createBiquadFilter();
    vinylFilter.type = 'bandpass';
    vinylFilter.frequency.setValueAtTime(420, ctx.currentTime);
    vinylFilter.Q.setValueAtTime(0.8, ctx.currentTime);

    bedVinylGain = ctx.createGain();
    bedVinylGain.gain.setValueAtTime(0.045, ctx.currentTime);

    bedVinylSource.connect(vinylFilter);
    vinylFilter.connect(bedVinylGain);
    bedVinylGain.connect(bedWarmFilter);
    bedVinylSource.start();

    // 立即彈奏第一組和弦，之後每 3.2 秒自然流轉下一個和弦
    triggerWarmLoFiChord(ctx, bedWarmFilter);
    bedChordTimer = setInterval(() => {
      if (!isBedRunning || !activeBedCtx || !bedWarmFilter) return;
      if (activeBedCtx.state === 'running') {
        triggerWarmLoFiChord(activeBedCtx, bedWarmFilter);
      }
    }, 3200);
  } catch {
    stopLoFiRadioBed();
  }
}

/**
 * 停止 Lo-Fi 電台氛圍底音並平滑淡出釋放資源
 */
export function stopLoFiRadioBed(): void {
  isBedRunning = false;
  if (bedChordTimer) {
    clearInterval(bedChordTimer);
    bedChordTimer = null;
  }

  const vinyl = bedVinylSource;
  const master = bedMasterGain;
  const filter = bedWarmFilter;
  const vGain = bedVinylGain;
  const ctx = activeBedCtx;

  bedVinylSource = null;
  bedMasterGain = null;
  bedWarmFilter = null;
  bedVinylGain = null;
  activeBedCtx = null;

  if (master && ctx && ctx.state !== 'closed') {
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.16);
      setTimeout(() => {
        try {
          vinyl?.stop();
          vinyl?.disconnect();
          vGain?.disconnect();
          filter?.disconnect();
          master.disconnect();
        } catch {}
      }, 190);
      return;
    } catch {}
  }

  try {
    vinyl?.stop();
    vinyl?.disconnect();
    vGain?.disconnect();
    filter?.disconnect();
    master?.disconnect();
  } catch {}
}

/**
 * 自動閃避控制 (Automatic Audio Ducking)
 * - isSpeaking = true：語音開口朗讀時平滑壓低至 20%
 * - isSpeaking = false：進入跟讀停頓或轉場時微微浮起至 50%
 */
export function setLoFiRadioDucking(isSpeaking: boolean): void {
  isCurrentlyDuckedForSpeech = isSpeaking;
  if (!isBedRunning || !bedMasterGain) return;
  if (isSpeaking) {
    applyBedGainTarget(DUCK_SPEAKING_RATIO, 0.16);
  } else {
    applyBedGainTarget(DUCK_PAUSE_RATIO, 0.36);
  }
}

/**
 * 0.4 秒極柔和電台三音過場音效（故事開播與每一幕切換間使用，取代生硬停頓）
 */
export function playRadioSceneTransitionCue(): void {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'closed') return;

  try {
    const now = ctx.currentTime;
    const dest = getCarAudioOutputNode(ctx);
    // 溫暖電台三音（E5 -> G5 -> B5，總長約 0.40s）
    const notes = [659.25, 783.99, 987.77];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.21);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.22);
    });
  } catch {}
}

/**
 * 電台開播 Jingle（約 0.55 秒溫暖四音 FM 廣播提示和弦，用於電台綜合模式與新故事開場）
 */
export function playRadioOpeningJingle(): void {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'closed') return;

  try {
    const now = ctx.currentTime;
    const dest = getCarAudioOutputNode(ctx);
    // C5 -> E5 -> G5 -> C6 柔和廣播開播音
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 0.5, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.082, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.30);

      osc.connect(gain);
      harmonic.connect(gain);
      gain.connect(dest);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + 0.32);
      harmonic.stop(start + 0.32);
    });
  } catch {}
}
