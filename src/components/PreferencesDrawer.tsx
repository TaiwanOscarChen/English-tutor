import React, { useEffect, useRef, useState } from 'react';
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
  Download,
  Copy,
  Check,
  Upload,
  HardDrive,
  Smartphone,
  AlertCircle,
  CheckCircle2,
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
  playSuccess,
} from '../utils/uiSound';
import {
  VOICE_TONE_OPTIONS,
  useVoiceTone,
  useBilingualVolumeBalance,
  DEFAULT_BILINGUAL_VOLUME_BALANCE,
} from '../utils/speech';
import {
  downloadProgressBackupFile,
  encodeProgressSyncCode,
  restoreProgressBackup,
} from '../utils/progressBackup';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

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
  const [volumeBalance, setVolumeBalance] = useBilingualVolumeBalance();
  const [copiedSyncCode, setCopiedSyncCode] = useState(false);
  const [showRestorePanel, setShowRestorePanel] = useState(false);
  const [restoreCodeInput, setRestoreCodeInput] = useState('');
  const [backupNotice, setBackupNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // PWA Install Prompt State (auto-hides when already running standalone)
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    );
  });
  const [showIosInstallGuide, setShowIosInstallGuide] = useState(false);

  const isIosDevice =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsStandalonePwa(true);
      setDeferredInstallPrompt(null);
      setShowIosInstallGuide(false);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleDownloadBackup = () => {
    try {
      const { filename, keyCount } = downloadProgressBackupFile();
      playSuccess();
      setBackupNotice({
        kind: 'success',
        text: `已下載 ${filename}（含 ${keyCount} 項本機學習紀錄）`,
      });
    } catch {
      setBackupNotice({
        kind: 'error',
        text: '無法匯出備份檔，請改用「複製同步碼」。',
      });
    }
  };

  const handleCopySyncCode = async () => {
    try {
      const syncCode = encodeProgressSyncCode();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(syncCode);
      } else {
        const ta = document.createElement('textarea');
        ta.value = syncCode;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      playSuccess();
      setCopiedSyncCode(true);
      setBackupNotice({
        kind: 'success',
        text: '已複製同步碼！貼到另一支手機的「匯入還原」即可完成同步。',
      });
      setTimeout(() => setCopiedSyncCode(false), 2400);
    } catch {
      setBackupNotice({
        kind: 'error',
        text: '瀏覽器限制剪貼簿存取，請改用「下載備份檔 (.json)」。',
      });
    }
  };

  const applyRestorePayload = (raw: string) => {
    const res = restoreProgressBackup(raw);
    if (!res.ok) {
      setBackupNotice({
        kind: 'error',
        text: res.error || '還原失敗，現有進度未受影響。',
      });
      return;
    }
    playSuccess();
    setRestoreCodeInput('');
    setShowRestorePanel(false);
    setBackupNotice({
      kind: 'success',
      text: `還原成功（${res.restoredKeys} 項資料），正在重新整理畫面…`,
    });
    setTimeout(() => {
      try {
        window.location.reload();
      } catch {}
    }, 900);
  };

  const handleBackupFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      applyRestorePayload(text);
    };
    reader.onerror = () => {
      setBackupNotice({
        kind: 'error',
        text: '讀取檔案失敗，請確認檔案未損毀。',
      });
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleInstallPwaClick = async () => {
    playSnap();
    if (deferredInstallPrompt) {
      try {
        await deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setIsStandalonePwa(true);
        }
        setDeferredInstallPrompt(null);
      } catch {}
      return;
    }
    setShowIosInstallGuide((prev) => !prev);
  };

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

            {/* 中英音量平衡微調（預設英文 100% / 中文旁白 85%） */}
            <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>中英音量平衡</span>
                </span>
                {(volumeBalance.en !== DEFAULT_BILINGUAL_VOLUME_BALANCE.en ||
                  volumeBalance.zh !== DEFAULT_BILINGUAL_VOLUME_BALANCE.zh) && (
                  <button
                    type="button"
                    onClick={() => {
                      playSnap();
                      setVolumeBalance(DEFAULT_BILINGUAL_VOLUME_BALANCE);
                    }}
                    className="text-[10px] text-cyan-300 hover:text-cyan-200 font-bold cursor-pointer"
                  >
                    恢復預設
                  </button>
                )}
              </div>
              <div className="space-y-1.5 bg-slate-950/90 border border-slate-800 rounded-lg p-2">
                <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span className="shrink-0 font-bold text-cyan-200">英文主句</span>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    step={5}
                    data-testid="prefs-volume-balance-en"
                    aria-label="英文主句音量百分比"
                    value={Math.round(volumeBalance.en * 100)}
                    onChange={(e) => setVolumeBalance({ en: Number(e.target.value) / 100 })}
                    className="flex-1 accent-cyan-400 h-1.5 cursor-pointer"
                  />
                  <span className="w-9 text-right font-mono font-bold text-cyan-300 tabular-nums">
                    {Math.round(volumeBalance.en * 100)}%
                  </span>
                </label>
                <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span className="shrink-0 font-bold text-amber-200">中文旁白</span>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    step={5}
                    data-testid="prefs-volume-balance-zh"
                    aria-label="中文旁白音量百分比"
                    value={Math.round(volumeBalance.zh * 100)}
                    onChange={(e) => setVolumeBalance({ zh: Number(e.target.value) / 100 })}
                    className="flex-1 accent-amber-400 h-1.5 cursor-pointer"
                  />
                  <span className="w-9 text-right font-mono font-bold text-amber-300 tabular-nums">
                    {Math.round(volumeBalance.zh * 100)}%
                  </span>
                </label>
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

          {/* 5. 手機桌面 App 安裝（獨立視窗模式自動隱藏） */}
          {!isStandalonePwa && (
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <Smartphone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>加入手機桌面 App</span>
                </span>
                <button
                  type="button"
                  onClick={handleInstallPwaClick}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                >
                  {deferredInstallPrompt ? '一鍵安裝' : isIosDevice ? 'iPhone 安裝步驟' : '安裝教學'}
                </button>
              </div>
              {showIosInstallGuide && (
                <p className="text-xs text-slate-400 leading-relaxed bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-2">
                  {isIosDevice
                    ? 'iPhone Safari：點擊底部「分享」按鈕 → 選擇「加入主畫面」，即可像原生 App 全螢幕啟動。'
                    : '手機瀏覽器選單（右上角 ⋮）→ 選擇「安裝應用程式」或「加到主畫面」，離線也能直接開啟。'}
                </p>
              )}
            </div>
          )}

          {/* 6. 進度備份與還原（零費用本機同步） */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-black text-slate-200">
                <HardDrive className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>進度備份與還原（零費用本機同步）</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              打包進度、連續天數、收藏、待複習 SRS、交接筆記、AI 故事與所有偏好，換手機也能無痛接續。
            </p>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="backup-download-json"
                onClick={handleDownloadBackup}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span className="truncate">下載備份檔 (.json)</span>
              </button>
              <button
                type="button"
                data-testid="backup-copy-sync-code"
                onClick={handleCopySyncCode}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedSyncCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
                <span className="truncate">{copiedSyncCode ? '已複製同步碼' : '複製同步碼'}</span>
              </button>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="backup-import-file"
                  onClick={() => {
                    playSnap();
                    fileInputRef.current?.click();
                  }}
                  className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">選擇 .json 還原</span>
                </button>
                <button
                  type="button"
                  data-testid="backup-toggle-paste"
                  onClick={() => {
                    playSnap();
                    setShowRestorePanel((prev) => !prev);
                  }}
                  className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">貼上同步碼還原</span>
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFileSelected}
                className="hidden"
              />

              {showRestorePanel && (
                <div className="space-y-1.5 pt-1">
                  <textarea
                    value={restoreCodeInput}
                    onChange={(e) => setRestoreCodeInput(e.target.value)}
                    rows={3}
                    placeholder="貼上以 FSE1: 開頭的同步碼，或整段備份 JSON…"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 font-mono"
                  />
                  <button
                    type="button"
                    data-testid="backup-confirm-restore"
                    onClick={() => applyRestorePayload(restoreCodeInput)}
                    className="w-full min-h-[34px] rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer transition-colors"
                  >
                    驗證並還原進度
                  </button>
                </div>
              )}

              {backupNotice && (
                <div
                  className={`flex items-start gap-1.5 rounded-lg px-2.5 py-2 text-xs leading-relaxed border ${
                    backupNotice.kind === 'success'
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {backupNotice.kind === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  )}
                  <span>{backupNotice.text}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>,
    document.body
  );
};
