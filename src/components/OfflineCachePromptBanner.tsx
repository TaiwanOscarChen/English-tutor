import React from 'react';
import { X } from 'lucide-react';
import { playSnap } from '../utils/uiSound';

interface OfflineCachePromptBannerProps {
  isVisible: boolean;
  isOffline: boolean;
  isSimulatedOffline: boolean;
  reviewedCount: number;
  totalVocabCount: number;
  onOpenFlashcards: () => void;
  onDismiss: () => void;
  onToggleSimulate: () => void;
}

export const OfflineCachePromptBanner: React.FC<OfflineCachePromptBannerProps> = ({
  isVisible,
  isOffline,
  isSimulatedOffline,
  reviewedCount,
  totalVocabCount,
  onOpenFlashcards,
  onDismiss,
}) => {
  if (!isVisible && !isOffline && !isSimulatedOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-4 left-4 z-30 flex items-center gap-1 rounded-full bg-slate-950/95 border border-slate-700/90 shadow-xl shadow-black/60 backdrop-blur-md p-0.5 pl-2.5"
    >
      <button
        id="offline-banner-open-flashcards-btn"
        type="button"
        onClick={() => {
          playSnap();
          onOpenFlashcards();
        }}
        className="flex items-center gap-1.5 py-1 pr-1 text-[11px] font-bold text-slate-200 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
        title={`點擊開啟離線字卡（已複習 ${reviewedCount}/${totalVocabCount}）`}
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            isOffline || isSimulatedOffline ? 'bg-amber-400' : 'bg-emerald-400'
          }`}
          aria-hidden="true"
        />
        <span>離線就緒</span>
      </button>
      {isVisible && (
        <button
          id="offline-banner-dismiss-btn"
          type="button"
          onClick={() => {
            playSnap();
            onDismiss();
          }}
          aria-label="隱藏離線狀態點"
          title="收合"
          className="p-1 rounded-full text-slate-500 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};
