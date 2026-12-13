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
  ArrowLeft,
  Settings,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { playSnap } from '../utils/uiSound';
import { FseLogo } from './FseLogo';
import { Lesson } from '../types';
import { DailyPack } from '../utils/dailySyncHub';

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
  onOpenBeginnerGuide?: () => void;
  // Daily Focus & Learning Controls (folded into Hamburger Drawer for clean focus)
  streakCount?: number;
  visitedCount?: number;
  totalLessonsCount?: number;
  dueLessonsCount?: number;
  isMinimal?: boolean;
  onToggleMinimalMode?: () => void;
  isReducedMotion?: boolean;
  onToggleReducedMotion?: () => void;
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
  onOpenSpeedDrill?: () => void;
  onOpenPreferences?: () => void;
  dailyPack?: DailyPack;
  dailyPackLessons?: Lesson[];
  onRefreshDailyPack?: () => void;
  onGenerateDailyUnit?: () => void;
  isGeneratingDailyUnit?: boolean;
  onJumpToLesson?: (lessonId: string) => void;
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
  onOpenBeginnerGuide,
  streakCount = 0,
  visitedCount = 0,
  totalLessonsCount = 0,
  dueLessonsCount = 0,
  isMinimal = false,
  onToggleMinimalMode,
  isReducedMotion = false,
  onToggleReducedMotion,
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
  onOpenMatchGameModal,
  onOpenSpeedDrill,
  onOpenPreferences,
  dailyPack,
  dailyPackLessons = [],
  onRefreshDailyPack,
  onGenerateDailyUnit,
  isGeneratingDailyUnit = false,
  onJumpToLesson,
}) => {
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
  const [isDailySummaryOpen, setIsDailySummaryOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsHamburgerOpen(false);
    setIsDailySummaryOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!isHamburgerOpen && !isDailySummaryOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        setIsHamburgerOpen(false);
        setIsDailySummaryOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsHamburgerOpen(false);
        setIsDailySummaryOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isHamburgerOpen, isDailySummaryOpen]);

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
      groupTitle: '常用工具',
      items: [
        onOpenSpeedDrill && {
          id: 'speed-drill',
          label: '30 秒搶答',
          desc: '聽音極速反應＋Combo 加成',
          icon: Zap,
          accent: 'text-amber-300',
          badge: '30s',
          highlight: true,
          onClick: () => onOpenSpeedDrill(),
        },
        onOpenBeginnerGuide && {
          id: 'beginner-guide',
          label: '學習指南',
          desc: '回音法步驟與 KK 速查表',
          icon: BookOpen,
          accent: 'text-amber-300',
          badge: '必看',
          highlight: true,
          onClick: () => onOpenBeginnerGuide(),
        },
        onToggleMinimalMode && {
          id: 'minimal',
          label: isMinimal ? '退出專注' : '極簡專注',
          desc: isMinimal ? '恢復頂部導覽列' : '隱藏導覽列，專注學習',
          icon: EyeOff,
          accent: isMinimal ? 'text-amber-300' : 'text-slate-300',
          badge: isMinimal ? 'ON' : undefined,
          active: isMinimal,
          onClick: () => onToggleMinimalMode(),
        },
        onOpenMediaImportModal && {
          id: 'import',
          label: '導入教材',
          desc: importedCount > 0 ? `已收錄 ${importedCount} 單字` : '照片或文字一鍵轉句型',
          icon: Upload,
          accent: 'text-amber-300',
          badge: importedCount > 0 ? String(importedCount) : undefined,
          onClick: () => onOpenMediaImportModal(),
        },
        onOpenDecomposerModal && {
          id: 'decomposer',
          label: 'AI 拆句器',
          desc: '貼上英文立即拆 S+V+O',
          icon: Wand2,
          accent: 'text-amber-400',
          onClick: () => onOpenDecomposerModal(),
        },
        onOpenVoiceSettings && {
          id: 'voice',
          label: '語音設定',
          desc: '聲線、語速與播放排查',
          icon: Volume2,
          accent: 'text-emerald-400',
          onClick: () => onOpenVoiceSettings(),
        },
        onOpenOfflineModal && {
          id: 'offline',
          label: '離線字卡',
          desc: isOffline ? '目前離線 · 本機字卡可用' : '斷網高頻單字卡庫',
          icon: WifiOff,
          accent: 'text-amber-300',
          highlight: isOffline,
          onClick: () => onOpenOfflineModal(),
        },
      ].filter(Boolean) as UtilityItem[],
    },
  ].filter((g) => g.items.length > 0);

  const activeFiltersCount = (isMinimal ? 1 : 0) + (isReducedMotion ? 1 : 0);
  const menuBadgeCount = activeFiltersCount > 0 ? activeFiltersCount : bookmarkCount > 0 ? bookmarkCount : 0;

  return (
    <header
      className="bg-slate-950/95 backdrop-blur-md text-white border-b border-slate-800/80 sticky top-0 z-40 shadow-md shadow-black/25 w-full max-w-full shrink-0"
      ref={drawerRef}
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-4 w-full min-w-0 relative">
        <div className="flex items-center justify-between h-11 gap-2 sm:gap-3">
          {/* Left: Clean Brand Logo & Wordmark */}
          <button
            type="button"
            onClick={() => {
              playSnap();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 shrink-0 min-w-0 cursor-pointer group select-none text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg py-0.5 pr-1 whitespace-nowrap"
            title="FSE Studio"
          >
            <FseLogo
              size="sm"
              glow={false}
              className="shrink-0"
            />
            <span className="font-black tracking-tight text-amber-300 text-xs sm:text-sm font-sans whitespace-nowrap">
              FSE Studio
            </span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isOffline ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              title={isOffline ? '目前為離線模式（離線快取可用）' : '離線快取就緒'}
              aria-label={isOffline ? '目前為離線模式' : '離線快取就緒'}
            />
          </button>

          {/* Center: Clean Focus Section Indicator */}
          <div className="flex items-center gap-1.5 min-w-0">
            {activeTab !== 'daily' && (
              <button
                type="button"
                onClick={() => {
                  playSnap();
                  setIsHamburgerOpen(false);
                  setActiveTab('daily');
                }}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-400 hover:text-amber-300 hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="返回每日特訓"
              >
                <ArrowLeft className="w-3 h-3 shrink-0" />
                <span>回特訓</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playSnap();
                setIsHamburgerOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-slate-200 hover:text-amber-300 hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="切換學習分頁"
            >
              <CurrentTabIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="tracking-tight">{currentTabInfo.label}</span>
            </button>
          </div>

          {/* Right Action Bar: Daily Sync Badge + Search + Preferences Drawer (⚙) + Hamburger Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            {dailyPack && (
              <button
                id="header-daily-sync-badge"
                type="button"
                aria-expanded={isDailySummaryOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  playSnap();
                  setIsHamburgerOpen(false);
                  setIsDailySummaryOpen((prev) => !prev);
                }}
                className={`min-h-[32px] px-2 sm:px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isDailySummaryOpen
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                    : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-400/45'
                }`}
                title="查看今日全站自動更新摘要，或一鍵換一批今日新句"
              >
                <span>✨ {dailyPack.mmdd}</span>
                <span className="hidden sm:inline">今日已更新</span>
              </button>
            )}

            {onOpenSearchModal && (
              <button
                type="button"
                aria-label="開啟全站指令快搜"
                onClick={() => {
                  playSnap();
                  setIsHamburgerOpen(false);
                  setIsDailySummaryOpen(false);
                  onOpenSearchModal();
                }}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-amber-200 border border-slate-700/80 hover:border-amber-400/50 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                title="全站快搜 (Ctrl+K / ⌘K)"
              >
                <Search className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">快搜</span>
              </button>
            )}

            {onOpenPreferences && (
              <button
                type="button"
                aria-label="開啟偏好抽屜"
                onClick={() => {
                  playSnap();
                  setIsHamburgerOpen(false);
                  onOpenPreferences();
                }}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-amber-300 border border-slate-700/80 hover:border-amber-400/50 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                title="偏好抽屜（標註、連音、語速、版面、字級、動效與音效）"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden md:inline">偏好</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playSnap();
                setIsDailySummaryOpen(false);
                setIsHamburgerOpen((prev) => !prev);
              }}
              aria-expanded={isHamburgerOpen}
              aria-haspopup="menu"
              aria-label="開啟功能選單"
              className={`min-h-[32px] px-2.5 sm:px-3 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 relative ${
                isHamburgerOpen
                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-slate-700/80 hover:border-amber-400/50'
              }`}
            >
              {isHamburgerOpen ? (
                <X className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Menu className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span>選單</span>
              {isOffline && !isHamburgerOpen && (
                <WifiOff
                  className="w-3.5 h-3.5 text-rose-400 shrink-0"
                  aria-label="目前為離線狀態"
                />
              )}
              {menuBadgeCount > 0 && !isHamburgerOpen && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-mono font-black leading-none tabular-nums">
                  {menuBadgeCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Unified Hamburger Slide-Down Drawer (Always solid opaque bg-slate-950, z-40) */}
        <AnimatePresence>
          {isHamburgerOpen && (
            <motion.div
              role="menu"
              initial={{ y: -4 }}
              animate={{ y: 0 }}
              exit={{ y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute right-3 sm:right-5 top-12 w-[calc(100vw-24px)] sm:w-96 bg-slate-950 border border-slate-700 rounded-2xl shadow-2xl shadow-black/95 p-3 z-40"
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
                            playSnap();
                            setIsHamburgerOpen(false);
                            setActiveTab(tab.id as any);
                          }}
                          className={`w-full px-2.5 py-2.5 rounded-xl border text-left flex items-center gap-2 transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                            isActive
                              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-sm shadow-amber-500/20'
                              : 'bg-[#111827] hover:bg-slate-800 text-slate-200 border-slate-800/90 hover:border-amber-400/50'
                          }`}
                        >
                          <div
                            className={`p-1.5 rounded-lg shrink-0 pointer-events-none ${
                              isActive
                                ? 'bg-slate-950/15 text-slate-950'
                                : 'bg-[#0B1120] border border-slate-800 text-amber-400'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1 pointer-events-none">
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
                              playSnap();
                              setIsHamburgerOpen(false);
                              item.onClick();
                            }}
                            className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-all duration-150 active:scale-[0.98] cursor-pointer group ${
                              item.active
                                ? 'bg-amber-400/15 hover:bg-amber-400/20 border-amber-400/60'
                                : item.highlight
                                ? 'bg-amber-500/10 hover:bg-amber-500/18 border-amber-400/45'
                                : 'bg-[#111827] hover:bg-slate-800 border-slate-800/90 hover:border-amber-400/50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1 pointer-events-none">
                              <div className="p-1.5 rounded-lg bg-[#0B1120] border border-slate-800 shrink-0 group-hover:border-slate-700">
                                <Icon className={`w-4 h-4 ${item.accent}`} />
                              </div>
                              <div className="min-w-0 flex-1">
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

        {/* Daily Sync Hub Summary Popover (Solid bg-slate-950, simultaneous 5-tab refresh) */}
        <AnimatePresence>
          {isDailySummaryOpen && dailyPack && (
            <motion.div
              role="dialog"
              aria-label="今日全站自動更新摘要"
              initial={{ y: -4, opacity: 0.85 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -4, opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="absolute right-3 sm:right-5 top-12 w-[calc(100vw-24px)] sm:w-[400px] bg-slate-950 border border-amber-400/45 rounded-2xl shadow-2xl shadow-black/95 p-3.5 z-50 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="min-w-0">
                  <div className="text-xs font-black text-amber-300 flex items-center gap-1.5 flex-wrap">
                    <span>✨ {dailyPack.mmdd} 今日全站已同步</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] text-cyan-300 font-mono">
                      {dailyPack.source === 'ai+seeded' ? 'AI 新句＋自動輪替' : '台灣跨日自動輪替'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {dailyPack.weekdayTheme.weekdayLabel}主題：{dailyPack.weekdayTheme.themeTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDailySummaryOpen(false)}
                  aria-label="關閉今日摘要"
                  className="p-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 5-Tab Sync Snapshot */}
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-300">
                  <span className="text-amber-300 font-bold block">🚗 駕車＆每日特訓</span>
                  <span className="text-[10px] text-slate-400">
                    {dailyPack.newLessonIds.length} 句新句 ＋ {dailyPack.reviewLessonIds.length} 句到期複習
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-300">
                  <span className="text-cyan-300 font-bold block">🎙️ 跟讀＆辨音</span>
                  <span className="text-[10px] text-slate-400">
                    置頂 {dailyPack.shadowingTopLessonIds.length} 句 · 焦點辨音 {dailyPack.minimalPairFocusIds.length} 組
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-300">
                  <span className="text-emerald-300 font-bold block">📚 單字與小遊戲</span>
                  <span className="text-[10px] text-slate-400">
                    今日核心 {dailyPack.coreVocabWords.length} 詞置頂＋同步出題
                  </span>
                </div>
                <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-300">
                  <span className="text-indigo-300 font-bold block">🤖 AI 教練情境</span>
                  <span className="text-[10px] text-slate-400 truncate block">
                    {dailyPack.aiCoachTheme.scenarioTitle}
                  </span>
                </div>
              </div>

              {/* Today's 5 Synced Sentences Preview */}
              {dailyPackLessons.length > 0 && (
                <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                  <div className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                    今日精選 5 句（點擊直跳每日特訓）
                  </div>
                  {dailyPackLessons.map((lesson) => {
                    const isNew = dailyPack.newLessonIds.includes(lesson.id);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => {
                          playSnap();
                          setIsDailySummaryOpen(false);
                          if (onJumpToLesson) onJumpToLesson(lesson.id);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-amber-400/45 transition-colors cursor-pointer flex items-center gap-2"
                      >
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${
                            isNew
                              ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                              : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35'
                          }`}
                        >
                          {isNew ? '新句' : '複習'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-mono font-bold text-slate-100 truncate">
                            {lesson.english_sentence}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {lesson.chinese_translation}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Actions: Immediate 5-tab batch refresh + Optional AI Generate */}
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
                {onRefreshDailyPack && (
                  <button
                    id="btn-refresh-daily-pack"
                    type="button"
                    onClick={() => {
                      playSnap();
                      onRefreshDailyPack();
                    }}
                    className="flex-1 min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>🔄 立即換一批今日新句</span>
                  </button>
                )}
                {onGenerateDailyUnit && (
                  <button
                    type="button"
                    onClick={() => {
                      playSnap();
                      onGenerateDailyUnit();
                    }}
                    disabled={isGeneratingDailyUnit}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-400/45 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span>{isGeneratingDailyUnit ? '生成中...' : 'AI 新單元'}</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
