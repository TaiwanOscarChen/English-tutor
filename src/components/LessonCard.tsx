import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Lesson } from '../types';
import { Volume2, Star, CheckCircle2, Copy, Sparkles, Mic, MicOff, HelpCircle, Check, X, XCircle, AlertTriangle, Award, Keyboard, ArrowRight, ArrowLeft, StickyNote, Save, Trash2, Play, Headphones, Zap, Square, SlidersHorizontal, RefreshCw, Cpu, LayoutGrid, Layers, Loader2, BookOpen, Gauge, Pencil, RotateCcw } from 'lucide-react';
import { speakEnglish, speakChinese, speakSingleEnglishWord, speakBilingualLesson, speakEnhancedPronunciation, stopAllSpeech, listenSpeech, useSpeechQueue, cleanEnglishText, unlockAudioContext, getPreferredAccentMode, globalAudioScheduler, SpeechProgressPayload, predictAndCacheNextSentences, schedulePredictiveAudioCache, beginSpeechSession, isSpeechSessionActive } from '../utils/speech';
import { playLaserScanSound, triggerHapticClick, triggerHapticPhraseComplete, triggerHapticWarning } from '../utils/audioEffects';
import { playSnap, playSuccess, playError, getStoredAnnotationLevel, ANNOTATION_LEVEL_CHANGED_EVENT, recordTodayActivity } from '../utils/uiSound';
import { getLessonPracticeQuestions } from '../utils/lessonQuizHelper';
import { getLessonAllSentences, getSentenceComponents, getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { getLessonMicroStory } from '../utils/microStoryHelper';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { lookupWordDefinitionWithContext, getWordKKPhonetic, getSentenceKKPhonetic } from '../utils/wordDictionary';
import { InteractiveSentenceViewer, AnnotationLevel, InteractiveSentenceViewerHandle } from './InteractiveSentenceViewer';
import { SvoLegoFactory } from './SvoLegoFactory';
import { GoldStarburst } from './GoldStarburst';
import { VoiceOrb } from './VoiceOrb';
import { RippleButton } from './RippleButton';
import { TiltCard } from './TiltCard';
import { LaserMatchGame } from './LaserMatchGame';
import { SentenceMethodTrainer, TrainingMethodId } from './SentenceMethodTrainer';
import { DualCodingIcon } from './DualCodingIcon';
import { triggerFloatingFeedback } from './FloatingFeedback';
import { useToast } from '../context/ToastContext';
import { motion, AnimatePresence } from 'motion/react';
import { SrsCardState, MemoryRating, formatNextReviewLabel, recordLessonMistake, recordLessonCorrectAnswer } from '../utils/srsScheduler';
import {
  isWeakSlowReinforced,
  recordCorrectAnswer as recordWeakCorrectAnswer,
  WEAK_SENTENCE_UPDATED_EVENT,
  WEAK_SLOW_RATE,
} from '../utils/weakSentenceTracker';
import { queueAutoServerSync } from '../utils/serverSyncService';
import { buildDrivePlaylist, buildDriveStoryScript, sleepWithCancel, speakAsync } from '../utils/drivingAudioPlayer';
import { buildThreeToneVariants, matchChinglishAlert } from '../utils/bilingualBridgeEngine';
import {
  buildSentencePolarityForms,
  SentencePolarityMode,
} from '../utils/sentencePolarityEngine';
import { DialogueRolePlayStage } from './DialogueRolePlayStage';
import { INTEREST_STORY_DIALOGUES } from '../data/interestDialoguesAndToeic';
import { SelfRecordCompareButton } from './SelfRecordCompareButton';
import { useCardCustomOverride } from '../utils/cardCustomOverrides';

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
  onOpenBeginnerGuide?: () => void;
  cycleNumber?: number;
  daysLeft?: number;
  hoursLeft?: number;
  minutesLeft?: number;
  onRefreshQuestions?: () => void;
  disableGlobalShortcuts?: boolean;
  srsState?: SrsCardState;
  onRateMemory?: (lessonId: string, rating: MemoryRating) => void;
  viewportFitMode?: boolean;
  onGenerateDailyUnit?: () => Promise<boolean> | void;
  isGeneratingDailyUnit?: boolean;
  dailyGenerateCooldownSec?: number;
  isOffline?: boolean;
  dailyGenerateMessage?: string | null;
}

const LESSON_NOTES_STORAGE_KEY = 'fab_fse_lesson_notes';

