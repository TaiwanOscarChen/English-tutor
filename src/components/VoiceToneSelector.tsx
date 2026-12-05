import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Users,
  Volume2,
  SlidersHorizontal,
  Activity,
  Wind,
  Gauge
} from 'lucide-react';
import {
  VOICE_TONE_OPTIONS,
  VoiceTonePreset,
  FAB_AMBIENCE_SIMULATION_CONFIG,
  SPEECH_AGC_MIX_PROFILES,
  useVoiceTone,
  useContextualEmotion,
  useFabAmbienceSimulation,
  useSpeechAgc,
  getFabAmbienceProfile,
  analyzeSpeechContextEmotion,
  LiveSpeechEmotionEvent,
  ContextualEmotionAnalysis,
  speakEnglish,
  cancelSpeech,
  unlockAudioContext
} from '../utils/speech';
import { playClickSound } from '../utils/audioEffects';

interface VoiceToneSelectorProps {
  variant?: 'compact' | 'detailed';
  speechSpeed?: number;
  previewText?: string;
  showPreviewButton?: boolean;
  onToneChange?: (tone: VoiceTonePreset) => void;
  className?: string;
}

const TONE_VISUALS: Record<
  VoiceTonePreset,
  {
    Icon: React.ComponentType<{ className?: string }>;
    compactActive: string;
    cardActive: string;
    iconIdle: string;
    scenarioTag: string;
  }
> = {
  calm: {
    Icon: ShieldCheck,
    compactActive: 'bg-cyan-400 text-slate-950 font-black shadow-sm shadow-cyan-500/20',
    cardActive: 'bg-cyan-400/15 border-cyan-400 text-cyan-100 shadow-md shadow-cyan-500/10',
    iconIdle: 'text-cyan-400',
    scenarioTag: '標準'
  },
  urgent: {
    Icon: AlertTriangle,
    compactActive: 'bg-rose-400 text-slate-950 font-black shadow-sm shadow-rose-500/20',
    cardActive: 'bg-rose-500/15 border-rose-400 text-rose-100 shadow-md shadow-rose-500/10',
    iconIdle: 'text-rose-400',
    scenarioTag: '警報'
  },
  friendly: {
    Icon: Users,
    compactActive: 'bg-emerald-400 text-slate-950 font-black shadow-sm shadow-emerald-500/20',
    cardActive: 'bg-emerald-500/15 border-emerald-400 text-emerald-100 shadow-md shadow-emerald-500/10',
    iconIdle: 'text-emerald-400',
    scenarioTag: '交接'
  }
};

const EMOTION_AUDITION_SAMPLES = [
  {
    id: 'normal',
    label: '日常標準',
    badge: '平穩',
    styleClass: 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-cyan-200',
    text: 'Check the chamber pressure and log the baseline value.'
  },
  {
    id: 'caution',
    label: '異常警戒',
    badge: '緊繃',
    styleClass: 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-400/50 text-amber-200',
    text: 'Warning: pressure drift detected on chamber two. Please check the valve.'
  },
  {
    id: 'critical',
    label: '故障碼警報',
    badge: '微焦慮急促',
    styleClass: 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-400/60 text-rose-200',
    text: 'Alert! Fault code E-402 on chamber two! Vacuum leak detected, lock the valve and check the interlock immediately!'
  }
] as const;

