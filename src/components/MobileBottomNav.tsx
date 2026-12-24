import React from 'react';
import { Sparkles, Car, Headphones, BookOpen } from 'lucide-react';
import { playSnap } from '../utils/uiSound';

interface MobileBottomNavProps {
  activeTab: 'daily' | 'shadowing' | 'drive' | 'vendors' | 'knowledge';
  setActiveTab: (tab: 'daily' | 'shadowing' | 'drive' | 'vendors' | 'knowledge', subTab?: string) => void;
  bookmarkCount: number;
  isStoryChannel?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  bookmarkCount,
  isStoryChannel = false,
}) => {
  const navItems = [
    {
      id: 'daily',
      label: '今日',
      icon: Sparkles,
      isActive: activeTab === 'daily',
      onSelect: () => setActiveTab('daily'),
    },
    {
      id: 'drive',
      label: '隨身聽',
      icon: Car,
      isActive: activeTab === 'drive' && !isStoryChannel,
      onSelect: () => setActiveTab('drive'),
    },
    {
      id: 'stories',
      label: '故事',
      icon: Headphones,
      isActive: activeTab === 'drive' && isStoryChannel,
      onSelect: () => setActiveTab('drive', 'stories'),
    },
    {
      id: 'bookmarks',
      label: '收藏',
      icon: BookOpen,
      isActive: activeTab === 'knowledge',
      badge: bookmarkCount > 0 ? bookmarkCount : undefined,
      onSelect: () => setActiveTab('knowledge', 'bookmarks'),
    },
  ];

  return (
    <nav
      aria-label="手機版主導覽列"
      className="sm:hidden shrink-0 z-30 w-full bg-[#0B0F17] border-t border-slate-800/90"
    >
      <div className="grid grid-cols-4 h-[56px] max-w-lg mx-auto px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playSnap();
                item.onSelect();
              }}
              aria-current={item.isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1 cursor-pointer select-none min-h-[48px] ${
                item.isActive ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-amber-400" />
              )}
              <div className="relative">
                <Icon className={`w-5 h-5 ${item.isActive ? 'stroke-[2.5]' : 'stroke-[2]'}`} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 bg-amber-400 text-slate-950 text-[9px] font-black font-mono px-1 rounded-full min-w-[15px] text-center leading-tight tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className={`text-[11px] leading-tight whitespace-nowrap ${item.isActive ? 'font-black' : 'font-semibold'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
