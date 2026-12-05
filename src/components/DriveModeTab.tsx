import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Lesson } from '../types';
import {
  Car,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  RotateCcw,
  Clock,
  Radio,
  Bookmark,
  BookmarkCheck,
  Zap,
  Moon,
  Sun,
  Mic,
  Repeat,
  Volume2,
  Sparkles,
  Settings2,
  RefreshCw,
  Gauge,
  AlertTriangle,
  Activity,
  HelpCircle,
  ListMusic,
  Search,
  X,
  Keyboard,
  Check,
  Shuffle,
  Languages,
  Cloud,
  Eye,
  EyeOff,
  Brain,
  CheckCircle2,
  Download,
  BookOpen,
  Menu
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { VoiceToneSelector } from './VoiceToneSelector';
import {
  PlaylistItem,
  AudioPlaybackMode,
  DRIVE_PLAYBACK_MODES,
  buildDrivePlaylist,
  buildDriveStoryScript,
  getStoryPrefetchTargets,
  getCleanSpeechSegments,
  cleanScenarioLabel,
  speakAsync,
  clearSpeechQueue,
  sleepWithCancel
} from '../utils/drivingAudioPlayer';
import {
  findStandardEnglishVoice,
  findTaiwanChineseVoice,
  resetSpeechEngine,
  speakEnglish,
  unlockAudioContext,
  primeMobileSpeechEngine,
  isAnySpeechPlaying,
  globalAudioScheduler,
  getPreferredVoiceEngine,
  setPreferredVoiceEngine,
  VoiceEngineMode
} from '../utils/speech';
import {
  getAudioCacheStats,
  clearAllAudioCache
} from '../utils/audioCacheDB';
import { playClickSound, playSuccessChime, playWaferSnapSound, playLaserScanSound } from '../utils/audioEffects';
import { prefetchSpeechText, prefetchCloudAudioBatch, CloudAudioBatchProgress } from '../utils/speechPrefetcher';
import {
  startAudioKeepAlive,
  stopAudioKeepAlive,
  updateCarMediaSession,
  pauseCarMediaSession
} from '../utils/audioKeepAlive';
import { VoiceSettingsModal } from './VoiceSettingsModal';
import { DriveTutorialModal } from './DriveTutorialModal';
import { DriveDeepFocusOverlay } from './DriveDeepFocusOverlay';
import { getSentenceKKPhonetic, getWordKKPhonetic, lookupWordDefinition } from '../utils/wordDictionary';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { loadSrsMap, isLessonDueForReview, getDueLessonsCount, rateLessonMemory, formatNextReviewLabel, SrsCardState, MemoryRating } from '../utils/srsScheduler';
import { queueAutoServerSync } from '../utils/serverSyncService';

interface DriveModeTabProps {
  lessons: Lesson[];
  speechSpeed: number;
  setSpeechSpeed?: (speed: number) => void;
  bookmarkedLessons?: Lesson[];
  onToggleBookmark?: (lesson: Lesson) => void;
}

type PacingMode = 'compact' | 'standard' | 'relaxed';
type DriveRepeatMode = 'all' | 'one' | 'shuffle';

const DRIVE_PREFS_STORAGE_KEY = 'fse_drive_prefs_v3';

interface StoredDrivePrefs {
  playbackMode?: AudioPlaybackMode;
  repeatMode?: DriveRepeatMode;
  singleRepeatCount?: 1 | 2 | 3;
  speedMultiplier?: number;
  pacingMode?: PacingMode;
  selectedCategory?: string;
  includeChineseCue?: boolean;
  blindMode?: boolean;
  currentIndex?: number;
  elementarySimpleMode?: boolean;
  autoDeepFocusMask?: boolean;
}

function loadDrivePrefs(): StoredDrivePrefs {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(DRIVE_PREFS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StoredDrivePrefs;
  } catch {}
  return {};
}

export const DriveModeTab: React.FC<DriveModeTabProps> = ({
  lessons,
  speechSpeed,
  setSpeechSpeed,
  bookmarkedLessons = [],
  onToggleBookmark
}) => {
  const initialPrefs = useMemo(() => loadDrivePrefs(), []);

  // Player Configuration State (Default: 故事學習模式 story_mode)
  const [playbackMode, setPlaybackMode] = useState<AudioPlaybackMode>(() => {
    const visibleModes: AudioPlaybackMode[] = ['story_mode', 'english_repeat', 'follow_repeat', 'svo_breakdown'];
    return initialPrefs.playbackMode && visibleModes.includes(initialPrefs.playbackMode)
      ? initialPrefs.playbackMode
      : 'story_mode';
  });
  const [repeatMode, setRepeatMode] = useState<DriveRepeatMode>(
    initialPrefs.repeatMode === 'one' || initialPrefs.repeatMode === 'shuffle' ? initialPrefs.repeatMode : 'all'
  );
  const [singleRepeatCount, setSingleRepeatCount] = useState<1 | 2 | 3>(
    initialPrefs.singleRepeatCount === 2 || initialPrefs.singleRepeatCount === 3 ? initialPrefs.singleRepeatCount : 1
  );
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(
    typeof initialPrefs.speedMultiplier === 'number' ? initialPrefs.speedMultiplier : 0.85
  );
  const [pacingMode, setPacingMode] = useState<PacingMode>(
    initialPrefs.pacingMode === 'compact' || initialPrefs.pacingMode === 'relaxed' ? initialPrefs.pacingMode : 'standard'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    const normalizeCat = (cat?: string) => {
      if (!cat) return 'all';
      if (['all', 'aoi', 'machine', 'due', 'bookmarks'].includes(cat)) return cat;
      if (['foup', 'vacuum', 'rf', 'mfc', 'alarm'].includes(cat)) return 'machine';
      return 'all';
    };
    try {
      const pending = localStorage.getItem('fse_drive_pending_category');
      if (pending) {
        localStorage.removeItem('fse_drive_pending_category');
        return normalizeCat(pending);
      }
    } catch {}
    return normalizeCat(initialPrefs.selectedCategory);
  });
  const [includeChineseCue, setIncludeChineseCue] = useState<boolean>(
    typeof initialPrefs.includeChineseCue === 'boolean' ? initialPrefs.includeChineseCue : true
  );
  const [elementarySimpleMode, setElementarySimpleMode] = useState<boolean>(
    typeof initialPrefs.elementarySimpleMode === 'boolean' ? initialPrefs.elementarySimpleMode : true
  );
  const [blindMode, setBlindMode] = useState<boolean>(Boolean(initialPrefs.blindMode));
  const [isBlindRevealed, setIsBlindRevealed] = useState<boolean>(false);
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngineMode>(() => getPreferredVoiceEngine());
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [remainingSleepSeconds, setRemainingSleepSeconds] = useState<number | null>(null);
  const [isNightMode, setIsNightMode] = useState<boolean>(true);
  const [isAutoAdvance, setIsAutoAdvance] = useState<boolean>(true);

  // Runtime Playback State
  const [currentIndex, setCurrentIndex] = useState<number>(
    typeof initialPrefs.currentIndex === 'number' && initialPrefs.currentIndex >= 0 ? initialPrefs.currentIndex : 0
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [currentStepPrompt, setCurrentStepPrompt] = useState<string>('自然男聲「情境拆解故事聽」已就緒，點擊開始邊開邊學');
  const [activeBlockIndex, setActiveBlockIndex] = useState<number | null>(null);
  const [tappedBlockIdx, setTappedBlockIdx] = useState<number | null>(null);
  const [tappedSvoRole, setTappedSvoRole] = useState<'subject' | 'verb' | 'bridge' | 'object' | null>(null);
  const [svoRippleCounter, setSvoRippleCounter] = useState<number>(0);
  const [activeHighlightZone, setActiveHighlightZone] = useState<'main' | 'upgrade' | 'variation-0' | 'variation-1' | 'dialogue' | null>(null);
  const [inspectedWord, setInspectedWord] = useState<{ word: string; kk: string; sound: string; meaning: string } | null>(null);
  const [isEchoCountdown, setIsEchoCountdown] = useState<number | null>(null);
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const [testVoiceInfo, setTestVoiceInfo] = useState<string | null>(null);
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState<boolean>(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);
  const [isTracklistOpen, setIsTracklistOpen] = useState<boolean>(false);
  const [tracklistSearch, setTracklistSearch] = useState<string>('');
  const [showDriveConfig, setShowDriveConfig] = useState<boolean>(false);
  const [autoDeepFocusMask, setAutoDeepFocusMask] = useState<boolean>(
    typeof initialPrefs.autoDeepFocusMask === 'boolean' ? initialPrefs.autoDeepFocusMask : true
  );
  const [isDeepFocusOpen, setIsDeepFocusOpen] = useState<boolean>(false);
  const deepFocusDismissedRef = useRef<boolean>(false);

  // IndexedDB Cache State
  const [cachedSnippetsCount, setCachedSnippetsCount] = useState<number>(0);
  const [playableBlobCount, setPlayableBlobCount] = useState<number>(0);
  const [isCacheWarm, setIsCacheWarm] = useState<boolean>(false);
  const [isPreloadingAudio, setIsPreloadingAudio] = useState<boolean>(false);
  const [preloadProgress, setPreloadProgress] = useState<CloudAudioBatchProgress | null>(null);
  const preloadAbortRef = useRef<AbortController | null>(null);

  // Visualizer & Speech Health Diagnostics State
  const [speechEnergy, setSpeechEnergy] = useState<number[]>(new Array(24).fill(10));
  const [isSynthesizerSpeaking, setIsSynthesizerSpeaking] = useState<boolean>(false);
  const [engineHealthError, setEngineHealthError] = useState<string | null>(null);

  // Concurrency Session Ref & Mutex Lock
  const sessionCounterRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const currentIndexRef = useRef<number>(currentIndex);
  const isTransitioningRef = useRef<boolean>(false);
  const isEchoWaitingRef = useRef<boolean>(false);
  const autoRecoveryAttemptsRef = useRef<number>(0);
  const wakeLockRef = useRef<any>(null);
  const rafVisualizerIdRef = useRef<number | null>(null);
  const speechSpeakingRef = useRef<boolean>(false);
  const lastActiveTimestampRef = useRef<number>(Date.now());
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const testVoiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Live config refs so runLoop always reflects user changes during playback
  const playbackModeRef = useRef<AudioPlaybackMode>(playbackMode);
  playbackModeRef.current = playbackMode;
  const repeatModeRef = useRef<DriveRepeatMode>(repeatMode);
  repeatModeRef.current = repeatMode;
  const singleRepeatCountRef = useRef<1 | 2 | 3>(singleRepeatCount);
  singleRepeatCountRef.current = singleRepeatCount;
  const speedMultiplierRef = useRef<number>(speedMultiplier);
  speedMultiplierRef.current = speedMultiplier;
  const includeChineseCueRef = useRef<boolean>(includeChineseCue);
  includeChineseCueRef.current = includeChineseCue;
  const elementarySimpleModeRef = useRef<boolean>(elementarySimpleMode);
  elementarySimpleModeRef.current = elementarySimpleMode;
  const isAutoAdvanceRef = useRef<boolean>(isAutoAdvance);
  isAutoAdvanceRef.current = isAutoAdvance;

  // Persist user preferences cleanly
  useEffect(() => {
    try {
      const payload: StoredDrivePrefs = {
        playbackMode,
        repeatMode,
        singleRepeatCount,
        speedMultiplier,
        pacingMode,
        selectedCategory,
        includeChineseCue,
        blindMode,
        currentIndex,
        elementarySimpleMode,
        autoDeepFocusMask,
      };
      localStorage.setItem(DRIVE_PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }, [playbackMode, repeatMode, singleRepeatCount, speedMultiplier, pacingMode, selectedCategory, includeChineseCue, blindMode, currentIndex, elementarySimpleMode, autoDeepFocusMask]);

  // 駕車故事播放時自動進入深層專注遮罩（手動退出後，該次連續播放期間不強制重複彈出）
  useEffect(() => {
    if (playbackMode === 'story_mode' && isPlaying) {
      if (autoDeepFocusMask && !deepFocusDismissedRef.current) {
        setShowDriveConfig(false);
        setIsTracklistOpen(false);
        setIsDeepFocusOpen(true);
      }
    } else if (!isPlaying && !isDeepFocusOpen) {
      deepFocusDismissedRef.current = false;
    }
  }, [playbackMode, isPlaying, autoDeepFocusMask, isDeepFocusOpen]);

  useEffect(() => {
    if (playbackMode !== 'story_mode') {
      deepFocusDismissedRef.current = false;
      setIsDeepFocusOpen(false);
    }
  }, [playbackMode]);

  // Listen for voice engine changes and external category jumps
  useEffect(() => {
    const syncEngine = () => setVoiceEngine(getPreferredVoiceEngine());
    const handleCategoryJump = (e: Event) => {
      const cat = (e as CustomEvent)?.detail?.category;
      if (typeof cat === 'string' && cat) {
        setSelectedCategory(cat);
        currentIndexRef.current = 0;
        setCurrentIndex(0);
      }
    };
    window.addEventListener('fse-voice-changed', syncEngine);
    window.addEventListener('fse-drive-select-category', handleCategoryJump);
    return () => {
      window.removeEventListener('fse-voice-changed', syncEngine);
      window.removeEventListener('fse-drive-select-category', handleCategoryJump);
    };
  }, []);

  // Refresh cache stats
  const refreshCacheStats = async () => {
    try {
      const stats = await getAudioCacheStats();
      setCachedSnippetsCount(stats.count);
      setPlayableBlobCount(stats.playableBlobCount);
      setIsCacheWarm(stats.playableBlobCount > 0 || stats.count > 0);
    } catch {}
  };

  useEffect(() => {
    refreshCacheStats();
    return () => {
      preloadAbortRef.current?.abort();
    };
  }, []);

  // Keep refs in sync
  useEffect(() => {
    isPlayingRef.current = isPlaying;
    if (isPlaying) {
      lastActiveTimestampRef.current = Date.now();
    }
  }, [isPlaying]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
    setIsBlindRevealed(false);
    setInspectedWord(null);
    setActiveBlockIndex(null);
    setTappedBlockIdx(null);
    setTappedSvoRole(null);
    setActiveHighlightZone(null);
  }, [currentIndex]);

  const [srsMap, setSrsMap] = useState<Record<string, SrsCardState>>(() => loadSrsMap());

  useEffect(() => {
    const refreshSrs = () => setSrsMap(loadSrsMap());
    window.addEventListener('fse-srs-updated', refreshSrs);
    window.addEventListener('storage', refreshSrs);
    return () => {
      window.removeEventListener('fse-srs-updated', refreshSrs);
      window.removeEventListener('storage', refreshSrs);
    };
  }, []);

  const dueCount = useMemo(() => getDueLessonsCount(lessons, srsMap), [lessons, srsMap]);

  // Build full raw playlist
  const allPlaylistItems: PlaylistItem[] = useMemo(() => {
    return buildDrivePlaylist(lessons);
  }, [lessons]);

  // Filter playlist by category, due review status, or bookmarks
  const playlist: PlaylistItem[] = useMemo(() => {
    if (selectedCategory === 'due') {
      return allPlaylistItems.filter((item) => isLessonDueForReview(item.lessonId, srsMap));
    }
    if (selectedCategory === 'bookmarks') {
      const bookmarkedIds = new Set(bookmarkedLessons.map((b) => b.id));
      return allPlaylistItems.filter((item) => bookmarkedIds.has(item.lessonId));
    }
    if (selectedCategory === 'all') {
      return allPlaylistItems;
    }
    return allPlaylistItems.filter((item) => {
      const text = `${item.scenario} ${item.english} ${item.chinese}`.toLowerCase();
      if (selectedCategory === 'aoi') return text.includes('aoi') || text.includes('substrate') || text.includes('bump') || text.includes('underfill') || text.includes('golden sample') || text.includes('sucker') || text.includes('roller') || text.includes('jig') || text.includes('ocv') || text.includes('ocr') || text.includes('光學') || text.includes('基板') || text.includes('錫球') || text.includes('公開單元');
      if (selectedCategory === 'machine') return text.includes('foup') || text.includes('arm') || text.includes('robot') || text.includes('vacuum') || text.includes('chamber') || text.includes('rf') || text.includes('plasma') || text.includes('mfc') || text.includes('gas') || text.includes('valve') || text.includes('alarm') || text.includes('error') || text.includes('sensor') || text.includes('motor') || text.includes('腔體') || text.includes('手臂') || text.includes('閥門') || text.includes('警報');
      if (selectedCategory === 'foup') return text.includes('foup') || text.includes('arm') || text.includes('robot') || text.includes('傳送') || text.includes('晶圓');
      if (selectedCategory === 'vacuum') return text.includes('vacuum') || text.includes('chamber') || text.includes('pressure') || text.includes('真空') || text.includes('腔體');
      if (selectedCategory === 'rf') return text.includes('rf') || text.includes('plasma') || text.includes('match') || text.includes('射頻') || text.includes('電漿');
      if (selectedCategory === 'mfc') return text.includes('mfc') || text.includes('gas') || text.includes('flow') || text.includes('valve') || text.includes('流量') || text.includes('閥門');
      if (selectedCategory === 'alarm') return text.includes('alarm') || text.includes('error') || text.includes('hold') || text.includes('report') || text.includes('警報') || text.includes('交接');
      return true;
    });
  }, [allPlaylistItems, selectedCategory, bookmarkedLessons, srsMap]);

  const playlistRef = useRef<PlaylistItem[]>(playlist);
  playlistRef.current = playlist;

  // Ensure index validity
  const safeCurrentIndex = useMemo(() => {
    if (playlist.length === 0) return 0;
    return Math.min(Math.max(0, currentIndex), playlist.length - 1);
  }, [currentIndex, playlist.length]);

  useEffect(() => {
    if (playlist.length === 0 && isPlayingRef.current) {
      stopPlaybackRef.current();
    } else if (playlist.length > 0 && currentIndex >= playlist.length) {
      setCurrentIndex(playlist.length - 1);
    }
  }, [playlist.length, currentIndex]);

  const safeCurrentIndexRef = useRef<number>(safeCurrentIndex);
  safeCurrentIndexRef.current = safeCurrentIndex;

  const currentItem = playlist[safeCurrentIndex];
  const currentStoryScript = useMemo(() => {
    if (!currentItem) return null;
    return buildDriveStoryScript(currentItem, safeCurrentIndex, playlist.length);
  }, [currentItem, safeCurrentIndex, playlist.length]);

  // Pause duration based on pacing mode
  const pauseDuration = useMemo(() => {
    if (pacingMode === 'compact') return 500;
    if (pacingMode === 'standard') return 1200;
    return 2000;
  }, [pacingMode]);

  const pauseDurationRef = useRef<number>(pauseDuration);
  pauseDurationRef.current = pauseDuration;

  /**
   * 1. requestAnimationFrame 僅驅動前景 24 頻段聲波視覺化（避免背景分頁/鎖屏 rAF 暫停引發誤判停滯）
   * 2. 獨立的 2000ms 健康度巡檢 + visibilitychange 喚醒校正：僅於前景真正完全靜默逾時才觸發平滑自癒
   */
  useEffect(() => {
    let animFrame: number;
    let tickCount = 0;
    let lastRenderAt = 0;
    let lastSpeaking: boolean | null = null;
    let settledIdle = false;

    const monitorLoop = (now: number) => {
      if (now - lastRenderAt >= 95) {
        lastRenderAt = now;
        const synthSpeaking = !!isAnySpeechPlaying();
        speechSpeakingRef.current = synthSpeaking;
        if (synthSpeaking !== lastSpeaking) {
          lastSpeaking = synthSpeaking;
          setIsSynthesizerSpeaking(synthSpeaking);
        }

        if (synthSpeaking || isEchoWaitingRef.current) {
          lastActiveTimestampRef.current = Date.now();
          if (synthSpeaking) {
            autoRecoveryAttemptsRef.current = 0;
            setEngineHealthError((prev) => (prev ? null : prev));
          }
        }

        if (synthSpeaking) {
          tickCount++;
          settledIdle = false;
          const bars = Array.from({ length: 24 }, (_, i) => {
            const wave = Math.sin(tickCount * 0.42 + i * 0.35);
            const noise = Math.random() * 0.22;
            const height = Math.max(16, Math.min(100, (wave * 0.45 + 0.55 + noise) * 92));
            return height;
          });
          setSpeechEnergy(bars);
        } else if (!settledIdle) {
          setSpeechEnergy((prev) => {
            let stillDecaying = false;
            const next = prev.map((val) => {
              const decayed = Math.max(8, val * 0.72);
              if (decayed > 8.5) stillDecaying = true;
              return decayed;
            });
            if (!stillDecaying) {
              settledIdle = true;
              return prev.map(() => 8);
            }
            return next;
          });
        }
      }

      animFrame = requestAnimationFrame(monitorLoop);
    };

    const handleVisibilityRefresh = () => {
      // 從背景分頁或手機鎖屏返回時先重置計時基準，杜絕因 rAF 休眠超過 22 秒被誤判為語音卡死而硬中斷
      if (document.visibilityState === 'visible') {
        lastActiveTimestampRef.current = Date.now();
      }
    };

    const healthCheckInterval = setInterval(() => {
      const synthSpeaking = isAnySpeechPlaying();
      const schedulerState = globalAudioScheduler.getState();
      const schedulerBusyPhase =
        schedulerState.enginePhase === 'BUFFERING' ||
        schedulerState.enginePhase === 'PLAYING_CLOUD' ||
        schedulerState.enginePhase === 'PLAYING_NATIVE' ||
        schedulerState.enginePhase === 'RECOVERING' ||
        schedulerState.enginePhase === 'INTER_SENTENCE_BUFFER';

      if (synthSpeaking || schedulerBusyPhase || isEchoWaitingRef.current) {
        lastActiveTimestampRef.current = Date.now();
        if (synthSpeaking) {
          autoRecoveryAttemptsRef.current = 0;
          setEngineHealthError((prev) => (prev ? null : prev));
        }
        return;
      }

      // 僅在播放中且整個語音排程器完全處於 IDLE 無動作逾 24 秒才判定失聯並自動重啟
      if (isPlayingRef.current && document.visibilityState === 'visible') {
        const idleDuration = Date.now() - lastActiveTimestampRef.current;
        if (idleDuration > 24000) {
          console.warn("[SpeechDiagnostic] 語音通道逾時停滯，自動重新校準中...");
          lastActiveTimestampRef.current = Date.now();
          if (autoRecoveryAttemptsRef.current < 3) {
            autoRecoveryAttemptsRef.current += 1;
            setEngineHealthError(`語音通道逾時停滯（卡在第 ${currentIndexRef.current + 1} 句），已自動校準並恢復連播`);
            resetSpeechEngine();
            unlockAudioContext();
            primeMobileSpeechEngine();
            if (transitionTimerRef.current) {
              clearTimeout(transitionTimerRef.current);
              transitionTimerRef.current = null;
            }
            const recoverIdx = safeCurrentIndexRef.current;
            sessionCounterRef.current++;
            transitionTimerRef.current = setTimeout(() => {
              transitionTimerRef.current = null;
              startPlaybackRef.current(recoverIdx);
            }, 180);
          } else {
            autoRecoveryAttemptsRef.current = 0;
            setEngineHealthError(`語音通道持續逾時（第 ${currentIndexRef.current + 1} 句），已安全暫停並重置，請點「連播」或「試聽」確認音效`);
            stopPlaybackRef.current();
          }
        }
      }
    }, 2000);

    document.addEventListener('visibilitychange', handleVisibilityRefresh, { passive: true });
    animFrame = requestAnimationFrame(monitorLoop);
    rafVisualizerIdRef.current = animFrame;

    return () => {
      if (animFrame) cancelAnimationFrame(animFrame);
      clearInterval(healthCheckInterval);
      document.removeEventListener('visibilitychange', handleVisibilityRefresh);
    };
  }, []);

  // Prefetch speech for upcoming tracks in IndexedDB
  useEffect(() => {
    if (playlist.length === 0) return;
    const nextIdx1 = (safeCurrentIndex + 1) % playlist.length;
    const nextIdx2 = (safeCurrentIndex + 2) % playlist.length;
    const nextItem1 = playlist[nextIdx1];
    const nextItem2 = playlist[nextIdx2];

    if (nextItem1) {
      if (playbackMode === 'story_mode') {
        const storyTargets = getStoryPrefetchTargets(
          nextItem1,
          nextIdx1,
          playlist.length,
          elementarySimpleMode
        );
        // 僅溫和預載下集前 2 句（情境 + 核心句），避免一次爆衝過多 API 請求觸發限流
        storyTargets.slice(0, 2).forEach((t) => {
          prefetchSpeechText(t.text, t.lang, t.lang === 'zh-TW' ? 1.0 : speedMultiplier).catch(() => {});
        });
      } else {
        if (nextItem1.english) prefetchSpeechText(nextItem1.english, 'en-US', speedMultiplier).catch(() => {});
        if (includeChineseCue && nextItem1.chinese) prefetchSpeechText(nextItem1.chinese, 'zh-TW', 1.0).catch(() => {});
      }
    }
    if (nextItem2 && playbackMode !== 'story_mode') {
      if (nextItem2.english) prefetchSpeechText(nextItem2.english, 'en-US', speedMultiplier).catch(() => {});
    }

    const statsTimer = setTimeout(() => {
      refreshCacheStats();
    }, 1200);
    return () => clearTimeout(statsTimer);
  }, [safeCurrentIndex, playlist, speedMultiplier, playbackMode, includeChineseCue]);

  // Screen WakeLock handling
  useEffect(() => {
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && (navigator as any).wakeLock) {
          wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        }
      } catch {}
    };

    if (isPlaying) {
      requestWakeLock();
    } else if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }

    return () => {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
      }
    };
  }, [isPlaying]);

  // Sleep timer countdown (pure state tick)
  useEffect(() => {
    if (remainingSleepSeconds === null || remainingSleepSeconds <= 0 || !isPlaying) return;
    const interval = setInterval(() => {
      setRemainingSleepSeconds((prev) => {
        if (prev === null || prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [remainingSleepSeconds !== null && remainingSleepSeconds > 0, isPlaying]);

  // Trigger stop cleanly when sleep timer hits 0 (no side effects inside state updater)
  useEffect(() => {
    if (remainingSleepSeconds === 0 && isPlaying) {
      stopPlayback();
      setSleepTimerMinutes(null);
      setRemainingSleepSeconds(null);
    }
  }, [remainingSleepSeconds, isPlaying]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      sessionCounterRef.current++;
      isPlayingRef.current = false;
      isEchoWaitingRef.current = false;
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (testVoiceTimerRef.current) {
        clearTimeout(testVoiceTimerRef.current);
        testVoiceTimerRef.current = null;
      }
      clearSpeechQueue();
      stopAudioKeepAlive();
      pauseCarMediaSession();
    };
  }, []);

  /**
   * 播放單句內容的音訊完整流程（全面「英文學習優先」設計，徹底修正只播翻譯與空字串 Bug）
   */
  const playItemSequence = async (item: PlaylistItem, sessionId: number): Promise<boolean> => {
    const isCancelled = () => sessionCounterRef.current !== sessionId || !isPlayingRef.current;

    if (!item || isCancelled()) return false;

    updateCarMediaSession(
      {
        title: item.english,
        artist: `${cleanScenarioLabel(item.scenario)} • ${item.chinese}`,
        album: '晶圓廠無塵室英文隨身聽'
      },
      {
        onPlay: () => {
          if (!isPlayingRef.current) togglePlayPause();
        },
        onPause: () => {
          if (isPlayingRef.current) togglePlayPause();
        },
        onNext: () => handleNextTrack(),
        onPrev: () => handlePrevTrack()
      }
    );

    const activeSpeed = speedMultiplierRef.current;
    const slowSpeed = Math.max(0.7, Number((activeSpeed * 0.84).toFixed(2)));
    const normalSpeed = activeSpeed;
    const p = pauseDurationRef.current;
    const mode = playbackModeRef.current;
    const withChinese = includeChineseCueRef.current;

    const {
      english: rawCleanEnglish,
      chinese: rawCleanChinese,
      focusEnglish
    } = getCleanSpeechSegments(item);

    const hasDistinctFocus =
      Boolean(focusEnglish) &&
      focusEnglish.toLowerCase() !== rawCleanEnglish.toLowerCase();

    try {
      // 模式 0 (預設): 情境拆解故事聽 / 進階實戰故事聽
      if (mode === 'story_mode') {
        const story = buildDriveStoryScript(item, currentIndexRef.current, Math.max(1, playlistRef.current.length));
        const useElementary = elementarySimpleModeRef.current;

        if (useElementary) {
          const elem = story.elementary;
          const elemSlowRate = Math.max(0.76, Number((activeSpeed * 0.88).toFixed(2)));

          // Step 1: 溫暖自然男聲情境導入（1.0x 原聲無變速失真）
          setCurrentStepIndex(1);
          setActiveBlockIndex(null);
          setActiveHighlightZone(null);
          if (withChinese && elem.buddyIntroZh) {
            setCurrentStepPrompt(`🎙️ 情境導入：${elem.simpleChinese}`);
            await speakAsync(elem.buddyIntroZh, 'zh-TW', 1.0, isCancelled, Math.max(240, p * 0.42));
            if (isCancelled()) return false;
          }

          // Step 2: 慢速聽清完整道地英文原句
          setCurrentStepIndex(2);
          setActiveHighlightZone('main');
          setCurrentStepPrompt(`🎧 慢速完整句：${elem.simpleEnglish}`);
          await speakAsync(elem.simpleEnglish, 'en-US', elemSlowRate, isCancelled, Math.max(380, p * 0.6));
          setActiveHighlightZone(null);
          if (isCancelled()) return false;

          // Step 3: 逐塊聲畫同步拆解（逐塊唸出真實英文語塊 + 燈號同步 + 流暢中文串接）
          setCurrentStepIndex(3);
          for (let bIdx = 0; bIdx < elem.blocks.length; bIdx++) {
            if (isCancelled()) return false;
            const block = elem.blocks[bIdx];
            setActiveBlockIndex(bIdx);
            setCurrentStepPrompt(`🧩 ${block.stepLabel}：${block.en} ＝ ${block.zh}（${block.taiwanSound}）`);
            await speakAsync(block.en, 'en-US', elemSlowRate, isCancelled, 240);
            if (isCancelled()) return false;
          }
          setActiveBlockIndex(null);
          if (withChinese && elem.batchedBreakdownZh) {
            setCurrentStepPrompt(`💡 語塊串聯：${elem.blocks.map((b) => `${b.en}（${b.zh}）`).join(' + ')}`);
            await speakAsync(elem.batchedBreakdownZh, 'zh-TW', 1.0, isCancelled, Math.max(240, p * 0.42));
            if (isCancelled()) return false;
          }

          // Step 4: 加一個 Please 變禮貌實戰句（動詞自動原形、文法 100% 正確）
          setCurrentStepIndex(4);
          setActiveHighlightZone('upgrade');
          if (withChinese && elem.easyUpgradeZh) {
            setCurrentStepPrompt(`✨ 禮貌升級：${elem.easyUpgradeEn}`);
            await speakAsync(elem.easyUpgradeZh, 'zh-TW', 1.0, isCancelled, 180);
            if (isCancelled()) return false;
          }
          setCurrentStepPrompt(`🗣️ 禮貌實戰：${elem.easyUpgradeEn}`);
          await speakAsync(elem.easyUpgradeEn, 'en-US', elemSlowRate, isCancelled, Math.max(360, p * 0.55));
          setActiveHighlightZone(null);
          if (isCancelled()) return false;

          // Step 5: 3 秒輕鬆開口跟讀 + 母語自然原速定型
          setCurrentStepIndex(5);
          setActiveHighlightZone('main');
          isEchoWaitingRef.current = true;
          try {
            for (let sec = 3; sec >= 1; sec--) {
              if (isCancelled()) return false;
              setIsEchoCountdown(sec);
              setCurrentStepPrompt(`🎤 換你開口跟讀（${sec} 秒）：${elem.simpleEnglish}`);
              await sleepWithCancel(900, isCancelled);
            }
          } finally {
            isEchoWaitingRef.current = false;
            setIsEchoCountdown(null);
          }
          if (isCancelled()) return false;

          setCurrentStepPrompt(`✓ 原速自然連音定型：${elem.simpleEnglish}`);
          await speakAsync(elem.simpleEnglish, 'en-US', Math.min(1.0, Math.max(0.92, normalSpeed)), isCancelled, Math.max(580, p * 1.1));
          setActiveHighlightZone(null);
          if (isCancelled()) return false;
        } else {
          // 進階實戰模式
          // Step 1: 簡短自然口語情境引入 ➔ 慢速聽清核心英文句
          setCurrentStepIndex(1);
          setActiveBlockIndex(null);
          setActiveHighlightZone(null);
          if (withChinese && story.openingNarration) {
            setCurrentStepPrompt(`📖 情境引入：${story.episodeTitle}`);
            await speakAsync(story.openingNarration, 'zh-TW', 1.0, isCancelled, Math.max(240, p * 0.4));
            if (isCancelled()) return false;
          }
          setActiveHighlightZone('main');
          setCurrentStepPrompt('🎧 核心實戰句（自然慢速聽清連音）');
          await speakAsync(rawCleanEnglish, 'en-US', slowSpeed, isCancelled, Math.max(360, p * 0.55));
          setActiveHighlightZone(null);
          if (isCancelled()) return false;

          // Step 2: 核心字塊拆解
          setCurrentStepIndex(2);
          if (withChinese && story.breakdownSegments.length > 0) {
            setCurrentStepPrompt('💡 關鍵字塊拆解 — 動作與元件一次記住');
            for (const seg of story.breakdownSegments) {
              if (isCancelled()) return false;
              const segRate = seg.lang === 'en-US' ? slowSpeed : 1.0;
              await speakAsync(seg.text, seg.lang, segRate, isCancelled, seg.bufferAfterMs);
              if (isCancelled()) return false;
            }
            await sleepWithCancel(Math.max(180, Math.round(p * 0.25)), isCancelled);
            if (isCancelled()) return false;
          } else if (hasDistinctFocus) {
            setCurrentStepPrompt(`🎯 核心關鍵詞：${focusEnglish}`);
            await speakAsync(focusEnglish, 'en-US', slowSpeed, isCancelled, Math.max(320, p * 0.5));
            if (isCancelled()) return false;
          }

          // Step 3: 一句多用（高亮對應卡片）
          setCurrentStepIndex(3);
          for (let vIdx = 0; vIdx < story.variations.length; vIdx++) {
            const variation = story.variations[vIdx];
            if (isCancelled()) return false;
            setActiveHighlightZone(vIdx === 0 ? 'variation-0' : 'variation-1');
            if (withChinese && variation.chineseCue) {
              setCurrentStepPrompt(`🔁 一句多用 · ${variation.tag}`);
              await speakAsync(variation.chineseCue, 'zh-TW', 1.0, isCancelled, 180);
              if (isCancelled()) return false;
            }
            setCurrentStepPrompt(`🗣️ ${variation.tag}：${variation.english}`);
            await speakAsync(variation.english, 'en-US', normalSpeed, isCancelled, Math.max(420, p * 0.6));
            if (isCancelled()) return false;
          }
          setActiveHighlightZone(null);

          // Step 4: 老外同事現場提問 ➔ 換你開口接話
          setCurrentStepIndex(4);
          setActiveHighlightZone('dialogue');
          if (withChinese && story.colleagueDialogue.promptZh) {
            setCurrentStepPrompt('💬 現場實戰接話 — 準備聽同事提問');
            await speakAsync(story.colleagueDialogue.promptZh, 'zh-TW', 1.0, isCancelled, 200);
            if (isCancelled()) return false;
          }
          setCurrentStepPrompt(`👤 同事問：${story.colleagueDialogue.questionEn}`);
          await speakAsync(story.colleagueDialogue.questionEn, 'en-US', normalSpeed, isCancelled, 240);
          if (isCancelled()) return false;

          isEchoWaitingRef.current = true;
          try {
            for (let sec = 3; sec >= 1; sec--) {
              if (isCancelled()) return false;
              setIsEchoCountdown(sec);
              setCurrentStepPrompt(`🎤 換你開口回答（${sec} 秒後播標準回覆）`);
              await sleepWithCancel(850, isCancelled);
            }
          } finally {
            isEchoWaitingRef.current = false;
            setIsEchoCountdown(null);
          }
          if (isCancelled()) return false;

          setActiveHighlightZone('main');
          setCurrentStepPrompt(`✓ 標準實戰回覆：${rawCleanEnglish}`);
          await speakAsync(rawCleanEnglish, 'en-US', normalSpeed, isCancelled, Math.max(380, p * 0.55));
          if (isCancelled()) return false;

          // Step 5: 自然原速定型收尾
          setCurrentStepIndex(5);
          if (withChinese && story.closingCue) {
            setCurrentStepPrompt('✨ 原速定型收尾');
            await speakAsync(story.closingCue, 'zh-TW', 1.0, isCancelled, 180);
            if (isCancelled()) return false;
          }
          setCurrentStepPrompt('✓ 母語自然原速定型');
          await speakAsync(rawCleanEnglish, 'en-US', normalSpeed, isCancelled, Math.max(600, p * 1.15));
          setActiveHighlightZone(null);
          if (isCancelled()) return false;
        }
      }

      // 模式 1: 英文精聽五步（先慢速英文 ➔ 核心字彙焦點 ➔ 簡潔中文理解 ➔ 節奏回想 ➔ 原速美語強化收尾）
      else if (mode === 'full_flow') {
        // Step 1: 慢速清晰英文（首聽抓準音節與字尾子音）
        setCurrentStepIndex(1);
        setCurrentStepPrompt('🎧 慢速清晰英文 — 抓準每個單字發音');
        await speakAsync(rawCleanEnglish, 'en-US', slowSpeed, isCancelled, Math.max(350, p * 0.65));
        if (isCancelled()) return false;

        // Step 2: 核心動作與目標字詞焦點（或字詞重複精聽）
        setCurrentStepIndex(2);
        if (hasDistinctFocus) {
          setCurrentStepPrompt(`🎯 核心焦點字彙：${focusEnglish}`);
          await speakAsync(focusEnglish, 'en-US', slowSpeed, isCancelled, Math.max(300, p * 0.55));
        } else {
          setCurrentStepPrompt('🎯 關鍵發音細節再聽一遍');
          await speakAsync(rawCleanEnglish, 'en-US', Math.max(0.7, slowSpeed - 0.05), isCancelled, Math.max(300, p * 0.55));
        }
        if (isCancelled()) return false;

        // Step 3: 簡潔中文點撥（不唸「中文意思是：」廢話，關閉中文輔助時則轉為輕量停頓思考）
        setCurrentStepIndex(3);
        if (withChinese && rawCleanChinese) {
          setCurrentStepPrompt(`💡 中文理解：${item.chinese}`);
          await speakAsync(rawCleanChinese, 'zh-TW', 1.0, isCancelled, Math.max(350, p * 0.6));
          if (isCancelled()) return false;
        } else {
          setCurrentStepPrompt('🧠 默念句意與畫面連結');
          await sleepWithCancel(Math.max(450, p * 0.6), isCancelled);
          if (isCancelled()) return false;
        }

        // Step 4: 主動口語默念留白（大腦主動喚起英文輸出）
        setCurrentStepIndex(4);
        setCurrentStepPrompt('🗣️ 預備跟讀節奏 — 跟著在心中複誦');
        await sleepWithCancel(Math.max(550, Math.round(p * 0.75)), isCancelled);
        if (isCancelled()) return false;

        // Step 5: 原速自然美語強化（結尾一定停留在英文，形成耳朵定型記憶）
        setCurrentStepIndex(5);
        setCurrentStepPrompt('⚡ 母語原速強化定型');
        await speakAsync(rawCleanEnglish, 'en-US', normalSpeed, isCancelled, Math.max(500, p * 1.1));
        if (isCancelled()) return false;
      }

      // 模式 2: 開口跟讀 3s 特訓 (Echo Mode)
      else if (mode === 'follow_repeat') {
        // Step 1: 慢速英文示範
        setCurrentStepIndex(1);
        setCurrentStepPrompt('🎧 慢速美語示範');
        await speakAsync(rawCleanEnglish, 'en-US', slowSpeed, isCancelled, 450);
        if (isCancelled()) return false;

        // Step 2: 簡潔中文重點提示
        setCurrentStepIndex(2);
        if (withChinese && rawCleanChinese) {
          setCurrentStepPrompt(`💡 重點句意：${item.chinese}`);
          await speakAsync(rawCleanChinese, 'zh-TW', 1.05, isCancelled, 400);
          if (isCancelled()) return false;
        } else {
          setCurrentStepPrompt('🎯 關鍵語塊整理');
          await speakAsync(hasDistinctFocus ? focusEnglish : rawCleanEnglish, 'en-US', slowSpeed, isCancelled, 400);
          if (isCancelled()) return false;
        }

        // Step 3: 原速示範 ➔ 1.1 秒「回音法」腦中重播（融合史嘉琳回音學習法）
        setCurrentStepIndex(3);
        setCurrentStepPrompt('⚡ 原速示範（先聽語調，準備腦中回音）');
        await speakAsync(rawCleanEnglish, 'en-US', normalSpeed, isCancelled, 240);
        if (isCancelled()) return false;
        setCurrentStepPrompt('👂 腦中回音重播一次剛剛的母語聲音...');
        await sleepWithCancel(1100, isCancelled);
        if (isCancelled()) return false;

        // Step 4: 留白 3 秒跟讀倒數
        setCurrentStepIndex(4);
        setCurrentStepPrompt('🎤 模仿剛剛的回音，大聲唸出這句英文！');
        playClickSound();
        isEchoWaitingRef.current = true;
        try {
          for (let cd = 3; cd >= 1; cd--) {
            setIsEchoCountdown(cd);
            lastActiveTimestampRef.current = Date.now();
            await sleepWithCancel(1000, isCancelled);
            if (isCancelled()) {
              setIsEchoCountdown(null);
              return false;
            }
          }
        } finally {
          isEchoWaitingRef.current = false;
        }
        setIsEchoCountdown(null);

        // Step 5: 原速複誦確認
        setCurrentStepIndex(5);
        setCurrentStepPrompt('✓ 原速美語確認對音');
        await speakAsync(rawCleanEnglish, 'en-US', normalSpeed, isCancelled, Math.max(450, p));
        if (isCancelled()) return false;
      }

      // 模式 3: 英 ➔ 中 ➔ 英 三明治強化（先聽英文 ➔ 簡潔理解 ➔ 最後停在原速英文）
      else if (mode === 'bilingual') {
        setCurrentStepIndex(1);
        setCurrentStepPrompt('🎧 清晰英文首聽');
        await speakAsync(rawCleanEnglish, 'en-US', slowSpeed, isCancelled, Math.max(300, p * 0.55));
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        if (withChinese && rawCleanChinese) {
          setCurrentStepPrompt(`💡 中文點撥：${item.chinese}`);
          await speakAsync(rawCleanChinese, 'zh-TW', 1.05, isCancelled, Math.max(280, p * 0.5));
          if (isCancelled()) return false;
        } else {
          setCurrentStepPrompt('🧠 句意消化緩衝');
          await sleepWithCancel(Math.max(400, p * 0.5), isCancelled);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(3);
        setCurrentStepPrompt('⚡ 原速美語定型收尾');
        await speakAsync(rawCleanEnglish, 'en-US', normalSpeed, isCancelled, Math.max(450, p));
        if (isCancelled()) return false;
      }

      // 模式 4: 主動回想 × SVO 精準拆解（先聽中文主動檢索英文 ➔ 嚴格依真實英文語塊拆解，零錯詞零重複 ➔ 原速校正）
      else if (mode === 'svo_breakdown') {
        const story = buildDriveStoryScript(item, currentIndexRef.current, Math.max(1, playlistRef.current.length));
        const verifiedBlocks = story.elementary.blocks;

        // Step 1: 主動回想 (Active Recall Retrieval) — 先給中文提示並留白讓大腦主動組織英文
        setCurrentStepIndex(1);
        if (withChinese && rawCleanChinese) {
          setCurrentStepPrompt(`🧠 主動回想：怎麼用英文說「${item.chinese}」？`);
          await speakAsync(rawCleanChinese, 'zh-TW', 1.0, isCancelled, 220);
          if (isCancelled()) return false;
          setCurrentStepPrompt('💭 自主組織英文中（2 秒主動回想）...');
          await sleepWithCancel(2000, isCancelled);
          if (isCancelled()) return false;
        } else {
          setCurrentStepPrompt('🎧 完整原句先入耳');
          await speakAsync(rawCleanEnglish, 'en-US', slowSpeed, isCancelled, 350);
          if (isCancelled()) return false;
        }

        // Step 2 & 3: 逐塊朗讀已驗證與原句 100% 對齊的真實語塊（絕不朗讀祈使句不存在的 We，也絕不重複 the）
        setCurrentStepIndex(2);
        for (let bIdx = 0; bIdx < verifiedBlocks.length; bIdx++) {
          if (isCancelled()) return false;
          if (bIdx === verifiedBlocks.length - 1 && verifiedBlocks.length >= 2) {
            setCurrentStepIndex(3);
          }
          const block = verifiedBlocks[bIdx];
          setActiveBlockIndex(bIdx);
          setCurrentStepPrompt(`🧩 ${block.stepLabel}：${block.en}${block.zh ? `（${block.zh}）` : ''}`);
          await speakAsync(block.en, 'en-US', slowSpeed, isCancelled, withChinese && block.zh ? 160 : 320);
          if (isCancelled()) return false;
          if (withChinese && block.zh) {
            await speakAsync(block.zh, 'zh-TW', 1.05, isCancelled, 220);
            if (isCancelled()) return false;
          }
        }
        setActiveBlockIndex(null);

        // Step 4: 原速美語校正定型
        setCurrentStepIndex(4);
        setActiveHighlightZone('main');
        setCurrentStepPrompt(`⚡ 原速校正定型：${rawCleanEnglish}`);
        await speakAsync(rawCleanEnglish, 'en-US', normalSpeed, isCancelled, Math.max(500, p * 1.1));
        setActiveHighlightZone(null);
        if (isCancelled()) return false;
      }

      // 模式 5: 純英文沉浸磨耳朵（零中文干擾 + 1秒腦中回音）
      else if (mode === 'english_repeat') {
        setCurrentStepIndex(1);
        setCurrentStepPrompt('🎧 慢速清晰抓音（零中文干擾）');
        await speakAsync(rawCleanEnglish, 'en-US', slowSpeed, isCancelled, Math.max(350, p * 0.6));
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        setCurrentStepPrompt('👂 腦中回音重播節奏...');
        await sleepWithCancel(Math.max(900, Math.round(p * 0.85)), isCancelled);
        if (isCancelled()) return false;

        setCurrentStepIndex(3);
        setCurrentStepPrompt('⚡ 原速流暢定型');
        await speakAsync(rawCleanEnglish, 'en-US', normalSpeed, isCancelled, Math.max(500, p * 1.1));
        if (isCancelled()) return false;
      }

      return true;
    } catch (err) {
      console.error("[DriveModeTab] Sequence error:", err);
      return false;
    } finally {
      setActiveBlockIndex(null);
      setActiveHighlightZone(null);
    }
  };

  /**
   * 挑選下一個播放索引（支援 循序 / 隨機 / 單句循環）
   */
  const pickNextTrackIndex = (currentIdx: number, total: number, mode: DriveRepeatMode): number => {
    if (total <= 1) return 0;
    if (mode === 'one') return currentIdx;
    if (mode === 'shuffle') {
      let candidate = Math.floor(Math.random() * total);
      if (candidate === currentIdx) {
        candidate = (currentIdx + 1 + Math.floor(Math.random() * (total - 1))) % total;
      }
      return candidate;
    }
    return (currentIdx + 1) % total;
  };

  /**
   * 核心播放迴圈發動機
   */
  const startPlayback = (startIndex: number = safeCurrentIndexRef.current) => {
    const activeList = playlistRef.current;
    if (activeList.length === 0) return;

    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    isTransitioningRef.current = false;

    primeMobileSpeechEngine();
    unlockAudioContext();
    startAudioKeepAlive();

    const newSessionId = ++sessionCounterRef.current;
    // CRITICAL: Synchronously set refs BEFORE launching runLoop so the first iteration never sees isPlayingRef.current === false
    isPlayingRef.current = true;
    isEchoWaitingRef.current = false;
    lastActiveTimestampRef.current = Date.now();
    setIsPlaying(true);
    setEngineHealthError(null);

    const runLoop = async () => {
      try {
        let idx = Math.min(Math.max(0, startIndex), Math.max(0, playlistRef.current.length - 1));
        let consecutiveLoopFailures = 0;

        while (isPlayingRef.current && sessionCounterRef.current === newSessionId) {
          const currentList = playlistRef.current;
          if (currentList.length === 0) {
            stopPlayback();
            break;
          }

          if (idx >= currentList.length) {
            idx = 0;
          }

          currentIndexRef.current = idx;
          setCurrentIndex(idx);
          const item = currentList[idx];

          if (item) {
            const loopsForThisItem = singleRepeatCountRef.current;
            for (let loop = 0; loop < loopsForThisItem; loop++) {
              if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) return;
              const success = await playItemSequence(item, newSessionId);
              if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) return;
              if (!success) {
                consecutiveLoopFailures += 1;
                if (consecutiveLoopFailures <= 3) {
                  // 單句偶發異常時主動喚醒音訊上下文、退避冷卻並自動推進，絕不讓 isPlaying 僵死於播放中
                  unlockAudioContext();
                  primeMobileSpeechEngine();
                  await sleepWithCancel(
                    450 * consecutiveLoopFailures,
                    () => !isPlayingRef.current || sessionCounterRef.current !== newSessionId
                  );
                  if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) return;
                  break;
                } else {
                  setEngineHealthError('連續多句語音合成異常，已安全暫停，請確認網路或裝置音量後再試');
                  stopPlayback();
                  return;
                }
              }
              consecutiveLoopFailures = 0;
              if (loop < loopsForThisItem - 1) {
                await sleepWithCancel(280, () => !isPlayingRef.current || sessionCounterRef.current !== newSessionId);
              }
            }
          }

          if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) break;

          if (!isAutoAdvanceRef.current) {
            stopPlayback();
            break;
          } else {
            await sleepWithCancel(300, () => !isPlayingRef.current || sessionCounterRef.current !== newSessionId);
            if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) break;
            idx = pickNextTrackIndex(idx, currentList.length, repeatModeRef.current);
          }
        }
      } catch (err) {
        console.error("[DriveModeTab] runLoop fatal error:", err);
        if (sessionCounterRef.current === newSessionId) {
          stopPlayback();
        }
      }
    };

    runLoop();
  };

  const stopPlayback = () => {
    sessionCounterRef.current++;
    isPlayingRef.current = false;
    isEchoWaitingRef.current = false;
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    isTransitioningRef.current = false;
    clearSpeechQueue();
    setIsPlaying(false);
    setIsEchoCountdown(null);
    setCurrentStepIndex(0);
    setCurrentStepPrompt('已暫停播放');
    stopAudioKeepAlive();
    pauseCarMediaSession();
  };

  const startPlaybackRef = useRef(startPlayback);
  startPlaybackRef.current = startPlayback;
  const stopPlaybackRef = useRef(stopPlayback);
  stopPlaybackRef.current = stopPlayback;

  const togglePlayPause = () => {
    playWaferSnapSound();
    if (isPlayingRef.current || isPlaying) {
      stopPlayback();
    } else {
      startPlayback(safeCurrentIndex);
    }
  };

  const scheduleDelayedStart = (targetIdx: number) => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = setTimeout(() => {
      transitionTimerRef.current = null;
      isTransitioningRef.current = false;
      startPlayback(targetIdx);
    }, 55);
  };

  const handleNextTrack = () => {
    if (playlist.length === 0) return;
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    playClickSound();
    const wasPlaying = isPlayingRef.current || isPlaying;
    const nextIdx = (safeCurrentIndex + 1) % playlist.length;
    stopPlayback();
    currentIndexRef.current = nextIdx;
    setCurrentIndex(nextIdx);
    if (wasPlaying) {
      scheduleDelayedStart(nextIdx);
    } else {
      isTransitioningRef.current = false;
    }
  };

  const handlePrevTrack = () => {
    if (playlist.length === 0) return;
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    playClickSound();
    const wasPlaying = isPlayingRef.current || isPlaying;
    const prevIdx = (safeCurrentIndex - 1 + playlist.length) % playlist.length;
    stopPlayback();
    currentIndexRef.current = prevIdx;
    setCurrentIndex(prevIdx);
    if (wasPlaying) {
      scheduleDelayedStart(prevIdx);
    } else {
      isTransitioningRef.current = false;
    }
  };

  const handleReplayCurrent = () => {
    if (playlist.length === 0) return;
    playClickSound();
    const targetIdx = safeCurrentIndex;
    stopPlayback();
    scheduleDelayedStart(targetIdx);
  };

  const handleToggleBookmarkCurrent = () => {
    if (!currentItem) return;
    playClickSound();
    if (onToggleBookmark) {
      onToggleBookmark(currentItem.rawLesson);
      const isBookmarked = bookmarkedLessons.some((b) => b.id === currentItem.lessonId);
      setBookmarkToast(isBookmarked ? '已從隨身收藏中移除' : '⭐ 已成功收藏至開車隨身清單');
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        toastTimerRef.current = null;
        setBookmarkToast(null);
      }, 2500);
    }
  };

  const isCurrentBookmarked = useMemo(() => {
    if (!currentItem) return false;
    return bookmarkedLessons.some((b) => b.id === currentItem.lessonId);
  }, [currentItem, bookmarkedLessons]);

  const handleQuickRateCurrent = (rating: MemoryRating) => {
    if (!currentItem) return;
    playClickSound();
    const { updatedCard, map: updatedMap } = rateLessonMemory(currentItem.lessonId, rating);
    setSrsMap(updatedMap);
    queueAutoServerSync(2500);
    setBookmarkToast(
      rating === 'hard'
        ? '已標記「生疏」· 今日清單將優先重複加強'
        : `已標記「記熟」· ${formatNextReviewLabel(updatedCard)}`
    );
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setBookmarkToast(null);
    }, 2600);
  };

  const handleSetSleepTimer = (minutes: number | null) => {
    playClickSound();
    setSleepTimerMinutes(minutes);
    if (minutes === null) {
      setRemainingSleepSeconds(null);
    } else {
      setRemainingSleepSeconds(minutes * 60);
    }
  };

  const formatSeconds = (sec: number | null) => {
    if (sec === null) return '--:--';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleManualResetEngine = () => {
    playClickSound();
    sessionCounterRef.current++;
    isPlayingRef.current = false;
    isEchoWaitingRef.current = false;
    autoRecoveryAttemptsRef.current = 0;
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    isTransitioningRef.current = false;
    resetSpeechEngine();
    unlockAudioContext();
    primeMobileSpeechEngine();
    clearSpeechQueue();
    setIsPlaying(false);
    setIsEchoCountdown(null);
    setCurrentStepIndex(0);
    setCurrentStepPrompt('語音引擎與手機音訊通道已重新解鎖校準');
    setEngineHealthError(null);
    refreshCacheStats();
    playSuccessChime();
  };

  const handleTestVoice = () => {
    playClickSound();
    const enVoice = findStandardEnglishVoice();
    const zhVoice = findTaiwanChineseVoice();
    const engineLabel =
      voiceEngine === 'cloud_hd'
        ? '雲端美式 HD 原音'
        : enVoice?.name || '雲端原生美語備援';
    const zhLabel =
      voiceEngine === 'cloud_hd'
        ? '雲端台灣國語 HD'
        : zhVoice?.name || '雲端國語備援';
    const msg = `英文: ${engineLabel} | 中文: ${zhLabel}`;
    setTestVoiceInfo(msg);
    if (testVoiceTimerRef.current) clearTimeout(testVoiceTimerRef.current);
    testVoiceTimerRef.current = setTimeout(() => {
      testVoiceTimerRef.current = null;
      setTestVoiceInfo(null);
    }, 4500);
    const sampleEnglish = currentItem?.english || 'Check the jump sensor.';
    speakEnglish(sampleEnglish, speedMultiplier);
  };

  const handleToggleVoiceEngine = () => {
    playClickSound();
    const nextEngine: VoiceEngineMode = voiceEngine === 'cloud_hd' ? 'auto' : 'cloud_hd';
    setPreferredVoiceEngine(nextEngine);
    setVoiceEngine(nextEngine);
    setBookmarkToast(
      nextEngine === 'cloud_hd'
        ? '☁️ 已切換「雲端美式 HD 原音」：徹底統一美語發音品質，不受裝置系統語音干擾'
        : '🔊 已切換「智慧雙源模式」：本機優先、無對應聲線自動無縫切換雲端 HD 原音'
    );
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setBookmarkToast(null);
    }, 3200);
    if (isPlayingRef.current || isPlaying) {
      const targetIdx = safeCurrentIndex;
      stopPlayback();
      scheduleDelayedStart(targetIdx);
    }
  };

  const handleTogglePreloadPlaylistAudio = async () => {
    playClickSound();
    if (isPreloadingAudio) {
      preloadAbortRef.current?.abort();
      preloadAbortRef.current = null;
      setIsPreloadingAudio(false);
      return;
    }
    if (playlist.length === 0) return;

    const controller = new AbortController();
    preloadAbortRef.current = controller;
    setIsPreloadingAudio(true);

    const items: Array<{ text: string; lang: 'en-US' | 'zh-TW' }> = [];
    playlist.forEach((track, idx) => {
      if (track.english) items.push({ text: track.english, lang: 'en-US' });
      const segs = getCleanSpeechSegments(track);
      if (segs.focusEnglish) items.push({ text: segs.focusEnglish, lang: 'en-US' });
      if (playbackMode === 'story_mode' && includeChineseCue) {
        items.push(...getStoryPrefetchTargets(track, idx, playlist.length, elementarySimpleMode));
      } else if (includeChineseCue && segs.chinese) {
        items.push({ text: segs.chinese, lang: 'zh-TW' });
      }
    });

    try {
      const summary = await prefetchCloudAudioBatch(
        items,
        (prog) => setPreloadProgress(prog),
        controller.signal
      );
      await refreshCacheStats();
      if (!controller.signal.aborted) {
        playSuccessChime();
        setBookmarkToast(
          `離線原音包就緒：新增 ${summary.newlyDownloaded} 段 · 已快取 ${summary.alreadyCached} 段`
        );
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
          toastTimerRef.current = null;
          setBookmarkToast(null);
        }, 3600);
      }
    } finally {
      if (preloadAbortRef.current === controller) {
        preloadAbortRef.current = null;
      }
      setIsPreloadingAudio(false);
    }
  };

  const keyActionsRef = useRef({
    togglePlayPause,
    handleNextTrack,
    handlePrevTrack,
    handleReplayCurrent,
    handleToggleBookmarkCurrent
  });
  keyActionsRef.current = {
    togglePlayPause,
    handleNextTrack,
    handlePrevTrack,
    handleReplayCurrent,
    handleToggleBookmarkCurrent
  };

  // Keyboard Shortcuts (Space: Play/Pause, ArrowLeft/Right: Prev/Next, R: Replay, B: Bookmark, L: Tracklist, Esc: Close Tracklist)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isDeepFocusOpen && e.code !== 'Space') return;
      if (e.key === 'Escape' && (isTracklistOpen || showDriveConfig)) {
        e.preventDefault();
        if (isTracklistOpen) setIsTracklistOpen(false);
        if (showDriveConfig) setShowDriveConfig(false);
        return;
      }
      if (isVoiceSettingsOpen || isTutorialOpen || isTracklistOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (['input', 'textarea', 'select'].includes((e.target as HTMLElement)?.tagName?.toLowerCase() || '')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        keyActionsRef.current.togglePlayPause();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyK') {
        e.preventDefault();
        keyActionsRef.current.handleNextTrack();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') {
        e.preventDefault();
        keyActionsRef.current.handlePrevTrack();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        keyActionsRef.current.handleReplayCurrent();
      } else if (e.code === 'KeyB') {
        e.preventDefault();
        keyActionsRef.current.handleToggleBookmarkCurrent();
      } else if (e.code === 'KeyL') {
        e.preventDefault();
        setIsTracklistOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVoiceSettingsOpen, isTutorialOpen, isTracklistOpen, showDriveConfig, isDeepFocusOpen]);

  // Step names synced dynamically with current mode & Chinese cue setting
  const activeModeMeta = useMemo(() => {
    return DRIVE_PLAYBACK_MODES.find((m) => m.id === playbackMode) || DRIVE_PLAYBACK_MODES[0];
  }, [playbackMode]);

  const stepList = useMemo(() => {
    if (playbackMode === 'story_mode') {
      return [
        includeChineseCue ? '情境引入' : '核心慢讀',
        includeChineseCue ? '字塊拆解' : '關鍵詞組',
        '一句多用',
        '老外問答',
        '原速定型',
      ];
    }
    if (playbackMode === 'full_flow') {
      return ['慢速清晰', '關鍵字音', includeChineseCue ? '中文點撥' : '畫面連結', '跟讀記憶', '原速強化'];
    }
    if (playbackMode === 'follow_repeat') {
      return ['慢速示範', includeChineseCue ? '重點理解' : '核心字音', '原速預備', '開口 3s', '原速確認'];
    }
    if (playbackMode === 'bilingual') {
      return ['清晰英文', includeChineseCue ? '簡潔釋義' : '語意消化', '原速定型'];
    }
    return activeModeMeta.steps;
  }, [playbackMode, includeChineseCue, activeModeMeta]);

  // Filtered tracklist drawer items
  const drawerFilteredTracks = useMemo(() => {
    if (!tracklistSearch.trim()) return playlist;
    const q = tracklistSearch.toLowerCase();
    return playlist.filter(
      (item) =>
        item.english.toLowerCase().includes(q) ||
        item.chinese.includes(q) ||
        item.scenario.includes(q) ||
        item.taiwanPhonetic.includes(q)
    );
  }, [playlist, tracklistSearch]);

  return (
    <div
      id="drive-mode-container"
      className={`min-h-[85vh] rounded-3xl transition-all duration-300 flex flex-col justify-between p-4 sm:p-6 select-none relative overflow-hidden ${
        isNightMode
          ? 'bg-slate-950 text-slate-100 border-2 border-slate-800/90 shadow-2xl'
          : 'bg-slate-900 text-slate-100 border-2 border-slate-700 shadow-xl'
      }`}
    >
      {/* Clean Focus Top Bar with Hamburger Settings Trigger */}
      <div id="drive-top-bar" className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-slate-950 font-black shadow-md shadow-amber-500/20 shrink-0">
            {playbackMode === 'story_mode' ? (
              <BookOpen className="w-5 h-5 text-slate-950" />
            ) : (
              <Car className="w-5 h-5 text-slate-950" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-amber-300 tracking-wide font-mono truncate">
              {playbackMode === 'story_mode' ? '駕車故事學習' : '駕車隨身聽'}
            </h2>
            <p className="text-[11px] text-slate-400 hidden sm:block font-medium tabular-nums truncate">
              {activeModeMeta.shortLabel} · 語速 {speedMultiplier}x
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            id="drive-btn-tracklist"
            onClick={() => {
              playClickSound();
              setIsTracklistOpen(true);
            }}
            className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-cyan-300 text-xs font-black transition-all active:scale-95 cursor-pointer whitespace-nowrap tabular-nums"
            title="快速選擇故事集數 (L)"
          >
            <ListMusic className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="font-mono">{safeCurrentIndex + 1}/{playlist.length}</span>
            <span className="hidden md:inline">選集</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              setShowDriveConfig((prev) => !prev);
            }}
            aria-expanded={showDriveConfig}
            className={`min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
              showDriveConfig
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/20'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-slate-700 hover:border-amber-400/60'
            }`}
            title="開啟播放設定選單（模式、主題、語速與定時）"
          >
            {showDriveConfig ? <X className="w-4 h-4 shrink-0" /> : <Menu className="w-4 h-4 text-amber-400 shrink-0" />}
            <span>播放設定</span>
            {remainingSleepSeconds !== null && !showDriveConfig && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 tabular-nums">
                {formatSeconds(remainingSleepSeconds)}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Unified Hamburger Settings Panel (Collapsed by default so driving HUD stays calm & focused) */}
      <AnimatePresence>
        {showDriveConfig && (
          <motion.div
            id="drive-mode-selectors"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="my-2 overflow-hidden"
          >
            <div className="p-3.5 rounded-2xl bg-slate-900/95 border border-slate-700/85 space-y-3 shadow-xl">
              {/* 1. 精簡 4 大融合學習模式 */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                  聆聽學習模式
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { id: 'story_mode', label: '情境故事聽', icon: BookOpen },
                    { id: 'english_repeat', label: '純英磨耳朵', icon: Repeat },
                    { id: 'follow_repeat', label: '回音跟讀 3s', icon: Mic },
                    { id: 'svo_breakdown', label: '回想 × SVO', icon: Brain },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      id={`drive-mode-${mode.id}`}
                      onClick={() => {
                        playClickSound();
                        const nextMode = mode.id as AudioPlaybackMode;
                        const wasPlaying = isPlayingRef.current || isPlaying;
                        playbackModeRef.current = nextMode;
                        setPlaybackMode(nextMode);
                        if (wasPlaying) {
                          stopPlayback();
                          scheduleDelayedStart(safeCurrentIndex);
                        }
                      }}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                        playbackMode === mode.id
                          ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                          : 'bg-slate-950/75 text-slate-300 hover:text-white border border-slate-800'
                      }`}
                    >
                      <mode.icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{mode.label}</span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-cyan-300/90 bg-slate-950/75 border border-slate-800/80 rounded-xl px-2.5 py-1.5 font-medium">
                  {activeModeMeta.desc}
                </p>
              </div>

              {/* 2. 精簡主題清單 */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                  播放清單主題
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar text-xs tabular-nums">
                  {[
                    { id: 'all', label: `全部 (${lessons.length})` },
                    { id: 'aoi', label: 'AOI 光學' },
                    { id: 'machine', label: '機台與警報' },
                    { id: 'due', label: `待複習 (${dueCount})` },
                    { id: 'bookmarks', label: `收藏 (${bookmarkedLessons.length})` },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        playClickSound();
                        const wasPlaying = isPlayingRef.current || isPlaying;
                        setSelectedCategory(cat.id);
                        currentIndexRef.current = 0;
                        setCurrentIndex(0);
                        if (wasPlaying) {
                          stopPlayback();
                          scheduleDelayedStart(0);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg whitespace-nowrap font-bold transition-colors border cursor-pointer ${
                        selectedCategory === cat.id
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/60 font-black'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. 核心播放與語音控制（只留高頻必用項目） */}
              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-950/90 p-1 rounded-xl border border-slate-800 tabular-nums">
                    <Gauge className="w-3.5 h-3.5 text-slate-400 ml-1 shrink-0" />
                    {[0.7, 0.85, 1.0, 1.15].map((spd) => (
                      <button
                        key={spd}
                        onClick={() => {
                          playClickSound();
                          setSpeedMultiplier(spd);
                        }}
                        className={`min-h-[28px] px-2 py-0.5 rounded-lg font-mono font-bold text-xs transition-colors cursor-pointer whitespace-nowrap ${
                          speedMultiplier === spd
                            ? 'bg-amber-400 text-slate-950 font-black'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>

                  <button
                    id="drive-btn-repeat-mode"
                    onClick={() => {
                      playClickSound();
                      setRepeatMode((prev) => (prev === 'all' ? 'shuffle' : prev === 'shuffle' ? 'one' : 'all'));
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      repeatMode === 'shuffle'
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/60 font-black'
                        : repeatMode === 'one'
                        ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 font-black'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    {repeatMode === 'shuffle' ? <Shuffle className="w-3.5 h-3.5 shrink-0" /> : <Repeat className="w-3.5 h-3.5 shrink-0" />}
                    <span>{repeatMode === 'all' ? '循序連播' : repeatMode === 'shuffle' ? '隨機播放' : '單句循環'}</span>
                  </button>

                  <button
                    id="drive-btn-chinese-cue"
                    aria-pressed={!includeChineseCue}
                    onClick={() => {
                      playClickSound();
                      setIncludeChineseCue((prev) => !prev);
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      includeChineseCue
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60 font-black'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5 shrink-0" />
                    <span>{includeChineseCue ? '中文旁白：開' : '純英無旁白'}</span>
                  </button>

                  <button
                    id="drive-btn-blind-mode"
                    aria-pressed={blindMode}
                    onClick={() => {
                      playClickSound();
                      setBlindMode((prev) => !prev);
                      setIsBlindRevealed(false);
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      blindMode
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    {blindMode ? <EyeOff className="w-3.5 h-3.5 shrink-0" /> : <Eye className="w-3.5 h-3.5 shrink-0" />}
                    <span>{blindMode ? '盲聽開' : '盲聽測驗'}</span>
                  </button>

                  <button
                    id="drive-btn-timer"
                    onClick={() => {
                      if (sleepTimerMinutes === null) handleSetSleepTimer(15);
                      else if (sleepTimerMinutes === 15) handleSetSleepTimer(30);
                      else if (sleepTimerMinutes === 30) handleSetSleepTimer(45);
                      else handleSetSleepTimer(null);
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      remainingSleepSeconds !== null
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono">{remainingSleepSeconds !== null ? `定時 ${formatSeconds(remainingSleepSeconds)}` : '睡眠定時'}</span>
                  </button>

                  {playbackMode === 'story_mode' && (
                    <button
                      id="drive-btn-deep-focus"
                      type="button"
                      onClick={() => {
                        playClickSound();
                        deepFocusDismissedRef.current = false;
                        setShowDriveConfig(false);
                        setIsTracklistOpen(false);
                        setIsDeepFocusOpen(true);
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-xl bg-slate-950 hover:bg-slate-800 border border-amber-400/45 text-amber-300 font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5 text-amber-400" />
                      <span>深層專注遮罩</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowDriveConfig(false)}
                  className="text-slate-400 hover:text-white font-bold cursor-pointer px-2 py-1"
                >
                  收合 ▴
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 異常警告與自癒標記條 */}
      <AnimatePresence>
        {engineHealthError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="my-2 p-3 bg-rose-950/90 border border-rose-500/50 rounded-2xl flex items-center justify-between text-xs font-bold text-rose-200 shadow-lg"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{engineHealthError}</span>
            </div>
            <button
              onClick={handleManualResetEngine}
              className="px-2.5 py-1 bg-rose-500 text-slate-950 font-black rounded-lg hover:bg-rose-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              立即解除
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 提示訊息浮層 */}
      <AnimatePresence>
        {(bookmarkToast || testVoiceInfo) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="my-2 p-2.5 bg-cyan-950/90 border border-cyan-500/50 text-cyan-200 text-xs font-bold rounded-xl text-center shadow-lg backdrop-blur-md"
          >
            {bookmarkToast || testVoiceInfo}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 車載大字版 HUD 核心主畫面 */}
      <div
        id="drive-main-hud"
        className={`relative flex-1 flex flex-col justify-between items-center text-center p-4 sm:p-7 rounded-2xl my-2 border transition-all overflow-hidden ${
          isNightMode
            ? 'bg-gradient-to-b from-slate-900/95 via-slate-950 to-slate-950 border-slate-800 shadow-2xl'
            : 'bg-gradient-to-b from-slate-800/95 via-slate-900 to-slate-950 border-slate-700 shadow-xl'
        }`}
      >
        {/* Top Playlist Progress Bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-slate-900/90" aria-hidden="true">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-emerald-400 transition-all duration-300"
            style={{ width: `${playlist.length > 0 ? Math.round(((safeCurrentIndex + 1) / playlist.length) * 100) : 0}%` }}
          />
        </div>

        {/* 當前情境標籤、音訊發音狀態與收藏按鈕 */}
        <div className="w-full flex items-center justify-between mb-2 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/12 text-cyan-300 border border-cyan-500/30 truncate">
              {(currentItem?.scenario || '晶圓廠無塵室實戰').replace(/\s*[\(（][^\)）]*[\)）]/g, '').trim()}
            </span>
            {(currentItem?.rawLesson?.isImported || currentItem?.rawLesson?.category === 'custom-imported') && (
              <span className="text-[11px] font-mono font-bold text-emerald-400 shrink-0 hidden sm:inline">
                自訂導入
              </span>
            )}
            <span className="text-xs font-mono font-bold text-slate-400 tabular-nums shrink-0">
              {safeCurrentIndex + 1} / {playlist.length}
            </span>
          </div>

          {/* 視覺化動態標籤 */}
          <div className="flex items-center gap-2 shrink-0">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
              isSynthesizerSpeaking
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : isPlaying
                ? 'bg-amber-500/12 text-amber-300 border-amber-500/30'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}>
              <Activity className={`w-3.5 h-3.5 shrink-0 ${isSynthesizerSpeaking ? 'text-emerald-400' : ''}`} />
              <span className="font-mono whitespace-nowrap">{isSynthesizerSpeaking ? '朗讀中' : isPlaying ? '準備中' : '就緒'}</span>
            </div>

            <button
              id="drive-btn-bookmark"
              onClick={handleToggleBookmarkCurrent}
              className={`p-2 rounded-2xl border transition-all active:scale-90 cursor-pointer ${
                isCurrentBookmarked
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/50 shadow-md shadow-amber-400/20'
                  : 'bg-slate-900/80 text-slate-400 border-slate-700/80 hover:text-slate-200'
              }`}
              title="收藏此句至隨身清單 (快捷鍵 B)"
            >
              {isCurrentBookmarked ? <BookmarkCheck className="w-4 h-4 text-amber-400" /> : <Bookmark className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 【24 頻段動態音訊 Visualizer 反饋條 - GPU Smooth ScaleY】 */}
        <div id="drive-speech-visualizer" className="flex items-center justify-center gap-1 sm:gap-1.5 h-7 my-1 w-full max-w-md">
          {speechEnergy.map((energy, idx) => (
            <motion.div
              key={idx}
              animate={{
                scaleY: Math.max(0.14, energy / 100),
                opacity: isSynthesizerSpeaking ? 0.95 : isPlaying ? 0.55 : 0.3,
              }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              className={`flex-1 h-full rounded-full origin-center ${
                isSynthesizerSpeaking
                  ? 'bg-gradient-to-t from-cyan-500 via-amber-400 to-yellow-300'
                  : isPlaying
                  ? 'bg-slate-600'
                  : 'bg-slate-800'
              }`}
            />
          ))}
        </div>

        {/* 核心英文大字（滑順換曲動態過渡） */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${safeCurrentIndex}-${playbackMode}-${blindMode && !isBlindRevealed ? 'blind' : 'show'}`}
            initial={{ opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="my-auto space-y-2.5 max-w-3xl py-2 w-full gpu-smooth"
          >
          {playlist.length === 0 ? (
            <div className="w-full max-w-lg mx-auto py-8 px-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3 text-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-400 mx-auto" />
              <div className="text-base sm:text-lg font-black text-slate-100">
                {selectedCategory === 'due'
                  ? '今日待複習句型已全部熟記！'
                  : selectedCategory === 'bookmarks'
                  ? '目前隨身收藏清單尚無句型'
                  : '此分類暫無可播放句型'}
              </div>
              <p className="text-xs text-slate-400 font-sans">
                {selectedCategory === 'due'
                  ? '所有 SM-2 排程句型皆處於熟記週期中，您可以切換回全部清單繼續磨耳朵！'
                  : '切回全部句型清單即可立即啟動背景連播學習。'}
              </p>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setSelectedCategory('all');
                  setCurrentIndex(0);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors whitespace-nowrap"
              >
                切換全部句型繼續聆聽
              </button>
            </div>
          ) : blindMode && !isBlindRevealed ? (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setIsBlindRevealed(true);
              }}
              className="w-full max-w-lg mx-auto py-8 px-6 rounded-2xl bg-slate-900/90 hover:bg-slate-900 border-2 border-dashed border-cyan-500/50 hover:border-cyan-400 transition-all cursor-pointer flex flex-col items-center justify-center gap-2.5 group"
            >
              <EyeOff className="w-8 h-8 text-cyan-400 transition-colors" />
              <div className="text-base sm:text-lg font-black text-cyan-200">
                盲聽測驗模式啟動中
              </div>
              <p className="text-xs text-slate-400 font-sans">
                先用耳朵聽出句意，點擊此處即時揭曉英文與中文解析
              </p>
            </button>
          ) : (
            <>
              {/* Story Learning Practical Application Card */}
              {playbackMode === 'story_mode' && currentStoryScript && (
                <div className="w-full max-w-2xl mx-auto mb-2 px-3.5 sm:px-4 py-3 rounded-2xl bg-slate-900/90 border border-amber-400/30 text-left space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-amber-300 font-black flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>{currentStoryScript.episodeTitle}</span>
                    </span>
                    {/* 語塊拆解模式 / 進階實戰模式 一鍵切換 */}
                    <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-700/80">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setElementarySimpleMode(true);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          elementarySimpleMode
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        語塊拆解模式
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setElementarySimpleMode(false);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          !elementarySimpleMode
                            ? 'bg-cyan-500 text-slate-950'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        進階實戰模式
                      </button>
                    </div>
                  </div>

                  {elementarySimpleMode ? (
                    <div className="space-y-2.5">
                      {/* 1-對-1 語塊拆解卡片（真實英文 + KK音標 + 自然諧音 + 精準中文，點擊/播放雙向亮燈與動態波紋） */}
                      <div
                        className={`grid gap-2.5 ${
                          currentStoryScript.elementary.blocks.length <= 2
                            ? 'grid-cols-2'
                            : currentStoryScript.elementary.blocks.length === 3
                            ? 'grid-cols-1 sm:grid-cols-3'
                            : 'grid-cols-2 lg:grid-cols-4'
                        }`}
                      >
                        {currentStoryScript.elementary.blocks.map((block, bIdx) => {
                          const focusedBlockIdx = activeBlockIndex !== null ? activeBlockIndex : tappedBlockIdx;
                          const isFocused = focusedBlockIdx === bIdx;
                          const isDimmed = focusedBlockIdx !== null && focusedBlockIdx !== bIdx;

                          const roleTheme =
                            block.role === 'subject'
                              ? {
                                  beam: 'bg-cyan-400',
                                  activeCard: 'bg-cyan-950/65 border-cyan-400 ring-2 ring-cyan-400/45 shadow-lg shadow-cyan-500/25',
                                  idleCard: 'bg-slate-950/90 hover:bg-cyan-950/35 border-cyan-500/35 hover:border-cyan-400/80',
                                  label: isFocused ? 'text-cyan-200' : 'text-cyan-400',
                                  ripple: 'border-cyan-300',
                                  eqBar: 'bg-cyan-300',
                                }
                              : block.role === 'verb'
                              ? {
                                  beam: 'bg-rose-400',
                                  activeCard: 'bg-rose-950/65 border-rose-400 ring-2 ring-rose-400/45 shadow-lg shadow-rose-500/25',
                                  idleCard: 'bg-slate-950/90 hover:bg-rose-950/35 border-rose-500/35 hover:border-rose-400/80',
                                  label: isFocused ? 'text-rose-200' : 'text-rose-400',
                                  ripple: 'border-rose-300',
                                  eqBar: 'bg-rose-300',
                                }
                              : block.role === 'modifier'
                              ? {
                                  beam: 'bg-indigo-400',
                                  activeCard: 'bg-indigo-950/65 border-indigo-400 ring-2 ring-indigo-400/45 shadow-lg shadow-indigo-500/25',
                                  idleCard: 'bg-slate-950/90 hover:bg-indigo-950/35 border-indigo-500/35 hover:border-indigo-400/80',
                                  label: isFocused ? 'text-indigo-200' : 'text-indigo-400',
                                  ripple: 'border-indigo-300',
                                  eqBar: 'bg-indigo-300',
                                }
                              : {
                                  beam: 'bg-emerald-400',
                                  activeCard: 'bg-emerald-950/65 border-emerald-400 ring-2 ring-emerald-400/45 shadow-lg shadow-emerald-500/25',
                                  idleCard: 'bg-slate-950/90 hover:bg-emerald-950/35 border-emerald-500/35 hover:border-emerald-400/80',
                                  label: isFocused ? 'text-emerald-200' : 'text-emerald-400',
                                  ripple: 'border-emerald-300',
                                  eqBar: 'bg-emerald-300',
                                };

                          return (
                            <motion.button
                              key={`${safeCurrentIndex}-blk-${bIdx}`}
                              layout
                              type="button"
                              initial={{ opacity: 0, y: 8, scale: 0.96 }}
                              animate={{
                                opacity: isDimmed ? 0.58 : 1,
                                y: isFocused ? -3 : 0,
                                scale: isFocused ? 1.03 : isDimmed ? 0.975 : 1,
                              }}
                              whileHover={{ y: -3, scale: 1.02 }}
                              whileTap={{ scale: 0.96 }}
                              transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                              onClick={() => {
                                playClickSound();
                                setTappedSvoRole(null);
                                setTappedBlockIdx((prev) => (prev === bIdx ? null : bIdx));
                                setSvoRippleCounter((c) => c + 1);
                                speakEnglish(block.en, Math.max(0.68, speedMultiplier * 0.85));
                              }}
                              className={`relative overflow-hidden flex flex-col items-center justify-center px-2.5 py-3 rounded-xl border-2 transition-colors cursor-pointer text-center min-h-[104px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                                isFocused ? roleTheme.activeCard : roleTheme.idleCard
                              }`}
                              title={`點擊慢速聆聽並高亮「${block.en}」`}
                            >
                              {/* Top Semantic Energy Beam */}
                              <motion.span
                                aria-hidden="true"
                                className={`absolute top-0 left-0 right-0 h-1 origin-left ${roleTheme.beam}`}
                                animate={{ scaleX: isFocused ? 1 : 0.3, opacity: isFocused ? 1 : 0.5 }}
                                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                              />

                              {/* Click / Active Expanding Shockwave Ring */}
                              {isFocused && (
                                <motion.span
                                  key={`drv-blk-ripple-${bIdx}-${svoRippleCounter}`}
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute inset-0 rounded-xl border-2 ${roleTheme.ripple}`}
                                  initial={{ opacity: 0.8, scale: 0.94 }}
                                  animate={{ opacity: 0, scale: 1.12 }}
                                  transition={{ duration: 0.48, ease: 'easeOut' }}
                                />
                              )}

                              <div className="flex items-center justify-center gap-1.5">
                                <span className={`text-[10px] font-mono font-black ${roleTheme.label}`}>
                                  {block.stepLabel}
                                </span>
                                {isFocused && (
                                  <span className="inline-flex items-end gap-[2px] h-2.5" aria-hidden="true">
                                    {[0, 1, 2].map((bar) => (
                                      <motion.span
                                        key={bar}
                                        className={`w-[2.5px] rounded-full ${roleTheme.eqBar}`}
                                        animate={{ height: ['35%', '100%', '45%'] }}
                                        transition={{
                                          duration: 0.55,
                                          repeat: Infinity,
                                          repeatType: 'mirror',
                                          delay: bar * 0.12,
                                        }}
                                      />
                                    ))}
                                  </span>
                                )}
                              </div>

                              <span className="text-base sm:text-lg font-black font-mono text-white mt-0.5 break-words leading-snug">
                                {block.en}
                              </span>
                              {block.kkPhonetic && (
                                <span className="text-[10px] font-mono text-cyan-300/90 mt-0.5 break-all">
                                  {block.kkPhonetic}
                                </span>
                              )}
                              <span className="text-xs font-black text-amber-300 mt-0.5">
                                {block.taiwanSound}
                              </span>
                              <span className="text-[11px] text-slate-300 font-sans font-semibold mt-0.5">
                                {block.zh}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>

                      {/* 加一個字 Please 變禮貌實戰句（附正確中文翻譯 + 播放高亮） */}
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          speakEnglish(currentStoryScript.elementary.easyUpgradeEn, Math.max(0.72, speedMultiplier * 0.9));
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          activeHighlightZone === 'upgrade'
                            ? 'bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-400/50'
                            : 'bg-emerald-950/35 hover:bg-emerald-950/60 border-emerald-500/30'
                        }`}
                        title="點擊聽這句禮貌請託英文"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono font-bold text-emerald-300">
                            禮貌請託延伸（加 Please · 動詞自動原形）：
                          </div>
                          <div className="text-sm sm:text-base font-mono font-black text-white mt-0.5 break-words">
                            {currentStoryScript.elementary.easyUpgradeEn}
                          </div>
                          <div className="text-xs font-sans text-emerald-200/90 mt-0.5">
                            {currentStoryScript.elementary.easyUpgradeTranslationZh}
                          </div>
                        </div>
                        <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                        {currentStoryScript.storyCardSummary}
                      </p>
                      {currentStoryScript.variations.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                          {currentStoryScript.variations.map((v, vIdx) => {
                            const isVarActive =
                              (vIdx === 0 && activeHighlightZone === 'variation-0') ||
                              (vIdx === 1 && activeHighlightZone === 'variation-1');
                            return (
                              <button
                                key={vIdx}
                                type="button"
                                onClick={() => {
                                  playClickSound();
                                  speakEnglish(v.english, speedMultiplier);
                                }}
                                className={`text-left px-3 py-2 rounded-xl border transition-all cursor-pointer group ${
                                  isVarActive
                                    ? 'bg-amber-500/15 border-amber-400 ring-2 ring-amber-400/40'
                                    : 'bg-slate-950/80 hover:bg-slate-800/90 border-slate-800 hover:border-cyan-500/40'
                                }`}
                                title="點擊直接聽自然男聲發音"
                              >
                                <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-amber-300 font-bold mb-0.5">
                                  <span>{v.tag}</span>
                                  <Volume2 className="w-3 h-3 text-cyan-400 opacity-75 group-hover:opacity-100" />
                                </div>
                                <div className="text-xs sm:text-sm font-mono font-bold text-slate-100 leading-snug">
                                  {v.english}
                                </div>
                                {v.chineseTranslation && (
                                  <div className="text-[11px] font-sans text-slate-400 mt-1">
                                    {v.chineseTranslation}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {currentStoryScript.colleagueDialogue?.questionEn && (
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            speakEnglish(currentStoryScript.colleagueDialogue.questionEn, speedMultiplier);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                            activeHighlightZone === 'dialogue'
                              ? 'bg-cyan-500/20 border-cyan-400 ring-2 ring-cyan-400/40'
                              : 'bg-cyan-950/35 hover:bg-cyan-950/60 border-cyan-500/25'
                          }`}
                          title="點擊聽同事提問，練習即時開口回答"
                        >
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono font-bold text-cyan-300 mb-0.5">
                              老外同事現場問（聽完試著回答本句）：
                            </div>
                            <div className="text-xs sm:text-sm font-mono text-slate-100">
                              {currentStoryScript.colleagueDialogue.questionEn}
                            </div>
                            <div className="text-[11px] font-sans text-slate-400 mt-0.5">
                              {currentStoryScript.colleagueDialogue.questionZh}
                            </div>
                          </div>
                          <Volume2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-1" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* 主顯示真實道地英文句（所有模式 100% 同步：英文 = KK音標 = 自然諧音 = 精準中文，點擊任意單字即時查義發音） */}
              {(() => {
                const displayEnglish =
                  currentStoryScript?.elementary.simpleEnglish ||
                  currentItem?.english ||
                  '請選取播放清單';
                const displayChinese =
                  currentStoryScript?.elementary.simpleChinese ||
                  currentItem?.chinese ||
                  '';
                const syncedKK = currentItem?.english ? getSentenceKKPhonetic(displayEnglish) : '';
                const syncedPhonetic = currentItem?.english
                  ? getMandarinPhoneticFromSentence(displayEnglish, currentItem?.taiwanPhonetic)
                  : '';

                return (
                  <div
                    className={`space-y-2 rounded-2xl px-2 py-1.5 transition-all ${
                      activeHighlightZone === 'main'
                        ? 'bg-cyan-500/10 ring-1 ring-cyan-400/40'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-center gap-x-2 sm:gap-x-2.5 gap-y-1">
                      {(() => {
                        const focusedBlockIdx = activeBlockIndex !== null ? activeBlockIndex : tappedBlockIdx;
                        const activeBlockObj =
                          playbackMode === 'story_mode' &&
                          elementarySimpleMode &&
                          focusedBlockIdx !== null &&
                          currentStoryScript?.elementary.blocks[focusedBlockIdx]
                            ? currentStoryScript.elementary.blocks[focusedBlockIdx]
                            : null;

                        let activePhrase = '';
                        let activeRole: 'subject' | 'verb' | 'modifier' | 'object' | null = null;
                        if (activeBlockObj) {
                          activePhrase = activeBlockObj.en;
                          activeRole = activeBlockObj.role;
                        } else if (tappedSvoRole && currentItem?.cleanSvo) {
                          if (tappedSvoRole === 'subject') {
                            activePhrase = currentItem.cleanSvo.subjectEn;
                            activeRole = 'subject';
                          } else if (tappedSvoRole === 'verb') {
                            activePhrase = currentItem.cleanSvo.verbEn;
                            activeRole = 'verb';
                          } else if (tappedSvoRole === 'bridge') {
                            activePhrase = currentItem.cleanSvo.bridgeEn;
                            activeRole = 'modifier';
                          } else if (tappedSvoRole === 'object') {
                            activePhrase = currentItem.cleanSvo.objectEn;
                            activeRole = 'object';
                          }
                        }

                        const activePhraseWords = new Set(
                          activePhrase
                            .toLowerCase()
                            .split(/\s+/)
                            .map((w) => w.replace(/^[^a-z0-9-]+|[^a-z0-9-]+$/g, ''))
                            .filter(Boolean)
                        );
                        const hasSvoSpotlight = activePhraseWords.size > 0 && activeRole !== null;

                        const roleTokenFill =
                          activeRole === 'subject'
                            ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/35'
                            : activeRole === 'verb'
                            ? 'bg-rose-400 text-slate-950 shadow-lg shadow-rose-500/35'
                            : activeRole === 'modifier'
                            ? 'bg-indigo-400 text-slate-950 shadow-lg shadow-indigo-500/35'
                            : 'bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/35';

                        return displayEnglish.split(/\s+/).filter(Boolean).map((token, wIdx) => {
                          const cleanToken = token.replace(/^[^a-zA-Z0-9-]+|[^a-zA-Z0-9-]+$/g, '') || token;
                          const isInspected = inspectedWord?.word.toLowerCase() === cleanToken.toLowerCase();
                          const isRoleMatched =
                            hasSvoSpotlight && activePhraseWords.has(cleanToken.toLowerCase());
                          return (
                            <motion.button
                              key={`${safeCurrentIndex}-${wIdx}-${token}`}
                              type="button"
                              animate={{
                                y: isRoleMatched ? -3 : 0,
                                scale: isRoleMatched ? 1.06 : 1,
                                opacity: hasSvoSpotlight && !isRoleMatched && !isInspected ? 0.38 : 1,
                              }}
                              whileTap={{ scale: 0.95 }}
                              transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                              onClick={() => {
                                playClickSound();
                                speakEnglish(cleanToken, Math.max(0.68, speedMultiplier * 0.85));
                                const def = lookupWordDefinition(cleanToken);
                                const sound = getMandarinPhoneticFromSentence(cleanToken)
                                  .replace(/[【】\[\]]/g, '')
                                  .trim();
                                setInspectedWord({
                                  word: cleanToken,
                                  kk: def.kkPhonetic || getWordKKPhonetic(cleanToken),
                                  sound: sound || (def.mandarinPhonetic || '').replace(/[【】\[\]]/g, '').trim(),
                                  meaning: def.translation,
                                });
                              }}
                              className={`text-2xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight drop-shadow-md font-mono cursor-pointer transition-colors rounded-xl px-1.5 py-0.5 ${
                                isRoleMatched
                                  ? roleTokenFill
                                  : isInspected
                                  ? 'text-cyan-300 bg-cyan-500/15 ring-1 ring-cyan-400/50'
                                  : 'text-slate-100 hover:text-cyan-300 hover:bg-slate-800/60'
                              }`}
                              title={`點擊慢讀並查看 "${cleanToken}" 中英對照`}
                            >
                              {token}
                            </motion.button>
                          );
                        });
                      })()}
                    </div>

                    {/* 點字即時精準釋義條（隨時核對單字 KK / 諧音 / 中文意思） */}
                    {inspectedWord && (
                      <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-cyan-500/40 text-xs shadow-lg max-w-full">
                        <span className="font-mono font-black text-white">{inspectedWord.word}</span>
                        {inspectedWord.kk && (
                          <span className="font-mono text-cyan-300">{inspectedWord.kk}</span>
                        )}
                        {inspectedWord.sound && (
                          <span className="font-bold text-amber-300">「{inspectedWord.sound}」</span>
                        )}
                        <span className="text-slate-200 font-sans font-semibold">{inspectedWord.meaning}</span>
                        <button
                          type="button"
                          onClick={() => setInspectedWord(null)}
                          className="text-slate-500 hover:text-slate-200 cursor-pointer ml-0.5"
                          aria-label="關閉單字解釋"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* KK 音標（全模式常駐顯示，與英文句 100% 同步） */}
                    {syncedKK && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs sm:text-sm font-mono font-bold max-w-full overflow-hidden">
                        <span className="text-cyan-400 font-black shrink-0">KK：</span>
                        <span className="break-words">{syncedKK}</span>
                      </div>
                    )}

                    <p className="text-lg sm:text-2xl font-bold text-amber-300 leading-relaxed break-words">
                      {displayChinese}
                    </p>

                    {/* 自然諧音口訣（全模式常駐顯示，自動與英文單字逐字對齊） */}
                    {syncedPhonetic && (
                      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs sm:text-sm font-black max-w-full overflow-hidden">
                        <span className="text-slate-400 font-normal shrink-0">自然諧音：</span>
                        <span className="break-words">{syncedPhonetic}</span>
                      </div>
                    )}

                    {/* 慢速抓音 vs 原速連音 一鍵雙速聽感對比 */}
                    {currentItem?.english && (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            speakEnglish(displayEnglish, 0.76);
                          }}
                          className="min-h-[34px] px-3 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/35 text-cyan-300 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                          title="0.76x 慢速清晰聽準每個音節與字尾子音"
                        >
                          <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          <span>慢速抓音 0.76x</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            speakEnglish(displayEnglish, 1.0);
                          }}
                          className="min-h-[34px] px-3 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/35 text-amber-300 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                          title="1.0x 原速聽懂美語母語自然連音"
                        >
                          <Zap className="w-3.5 h-3.5 shrink-0" />
                          <span>母語原速 1.0x</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* S-V-O 精準中英對齊互動卡片（非語塊拆解模式時顯示，點擊同步亮燈主句並觸發震盪波紋） */}
              {currentItem?.cleanSvo && !(playbackMode === 'story_mode' && elementarySimpleMode) && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {(
                    [
                      ...(currentItem.cleanSvo.subjectEn &&
                      currentItem.english
                        .trim()
                        .toLowerCase()
                        .startsWith(currentItem.cleanSvo.subjectEn.toLowerCase())
                        ? [
                            {
                              role: 'subject' as const,
                              code: 'S',
                              title: '主角',
                              en: currentItem.cleanSvo.subjectEn,
                              zh: currentItem.cleanSvo.subjectZh,
                              beam: 'bg-cyan-400',
                              active: 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-lg shadow-cyan-500/35',
                              idle: 'bg-cyan-950/70 hover:bg-cyan-900/80 border-cyan-400/55 text-cyan-100',
                              badgeIdle: 'bg-cyan-500/20 text-cyan-300',
                              badgeActive: 'bg-slate-950/20 text-slate-950',
                              zhIdle: 'text-cyan-300/85',
                              zhActive: 'text-slate-900/85',
                              ripple: 'border-cyan-300',
                            },
                          ]
                        : []),
                      ...(currentItem.cleanSvo.verbEn
                        ? [
                            {
                              role: 'verb' as const,
                              code: 'V',
                              title: '動作',
                              en: currentItem.cleanSvo.verbEn,
                              zh: currentItem.cleanSvo.verbZh,
                              beam: 'bg-rose-400',
                              active: 'bg-rose-400 text-slate-950 border-rose-200 shadow-lg shadow-rose-500/35',
                              idle: 'bg-rose-950/70 hover:bg-rose-900/80 border-rose-400/55 text-rose-100',
                              badgeIdle: 'bg-rose-500/20 text-rose-300',
                              badgeActive: 'bg-slate-950/20 text-slate-950',
                              zhIdle: 'text-rose-300/85',
                              zhActive: 'text-slate-900/85',
                              ripple: 'border-rose-300',
                            },
                          ]
                        : []),
                      ...(currentItem.cleanSvo.bridgeEn &&
                      !/^(?:the|a|an|to|for|of|in|on|at)$/i.test(currentItem.cleanSvo.bridgeEn)
                        ? [
                            {
                              role: 'bridge' as const,
                              code: 'B',
                              title: '橋樑',
                              en: currentItem.cleanSvo.bridgeEn,
                              zh: currentItem.cleanSvo.bridgeZh,
                              beam: 'bg-indigo-400',
                              active: 'bg-indigo-400 text-slate-950 border-indigo-200 shadow-lg shadow-indigo-500/35',
                              idle: 'bg-indigo-950/70 hover:bg-indigo-900/80 border-indigo-400/55 text-indigo-100',
                              badgeIdle: 'bg-indigo-500/20 text-indigo-300',
                              badgeActive: 'bg-slate-950/20 text-slate-950',
                              zhIdle: 'text-indigo-300/85',
                              zhActive: 'text-slate-900/85',
                              ripple: 'border-indigo-300',
                            },
                          ]
                        : []),
                      ...(currentItem.cleanSvo.objectEn
                        ? [
                            {
                              role: 'object' as const,
                              code: 'O',
                              title: '對象',
                              en: currentItem.cleanSvo.objectEn,
                              zh: currentItem.cleanSvo.objectZh,
                              beam: 'bg-emerald-400',
                              active: 'bg-emerald-400 text-slate-950 border-emerald-200 shadow-lg shadow-emerald-500/35',
                              idle: 'bg-emerald-950/70 hover:bg-emerald-900/80 border-emerald-400/55 text-emerald-100',
                              badgeIdle: 'bg-emerald-500/20 text-emerald-300',
                              badgeActive: 'bg-slate-950/20 text-slate-950',
                              zhIdle: 'text-emerald-300/85',
                              zhActive: 'text-slate-900/85',
                              ripple: 'border-emerald-300',
                            },
                          ]
                        : []),
                    ]
                  ).map((part) => {
                    const isActive = tappedSvoRole === part.role;
                    const isDimmed = tappedSvoRole !== null && !isActive;
                    return (
                      <motion.button
                        key={part.role}
                        layout
                        type="button"
                        animate={{
                          y: isActive ? -3 : 0,
                          scale: isActive ? 1.05 : isDimmed ? 0.96 : 1,
                          opacity: isDimmed ? 0.58 : 1,
                        }}
                        whileHover={{ y: -2, scale: 1.03 }}
                        whileTap={{ scale: 0.94 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                        onClick={() => {
                          playClickSound();
                          setTappedBlockIdx(null);
                          setTappedSvoRole((prev) => (prev === part.role ? null : part.role));
                          setSvoRippleCounter((c) => c + 1);
                          speakEnglish(part.en, speedMultiplier);
                        }}
                        className={`relative overflow-hidden min-h-[40px] px-3 py-1.5 rounded-xl border-2 text-xs font-mono font-black cursor-pointer flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                          isActive ? part.active : part.idle
                        }`}
                        title={`點擊單獨聆聽並高亮 ${part.title} (${part.code})`}
                      >
                        <span className={`absolute top-0 left-0 right-0 h-[3px] ${part.beam} opacity-80`} />
                        {isActive && (
                          <motion.span
                            key={`svo-cap-ripple-${part.role}-${svoRippleCounter}`}
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-0 rounded-xl border-2 ${part.ripple}`}
                            initial={{ opacity: 0.85, scale: 0.92 }}
                            animate={{ opacity: 0, scale: 1.14 }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                          />
                        )}
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-md font-black ${
                            isActive ? part.badgeActive : part.badgeIdle
                          }`}
                        >
                          {part.code}
                        </span>
                        <span>{part.en}</span>
                        {part.zh && (
                          <span className={`text-[11px] font-sans font-semibold ${isActive ? part.zhActive : part.zhIdle}`}>
                            {part.zh}
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {/* SM-2 隨身聽單鍵記憶標記 (開車/通勤快速評級) */}
              {currentItem && (
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                  <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1 whitespace-nowrap tabular-nums">
                    <Brain className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{formatNextReviewLabel(srsMap[currentItem.lessonId])}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickRateCurrent('hard')}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                        srsMap[currentItem.lessonId]?.lastRating === 'hard'
                          ? 'bg-rose-500 text-white border-rose-400 font-black'
                          : 'bg-slate-900/90 hover:bg-rose-950/70 text-rose-300 border-rose-500/40'
                      }`}
                      title="標記生疏，讓此句保留在待複習清單"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>生疏 · 待複習</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickRateCurrent('good')}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                        srsMap[currentItem.lessonId]?.lastRating === 'good' || srsMap[currentItem.lessonId]?.lastRating === 'easy'
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                          : 'bg-slate-900/90 hover:bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                      }`}
                      title="已記熟此句，系統將自動排入 SM-2 延後複習"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>已記熟</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          </motion.div>
        </AnimatePresence>

        {/* 5 步驟狀態導引燈與倒數進度 */}
        <div className="w-full mt-2 space-y-2">
          {/* 跟讀倒數提示 */}
          <AnimatePresence>
            {isEchoCountdown !== null && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-sm font-black tabular-nums"
              >
                <Mic className="w-4 h-4 motion-safe:animate-pulse" />
                <span>車內大聲跟讀倒數: {isEchoCountdown} 秒</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 當前執行提示字 */}
          <p className="text-xs sm:text-sm font-bold text-amber-400 tracking-wider font-mono">
            {currentStepPrompt}
          </p>

          {/* 步驟進度燈（滑動高亮動態膠囊） */}
          <div className="flex items-center justify-center gap-1 sm:gap-2">
            {stepList.map((stName, idx) => {
              const stepNum = idx + 1;
              const isActive = currentStepIndex === stepNum;
              const isPast = currentStepIndex > stepNum;

              return (
                <div
                  key={stName}
                  className={`relative flex-1 max-w-[120px] py-1.5 px-1 rounded-xl text-[10px] sm:text-xs font-bold text-center border transition-colors overflow-hidden ${
                    isActive
                      ? 'text-slate-950 font-black border-amber-300 shadow-md shadow-amber-400/25'
                      : isPast
                      ? 'bg-slate-800/80 text-slate-300 border-slate-700/60'
                      : 'bg-slate-950/60 text-slate-500 border-slate-800/80'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="driveActiveStepPill"
                      className="absolute inset-0 bg-amber-400 rounded-xl z-0"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    />
                  )}
                  <span className="relative z-10 truncate block">{stName}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 底部大型控制中心（精簡無干擾車載觸控區，細項皆收進上方漢堡「播放選單」） */}
      <div id="drive-control-bar" className="mt-2 space-y-2">
        {/* Quiet 1-line status strip — tap to open Hamburger settings */}
        <button
          type="button"
          onClick={() => {
            playClickSound();
            setShowDriveConfig((prev) => !prev);
          }}
          className="w-full px-3 py-1.5 rounded-xl bg-slate-900/70 hover:bg-slate-900 border border-slate-800/80 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400 cursor-pointer transition-colors"
        >
          <span className="truncate">
            <strong className="text-amber-300">{activeModeMeta.shortLabel}</strong> · {speedMultiplier}x · {repeatMode === 'all' ? '循序' : repeatMode === 'shuffle' ? '隨機' : '單集循環'} · {includeChineseCue ? '含故事旁白' : '純英'}
          </span>
          <span className="text-cyan-300 font-bold shrink-0">調整設定 ☰</span>
        </button>

        {/* 核心播放五大按鈕 (特大尺寸，直覺防誤觸) */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5 items-center">
          {/* 上一集 */}
          <button
            id="drive-btn-prev"
            onClick={handlePrevTrack}
            className="h-14 sm:h-16 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all shadow-lg cursor-pointer touch-manipulation min-w-0"
            title="上一集 (快捷鍵 ← 或 J)"
          >
            <SkipBack className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-[11px] sm:text-xs font-bold text-slate-300 truncate w-full text-center px-0.5">
              {playbackMode === 'story_mode' ? '上一集' : '上一句'}
            </span>
          </button>

          {/* 重播當前集 */}
          <button
            id="drive-btn-replay"
            onClick={handleReplayCurrent}
            className="h-14 sm:h-16 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all shadow-lg cursor-pointer touch-manipulation min-w-0"
            title="重播本集 (快捷鍵 R)"
          >
            <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
            <span className="text-[11px] sm:text-xs font-bold text-slate-300 truncate w-full text-center px-0.5">重播</span>
          </button>

          {/* 播放 / 暫停主按鈕 (特大凸顯) */}
          <button
            id="drive-btn-play-pause"
            onClick={togglePlayPause}
            className={`h-14 sm:h-16 rounded-2xl flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all shadow-2xl cursor-pointer touch-manipulation min-w-0 ${
              isPlaying
                ? 'bg-amber-400 text-slate-950 font-black shadow-amber-400/30 ring-2 ring-amber-300'
                : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black shadow-cyan-400/30 ring-2 ring-cyan-300'
            }`}
            title={isPlaying ? '暫停播放 (空白鍵)' : '開始全自動播放 (空白鍵)'}
          >
            {isPlaying ? (
              <>
                <Pause className="w-5 h-5 sm:w-7 sm:h-7 fill-slate-950" />
                <span className="text-[11px] sm:text-xs font-black truncate">暫停</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 sm:w-7 sm:h-7 fill-slate-950 translate-x-0.5" />
                <span className="text-[11px] sm:text-xs font-black truncate">
                  {playbackMode === 'story_mode' ? '聽故事' : '連播'}
                </span>
              </>
            )}
          </button>

          {/* 試聽與校正聲線 */}
          <button
            id="drive-btn-test-voice"
            onClick={handleTestVoice}
            className="h-14 sm:h-16 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all shadow-lg cursor-pointer touch-manipulation min-w-0"
            title="發音引擎測試"
          >
            <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400" />
            <span className="text-[11px] sm:text-xs font-bold text-slate-300 truncate w-full text-center px-0.5">試聽</span>
          </button>

          {/* 下一集 */}
          <button
            id="drive-btn-next"
            onClick={handleNextTrack}
            className="h-14 sm:h-16 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all shadow-lg cursor-pointer touch-manipulation min-w-0"
            title="下一集 (快捷鍵 → 或 K)"
          >
            <SkipForward className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-[11px] sm:text-xs font-bold text-slate-300 truncate w-full text-center px-0.5">
              {playbackMode === 'story_mode' ? '下一集' : '下一句'}
            </span>
          </button>
        </div>

        {/* 鍵盤快捷鍵提示 */}
        <div className="hidden sm:flex items-center justify-center gap-3 text-[10px] text-slate-500 font-mono pt-1">
          <span className="flex items-center gap-1">
            <Keyboard className="w-3 h-3 text-slate-400" />
            <span>快捷鍵:</span>
          </span>
          <span>[空白鍵] 播放/暫停</span>
          <span>[←/→] 上下首</span>
          <span>[R] 重播</span>
          <span>[B] 收藏</span>
          <span>[L] 快速曲目</span>
        </div>
      </div>

      {/* 快速選曲清單抽屜 Modal (Tracklist Drawer) */}
      <AnimatePresence>
        {isTracklistOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="開車隨身聽快速選曲清單"
            onClick={() => setIsTracklistOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 border-2 border-cyan-400/60 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-slate-100 relative shrink-strict"
            >
              {/* Header */}
              <div className="p-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-cyan-500/20 text-cyan-300 rounded-lg">
                    <ListMusic className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white">
                      開車隨身聽 • 快速選曲清單
                    </h3>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      點擊任意曲目立即跳轉播放 (共 {playlist.length} 首)
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsTracklistOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="p-3 bg-slate-950/70 border-b border-slate-800 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={tracklistSearch}
                    onChange={(e) => setTracklistSearch(e.target.value)}
                    placeholder="搜尋英文句型、中文、情境..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-sans shadow-inner"
                  />
                </div>
              </div>

              {/* Tracklist List */}
              <div className="p-3 sm:p-4 overflow-y-auto space-y-2 flex-1">
                {drawerFilteredTracks.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    未找到符合「{tracklistSearch}」的曲目
                  </div>
                ) : (
                  drawerFilteredTracks.map((item) => {
                    const originalIndex = playlist.findIndex((p) => p.lessonId === item.lessonId);
                    const isCurrent = originalIndex === safeCurrentIndex;
                    return (
                      <div
                        key={item.lessonId}
                        onClick={() => {
                          playClickSound();
                          setIsTracklistOpen(false);
                          stopPlayback();
                          currentIndexRef.current = originalIndex;
                          setCurrentIndex(originalIndex);
                          scheduleDelayedStart(originalIndex);
                        }}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-400/40 text-cyan-200'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 tabular-nums ${
                            isCurrent ? 'bg-cyan-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {originalIndex + 1}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 leading-none">
                                {item.scenario}
                              </span>
                              {isCurrent && isPlaying && (
                                <span className="text-[10px] font-bold text-amber-300 inline-flex items-center gap-1">
                                  <Volume2 className="w-3 h-3" />
                                  <span>播放中</span>
                                </span>
                              )}
                            </div>
                            <div className="text-xs sm:text-sm font-black font-mono tracking-tight truncate text-white">
                              {item.english}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {item.chinese}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5">
                          {isCurrent ? (
                            <div className="p-1.5 rounded-lg bg-cyan-400 text-slate-950">
                              <Check className="w-3.5 h-3.5" />
                            </div>
                          ) : (
                            <div className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white">
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="p-3 bg-slate-950 border-t border-slate-800 flex justify-between items-center shrink-0 text-xs text-slate-400">
                <span className="text-[11px] font-mono tabular-nums">
                  共 {drawerFilteredTracks.length} 條可選曲目
                </span>
                <button
                  onClick={() => setIsTracklistOpen(false)}
                  className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-colors text-xs"
                >
                  關閉
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 調音設定彈窗 */}
      <VoiceSettingsModal
        isOpen={isVoiceSettingsOpen}
        onClose={() => setIsVoiceSettingsOpen(false)}
        speechSpeed={speechSpeed}
        setSpeechSpeed={setSpeechSpeed || (() => {})}
      />

      {/* 開車教學指南分頁彈窗 */}
      <DriveTutorialModal
        isOpen={isTutorialOpen}
        onClose={() => setIsTutorialOpen(false)}
        onStartDriveMode={() => {
          if (!isPlaying) {
            togglePlayPause();
          }
        }}
      />

      {/* 駕車故事「深層專注遮罩」視窗 */}
      <DriveDeepFocusOverlay
        isOpen={isDeepFocusOpen}
        isPlaying={isPlaying}
        currentItem={currentItem}
        currentStoryScript={currentStoryScript}
        currentTrackNumber={safeCurrentIndex + 1}
        totalTracks={playlist.length}
        isEchoCountdown={isEchoCountdown}
        onExit={() => {
          deepFocusDismissedRef.current = true;
          setIsDeepFocusOpen(false);
        }}
        onTogglePlayPause={togglePlayPause}
        onNextTrack={handleNextTrack}
        onPrevTrack={handlePrevTrack}
      />
    </div>
  );
};