export const VoiceToneSelector: React.FC<VoiceToneSelectorProps> = ({
  variant = 'compact',
  speechSpeed = 0.85,
  previewText,
  showPreviewButton = true,
  onToneChange,
  className = ''
}) => {
  const [tone, setTone] = useVoiceTone();
  const [contextualEmotionEnabled, setContextualEmotionEnabled] = useContextualEmotion();
  const [fabAmbienceEnabled, setFabAmbienceEnabled] = useFabAmbienceSimulation();
  const [speechAgcEnabled, setSpeechAgcEnabled] = useSpeechAgc();
  const [liveEmotion, setLiveEmotion] = useState<ContextualEmotionAnalysis | null>(null);

  const activeOption =
    VOICE_TONE_OPTIONS.find((opt) => opt.id === tone) || VOICE_TONE_OPTIONS[0];
  const activeAmbienceProfile = getFabAmbienceProfile(tone);
  const activeAgcProfile = SPEECH_AGC_MIX_PROFILES[tone] || SPEECH_AGC_MIX_PROFILES.calm;
  const isAirflowOverlayActiveForTone = fabAmbienceEnabled && activeAmbienceProfile.airflowEnabled;

  // 即時分析當前句子是否包含晶圓廠故障碼／警報語境
  const previewAnalysis = useMemo(() => {
    if (!contextualEmotionEnabled || !previewText?.trim()) return null;
    const result = analyzeSpeechContextEmotion(previewText);
    return result.level !== 'neutral' ? result : null;
  }, [contextualEmotionEnabled, previewText]);

  // 監聽語音引擎即時播放的情緒事件（例如按下試聽或駕車模式播到故障碼句子）
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let clearTimer: number | null = null;
    const onEmotionActive = (evt: Event) => {
      const detail = (evt as CustomEvent<LiveSpeechEmotionEvent>).detail;
      if (!detail?.analysis) return;
      if (clearTimer !== null) {
        window.clearTimeout(clearTimer);
        clearTimer = null;
      }
      if (detail.analysis.level !== 'neutral') {
        setLiveEmotion(detail.analysis);
        clearTimer = window.setTimeout(() => {
          setLiveEmotion(null);
          clearTimer = null;
        }, 5500);
      } else {
        setLiveEmotion(null);
      }
    };
    window.addEventListener('fse-speech-emotion-active', onEmotionActive);
    return () => {
      window.removeEventListener('fse-speech-emotion-active', onEmotionActive);
      if (clearTimer !== null) {
        window.clearTimeout(clearTimer);
      }
    };
  }, []);

  const displayedEmotion = contextualEmotionEnabled ? (liveEmotion || previewAnalysis) : null;

  const handleSelectTone = (nextTone: VoiceTonePreset, autoPreview: boolean = false) => {
    playClickSound();
    setTone(nextTone);
    onToneChange?.(nextTone);
    if (autoPreview) {
      unlockAudioContext();
      cancelSpeech();
      const targetOpt =
        VOICE_TONE_OPTIONS.find((opt) => opt.id === nextTone) || VOICE_TONE_OPTIONS[0];
      speakEnglish(previewText?.trim() || targetOpt.sampleEn, speechSpeed);
    }
  };

  const handleToggleContextualEmotion = () => {
    playClickSound();
    const next = !contextualEmotionEnabled;
    setContextualEmotionEnabled(next);
    if (!next) {
      setLiveEmotion(null);
    }
  };

  const handleAuditionCurrent = () => {
    playClickSound();
    unlockAudioContext();
    cancelSpeech();
    speakEnglish(previewText?.trim() || activeOption.sampleEn, speechSpeed);
  };

  const handleToggleFabAmbience = () => {
    playClickSound();
    setFabAmbienceEnabled(!fabAmbienceEnabled);
  };

  const handleToggleSpeechAgc = () => {
    playClickSound();
    setSpeechAgcEnabled(!speechAgcEnabled);
  };

  const handleAuditionAgcAlarmMix = () => {
    playClickSound();
    unlockAudioContext();
    cancelSpeech();
    if (!fabAmbienceEnabled) {
      setFabAmbienceEnabled(true);
    }
    if (!speechAgcEnabled) {
      setSpeechAgcEnabled(true);
    }
    if (!contextualEmotionEnabled) {
      setContextualEmotionEnabled(true);
    }
    setTone('urgent');
    onToneChange?.('urgent');
    speakEnglish(
      'Alert! Fault code E-402 on chamber two! Lock the valve and check the interlock immediately!',
      speechSpeed
    );
  };

  const handleAuditionFabScenario = (targetTone: VoiceTonePreset) => {
    playClickSound();
    unlockAudioContext();
    cancelSpeech();
    if (!fabAmbienceEnabled) {
      setFabAmbienceEnabled(true);
    }
    setTone(targetTone);
    onToneChange?.(targetTone);
    const targetOpt =
      VOICE_TONE_OPTIONS.find((opt) => opt.id === targetTone) || VOICE_TONE_OPTIONS[0];
    speakEnglish(previewText?.trim() || targetOpt.sampleEn, speechSpeed);
  };

  const handleAuditionSample = (sampleText: string) => {
    playClickSound();
    unlockAudioContext();
    cancelSpeech();
    if (!contextualEmotionEnabled) {
      setContextualEmotionEnabled(true);
    }
    speakEnglish(sampleText, speechSpeed);
  };

  if (variant === 'detailed') {
    return (
      <div
        id="voice-tone-adjuster-detailed"
        className={`p-3.5 bg-slate-950/70 rounded-2xl border border-slate-800/90 space-y-3 ${className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>語氣調整器 · AI 發音情境風格</span>
          </div>
          {showPreviewButton && (
            <button
              type="button"
              onClick={handleAuditionCurrent}
              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>試聽「{activeOption.shortLabel}」語氣</span>
            </button>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="AI 語音語氣調整器"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
        >
          {VOICE_TONE_OPTIONS.map((opt) => {
            const isSelected = tone === opt.id;
            const visual = TONE_VISUALS[opt.id];
            const Icon = visual.Icon;
            const ambienceProfile = FAB_AMBIENCE_SIMULATION_CONFIG[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectTone(opt.id, true)}
                className={`p-3 rounded-xl text-left border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isSelected
                    ? visual.cardActive
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:bg-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <span className="flex items-center gap-1.5 text-xs font-black whitespace-nowrap">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? '' : visual.iconIdle}`} />
                    <span>{opt.label}</span>
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300/90">
                  {opt.description}
                </p>
                <div className="mt-2 pt-1.5 border-t border-slate-800/70 flex items-center justify-between gap-1.5 text-[10px] font-mono text-slate-400">
                  <span className="flex items-center gap-1 truncate">
                    <Wind className={`w-3 h-3 shrink-0 ${ambienceProfile.airflowEnabled && fabAmbienceEnabled ? visual.iconIdle : 'text-slate-600'}`} />
                    <span className="truncate">
                      {fabAmbienceEnabled ? ambienceProfile.pressureLabelZh : '模擬已關閉 · 純淨人聲'}
                    </span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* 晶圓廠環境音效模擬（無塵室氣流＋情境壓力節奏）控制面板 */}
        <div
          className={`p-3 rounded-xl border transition-colors space-y-2.5 ${
            isAirflowOverlayActiveForTone
              ? tone === 'urgent'
                ? 'bg-rose-950/30 border-rose-400/45'
                : 'bg-emerald-950/30 border-emerald-400/45'
              : fabAmbienceEnabled
              ? 'bg-slate-900/90 border-cyan-400/30'
              : 'bg-slate-900/60 border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Wind
                className={`w-4 h-4 shrink-0 ${
                  !fabAmbienceEnabled
                    ? 'text-slate-500'
                    : tone === 'urgent'
                    ? 'text-rose-400'
                    : tone === 'friendly'
                    ? 'text-emerald-400'
                    : 'text-cyan-400'
                }`}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-black text-slate-100">
                    晶圓廠環境音效模擬（無塵室氣流＋壓力節奏）
                  </span>
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                      !fabAmbienceEnabled
                        ? 'bg-slate-800 text-slate-400 border-slate-700'
                        : tone === 'urgent'
                        ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
                        : tone === 'friendly'
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                        : 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40'
                    }`}
                  >
                    {fabAmbienceEnabled ? activeAmbienceProfile.pressureLabelZh : '已停用'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  切換至「急促維修」或「友善交接」時，於發音瞬間動態疊加微弱背景無塵室層流氣流聲，並自動壓縮或放寬 AI 語音節奏與句間停頓以匹配壓力等級。
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={fabAmbienceEnabled}
              onClick={handleToggleFabAmbience}
              className={`min-h-[30px] px-3 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                fabAmbienceEnabled
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-sm'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {fabAmbienceEnabled ? '氣流模擬：開' : '氣流模擬：關'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-mono text-slate-400 mr-1">環境氣流試聽：</span>
            <button
              type="button"
              onClick={() => handleAuditionFabScenario('urgent')}
              className="min-h-[28px] px-2.5 py-1 rounded-lg border border-rose-400/50 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Wind className="w-3 h-3 shrink-0" />
              <span>急促維修 · 高壓 FFU 氣流</span>
            </button>
            <button
              type="button"
              onClick={() => handleAuditionFabScenario('friendly')}
              className="min-h-[28px] px-2.5 py-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Wind className="w-3 h-3 shrink-0" />
              <span>友善交接 · 舒緩走道氣流</span>
            </button>
          </div>
        </div>

        {/* 語音輸出自動增益（AGC）與氣流混音平衡控制面板 */}
        <div
          className={`p-3 rounded-xl border transition-colors space-y-2.5 ${
            speechAgcEnabled
              ? tone === 'urgent'
                ? 'bg-rose-950/25 border-rose-400/45'
                : 'bg-slate-900/90 border-indigo-400/35'
              : 'bg-slate-900/60 border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Gauge
                className={`w-4 h-4 shrink-0 ${
                  !speechAgcEnabled
                    ? 'text-slate-500'
                    : tone === 'urgent'
                    ? 'text-rose-400'
                    : tone === 'friendly'
                    ? 'text-emerald-400'
                    : 'text-indigo-400'
                }`}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-black text-slate-100">
                    語音自動增益（AGC）與氣流混音平衡
                  </span>
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                      !speechAgcEnabled
                        ? 'bg-slate-800 text-slate-400 border-slate-700'
                        : tone === 'urgent'
                        ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
                        : tone === 'friendly'
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                        : 'bg-indigo-500/15 text-indigo-200 border-indigo-400/40'
                    }`}
                  >
                    {speechAgcEnabled ? activeAgcProfile.labelZh : '已停用'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  {activeAgcProfile.strategySummaryZh}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={speechAgcEnabled}
              onClick={handleToggleSpeechAgc}
              className={`min-h-[30px] px-3 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                speechAgcEnabled
                  ? 'bg-indigo-400 text-slate-950 border-indigo-300 shadow-sm'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {speechAgcEnabled ? 'AGC 平衡：開' : 'AGC 平衡：關'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-mono text-slate-400 mr-1">防遮蔽混音試聽：</span>
            <button
              type="button"
              onClick={handleAuditionAgcAlarmMix}
              className="min-h-[28px] px-2.5 py-1 rounded-lg border border-indigo-400/50 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-3 h-3 shrink-0" />
              <span>警報人聲穿透高壓氣流測試</span>
            </button>
          </div>
        </div>

        {/* 上下文情緒感知控制面板 */}
        <div
          className={`p-3 rounded-xl border transition-colors space-y-2.5 ${
            contextualEmotionEnabled
              ? displayedEmotion?.level === 'critical_alarm'
                ? 'bg-rose-950/35 border-rose-500/50'
                : 'bg-slate-900/90 border-amber-400/35'
              : 'bg-slate-900/60 border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Activity
                className={`w-4 h-4 shrink-0 ${
                  contextualEmotionEnabled
                    ? displayedEmotion?.level === 'critical_alarm'
                      ? 'text-rose-400'
                      : 'text-amber-400'
                    : 'text-slate-500'
                }`}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-black text-slate-100">
                    上下文情緒感知（晶圓廠故障碼／警報自動變調）
                  </span>
                  {displayedEmotion && (
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                        displayedEmotion.level === 'critical_alarm'
                          ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
                          : 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                      }`}
                    >
                      {displayedEmotion.labelZh}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  讀到故障碼（如 E-402）、跳警、洩漏或安全連鎖時，自動收緊聲帶張力、微升音高與 3.15kHz 臨場急迫度並加入微焦慮呼吸感，而非單純加快語速。
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={contextualEmotionEnabled}
              onClick={handleToggleContextualEmotion}
              className={`min-h-[30px] px-3 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                contextualEmotionEnabled
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {contextualEmotionEnabled ? '自動感知：開' : '自動感知：關'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-mono text-slate-400 mr-1">情境對比試聽：</span>
            {EMOTION_AUDITION_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleAuditionSample(sample.text)}
                className={`min-h-[28px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${sample.styleClass}`}
              >
                <Volume2 className="w-3 h-3 shrink-0" />
                <span>{sample.label}</span>
                <span className="text-[10px] opacity-80 font-mono">· {sample.badge}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      id="voice-tone-adjuster-compact"
      role="group"
      aria-label="語氣調整器"
      className={`inline-flex flex-nowrap items-center gap-1 bg-slate-950/90 border border-slate-800 rounded-xl p-1 min-w-0 max-w-full ${className}`}
    >
      <span className="text-[11px] font-bold text-slate-400 pl-1.5 pr-0.5 flex items-center gap-1 whitespace-nowrap shrink-0">
        <SlidersHorizontal className="w-3 h-3 text-cyan-400 shrink-0" />
        <span className="hidden sm:inline">語氣</span>
      </span>

      <div className="flex items-center gap-0.5 sm:gap-1 min-w-0 flex-1 justify-center">
        {VOICE_TONE_OPTIONS.map((opt) => {
          const isSelected = tone === opt.id;
          const visual = TONE_VISUALS[opt.id];
          const Icon = visual.Icon;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              title={`${opt.label}：${opt.description}`}
              onClick={() => handleSelectTone(opt.id, false)}
              className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isSelected
                  ? visual.compactActive
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className={`w-3 h-3 shrink-0 ${isSelected ? 'text-slate-950' : visual.iconIdle}`} />
              <span>{opt.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* 上下文情緒感知即時開關與警報偵測指示 */}
      <button
        type="button"
        aria-pressed={contextualEmotionEnabled}
        onClick={handleToggleContextualEmotion}
        title={
          contextualEmotionEnabled
            ? displayedEmotion
              ? `上下文情緒感知已觸發：${displayedEmotion.labelZh}（自動收緊聲帶張力與呼吸急迫感，點擊可關閉）`
              : '上下文情緒感知：開啟（遇晶圓廠故障碼或警報情境自動加入微焦慮與急促張力）'
            : '上下文情緒感知：關閉（點擊啟用故障碼與警報自動語氣感知）'
        }
        className={`min-h-[30px] px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          !contextualEmotionEnabled
            ? 'bg-slate-900/70 border-slate-800 text-slate-500 hover:text-slate-300'
            : displayedEmotion?.level === 'critical_alarm'
            ? 'bg-rose-500/20 border-rose-400/70 text-rose-200'
            : displayedEmotion?.level === 'caution_alert'
            ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
            : 'bg-slate-900 border-amber-400/35 text-amber-300 hover:bg-slate-800'
        }`}
      >
        <Activity className="w-3 h-3 shrink-0" />
        <span className="hidden md:inline">
          {!contextualEmotionEnabled
            ? '情緒關'
            : displayedEmotion
            ? displayedEmotion.shortTagZh
            : '情緒感知'}
        </span>
      </button>

      {/* 晶圓廠無塵室氣流模擬快速開關 */}
      <button
        type="button"
        aria-pressed={fabAmbienceEnabled}
        onClick={handleToggleFabAmbience}
        title={
          fabAmbienceEnabled
            ? isAirflowOverlayActiveForTone
              ? `晶圓廠無塵室氣流模擬運行中：${activeAmbienceProfile.pressureLabelZh}${speechAgcEnabled ? '（AGC 自動混音保護人聲中）' : ''}（點擊可關閉）`
              : `晶圓廠無塵室氣流模擬：待機${speechAgcEnabled ? '（含 AGC 語音自動增益平衡）' : ''}（切換至「急促維修」或「友善交接」自動啟動）`
            : '晶圓廠無塵室氣流模擬：關閉（點擊開啟急促維修／友善交接無塵室氣流與壓力節奏）'
        }
        className={`min-h-[30px] px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
          !fabAmbienceEnabled
            ? 'bg-slate-900/70 border-slate-800 text-slate-500 hover:text-slate-300'
            : tone === 'urgent'
            ? 'bg-rose-500/20 border-rose-400/65 text-rose-200'
            : tone === 'friendly'
            ? 'bg-emerald-500/20 border-emerald-400/65 text-emerald-200'
            : 'bg-slate-900 border-cyan-400/30 text-cyan-300 hover:bg-slate-800'
        }`}
      >
        <Wind className="w-3 h-3 shrink-0" />
        <span className="hidden xl:inline">
          {!fabAmbienceEnabled ? '氣流關' : isAirflowOverlayActiveForTone ? activeAmbienceProfile.shortBadgeZh : '氣流'}
        </span>
      </button>

      {showPreviewButton && (
        <button
          type="button"
          onClick={handleAuditionCurrent}
          aria-label={`試聽「${activeOption.label}」發音風格`}
          title={`立即試聽「${activeOption.label}」發音風格`}
          className="min-h-[30px] px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/90 text-cyan-300 hover:text-cyan-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">試聽</span>
        </button>
      )}
    </div>
  );
};

