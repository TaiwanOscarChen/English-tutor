import React, { useState, useEffect, useRef } from 'react';
import { Lesson } from '../types';
import { Volume2, Bookmark, CheckCircle2, Copy, Sparkles, Mic, MicOff, HelpCircle, Check, X, Award, Keyboard, ArrowRight, ArrowLeft, Edit3, StickyNote, Save, Trash2, SkipForward, Play, ShieldAlert, Headphones, Globe, Zap, Square, SlidersHorizontal, RefreshCw, Cpu, LayoutGrid, Layers, Menu } from 'lucide-react';
import { speakEnglish, speakChinese, speakSingleEnglishWord, speakBilingualLesson, speakEnhancedPronunciation, cancelSpeech, listenSpeech, useSpeechQueue, cleanEnglishText, unlockAudioContext, getPreferredAccentMode, setPreferredAccentMode, globalAudioScheduler, SpeechProgressPayload, predictAndCacheNextSentences, schedulePredictiveAudioCache } from '../utils/speech';
import { playClickSound, playSuccessChime, playLaserScanSound, playSvoAssembleChime, triggerHapticClick, triggerHapticPhraseComplete, triggerHapticWarning } from '../utils/audioEffects';
import { getLessonPracticeQuestions } from '../utils/lessonQuizHelper';
import { getLessonAllSentences, getSentenceComponents, getMandarinPhoneticFromSentence, LessonSentenceItem } from '../utils/lessonSentenceHelper';
import { convertPhoneticToZhuyin, getSentenceZhuyinPhonetic } from '../utils/zhuyinHelper';
import { lookupWordDefinition, getWordKKPhonetic, getSentenceKKPhonetic } from '../utils/wordDictionary';
import { InteractiveSentenceViewer } from './InteractiveSentenceViewer';
import { useToast } from '../context/ToastContext';
import { motion, AnimatePresence } from 'motion/react';
import { SrsCardState, MemoryRating, formatNextReviewLabel } from '../utils/srsScheduler';
import { queueAutoServerSync } from '../utils/serverSyncService';
import { VoiceToneSelector } from './VoiceToneSelector';
import { buildDrivePlaylist, buildDriveStoryScript, sleepWithCancel } from '../utils/drivingAudioPlayer';

interface LessonCardProps {
  lesson: Lesson;
  speechSpeed: number;
  isBookmarked: boolean;
  onToggleBookmark: (lesson: Lesson) => void;
  isVisited?: boolean;
  onMarkVisited?: (lessonId: string) => void;
  onNextLesson?: () => void;
  onPrevLesson?: () => void;
  currentIndex?: number;
  totalLessons?: number;
  allLessons?: Lesson[];
  visitedLessonIds?: string[];
  onSelectLessonIndex?: (index: number) => void;
  onOpenVoiceSettings?: () => void;
  cycleNumber?: number;
  daysLeft?: number;
  hoursLeft?: number;
  minutesLeft?: number;
  onRefreshQuestions?: () => void;
  disableGlobalShortcuts?: boolean;
  srsState?: SrsCardState;
  onRateMemory?: (lessonId: string, rating: MemoryRating) => void;
}

const LESSON_NOTES_STORAGE_KEY = 'fab_fse_lesson_notes';

