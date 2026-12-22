import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Volume2,
  CheckCircle2,
  RotateCcw,
  X,
  Play,
  Search,
  RefreshCw,
  AlertTriangle,
  Gauge,
} from 'lucide-react';
import {
  speakEnglish,
  speakChinese,
  getEnglishVoices,
  getTaiwanChineseVoices,
  getPreferredVoiceURI,
  setPreferredVoiceURI,
  getPreferredTaiwanVoiceURI,
  setPreferredTaiwanVoiceURI,
  resetSpeechEngine,
  findStandardEnglishVoice,
  findTaiwanChineseVoice,
  probeSystemVoicesAsync,
  stopAllSpeech,
} from '../utils/speech';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';

interface VoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  speechSpeed: number;
  setSpeechSpeed: (speed: number) => void;
}

const UNIFIED_SPEEDS = [
  { value: 0.65, label: '0.65x（超慢精聽）' },
  { value: 0.75, label: '0.75x（舒適駕車預設）' },
  { value: 0.9, label: '0.90x（自然語速）' },
] as const;

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  isOpen,
  onClose,
  speechSpeed,
  setSpeechSpeed,
}) => {
  const [englishVoices, setEnglishVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [twVoices, setTwVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedEnUri, setSelectedEnUri] = useState<string | null>(() => getPreferredVoiceURI());
  const [selectedTwUri, setSelectedTwUri] = useState<string | null>(() => getPreferredTaiwanVoiceURI());
  const [searchQuery, setSearchQuery] = useState('');
  const [isProbing, setIsProbing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refreshVoices = () => {
    setEnglishVoices(getEnglishVoices());
    setTwVoices(getTaiwanChineseVoices());
    setSelectedEnUri(getPreferredVoiceURI());
    setSelectedTwUri(getPreferredTaiwanVoiceURI());
  };

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    refreshVoices();
    setIsProbing(true);
    probeSystemVoicesAsync(1800)
      .then(() => {
        if (mounted) refreshVoices();
      })
      .finally(() => {
        if (mounted) setIsProbing(false);
      });

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      mounted = false;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  const activeEnVoice = useMemo(
    () => findStandardEnglishVoice(englishVoices),
    [englishVoices, selectedEnUri]
  );
  const activeTwVoice = useMemo(
    () => findTaiwanChineseVoice(twVoices),
    [twVoices, selectedTwUri]
  );

  const filteredEnVoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return englishVoices;
    return englishVoices.filter(
      (v) => v.name.toLowerCase().includes(q) || v.lang.toLowerCase().includes(q)
    );
  }, [englishVoices, searchQuery]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleApplySpeed = (nextSpeed: number) => {
    playClickSound();
    setSpeechSpeed(nextSpeed);
    try {
      const driveRaw = localStorage.getItem('fse_drive_prefs_v1');
      const parsed = driveRaw ? JSON.parse(driveRaw) : {};
      localStorage.setItem('fse_drive_prefs_v1', JSON.stringify({ ...parsed, speed: nextSpeed }));
      localStorage.setItem('fse_shadowing_speed_v1', String(nextSpeed));
      window.dispatchEvent(
        new CustomEvent('fse-global-speed-applied', { detail: { speed: nextSpeed } })
      );
    } catch {}
    speakEnglish('Check the fishing line. Ready to go.', nextSpeed);
  };

  const handleSelectEnVoice = (uri: string) => {
    playClickSound();
    setPreferredVoiceURI(uri);
    setSelectedEnUri(uri);
    setStatusMessage('已更新英文朗讀聲線並試聽。');
    speakEnglish('Good morning! Let us practice two sentences today.', speechSpeed);
  };

  const handleSelectTwVoice = (uri: string) => {
    playClickSound();
    setPreferredTaiwanVoiceURI(uri);
    setSelectedTwUri(uri);
    setStatusMessage('已更新中文旁白聲線並試聽。');
    speakChinese('您好，已切換為這組自然中文旁白聲線。', 0.98);
  };

  const handleResetEngine = () => {
    playClickSound();
    stopAllSpeech();
    resetSpeechEngine();
    refreshVoices();
    setStatusMessage('語音引擎已重置，並鎖定 Flat 0dB 標準原音（音調 1.0）。');
  };

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="免費自然語音設定"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-700 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[90dvh]"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-400/15 text-amber-300 border border-amber-400/35 shrink-0">
              <Volume2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-white truncate">免費自然語音設定</h3>
              <p className="text-xs text-slate-400 truncate">
                $0 原生語音 · Flat 0dB 原音 · 標準音調 1.0 · 無背景雜音
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="關閉語音設定"
            onClick={() => {
              playClickSound();
              onClose();
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Status Summary + Reset */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>已鎖定最清晰自然預設（Flat 0dB · 無環境雜音 · 音調 1.0）</span>
              </div>
              <div className="text-xs text-slate-400 font-mono truncate">
                英文：{activeEnVoice?.name || (isProbing ? '偵測中…' : '系統預設 en-US')} · 中文：
                {activeTwVoice?.name || '系統預設 zh-TW'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  speakEnglish('Check the fishing line. Everything looks great today.', speechSpeed);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>試聽人聲</span>
              </button>
              <button
                type="button"
                onClick={handleResetEngine}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置發音</span>
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="px-3 py-2 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs font-bold">
              {statusMessage}
            </div>
          )}

          {/* Unified Global Speed */}
          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-black text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-amber-400" />
                <span>全站統一朗讀語速</span>
              </span>
              <span className="font-mono text-amber-300 tabular-nums">{speechSpeed}x</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {UNIFIED_SPEEDS.map((opt) => {
                const active = Math.abs(speechSpeed - opt.value) < 0.04;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleApplySpeed(opt.value)}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* English Voices */}
          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-black text-slate-200">
                英文自然聲線（優先推薦 Google / Microsoft Natural / Samantha）
              </span>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {englishVoices.length} 組可用
              </span>
            </div>

            {englishVoices.length > 0 ? (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜尋英文聲線（如 Google, Aria, Jenny, Samantha）..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {filteredEnVoices.map((v) => {
                    const isSelected =
                      selectedEnUri === v.voiceURI ||
                      (!selectedEnUri && activeEnVoice?.voiceURI === v.voiceURI);
                    const isRecommended = /natural|google|jenny|aria|guy|samantha|alex/i.test(v.name);
                    return (
                      <button
                        key={v.voiceURI || v.name}
                        type="button"
                        onClick={() => handleSelectEnVoice(v.voiceURI)}
                        className={`w-full px-3 py-2 rounded-xl text-left text-xs border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-100 font-bold'
                            : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="truncate">{v.name}</span>
                          {isRecommended && (
                            <span className="text-[11px] text-emerald-300 font-bold shrink-0">
                              · 推薦
                            </span>
                          )}
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-cyan-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/40 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>目前使用系統預設美語 (en-US)，建議使用 Chrome 或 Edge 獲得最自然免費聲線。</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    probeSystemVoicesAsync(1500).then(refreshVoices);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black shrink-0 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>重掃</span>
                </button>
              </div>
            )}
          </div>

          {/* Taiwan Chinese Voices */}
          {twVoices.length > 0 && (
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-black text-slate-200">
                <span>台灣國語旁白聲線</span>
                <span className="font-mono text-slate-400 tabular-nums">{twVoices.length} 組可用</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {twVoices.map((v) => {
                  const isSelected =
                    selectedTwUri === v.voiceURI ||
                    (!selectedTwUri && activeTwVoice?.voiceURI === v.voiceURI);
                  return (
                    <button
                      key={v.voiceURI || v.name}
                      type="button"
                      onClick={() => handleSelectTwVoice(v.voiceURI)}
                      className={`px-3 py-2 rounded-xl text-left text-xs border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100 font-bold'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span className="truncate">{v.name}</span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              playSuccessChime();
              onClose();
            }}
            className="min-h-[38px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors"
          >
            完成設定
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined' || !document.body) return null;
  return createPortal(modalNode, document.body);
};
