import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  Square,
  Shuffle,
  Car,
  MessageCircle,
  Search,
  Sparkles,
  Lightbulb,
  Wand2,
  Volume2,
  Eye,
  EyeOff,
  Users,
  Puzzle,
  Repeat,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  BookOpen,
  RotateCcw,
  Pin,
  Timer,
  Flame,
  Gauge,
  WifiOff,
  Mic,
  Film,
  Ear,
  Split,
} from 'lucide-react';
import {
  EPISODIC_MINI_SERIALS,
  MULTI_STORY_THEMES,
  MultiStoryThemeId,
  PARALLEL_UNIVERSE_STORIES,
} from '../data/miniSerialStories';
import {
  SPEECH_BACKGROUND_PAUSED_EVENT,
  speechEngine,
  useKaraokeSync,
} from '../utils/speechEngine';
import { playClickSound, playSoftFollowDing, playSuccessChime } from '../utils/audioEffects';
import { SelfRecordCompareButton } from './SelfRecordCompareButton';
import { AiDrawerMode } from './AiStoryAndExplainDrawer';
import { extractSentenceStressHighlights } from '../utils/syllableStress';
import {
  detectTaiwanPronunciationTip,
  getEnglishRhythmTokens,
  getLongSyllableWords,
  getWarmTaiwanEncouragement,
  splitSentenceIntoTwoHalves,
} from '../utils/pronunciationCoach';
import {
  clearPinnedNemesis,
  loadPinnedNemesis,
  PINNED_NEMESIS_EVENT,
  PinnedNemesisItem,
  pinNemesisSentence,
} from '../utils/pinnedNemesis';

type HeroInteractiveMode = 'listen' | 'echo' | 'roleplay' | 'blocks' | 'mask' | 'swap';
type MaskRevealState = 'both' | 'hide_zh' | 'hide_en';
type HelperPanelId = 'none' | 'stress' | 'record' | 'serial';

export interface ModernHomeDashboardProps {
  todayCompletedCount: number;
  dailyGoalTarget?: number;
  streakCount?: number;
  visitedCount?: number;
  totalLessonsCount?: number;
  speechSpeed: number;
  onChangeSpeechSpeed?: (speed: number) => void;
  isOffline?: boolean;
  onOpenDriveMode: () => void;
  onOpenHud?: () => void;
  onOpenAiChat: () => void;
  onOpenQuickLookup: () => void;
  onOpenRedLightChallenge?: () => void;
  onOpenAiDrawer: (payload: {
    mode: AiDrawerMode;
    coreWord: string;
    sentence: string;
    chinese: string;
  }) => void;
  onMarkPracticeStepDone?: () => void;
  showFullLessonDeck: boolean;
  onToggleFullLessonDeck: () => void;
}

const SPEED_CYCLE = [0.65, 0.75, 0.9] as const;

function getGentleGreeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 11) return '早安';
  if (h < 18) return '午安';
  return '晚安';
}

function getNextSpeed(current: number): number {
  const idx = SPEED_CYCLE.findIndex((s) => Math.abs(s - current) < 0.04);
  if (idx === -1) return 0.75;
  return SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
}

function renderCleanSpacedLinking(text: string): React.ReactNode {
  if (!text.includes('‿')) return text;
  const parts = text.split('‿');
  return parts.map((segment, i) => (
    <React.Fragment key={i}>
      {segment}
      {i < parts.length - 1 && (
        <span className="inline-block mx-1 text-amber-400/75 font-normal select-none" aria-hidden="true">
          ‿
        </span>
      )}
    </React.Fragment>
  ));
}

