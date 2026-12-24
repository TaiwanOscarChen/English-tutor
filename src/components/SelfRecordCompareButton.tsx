import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, RotateCcw, Square, Volume2 } from 'lucide-react';
import { cancelSpeech, speakEnglish } from '../utils/speech';
import { speechEngine } from '../utils/speechEngine';
import { ensureSharedAudioContextRunning, playClickSound } from '../utils/audioEffects';
import { attachSelfRecordingToCarBooster } from '../utils/carAudioBooster';

const MAX_RECORD_MS = 3000;

function isMediaRecorderSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return Boolean(
    navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof window.MediaRecorder !== 'undefined'
  );
}

function pickSupportedMimeType(): string | undefined {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    try {
      if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // ignore unsupported check
    }
  }
  return undefined;
}

interface SelfRecordCompareButtonProps {
  english: string;
  compact?: boolean;
  className?: string;
}

/**
 * 3 秒自錄回放對比元件（$0 純前端 MediaRecorder API）
 * - 按住錄音（最多 3 秒自動停止），放開後自動連播「標準發音 → 剛才自己的聲音」
 * - 僅暫存本機記憶體 ObjectURL，不傳雲端、切換句子或離頁立即釋放清除
 * - 裝置或權限不支援時安靜隱藏，絕不報錯
 */
