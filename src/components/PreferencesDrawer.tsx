import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  X,
  SlidersHorizontal,
  Volume2,
  Gauge,
  ChevronRight,
  ChevronDown,
  Download,
  Copy,
  Check,
  Upload,
  HardDrive,
  RotateCcw,
  Timer,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { playSnap, playSuccess } from '../utils/uiSound';
import {
  useBilingualVolumeBalance,
  DEFAULT_BILINGUAL_VOLUME_BALANCE,
  getUnifiedShadowPauseSec,
  setUnifiedShadowPauseSec,
} from '../utils/speech';
import {
  downloadProgressBackupFile,
  encodeProgressSyncCode,
  restoreProgressBackup,
} from '../utils/progressBackup';
import { PWAInstallButton } from './PWAInstallButton';

interface PreferencesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  speechSpeed: number;
  onChangeSpeechSpeed: (speed: number) => void;
  onOpenVoiceSettings: () => void;
  viewportFitMode?: boolean;
  onToggleViewportFitMode?: () => void;
  studyTextScale?: 'normal' | 'large';
  onToggleStudyTextScale?: () => void;
  reducedMotion?: boolean;
  onToggleReducedMotion?: () => void;
}

const UNIFIED_SPEED_PRESETS = [
  { value: 0.65, label: '0.65x（超慢清晰）', sub: '逐字聽清' },
  { value: 0.75, label: '0.75x（舒適慢速）', sub: '推薦預設' },
  { value: 0.9, label: '0.90x（自然標準）', sub: '流暢進階' },
] as const;

const SHADOW_PAUSE_PRESETS = [2, 3, 5] as const;

