import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  Mic,
  Cpu,
  Search,
  Volume2,
  FileText,
  Activity,
  Keyboard,
  Bookmark,
  Wand2,
  Car,
  Upload,
  Menu,
  X,
  ShieldAlert,
  Layers,
  Zap,
  WifiOff,
  Bot,
  Flame,
  Headphones,
  Clock,
  FolderOpen,
  Timer,
  Gamepad2,
  EyeOff,
  ArrowLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { playClickSound } from '../utils/audioEffects';
import { FseLogo } from './FseLogo';

interface HeaderProps {
  activeTab: 'daily' | 'shadowing' | 'drive' | 'vendors' | 'knowledge';
  setActiveTab: (tab: any, subTab?: string) => void;
  bookmarkCount: number;
  importedCount?: number;
  badgeImportedCount?: number;
  onOpenSystemHealth?: () => void;
  onOpenVoiceSettings?: () => void;
  isOffline?: boolean;
  onOpenOfflineModal?: () => void;
  onOpenSearchModal?: () => void;
  onOpenEmergencyModal?: () => void;
  onOpenScenarioModal?: () => void;
  onOpenCheatSheet?: () => void;
  onOpenKeyboardShortcuts?: () => void;
  onOpenDecomposerModal?: () => void;
  onOpenMediaImportModal?: () => void;
  // Daily Focus & Learning Controls (folded into Hamburger Drawer for clean focus)
  streakCount?: number;
  visitedCount?: number;
  totalLessonsCount?: number;
  dueLessonsCount?: number;
  isMinimal?: boolean;
  onToggleMinimalMode?: () => void;
  isAutoPilot?: boolean;
  onToggleAutoPilot?: () => void;
  showOnlyDueLessons?: boolean;
  onToggleOnlyDue?: () => void;
  showOnlyImportedLessons?: boolean;
  onToggleOnlyImported?: () => void;
  importedLessonsCount?: number;
  showAiGenerator?: boolean;
  onToggleAiGenerator?: () => void;
  onOpenHandoverDrill?: () => void;
  onOpenStoryLearning?: () => void;
  onOpenErrorCodeModal?: () => void;
  onOpenMatchGameModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  bookmarkCount,
  importedCount = 0,
  badgeImportedCount = 0,
  onOpenSystemHealth,
  onOpenVoiceSettings,
  isOffline = false,
  onOpenOfflineModal,
  onOpenSearchModal,
  onOpenEmergencyModal,
  onOpenScenarioModal,
  onOpenCheatSheet,
  onOpenKeyboardShortcuts,
  onOpenDecomposerModal,
  onOpenMediaImportModal,
  streakCount = 0,
  visitedCount = 0,
  totalLessonsCount = 0,
  dueLessonsCount = 0,
  isMinimal = false,
  onToggleMinimalMode,
  isAutoPilot = false,
  onToggleAutoPilot,
  showOnlyDueLessons = false,
  onToggleOnlyDue,
  showOnlyImportedLessons = false,
  onToggleOnlyImported,
  importedLessonsCount = 0,
  showAiGenerator = false,
  onToggleAiGenerator,
  onOpenHandoverDrill,
  onOpenStoryLearning,
  onOpenErrorCodeModal,
  onOpenMatchGameModal
}) => {
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isHamburgerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        setIsHamburgerOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsHamburgerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isHamburgerOpen]);

  const navTabs = [
    { id: 'daily', label: '每日特訓', desc: 'SVO 拆解與發音', icon: Sparkles },
    { id: 'drive', label: '駕車隨身聽', desc: '邊開車邊聽故事', icon: Car },
    { id: 'shadowing', label: '口語跟讀', desc: '即時評分糾音', icon: Mic },
    { id: 'knowledge', label: '知識庫', desc: '單字、講義與教練', icon: BookOpen },
  ] as const;

  const currentTabInfo = navTabs.find((t) => t.id === activeTab) || navTabs[0];
  const CurrentTabIcon = currentTabInfo.icon;

  type UtilityItem = {
    id: string;
    label: string;
    desc: string;
    icon: React.FC<any>;
    accent: string;
    badge?: string;
    active?: boolean;
    highlight?: boolean;
    onClick: () => void;
  };

  type UtilityGroup = {
    groupTitle: string;
    items: UtilityItem[];
  };

  const utilityGroups: UtilityGroup[] = [
    {
      groupTitle: '常用工具與設定',
      items: [
        onToggleMinimalMode && {
          id: 'minimal',
          label: isMinimal ? '關閉極簡專注' : '極簡專注模式',
          desc: isMinimal ? '目前已隱藏額外元素，專心學習' : '減少畫面資訊，保留純淨學習卡',
          icon: EyeOff,
          accent: isMinimal ? 'text-cyan-300' : 'text-slate-300',
          badge: isMinimal ? 'ON' : undefined,
          active: isMinimal,
          onClick: () => onToggleMinimalMode(),
        },
        onOpenMediaImportModal && {
          id: 'import',
          label: '導入教材與單字',
          desc: importedCount > 0 ? `已收錄 ${importedCount} 單字` : '照片或文字一鍵轉句型與音標',
          icon: Upload,
          accent: 'text-cyan-400',
          badge: importedCount > 0 ? String(importedCount) : undefined,
          onClick: () => onOpenMediaImportModal(),
        },
        onOpenDecomposerModal && {
          id: 'decomposer',
          label: 'AI 萬能拆句器',
          desc: '貼上任意工程英文立即拆 S+V+O',
          icon: Wand2,
          accent: 'text-amber-400',
          onClick: () => onOpenDecomposerModal(),
        },
        onOpenVoiceSettings && {
          id: 'voice',
          label: '語音聲線設定',
          desc: '調整英語口音、語速與自然音色',
          icon: Volume2,
          accent: 'text-emerald-400',
          onClick: () => onOpenVoiceSettings(),
        },
        isOffline && onOpenOfflineModal && {
          id: 'offline',
          label: '離線字卡（目前離線）',
          desc: '斷網即時練習高頻單字卡庫',
          icon: WifiOff,
          accent: 'text-amber-300',
          highlight: true,
          onClick: () => onOpenOfflineModal(),
        },
      ].filter(Boolean) as UtilityItem[],
    },
  ].filter((g) => g.items.length > 0);

  const activeFiltersCount = isMinimal ? 1 : 0;
  const menuBadgeCount = activeFiltersCount > 0 ? activeFiltersCount : bookmarkCount > 0 ? bookmarkCount : 0;

  return (
    <header
      className="bg-slate-950/92 backdrop-blur-xl text-white border-b border-slate-800/80 sticky top-0 z-50 shadow-lg shadow-black/25 w-full max-w-full litho-laser-line"
      ref={drawerRef}
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-5 w-full min-w-0 relative">
        <div className="flex items-center justify-between h-13 sm:h-14 gap-2 sm:gap-4">
          {/* Left: Brand Logo & Wordmark */}
          <button
            type="button"
            onClick={() => {
              playClickSound();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 shrink-0 min-w-0 cursor-pointer group select-none text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl py-1 pr-1"
            title="FSE Studio - 回到頂部"
          >
            <FseLogo
              size="md"
              glow={true}
              className="active:scale-95 transition-transform duration-200 shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-extrabold tracking-tight text-slate-100 text-xs sm:text-sm font-sans flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 font-black">
                  FSE Studio
                </span>
                <span className="text-slate-600 text-xs font-normal hidden sm:inline">/</span>
                <span className="text-cyan-300 font-bold hidden sm:inline">晶圓科技英文</span>
              </span>
            </div>
          </button>

          {/* Center: Clean Focus Section Indicator (opens Hamburger Menu on click) */}
          <div className="flex items-center gap-2 min-w-0">
            {activeTab !== 'daily' && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setIsHamburgerOpen(false);
                  setActiveTab('daily');
                }}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-400 hover:text-amber-300 hover:bg-slate-900/90 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="返回每日特訓"
              >
                <ArrowLeft className="w-3 h-3 shrink-0" />
                <span>回每日特訓</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setIsHamburgerOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-slate-200 hover:text-amber-300 hover:bg-slate-900/80 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="點擊開啟漢堡選單切換學習分頁"
            >
              <CurrentTabIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="tracking-tight">{currentTabInfo.label}</span>
            </button>
          </div>

          {/* Right Action Bar: Search + Prominent Hamburger Menu (Always Visible, Zero Clipping) */}
          <div className="flex items-center gap-2 shrink-0">
            {onOpenSearchModal && (
              <button
                type="button"
                aria-label="開啟全站指令快搜"
                onClick={() => {
                  playClickSound();
                  setIsHamburgerOpen(false);
                  onOpenSearchModal();
                }}
                className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900/95 hover:bg-slate-800 text-slate-200 hover:text-cyan-200 border border-slate-700/80 hover:border-cyan-400/60 shadow-sm text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                title="全站指令與術語快搜 (Ctrl+K / ⌘K)"
              >
                <Search className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="hidden sm:inline">快搜</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setIsHamburgerOpen((prev) => !prev);
              }}
              aria-expanded={isHamburgerOpen}
              aria-haspopup="menu"
              aria-label="開啟功能漢堡選單"
              className={`min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 relative ${
                isHamburgerOpen
                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-md shadow-amber-500/20'
                  : 'bg-slate-900/95 hover:bg-slate-800 text-slate-100 border-slate-700/80 hover:border-amber-400/60 shadow-sm'
              }`}
            >
              {isHamburgerOpen ? (
                <X className="w-4 h-4 shrink-0" />
              ) : (
                <Menu className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>選單</span>
              {isOffline && !isHamburgerOpen && (
                <WifiOff
                  className="w-3.5 h-3.5 text-rose-400 shrink-0"
                  aria-label="目前為離線狀態"
                />
              )}
              {menuBadgeCount > 0 && !isHamburgerOpen && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-mono font-black leading-none tabular-nums">
                  {menuBadgeCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Unified Hamburger Slide-Down Drawer (All Tabs + Focus Controls + Tools) */}
        <AnimatePresence>
          {isHamburgerOpen && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
              className="absolute right-3 sm:right-5 top-14 w-[calc(100vw-24px)] sm:w-96 bg-slate-950/98 backdrop-blur-2xl border border-slate-700/85 rounded-2xl shadow-2xl shadow-black/80 p-3 z-50 origin-top-right"
            >
              {/* Top Quiet Status Header */}
              <div className="px-2 pb-2 mb-2 border-b border-slate-800/80 flex items-center justify-between gap-2 text-[11px] font-mono">
                <div className="flex items-center gap-2 text-slate-300 tabular-nums min-w-0 truncate">
                  <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                    <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    連續 {streakCount} 天
                  </span>
                  {totalLessonsCount > 0 && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span>
                        進度 <strong className="text-slate-100">{visitedCount}</strong>/{totalLessonsCount}
                      </span>
                    </>
                  )}
                </div>
                <span
                  className={`font-semibold px-2 py-0.5 rounded-md border shrink-0 ${
                    isOffline
                      ? 'text-amber-300 bg-amber-500/10 border-amber-500/30'
                      : 'text-cyan-300 bg-cyan-500/10 border-cyan-500/25'
                  }`}
                >
                  {isOffline ? '離線支援中' : '專注導覽'}
                </span>
              </div>

              <div className="space-y-3.5 max-h-[74vh] overflow-y-auto pr-0.5">
                {/* Group 1: Main Navigation Tabs */}
                <div className="space-y-1.5">
                  <div className="px-2 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                    主要學習分頁
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {navTabs.map((tab) => {
                      const isActive = activeTab === tab.id;
                      const Icon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          id={`header-tab-${tab.id}`}
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setIsHamburgerOpen(false);
                            setActiveTab(tab.id as any);
                          }}
                          className={`px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                            isActive
                              ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 border-amber-300 font-black shadow-sm shadow-amber-500/25'
                              : 'bg-slate-900/80 hover:bg-slate-800/95 text-slate-200 border-slate-800/80 hover:border-cyan-500/45'
                          }`}
                        >
                          <div
                            className={`p-1.5 rounded-lg shrink-0 ${
                              isActive
                                ? 'bg-slate-950/15 text-slate-950'
                                : 'bg-slate-950 border border-slate-800 text-cyan-400'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{tab.label}</div>
                            <div
                              className={`text-[10px] truncate ${
                                isActive ? 'text-slate-900/80 font-semibold' : 'text-slate-400'
                              }`}
                            >
                              {tab.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Groups 2-4: Focus Controls, Tools, Cleanroom & System */}
                {utilityGroups.map((group) => (
                  <div key={group.groupTitle} className="space-y-1">
                    <div className="px-2 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                      {group.groupTitle}
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            role="menuitem"
                            type="button"
                            onClick={() => {
                              playClickSound();
                              setIsHamburgerOpen(false);
                              item.onClick();
                            }}
                            className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-all cursor-pointer group ${
                              item.active
                                ? 'bg-cyan-500/15 hover:bg-cyan-500/20 border-cyan-400/60'
                                : item.highlight
                                ? 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-400/50'
                                : 'bg-slate-900/75 hover:bg-slate-800/95 border-slate-800/70 hover:border-cyan-500/45'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 shrink-0 group-hover:border-slate-700">
                                <Icon className={`w-4 h-4 ${item.accent}`} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-100 group-hover:text-white flex items-center gap-1.5">
                                  <span className="truncate">{item.label}</span>
                                  {item.badge && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-mono font-black leading-none tabular-nums shrink-0">
                                      {item.badge}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate mt-0.5">{item.desc}</div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