function formatConciseUnitTitle(rawScenario: string, unitNumber: number): string {
  const cleaned = String(rawScenario ?? '')
    .trim()
    .replace(/^(單元\s*\d+\s*[·\-:：]\s*)+/g, '')
    .replace(/^🎬\s*/g, '')
    .replace(/【[^】]*】/g, '')
    .replace(/^(單元\s*\d+\s*[·\-:：]\s*)+/g, '')
    .replace(/^(?:實戰情境|情境|公開光學檢測|光學檢測|無塵室實戰|每日特訓)\s*[·:：\-—]*\s*/g, '')
    .replace(/^(?:公開光學檢測|光學檢測|無塵室)\s*[·:：\-—]*\s*/g, '')
    .replace(/^(單元\s*\d+\s*[·\-:：]\s*)+/g, '')
    .replace(/\s*[\(（][^\)）]*[\)）]/g, '')
    .trim();
  const cleanTitle = cleaned || '核心句型';
  return `單元 ${unitNumber} · ${cleanTitle}`;
}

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
  onOpenBeginnerGuide,
  cycleNumber = 18,
  onRefreshQuestions,
  disableGlobalShortcuts = false,
  srsState,
  onRateMemory,
  viewportFitMode = true,
  onGenerateDailyUnit,
  isGeneratingDailyUnit = false,
  dailyGenerateCooldownSec = 0,
  isOffline = false,
  dailyGenerateMessage = null,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isEnhancedPlaying, setIsEnhancedPlaying] = useState(false);
  const [isReadingMicroStory, setIsReadingMicroStory] = useState(false);
  const [showInlineDialogue, setShowInlineDialogue] = useState(false);
  const [isThreeSpeedPlaying, setIsThreeSpeedPlaying] = useState(false);
  const [threeSpeedStage, setThreeSpeedStage] = useState<number>(0);
  const [threeSpeedCountdown, setThreeSpeedCountdown] = useState<number | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [userTranscript, setUserTranscript] = useState<string | null>(null);
  const [speechMatch, setSpeechMatch] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);
  const [highlightSvo, setHighlightSvo] = useState<'subject' | 'action' | 'bridge' | 'object' | null>(null);
  const [lockedSvo, setLockedSvo] = useState<'subject' | 'action' | 'bridge' | 'object' | null>(null);
  const [isSvoAssembled, setIsSvoAssembled] = useState<boolean>(false);
  const [readingWordIndex, setReadingWordIndex] = useState<number | null>(null);
  const [isLevelPickerOpen, setIsLevelPickerOpen] = useState<boolean>(false);
  const [levelPickerFilter, setLevelPickerFilter] = useState<'all' | 'ai-daily'>('all');
  const [echoStage, setEchoStage] = useState<'idle' | 'listen' | 'echo' | 'speak' | 'confirm'>('idle');
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState<boolean>(false);
  const [showMemoryTrick, setShowMemoryTrick] = useState<boolean>(false);
  const [currentSpeed, setCurrentSpeed] = useState<number>(speechSpeed);
  const [annotationLevel, setAnnotationLevel] = useState<AnnotationLevel>(() => getStoredAnnotationLevel());
  const [isSlowStepReading, setIsSlowStepReading] = useState<boolean>(false);
  const [wrongQuizShakeKey, setWrongQuizShakeKey] = useState<string | null>(null);
  const [builderBurstKey, setBuilderBurstKey] = useState<number>(0);
  const [quizSubMode, setQuizSubMode] = useState<'quiz' | 'laser'>('quiz');
  const [fusionSubMode, setFusionSubMode] = useState<TrainingMethodId | 'echo'>('backchaining');
  const [polarityMode, setPolarityMode] = useState<SentencePolarityMode>('affirmative');
  const [draggedTileId, setDraggedTileId] = useState<string | null>(null);
  const [dragOverSlotIdx, setDragOverSlotIdx] = useState<number | null>(null);
  const audioActionBarRef = useRef<HTMLDivElement | null>(null);
  const [quizBurstKey, setQuizBurstKey] = useState<number>(0);
  const [lastSnappedSlotId, setLastSnappedSlotId] = useState<string | null>(null);
  const [unitSwitchFlashKey, setUnitSwitchFlashKey] = useState<number>(0);

  // Sync annotation level controlled by top-right Preferences Drawer
  useEffect(() => {
    const syncAnnotation = () => setAnnotationLevel(getStoredAnnotationLevel());
    window.addEventListener(ANNOTATION_LEVEL_CHANGED_EVENT, syncAnnotation);
    window.addEventListener('storage', syncAnnotation);
    return () => {
      window.removeEventListener(ANNOTATION_LEVEL_CHANGED_EVENT, syncAnnotation);
      window.removeEventListener('storage', syncAnnotation);
    };
  }, []);

  // Track automatic 0.75x slow reinforcement state for weak sentences (>= 2 weak marks)
  const [weakSlowReinforced, setWeakSlowReinforced] = useState<boolean>(() =>
    isWeakSlowReinforced(lesson.id)
  );
  useEffect(() => {
    const syncWeakState = () => setWeakSlowReinforced(isWeakSlowReinforced(lesson.id));
    syncWeakState();
    window.addEventListener(WEAK_SENTENCE_UPDATED_EVENT, syncWeakState);
    window.addEventListener('storage', syncWeakState);
    return () => {
      window.removeEventListener(WEAK_SENTENCE_UPDATED_EVENT, syncWeakState);
      window.removeEventListener('storage', syncWeakState);
    };
  }, [lesson.id]);

  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const drillSessionRef = useRef<number>(0);
  const drillTimerRef = useRef<any>(null);
  const isStartingSpeechRef = useRef<boolean>(false);
  const lastSpeechClickTimeRef = useRef<number>(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quizShakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moreActionsRef = useRef<HTMLDivElement | null>(null);
  const sentenceViewerRef = useRef<InteractiveSentenceViewerHandle | null>(null);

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
    playSuccess();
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
    playSnap();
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
  const {
    override: cardOverride,
    saveOverride: saveCardOverride,
    resetOverride: resetCardOverride,
  } = useCardCustomOverride(currentSentence.english);
  const [isEditingCardCopy, setIsEditingCardCopy] = useState(false);
  const [draftCustomZh, setDraftCustomZh] = useState('');
  const [draftCustomFabPhrase, setDraftCustomFabPhrase] = useState('');
  const effectiveCardChinese = cardOverride?.customZh || currentSentence.chinese;

  useEffect(() => {
    setIsEditingCardCopy(false);
  }, [lesson.id, activeSentenceIndex]);

  const activeComponents = getSentenceComponents(lesson, currentSentence);
  const activeMicroStory = getLessonMicroStory(lesson, currentSentence);

  const cancelActiveDrills = () => {
    drillSessionRef.current += 1;
    if (drillTimerRef.current) {
      clearTimeout(drillTimerRef.current);
      drillTimerRef.current = null;
    }
    setIsPlaying(false);
    setIsEnhancedPlaying(false);
    setIsReadingMicroStory(false);
    setIsThreeSpeedPlaying(false);
    setThreeSpeedStage(0);
    setThreeSpeedCountdown(null);
    setReadingWordIndex(null);
  };

  const handleListenMicroStory = async () => {
    if (isReadingMicroStory) {
      playSnap();
      cancelActiveDrills();
      stopAllSpeech();
      return;
    }
    if (!activeMicroStory) return;
    playSnap();
    isStartingSpeechRef.current = true;
    cancelActiveDrills();
    stopAllSpeech();
    unlockAudioContext();

    const myDrillId = ++drillSessionRef.current;
    const speechSessionId = beginSpeechSession();
    setIsReadingMicroStory(true);
    setTimeout(() => {
      isStartingSpeechRef.current = false;
    }, 60);

    const isAborted = () =>
      drillSessionRef.current !== myDrillId || !isSpeechSessionActive(speechSessionId);

    try {
      await speakAsync(activeMicroStory, 'zh-TW', 1.0, isAborted, 200);
      if (isAborted()) return;
      await sleepWithCancel(260, isAborted);
      if (isAborted()) return;
      if (currentSentence?.english) {
        await speakAsync(currentSentence.english, 'en-US', 0.75, isAborted, 180);
      }
      if (!isAborted()) {
        recordTodayActivity();
      }
    } finally {
      if (drillSessionRef.current === myDrillId) {
        setIsReadingMicroStory(false);
      }
    }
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
      setIsReadingMicroStory(false);
      setIsThreeSpeedPlaying(false);
      setThreeSpeedStage(0);
      setThreeSpeedCountdown(null);
      setReadingWordIndex(null);
    };
    window.addEventListener('fse-speech-interrupted', handleSpeechInterrupted);
    return () => {
      window.removeEventListener('fse-speech-interrupted', handleSpeechInterrupted);
    };
  }, []);

  useEffect(() => {
    cancelActiveDrills();
    stopAllSpeech();
    setActiveSentenceIndex(0);
    setSelectedAnswers({});
    setUserTranscript(null);
    setSpeechMatch(null);
    setIsMoreActionsOpen(false);
    setUnitSwitchFlashKey((k) => k + 1);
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
      stopAllSpeech();
    };
  }, [lesson.id]);

  // Escape & outside-click handling for internal popovers & note modal
  useEffect(() => {
    if (!isNoteModalOpen && !isLevelPickerOpen && !isMoreActionsOpen) return;
    const handleOverlayKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isNoteModalOpen) {
          setIsNoteModalOpen(false);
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
    };
    window.addEventListener('keydown', handleOverlayKey);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('keydown', handleOverlayKey);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isNoteModalOpen, isLevelPickerOpen, isMoreActionsOpen]);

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

  const markLessonCompleted = () => {
    if (onMarkVisited && lesson.id) {
      onMarkVisited(lesson.id);
    }
    recordTodayActivity(1);
  };

  const handleSelectSentencePattern = (targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= allSentences.length) return;
    playSnap();
    cancelActiveDrills();
    stopAllSpeech();
    setActiveSentenceIndex(targetIdx);
    setReadingWordIndex(null);
    setUserTranscript(null);
    setSpeechScore(null);
  };

  const handleSentenceProgress = (payload: SpeechProgressPayload, sessionEpoch: number, audioSessionId?: number) => {
    if (drillSessionRef.current !== sessionEpoch) return;
    if (typeof audioSessionId === 'number' && !isSpeechSessionActive(audioSessionId)) return;
    setReadingWordIndex(payload.wordIndex >= 0 ? payload.wordIndex : null);
  };

  // Uses Cloud HD + Native Fallback Speech Engine (Unified stopAllSpeech + Single Global Session Token)
  const handleListenSpeech = (customSpeed?: number, targetText?: string, forceRestart: boolean = false) => {
    const now = Date.now();
    const isRapidBurst = now - lastSpeechClickTimeRef.current < 260;
    lastSpeechClickTimeRef.current = now;

    if (!forceRestart && !isRapidBurst && (isPlaying || isThreeSpeedPlaying)) {
      cancelActiveDrills();
      stopAllSpeech();
      return;
    }

    isStartingSpeechRef.current = true;
    try {
      cancelActiveDrills();
      stopAllSpeech();
      const audioSessionId = beginSpeechSession();
      if (!isRapidBurst) {
        triggerHapticClick();
      }
      const mySession = ++drillSessionRef.current;
      setIsPlaying(true);
      setIsEnhancedPlaying(false);
      const shouldWeakSlowRepeat = !targetText && !customSpeed && isWeakSlowReinforced(lesson.id);
      const effectiveSpeed = customSpeed || (shouldWeakSlowRepeat ? WEAK_SLOW_RATE : !targetText && srsState?.needsGentleSlow ? 0.75 : currentSpeed);

      // 若使用者於語音中心開啟「台英雙語對照教學」，點擊主發音鈕自動執行中英雙語導讀
      if (!targetText && getPreferredAccentMode() === 'tw_mandarin_bilingual') {
        speakBilingualLesson(
          currentSentence.english,
          currentSentence.chinese,
          effectiveSpeed,
          () => {
            if (drillSessionRef.current === mySession && isSpeechSessionActive(audioSessionId)) {
              setIsPlaying(false);
              setIsEnhancedPlaying(false);
              setReadingWordIndex(null);
              markLessonCompleted();
            }
          },
          (payload) => handleSentenceProgress(payload, mySession, audioSessionId)
        );
        return;
      }

      const finishMainSpeech = () => {
        if (drillSessionRef.current === mySession && isSpeechSessionActive(audioSessionId)) {
          setIsPlaying(false);
          setIsEnhancedPlaying(false);
          setReadingWordIndex(null);
          triggerHapticPhraseComplete();
          markLessonCompleted();
          if (!targetText) {
            triggerFloatingFeedback({
              text: shouldWeakSlowRepeat ? '0.75x 慢速雙遍完成' : '+1 朗讀完成',
              targetEl: audioActionBarRef.current,
              variant: 'cyan',
            });
          }
        }
      };

      speakEnglish(
        targetText || currentSentence.english,
        effectiveSpeed,
        () => {
          if (drillSessionRef.current !== mySession || !isSpeechSessionActive(audioSessionId)) return;
          if (shouldWeakSlowRepeat) {
            // 弱句自動慢速強化：以 0.75x 自動多播 1 次加深聽覺記憶
            drillTimerRef.current = setTimeout(() => {
              drillTimerRef.current = null;
              if (drillSessionRef.current !== mySession || !isSpeechSessionActive(audioSessionId)) return;
              speakEnglish(
                currentSentence.english,
                WEAK_SLOW_RATE,
                finishMainSpeech,
                undefined,
                100,
                false,
                (payload) => handleSentenceProgress(payload, mySession, audioSessionId)
              );
            }, 380);
            return;
          }
          finishMainSpeech();
        },
        undefined,
        100,
        false,
        (payload) => handleSentenceProgress(payload, mySession, audioSessionId)
      );
    } finally {
      isStartingSpeechRef.current = false;
    }
  };

  // ⚡ 強化發音：以 0.78x 慢速重音音節清晰咬字朗讀 (Unified stopAllSpeech guarded)
  const handleListenEnhancedPronunciation = () => {
    const now = Date.now();
    const isRapidBurst = now - lastSpeechClickTimeRef.current < 260;
    lastSpeechClickTimeRef.current = now;

    if (!isRapidBurst && isPlaying && isEnhancedPlaying) {
      cancelActiveDrills();
      stopAllSpeech();
      return;
    }

    isStartingSpeechRef.current = true;
    try {
      cancelActiveDrills();
      stopAllSpeech();
      const audioSessionId = beginSpeechSession();
      if (!isRapidBurst) {
        triggerHapticClick();
      }
      const mySession = ++drillSessionRef.current;
      setIsPlaying(true);
      setIsEnhancedPlaying(true);
      speakEnhancedPronunciation(
        currentSentence.english,
        0.78,
        () => {
          if (drillSessionRef.current === mySession && isSpeechSessionActive(audioSessionId)) {
            setIsPlaying(false);
            setIsEnhancedPlaying(false);
            setReadingWordIndex(null);
            triggerHapticPhraseComplete();
            markLessonCompleted();
          }
        },
        1.05,
        (payload) => handleSentenceProgress(payload, mySession, audioSessionId)
      );
    } finally {
      isStartingSpeechRef.current = false;
    }
  };

  // 雙語對照朗讀（中文情境釋義 + 晶圓廠英文句子）
  const handleListenBilingual = () => {
    const now = Date.now();
    const isRapidBurst = now - lastSpeechClickTimeRef.current < 260;
    lastSpeechClickTimeRef.current = now;

    if (!isRapidBurst && (isPlaying || isThreeSpeedPlaying)) {
      cancelActiveDrills();
      stopAllSpeech();
      return;
    }

    isStartingSpeechRef.current = true;
    try {
      cancelActiveDrills();
      stopAllSpeech();
      const audioSessionId = beginSpeechSession();
      if (!isRapidBurst) {
        triggerHapticClick();
      }
      const mySession = ++drillSessionRef.current;
      setIsPlaying(true);
      setIsEnhancedPlaying(false);
      speakBilingualLesson(
        currentSentence.english,
        currentSentence.chinese,
        currentSpeed,
        () => {
          if (drillSessionRef.current === mySession && isSpeechSessionActive(audioSessionId)) {
            setIsPlaying(false);
            setIsEnhancedPlaying(false);
            setReadingWordIndex(null);
            markLessonCompleted();
          }
        },
        (payload) => handleSentenceProgress(payload, mySession, audioSessionId)
      );
    } finally {
      isStartingSpeechRef.current = false;
    }
  };

  // 🔁 三段加速跟讀特訓：0.7x 慢讀 (停2s跟唸) → 0.85x 順口 (停2s) → 1.0x 原速 (停2s)，附即時進度條
  const handleListenThreeSpeedDrill = async () => {
    const now = Date.now();
    const isRapidBurst = now - lastSpeechClickTimeRef.current < 260;
    lastSpeechClickTimeRef.current = now;

    if (!isRapidBurst && isThreeSpeedPlaying) {
      cancelActiveDrills();
      stopAllSpeech();
      return;
    }

    isStartingSpeechRef.current = true;
    let mySession = 0;
    let audioSessionId = 0;
    try {
      cancelActiveDrills();
      stopAllSpeech();
      audioSessionId = beginSpeechSession();
      if (!isRapidBurst) {
        triggerHapticClick();
      }
      mySession = ++drillSessionRef.current;
      setIsThreeSpeedPlaying(true);
      setIsPlaying(true);
      setThreeSpeedStage(1);
      setThreeSpeedCountdown(null);
    } finally {
      isStartingSpeechRef.current = false;
    }

    const isAborted = () =>
      drillSessionRef.current !== mySession || !isSpeechSessionActive(audioSessionId);
    const target = currentSentence.english;
    const stages: Array<{ stage: 1 | 2 | 3; rate: number }> = [
      { stage: 1, rate: 0.65 },
      { stage: 2, rate: 0.75 },
      { stage: 3, rate: 0.9 },
    ];

    try {
      for (const s of stages) {
        if (isAborted()) return;
        setThreeSpeedStage(s.stage);
        setThreeSpeedCountdown(null);
        await speakAsync(target, 'en-US', s.rate, isAborted, 180);
        if (isAborted()) return;

        for (let sec = 2; sec >= 1; sec--) {
          if (isAborted()) return;
          setThreeSpeedCountdown(sec);
          await sleepWithCancel(1000, isAborted);
        }
        if (isAborted()) return;
        setThreeSpeedCountdown(null);
      }

      if (!isAborted()) {
        setIsThreeSpeedPlaying(false);
        setIsPlaying(false);
        setThreeSpeedStage(0);
        setThreeSpeedCountdown(null);
        setReadingWordIndex(null);
        playSuccess();
        triggerHapticPhraseComplete();
        markLessonCompleted();
        triggerFloatingFeedback({
          text: '✨ 三段加速完成 +1 熟練',
          targetEl: audioActionBarRef.current,
          variant: 'gold',
          starburst: true,
        });
      }
    } catch {
      if (drillSessionRef.current === mySession) {
        setIsThreeSpeedPlaying(false);
        setIsPlaying(false);
        setThreeSpeedStage(0);
        setThreeSpeedCountdown(null);
      }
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
          playSuccess();
          triggerHapticPhraseComplete();
          markLessonCompleted();
        } else {
          setSpeechMatch(false);
          playError();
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
    playSnap();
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
      deltaX <= -60 && onNextLesson
        ? 'next'
        : deltaX >= 60 && onPrevLesson
        ? 'prev'
        : null;

    if (readyDir && !hasTriggeredThresholdVibrateRef.current) {
      hasTriggeredThresholdVibrateRef.current = true;
      triggerHapticPulse(10);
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

    // Responsive > 60px horizontal drag (or brisk flick) to switch prev/next lesson
    const isValidDrag = Math.abs(deltaX) >= 60 && Math.abs(deltaY) < 72;
    const isValidQuickFlick = Math.abs(deltaX) >= 48 && elapsedMs <= 240 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5;

    if (isValidDrag || isValidQuickFlick) {
      if (deltaX < 0 && onNextLesson) {
        triggerHapticPulse(16);
        playSnap();
        triggerSwipeFlash('next');
        onNextLesson();
      } else if (deltaX > 0 && onPrevLesson) {
        triggerHapticPulse(16);
        playSnap();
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
    playSnap();
    setSelectedAnswers({});
    try {
      localStorage.removeItem(quizStorageKey);
    } catch {}
    if (onRefreshQuestions) {
      onRefreshQuestions();
    }
  };

  // Escape closes Level Picker modal
  useEffect(() => {
    if (!isLevelPickerOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsLevelPickerOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isLevelPickerOpen]);

  // Always-fresh refs for global keyboard shortcuts (Space / ArrowLeft / ArrowRight / 1-2-3 synced with tab state)
  const shortcutHandlersRef = useRef({
    handleListenSpeech,
    handleSelectSentencePattern,
    onPrevLesson,
    onNextLesson,
    onToggleBookmark,
    lesson,
    isBookmarked,
    showBookmarkToast,
    allSentencesLength: allSentences.length,
  });
  shortcutHandlersRef.current = {
    handleListenSpeech,
    handleSelectSentencePattern,
    onPrevLesson,
    onNextLesson,
    onToggleBookmark,
    lesson,
    isBookmarked,
    showBookmarkToast,
    allSentencesLength: allSentences.length,
  };

  // Desktop keyboard shortcuts (Space, S, 1/2/3, ArrowLeft/ArrowRight, F) when no input/modal is active
  useEffect(() => {
    if (disableGlobalShortcuts || isNoteModalOpen || isLevelPickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const activeElement = document.activeElement as HTMLElement | null;
      const isEditable = (el: HTMLElement | null) =>
        Boolean(
          el &&
            (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) ||
              el.isContentEditable ||
              el.getAttribute('role') === 'textbox')
        );
      if (isEditable(target) || isEditable(activeElement)) {
        return;
      }

      const h = shortcutHandlersRef.current;
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (activeElement && activeElement.tagName === 'BUTTON') {
          activeElement.blur();
        }
        h.handleListenSpeech();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        sentenceViewerRef.current?.toggleStepReading();
      } else if (e.key === '1' || e.key === '2' || e.key === '3') {
        const targetIdx = Number(e.key) - 1;
        if (targetIdx >= 0 && targetIdx < h.allSentencesLength) {
          e.preventDefault();
          h.handleSelectSentencePattern(targetIdx);
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        playSnap();
        h.onToggleBookmark(h.lesson);
        h.showBookmarkToast(!h.isBookmarked, h.lesson.scenario);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disableGlobalShortcuts, isNoteModalOpen, isLevelPickerOpen]);

  const handleSelectAnswer = (qIdx: number, optIdx: number, targetEl?: HTMLElement | null) => {
    const nextAnswers = { ...selectedAnswers, [qIdx]: optIdx };
    setSelectedAnswers(nextAnswers);
    try {
      localStorage.setItem(quizStorageKey, JSON.stringify(nextAnswers));
    } catch {}

    const q = practiceQuestions[qIdx];
    if (q && optIdx === q.correctIndex) {
      playSuccess();
      triggerHapticPhraseComplete();
      recordLessonCorrectAnswer(lesson.id);
      recordWeakCorrectAnswer(lesson.id);
      markLessonCompleted();
      const allAnswered = Object.keys(nextAnswers).length === practiceQuestions.length;
      const allCorrect =
        allAnswered &&
        practiceQuestions.every((pq, idx) => nextAnswers[idx] === pq.correctIndex);
      triggerFloatingFeedback({
        text: allCorrect ? '✨ 滿分通關! +1 熟練' : '+1 熟練',
        targetEl: targetEl ?? null,
        variant: allCorrect ? 'gold' : 'emerald',
        starburst: allCorrect,
      });
      if (allCorrect) {
        setQuizBurstKey((k) => k + 1);
      }
    } else {
      playSnap();
      recordLessonMistake(lesson.id);
      setWrongQuizShakeKey(`${qIdx}-${optIdx}`);
      setHighlightSvo('action');
      if (quizShakeTimerRef.current) clearTimeout(quizShakeTimerRef.current);
      quizShakeTimerRef.current = setTimeout(() => {
        quizShakeTimerRef.current = null;
        setWrongQuizShakeKey(null);
        setHighlightSvo(null);
      }, 450);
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
          lookupWordDefinitionWithContext(w, currentSentence.english)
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
  const hasExplicitBridge = Boolean(activeComponents.bridge && activeComponents.bridge.trim());
  const isLinkingAction = /^(is|are|was|were|looks|look|seems|seem|stays|stay|becomes|become)$/i.test(
    (actionDetails.english || '').trim()
  );
  const bridgeDetails = hasExplicitBridge
    ? getComponentDetails(activeComponents.bridge, '指定那台 / 連接橋樑')
    : { english: '', chinese: '', kk: '', zhuyin: '', homophone: '' };
  const objectDetails = getComponentDetails(
    activeComponents.object,
    isLinkingAction ? '機台當前狀態' : '機台 / 被處理對象'
  );
  const rawMemoryTrick = currentSentence.memoryTrick || lesson.memory_trick || '';
  const isCorruptedLegacyTrick = /接著做動作「(the|a|an|to|for)」/i.test(rawMemoryTrick);
  const activeMemoryTrick = isCorruptedLegacyTrick
    ? `祈使句口訣：直接做動作「${actionDetails.english}」${bridgeDetails.english ? ` → 橋樑「${bridgeDetails.english}」` : ''} → 目標「${objectDetails.english}」，諧音連讀 ${[actionDetails.homophone, bridgeDetails.homophone, objectDetails.homophone].filter(Boolean).join(' → ')}！`
    : rawMemoryTrick;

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
  const [builderExpectedHintId, setBuilderExpectedHintId] = useState<string | null>(null);

  useEffect(() => {
    setBuilderSelectedOrder([]);
    setBuilderErrorTile(null);
    setBuilderExpectedHintId(null);
    setLockedSvo(null);
    setHighlightSvo(null);
    setIsSvoAssembled(false);
    setEchoStage('idle');
    setPolarityMode('affirmative');
  }, [lesson.id, activeSentenceIndex]);

  // 切換右側分頁 / 4.變換子模式 / 句型時強制歸零水平捲動，防止任何卡片水平偏移裁切
  useEffect(() => {
    if (cardContainerRef.current && cardContainerRef.current.scrollLeft !== 0) {
      cardContainerRef.current.scrollLeft = 0;
    }
  }, [activeDetailTab, fusionSubMode, activeSentenceIndex, lesson.id]);

  type SvoTileItem = {
    id: 's' | 'v' | 'b' | 'o';
    text: string;
    chinese: string;
    zhuyin: string;
    homophone: string;
    label: string;
    role: string;
    color: string;
    svoRole: 'subject' | 'action' | 'bridge' | 'object';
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
            label: '主角',
            role: '誰在做動作',
            color: 'border-slate-800 border-l-2 border-l-sky-400/60 bg-slate-900/90 text-slate-100',
            svoRole: 'subject' as const
          }
        ]
      : []),
    {
      id: 'v',
      text: actionDetails.english,
      chinese: actionDetails.chinese,
      zhuyin: actionDetails.zhuyin,
      homophone: actionDetails.homophone,
      label: '動作',
      role: '做什麼維修動作',
      color: 'border-slate-800 border-l-2 border-l-rose-400/60 bg-slate-900/90 text-slate-100',
      svoRole: 'action'
    },
    ...(hasExplicitBridge
      ? [
          {
            id: 'b' as const,
            text: bridgeDetails.english,
            chinese: bridgeDetails.chinese,
            zhuyin: bridgeDetails.zhuyin,
            homophone: bridgeDetails.homophone,
            label: '橋樑',
            role: '連接詞 / 指定那台',
            color: 'border-slate-800 border-l-2 border-l-indigo-400/60 bg-slate-900/90 text-slate-100',
            svoRole: 'bridge' as const
          }
        ]
      : []),
    {
      id: 'o',
      text: objectDetails.english,
      chinese: objectDetails.chinese,
      zhuyin: objectDetails.zhuyin,
      homophone: objectDetails.homophone,
      label: isLinkingAction ? '狀態' : '東西',
      role: isLinkingAction ? '機台或元件的目前狀態' : '被處理的機台零件',
      color: 'border-slate-800 border-l-2 border-l-emerald-400/60 bg-slate-900/90 text-slate-100',
      svoRole: 'object'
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

  const handleTileClick = (tileId: string, targetEl?: HTMLElement | null) => {
    const clickedTile = targetSvoTiles.find((t) => t.id === tileId);
    if (clickedTile) {
      speakEnglish(clickedTile.text, 0.82);
    }
    if (builderSelectedOrder.includes(tileId)) return;
    const currentStep = builderSelectedOrder.length;
    const expected = targetSvoTiles[currentStep];

    if (expected && expected.id === tileId) {
      playSnap();
      setBuilderErrorTile(null);
      setBuilderExpectedHintId(null);
      setLastSnappedSlotId(tileId);
      const next = [...builderSelectedOrder, tileId];
      setBuilderSelectedOrder(next);
      const completed = next.length === targetSvoTiles.length;
      triggerFloatingFeedback({
        text: completed ? '✨ 完美拆解!' : '+1 熟練',
        targetEl: targetEl ?? null,
        variant: 'gold',
        starburst: completed,
      });
      if (completed) {
        playSuccess();
        triggerHapticPhraseComplete();
        setBuilderBurstKey((k) => k + 1);
        recordLessonCorrectAnswer(lesson.id);
        recordWeakCorrectAnswer(lesson.id);
        markLessonCompleted();
      }
    } else {
      playSnap();
      recordLessonMistake(lesson.id, clickedTile?.text);
      setBuilderErrorTile(tileId);
      if (expected) {
        setBuilderExpectedHintId(expected.id);
        setHighlightSvo(expected.svoRole);
      }
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      errorTimerRef.current = setTimeout(() => {
        errorTimerRef.current = null;
        setBuilderErrorTile(null);
        setBuilderExpectedHintId(null);
        setHighlightSvo(null);
      }, 2400);
    }
  };

  const handleBuilderSlotDrop = (slotIdx: number, tileId: string, targetEl?: HTMLElement | null) => {
    setDragOverSlotIdx(null);
    setDraggedTileId(null);
    if (!tileId || builderSelectedOrder.includes(tileId)) return;
    const expectedAtNext = targetSvoTiles[builderSelectedOrder.length];
    const expectedAtSlot = targetSvoTiles[slotIdx];
    // Allow dropping onto the next open slot OR the tile's exact matching slot when it is next in order
    if (expectedAtNext && expectedAtNext.id === tileId && (slotIdx === builderSelectedOrder.length || expectedAtSlot?.id === tileId)) {
      handleTileClick(tileId, targetEl);
    } else {
      // Wrong slot or wrong order -> 240ms shake & bounce back
      handleTileClick(tileId, targetEl);
    }
  };

  const handleResetBuilder = () => {
    playSnap();
    setBuilderSelectedOrder([]);
    setBuilderErrorTile(null);
    setBuilderExpectedHintId(null);
    setLastSnappedSlotId(null);
  };

  const handleSpotlightMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mouse-x', `${Math.round(e.clientX - rect.left)}px`);
    el.style.setProperty('--mouse-y', `${Math.round(e.clientY - rect.top)}px`);
  };

  const conciseUnitTitle = formatConciseUnitTitle(
    lesson.scenario,
    typeof currentIndex === 'number' ? currentIndex + 1 : 1
  );

  return (
    <div
      ref={cardContainerRef}
      onMouseMove={handleSpotlightMove}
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
      className={`spotlight-card bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl flex flex-col text-slate-100 relative overflow-x-clip overflow-y-hidden backdrop-blur-sm w-full max-w-full min-w-0 shrink-strict touch-pan-y ${
        viewportFitMode ? 'lg:flex-1 lg:min-h-0 lg:overflow-y-hidden' : ''
      }`}
    >
      {/* 200ms Optical Top Scan Flash on Unit Switch (clipped in own layer so translateX never expands scrollWidth) */}
      {unitSwitchFlashKey > 0 && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-30" aria-hidden="true">
          <div key={unitSwitchFlashKey} className="unit-scan-flash" />
        </div>
      )}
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
      {/* Compact Single-Row Header (~40px): Concise Unit Title + ✓ + ★ + Level Picker + More */}
      <div className="px-3 py-1.5 bg-slate-950 border-b border-slate-800/90 shrink-0 relative z-50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <h3
              className="text-xs sm:text-[13px] font-black focus-en leading-snug truncate min-w-0"
              title={lesson.scenario}
            >
              {formatConciseUnitTitle(lesson.scenario, (currentIndex ?? 0) + 1)}
            </h3>
            {(lesson.isAiDaily || lesson.dailyTag) && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/45 text-amber-200 text-[10px] font-black whitespace-nowrap shrink-0"
                title={lesson.weekdayTheme ? `AI 每日主題：${lesson.weekdayTheme}` : '今日精選新單元'}
              >
                {(lesson.dailyTag || '今日新句').replace(/^✨\s*/, '')}
              </span>
            )}
            {isVisited && (
              <span
                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 shrink-0"
                title="已完成本單元練習"
                aria-label="已完成本單元"
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
            )}
            <button
              type="button"
              aria-pressed={isBookmarked}
              onClick={() => {
                playSnap();
                onToggleBookmark(lesson);
                showBookmarkToast(!isBookmarked, lesson.scenario);
              }}
              className={`p-1 rounded-md transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isBookmarked
                  ? 'text-amber-400 hover:bg-amber-400/15'
                  : 'text-slate-500 hover:text-amber-300 hover:bg-slate-800/80'
              }`}
              title={isBookmarked ? '取消收藏 (F)' : '加入收藏 (F)'}
              aria-label={isBookmarked ? '取消收藏' : '加入收藏'}
            >
              <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-400 text-amber-400' : ''}`} />
            </button>
          </div>

          {/* Minimalist Header Actions: Level Picker + More Menu */}
          <div ref={moreActionsRef} className="flex items-center gap-1.5 shrink-0 relative z-50">
            {typeof currentIndex === 'number' && typeof totalLessons === 'number' && (
              <button
                type="button"
                aria-expanded={isLevelPickerOpen}
                onClick={() => {
                  playSnap();
                  setIsLevelPickerOpen((prev) => !prev);
                }}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold tabular-nums transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap shrink-0 select-none ${
                  isLevelPickerOpen
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-amber-300 border-slate-700'
                }`}
                title="展開關卡快速跳轉"
              >
                <LayoutGrid className={`w-3 h-3 shrink-0 pointer-events-none ${isLevelPickerOpen ? 'text-slate-950' : 'text-amber-400'}`} />
                <span className="pointer-events-none">選關 {currentIndex + 1}/{totalLessons}</span>
                <span className="text-[10px] pointer-events-none">{isLevelPickerOpen ? '▴' : '▾'}</span>
              </button>
            )}

            <button
              type="button"
              aria-expanded={isMoreActionsOpen}
              onClick={() => {
                playSnap();
                setIsMoreActionsOpen((prev) => !prev);
              }}
              className={`min-h-[30px] px-2.5 py-0.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
                isMoreActionsOpen
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border-slate-700'
              }`}
              title="更多操作與快捷鍵"
            >
              <SlidersHorizontal className="w-3 h-3 shrink-0" />
              <span>更多</span>
            </button>

            {isMoreActionsOpen && (
              <div
                role="menu"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute right-0 top-10 z-50 w-56 bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-1.5 space-y-1 isolate"
              >
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreActionsOpen(false);
                      handleListenBilingual();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-800 text-slate-200 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer text-left whitespace-nowrap"
                  >
                    <span className="flex items-center gap-2">
                      <Headphones className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>雙語朗讀</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">中+英</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreActionsOpen(false);
                      handleListenEnhancedPronunciation();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-800 text-emerald-300 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer text-left whitespace-nowrap"
                  >
                    <span className="flex items-center gap-2">
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>強化咬字</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">0.78x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreActionsOpen(false);
                      playSnap();
                      setTempNoteText(currentLessonNote);
                      setIsNoteModalOpen(true);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-800 text-amber-300 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer text-left whitespace-nowrap"
                  >
                    <span className="flex items-center gap-2">
                      <StickyNote className="w-3.5 h-3.5 shrink-0" />
                      <span>{currentLessonNote ? '編輯筆記' : '新增筆記'}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreActionsOpen(false);
                      handleCopy();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-800 text-slate-200 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer text-left whitespace-nowrap"
                  >
                    <span className="flex items-center gap-2">
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                      <span>{copied ? '已複製' : '複製句型'}</span>
                    </span>
                  </button>

                  {/* 桌面鍵盤快捷鍵精簡提示 */}
                  <div className="mt-1 pt-2 px-2 pb-1 border-t border-slate-800 space-y-1 text-[10px] font-mono text-slate-400">
                    <div className="flex items-center gap-1 text-amber-300/90 font-bold mb-1">
                      <Keyboard className="w-3 h-3 shrink-0" />
                      <span>快捷鍵</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>朗讀 / 停止</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">Space</kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>逐字慢讀</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">S</kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>句型 1~3</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">1 / 2 / 3</kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>上下關卡</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">← / →</kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>收藏</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200">F</kbd>
                    </div>
                  </div>
                </div>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Integrated Balanced Grid (Viewport-Fit Internal Scroll on lg+) */}
      <div
        className={`p-2.5 sm:p-3 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch min-w-0 max-w-full overflow-x-hidden ${
          viewportFitMode ? 'lg:flex-1 lg:min-h-0 lg:overflow-hidden' : ''
        }`}
      >
        
        {/* Left Column: Active Sentence Hero Display & Speech Player */}
        <div className="lg:col-span-6 flex flex-col gap-2 min-w-0 max-w-full overflow-x-hidden h-full min-h-0">
          <div className="bg-slate-950/90 rounded-xl border border-slate-800 flex flex-col relative min-w-0 max-w-full flex-1 min-h-0 justify-between overflow-hidden">
            {/* Pinned Sentence Switcher (Direct button active styles, zero layoutId misalignment) */}
            <div className="px-3 pt-2 pb-1.5 border-b border-slate-800/80 shrink-0 min-w-0 max-w-full">
              <div className="flex items-center justify-between bg-slate-900/80 p-0.5 rounded-lg border border-slate-800/90 gap-1 w-full max-w-full min-w-0">
                {allSentences.map((s, idx) => {
                  const isCurSentence = activeSentenceIndex === idx;
                  return (
                    <button
                      key={s.id || idx}
                      type="button"
                      onClick={() => handleSelectSentencePattern(idx)}
                      className={`flex-1 py-1.5 px-2 rounded-md text-xs transition-colors duration-150 cursor-pointer text-center whitespace-nowrap truncate min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        isCurSentence
                          ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                          : 'font-bold text-slate-300 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      <span>{s.tag.replace(/\s*\([^)]*\)/g, '')}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Middle Learning Content (Left Column — always overflow-y-auto so enlarged study font never clips) */}
            <div className="px-3 py-2 flex flex-col gap-2 flex-1 min-h-0 min-w-0 max-w-full overflow-y-auto overflow-x-hidden scrollbar-thin relative">
            {weakSlowReinforced && (
              <div className="flex justify-end -mb-1">
                <span
                  data-testid="lesson-weak-slow-badge"
                  title="此句累計標記再練 2 次以上：自動以 0.75x 慢速播放並多播 1 次；點「秒懂」或答對 2 次即自動恢復原速"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/45 text-amber-300 text-xs font-bold"
                >
                  <Gauge className="w-3 h-3 shrink-0" />
                  <span>慢速強化中</span>
                </span>
              </div>
            )}
            {/* Active English Sentence Display (3D Flip Self-Test built directly into Hero Card) */}
            <motion.div
              key={`${lesson.id}-${activeSentenceIndex}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className="w-full"
            >
              <InteractiveSentenceViewer
                ref={sentenceViewerRef}
                sentence={currentSentence.english}
                chinese={effectiveCardChinese}
                phonetic={currentSentence.phonetic}
                mandarinPhonetic={currentSentence.mandarinPhonetic || getMandarinPhoneticFromSentence(currentSentence.english, currentSentence.phonetic)}
                components={activeComponents}
                highlightSvo={highlightSvo || lockedSvo}
                onSelectSvoRole={(role) => setHighlightSvo(role)}
                activeReadingWordIndex={readingWordIndex}
                speechSpeed={currentSpeed}
                annotationLevel={annotationLevel}
                onStepReadingChange={setIsSlowStepReading}
                onFlipRevealSpeak={() => handleListenSpeech(undefined, undefined, true)}
                showInlineChinese
              />

              {/* 自訂廠區慣用說法顯示 + 極簡 3 秒自錄對比與角落微調工具列 */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-0.5">
                <div className="min-w-0 flex-1">
                  {cardOverride?.customFabPhrase && !isEditingCardCopy && (
                    <span className="text-xs font-bold text-cyan-300">
                      廠區慣用：{cardOverride.customFabPhrase}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                  <SelfRecordCompareButton english={currentSentence.english} compact />
                  <button
                    type="button"
                    data-testid="lesson-card-inline-edit-btn"
                    onClick={() => {
                      playSnap();
                      setDraftCustomZh(cardOverride?.customZh || currentSentence.chinese);
                      setDraftCustomFabPhrase(cardOverride?.customFabPhrase || '');
                      setIsEditingCardCopy((prev) => !prev);
                    }}
                    title={cardOverride ? '編輯自訂微調（已覆蓋預設）' : '微調這句中文解釋或廠區慣用說法'}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                      cardOverride || isEditingCardCopy
                        ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                        : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Pencil className="w-3 h-3 shrink-0" />
                    <span>{cardOverride ? '已微調' : '微調'}</span>
                  </button>
                </div>
              </div>

              {isEditingCardCopy && (
                <div className="mt-2 rounded-xl bg-slate-950/95 border border-amber-400/45 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-amber-300">
                      就地微調卡片（自動存本機並併入 JSON／同步碼備份）
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingCardCopy(false)}
                      aria-label="關閉卡片微調"
                      className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={draftCustomZh}
                    onChange={(e) => setDraftCustomZh(e.target.value)}
                    placeholder="自訂中文解釋（留空則還原系統預設）"
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={draftCustomFabPhrase}
                    onChange={(e) => setDraftCustomFabPhrase(e.target.value)}
                    placeholder="自訂廠區慣用說法或個人備註（選填）"
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-cyan-200 placeholder-slate-500 outline-none focus:border-cyan-400"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    {cardOverride && (
                      <button
                        type="button"
                        onClick={() => {
                          playSnap();
                          resetCardOverride();
                          setIsEditingCardCopy(false);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 shrink-0" />
                        <span>還原預設</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        playSnap();
                        saveCardOverride({
                          customZh: draftCustomZh.trim() === currentSentence.chinese.trim() ? '' : draftCustomZh,
                          customFabPhrase: draftCustomFabPhrase,
                        });
                        setIsEditingCardCopy(false);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>儲存覆蓋</span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>

            {/* Unified Pronunciation Phonetics Panel (Chinese translation is now pinned directly below the English Hero sentence above) */}
            <div className="w-full bg-slate-900/75 border border-slate-800/90 rounded-xl overflow-hidden divide-y divide-slate-800/70">
              {/* Phonetic Pronunciation Rows */}
              {annotationLevel === 'raw' && (
                <div className="px-3 py-2 text-[11px] font-mono text-slate-400 bg-slate-950/60">
                  實戰裸讀 · 點擊上方單字查看 KK、注音與詞義
                </div>
              )}
              {annotationLevel !== 'raw' && (() => {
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
                    {/* KK音標 - full 與 kk 模式顯示 (.font-phonetic) */}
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
                        className="flex items-start sm:items-center gap-2 px-2.5 py-1.5 bg-slate-950/40 hover:bg-slate-900/70 transition-colors cursor-pointer min-w-0"
                      >
                        <span className="w-10 text-center py-0.5 rounded bg-slate-800 text-amber-300 text-[10px] font-bold shrink-0 border border-slate-700 leading-none mt-0.5 sm:mt-0">
                          KK
                        </span>
                        <div className="focus-zh font-phonetic study-phonetic font-medium flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0 flex-1 select-text">
                          {kkGroups.map((grp, gIdx) => (
                            <React.Fragment key={gIdx}>
                              <span className="inline-block break-words">
                                {grp}
                              </span>
                              {gIdx < kkGroups.length - 1 && (
                                <span className="text-slate-600 font-normal">｜</span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 注音諧音 - 僅新手全開 (full) 顯示 (第三焦點 #94A3B8) */}
                    {annotationLevel === 'full' && zhuyinGroups.length > 0 && (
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
                        className="flex items-start sm:items-center gap-2 px-2.5 py-1.5 bg-slate-950/30 hover:bg-slate-900/70 transition-colors cursor-pointer min-w-0"
                      >
                        <span className="w-10 text-center py-0.5 rounded bg-slate-800 focus-aux text-[10px] font-bold shrink-0 border border-slate-700 leading-none mt-0.5 sm:mt-0">
                          注音
                        </span>
                        <div className="focus-aux font-sans study-aux font-medium tracking-wide flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0 flex-1 select-text">
                          {zhuyinGroups.map((grp, gIdx) => (
                            <React.Fragment key={gIdx}>
                              <span className="inline-block break-words">
                                {gIdx === 0 ? `【 ${grp}` : grp}
                                {gIdx === zhuyinGroups.length - 1 ? ' 】' : ''}
                              </span>
                              {gIdx < zhuyinGroups.length - 1 && (
                                <span className="text-slate-600 font-normal">｜</span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 中文諧音 - 僅新手全開 (full) 顯示 (第三焦點 #94A3B8) */}
                    {annotationLevel === 'full' && homophoneGroups.length > 0 && (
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
                        className="flex items-start sm:items-center gap-2 px-2.5 py-1.5 bg-slate-950/20 hover:bg-slate-900/70 transition-colors cursor-pointer min-w-0"
                      >
                        <span className="w-10 text-center py-0.5 rounded bg-slate-800 focus-aux text-[10px] font-bold shrink-0 border border-slate-700 leading-none mt-0.5 sm:mt-0">
                          諧音
                        </span>
                        <div className="focus-aux font-sans study-aux font-normal flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0 flex-1 select-text">
                          {homophoneGroups.map((grp, gIdx) => (
                            <React.Fragment key={gIdx}>
                              <span className="inline-block break-words">
                                {gIdx === 0 ? `【 ${grp}` : grp}
                                {gIdx === homophoneGroups.length - 1 ? ' 】' : ''}
                              </span>
                              {gIdx < homophoneGroups.length - 1 && (
                                <span className="text-slate-600 font-normal">｜</span>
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
            {/* Audio Action Bar - VoiceOrb + Minimalist 3-Capsule Ripple Playback + Mic */}
            <div ref={audioActionBarRef} className="w-full mt-auto px-3 py-2 bg-slate-900/95 border-t border-slate-800/90 shrink-0">
              <div className="w-full flex items-center justify-between gap-1.5 sm:gap-2">
                {/* Interactive Voice Orb + 3 Crisp Ripple Playback Capsules */}
                <div className="flex items-center gap-1.5 min-w-0">
                  <VoiceOrb
                    size="sm"
                    state={
                      isListening
                        ? 'listening'
                        : threeSpeedCountdown !== null || echoStage === 'echo'
                        ? 'echo-pause'
                        : isPlaying || isQueuePlaying || isSlowStepReading
                        ? 'speaking'
                        : 'idle'
                    }
                    echoSecondsLeft={threeSpeedCountdown}
                    echoProgress={threeSpeedCountdown !== null ? threeSpeedCountdown / 2 : 0.65}
                    audioLevel={isListening ? 0.58 : 0}
                  />
                  <RippleButton
                    type="button"
                    aria-pressed={isPlaying}
                    onClick={() => handleListenSpeech()}
                    rippleColor="rgba(15, 23, 42, 0.28)"
                    className={`min-h-[34px] shrink-0 px-3 sm:px-3.5 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer touch-manipulation whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isPlaying
                        ? 'bg-amber-300 text-slate-950 ring-1 ring-amber-200'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                    title={isPlaying ? '點擊停止 (Space)' : '整句朗讀 (Space)'}
                  >
                    {isPlaying ? (
                      <>
                        <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                          <span className="mini-eq-bar w-[2px] h-full bg-slate-950 rounded-full" />
                          <span className="mini-eq-bar w-[2px] h-full bg-slate-950 rounded-full" />
                          <span className="mini-eq-bar w-[2px] h-full bg-slate-950 rounded-full" />
                          <span className="mini-eq-bar w-[2px] h-full bg-slate-950 rounded-full" />
                        </span>
                        <span>停止</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-slate-950 text-slate-950 shrink-0" />
                        <span>朗讀</span>
                      </>
                    )}
                  </RippleButton>

                  <RippleButton
                    type="button"
                    aria-pressed={isSlowStepReading}
                    onClick={() => {
                      playSnap();
                      sentenceViewerRef.current?.toggleStepReading();
                    }}
                    className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-all shrink-0 active:scale-[0.98] whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isSlowStepReading
                        ? 'bg-amber-400/20 text-amber-200 border-amber-400 font-black'
                        : 'bg-slate-950 hover:bg-slate-800 text-slate-200 border-slate-700'
                    }`}
                    title="0.75x 逐字慢讀 (S) · 先只聽 2 遍 → 氣音跟唸 → 出聲"
                  >
                    <span aria-hidden="true">{isSlowStepReading ? '■' : '🐢'}</span>
                    <span>{isSlowStepReading ? '停止' : '慢讀'}</span>
                  </RippleButton>

                  <RippleButton
                    type="button"
                    onClick={() => {
                      void handleListenThreeSpeedDrill();
                    }}
                    rippleColor="rgba(251, 191, 36, 0.35)"
                    className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg border text-xs font-mono font-bold flex items-center justify-center gap-1 cursor-pointer transition-all shrink-0 active:scale-[0.98] whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 tabular-nums ${
                      isThreeSpeedPlaying
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                        : 'bg-[#0B1120] hover:bg-slate-800 text-amber-300 border-amber-400/45'
                    }`}
                    title="三段加速跟讀：0.65x 超慢 → 0.75x 舒適 → 0.90x 自然"
                  >
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span>{isThreeSpeedPlaying ? `第 ${threeSpeedStage}/3 段` : '三段加速'}</span>
                  </RippleButton>
                </div>

                {/* Right: Compact Mic Follow-Read */}
                <RippleButton
                  type="button"
                  onClick={handleStartMicTest}
                  disabled={isListening}
                  rippleColor="rgba(56, 189, 248, 0.35)"
                  className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-all shrink-0 active:scale-[0.98] whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isListening
                      ? 'bg-rose-500 text-white border-rose-400 font-black'
                      : 'bg-slate-950 hover:bg-slate-800 text-cyan-300 border-cyan-500/45'
                  }`}
                  title="開口跟讀評分 (M)"
                >
                  {isListening ? <MicOff className="w-3.5 h-3.5 shrink-0" /> : <Mic className="w-3.5 h-3.5 shrink-0" />}
                  <span>{isListening ? '聆聽中' : '跟讀'}</span>
                </RippleButton>
              </div>

              {/* 三段加速跟讀即時進度條（0.65x 超慢 → 0.75x 舒適 → 0.90x 自然） */}
              {isThreeSpeedPlaying && threeSpeedStage > 0 && (
                <div className="px-3 py-2 bg-[#0B1120] border-t border-amber-400/35 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="font-black text-amber-300">
                      三段加速跟讀 · 第 {threeSpeedStage}/3 段
                    </span>
                    <span className="text-cyan-300 font-bold tabular-nums">
                      {threeSpeedCountdown !== null
                        ? threeSpeedStage === 1
                          ? `用氣音動嘴型跟唸 (${threeSpeedCountdown}s)`
                          : `請輕鬆開口跟唸 (${threeSpeedCountdown}s)`
                        : threeSpeedStage === 1
                        ? '0.65x 超慢精聽示範'
                        : threeSpeedStage === 2
                        ? '0.75x 舒適駕車連讀'
                        : '0.90x 自然語速實戰'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    先只聽 2 遍 → 用氣音只動嘴型跟唸 → 順了再出聲
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { idx: 1, label: '1/3 · 0.65x' },
                      { idx: 2, label: '2/3 · 0.75x' },
                      { idx: 3, label: '3/3 · 0.90x' },
                    ].map((st) => (
                      <div
                        key={st.idx}
                        className={`py-1 rounded-lg text-[10px] font-mono text-center border transition-colors ${
                          threeSpeedStage === st.idx
                            ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                            : threeSpeedStage > st.idx
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                            : 'bg-slate-900 text-slate-500 border-slate-800'
                        }`}
                      >
                        {st.label}
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
                          playSnap();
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

        {/* Right Column: Integrated SVO Breakdown & Context (Symmetric Twin Shell with Internal Scroll) */}
        <div className="lg:col-span-6 flex flex-col gap-2 min-w-0 max-w-full overflow-x-hidden h-full min-h-0">
          <div className="bg-slate-950/90 rounded-xl border border-slate-800 flex flex-col relative min-w-0 max-w-full flex-1 min-h-0 justify-between overflow-hidden">
            {/* Pinned Segmented Detail Tabs (Direct button active styles, zero layoutId misalignment) */}
            <div className="px-3 pt-2 pb-1.5 border-b border-slate-800/80 shrink-0 min-w-0 max-w-full">
              <div role="tablist" aria-label="句型學習模式" className="grid grid-cols-4 bg-slate-900/75 p-0.5 rounded-lg border border-slate-800/90 gap-1 w-full max-w-full min-w-0">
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
                          playSnap();
                          setActiveDetailTab(tab.id as any);
                        }}
                        className={`py-1.5 px-1 sm:px-2 rounded-md text-[11px] sm:text-xs transition-colors duration-150 cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          isCur
                            ? 'bg-amber-400 text-slate-950 font-semibold shadow-xs'
                            : tab.done
                            ? 'font-bold bg-emerald-950/50 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-900/50'
                            : 'font-bold text-slate-300 hover:text-white hover:bg-slate-800/60'
                        }`}
                      >
                        <span className="flex items-center justify-center gap-1 min-w-0">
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

            {/* Scrollable Middle Learning Content (Right Column) */}
            <div className="px-3 py-2 flex-1 flex flex-col min-h-0 min-w-0 max-w-full overflow-y-auto overflow-x-hidden scrollbar-thin">
                  {/* Tab 1: Calm SVO Breakdown (Role + English + Concise Chinese ONLY, zero redundant phonetics) */}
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
                        stripe: string;
                        activeCard: string;
                        idleCard: string;
                        activeBadge: string;
                        idleBadge: string;
                        activeChip: string;
                        idleChip: string;
                        textAccent: string;
                        focusRing: string;
                      };
                    }> = [
                      ...(hasExplicitSubject
                        ? [
                            {
                              role: 'subject' as const,
                              code: 'S',
                              stepLabel: '1. 主角',
                              shortRole: '主角',
                              hint: '句子發動者（誰在做），先建立動作主體。',
                              details: subjectDetails,
                              theme: {
                                stripe: 'border-l-2 border-l-sky-400/60',
                                activeCard: 'bg-slate-900 border-sky-400/70 ring-1 ring-sky-400/40',
                                idleCard: 'bg-slate-900/75 border-slate-800 hover:border-slate-700 hover:bg-slate-900',
                                activeBadge: 'bg-amber-400 text-slate-950 border-amber-300 font-black',
                                idleBadge: 'bg-sky-500/12 text-sky-300/90 border-sky-400/25',
                                activeChip: 'bg-amber-400 text-slate-950 border-amber-300 font-black',
                                idleChip: 'bg-slate-900 text-slate-300 border-slate-700 hover:border-sky-400/50',
                                textAccent: 'text-sky-300/90',
                                focusRing: 'focus-visible:ring-amber-400',
                              },
                            },
                          ]
                        : []),
                      {
                        role: 'action',
                        code: 'V',
                        stepLabel: hasExplicitSubject ? '2. 動作' : '1. 動作',
                        shortRole: '動作',
                        hint: isLinkingAction
                          ? '連綴動詞（已經／是），用來接上後面的機台狀態。'
                          : '核心工程動作，直接說出檢查、調整或執行指令。',
                        details: actionDetails,
                        theme: {
                          stripe: 'border-l-2 border-l-rose-400/60',
                          activeCard: 'bg-slate-900 border-rose-400/70 ring-1 ring-rose-400/40',
                          idleCard: 'bg-slate-900/75 border-slate-800 hover:border-slate-700 hover:bg-slate-900',
                          activeBadge: 'bg-amber-400 text-slate-950 border-amber-300 font-black',
                          idleBadge: 'bg-rose-500/12 text-rose-300/90 border-rose-400/25',
                          activeChip: 'bg-amber-400 text-slate-950 border-amber-300 font-black',
                          idleChip: 'bg-slate-900 text-slate-300 border-slate-700 hover:border-rose-400/50',
                          textAccent: 'text-rose-300/90',
                          focusRing: 'focus-visible:ring-amber-400',
                        },
                      },
                      ...(hasExplicitBridge
                        ? [
                            {
                              role: 'bridge' as const,
                              code: 'B',
                              stepLabel: hasExplicitSubject ? '3. 橋樑' : '2. 橋樑',
                              shortRole: '橋樑',
                              hint: '指定特定元件或語意連接詞，順暢銜接動作與目標。',
                              details: bridgeDetails,
                              theme: {
                                stripe: 'border-l-2 border-l-indigo-400/60',
                                activeCard: 'bg-slate-900 border-indigo-400/70 ring-1 ring-indigo-400/40',
                                idleCard: 'bg-slate-900/75 border-slate-800 hover:border-slate-700 hover:bg-slate-900',
                                activeBadge: 'bg-amber-400 text-slate-950 border-amber-300 font-black',
                                idleBadge: 'bg-indigo-500/12 text-indigo-300/90 border-indigo-400/25',
                                activeChip: 'bg-amber-400 text-slate-950 border-amber-300 font-black',
                                idleChip: 'bg-slate-900 text-slate-300 border-slate-700 hover:border-indigo-400/50',
                                textAccent: 'text-indigo-300/90',
                                focusRing: 'focus-visible:ring-amber-400',
                              },
                            },
                          ]
                        : []),
                      {
                        role: 'object',
                        code: isLinkingAction ? 'C' : 'O',
                        stepLabel: `${(hasExplicitSubject ? 1 : 0) + 1 + (hasExplicitBridge ? 1 : 0) + 1}. ${isLinkingAction ? '狀態（形容詞）' : '東西'}`,
                        shortRole: isLinkingAction ? '狀態（形容詞）' : '東西',
                        hint: isLinkingAction
                          ? '說明主角目前的狀態（形容詞，如準備好了、正常、完成），落在句尾。'
                          : '動作作用的對象或目標，落在句尾。',
                        details: objectDetails,
                        theme: {
                          stripe: 'border-l-2 border-l-emerald-400/60',
                          activeCard: 'bg-slate-900 border-emerald-400/70 ring-1 ring-emerald-400/40',
                          idleCard: 'bg-slate-900/75 border-slate-800 hover:border-slate-700 hover:bg-slate-900',
                          activeBadge: 'bg-amber-400 text-slate-950 border-amber-300 font-black',
                          idleBadge: 'bg-emerald-500/12 text-emerald-300/90 border-emerald-400/25',
                          activeChip: 'bg-amber-400 text-slate-950 border-amber-300 font-black',
                          idleChip: 'bg-slate-900 text-slate-300 border-slate-700 hover:border-emerald-400/50',
                          textAccent: 'text-emerald-300/90',
                          focusRing: 'focus-visible:ring-amber-400',
                        },
                      },
                    ];

                    const handleTriggerSvoPart = (part: (typeof svoParts)[number]) => {
                      playSnap();
                      triggerHapticClick();
                      const nextLocked = lockedSvo === part.role ? null : part.role;
                      setLockedSvo(nextLocked);
                      setHighlightSvo(nextLocked);
                      speakEnglish(part.details.english, currentSpeed);
                    };

                    const activePartObj = svoParts.find((p) => p.role === effectiveSvo) || null;
                    const formulaCode = [
                      ...(hasExplicitSubject ? ['S'] : []),
                      'V',
                      ...(hasExplicitBridge ? ['B'] : []),
                      isLinkingAction ? 'C' : 'O',
                    ].join(' → ');

                    return (
                      <motion.div
                        key={`svo-tab-${activeSentenceIndex}`}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.14 }}
                        className="gap-2.5 flex flex-col flex-1 min-h-0"
                      >
                        {/* 互動式 SVO 語序脈絡條 + 點擊公式直接切換拆解 / 合體檢視 */}
                        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-900/85 border border-slate-800/90">
                          <div className="flex items-center flex-wrap gap-1 min-w-0">
                            {svoParts.map((part, idx) => {
                              const isAct = effectiveSvo === part.role;
                              return (
                                <React.Fragment key={part.role}>
                                  <button
                                    type="button"
                                    onClick={() => handleTriggerSvoPart(part)}
                                    className={`px-2 py-1 rounded-md border text-[10px] font-mono font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap flex items-center gap-1 focus:outline-none focus-visible:ring-2 ${part.theme.focusRing} ${
                                      isAct ? part.theme.activeChip : part.theme.idleChip
                                    }`}
                                    title={`點擊聚焦「${part.shortRole}」並發音`}
                                  >
                                    <span>{part.code}</span>
                                    <span className="font-sans">{part.shortRole}</span>
                                  </button>
                                  {idx < svoParts.length - 1 && (
                                    <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            aria-pressed={isSvoAssembled}
                            onClick={() => {
                              playSnap();
                              setIsSvoAssembled((prev) => !prev);
                            }}
                            className={`min-h-[28px] px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              isSvoAssembled
                                ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                                : 'bg-slate-950 hover:bg-slate-800 text-amber-300 border-amber-400/40'
                            }`}
                            title="點擊公式直接切換「拆解 / 合體」排列"
                          >
                            <span>{formulaCode}</span>
                            <span className={`text-[10px] font-sans ${isSvoAssembled ? 'text-slate-900' : 'text-slate-400'}`}>
                              {isSvoAssembled ? '· 合體' : '· 拆解'}
                            </span>
                          </button>
                        </div>

                        {!hasExplicitSubject && (
                          <div className="px-3 py-1.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                            <span className="font-semibold truncate">
                              祈使句 · 省略主詞，直接從「動作 V」開始說
                            </span>
                            <span className="text-[10px] font-mono text-amber-300 shrink-0 whitespace-nowrap">
                              {formulaCode}
                            </span>
                          </div>
                        )}

                        {/* 核心語塊區：純 CSS Grid/Flex（分軌 .font-en + 左右聯動同步微光浮起） */}
                        <div
                          className={
                            isSvoAssembled
                              ? 'flex flex-col gap-1.5 flex-1 justify-center'
                              : 'grid grid-cols-2 gap-2 items-stretch flex-1'
                          }
                        >
                          {svoParts.map((part) => {
                            const isAct = effectiveSvo === part.role;
                            const isDimmed = effectiveSvo !== null && !isAct;
                            const spanTwo = !isSvoAssembled && svoParts.length === 3 && part.role === 'object';
                            const isSyncGlow = isSlowStepReading && isAct;

                            return (
                              <TiltCard
                                key={part.role}
                                maxTilt={5}
                                className={spanTwo ? 'col-span-2 h-full' : 'h-full'}
                              >
                                <button
                                  type="button"
                                  aria-pressed={isAct}
                                  onMouseEnter={() => setHighlightSvo(part.role)}
                                  onMouseLeave={() => setHighlightSvo(null)}
                                  onClick={() => handleTriggerSvoPart(part)}
                                  className={`relative overflow-hidden rounded-xl border transition-all duration-150 cursor-pointer w-full min-w-0 focus:outline-none focus-visible:ring-2 ${
                                    part.theme.focusRing
                                  } ${part.theme.stripe} ${
                                    isSvoAssembled
                                      ? 'px-3 py-2 flex items-center justify-between gap-2.5 text-left'
                                      : 'p-2.5 flex flex-col justify-between text-left h-full min-h-[86px]'
                                  } ${
                                    isSyncGlow
                                      ? 'bg-amber-400/12 border-amber-400/80 slow-read-halo'
                                      : isAct
                                      ? `${part.theme.activeCard} fse-glow-pulse`
                                      : part.theme.idleCard
                                  } ${isDimmed ? 'opacity-60' : 'opacity-100'}`}
                                >
                                  {isSvoAssembled ? (
                                    /* 合體檢視：水平語塊（角色 + 英文 + 精準中文，無重複音標） */
                                    <>
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span
                                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-sans font-bold whitespace-nowrap shrink-0 transition-colors ${
                                            isAct ? part.theme.activeBadge : part.theme.idleBadge
                                          }`}
                                        >
                                          {part.code} · {part.shortRole}
                                        </span>
                                        <div className="min-w-0">
                                          <div className="font-en focus-en study-en-word font-extrabold leading-tight truncate">
                                            {part.details.english}
                                          </div>
                                          <div className="study-zh focus-zh font-medium truncate">
                                            {part.details.chinese}
                                          </div>
                                        </div>
                                      </div>
                                      <Volume2 className={`w-4 h-4 shrink-0 ${isAct ? 'text-amber-300' : 'text-slate-500'}`} />
                                    </>
                                  ) : (
                                    /* 拆解卡片：乾淨三要素（語塊角色 / 英文 .font-en / 精準中文譯義） */
                                    <>
                                      <div className="flex items-center justify-between w-full font-bold text-[10px] tracking-wider gap-1">
                                        <span
                                          className={`px-1.5 py-0.5 rounded-md border whitespace-nowrap transition-colors ${
                                            isAct ? part.theme.activeBadge : part.theme.idleBadge
                                          }`}
                                        >
                                          {part.stepLabel}
                                        </span>
                                        <Volume2
                                          className={`w-3.5 h-3.5 shrink-0 ${
                                            isAct ? 'text-amber-300' : 'text-slate-500'
                                          }`}
                                        />
                                      </div>

                                      <div className="py-1 space-y-0.5 w-full min-w-0 my-auto">
                                        <div className="font-en focus-en study-en-word font-extrabold break-words">
                                          {part.details.english}
                                        </div>
                                        <div className="study-zh focus-zh font-semibold break-words leading-relaxed">
                                          {part.details.chinese}
                                        </div>
                                      </div>
                                    </>
                                  )}
                                </button>
                              </TiltCard>
                            );
                          })}
                        </div>

                        {/* 點擊零件後的即時語法角色回饋條 */}
                        {activePartObj && (
                          <motion.div
                            key={`insight-${activePartObj.role}`}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.14 }}
                            className="px-3 py-2 rounded-xl border border-slate-700/90 bg-slate-900/95 text-slate-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 leading-snug">
                              <span className="font-mono font-black text-amber-300 mr-1.5">
                                [{activePartObj.code} · {activePartObj.shortRole}]
                              </span>
                              <span className="font-mono font-bold text-white mr-1.5">
                                {activePartObj.details.english}
                              </span>
                              <span className="font-sans text-slate-300">{activePartObj.hint}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  playSnap();
                                  speakEnglish(activePartObj.details.english, 0.72);
                                }}
                                className="px-2 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-mono font-bold text-amber-300 cursor-pointer whitespace-nowrap"
                                title="0.72x 慢速重聽此語塊"
                              >
                                0.7x 慢讀
                              </button>
                              {lockedSvo && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSnap();
                                    setLockedSvo(null);
                                    setHighlightSvo(null);
                                  }}
                                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                                  aria-label="解除語塊鎖定"
                                  title="解除語塊鎖定"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </motion.div>
                        )}

                      {/* Collapsible Memory Trick Accordion (Per-sentence memoryTrick) */}
                      {activeMemoryTrick && (
                        <div className="w-full bg-slate-900/80 border border-amber-500/35 rounded-xl px-3 py-2.5 shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              aria-expanded={showMemoryTrick}
                              onClick={() => {
                                playSnap();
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
                                  playSnap();
                                  speakChinese(activeMemoryTrick.replace(/[➔→]/g, '，'), 1.0);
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
                              {/[➔→]/.test(activeMemoryTrick) ? (
                                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                                  {activeMemoryTrick.replace(/簽簿/g, '錢伯/簽簿').split(/[➔→]/).map((step, sIdx, arr) => (
                                    <React.Fragment key={sIdx}>
                                      <div className="px-1.5 py-0.5 rounded-md bg-slate-950/80 border border-amber-500/20 text-slate-200 font-sans leading-tight">
                                        {step.trim()}
                                      </div>
                                      {sIdx < arr.length - 1 && (
                                        <span className="text-amber-400 font-black text-[10px]">→</span>
                                      )}
                                    </React.Fragment>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-slate-200 font-sans leading-relaxed break-words text-[11px]">
                                  {activeMemoryTrick.replace(/簽簿/g, '錢伯/簽簿')}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 一句一微故事（畫面聯想記憶：2 句精簡情境＋語音連播中文微故事與英文句＋內嵌雙人實戰對話對練） */}
                      {activeMicroStory && (() => {
                        const matchedDialogue =
                          (lesson.dialogueStoryId
                            ? INTEREST_STORY_DIALOGUES.find((s) => s.id === lesson.dialogueStoryId)
                            : null) ||
                          INTEREST_STORY_DIALOGUES[
                            Math.abs((currentIndex || 0)) % INTEREST_STORY_DIALOGUES.length
                          ];
                        return (
                          <div
                            id="lesson-micro-story-card"
                            className="w-full bg-slate-900/80 border border-cyan-500/35 rounded-xl px-3 py-2.5 shadow-sm space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-cyan-300 font-black text-xs min-w-0">
                                <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                <span className="truncate">現場小故事</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSnap();
                                    setShowInlineDialogue((prev) => !prev);
                                  }}
                                  className={`px-2 py-0.5 rounded border text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                                    showInlineDialogue
                                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                                      : 'bg-amber-400/15 hover:bg-amber-400/25 border-amber-400/45 text-amber-200'
                                  }`}
                                  title="直接進入 3 步驟沉浸式雙人對話對練（不需跳頁）"
                                >
                                  <Mic className="w-3 h-3 shrink-0" />
                                  <span>{showInlineDialogue ? '收合實戰對話' : '2人實戰對練'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleListenMicroStory}
                                  className={`px-2 py-0.5 rounded border text-[11px] font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                                    isReadingMicroStory
                                      ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black'
                                      : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/40 text-cyan-200'
                                  }`}
                                  title="先唸這段現場小故事，再自然帶出英文句"
                                >
                                  {isReadingMicroStory ? (
                                    <>
                                      <Square className="w-2.5 h-2.5 fill-current" />
                                      <span>停止朗讀</span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3 h-3" />
                                      <span>聽故事+英文</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                            <p className="text-xs text-slate-200 font-sans leading-relaxed break-words">
                              {activeMicroStory}
                            </p>
                            {lesson.funFactZh && (
                              <p className="text-xs text-amber-200/95 bg-amber-950/35 border border-amber-400/30 rounded-lg px-2.5 py-1.5 leading-relaxed">
                                {lesson.funFactZh}
                              </p>
                            )}
                            {showInlineDialogue && matchedDialogue && (
                              <div className="pt-1">
                                <DialogueRolePlayStage story={matchedDialogue} compact />
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* ⚠️ 台式直譯防踩雷（Chinglish Alert：1 行精簡防雷） */}
                      {(() => {
                        const chinglishAlert = matchChinglishAlert(
                          currentSentence.english,
                          currentSentence.chinese,
                          activeComponents
                        );
                        return (
                          <div
                            id="lesson-chinglish-alert"
                            className="w-full bg-rose-950/20 border border-rose-500/35 rounded-xl px-3 py-2 shadow-sm space-y-1 min-w-0 max-w-full"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] min-w-0 flex-1">
                                <span className="font-black text-amber-300 whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  <span>台式直譯防踩雷</span>
                                </span>
                                <span className="font-en text-rose-300/95 line-through decoration-rose-400/80 break-words inline-flex items-center gap-1">
                                  <XCircle className="w-3 h-3 text-rose-400 shrink-0" />
                                  <span>{chinglishAlert.wrongEn}</span>
                                </span>
                                <span className="text-slate-500 font-bold" aria-hidden="true">→</span>
                                <span className="font-en font-extrabold text-emerald-300 break-words inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                                  <span>{chinglishAlert.rightEn}</span>
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  playSnap();
                                  speakEnglish(chinglishAlert.rightEn.split('/')[0].trim(), currentSpeed);
                                }}
                                className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                                title="朗讀道地英文說法"
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>聽正確版</span>
                              </button>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-snug break-words">
                              {chinglishAlert.tipZh}
                            </p>
                          </div>
                        );
                      })()}
                    </motion.div>
                    );
                  })()}

                  {/* Tab 2: SVO Sentence Builder Reassembly Challenge (Magnetic Fly-In + Gold Starburst) */}
                  {activeDetailTab === 'builder' && (
                    <motion.div
                      key={`builder-tab-${activeSentenceIndex}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.14 }}
                      className="relative gap-2.5 flex-1 flex flex-col justify-between min-h-0"
                    >
                      <GoldStarburst triggerKey={builderBurstKey} />
                      <div className="bg-slate-900/75 rounded-xl p-2.5 sm:p-3 border border-slate-800/90 space-y-2">
                        <div className="flex items-center justify-between gap-1.5 text-[11px] flex-wrap">
                          <div className="flex items-center gap-1.5 text-amber-300 font-black">
                            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>拖曳或點擊積木磁吸組裝</span>
                          </div>
                          <div className="flex items-center gap-1.5 ml-auto">
                            {builderSelectedOrder.length < targetSvoTiles.length && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  const nextExpected = targetSvoTiles[builderSelectedOrder.length];
                                  if (nextExpected) {
                                    handleTileClick(nextExpected.id, e.currentTarget);
                                  }
                                }}
                                className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                                title="自動填入下一塊積木"
                              >
                                提示
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleResetBuilder}
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                            >
                              重置
                            </button>
                          </div>
                        </div>

                        {/* Smooth Progress Bar */}
                        <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                          <div
                            className="h-full bg-amber-400 rounded-full transition-all duration-200 ease-out"
                            style={{
                              width: `${targetSvoTiles.length > 0 ? Math.round((builderSelectedOrder.length / targetSvoTiles.length) * 100) : 0}%`,
                            }}
                          />
                        </div>

                        {/* Target Chinese Hint + Listen Button */}
                        <div className="flex items-center justify-between gap-2 text-xs text-amber-300 font-bold bg-slate-950/70 p-2 rounded-lg border border-slate-800">
                          <span className="min-w-0 break-words">目標：{currentSentence.chinese}</span>
                          <button
                            type="button"
                            onClick={() => speakEnglish(currentSentence.english, 0.78)}
                            className="px-2 py-0.5 rounded bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/35 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>聽提示</span>
                          </button>
                        </div>

                        {/* Guided Blueprint Grid with Drag-Over Magnetic Preview + Spring Snap-In */}
                        <div className={`grid gap-1.5 ${targetSvoTiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                          {targetSvoTiles.map((slotTile, idx) => {
                            const selectedTileId = builderSelectedOrder[idx];
                            const filledTile = selectedTileId ? targetSvoTiles.find((t) => t.id === selectedTileId) : null;
                            const isNextSlot = idx === builderSelectedOrder.length;
                            const isJustSnapped = filledTile && lastSnappedSlotId === filledTile.id;
                            const isDragHover = !filledTile && dragOverSlotIdx === idx;
                            return (
                              <motion.div
                                key={slotTile.id}
                                layout
                                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                                onDragOver={(e) => {
                                  if (filledTile) return;
                                  e.preventDefault();
                                  e.dataTransfer.dropEffect = 'move';
                                  if (dragOverSlotIdx !== idx) setDragOverSlotIdx(idx);
                                }}
                                onDragLeave={() => {
                                  if (dragOverSlotIdx === idx) setDragOverSlotIdx(null);
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  const droppedId = e.dataTransfer.getData('text/plain') || draggedTileId || '';
                                  handleBuilderSlotDrop(idx, droppedId, e.currentTarget as HTMLElement);
                                }}
                                className={`p-2 rounded-lg border text-xs font-mono flex flex-col justify-between min-h-[60px] transition-all duration-150 ${
                                  filledTile
                                    ? `${filledTile.color} border-emerald-500/40 ${isJustSnapped ? 'magnetic-snap-in' : ''}`
                                    : isDragHover
                                    ? 'border-amber-400 scale-[1.03] bg-amber-400/10 text-amber-200 shadow-md shadow-amber-400/20'
                                    : isNextSlot
                                    ? 'bg-amber-500/10 border-dashed border-amber-400/75 text-amber-300'
                                    : 'bg-slate-950/60 border-dashed border-slate-800 text-slate-500'
                                }`}
                              >
                                <span className="text-[10px] font-bold opacity-85 whitespace-nowrap">
                                  {idx + 1}. {slotTile.label}
                                </span>
                                {filledTile ? (
                                  <div className="flex flex-col">
                                    <span className="font-en font-black text-white break-words leading-snug">{filledTile.text}</span>
                                    <span className="text-[10px] text-amber-300 font-sans break-words">{filledTile.chinese}</span>
                                  </div>
                                ) : (
                                  <span className="text-[10px] font-sans opacity-75">
                                    {isDragHover ? '放開磁吸扣入' : isNextSlot ? '拖入或點選' : slotTile.role}
                                  </span>
                                )}
                              </motion.div>
                            );
                          })}
                        </div>

                        {/* Success or Progress Notification */}
                        {builderSelectedOrder.length === targetSvoTiles.length ? (
                          <div className="p-2 rounded-xl bg-emerald-950/70 border border-emerald-500/70 text-emerald-300 text-xs font-black flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span>組裝成功！</span>
                            </div>
                            <div className="flex items-center gap-1.5 ml-auto">
                              <RippleButton
                                type="button"
                                onClick={() => handleListenSpeech(0.7)}
                                className="px-2 py-1 rounded-lg bg-slate-900 text-amber-200 border border-slate-700 text-[11px] font-mono font-bold cursor-pointer hover:bg-slate-800 whitespace-nowrap shrink-0 tabular-nums"
                                title="0.7x 慢讀"
                              >
                                0.7x
                              </RippleButton>
                              <RippleButton
                                type="button"
                                onClick={() => handleListenSpeech()}
                                className="px-2 py-1 rounded-lg bg-slate-900 text-emerald-200 border border-emerald-500/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-slate-800 whitespace-nowrap shrink-0"
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>朗讀</span>
                              </RippleButton>
                              <RippleButton
                                type="button"
                                onClick={() => {
                                  playSnap();
                                  setActiveDetailTab('quiz');
                                }}
                                rippleColor="rgba(15, 23, 42, 0.28)"
                                className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer hover:bg-amber-300 whitespace-nowrap shrink-0"
                              >
                                <span>測驗 →</span>
                              </RippleButton>
                            </div>
                          </div>
                        ) : builderErrorTile ? (
                          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-950/40 border border-amber-400/45 text-[11px] text-amber-200 font-medium">
                            <span>差一點點！先聽一次 0.75x 再試，忘記 5 次是正常的</span>
                            <button
                              type="button"
                              onClick={() => handleListenSpeech(0.75, undefined, true)}
                              className="px-2 py-0.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-amber-200 text-[10px] font-black cursor-pointer whitespace-nowrap shrink-0"
                            >
                              0.75x 慢聽
                            </button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-400 font-mono text-center tabular-nums">
                            進度：{builderSelectedOrder.length} / {targetSvoTiles.length}
                          </div>
                        )}
                      </div>

                      {/* Available Shuffled Tiles (Dual-mode Drag & Click + 240ms @keyframes shake) */}
                      <div className="grid grid-cols-2 gap-2.5 items-stretch flex-1">
                        {shuffledAvailableTiles.map((tile, tIdx) => {
                          const isSelected = builderSelectedOrder.includes(tile.id);
                          const isError = builderErrorTile === tile.id;
                          const isExpectedHint = builderExpectedHintId === tile.id;
                          const isDragging = draggedTileId === tile.id;
                          const spanFullLast = shuffledAvailableTiles.length === 3 && tIdx === 2;
                          return (
                            <button
                              key={tile.id}
                              type="button"
                              disabled={isSelected}
                              draggable={!isSelected}
                              onDragStart={(e) => {
                                if (isSelected) return;
                                e.dataTransfer.setData('text/plain', tile.id);
                                e.dataTransfer.effectAllowed = 'move';
                                setDraggedTileId(tile.id);
                                playSnap();
                              }}
                              onDragEnd={() => {
                                setDraggedTileId(null);
                                setDragOverSlotIdx(null);
                              }}
                              onClick={(e) => handleTileClick(tile.id, e.currentTarget)}
                              className={`p-3 rounded-xl border text-left transition-all duration-150 flex flex-col justify-between h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                spanFullLast ? 'col-span-2' : ''
                              } ${
                                isSelected
                                  ? 'opacity-30 grayscale cursor-not-allowed bg-slate-950 border-slate-800'
                                  : isDragging
                                  ? `${tile.color} scale-[1.06] shadow-2xl shadow-amber-500/25 border-amber-400 ring-2 ring-amber-400/70 cursor-grabbing z-20`
                                  : isError
                                  ? 'bg-amber-950/60 border-amber-400/80 ring-1 ring-amber-400/60 cursor-pointer'
                                  : isExpectedHint
                                  ? 'bg-amber-400/15 border-amber-400 ring-2 ring-amber-400/70 cursor-grab'
                                  : `${tile.color} hover:bg-slate-800/90 hover:border-slate-700 cursor-grab active:cursor-grabbing`
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider mb-0.5 focus-aux">
                                <span className="whitespace-nowrap">
                                  {tile.label}
                                  {isExpectedHint ? ' · 點這裡或拖入' : ''}
                                </span>
                                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                              </div>
                              <div className="font-en focus-en study-en-word font-extrabold break-words my-auto py-0.5">
                                {tile.text}
                              </div>
                              <div className="study-zh focus-zh font-semibold break-words">
                                {tile.chinese}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {/* Tab 3: Quiz (with Gold Starburst + 180ms wrong-answer shake) */}
                  {activeDetailTab === 'quiz' && (() => {
                    const correctCount = practiceQuestions.reduce((acc, q, idx) => {
                      return acc + (selectedAnswers[idx] === q.correctIndex ? 1 : 0);
                    }, 0);
                    const quizPct = practiceQuestions.length > 0 ? Math.round((correctCount / practiceQuestions.length) * 100) : 0;
                    return (
                    <motion.div
                      key="quiz-tab"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.14 }}
                      className="relative space-y-2.5 flex-1 flex flex-col min-h-0"
                    >
                      <GoldStarburst triggerKey={quizBurstKey} />

                      {/* Mode Switcher: 隨堂測驗 | ⚡ 閃電連線 */}
                      <div className="flex items-center gap-1.5 bg-slate-950/90 p-1 rounded-xl border border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            playSnap();
                            setQuizSubMode('quiz');
                          }}
                          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                            quizSubMode === 'quiz'
                              ? 'bg-amber-400 text-slate-950 shadow-sm'
                              : 'text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          隨堂測驗
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playSnap();
                            setQuizSubMode('laser');
                          }}
                          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                            quizSubMode === 'laser'
                              ? 'bg-amber-400 text-slate-950 shadow-sm'
                              : 'text-amber-300/90 hover:text-amber-200 hover:bg-amber-400/10 border border-amber-400/25'
                          }`}
                        >
                          <span>⚡ 閃電連線（Laser Match）</span>
                        </button>
                      </div>

                      {quizSubMode === 'laser' ? (
                        <LaserMatchGame
                          currentLesson={lesson}
                          allLessons={allLessons}
                          speechSpeed={currentSpeed}
                          onAllMatched={() => {
                            recordLessonCorrectAnswer(lesson.id);
                            recordWeakCorrectAnswer(lesson.id);
                            markLessonCompleted();
                          }}
                          onWrongMatch={(word) => recordLessonMistake(lesson.id, word)}
                        />
                      ) : (
                        <>
                      {/* 3-Day Auto-Update Notice Banner + Smooth Progress Bar */}
                      <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 space-y-1.5 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="font-black text-amber-300 text-xs sm:text-sm tabular-nums">
                              第 {cycleNumber} 輪題庫
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-mono text-[10px] font-bold border border-slate-700 tabular-nums whitespace-nowrap">
                              答對 {correctCount}/{practiceQuestions.length}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleResetCurrentQuiz}
                            title="立即更新或重測題目"
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-amber-300 text-[11px] font-bold cursor-pointer flex items-center gap-1.5 border border-slate-700 transition-colors self-start sm:self-auto shrink-0 whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3 text-amber-400" />
                            <span>換題</span>
                          </button>
                        </div>
                        <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                          <div
                            className="h-full bg-amber-400 rounded-full transition-all duration-200 ease-out"
                            style={{ width: `${quizPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-b border-slate-800/80 pb-1.5 flex-wrap gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <HelpCircle className="w-4 h-4 text-amber-400" />
                          <h4 className="font-black text-sm text-amber-300">
                            隨堂測驗
                          </h4>
                        </div>
                        {Object.keys(selectedAnswers).length === practiceQuestions.length && (
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-700 text-xs font-black flex items-center gap-1 whitespace-nowrap">
                              <Award className="w-3.5 h-3.5 text-emerald-400" />
                              <span>已完成</span>
                            </span>
                            {onNextLesson && (
                              <RippleButton
                                type="button"
                                onClick={() => {
                                  playSnap();
                                  onNextLesson();
                                  setActiveDetailTab('svo');
                                }}
                                rippleColor="rgba(15, 23, 42, 0.28)"
                                className="px-2.5 py-0.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <span>下一關 →</span>
                              </RippleButton>
                            )}
                          </div>
                        )}
                      </div>

                      <div className={`space-y-2 pr-0.5 flex-1 ${viewportFitMode ? '' : 'max-h-[520px] overflow-y-auto scrollbar-thin'}`}>
                        {practiceQuestions.map((q, qIdx) => {
                          const userSel = selectedAnswers[qIdx];
                          const hasAnswered = userSel !== undefined;
                          const isCorrect = userSel === q.correctIndex;
                          const isLocked = hasAnswered && isCorrect;

                          return (
                            <div key={q.id || qIdx} className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-2">
                              <div className="flex items-start gap-2 text-xs sm:text-sm font-black text-slate-100 leading-snug">
                                <DualCodingIcon
                                  text={lesson.english_sentence}
                                  fallbackText={q.question}
                                  size={16}
                                  className="mt-0.5 shrink-0"
                                />
                                <span>{q.question}</span>
                              </div>

                              <div className="grid grid-cols-1 gap-1.5">
                                {q.options.map((opt, optIdx) => {
                                  let btnStyle = 'bg-slate-950 hover:bg-slate-800/90 border-slate-800 text-slate-200 hover:border-slate-700';
                                  if (isLocked) {
                                    if (optIdx === q.correctIndex) {
                                      btnStyle = 'bg-emerald-950/90 border-emerald-400 text-emerald-100 font-bold ring-2 ring-emerald-400/70';
                                    } else {
                                      btnStyle = 'bg-slate-950/50 border-slate-900 text-slate-500 opacity-60';
                                    }
                                  } else if (hasAnswered && optIdx === userSel && !isCorrect) {
                                    btnStyle = 'bg-amber-950/50 border-amber-400/75 text-amber-100 font-bold ring-1 ring-amber-400/50';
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
                                            lookupWordDefinitionWithContext(w, cleanOptEng)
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
                                      tabIndex={isLocked ? -1 : 0}
                                      aria-disabled={isLocked}
                                      onClick={(e) => {
                                        if (!isLocked) handleSelectAnswer(qIdx, optIdx, e.currentTarget);
                                      }}
                                      onKeyDown={(e) => {
                                        if (!isLocked && (e.key === 'Enter' || e.key === ' ')) {
                                          e.preventDefault();
                                          handleSelectAnswer(qIdx, optIdx, e.currentTarget);
                                        }
                                      }}
                                      className={`px-2.5 py-2 rounded-xl border text-xs sm:text-[13px] text-left transition-all flex items-center justify-between gap-2 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${isLocked ? 'cursor-default' : 'cursor-pointer'} ${btnStyle}`}
                                    >
                                      <div className="flex items-start gap-2 flex-1 min-w-0">
                                        <span className="w-5 h-5 rounded-md bg-slate-800/90 border border-slate-700/80 flex items-center justify-center text-[10px] font-mono font-black text-amber-300 shrink-0 mt-0.5">
                                          {String.fromCharCode(65 + optIdx)}
                                        </span>
                                        <div className="flex-1 min-w-0 space-y-0.5">
                                          <div className="font-semibold text-slate-100 break-words leading-snug whitespace-normal">
                                            {opt}
                                          </div>
                                          {hasEnglishWords && annotationLevel === 'full' && (
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono text-slate-400">
                                              {optWordMeanings && (
                                                <span className="text-amber-300/90 font-semibold">
                                                  詞義：{optWordMeanings}
                                                </span>
                                              )}
                                              <span>注音：{optZhuyin}</span>
                                              <span>諧音：{optHomophone}</span>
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
                                              speakEnglish(cleanOptEng, 0.75);
                                            }}
                                            title="聽選項英文 0.75x 慢速發音"
                                            className="px-1.5 py-1 rounded-lg bg-slate-800/90 hover:bg-amber-400/20 text-amber-300 border border-slate-700 hover:border-amber-400/40 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                          >
                                            <Volume2 className="w-3 h-3" />
                                            <span>0.75x</span>
                                          </button>
                                        )}
                                        {isLocked && optIdx === q.correctIndex && (
                                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {hasAnswered && (
                                <div className={`p-2 rounded-xl text-xs font-medium leading-relaxed ${
                                  isCorrect
                                    ? 'bg-emerald-950/70 border border-emerald-800/80 text-emerald-300'
                                    : 'bg-amber-950/40 border border-amber-500/45 text-amber-200'
                                }`}>
                                  <div className="flex items-center justify-between gap-2 mb-0.5 flex-wrap">
                                    <span className="font-black">
                                      {isCorrect ? '答對了！穩穩記起來了' : '差一點點！先聽一次 0.75x 再試，忘記 5 次是正常的'}
                                    </span>
                                    {!isCorrect && (
                                      <button
                                        type="button"
                                        onClick={() => handleListenSpeech(0.75, undefined, true)}
                                        className="px-2 py-0.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-amber-100 text-[10px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                      >
                                        <Volume2 className="w-3 h-3" />
                                        <span>0.75x 慢聽</span>
                                      </button>
                                    )}
                                  </div>
                                  <div className="text-slate-300/95">{q.explanation}</div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                        </>
                      )}
                    </motion.div>
                    );
                  })()}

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
                      stopAllSpeech();
                      unlockAudioContext();
                      playSnap();
                      setIsPlaying(true);
                      try {
                        setEchoStage('listen');
                        await globalAudioScheduler.enqueue(currentSentence.english, 'en-US', 0.75, 180, isCancelled);
                        if (isCancelled()) return;

                        setEchoStage('echo');
                        await sleepWithCancel(1200, isCancelled);
                        if (isCancelled()) return;

                        setEchoStage('speak');
                        playLaserScanSound();
                        await sleepWithCancel(2600, isCancelled);
                        if (isCancelled()) return;

                        setEchoStage('confirm');
                        await globalAudioScheduler.enqueue(currentSentence.english, 'en-US', Math.max(0.9, currentSpeed), 160, isCancelled);
                        if (!isCancelled()) {
                          markLessonCompleted();
                        }
                      } finally {
                        if (!isCancelled()) {
                          setEchoStage('idle');
                          setIsPlaying(false);
                        }
                      }
                    };

                    const polaritySet = buildSentencePolarityForms(
                      currentSentence.english,
                      currentSentence.chinese
                    );
                    const activePolarityForm = polaritySet[polarityMode];

                    return (
                      <motion.div
                        key={`fusion-tab-${activeSentenceIndex}`}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.14 }}
                        className="flex flex-col gap-2.5 flex-1 min-h-0 min-w-0 max-w-full overflow-x-hidden"
                      >
                        {/* ⚡ 一秒三態轉換（✅ 肯定 / ❌ 否定 / ❓ 疑問） */}
                        <div
                          id="daily-fusion-polarity-panel"
                          className="rounded-xl bg-slate-950/95 border border-cyan-500/35 p-2.5 space-y-2 shrink-0 min-w-0 max-w-full overflow-x-hidden"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                            <span className="text-[11px] font-black text-cyan-300 flex items-center gap-1 whitespace-nowrap">
                              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                              <span>一秒三態轉換</span>
                            </span>
                            <div
                              className="inline-flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 max-w-full"
                              role="group"
                              aria-label="肯定否定疑問三態切換"
                            >
                              {(
                                [
                                  {
                                    mode: 'affirmative' as const,
                                    label: '肯定',
                                    Icon: CheckCircle2,
                                    activeClass: 'bg-emerald-400 text-slate-950 font-black',
                                  },
                                  {
                                    mode: 'negative' as const,
                                    label: '否定',
                                    Icon: XCircle,
                                    activeClass: 'bg-rose-400 text-slate-950 font-black',
                                  },
                                  {
                                    mode: 'question' as const,
                                    label: '疑問',
                                    Icon: HelpCircle,
                                    activeClass: 'bg-cyan-400 text-slate-950 font-black',
                                  },
                                ] as const
                              ).map((opt) => {
                                const isSel = polarityMode === opt.mode;
                                const OptIcon = opt.Icon;
                                return (
                                  <button
                                    key={opt.mode}
                                    id={`polarity-btn-${opt.mode}`}
                                    type="button"
                                    aria-pressed={isSel}
                                    onClick={() => {
                                      playSnap();
                                      setPolarityMode(opt.mode);
                                      speakEnglish(polaritySet[opt.mode].english, currentSpeed);
                                    }}
                                    className={`px-2 py-1 rounded-md text-[11px] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                                      isSel
                                        ? opt.activeClass
                                        : 'font-bold text-slate-300 hover:text-white hover:bg-slate-800'
                                    }`}
                                  >
                                    <OptIcon className="w-3 h-3 shrink-0" />
                                    <span>{opt.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 border border-slate-800 px-2.5 py-2 min-w-0">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="font-en text-sm sm:text-base font-extrabold text-white leading-snug break-words flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
                                {activePolarityForm.tokens.map((tok, tIdx) => {
                                  const isPunct = /^[?!.,]$/.test(tok.text);
                                  return (
                                    <span
                                      key={`pol-tok-${tIdx}`}
                                      className={
                                        tok.changed
                                          ? polarityMode === 'negative'
                                            ? 'px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 border border-rose-400/50 font-black'
                                            : 'px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 font-black'
                                          : isPunct
                                          ? '-ml-1'
                                          : ''
                                      }
                                    >
                                      {tok.text}
                                    </span>
                                  );
                                })}
                              </div>
                              <div className="text-xs font-bold text-amber-200/95 break-words">
                                {activePolarityForm.chinese}
                              </div>
                              <div className="text-[10.5px] text-slate-400 leading-snug break-words">
                                💡 {activePolarityForm.grammarHintZh}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                playSnap();
                                speakEnglish(activePolarityForm.english, currentSpeed);
                              }}
                              aria-label={`朗讀${activePolarityForm.label}句型`}
                              className="shrink-0 w-8 h-8 rounded-lg bg-slate-950 hover:bg-amber-400/20 text-amber-300 border border-slate-700 hover:border-amber-400/60 flex items-center justify-center cursor-pointer transition-colors"
                              title="再聽一次這句"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* 4 大國際語言學學句法 + 回音替換 切換條 */}
                        <div className="grid grid-cols-5 gap-1 bg-slate-950/90 p-1 rounded-xl border border-slate-800 shrink-0 min-w-0 max-w-full">
                          {[
                            { id: 'backchaining' as const, label: '倒推連讀' },
                            { id: 'snowball' as const, label: '雪球擴句' },
                            { id: 'cloze' as const, label: '克漏字' },
                            { id: 'context' as const, label: '情境反射' },
                            { id: 'echo' as const, label: '回音替換' },
                          ].map((m) => {
                            const isAct = fusionSubMode === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  playSnap();
                                  setFusionSubMode(m.id);
                                }}
                                className={`py-1.5 px-1 rounded-lg text-[11px] transition-colors duration-150 cursor-pointer whitespace-nowrap truncate min-w-0 ${
                                  isAct
                                    ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                                    : 'font-bold text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                                }`}
                              >
                                {m.label}
                              </button>
                            );
                          })}
                        </div>

                        {fusionSubMode !== 'echo' ? (
                          <SentenceMethodTrainer
                            lesson={lesson}
                            sentence={currentSentence.english}
                            chinese={currentSentence.chinese}
                            components={activeComponents}
                            speechSpeed={currentSpeed}
                            activeMethod={fusionSubMode}
                            onPracticeMistake={(word) => {
                              recordLessonMistake(lesson.id, word);
                            }}
                            onPracticeSuccess={(label, targetEl) => {
                              recordLessonCorrectAnswer(lesson.id);
                              recordWeakCorrectAnswer(lesson.id);
                              triggerFloatingFeedback({
                                text: label,
                                targetEl: targetEl ?? null,
                                variant: 'gold',
                              });
                              markLessonCompleted();
                            }}
                          />
                        ) : (
                          <>
                            {/* 1. 回音法一鍵跟讀卡 (Echo Method) */}
                            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 min-w-0 max-w-full overflow-x-hidden">
                              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
                                <div className="min-w-0">
                                  <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                                    <Headphones className="w-3.5 h-3.5 shrink-0" />
                                    <span>回音法（0.75x 聽 → 氣音默唸 → 出聲）</span>
                                  </div>
                                  <p className="text-[11px] text-slate-400 mt-0.5">
                                    先只聽 2 遍 → 用氣音只動嘴型跟唸 → 順了再出聲。
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (echoStage !== 'idle') {
                                      ++drillSessionRef.current;
                                      stopAllSpeech();
                                      setEchoStage('idle');
                                      setIsPlaying(false);
                                    } else {
                                      void runEchoMethodDrill();
                                    }
                                  }}
                                  className={`min-h-[34px] px-3 rounded-lg text-xs font-black shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
                                    echoStage !== 'idle'
                                      ? 'bg-rose-500 text-white'
                                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                  }`}
                                >
                                  {echoStage === 'idle' ? '開始回音' : '停止'}
                                </button>
                              </div>

                              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                                {[
                                  { id: 'listen', label: '1. 聽' },
                                  { id: 'echo', label: '2. 默唸 1s' },
                                  { id: 'speak', label: '3. 說' },
                                ].map((st) => {
                                  const active = echoStage === st.id || (echoStage === 'confirm' && st.id === 'speak');
                                  return (
                                    <div
                                      key={st.id}
                                      className={`px-2 py-1.5 rounded-lg border text-center transition-colors whitespace-nowrap ${
                                        active
                                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                                          : 'bg-slate-950/80 text-slate-400 border-slate-800'
                                      }`}
                                    >
                                      {st.label}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* 2. 一句三語氣中文對照（熟同事超短版 / 標準現場版 / 主管原廠禮貌版） */}
                            {(() => {
                              const threeTones = buildThreeToneVariants(
                                currentSentence.english,
                                currentSentence.chinese,
                                activeComponents
                              );
                              return (
                                <div
                                  id="lesson-three-tone-contrast"
                                  className="space-y-1.5 min-w-0 max-w-full overflow-x-hidden"
                                >
                                  <div className="flex items-center justify-between gap-2 px-0.5">
                                    <span className="text-[11px] font-mono font-black text-amber-300">
                                      實戰替換 · 一句三語氣對照
                                    </span>
                                    <span className="text-[10px] text-slate-400">點卡片直接聽語氣</span>
                                  </div>
                                  <div className="grid grid-cols-1 gap-1.5 min-w-0 max-w-full">
                                    {threeTones.map((tone) => {
                                      const badgeStyle =
                                        tone.id === 'casual'
                                          ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/35'
                                          : tone.id === 'polite'
                                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                                          : 'bg-amber-400/15 text-amber-300 border-amber-400/35';
                                      return (
                                        <button
                                          key={tone.id}
                                          type="button"
                                          onClick={() => {
                                            playSnap();
                                            speakEnglish(tone.english, currentSpeed);
                                          }}
                                          className="w-full max-w-full min-w-0 p-2.5 rounded-xl border border-slate-800 bg-slate-900/85 hover:bg-slate-800/90 hover:border-amber-400/45 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                                        >
                                          <div className="min-w-0 flex-1 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              <span
                                                className={`px-1.5 py-0.5 rounded border text-[10px] font-sans font-black leading-none whitespace-nowrap ${badgeStyle}`}
                                              >
                                                {tone.badge}
                                              </span>
                                              <span className="text-[10px] text-slate-500">
                                                {tone.toneNote}
                                              </span>
                                            </div>
                                            <div className="font-en focus-en study-en-word font-extrabold leading-snug break-words">
                                              {tone.english}
                                            </div>
                                            <div className="study-zh focus-zh text-xs text-slate-300 leading-relaxed break-words">
                                              {tone.chinese}
                                            </div>
                                          </div>
                                          <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-amber-300 shrink-0">
                                            <Volume2 className="w-3.5 h-3.5" />
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()}

                            {/* 2b. 延伸情境句型替換 (Pattern Substitution) */}
                            {patternList.length > 0 && (
                              <div className="space-y-1.5 flex-1 min-w-0 max-w-full overflow-x-hidden">
                                <div className="text-[11px] font-mono font-bold text-slate-400 px-0.5">
                                  延伸替換句
                                </div>
                                {patternList.map((pat, pIdx) => (
                                  <button
                                    key={pIdx}
                                    type="button"
                                    onClick={() => {
                                      playSnap();
                                      speakEnglish(pat.english, currentSpeed);
                                    }}
                                    className="w-full max-w-full min-w-0 p-2.5 rounded-xl border border-slate-800 bg-slate-900/80 hover:bg-slate-800/90 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                      <div className="text-[10px] font-sans font-bold text-amber-300/90">{pat.tag}</div>
                                      <div className="font-en focus-en study-en-word font-extrabold leading-snug break-words">
                                        {pat.english}
                                      </div>
                                      <div className="study-zh focus-zh leading-relaxed break-words">{pat.chinese}</div>
                                    </div>
                                    <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 shrink-0">
                                      <Volume2 className="w-3.5 h-3.5" />
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* 3. SVO 樂高造句工廠（三欄自由點擊組句 + KK + 連音弧線 + TTS） */}
                            <SvoLegoFactory speechSpeed={currentSpeed} />
                          </>
                        )}
                      </motion.div>
                    );
                  })()}
            </div>

            {/* Twin Docked Action Footer (Pinned bottom of Right Column) */}
            {activeDetailTab === 'svo' ? (
              <div className="w-full mt-auto px-3 py-2 bg-slate-900/95 border-t border-slate-800/90 space-y-1.5 shrink-0">
                {/* Row 1: Full-width clean single-line Linked Homophone Formula (100% derived from unique right-side chunks) */}
                {(() => {
                  const linkedFormula = targetSvoTiles
                    .map((tile) => tile.homophone)
                    .filter(Boolean)
                    .join(' → ');
                  return (
                    <div className="w-full min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-950/85 border border-slate-800/90 flex items-center gap-2 text-xs font-mono min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-black shrink-0 whitespace-nowrap leading-none">
                        連讀口訣
                      </span>
                      <span className="text-emerald-200 font-bold truncate min-w-0 flex-1" title={linkedFormula}>
                        {linkedFormula}
                      </span>
                    </div>
                  );
                })()}

                {/* Row 2: Balanced Action Controls matching Left Column min-h-[36px] */}
                <div className="w-full flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      isStartingSpeechRef.current = true;
                      try {
                        cancelActiveDrills();
                        stopAllSpeech();
                        playSnap();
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
                            ...(hasExplicitBridge
                              ? [
                                  {
                                    text: bridgeDetails.english,
                                    lang: 'en-US' as const,
                                    rate: 0.76,
                                    bufferAfterMs: 220,
                                    onStepStart: () => {
                                      if (drillSessionRef.current === mySession) setHighlightSvo('bridge');
                                    }
                                  }
                                ]
                              : []),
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
                              rate: 0.75,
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
                    title="自動依序高亮並朗讀：主角 → 動作 → 橋樑 → 東西 → 整句連讀"
                  >
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>依序帶讀</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSnap();
                      setActiveDetailTab('builder');
                    }}
                    className="min-h-[34px] px-4 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 text-xs font-black cursor-pointer transition-all active:scale-[0.98] shrink-0 whitespace-nowrap flex items-center justify-center gap-1 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span>進入盲測 →</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full mt-auto px-3 py-2 bg-slate-900/95 border-t border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    setActiveDetailTab(
                      activeDetailTab === 'builder'
                        ? 'svo'
                        : activeDetailTab === 'quiz'
                        ? 'builder'
                        : 'quiz'
                    );
                  }}
                  className="min-h-[34px] px-3 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/85 text-xs font-mono font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  {activeDetailTab === 'builder'
                    ? '← 拆解'
                    : activeDetailTab === 'quiz'
                    ? '← 盲測'
                    : '← 測驗'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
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
                  className="min-h-[34px] px-4 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 text-xs font-black cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm"
                >
                  {activeDetailTab === 'builder'
                    ? '測驗 →'
                    : activeDetailTab === 'quiz'
                    ? '變換 →'
                    : onNextLesson
                    ? '下一關 →'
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
                  <span className="font-black text-amber-400 mr-1">個人筆記：</span>
                  {currentLessonNote}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playSnap();
                  setTempNoteText(currentLessonNote);
                  setIsNoteModalOpen(true);
                }}
                className="text-[10px] text-amber-300 hover:text-white underline font-mono shrink-0 cursor-pointer whitespace-nowrap"
              >
                修改
              </button>
            </div>
          )}
        </div>

      </div>

      {/* Interactive Level Quick Jump Modal rendered via Portal at z-50 (zero overflow clipping) */}
      {isLevelPickerOpen && allLessons.length > 0 && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="關卡快速跳轉總覽"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsLevelPickerOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-[#0F172A] border border-slate-700/90 rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-2xl max-h-[84dvh] flex flex-col"
          >
            {(() => {
              const aiDailyEntries = allLessons
                .map((item, idx) => ({ item, idx }))
                .filter(({ item }) => Boolean(item.isAiDaily || item.category === 'ai-daily' || item.category === 'ai-daily-auto'));
              const visibleEntries =
                levelPickerFilter === 'ai-daily'
                  ? aiDailyEntries
                  : allLessons.map((item, idx) => ({ item, idx }));

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5 shrink-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-mono font-black text-amber-300">
                        <LayoutGrid className="w-4 h-4 text-amber-400" />
                        <span>選關總覽 ({allLessons.length} 關)</span>
                      </div>

                      <div className="inline-flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            playSnap();
                            setLevelPickerFilter('all');
                          }}
                          className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            levelPickerFilter === 'all'
                              ? 'bg-slate-800 text-white font-black'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          全部 ({allLessons.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playSnap();
                            setLevelPickerFilter('ai-daily');
                          }}
                          className={`px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            levelPickerFilter === 'ai-daily'
                              ? 'bg-amber-400 text-slate-950 font-black'
                              : 'text-amber-300 hover:bg-amber-400/10'
                          }`}
                        >
                          ✨ AI 每日新句 ({aiDailyEntries.length})
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {onGenerateDailyUnit && (() => {
                        const trulyOffline = isOffline && typeof navigator !== 'undefined' && navigator.onLine === false;
                        return (
                          <button
                            type="button"
                            disabled={trulyOffline || isGeneratingDailyUnit || dailyGenerateCooldownSec > 0}
                            onClick={() => {
                              playSnap();
                              onGenerateDailyUnit();
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black border transition-all whitespace-nowrap ${
                              trulyOffline
                                ? 'bg-slate-900 border-slate-700 text-slate-500 cursor-not-allowed'
                                : isGeneratingDailyUnit || dailyGenerateCooldownSec > 0
                                ? 'bg-amber-400/20 border-amber-400/40 text-amber-200 cursor-wait'
                                : 'bg-amber-400 hover:bg-amber-300 border-amber-300 text-slate-950 cursor-pointer active:scale-[0.98]'
                            }`}
                            title={trulyOffline ? '目前無網路連線，連線後即可透過 Gemini 生成今日新單元' : '立即透過 Gemini 生成全新今日單元'}
                          >
                            {isGeneratingDailyUnit ? (
                              <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                            ) : (
                              <Sparkles className="w-3 h-3 shrink-0" />
                            )}
                            <span>
                              {trulyOffline
                                ? '連線後即可生成'
                                : isGeneratingDailyUnit
                                ? 'AI 生成中...'
                                : dailyGenerateCooldownSec > 0
                                ? `冷卻 (${dailyGenerateCooldownSec}s)`
                                : '✨ 立即生成今日新單元'}
                            </span>
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => setIsLevelPickerOpen(false)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-slate-200 text-xs font-bold cursor-pointer transition-all"
                      >
                        收起 ×
                      </button>
                    </div>
                  </div>

                  {dailyGenerateMessage && (
                    <div className="text-[11px] font-bold text-amber-200 bg-amber-400/10 border border-amber-400/35 rounded-lg px-2.5 py-1.5 shrink-0">
                      {dailyGenerateMessage}
                    </div>
                  )}

                  {visibleEntries.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-3 flex-1 flex flex-col items-center justify-center">
                      <Sparkles className="w-8 h-8 text-amber-400/80" />
                      <div className="text-sm font-black text-slate-200">尚未累積 AI 每日新句</div>
                      <p className="text-xs text-slate-400 max-w-sm">
                        每天首次開啟連線時會自動生成 1 題全新無塵室學習單元，也可立即手動生成並永久保存在本機歷史清單（最多保留最近 60 題）。
                      </p>
                      {onGenerateDailyUnit && (() => {
                        const trulyOffline = isOffline && typeof navigator !== 'undefined' && navigator.onLine === false;
                        return (
                          <button
                            type="button"
                            disabled={trulyOffline || isGeneratingDailyUnit || dailyGenerateCooldownSec > 0}
                            onClick={() => {
                              playSnap();
                              onGenerateDailyUnit();
                            }}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border transition-all ${
                              trulyOffline
                                ? 'bg-slate-900 border-slate-700 text-slate-500 cursor-not-allowed'
                                : 'bg-amber-400 hover:bg-amber-300 border-amber-300 text-slate-950 cursor-pointer'
                            }`}
                          >
                            {isGeneratingDailyUnit ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {trulyOffline
                                ? '連線後即可生成'
                                : isGeneratingDailyUnit
                                ? 'AI 生成中...'
                                : '✨ 立即生成今日新單元'}
                            </span>
                          </button>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 overflow-y-auto pr-1 flex-1">
                      {visibleEntries.map(({ item, idx }) => {
                        const isCur = idx === currentIndex;
                        const isDone = visitedLessonIds.includes(item.id);
                        const isAiUnit = Boolean(item.isAiDaily || item.category === 'ai-daily' || item.category === 'ai-daily-auto');
                        const cleanTitle = String(item.scenario ?? '')
                          .trim()
                          .replace(/^(單元\s*\d+\s*[·\-:：]\s*)+/g, '')
                          .replace(/^🎬\s*【[^】]+】\s*/, '')
                          .replace(/^🎬\s*情境：/, '')
                          .replace(/^🎬\s*/, '')
                          .replace(/^(單元\s*\d+\s*[·\-:：]\s*)+/g, '')
                          .trim();
                        return (
                          <button
                            key={item.id || idx}
                            type="button"
                            onClick={() => {
                              playSnap();
                              if (onSelectLessonIndex) onSelectLessonIndex(idx);
                              setIsLevelPickerOpen(false);
                            }}
                            className={`w-full p-2.5 rounded-xl border text-left transition-all active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-1 ${
                              isCur
                                ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                                : isAiUnit
                                ? 'bg-amber-950/25 hover:bg-amber-900/35 border-amber-400/45 text-amber-100'
                                : isDone
                                ? 'bg-emerald-950/35 hover:bg-emerald-900/45 border-emerald-500/35 text-emerald-200'
                                : 'bg-[#111827] hover:bg-slate-800 border-slate-800/90 text-slate-300'
                            }`}
                          >
                            <div className="w-full flex items-center justify-between gap-1 text-[10px] font-mono font-bold tabular-nums pointer-events-none">
                              <span>單元 {idx + 1}</span>
                              {isAiUnit && !isCur && (
                                <span className="px-1 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[9px] font-black leading-none truncate">
                                  {item.dailyTag || '✨ AI'}
                                </span>
                              )}
                              {isDone && !isCur && <span className="text-emerald-400 font-black">✓</span>}
                              {isCur && <span>當前</span>}
                            </div>
                            <div className="text-[11px] font-bold break-words leading-tight pointer-events-none">
                              {cleanTitle}
                            </div>
                            <div className={`text-[10px] font-mono break-words pointer-events-none ${isCur ? 'text-slate-900' : 'text-slate-400'}`}>
                              {item.english_sentence}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </motion.div>
        </div>,
        document.body
      )}

      {/* SM-2 Memory Curve Self-Rating Strip */}
      {onRateMemory && (
        <div className="px-3 py-1.5 bg-slate-950/80 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 shrink-0">
          <div className="flex items-center gap-2 text-[11px] font-sans focus-aux tabular-nums">
            <span className="font-bold text-amber-300 whitespace-nowrap">記憶曲線</span>
            <span className="text-slate-600">·</span>
            <span className={`truncate ${srsState && srsState.nextReviewAt <= Date.now() ? 'text-amber-300 font-bold' : 'text-cyan-300'}`}>
              {srsState ? formatNextReviewLabel(srsState) : '新句型'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 sm:gap-1.5 sm:flex sm:items-center w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                playSnap();
                onRateMemory(lesson.id, 'hard');
              }}
              className={`min-h-[30px] px-2.5 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-all active:scale-95 text-center leading-tight whitespace-nowrap shrink-0 ${
                srsState?.lastRating === 'hard'
                  ? 'bg-rose-500/25 border-rose-400 text-rose-200 font-black'
                  : 'bg-slate-900 hover:bg-rose-950/60 border-slate-700/80 hover:border-rose-500/50 text-rose-300'
              }`}
              title="標記再練：立即排入待複習清單"
            >
              再練
            </button>
            <button
              type="button"
              onClick={() => {
                playSnap();
                onRateMemory(lesson.id, 'good');
              }}
              className={`min-h-[30px] px-2.5 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-all active:scale-95 text-center leading-tight tabular-nums whitespace-nowrap shrink-0 ${
                srsState?.lastRating === 'good'
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-black'
                  : 'bg-slate-900 hover:bg-cyan-950/60 border-slate-700/80 hover:border-cyan-500/50 text-cyan-300'
              }`}
              title="1 天後複習"
            >
              1天後
            </button>
            <button
              type="button"
              onClick={() => {
                playSuccess();
                onRateMemory(lesson.id, 'easy');
              }}
              className={`min-h-[30px] px-2.5 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-all active:scale-95 text-center leading-tight tabular-nums whitespace-nowrap shrink-0 ${
                srsState?.lastRating === 'easy'
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-black'
                  : 'bg-slate-900 hover:bg-emerald-950/60 border-slate-700/80 hover:border-emerald-500/50 text-emerald-300'
              }`}
              title="標記秒懂：4 天後再複習"
            >
              秒懂 (4天)
            </button>
          </div>
        </div>
      )}

      {/* Level Navigation Footer: Mobile Cleanroom Glove Swipe Trackpad + Desktop Controls */}
      {(onNextLesson || onPrevLesson) && (
        <div className="mt-auto px-3 py-1.5 bg-slate-950/95 border-t border-slate-800/90 shrink-0">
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
                  playSnap();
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
                    單元 <strong className={swipeActionReady ? 'text-slate-950' : 'text-amber-300'}>{currentIndex + 1}</strong>/{totalLessons}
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
                    playSnap();
                    onPrevLesson();
                  }}
                  className="min-h-[32px] flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-slate-100 font-bold text-xs transition-colors cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                  title="上一關 (←)"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>上一關</span>
                </button>
              )}
            </div>

            {/* Minimal Shortcut Hint (Center Aligned) */}
            <div className="hidden lg:flex items-center gap-2 text-[11px] font-mono focus-meta tabular-nums whitespace-nowrap">
              <span><kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-amber-300 rounded text-[10px] font-bold">Space</kbd> 朗讀</span>
              <span>·</span>
              <span><kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-300 rounded text-[10px] font-bold">S</kbd> 慢讀</span>
              <span>·</span>
              <span><kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-300 rounded text-[10px] font-bold">1/2/3</kbd> 句型</span>
              <span>·</span>
              <span><kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-300 rounded text-[10px] font-bold">← / →</kbd> 換關</span>
              <span>·</span>
              <span><kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-300 rounded text-[10px] font-bold">F</kbd> 收藏</span>
            </div>

            <div className="flex items-center gap-2">
              {onNextLesson && (
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    onNextLesson();
                  }}
                  className="min-h-[32px] flex items-center gap-1.5 px-3.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="下一關 (→)"
                >
                  <span>下一關</span>
                  <ArrowRight className="w-3.5 h-3.5 stroke-[2.4] shrink-0" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Playback & Navigation Dock (< 768px, single-hand thumb friendly) */}
      {typeof document !== 'undefined' && document.body && createPortal(
        <div
          role="region"
          aria-label="手機版快速朗讀與換關底部操作列"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black/80"
        >
          <div className="max-w-lg mx-auto grid grid-cols-4 gap-1.5">
            <button
              type="button"
              disabled={!onPrevLesson}
              onClick={() => {
                if (!onPrevLesson) return;
                playSnap();
                onPrevLesson();
              }}
              className="min-h-[48px] min-w-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              title="上一關"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>上一關</span>
            </button>

            <button
              type="button"
              aria-pressed={isSlowStepReading}
              onClick={() => {
                playSnap();
                sentenceViewerRef.current?.toggleStepReading();
              }}
              className={`min-h-[48px] min-w-[48px] rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                isSlowStepReading
                  ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-black'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
              }`}
              title="逐字慢讀"
            >
              {isSlowStepReading ? <Square className="w-3 h-3 fill-current shrink-0" /> : <Play className="w-3 h-3 fill-current shrink-0" />}
              <span>{isSlowStepReading ? '停止' : '慢讀'}</span>
            </button>

            <button
              type="button"
              aria-pressed={isPlaying}
              onClick={() => handleListenSpeech()}
              className="min-h-[48px] min-w-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              title="整句朗讀"
            >
              {isPlaying ? <Square className="w-3 h-3 fill-current shrink-0" /> : <Volume2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{isPlaying ? '停止' : '朗讀'}</span>
            </button>

            <button
              type="button"
              disabled={!onNextLesson}
              onClick={() => {
                if (!onNextLesson) return;
                playSnap();
                onNextLesson();
              }}
              className="min-h-[48px] min-w-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              title="下一關"
            >
              <span>下一關</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Lesson Personal Note Modal (Portal z-50) */}
      {isNoteModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="關卡個人筆記與實務備忘"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsNoteModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm"
        >
          <motion.div
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="w-full max-w-lg bg-slate-900 border border-amber-400/70 rounded-2xl p-5 space-y-4 shadow-2xl relative"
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
                  className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>儲存筆記</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

    </div>
  );
};

export const LessonCard = React.memo(LessonCardComponent);

