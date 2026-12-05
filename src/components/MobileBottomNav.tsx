import React from 'react';
import { Sparkles, BookOpen, Mic, Car } from 'lucide-react';
import { motion } from 'motion/react';
import { playClickSound } from '../utils/audioEffects';

interface MobileBottomNavProps {
  activeTab: 'daily' | 'shadowing' | 'drive' | 'vendors' | 'knowledge';
  setActiveTab: (tab: any, subTab?: string) => void;
  bookmarkCount: number;
  onOpenCheatSheet?: () => void;
  onOpenVoiceSettings?: () => void;
  onOpenSearchModal?: () => void;
  onOpenSpeechPractice?: () => void;
  onQuickReplaySentence?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
}) => {
  const tabs = [
    { id: 'daily', label: '每日特訓', icon: Sparkles },
    { id: 'drive', label: '隨身聽', icon: Car },
    { id: 'shadowing', label: '跟讀', icon: Mic },
    { id: 'knowledge', label: '知識庫', icon: BookOpen },
  ];

  return (
    <nav
      aria-label="行動端主分頁導覽列"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden pointer-events-auto"
    >
      <div className="bg-slate-950/95 backdrop-blur-2xl border-t border-slate-800/90 shadow-2xl pb-[env(safe-area-inset-bottom,4px)] pt-1.5 px-2">
        <div className="grid grid-cols-4 gap-1 max-w-md mx-auto">
          {tabs.map((tab) => {
            const isActive =
              activeTab === tab.id || (activeTab === 'vendors' && tab.id === 'knowledge');
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                id={`mobile-tab-${tab.id}`}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  playClickSound();
                  setActiveTab(tab.id as any);
                }}
                className={`relative flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-colors cursor-pointer min-w-0 select-none min-h-[50px] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isActive
                    ? 'text-amber-300 font-black'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobileActiveTabIndicator"
                    className="absolute inset-0 bg-amber-400/12 rounded-xl border border-amber-400/30 z-0"
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                )}

                <div className="relative z-10 flex flex-col items-center gap-0.5">
                  <div
                    className={`p-1 rounded-lg transition-all ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 shadow-sm shadow-amber-400/30'
                        : 'text-slate-400'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  </div>
                  <span
                    className={`text-[11px] tracking-tight leading-none whitespace-nowrap ${
                      isActive ? 'font-black text-amber-300' : 'font-semibold text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
