import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Headphones,
  Maximize2,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Radio,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  DriveAoiAudioChapter,
  DriveAudioChannelId,
  DriveSavedReviewTrack,
  DriveVocabAudioTrack,
  DriveVocabFilterId,
  RadioBroadcastSegment,
  formatWordVariationLabel,
} from '../utils/driveKnowledgeRadioEngine';
import { DriveNowPlayingState } from './DriveDeepFocusOverlay';
import { DualCodingIcon } from './DualCodingIcon';
import { WordVariationCard } from './WordVariationCard';
import { TappableEnglishSentence } from './TappableEnglishSentence';
import { InteractiveLearningModePanel } from './InteractiveLearningModePanel';
import { KaraokeBilingualDisplay } from './KaraokeBilingualDisplay';
import { playClickSound } from '../utils/audioEffects';
import { DriveMiniStoryProtagonist } from '../types';
import { getAdaptedSceneDetails } from '../data/driveMiniStories';
import { getSentenceKKPhonetic } from '../utils/wordDictionary';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { StoryThreeStepBar } from './StoryThreeStepBar';

const formatRateLabel = (rate: number): string => {
  const safe = Number.isFinite(rate) ? rate : 0.75;
  return `${safe.toFixed(2)}x`;
};

export interface ActiveSentenceSelectionPayload {
  badge: string;
  en: string;
  zh: string;
  kk?: string;
  phonetic?: string;
  narrationZh?: string;
  promptText: string;
  variationIndex?: number | null;
  speakRate?: number;
}

export interface DriveKnowledgeChannelPanelProps {
  channel: Extract<DriveAudioChannelId, 'radio' | 'vocab' | 'aoi' | 'bookmarks'>;
  isPlaying: boolean;
  stepPrompt: string;
  echoCountdown: number | null;
  nowPlaying?: DriveNowPlayingState | null;
  storyProtagonist?: DriveMiniStoryProtagonist;
  audioCueBeepsEnabled?: boolean;
  speechRate?: number;
  isSinglePreviewActive?: boolean;
  onResumeAutoPlay?: () => void;
  // Mixed Radio
  radioSegments: RadioBroadcastSegment[];
  radioIndex: number;
  radioStorySceneIdx: number;
  radioQuizRevealed: boolean;
  onSelectRadioIndex: (index: number) => void;
  // Vocab Lecture
  vocabTracks: DriveVocabAudioTrack[];
  vocabIndex: number;
  activeVocabVariationIdx?: number | null;
  vocabFilter: DriveVocabFilterId;
  vocabSearch: string;
  onChangeVocabFilter: (filter: DriveVocabFilterId) => void;
  onClearVocabSearch: () => void;
  onSelectVocabIndex: (index: number) => void;
  // AOI Audio Course
  aoiChapters: DriveAoiAudioChapter[];
  aoiIndex: number;
  activeAoiTermText: string;
  onSelectAoiIndex: (index: number) => void;
  // Saved & Notes
  savedTracks: DriveSavedReviewTrack[];
  savedIndex: number;
  onSelectSavedIndex: (index: number) => void;
  // Shared Utility Actions (Playback transport is strictly unified at bottom 4 buttons & HUD)
  isCurrentMarked: boolean;
  onMarkReview: () => void;
  onOpenHud: () => void;
  onSwitchToRadio: () => void;
  /** Unified SSOT callback: immediately updates activeSentence/nowPlaying, cancels previous TTS, and speaks selected sentence */
  onSelectActiveSentence?: (payload: ActiveSentenceSelectionPayload) => void;
}

const VOCAB_FILTER_OPTIONS: Array<{ id: DriveVocabFilterId; label: string }> = [
  { id: 'daily-core', label: '今日核心詞' },
  { id: 'all', label: '全部單字' },
  { id: 'imported', label: '導入單字' },
  { id: 'equipment', label: '設備與製程' },
];

const renderStressedWord = (track: DriveVocabAudioTrack) => {
  if (track.stressedParts && track.stressedParts.length > 0) {
    return (
      <span className="inline-flex flex-wrap items-baseline justify-center gap-0.5">
        {track.stressedParts.map((part, idx) => (
          <React.Fragment key={`${track.id}-syl-${idx}`}>
            {idx > 0 && <span className="text-slate-600 font-normal text-xl sm:text-2xl">·</span>}
            <span
              className={
                part.stressed
                  ? 'text-amber-300 font-black underline decoration-amber-400/70 decoration-2 underline-offset-4'
                  : 'text-slate-100 font-bold'
              }
            >
              {part.text}
            </span>
          </React.Fragment>
        ))}
      </span>
    );
  }
  return <span className="text-amber-300 font-black">{track.cleanWord}</span>;
};

