import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  Film,
  Headphones,
  Infinity as InfinityIcon,
  Loader2,
  Maximize2,
  Mic,
  Moon,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  DriveMiniStory,
  DriveMiniStoryProtagonist,
  DriveMiniStoryTheme,
  StoryBatchTopicId,
} from '../types';
import {
  getAdaptedSceneDetails,
  MINI_STORY_THEME_META,
  STORY_BATCH_TOPICS,
} from '../data/driveMiniStories';
import { speakEnglish } from '../utils/speech';
import { playClickSound } from '../utils/audioEffects';

export type MiniStoryCatalogFilter = 'all' | DriveMiniStoryTheme | 'ai';

interface DriveMiniStoryPanelProps {
  stories: DriveMiniStory[];
  activeStoryIndex: number;
  isPlaying: boolean;
  activeRound: 1 | 2;
  activeSceneIndex: number;
  stepPrompt: string;
  countdownSec: number | null;
  protagonist: DriveMiniStoryProtagonist;
  isBedtimeMode: boolean;
  isGeneratingStory: boolean;
  generateMessage: string | null;
  selectedGenerateTheme: DriveMiniStoryTheme;
  infiniteStoryMode: boolean;
  isPreloadingNextStory: boolean;
  preloadedNextTitle: string | null;
  selectedBatchTopic: StoryBatchTopicId;
  isGeneratingBatch: boolean;
  isRadioMixMode: boolean;
  radioSegmentLabel?: string;
  onToggleInfiniteStoryMode: () => void;
  onChangeBatchTopic: (topic: StoryBatchTopicId) => void;
  onGenerateBatch3Stories: () => void;
  onToggleRadioMixMode: () => void;
  onChangeProtagonist: (next: DriveMiniStoryProtagonist) => void;
  onToggleBedtimeMode: () => void;
  onChangeGenerateTheme: (theme: DriveMiniStoryTheme) => void;
  onGenerateNewStory: () => void;
  onSelectStory: (index: number, autoPlay?: boolean) => void;
  onTogglePlayPause: () => void;
  onJumpToScene: (sceneIndex: number) => void;
  onOpenHud: () => void;
}

