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

export const OfflineCachePromptBanner: React.FC<OfflineCachePromptBannerProps> = () => {
  // 已移至頂部 Header 品牌旁極簡靜態綠點提示，移除左下角浮動膠囊以避免遮擋記憶曲線與中文廠內口譯
  return null;
};