export const PreferencesDrawer: React.FC<PreferencesDrawerProps> = ({
  isOpen,
  onClose,
  speechSpeed,
  onChangeSpeechSpeed,
  onOpenVoiceSettings,
}) => {
  const [volumeBalance, setVolumeBalance] = useBilingualVolumeBalance();
  const [shadowPauseSec, setShadowPauseSecState] = useState<2 | 3 | 5>(() =>
    getUnifiedShadowPauseSec()
  );
  const [isBackupExpanded, setIsBackupExpanded] = useState(false);
  const [copiedSyncCode, setCopiedSyncCode] = useState(false);
  const [showRestorePanel, setShowRestorePanel] = useState(false);
  const [restoreCodeInput, setRestoreCodeInput] = useState('');
  const [statusNotice, setStatusNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setShadowPauseSecState(getUnifiedShadowPauseSec());
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const handlePauseSync = () => setShadowPauseSecState(getUnifiedShadowPauseSec());
    window.addEventListener('keydown', handleEsc);
    window.addEventListener('fse-shadow-pause-changed', handlePauseSync);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('fse-shadow-pause-changed', handlePauseSync);
    };
  }, [isOpen, onClose]);

  const applyUnifiedSpeed = (nextSpeed: number) => {
    playSnap();
    onChangeSpeechSpeed(nextSpeed);
    try {
      const driveRaw = localStorage.getItem('fse_drive_prefs_v1');
      const parsed = driveRaw ? JSON.parse(driveRaw) : {};
      localStorage.setItem('fse_drive_prefs_v1', JSON.stringify({ ...parsed, speed: nextSpeed }));
      const driveV3Raw = localStorage.getItem('fse_drive_prefs_v3');
      const parsedV3 = driveV3Raw ? JSON.parse(driveV3Raw) : {};
      localStorage.setItem(
        'fse_drive_prefs_v3',
        JSON.stringify({ ...parsedV3, speedMultiplier: nextSpeed })
      );
      localStorage.setItem('fse_shadowing_speed_v1', String(nextSpeed));
      window.dispatchEvent(
        new CustomEvent('fse-global-speed-applied', { detail: { speed: nextSpeed } })
      );
    } catch {}
  };

  const handleChangeShadowPause = (sec: 2 | 3 | 5) => {
    playSnap();
    const updated = setUnifiedShadowPauseSec(sec);
    setShadowPauseSecState(updated);
  };

  const handleResetOptimalDefaults = () => {
    playSuccess();
    applyUnifiedSpeed(0.75);
    setVolumeBalance(DEFAULT_BILINGUAL_VOLUME_BALANCE);
    const updatedPause = setUnifiedShadowPauseSec(3);
    setShadowPauseSecState(updatedPause);
    setStatusNotice({
      kind: 'success',
      text: '已還原最佳預設：語速 0.75x、英文 100% / 中文 85%、跟讀停頓 3 秒（Flat 0dB 原音）',
    });
  };

  const handleDownloadBackup = () => {
    try {
      const { filename, keyCount } = downloadProgressBackupFile();
      playSuccess();
      setStatusNotice({
        kind: 'success',
        text: `已下載 ${filename}（含 ${keyCount} 項本機學習紀錄）`,
      });
    } catch {
      setStatusNotice({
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
      setStatusNotice({
        kind: 'success',
        text: '已複製同步碼！貼到另一支手機的「貼上同步碼還原」即可完成同步。',
      });
      setTimeout(() => setCopiedSyncCode(false), 2400);
    } catch {
      setStatusNotice({
        kind: 'error',
        text: '瀏覽器限制剪貼簿存取，請改用「下載備份檔 (.json)」。',
      });
    }
  };

  const applyRestorePayload = (raw: string) => {
    const res = restoreProgressBackup(raw);
    if (!res.ok) {
      setStatusNotice({
        kind: 'error',
        text: res.error || '還原失敗，現有進度未受影響。',
      });
      return;
    }
    playSuccess();
    setRestoreCodeInput('');
    setShowRestorePanel(false);
    setStatusNotice({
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
      setStatusNotice({
        kind: 'error',
        text: '讀取檔案失敗，請確認檔案未損毀。',
      });
    };
    reader.readAsText(file, 'utf-8');
  };

  if (!isOpen || typeof document === 'undefined' || !document.body) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="學習偏好設定"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex justify-end bg-slate-950/75 backdrop-blur-xs"
    >
      <motion.div
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] h-full bg-slate-950 border-l border-slate-800 shadow-2xl flex flex-col text-slate-100"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-300 shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white truncate">偏好設定</h3>
              <p className="text-xs text-slate-400 truncate">Flat 0dB 自然原音 · 全站同步生效</p>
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

        {/* Body: Strictly 3 Core Sections */}
        <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
          {statusNotice && (
            <div
              className={`rounded-xl px-3 py-2 text-xs font-bold flex items-start gap-2 border ${
                statusNotice.kind === 'success'
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
              }`}
            >
              {statusNotice.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span className="leading-snug">{statusNotice.text}</span>
            </div>
          )}

          {/* 區塊 1：朗讀語速（全站統一） */}
          <section
            data-testid="prefs-section-speed"
            className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-black text-white">
                <Gauge className="w-4 h-4 text-amber-400 shrink-0" />
                <span>朗讀語速（全站統一）</span>
              </span>
              <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                {speechSpeed.toFixed(2).replace(/\.00$/, '.0')}x
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {UNIFIED_SPEED_PRESETS.map((preset) => {
                const isActive = Math.abs(speechSpeed - preset.value) < 0.04;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    data-testid={`prefs-speed-${preset.value}`}
                    aria-pressed={isActive}
                    onClick={() => applyUnifiedSpeed(preset.value)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-sm'
                        : 'bg-slate-950 hover:bg-slate-800/80 text-slate-200 border-slate-800 hover:border-slate-700 font-bold'
                    }`}
                  >
                    <span className="text-sm font-black whitespace-nowrap">{preset.label}</span>
                    <span
                      className={`text-xs whitespace-nowrap ${
                        isActive ? 'text-slate-900 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {preset.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              切換後立即同步套用至每日特訓、駕車隨身聽與口語跟讀。
            </p>
          </section>

          {/* 區塊 2：中英音量與跟讀 */}
          <section
            data-testid="prefs-section-volume-shadow"
            className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-black text-white">
                <Volume2 className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>中英音量與跟讀</span>
              </span>
              <button
                type="button"
                data-testid="prefs-reset-optimal"
                onClick={handleResetOptimalDefaults}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>還原最佳預設</span>
              </button>
            </div>

            {/* 英文／中文音量平衡 */}
            <div className="space-y-2.5 bg-slate-950/90 border border-slate-800 rounded-xl p-3">
              <label className="flex items-center justify-between gap-2 text-xs text-slate-200">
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
                <span className="w-10 text-right font-mono font-bold text-cyan-300 tabular-nums">
                  {Math.round(volumeBalance.en * 100)}%
                </span>
              </label>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-200">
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
                <span className="w-10 text-right font-mono font-bold text-amber-300 tabular-nums">
                  {Math.round(volumeBalance.zh * 100)}%
                </span>
              </label>
            </div>

            {/* 跟讀停頓秒數（2s / 3s / 5s） */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>跟讀停頓秒數</span>
                </span>
                <span className="font-mono font-bold text-amber-300 tabular-nums">
                  {shadowPauseSec} 秒
                </span>
              </div>
              <div
                className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800"
                role="group"
                aria-label="跟讀停頓秒數"
              >
                {SHADOW_PAUSE_PRESETS.map((sec) => {
                  const active = shadowPauseSec === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      data-testid={`prefs-pause-${sec}`}
                      aria-pressed={active}
                      onClick={() => handleChangeShadowPause(sec)}
                      className={`min-h-[38px] rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-amber-400 text-slate-950 font-black'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 精簡免費聲線選擇入口 */}
            <button
              type="button"
              onClick={() => {
                playSnap();
                onClose();
                onOpenVoiceSettings();
              }}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 hover:text-amber-300 flex items-center justify-between gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>免費系統聲線選擇</span>
              <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
            </button>
          </section>

          {/* 區塊 3：資料備份（折疊區） */}
          <section
            data-testid="prefs-section-backup"
            className="rounded-xl bg-slate-900/90 border border-slate-800 overflow-hidden"
          >
            <button
              type="button"
              data-testid="prefs-backup-accordion-toggle"
              aria-expanded={isBackupExpanded}
              onClick={() => {
                playSnap();
                setIsBackupExpanded((prev) => !prev);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 text-xs font-black text-slate-200">
                <HardDrive className="w-4 h-4 text-amber-400 shrink-0" />
                <span>更多工具：備份、同步與離線安裝</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                  isBackupExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isBackupExpanded && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-800/80 space-y-2.5">
                <PWAInstallButton />
                <p className="text-xs text-slate-400 leading-relaxed">
                  免費本機備份所有進度、收藏、我的現場生字、1/3/7 天複習排程與 AI 故事，換手機也能無痛還原。
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="backup-download-json"
                    onClick={handleDownloadBackup}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span className="truncate">下載 .json</span>
                  </button>
                  <button
                    type="button"
                    data-testid="backup-copy-sync-code"
                    onClick={handleCopySyncCode}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedSyncCode ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    )}
                    <span className="truncate">{copiedSyncCode ? '已複製' : '複製同步碼'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="backup-import-file"
                    onClick={() => {
                      playSnap();
                      fileInputRef.current?.click();
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">貼上同步碼</span>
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
                  <div className="space-y-2 pt-1">
                    <textarea
                      value={restoreCodeInput}
                      onChange={(e) => setRestoreCodeInput(e.target.value)}
                      rows={3}
                      placeholder="貼上以 FSE1: 開頭的同步碼，或整段備份 JSON…"
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 font-mono"
                    />
                    <button
                      type="button"
                      data-testid="backup-confirm-paste"
                      disabled={!restoreCodeInput.trim()}
                      onClick={() => applyRestorePayload(restoreCodeInput)}
                      className="w-full min-h-[38px] rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-xs cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      套用還原進度
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </motion.div>
    </div>,
    document.body
  );
};
