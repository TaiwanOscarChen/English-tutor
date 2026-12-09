import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  X,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Zap,
  Sparkles,
  Type,
  LayoutPanelTop,
  Link2,
  Gauge,
  ChevronRight,
} from 'lucide-react';
import {
  StoredAnnotationLevel,
  getStoredAnnotationLevel,
  setStoredAnnotationLevel,
  ANNOTATION_LEVEL_CHANGED_EVENT,
  getStoredLinkingHints,
  setStoredLinkingHints,
  LINKING_HINTS_CHANGED_EVENT,
  isUiSoundEnabled,
  setUiSoundEnabled,
  UI_SOUND_CHANGED_EVENT,
  playSnap,
} from '../utils/uiSound';
import { VOICE_TONE_OPTIONS, useVoiceTone } from '../utils/speech';

interface PreferencesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  speechSpeed: number;
  onChangeSpeechSpeed: (speed: number) => void;
  onOpenVoiceSettings: () => void;
  viewportFitMode: boolean;
  onToggleViewportFitMode: () => void;
  studyTextScale: 'normal' | 'large';
  onToggleStudyTextScale: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
}

export const PreferencesDrawer: React.FC<PreferencesDrawerProps> = ({
  isOpen,
  onClose,
  speechSpeed,
  onChangeSpeechSpeed,
  onOpenVoiceSettings,
  viewportFitMode,
  onToggleViewportFitMode,
  studyTextScale,
  onToggleStudyTextScale,
  reducedMotion,
  onToggleReducedMotion,
}) => {
  const [annotationLevel, setAnnotationLevel] = useState<StoredAnnotationLevel>(() =>
    getStoredAnnotationLevel()
  );
  const [showLinking, setShowLinking] = useState<boolean>(() => getStoredLinkingHints());
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => isUiSoundEnabled());
  const [voiceTone, setVoiceTone] = useVoiceTone();

  useEffect(() => {
    if (!isOpen) return;
    setAnnotationLevel(getStoredAnnotationLevel());
    setShowLinking(getStoredLinkingHints());
    setSoundEnabledState(isUiSoundEnabled());

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const syncAnnotation = () => setAnnotationLevel(getStoredAnnotationLevel());
    const syncLinking = () => setShowLinking(getStoredLinkingHints());
    const syncSound = () => setSoundEnabledState(isUiSoundEnabled());

    window.addEventListener('keydown', handleEsc);
    window.addEventListener(ANNOTATION_LEVEL_CHANGED_EVENT, syncAnnotation);
    window.addEventListener(LINKING_HINTS_CHANGED_EVENT, syncLinking);
    window.addEventListener(UI_SOUND_CHANGED_EVENT, syncSound);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener(ANNOTATION_LEVEL_CHANGED_EVENT, syncAnnotation);
      window.removeEventListener(LINKING_HINTS_CHANGED_EVENT, syncLinking);
      window.removeEventListener(UI_SOUND_CHANGED_EVENT, syncSound);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="學習偏好抽屜"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs"
    >
      <motion.div
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[340px] h-full bg-slate-950 border-l border-slate-700 shadow-2xl flex flex-col text-slate-100"
      >
        {/* Drawer Header */}
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-300 shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white truncate">學習偏好設定</h3>
              <p className="text-[10px] text-slate-400 truncate">即時儲存 · 全站同步生效</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉偏好設定"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto scrollbar-thin p-3.5 space-y-3.5">
          {/* 1. 輔助標註層級 */}
          <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>輔助標註</span>
              </span>
              <span className="text-[10px] text-slate-400">音標與諧音</span>
            </div>
            <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
              {(
                [
                  { id: 'full', label: '新手全開' },
                  { id: 'kk', label: '進階 KK' },
                  { id: 'raw', label: '實戰裸讀' },
                ] as const
              ).map((opt) => {
                const active = annotationLevel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playSnap();
                      setAnnotationLevel(opt.id);
                      setStoredAnnotationLevel(opt.id);
                    }}
                    className={`py-1.5 px-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-amber-400 text-slate-950 font-black'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. 語速與語氣設定 */}
          <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>語速與語氣</span>
              </span>
              <span className="text-[11px] font-mono text-amber-300 tabular-nums">{speechSpeed}x</span>
            </div>

            <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 tabular-nums">
              {[0.7, 0.85, 1.0, 1.15].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => {
                    playSnap();
                    onChangeSpeechSpeed(spd);
                  }}
                  className={`py-1.5 rounded-md text-[11px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    Math.abs(speechSpeed - spd) < 0.03
                      ? 'bg-amber-400 text-slate-950 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-400">說話語氣</div>
              <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                {VOICE_TONE_OPTIONS.map((opt) => {
                  const active = voiceTone === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      title={`${opt.label}：${opt.description}`}
                      onClick={() => {
                        playSnap();
                        setVoiceTone(opt.id);
                      }}
                      className={`py-1.5 px-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 text-center ${
                        active
                          ? 'bg-cyan-400 text-slate-950 font-black'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playSnap();
                onClose();
                onOpenVoiceSettings();
              }}
              className="w-full px-2.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-cyan-300 flex items-center justify-between gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>語音設定（聲線與 EQ）</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          {/* 3. Toggle Switches List (Full-Row Clickable Hitbox) */}
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 divide-y divide-slate-800/80 overflow-hidden">
            {/* 連音提示 */}
            <button
              type="button"
              role="switch"
              aria-checked={showLinking}
              onClick={() => {
                playSnap();
                const next = !showLinking;
                setShowLinking(next);
                setStoredLinkingHints(next);
              }}
              className="w-full px-3 py-2.5 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Link2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-slate-200 truncate">連音提示 ‿</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black whitespace-nowrap shrink-0 ${
                  showLinking
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {showLinking ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* 版面模式 */}
            <button
              type="button"
              role="switch"
              aria-checked={viewportFitMode}
              onClick={() => {
                playSnap();
                onToggleViewportFitMode();
              }}
              className="w-full px-3 py-2.5 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <LayoutPanelTop className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="text-xs font-bold text-slate-200 truncate">版面模式</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 ${
                  viewportFitMode
                    ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {viewportFitMode ? '緊湊一屏' : '舒適模式'}
              </span>
            </button>

            {/* 學習字級 */}
            <button
              type="button"
              role="switch"
              aria-checked={studyTextScale === 'large'}
              onClick={() => {
                playSnap();
                onToggleStudyTextScale();
              }}
              className="w-full px-3 py-2.5 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Type className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="text-xs font-bold text-slate-200 truncate">學習字級</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 ${
                  studyTextScale === 'large'
                    ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {studyTextScale === 'large' ? '放大護眼' : '標準'}
              </span>
            </button>

            {/* 極速無動畫模式 */}
            <button
              type="button"
              role="switch"
              aria-checked={reducedMotion}
              onClick={() => {
                playSnap();
                onToggleReducedMotion();
              }}
              className="w-full px-3 py-2.5 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-slate-200 truncate">極速無動畫</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black whitespace-nowrap shrink-0 ${
                  reducedMotion
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {reducedMotion ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* 互動微音效 */}
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              onClick={() => {
                const next = !soundEnabled;
                setUiSoundEnabled(next);
                setSoundEnabledState(next);
                if (next) playSnap();
              }}
              className="w-full px-3 py-2.5 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
                <span className="text-xs font-bold text-slate-200 truncate">互動微音效</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black whitespace-nowrap shrink-0 ${
                  soundEnabled
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {soundEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>,
    document.body
  );
};
