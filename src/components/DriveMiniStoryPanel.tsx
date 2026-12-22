import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Trophy,
  Volume2,
} from 'lucide-react';
import {
  DriveMiniStory,
  DriveMiniStoryProtagonist,
  DriveMiniStoryTheme,
  StoryBatchTopicId,
} from '../types';
import {
  canAdaptSceneProtagonist,
  getAdaptedSceneDetails,
  MINI_STORY_THEME_META,
  STORY_BATCH_TOPICS,
} from '../data/driveMiniStories';
import { speakEnglish, stopAllSpeech } from '../utils/speech';
import {
  playClickSound,
  playDriveSpeakStartCue,
  playSuccessChime,
} from '../utils/audioEffects';
import { DialogueRolePlayStage } from './DialogueRolePlayStage';
import { InteractiveLearningModePanel } from './InteractiveLearningModePanel';
import { SentenceDomain } from '../utils/interactiveChunkBuilder';
import {
  SPEECH_RATE_CONFIG,
  formatStorySceneBadge,
  getStorySceneCount,
} from '../data/ssotAppConfig';
import { StoryThreeStepBar } from './StoryThreeStepBar';

const FLUENCY_ROUNDS = [
  {
    round: 1,
    seconds: 20,
    title: '第 1 輪（20 秒）',
    guidance: '慢慢看詞順完全部段落，不用急，先把故事脈絡說出來。',
    badgeClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50',
    ringColor: '#22d3ee',
  },
  {
    round: 2,
    seconds: 15,
    title: '第 2 輪（15 秒）',
    guidance: '減少停頓再講一遍，語氣比剛才更順一點！',
    badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/50',
    ringColor: '#fbbf24',
  },
  {
    round: 3,
    seconds: 10,
    title: '第 3 輪（10 秒）',
    guidance: '最後衝刺！流利脫口說完整篇故事就立刻過關慶祝！',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    ringColor: '#34d399',
  },
] as const;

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
  const [isDialogueRolePlayMode, setIsDialogueRolePlayMode] = useState<boolean>(false);

  // Feature 4: 20→15→10 秒流利度三輪挑戰（Paul Nation 4-3-2 迷你版）
  const [isFluencyMode, setIsFluencyMode] = useState<boolean>(false);
  const [fluencyRoundIdx, setFluencyRoundIdx] = useState<number>(0); // 0 -> 20s, 1 -> 15s, 2 -> 10s
  const [fluencyPhase, setFluencyPhase] = useState<'ready' | 'running' | 'paused' | 'celebrate'>('ready');
  const [fluencyMsLeft, setFluencyMsLeft] = useState<number>(FLUENCY_ROUNDS[0].seconds * 1000);

  const safeIdx = stories.length > 0 ? Math.min(activeStoryIndex, stories.length - 1) : 0;
  const activeStory = stories[safeIdx] || stories[0];
  const activeScene = activeStory?.scenes?.[activeSceneIndex] || activeStory?.scenes?.[0];

  const sceneCardRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Smoothly auto-scroll active scene into viewport center when story playback advances
  useEffect(() => {
    if (!isPlaying) return;
    const el = sceneCardRefs.current[activeSceneIndex];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeSceneIndex, isPlaying, activeStory?.id]);

  // Reset per-scene answer reveals & fluency challenge when switching to another story
  useEffect(() => {
    setRevealedSceneMap({});
    setFluencyRoundIdx(0);
    setFluencyPhase('ready');
    setFluencyMsLeft(FLUENCY_ROUNDS[0].seconds * 1000);
  }, [activeStory?.id]);

  // Smooth 100ms rhythm halo timer for 20→15→10s fluency rounds (no fail state, gentle positive progression)
  useEffect(() => {
    if (!isFluencyMode || fluencyPhase !== 'running') return;
    const tick = window.setInterval(() => {
      setFluencyMsLeft((prev) => {
        if (prev <= 100) {
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => window.clearInterval(tick);
  }, [isFluencyMode, fluencyPhase]);

  // Auto-advance smoothly when a round finishes
  useEffect(() => {
    if (!isFluencyMode || fluencyPhase !== 'running' || fluencyMsLeft > 0) return;
    if (fluencyRoundIdx < FLUENCY_ROUNDS.length - 1) {
      const nextRound = fluencyRoundIdx + 1;
      playDriveSpeakStartCue();
      setFluencyRoundIdx(nextRound);
      setFluencyMsLeft(FLUENCY_ROUNDS[nextRound].seconds * 1000);
    } else {
      playSuccessChime();
      setFluencyPhase('celebrate');
    }
  }, [isFluencyMode, fluencyPhase, fluencyMsLeft, fluencyRoundIdx]);

  const handleToggleFluencyMode = () => {
    playClickSound();
    setIsFluencyMode((prev) => {
      const next = !prev;
      if (next) {
        if (isPlaying) {
          onTogglePlayPause();
        }
        setIsKeywordRetellMode(false);
        setIsDialogueRolePlayMode(false);
        setFluencyRoundIdx(0);
        setFluencyMsLeft(FLUENCY_ROUNDS[0].seconds * 1000);
        setFluencyPhase('running');
        playDriveSpeakStartCue();
      } else {
        setFluencyPhase('ready');
      }
      return next;
    });
  };

  const handleAdvanceFluencyRound = () => {
    playClickSound();
    if (fluencyRoundIdx < FLUENCY_ROUNDS.length - 1) {
      const nextRound = fluencyRoundIdx + 1;
      playDriveSpeakStartCue();
      setFluencyRoundIdx(nextRound);
      setFluencyMsLeft(FLUENCY_ROUNDS[nextRound].seconds * 1000);
      setFluencyPhase('running');
    } else {
      playSuccessChime();
      setFluencyPhase('celebrate');
    }
  };

  const handleRestartFluency = () => {
    playDriveSpeakStartCue();
    setFluencyRoundIdx(0);
    setFluencyMsLeft(FLUENCY_ROUNDS[0].seconds * 1000);
    setFluencyPhase('running');
  };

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
      className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto pr-0.5 pb-28 text-left"
    >
      {/* Top Bar: Header + Bedtime 3-Min Mode + AI Theme Generator + HUD Shortcut */}
      <div className="shrink-0 rounded-2xl bg-slate-900/90 border border-slate-800 px-3 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5 whitespace-nowrap">
              <Headphones className="w-4 h-4 text-amber-400 shrink-0" />
              <span>有聲迷你故事館</span>
            </span>
            <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
              ({stories.length} 篇 · 雙輪過電影＋雙人實戰對話)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* 電台綜合模式 */}
            <button
              id="drive-story-btn-radio-mix"
              type="button"
              aria-pressed={isRadioMixMode}
              onClick={onToggleRadioMixMode}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isRadioMixMode
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/25'
                  : 'bg-slate-950 hover:bg-slate-800 border-amber-500/45 text-amber-200'
              }`}
              title="迷你故事 → 2 題快問快答抽考 → 雙速聽力衝擊 → 下一篇故事，打破單調像聽英文廣播電台"
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>{isRadioMixMode ? '電台綜合中' : '電台綜合'}</span>
            </button>

            {/* 無限連續故事模式 */}
            <button
              id="drive-story-btn-infinite"
              type="button"
              aria-pressed={infiniteStoryMode}
              onClick={() => {
                playClickSound();
                onToggleInfiniteStoryMode();
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                infiniteStoryMode
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
                  : 'bg-slate-950 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
              title="開啟後播到第 3 幕自動背景預先生成全新下一篇故事，長途開幾小時都聽不完"
            >
              <InfinityIcon className="w-3.5 h-3.5 shrink-0" />
              <span>無限續寫：{infiniteStoryMode ? '開' : '關'}</span>
            </button>

            {/* 睡前 3 分鐘助眠模式 */}
            <button
              id="drive-btn-bedtime-3min"
              type="button"
              aria-pressed={isBedtimeMode}
              onClick={onToggleBedtimeMode}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isBedtimeMode
                  ? 'bg-indigo-400 text-slate-950 border-indigo-300 shadow-md shadow-indigo-500/30'
                  : 'bg-indigo-950/70 hover:bg-indigo-900/70 border-indigo-500/45 text-indigo-200'
              }`}
              title="0.68x 柔聲語速、關閉叮咚提示音、播完今日 1 篇（約 2–3 分鐘）自動靜音停止"
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              <span>{isBedtimeMode ? '睡前模式中 (0.68x·1篇即停)' : '睡前 3 分鐘'}</span>
            </button>
          </div>
        </div>

        {(isPreloadingNextStory || preloadedNextTitle || (isRadioMixMode && radioSegmentLabel)) && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            {isRadioMixMode && radioSegmentLabel && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/45 text-amber-200">
                節目進度：{radioSegmentLabel}
              </span>
            )}
            {isPreloadingNextStory && (
              <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/45 text-cyan-200 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                <span>背景正為你靜默續寫下一篇全新故事…</span>
              </span>
            )}
            {!isPreloadingNextStory && preloadedNextTitle && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/45 text-emerald-200">
                下一篇已預載就緒：《{preloadedNextTitle}》
              </span>
            )}
          </div>
        )}

        {/* 選題材一次連生 3 篇故事（6 大快速題材） */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            <span className="text-xs font-black text-amber-300 whitespace-nowrap mr-0.5">
              選題材連生 3 篇：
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
                {topic.label}
              </button>
            ))}
          </div>

          <button
            id="drive-btn-generate-batch-3"
            type="button"
            disabled={isGeneratingBatch || isTrueOffline}
            onClick={onGenerateBatch3Stories}
            className={`min-h-[30px] px-3 py-1 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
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
            <span>{isGeneratingBatch ? '正在連生 3 篇新故事…' : '一次連生 3 篇故事'}</span>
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
            className={`min-h-[30px] px-2.5 py-1 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-colors whitespace-nowrap ${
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
            <span>{isGeneratingStory ? 'AI 編劇寫作中...' : 'AI 再寫 1 篇'}</span>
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
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
                {activeStory.themeLabel}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-black font-mono border ${
                  activeRound === 2
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45'
                    : 'bg-amber-400/15 text-amber-200 border-amber-400/40'
                }`}
              >
                {activeRound === 1
                  ? `說書 · ${formatStorySceneBadge(activeSceneIndex, getStorySceneCount(activeStory))}`
                  : `過電影 · ${formatStorySceneBadge(activeSceneIndex, getStorySceneCount(activeStory))}`}
              </span>
              <span className="text-xs font-mono text-slate-400">
                {activeStory.durationLabel}{isBedtimeMode ? ' · 靜音助眠' : ''}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-white leading-snug">
              《{activeStory.title}》
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">{activeStory.summaryZh}</p>
          </div>

          <div
            className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-black flex items-center gap-2 shrink-0 ${
              isPlaying
                ? 'bg-amber-400/20 border-amber-400/60 text-amber-200'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <Volume2 className={`w-4 h-4 shrink-0 ${isPlaying ? 'text-amber-300' : 'text-slate-400'}`} />
            <span>
              {isPlaying
                ? `播音中 · ${formatStorySceneBadge(activeSceneIndex, getStorySceneCount(activeStory))}`
                : '按下方「播放」開始'}
            </span>
          </div>
        </div>

        {/* 故事 3 步驟流程條（隨播放進度自動亮起對應階段，把英文綁定動作記憶） */}
        <StoryThreeStepBar
          currentIndex={activeSceneIndex}
          totalSteps={getStorySceneCount(activeStory)}
          themeOrDomain={activeStory.theme}
          onSelectStage={(stageIdx) => {
            const total = getStorySceneCount(activeStory);
            if (total <= 0) return;
            playClickSound();
            const targetScene =
              stageIdx === 0 ? 0 : stageIdx === 2 ? Math.max(0, total - 1) : Math.min(1, total - 1);
            onJumpToScene(targetScene);
          }}
        />

        {/* Active Scene Large Car-Readable Hero Spotlight (Karaoke Bilingual Sync + 5 Interactive Learning Modes) */}
        {!isKeywordRetellMode && !isFluencyMode && activeScene && (() => {
          const heroAdapted = getAdaptedSceneDetails(activeScene, protagonist);
          const storyDomain: SentenceDomain =
            activeStory.theme === 'cleanroom' || activeStory.theme === 'workplace'
              ? 'fab'
              : activeStory.theme === 'moto'
              ? 'hobby'
              : 'life';
          const nextScene =
            activeStory.scenes[activeSceneIndex + 1] || activeStory.scenes[0];
          const nextAdapted = nextScene ? getAdaptedSceneDetails(nextScene, protagonist) : null;
          const dialoguePair =
            nextAdapted && nextScene !== activeScene
              ? [
                  {
                    speaker: 'A' as const,
                    speakerLabel: `第 ${activeSceneIndex + 1} 幕（系統朗讀 A）`,
                    en: heroAdapted.english,
                    zh: heroAdapted.chinese,
                  },
                  {
                    speaker: 'B' as const,
                    speakerLabel: `第 ${((activeSceneIndex + 1) % activeStory.scenes.length) + 1} 幕（換你接力 B）`,
                    en: nextAdapted.english,
                    zh: nextAdapted.chinese,
                  },
                ]
              : undefined;

          return (
            <div className="rounded-2xl bg-slate-950/90 border border-amber-400/40 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-xs sm:text-sm font-black font-mono">
                  現在播放 · {formatStorySceneBadge(activeSceneIndex, getStorySceneCount(activeStory))}
                </span>
                <span className="text-xs sm:text-sm text-slate-300 font-bold">
                  {activeScene.speakerRole === 'partner' ? '搭檔聲線' : '主角聲線'}
                </span>
              </div>
              {activeScene.narrationZh && (
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                  {activeScene.narrationZh}
                </p>
              )}
              <InteractiveLearningModePanel
                english={heroAdapted.english}
                chinese={heroAdapted.chinese}
                kk={heroAdapted.kk}
                phonetic={heroAdapted.phonetic}
                domain={storyDomain}
                dialogueLines={dialoguePair}
                isParentPlaying={isPlaying}
              />
            </div>
          );
        })()}

        {/* Feature 2 (換主角改編) + Feature 3 (4 關鍵詞複述) Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          {/* Protagonist Switch */}
          {(() => {
            const isAdaptable = canAdaptSceneProtagonist(activeScene);
            return (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs sm:text-sm font-bold text-slate-300 flex items-center gap-1 whitespace-nowrap">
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
                  ).map((opt) => {
                    const isDisabled = !isAdaptable && opt.id !== 'original';
                    const isSelected = isAdaptable ? protagonist === opt.id : opt.id === 'original';
                    return (
                      <button
                        key={opt.id}
                        id={`story-protagonist-${opt.id}`}
                        type="button"
                        disabled={isDisabled}
                        aria-pressed={isSelected}
                        title={
                          isDisabled
                            ? '本句為固定問句／狀態句，保留原句最自然'
                            : `切換為「${opt.label}」視角`
                        }
                        onClick={() => {
                          if (isDisabled) return;
                          playClickSound();
                          stopAllSpeech();
                          onChangeProtagonist(opt.id);
                          const previewEn = getAdaptedSceneDetails(activeScene, opt.id).english;
                          if (!isPlaying && previewEn) {
                            speakEnglish(
                              previewEn,
                              isBedtimeMode ? SPEECH_RATE_CONFIG.BEDTIME : SPEECH_RATE_CONFIG.COMFORT_DRIVE
                            );
                          }
                        }}
                        className={`px-3 py-1 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                          isDisabled
                            ? 'text-slate-600 cursor-not-allowed opacity-55'
                            : isSelected
                            ? 'bg-amber-400 text-slate-950 font-black cursor-pointer'
                            : 'text-slate-300 hover:text-white cursor-pointer'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {!isAdaptable && (
                  <span
                    data-testid="story-protagonist-fixed-badge"
                    className="px-2 py-0.5 rounded-md bg-slate-800/90 border border-slate-700 text-[11px] font-bold text-slate-400 whitespace-nowrap"
                  >
                    本句為固定問句
                  </span>
                )}
              </div>
            );
          })()}

          {/* Role-Play 3-Step Immersion + Keyword Retell Toggle + Paul Nation 4-3-2 Mini Fluency Challenge */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              id="drive-btn-dialogue-roleplay"
              type="button"
              aria-pressed={isDialogueRolePlayMode}
              onClick={() => {
                playClickSound();
                if (isPlaying) {
                  onTogglePlayPause();
                }
                setIsFluencyMode(false);
                setFluencyPhase('ready');
                setIsKeywordRetellMode(false);
                setIsDialogueRolePlayMode((prev) => !prev);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isDialogueRolePlayMode
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-sm shadow-cyan-500/25'
                  : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border-cyan-400/50'
              }`}
              title="3 步驟沉浸式實戰對話：15秒故事開場 → A/B 雙人示範 → 換我演主角開口對練（支援 0.65x 超慢與重練）"
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>{isDialogueRolePlayMode ? '收合實戰對話' : '換我演主角對練'}</span>
            </button>

            <button
              id="drive-btn-keyword-retell"
              type="button"
              aria-pressed={isKeywordRetellMode}
              onClick={() => {
                playClickSound();
                setIsFluencyMode(false);
                setIsDialogueRolePlayMode(false);
                setFluencyPhase('ready');
                setIsKeywordRetellMode((prev) => {
                  const next = !prev;
                  if (next) setRevealedSceneMap({});
                  return next;
                });
              }}
              className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isKeywordRetellMode
                  ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-sm shadow-emerald-500/20'
                  : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
              }`}
              title="隱藏全部英文，只看中文關鍵詞開口複述並單幕自檢"
            >
              {isKeywordRetellMode ? (
                <EyeOff className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Eye className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>關鍵詞複述：{isKeywordRetellMode ? '開' : '關'}</span>
            </button>

            <button
              id="drive-btn-fluency-432"
              type="button"
              aria-pressed={isFluencyMode}
              onClick={handleToggleFluencyMode}
              className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isFluencyMode
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm shadow-amber-500/25'
                  : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-400/45'
              }`}
              title="Paul Nation 4-3-2 迷你版：只看中文關鍵詞，用 20 秒 → 15 秒 → 10 秒連講三輪練出脫口流利度"
            >
              <span>三輪流利練</span>
            </button>

            {isKeywordRetellMode && anyRevealed && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setRevealedSceneMap({});
                }}
                className="min-h-[30px] px-2 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>重藏答案</span>
              </button>
            )}
          </div>
        </div>

        {/* 3-Step Story Immersion x 2-Person Dialogue Role-Play Engine */}
        {isDialogueRolePlayMode && (
          <DialogueRolePlayStage story={activeStory} />
        )}

        {/* Fun Fact Callout (when available & not in role-play mode) */}
        {!isDialogueRolePlayMode && activeStory.funFactZh && (
          <div className="rounded-xl bg-amber-950/30 border border-amber-400/35 px-3 py-2 text-xs sm:text-sm text-amber-100 leading-relaxed">
            {activeStory.funFactZh}
          </div>
        )}

        {/* Keyword Retell Arrow Strip */}
        <div
          className={`rounded-xl px-3 py-2 border flex flex-wrap items-center gap-1.5 ${
            isKeywordRetellMode
              ? 'bg-emerald-950/40 border-emerald-500/45'
              : 'bg-slate-950/70 border-slate-800/80'
          }`}
        >
          <span className="text-xs font-black text-emerald-300 whitespace-nowrap mr-1">
            關鍵詞脈絡：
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
                ? `閉眼過電影，你一定全聽得懂 — ${getStorySceneCount(activeStory)} 句純英連播中`
                : (stepPrompt || '').replace(/^(?:📻|🔊|📖|🎧|🎙️|🎬|⚡)\s*/, '')}
            </span>
          </span>
          {countdownSec !== null && (
            <span className="px-2 py-0.5 rounded-lg bg-cyan-400 text-slate-950 font-mono font-black text-xs tabular-nums shrink-0">
              {countdownSec}s 跟說
            </span>
          )}
        </div>

        {/* 🏃 20→15→10 秒流利度三輪挑戰舞台 OR 4-Scene Interactive Script Timeline */}
        {isFluencyMode ? (() => {
          const currentRoundMeta = FLUENCY_ROUNDS[fluencyRoundIdx] || FLUENCY_ROUNDS[0];
          const totalMs = currentRoundMeta.seconds * 1000;
          const remainingRatio = Math.max(0, Math.min(1, fluencyMsLeft / totalMs));
          const elapsedRatio = 1 - remainingRatio;
          const activeBeatIdx =
            fluencyPhase === 'celebrate'
              ? 3
              : Math.min(3, Math.floor(elapsedRatio * Math.max(1, storyKeywords.length)));
          const ringRadius = 42;
          const ringCircumference = 2 * Math.PI * ringRadius;
          const ringDashOffset = ringCircumference * (1 - remainingRatio);
          const secondsDisplay = Math.ceil(fluencyMsLeft / 1000);

          return (
            <div
              id="drive-story-fluency-432-stage"
              className="rounded-2xl bg-slate-950/95 border border-amber-400/45 p-3.5 sm:p-4 space-y-3.5 min-w-0 max-w-full"
            >
              {/* Round Stepper Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {FLUENCY_ROUNDS.map((r, rIdx) => {
                    const isDone = fluencyPhase === 'celebrate' || rIdx < fluencyRoundIdx;
                    const isCurr = fluencyPhase !== 'celebrate' && rIdx === fluencyRoundIdx;
                    return (
                      <button
                        key={r.round}
                        type="button"
                        onClick={() => {
                          playDriveSpeakStartCue();
                          setFluencyRoundIdx(rIdx);
                          setFluencyMsLeft(r.seconds * 1000);
                          setFluencyPhase('running');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap ${
                          isCurr
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : isDone
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {isDone ? '✓ ' : ''}
                        {r.title}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setIsFluencyMode(false);
                    setFluencyPhase('ready');
                  }}
                  className="text-xs font-bold text-slate-400 hover:text-white px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer whitespace-nowrap"
                >
                  回到故事腳本
                </button>
              </div>

              {fluencyPhase === 'celebrate' ? (
                <div className="rounded-2xl bg-emerald-950/35 border border-emerald-400/50 p-4 text-center space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-400/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-base sm:text-lg font-black text-emerald-200">
                      20 → 15 → 10 秒流利度三輪過關！
                    </h4>
                    <p className="text-xs text-slate-300">
                      你剛剛用 3 輪加速把《{activeStory.title}》自然講完，這 {getStorySceneCount(activeStory)} 句英文已經轉成口語反射！
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleRestartFluency}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>再練一次三輪</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setIsFluencyMode(false);
                        setFluencyPhase('ready');
                      }}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      看回完整英文對照
                    </button>
                    {stories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          const nextStoryIdx = (safeIdx + 1) % stories.length;
                          onSelectStory(nextStoryIdx, false);
                        }}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/45 text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <span>挑戰下一篇故事</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  {/* Breathing Rhythm Halo Ring */}
                  <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                    <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                      <circle
                        cx="50"
                        cy="50"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(51,65,85,0.55)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r={ringRadius}
                        fill="none"
                        stroke={currentRoundMeta.ringColor}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        style={{ transition: 'stroke-dashoffset 100ms linear' }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-2xl font-mono font-black text-white tabular-nums leading-none">
                        {secondsDisplay}s
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 mt-1">
                        第 {currentRoundMeta.round}/3 輪
                      </span>
                    </div>
                  </div>

                  {/* Right Side: Guidance + 4 Chinese Keyword Cards ONLY */}
                  <div className="flex-1 min-w-0 w-full space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg border text-xs font-black ${currentRoundMeta.badgeClass}`}
                      >
                        {currentRoundMeta.title}
                      </span>
                      <span className="text-xs text-slate-300 font-bold">
                        {currentRoundMeta.guidance}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {storyKeywords.map((kw, kIdx) => {
                        const isBeatActive = fluencyPhase === 'running' && kIdx === activeBeatIdx;
                        const isBeatDone = fluencyPhase === 'running' && kIdx < activeBeatIdx;
                        return (
                          <div
                            key={`${activeStory.id}-fluency-kw-${kIdx}`}
                            className={`rounded-xl px-3 py-3 border text-center transition-all ${
                              isBeatActive
                                ? 'bg-amber-400/20 border-amber-400 ring-1 ring-amber-400/60 scale-[1.02]'
                                : isBeatDone
                                ? 'bg-emerald-950/35 border-emerald-500/40'
                                : 'bg-slate-900/90 border-slate-800'
                            }`}
                          >
                            <div className="text-[10px] font-mono font-bold text-slate-400 mb-1">
                              第 {kIdx + 1} 幕
                            </div>
                            <div
                              className={`text-base sm:text-lg font-black ${
                                isBeatActive
                                  ? 'text-amber-300'
                                  : isBeatDone
                                  ? 'text-emerald-300'
                                  : 'text-white'
                              }`}
                            >
                              {kw}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setFluencyPhase((p) => (p === 'running' ? 'paused' : 'running'));
                          }}
                          className="min-h-[34px] px-3 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {fluencyPhase === 'running' ? (
                            <>
                              <Pause className="w-3.5 h-3.5 text-amber-300" />
                              <span>暫停節奏</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 text-emerald-300" />
                              <span>繼續計時</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setFluencyMsLeft(currentRoundMeta.seconds * 1000);
                            setFluencyPhase('running');
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>重跑這輪</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleAdvanceFluencyRound}
                        className="min-h-[34px] px-3.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>
                          {fluencyRoundIdx < FLUENCY_ROUNDS.length - 1
                            ? `講完了！直接進第 ${fluencyRoundIdx + 2} 輪 (${FLUENCY_ROUNDS[fluencyRoundIdx + 1].seconds}s)`
                            : '講完了！過關慶祝'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })() : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {activeStory.scenes.map((scene, sIdx) => {
            const isCurrentScene = sIdx === activeSceneIndex;
            const adapted = getAdaptedSceneDetails(scene, protagonist);
            const isHiddenByRetell = isKeywordRetellMode && !revealedSceneMap[sIdx];

            return (
              <div
                key={`${activeStory.id}-scene-${scene.sceneIndex}`}
                ref={(el) => {
                  sceneCardRefs.current[sIdx] = el;
                }}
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
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-xs font-mono font-black px-2 py-0.5 rounded shrink-0 ${
                        isCurrentScene
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      第 {scene.sceneIndex} 幕
                    </span>
                    <span className="text-xs sm:text-sm font-black text-emerald-300 truncate">
                      {scene.keywordZh || storyKeywords[sIdx]}
                    </span>
                    <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300 shrink-0">
                      {scene.speakerRole === 'partner' ? '搭檔' : '主角'}
                    </span>
                  </div>

                  {isKeywordRetellMode ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playClickSound();
                        setRevealedSceneMap((prev) => ({ ...prev, [sIdx]: true }));
                        speakEnglish(adapted.english, isBedtimeMode ? 0.68 : 0.75);
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-black flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                        revealedSceneMap[sIdx]
                          ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                          : 'bg-emerald-400 text-slate-950 border-emerald-300 hover:bg-emerald-300'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{revealedSceneMap[sIdx] ? '重聽發音' : '看答案＋發音'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playClickSound();
                        speakEnglish(adapted.english, isBedtimeMode ? 0.68 : 0.75);
                      }}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer shrink-0"
                      title="單獨聽這句英文"
                      aria-label={`朗讀第 ${scene.sceneIndex} 幕英文`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed mb-2">
                  {scene.narrationZh}
                </p>

                {isHiddenByRetell ? (
                  <div className="rounded-lg bg-slate-950/90 border border-dashed border-emerald-500/40 px-3 py-2.5 text-center space-y-1">
                    <div className="text-sm font-black text-emerald-200">
                      提示詞：「{scene.keywordZh || storyKeywords[sIdx]}」
                    </div>
                    <div className="text-xs text-slate-300">
                      先看中文關鍵詞開口說英文，再按右上「看答案＋發音」自檢
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="font-en text-lg sm:text-xl font-black text-white leading-snug">
                      {adapted.english}
                    </div>
                    <div className="text-base sm:text-lg font-bold text-amber-300 leading-snug">
                      {adapted.chinese}
                    </div>
                    {adapted.stressText && (
                      <div className="text-xs sm:text-sm font-mono text-emerald-300 leading-snug">
                        重音：{adapted.stressText}
                      </div>
                    )}
                    <div className="text-xs sm:text-sm font-mono text-slate-200 flex flex-wrap gap-x-2.5 gap-y-0.5 leading-snug">
                      {adapted.kk && <span className="text-cyan-300 font-bold">{adapted.kk}</span>}
                      {adapted.phonetic && <span>{adapted.phonetic}</span>}
                    </div>
                    {adapted.zhuyin && (
                      <div className="text-xs sm:text-sm text-slate-300 leading-snug">
                        注音：{adapted.zhuyin}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        )}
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
                { id: 'ai', label: `AI 今日新故事 (${aiStoriesCount})` },
              ] as Array<{ id: MiniStoryCatalogFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  setCatalogFilter(f.id);
                }}
                className={`px-2 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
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
              ? '目前還沒有 AI 生成的新故事，點擊上方「AI 再寫 1 篇」立即創作！'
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
                          ? (story.dailyTag || '今日新故事').replace(/^✨\s*/, '')
                          : story.isDailyFeatured
                          ? (story.dailyTag || '今日精選').replace(/^📅\s*/, '')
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
                    <div className="text-xs text-slate-400 line-clamp-2 leading-snug">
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
