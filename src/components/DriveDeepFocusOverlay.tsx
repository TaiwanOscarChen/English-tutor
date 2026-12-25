import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Lock,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Star,
  Sun,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import { DriveStoryScript, PlaylistItem } from '../utils/drivingAudioPlayer';
import { isAnySpeechPlaying, speakEnglish } from '../utils/speech';
import { useKaraokeSync } from '../utils/speechEngine';
import { getSentenceKKPhonetic, lookupWordDefinition } from '../utils/wordDictionary';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { playClickSound, playDriveMarkReviewCue } from '../utils/audioEffects';
import { CarBoostPreset } from '../utils/carAudioBooster';
import { DualCodingIcon } from './DualCodingIcon';
import { SyllableSegment } from '../utils/syllableStress';

export interface HudKnowledgeChannelState {
  active: boolean;
  kind: 'vocab' | 'aoi' | 'radio' | 'bookmarks';
  badge: string;
  primaryEn: string;
  primaryZh: string;
  subtitleZh?: string;
  stressedParts?: SyllableSegment[] | null;
  dualWorldFabEn?: string;
  dualWorldLifeEn?: string;
  activeAoiTermEn?: string;
  noteZh?: string;
  activeVariation?: {
    role: string;
    scene: string;
    meaningZh: string;
    en: string;
    zh: string;
    index: number;
    total: number;
  } | null;
}

export interface HudCoPilotQuizState {
  active: boolean;
  promptZh: string;
  answerEn: string;
  revealed: boolean;
}

export interface HudMiniStoryState {
  active: boolean;
  title: string;
  themeLabel: string;
  round: 1 | 2;
  sceneIndex: number;
  totalScenes: number;
  narrationZh: string;
  english: string;
  chinese: string;
  isDailyAi?: boolean;
  isBedtimeMode?: boolean;
  protagonistLabel?: string;
}

export interface DriveNowPlayingState {
  channel: 'radio' | 'daily' | 'stories' | 'vocab' | 'aoi' | 'bookmarks';
  badge: string;
  spokenText: string;
  displayEn: string;
  displayZh: string;
  displayPhonetic?: string;
  displayKk?: string;
  narrationZh?: string;
  storySceneLabel?: string;
  phase: 'idle' | 'host' | 'narration' | 'en' | 'zh' | 'echo' | 'quiz' | 'answer';
  hideEnglish?: boolean;
  hideChinese?: boolean;
  noteZh?: string;
}

export interface DriveDeepFocusOverlayProps {
  isOpen: boolean;
  isPlaying: boolean;
  nowPlaying?: DriveNowPlayingState | null;
  currentItem: PlaylistItem | undefined;
  currentStoryScript: DriveStoryScript | null;
  currentTrackNumber: number;
  totalTracks: number;
  modeLabel?: string;
  currentStepPrompt?: string;
  repeatProgressText?: string;
  activeAccentLabel?: string;
  commuteStageLabel?: string;
  commuteRemainingText?: string;
  coPilotQuizState?: HudCoPilotQuizState | null;
  activeMiniStoryHud?: HudMiniStoryState | null;
  activeChannelHud?: HudKnowledgeChannelState | null;
  isEchoCountdown: number | null;
  echoTotalSeconds?: number;
  hideEnglishForRecall?: boolean;
  isMarkedForReview?: boolean;
  audioCueBeepsEnabled?: boolean;
  nextActionLabel?: string;
  prevActionLabel?: string;
  carBoostPreset?: CarBoostPreset;
  onChangeCarBoostPreset?: (preset: CarBoostPreset) => void;
  isRadioMixMode?: boolean;
  radioSegmentLabel?: string;
  remainingMinutesText?: string;
  wasPausedByBackground?: boolean;
  onExit: () => void;
  onTogglePlayPause: () => void;
  onReplayCurrent: () => void;
  onSlowReplayCurrent?: () => number | void;
  onMarkMastered7Days?: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onMarkForReview: () => void;
}

interface KeyWordFlashcard {
  id: string;
  roleLabel: string;
  word: string;
  meaningZh: string;
  kkPhonetic: string;
  taiwanSound: string;
  zhuyin: string;
  exampleEn: string;
  exampleZh: string;
  upgradeEn?: string;
  upgradeZh?: string;
  memoryTip?: string;
  isSentenceCard?: boolean;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'is', 'are', 'am', 'be',
  'it', 'this', 'that', 'and', 'or', 'for', 'with', 'by', 'as', 'from', 'please',
]);

function stripBracketDecorations(text?: string): string {
  if (!text) return '';
  return text.replace(/[【】[\]]/g, '').replace(/\s+/g, ' ').trim();
}

function buildStoryFlashcards(
  item: PlaylistItem | undefined,
  script: DriveStoryScript | null
): KeyWordFlashcard[] {
  if (!item) return [];

  const cards: KeyWordFlashcard[] = [];
  const seenWords = new Set<string>();

  const exampleEn = script?.elementary?.simpleEnglish || item.english;
  const exampleZh = script?.elementary?.simpleChinese || item.chinese;
  const upgradeEn = script?.elementary?.easyUpgradeEn;
  const upgradeZh = script?.elementary?.easyUpgradeTranslationZh || script?.elementary?.easyUpgradeZh;
  const lessonMemoryTip = item.rawLesson?.memory_trick;

  const pushCard = (
    rawWord: string,
    roleLabel: string,
    fallbackZh?: string,
    fallbackTaiwanSound?: string,
    isSentenceCard = false,
    explicitKk?: string
  ) => {
    const cleaned = rawWord.replace(/^[.,!?;:"'()]+|[.,!?;:"'()]+$/g, '').trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (!isSentenceCard && seenWords.has(key)) return;
    seenWords.add(key);

    const isMultiWord = cleaned.includes(' ');
    const dictEntry = !isSentenceCard && !isMultiWord ? lookupWordDefinition(cleaned) : undefined;
    const kk =
      explicitKk ||
      dictEntry?.kkPhonetic ||
      dictEntry?.ipa ||
      getSentenceKKPhonetic(cleaned) ||
      '';

    const rawSound =
      stripBracketDecorations(fallbackTaiwanSound) ||
      stripBracketDecorations(getMandarinPhoneticFromSentence(cleaned)) ||
      stripBracketDecorations(dictEntry?.mandarinPhonetic);

    const zhuyin = rawSound ? convertPhoneticToZhuyin(rawSound) : '';

    cards.push({
      id: `${item.lessonId}_${key}_${cards.length}`,
      roleLabel,
      word: cleaned,
      meaningZh: fallbackZh || dictEntry?.translation || item.chinese,
      kkPhonetic: kk,
      taiwanSound: rawSound,
      zhuyin,
      exampleEn,
      exampleZh,
      upgradeEn,
      upgradeZh,
      memoryTip: dictEntry?.memoryTrick || dictEntry?.cleanroomContext || lessonMemoryTip,
      isSentenceCard,
    });
  };

  const blocks = script?.elementary?.blocks || [];
  for (const block of blocks) {
    const normalized = block.en.trim().toLowerCase();
    if (STOP_WORDS.has(normalized) && blocks.length > 2) continue;
    pushCard(
      block.en,
      block.stepLabel || '關鍵語塊',
      block.zh,
      block.taiwanSound,
      false,
      block.kkPhonetic
    );
  }

  const sentenceWords = item.english
    .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w.toLowerCase()));

  for (const w of sentenceWords) {
    if (cards.length >= 5) break;
    const dict = lookupWordDefinition(w);
    if (dict && dict.translation !== '工程術語') {
      pushCard(
        w,
        '單字精講',
        dict.translation,
        getMandarinPhoneticFromSentence(w),
        false,
        dict.kkPhonetic
      );
    }
  }

  pushCard(
    exampleEn,
    '本句完整原句',
    exampleZh,
    getMandarinPhoneticFromSentence(exampleEn, item.taiwanPhonetic),
    true,
    getSentenceKKPhonetic(exampleEn)
  );

  return cards;
}