const LessonCardComponent: React.FC<LessonCardProps> = ({
  lesson,
  speechSpeed,
  isBookmarked,
  onToggleBookmark,
  isVisited = false,
  onMarkVisited,
  onNextLesson,
  onPrevLesson,
  currentIndex,
  totalLessons,
  allLessons = [],
  visitedLessonIds = [],
  onSelectLessonIndex,
  onOpenVoiceSettings,
  cycleNumber = 18,
  daysLeft = 2,
  hoursLeft = 14,
  minutesLeft = 30,
  onRefreshQuestions,
  disableGlobalShortcuts = false,
  srsState,
  onRateMemory
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isEnhancedPlaying, setIsEnhancedPlaying] = useState(false);
  const [isThreeSpeedPlaying, setIsThreeSpeedPlaying] = useState(false);
  const [threeSpeedStage, setThreeSpeedStage] = useState<number>(0);
  const [isListening, setIsListening] = useState(false);
  const [userTranscript, setUserTranscript] = useState<string | null>(null);
  const [speechMatch, setSpeechMatch] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);
  const [highlightSvo, setHighlightSvo] = useState<'subject' | 'action' | 'bridge' | 'object' | null>(null);
  const [lockedSvo, setLockedSvo] = useState<'subject' | 'action' | 'bridge' | 'object' | null>(null);
  const [svoPulseCounter, setSvoPulseCounter] = useState<number>(0);
  const [isSvoAssembled, setIsSvoAssembled] = useState<boolean>(false);
  const [svoReplayEpoch, setSvoReplayEpoch] = useState<number>(0);
  const [readingWordIndex, setReadingWordIndex] = useState<number | null>(null);
  const [showSyntaxBlocks, setShowSyntaxBlocks] = useState<boolean>(false);
  const [isLevelPickerOpen, setIsLevelPickerOpen] = useState<boolean>(false);
  const [recallMode, setRecallMode] = useState<'off' | 'mask-zh' | 'mask-en'>('off');
  const isMaskingHelper = recallMode === 'mask-zh';
  const isMaskingEnglish = recallMode === 'mask-en';
  const [echoStage, setEchoStage] = useState<'idle' | 'listen' | 'echo' | 'speak' | 'confirm'>('idle');
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState<boolean>(false);
  const [isAudioMenuOpen, setIsAudioMenuOpen] = useState<boolean>(false);
  const [showMemoryTrick, setShowMemoryTrick] = useState<boolean>(false);
  const [currentSpeed, setCurrentSpeed] = useState<number>(speechSpeed);

  const drillSessionRef = useRef<number>(0);
  const drillTimerRef = useRef<any>(null);
  const isStartingSpeechRef = useRef<boolean>(false);
  const lastSpeechClickTimeRef = useRef<number>(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moreActionsRef = useRef<HTMLDivElement | null>(null);
  const audioMenuRef = useRef<HTMLDivElement | null>(null);

  const [activeSentenceIndex, setActiveSentenceIndex] = useState<number>(0);
  const { showCopyToast, showBookmarkToast } = useToast();

  // Sequential Speech Queue State
  const {
    isPlaying: isQueuePlaying,
    enginePhase,
    currentTask,
    progress: queueProgress,
    wordIndex: queueWordIndex,
    currentWord: queueCurrentWord,
    totalWords: queueTotalWords,
    queueLength,
    remainingQueueCount,
    remainingSeconds,
    totalEstimatedSeconds,
    skipCurrent,
    replayCurrent
  } = useSpeechQueue();

  // Personal Lesson Notes from localStorage
  const [lessonNotes, setLessonNotes] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(LESSON_NOTES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [isNoteModalOpen, setIsNoteModalOpen] = useState<boolean>(false);
  const [tempNoteText, setTempNoteText] = useState<string>('');

  useEffect(() => {
    const syncNotes = () => {
      try {
        const saved = localStorage.getItem(LESSON_NOTES_STORAGE_KEY);
        if (saved) {
          setLessonNotes(JSON.parse(saved));
        }
      } catch {}
    };
    window.addEventListener('fse-server-synced', syncNotes);
    return () => window.removeEventListener('fse-server-synced', syncNotes);
  }, []);

  const currentLessonNote = lessonNotes[lesson.id] || '';

  const handleSaveLessonNote = () => {
    playSuccessChime();
    const updated = { ...lessonNotes };
    if (tempNoteText.trim()) {
      updated[lesson.id] = tempNoteText.trim();
    } else {
      delete updated[lesson.id];
    }
    setLessonNotes(updated);
    try {
      localStorage.setItem(LESSON_NOTES_STORAGE_KEY, JSON.stringify(updated));
      queueAutoServerSync(2500);
    } catch (e) {
      console.error('Failed to save lesson note', e);
    }
    setIsNoteModalOpen(false);
  };

  const handleClearLessonNote = () => {
    playClickSound();
    const updated = { ...lessonNotes };
    delete updated[lesson.id];
    setLessonNotes(updated);
    setTempNoteText('');
    try {
      localStorage.setItem(LESSON_NOTES_STORAGE_KEY, JSON.stringify(updated));
      queueAutoServerSync(2500);
    } catch (e) {
      console.error('Failed to clear lesson note', e);
    }
    setIsNoteModalOpen(false);
  };

  const allSentences = getLessonAllSentences(lesson);
  const currentSentence = allSentences[activeSentenceIndex] || allSentences[0];
  const activeComponents = getSentenceComponents(lesson, currentSentence);

  const cancelActiveDrills = () => {
    drillSessionRef.current += 1;
    if (drillTimerRef.current) {
      clearTimeout(drillTimerRef.current);
      drillTimerRef.current = null;
    }
    setIsPlaying(false);
    setIsEnhancedPlaying(false);
    setIsThreeSpeedPlaying(false);
    setThreeSpeedStage(0);
    setReadingWordIndex(null);
  };

  useEffect(() => {
    const handleSpeechInterrupted = () => {
      if (isStartingSpeechRef.current) return;
      drillSessionRef.current += 1;
      if (drillTimerRef.current) {
        clearTimeout(drillTimerRef.current);
        drillTimerRef.current = null;
      }
      setIsPlaying(false);
      setIsEnhancedPlaying(false);
      setIsThreeSpeedPlaying(false);
      setThreeSpeedStage(0);
      setReadingWordIndex(null);
    };
    window.addEventListener('fse-speech-interrupted', handleSpeechInterrupted);
    return () => {
      window.removeEventListener('fse-speech-interrupted', handleSpeechInterrupted);
    };
  }, []);

  useEffect(() => {
    cancelActiveDrills();
    cancelSpeech();
    setActiveSentenceIndex(0);
    setSelectedAnswers({});
    setUserTranscript(null);
    setSpeechMatch(null);
    setIsMoreActionsOpen(false);
    setIsAudioMenuOpen(false);
    return () => {
      drillSessionRef.current += 1;
      if (drillTimerRef.current) {
        clearTimeout(drillTimerRef.current);
        drillTimerRef.current = null;
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
        errorTimerRef.current = null;
      }
      cancelSpeech();
    };
  }, [lesson.id]);

  // Escape & outside-click handling for internal popovers & note modal
  useEffect(() => {
    if (!isNoteModalOpen && !isLevelPickerOpen && !isMoreActionsOpen && !isAudioMenuOpen) return;
    const handleOverlayKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isNoteModalOpen) {
          setIsNoteModalOpen(false);
        } else if (isAudioMenuOpen) {
          setIsAudioMenuOpen(false);
        } else if (isMoreActionsOpen) {
          setIsMoreActionsOpen(false);
        } else if (isLevelPickerOpen) {
          setIsLevelPickerOpen(false);
        }
      }
    };
    const handleOutsideClick = (e: MouseEvent) => {
      if (isMoreActionsOpen && moreActionsRef.current && !moreActionsRef.current.contains(e.target as Node)) {
        setIsMoreActionsOpen(false);
      }
      if (isAudioMenuOpen && audioMenuRef.current && !audioMenuRef.current.contains(e.target as Node)) {
        setIsAudioMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleOverlayKey);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('keydown', handleOverlayKey);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isNoteModalOpen, isLevelPickerOpen, isMoreActionsOpen, isAudioMenuOpen]);

  useEffect(() => {
    setCurrentSpeed(speechSpeed);
  }, [speechSpeed]);

  // 預測性音訊緩存：根據 currentSpeed (speechSpeed) 提前預取當前句型、下一個句型與前後相鄰關卡的音訊數據，消除切換關卡時的載入空白
  useEffect(() => {
    const total = allLessons.length;
    const curIdx = typeof currentIndex === 'number' && currentIndex >= 0 ? currentIndex : 0;
    const nextLesson = total > 1 ? allLessons[(curIdx + 1) % total] : undefined;
    const prevLesson = total > 1 ? allLessons[(curIdx - 1 + total) % total] : undefined;

    const nextLessonSentences = nextLesson ? getLessonAllSentences(nextLesson) : [];
    const prevLessonSentences = prevLesson ? getLessonAllSentences(prevLesson) : [];

    predictAndCacheNextSentences({
      currentSentences: allSentences,
      activeSentenceIndex,
      nextLessonSentences,
      prevLessonSentences,
      speechSpeed: currentSpeed,
      includeBilingual: getPreferredAccentMode() === 'tw_mandarin_bilingual'
    });
  }, [lesson.id, activeSentenceIndex, currentSpeed, allLessons, currentIndex]);

  // Mark card as visited on load or interaction
  useEffect(() => {
    if (onMarkVisited && lesson.id && !isVisited) {
      onMarkVisited(lesson.id);
    }
  }, [lesson.id, isVisited]);

  const handleSentenceProgress = (payload: SpeechProgressPayload, sessionEpoch: number) => {
    if (drillSessionRef.current !== sessionEpoch) return;
    setReadingWordIndex(payload.wordIndex >= 0 ? payload.wordIndex : null);
  };

  // Uses Cloud HD + Native Fallback Speech Engine (Click to Play / Rapid-click restarts cleanly)
  const handleListenSpeech = (customSpeed?: number, targetText?: string, forceRestart: boolean = false) => {
    const now = Date.now();
    const isRapidBurst = now - lastSpeechClickTimeRef.current < 320;
    lastSpeechClickTimeRef.current = now;

    if (!forceRestart && !isRapidBurst && (isPlaying || isThreeSpeedPlaying)) {
      cancelActiveDrills();
      cancelSpeech();
      return;
    }

    isStartingSpeechRef.current = true;
    try {
      cancelActiveDrills();
      cancelSpeech();
      if (!isRapidBurst) {
        triggerHapticClick();
      }
      const mySession = ++drillSessionRef.current;
      setIsPlaying(true);
      setIsEnhancedPlaying(false);
      if (onMarkVisited && lesson.id) onMarkVisited(lesson.id);
      const effectiveSpeed = customSpeed || currentSpeed;

      // 若使用者於語音中心開啟「🇹🇼 台英雙語對照教學」，點擊主發音鈕自動執行中英雙語導讀
      if (!targetText && getPreferredAccentMode() === 'tw_mandarin_bilingual') {
        speakBilingualLesson(
          currentSentence.english,
          currentSentence.chinese,
          effectiveSpeed,
          () => {
            if (drillSessionRef.current === mySession) {
              setIsPlaying(false);
              setIsEnhancedPlaying(false);
              setReadingWordIndex(null);
            }
          },
          (payload) => handleSentenceProgress(payload, mySession)
        );
        return;
      }

      speakEnglish(
        targetText || currentSentence.english,
        effectiveSpeed,
        () => {
          if (drillSessionRef.current === mySession) {
            setIsPlaying(false);
            setIsEnhancedPlaying(false);
            setReadingWordIndex(null);
            triggerHapticPhraseComplete();
          }
        },
        undefined,
        100,
        false,
        (payload) => handleSentenceProgress(payload, mySession)
      );
    } finally {
      isStartingSpeechRef.current = false;
    }
  };

  // ⚡ 強化發音：以 0.78x 慢速重音音節清晰咬字朗讀 (Click again to stop, rapid-click restarts cleanly)
  const handleListenEnhancedPronunciation = () => {
    const now = Date.now();
    const isRapidBurst = now - lastSpeechClickTimeRef.current < 320;
    lastSpeechClickTimeRef.current = now;

    if (!isRapidBurst && isPlaying && isEnhancedPlaying) {
      cancelActiveDrills();
      cancelSpeech();
      return;
    }

    isStartingSpeechRef.current = true;
    try {
      cancelActiveDrills();
      cancelSpeech();
      if (!isRapidBurst) {
        triggerHapticClick();
      }
      const mySession = ++drillSessionRef.current;
      setIsPlaying(true);
      setIsEnhancedPlaying(true);
      if (onMarkVisited && lesson.id) onMarkVisited(lesson.id);
      speakEnhancedPronunciation(
        currentSentence.english,
        0.78,
        () => {
          if (drillSessionRef.current === mySession) {
            setIsPlaying(false);
            setIsEnhancedPlaying(false);
            setReadingWordIndex(null);
            triggerHapticPhraseComplete();
          }
        },
        1.05,
        (payload) => handleSentenceProgress(payload, mySession)
      );
    } finally {
      isStartingSpeechRef.current = false;
    }
  };

  // 雙語對照朗讀（中文情境釋義 + 晶圓廠英文句子）
  const handleListenBilingual = () => {
    const now = Date.now();
    const isRapidBurst = now - lastSpeechClickTimeRef.current < 320;
    lastSpeechClickTimeRef.current = now;

    if (!isRapidBurst && (isPlaying || isThreeSpeedPlaying)) {
      cancelActiveDrills();
      cancelSpeech();
      return;
    }

    isStartingSpeechRef.current = true;
    try {
      cancelActiveDrills();
      cancelSpeech();
      if (!isRapidBurst) {
        triggerHapticClick();
      }
      const mySession = ++drillSessionRef.current;
      setIsPlaying(true);
      setIsEnhancedPlaying(false);
      if (onMarkVisited && lesson.id) onMarkVisited(lesson.id);
      speakBilingualLesson(
        currentSentence.english,
        currentSentence.chinese,
        currentSpeed,
        () => {
          if (drillSessionRef.current === mySession) {
            setIsPlaying(false);
            setIsEnhancedPlaying(false);
            setReadingWordIndex(null);
          }
        },
        (payload) => handleSentenceProgress(payload, mySession)
      );
    } finally {
      isStartingSpeechRef.current = false;
    }
  };

  // 🔁 零基礎三速漸進帶讀特訓：第1遍 0.7x 慢速聽音 ➔ 第2遍 0.85x 跟讀記憶 ➔ 第3遍 1.0x 現場實戰 (透過單一 Session Epoch 原子化排程，零計時器衝突)
  const handleListenThreeSpeedDrill = () => {
    const now = Date.now();
    const isRapidBurst = now - lastSpeechClickTimeRef.current < 320;
    lastSpeechClickTimeRef.current = now;

    if (!isRapidBurst && (isThreeSpeedPlaying || isPlaying)) {
      cancelActiveDrills();
      cancelSpeech();
      return;
    }

    isStartingSpeechRef.current = true;
    try {
      cancelActiveDrills();
      cancelSpeech();
      if (!isRapidBurst) {
        triggerHapticClick();
      }
      const mySession = ++drillSessionRef.current;
      setIsThreeSpeedPlaying(true);
      setIsPlaying(true);
      setThreeSpeedStage(1);
      if (onMarkVisited && lesson.id) onMarkVisited(lesson.id);

      const target = currentSentence.english;
      globalAudioScheduler.scheduleSequence(
        [
          {
            text: target,
            lang: 'en-US',
            rate: 0.7,
            bufferAfterMs: 320,
            onStepStart: () => {
              if (drillSessionRef.current === mySession) setThreeSpeedStage(1);
            },
            onStepProgress: (payload) => handleSentenceProgress(payload, mySession)
          },
          {
            text: target,
            lang: 'en-US',
            rate: 0.85,
            bufferAfterMs: 320,
            onStepStart: () => {
              if (drillSessionRef.current === mySession) setThreeSpeedStage(2);
            },
            onStepProgress: (payload) => handleSentenceProgress(payload, mySession)
          },
          {
            text: target,
            lang: 'en-US',
            rate: 1.0,
            bufferAfterMs: 180,
            onStepStart: () => {
              if (drillSessionRef.current === mySession) setThreeSpeedStage(3);
            },
            onStepProgress: (payload) => handleSentenceProgress(payload, mySession)
          }
        ],
        {
          interrupt: false,
          isCancelled: () => drillSessionRef.current !== mySession,
          onSequenceEnd: () => {
            if (drillSessionRef.current === mySession) {
              setIsThreeSpeedPlaying(false);
              setIsPlaying(false);
              setThreeSpeedStage(0);
              setReadingWordIndex(null);
            }
          }
        }
      );
    } finally {
      isStartingSpeechRef.current = false;
    }
  };

  const [speechScore, setSpeechScore] = useState<number | null>(null);

  const calculateSpeechAccuracy = (target: string, transcript: string): number => {
    const cleanTarget = target.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    const cleanUser = transcript.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    if (cleanTarget.length === 0 || cleanUser.length === 0) return 0;
    
    let matchedCount = 0;
    cleanTarget.forEach((word) => {
      if (cleanUser.some((u) => u === word || (word.length >= 4 && u.includes(word)) || (u.length >= 4 && word.includes(u)))) {
        matchedCount++;
      }
    });
    return Math.min(100, Math.round((matchedCount / cleanTarget.length) * 100));
  };

  const handleStartMicTest = () => {
    setUserTranscript(null);
    setSpeechMatch(null);
    setSpeechScore(null);
    setIsListening(true);
    unlockAudioContext();

    listenSpeech(
      (transcript) => {
        setIsListening(false);
        setUserTranscript(transcript);

        const score = calculateSpeechAccuracy(currentSentence.english, transcript);
        setSpeechScore(score);

        if (score >= 60) {
          setSpeechMatch(true);
          playSuccessChime();
          triggerHapticPhraseComplete();
        } else {
          setSpeechMatch(false);
          playClickSound();
          triggerHapticWarning();
        }
      },
      (err) => {
        setIsListening(false);
        showCopyToast("語音錄音提示：" + err);
      }
    );
  };

  const handleCopy = async () => {
    playClickSound();
    const mandarinPhoneticStr = currentSentence.mandarinPhonetic || getMandarinPhoneticFromSentence(currentSentence.english, currentSentence.phonetic);
    const kkStr = getSentenceKKPhonetic(currentSentence.english);
    const textToCopy = `${lesson.scenario}\n句型：${currentSentence.english}\n中文：${currentSentence.chinese}\nKK音標：${kkStr}\n台味諧音：${currentSentence.phonetic}\n中文諧音：${mandarinPhoneticStr}\n記憶技巧：${lesson.memory_trick}`;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      showCopyToast(lesson.scenario);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      showCopyToast('複製失敗，請手動選取文字複製');
    }
  };

  const [activeDetailTab, setActiveDetailTab] = useState<'svo' | 'builder' | 'quiz' | 'fusion'>('svo');
  const quizStorageKey = `fse_quiz_answers_c${cycleNumber}_${lesson.id}`;

  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>(() => {
    try {
      const saved = localStorage.getItem(quizStorageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const practiceQuestions = getLessonPracticeQuestions(lesson, cycleNumber);

  // Cleanroom Glove-Friendly Horizontal Touch Swipe Gestures (無塵室手套友善：左右滑動切換上一關/下一關)
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const isHorizontalSwipingRef = useRef<boolean>(false);
  const hasTriggeredThresholdVibrateRef = useRef<boolean>(false);
  const swipeFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [swipeOffsetX, setSwipeOffsetX] = useState<number>(0);
  const [swipeActionReady, setSwipeActionReady] = useState<'prev' | 'next' | null>(null);
  const [lastSwipeFlash, setLastSwipeFlash] = useState<'prev' | 'next' | null>(null);

  useEffect(() => {
    return () => {
      if (swipeFlashTimerRef.current) {
        clearTimeout(swipeFlashTimerRef.current);
      }
    };
  }, []);

  const triggerHapticPulse = (ms: number = 12) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {}
  };

  const triggerSwipeFlash = (dir: 'prev' | 'next') => {
    setLastSwipeFlash(dir);
    if (swipeFlashTimerRef.current) clearTimeout(swipeFlashTimerRef.current);
    swipeFlashTimerRef.current = setTimeout(() => {
      swipeFlashTimerRef.current = null;
      setLastSwipeFlash(null);
    }, 360);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;
      touchStartTimeRef.current = Date.now();
      isHorizontalSwipingRef.current = false;
      hasTriggeredThresholdVibrateRef.current = false;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null || e.touches.length !== 1) return;
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const deltaX = currentX - touchStartXRef.current;
    const deltaY = currentY - touchStartYRef.current;

    if (!isHorizontalSwipingRef.current) {
      // Lock into horizontal gesture when horizontal drag clearly dominates vertical scroll
      if (Math.abs(deltaX) > 14 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        isHorizontalSwipingRef.current = true;
      } else if (Math.abs(deltaY) > 22) {
        // User is scrolling vertically; abort horizontal tracking
        touchStartXRef.current = null;
        touchStartYRef.current = null;
        setSwipeOffsetX(0);
        setSwipeActionReady(null);
        return;
      } else {
        return;
      }
    }

    // Smooth damped resistance so card & gesture pill follow the gloved thumb naturally
    const dampedOffset = Math.max(-88, Math.min(88, Math.round(deltaX * 0.48)));
    setSwipeOffsetX(dampedOffset);

    const readyDir: 'prev' | 'next' | null =
      deltaX <= -46 && onNextLesson
        ? 'next'
        : deltaX >= 46 && onPrevLesson
        ? 'prev'
        : null;

    if (readyDir && !hasTriggeredThresholdVibrateRef.current) {
      hasTriggeredThresholdVibrateRef.current = true;
      triggerHapticPulse(10);
      // 當手勢滑動達臨界點時，立即以最高優先權預熱目標關卡首句音訊，確保放開手指瞬間 0ms 就緒
      if (allLessons.length > 1 && typeof currentIndex === 'number') {
        const targetIdx =
          readyDir === 'next'
            ? (currentIndex + 1) % allLessons.length
            : (currentIndex - 1 + allLessons.length) % allLessons.length;
        const targetLesson = allLessons[targetIdx];
        if (targetLesson) {
          const targetSentences = getLessonAllSentences(targetLesson);
          if (targetSentences[0]?.english) {
            schedulePredictiveAudioCache(
              [
                {
                  text: targetSentences[0].english,
                  lang: 'en-US',
                  speechSpeed: currentSpeed,
                  priority: 'immediate'
                }
              ],
              currentSpeed
            ).catch(() => {});
          }
        }
      }
    } else if (!readyDir && hasTriggeredThresholdVibrateRef.current) {
      hasTriggeredThresholdVibrateRef.current = false;
    }

    setSwipeActionReady(readyDir);
  };

  const resetSwipeState = () => {
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    isHorizontalSwipingRef.current = false;
    hasTriggeredThresholdVibrateRef.current = false;
    setSwipeOffsetX(0);
    setSwipeActionReady(null);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) {
      resetSwipeState();
      return;
    }
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const deltaX = touchEndX - touchStartXRef.current;
    const deltaY = touchEndY - touchStartYRef.current;
    const elapsedMs = Math.max(1, Date.now() - touchStartTimeRef.current);

    resetSwipeState();

    // Support both deliberate gloved drag (>= 46px) and quick gloved thumb flick (>= 30px within 250ms)
    const isValidDrag = Math.abs(deltaX) >= 46 && Math.abs(deltaY) < 68;
    const isValidQuickFlick = Math.abs(deltaX) >= 30 && elapsedMs <= 250 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4;

    if (isValidDrag || isValidQuickFlick) {
      if (deltaX < 0 && onNextLesson) {
        // 向左滑動 -> 下一關
        triggerHapticPulse(16);
        playClickSound();
        triggerSwipeFlash('next');
        onNextLesson();
      } else if (deltaX > 0 && onPrevLesson) {
        // 向右滑動 -> 上一關
        triggerHapticPulse(16);
        playClickSound();
        triggerSwipeFlash('prev');
        onPrevLesson();
      }
    }
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(quizStorageKey);
      setSelectedAnswers(saved ? JSON.parse(saved) : {});
    } catch {
      setSelectedAnswers({});
    }
  }, [lesson.id, quizStorageKey]);

  const handleResetCurrentQuiz = () => {
    playClickSound();
    setSelectedAnswers({});
    try {
      localStorage.removeItem(quizStorageKey);
    } catch {}
    if (onRefreshQuestions) {
      onRefreshQuestions();
    }
  };

  // Keyboard navigation for ultra-fast learning (scoped only to primary card when no modals are open)
  useEffect(() => {
    if (disableGlobalShortcuts || isNoteModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const activeElement = document.activeElement as HTMLElement | null;
      if (
        activeElement &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElement.tagName) ||
          activeElement.isContentEditable)
      ) {
        return;
      }
      if (e.key === ' ' || e.key === 'r' || e.key === 'R' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        handleListenSpeech();
      } else if (e.key === 's' || e.key === 'S') {
        setActiveDetailTab('svo');
        playClickSound();
      } else if (e.key === 'q' || e.key === 'Q') {
        setActiveDetailTab('quiz');
        playClickSound();
      } else if (e.key === 'n' || e.key === 'N') {
        if (onNextLesson) {
          e.preventDefault();
          playClickSound();
          onNextLesson();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disableGlobalShortcuts, isNoteModalOpen, currentSentence, currentSpeed, onNextLesson]);

  const handleSelectAnswer = (qIdx: number, optIdx: number) => {
    setSelectedAnswers((prev) => {
      const next = { ...prev, [qIdx]: optIdx };
      try {
        localStorage.setItem(quizStorageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
    const q = practiceQuestions[qIdx];
    if (q && optIdx === q.correctIndex) {
      playSuccessChime();
      triggerHapticPhraseComplete();
    } else {
      playClickSound();
      triggerHapticWarning();
    }
  };

  // Strip embedded duplicate emojis and Chinese annotations from component strings for clean display and speech
  const cleanComponentText = (text: string | undefined) => {
    if (!text) return '';
    return text
      .replace(/\s*[\(（\[【\{][^\)）\]\}]*[\)）\]\}]/g, '')
      .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
      .replace(/[\u4e00-\u9fa5]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Zero-Basis Component Details Helper: extracts English, Chinese meaning, KK, Zhuyin, and Homophone
  const getComponentDetails = (rawText: string | undefined, fallbackMeaning: string) => {
    const english = cleanComponentText(rawText);
    if (!english) {
      return { english: '', chinese: fallbackMeaning, kk: '', zhuyin: '', homophone: '' };
    }
    // Extract Chinese text from parentheses or raw string if present
    let extractedChinese = '';
    if (rawText) {
      const parenMatches = rawText.match(/[\(（]([^\)）]+)[\)）]/g);
      if (parenMatches && parenMatches.length > 0) {
        extractedChinese = parenMatches
          .map((m) =>
            m
              .replace(/[\(（\)）]/g, '')
              .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
              .replace(/[a-zA-Z]+\.?/g, '')
              .trim()
          )
          .filter(Boolean)
          .join(' / ');
      }
      if (!extractedChinese) {
        const cjkMatch = rawText.match(/[\u4e00-\u9fa5]+/g);
        if (cjkMatch) extractedChinese = cjkMatch.join(' ');
      }
    }
    // If no embedded Chinese or it's just generic "橋樑", look up each English word in wordDictionary
    if (!extractedChinese || extractedChinese === '橋樑') {
      const words = english.split(/\s+/).filter(Boolean);
      const lookedUp = words
        .map((w) =>
          lookupWordDefinition(w)
            ?.translation?.replace(/\s*[\(（][^\)）]*[\)）]/g, '')
            .split('/')[0]
            ?.trim()
        )
        .filter(Boolean);
      if (lookedUp.length > 0) {
        extractedChinese = lookedUp.join(' + ');
      }
    }
    const kk = getWordKKPhonetic(english);
    const homophone = getMandarinPhoneticFromSentence(english)
      .replace(/^【\s*|\s*】$/g, '')
      .trim();
    const zhuyin = convertPhoneticToZhuyin(homophone)
      .replace(/^【\s*|\s*】$/g, '')
      .trim();
    return {
      english,
      chinese: extractedChinese || fallbackMeaning,
      kk,
      zhuyin,
      homophone
    };
  };

  const subjectDetails = getComponentDetails(activeComponents.subject, '維修工程師 / 主體');
  const actionDetails = getComponentDetails(activeComponents.action, '處理 / 執行動作');
  const bridgeDetails = getComponentDetails(activeComponents.bridge || 'the', '指定那台 / 連接橋樑');
  const objectDetails = getComponentDetails(activeComponents.object, '機台 / 被處理對象');

  // 檢查「主角」是否真的出現在目前這句英文裡（避免 Check the jump sensor. 祈使句跑出不存在的 We 卡片造成混淆）
  const hasExplicitSubject = (() => {
    const subj = (subjectDetails.english || '').trim();
    if (!subj) return false;
    const normSentence = cleanEnglishText(currentSentence.english || '').toLowerCase();
    const firstSubjWord = subj.toLowerCase().split(/\s+/)[0];
    if (!firstSubjWord) return false;
    const escaped = firstSubjWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(normSentence);
  })();

  const renderBracketedPhonetic = (prefix: string, raw: string) => {
    const parts = (raw || '').split(/\s+/).filter(Boolean);
    if (parts.length === 0) return null;
    return parts.map((part, idx) => {
      const text =
        parts.length === 1
          ? `${prefix}【${part}】`
          : idx === 0
          ? `${prefix}【${part}`
          : idx === parts.length - 1
          ? `${part}】`
          : part;
      return (
        <span key={idx} className="inline-block whitespace-nowrap">
          {text}
        </span>
      );
    });
  };

  // SVO 積木盲測組裝挑戰狀態
  const [builderSelectedOrder, setBuilderSelectedOrder] = useState<string[]>([]);
  const [builderErrorTile, setBuilderErrorTile] = useState<string | null>(null);

  useEffect(() => {
    setBuilderSelectedOrder([]);
    setBuilderErrorTile(null);
    setLockedSvo(null);
    setHighlightSvo(null);
    setIsSvoAssembled(false);
    setEchoStage('idle');
  }, [lesson.id, activeSentenceIndex]);

  type SvoTileItem = {
    id: 's' | 'v' | 'b' | 'o';
    text: string;
    chinese: string;
    zhuyin: string;
    homophone: string;
    label: string;
    role: string;
    color: string;
  };
  const rawSvoTiles: SvoTileItem[] = [
    ...(hasExplicitSubject
      ? [
          {
            id: 's' as const,
            text: subjectDetails.english,
            chinese: subjectDetails.chinese,
            zhuyin: subjectDetails.zhuyin,
            homophone: subjectDetails.homophone,
            label: '👤 主角',
            role: '誰在做動作',
            color: 'border-blue-500 bg-blue-950/90 text-blue-200'
          }
        ]
      : []),
    {
      id: 'v',
      text: actionDetails.english,
      chinese: actionDetails.chinese,
      zhuyin: actionDetails.zhuyin,
      homophone: actionDetails.homophone,
      label: '🏃 動作',
      role: '做什麼維修動作',
      color: 'border-rose-500 bg-rose-950/90 text-rose-200'
    },
    {
      id: 'b',
      text: bridgeDetails.english,
      chinese: bridgeDetails.chinese,
      zhuyin: bridgeDetails.zhuyin,
      homophone: bridgeDetails.homophone,
      label: '🌉 橋樑',
      role: '連接詞 / 指定那台',
      color: 'border-amber-500 bg-amber-950/90 text-amber-200'
    },
    {
      id: 'o',
      text: objectDetails.english,
      chinese: objectDetails.chinese,
      zhuyin: objectDetails.zhuyin,
      homophone: objectDetails.homophone,
      label: '📦 東西',
      role: '被處理的機台零件',
      color: 'border-emerald-500 bg-emerald-950/90 text-emerald-200'
    }
  ];
  const targetSvoTiles: SvoTileItem[] = rawSvoTiles.filter((t): t is SvoTileItem => t.text.trim().length > 0);

  const shuffledAvailableTiles = React.useMemo(() => {
    const arr = [...targetSvoTiles];
    return arr.sort((a, b) => {
      const hA = (a.id.charCodeAt(0) * 19 + lesson.id.length * 7) % 31;
      const hB = (b.id.charCodeAt(0) * 19 + lesson.id.length * 7) % 31;
      return hA - hB;
    });
  }, [lesson.id, activeSentenceIndex, activeComponents]);

  const handleTileClick = (tileId: string) => {
    const clickedTile = targetSvoTiles.find((t) => t.id === tileId);
    if (clickedTile) {
      speakEnglish(clickedTile.text, 0.82);
    }
    if (builderSelectedOrder.includes(tileId)) return;
    const currentStep = builderSelectedOrder.length;
    const expected = targetSvoTiles[currentStep];

    if (expected && expected.id === tileId) {
      playSvoAssembleChime();
      const next = [...builderSelectedOrder, tileId];
      setBuilderSelectedOrder(next);
      if (next.length === targetSvoTiles.length) {
        playSuccessChime();
        triggerHapticPhraseComplete();
      }
    } else {
      playClickSound();
      triggerHapticWarning();
      setBuilderErrorTile(tileId);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      errorTimerRef.current = setTimeout(() => {
        errorTimerRef.current = null;
        setBuilderErrorTile(null);
      }, 600);
    }
  };

  const handleResetBuilder = () => {
    playClickSound();
    setBuilderSelectedOrder([]);
    setBuilderErrorTile(null);
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={resetSwipeState}
      style={
        swipeOffsetX !== 0
          ? {
              transform: `translate3d(${swipeOffsetX * 0.28}px, 0, 0)`,
              transition: 'none',
            }
          : {
              transform: 'translate3d(0, 0, 0)',
              transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }
      }
      className="bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl flex flex-col text-slate-100 relative overflow-hidden backdrop-blur-sm w-full shrink-strict litho-border-scan touch-pan-y"
    >
      {/* Mobile Cleanroom Glove Swipe Edge HUD Indicators (即時滑動邊緣視覺回饋) */}
      <AnimatePresence>
        {(swipeOffsetX > 10 || lastSwipeFlash === 'prev') && onPrevLesson && (
          <motion.div
            key="swipe-prev-hud"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.12 }}
            className={`pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 z-40 px-2.5 py-2 rounded-xl border backdrop-blur-md flex items-center gap-1.5 shadow-xl ${
              swipeActionReady === 'prev' || lastSwipeFlash === 'prev'
                ? 'bg-amber-400 text-slate-950 border-amber-300 font-black scale-105'
                : 'bg-slate-950/90 text-amber-300 border-amber-400/50 font-bold'
            }`}
          >
            <span className="text-xs font-mono">⟪</span>
            <span className="text-xs font-mono whitespace-nowrap">
              {swipeActionReady === 'prev' || lastSwipeFlash === 'prev' ? '放開回上一關' : '右滑上一關'}
            </span>
          </motion.div>
        )}

        {(swipeOffsetX < -10 || lastSwipeFlash === 'next') && onNextLesson && (
          <motion.div
            key="swipe-next-hud"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.12 }}
            className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 z-40 px-2.5 py-2 rounded-xl border backdrop-blur-md flex items-center gap-1.5 shadow-xl ${
              swipeActionReady === 'next' || lastSwipeFlash === 'next'
                ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black scale-105'
                : 'bg-slate-950/90 text-cyan-300 border-cyan-400/50 font-bold'
            }`}
          >
            <span className="text-xs font-mono whitespace-nowrap">
              {swipeActionReady === 'next' || lastSwipeFlash === 'next' ? '放開進下一關' : '左滑下一關'}
            </span>
            <span className="text-xs font-mono">⟫</span>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Header Section: Cleanroom Scenario Card Flush to Top Frame */}
      <div className="px-3 sm:px-4 py-2.5 bg-slate-950/95 border-b border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start sm:items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <span className="text-[11px] font-mono font-bold text-amber-400 shrink-0 tracking-wide mt-0.5 sm:mt-0">
            實戰情境 ·
          </span>
          <h3 className="text-xs sm:text-sm font-black text-slate-100 leading-snug break-words flex-1 min-w-0">
            {lesson.scenario
              .replace(/^🎬\s*情境：/, '')
              .replace(/^🎬\s*/, '')
              .replace(/\s*[\(（][^\)）]*[\)）]/g, '')}
          </h3>
          {isVisited && (
            <span className="text-[10px] font-mono font-bold text-emerald-400 flex items-center gap-0.5 shrink-0 mt-0.5 sm:mt-0">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>已讀</span>
            </span>
          )}
        </div>

        {/* Simplified Header Actions: Level Picker + Bookmark + More Menu */}
        <div ref={moreActionsRef} className="grid grid-cols-3 sm:flex items-center gap-1.5 w-full sm:w-auto shrink-0 relative">
          {typeof currentIndex === 'number' && typeof totalLessons === 'number' && (
            <button
              type="button"
              aria-expanded={isLevelPickerOpen}
              onClick={() => {
                playClickSound();
                setIsLevelPickerOpen((prev) => !prev);
              }}
              className={`min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg border text-xs font-mono font-bold tabular-nums transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                isLevelPickerOpen
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black'
                  : 'bg-slate-900 hover:bg-slate-800 text-cyan-300 border-cyan-500/40'
              }`}
              title="展開關卡快速跳轉"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>選關 {currentIndex + 1}/{totalLessons}</span>
              <span className="text-[11px]">{isLevelPickerOpen ? '▴' : '▾'}</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={isBookmarked}
            onClick={() => {
              playClickSound();
              onToggleBookmark(lesson);
              showBookmarkToast(!isBookmarked, lesson.scenario);
            }}
            className={`min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              isBookmarked
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/50'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border-slate-700'
            }`}
            title={isBookmarked ? '取消收藏' : '加入收藏'}
          >
            <Bookmark className={`w-3.5 h-3.5 shrink-0 ${isBookmarked ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span>{isBookmarked ? '已藏' : '收藏'}</span>
          </button>

          <button
            type="button"
            aria-expanded={isMoreActionsOpen}
            onClick={() => {
              playClickSound();
              setIsMoreActionsOpen((prev) => !prev);
            }}
            className={`min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              isMoreActionsOpen
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border-slate-700'
            }`}
            title="更多操作（雙語朗讀、筆記、複製）"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>更多</span>
          </button>

          <AnimatePresence>
            {isMoreActionsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.96 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="absolute right-0 top-10 z-40 w-44 bg-slate-950/98 backdrop-blur-xl border border-slate-700 rounded-xl shadow-2xl p-1.5 space-y-1 origin-top-right"
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreActionsOpen(false);
                    handleListenBilingual();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-slate-800 text-cyan-300 text-xs font-bold flex items-center gap-2 cursor-pointer text-left"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>雙語朗讀（中+英）</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreActionsOpen(false);
                    playClickSound();
                    setTempNoteText(currentLessonNote);
                    setIsNoteModalOpen(true);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-slate-800 text-amber-300 text-xs font-bold flex items-center gap-2 cursor-pointer text-left"
                >
                  <StickyNote className="w-3.5 h-3.5" />
                  <span>{currentLessonNote ? '編輯交接筆記' : '新增交接筆記'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreActionsOpen(false);
                    handleCopy();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-slate-800 text-slate-200 text-xs font-bold flex items-center gap-2 cursor-pointer text-left"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '已複製內容' : '複製句型筆記'}</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Main 2-Column Integrated Balanced Grid */}
      <div className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-stretch">
        
        {/* Left Column: Active Sentence Hero Display & Speech Player */}
        <div className="md:col-span-6 flex flex-col gap-2 min-w-0 h-full">
          <div className="bg-slate-950/90 rounded-xl border border-slate-800 flex flex-col relative min-w-0 flex-1 justify-between overflow-hidden">
            <div className="p-3 sm:p-3.5 flex flex-col gap-2.5 flex-1 min-h-0">
            {/* Sentence Switcher & Tag Badges (Twin geometry with Right column tablist) */}
            <div className="w-full pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center justify-between bg-slate-900/75 p-0.5 rounded-lg border border-slate-800/90 gap-1 w-full">
                {allSentences.map((s, idx) => {
                  const isCurSentence = activeSentenceIndex === idx;
                  const pillGradient =
                    idx === 0
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-400 ring-amber-300 shadow-amber-500/20'
                      : idx === 1
                      ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-cyan-400 ring-cyan-300 shadow-cyan-500/20'
                      : 'bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-400 ring-emerald-300 shadow-emerald-500/20';
                  return (
                    <button
                      key={s.id || idx}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setActiveSentenceIndex(idx);
                        setReadingWordIndex(null);
                        setUserTranscript(null);
                        setSpeechScore(null);
                      }}
                      className={`relative flex-1 py-1.5 px-2 rounded-md text-xs font-black transition-all cursor-pointer text-center overflow-hidden whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        isCurSentence
                          ? 'text-slate-950 font-extrabold shadow-md'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      {isCurSentence && (
                        <motion.div
                          layoutId="activeSentencePatternPill"
                          className={`absolute inset-0 rounded-md ring-1 shadow-md z-0 ${pillGradient}`}
                          transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        />
                      )}
                      <span className="relative z-10">{s.tag.replace(/\s*\([^)]*\)/g, '')}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active English Sentence Display with Smooth Kinetic Switch Transition */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`${lesson.id}-${activeSentenceIndex}-${isMaskingEnglish ? 'mask' : 'show'}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="w-full"
              >
                {isMaskingEnglish ? (
                  <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-br from-indigo-950/70 via-slate-900/95 to-slate-950 border border-dashed border-cyan-400/55 flex flex-col items-center justify-center text-center gap-2.5 min-h-[112px]">
                    <div className="text-[11px] font-mono font-bold text-cyan-300 tracking-wide">
                      主動回想測驗 · 看下方中文，試著開口說出英文
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setRecallMode('off');
                        handleListenSpeech();
                      }}
                      className="min-h-[38px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 shadow-md shadow-cyan-500/20"
                    >
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span>揭曉英文並發音對答案</span>
                    </button>
                  </div>
                ) : (
                  <InteractiveSentenceViewer
                    sentence={currentSentence.english}
                    chinese={currentSentence.chinese}
                    phonetic={currentSentence.phonetic}
                    mandarinPhonetic={currentSentence.mandarinPhonetic || getMandarinPhoneticFromSentence(currentSentence.english, currentSentence.phonetic)}
                    components={activeComponents}
                    highlightSvo={highlightSvo || lockedSvo}
                    onSelectSvoRole={(role) => setHighlightSvo(role)}
                    activeReadingWordIndex={readingWordIndex}
                    speechSpeed={currentSpeed}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {/* Unified Trilingual Pronunciation & Translation Panel - 雙向主動回想（遮中文／遮英文） */}
            <div className="w-full bg-slate-900/75 border border-slate-800/90 rounded-xl overflow-hidden divide-y divide-slate-800/70">
              {/* Chinese Meaning Row + 3-Way Active Recall Toggle */}
              <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={isMaskingHelper ? '揭曉中文與諧音提示' : '點擊朗讀中文句意'}
                  onClick={() => {
                    if (isMaskingHelper) {
                      playClickSound();
                      setRecallMode('off');
                    } else {
                      playClickSound();
                      speakChinese(currentSentence.chinese, 1.0);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      playClickSound();
                      if (isMaskingHelper) {
                        setRecallMode('off');
                      } else {
                        speakChinese(currentSentence.chinese, 1.0);
                      }
                    }
                  }}
                  className="flex items-center gap-2 text-slate-100 font-extrabold text-xs sm:text-sm leading-snug min-w-0 flex-1 rounded cursor-pointer hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  title={isMaskingHelper ? '點擊揭曉中文與諧音' : '點擊聆聽中文句意朗讀'}
                >
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px] font-mono font-black shrink-0 border border-amber-400/35 leading-none flex items-center gap-1">
                    <Volume2 className="w-2.5 h-2.5 text-amber-300" />
                    <span>中文</span>
                  </span>
                  {isMaskingHelper ? (
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-dashed border-amber-400/40 text-amber-300/90 text-xs font-mono">
                      已遮蔽（點擊揭曉）
                    </span>
                  ) : (
                    <span className="break-words font-sans text-amber-300 font-bold">{currentSentence.chinese}</span>
                  )}
                </div>

                <button
                  type="button"
                  aria-pressed={recallMode !== 'off'}
                  onClick={() => {
                    playClickSound();
                    setRecallMode((prev) =>
                      prev === 'off' ? 'mask-en' : prev === 'mask-en' ? 'mask-zh' : 'off'
                    );
                  }}
                  className={`min-h-[28px] px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold cursor-pointer transition-colors shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    recallMode === 'mask-en'
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black'
                      : recallMode === 'mask-zh'
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                      : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                  title="點擊切換雙向主動回想：遮英文（看中文說英文）➔ 遮中文（聽英文想中文）➔ 全部顯示"
                >
                  {recallMode === 'mask-en' ? '回想中' : recallMode === 'mask-zh' ? '遮中文' : '回想自測'}
                </button>
              </div>

              {/* Phonetic Pronunciation Rows - 遮中文或遮英文主動回想時同步隱藏音標，避免洩漏讀音 */}
              {recallMode === 'off' && (() => {
                const cleanKK = getSentenceKKPhonetic(currentSentence.english);
                const kkGroups = cleanKK.split(/\s*[｜|]\s*/).filter(Boolean);
                const cleanHomophone = getMandarinPhoneticFromSentence(currentSentence.english)
                  .replace(/^【\s*|\s*】$/g, '')
                  .trim();
                const cleanZhuyin = convertPhoneticToZhuyin(cleanHomophone || currentSentence.phonetic || '')
                  .replace(/^【\s*|\s*】$/g, '')
                  .trim();
                const zhuyinGroups = cleanZhuyin.split(/\s*[｜|]\s*/).filter(Boolean);
                const homophoneGroups = cleanHomophone.split(/\s*[｜|]\s*/).filter(Boolean);
                return (
                  <div className="divide-y divide-slate-800/60 text-xs">
                    {/* KK音標 - 點擊觸發 0.78x 強化重音清晰發音 */}
                    {kkGroups.length > 0 && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={handleListenEnhancedPronunciation}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleListenEnhancedPronunciation();
                          }
                        }}
                        title="點擊以 0.78x 強化咬字模式朗讀 KK 音標"
                        className="flex items-start sm:items-center gap-2 px-2.5 sm:px-3 py-2 bg-cyan-950/20 hover:bg-cyan-950/35 transition-colors cursor-pointer min-w-0"
                      >
                        <span className="w-11 sm:w-12 text-center py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[10px] font-bold shrink-0 border border-cyan-500/30 leading-none mt-0.5 sm:mt-0">
                          KK音標
                        </span>
                        <div className="text-cyan-200 font-mono font-bold tracking-wide text-xs sm:text-[13px] leading-snug flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0 flex-1 select-text">
                          {kkGroups.map((grp, gIdx) => (
                            <React.Fragment key={gIdx}>
                              <span className="inline-block break-words">
                                {grp}
                              </span>
                              {gIdx < kkGroups.length - 1 && (
                                <span className="text-cyan-500/60 font-normal">｜</span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 注音諧音 - 點擊觸發 0.7x 慢速清晰導讀 */}
                    {zhuyinGroups.length > 0 && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => handleListenSpeech(0.7, undefined, true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleListenSpeech(0.7, undefined, true);
                          }
                        }}
                        title="點擊對照注音以 0.7x 慢速清晰發音"
                        className="flex items-start sm:items-center gap-2 px-2.5 sm:px-3 py-2 bg-indigo-950/20 hover:bg-indigo-950/35 transition-colors cursor-pointer min-w-0"
                      >
                        <span className="w-11 sm:w-12 text-center py-0.5 rounded bg-indigo-500/15 text-indigo-200 text-[10px] font-bold shrink-0 border border-indigo-400/30 leading-none mt-0.5 sm:mt-0">
                          注音
                        </span>
                        <div className="text-yellow-300 font-mono font-bold tracking-wide text-xs sm:text-[13px] leading-snug flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0 flex-1 select-text">
                          {zhuyinGroups.map((grp, gIdx) => (
                            <React.Fragment key={gIdx}>
                              <span className="inline-block break-words">
                                {gIdx === 0 ? `【 ${grp}` : grp}
                                {gIdx === zhuyinGroups.length - 1 ? ' 】' : ''}
                              </span>
                              {gIdx < zhuyinGroups.length - 1 && (
                                <span className="text-indigo-400/60 font-normal">｜</span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 中文標音 - 點擊觸發 0.7x 慢速清晰導讀 */}
                    {homophoneGroups.length > 0 && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => handleListenSpeech(0.7, undefined, true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleListenSpeech(0.7, undefined, true);
                          }
                        }}
                        title="點擊對照台味諧音以 0.7x 慢速清晰發音"
                        className="flex items-start sm:items-center gap-2 px-2.5 sm:px-3 py-2 bg-emerald-950/20 hover:bg-emerald-950/35 transition-colors cursor-pointer min-w-0"
                      >
                        <span className="w-11 sm:w-12 text-center py-0.5 rounded bg-emerald-500/15 text-emerald-200 text-[10px] font-bold shrink-0 border border-emerald-400/30 leading-none mt-0.5 sm:mt-0">
                          諧音
                        </span>
                        <div className="text-emerald-300 font-mono font-bold text-xs sm:text-[13px] leading-snug flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0 flex-1 select-text">
                          {homophoneGroups.map((grp, gIdx) => (
                            <React.Fragment key={gIdx}>
                              <span className="inline-block break-words">
                                {gIdx === 0 ? `【 ${grp}` : grp}
                                {gIdx === homophoneGroups.length - 1 ? ' 】' : ''}
                              </span>
                              {gIdx < homophoneGroups.length - 1 && (
                                <span className="text-emerald-500/60 font-normal">｜</span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Memory Trick moved to Right Column SVO tab for balanced 2-column visual symmetry */}

            {/* Acoustic Audio Waveform Animation when playing */}
            {(isPlaying || (isQueuePlaying && (currentTask?.rawText === currentSentence.english || currentTask?.text === cleanEnglishText(currentSentence.english)))) && (
              <div className="flex items-end gap-1.5 h-3.5 my-0.5 animate-fade-in">
                {[45, 85, 65, 100, 55, 95, 75, 40, 90, 50, 100, 65].map((h, i) => (
                  <div
                    key={i}
                    className="w-1 bg-gradient-to-t from-cyan-400 to-amber-300 rounded-full acoustic-bar"
                    style={{
                      height: `${h}%`,
                      animationDelay: `${i * 0.06}s`,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Clean Speech Playback Progress Bar */}
            {isQueuePlaying && (
              <div className="w-full space-y-1 pt-1 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-[11px] font-mono px-0.5 flex-wrap gap-1">
                  <div className="flex items-center gap-1.5 font-bold min-w-0">
                    <span className="flex items-center gap-1 text-cyan-300">
                      <Volume2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>
                        {enginePhase === 'BUFFERING'
                          ? '載入語音中'
                          : (currentTask?.rawText === currentSentence.english || currentTask?.text === cleanEnglishText(currentSentence.english))
                          ? '正在朗讀本句'
                          : '連續朗讀中'}
                      </span>
                    </span>
                    {queueCurrentWord && queueWordIndex >= 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-mono font-black leading-none">
                        {queueCurrentWord} ({queueWordIndex + 1}/{Math.max(1, queueTotalWords)})
                      </span>
                    )}
                  </div>
                  
                  {/* Real-time Countdown and Queue remaining */}
                  <div className="flex items-center gap-1 tabular-nums shrink-0">
                    {remainingQueueCount > 0 && (
                      <span className="text-indigo-300 text-[11px] font-bold">
                        待播 {remainingQueueCount} 句 ·
                      </span>
                    )}
                    <span className="text-cyan-300 text-[11px] font-mono font-extrabold">
                      剩餘 {remainingSeconds.toFixed(1)}s
                    </span>
                    <span className="font-extrabold text-cyan-400">
                      · {queueProgress}%
                    </span>
                  </div>
                </div>

                {/* Progress Track & Glow */}
                <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800 relative shadow-inner">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-indigo-400 to-emerald-400 shadow-sm shadow-cyan-500/50 transition-all duration-100 ease-out"
                    style={{ width: `${Math.max(4, queueProgress)}%` }}
                  />
                </div>
              </div>
            )}

            </div>
            {/* Audio Action Bar - Clean Single-Row Controls (Tone & Speed neatly inside Popover) */}
            <div className="w-full mt-auto px-3 py-2.5 bg-slate-900/95 border-t border-slate-800/90">
              <div className="w-full flex items-center justify-between gap-2">
                {/* Left: Speed, Tone & Advanced Pronunciation Popover */}
                <div className="relative" ref={audioMenuRef}>
                  <button
                    type="button"
                    aria-expanded={isAudioMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      playClickSound();
                      setIsAudioMenuOpen((prev) => !prev);
                    }}
                    className={`min-h-[36px] px-3 rounded-lg border text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 tabular-nums ${
                      isAudioMenuOpen || isEnhancedPlaying || isThreeSpeedPlaying
                        ? 'bg-amber-400/15 text-amber-200 border-amber-400/60'
                        : 'bg-slate-950 hover:bg-slate-800 text-slate-200 border-slate-700/85 hover:border-amber-400/50'
                    }`}
                    title="展開語速、語氣與進階帶讀設定"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {isThreeSpeedPlaying
                        ? `三速 ${threeSpeedStage}/3`
                        : isEnhancedPlaying
                        ? '強化 0.78x'
                        : `語速 ${currentSpeed}x`}
                    </span>
                  </button>

                  <AnimatePresence>
                  {isAudioMenuOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute left-0 bottom-11 w-72 max-w-[calc(100vw-32px)] bg-slate-950/98 backdrop-blur-xl border border-slate-700/90 rounded-xl shadow-2xl shadow-black/80 p-2.5 z-40 space-y-2.5 origin-bottom-left"
                    >
                      <div className="space-y-1.5">
                        <div className="px-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                          播放語速
                        </div>
                        <div className="grid grid-cols-4 gap-1 bg-slate-900/90 p-1 rounded-lg border border-slate-800 tabular-nums">
                          {[0.7, 0.85, 1.0, 1.2].map((spd) => (
                            <button
                              key={spd}
                              role="menuitem"
                              type="button"
                              aria-pressed={currentSpeed === spd}
                              onClick={() => {
                                setCurrentSpeed(spd);
                                setIsAudioMenuOpen(false);
                                handleListenSpeech(spd, undefined, true);
                              }}
                              className={`h-8 flex items-center justify-center rounded-md text-[11px] font-mono font-bold cursor-pointer transition-colors whitespace-nowrap ${
                                currentSpeed === spd
                                  ? 'bg-amber-400 text-slate-950 font-black'
                                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
                              }`}
                            >
                              {spd}x
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1 pt-1 border-t border-slate-800/80">
                        <div className="px-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                          進階帶讀模式
                        </div>
                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setIsAudioMenuOpen(false);
                            handleListenEnhancedPronunciation();
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            isEnhancedPlaying
                              ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-black'
                              : 'bg-slate-900/85 hover:bg-slate-800 text-emerald-300 border-slate-800 hover:border-emerald-500/45'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5 shrink-0" />
                            <span>強化咬字 (0.78x)</span>
                          </span>
                          <kbd className="text-[10px] font-mono opacity-75">E</kbd>
                        </button>

                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setIsAudioMenuOpen(false);
                            handleListenThreeSpeedDrill();
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            isThreeSpeedPlaying
                              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                              : 'bg-slate-900/85 hover:bg-slate-800 text-amber-300 border-slate-800 hover:border-amber-500/45'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isThreeSpeedPlaying ? 'motion-safe:animate-spin' : ''}`} />
                            <span>三速漸進帶讀</span>
                          </span>
                          <span className="text-[10px] font-mono opacity-75">0.7→1.0x</span>
                        </button>
                      </div>

                      <div className="space-y-1 pt-1.5 border-t border-slate-800/80">
                        <div className="px-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                          語氣與音色
                        </div>
                        <VoiceToneSelector
                          variant="compact"
                          speechSpeed={currentSpeed}
                          previewText={currentSentence.english}
                          className="w-full justify-between"
                        />
                      </div>
                    </motion.div>
                  )}
                  </AnimatePresence>
                </div>

                {/* Right: Spacious Primary Follow-Read & Speak Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleStartMicTest}
                    disabled={isListening}
                    className={`min-h-[36px] px-3 sm:px-3.5 rounded-lg border text-xs font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 active:scale-95 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isListening
                        ? 'bg-rose-500 text-white border-rose-400 font-black'
                        : 'bg-slate-950 hover:bg-slate-800 text-cyan-300 border-cyan-500/45'
                    }`}
                    title="點擊開口跟讀，即時比對發音準確度 (快捷鍵 M)"
                  >
                    {isListening ? <MicOff className="w-3.5 h-3.5 shrink-0" /> : <Mic className="w-3.5 h-3.5 shrink-0" />}
                    <span>{isListening ? '聆聽中' : '跟讀'}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={isPlaying}
                    onClick={() => handleListenSpeech()}
                    className={`min-h-[36px] shrink-0 px-3.5 sm:px-4 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-[0.98] touch-manipulation whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isPlaying
                        ? 'bg-amber-400 text-slate-950 ring-1 ring-amber-300'
                        : 'bg-gradient-to-r from-cyan-400 to-teal-400 hover:brightness-110 text-slate-950'
                    }`}
                    title={isPlaying ? '點擊停止 (快捷鍵 Space)' : '點擊發音 (快捷鍵 Space)'}
                  >
                    {isPlaying ? (
                      <>
                        <Square className="w-3 h-3 fill-slate-950 text-slate-950 shrink-0" />
                        <span className="font-black tracking-wide text-xs">停止</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-slate-950 stroke-[2.2] shrink-0" />
                        <span className="tracking-wide font-black text-xs">發音</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* User Transcript & Word-by-Word Pronunciation Diagnostic Feedback */}
          {userTranscript && (
            <div className={`p-2.5 rounded-xl border text-xs font-medium space-y-1.5 animate-fade-in ${
              speechMatch
                ? 'bg-emerald-950/60 border-emerald-500/80 text-emerald-200'
                : 'bg-amber-950/60 border-amber-500/80 text-amber-200'
            }`}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-extrabold flex items-center gap-1.5">
                  {speechMatch ? '發音高度相符！' : '可點擊下方單字針對強化練習'}
                  {speechScore !== null && (
                    <span className="text-[11px] font-mono font-black tabular-nums">
                      · 準確率 {speechScore}%
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleListenEnhancedPronunciation}
                    className="px-2 py-0.5 rounded bg-black/40 text-[10px] font-bold border border-current hover:bg-black/60 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Zap className="w-3 h-3" />
                    <span>慢速強化</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleListenSpeech()}
                    className="px-2 py-0.5 rounded bg-black/40 text-[10px] font-bold border border-current hover:bg-black/60 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>聽標準音</span>
                  </button>
                </div>
              </div>

              <div className="text-[10px] space-y-1 bg-black/30 p-2 rounded font-mono">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-slate-400 mr-0.5">逐字診斷（點擊單獨聽發音）：</span>
                  {currentSentence.english.split(/\s+/).filter(Boolean).map((rawWord, wIdx) => {
                    const cleanTargetW = rawWord.toLowerCase().replace(/[^a-z0-9]/g, '');
                    const userWords = userTranscript.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
                    const isWordHit = cleanTargetW.length > 0 && userWords.some(
                      (u) => u === cleanTargetW || (cleanTargetW.length >= 4 && u.includes(cleanTargetW)) || (u.length >= 4 && cleanTargetW.includes(u))
                    );
                    return (
                      <button
                        key={wIdx}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          speakSingleEnglishWord(rawWord, 0.78);
                        }}
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold cursor-pointer transition-transform active:scale-95 ${
                          isWordHit
                            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                            : 'bg-rose-500/25 border-rose-400/60 text-rose-200 hover:bg-rose-500/35 underline decoration-rose-400'
                        }`}
                        title={isWordHit ? `發音正確：點擊重聽 ${rawWord}` : `建議加強：點擊慢速單獨聽 ${rawWord}`}
                      >
                        {rawWord}
                      </button>
                    );
                  })}
                </div>
                <div><span className="text-slate-400">您的跟讀：</span> <span className="text-amber-200">"{userTranscript}"</span></div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Integrated SVO Breakdown & Context (Symmetric Twin Shell) */}
        <div className="md:col-span-6 flex flex-col gap-2 min-w-0 h-full">
          <div className="bg-slate-950/90 rounded-xl border border-slate-800 flex flex-col relative min-w-0 flex-1 justify-between overflow-hidden">
            <div className="p-3 sm:p-3.5 flex flex-col gap-2.5 flex-1 min-h-0">
              {/* Segmented Detail Tabs Control (Clean 4-column grid, zero mobile clipping) */}
              <div className="w-full pb-2.5 border-b border-slate-800/80">
                <div role="tablist" aria-label="句型學習模式" className="grid grid-cols-4 bg-slate-900/75 p-0.5 rounded-lg border border-slate-800/90 gap-1 w-full max-w-full">
                  {[
                    { id: 'svo', label: '1. 拆解', icon: LayoutGrid, done: false },
                    { id: 'builder', label: '2. 盲測', icon: Layers, done: builderSelectedOrder.length === targetSvoTiles.length && targetSvoTiles.length > 0 },
                    { id: 'quiz', label: '3. 測驗', icon: HelpCircle, done: Object.keys(selectedAnswers).length === 2 },
                    { id: 'fusion', label: '4. 變換', icon: Sparkles, done: false },
                  ].map((tab) => {
                    const isCur = activeDetailTab === tab.id;
                    const TabIcon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isCur}
                        onClick={() => {
                          playClickSound();
                          setActiveDetailTab(tab.id as any);
                        }}
                        className={`relative py-1.5 px-1 sm:px-2 rounded-md text-[11px] sm:text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          isCur
                            ? 'text-slate-950 shadow-md'
                            : tab.done
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900/60'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                        }`}
                      >
                        {isCur && (
                          <motion.div
                            layoutId="activeLessonDetailTabPill"
                            className="absolute inset-0 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-400 rounded-md ring-1 ring-amber-300 shadow-md z-0"
                            transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                          />
                        )}
                        <span className="relative z-10 flex items-center justify-center gap-1 min-w-0">
                          <TabIcon className={`hidden sm:inline-block w-3.5 h-3.5 shrink-0 ${isCur ? 'text-slate-950 stroke-[2.4]' : tab.done ? 'text-emerald-400' : 'text-slate-400'}`} />
                          <span className="truncate">{tab.label}</span>
                          {tab.done && (
                            <span className={`px-1 rounded text-[10px] font-mono font-black leading-none ${isCur ? 'bg-slate-950 text-emerald-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                              ✓
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 flex flex-col min-h-0">
                <AnimatePresence mode="wait">
                  {/* Tab 1: Kinetic SVO Breakdown & Assembly Stage */}
                  {activeDetailTab === 'svo' && (() => {
                    const effectiveSvo = highlightSvo || lockedSvo;
                    type SvoRoleKey = 'subject' | 'action' | 'bridge' | 'object';
                    const svoParts: Array<{
                      role: SvoRoleKey;
                      code: string;
                      stepLabel: string;
                      shortRole: string;
                      hint: string;
                      details: { english: string; chinese: string; kk: string; zhuyin: string; homophone: string };
                      theme: {
                        beam: string;
                        activeCard: string;
                        idleCard: string;
                        activeBadge: string;
                        idleBadge: string;
                        activeChip: string;
                        idleChip: string;
                        textAccent: string;
                        divider: string;
                        rippleBorder: string;
                        barBg: string;
                        focusRing: string;
                        insightBox: string;
                      };
                    }> = [
                      ...(hasExplicitSubject
                        ? [
                            {
                              role: 'subject' as const,
                              code: 'S',
                              stepLabel: '1. 主角',
                              shortRole: '主角',
                              hint: '句子發動者（誰在做），永遠先講主角建立動作對象。',
                              details: subjectDetails,
                              theme: {
                                beam: 'from-cyan-400 via-sky-300 to-cyan-400',
                                activeCard:
                                  'bg-gradient-to-b from-cyan-500/25 via-cyan-950/95 to-slate-950 border-cyan-300 shadow-[0_14px_34px_-10px_rgba(34,211,238,0.6)] ring-2 ring-cyan-400/70',
                                idleCard:
                                  'bg-gradient-to-b from-cyan-950/45 to-slate-950/95 border-cyan-500/35 hover:border-cyan-400/80 hover:from-cyan-950/70',
                                activeBadge: 'bg-cyan-400 text-slate-950 border-cyan-200 font-black',
                                idleBadge: 'bg-cyan-950/90 text-cyan-300 border-cyan-500/40',
                                activeChip: 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-sm shadow-cyan-400/40',
                                idleChip: 'bg-slate-900/90 text-cyan-300 border-cyan-500/35 hover:border-cyan-400',
                                textAccent: 'text-cyan-300',
                                divider: 'border-cyan-500/25',
                                rippleBorder: 'border-cyan-300',
                                barBg: 'bg-cyan-300',
                                focusRing: 'focus-visible:ring-cyan-400',
                                insightBox: 'bg-cyan-950/60 border-cyan-400/50 text-cyan-100',
                              },
                            },
                          ]
                        : []),
                      {
                        role: 'action',
                        code: 'V',
                        stepLabel: hasExplicitSubject ? '2. 動作' : '1. 動作',
                        shortRole: '動作',
                        hint: '核心工程動作，直接說出要檢查、調整、切換或執行的指令。',
                        details: actionDetails,
                        theme: {
                          beam: 'from-rose-400 via-pink-300 to-rose-400',
                          activeCard:
                            'bg-gradient-to-b from-rose-500/25 via-rose-950/95 to-slate-950 border-rose-300 shadow-[0_14px_34px_-10px_rgba(251,113,133,0.6)] ring-2 ring-rose-400/70',
                          idleCard:
                            'bg-gradient-to-b from-rose-950/45 to-slate-950/95 border-rose-500/35 hover:border-rose-400/80 hover:from-rose-950/70',
                          activeBadge: 'bg-rose-400 text-slate-950 border-rose-200 font-black',
                          idleBadge: 'bg-rose-950/90 text-rose-300 border-rose-500/40',
                          activeChip: 'bg-rose-400 text-slate-950 border-rose-200 shadow-sm shadow-rose-400/40',
                          idleChip: 'bg-slate-900/90 text-rose-300 border-rose-500/35 hover:border-rose-400',
                          textAccent: 'text-rose-300',
                          divider: 'border-rose-500/25',
                          rippleBorder: 'border-rose-300',
                          barBg: 'bg-rose-300',
                          focusRing: 'focus-visible:ring-rose-400',
                          insightBox: 'bg-rose-950/60 border-rose-400/50 text-rose-100',
                        },
                      },
                      {
                        role: 'bridge',
                        code: 'B',
                        stepLabel: hasExplicitSubject ? '3. 橋樑' : '2. 橋樑',
                        shortRole: '橋樑',
                        hint: '指定特定元件或語意連接詞，讓動作與目標順暢銜接。',
                        details: bridgeDetails,
                        theme: {
                          beam: 'from-indigo-400 via-violet-300 to-indigo-400',
                          activeCard:
                            'bg-gradient-to-b from-indigo-500/25 via-indigo-950/95 to-slate-950 border-indigo-300 shadow-[0_14px_34px_-10px_rgba(129,140,248,0.6)] ring-2 ring-indigo-400/70',
                          idleCard:
                            'bg-gradient-to-b from-indigo-950/45 to-slate-950/95 border-indigo-500/35 hover:border-indigo-400/80 hover:from-indigo-950/70',
                          activeBadge: 'bg-indigo-400 text-slate-950 border-indigo-200 font-black',
                          idleBadge: 'bg-indigo-950/90 text-indigo-300 border-indigo-500/40',
                          activeChip: 'bg-indigo-400 text-slate-950 border-indigo-200 shadow-sm shadow-indigo-400/40',
                          idleChip: 'bg-slate-900/90 text-indigo-300 border-indigo-500/35 hover:border-indigo-400',
                          textAccent: 'text-indigo-300',
                          divider: 'border-indigo-500/25',
                          rippleBorder: 'border-indigo-300',
                          barBg: 'bg-indigo-300',
                          focusRing: 'focus-visible:ring-indigo-400',
                          insightBox: 'bg-indigo-950/60 border-indigo-400/50 text-indigo-100',
                        },
                      },
                      {
                        role: 'object',
                        code: 'O',
                        stepLabel: hasExplicitSubject ? '4. 東西' : '3. 東西',
                        shortRole: '東西',
                        hint: '動作作用的設備零件、感測器或系統目標，落在句子結尾。',
                        details: objectDetails,
                        theme: {
                          beam: 'from-emerald-400 via-teal-300 to-emerald-400',
                          activeCard:
                            'bg-gradient-to-b from-emerald-500/25 via-emerald-950/95 to-slate-950 border-emerald-300 shadow-[0_14px_34px_-10px_rgba(52,211,153,0.6)] ring-2 ring-emerald-400/70',
                          idleCard:
                            'bg-gradient-to-b from-emerald-950/45 to-slate-950/95 border-emerald-500/35 hover:border-emerald-400/80 hover:from-emerald-950/70',
                          activeBadge: 'bg-emerald-400 text-slate-950 border-emerald-200 font-black',
                          idleBadge: 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40',
                          activeChip: 'bg-emerald-400 text-slate-950 border-emerald-200 shadow-sm shadow-emerald-400/40',
                          idleChip: 'bg-slate-900/90 text-emerald-300 border-emerald-500/35 hover:border-emerald-400',
                          textAccent: 'text-emerald-300',
                          divider: 'border-emerald-500/25',
                          rippleBorder: 'border-emerald-300',
                          barBg: 'bg-emerald-300',
                          focusRing: 'focus-visible:ring-emerald-400',
                          insightBox: 'bg-emerald-950/60 border-emerald-400/50 text-emerald-100',
                        },
                      },
                    ];

                    const handleTriggerSvoPart = (part: (typeof svoParts)[number]) => {
                      playClickSound();
                      triggerHapticClick();
                      setSvoPulseCounter((c) => c + 1);
                      const nextLocked = lockedSvo === part.role ? null : part.role;
                      setLockedSvo(nextLocked);
                      setHighlightSvo(nextLocked);
                      speakEnglish(part.details.english, currentSpeed);
                    };

                    const activePartObj = svoParts.find((p) => p.role === effectiveSvo) || null;

                    return (
                      <motion.div
                        key={`svo-tab-${activeSentenceIndex}-${svoReplayEpoch}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="gap-2.5 flex flex-col flex-1 min-h-0"
                      >
                        {/* 互動式 SVO 語序脈絡條 + 拆解/合體動態切換 */}
                        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-900/85 border border-slate-800/90">
                          <div className="flex items-center flex-wrap gap-1 min-w-0">
                            {svoParts.map((part, idx) => {
                              const isAct = effectiveSvo === part.role;
                              return (
                                <React.Fragment key={part.role}>
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.94 }}
                                    onClick={() => handleTriggerSvoPart(part)}
                                    className={`px-2 py-1 rounded-md border text-[10px] font-mono font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 focus:outline-none focus-visible:ring-2 ${part.theme.focusRing} ${
                                      isAct ? part.theme.activeChip : part.theme.idleChip
                                    }`}
                                    title={`點擊聚焦「${part.shortRole}」並發音`}
                                  >
                                    <span>{part.code}</span>
                                    <span className="font-sans">{part.shortRole}</span>
                                  </motion.button>
                                  {idx < svoParts.length - 1 && (
                                    <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                playClickSound();
                                setIsSvoAssembled((prev) => !prev);
                                if (isSvoAssembled) {
                                  setSvoReplayEpoch((e) => e + 1);
                                }
                              }}
                              className={`min-h-[28px] px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                isSvoAssembled
                                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                                  : 'bg-slate-950 hover:bg-slate-800 text-slate-200 border-slate-700'
                              }`}
                              title="切換卡片「拆解卡片 / 合體串聯」動態視圖"
                            >
                              <Layers className="w-3 h-3 shrink-0" />
                              <span>{isSvoAssembled ? '展開拆解' : '合體檢視'}</span>
                            </button>
                          </div>
                        </div>

                        {!hasExplicitSubject && (
                          <div className="px-3 py-1.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                            <span className="font-semibold truncate">
                              祈使句 · 省略主詞，直接從「動作 V」開始說
                            </span>
                            <span className="text-[10px] font-mono text-cyan-300 shrink-0 whitespace-nowrap">
                              V ➔ B ➔ O
                            </span>
                          </div>
                        )}

                        {/* 核心動能卡片區：支援「合體串聯軌道」↔「2×2 拆解卡片」流暢 Spring 形變 */}
                        <div
                          className={
                            isSvoAssembled
                              ? 'flex flex-col gap-2 flex-1 justify-center'
                              : 'grid grid-cols-2 gap-2.5 items-stretch flex-1'
                          }
                        >
                          {svoParts.map((part, idx) => {
                            const isAct = effectiveSvo === part.role;
                            const isDimmed = effectiveSvo !== null && !isAct;
                            const spanTwo = !isSvoAssembled && !hasExplicitSubject && part.role === 'object';

                            return (
                              <motion.button
                                key={part.role}
                                layout
                                type="button"
                                aria-pressed={isAct}
                                initial={{
                                  opacity: 0,
                                  y: 16,
                                  scale: 0.92,
                                }}
                                animate={{
                                  opacity: isDimmed ? 0.56 : 1,
                                  y: isAct ? -4 : 0,
                                  scale: isAct ? 1.025 : isDimmed ? 0.975 : 1,
                                }}
                                whileHover={{
                                  y: isAct ? -5 : -3,
                                  scale: isAct ? 1.03 : 1.015,
                                }}
                                whileTap={{ scale: 0.97 }}
                                transition={{
                                  layout: { type: 'spring', stiffness: 420, damping: 32 },
                                  type: 'spring',
                                  stiffness: 460,
                                  damping: 26,
                                  delay: svoReplayEpoch > 0 ? idx * 0.055 : idx * 0.04,
                                }}
                                onMouseEnter={() => setHighlightSvo(part.role)}
                                onMouseLeave={() => setHighlightSvo(null)}
                                onClick={() => handleTriggerSvoPart(part)}
                                className={`relative overflow-hidden rounded-xl border transition-colors duration-150 cursor-pointer min-w-0 focus:outline-none focus-visible:ring-2 ${
                                  part.theme.focusRing
                                } ${
                                  isSvoAssembled
                                    ? 'px-3.5 py-2.5 flex items-center justify-between gap-3 text-left'
                                    : `p-3 flex flex-col justify-between text-center h-full min-h-[156px] ${spanTwo ? 'col-span-2' : ''}`
                                } ${isAct ? part.theme.activeCard : part.theme.idleCard}`}
                              >
                                {/* 頂部能量條（點擊或聚焦時從中央展開亮起） */}
                                <motion.span
                                  aria-hidden="true"
                                  initial={false}
                                  animate={{
                                    scaleX: isAct ? 1 : 0.28,
                                    opacity: isAct ? 1 : 0.45,
                                  }}
                                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                  className={`pointer-events-none absolute top-0 left-0 right-0 h-[3px] origin-center bg-gradient-to-r ${part.theme.beam}`}
                                />

                                {/* 點擊瞬間擴散的聲波衝擊環 (Compositor-only transform + opacity) */}
                                <AnimatePresence>
                                  {isAct && lockedSvo === part.role && (
                                    <motion.span
                                      key={`pulse-${part.role}-${svoPulseCounter}`}
                                      aria-hidden="true"
                                      initial={{ opacity: 0.75, scale: 0.92 }}
                                      animate={{ opacity: 0, scale: 1.07 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.42, ease: 'easeOut' }}
                                      className={`pointer-events-none absolute inset-0 rounded-xl border-2 ${part.theme.rippleBorder}`}
                                    />
                                  )}
                                </AnimatePresence>

                                {isSvoAssembled ? (
                                  /* 合體串聯模式：水平緊湊語塊軌道 */
                                  <>
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className={`px-2 py-0.5 rounded-md border text-[10px] font-mono whitespace-nowrap shrink-0 transition-colors ${
                                          isAct ? part.theme.activeBadge : part.theme.idleBadge
                                        }`}
                                      >
                                        {part.code} · {part.shortRole}
                                      </span>
                                      <div className="min-w-0">
                                        <div className="font-black text-slate-100 font-mono text-base sm:text-lg leading-tight truncate">
                                          {part.details.english}
                                        </div>
                                        <div className={`text-xs font-bold truncate ${part.theme.textAccent}`}>
                                          {part.details.chinese}
                                          {part.details.homophone ? ` · ${part.details.homophone}` : ''}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      {part.details.kk && (
                                        <span className="hidden sm:inline text-[11px] font-mono text-cyan-300/90">
                                          {part.details.kk}
                                        </span>
                                      )}
                                      <Volume2 className={`w-4 h-4 shrink-0 ${part.theme.textAccent}`} />
                                    </div>
                                  </>
                                ) : (
                                  /* 拆解卡片模式：完整四層資訊 + 音律跳動指示 */
                                  <>
                                    <div className="flex items-center justify-between w-full font-bold text-[10px] tracking-wider gap-1">
                                      <span
                                        className={`px-2 py-0.5 rounded-md border whitespace-nowrap transition-colors ${
                                          isAct ? part.theme.activeBadge : part.theme.idleBadge
                                        }`}
                                      >
                                        {part.stepLabel}
                                      </span>
                                      <div className="flex items-center gap-1 shrink-0">
                                        {isAct && (
                                          <span className="flex items-end gap-0.5 h-3 mr-0.5" aria-hidden="true">
                                            {[0, 1, 2].map((bar) => (
                                              <motion.span
                                                key={bar}
                                                animate={{ scaleY: [0.35, 1, 0.45] }}
                                                transition={{
                                                  repeat: Infinity,
                                                  duration: 0.6,
                                                  delay: bar * 0.14,
                                                  ease: 'easeInOut',
                                                }}
                                                className={`w-[2.5px] h-full rounded-full origin-bottom ${part.theme.barBg}`}
                                              />
                                            ))}
                                          </span>
                                        )}
                                        <Volume2
                                          className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                                            isAct ? `${part.theme.textAccent} scale-110` : `${part.theme.textAccent} opacity-80`
                                          }`}
                                        />
                                      </div>
                                    </div>

                                    <div className="py-2 space-y-0.5 w-full min-w-0 my-auto">
                                      <div
                                        className={`text-center font-black font-mono text-lg sm:text-xl break-words tracking-tight leading-snug transition-colors ${
                                          isAct ? 'text-white' : 'text-slate-100'
                                        }`}
                                      >
                                        {part.details.english}
                                      </div>
                                      <div className={`text-center font-bold text-xs sm:text-sm break-words ${part.theme.textAccent}`}>
                                        {part.details.chinese}
                                      </div>
                                    </div>

                                    <div className={`w-full space-y-0.5 pt-2 border-t text-[11px] min-w-0 ${part.theme.divider}`}>
                                      {part.details.kk && (
                                        <div className="text-cyan-300 font-mono font-bold flex flex-wrap items-center justify-center gap-x-1 break-words">
                                          <span>KK：{part.details.kk}</span>
                                        </div>
                                      )}
                                      <div className="text-yellow-300 font-mono font-bold flex flex-wrap items-center justify-center gap-x-1">
                                        {renderBracketedPhonetic('注音：', part.details.zhuyin)}
                                      </div>
                                      <div className="text-emerald-300 font-mono font-bold flex flex-wrap items-center justify-center gap-x-1">
                                        {renderBracketedPhonetic('諧音：', part.details.homophone)}
                                      </div>
                                    </div>
                                  </>
                                )}
                              </motion.button>
                            );
                          })}
                        </div>

                        {/* 點擊零件後的即時語法角色回饋條（帶慢讀重播與解除聚焦） */}
                        <AnimatePresence mode="wait">
                          {activePartObj && (
                            <motion.div
                              key={`insight-${activePartObj.role}`}
                              initial={{ opacity: 0, y: 6, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -4, scale: 0.98 }}
                              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                              className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${activePartObj.theme.insightBox}`}
                            >
                              <div className="min-w-0 leading-snug">
                                <span className="font-mono font-black mr-1.5">
                                  [{activePartObj.code} · {activePartObj.shortRole}]
                                </span>
                                <span className="font-mono font-bold text-white mr-1.5">
                                  {activePartObj.details.english}
                                </span>
                                <span className="font-sans opacity-90">{activePartObj.hint}</span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    playClickSound();
                                    speakEnglish(activePartObj.details.english, 0.72);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-[10px] font-mono font-bold text-white cursor-pointer whitespace-nowrap"
                                  title="0.72x 慢速重聽此零件"
                                >
                                  0.7x 慢讀
                                </button>
                                {lockedSvo && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playClickSound();
                                      setLockedSvo(null);
                                      setHighlightSvo(null);
                                    }}
                                    className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-950/60 cursor-pointer"
                                    aria-label="解除零件鎖定"
                                    title="解除零件鎖定"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                      {/* Collapsible Memory Trick Accordion (Balanced inside Right Column SVO tab) */}
                      {lesson.memory_trick && (
                        <div className="w-full bg-slate-900/80 border border-amber-500/35 rounded-xl px-3 py-2.5 shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              aria-expanded={showMemoryTrick}
                              onClick={() => {
                                playClickSound();
                                setShowMemoryTrick((prev) => !prev);
                              }}
                              className="flex-1 flex items-center justify-between gap-2 cursor-pointer text-left rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                            >
                              <div className="flex items-center gap-1.5 text-amber-300 font-black text-xs">
                                <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span>記憶口訣</span>
                              </div>
                              <span className="text-[11px] font-mono text-amber-300/90 whitespace-nowrap">
                                {showMemoryTrick ? '收合 ▴' : '展開口訣 ▾'}
                              </span>
                            </button>
                            {showMemoryTrick && (
                              <button
                                type="button"
                                onClick={() => {
                                  playClickSound();
                                  speakChinese(lesson.memory_trick.replace(/➔/g, '，'), 1.0);
                                }}
                                className="px-2 py-0.5 rounded bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                                title="語音朗讀記憶口訣"
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>聽口訣</span>
                              </button>
                            )}
                          </div>

                          {showMemoryTrick && (
                            <div className="pt-2 mt-1.5 border-t border-slate-800/80">
                              {lesson.memory_trick.includes('➔') ? (
                                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                                  {lesson.memory_trick.replace(/簽簿/g, '錢伯/簽簿').split('➔').map((step, sIdx, arr) => (
                                    <React.Fragment key={sIdx}>
                                      <div className="px-1.5 py-0.5 rounded-md bg-slate-950/80 border border-amber-500/20 text-slate-200 font-sans leading-tight">
                                        {step.trim()}
                                      </div>
                                      {sIdx < arr.length - 1 && (
                                        <span className="text-amber-400 font-black text-[10px]">➔</span>
                                      )}
                                    </React.Fragment>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-slate-200 font-sans leading-relaxed break-words text-[11px]">
                                  {lesson.memory_trick.replace(/簽簿/g, '錢伯/簽簿')}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                    );
                  })()}

                  {/* Tab 2: SVO Sentence Builder Reassembly Challenge */}
                  {activeDetailTab === 'builder' && (
                    <motion.div
                      key={`builder-tab-${activeSentenceIndex}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="gap-2.5 flex-1 flex flex-col justify-between min-h-0"
                    >
                      <div className="bg-slate-900/75 rounded-xl p-2.5 sm:p-3 border border-slate-800/90 space-y-2">
                        <div className="flex items-center justify-between gap-1.5 text-[11px] flex-wrap">
                          <div className="flex items-center gap-1.5 text-cyan-300 font-black">
                            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>依序點擊積木組裝</span>
                          </div>
                          <div className="flex items-center gap-1.5 ml-auto">
                            {builderSelectedOrder.length < targetSvoTiles.length && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextExpected = targetSvoTiles[builderSelectedOrder.length];
                                  if (nextExpected) {
                                    handleTileClick(nextExpected.id);
                                  }
                                }}
                                className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                                title="零基礎輔助：自動幫您填入下一塊正確語序積木"
                              >
                                提示
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleResetBuilder}
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              重置
                            </button>
                          </div>
                        </div>

                        {/* Target Chinese Hint + Listen Button */}
                        <div className="flex items-center justify-between gap-2 text-xs text-amber-300 font-bold bg-amber-950/30 p-2 rounded-lg border border-amber-500/30">
                          <span>目標：{currentSentence.chinese}</span>
                          <button
                            type="button"
                            onClick={() => speakEnglish(currentSentence.english, 0.78)}
                            className="px-2 py-0.5 rounded bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/40 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>聽提示</span>
                          </button>
                        </div>

                        {/* Guided Blueprint Grid */}
                        <div className={`grid gap-1.5 ${targetSvoTiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                          {targetSvoTiles.map((slotTile, idx) => {
                            const selectedTileId = builderSelectedOrder[idx];
                            const filledTile = selectedTileId ? targetSvoTiles.find((t) => t.id === selectedTileId) : null;
                            const isNextSlot = idx === builderSelectedOrder.length;
                            return (
                              <div
                                key={slotTile.id}
                                className={`p-2 rounded-lg border text-xs font-mono flex flex-col justify-between min-h-[60px] transition-all ${
                                  filledTile
                                    ? `${filledTile.color} shadow-sm`
                                    : isNextSlot
                                    ? 'bg-amber-500/10 border-dashed border-amber-400/80 text-amber-300'
                                    : 'bg-slate-950/60 border-dashed border-slate-800 text-slate-500'
                                }`}
                              >
                                <span className="text-[10px] font-black opacity-85 whitespace-nowrap">
                                  {idx + 1}. {slotTile.label}
                                </span>
                                {filledTile ? (
                                  <>
                                    <span className="font-black text-white break-words leading-snug">{filledTile.text}</span>
                                    <span className="text-[10px] text-amber-300 font-sans break-words">{filledTile.chinese}</span>
                                  </>
                                ) : (
                                  <span className="text-[10px] font-sans opacity-75">
                                    {isNextSlot ? '請點選此角色' : slotTile.role}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Success or Progress Notification */}
                        {builderSelectedOrder.length === targetSvoTiles.length ? (
                          <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-500 text-emerald-300 text-xs font-black flex items-center justify-between gap-2 flex-wrap animate-fade-in">
                            <div className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span>SVO 語序拼裝成功！</span>
                            </div>
                            <div className="flex items-center gap-1.5 ml-auto">
                              <button
                                type="button"
                                onClick={() => handleListenSpeech(0.7)}
                                className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-200 border border-amber-400/40 text-[11px] font-mono font-black cursor-pointer hover:bg-amber-500/30 whitespace-nowrap tabular-nums"
                                title="以 0.7x 慢速複習整句"
                              >
                                0.7x
                              </button>
                              <button
                                type="button"
                                onClick={() => handleListenSpeech()}
                                className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 text-[11px] font-black flex items-center gap-1 cursor-pointer hover:bg-emerald-500/30 whitespace-nowrap"
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>朗讀</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  playClickSound();
                                  setActiveDetailTab('quiz');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer hover:bg-amber-300 whitespace-nowrap shadow-xs"
                              >
                                <span>下一步：測驗 →</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-400 font-mono text-center">
                            組裝進度：{builderSelectedOrder.length} / {targetSvoTiles.length} 積木
                          </div>
                        )}
                      </div>

                      {/* Available Shuffled Tiles */}
                      <div className="grid grid-cols-2 gap-2.5 items-stretch flex-1">
                        {shuffledAvailableTiles.map((tile, tIdx) => {
                          const isSelected = builderSelectedOrder.includes(tile.id);
                          const isError = builderErrorTile === tile.id;
                          const spanFullLast = shuffledAvailableTiles.length === 3 && tIdx === 2;
                          return (
                            <motion.button
                              key={tile.id}
                              type="button"
                              whileTap={{ scale: isSelected ? 1 : 0.98 }}
                              disabled={isSelected}
                              onClick={() => handleTileClick(tile.id)}
                              className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                spanFullLast ? 'col-span-2' : ''
                              } ${
                                isSelected
                                  ? 'opacity-30 grayscale cursor-not-allowed bg-slate-950 border-slate-800'
                                  : isError
                                  ? 'bg-rose-900/90 border-rose-400 shadow-lg'
                                  : `${tile.color} hover:brightness-110 shadow-md`
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-black tracking-wider mb-0.5 opacity-90">
                                <span className="whitespace-nowrap">{tile.label}</span>
                                <Volume2 className="w-3.5 h-3.5 opacity-80 shrink-0" />
                              </div>
                              <div className="font-black text-base sm:text-lg font-mono break-words my-auto py-1 text-white">
                                {tile.text}
                              </div>
                              <div className="text-xs font-bold text-amber-300 break-words">
                                {tile.chinese}
                              </div>
                              <div className="text-[10px] font-mono text-emerald-300/90 mt-1 bg-black/35 px-1.5 py-1 rounded border border-white/10 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-x-1">
                                  {renderBracketedPhonetic('注音：', tile.zhuyin)}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-1">
                                  {renderBracketedPhonetic('諧音：', tile.homophone)}
                                </div>
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {/* Tab 3: Quiz (2 Practice Questions per Level) */}
                  {activeDetailTab === 'quiz' && (
                    <motion.div
                      key="quiz-tab"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="space-y-2.5 flex-1 flex flex-col min-h-0"
                    >
                      {/* 3-Day Auto-Update Notice Banner */}
                      <div className="bg-gradient-to-r from-amber-950/50 via-slate-900 to-amber-950/40 border border-amber-500/40 rounded-xl px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shadow-sm">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="font-black text-amber-300 text-xs sm:text-sm tabular-nums">
                            第 {cycleNumber} 輪題庫
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 font-mono text-[10px] font-bold border border-amber-500/35 tabular-nums whitespace-nowrap">
                            {daysLeft}天 {hoursLeft}時 更新
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleResetCurrentQuiz}
                          title="立即手動更新或重新測試題目"
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-amber-300 text-[11px] font-bold cursor-pointer flex items-center gap-1.5 border border-slate-700 hover:border-amber-500/50 transition-all self-start sm:self-auto shrink-0 active:scale-95 whitespace-nowrap"
                        >
                          <RefreshCw className="w-3 h-3 text-amber-400" />
                          <span>換題</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between border-b border-slate-800/80 pb-1.5 flex-wrap gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <HelpCircle className="w-4 h-4 text-yellow-400" />
                          <h4 className="font-black text-sm text-yellow-300">
                            隨堂測驗
                          </h4>
                        </div>
                        {Object.keys(selectedAnswers).length === 2 && (
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-700 text-xs font-black flex items-center gap-1 whitespace-nowrap">
                              <Award className="w-3.5 h-3.5 text-emerald-400" />
                              <span>本輪已完成</span>
                            </span>
                            {onNextLesson && (
                              <button
                                type="button"
                                onClick={() => {
                                  playClickSound();
                                  onNextLesson();
                                  setActiveDetailTab('svo');
                                }}
                                className="px-2.5 py-0.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
                              >
                                <span>前往下一關 →</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2 max-h-[500px] sm:max-h-[540px] overflow-y-auto pr-0.5 flex-1">
                        {practiceQuestions.map((q, qIdx) => {
                          const userSel = selectedAnswers[qIdx];
                          const hasAnswered = userSel !== undefined;
                          const isCorrect = userSel === q.correctIndex;

                          return (
                            <div key={q.id || qIdx} className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-2 shadow-sm">
                              <div className="text-xs sm:text-sm font-black text-slate-100 leading-snug">
                                {q.question}
                              </div>

                              <div className="grid grid-cols-1 gap-1.5">
                                {q.options.map((opt, optIdx) => {
                                  let btnStyle = 'bg-slate-950 hover:bg-slate-800/90 border-slate-800 text-slate-200 hover:border-slate-700';
                                  if (hasAnswered) {
                                    if (optIdx === q.correctIndex) {
                                      btnStyle = 'bg-emerald-950/90 border-emerald-500 text-emerald-100 font-bold ring-1 ring-emerald-400/80 shadow-md shadow-emerald-950/40';
                                    } else if (optIdx === userSel && !isCorrect) {
                                      btnStyle = 'bg-rose-950/90 border-rose-500 text-rose-100 font-bold ring-1 ring-rose-400/80 shadow-md shadow-rose-950/40';
                                    } else {
                                      btnStyle = 'bg-slate-950/50 border-slate-900 text-slate-500 opacity-60';
                                    }
                                  }

                                  const hasEnglishWords = /[a-zA-Z]{2,}/.test(opt);
                                  const hasChineseChars = /[\u4e00-\u9fa5]/.test(opt);
                                  const cleanOptEng = cleanComponentText(opt);
                                  const optHomophone = hasEnglishWords ? getMandarinPhoneticFromSentence(cleanOptEng) : '';
                                  const optZhuyin = optHomophone ? convertPhoneticToZhuyin(optHomophone) : '';
                                  const optWordMeanings =
                                    hasEnglishWords && !hasChineseChars
                                      ? cleanOptEng
                                          .replace(/[.,!?]/g, '')
                                          .split(/\s+/)
                                          .map((w) =>
                                            lookupWordDefinition(w)
                                              ?.translation?.replace(/\s*[\(（][^\)）]*[\)）]/g, '')
                                              .split('/')[0]
                                              ?.trim()
                                          )
                                          .filter(Boolean)
                                          .join(' · ')
                                      : '';

                                  return (
                                    <div
                                      key={optIdx}
                                      role="button"
                                      tabIndex={hasAnswered ? -1 : 0}
                                      aria-disabled={hasAnswered}
                                      onClick={() => {
                                        if (!hasAnswered) handleSelectAnswer(qIdx, optIdx);
                                      }}
                                      onKeyDown={(e) => {
                                        if (!hasAnswered && (e.key === 'Enter' || e.key === ' ')) {
                                          e.preventDefault();
                                          handleSelectAnswer(qIdx, optIdx);
                                        }
                                      }}
                                      className={`px-2.5 py-2 rounded-xl border text-xs sm:text-[13px] text-left transition-all flex items-center justify-between gap-2 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${hasAnswered ? 'cursor-default' : 'cursor-pointer'} ${btnStyle}`}
                                    >
                                      <div className="flex items-start gap-2 flex-1 min-w-0">
                                        <span className="w-5 h-5 rounded-md bg-slate-800/90 border border-slate-700/80 flex items-center justify-center text-[10px] font-mono font-black text-amber-300 shrink-0 mt-0.5">
                                          {String.fromCharCode(65 + optIdx)}
                                        </span>
                                        <div className="flex-1 min-w-0 space-y-0.5">
                                          <div className="font-semibold text-slate-100 break-words leading-snug whitespace-normal">
                                            {opt}
                                          </div>
                                          {hasEnglishWords && (
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono">
                                              {optWordMeanings && (
                                                <span className="text-cyan-300 font-bold">
                                                  詞義：{optWordMeanings}
                                                </span>
                                              )}
                                              <span className="text-emerald-300/90">
                                                注音：{optZhuyin}
                                              </span>
                                              <span className="text-amber-300/90">
                                                諧音：{optHomophone}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {hasEnglishWords && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              speakEnglish(cleanOptEng, 0.78);
                                            }}
                                            title="聽選項英文慢速發音"
                                            className="px-1.5 py-1 rounded-lg bg-slate-800/90 hover:bg-amber-400/20 text-amber-300 border border-slate-700 hover:border-amber-400/40 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                          >
                                            <Volume2 className="w-3 h-3" />
                                            <span>聽發音</span>
                                          </button>
                                        )}
                                        {hasAnswered && optIdx === q.correctIndex && (
                                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                                        )}
                                        {hasAnswered && optIdx === userSel && !isCorrect && (
                                          <X className="w-4 h-4 text-rose-400 shrink-0" />
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {hasAnswered && (
                                <div className={`p-2 rounded-xl text-xs font-medium leading-relaxed animate-fade-in ${
                                  isCorrect
                                    ? 'bg-emerald-950/70 border border-emerald-800/80 text-emerald-300'
                                    : 'bg-rose-950/70 border border-rose-800/80 text-rose-300'
                                }`}>
                                  <div className="font-black flex items-center gap-1 mb-0.5">
                                    {isCorrect ? '答對了！' : '解析：'}
                                  </div>
                                  <div>{q.explanation}</div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {/* Tab 4: 回音法跟讀 × 實戰句型替換 (Echo Method + Pattern Substitution) */}
                  {activeDetailTab === 'fusion' && (() => {
                    const syntheticLesson: Lesson = {
                      ...lesson,
                      english_sentence: currentSentence.english,
                      chinese_translation: currentSentence.chinese,
                      components: activeComponents,
                    };
                    const playlistItem = buildDrivePlaylist([syntheticLesson])[0];
                    const storyScript = playlistItem ? buildDriveStoryScript(playlistItem, 0, 1) : null;
                    const upgradeEn = storyScript?.elementary.easyUpgradeEn || '';
                    const upgradeZh = storyScript?.elementary.easyUpgradeTranslationZh || '';
                    const variations = storyScript?.variations || [];

                    const patternList = [
                      ...(upgradeEn
                        ? [{ tag: '禮貌請託', english: upgradeEn, chinese: upgradeZh, accent: 'text-amber-300 border-amber-500/35 bg-amber-950/25' }]
                        : []),
                      ...variations
                        .filter((v) => v.english.toLowerCase() !== upgradeEn.toLowerCase())
                        .map((v, idx) => ({
                          tag: v.tag,
                          english: v.english,
                          chinese: v.chineseTranslation,
                          accent:
                            idx === 0
                              ? 'text-cyan-300 border-cyan-500/35 bg-cyan-950/25'
                              : 'text-emerald-300 border-emerald-500/35 bg-emerald-950/25',
                        })),
                    ].slice(0, 3);

                    const runEchoMethodDrill = async () => {
                      const mySession = ++drillSessionRef.current;
                      const isCancelled = () => drillSessionRef.current !== mySession;
                      cancelSpeech();
                      unlockAudioContext();
                      playClickSound();
                      setIsPlaying(true);
                      try {
                        setEchoStage('listen');
                        await globalAudioScheduler.enqueue(currentSentence.english, 'en-US', Math.max(0.85, currentSpeed), 180, isCancelled);
                        if (isCancelled()) return;

                        setEchoStage('echo');
                        await sleepWithCancel(1200, isCancelled);
                        if (isCancelled()) return;

                        setEchoStage('speak');
                        playLaserScanSound();
                        await sleepWithCancel(2600, isCancelled);
                        if (isCancelled()) return;

                        setEchoStage('confirm');
                        await globalAudioScheduler.enqueue(currentSentence.english, 'en-US', Math.max(0.92, currentSpeed), 160, isCancelled);
                      } finally {
                        if (!isCancelled()) {
                          setEchoStage('idle');
                          setIsPlaying(false);
                        }
                      }
                    };

                    return (
                      <motion.div
                        key={`fusion-tab-${activeSentenceIndex}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="flex flex-col gap-2.5 flex-1 min-h-0"
                      >
                        {/* 1. 回音法一鍵跟讀卡 (Echo Method) */}
                        <div className="p-3 rounded-xl bg-slate-900/90 border border-cyan-500/35 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                                <Headphones className="w-3.5 h-3.5 shrink-0" />
                                <span>回音法 3 步特訓（聽 ➔ 腦中回音 ➔ 模仿說）</span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                先聽原音，停 1 秒在腦中重播剛剛的聲音，再直接模仿語調開口。
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (echoStage !== 'idle') {
                                  ++drillSessionRef.current;
                                  cancelSpeech();
                                  setEchoStage('idle');
                                  setIsPlaying(false);
                                } else {
                                  void runEchoMethodDrill();
                                }
                              }}
                              className={`min-h-[34px] px-3 rounded-lg text-xs font-black shrink-0 cursor-pointer transition-all active:scale-95 ${
                                echoStage !== 'idle'
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 shadow-sm'
                              }`}
                            >
                              {echoStage === 'idle' ? '開始回音' : '停止'}
                            </button>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                            {[
                              { id: 'listen', label: '1. 聽原音' },
                              { id: 'echo', label: '2. 腦中回音 1s' },
                              { id: 'speak', label: '3. 模仿開口' },
                            ].map((st) => {
                              const active = echoStage === st.id || (echoStage === 'confirm' && st.id === 'speak');
                              return (
                                <div
                                  key={st.id}
                                  className={`px-2 py-1.5 rounded-lg border text-center transition-colors ${
                                    active
                                      ? 'bg-cyan-400 text-slate-950 border-cyan-200 font-black'
                                      : 'bg-slate-950/80 text-slate-400 border-slate-800'
                                  }`}
                                >
                                  {st.label}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2. 一句多用 · 無塵室實戰句型替換 (Pattern Substitution) */}
                        <div className="space-y-1.5 flex-1">
                          <div className="text-[11px] font-mono font-bold text-slate-400 px-0.5">
                            一句多用 · 現場實戰句型替換（點擊直接聽發音）
                          </div>
                          {patternList.map((pat, pIdx) => (
                            <button
                              key={pIdx}
                              type="button"
                              onClick={() => {
                                playClickSound();
                                speakEnglish(pat.english, currentSpeed);
                              }}
                              className={`w-full p-2.5 rounded-xl border text-left transition-all hover:brightness-110 active:scale-[0.99] cursor-pointer flex items-center justify-between gap-2 ${pat.accent}`}
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-[10px] font-mono font-black opacity-90">{pat.tag}</div>
                                <div className="text-sm font-black text-slate-100 leading-snug break-words">
                                  {pat.english}
                                </div>
                                <div className="text-[11px] text-slate-300/90 leading-snug">{pat.chinese}</div>
                              </div>
                              <div className="p-2 rounded-lg bg-slate-950/60 border border-white/10 text-slate-200 shrink-0">
                                <Volume2 className="w-3.5 h-3.5" />
                              </div>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    );
                  })()}
                </AnimatePresence>
              </div>
            </div>

            {/* Twin Docked Action Footer (Mirrors Left Column Audio Action Bar height & alignment) */}
            {activeDetailTab === 'svo' ? (
              <div className="w-full mt-auto px-3 py-2.5 bg-slate-900/95 border-t border-slate-800/90 space-y-2">
                {/* Row 1: Full-width clean single-line Linked Homophone Formula */}
                <div className="w-full min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-950/85 border border-slate-800/90 flex items-center gap-2 text-xs font-mono min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-black shrink-0 whitespace-nowrap leading-none">
                    連讀口訣
                  </span>
                  <span className="text-emerald-200 font-bold truncate min-w-0 flex-1" title={[
                    ...(hasExplicitSubject ? [subjectDetails.homophone] : []),
                    actionDetails.homophone,
                    bridgeDetails.homophone,
                    objectDetails.homophone,
                  ].filter(Boolean).join(' ➔ ')}>
                    {[
                      ...(hasExplicitSubject ? [subjectDetails.homophone] : []),
                      actionDetails.homophone,
                      bridgeDetails.homophone,
                      objectDetails.homophone,
                    ]
                      .filter(Boolean)
                      .join(' ➔ ')}
                  </span>
                </div>

                {/* Row 2: Balanced Action Controls matching Left Column min-h-[36px] */}
                <div className="w-full flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      isStartingSpeechRef.current = true;
                      try {
                        cancelActiveDrills();
                        cancelSpeech();
                        playClickSound();
                        const mySession = ++drillSessionRef.current;
                        setIsPlaying(true);
                        setLockedSvo(null);
                        setHighlightSvo(hasExplicitSubject ? 'subject' : 'action');
                        globalAudioScheduler.scheduleSequence(
                          [
                            ...(hasExplicitSubject
                              ? [
                                  {
                                    text: subjectDetails.english,
                                    lang: 'en-US' as const,
                                    rate: 0.76,
                                    bufferAfterMs: 220,
                                    onStepStart: () => {
                                      if (drillSessionRef.current === mySession) setHighlightSvo('subject');
                                    }
                                  }
                                ]
                              : []),
                            {
                              text: actionDetails.english,
                              lang: 'en-US',
                              rate: 0.76,
                              bufferAfterMs: 220,
                              onStepStart: () => {
                                if (drillSessionRef.current === mySession) setHighlightSvo('action');
                              }
                            },
                            {
                              text: bridgeDetails.english,
                              lang: 'en-US',
                              rate: 0.76,
                              bufferAfterMs: 220,
                              onStepStart: () => {
                                if (drillSessionRef.current === mySession) setHighlightSvo('bridge');
                              }
                            },
                            {
                              text: objectDetails.english,
                              lang: 'en-US',
                              rate: 0.76,
                              bufferAfterMs: 260,
                              onStepStart: () => {
                                if (drillSessionRef.current === mySession) setHighlightSvo('object');
                              }
                            },
                            {
                              text: currentSentence.english,
                              lang: 'en-US',
                              rate: 0.85,
                              bufferAfterMs: 150,
                              onStepStart: () => {
                                if (drillSessionRef.current === mySession) setHighlightSvo(null);
                              }
                            }
                          ],
                          {
                            interrupt: false,
                            isCancelled: () => drillSessionRef.current !== mySession,
                            onSequenceEnd: () => {
                              if (drillSessionRef.current === mySession) {
                                setHighlightSvo(null);
                                setIsPlaying(false);
                              }
                            }
                          }
                        );
                      } finally {
                        isStartingSpeechRef.current = false;
                      }
                    }}
                    className="flex-1 min-h-[36px] px-3 rounded-lg bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-cyan-500/45 text-xs font-mono font-bold cursor-pointer transition-all active:scale-95 whitespace-nowrap flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    title="自動依序高亮並朗讀：主角 ➔ 動作 ➔ 橋樑 ➔ 東西 ➔ 整句連讀"
                  >
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>依序帶讀</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setActiveDetailTab('builder');
                    }}
                    className="min-h-[36px] px-4 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 text-xs font-black cursor-pointer transition-all active:scale-[0.98] shrink-0 whitespace-nowrap flex items-center justify-center gap-1 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span>進入盲測 →</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full mt-auto px-3 py-2.5 bg-slate-900/95 border-t border-slate-800/90 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setActiveDetailTab(
                      activeDetailTab === 'builder'
                        ? 'svo'
                        : activeDetailTab === 'quiz'
                        ? 'builder'
                        : 'quiz'
                    );
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/85 text-xs font-mono font-bold cursor-pointer transition-colors whitespace-nowrap"
                >
                  {activeDetailTab === 'builder'
                    ? '← 回到拆解'
                    : activeDetailTab === 'quiz'
                    ? '← 回到盲測'
                    : '← 回到測驗'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    if (activeDetailTab === 'builder') {
                      setActiveDetailTab('quiz');
                    } else if (activeDetailTab === 'quiz') {
                      setActiveDetailTab('fusion');
                    } else if (onNextLesson) {
                      onNextLesson();
                      setActiveDetailTab('svo');
                    } else {
                      handleResetCurrentQuiz();
                    }
                  }}
                  className="min-h-[36px] px-4 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 text-xs font-black cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap shadow-sm"
                >
                  {activeDetailTab === 'builder'
                    ? '進入測驗 →'
                    : activeDetailTab === 'quiz'
                    ? '實戰變換 →'
                    : onNextLesson
                    ? '前往下一關 →'
                    : '重新測驗'}
                </button>
              </div>
            )}
          </div>

          {/* Persistent Personal Handover Note Display */}
          {currentLessonNote && (
            <div className="bg-amber-950/40 border border-amber-500/50 rounded-xl p-2.5 flex items-start justify-between gap-2 shadow-sm">
              <div className="flex items-start gap-2 min-w-0">
                <StickyNote className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-200 leading-relaxed font-sans">
                  <span className="font-black text-amber-400 mr-1">個人自訂筆記：</span>
                  {currentLessonNote}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setTempNoteText(currentLessonNote);
                  setIsNoteModalOpen(true);
                }}
                className="text-[10px] text-amber-300 hover:text-white underline font-mono shrink-0 cursor-pointer"
              >
                修改
              </button>
            </div>
          )}
        </div>

      </div>

      {/* Interactive 23-Level Quick Jump Matrix Drawer */}
      <AnimatePresence>
        {isLevelPickerOpen && allLessons.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.15 }}
            className="bg-slate-950/95 border border-cyan-500/40 rounded-xl p-2.5 sm:p-3 space-y-2 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <div className="flex items-center gap-2 text-xs font-mono font-black text-cyan-300">
                <LayoutGrid className="w-3.5 h-3.5 text-amber-400" />
                <span>選關總覽 ({allLessons.length} 關)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsLevelPickerOpen(false)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                收起 ✕
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-1">
              {allLessons.map((item, idx) => {
                const isCur = idx === currentIndex;
                const isDone = visitedLessonIds.includes(item.id);
                const cleanTitle = item.scenario
                  .replace(/^🎬\s*【[^】]+】\s*/, '')
                  .replace(/^🎬\s*情境：/, '')
                  .replace(/^🎬\s*/, '');
                return (
                  <button
                    key={item.id || idx}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      if (onSelectLessonIndex) onSelectLessonIndex(idx);
                      setIsLevelPickerOpen(false);
                    }}
                    className={`p-1.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between gap-0.5 ${
                      isCur
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-sm'
                        : isDone
                        ? 'bg-emerald-950/40 hover:bg-emerald-900/50 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono font-bold tabular-nums">
                      <span>關卡 {idx + 1}</span>
                      {isDone && !isCur && <span className="text-emerald-400">✓ 已讀</span>}
                      {isCur && <span>當前</span>}
                    </div>
                    <div className="text-[11px] font-bold break-words leading-tight">
                      {cleanTitle}
                    </div>
                    <div className={`text-[10px] font-mono break-words ${isCur ? 'text-slate-900' : 'text-cyan-400/90'}`}>
                      {item.english_sentence}
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SM-2 Memory Curve Self-Rating Strip */}
      {onRateMemory && (
        <div className="px-3.5 py-2 sm:px-4 bg-slate-950/80 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-300 tabular-nums">
            <span className="font-bold text-amber-300">記憶曲線評估</span>
            <span className="text-slate-600">·</span>
            <span className={srsState && srsState.nextReviewAt <= Date.now() ? 'text-amber-300 font-bold' : 'text-cyan-300'}>
              {srsState ? formatNextReviewLabel(srsState) : '尚未評級（新句型）'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 sm:gap-1.5 sm:flex sm:items-center w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onRateMemory(lesson.id, 'hard');
              }}
              className={`min-h-[34px] px-1.5 sm:px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all active:scale-95 text-center leading-tight ${
                srsState?.lastRating === 'hard'
                  ? 'bg-rose-500/25 border-rose-400 text-rose-200 font-black'
                  : 'bg-slate-900 hover:bg-rose-950/60 border-slate-700/80 hover:border-rose-500/50 text-rose-300'
              }`}
              title="標記生疏：立即排入待複習清單"
            >
              生疏 · 複習
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onRateMemory(lesson.id, 'good');
              }}
              className={`min-h-[34px] px-1.5 sm:px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all active:scale-95 text-center leading-tight tabular-nums ${
                srsState?.lastRating === 'good'
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-black'
                  : 'bg-slate-900 hover:bg-cyan-950/60 border-slate-700/80 hover:border-cyan-500/50 text-cyan-300'
              }`}
              title="標記尚可：依 SM-2 曲線排程下次複習"
            >
              尚可 · 1天後
            </button>
            <button
              type="button"
              onClick={() => {
                playSuccessChime();
                onRateMemory(lesson.id, 'easy');
              }}
              className={`min-h-[34px] px-1.5 sm:px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all active:scale-95 text-center leading-tight tabular-nums ${
                srsState?.lastRating === 'easy'
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-black'
                  : 'bg-slate-900 hover:bg-emerald-950/60 border-slate-700/80 hover:border-emerald-500/50 text-emerald-300'
              }`}
              title="標記秒懂：大幅拉長複習週期"
            >
              秒懂 · 4天後
            </button>
          </div>
        </div>
      )}

      {/* Level Navigation Footer: Mobile Cleanroom Glove Swipe Trackpad + Desktop Controls */}
      {(onNextLesson || onPrevLesson) && (
        <div className="mt-auto px-3 py-2.5 sm:px-4 bg-slate-950/95 border-t border-slate-800/90">
          {/* 行動版無塵室手套友善滑動觸控軌 (取代傳統左右箭頭按鈕) */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={resetSwipeState}
            role="region"
            aria-label="無塵室手套滑動換關觸控區：向右滑動上一關，向左滑動下一關"
            className={`md:hidden relative w-full min-h-[46px] rounded-xl border px-3 py-1.5 flex items-center justify-between select-none touch-pan-y overflow-hidden transition-colors ${
              swipeActionReady === 'next'
                ? 'bg-cyan-950/90 border-cyan-400 shadow-inner'
                : swipeActionReady === 'prev'
                ? 'bg-amber-950/90 border-amber-400 shadow-inner'
                : 'bg-slate-900/95 border-slate-700/90'
            }`}
          >
            {/* Left Swipe Runway Hint (向右滑：上一關) */}
            <div
              className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-mono whitespace-nowrap transition-all pointer-events-none ${
                swipeOffsetX > 8 || swipeActionReady === 'prev'
                  ? 'text-amber-300 font-black scale-105'
                  : 'text-slate-400 font-bold'
              }`}
            >
              <span className="text-amber-400 font-black tracking-tighter">⟪</span>
              <span>{swipeActionReady === 'prev' ? '放開上一關' : '右滑上一關'}</span>
            </div>

            {/* Center Interactive Sliding Pill (跟隨手指位移 + 點擊展開選關) */}
            <button
              type="button"
              onClick={() => {
                if (Math.abs(swipeOffsetX) < 6 && typeof currentIndex === 'number' && typeof totalLessons === 'number') {
                  playClickSound();
                  setIsLevelPickerOpen((prev) => !prev);
                }
              }}
              style={{
                transform: `translate3d(${swipeOffsetX * 0.65}px, 0, 0)`,
                transition: swipeOffsetX === 0 ? 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
              }}
              className={`z-10 min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-mono font-black tabular-nums flex items-center gap-1 shadow-md cursor-pointer active:scale-95 whitespace-nowrap ${
                swipeActionReady === 'next'
                  ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                  : swipeActionReady === 'prev'
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-slate-950 text-cyan-300 border-cyan-500/45'
              }`}
              title="左右滑動切換關卡，或點此展開關卡總覽"
            >
              {typeof currentIndex === 'number' && typeof totalLessons === 'number' ? (
                <>
                  <span>
                    關卡 <strong className={swipeActionReady ? 'text-slate-950' : 'text-amber-300'}>{currentIndex + 1}</strong>/{totalLessons}
                  </span>
                  <span className="text-[10px] opacity-80">{isLevelPickerOpen ? '▴' : '▾'}</span>
                </>
              ) : (
                <span>手套滑動換關</span>
              )}
            </button>

            {/* Right Swipe Runway Hint (向左滑：下一關) */}
            <div
              className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-mono whitespace-nowrap transition-all pointer-events-none ${
                swipeOffsetX < -8 || swipeActionReady === 'next'
                  ? 'text-cyan-300 font-black scale-105'
                  : 'text-slate-400 font-bold'
              }`}
            >
              <span>{swipeActionReady === 'next' ? '放開下一關' : '左滑下一關'}</span>
              <span className="text-cyan-400 font-black tracking-tighter">⟫</span>
            </div>
          </div>

          {/* 桌面版導覽列與鍵盤快捷鍵提示 */}
          <div className="hidden md:flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {onPrevLesson && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onPrevLesson();
                  }}
                  className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white font-bold text-xs transition-colors cursor-pointer active:scale-95 whitespace-nowrap"
                  title="上一關 (←)"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>上一關</span>
                </button>
              )}
            </div>

            {/* Minimal Shortcut Hint (Center Aligned) */}
            <div className="hidden lg:flex items-center gap-2 text-[11px] font-mono text-slate-500">
              <span><kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-amber-300 rounded text-[10px] font-bold">Space</kbd> 發音</span>
              <span>·</span>
              <span><kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-cyan-300 rounded text-[10px] font-bold">← / →</kbd> 切換關卡</span>
            </div>

            <div className="flex items-center gap-2">
              {onNextLesson && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onNextLesson();
                  }}
                  className="min-h-[38px] flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 hover:brightness-110 active:scale-[0.98] text-slate-950 font-black text-xs sm:text-sm shadow-md shadow-cyan-500/20 transition-all cursor-pointer whitespace-nowrap"
                  title="前往下一關 (→ 或 N)"
                >
                  <span>下一關</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.4] shrink-0" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lesson Personal Note Modal */}
      <AnimatePresence>
        {isNoteModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="關卡個人筆記與實務備忘"
            onClick={() => setIsNoteModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.92, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 15 }}
              className="w-full max-w-lg bg-slate-900 border-2 border-amber-400/80 rounded-3xl p-5 space-y-4 shadow-2xl relative"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/40">
                    <StickyNote className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-100 font-mono">
                      關卡個人筆記與實務備忘
                    </h3>
                    <span className="text-[10px] text-slate-400 font-mono truncate block max-w-xs">
                      {lesson.scenario}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="關閉筆記視窗"
                  onClick={() => setIsNoteModalOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-mono font-bold text-amber-300 block">
                  輸入個人記憶口訣、交接備忘或無塵室特殊 SOP：
                </label>
                <textarea
                  value={tempNoteText}
                  onChange={(e) => setTempNoteText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveLessonNote();
                    }
                  }}
                  placeholder="例：交接時記得提醒下一班確認 RF match box 溫度；或諧音口訣記法...（Ctrl+Enter 快速儲存）"
                  rows={4}
                  className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-amber-400 leading-relaxed resize-none font-sans"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <div>
                  {currentLessonNote && (
                    <button
                      type="button"
                      onClick={handleClearLessonNote}
                      className="px-3 py-2 rounded-xl bg-rose-950/80 border border-rose-800/80 text-rose-300 hover:bg-rose-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>清除筆記</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsNoteModalOpen(false)}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold hover:bg-slate-700 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveLessonNote}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg shadow-amber-400/20 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>儲存筆記</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};

export const LessonCard = React.memo(LessonCardComponent);

