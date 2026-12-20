import React, { useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { playClickSound } from '../utils/audioEffects';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstalled, isIOS, canPromptInstall, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  // 已在獨立安裝模式（Standalone）下自動隱藏，避免干擾畫面
  if (isInstalled) return null;

  // 僅在支援 Chromium beforeinstallprompt 或 iOS Safari 時顯示
  if (!canPromptInstall && !isIOS) return null;

  const handleClick = async () => {
    playClickSound();
    if (canPromptInstall) {
      await promptInstall();
    } else if (isIOS) {
      setShowIosGuide((prev) => !prev);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        data-testid="pwa-install-button"
        onClick={handleClick}
        className={
          className ||
          (compact
            ? 'min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-amber-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap'
            : 'w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-200 text-xs font-black flex items-center justify-between gap-2 cursor-pointer transition-colors')
        }
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          {isIOS && !canPromptInstall ? (
            <Smartphone className="w-4 h-4 text-amber-300 shrink-0" />
          ) : (
            <Download className="w-4 h-4 text-amber-300 shrink-0" />
          )}
          <span className="truncate">安裝到手機桌面（離線隨車聽）</span>
        </span>
        {!compact && (
          <span className="text-[11px] font-mono text-amber-300 shrink-0">PWA</span>
        )}
      </button>

      {showIosGuide && isIOS && !canPromptInstall && (
        <div
          data-testid="pwa-ios-install-guide"
          className="rounded-xl bg-slate-950 border border-cyan-500/40 p-3 text-xs text-slate-200 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-black text-cyan-300 inline-flex items-center gap-1.5">
              <Share className="w-3.5 h-3.5 shrink-0" />
              <span>iOS Safari 加入主畫面步驟</span>
            </span>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              aria-label="關閉 iOS 安裝提示"
              className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-slate-300 leading-relaxed">
            <li>點一下 Safari 下方的「分享」按鈕</li>
            <li>往下滑選擇「加入主畫面」</li>
            <li>點右上角「新增」，即可全螢幕離線隨車聽</li>
          </ol>
        </div>
      )}
    </div>
  );
};