export const DriveDeepFocusOverlay: React.FC<DriveDeepFocusOverlayProps> = ({
  isOpen,
  isPlaying,
  nowPlaying = null,
  currentItem,
  currentStoryScript,
  currentTrackNumber,
  totalTracks,
  modeLabel = '駕車隨身聽',
  currentStepPrompt = '',
  repeatProgressText = '',
  activeAccentLabel = '',
  commuteStageLabel = '',
  commuteRemainingText = '',
  coPilotQuizState = null,
  activeMiniStoryHud = null,
  activeChannelHud = null,
  isEchoCountdown,
  echoTotalSeconds = 3,
  hideEnglishForRecall = false,
  isMarkedForReview = false,
  audioCueBeepsEnabled = true,
  nextActionLabel = '下一句',
  prevActionLabel = '上一句',
  carBoostPreset = 'loud',
  onChangeCarBoostPreset,
  isRadioMixMode = false,
  radioSegmentLabel = '',
  remainingMinutesText = '',
  wasPausedByBackground = false,
  onExit,
  onTogglePlayPause,
  onReplayCurrent,
  onSlowReplayCurrent,
  onMarkMastered7Days,
  onNextTrack,
  onPrevTrack,
  onMarkForReview,
}) => {
  const [isFlashcardOpen, setIsFlashcardOpen] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [whisperText, setWhisperText] = useState<string | null>(null);
  const [reviewJustMarked, setReviewJustMarked] = useState(false);
  const [cardDragX, setCardDragX] = useState(0);
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null);
  const [isTouchLocked, setIsTouchLocked] = useState(false);
  const [unlockProgress, setUnlockProgress] = useState(0);

  // 夜間低藍光護眼 HUD 預設開啟（暖琥珀 #F59E0B + 暖象牙白 #FEF3C7），並可一鍵切回純白日間模式
  const [isNightEyeCare, setIsNightEyeCare] = useState<boolean>(true);

  const hudEnglishColorClass = isNightEyeCare ? 'text-[#FEF3C7]' : 'text-white';
  const hudChineseColorClass = isNightEyeCare ? 'text-[#F59E0B]' : 'text-amber-300';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const whisperTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reviewBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 3-zone blind-touch gesture tracking (left tap = 1-step slower replay, double tap = prev, 1000ms long-press anywhere = mark for review + vibrate)
  const zoneLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leftSingleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zoneLongPressFiredRef = useRef<boolean>(false);
  const leftLastTapTimeRef = useRef<number>(0);

  // Anti-mistouch lock 1.5s long-press unlock timer
  const UNLOCK_HOLD_MS = 1500;
  const unlockHoldStartRef = useRef<number | null>(null);
  const unlockRafRef = useRef<number | null>(null);
  const isTouchLockedRef = useRef<boolean>(isTouchLocked);
  isTouchLockedRef.current = isTouchLocked;

  // Live animation refs (zero React re-renders during 60fps canvas animation)
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const isEchoCountdownRef = useRef(isEchoCountdown);
  isEchoCountdownRef.current = isEchoCountdown;
  const isFlashcardOpenRef = useRef(isFlashcardOpen);
  isFlashcardOpenRef.current = isFlashcardOpen;

  const cardPointerStartRef = useRef<{ x: number; y: number; time: number; active: boolean; pointerId: number } | null>(null);

  const flashcards = useMemo(
    () => buildStoryFlashcards(currentItem, currentStoryScript),
    [currentItem, currentStoryScript]
  );

  const safeCardIndex = flashcards.length > 0 ? Math.min(cardIndex, flashcards.length - 1) : 0;
  const activeCard = flashcards[safeCardIndex];

  useEffect(() => {
    setCardIndex(0);
    setIsFlipped(false);
    setReviewJustMarked(false);
  }, [currentItem?.lessonId]);

  useEffect(() => {
    if (!isOpen) {
      setIsFlashcardOpen(false);
      setIsFlipped(false);
      setCardDragX(0);
      setWhisperText(null);
      setReviewJustMarked(false);
      setIsTouchLocked(false);
      setUnlockProgress(0);
      unlockHoldStartRef.current = null;
      if (unlockRafRef.current !== null) {
        cancelAnimationFrame(unlockRafRef.current);
        unlockRafRef.current = null;
      }
      if (zoneLongPressTimerRef.current) clearTimeout(zoneLongPressTimerRef.current);
      if (leftSingleTapTimerRef.current) clearTimeout(leftSingleTapTimerRef.current);
      return;
    }

    return () => {
      if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
      if (reviewBadgeTimerRef.current) clearTimeout(reviewBadgeTimerRef.current);
      if (speakingTimerRef.current) clearTimeout(speakingTimerRef.current);
      if (zoneLongPressTimerRef.current) clearTimeout(zoneLongPressTimerRef.current);
      if (leftSingleTapTimerRef.current) clearTimeout(leftSingleTapTimerRef.current);
      if (unlockRafRef.current !== null) {
        cancelAnimationFrame(unlockRafRef.current);
        unlockRafRef.current = null;
      }
    };
  }, [isOpen]);

  // Prevent background page scrolling while HUD covers viewport
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow === 'hidden' ? '' : prevOverflow;
    };
  }, [isOpen]);

  // Screen Wake Lock API: keep display awake while Pure-Black HUD is open & playing (silent fallback)
  useEffect(() => {
    if (!isOpen || !isPlaying || typeof navigator === 'undefined') return;
    const wakeLockApi = (navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (!wakeLockApi || typeof wakeLockApi.request !== 'function') return;

    let activeSentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        const sentinel = await wakeLockApi.request('screen');
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        activeSentinel = sentinel;
      } catch {
        // Silent fallback on unsupported browsers or battery-saver mode
      }
    };

    void acquire();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        void acquire();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (activeSentinel) {
        void activeSentinel.release().catch(() => {});
        activeSentinel = null;
      }
    };
  }, [isOpen, isPlaying]);

  const karaoke = useKaraokeSync();

  const renderHudKaraokeEnglish = useCallback(
    (sentence: string) => {
      const clean = String(sentence || '');
      if (!clean) return null;
      const isEnActive =
        karaoke.isSpeaking &&
        karaoke.lang.toLowerCase().startsWith('en') &&
        karaoke.currentWordIndex >= 0;
      if (!isEnActive) return clean;
      const norm = (s: string) =>
        s.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
      const spokenNorm = norm(karaoke.fullText);
      const targetNorm = norm(clean);
      if (
        spokenNorm &&
        targetNorm &&
        spokenNorm !== targetNorm &&
        !spokenNorm.includes(targetNorm) &&
        !targetNorm.includes(spokenNorm)
      ) {
        return clean;
      }
      const tokens = clean.split(/(\s+)/);
      let wordIdx = 0;
      return tokens.map((tok, i) => {
        if (!/[A-Za-z0-9]/.test(tok)) {
          return <React.Fragment key={i}>{tok}</React.Fragment>;
        }
        const idx = wordIdx++;
        const isCurrent = idx === karaoke.currentWordIndex;
        const isPast = idx < karaoke.currentWordIndex;
        return (
          <span
            key={i}
            className={
              isCurrent
                ? 'bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded-xl shadow-sm'
                : isPast
                ? 'text-amber-200'
                : ''
            }
          >
            {tok}
          </span>
        );
      });
    },
    [karaoke.isSpeaking, karaoke.lang, karaoke.currentWordIndex, karaoke.fullText]
  );

  const isHudZhSpeaking = karaoke.isSpeaking && karaoke.lang === 'zh-TW';

  const showWhisper = useCallback((msg: string) => {
    setWhisperText(msg);
    if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = setTimeout(() => {
      setWhisperText(null);
    }, 1500);
  }, []);

  const openFlashcards = useCallback(() => {
    if (flashcards.length === 0) return;
    playClickSound();
    setIsFlashcardOpen(true);
    setIsFlipped(false);
  }, [flashcards.length]);

  const closeFlashcards = useCallback(() => {
    playClickSound();
    setIsFlashcardOpen(false);
    setIsFlipped(false);
    setCardDragX(0);
  }, []);

  const goToNextCard = useCallback(() => {
    if (flashcards.length <= 1) return;
    playClickSound();
    setIsFlipped(false);
    setCardIndex((prev) => (prev + 1) % flashcards.length);
  }, [flashcards.length]);

  const goToPrevCard = useCallback(() => {
    if (flashcards.length <= 1) return;
    playClickSound();
    setIsFlipped(false);
    setCardIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
  }, [flashcards.length]);

  const handlePronounceCard = useCallback((e: React.MouseEvent, card: KeyWordFlashcard) => {
    e.stopPropagation();
    playClickSound();
    setSpeakingCardId(card.id);
    speakEnglish(card.word, card.isSentenceCard ? 0.82 : 0.76);
    if (speakingTimerRef.current) clearTimeout(speakingTimerRef.current);
    speakingTimerRef.current = setTimeout(() => {
      setSpeakingCardId(null);
    }, card.isSentenceCard ? 2600 : 1400);
  }, []);

  // Safe exit handler with zero bubbling
  const handleExitClick = useCallback(
    (e: React.MouseEvent | React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      playClickSound();
      onExit();
    },
    [onExit]
  );

  // Anti-mistouch lock handlers (tap to lock; hold 1.5s to unlock)
  const cancelUnlockHold = useCallback((showHint = false) => {
    const wasHolding = unlockHoldStartRef.current !== null;
    unlockHoldStartRef.current = null;
    if (unlockRafRef.current !== null) {
      cancelAnimationFrame(unlockRafRef.current);
      unlockRafRef.current = null;
    }
    setUnlockProgress(0);
    if (showHint && wasHolding && isTouchLockedRef.current) {
      showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
    }
  }, [showWhisper]);

  const handleLockButtonPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!isTouchLockedRef.current) {
      playClickSound();
      setIsTouchLocked(true);
      setUnlockProgress(0);
      showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
      return;
    }
    // Locked: begin 1.5s hold to unlock
    unlockHoldStartRef.current = performance.now();
    const tick = (now: number) => {
      if (unlockHoldStartRef.current === null) return;
      const elapsed = now - unlockHoldStartRef.current;
      const ratio = Math.max(0, Math.min(1, elapsed / UNLOCK_HOLD_MS));
      setUnlockProgress(Math.round(ratio * 100));
      if (elapsed >= UNLOCK_HOLD_MS) {
        unlockHoldStartRef.current = null;
        unlockRafRef.current = null;
        setUnlockProgress(0);
        setIsTouchLocked(false);
        playClickSound();
        showWhisper('已解除防誤觸鎖');
        return;
      }
      unlockRafRef.current = requestAnimationFrame(tick);
    };
    if (unlockRafRef.current !== null) cancelAnimationFrame(unlockRafRef.current);
    unlockRafRef.current = requestAnimationFrame(tick);
  };

  const triggerLongPressMarkReview = useCallback(() => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(30);
      }
    } catch {
      // Silent fallback on unsupported browsers
    }
    playDriveMarkReviewCue();
    onMarkForReview();
    setReviewJustMarked(true);
    showWhisper('長按標記待複習 · 已加入弱點清單');
    if (reviewBadgeTimerRef.current) clearTimeout(reviewBadgeTimerRef.current);
    reviewBadgeTimerRef.current = setTimeout(() => {
      setReviewJustMarked(false);
    }, 2400);
  }, [onMarkForReview, showWhisper]);

  const startZoneLongPress = useCallback(() => {
    zoneLongPressFiredRef.current = false;
    if (zoneLongPressTimerRef.current) clearTimeout(zoneLongPressTimerRef.current);
    zoneLongPressTimerRef.current = setTimeout(() => {
      zoneLongPressFiredRef.current = true;
      leftLastTapTimeRef.current = 0;
      if (leftSingleTapTimerRef.current) {
        clearTimeout(leftSingleTapTimerRef.current);
        leftSingleTapTimerRef.current = null;
      }
      triggerLongPressMarkReview();
    }, 1000);
  }, [triggerLongPressMarkReview]);

  const cancelZoneLongPress = useCallback(() => {
    if (zoneLongPressTimerRef.current) {
      clearTimeout(zoneLongPressTimerRef.current);
      zoneLongPressTimerRef.current = null;
    }
  }, []);

  // Left blind-zone: single tap -> 1-step slower replay (e.g. 0.75x -> 0.65x), double tap -> prev track, 1s long press -> mark for review
  const handleLeftZonePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isTouchLockedRef.current) {
      showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
      return;
    }
    startZoneLongPress();
  };

  const handleLeftZonePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isTouchLockedRef.current) return;
    cancelZoneLongPress();
    if (zoneLongPressFiredRef.current) {
      zoneLongPressFiredRef.current = false;
      return;
    }

    const now = Date.now();
    if (now - leftLastTapTimeRef.current <= 320) {
      leftLastTapTimeRef.current = 0;
      if (leftSingleTapTimerRef.current) {
        clearTimeout(leftSingleTapTimerRef.current);
        leftSingleTapTimerRef.current = null;
      }
      onPrevTrack();
      showWhisper(`雙擊返回${prevActionLabel}`);
    } else {
      leftLastTapTimeRef.current = now;
      if (leftSingleTapTimerRef.current) clearTimeout(leftSingleTapTimerRef.current);
      leftSingleTapTimerRef.current = setTimeout(() => {
        leftSingleTapTimerRef.current = null;
        if (onSlowReplayCurrent) {
          const slowerRate = onSlowReplayCurrent();
          const rateLabel = typeof slowerRate === 'number' ? ` (${slowerRate.toFixed(2)}x)` : '';
          showWhisper(`慢一階重聽${rateLabel}`);
        } else {
          onReplayCurrent();
          showWhisper('慢速重播本句');
        }
      }, 240);
    }
  };

  const handleLeftZonePointerCancel = () => {
    cancelZoneLongPress();
  };

  const handleCenterZonePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isTouchLockedRef.current) {
      showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
      return;
    }
    startZoneLongPress();
  };

  const handleCenterZonePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isTouchLockedRef.current) return;
    cancelZoneLongPress();
    if (zoneLongPressFiredRef.current) {
      zoneLongPressFiredRef.current = false;
      return;
    }
    const willPlay = !isPlaying;
    onTogglePlayPause();
    showWhisper(willPlay ? '播放中' : '已暫停');
  };

  const handleRightZonePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isTouchLockedRef.current) {
      showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
      return;
    }
    startZoneLongPress();
  };

  const handleRightZonePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isTouchLockedRef.current) return;
    cancelZoneLongPress();
    if (zoneLongPressFiredRef.current) {
      zoneLongPressFiredRef.current = false;
      return;
    }
    onNextTrack();
    showWhisper(`已切換至${nextActionLabel}`);
  };

  const handleMarkReviewTap = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isTouchLockedRef.current) {
      showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
      return;
    }
    triggerLongPressMarkReview();
  };

  const handleMastered7DaysTap = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isTouchLockedRef.current) {
      showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
      return;
    }
    if (!onMarkMastered7Days) return;
    playClickSound();
    onMarkMastered7Days();
    showWhisper('已標記熟練 · 7天內不重複播放');
  };

  // Keyboard navigation while HUD is active
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (isFlashcardOpenRef.current) {
          closeFlashcards();
        } else {
          onExit();
        }
        return;
      }

      if (isFlashcardOpenRef.current) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          goToNextCard();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          goToPrevCard();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          setIsFlipped((prev) => !prev);
        }
      } else {
        if (e.code === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          if (isTouchLockedRef.current) {
            showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
            return;
          }
          onNextTrack();
          showWhisper('下一句');
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          if (isTouchLockedRef.current) {
            showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
            return;
          }
          onPrevTrack();
          showWhisper('上一句');
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          e.stopPropagation();
          if (isTouchLockedRef.current) {
            showWhisper('已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖');
            return;
          }
          onReplayCurrent();
          showWhisper('重播本句');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [isOpen, closeFlashcards, goToNextCard, goToPrevCard, onExit, onNextTrack, onPrevTrack, onReplayCurrent, showWhisper]);

  // Low-glare night-driving ambient waveform canvas
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let phase = 0;
    let smoothEnergy = 0.06;
    let echoBlend = 0;
    let lastFrameTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;

      const speaking = isAnySpeechPlaying();
      const playing = isPlayingRef.current;
      const inEcho = isEchoCountdownRef.current !== null;

      let targetEnergy = 0.04;
      if (speaking) {
        const syllableEnv =
          0.42 +
          0.2 * Math.sin(now * 0.008) +
          0.12 * Math.sin(now * 0.017 + 1.1);
        targetEnergy = prefersReducedMotion ? 0.28 : Math.max(0.22, Math.min(0.75, syllableEnv));
      } else if (inEcho) {
        targetEnergy = 0.18 + 0.06 * Math.sin(now * 0.004);
      } else if (playing) {
        targetEnergy = 0.1 + 0.03 * Math.sin(now * 0.0024);
      }

      const attackRate = targetEnergy > smoothEnergy ? 6.0 : 2.8;
      smoothEnergy += (targetEnergy - smoothEnergy) * Math.min(1, dt * attackRate);
      echoBlend += ((inEcho ? 1 : 0) - echoBlend) * Math.min(1, dt * 4.5);

      const speedFactor = prefersReducedMotion ? 0.25 : 0.55 + smoothEnergy * 1.8;
      phase += dt * speedFactor * 2.1;

      // Pure anti-glare obsidian black background for night driving
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      const centerY = height * 0.48;
      const maxAmp = Math.min(height * 0.14, 90) * smoothEnergy;
      const rCore = Math.round(245 * (1 - echoBlend) + 56 * echoBlend);
      const gCore = Math.round(168 * (1 - echoBlend) + 189 * echoBlend);
      const bCore = Math.round(52 * (1 - echoBlend) + 248 * echoBlend);

      // Subtle low-luminance silk wave lines (glare-safe)
      const sampleCount = width < 640 ? 72 : 110;
      const startX = width * 0.05;
      const spanW = width * 0.9;

      const waveConfigs = [
        { freq: 1.6, mul: 0.85, offset: 0, amp: 0.72, alpha: 0.18, width: 1.4 },
        { freq: 2.1, mul: -1.1, offset: 1.5, amp: 1.0, alpha: 0.28, width: 2.0 },
      ];

      for (const w of waveConfigs) {
        ctx.beginPath();
        for (let i = 0; i <= sampleCount; i++) {
          const u = i / sampleCount;
          const x = startX + u * spanW;
          const dist = (u - 0.5) * 2;
          const env = Math.exp(-dist * dist * 3.0);
          const y =
            centerY +
            Math.sin(u * Math.PI * 2 * w.freq + phase * w.mul + w.offset) *
              maxAmp *
              w.amp *
              env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${rCore}, ${gCore}, ${bCore}, ${w.alpha})`;
        ctx.lineWidth = w.width;
        ctx.stroke();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen]);

  // Flashcard container swipe handlers
  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    cardPointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      active: true,
      pointerId: e.pointerId,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = cardPointerStartRef.current;
    if (!start?.active) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
      setCardDragX(Math.max(-90, Math.min(90, dx * 0.45)));
    }
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = cardPointerStartRef.current;
    cardPointerStartRef.current = null;
    setCardDragX(0);
    if (!start?.active) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const elapsed = Date.now() - start.time;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (dy > 62 && absY > absX * 1.1) {
      closeFlashcards();
      return;
    }
    if (dx < -45 && absX > absY) {
      goToNextCard();
      return;
    }
    if (dx > 45 && absX > absY) {
      goToPrevCard();
      return;
    }
    if (absX < 12 && absY < 12 && elapsed < 300) {
      playClickSound();
      setIsFlipped((prev) => !prev);
    }
  };

  if (typeof document === 'undefined') return null;

  const displayEnglish =
    currentStoryScript?.elementary.simpleEnglish || currentItem?.english || '準備就緒';
  const displayChinese =
    currentStoryScript?.elementary.simpleChinese || currentItem?.chinese || '';

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const safeTotalEcho = Math.max(1, echoTotalSeconds);
  const echoRatio =
    typeof isEchoCountdown === 'number' && Number.isFinite(isEchoCountdown)
      ? Math.max(0, Math.min(1, isEchoCountdown / safeTotalEcho))
      : 0;
  const ringOffset = ringCircumference * (1 - echoRatio);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          id="drive-deep-focus-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="行車安全 HUD 全螢幕盲操介面"
          style={{ backgroundColor: '#000000', opacity: 1 }}
          className="fixed inset-0 z-[9999] bg-[#000000] opacity-100 text-slate-100 select-none overflow-hidden flex flex-col h-dvh w-screen isolate"
        >
          {/* 100% Solid Opaque Black Backing (prevents any bleed-through of underlying page text) */}
          <div
            aria-hidden="true"
            style={{ backgroundColor: '#000000' }}
            className="pointer-events-none absolute inset-0 bg-[#000000] z-0"
          />

          {/* Low-glare Ambient Waveform Background */}
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] block w-full h-full"
          />

          {/* 1. Always-Accessible Anti-Glare Top Header (Zero-bubble Exit Trigger) */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="relative z-30 flex items-center justify-between gap-2 px-4 sm:px-6 pt-3.5 pb-2.5 border-b border-slate-900 bg-[#000000] shrink-0"
          >
            <div className="min-w-0 flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-400 tabular-nums overflow-hidden">
              <button
                type="button"
                data-testid="hud-touch-lock-btn"
                aria-pressed={isTouchLocked}
                aria-label={isTouchLocked ? '已鎖定防誤觸，長按 1.5 秒解鎖' : '開啟防誤觸鎖'}
                title={isTouchLocked ? '長按 1.5 秒解鎖防誤觸' : '點擊鎖定 4 大盲按區防誤觸'}
                onPointerDown={handleLockButtonPointerDown}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  cancelUnlockHold(true);
                }}
                onPointerCancel={(e) => {
                  e.stopPropagation();
                  cancelUnlockHold(false);
                }}
                onPointerLeave={() => {
                  if (unlockHoldStartRef.current !== null) cancelUnlockHold(false);
                }}
                onClick={(e) => e.stopPropagation()}
                className={`relative w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer touch-none select-none ${
                  isTouchLocked
                    ? 'bg-amber-400/20 border-amber-400/80 text-amber-300'
                    : 'bg-slate-950 hover:bg-slate-900 border-slate-800 text-slate-300 hover:text-amber-300'
                }`}
              >
                {isTouchLocked && unlockProgress > 0 && (
                  <svg
                    viewBox="0 0 40 40"
                    className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="20"
                      cy="20"
                      r="17"
                      fill="none"
                      stroke="rgba(251,191,36,0.2)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="17"
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 17}
                      strokeDashoffset={2 * Math.PI * 17 * (1 - unlockProgress / 100)}
                    />
                  </svg>
                )}
                {isTouchLocked ? (
                  <Lock className="w-4 h-4 shrink-0" />
                ) : (
                  <Unlock className="w-4 h-4 shrink-0" />
                )}
              </button>
              <span className="text-amber-300/95 font-bold whitespace-nowrap">行車安全 HUD</span>
              <span
                data-testid="hud-playback-status-pill"
                className={`px-2 py-0.5 rounded-md text-xs font-black whitespace-nowrap ${
                  isPlaying
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45'
                    : 'bg-slate-900 text-slate-300 border border-slate-700'
                }`}
              >
                {isPlaying ? '播放中' : '已暫停'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-slate-200">
                {nowPlaying?.badge
                  ? nowPlaying.badge
                  : isRadioMixMode
                  ? `電台綜合${radioSegmentLabel ? ` · ${radioSegmentLabel}` : ''}`
                  : activeMiniStoryHud?.active
                  ? `迷你故事館 · ${activeMiniStoryHud.round === 1 ? '說書跟讀' : '純英串播'}`
                  : coPilotQuizState?.active
                  ? '副駕抽考中'
                  : modeLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono whitespace-nowrap text-slate-200 font-bold">
                第 {currentTrackNumber} / {totalTracks} 則
              </span>
              {remainingMinutesText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span data-testid="hud-remaining-minutes" className="font-mono whitespace-nowrap text-amber-300 font-bold">
                    {remainingMinutesText}
                  </span>
                </>
              )}
              {(nowPlaying?.storySceneLabel || activeMiniStoryHud?.active) && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline text-cyan-300 font-black whitespace-nowrap">
                    {nowPlaying?.storySceneLabel ||
                      `第 ${(activeMiniStoryHud?.sceneIndex ?? 0) + 1}/${activeMiniStoryHud?.totalScenes ?? 4} 幕`}
                  </span>
                </>
              )}
              {!nowPlaying?.storySceneLabel && !activeMiniStoryHud?.active && repeatProgressText && !coPilotQuizState?.active && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline text-cyan-300 whitespace-nowrap">
                    {repeatProgressText}
                  </span>
                </>
              )}
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <button
                type="button"
                data-testid="hud-night-eyecare-badge"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  playClickSound();
                  setIsNightEyeCare((prev) => !prev);
                }}
                className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                  isNightEyeCare
                    ? 'bg-amber-500/15 border-amber-500/45 text-[#F59E0B]'
                    : 'bg-slate-900 border-slate-700 text-white'
                }`}
                title="一鍵切換夜間暖琥珀護眼 / 日間高對比純白"
              >
                {isNightEyeCare ? (
                  <>
                    <Moon className="w-3.5 h-3.5 shrink-0" />
                    <span>夜間護眼</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                    <span>日間高白</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {onMarkMastered7Days && (
                <button
                  id="drive-hud-mastered-7d"
                  data-testid="hud-mastered-7d-btn"
                  type="button"
                  aria-disabled={isTouchLocked}
                  onPointerDown={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={handleMastered7DaysTap}
                  className={`min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-black flex items-center gap-1.5 whitespace-nowrap shrink-0 bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/55 text-emerald-200 ${
                    isTouchLocked ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                  title="標記已熟練，7 天內不再重複排播並自動切下一則"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>已熟練・7天不播</span>
                </button>
              )}

              <button
                id="drive-hud-mark-review"
                type="button"
                aria-disabled={isTouchLocked}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={handleMarkReviewTap}
                className={`hidden md:flex min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-black items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  isTouchLocked ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  reviewJustMarked || isMarkedForReview
                    ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                    : 'bg-slate-950 hover:bg-slate-900 border-amber-500/45 text-amber-300'
                }`}
                title="標記待複習（也可長按畫面任意處 1 秒標記）"
              >
                <Star
                  className={`w-4 h-4 shrink-0 ${
                    reviewJustMarked || isMarkedForReview ? 'fill-amber-400 text-amber-400' : 'text-amber-400'
                  }`}
                />
                <span>{reviewJustMarked ? '已標記' : isMarkedForReview ? '已待複習' : '待複習'}</span>
              </button>

              {flashcards.length > 0 && nowPlaying?.channel === 'daily' && !onMarkMastered7Days && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    openFlashcards();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-200 hover:text-amber-300 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">關鍵單字卡</span>
                </button>
              )}

              <button
                id="drive-hud-exit-btn"
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={handleExitClick}
                className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 hover:text-white text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <X className="w-4 h-4 shrink-0" />
                <span>退出</span>
              </button>
            </div>
          </div>

          {/* 2. Large-Print Night-Safe Single-Source nowPlaying Display */}
          <div className="relative z-20 px-4 sm:px-8 pt-3.5 pb-2 flex flex-col items-center text-center shrink-0">
            {commuteStageLabel && (
              <div className="mb-2 flex items-center justify-center gap-2 text-sm sm:text-base font-mono font-bold text-amber-300 tabular-nums">
                <span>{commuteStageLabel}</span>
                {commuteRemainingText && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-cyan-300">剩餘 {commuteRemainingText}</span>
                  </>
                )}
              </div>
            )}

            <div className="max-w-4xl w-full space-y-3">
              {nowPlaying ? (
                <div className="py-1 space-y-3">
                  {/* Top Chapter / Scene Metadata (subtle small gray so giant center EN + ZH stays focal) */}
                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-semibold text-slate-400">
                    <span>{nowPlaying.badge}</span>
                    {nowPlaying.storySceneLabel && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="font-mono text-slate-300">{nowPlaying.storySceneLabel}</span>
                      </>
                    )}
                    {nowPlaying.channel === 'stories' && activeMiniStoryHud?.protagonistLabel && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-slate-300">主角：{activeMiniStoryHud.protagonistLabel}</span>
                      </>
                    )}
                  </div>

                  {/* Story Narration / Context Line (min text-lg sm:text-xl) */}
                  {nowPlaying.narrationZh && nowPlaying.phase !== 'host' && (
                    <p className="text-lg sm:text-xl text-slate-200 leading-relaxed max-w-3xl mx-auto line-clamp-2 font-medium">
                      {nowPlaying.narrationZh}
                    </p>
                  )}

                  {/* Vocab Variation Card (when vocab lecture is on a variation step) */}
                  {activeChannelHud?.active &&
                  activeChannelHud.kind === 'vocab' &&
                  activeChannelHud.activeVariation &&
                  nowPlaying.phase !== 'host' ? (
                    <div className="mx-auto max-w-3xl rounded-2xl bg-slate-950 border-2 border-amber-400/75 px-5 py-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-center gap-2 text-sm sm:text-base font-black">
                        <span
                          className={`px-3 py-0.5 rounded-lg border ${
                            activeChannelHud.activeVariation.role === '動作 V'
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : activeChannelHud.activeVariation.role === '東西 O'
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-emerald-400 text-slate-950 border-emerald-300'
                          }`}
                        >
                          {activeChannelHud.activeVariation.role}
                        </span>
                        <span className="px-3 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">
                          {activeChannelHud.activeVariation.scene}
                        </span>
                        <span className="text-amber-300">
                          ＝ {activeChannelHud.activeVariation.meaningZh}
                        </span>
                        <span className="text-slate-400 font-mono text-xs sm:text-sm">
                          ({activeChannelHud.activeVariation.index + 1}/
                          {activeChannelHud.activeVariation.total})
                        </span>
                      </div>
                      <div className={`font-en text-4xl sm:text-5xl md:text-6xl font-black ${hudEnglishColorClass} leading-tight tracking-[0.015em] text-balance`}>
                        {renderHudKaraokeEnglish(activeChannelHud.activeVariation.en)}
                      </div>
                      <div
                        className={`text-2xl sm:text-3xl md:text-4xl font-bold leading-snug rounded-2xl px-3 py-1 transition-all ${hudChineseColorClass} ${
                          isHudZhSpeaking ? 'bg-emerald-500/20 ring-1 ring-emerald-400/75 text-emerald-100' : ''
                        }`}
                      >
                        {activeChannelHud.activeVariation.zh}
                      </div>
                    </div>
                  ) : nowPlaying.phase === 'host' ? (
                    nowPlaying.displayEn ? (
                      <>
                        <div
                          data-testid="hud-primary-english"
                          className={`font-en text-4xl sm:text-5xl md:text-6xl font-black ${hudEnglishColorClass} leading-tight tracking-[0.01em] text-balance`}
                        >
                          {renderHudKaraokeEnglish(nowPlaying.displayEn)}
                        </div>
                        {nowPlaying.displayZh && (
                          <div
                            data-testid="hud-primary-chinese"
                            className={`text-2xl sm:text-3xl md:text-4xl font-bold leading-snug rounded-2xl px-3 py-1 transition-all ${hudChineseColorClass} text-balance ${
                              isHudZhSpeaking ? 'bg-emerald-500/20 ring-1 ring-emerald-400/75 text-emerald-100' : ''
                            }`}
                          >
                            {nowPlaying.displayZh}
                          </div>
                        )}
                      </>
                    ) : (
                      <div
                        className={`text-2xl sm:text-3xl md:text-4xl font-bold leading-snug rounded-2xl px-3 py-1 transition-all ${hudChineseColorClass} text-balance ${
                          isHudZhSpeaking ? 'bg-emerald-500/20 ring-1 ring-emerald-400/75 text-emerald-100' : ''
                        }`}
                      >
                        {nowPlaying.displayZh || nowPlaying.spokenText}
                      </div>
                    )
                  ) : nowPlaying.hideEnglish || nowPlaying.phase === 'quiz' ? (
                    <div className="py-2 space-y-3">
                      <div className={`text-2xl sm:text-3xl md:text-4xl font-bold leading-snug ${hudChineseColorClass} text-balance`}>
                        「{nowPlaying.displayZh || displayChinese}」
                      </div>
                      <div className="text-lg sm:text-xl font-bold text-cyan-300">
                        {audioCueBeepsEnabled
                          ? '聽到提示音後直接開口說出英文…'
                          : '請憑記憶直接開口說出英文…'}
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Primary English Sentence (Car HUD Extra-Large + Karaoke Word-by-Word Highlight) */}
                      {nowPlaying.displayEn && (
                        <div
                          data-testid="hud-primary-english"
                          className={`font-en text-4xl sm:text-5xl md:text-6xl font-black ${hudEnglishColorClass} leading-tight tracking-[0.01em] text-balance`}
                        >
                          {renderHudKaraokeEnglish(nowPlaying.displayEn)}
                        </div>
                      )}

                      {/* Primary Chinese Translation (Hidden cleanly during 盲聽猜意 countdown) */}
                      {nowPlaying.hideChinese ? (
                        <div
                          data-testid="hud-blind-chinese-mask"
                          className="text-xl sm:text-2xl font-bold text-cyan-300 px-4 py-1.5 rounded-xl bg-slate-950 border border-cyan-500/40"
                        >
                          {isEchoCountdown !== null
                            ? `盲聽猜意倒數 ${isEchoCountdown} 秒…`
                            : '先聽英文猜意思，馬上揭曉中文…'}
                        </div>
                      ) : (
                        nowPlaying.displayZh && (
                          <div
                            data-testid="hud-primary-chinese"
                            className={`text-2xl sm:text-3xl md:text-4xl font-bold leading-snug rounded-2xl px-3 py-1 transition-all ${hudChineseColorClass} text-balance ${
                              isHudZhSpeaking ? 'bg-emerald-500/20 ring-1 ring-emerald-400/75 text-emerald-100' : ''
                            }`}
                          >
                            {nowPlaying.displayZh}
                          </div>
                        )
                      )}

                      {/* Phonetic / KK Hint (>= 18px) */}
                      {(nowPlaying.displayKk || nowPlaying.displayPhonetic) && (
                        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-lg sm:text-xl text-slate-200 font-mono">
                          {nowPlaying.displayKk && (
                            <span className="text-cyan-300 font-bold">{nowPlaying.displayKk}</span>
                          )}
                          {nowPlaying.displayPhonetic && (
                            <span className="text-slate-200">{nowPlaying.displayPhonetic}</span>
                          )}
                        </div>
                      )}

                      {/* Personal Handover Note */}
                      {nowPlaying.noteZh && (
                        <div className="text-lg sm:text-xl text-amber-200 bg-slate-950 border border-amber-400/45 rounded-xl px-4 py-2 inline-block max-w-3xl truncate">
                          筆記：{nowPlaying.noteZh}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <>
                  <div
                    data-testid="hud-primary-english"
                    className={`font-en text-4xl sm:text-5xl md:text-6xl font-black ${hudEnglishColorClass} leading-tight tracking-[0.01em] text-balance`}
                  >
                    {renderHudKaraokeEnglish(displayEnglish)}
                  </div>
                  {displayChinese && (
                    <div
                      data-testid="hud-primary-chinese"
                      className={`text-2xl sm:text-3xl md:text-4xl font-bold leading-snug rounded-2xl px-3 py-1 transition-all ${hudChineseColorClass} text-balance ${
                        isHudZhSpeaking ? 'bg-emerald-500/20 ring-1 ring-emerald-400/75 text-emerald-100' : ''
                      }`}
                    >
                      {displayChinese}
                    </div>
                  )}
                </>
              )}

              {/* HUD Live Karaoke Playback Progress Bar */}
              <div className="mx-auto max-w-2xl w-full pt-1">
                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden border border-slate-800/80">
                  <div
                    className={`h-full transition-all duration-100 rounded-full ${
                      isHudZhSpeaking ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{
                      width: karaoke.isSpeaking
                        ? `${Math.max(5, Math.min(100, karaoke.progress))}%`
                        : '0%',
                    }}
                  />
                </div>
              </div>

              {currentStepPrompt && (
                <div className="text-sm sm:text-base font-mono text-slate-200 truncate">
                  {audioCueBeepsEnabled
                    ? currentStepPrompt
                    : currentStepPrompt.replace(/叮[！!]?\s*/g, '')}
                </div>
              )}
            </div>

            {/* Soft anti-mistouch lock indicator banner */}
            {isTouchLocked && (
              <div
                data-testid="hud-touch-lock-banner"
                className="mt-2 inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-slate-900/90 border border-amber-400/45 text-amber-200 text-xs sm:text-sm font-bold"
              >
                <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>已鎖定防誤觸 · 長按鎖頭 1.5 秒解鎖</span>
              </div>
            )}

            {/* Whisper feedback toast */}
            <AnimatePresence>
              {whisperText && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="mt-2 px-4 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 text-sm sm:text-base font-bold"
                >
                  {whisperText}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 3. Main Eyes-Free 3-Column Blind-Touch Control Field (Left: Replay/Prev | Center: Play/Pause + Countdown Ring | Right: Next) */}
          <div
            data-touch-locked={isTouchLocked ? 'true' : 'false'}
            className={`relative z-20 flex-1 min-h-0 px-3 sm:px-6 py-2 grid grid-cols-3 gap-2.5 sm:gap-4 items-stretch transition-opacity ${
              isTouchLocked ? 'opacity-40' : 'opacity-100'
            }`}
          >
            {/* Left Large Blind-Touch Zone: Tap -> 1-step slower replay | Double-Tap -> Previous | 1s Long-Press -> Mark Review */}
            <button
              id="drive-hud-left-zone"
              type="button"
              aria-disabled={isTouchLocked}
              onPointerDown={handleLeftZonePointerDown}
              onPointerUp={handleLeftZonePointerUp}
              onPointerCancel={handleLeftZonePointerCancel}
              onPointerLeave={handleLeftZonePointerCancel}
              aria-label={`慢一階重聽本句，雙擊回${prevActionLabel}，長按 1 秒標記待複習`}
              className={`h-full min-h-[140px] rounded-3xl bg-[#050811] border border-slate-800 flex flex-col items-center justify-center gap-2 px-3 text-center touch-manipulation ${
                isTouchLocked
                  ? 'cursor-not-allowed'
                  : 'hover:bg-slate-900 active:bg-slate-800 hover:border-amber-400/45 cursor-pointer'
              }`}
            >
              <RotateCcw className="w-9 h-9 sm:w-12 sm:h-12 text-amber-300/90 shrink-0" />
              <div className="text-lg sm:text-2xl font-black text-slate-100">
                慢一階重聽
              </div>
              <div className="text-xs sm:text-sm text-slate-400 font-medium leading-tight">
                雙擊{prevActionLabel} · 長按1秒標記
              </div>
            </button>

            {/* Center Huge Circular Play / Pause + Echo Countdown Ring (1s Long-Press -> Mark Review) */}
            <div className="flex flex-col items-center justify-center min-h-[140px]">
              <button
                id="drive-hud-center-play"
                type="button"
                aria-disabled={isTouchLocked}
                onPointerDown={handleCenterZonePointerDown}
                onPointerUp={handleCenterZonePointerUp}
                onPointerCancel={cancelZoneLongPress}
                onPointerLeave={cancelZoneLongPress}
                aria-label={isPlaying ? '暫停播放，長按 1 秒標記待複習' : wasPausedByBackground ? '繼續播放' : '開始播放'}
                className={`relative w-36 h-36 sm:w-48 sm:h-48 rounded-full flex flex-col items-center justify-center gap-1.5 transition-transform touch-manipulation border-2 ${
                  isTouchLocked ? 'cursor-not-allowed' : 'active:scale-95 cursor-pointer'
                } ${
                  isEchoCountdown !== null
                    ? 'bg-cyan-950/75 border-cyan-400/80 text-cyan-100 shadow-[0_0_32px_rgba(34,211,238,0.22)]'
                    : isPlaying
                    ? 'bg-amber-400/15 hover:bg-amber-400/20 border-amber-400/85 text-amber-200 shadow-[0_0_36px_rgba(251,191,36,0.18)]'
                    : 'bg-amber-400 hover:bg-amber-300 border-amber-200 text-slate-950 shadow-[0_0_32px_rgba(251,191,36,0.25)]'
                }`}
              >
                {/* Smooth SVG Circular Countdown Ring during Echo / Recall Pause */}
                {isEchoCountdown !== null && (
                  <svg
                    viewBox="0 0 104 104"
                    className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="52"
                      cy="52"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(34,211,238,0.18)"
                      strokeWidth="4.5"
                    />
                    <circle
                      cx="52"
                      cy="52"
                      r={ringRadius}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      style={{ transition: 'stroke-dashoffset 850ms linear' }}
                    />
                  </svg>
                )}

                {isEchoCountdown !== null ? (
                  <>
                    <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-cyan-200 leading-none">
                      {isEchoCountdown}
                    </span>
                    <span className="text-xs sm:text-sm font-black text-cyan-300">
                      {coPilotQuizState?.active ? '副駕抽考 · 開口答' : '開口唸 · 點擊暫停'}
                    </span>
                  </>
                ) : isPlaying ? (
                  <>
                    <Pause className="w-11 h-11 sm:w-14 sm:h-14 fill-current shrink-0" />
                    <span className="text-sm sm:text-base font-black">暫停</span>
                  </>
                ) : (
                  <>
                    <Play className="w-11 h-11 sm:w-14 sm:h-14 fill-current translate-x-0.5 shrink-0" />
                    <span className="text-sm sm:text-base font-black">
                      {wasPausedByBackground ? '繼續播放' : '播放'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Right Large Blind-Touch Zone: Next Track / Scene (1s Long-Press -> Mark Review) */}
            <button
              id="drive-hud-right-zone"
              type="button"
              aria-disabled={isTouchLocked}
              onPointerDown={handleRightZonePointerDown}
              onPointerUp={handleRightZonePointerUp}
              onPointerCancel={cancelZoneLongPress}
              onPointerLeave={cancelZoneLongPress}
              aria-label={`${nextActionLabel}，長按 1 秒標記待複習`}
              className={`h-full min-h-[140px] rounded-3xl bg-[#050811] border border-slate-800 flex flex-col items-center justify-center gap-2 px-3 text-center touch-manipulation ${
                isTouchLocked
                  ? 'cursor-not-allowed'
                  : 'hover:bg-slate-900 active:bg-slate-800 hover:border-cyan-400/45 cursor-pointer'
              }`}
            >
              <SkipForward className="w-9 h-9 sm:w-12 sm:h-12 text-cyan-300/90 shrink-0" />
              <div className="text-lg sm:text-2xl font-black text-slate-100">
                {nextActionLabel}
              </div>
              <div className="text-xs sm:text-sm text-slate-400 font-medium leading-tight">
                點擊跳{nextActionLabel} · 長按1秒標記
              </div>
            </button>
          </div>

          {/* Optional Parked Key Word Flashcard Sheet */}
          <AnimatePresence>
            {isFlashcardOpen && activeCard && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-[110] flex flex-col justify-end sm:justify-center items-center bg-black p-0 sm:p-6"
                onClick={(e) => {
                  if (e.target === e.currentTarget) closeFlashcards();
                }}
              >
                <motion.div
                  initial={{ y: 72, opacity: 0, scale: 0.98 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ y: 84, opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onPointerDown={handleCardPointerDown}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={handleCardPointerUp}
                  onPointerCancel={() => {
                    cardPointerStartRef.current = null;
                    setCardDragX(0);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-slate-950 border-t sm:border border-slate-800 shadow-2xl overflow-hidden touch-none"
                >
                  <div className="pt-3 px-5 pb-3 border-b border-slate-800/80">
                    <div className="w-10 h-1.5 rounded-full bg-slate-700/80 mx-auto mb-3" />
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 tabular-nums">
                        <span className="text-amber-300 font-semibold">關鍵單字快閃卡</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeCard.roleLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {safeCardIndex + 1} / {flashcards.length}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={closeFlashcards}
                        aria-label="收合快閃卡回到行車 HUD"
                        className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer shrink-0"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="px-5 py-6 sm:px-7 sm:py-7">
                    <div
                      style={{
                        transform: `translateX(${cardDragX}px)`,
                        transition: cardDragX === 0 ? 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
                      }}
                      className="min-h-[240px] flex flex-col justify-between rounded-2xl bg-slate-900/75 border border-slate-800/90 p-5 sm:p-6 cursor-pointer"
                    >
                      {!isFlipped ? (
                        <>
                          <div className="space-y-3 text-center">
                            <div
                              className={`font-en font-bold tracking-tight text-white break-words ${
                                activeCard.isSentenceCard
                                  ? 'text-xl sm:text-2xl leading-snug'
                                  : 'text-3xl sm:text-4xl'
                              }`}
                            >
                              {activeCard.word}
                            </div>

                            {activeCard.kkPhonetic && (
                              <div className="text-sm font-phonetic text-cyan-300/95 tracking-wide">
                                {activeCard.kkPhonetic}
                              </div>
                            )}

                            <div className="pt-1 text-lg sm:text-xl font-semibold text-amber-300">
                              {activeCard.meaningZh}
                            </div>
                          </div>

                          {(activeCard.taiwanSound || activeCard.zhuyin) && (
                            <div className="mt-5 pt-4 border-t border-slate-800/80 space-y-1.5 text-center">
                              {activeCard.taiwanSound && (
                                <div className="text-sm text-slate-200 font-medium">
                                  <span className="text-slate-400 mr-2">諧音</span>
                                  <span>{activeCard.taiwanSound}</span>
                                </div>
                              )}
                              {activeCard.zhuyin && (
                                <div className="text-xs text-slate-400 tracking-wide">
                                  <span className="mr-2">注音</span>
                                  <span>{activeCard.zhuyin}</span>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="mt-5 flex items-center justify-between gap-3 pt-2">
                            <button
                              type="button"
                              onClick={(e) => handlePronounceCard(e, activeCard)}
                              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-colors cursor-pointer whitespace-nowrap ${
                                speakingCardId === activeCard.id
                                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                                  : 'bg-slate-800/90 hover:bg-slate-700 text-slate-100 border-slate-700'
                              }`}
                            >
                              <Volume2 className="w-4 h-4 shrink-0" />
                              <span>{speakingCardId === activeCard.id ? '發音中' : '慢速念這張'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                setIsFlipped(true);
                              }}
                              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-cyan-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <RotateCw className="w-3.5 h-3.5 shrink-0" />
                              <span>看完整例句</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="space-y-4">
                            <div>
                              <div className="text-xs text-slate-400 mb-1">本句原句</div>
                              <div className="font-en text-lg font-bold text-white leading-snug">
                                {activeCard.exampleEn}
                              </div>
                              <div className="text-sm text-amber-300 mt-1">
                                {activeCard.exampleZh}
                              </div>
                            </div>

                            {activeCard.upgradeEn && (
                              <div className="pt-3 border-t border-slate-800/80">
                                <div className="text-xs text-slate-400 mb-1">禮貌加分說法</div>
                                <div className="font-en text-sm font-semibold text-cyan-200">
                                  {activeCard.upgradeEn}
                                </div>
                                {activeCard.upgradeZh && (
                                  <div className="text-xs text-slate-400 mt-0.5">
                                    {activeCard.upgradeZh}
                                  </div>
                                )}
                              </div>
                            )}

                            {activeCard.memoryTip && (
                              <div className="pt-3 border-t border-slate-800/80">
                                <div className="text-xs text-slate-400 mb-1">記憶要訣</div>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                  {activeCard.memoryTip}
                                </p>
                              </div>
                            )}
                          </div>

                          <div className="mt-5 flex items-center justify-between gap-3 pt-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                speakEnglish(activeCard.exampleEn, 0.82);
                              }}
                              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Volume2 className="w-4 h-4 shrink-0" />
                              <span>聽整句發音</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                setIsFlipped(false);
                              }}
                              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-amber-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <RotateCw className="w-3.5 h-3.5 shrink-0" />
                              <span>回單字正面</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {flashcards.length > 1 && (
                      <div className="flex items-center justify-center gap-1.5 mt-4">
                        {flashcards.map((fc, idx) => (
                          <button
                            key={fc.id}
                            type="button"
                            aria-label={`切換到第 ${idx + 1} 張單字卡`}
                            onClick={() => {
                              playClickSound();
                              setIsFlipped(false);
                              setCardIndex(idx);
                            }}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              idx === safeCardIndex
                                ? 'w-6 bg-amber-400'
                                : 'w-2 bg-slate-700 hover:bg-slate-500'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-slate-800/80 bg-slate-950 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={goToPrevCard}
                      disabled={flashcards.length <= 1}
                      aria-label="上一張單字卡"
                      className="min-h-[46px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" />
                      <span>上一張</span>
                    </button>

                    <button
                      type="button"
                      onClick={closeFlashcards}
                      className="min-h-[46px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      返回行車 HUD
                    </button>

                    <button
                      type="button"
                      onClick={goToNextCard}
                      disabled={flashcards.length <= 1}
                      aria-label="下一張單字卡"
                      className="min-h-[46px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>下一張</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