export const DriveKnowledgeChannelPanel: React.FC<DriveKnowledgeChannelPanelProps> = ({
  channel,
  isPlaying,
  stepPrompt,
  echoCountdown,
  nowPlaying = null,
  storyProtagonist = 'original',
  audioCueBeepsEnabled = true,
  speechRate = 0.75,
  isSinglePreviewActive = false,
  onResumeAutoPlay,
  radioSegments,
  radioIndex,
  radioStorySceneIdx,
  radioQuizRevealed,
  onSelectRadioIndex,
  vocabTracks,
  vocabIndex,
  activeVocabVariationIdx = null,
  vocabFilter,
  vocabSearch,
  onChangeVocabFilter,
  onClearVocabSearch,
  onSelectVocabIndex,
  aoiChapters,
  aoiIndex,
  activeAoiTermText,
  onSelectAoiIndex,
  savedTracks,
  savedIndex,
  onSelectSavedIndex,
  isCurrentMarked,
  onMarkReview,
  onOpenHud,
  onSwitchToRadio,
  onSelectActiveSentence,
}) => {
  const [aoiKindFilter, setAoiKindFilter] = useState<'all' | 'aoi-lecture' | 'aoi-sop-article'>('all');
  const [showOriginalUsageOverride, setShowOriginalUsageOverride] = useState<boolean>(false);
  const [isZenCollapsed, setIsZenCollapsed] = useState<boolean>(false);

  const activeRadio = radioSegments[radioIndex] || radioSegments[0];
  const activeVocab = vocabTracks[vocabIndex] || vocabTracks[0];
  const activeAoi = aoiChapters[aoiIndex] || aoiChapters[0];
  const activeSaved = savedTracks[savedIndex] || savedTracks[0];
  const rateLabel = formatRateLabel(speechRate);

  useEffect(() => {
    setShowOriginalUsageOverride(false);
  }, [channel, radioIndex, vocabIndex, activeVocabVariationIdx]);

  const visibleAoiEntries = useMemo(() => {
    return aoiChapters
      .map((chapter, originalIndex) => ({ chapter, originalIndex }))
      .filter(({ chapter }) => aoiKindFilter === 'all' || chapter.sourceKind === aoiKindFilter);
  }, [aoiChapters, aoiKindFilter]);

  const totalCount =
    channel === 'radio'
      ? radioSegments.length
      : channel === 'vocab'
      ? vocabTracks.length
      : channel === 'aoi'
      ? aoiChapters.length
      : savedTracks.length;

  const activeIdx =
    channel === 'radio'
      ? radioIndex
      : channel === 'vocab'
      ? vocabIndex
      : channel === 'aoi'
      ? aoiIndex
      : savedIndex;

  const isEmpty = totalCount === 0;

  const cleanStatusPrompt = (
    stepPrompt ||
    (isPlaying ? '正在播音中...' : '按下方「播放」或直接進入純黑行車 HUD')
  )
    .replace(/^(?:📻|🔊|📖|🎧|🎙️|★)\s*/, '')
    .replace(audioCueBeepsEnabled ? /(?!)/ : /叮[！!]?\s*/g, '');

  const isHostSegueActive =
    channel === 'radio' && isPlaying && nowPlaying?.channel === 'radio' && nowPlaying.phase === 'host';

  return (
    <div
      id={`drive-channel-panel-${channel}`}
      className="flex flex-col gap-3 min-w-0 max-w-full overflow-x-hidden pb-36"
    >
      {/* 1. Channel-specific compact filter / status header (radio schedule moved into 選集 drawer to free up reading space) */}

      {channel === 'vocab' && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-2xl px-3.5 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
            {VOCAB_FILTER_OPTIONS.map((opt) => {
              const active = vocabFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onChangeVocabFilter(opt.id);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer transition-colors border shrink-0 ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-950 text-slate-200 border-slate-800 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {vocabSearch && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onClearVocabSearch();
                }}
                className="min-h-[34px] px-3 py-1 rounded-lg text-xs sm:text-sm font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>篩選：{vocabSearch}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-xs sm:text-sm font-mono text-cyan-300 tabular-nums shrink-0">
            共 {vocabTracks.length} 詞
          </span>
        </div>
      )}

      {channel === 'aoi' && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-2xl px-3.5 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
            {[
              { id: 'all', label: `全部短講 (${aoiChapters.length})` },
              {
                id: 'aoi-lecture',
                label: `AOI 講義 (${aoiChapters.filter((c) => c.sourceKind === 'aoi-lecture').length})`,
              },
              {
                id: 'aoi-sop-article',
                label: `SOP 實戰 (${aoiChapters.filter((c) => c.sourceKind === 'aoi-sop-article').length})`,
              },
            ].map((tab) => {
              const active = aoiKindFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setAoiKindFilter(tab.id as 'all' | 'aoi-lecture' | 'aoi-sop-article');
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer transition-colors border shrink-0 ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-slate-950 text-slate-200 border-slate-800 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="text-xs sm:text-sm font-mono text-slate-300 whitespace-nowrap shrink-0">
            每節 20–40 秒 · 中文解說＋{rateLabel} 英文術語
          </span>
        </div>
      )}

      {channel === 'bookmarks' && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-amber-500/30 rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Bookmark className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-amber-200 truncate">
              個人收藏金句 · 弱點錯題搶救 · 交接筆記 · HUD 待複習
            </span>
          </div>
          <span className="text-xs sm:text-sm font-mono text-amber-300 tabular-nums shrink-0">
            共 {savedTracks.length} 則
          </span>
        </div>
      )}

      {/* 2. Main Stage + Track Selector */}
      {isEmpty ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
            {channel === 'bookmarks' ? (
              <Star className="w-6 h-6" />
            ) : (
              <BookOpen className="w-6 h-6" />
            )}
          </div>
          <h3 className="text-lg font-black text-white">
            {channel === 'bookmarks'
              ? '目前還沒有收藏金句、錯題或交接筆記'
              : channel === 'vocab' && vocabFilter === 'imported'
              ? '尚未導入自訂單字'
              : '目前這個頻道沒有可播放的項目'}
          </h3>
          <p className="text-sm text-slate-300 max-w-md leading-relaxed">
            {channel === 'bookmarks'
              ? '你可以在任何單元按下收藏、記錄交接筆記，或在開車 HUD 底部輕按「沒聽懂，標記待複習」，系統就會自動收進這裡溫和強化！'
              : '可以先切換到其他篩選條件，或直接回到「綜合電台」讓系統自動混播全站精華。'}
          </p>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onSwitchToRadio();
            }}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center gap-2 cursor-pointer shadow-md"
          >
            <Radio className="w-4 h-4" />
            <span>回到綜合電台</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-w-0">
          {/* Left / Center Stage Card (Expands to centered full focus when Desktop Zen Collapse is active) */}
          <div
            className={`${
              isZenCollapsed ? 'lg:col-span-12 max-w-4xl mx-auto w-full' : 'lg:col-span-8'
            } bg-[#0B1120] border border-slate-800 rounded-2xl p-4 sm:p-6 pb-6 flex flex-col justify-between gap-4 min-w-0`}
          >
            {/* Live Audio Prompt + Utility Actions (Mark Review / Desktop Zen Focus Collapse) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/75">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-sm sm:text-base font-bold text-cyan-200 min-w-0 max-w-full">
                <Headphones className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="truncate">{cleanStatusPrompt}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {typeof echoCountdown === 'number' && Number.isFinite(echoCountdown) && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs sm:text-sm font-black tabular-nums animate-pulse shrink-0">
                    <span>換你開口跟讀 {echoCountdown.toFixed(1)}s</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setIsZenCollapsed((prev) => !prev);
                  }}
                  className={`hidden lg:inline-flex min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    isZenCollapsed
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                  title={isZenCollapsed ? '展開右側課表' : '收起右側課表進入禪意大字專注模式'}
                >
                  {isZenCollapsed ? (
                    <>
                      <PanelRightOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>展開課表</span>
                    </>
                  ) : (
                    <>
                      <PanelRightClose className="w-3.5 h-3.5 shrink-0" />
                      <span>專注收起</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onMarkReview();
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-black border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    isCurrentMarked
                      ? 'bg-amber-400/20 text-amber-300 border-amber-400/60'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                  }`}
                >
                  {isCurrentMarked ? (
                    <Check className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>{isCurrentMarked ? '已標記待複習' : '標記待複習'}</span>
                </button>
              </div>
            </div>

            {/* Channel-Specific Content Display (Locked 100% with active nowPlaying) */}
            {isHostSegueActive && nowPlaying ? (
              <div className="flex-1 flex flex-col justify-center items-center text-center py-6 space-y-3 min-w-0">
                <span className="inline-block px-3 py-1 rounded-lg bg-amber-400/20 border border-amber-400/50 text-amber-300 text-xs sm:text-sm font-black">
                  {nowPlaying.badge}
                </span>
                <div className="text-xl sm:text-2xl font-bold text-amber-300 leading-snug max-w-2xl">
                  {nowPlaying.displayZh || nowPlaying.spokenText}
                </div>
                {nowPlaying.displayEn && (
                  <div className="text-sm sm:text-base text-slate-200 font-en font-bold">
                    即將播放：{nowPlaying.displayEn}
                  </div>
                )}
              </div>
            ) : channel === 'radio' && activeRadio ? (
              <div className="flex-1 flex flex-col justify-center space-y-3.5 min-w-0">
                {activeRadio.kind === 'daily-sentence' && activeRadio.lesson && (
                  <div className="space-y-3 text-left">
                    <span className="inline-block px-3 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs sm:text-sm font-black">
                      今日特訓 · {String(activeRadio.lesson.scenario ?? '')}
                    </span>
                    <InteractiveLearningModePanel
                      english={String(activeRadio.lesson.english_sentence ?? '')}
                      chinese={String(activeRadio.lesson.chinese_translation ?? '')}
                      kk={nowPlaying?.displayKk || undefined}
                      phonetic={
                        activeRadio.lesson.phonetic_taiwan
                          ? String(activeRadio.lesson.phonetic_taiwan)
                          : undefined
                      }
                      isParentPlaying={isPlaying}
                    />
                  </div>
                )}

                {activeRadio.kind === 'vocab-spot' && activeRadio.vocabTrack && (() => {
                  const vt = activeRadio.vocabTrack;
                  const activeEn =
                    nowPlaying?.channel === 'radio' && nowPlaying.displayEn
                      ? nowPlaying.displayEn
                      : vt.cleanWord;
                  const activeZh =
                    nowPlaying?.channel === 'radio' && nowPlaying.displayZh
                      ? nowPlaying.displayZh
                      : vt.translation;
                  const activeBadge =
                    nowPlaying?.channel === 'radio' && nowPlaying.narrationZh
                      ? nowPlaying.narrationZh
                      : nowPlaying?.channel === 'radio' && nowPlaying.badge
                      ? nowPlaying.badge
                      : `單字時間 · ${vt.cleanWord}`;
                  const activeKk =
                    nowPlaying?.channel === 'radio' && nowPlaying.displayKk
                      ? nowPlaying.displayKk
                      : activeEn === vt.cleanWord
                      ? vt.kkPhonetic
                      : getSentenceKKPhonetic(activeEn);
                  const activePhonetic =
                    nowPlaying?.channel === 'radio' && nowPlaying.displayPhonetic
                      ? nowPlaying.displayPhonetic
                      : activeEn === vt.cleanWord
                      ? vt.taiwanSound
                      : getMandarinPhoneticFromSentence(activeEn);
                  const isShowingSubSentence =
                    activeEn.trim().toLowerCase() !== vt.cleanWord.trim().toLowerCase();
                  const isVariationOrExternalPreview =
                    activeVocabVariationIdx !== null ||
                    (isShowingSubSentence &&
                      activeEn !== vt.fabExample.en &&
                      activeEn !== vt.lifeExample?.en);

                  const triggerSelectSentence = (payload: ActiveSentenceSelectionPayload) => {
                    playClickSound();
                    onSelectActiveSentence?.(payload);
                  };

                  return (
                    <div className="space-y-3.5">
                      {/* 100% Real-Time Synced Top Big ActiveSentence Display */}
                      <div
                        data-testid="active-sentence-hero"
                        className="p-4 sm:p-5 rounded-2xl bg-slate-900/95 border border-amber-400/45 space-y-2.5 shadow-md"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <DualCodingIcon
                              text={isShowingSubSentence ? activeEn : vt.cleanWord}
                              fallbackText={activeZh}
                              size={22}
                              showLabel
                            />
                            <span
                              data-testid="active-sentence-badge"
                              className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400/45 text-amber-200 text-xs sm:text-sm font-black break-words"
                            >
                              {activeBadge}
                            </span>
                            {isSinglePreviewActive && (
                              <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-black">
                                單句試聽中
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {isSinglePreviewActive && onResumeAutoPlay && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.currentTarget.blur();
                                  playClickSound();
                                  onResumeAutoPlay();
                                }}
                                className="text-xs font-black text-slate-950 bg-emerald-400 hover:bg-emerald-300 px-2.5 py-1 rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Play className="w-3 h-3 fill-slate-950" />
                                <span>恢復連播</span>
                              </button>
                            )}
                            {isShowingSubSentence && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.currentTarget.blur();
                                  triggerSelectSentence({
                                    badge: `綜合電台 · 單字時間`,
                                    en: vt.cleanWord,
                                    zh: vt.translation,
                                    kk: vt.kkPhonetic,
                                    phonetic: vt.taiwanSound,
                                    narrationZh: `${vt.cleanWord}（${vt.translation}）`,
                                    promptText: `核心詞：${vt.cleanWord}（${vt.translation}）`,
                                    variationIndex: null,
                                    speakRate: speechRate,
                                  });
                                }}
                                className="text-xs font-bold text-slate-300 hover:text-amber-300 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer whitespace-nowrap"
                              >
                                回到核心詞：{vt.cleanWord}
                              </button>
                            )}
                          </div>
                        </div>

                        {isShowingSubSentence ? (
                          <div className="space-y-1.5">
                            <KaraokeBilingualDisplay
                              english={activeEn}
                              chinese={activeZh}
                              kk={activeKk}
                              phonetic={activePhonetic}
                              size="stage"
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              triggerSelectSentence({
                                badge: activeBadge,
                                en: activeEn,
                                zh: activeZh,
                                kk: activeKk,
                                phonetic: activePhonetic,
                                narrationZh: activeBadge,
                                promptText: `${activeBadge}：${activeEn}`,
                                variationIndex: activeVocabVariationIdx,
                                speakRate: speechRate,
                              });
                            }}
                            className="w-full text-left group cursor-pointer space-y-1.5"
                            aria-label="點擊朗讀目前主句"
                          >
                            <div
                              data-testid="active-sentence-en"
                              className="font-en text-2xl sm:text-4xl font-black tracking-tight text-white group-hover:text-amber-200 transition-colors leading-snug break-words flex items-center gap-2.5"
                            >
                              <span className="min-w-0 break-words">
                                {renderStressedWord(vt)}
                              </span>
                              <Volume2 className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 shrink-0" />
                            </div>
                            <div
                              data-testid="active-sentence-zh"
                              className="text-lg sm:text-2xl font-bold text-amber-300 leading-snug break-words"
                            >
                              {activeZh}
                            </div>
                            {(activeKk || activePhonetic) && (
                              <div className="text-xs sm:text-sm text-slate-200 font-mono flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                                {activeKk && <span className="text-cyan-300 font-bold">{activeKk}</span>}
                                {activePhonetic && <span>{activePhonetic}</span>}
                              </div>
                            )}
                          </button>
                        )}
                      </div>

                      {/* Secondary Reference Cards: 換位置變意思單句試聽時自動收合原詞卡片，避免畫面殘留無關例句 */}
                      {isVariationOrExternalPreview && !showOriginalUsageOverride ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            playClickSound();
                            setShowOriginalUsageOverride(true);
                          }}
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-900/75 hover:bg-slate-800/85 border border-slate-700/80 text-xs sm:text-sm font-bold text-slate-300 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <span>目前聚焦「換位置變意思」單句試聽 · 展開原詞《{vt.cleanWord}》廠區／生活對照</span>
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      ) : (
                        <div className="space-y-2">
                          {isVariationOrExternalPreview && showOriginalUsageOverride && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                playClickSound();
                                setShowOriginalUsageOverride(false);
                              }}
                              className="text-xs font-bold text-slate-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span>收合原詞對照</span>
                            </button>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                triggerSelectSentence({
                                  badge: `廠區用法 · ${vt.cleanWord}`,
                                  en: vt.fabExample.en,
                                  zh: vt.fabExample.zh || vt.translation,
                                  kk: getSentenceKKPhonetic(vt.fabExample.en),
                                  phonetic: getMandarinPhoneticFromSentence(vt.fabExample.en),
                                  narrationZh: `廠區用法 · ${vt.cleanWord}（${vt.translation}）`,
                                  promptText: `[廠區用法] ${vt.cleanWord}：${vt.fabExample.en}`,
                                  variationIndex: null,
                                  speakRate: speechRate,
                                });
                              }}
                              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1 ${
                                activeEn === vt.fabExample.en
                                  ? 'bg-cyan-500/15 border-cyan-400 ring-1 ring-cyan-400/60'
                                  : 'bg-slate-900/90 hover:bg-slate-800/90 border-cyan-500/35'
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs sm:text-sm font-black text-cyan-300">
                                <span>廠區用法</span>
                                <Volume2 className="w-4 h-4 shrink-0" />
                              </div>
                              <div className="font-en text-base sm:text-lg font-black text-white leading-snug break-words">
                                {vt.fabExample.en}
                              </div>
                              <div className="text-sm sm:text-base text-slate-200 break-words">
                                {vt.fabExample.zh}
                              </div>
                            </button>
                            {vt.lifeExample && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.currentTarget.blur();
                                  triggerSelectSentence({
                                    badge: `生活用法 · ${vt.cleanWord}`,
                                    en: vt.lifeExample!.en,
                                    zh: vt.lifeExample!.zh,
                                    kk: getSentenceKKPhonetic(vt.lifeExample!.en),
                                    phonetic: getMandarinPhoneticFromSentence(vt.lifeExample!.en),
                                    narrationZh: `生活用法 · ${vt.cleanWord}（${vt.translation}）`,
                                    promptText: `[生活用法] ${vt.cleanWord}：${vt.lifeExample!.en}`,
                                    variationIndex: null,
                                    speakRate: speechRate,
                                  });
                                }}
                                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1 ${
                                  activeEn === vt.lifeExample.en
                                    ? 'bg-amber-400/15 border-amber-400 ring-1 ring-amber-400/60'
                                    : 'bg-slate-900/90 hover:bg-slate-800/90 border-amber-400/35'
                                }`}
                              >
                                <div className="flex items-center justify-between text-xs sm:text-sm font-black text-amber-300">
                                  <span>生活用法</span>
                                  <Volume2 className="w-4 h-4 shrink-0" />
                                </div>
                                <div className="font-en text-base sm:text-lg font-black text-white leading-snug break-words">
                                  {vt.lifeExample.en}
                                </div>
                                <div className="text-sm sm:text-base text-slate-200 break-words">
                                  {vt.lifeExample.zh}
                                </div>
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {vt.wordVariations && (
                        <WordVariationCard
                          entry={vt.wordVariations}
                          activeVariationIndex={activeVocabVariationIdx}
                          speechSpeed={speechRate}
                          compact
                          onSpeakSentence={(en, idx) => {
                            const v = vt.wordVariations!.variations[idx];
                            if (!v) return;
                            const coreLabel = formatWordVariationLabel(
                              vt.cleanWord,
                              vt.wordVariations!.word,
                              v.meaningZh
                            );
                            triggerSelectSentence({
                              badge: `${v.role} · ${v.scene} · ${coreLabel}`,
                              en: v.en,
                              zh: v.zh,
                              kk: getSentenceKKPhonetic(v.en),
                              phonetic: getMandarinPhoneticFromSentence(v.en),
                              narrationZh: `${v.role} · ${v.scene}：${coreLabel}`,
                              promptText: `[單句試聽 · ${v.role}] ${coreLabel}：${v.en}`,
                              variationIndex: idx,
                              speakRate: speechRate,
                            });
                          }}
                          onSelectAntiMistranslation={(card) => {
                            triggerSelectSentence({
                              badge: `防機翻誤譯 · ${card.sceneTag}`,
                              en: card.rightEn,
                              zh: card.rightZh,
                              kk: card.kkPhonetic,
                              phonetic: getMandarinPhoneticFromSentence(card.rightEn),
                              narrationZh: `避開誤譯「${card.wrongLiteralEn}」→ 正解：${card.rightZh}`,
                              promptText: `[單句試聽 · 防機翻正解] ${card.rightEn}`,
                              variationIndex: null,
                              speakRate: speechRate,
                            });
                          }}
                        />
                      )}
                    </div>
                  );
                })()}

                {activeRadio.kind === 'mini-story' && activeRadio.miniStory && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs sm:text-sm font-black">
                        迷你故事 · 第 {Math.min(radioStorySceneIdx + 1, activeRadio.miniStory.scenes.length)}/
                        {activeRadio.miniStory.scenes.length} 幕
                      </span>
                      <span className="text-base sm:text-lg font-black text-white">
                        {String(activeRadio.miniStory.title ?? '')}
                      </span>
                    </div>
                    {(() => {
                      const scene =
                        activeRadio.miniStory.scenes[radioStorySceneIdx] ||
                        activeRadio.miniStory.scenes[0];
                      if (!scene) return null;
                      const adapted = getAdaptedSceneDetails(scene, storyProtagonist);
                      return (
                        <div className="p-4 sm:p-5 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-2.5">
                          <div className="text-sm sm:text-base text-slate-200 leading-relaxed">
                            {String(scene.narrationZh ?? '')}
                          </div>
                          <InteractiveLearningModePanel
                            english={adapted.english}
                            chinese={adapted.chinese}
                            kk={adapted.kk}
                            phonetic={adapted.phonetic}
                            domain={
                              activeRadio.miniStory.theme === 'cleanroom' ||
                              activeRadio.miniStory.theme === 'workplace'
                                ? 'fab'
                                : activeRadio.miniStory.theme === 'moto'
                                ? 'hobby'
                                : 'life'
                            }
                            isParentPlaying={isPlaying}
                          />
                        </div>
                      );
                    })()}
                  </div>
                )}

                {activeRadio.kind === 'aoi-brief' && activeRadio.aoiChapter && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-xs sm:text-sm font-black">
                        {activeRadio.aoiChapter.sourceBadge}
                      </span>
                      <span className="text-lg sm:text-xl font-black text-white">
                        {activeRadio.aoiChapter.chapterTitle}
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
                      {activeRadio.aoiChapter.zhNarration}
                    </p>
                    <div className="p-4 rounded-xl bg-cyan-950/35 border border-cyan-500/35">
                      <InteractiveLearningModePanel
                        english={activeRadio.aoiChapter.exampleEn}
                        chinese={activeRadio.aoiChapter.exampleZh}
                        domain="fab"
                        isParentPlaying={isPlaying}
                      />
                    </div>
                  </div>
                )}

                {activeRadio.kind === 'chinglish-quiz' && activeRadio.chinglishQuiz && (
                  <div className="space-y-3.5 text-center">
                    <span className="inline-block px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs sm:text-sm font-black">
                      中式英文抓錯挑戰 · {activeRadio.chinglishQuiz.categoryTag}
                    </span>
                    <div className="text-2xl sm:text-3xl font-black text-white leading-snug">
                      {activeRadio.chinglishQuiz.promptZh}
                    </div>
                    <div className="inline-block px-4 py-2 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-sm sm:text-base font-bold line-through">
                      常見直譯誤區：{activeRadio.chinglishQuiz.wrongLiteralEn}
                    </div>
                    <div
                      className={`p-4 rounded-xl border transition-all space-y-2 ${
                        radioQuizRevealed
                          ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                          : 'bg-slate-900/90 border-slate-800 text-slate-200'
                      }`}
                    >
                      {radioQuizRevealed ? (
                        <>
                          <div className="font-en text-2xl sm:text-4xl font-black text-emerald-300 leading-snug">
                            <TappableEnglishSentence text={activeRadio.chinglishQuiz.nativeEn} />
                          </div>
                          <div className="font-en text-lg sm:text-xl font-bold text-white">
                            <TappableEnglishSentence text={activeRadio.chinglishQuiz.exampleEn} />
                          </div>
                          <div className="text-sm sm:text-base font-bold text-amber-300">
                            {activeRadio.chinglishQuiz.exampleZh}
                          </div>
                          <div className="text-xs sm:text-sm text-slate-200">
                            {activeRadio.chinglishQuiz.whyWrongZh}
                          </div>
                        </>
                      ) : (
                        <div className="text-sm sm:text-base font-bold text-slate-200">
                          思考 3 秒鐘…不要掉進直譯陷阱，馬上揭曉道地英文！
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeRadio.kind === 'copilot-quiz' && (
                  <div className="space-y-3.5 text-center">
                    <span className="inline-block px-3 py-1 rounded-lg bg-amber-400/20 border border-amber-400/50 text-amber-300 text-xs sm:text-sm font-black">
                      副駕快問快答 · {activeRadio.quizScenario || '情境反應'}
                    </span>
                    <div className="text-2xl sm:text-3xl font-black text-white leading-snug">
                      「{activeRadio.quizPromptZh}」英文怎麼說？
                    </div>
                    <div
                      className={`p-4 rounded-xl border transition-all ${
                        radioQuizRevealed
                          ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                          : 'bg-slate-900/90 border-slate-800 text-slate-200'
                      }`}
                    >
                      {radioQuizRevealed ? (
                        <div className="font-en text-3xl sm:text-4xl font-black text-emerald-300 leading-snug">
                          <TappableEnglishSentence text={String(activeRadio.quizAnswerEn ?? '')} />
                        </div>
                      ) : (
                        <div className="text-sm sm:text-base font-bold text-slate-200">
                          倒數中…先在心裡或開口說出英文，馬上揭曉標準答案！
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {channel === 'vocab' && activeVocab && (() => {
              const activeEn =
                nowPlaying?.channel === 'vocab' && nowPlaying.displayEn
                  ? nowPlaying.displayEn
                  : activeVocab.cleanWord;
              const activeZh =
                nowPlaying?.channel === 'vocab' && nowPlaying.displayZh
                  ? nowPlaying.displayZh
                  : activeVocab.translation;
              const activeKk =
                nowPlaying?.channel === 'vocab' && nowPlaying.displayKk
                  ? nowPlaying.displayKk
                  : activeEn === activeVocab.cleanWord
                  ? activeVocab.kkPhonetic
                  : getSentenceKKPhonetic(activeEn);
              const activePhonetic =
                nowPlaying?.channel === 'vocab' && nowPlaying.displayPhonetic
                  ? nowPlaying.displayPhonetic
                  : activeEn === activeVocab.cleanWord
                  ? activeVocab.taiwanSound
                  : getMandarinPhoneticFromSentence(activeEn);
              const activeBadge =
                nowPlaying?.channel === 'vocab' && nowPlaying.narrationZh
                  ? nowPlaying.narrationZh
                  : activeVocab.wordVariations
                  ? '單字講堂 · 一字多用變身'
                  : '單字講堂 · 一字雙世界';
              const isShowingSubSentence =
                activeEn.trim().toLowerCase() !== activeVocab.cleanWord.trim().toLowerCase();
              const isVariationOrExternalPreview =
                activeVocabVariationIdx !== null ||
                (isShowingSubSentence &&
                  activeEn !== activeVocab.fabExample.en &&
                  activeEn !== activeVocab.lifeExample?.en);

              const triggerVocabSelect = (payload: ActiveSentenceSelectionPayload) => {
                playClickSound();
                onSelectActiveSentence?.(payload);
              };

              return (
                <div className="flex-1 flex flex-col justify-center space-y-4 min-w-0">
                  <div
                    data-testid="vocab-active-sentence-hero"
                    className="flex flex-col items-center text-center space-y-2.5 p-4 rounded-2xl bg-slate-900/95 border border-amber-400/40"
                  >
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      <DualCodingIcon
                        text={isShowingSubSentence ? activeEn : activeVocab.cleanWord}
                        fallbackText={activeZh}
                        size={24}
                        showLabel
                      />
                      <span className="px-2.5 py-0.5 rounded-md bg-amber-400/20 text-amber-200 border border-amber-400/45 text-xs sm:text-sm font-black">
                        {activeBadge}
                      </span>
                      {isSinglePreviewActive && (
                        <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 text-xs font-black">
                          單句試聽中
                        </span>
                      )}
                      {!isShowingSubSentence && (activeVocab.isDailyCore || activeVocab.isImported) && (
                        <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-400/40 text-xs sm:text-sm font-bold">
                          {activeVocab.isImported ? '自訂單字' : '今日核心詞'}
                        </span>
                      )}
                      {isSinglePreviewActive && onResumeAutoPlay && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            playClickSound();
                            onResumeAutoPlay();
                          }}
                          className="px-2.5 py-0.5 rounded-md bg-emerald-400 hover:bg-emerald-300 text-xs font-black text-slate-950 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-slate-950" />
                          <span>恢復連播</span>
                        </button>
                      )}
                      {isShowingSubSentence && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            triggerVocabSelect({
                              badge: '單字講堂 · 核心詞',
                              en: activeVocab.cleanWord,
                              zh: activeVocab.translation,
                              kk: activeVocab.kkPhonetic,
                              phonetic: activeVocab.taiwanSound,
                              narrationZh: `${activeVocab.cleanWord}（${activeVocab.translation}）`,
                              promptText: `核心詞：${activeVocab.cleanWord}（${activeVocab.translation}）`,
                              variationIndex: null,
                              speakRate: speechRate,
                            });
                          }}
                          className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-xs font-bold text-slate-300 hover:text-amber-300 cursor-pointer"
                        >
                          回核心詞：{activeVocab.cleanWord}
                        </button>
                      )}
                    </div>

                    {isShowingSubSentence ? (
                      <div className="text-left">
                        <KaraokeBilingualDisplay
                          english={activeEn}
                          chinese={activeZh}
                          kk={activeKk}
                          phonetic={activePhonetic}
                          size="stage"
                        />
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            triggerVocabSelect({
                              badge: activeBadge,
                              en: activeEn,
                              zh: activeZh,
                              kk: activeKk,
                              phonetic: activePhonetic,
                              narrationZh: activeBadge,
                              promptText: `${activeBadge}：${activeEn}`,
                              variationIndex: activeVocabVariationIdx,
                              speakRate: speechRate,
                            });
                          }}
                          className="font-en text-2xl sm:text-4xl font-black tracking-tight text-white hover:text-amber-200 cursor-pointer inline-flex items-center justify-center gap-2.5 break-words"
                          aria-label="點擊朗讀目前主句"
                        >
                          <span>{renderStressedWord(activeVocab)}</span>
                          <Volume2 className="w-6 h-6 text-amber-400 shrink-0" />
                        </button>

                        <div className="flex flex-wrap items-center justify-center gap-2.5 text-sm sm:text-base font-mono text-slate-200">
                          {activeKk && (
                            <span className="text-cyan-300 font-bold">{activeKk}</span>
                          )}
                          {activePhonetic && <span>· {activePhonetic}</span>}
                        </div>

                        <div className="text-xl sm:text-2xl font-bold text-amber-300 break-words">
                          {activeZh}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Dual World Usage Cards: 聚焦變身單句試聽時自動收合原詞卡片，避免視覺錯亂 */}
                  {isVariationOrExternalPreview && !showOriginalUsageOverride ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        playClickSound();
                        setShowOriginalUsageOverride(true);
                      }}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900/75 hover:bg-slate-800/85 border border-slate-700/80 text-xs sm:text-sm font-bold text-slate-300 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span>目前聚焦「換位置變意思」單句試聽 · 展開原詞《{activeVocab.cleanWord}》廠區／生活對照</span>
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ) : (
                    <div className="space-y-2">
                      {isVariationOrExternalPreview && showOriginalUsageOverride && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            playClickSound();
                            setShowOriginalUsageOverride(false);
                          }}
                          className="text-xs font-bold text-slate-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                          <span>收合原詞對照</span>
                        </button>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            triggerVocabSelect({
                              badge: `廠區用法 · ${activeVocab.cleanWord}`,
                              en: activeVocab.fabExample.en,
                              zh: activeVocab.fabExample.zh || activeVocab.translation,
                              kk: getSentenceKKPhonetic(activeVocab.fabExample.en),
                              phonetic: getMandarinPhoneticFromSentence(activeVocab.fabExample.en),
                              narrationZh: `廠區用法 · ${activeVocab.cleanWord}（${activeVocab.translation}）`,
                              promptText: `[廠區用法] ${activeVocab.cleanWord}：${activeVocab.fabExample.en}`,
                              variationIndex: null,
                              speakRate: speechRate,
                            });
                          }}
                          className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                            activeEn === activeVocab.fabExample.en
                              ? 'bg-cyan-500/15 border-cyan-400 ring-1 ring-cyan-400/60'
                              : 'bg-slate-900/95 hover:bg-slate-800/90 border-cyan-500/35'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs sm:text-sm font-black text-cyan-300">
                            <span>廠區用法</span>
                            <Volume2 className="w-4 h-4" />
                          </div>
                          <div className="font-en text-base sm:text-lg font-black text-white leading-snug break-words">
                            {activeVocab.fabExample.en}
                          </div>
                          <div className="text-sm sm:text-base text-slate-200 break-words">
                            {activeVocab.fabExample.zh}
                          </div>
                        </button>

                        {activeVocab.lifeExample ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              triggerVocabSelect({
                                badge: `生活用法 · ${activeVocab.cleanWord}`,
                                en: activeVocab.lifeExample!.en,
                                zh: activeVocab.lifeExample!.zh,
                                kk: getSentenceKKPhonetic(activeVocab.lifeExample!.en),
                                phonetic: getMandarinPhoneticFromSentence(activeVocab.lifeExample!.en),
                                narrationZh: `生活用法 · ${activeVocab.cleanWord}（${activeVocab.translation}）`,
                                promptText: `[生活用法] ${activeVocab.cleanWord}：${activeVocab.lifeExample!.en}`,
                                variationIndex: null,
                                speakRate: speechRate,
                              });
                            }}
                            className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                              activeEn === activeVocab.lifeExample.en
                                ? 'bg-amber-400/15 border-amber-400 ring-1 ring-amber-400/60'
                                : 'bg-slate-900/95 hover:bg-slate-800/90 border-amber-400/35'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs sm:text-sm font-black text-amber-300">
                              <span>生活用法（一字雙世界）</span>
                              <Volume2 className="w-4 h-4" />
                            </div>
                            <div className="font-en text-base sm:text-lg font-black text-white leading-snug break-words">
                              {activeVocab.lifeExample.en}
                            </div>
                            <div className="text-sm sm:text-base text-slate-200 break-words">
                              {activeVocab.lifeExample.zh}
                            </div>
                          </button>
                        ) : (
                          <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col justify-center">
                            <div className="text-xs sm:text-sm font-black text-amber-300 mb-1">記憶口訣</div>
                            <div className="text-sm text-slate-200 leading-relaxed">
                              {activeVocab.memoryTip}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 一字多用變身（同字 3 句連學，點擊即時同步上排大字與語音） */}
                  {activeVocab.wordVariations && (
                    <WordVariationCard
                      entry={activeVocab.wordVariations}
                      activeVariationIndex={activeVocabVariationIdx}
                      speechSpeed={speechRate}
                      onSpeakSentence={(en, idx) => {
                        const v = activeVocab.wordVariations!.variations[idx];
                        if (!v) return;
                        const coreLabel = formatWordVariationLabel(
                          activeVocab.cleanWord,
                          activeVocab.wordVariations!.word,
                          v.meaningZh
                        );
                        triggerVocabSelect({
                          badge: `${v.role} · ${v.scene} · ${coreLabel}`,
                          en: v.en,
                          zh: v.zh,
                          kk: getSentenceKKPhonetic(v.en),
                          phonetic: getMandarinPhoneticFromSentence(v.en),
                          narrationZh: `${v.role} · ${v.scene}：${coreLabel}`,
                          promptText: `[單句試聽 · ${v.role}] ${coreLabel}：${v.en}`,
                          variationIndex: idx,
                          speakRate: speechRate,
                        });
                      }}
                      onSelectAntiMistranslation={(card) => {
                        triggerVocabSelect({
                          badge: `防機翻誤譯 · ${card.domain === 'fab' ? '廠區現場' : '生活地道'} · ${card.term}`,
                          en: card.shortExampleEn || card.rightEn,
                          zh: `${card.shortExampleZh || card.rightZh}（避開機翻：${card.wrongLiteralEn}）`,
                          kk: card.kkPhonetic || getSentenceKKPhonetic(card.shortExampleEn || card.rightEn),
                          phonetic: getMandarinPhoneticFromSentence(card.shortExampleEn || card.rightEn),
                          narrationZh: card.wrongNoteZh,
                          promptText: `[單句試聽 · 防機翻] ${card.term} → ${card.rightEn}`,
                          variationIndex: null,
                          speakRate: speechRate,
                        });
                      }}
                    />
                  )}
                </div>
              );
            })()}

            {channel === 'aoi' && activeAoi && (
              <div className="flex-1 flex flex-col justify-center space-y-3.5 min-w-0">
                {/* AOI 實戰 3 步驟流程條（① 發現異狀 → ② 檢查處理 → ③ 確認完工） */}
                <StoryThreeStepBar
                  currentIndex={
                    activeAoiTermText && activeAoi.keyTerms.length > 0
                      ? Math.max(
                          0,
                          activeAoi.keyTerms.findIndex(
                            (t) => t.en.toLowerCase() === activeAoiTermText.toLowerCase()
                          )
                        )
                      : aoiIndex
                  }
                  totalSteps={
                    activeAoiTermText && activeAoi.keyTerms.length > 0
                      ? activeAoi.keyTerms.length
                      : Math.max(3, aoiChapters.length)
                  }
                  themeOrDomain="aoi"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-0.5 rounded-md bg-cyan-400/20 border border-cyan-400/40 text-cyan-300 text-xs sm:text-sm font-black">
                    {activeAoi.sourceBadge}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-slate-200 text-xs sm:text-sm font-mono">
                    約 {activeAoi.durationSec} 秒
                  </span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-black text-white leading-snug">
                  {activeAoi.chapterTitle}
                </h3>

                <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 text-sm sm:text-base text-slate-200 leading-relaxed">
                  {activeAoi.zhNarration}
                </div>

                {/* Highlighted Key English Terms */}
                {activeAoi.keyTerms.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {activeAoi.keyTerms.map((term, idx) => {
                      const isSpokenNow =
                        activeAoiTermText &&
                        activeAoiTermText.toLowerCase() === term.en.toLowerCase();
                      return (
                        <button
                          key={`${activeAoi.id}-term-${idx}`}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            onSelectActiveSentence?.({
                              badge: `AOI 有聲課 · ${activeAoi.sourceBadge}`,
                              en: term.spokenEn || term.en,
                              zh: term.zh || activeAoi.chapterTitle,
                              kk: getSentenceKKPhonetic(term.spokenEn || term.en),
                              phonetic: getMandarinPhoneticFromSentence(term.spokenEn || term.en),
                              narrationZh: `${activeAoi.chapterTitle} · 核心術語`,
                              promptText: `[AOI 術語] ${term.en}${term.zh ? `（${term.zh}）` : ''}`,
                              variationIndex: null,
                              speakRate: speechRate,
                            });
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                            isSpokenNow
                              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                              : 'bg-slate-950 hover:bg-slate-800 text-cyan-200 border-cyan-500/35'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{term.en}</span>
                          {term.zh && (
                            <span
                              className={`text-xs ${
                                isSpokenNow ? 'text-slate-900' : 'text-slate-300'
                              }`}
                            >
                              {term.zh}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeAoi.exampleEn && (
                  <div className="p-4 rounded-xl bg-cyan-950/35 border border-cyan-500/40 space-y-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        playClickSound();
                        onSelectActiveSentence?.({
                          badge: `AOI 有聲課 · ${activeAoi.sourceBadge}`,
                          en: activeAoi.exampleEn,
                          zh: activeAoi.exampleZh || activeAoi.chapterTitle,
                          kk: getSentenceKKPhonetic(activeAoi.exampleEn),
                          phonetic: getMandarinPhoneticFromSentence(activeAoi.exampleEn),
                          narrationZh: `${activeAoi.chapterTitle} · 關鍵現場例句`,
                          promptText: `[AOI 例句] ${activeAoi.exampleEn}`,
                          variationIndex: null,
                          speakRate: speechRate,
                        });
                      }}
                      className="text-xs sm:text-sm font-black text-cyan-300 hover:text-cyan-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span>{rateLabel} 關鍵現場例句（點擊單聽）</span>
                    </button>
                    <InteractiveLearningModePanel
                      english={activeAoi.exampleEn}
                      chinese={activeAoi.exampleZh || activeAoi.chapterTitle}
                      kk={getSentenceKKPhonetic(activeAoi.exampleEn)}
                      phonetic={getMandarinPhoneticFromSentence(activeAoi.exampleEn)}
                      domain="fab"
                      isParentPlaying={isPlaying}
                    />
                  </div>
                )}
              </div>
            )}

            {channel === 'bookmarks' && activeSaved && (
              <div className="flex-1 flex flex-col justify-center space-y-3.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/45 text-amber-300 text-xs sm:text-sm font-black">
                    {activeSaved.badge}
                  </span>
                  <span className="text-sm font-bold text-slate-300">{activeSaved.title}</span>
                </div>

                <InteractiveLearningModePanel
                  english={activeSaved.english}
                  chinese={activeSaved.chinese}
                  kk={getSentenceKKPhonetic(activeSaved.english)}
                  phonetic={getMandarinPhoneticFromSentence(activeSaved.english)}
                  isParentPlaying={isPlaying}
                />

                {activeSaved.noteZh && (
                  <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-400/40 text-sm sm:text-base text-amber-100 leading-relaxed">
                    <span className="font-black text-amber-300 mr-1.5">我的交接筆記：</span>
                    {activeSaved.noteZh}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Track / Program Queue List (Hidden when Desktop Zen Collapse is active) */}
          {!isZenCollapsed && (
          <div className="lg:col-span-4 bg-slate-900/85 border border-slate-800 rounded-2xl p-3.5 flex flex-col min-h-[220px] max-h-[420px] lg:max-h-[460px] min-w-0">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 shrink-0">
              <span className="text-sm font-black text-slate-100">
                {channel === 'radio'
                  ? '綜合電台課表'
                  : channel === 'vocab'
                  ? '單字講堂清單'
                  : channel === 'aoi'
                  ? 'AOI 短講章節'
                  : '收藏與筆記清單'}
              </span>
              <span className="text-xs sm:text-sm font-mono text-slate-300 tabular-nums">
                {activeIdx + 1}/{totalCount}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {channel === 'radio' &&
                radioSegments.map((seg, idx) => {
                  const selected = idx === radioIndex;
                  const titleText =
                    seg.kind === 'daily-sentence'
                      ? String(seg.lesson?.english_sentence ?? '')
                      : seg.kind === 'vocab-spot'
                      ? `${seg.vocabTrack?.cleanWord ?? ''} · ${seg.vocabTrack?.translation ?? ''}`
                      : seg.kind === 'mini-story'
                      ? String(seg.miniStory?.title ?? '')
                      : seg.kind === 'aoi-brief'
                      ? String(seg.aoiChapter?.chapterTitle ?? '')
                      : `快問快答：${seg.quizPromptZh ?? ''}`;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onSelectRadioIndex(idx);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                          : 'bg-slate-950/80 hover:bg-slate-800/80 text-slate-200 border-slate-800/90'
                      }`}
                    >
                      <div
                        className={`text-xs font-mono ${
                          selected ? 'text-slate-900 font-bold' : 'text-amber-300'
                        }`}
                      >
                        #{idx + 1} · {seg.segmentBadge.replace(/^📻\s*綜合電台\s*·\s*/, '')}
                      </div>
                      <div className="truncate mt-0.5 font-bold">{titleText}</div>
                    </button>
                  );
                })}

              {channel === 'vocab' &&
                vocabTracks.map((tr, idx) => {
                  const selected = idx === vocabIndex;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onSelectVocabIndex(idx);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                          : 'bg-slate-950/80 hover:bg-slate-800/80 text-slate-200 border-slate-800/90'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-black truncate">{tr.cleanWord}</div>
                        <div
                          className={`text-xs truncate ${
                            selected ? 'text-slate-900' : 'text-slate-300'
                          }`}
                        >
                          {tr.translation}
                        </div>
                      </div>
                      {tr.lifeExample && (
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-bold shrink-0 ${
                            selected
                              ? 'bg-slate-950/20 text-slate-950'
                              : 'bg-amber-400/15 text-amber-300'
                          }`}
                        >
                          雙世界
                        </span>
                      )}
                    </button>
                  );
                })}

              {channel === 'aoi' &&
                visibleAoiEntries.map(({ chapter, originalIndex }) => {
                  const selected = originalIndex === aoiIndex;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onSelectAoiIndex(originalIndex);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black'
                          : 'bg-slate-950/80 hover:bg-slate-800/80 text-slate-200 border-slate-800/90'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-mono">
                        <span className={selected ? 'text-slate-900 font-bold' : 'text-cyan-300'}>
                          {chapter.sourceBadge}
                        </span>
                        <span className={selected ? 'text-slate-900' : 'text-slate-400'}>
                          {chapter.durationSec}s
                        </span>
                      </div>
                      <div className="truncate mt-0.5 font-bold">{chapter.chapterTitle}</div>
                    </button>
                  );
                })}

              {channel === 'bookmarks' &&
                savedTracks.map((tr, idx) => {
                  const selected = idx === savedIndex;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onSelectSavedIndex(idx);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                          : 'bg-slate-950/80 hover:bg-slate-800/80 text-slate-200 border-slate-800/90'
                      }`}
                    >
                      <div
                        className={`text-xs font-bold ${
                          selected ? 'text-slate-900' : 'text-amber-300'
                        }`}
                      >
                        {tr.badge}
                      </div>
                      <div className="truncate font-black mt-0.5">{tr.english}</div>
                      <div
                        className={`truncate text-xs ${
                          selected ? 'text-slate-900' : 'text-slate-300'
                        }`}
                      >
                        {tr.chinese}
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
          )}
        </div>
      )}
    </div>
  );
};
