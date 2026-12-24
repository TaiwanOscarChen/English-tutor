import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Sparkles,
  BookOpen,
  Lightbulb,
  Volume2,
  BookmarkCheck,
  BookmarkPlus,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Wand2,
} from 'lucide-react';
import {
  AiGeneratedMiniStory,
  AiPlainExplainResult,
  AiStoryStyleId,
  collectTopWeakWordsForStory,
  explainSentencePlainly,
  generateAiMiniStory,
  generateWeakWordsMiniStory,
  getAiDailyQuotaStatus,
  saveAiMiniStoryToDriveLibrary,
} from '../services/aiService';
import { MULTI_STORY_THEMES } from '../data/miniSerialStories';
import { speechEngine, useKaraokeSync } from '../utils/speechEngine';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';
import { StoryThreeStepBar } from './StoryThreeStepBar';

export type AiDrawerMode = 'story' | 'explain' | 'weak_story';

export interface AiStoryAndExplainDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: AiDrawerMode;
  coreWord: string;
  sentence: string;
  chinese?: string;
  speechSpeed: number;
}

export const AiStoryAndExplainDrawer: React.FC<AiStoryAndExplainDrawerProps> = ({
  isOpen,
  onClose,
  initialMode = 'story',
  coreWord,
  sentence,
  chinese = '',
  speechSpeed,
}) => {
  const [mode, setMode] = useState<AiDrawerMode>(initialMode);
  const [style, setStyle] = useState<AiStoryStyleId>('funny');
  const [ultraSimple, setUltraSimple] = useState(true);
  const [story, setStory] = useState<AiGeneratedMiniStory | null>(null);
  const [explain, setExplain] = useState<AiPlainExplainResult | null>(null);
  const [weakWords, setWeakWords] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [savedStoryId, setSavedStoryId] = useState<string | null>(null);
  const [activeLineIdx, setActiveLineIdx] = useState<number>(-1);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [quotaRemaining, setQuotaRemaining] = useState(() => getAiDailyQuotaStatus().remaining);
  const karaoke = useKaraokeSync();

  const loadStory = useCallback(
    async (targetStyle: AiStoryStyleId, isEasy: boolean, forceRefresh = false) => {
      setIsLoading(true);
      setSavedStoryId(null);
      try {
        const result = await generateAiMiniStory({
          coreWord: coreWord || 'check',
          baseSentence: sentence,
          style: targetStyle,
          ultraSimple: isEasy,
          forceRefresh,
        });
        setStory(result);
        setQuotaRemaining(getAiDailyQuotaStatus().remaining);
      } finally {
        setIsLoading(false);
      }
    },
    [coreWord, sentence]
  );

  const loadExplain = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await explainSentencePlainly({
        sentence: sentence || coreWord || 'Check the sensor.',
        zh: chinese,
        coreWord,
      });
      setExplain(result);
      setQuotaRemaining(getAiDailyQuotaStatus().remaining);
    } finally {
      setIsLoading(false);
    }
  }, [sentence, chinese, coreWord]);

  const loadWeakStory = useCallback(async (forceRefresh = false) => {
    setIsLoading(true);
    setSavedStoryId(null);
    const words = collectTopWeakWordsForStory(3);
    setWeakWords(words);
    try {
      const result = await generateWeakWordsMiniStory(words, forceRefresh);
      setStory(result);
      setQuotaRemaining(getAiDailyQuotaStatus().remaining);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setActiveLineIdx(-1);
    setIsPlayingAll(false);
    if (initialMode === 'explain') {
      void loadExplain();
    } else if (initialMode === 'weak_story') {
      void loadWeakStory(false);
    } else {
      void loadStory(style, ultraSimple, false);
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        speechEngine.cancel();
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleSwitchMode = (nextMode: AiDrawerMode) => {
    playClickSound();
    speechEngine.cancel();
    setIsPlayingAll(false);
    setActiveLineIdx(-1);
    setMode(nextMode);
    if (nextMode === 'explain') {
      void loadExplain();
    } else if (nextMode === 'weak_story') {
      void loadWeakStory(false);
    } else {
      void loadStory(style, ultraSimple, false);
    }
  };

  const handlePlayAllStory = async () => {
    if (!story) return;
    if (isPlayingAll) {
      speechEngine.cancel();
      setIsPlayingAll(false);
      setActiveLineIdx(-1);
      return;
    }
    playClickSound();
    setIsPlayingAll(true);
    try {
      for (let i = 0; i < story.lines.length; i++) {
        setActiveLineIdx(i);
        const line = story.lines[i];
        await speechEngine.speak(line.en, {
          lang: 'en-US',
          rate: speechSpeed,
          speakerRole: line.speaker,
        });
        await speechEngine.speak(line.zh, {
          lang: 'zh-TW',
          rate: speechSpeed,
        });
      }
    } finally {
      setIsPlayingAll(false);
    }
  };

  const handleSaveToDrive = () => {
    if (!story) return;
    saveAiMiniStoryToDriveLibrary(story);
    setSavedStoryId(story.id);
    playSuccessChime();
  };

  const renderKaraokeText = (text: string, isLineFocused: boolean) => {
    const isActive =
      isLineFocused &&
      karaoke.isSpeaking &&
      (karaoke.lang === 'en-US' || karaoke.lang === 'en-GB') &&
      karaoke.currentWordIndex >= 0;

    const tokens = text.split(/(\s+)/);
    let wordIdx = 0;
    return tokens.map((tok, i) => {
      if (!/[A-Za-z0-9]/.test(tok)) {
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      }
      const idx = wordIdx++;
      const isCurrent = isActive && idx === karaoke.currentWordIndex;
      const cleanWord = tok.replace(/[^A-Za-z'-]/g, '');
      return (
        <button
          key={i}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (cleanWord) void speechEngine.speakWordSlow(cleanWord);
          }}
          title="點單字 0.65x 慢讀"
          className={`inline rounded-md px-0.5 transition-colors cursor-pointer ${
            isCurrent
              ? 'bg-amber-400 text-slate-950 font-black'
              : 'hover:text-amber-300'
          }`}
        >
          {tok}
        </button>
      );
    });
  };

  const activeStepIndex =
    story && activeLineIdx >= 0
      ? Math.min(2, Math.floor((activeLineIdx / Math.max(1, story.lines.length)) * 3))
      : 0;

  return (
    <div
      data-testid="ai-story-explain-drawer"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/85 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI 陪伴故事與白話解析"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F172A] border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-[#0B1120]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-base sm:text-lg font-bold text-white">
              <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
              <span>AI 陪伴學習室</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              自動永久快取省流量 · 今日免費 AI 剩餘 {quotaRemaining} 次
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              speechEngine.cancel();
              onClose();
            }}
            aria-label="關閉 AI 學習室"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="shrink-0 px-4 py-2.5 border-b border-slate-800 bg-slate-950/70 grid grid-cols-3 gap-2">
          {[
            { id: 'story' as const, label: 'AI 換個故事', icon: BookOpen },
            { id: 'explain' as const, label: '白話講給我聽', icon: Lightbulb },
            { id: 'weak_story' as const, label: '弱點詞編劇', icon: Wand2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchMode(tab.id)}
                className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 pb-[max(24px,env(safe-area-inset-bottom))] space-y-4">
          {mode === 'story' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {MULTI_STORY_THEMES.map((t) => {
                    const active = style === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setStyle(t.id);
                          void loadStory(t.id, ultraSimple, false);
                        }}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-bold'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        {t.shortLabel}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    const next = !ultraSimple;
                    setUltraSimple(next);
                    void loadStory(style, next, false);
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                    ultraSimple
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  超簡單 3–5 字：{ultraSimple ? '開' : '關'}
                </button>
              </div>
            </div>
          )}

          {mode === 'weak_story' && (
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm text-slate-300">
                自動抓取常忘關鍵詞：
                <span className="font-en font-bold text-amber-300 ml-1.5">
                  {weakWords.join(' · ')}
                </span>
              </div>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadWeakStory(true)}
                className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>重編一篇</span>
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-300">
              <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
              <span className="text-sm font-medium">正在為你客製超白話內容…</span>
            </div>
          ) : mode === 'explain' && explain ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-950/90 border border-slate-800 p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="font-en text-2xl font-bold text-white leading-snug">
                    {explain.sentence}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      void speechEngine.speak(explain.sentence, { lang: 'en-US', rate: speechSpeed });
                    }}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="播放原句"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
                {chinese && <div className="text-base text-amber-200">{chinese}</div>}
              </div>

              <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-2">
                <div className="text-xs font-semibold text-cyan-300">朋友白話直接講</div>
                <p className="text-base text-slate-100 leading-relaxed">{explain.friendExplainZh}</p>
              </div>

              <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-2">
                <div className="text-xs font-semibold text-emerald-300">生活秒懂比喻</div>
                <p className="text-base text-slate-200 leading-relaxed">{explain.lifeAnalogyZh}</p>
                <div className="pt-2 border-t border-slate-800 text-sm font-mono text-amber-300">
                  {explain.chunkFormula}
                </div>
              </div>

              <div className="rounded-2xl bg-rose-950/30 border border-rose-500/35 p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>台灣人最常踩的直翻地雷</span>
                </div>
                <div className="text-sm text-rose-200">誤解：{explain.taiwanPitfall.wrongZh}</div>
                <div className="text-sm font-semibold text-emerald-300">
                  正解：{explain.taiwanPitfall.rightZh}
                </div>
                <div className="text-sm font-en text-slate-200 pt-1">
                  例句：{explain.taiwanPitfall.example}
                </div>
              </div>
            </div>
          ) : (mode === 'story' || mode === 'weak_story') && story ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg sm:text-xl font-bold text-white">{story.title}</h3>
                    <p className="text-sm text-slate-400 mt-0.5">{story.hookLine}</p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 shrink-0 pt-1">
                    {story.source === 'cache'
                      ? '本機快取 · 0 次消耗'
                      : story.source === 'offline_fallback'
                      ? '離線故事庫'
                      : 'AI 剛編好'}
                  </span>
                </div>
                <StoryThreeStepBar
                  currentIndex={activeStepIndex}
                  totalSteps={3}
                  customLabels={story.steps}
                />
              </div>

              <div className="space-y-2.5">
                {story.lines.map((line, idx) => {
                  const focused = activeLineIdx === idx;
                  return (
                    <div
                      key={`${line.en}-${idx}`}
                      onClick={() => {
                        setActiveLineIdx(idx);
                        void speechEngine.speak(line.en, {
                          lang: 'en-US',
                          rate: speechSpeed,
                          speakerRole: line.speaker,
                        });
                      }}
                      className={`rounded-2xl p-3.5 border transition-colors cursor-pointer ${
                        focused
                          ? 'bg-slate-900 border-amber-400 shadow-sm'
                          : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-mono text-slate-400">
                            {line.speaker === 'A' ? '角色 A' : '角色 B'}
                            {line.linkingTip ? ` · 連音 ${line.linkingTip}` : ''}
                          </div>
                          <div className="font-en text-xl sm:text-2xl font-bold text-white leading-snug">
                            {renderKaraokeText(line.en, focused)}
                          </div>
                          <div className="text-base text-slate-300">{line.zh}</div>
                        </div>
                        <button
                          type="button"
                          aria-label="播這一句"
                          className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-950 border border-slate-800 text-amber-300 flex items-center justify-center shrink-0"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-3.5 text-sm text-slate-300 space-y-1">
                <div>{story.funNote}</div>
                <div className="text-xs text-cyan-300">{story.cliffhanger}</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handlePlayAllStory}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{isPlayingAll ? '停止連播' : '一鍵連播這篇故事'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveToDrive}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl border font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    savedStoryId === story.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-white'
                  }`}
                >
                  {savedStoryId === story.id ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" />
                      <span>已存進駕車故事館（離線可聽）</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-4 h-4" />
                      <span>存進駕車故事館</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