export const ModernHomeDashboard: React.FC<ModernHomeDashboardProps> = ({
  todayCompletedCount,
  dailyGoalTarget = 2,
  streakCount = 0,
  visitedCount = 0,
  totalLessonsCount = 0,
  speechSpeed,
  onChangeSpeechSpeed,
  isOffline = false,
  onOpenDriveMode,
  onOpenHud,
  onOpenAiChat,
  onOpenQuickLookup,
  onOpenRedLightChallenge,
  onOpenAiDrawer,
  onMarkPracticeStepDone,
  showFullLessonDeck,
  onToggleFullLessonDeck,
}) => {
  const [selectedTheme, setSelectedTheme] = useState<MultiStoryThemeId>(() => {
    const dayIdx = new Date().getDate() % MULTI_STORY_THEMES.length;
    return MULTI_STORY_THEMES[dayIdx].id;
  });
  const [interactiveMode, setInteractiveMode] = useState<HeroInteractiveMode>('listen');
  const [maskState, setMaskState] = useState<MaskRevealState>('both');
  const [selectedLineIdx, setSelectedLineIdx] = useState<number>(0);
  const [isPlayingStory, setIsPlayingStory] = useState(false);
  const [roleCountdown, setRoleCountdown] = useState<number | null>(null);
  const [swapIdx, setSwapIdx] = useState(0);
  const [activeHelper, setActiveHelper] = useState<HelperPanelId>('none');

  // Pinned Nemesis Sentence ("釘選今日死敵句")
  const [pinnedNemesis, setPinnedNemesis] = useState<PinnedNemesisItem | null>(() =>
    loadPinnedNemesis()
  );

  // Scramble blocks state
  const [pickedBlockIndices, setPickedBlockIndices] = useState<number[]>([]);
  const [blockSolved, setBlockSolved] = useState(false);

  // Collapsible 1-min serial drawer state
  const [serialIdx, setSerialIdx] = useState(0);
  const [episodeIdx, setEpisodeIdx] = useState(0);
  const [isPlayingEpisode, setIsPlayingEpisode] = useState(false);
  const [activeEpLineIdx, setActiveEpLineIdx] = useState(-1);

  // Pronunciation Coach & Warm Companion states
  const [echoStage, setEchoStage] = useState<'idle' | 'coach' | 'mental' | 'speak'>('idle');
  const [echoSecLeft, setEchoSecLeft] = useState<number | null>(null);
  const [replayCounts, setReplayCounts] = useState<Record<string, number>>({});
  const [activeHalfIdx, setActiveHalfIdx] = useState<0 | 1 | null>(null);
  const [activeSyllableBeat, setActiveSyllableBeat] = useState<{ word: string; idx: number } | null>(null);
  const [warmBannerZh, setWarmBannerZh] = useState<string | null>(null);
  const [pausedByBackground, setPausedByBackground] = useState<boolean>(false);

  const playTokenRef = useRef(0);
  const completedPracticeKeysRef = useRef<Set<string>>(new Set());
  const karaoke = useKaraokeSync();

  const markUniquePracticeStepDone = useCallback(
    (practiceKey: string) => {
      const todayKey = `fse_home_done_keys_${new Date().toISOString().slice(0, 10)}`;
      try {
        if (completedPracticeKeysRef.current.size === 0) {
          const saved = localStorage.getItem(todayKey);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              parsed.forEach((k) => {
                if (typeof k === 'string') completedPracticeKeysRef.current.add(k);
              });
            }
          }
        }
      } catch {}
      if (completedPracticeKeysRef.current.has(practiceKey)) return;
      completedPracticeKeysRef.current.add(practiceKey);
      try {
        localStorage.setItem(todayKey, JSON.stringify(Array.from(completedPracticeKeysRef.current)));
      } catch {}
      onMarkPracticeStepDone?.();
    },
    [onMarkPracticeStepDone]
  );

  useEffect(() => {
    const syncPin = () => setPinnedNemesis(loadPinnedNemesis());
    window.addEventListener(PINNED_NEMESIS_EVENT, syncPin);
    window.addEventListener('storage', syncPin);
    return () => {
      window.removeEventListener(PINNED_NEMESIS_EVENT, syncPin);
      window.removeEventListener('storage', syncPin);
    };
  }, []);

  useEffect(() => {
    const handleBgPaused = () => {
      playTokenRef.current += 1;
      setIsPlayingStory((wasPlaying) => {
        if (wasPlaying) setPausedByBackground(true);
        return false;
      });
      setIsPlayingEpisode((wasPlaying) => {
        if (wasPlaying) setPausedByBackground(true);
        return false;
      });
      setRoleCountdown(null);
      setEchoStage('idle');
      setEchoSecLeft(null);
    };
    window.addEventListener(SPEECH_BACKGROUND_PAUSED_EVENT, handleBgPaused);
    return () => window.removeEventListener(SPEECH_BACKGROUND_PAUSED_EVENT, handleBgPaused);
  }, []);

  const activeStory = useMemo(() => {
    return (
      PARALLEL_UNIVERSE_STORIES.find((s) => s.theme === selectedTheme) ||
      PARALLEL_UNIVERSE_STORIES[0]
    );
  }, [selectedTheme]);

  const dialogueLines = activeStory.lines;
  const safeLineIdx = Math.max(0, Math.min(selectedLineIdx, dialogueLines.length - 1));
  const currentLine = dialogueLines[safeLineIdx] || dialogueLines[0];

  const activeSwap = activeStory.swapOptions[swapIdx % activeStory.swapOptions.length];
  const displayFocusEn =
    interactiveMode === 'swap' ? activeSwap.fullEn : currentLine?.en || activeStory.heroEn;
  const displayFocusZh =
    interactiveMode === 'swap' ? activeSwap.fullZh : currentLine?.zh || activeStory.heroZh;
  const displayFocusSpeaker =
    interactiveMode === 'swap' ? '替換句' : currentLine?.speaker === 'A' ? 'A' : 'B';

  const stressHighlights = useMemo(
    () => extractSentenceStressHighlights(displayFocusEn),
    [displayFocusEn]
  );
  const mouthTip = useMemo(
    () => detectTaiwanPronunciationTip(displayFocusEn),
    [displayFocusEn]
  );
  const longSyllableWords = useMemo(
    () => getLongSyllableWords(displayFocusEn),
    [displayFocusEn]
  );
  const halfSentenceParts = useMemo(
    () => splitSentenceIntoTwoHalves(displayFocusEn),
    [displayFocusEn]
  );
  const currentReplayCount = replayCounts[displayFocusEn.trim().toLowerCase()] || 0;

  const scrambledTokens = useMemo(() => {
    const words = displayFocusEn.replace(/[.!?]+$/g, '').split(/\s+/).filter(Boolean);
    const indexed = words.map((word, originalIndex) => ({ word, originalIndex }));
    const shifted = [...indexed];
    if (shifted.length >= 2) {
      const first = shifted.shift()!;
      shifted.push(first);
      if (shifted.length >= 4) {
        const tmp = shifted[0];
        shifted[0] = shifted[2];
        shifted[2] = tmp;
      }
    }
    return shifted;
  }, [displayFocusEn]);

  const stopAllPlayback = useCallback(() => {
    playTokenRef.current += 1;
    speechEngine.cancel();
    setIsPlayingStory(false);
    setRoleCountdown(null);
    setIsPlayingEpisode(false);
    setActiveEpLineIdx(-1);
    setEchoStage('idle');
    setEchoSecLeft(null);
    setActiveHalfIdx(null);
    setActiveSyllableBeat(null);
  }, []);

  useEffect(() => {
    return () => {
      playTokenRef.current += 1;
      speechEngine.cancel();
    };
  }, []);

  // Reset per-story interactive states cleanly when theme switches
  useEffect(() => {
    stopAllPlayback();
    setSelectedLineIdx(0);
    setPickedBlockIndices([]);
    setBlockSolved(false);
    setSwapIdx(0);
    setMaskState('both');
  }, [selectedTheme, stopAllPlayback]);

  // Reset blocks when switching active line
  useEffect(() => {
    setPickedBlockIndices([]);
    setBlockSolved(false);
  }, [safeLineIdx]);

  const speakSingleLine = useCallback(
    async (text: string, rateOverride?: number, countAsReplay = false) => {
      stopAllPlayback();
      if (countAsReplay && text.trim()) {
        const key = text.trim().toLowerCase();
        setReplayCounts((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
      }
      const token = ++playTokenRef.current;
      const rate = rateOverride ?? speechSpeed;
      await speechEngine.speak(text, {
        lang: 'en-US',
        rate,
        speakerRole: 'A',
      });
      if (playTokenRef.current === token) {
        setIsPlayingStory(false);
      }
    },
    [speechSpeed, stopAllPlayback]
  );

  // 回音法單句演練：教練依目前語速清晰唸 → 靜默 1.5s 腦中回音 → 柔和「叮」→ 留白 3s 開口跟讀
  const runEchoSingleLine = useCallback(
    async (text: string, speakerRole: 'A' | 'B' = 'A', token?: number): Promise<boolean> => {
      const activeToken = token ?? ++playTokenRef.current;
      setPausedByBackground(false);
      setEchoStage('coach');
      setEchoSecLeft(null);
      await speechEngine.speak(text, { lang: 'en-US', rate: speechSpeed, speakerRole });
      if (playTokenRef.current !== activeToken) return false;

      setEchoStage('mental');
      setEchoSecLeft(null);
      await new Promise((r) => setTimeout(r, 1500));
      if (playTokenRef.current !== activeToken) return false;

      playSoftFollowDing();
      setEchoStage('speak');
      for (let sec = 3; sec >= 1; sec--) {
        if (playTokenRef.current !== activeToken) return false;
        setEchoSecLeft(sec);
        await new Promise((r) => setTimeout(r, 1000));
      }
      if (playTokenRef.current !== activeToken) return false;

      setEchoStage('idle');
      setEchoSecLeft(null);
      return true;
    },
    [speechSpeed]
  );

  // 長單字分拍唸：依音節慢唸（拍間停 200ms）→ 完整順唸 1 次
  const handlePlaySyllableBeats = useCallback(
    async (word: string, syllables: string[]) => {
      playClickSound();
      stopAllPlayback();
      const token = ++playTokenRef.current;
      for (let i = 0; i < syllables.length; i++) {
        if (playTokenRef.current !== token) return;
        setActiveSyllableBeat({ word, idx: i });
        await speechEngine.speak(syllables[i], { lang: 'en-US', rate: 0.65, speakerRole: 'A' });
        if (playTokenRef.current !== token) return;
        await new Promise((r) => setTimeout(r, 200));
      }
      if (playTokenRef.current !== token) return;
      setActiveSyllableBeat({ word, idx: -1 });
      await speechEngine.speak(word, { lang: 'en-US', rate: speechSpeed, speakerRole: 'A' });
      if (playTokenRef.current === token) {
        setActiveSyllableBeat(null);
      }
    },
    [speechSpeed, stopAllPlayback]
  );

  // 卡關自動拆半句：依語意切兩段 ＋ 500ms 停頓慢唸
  const handlePlayHalfSentence = useCallback(async () => {
    if (!halfSentenceParts) return;
    playClickSound();
    stopAllPlayback();
    const token = ++playTokenRef.current;
    const [part1, part2] = halfSentenceParts;
    setActiveHalfIdx(0);
    await speechEngine.speak(part1, { lang: 'en-US', rate: 0.7, speakerRole: 'A' });
    if (playTokenRef.current !== token) return;
    await new Promise((r) => setTimeout(r, 500));
    if (playTokenRef.current !== token) return;
    setActiveHalfIdx(1);
    await speechEngine.speak(part2, { lang: 'en-US', rate: 0.7, speakerRole: 'A' });
    if (playTokenRef.current === token) {
      setActiveHalfIdx(null);
      setWarmBannerZh(getWarmTaiwanEncouragement('halfsplit'));
    }
  }, [halfSentenceParts, stopAllPlayback]);

  const playStorySequence = useCallback(
    async (startFromIdx = 0, mode: 'listen' | 'roleplay' | 'echo' = 'listen') => {
      stopAllPlayback();
      setPausedByBackground(false);
      const token = ++playTokenRef.current;
      setIsPlayingStory(true);

      for (let i = startFromIdx; i < dialogueLines.length; i++) {
        if (playTokenRef.current !== token) return;
        const line = dialogueLines[i];
        setSelectedLineIdx(i);

        if (mode === 'echo') {
          const ok = await runEchoSingleLine(line.en, line.speaker, token);
          if (!ok || playTokenRef.current !== token) return;
        } else if (mode === 'roleplay' && line.speaker === 'B') {
          for (let sec = 3; sec >= 1; sec--) {
            if (playTokenRef.current !== token) return;
            setRoleCountdown(sec);
            await new Promise((r) => setTimeout(r, 1000));
          }
          if (playTokenRef.current !== token) return;
          setRoleCountdown(null);
          await speechEngine.speak(line.en, {
            lang: 'en-US',
            rate: speechSpeed,
            speakerRole: 'B',
          });
        } else {
          await speechEngine.speak(line.en, {
            lang: 'en-US',
            rate: speechSpeed,
            speakerRole: line.speaker,
          });
        }

        if (playTokenRef.current !== token) return;
        await new Promise((r) => setTimeout(r, 380));
      }

      if (playTokenRef.current === token) {
        setIsPlayingStory(false);
        setRoleCountdown(null);
        setEchoStage('idle');
        setEchoSecLeft(null);
        playSuccessChime();
        setWarmBannerZh(getWarmTaiwanEncouragement(mode === 'echo' ? 'shadow' : 'general'));
        markUniquePracticeStepDone(`story:${activeStory.id}`);
      }
    },
    [activeStory.id, dialogueLines, speechSpeed, stopAllPlayback, runEchoSingleLine, markUniquePracticeStepDone]
  );

  const handleTogglePlayPause = useCallback(() => {
    playClickSound();
    if (isPlayingStory) {
      stopAllPlayback();
    } else {
      playStorySequence(
        safeLineIdx,
        interactiveMode === 'echo'
          ? 'echo'
          : interactiveMode === 'roleplay'
          ? 'roleplay'
          : 'listen'
      );
    }
  }, [isPlayingStory, stopAllPlayback, playStorySequence, safeLineIdx, interactiveMode]);

  const handlePrevLine = useCallback(() => {
    playClickSound();
    stopAllPlayback();
    const nextIdx = (safeLineIdx - 1 + dialogueLines.length) % dialogueLines.length;
    setSelectedLineIdx(nextIdx);
    const line = dialogueLines[nextIdx];
    if (line) {
      speechEngine.speak(line.en, { lang: 'en-US', rate: speechSpeed, speakerRole: line.speaker });
    }
  }, [safeLineIdx, dialogueLines, speechSpeed, stopAllPlayback]);

  const handleNextLine = useCallback(() => {
    playClickSound();
    stopAllPlayback();
    const nextIdx = (safeLineIdx + 1) % dialogueLines.length;
    setSelectedLineIdx(nextIdx);
    const line = dialogueLines[nextIdx];
    if (line) {
      speechEngine.speak(line.en, { lang: 'en-US', rate: speechSpeed, speakerRole: line.speaker });
    }
  }, [safeLineIdx, dialogueLines, speechSpeed, stopAllPlayback]);

  const handleCycleTheme = useCallback(() => {
    playClickSound();
    const idx = MULTI_STORY_THEMES.findIndex((t) => t.id === selectedTheme);
    const next = MULTI_STORY_THEMES[(idx + 1) % MULTI_STORY_THEMES.length];
    setSelectedTheme(next.id);
  }, [selectedTheme]);

  const handleCycleSpeed = useCallback(() => {
    playClickSound();
    const next = getNextSpeed(speechSpeed);
    onChangeSpeechSpeed?.(next);
  }, [speechSpeed, onChangeSpeechSpeed]);

  // Desktop Single-Hand Keyboard Shortcuts (disabled when typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlayPause();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        speakSingleLine(displayFocusEn, undefined, true);
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        onChangeSpeechSpeed?.(0.65);
        speakSingleLine(displayFocusEn, 0.65);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevLine();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextLine();
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setInteractiveMode('mask');
        setMaskState((prev) => (prev === 'hide_zh' ? 'both' : 'hide_zh'));
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        setInteractiveMode('mask');
        setMaskState((prev) => (prev === 'hide_en' ? 'both' : 'hide_en'));
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        onOpenHud?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleTogglePlayPause,
    speakSingleLine,
    displayFocusEn,
    onChangeSpeechSpeed,
    handlePrevLine,
    handleNextLine,
    onOpenHud,
  ]);

  const handleTogglePinCurrent = () => {
    playClickSound();
    if (pinnedNemesis && pinnedNemesis.en === displayFocusEn) {
      clearPinnedNemesis();
      setPinnedNemesis(null);
      return;
    }
    const item = pinNemesisSentence({
      id: `${activeStory.id}_line_${safeLineIdx}`,
      en: displayFocusEn,
      zh: displayFocusZh,
      coreWord: activeStory.coreWord,
    });
    setPinnedNemesis(item);
  };

  const handlePickBlock = (idxInScrambled: number) => {
    if (pickedBlockIndices.includes(idxInScrambled) || blockSolved) return;
    playClickSound();
    const nextPicked = [...pickedBlockIndices, idxInScrambled];
    setPickedBlockIndices(nextPicked);

    if (nextPicked.length === scrambledTokens.length) {
      const assembled = nextPicked.map((i) => scrambledTokens[i].word).join(' ');
      const expected = displayFocusEn.replace(/[.!?]+$/g, '').trim();
      if (assembled.toLowerCase() === expected.toLowerCase()) {
        setBlockSolved(true);
        playSuccessChime();
        setWarmBannerZh(getWarmTaiwanEncouragement('general'));
        speakSingleLine(displayFocusEn);
        markUniquePracticeStepDone(`block:${activeStory.id}:${safeLineIdx}`);
      }
    }
  };

  const normalizeKaraokeCompare = (input: string): string =>
    input
      .replace(/‿/g, ' ')
      .replace(/[^a-z0-9\s]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

  const isKaraokeLineMatch = (text: string): boolean => {
    if (!karaoke.isSpeaking || !karaoke.lang.toLowerCase().startsWith('en')) return false;
    const targetNorm = normalizeKaraokeCompare(text);
    if (!targetNorm) return false;
    const fullNorm = normalizeKaraokeCompare(karaoke.fullText || karaoke.text);
    const chunkNorm = normalizeKaraokeCompare(karaoke.text);
    return (
      fullNorm === targetNorm ||
      chunkNorm === targetNorm ||
      (chunkNorm.length >= 4 && targetNorm.includes(chunkNorm)) ||
      (fullNorm.length >= 4 && targetNorm.includes(fullNorm))
    );
  };

  const renderKaraokeEnglish = (text: string) => {
    const isThisSpeaking = isKaraokeLineMatch(text);
    const rhythmTokens = getEnglishRhythmTokens(text);
    const words = text.split(/(\s+)/);
    let cursor = 0;
    let wordIdx = 0;

    return (
      <span className="inline-flex flex-wrap items-end gap-x-2 gap-y-1.5">
        {words.map((part, idx) => {
          const start = cursor;
          cursor += part.length;
          if (/^\s+$/.test(part)) return null;
          const currentWordPosition = wordIdx;
          const tok = rhythmTokens[currentWordPosition];
          wordIdx += 1;
          const isStressed = tok ? tok.stressed : true;
          const isHighlighted =
            isThisSpeaking &&
            (karaoke.currentWordIndex >= 0
              ? karaoke.currentWordIndex === currentWordPosition
              : karaoke.currentCharIndex >= start &&
                karaoke.currentCharIndex < start + part.length);

          return (
            <span key={idx} className="inline-flex flex-col items-center">
              <span
                aria-hidden="true"
                title={isStressed ? '重音內容字（唸清楚）' : '輕讀虛字（輕輕帶過）'}
                className={
                  isStressed
                    ? 'w-1.5 h-1.5 rounded-full bg-amber-400/90 mb-1'
                    : 'w-1 h-1 rounded-full bg-slate-500/80 mb-1.5'
                }
              />
              <span
                data-karaoke-active={isHighlighted ? 'true' : undefined}
                className={
                  isHighlighted
                    ? 'bg-amber-400 text-slate-950 rounded px-1 py-0.5'
                    : ''
                }
              >
                {renderCleanSpacedLinking(part)}
              </span>
            </span>
          );
        })}
      </span>
    );
  };

  const renderInlineDialogueKaraoke = (text: string) => {
    const isThisSpeaking = isKaraokeLineMatch(text);
    if (!isThisSpeaking) {
      return renderCleanSpacedLinking(text);
    }
    const words = text.split(/(\s+)/);
    let cursor = 0;
    let wordIdx = 0;
    return words.map((part, idx) => {
      const start = cursor;
      cursor += part.length;
      if (/^\s+$/.test(part)) return part;
      const currentWordPosition = wordIdx;
      wordIdx += 1;
      const isHighlighted =
        karaoke.currentWordIndex >= 0
          ? karaoke.currentWordIndex === currentWordPosition
          : karaoke.currentCharIndex >= start &&
            karaoke.currentCharIndex < start + part.length;
      return (
        <span
          key={idx}
          className={
            isHighlighted
              ? 'bg-amber-400 text-slate-950 rounded px-1 py-0.5 font-black'
              : ''
          }
        >
          {renderCleanSpacedLinking(part)}
        </span>
      );
    });
  };

  const activeSerial = EPISODIC_MINI_SERIALS[serialIdx % EPISODIC_MINI_SERIALS.length];
  const activeEpisode = activeSerial.episodes[episodeIdx % activeSerial.episodes.length];

  const handlePlayEpisode = async () => {
    if (isPlayingEpisode) {
      stopAllPlayback();
      return;
    }
    stopAllPlayback();
    const token = ++playTokenRef.current;
    setIsPlayingEpisode(true);
    for (let i = 0; i < activeEpisode.lines.length; i++) {
      if (playTokenRef.current !== token) return;
      setActiveEpLineIdx(i);
      const line = activeEpisode.lines[i];
      await speechEngine.speak(line.en, {
        lang: 'en-US',
        rate: speechSpeed,
        speakerRole: line.speaker,
      });
      if (playTokenRef.current !== token) return;
      await new Promise((r) => setTimeout(r, 420));
    }
    if (playTokenRef.current === token) {
      setIsPlayingEpisode(false);
      setActiveEpLineIdx(-1);
      playSuccessChime();
      markUniquePracticeStepDone(`episode:${activeSerial.id}:${activeEpisode.episodeNumber}`);
    }
  };

  const progressRatio = Math.min(100, Math.round((todayCompletedCount / dailyGoalTarget) * 100));
  const isGoalDone = todayCompletedCount >= dailyGoalTarget;
  const isCurrentPinned = pinnedNemesis?.en === displayFocusEn;

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-[#0B0F17] text-slate-100">
      {/* Top Single-Row Compact Status Strip (Zero Duplicates: 1 Greeting, 1 Streak/Count, 1 Progress Bar) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-base sm:text-lg font-black text-white whitespace-nowrap">
            {getGentleGreeting()}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 tabular-nums whitespace-nowrap">
            <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{streakCount}天</span>
            {totalLessonsCount > 0 && (
              <>
                <span className="text-slate-600">·</span>
                <span>
                  已練 {visitedCount}/{totalLessonsCount}
                </span>
              </>
            )}
          </span>
          {/* Single Today Progress Bar */}
          <div className="hidden xs:flex sm:flex items-center gap-2 pl-1">
            <div className="w-16 sm:w-20 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isGoalDone ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                style={{ width: `${progressRatio}%` }}
              />
            </div>
            <span
              className={`text-xs font-mono font-black tabular-nums whitespace-nowrap ${
                isGoalDone ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              今日 {todayCompletedCount}/{dailyGoalTarget}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenRedLightChallenge && (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onOpenRedLightChallenge();
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-400/35 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="等紅燈 30 秒快刷：1 句極短句 + 1 題抓台式英文"
            >
              <Timer className="w-3.5 h-3.5 shrink-0" />
              <span>等紅燈 30 秒</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onToggleFullLessonDeck();
            }}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{showFullLessonDeck ? '收合特訓' : '完整特訓卡'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Middle Learning Area (Fits cleanly in 1280x720 / 1440x900 / 390x844 with zero clipping) */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin py-2.5 space-y-2.5 pr-0.5">
        {/* Pinned Nemesis Banner (Only shown if user pinned a tough sentence) */}
        {pinnedNemesis && (
          <div className="rounded-xl bg-amber-950/35 border border-amber-400/45 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-black text-amber-300 mb-0.5">
                <Pin className="w-3.5 h-3.5 shrink-0" />
                <span>釘選今日死敵句</span>
              </div>
              <p className="text-base sm:text-lg font-black text-white truncate">
                {pinnedNemesis.en}
              </p>
              {pinnedNemesis.zh && (
                <p className="text-xs sm:text-sm text-amber-200/90 truncate">{pinnedNemesis.zh}</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => speakSingleLine(pinnedNemesis.en)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>朗讀</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playSuccessChime();
                  clearPinnedNemesis();
                  setPinnedNemesis(null);
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>已收服</span>
              </button>
            </div>
          </div>
        )}

        {/* Theme Switcher Row (5 Life & Fab Themes + Shuffle) */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {MULTI_STORY_THEMES.map((t) => {
              const active = t.id === selectedTheme;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setSelectedTheme(t.id);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                      : 'bg-[#111827] hover:bg-slate-800 text-slate-300 border-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCycleTheme}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 hover:text-amber-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span>換故事</span>
          </button>
        </div>

        {/* Main Solid Focus Card (#111827 — Zero Bleed-Through, Zero Duplicate Hero/Dialogue Text) */}
        <section className="rounded-2xl bg-[#111827] border border-slate-800 p-4 sm:p-5 space-y-4">
          {/* Card Header: Story Title + Core Word + Pin Nemesis */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-black whitespace-nowrap">
                {activeStory.title}
              </span>
              <span className="text-xs text-slate-400 truncate">
                核心詞：<strong className="text-slate-200">{activeStory.coreWord}</strong>（
                {activeStory.coreWordZh}）
              </span>
            </div>
            <button
              type="button"
              onClick={handleTogglePinCurrent}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                isCurrentPinned
                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                  : 'bg-[#0B0F17] hover:bg-slate-800 text-slate-300 border-slate-700'
              }`}
              title="把這句卡關的句子釘選在首頁最上方"
            >
              <Pin className="w-3.5 h-3.5 shrink-0" />
              <span>{isCurrentPinned ? '已釘選死敵句' : '釘選死敵句'}</span>
            </button>
          </div>

          {/* Giant Active Line Display (Anti-Jitter min-h, Shows ONLY Current Selected Line) */}
          <div className="rounded-xl bg-[#0B0F17] border border-slate-800/90 p-4 sm:p-5 min-h-[126px] flex flex-col justify-center space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-300 tabular-nums">
                <span>目前朗讀 · {displayFocusSpeaker}</span>
                <span>
                  ({safeLineIdx + 1}/{dialogueLines.length})
                </span>
              </span>
              {echoStage !== 'idle' ? (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black tabular-nums">
                  {echoStage === 'coach'
                    ? `回音法 1/3 · 教練清晰唸 (${speechSpeed.toFixed(2)}x)`
                    : echoStage === 'mental'
                    ? '回音法 2/3 · 純靜默 1.5s 腦中回音'
                    : `回音法 3/3 · 叮！換你開口跟讀 ${echoSecLeft ?? 3}s`}
                </span>
              ) : roleCountdown !== null ? (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black tabular-nums">
                  換你開口：{roleCountdown}s
                </span>
              ) : (
                <span className="text-[11px] text-slate-500 hidden sm:inline">
                  ● 重音字 · 輕虛字
                </span>
              )}
            </div>

            {interactiveMode === 'blocks' ? (
              <div className="space-y-3">
                <p className="text-[clamp(1.2rem,2vw,1.45rem)] font-bold text-amber-300">
                  {displayFocusZh}
                </p>
                <div className="min-h-[44px] p-2.5 rounded-lg bg-slate-900 border border-slate-700 flex flex-wrap gap-1.5 items-center">
                  {pickedBlockIndices.length === 0 ? (
                    <span className="text-xs text-slate-500">依序點擊下方積木拼出這句英文</span>
                  ) : (
                    pickedBlockIndices.map((idx, pos) => (
                      <span
                        key={`${idx}_${pos}`}
                        className="px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 text-sm font-black"
                      >
                        {scrambledTokens[idx]?.word}
                      </span>
                    ))
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {scrambledTokens.map((tok, idx) => {
                    const used = pickedBlockIndices.includes(idx);
                    return (
                      <button
                        key={`${tok.word}_${idx}`}
                        type="button"
                        disabled={used}
                        onClick={() => handlePickBlock(idx)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-sm font-bold transition-colors cursor-pointer ${
                          used
                            ? 'bg-slate-900/40 border-slate-800 text-slate-600 cursor-default'
                            : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white'
                        }`}
                      >
                        {tok.word}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setPickedBlockIndices([]);
                      setBlockSolved(false);
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>重拼</span>
                  </button>
                </div>
                {blockSolved && (
                  <p className="text-xs font-black text-emerald-300">
                    {warmBannerZh || '拼對了！已自動為你朗讀一次標準發音。'}
                  </p>
                )}
              </div>
            ) : (
              <>
                {maskState === 'hide_en' ? (
                  <button
                    type="button"
                    onClick={() => setMaskState('both')}
                    className="text-left py-2 px-3 rounded-lg bg-slate-900 border border-dashed border-slate-600 text-slate-300 text-base font-bold cursor-pointer hover:border-amber-400"
                  >
                    英文已遮罩 · 先試著開口說，點此揭曉（快捷鍵 E）
                  </button>
                ) : (
                  <p className="text-[clamp(1.65rem,3.4vw,2.4rem)] font-black text-white leading-tight tracking-tight break-words">
                    {renderKaraokeEnglish(displayFocusEn)}
                  </p>
                )}

                {maskState === 'hide_zh' ? (
                  <button
                    type="button"
                    onClick={() => setMaskState('both')}
                    className="text-left py-1.5 px-3 rounded-lg bg-slate-900 border border-dashed border-slate-700 text-slate-400 text-sm font-bold cursor-pointer hover:border-amber-400"
                  >
                    中文已遮罩 · 先聽懂再點此揭曉（快捷鍵 C）
                  </button>
                ) : (
                  <p className="text-[clamp(1.2rem,2vw,1.5rem)] font-bold text-amber-300 leading-snug">
                    {displayFocusZh}
                  </p>
                )}
              </>
            )}

            {/* Swap Options Row (Only when in swap mode) */}
            {interactiveMode === 'swap' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {activeStory.swapOptions.map((opt, idx) => (
                  <button
                    key={opt.slotWord}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setSwapIdx(idx);
                      speakSingleLine(opt.fullEn);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                      swapIdx === idx
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400/60'
                    }`}
                  >
                    {opt.slotWord}（{opt.zhLabel}）
                  </button>
                ))}
              </div>
            )}
            {/* 卡關自動拆半句（同句連按重聽 >= 3 次時溫柔浮現） */}
            {currentReplayCount >= 3 && halfSentenceParts && (
              <div className="pt-1.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePlayHalfSentence}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Split className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>有點繞口？點我拆成兩半慢慢唸</span>
                </button>
                <div className="flex items-center gap-1.5 text-xs font-en">
                  <span
                    className={`px-2 py-0.5 rounded ${
                      activeHalfIdx === 0
                        ? 'bg-amber-400 text-slate-950 font-black'
                        : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    1. {halfSentenceParts[0]}
                  </span>
                  <span className="text-slate-600">+ 0.5s +</span>
                  <span
                    className={`px-2 py-0.5 rounded ${
                      activeHalfIdx === 1
                        ? 'bg-amber-400 text-slate-950 font-black'
                        : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    2. {halfSentenceParts[1]}
                  </span>
                </div>
              </div>
            )}

            {/* 有溫度台灣鼓勵語（完成互動時隨機輪播） */}
            {warmBannerZh && interactiveMode !== 'blocks' && (
              <div className="pt-1 text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{warmBannerZh}</span>
              </div>
            )}
          </div>

          {/* Interactive Mode Switcher + Single-Row Collapsible Helpers */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 flex-wrap">
              {(
                [
                  { id: 'listen', label: '同步精聽', icon: Volume2 },
                  { id: 'echo', label: '回音法', icon: Ear },
                  { id: 'roleplay', label: '角色扮演', icon: Users },
                  { id: 'blocks', label: '拼句積木', icon: Puzzle },
                  { id: 'mask', label: '遮罩翻牌', icon: maskState === 'both' ? Eye : EyeOff },
                  { id: 'swap', label: '詞塊替換', icon: Repeat },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = interactiveMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setInteractiveMode(m.id);
                      if (m.id === 'mask') {
                        setMaskState((prev) =>
                          prev === 'both' ? 'hide_zh' : prev === 'hide_zh' ? 'hide_en' : 'both'
                        );
                      } else {
                        setMaskState('both');
                      }
                      if (m.id === 'echo') {
                        stopAllPlayback();
                        const token = ++playTokenRef.current;
                        setIsPlayingStory(true);
                        runEchoSingleLine(displayFocusEn, currentLine?.speaker || 'A', token).then((ok) => {
                          if (ok && playTokenRef.current === token) {
                            setIsPlayingStory(false);
                            playSuccessChime();
                            setWarmBannerZh(getWarmTaiwanEncouragement('shadow'));
                            markUniquePracticeStepDone(`echo:${activeStory.id}:${safeLineIdx}`);
                          }
                        });
                      }
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-black'
                        : 'bg-[#0B0F17] hover:bg-slate-800 border-slate-800 text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Collapsed-by-default Secondary Helpers Row */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setActiveHelper((prev) => (prev === 'stress' ? 'none' : 'stress'));
                }}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  activeHelper === 'stress'
                    ? 'bg-slate-800 border-amber-400/60 text-amber-300'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>重音拆解</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${
                    activeHelper === 'stress' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setActiveHelper((prev) => (prev === 'record' ? 'none' : 'record'));
                }}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  activeHelper === 'record'
                    ? 'bg-slate-800 border-amber-400/60 text-amber-300'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span>自錄對比</span>
              </button>

              <button
                type="button"
                disabled={isOffline}
                onClick={() => {
                  playClickSound();
                  onOpenAiDrawer({
                    mode: 'explain',
                    coreWord: activeStory.coreWord,
                    sentence: displayFocusEn,
                    chinese: displayFocusZh,
                  });
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border bg-[#0B0F17] hover:bg-slate-800 border-slate-800 text-xs font-bold text-slate-300 hover:text-amber-300 disabled:opacity-60 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title={isOffline ? '離線中・內建與隨身聽照常可用' : '用超白話解釋這句話'}
              >
                {isOffline ? (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>離線中・內建與隨身聽照常可用</span>
                  </>
                ) : (
                  <>
                    <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>白話解釋</span>
                  </>
                )}
              </button>

              {!isOffline && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onOpenAiDrawer({
                      mode: 'story',
                      coreWord: activeStory.coreWord,
                      sentence: displayFocusEn,
                      chinese: displayFocusZh,
                    });
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg border bg-[#0B0F17] hover:bg-slate-800 border-slate-800 text-xs font-bold text-slate-300 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Wand2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>AI 換故事</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setActiveHelper((prev) => (prev === 'serial' ? 'none' : 'serial'));
                }}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  activeHelper === 'serial'
                    ? 'bg-slate-800 border-amber-400/60 text-amber-300'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Film className="w-3.5 h-3.5 shrink-0" />
                <span>1 分鐘短劇</span>
              </button>
            </div>
          </div>

          {/* Expanded On-Demand Helper Panel (Closed by Default!) */}
          {activeHelper === 'stress' && (
            <div className="rounded-xl bg-[#0B0F17] border border-slate-800 p-3 space-y-2.5">
              {/* 台式發音地雷嘴型小抄（1 句超白話中文嘴型／舌位提示） */}
              {mouthTip && (
                <div className="rounded-lg bg-amber-400/10 border border-amber-400/35 px-3 py-2 flex items-start gap-2 text-xs leading-relaxed">
                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[10px] mt-0.5">
                    {mouthTip.badge}
                  </span>
                  <span className="text-amber-100 font-semibold">{mouthTip.tipZh}</span>
                </div>
              )}

              <div className="text-xs font-bold text-slate-300">
                重音節標註（大寫黃字唸重、小寫輕輕帶過）
              </div>
              {stressHighlights.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {stressHighlights.map((item) => (
                    <button
                      key={item.word}
                      type="button"
                      onClick={() => speakSingleLine(item.word, 0.65)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>
                        {item.segments.map((seg, i) => (
                          <React.Fragment key={i}>
                            <span
                              className={
                                seg.stressed
                                  ? 'text-amber-300 font-black tracking-wide'
                                  : 'text-slate-400 font-medium'
                              }
                            >
                              {seg.text}
                            </span>
                            {i < item.segments.length - 1 && (
                              <span className="text-slate-600">-</span>
                            )}
                          </React.Fragment>
                        ))}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  這句皆為單音節輕快短字，直接照著慢速節奏朗讀即可。
                </p>
              )}

              {/* 長單字「分拍唸」按鈕（>= 3 音節逐拍停 200ms 再順唸 1 次） */}
              {longSyllableWords.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <div className="text-[11px] font-bold text-cyan-300">
                    長單字分拍慢唸（每拍停 0.2 秒 → 完整順唸 1 次）
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {longSyllableWords.map((lw) => {
                      const isPlayingThis = activeSyllableBeat?.word === lw.word;
                      return (
                        <button
                          key={lw.word}
                          type="button"
                          onClick={() => handlePlaySyllableBeats(lw.word, lw.syllables)}
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            isPlayingThis
                              ? 'bg-cyan-400/20 border-cyan-400 text-cyan-100'
                              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="font-en">
                            {lw.syllables.map((syl, sIdx) => (
                              <React.Fragment key={sIdx}>
                                <span
                                  className={
                                    isPlayingThis && activeSyllableBeat?.idx === sIdx
                                      ? 'bg-amber-400 text-slate-950 rounded px-0.5 font-black'
                                      : ''
                                  }
                                >
                                  {syl}
                                </span>
                                {sIdx < lw.syllables.length - 1 && (
                                  <span className="text-slate-500 mx-0.5">·</span>
                                )}
                              </React.Fragment>
                            ))}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 font-black">
                            分拍唸
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-xs text-slate-400 pt-1 border-t border-slate-800/80">
                情境提示：{activeStory.hookZh}
              </p>
            </div>
          )}

          {activeHelper === 'record' && (
            <div className="rounded-xl bg-[#0B0F17] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-300">
                按住錄音 3 秒，放開自動連播「標準發音 → 自己的聲音」：
              </span>
              <SelfRecordCompareButton english={displayFocusEn} />
            </div>
          )}

          {activeHelper === 'serial' && (
            <div className="rounded-xl bg-[#0B0F17] border border-slate-800 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {EPISODIC_MINI_SERIALS.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        stopAllPlayback();
                        setSerialIdx(idx);
                        setEpisodeIdx(0);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        idx === serialIdx
                          ? 'bg-amber-400 text-slate-950 font-black'
                          : 'bg-slate-900 text-slate-300 border border-slate-800'
                      }`}
                    >
                      {s.seriesTitle}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handlePlayEpisode}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                >
                  {isPlayingEpisode ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>停止播放</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>聽第 {activeEpisode.episodeNumber} 集</span>
                    </>
                  )}
                </button>
              </div>
              <div className="space-y-1.5">
                {activeEpisode.lines.map((line, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => speakSingleLine(line.en)}
                    className={`w-full text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      activeEpLineIdx === i
                        ? 'bg-amber-400/15 border-amber-400'
                        : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-sm font-bold text-white">{line.en}</div>
                    <div className="text-xs text-slate-300">{line.zh}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Clean Single-Column 4-Line Dialogue Flow (Replaces Cramped 2x2 Grid!) */}
          <div className="space-y-1.5">
            {dialogueLines.map((line, idx) => {
              const isSelected = idx === safeLineIdx;
              return (
                <button
                  key={`${activeStory.id}_dlg_${idx}`}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    stopAllPlayback();
                    setSelectedLineIdx(idx);
                    if (interactiveMode === 'swap') setInteractiveMode('listen');
                    if (isSelected && line.en.trim()) {
                      const key = line.en.trim().toLowerCase();
                      setReplayCounts((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
                    }
                    speechEngine.speak(line.en, {
                      lang: 'en-US',
                      rate: speechSpeed,
                      speakerRole: line.speaker,
                    });
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border cursor-pointer flex items-start gap-3 ${
                    isSelected
                      ? 'bg-amber-400/12 border-amber-400 shadow-sm'
                      : 'bg-[#0B0F17] hover:bg-slate-900 border-slate-800/90'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-6 h-6 rounded-md text-xs font-black flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950'
                        : line.speaker === 'A'
                          ? 'bg-slate-800 text-amber-300'
                          : 'bg-slate-800 text-sky-300'
                    }`}
                  >
                    {line.speaker}
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[18px] sm:text-[19px] font-bold text-white leading-snug break-words">
                      {renderInlineDialogueKaraoke(line.en)}
                    </div>
                    <div className="text-[15px] text-slate-200 leading-snug">{line.zh}</div>
                  </div>
                  <Volume2
                    className={`w-4 h-4 mt-1 shrink-0 ${
                      isSelected ? 'text-amber-400' : 'text-slate-600'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </section>

        {/* Compact 3-Entry Quick Strip */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onOpenDriveMode();
            }}
            className="min-h-[48px] px-3 py-2 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-800 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            <Car className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white truncate">開車隨身聽</div>
              <div className="text-[11px] text-slate-400 truncate hidden sm:block">
                免手控大字連播
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              onOpenAiChat();
            }}
            className="min-h-[48px] px-3 py-2 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-800 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white truncate">
                {isOffline ? '離線問答庫' : 'AI 陪練對話'}
              </div>
              <div className="text-[11px] text-slate-400 truncate hidden sm:block">
                {isOffline ? '離線照常可用' : '生活情境輕鬆聊'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              onOpenQuickLookup();
            }}
            className="min-h-[48px] px-3 py-2 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-800 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            <Search className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white truncate">現場 3 秒速查</div>
              <div className="text-[11px] text-slate-400 truncate hidden sm:block">
                急救 15 句 · Ctrl+K
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Strict 64px shrink-0 Bottom Playback Bar: Strictly 5 Clear Buttons */}
      <div
        role="region"
        aria-label="主頁語音播放控制列"
        className="shrink-0 h-[64px] border-t border-slate-800/90 bg-[#0B0F17] flex items-center justify-between gap-2 pt-1.5"
      >
        <button
          type="button"
          onClick={handlePrevLine}
          className="min-h-[48px] flex-1 max-w-[110px] px-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          title="上一句 (←)"
        >
          <ChevronLeft className="w-4 h-4 shrink-0" />
          <span>上一句</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playClickSound();
            if (interactiveMode === 'echo') {
              stopAllPlayback();
              const token = ++playTokenRef.current;
              setIsPlayingStory(true);
              runEchoSingleLine(displayFocusEn, currentLine?.speaker || 'A', token).then((ok) => {
                if (ok && playTokenRef.current === token) {
                  setIsPlayingStory(false);
                  playSuccessChime();
                  setWarmBannerZh(getWarmTaiwanEncouragement('shadow'));
                }
              });
            } else {
              speakSingleLine(displayFocusEn, undefined, true);
            }
          }}
          className="min-h-[48px] flex-1 max-w-[110px] px-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          title="重聽目前這句 (R，連按 3 次可拆半句慢唸)"
        >
          <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" />
          <span>重聽</span>
        </button>

        <button
          type="button"
          onClick={handleTogglePlayPause}
          className="min-h-[50px] flex-[1.6] max-w-[240px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm sm:text-base font-black inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shadow-md"
          title="播放／暫停連播 (Space)"
        >
          {isPlayingStory ? (
            <>
              <Pause className="w-5 h-5 fill-current shrink-0" />
              <span>暫停播放</span>
            </>
          ) : (
            <>
              <Play className="w-5 h-5 fill-current shrink-0" />
              <span>{pausedByBackground ? '繼續播放' : '播放對話'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleNextLine}
          className="min-h-[48px] flex-1 max-w-[110px] px-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          title="下一句 (→)"
        >
          <span>下一句</span>
          <ChevronRight className="w-4 h-4 shrink-0" />
        </button>

        <button
          type="button"
          onClick={handleCycleSpeed}
          className="min-h-[48px] flex-1 max-w-[115px] px-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-800 text-amber-300 text-xs font-mono font-black inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap tabular-nums"
          title="切換語速 0.65x / 0.75x / 0.90x（快捷鍵 S 超慢）"
        >
          <Gauge className="w-4 h-4 shrink-0" />
          <span>{speechSpeed.toFixed(2)}x</span>
        </button>
      </div>
    </div>
  );
};