export const SelfRecordCompareButton: React.FC<SelfRecordCompareButtonProps> = ({
  english,
  compact = false,
  className = '',
}) => {
  const [isAvailable, setIsAvailable] = useState<boolean>(() => isMediaRecorderSupported());
  const [phase, setPhase] = useState<'idle' | 'recording' | 'playing_ref' | 'playing_user'>('idle');
  const [recordElapsedMs, setRecordElapsedMs] = useState<number>(0);
  const [hasRecording, setHasRecording] = useState<boolean>(false);

  const blobUrlRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const tickIntervalRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const runTokenRef = useRef<number>(0);
  const isPointerDownRef = useRef<boolean>(false);

  const stopMicTracks = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
  }, []);

  const clearRecordTimers = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearTimeout(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (tickIntervalRef.current !== null) {
      window.clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }
  }, []);

  const stopAudioPlayback = useCallback(() => {
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
  }, []);

  const revokeRecordingMemory = useCallback(() => {
    if (blobUrlRef.current) {
      try {
        URL.revokeObjectURL(blobUrlRef.current);
      } catch {
        // ignore
      }
      blobUrlRef.current = null;
    }
    setHasRecording(false);
  }, []);

  const fullResetAndClear = useCallback(() => {
    runTokenRef.current += 1;
    isPointerDownRef.current = false;
    clearRecordTimers();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    stopMicTracks();
    stopAudioPlayback();
    revokeRecordingMemory();
    setPhase('idle');
    setRecordElapsedMs(0);
  }, [clearRecordTimers, stopMicTracks, stopAudioPlayback, revokeRecordingMemory]);

  // 切換句子或離開頁面立即清除暫存錄音（切頁即清）
  useEffect(() => {
    fullResetAndClear();
  }, [english, fullResetAndClear]);

  useEffect(() => {
    return () => {
      fullResetAndClear();
    };
  }, [fullResetAndClear]);

  const playCompareSequence = useCallback(
    (url: string) => {
      const cleaned = String(english || '').trim();
      if (!cleaned || !url) return;
      const token = ++runTokenRef.current;
      stopAudioPlayback();
      cancelSpeech();
      setPhase('playing_ref');

      const rate = speechEngine.getSpeechRate();
      let refSettled = false;

      const proceedToUserAudio = () => {
        if (refSettled || runTokenRef.current !== token) return;
        refSettled = true;
        window.setTimeout(async () => {
          if (runTokenRef.current !== token) return;
          setPhase('playing_user');
          try {
            const audio = new Audio(url);
            audio.volume = 1.0;
            audioElRef.current = audio;
            // 同步套用 120Hz 高通濾波（去除車內低頻轟鳴）+ GainNode (1.6x-1.8x) + 防爆音壓縮限幅
            try {
              const ctx = await ensureSharedAudioContextRunning(260);
              if (ctx) {
                attachSelfRecordingToCarBooster(audio, ctx);
              }
            } catch {
              // 若 Web Audio 暫時無法掛載，仍維持原生最大音量 1.0 正常回放
            }
            const finish = () => {
              if (runTokenRef.current === token) {
                setPhase('idle');
              }
            };
            audio.onended = finish;
            audio.onerror = finish;
            const playPromise = audio.play();
            if (playPromise && typeof playPromise.catch === 'function') {
              playPromise.catch(finish);
            }
          } catch {
            if (runTokenRef.current === token) {
              setPhase('idle');
            }
          }
        }, 320);
      };

      // 安全逾時保底，避免部分瀏覽器未觸發 onend
      const fallbackMs = Math.max(2600, Math.min(9000, cleaned.length * 140));
      window.setTimeout(proceedToUserAudio, fallbackMs);

      speakEnglish(cleaned, rate, proceedToUserAudio);
    },
    [english, stopAudioPlayback]
  );

  const stopRecordingNow = useCallback(() => {
    isPointerDownRef.current = false;
    clearRecordTimers();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopMicTracks();
        setPhase('idle');
      }
    }
  }, [clearRecordTimers, stopMicTracks]);

  const startRecording = useCallback(async () => {
    if (!isAvailable || !english.trim()) return;
    if (phase === 'recording') {
      stopRecordingNow();
      return;
    }

    const token = ++runTokenRef.current;
    isPointerDownRef.current = true;
    cancelSpeech();
    stopAudioPlayback();
    clearRecordTimers();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (runTokenRef.current !== token || !isPointerDownRef.current) {
        stream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        return;
      }

      mediaStreamRef.current = stream;
      chunksRef.current = [];
      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        clearRecordTimers();
        stopMicTracks();
        mediaRecorderRef.current = null;
        if (runTokenRef.current !== token) return;

        const recordedChunks = chunksRef.current;
        chunksRef.current = [];
        if (recordedChunks.length === 0) {
          setPhase('idle');
          return;
        }

        const blob = new Blob(recordedChunks, {
          type: mimeType || recordedChunks[0]?.type || 'audio/webm',
        });
        if (blob.size < 120) {
          setPhase('idle');
          return;
        }

        revokeRecordingMemory();
        const url = URL.createObjectURL(blob);
        blobUrlRef.current = url;
        setHasRecording(true);
        setRecordElapsedMs(0);
        playCompareSequence(url);
      };

      recorder.onerror = () => {
        clearRecordTimers();
        stopMicTracks();
        setPhase('idle');
      };

      const startedAt = Date.now();
      setPhase('recording');
      setRecordElapsedMs(0);
      recorder.start();

      tickIntervalRef.current = window.setInterval(() => {
        setRecordElapsedMs(Math.min(MAX_RECORD_MS, Date.now() - startedAt));
      }, 100);

      recordTimerRef.current = window.setTimeout(() => {
        stopRecordingNow();
      }, MAX_RECORD_MS);
    } catch {
      // 麥克風權限被拒或裝置無麥克風：安靜隱藏，絕不跳錯
      stopMicTracks();
      setPhase('idle');
      setIsAvailable(false);
    }
  }, [
    isAvailable,
    english,
    phase,
    stopRecordingNow,
    stopAudioPlayback,
    clearRecordTimers,
    stopMicTracks,
    revokeRecordingMemory,
    playCompareSequence,
  ]);

  if (!isAvailable || !english.trim()) return null;

  const remainingSec = Math.max(0, (MAX_RECORD_MS - recordElapsedMs) / 1000).toFixed(1);

  return (
    <div className={`inline-flex items-center gap-1.5 flex-wrap ${className}`}>
      <button
        type="button"
        data-testid="self-record-compare-btn"
        onPointerDown={(e) => {
          e.preventDefault();
          void startRecording();
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          if (phase === 'recording') {
            stopRecordingNow();
          } else {
            isPointerDownRef.current = false;
          }
        }}
        onPointerLeave={() => {
          if (phase === 'recording') {
            stopRecordingNow();
          }
        }}
        onPointerCancel={() => {
          if (phase === 'recording') {
            stopRecordingNow();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (phase === 'recording') {
              stopRecordingNow();
            } else {
              void startRecording();
            }
          }
        }}
        className={`inline-flex items-center gap-1.5 rounded-xl font-black border select-none transition-colors cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-[11px] min-h-[34px]' : 'px-3 py-1.5 text-xs min-h-[38px]'
        } ${
          phase === 'recording'
            ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
            : phase === 'playing_ref'
            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
            : phase === 'playing_user'
            ? 'bg-emerald-400 text-slate-950 border-emerald-300'
            : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
        }`}
        title="按住錄音 3 秒，放開自動連播「標準發音 → 剛才自己的聲音」（純本機記憶體、切頁即清）"
      >
        {phase === 'recording' ? (
          <>
            <Square className="w-3.5 h-3.5 fill-current shrink-0" />
            <span className="tabular-nums">錄音中 {remainingSec}s（放開對比）</span>
          </>
        ) : phase === 'playing_ref' ? (
          <>
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>標準發音中…</span>
          </>
        ) : phase === 'playing_user' ? (
          <>
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>播放你的聲音…</span>
          </>
        ) : (
          <>
            <Mic className="w-3.5 h-3.5 shrink-0" />
            <span>按住 3 秒自錄對比</span>
          </>
        )}
      </button>

      {hasRecording && phase === 'idle' && (
        <button
          type="button"
          onClick={() => {
            playClickSound();
            if (blobUrlRef.current) {
              playCompareSequence(blobUrlRef.current);
            }
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer min-h-[34px]"
          title="再聽一次「標準發音 → 剛才自己的聲音」"
        >
          <RotateCcw className="w-3 h-3 shrink-0" />
          <span>再比一次</span>
        </button>
      )}
    </div>
  );
};
