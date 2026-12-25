import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  Mic,
  Search,
  Volume2,
  Activity,
  Wand2,
  Car,
  Upload,
  Menu,
  X,
  ShieldAlert,
  Zap,
  WifiOff,
  Headphones,
  Gamepad2,
  EyeOff,
  ArrowLeft,
  Settings,
  CheckCircle2,
  ChevronDown,
  Radar,
  Ear,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { playSnap } from '../utils/uiSound';
import { FseLogo } from './FseLogo';
import { Lesson } from '../types';
import { DailyPack } from '../utils/dailySyncHub';
import {
  DRIVE_STATS_UPDATED_EVENT,
  getTotalDriveMinutes,
  loadDriveListeningStats,
} from '../utils/driveListeningStats';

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
  // Core daily progress & learning controls
  streakCount?: number;
  todayMicroDoneCount?: number;
  dailyMicroGoal?: number;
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
  onOpenEarGym?: () => void;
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
  onOpenSystemHealth,
  onOpenVoiceSettings,
  isOffline = false,
  onOpenOfflineModal,
  onOpenSearchModal,
  onOpenDecomposerModal,
  onOpenMediaImportModal,
  onOpenBeginnerGuide,
  streakCount = 0,
  todayMicroDoneCount = 0,
  dailyMicroGoal = 2,
  visitedCount = 0,
  totalLessonsCount = 0,
  dueLessonsCount = 0,
  isMinimal = false,
  onToggleMinimalMode,
  isReducedMotion = false,
  showOnlyDueLessons = false,
  onToggleOnlyDue,
  onOpenErrorCodeModal,
  onOpenMatchGameModal,
  onOpenSpeedDrill,
  onOpenEarGym,
  onOpenPreferences,
}) => {
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
  const [isMoreToolsOpen, setIsMoreToolsOpen] = useState(false);
  const [isStoryChannelActive, setIsStoryChannelActive] = useState(false);
  const [driveStats, setDriveStats] = useState(() => loadDriveListeningStats());
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncStats = () => setDriveStats(loadDriveListeningStats());
    window.addEventListener(DRIVE_STATS_UPDATED_EVENT, syncStats);
    window.addEventListener('storage', syncStats);
    return () => {
      window.removeEventListener(DRIVE_STATS_UPDATED_EVENT, syncStats);
      window.removeEventListener('storage', syncStats);
    };
  }, []);

  useEffect(() => {
    setIsHamburgerOpen(false);
    setIsMoreToolsOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!isHamburgerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        setIsHamburgerOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsHamburgerOpen(false);
      }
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

  const primaryUtilityItems: UtilityItem[] = [
    onOpenSearchModal && {
      id: 'search',
      label: '全站快搜 (Ctrl+K)',
      desc: '秒搜句型、單字、故事與講義',
      icon: Search,
      accent: 'text-amber-300',
      onClick: () => onOpenSearchModal(),
    },
    onOpenBeginnerGuide && {
      id: 'beginner-guide',
      label: '學習指南',
      desc: '回音法步驟與 KK 速查表',
      icon: BookOpen,
      accent: 'text-amber-300',
      onClick: () => onOpenBeginnerGuide(),
    },
    onOpenMediaImportModal && {
      id: 'import',
      label: '導入教材',
      desc: importedCount > 0 ? `已收錄 ${importedCount} 單字` : '照片或文字一鍵轉句型',
      icon: Upload,
      accent: 'text-cyan-300',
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
      label: '免費系統聲線',
      desc: '選擇最自然的人聲並試聽',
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
  ].filter(Boolean) as UtilityItem[];

  const moreToolItems: UtilityItem[] = [
    onOpenEarGym && {
      id: 'ear-gym',
      label: '10 秒混淆音耳朵體操',
      desc: 'light/right、heat/hit 對比聽辨',
      icon: Ear,
      accent: 'text-amber-300',
      onClick: () => onOpenEarGym(),
    },
    onOpenSpeedDrill && {
      id: 'speed-drill',
      label: '30 秒搶答',
      desc: '聽音極速反應小挑戰',
      icon: Zap,
      accent: 'text-amber-300',
      onClick: () => onOpenSpeedDrill(),
    },
    onOpenMatchGameModal && {
      id: 'match-game',
      label: '閃電連線',
      desc: '中英單字快速配對',
      icon: Gamepad2,
      accent: 'text-cyan-300',
      onClick: () => onOpenMatchGameModal(),
    },
    onToggleMinimalMode && {
      id: 'minimal',
      label: isMinimal ? '退出極簡專注' : '極簡專注',
      desc: isMinimal ? '恢復頂部導覽列' : '隱藏頂部列，專心練習',
      icon: EyeOff,
      accent: isMinimal ? 'text-amber-300' : 'text-slate-300',
      active: isMinimal,
      onClick: () => onToggleMinimalMode(),
    },
    onOpenSystemHealth && {
      id: 'system-health',
      label: '晶圓系統強化監控中心',
      desc: '檢視語音與本機離線健康度',
      icon: Activity,
      accent: 'text-emerald-300',
      onClick: () => onOpenSystemHealth(),
    },
    onToggleOnlyDue && {
      id: 'weakness-radar',
      label: 'AI 弱點雷達',
      desc: dueLessonsCount > 0 ? `篩選 ${dueLessonsCount} 句到期與弱點加強` : '目前沒有到期弱點句',
      icon: Radar,
      accent: 'text-amber-300',
      active: showOnlyDueLessons,
      onClick: () => {
        setActiveTab('daily');
        onToggleOnlyDue();
      },
    },
    onOpenErrorCodeModal && {
      id: 'error-codes',
      label: 'Error Code 交接金句',
      desc: '機台常見異常代碼與報修話術',
      icon: ShieldAlert,
      accent: 'text-rose-300',
      onClick: () => onOpenErrorCodeModal(),
    },
    {
      id: 'clear-cache-and-update',
      label: '清除快取並更新',
      desc: '強制下載最新版介面（完整保留收藏與進度）',
      icon: RefreshCw,
      accent: 'text-cyan-300',
      onClick: () => {
        void (async () => {
          try {
            if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
              navigator.serviceWorker.controller?.postMessage({ type: 'CLEAR_CACHES' });
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((reg) => reg.unregister().catch(() => false)));
            }
            if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            }
          } catch {}
          window.location.reload();
        })();
      },
    },
  ].filter(Boolean) as UtilityItem[];

  const activeFiltersCount = (isMinimal ? 1 : 0) + (isReducedMotion ? 1 : 0);
  const menuBadgeCount = activeFiltersCount > 0 ? activeFiltersCount : bookmarkCount > 0 ? bookmarkCount : 0;
  const microGoalReached = todayMicroDoneCount >= dailyMicroGoal;

  const topFourTabs = [
    {
      id: 'daily',
      label: '今日',
      icon: Sparkles,
      isActive: activeTab === 'daily',
      onClick: () => {
        playSnap();
        setIsHamburgerOpen(false);
        setActiveTab('daily');
      },
    },
    {
      id: 'drive',
      label: '隨身聽',
      icon: Car,
      isActive: activeTab === 'drive' && !isStoryChannelActive,
      onClick: () => {
        playSnap();
        setIsHamburgerOpen(false);
        setIsStoryChannelActive(false);
        setActiveTab('drive');
      },
    },
    {
      id: 'stories',
      label: '故事',
      icon: Headphones,
      isActive: activeTab === 'drive' && isStoryChannelActive,
      onClick: () => {
        playSnap();
        setIsHamburgerOpen(false);
        setIsStoryChannelActive(true);
        setActiveTab('drive', 'stories');
      },
    },
    {
      id: 'bookmarks',
      label: '收藏',
      icon: BookOpen,
      isActive: activeTab === 'knowledge',
      onClick: () => {
        playSnap();
        setIsHamburgerOpen(false);
        setIsStoryChannelActive(false);
        setActiveTab('knowledge', 'bookmarks');
      },
    },
  ];

  return (
    <header
      className="bg-[#0B0F17] text-white border-b border-slate-800/90 z-40 w-full max-w-full shrink-0"
      ref={drawerRef}
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-4 w-full min-w-0 relative">
        <div className="flex items-center justify-between h-[52px] sm:h-[56px] gap-2 flex-nowrap overflow-hidden">
          {/* Left: Brand Logo + FSE Studio */}
          <button
            type="button"
            onClick={() => {
              playSnap();
              setIsStoryChannelActive(false);
              setActiveTab('daily');
            }}
            className="flex items-center gap-2 shrink-0 cursor-pointer select-none text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg py-1 pr-1 whitespace-nowrap"
            title="FSE Studio 首頁"
          >
            <FseLogo size="sm" glow={false} className="shrink-0" />
            <span className="font-black tracking-tight text-amber-300 text-sm font-sans whitespace-nowrap">
              FSE Studio
            </span>
          </button>

          {/* Center: 4 Clean Single-Row Tabs (今日 / 隨身聽 / 故事 / 收藏) */}
          <nav
            aria-label="主導覽分頁"
            className="hidden sm:flex items-center gap-1 bg-slate-900/90 border border-slate-800 rounded-xl p-1 shrink-0"
          >
            {topFourTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={tab.isActive ? 'page' : undefined}
                  onClick={tab.onClick}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    tab.isActive
                      ? 'bg-amber-400 text-slate-950 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Strictly 2 Icon Buttons (Search Ctrl+K, Menu/Settings) */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenSearchModal && (
              <button
                id="header-btn-search"
                type="button"
                aria-label="全站快搜 (Ctrl+K)"
                onClick={() => {
                  playSnap();
                  setIsHamburgerOpen(false);
                  onOpenSearchModal();
                }}
                className="min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-amber-300 border border-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                title="全站快搜與現場急救 15 句 (Ctrl+K)"
              >
                <Search className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="hidden md:inline text-[11px] font-mono text-slate-400">Ctrl+K</span>
              </button>
            )}

            <button
              id="header-btn-menu"
              type="button"
              onClick={() => {
                playSnap();
                setIsHamburgerOpen((prev) => !prev);
              }}
              aria-expanded={isHamburgerOpen}
              aria-haspopup="menu"
              aria-label="開啟選單與設定"
              className={`min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isHamburgerOpen
                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-slate-800 hover:border-amber-400/50'
              }`}
              title="選單、語音與偏好設定"
            >
              {isHamburgerOpen ? (
                <X className="w-4 h-4 shrink-0" />
              ) : (
                <Menu className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              {isOffline && !isHamburgerOpen && (
                <WifiOff className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-label="目前離線" />
              )}
            </button>
          </div>
        </div>

        {/* Unified Hamburger Slide-Down Drawer (Solid opaque #0B0F17, max-h-[85dvh] scrollable) */}
        <AnimatePresence>
          {isHamburgerOpen && (
            <motion.div
              role="menu"
              initial={{ y: -4 }}
              animate={{ y: 0 }}
              exit={{ y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute right-3 sm:right-4 top-[56px] w-[calc(100vw-24px)] sm:w-96 max-h-[80dvh] overflow-y-auto bg-[#0B0F17] border border-slate-700 rounded-2xl shadow-2xl shadow-black p-3 z-50"
            >
              {/* Quick Preferences Entry inside Menu */}
              {onOpenPreferences && (
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    setIsHamburgerOpen(false);
                    onOpenPreferences();
                  }}
                  className="w-full mb-2.5 min-h-[42px] px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Settings className="w-4 h-4 shrink-0" />
                    <span>語音、語速與偏好設定（含 QR 同步）</span>
                  </span>
                  <ChevronDown className="w-4 h-4 -rotate-90 shrink-0" />
                </button>
              )}

              {/* Quiet Learning Record Summary (Moved from Home top strip) */}
              <div className="px-2.5 py-2 mb-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono">
                <div className="flex items-center gap-2 text-slate-300 tabular-nums min-w-0 truncate">
                  <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    連勝 {streakCount} 天 · 今日 {todayMicroDoneCount}/{dailyMicroGoal}
                  </span>
                </div>
                {totalLessonsCount > 0 && (
                  <span className="text-slate-400 shrink-0 tabular-nums">
                    已練 {visitedCount}/{totalLessonsCount}
                  </span>
                )}
              </div>

              <div className="px-2 pb-1.5 mb-2 border-b border-slate-800/80 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  隨身聽累積 {driveStats.totalSentencesHeard} 句 · {getTotalDriveMinutes(driveStats)} 分鐘
                </span>
                {bookmarkCount > 0 && <span>收藏 {bookmarkCount}</span>}
              </div>

              <div className="space-y-3">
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

                {/* Group 2: Primary Tools */}
                {primaryUtilityItems.length > 0 && (
                  <div className="space-y-1">
                    <div className="px-2 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                      常用工具
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {primaryUtilityItems.map((item) => {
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
                            className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-all duration-150 active:scale-[0.98] cursor-pointer group ${
                              item.highlight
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
                )}

                {/* Group 3: Collapsible "更多工具" (Default Collapsed) */}
                {moreToolItems.length > 0 && (
                  <div className="rounded-xl bg-[#0B1120] border border-slate-800 overflow-hidden">
                    <button
                      id="header-more-tools-toggle"
                      type="button"
                      aria-expanded={isMoreToolsOpen}
                      onClick={() => {
                        playSnap();
                        setIsMoreToolsOpen((prev) => !prev);
                      }}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-900 transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-bold text-slate-300">
                        更多工具（{moreToolItems.length}）
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform ${
                          isMoreToolsOpen ? 'rotate-180 text-amber-300' : ''
                        }`}
                      />
                    </button>

                    {isMoreToolsOpen && (
                      <div
                        id="header-more-tools-panel"
                        className="px-2 pb-2 pt-1 border-t border-slate-800/80 grid grid-cols-1 gap-1"
                      >
                        {moreToolItems.map((item) => {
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
                              className={`w-full px-2.5 py-2 rounded-lg border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                                item.active
                                  ? 'bg-amber-400/15 border-amber-400/50 text-amber-200'
                                  : 'bg-slate-900/80 hover:bg-slate-800 border-slate-800 text-slate-200'
                              }`}
                            >
                              <Icon className={`w-4 h-4 shrink-0 ${item.accent}`} />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold truncate">{item.label}</div>
                                <div className="text-[11px] text-slate-400 truncate">{item.desc}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