export const DriveMiniStoryPanel: React.FC<DriveMiniStoryPanelProps> = ({
  stories,
  activeStoryIndex,
  isPlaying,
  activeRound,
  activeSceneIndex,
  stepPrompt,
  countdownSec,
  protagonist,
  isBedtimeMode,
  isGeneratingStory,
  generateMessage,
  selectedGenerateTheme,
  infiniteStoryMode,
  isPreloadingNextStory,
  preloadedNextTitle,
  selectedBatchTopic,
  isGeneratingBatch,
  isRadioMixMode,
  radioSegmentLabel,
  onToggleInfiniteStoryMode,
  onChangeBatchTopic,
  onGenerateBatch3Stories,
  onToggleRadioMixMode,
  onChangeProtagonist,
  onToggleBedtimeMode,
  onChangeGenerateTheme,
  onGenerateNewStory,
  onSelectStory,
  onTogglePlayPause,
  onJumpToScene,
  onOpenHud,
}) => {
  const [catalogFilter, setCatalogFilter] = useState<MiniStoryCatalogFilter>('all');
  const [isKeywordRetellMode, setIsKeywordRetellMode] = useState<boolean>(false);
  const [revealedSceneMap, setRevealedSceneMap] = useState<Record<number, boolean>>({});

  const safeIdx = stories.length > 0 ? Math.min(activeStoryIndex, stories.length - 1) : 0;
  const activeStory = stories[safeIdx] || stories[0];
  const activeScene = activeStory?.scenes?.[activeSceneIndex] || activeStory?.scenes?.[0];

  // Reset per-scene answer reveals when switching to another story
  useEffect(() => {
    setRevealedSceneMap({});
  }, [activeStory?.id]);

  const aiStoriesCount = useMemo(
    () => stories.filter((s) => Boolean(s.isDailyAi)).length,
    [stories]
  );

  const filteredStoryEntries = useMemo(() => {
    return stories
      .map((story, originalIndex) => ({ story, originalIndex }))
      .filter(({ story }) => {
        if (catalogFilter === 'all') return true;
        if (catalogFilter === 'ai') return Boolean(story.isDailyAi);
        return story.theme === catalogFilter;
      });
  }, [stories, catalogFilter]);

  const [isBrowserOffline, setIsBrowserOffline] = useState<boolean>(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  useEffect(() => {
    const syncNetworkStatus = () => {
      setIsBrowserOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    };
    syncNetworkStatus();
    window.addEventListener('online', syncNetworkStatus);
    window.addEventListener('offline', syncNetworkStatus);
    return () => {
      window.removeEventListener('online', syncNetworkStatus);
      window.removeEventListener('offline', syncNetworkStatus);
    };
  }, []);

  // 嚴格比照每日更新中樞：只要 navigator.onLine !== false，絕不預先鎖死為灰階停用
  const isTrueOffline = isBrowserOffline && typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!activeStory || !activeScene) return null;

  const activeAdapted = getAdaptedSceneDetails(activeScene, protagonist);
  const storyKeywords =
    activeStory.keywordsZh && activeStory.keywordsZh.length === 4
      ? activeStory.keywordsZh
      : activeStory.scenes.map((sc, i) => sc.keywordZh || `第${i + 1}幕`);
  const anyRevealed = Object.values(revealedSceneMap).some(Boolean);

  return (
    <div
      id="drive-mini-story-library"
      className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto pr-0.5 text-left"
    >
      {/* Top Bar: Header + Bedtime 3-Min Mode + AI Theme Generator + HUD Shortcut */}
      <div className="shrink-0 rounded-2xl bg-slate-900/90 border border-slate-800 px-3 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5 whitespace-nowrap">
              <Headphones className="w-4 h-4 text-amber-400 shrink-0" />
              <span>有聲迷你故事館</span>
            </span>
            <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
              ({stories.length} 篇 · 雙輪過電影)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* 📻 電台綜合模式：故事 → 2 題快問快答 → 雙速衝擊 → 下一篇故事 */}
            <button
              id="drive-story-btn-radio-mix"
              type="button"
              aria-pressed={isRadioMixMode}
              onClick={onToggleRadioMixMode}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isRadioMixMode
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/25'
                  : 'bg-slate-950 hover:bg-slate-800 border-amber-500/45 text-amber-200'
              }`}
              title="迷你故事 → 2 題快問快答抽考 → 雙速聽力衝擊 → 下一篇故事，打破單調像聽英文廣播電台"
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>{isRadioMixMode ? '📻 電台綜合中' : '📻 電台綜合'}</span>
            </button>

            {/* ♾️ 無限連續故事模式（第 3 幕靜默預載全新下一篇） */}
            <button
              id="drive-story-btn-infinite"
              type="button"
              aria-pressed={infiniteStoryMode}
              onClick={() => {
                playClickSound();
                onToggleInfiniteStoryMode();
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                infiniteStoryMode
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
                  : 'bg-slate-950 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
              title="開啟後播到第 3 幕自動背景預先生成全新下一篇故事，長途開幾小時都聽不完"
            >
              <InfinityIcon className="w-3.5 h-3.5 shrink-0" />
              <span>♾️ 無限續寫：{infiniteStoryMode ? '開' : '關'}</span>
            </button>

            {/* Feature 4: 🌙 睡前 3 分鐘助眠模式 */}
            <button
              id="drive-btn-bedtime-3min"
              type="button"
              aria-pressed={isBedtimeMode}
              onClick={onToggleBedtimeMode}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isBedtimeMode
                  ? 'bg-indigo-400 text-slate-950 border-indigo-300 shadow-md shadow-indigo-500/30'
                  : 'bg-indigo-950/70 hover:bg-indigo-900/70 border-indigo-500/45 text-indigo-200'
              }`}
              title="0.85x 柔聲語速、關閉叮咚提示音、播完今日 1 篇（約 2–3 分鐘）自動靜音停止"
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              <span>{isBedtimeMode ? '🌙 睡前模式中 (0.85x·1篇即停)' : '🌙 睡前 3 分鐘'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenHud}
              className="min-h-[32px] px-2.5 py-1 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-300 text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="以純黑防眩光行車安全 HUD 播放本篇迷你故事"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              <span>純黑 HUD</span>
            </button>
          </div>
        </div>

        {(isPreloadingNextStory || preloadedNextTitle || (isRadioMixMode && radioSegmentLabel)) && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            {isRadioMixMode && radioSegmentLabel && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/45 text-amber-200">
                📻 節目進度：{radioSegmentLabel}
              </span>
            )}
            {isPreloadingNextStory && (
              <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/45 text-cyan-200 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                <span>♾️ 背景正為你靜默續寫下一篇全新故事…</span>
              </span>
            )}
            {!isPreloadingNextStory && preloadedNextTitle && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/45 text-emerald-200">
                ♾️ 下一篇已預載就緒：《{preloadedNextTitle}》
              </span>
            )}
          </div>
        )}

        {/* 🎲 選題材一次連生 3 篇故事（6 大快速題材） */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            <span className="text-[11px] font-black text-amber-300 whitespace-nowrap mr-0.5">
              🎲 選題材連生 3 篇：
            </span>
            {STORY_BATCH_TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  onChangeBatchTopic(topic.id);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedBatchTopic === topic.id
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                {topic.emoji} {topic.label}
              </button>
            ))}
          </div>

          <button
            id="drive-btn-generate-batch-3"
            type="button"
            disabled={isGeneratingBatch || isTrueOffline}
            onClick={onGenerateBatch3Stories}
            className={`min-h-[30px] px-3 py-1 rounded-xl text-[11px] font-black border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              isGeneratingBatch || isTrueOffline
                ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-cyan-300 cursor-pointer shadow-sm shadow-cyan-500/20'
            }`}
            title={
              isTrueOffline
                ? '離線時無法批次生成，本機 30 篇故事與已存故事皆可離線收聽'
                : '依所選題材一次連續生成 3 篇全新不重複故事，並存入本機故事館離線也能聽'
            }
          >
            {isGeneratingBatch ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{isGeneratingBatch ? '正在連生 3 篇新故事…' : '🎲 一次連生 3 篇故事'}</span>
          </button>
        </div>

        {/* AI Story Generator Row (4 Themes + Single Generate Button) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-slate-800/80">
          <div className="inline-flex flex-wrap items-center rounded-xl bg-slate-950 p-0.5 border border-slate-800 gap-0.5">
            {(['cleanroom', 'workplace', 'daily', 'moto'] as DriveMiniStoryTheme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  playClickSound();
                  onChangeGenerateTheme(t);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedGenerateTheme === t
                    ? 'bg-cyan-400 text-slate-950 font-black'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {MINI_STORY_THEME_META[t].shortLabel}
              </button>
            ))}
          </div>

          <button
            id="drive-btn-generate-ai-story"
            type="button"
            disabled={isGeneratingStory || isTrueOffline}
            onClick={onGenerateNewStory}
            className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[11px] font-black border flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              isGeneratingStory || isTrueOffline
                ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-300 cursor-pointer shadow-sm shadow-amber-500/20'
            }`}
            title={
              isTrueOffline
                ? '目前無網路連線，離線仍可暢聽 30 篇內建故事'
                : '使用 Gemini AI 依所選主題即刻編寫 1 篇全新 4 幕雙語故事'
            }
          >
            {isGeneratingStory ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{isGeneratingStory ? 'AI 編劇寫作中...' : '✨ AI 再寫 1 篇'}</span>
          </button>
        </div>
      </div>

      {generateMessage && (
        <div className="shrink-0 px-3 py-2 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-200 text-xs font-bold">
          {generateMessage}
        </div>
      )}

      {/* Active Story Theater Card */}
      <div className="shrink-0 rounded-2xl bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 border border-slate-800 p-3 sm:p-4 space-y-3 shadow-xl">
        {/* Story Title & Play Controls */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {activeStory.isDailyAi ? (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-400/20 text-amber-300 border border-amber-400/50">
                  {activeStory.dailyTag || '✨ 今日新故事'}
                </span>
              ) : activeStory.isDailyFeatured ? (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/45">
                  {activeStory.dailyTag || '📅 今日精選'}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
                  {activeStory.themeLabel}
                </span>
              )}
              <span className="text-[11px] font-mono text-slate-400">
                {activeStory.durationLabel} · 4 幕 4 句
              </span>
              {isBedtimeMode && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-indigo-500/25 text-indigo-200 border border-indigo-400/50">
                  🌙 0.85x 靜音助眠
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-black font-mono border ${
                  activeRound === 2
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45'
                    : 'bg-amber-400/15 text-amber-200 border-amber-400/40'
                }`}
              >
                {activeRound === 1
                  ? `第 1 輪說書 · 第 ${activeSceneIndex + 1}/4 幕`
                  : `🎬 第 2 輪過電影 · ${activeSceneIndex + 1}/4`}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-white leading-snug">
              《{activeStory.title}》
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">{activeStory.summaryZh}</p>
          </div>

          <button
            type="button"
            onClick={onTogglePlayPause}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md shadow-amber-500/20"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-slate-950" />
                <span>暫停故事</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isBedtimeMode ? '睡前播放' : '開始聽故事'}</span>
              </>
            )}
          </button>
        </div>

        {/* Feature 2 (🔄 換主角改編) + Feature 3 (🧩 4 關鍵詞複述) Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          {/* Protagonist Switch */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 whitespace-nowrap">
              <RefreshCw className="w-3 h-3 text-cyan-400 shrink-0" />
              <span>換主角改編：</span>
            </span>
            <div
              className="inline-flex items-center rounded-xl bg-slate-950 p-0.5 border border-slate-800"
              role="group"
              aria-label="換主角改編開關"
            >
              {(
                [
                  { id: 'original', label: '原句' },
                  { id: 'I', label: 'I 我' },
                  { id: 'We', label: 'We 我們' },
                ] as Array<{ id: DriveMiniStoryProtagonist; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  id={`story-protagonist-${opt.id}`}
                  type="button"
                  aria-pressed={protagonist === opt.id}
                  onClick={() => {
                    playClickSound();
                    onChangeProtagonist(opt.id);
                    const previewEn = getAdaptedSceneDetails(activeScene, opt.id).english;
                    if (!isPlaying && previewEn) {
                      speakEnglish(previewEn, isBedtimeMode ? 0.85 : 0.92);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    protagonist === opt.id
                      ? 'bg-amber-400 text-slate-950 font-black'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Keyword Retell Toggle */}
          <div className="flex items-center gap-1.5">
            <button
              id="drive-btn-keyword-retell"
              type="button"
              aria-pressed={isKeywordRetellMode}
              onClick={() => {
                playClickSound();
                setIsKeywordRetellMode((prev) => {
                  const next = !prev;
                  if (next) setRevealedSceneMap({});
                  return next;
                });
              }}
              className={`min-h-[30px] px-2.5 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isKeywordRetellMode
                  ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-sm shadow-emerald-500/20'
                  : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
              }`}
              title="隱藏全部 4 句英文，只看 4 個中文關鍵詞開口複述並單幕自檢"
            >
              {isKeywordRetellMode ? (
                <EyeOff className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Eye className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>🧩 關鍵詞複述：{isKeywordRetellMode ? '開' : '關'}</span>
            </button>

            {isKeywordRetellMode && anyRevealed && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setRevealedSceneMap({});
                }}
                className="min-h-[30px] px-2 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>重藏答案</span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Keyword Retell Arrow Strip (Always visible in Retell Mode, compact cue otherwise) */}
        <div
          className={`rounded-xl px-3 py-2 border flex flex-wrap items-center gap-1.5 ${
            isKeywordRetellMode
              ? 'bg-emerald-950/40 border-emerald-500/45'
              : 'bg-slate-950/70 border-slate-800/80'
          }`}
        >
          <span className="text-[11px] font-black text-emerald-300 whitespace-nowrap mr-1">
            🧩 4 關鍵詞脈絡：
          </span>
          {storyKeywords.map((kw, kIdx) => {
            const isCurrentKw = kIdx === activeSceneIndex;
            return (
              <React.Fragment key={`${activeStory.id}-kw-${kIdx}`}>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onJumpToScene(kIdx);
                  }}
                  className={`px-2 py-0.5 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap ${
                    isCurrentKw
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-emerald-400/60'
                  }`}
                >
                  {kIdx + 1}. {kw}
                </button>
                {kIdx < storyKeywords.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Live Step Banner / Round 2 Movie Banner / 2.5s Countdown */}
        <div
          className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-xs ${
            countdownSec !== null
              ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200 font-black'
              : activeRound === 2
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200 font-black'
              : 'bg-slate-900/90 border-slate-800 text-amber-200 font-bold'
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            {countdownSec !== null ? (
              <Mic className="w-4 h-4 text-cyan-300 shrink-0" />
            ) : activeRound === 2 ? (
              <Film className="w-4 h-4 text-emerald-300 shrink-0" />
            ) : (
              <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span className="truncate">
              {activeRound === 2 && isPlaying
                ? '🎬 閉眼過電影，你一定全聽得懂 — 4 句純英連播中'
                : stepPrompt}
            </span>
          </span>
          {countdownSec !== null && (
            <span className="px-2 py-0.5 rounded-lg bg-cyan-400 text-slate-950 font-mono font-black text-xs tabular-nums shrink-0">
              {countdownSec}s 跟說
            </span>
          )}
        </div>

        {/* 4-Scene Interactive Script Timeline */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {activeStory.scenes.map((scene, sIdx) => {
            const isCurrentScene = sIdx === activeSceneIndex;
            const adapted = getAdaptedSceneDetails(scene, protagonist);
            const isHiddenByRetell = isKeywordRetellMode && !revealedSceneMap[sIdx];

            return (
              <div
                key={`${activeStory.id}-scene-${scene.sceneIndex}`}
                onClick={() => {
                  if (!isKeywordRetellMode) {
                    playClickSound();
                    onJumpToScene(sIdx);
                  }
                }}
                className={`rounded-xl p-2.5 border transition-colors ${
                  isKeywordRetellMode ? '' : 'cursor-pointer'
                } ${
                  isCurrentScene
                    ? 'bg-amber-400/12 border-amber-400/75 shadow-md shadow-amber-500/10'
                    : 'bg-slate-900/70 border-slate-800/90 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded shrink-0 ${
                        isCurrentScene
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      第 {scene.sceneIndex} 幕
                    </span>
                    <span className="text-[11px] font-black text-emerald-300 truncate">
                      {scene.keywordZh || storyKeywords[sIdx]}
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-400 shrink-0">
                      {scene.speakerRole === 'partner' ? '搭檔聲線' : '主角聲線'}
                    </span>
                  </div>

                  {isKeywordRetellMode ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playClickSound();
                        setRevealedSceneMap((prev) => ({ ...prev, [sIdx]: true }));
                        speakEnglish(adapted.english, isBedtimeMode ? 0.85 : 0.9);
                      }}
                      className={`px-2 py-0.5 rounded-lg border text-[10px] font-black flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                        revealedSceneMap[sIdx]
                          ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                          : 'bg-emerald-400 text-slate-950 border-emerald-300 hover:bg-emerald-300'
                      }`}
                    >
                      <Volume2 className="w-3 h-3 shrink-0" />
                      <span>{revealedSceneMap[sIdx] ? '重聽發音' : '看答案＋發音'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playClickSound();
                        speakEnglish(adapted.english, isBedtimeMode ? 0.85 : 0.85);
                      }}
                      className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer shrink-0"
                      title="單獨聽這句英文"
                      aria-label={`朗讀第 ${scene.sceneIndex} 幕英文`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed mb-1.5">
                  {scene.narrationZh}
                </p>

                {isHiddenByRetell ? (
                  <div className="rounded-lg bg-slate-950/90 border border-dashed border-emerald-500/40 px-2.5 py-2 text-center space-y-1">
                    <div className="text-xs font-black text-emerald-200">
                      提示詞：「{scene.keywordZh || storyKeywords[sIdx]}」
                    </div>
                    <div className="text-[11px] text-slate-400">
                      先看中文關鍵詞開口說英文，再按右上「看答案＋發音」自檢
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="font-en text-sm sm:text-base font-black text-white leading-snug">
                      {adapted.english}
                    </div>
                    <div className="text-xs font-bold text-amber-300">{scene.chinese}</div>
                    {adapted.stressText && (
                      <div className="text-[10px] font-mono text-emerald-300/90 leading-snug">
                        重音：{adapted.stressText}
                      </div>
                    )}
                    <div className="text-[10px] font-mono text-cyan-300/90 flex flex-wrap gap-x-2 gap-y-0.5 leading-snug">
                      {adapted.kk && <span>{adapted.kk}</span>}
                      {adapted.phonetic && <span className="text-slate-300">{adapted.phonetic}</span>}
                    </div>
                    {adapted.zhuyin && (
                      <div className="text-[10px] text-slate-400 leading-snug">
                        注音：{adapted.zhuyin}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 5-Category Story Catalog Selector */}
      <div className="shrink-0 space-y-2 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-slate-300">
            選擇故事篇目（每日 00:00 自動輪換精選）
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: `全部 (${stories.length})` },
                { id: 'cleanroom', label: '無塵室' },
                { id: 'workplace', label: '原廠溝通' },
                { id: 'daily', label: '生活通勤' },
                { id: 'moto', label: '重機週末' },
                { id: 'ai', label: `✨ AI 今日新故事 (${aiStoriesCount})` },
              ] as Array<{ id: MiniStoryCatalogFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  setCatalogFilter(f.id);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  catalogFilter === f.id
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredStoryEntries.length === 0 ? (
          <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4 text-center text-xs text-slate-400">
            {catalogFilter === 'ai'
              ? '目前還沒有 AI 生成的新故事，點擊上方「✨ AI 再寫一篇新故事」立即創作！'
              : '此分類暫無故事'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {filteredStoryEntries.map(({ story, originalIndex }) => {
              const isSelected = originalIndex === safeIdx;
              const kws =
                story.keywordsZh && story.keywordsZh.length === 4
                  ? story.keywordsZh
                  : story.scenes.map((s) => s.keywordZh || '');
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onSelectStory(originalIndex, true);
                  }}
                  className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                    isSelected
                      ? 'bg-amber-400/15 border-amber-400 text-white'
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-600 text-slate-200'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`text-[10px] font-black px-1.5 py-0.5 rounded whitespace-nowrap ${
                          story.isDailyAi
                            ? 'bg-amber-400/20 text-amber-300'
                            : story.isDailyFeatured
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-cyan-300'
                        }`}
                      >
                        {story.isDailyAi
                          ? story.dailyTag || '✨ 今日新故事'
                          : story.isDailyFeatured
                          ? story.dailyTag || '📅 今日精選'
                          : story.themeLabel}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                        #{originalIndex + 1}
                      </span>
                    </div>
                    <div className="text-xs font-black leading-snug line-clamp-1">
                      《{story.title}》
                    </div>
                    <div className="text-[10px] font-bold text-emerald-300/90 line-clamp-1">
                      {kws.filter(Boolean).join(' → ')}
                    </div>
                    <div className="text-[11px] text-slate-400 line-clamp-2 leading-snug">
                      {story.summaryZh}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
