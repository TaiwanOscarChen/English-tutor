import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Article,
  Lesson,
  VocabItem,
  DriveMiniStory,
  DriveMiniStoryProtagonist,
  DriveMiniStoryTheme,
  StoryBatchTopicId,
} from '../types';
import { FAB_VOCAB } from '../data/fabVocab';
import {
  Car,
  Headphones,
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
  Menu,
  Bell,
  BellOff,
  Maximize2,
  Layers,
  Globe,
  Route,
  Music,
  Trophy,
  Calendar,
  FileText,
  Star,
  Timer,
  Ear,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TOEIC_STARTER_QA_BANK } from '../data/interestDialoguesAndToeic';
import {
  addCareerXp,
  CAREER_MILESTONES,
  CAREER_XP_UPDATED_EVENT,
  CareerXpState,
  getCareerMilestoneStatus,
  loadCareerXp,
} from '../config/learnerProfile';
import { VoiceToneSelector } from './VoiceToneSelector';
import { InteractiveLearningModePanel } from './InteractiveLearningModePanel';
import {
  SPEECH_BACKGROUND_PAUSED_EVENT,
  speechEngine,
  TAP_WORD_SLOW_RATE,
} from '../utils/speechEngine';
import { VoiceOrb } from './VoiceOrb';
import { RippleButton } from './RippleButton';
import { DualCodingIcon } from './DualCodingIcon';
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
  stopAllSpeech,
  unlockAudioContext,
  primeMobileSpeechEngine,
  isAnySpeechPlaying,
  globalAudioScheduler,
  getPreferredVoiceEngine,
  setPreferredVoiceEngine,
  VoiceEngineMode,
  beginSpeechSession,
  isSpeechSessionActive,
  getUnifiedShadowPauseSec,
  setUnifiedShadowPauseSec,
} from '../utils/speech';
import {
  recordWeeklyStoryFinished,
  recordWeeklyToeicCompleted,
} from '../utils/weeklyGrowthAndFreeze';
import {
  getAudioCacheStats,
  clearAllAudioCache
} from '../utils/audioCacheDB';
import {
  playClickSound,
  playSuccessChime,
  playWaferSnapSound,
  playLaserScanSound,
  playDriveSpeakStartCue,
  playDriveStepEndCue,
  playDriveMarkReviewCue,
  playSoftFollowDing,
} from '../utils/audioEffects';
import {
  detectTaiwanPronunciationTip,
  DRIVE_15_MIN_REST_VOICE_ZH,
  getEnglishRhythmTokens,
} from '../utils/pronunciationCoach';
import { CUSTOM_FIELD_CARDS_EVENT } from '../utils/customFieldCards';
import {
  DriveResumeCheckpoint,
  loadDriveResumeCheckpoint,
  recordSentenceHeard,
  saveDriveResumeCheckpoint,
} from '../utils/driveListeningStats';
import {
  CAR_BOOST_CHANGED_EVENT,
  isDriveLoudModeEnabled,
  setDriveLoudModeEnabled,
  setDriveModeAudioActive,
} from '../utils/carAudioBooster';
import { HumanVoiceAndCarAudioPanel } from './HumanVoiceAndCarAudioPanel';
import {
  LOFI_BED_CHANGED_EVENT,
  RADIO_VOICE_PITCH,
  isLoFiRadioBedEnabled,
  playRadioOpeningJingle,
  playRadioSceneTransitionCue,
  setLoFiRadioBedEnabled,
  startLoFiRadioBed,
  stopLoFiRadioBed,
} from '../utils/carRadioEngine';
import { prefetchSpeechText, prefetchCloudAudioBatch, CloudAudioBatchProgress } from '../utils/speechPrefetcher';
import {
  startAudioKeepAlive,
  stopAudioKeepAlive,
  updateCarMediaSession,
  pauseCarMediaSession,
  clearCarMediaSessionHandlers
} from '../utils/audioKeepAlive';
import { VoiceSettingsModal } from './VoiceSettingsModal';
import { DriveTutorialModal } from './DriveTutorialModal';
import {
  DriveDeepFocusOverlay,
  DriveNowPlayingState,
  HudCoPilotQuizState,
  HudKnowledgeChannelState,
  HudMiniStoryState,
} from './DriveDeepFocusOverlay';
import { DriveMiniStoryPanel } from './DriveMiniStoryPanel';
import {
  DriveKnowledgeChannelPanel,
  ActiveSentenceSelectionPayload,
} from './DriveKnowledgeChannelPanel';
import { DrivePodcastStage } from './DrivePodcastStage';
import { useDrivePodcastPlayer } from '../hooks/useDrivePodcastPlayer';
import { SENTENCE_LOOP_MODES, getOneStepSlowerRate } from '../utils/drivePodcastEngine';
import { isSelfTalkLesson } from '../data/driveExpandedLessons';
import {
  DRIVE_ROTATION_UPDATED_EVENT,
  DriveCurriculumRotationState,
  advanceDriveCurriculumCursor,
  buildTodayFeatured10Lessons,
  loadDriveRotationState,
  markDriveItemPlayed,
  orderPoolByDateRotation,
  orderStoriesByDateRotation,
} from '../utils/driveCurriculumRotator';
import {
  COMMUTE_TIMER_PRESETS,
  CommuteTimerOptionId,
  SPEECH_PRESET_OPTIONS,
  formatStorySceneBadge,
  getStorySceneCount,
} from '../data/ssotAppConfig';
import {
  recordSentenceMistake,
  recordSentenceReplay,
  recordSmoothSuccess,
} from '../utils/silentWeakPointTracker';
import {
  DRIVE_AUDIO_CHANNELS,
  DRIVE_LAUNCH_EVENT,
  DriveAudioChannelId,
  DriveLaunchRequest,
  DriveVocabFilterId,
  buildDriveAoiAudioChapters,
  buildDriveSavedReviewTracks,
  buildDriveVocabTracks,
  buildMixedRadioProgram,
  consumePendingDriveLaunch,
  findAoiChapterIndex,
  formatWordVariationLabel,
  isDriveMarkedKbItem,
  toggleDriveMarkedKbItem,
} from '../utils/driveKnowledgeRadioEngine';
import {
  adaptMiniStorySentence,
  getAdaptedSceneDetails,
  getMergedMiniStories,
  loadStoredAiMiniStories,
  saveStoredAiMiniStories,
  requestDailyAiMiniStory,
  requestBatchAiMiniStories,
  STORY_BATCH_TOPICS,
  MINI_STORIES_UPDATED_EVENT,
} from '../data/driveMiniStories';
import { getSentenceKKPhonetic, getWordKKPhonetic, lookupWordDefinition } from '../utils/wordDictionary';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { buildBackchainingSteps } from '../utils/sentenceTrainingEngine';
import { globalOfflineSpeechPlaylist } from '../utils/offlineSpeechPlaylist';
import { loadSrsMap, isLessonDueForReview, getDueLessonsCount, getHighPriorityLessonIds, isHighPriorityLesson, rateLessonMemory, formatNextReviewLabel, SrsCardState, MemoryRating } from '../utils/srsScheduler';
import {
  loadWeakSentenceMap,
  isWeakSlowReinforced,
  getWeakExtraRepeatCount,
  recordWeakMark,
  recordInstantKnow,
  recordCorrectAnswer as recordWeakCorrectAnswer,
  WEAK_SENTENCE_UPDATED_EVENT,
  WEAK_SLOW_RATE,
  WeakSentenceMap,
} from '../utils/weakSentenceTracker';
import { queueAutoServerSync } from '../utils/serverSyncService';
import { DAILY_MISSION_CHANGED_EVENT, getTodayDailyMissionLessonIds } from '../utils/dailyEngine';
import {
  DailyPack,
  FSE_DAILY_DRIVE_SYNCED_KEY,
  getDailyPackSignature,
  hasViewSyncedForDailyPack,
  markViewSyncedForDailyPack,
} from '../utils/dailySyncHub';

interface DriveModeTabProps {
  lessons: Lesson[];
  speechSpeed: number;
  setSpeechSpeed?: (speed: number) => void;
  bookmarkedLessons?: Lesson[];
  onToggleBookmark?: (lesson: Lesson) => void;
  currentDailyLessonId?: string;
  dailyMissionLessonIds?: string[];
  dailyPack?: DailyPack;
  allVocab?: VocabItem[];
  importedVocab?: VocabItem[];
  autoArticles?: Article[];
  pendingDriveLaunch?: DriveLaunchRequest | null;
  onConsumeDriveLaunch?: () => void;
  onOpenRedLightChallenge?: () => void;
  onOpenEarGym?: () => void;
}

type PacingMode = 'compact' | 'standard' | 'relaxed';
type DriveRepeatMode = 'all' | 'one' | 'shuffle';

const DRIVE_PREFS_STORAGE_KEY = 'fse_drive_prefs_v3';
const DRIVE_SINGLE_REPEAT_STORAGE_KEY = 'fse_drive_single_repeat_count_v1';

function parseRepeatCount(raw: unknown): 1 | 2 | 3 | null {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (num === 1 || num === 2 || num === 3) return num;
  return null;
}

function loadSavedSingleRepeatCount(fallbackPref?: unknown): 1 | 2 | 3 {
  try {
    const dedicated = parseRepeatCount(localStorage.getItem(DRIVE_SINGLE_REPEAT_STORAGE_KEY));
    if (dedicated !== null) return dedicated;
  } catch {}
  const fromPref = parseRepeatCount(fallbackPref);
  return fromPref !== null ? fromPref : 2;
}

function persistSingleRepeatCount(cnt: 1 | 2 | 3): void {
  try {
    localStorage.setItem(DRIVE_SINGLE_REPEAT_STORAGE_KEY, String(cnt));
    const raw = localStorage.getItem(DRIVE_PREFS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoredDrivePrefs) : {};
    localStorage.setItem(
      DRIVE_PREFS_STORAGE_KEY,
      JSON.stringify({ ...parsed, singleRepeatCount: cnt })
    );
  } catch {}
}

type ShadowPauseSec = 0 | 2 | 3 | 4 | 5;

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
  shadowPauseSec?: ShadowPauseSec;
  audioCueBeepsEnabled?: boolean;
  coPilotQuizEnabled?: boolean;
  dualAccentEnabled?: boolean;
}

type CommutePlanId = 'commute10' | 'commute20';

interface CommuteStageDef {
  startSec: number;
  mode: AudioPlaybackMode;
  singleRepeatCount: 1 | 2 | 3;
  repeatMode: DriveRepeatMode;
  includeChineseCue: boolean;
  stageName: string;
  announceZh: string;
  quizEvery?: number;
}

interface CommutePlanConfig {
  id: CommutePlanId;
  label: string;
  shortLabel: string;
  totalSeconds: number;
  dueTarget: number;
  newTarget: number;
  farewellZh: string;
  stages: CommuteStageDef[];
}

interface ActiveCommuteState {
  planId: CommutePlanId;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  stageIndex: number;
  totalStages: number;
  stageName: string;
  lockedLessonIds: string[];
}

const COMMUTE_PLANS: Record<CommutePlanId, CommutePlanConfig> = {
  commute10: {
    id: 'commute10',
    label: '短程 10 分鐘',
    shortLabel: '10分特訓',
    totalSeconds: 600,
    dueTarget: 2,
    newTarget: 1,
    farewellZh: '10 分鐘短程通勤特訓完成，今天表現很棒，祝你行車平安！',
    stages: [
      {
        startSec: 0,
        mode: 'backchain_drive',
        singleRepeatCount: 1,
        repeatMode: 'all',
        includeChineseCue: true,
        stageName: '倒推連讀暖身',
        announceZh: '進入第一階段，倒推連讀暖身。',
      },
      {
        startSec: 180,
        mode: 'pimsleur_recall',
        singleRepeatCount: 2,
        repeatMode: 'all',
        includeChineseCue: true,
        stageName: '主動回想',
        announceZh: '進入第二階段，主動回想，每句練習兩次。',
      },
      {
        startSec: 480,
        mode: 'pimsleur_recall',
        singleRepeatCount: 1,
        repeatMode: 'shuffle',
        includeChineseCue: true,
        stageName: '隨機抽考收尾',
        announceZh: '進入最後階段，隨機抽考收尾。',
        quizEvery: 2,
      },
    ],
  },
  commute20: {
    id: 'commute20',
    label: '中程 20 分鐘',
    shortLabel: '20分特訓',
    totalSeconds: 1200,
    dueTarget: 3,
    newTarget: 2,
    farewellZh: '20 分鐘中程通勤特訓圓滿完成，辛苦了，祝你行車平安！',
    stages: [
      {
        startSec: 0,
        mode: 'dual_speed_shock',
        singleRepeatCount: 1,
        repeatMode: 'all',
        includeChineseCue: true,
        stageName: '雙速聽力衝擊',
        announceZh: '進入第一階段，雙速聽力衝擊暖耳。',
      },
      {
        startSec: 300,
        mode: 'pimsleur_recall',
        singleRepeatCount: 2,
        repeatMode: 'all',
        includeChineseCue: true,
        stageName: '主動回想',
        announceZh: '進入第二階段，主動回想特訓。',
      },
      {
        startSec: 660,
        mode: 'pimsleur_recall',
        singleRepeatCount: 1,
        repeatMode: 'shuffle',
        includeChineseCue: true,
        stageName: '副駕抽考',
        announceZh: '進入第三階段，副駕教練隨機抽考。',
        quizEvery: 2,
      },
      {
        startSec: 960,
        mode: 'english_repeat',
        singleRepeatCount: 2,
        repeatMode: 'all',
        includeChineseCue: false,
        stageName: '純英磨耳朵',
        announceZh: '進入最後階段，純英沉浸磨耳朵。',
      },
    ],
  },
};

function pickLockedMicroItems(
  allItems: PlaylistItem[],
  srsMap: Record<string, SrsCardState>,
  dueTarget: number,
  newTarget: number,
  batchIndex: number,
  dailyMissionIds: string[] = []
): PlaylistItem[] {
  const totalTarget = dueTarget + newTarget;
  if (allItems.length <= totalTarget) return allItems;

  const duePool = allItems.filter((item) => Boolean(srsMap[item.lessonId]) && isLessonDueForReview(item.lessonId, srsMap));
  const unseenPool = allItems.filter((item) => !srsMap[item.lessonId]);
  const selected: PlaylistItem[] = [];
  const usedIds = new Set<string>();

  // On initial launch (batchIndex === 0), prioritize up to 2 high-priority forgotten/hard lessons first, then today's locked Daily Mission sentences
  if (batchIndex === 0) {
    const byId = new Map(allItems.map((it) => [it.lessonId, it]));
    const highPriorityIds = getHighPriorityLessonIds(srsMap);
    for (const pId of highPriorityIds) {
      if (selected.length >= Math.min(2, totalTarget)) break;
      const candidate = byId.get(pId);
      if (candidate && !usedIds.has(candidate.lessonId)) {
        selected.push(candidate);
        usedIds.add(candidate.lessonId);
      }
    }
    for (const missionId of dailyMissionIds) {
      if (selected.length >= totalTarget) break;
      const candidate = byId.get(missionId);
      if (candidate && !usedIds.has(candidate.lessonId)) {
        selected.push(candidate);
        usedIds.add(candidate.lessonId);
      }
    }
  }

  const takeRotated = (pool: PlaylistItem[], count: number, offsetSteps: number) => {
    if (pool.length === 0 || count <= 0) return;
    const start = (offsetSteps * Math.max(1, count)) % pool.length;
    for (let i = 0; i < pool.length && selected.length < totalTarget && count > 0; i++) {
      const candidate = pool[(start + i) % pool.length];
      if (!usedIds.has(candidate.lessonId)) {
        selected.push(candidate);
        usedIds.add(candidate.lessonId);
        count--;
      }
    }
  };

  if (selected.length < totalTarget) {
    takeRotated(duePool, dueTarget, batchIndex);
  }
  if (selected.length < totalTarget) {
    takeRotated(unseenPool, newTarget, batchIndex);
  }

  if (selected.length < totalTarget) {
    const start = (batchIndex * totalTarget) % allItems.length;
    for (let i = 0; i < allItems.length && selected.length < totalTarget; i++) {
      const candidate = allItems[(start + i) % allItems.length];
      if (!usedIds.has(candidate.lessonId)) {
        selected.push(candidate);
        usedIds.add(candidate.lessonId);
      }
    }
  }

  return selected;
}

function loadDrivePrefs(): StoredDrivePrefs {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(DRIVE_PREFS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StoredDrivePrefs;
  } catch {}
  return {};
}

const formatDriveRateLabel = (rate: number): string => {
  const safe = Number.isFinite(rate) ? rate : 0.75;
  return `${safe.toFixed(2)}x`;
};

export const DriveModeTab: React.FC<DriveModeTabProps> = ({
  lessons,
  speechSpeed,
  setSpeechSpeed,
  bookmarkedLessons = [],
  onToggleBookmark,
  currentDailyLessonId,
  dailyMissionLessonIds,
  dailyPack,
  allVocab,
  importedVocab = [],
  autoArticles = [],
  pendingDriveLaunch = null,
  onConsumeDriveLaunch,
  onOpenRedLightChallenge,
  onOpenEarGym,
}) => {
  const initialPrefs = useMemo(() => loadDrivePrefs(), []);
  // 每日日期輪播＋已聽防重複游標狀態（$0 localStorage）
  const [rotationState, setRotationState] = useState<DriveCurriculumRotationState>(() =>
    loadDriveRotationState(dailyPack?.dateStr)
  );
  useEffect(() => {
    const syncRotation = () => setRotationState(loadDriveRotationState(dailyPack?.dateStr));
    syncRotation();
    window.addEventListener(DRIVE_ROTATION_UPDATED_EVENT, syncRotation);
    window.addEventListener('storage', syncRotation);
    return () => {
      window.removeEventListener(DRIVE_ROTATION_UPDATED_EVENT, syncRotation);
      window.removeEventListener('storage', syncRotation);
    };
  }, [dailyPack?.dateStr]);
  const [storedDailyMissionIds, setStoredDailyMissionIds] = useState<string[]>(() =>
    dailyPack?.driveLessonIds && dailyPack.driveLessonIds.length > 0
      ? dailyPack.driveLessonIds
      : dailyMissionLessonIds && dailyMissionLessonIds.length > 0
      ? dailyMissionLessonIds
      : getTodayDailyMissionLessonIds()
  );

  useEffect(() => {
    if (dailyPack?.driveLessonIds && dailyPack.driveLessonIds.length > 0) {
      setStoredDailyMissionIds(dailyPack.driveLessonIds);
    } else if (dailyMissionLessonIds && dailyMissionLessonIds.length > 0) {
      setStoredDailyMissionIds(dailyMissionLessonIds);
    }
  }, [dailyPack, dailyMissionLessonIds]);

  useEffect(() => {
    const refreshMission = () => {
      setStoredDailyMissionIds(getTodayDailyMissionLessonIds());
    };
    window.addEventListener(DAILY_MISSION_CHANGED_EVENT, refreshMission);
    window.addEventListener('storage', refreshMission);
    return () => {
      window.removeEventListener(DAILY_MISSION_CHANGED_EVENT, refreshMission);
      window.removeEventListener('storage', refreshMission);
    };
  }, []);

  const [isPodcastView, setIsPodcastView] = useState<boolean>(true);
  const stopPodcastPlaybackRef = useRef<() => void>(() => {});
  const [wasPausedByBackground, setWasPausedByBackground] = useState<boolean>(false);

  const effectiveDailyMissionIds = useMemo(
    () =>
      dailyPack?.driveLessonIds && dailyPack.driveLessonIds.length > 0
        ? dailyPack.driveLessonIds
        : dailyMissionLessonIds && dailyMissionLessonIds.length > 0
        ? dailyMissionLessonIds
        : storedDailyMissionIds,
    [dailyPack, dailyMissionLessonIds, storedDailyMissionIds]
  );

  // Player Configuration State (Default: 故事學習模式 story_mode)
  const [playbackMode, setPlaybackMode] = useState<AudioPlaybackMode>(() => {
    const visibleModes: AudioPlaybackMode[] = [
      'story_mode',
      'toeic_qa',
      'radio_mix',
      'pimsleur_recall',
      'backchain_drive',
      'dual_speed_shock',
      'follow_repeat',
      'english_repeat',
      'svo_breakdown',
    ];
    return initialPrefs.playbackMode && visibleModes.includes(initialPrefs.playbackMode)
      ? initialPrefs.playbackMode
      : 'story_mode';
  });
  const [careerXp, setCareerXp] = useState<CareerXpState>(() => loadCareerXp());
  const [driveLoudEnabled, setDriveLoudEnabled] = useState<boolean>(() => isDriveLoudModeEnabled());
  const [hardwareVolumeTipVisible, setHardwareVolumeTipVisible] = useState(false);
  const hardwareVolumeTipShownRef = useRef(false);
  const hardwareVolumeTipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerHardwareVolumeTip = useCallback((forceShow = false) => {
    if (!forceShow && hardwareVolumeTipShownRef.current) return;
    hardwareVolumeTipShownRef.current = true;
    setHardwareVolumeTipVisible(true);
    if (hardwareVolumeTipTimerRef.current) clearTimeout(hardwareVolumeTipTimerRef.current);
    hardwareVolumeTipTimerRef.current = setTimeout(() => {
      setHardwareVolumeTipVisible(false);
    }, 6500);
  }, []);

  useEffect(() => {
    const syncXp = () => setCareerXp(loadCareerXp());
    const syncLoud = () => setDriveLoudEnabled(isDriveLoudModeEnabled());
    window.addEventListener(CAREER_XP_UPDATED_EVENT, syncXp);
    window.addEventListener(CAR_BOOST_CHANGED_EVENT, syncLoud);
    return () => {
      window.removeEventListener(CAREER_XP_UPDATED_EVENT, syncXp);
      window.removeEventListener(CAR_BOOST_CHANGED_EVENT, syncLoud);
      if (hardwareVolumeTipTimerRef.current) clearTimeout(hardwareVolumeTipTimerRef.current);
    };
  }, []);
  const [repeatMode, setRepeatMode] = useState<DriveRepeatMode>(
    initialPrefs.repeatMode === 'one' || initialPrefs.repeatMode === 'shuffle' ? initialPrefs.repeatMode : 'all'
  );
  // 單句自動複讀次數（預設 2 次，提供 1 / 2 / 3 次切換，獨立持久化不受臨時通勤課表覆寫）
  const [singleRepeatCount, setSingleRepeatCount] = useState<1 | 2 | 3>(() =>
    loadSavedSingleRepeatCount(initialPrefs.singleRepeatCount)
  );
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(() => {
    if (typeof speechSpeed === 'number' && Number.isFinite(speechSpeed)) {
      return speechSpeed;
    }
    return typeof initialPrefs.speedMultiplier === 'number' ? initialPrefs.speedMultiplier : 0.75;
  });
  useEffect(() => {
    if (typeof speechSpeed === 'number' && Number.isFinite(speechSpeed)) {
      setSpeedMultiplier((prev) => (Math.abs(prev - speechSpeed) > 0.001 ? speechSpeed : prev));
    }
  }, [speechSpeed]);
  const [pacingMode, setPacingMode] = useState<PacingMode>(
    initialPrefs.pacingMode === 'compact' || initialPrefs.pacingMode === 'relaxed' ? initialPrefs.pacingMode : 'standard'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    const normalizeCat = (cat?: string) => {
      if (!cat) return 'today_pack';
      if (
        [
          'today_pack',
          'long30',
          'all',
          'aoi',
          'machine',
          'drive-alarm',
          'drive-handover',
          'drive-vendor',
          'drive-daily',
          'drive-self-talk',
          'due',
          'bookmarks',
          'micro3',
        ].includes(cat)
      ) {
        return cat;
      }
      if (['foup', 'vacuum', 'rf', 'mfc', 'alarm'].includes(cat)) return 'machine';
      return 'today_pack';
    };
    try {
      const pending = localStorage.getItem('fse_drive_pending_category');
      if (pending) {
        localStorage.removeItem('fse_drive_pending_category');
        return normalizeCat(pending);
      }
    } catch {}
    if (dailyPack && !hasViewSyncedForDailyPack(FSE_DAILY_DRIVE_SYNCED_KEY, dailyPack)) {
      return 'today_pack';
    }
    return normalizeCat(initialPrefs.selectedCategory);
  });
  const [includeChineseCue, setIncludeChineseCue] = useState<boolean>(() => {
    if (initialPrefs.playbackMode === 'english_repeat') return false;
    return typeof initialPrefs.includeChineseCue === 'boolean' ? initialPrefs.includeChineseCue : true;
  });
  const [elementarySimpleMode, setElementarySimpleMode] = useState<boolean>(
    typeof initialPrefs.elementarySimpleMode === 'boolean' ? initialPrefs.elementarySimpleMode : true
  );
  const [blindMode, setBlindMode] = useState<boolean>(Boolean(initialPrefs.blindMode));
  const [isBlindRevealed, setIsBlindRevealed] = useState<boolean>(false);
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngineMode>(() => getPreferredVoiceEngine());
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [remainingSleepSeconds, setRemainingSleepSeconds] = useState<number | null>(null);
  const [commuteTimerOption, setCommuteTimerOption] = useState<CommuteTimerOptionId>('off');
  const stopAfterRoundRef = useRef<boolean>(false);
  const stageSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [isNightMode, setIsNightMode] = useState<boolean>(true);
  const [isAutoAdvance, setIsAutoAdvance] = useState<boolean>(true);
  // 單一跟讀停頓秒數 state（關閉 0 / 2秒 / 3秒 / 5秒），與偏好設定 100% 同步
  const [shadowPauseSec, setShadowPauseSec] = useState<ShadowPauseSec>(() => {
    const unified = getUnifiedShadowPauseSec();
    if (unified === 2 || unified === 3 || unified === 5) return unified;
    if (
      initialPrefs.shadowPauseSec === 0 ||
      initialPrefs.shadowPauseSec === 2 ||
      initialPrefs.shadowPauseSec === 3 ||
      initialPrefs.shadowPauseSec === 5
    ) {
      return initialPrefs.shadowPauseSec;
    }
    return 3;
  });
  // 跟讀提示音節拍器（叮 / 咚），預設開啟
  const [audioCueBeepsEnabled, setAudioCueBeepsEnabled] = useState<boolean>(
    typeof initialPrefs.audioCueBeepsEnabled === 'boolean' ? initialPrefs.audioCueBeepsEnabled : true
  );
  // 副駕私教級 5 大純聽增強狀態
  const [coPilotQuizEnabled, setCoPilotQuizEnabled] = useState<boolean>(
    typeof initialPrefs.coPilotQuizEnabled === 'boolean' ? initialPrefs.coPilotQuizEnabled : true
  );
  const [dualAccentEnabled, setDualAccentEnabled] = useState<boolean>(
    typeof initialPrefs.dualAccentEnabled === 'boolean' ? initialPrefs.dualAccentEnabled : false
  );
  const [currentAccent, setCurrentAccent] = useState<'en-US' | 'en-GB'>('en-US');
  const [micro3BatchIndex, setMicro3BatchIndex] = useState<number>(0);
  const [commuteBatchIndex, setCommuteBatchIndex] = useState<number>(0);
  const [coPilotQuizState, setCoPilotQuizState] = useState<HudCoPilotQuizState | null>(null);
  const [activeCommute, setActiveCommute] = useState<ActiveCommuteState | null>(null);

  // Runtime Playback State
  const [currentIndex, setCurrentIndex] = useState<number>(
    typeof initialPrefs.currentIndex === 'number' && initialPrefs.currentIndex >= 0 ? initialPrefs.currentIndex : 0
  );
  const didInitialDailySyncRef = useRef<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentLoopNum, setCurrentLoopNum] = useState<number>(1);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [currentStepPrompt, setCurrentStepPrompt] = useState<string>('自然男聲「情境拆解故事聽」已就緒，點擊開始邊開邊學');
  const [activeBlockIndex, setActiveBlockIndex] = useState<number | null>(null);
  const [activeBackchainIdx, setActiveBackchainIdx] = useState<number | null>(null);
  const [isRecallEnglishHidden, setIsRecallEnglishHidden] = useState<boolean>(false);
  const [tappedBlockIdx, setTappedBlockIdx] = useState<number | null>(null);
  const [tappedSvoRole, setTappedSvoRole] = useState<'subject' | 'verb' | 'bridge' | 'object' | null>(null);
  const [svoRippleCounter, setSvoRippleCounter] = useState<number>(0);
  const [activeHighlightZone, setActiveHighlightZone] = useState<'main' | 'upgrade' | 'variation-0' | 'variation-1' | 'dialogue' | null>(null);
  const [inspectedWord, setInspectedWord] = useState<{ word: string; kk: string; sound: string; meaning: string } | null>(null);
  const [isEchoCountdown, setIsEchoCountdown] = useState<number | null>(null);
  const [echoTotalSeconds, setEchoTotalSeconds] = useState<number>(3);
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const [testVoiceInfo, setTestVoiceInfo] = useState<string | null>(null);
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState<boolean>(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);
  const [isTracklistOpen, setIsTracklistOpen] = useState<boolean>(false);
  const [tracklistSearch, setTracklistSearch] = useState<string>('');
  const [showDriveConfig, setShowDriveConfig] = useState<boolean>(false);
  const [autoDeepFocusMask, setAutoDeepFocusMask] = useState<boolean>(
    typeof initialPrefs.autoDeepFocusMask === 'boolean' ? initialPrefs.autoDeepFocusMask : false
  );
  const [isDeepFocusOpen, setIsDeepFocusOpen] = useState<boolean>(false);
  const deepFocusDismissedRef = useRef<boolean>(false);

  // 三段加速跟讀特訓（0.7x 慢讀 → 停2s → 0.85x 順口 → 停2s → 1.0x 原速 → 停2s）
  const [driveThreeSpeedStage, setDriveThreeSpeedStage] = useState<0 | 1 | 2 | 3>(0);
  const [driveThreeSpeedCountdown, setDriveThreeSpeedCountdown] = useState<number | null>(null);
  const driveThreeSpeedSessionRef = useRef<number>(0);

  // 背景自動維持車載人聲清晰度，不顯示多餘增幅與雜音底噪開關
  const [isRadioMixMode, setIsRadioMixMode] = useState<boolean>(false);
  const [radioSegmentLabel, setRadioSegmentLabel] = useState<string>('');
  const isRadioMixModeRef = useRef<boolean>(false);
  isRadioMixModeRef.current = isRadioMixMode;

  useEffect(() => {
    setDriveModeAudioActive(true);
    stopLoFiRadioBed();
    return () => {
      setDriveModeAudioActive(false);
      stopLoFiRadioBed();
    };
  }, []);

  // 🎧 有聲迷你故事館狀態（44 篇內建每日日期輪播＋已聽防重複＋無限續寫預載）
  const [isMiniStoryMode, setIsMiniStoryMode] = useState<boolean>(false);
  const [miniStories, setMiniStories] = useState<DriveMiniStory[]>(() =>
    orderStoriesByDateRotation(getMergedMiniStories(undefined, dailyPack?.dateStr), rotationState)
  );
  const [activeStoryIndex, setActiveStoryIndex] = useState<number>(0);
  const [isMiniStoryPlaying, setIsMiniStoryPlaying] = useState<boolean>(false);
  const [miniStoryRound, setMiniStoryRound] = useState<1 | 2>(1);
  const [miniStorySceneIndex, setMiniStorySceneIndex] = useState<number>(0);
  const [miniStoryStepPrompt, setMiniStoryStepPrompt] = useState<string>(
    '🎬 雙輪「過電影」電台就緒：第 1 輪雙聲線說書＋2.5s 跟說，第 2 輪閉眼過電影純英連播'
  );
  const [miniStoryCountdown, setMiniStoryCountdown] = useState<number | null>(null);
  const [storyProtagonist, setStoryProtagonist] = useState<DriveMiniStoryProtagonist>('original');
  const [isStoryBedtimeMode, setIsStoryBedtimeMode] = useState<boolean>(false);
  const [selectedStoryGenTheme, setSelectedStoryGenTheme] = useState<DriveMiniStoryTheme>('cleanroom');
  const [isGeneratingMiniStory, setIsGeneratingMiniStory] = useState<boolean>(false);
  const [miniStoryGenMessage, setMiniStoryGenMessage] = useState<string | null>(null);
  const [infiniteStoryMode, setInfiniteStoryMode] = useState<boolean>(true);
  const [isPreloadingNextStory, setIsPreloadingNextStory] = useState<boolean>(false);
  const [preloadedNextTitle, setPreloadedNextTitle] = useState<string | null>(null);
  const [selectedBatchTopic, setSelectedBatchTopic] = useState<StoryBatchTopicId>('cleanroom_fun');
  const [isGeneratingBatch, setIsGeneratingBatch] = useState<boolean>(false);
  const isMiniStoryModeRef = useRef<boolean>(false);
  isMiniStoryModeRef.current = isMiniStoryMode;
  const isMiniStoryPlayingRef = useRef<boolean>(false);
  isMiniStoryPlayingRef.current = isMiniStoryPlaying;
  const miniStoriesRef = useRef<DriveMiniStory[]>(miniStories);
  miniStoriesRef.current = miniStories;
  const activeStoryIndexRef = useRef<number>(activeStoryIndex);
  activeStoryIndexRef.current = activeStoryIndex;
  const storyProtagonistRef = useRef<DriveMiniStoryProtagonist>(storyProtagonist);
  storyProtagonistRef.current = storyProtagonist;
  const isStoryBedtimeModeRef = useRef<boolean>(isStoryBedtimeMode);
  isStoryBedtimeModeRef.current = isStoryBedtimeMode;
  const infiniteStoryModeRef = useRef<boolean>(infiniteStoryMode);
  infiniteStoryModeRef.current = infiniteStoryMode;
  const preloadedNextStoryIdRef = useRef<string | null>(null);
  const preloadStoryInFlightRef = useRef<boolean>(false);
  const miniStorySessionRef = useRef<number>(0);

  // 全 6 頻道唯一音畫同步來源（Single `nowPlaying` Source of Truth）+ 知識庫頻道播放狀態
  const [liveNowPlaying, setLiveNowPlaying] = useState<DriveNowPlayingState | null>(null);
  const syncNowPlaying = useCallback((next: DriveNowPlayingState) => {
    setLiveNowPlaying(next);
  }, []);
  const [isKbPlaying, setIsKbPlaying] = useState<boolean>(false);
  const isKbPlayingRef = useRef<boolean>(false);
  const stopKnowledgeChannelPlaybackRef = useRef<() => void>(() => {});

  // 三段式聽力節奏開關（盲聽英文 1 次 → 英中對照 1 次 → 柔和叮聲＋留白 3 秒跟讀）
  const [threeStepRhythmEnabled, setThreeStepRhythmEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fse_drive_three_step_rhythm_v1') === 'true';
    } catch {
      return false;
    }
  });
  const threeStepRhythmEnabledRef = useRef<boolean>(threeStepRhythmEnabled);
  threeStepRhythmEnabledRef.current = threeStepRhythmEnabled;

  // 回音法（Echo Method）一鍵開關：教練清晰唸 (0.75x) → 純安靜 1.5s 腦中回音 → 柔和提示音「叮」→ 留白 3s 跟讀
  const [echoMethodEnabled, setEchoMethodEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fse_drive_echo_method_v1') === 'true';
    } catch {
      return false;
    }
  });
  const echoMethodEnabledRef = useRef<boolean>(echoMethodEnabled);
  echoMethodEnabledRef.current = echoMethodEnabled;

  // 連續駕車播放 15 分鐘防疲勞語音提醒計時器
  const continuousDriveSecondsRef = useRef<number>(0);
  const lastDrivePauseAtRef = useRef<number | null>(null);
  const restReminderBlocksTriggeredRef = useRef<number>(0);

  // 我的現場生字即時同步 + 斷點續播紀錄
  const [customCardsTick, setCustomCardsTick] = useState<number>(0);
  const [resumeCheckpoint, setResumeCheckpoint] = useState<DriveResumeCheckpoint | null>(() =>
    loadDriveResumeCheckpoint()
  );

  useEffect(() => {
    const onCustomCards = () => setCustomCardsTick((t) => t + 1);
    window.addEventListener(CUSTOM_FIELD_CARDS_EVENT, onCustomCards);
    window.addEventListener('storage', onCustomCards);
    return () => {
      window.removeEventListener(CUSTOM_FIELD_CARDS_EVENT, onCustomCards);
      window.removeEventListener('storage', onCustomCards);
    };
  }, []);

  // 背景維持純淨人聲輸出，無任何環境雜音或底音干擾

  // 同步背景生成的今日 AI 新故事與跨日／手動游標輪換（確保 44 篇全庫輪播）
  useEffect(() => {
    const syncMiniStories = () => {
      setMiniStories(
        orderStoriesByDateRotation(getMergedMiniStories(undefined, dailyPack?.dateStr), rotationState)
      );
    };
    syncMiniStories();
    window.addEventListener(MINI_STORIES_UPDATED_EVENT, syncMiniStories);
    window.addEventListener('storage', syncMiniStories);
    return () => {
      window.removeEventListener(MINI_STORIES_UPDATED_EVENT, syncMiniStories);
      window.removeEventListener('storage', syncMiniStories);
      miniStorySessionRef.current += 1;
    };
  }, [dailyPack?.dateStr, rotationState]);

  // 弱句自動 0.75x 慢速強化狀態同步
  const [weakSentenceMap, setWeakSentenceMap] = useState<WeakSentenceMap>(() => loadWeakSentenceMap());
  useEffect(() => {
    const syncWeakMap = () => setWeakSentenceMap(loadWeakSentenceMap());
    window.addEventListener(WEAK_SENTENCE_UPDATED_EVENT, syncWeakMap);
    window.addEventListener('storage', syncWeakMap);
    return () => {
      window.removeEventListener(WEAK_SENTENCE_UPDATED_EVENT, syncWeakMap);
      window.removeEventListener('storage', syncWeakMap);
    };
  }, []);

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
  const shadowPauseSecRef = useRef<ShadowPauseSec>(shadowPauseSec);
  shadowPauseSecRef.current = shadowPauseSec;
  const audioCueBeepsEnabledRef = useRef<boolean>(audioCueBeepsEnabled);
  audioCueBeepsEnabledRef.current = audioCueBeepsEnabled;
  const coPilotQuizEnabledRef = useRef<boolean>(coPilotQuizEnabled);
  coPilotQuizEnabledRef.current = coPilotQuizEnabled;
  const dualAccentEnabledRef = useRef<boolean>(dualAccentEnabled);
  dualAccentEnabledRef.current = dualAccentEnabled;
  const activeCommuteRef = useRef<ActiveCommuteState | null>(activeCommute);
  activeCommuteRef.current = activeCommute;
  const recentQuizBatchRef = useRef<PlaylistItem[]>([]);
  const recentFiveRecallBatchRef = useRef<PlaylistItem[]>([]);
  const pendingStageAnnouncementRef = useRef<string | null>(null);
  const commuteFarewellSessionRef = useRef<number>(0);

  // 進入駕車隨身聽即確保離線單字迷你播放器暫停不搶音
  useEffect(() => {
    globalOfflineSpeechPlaylist.setSuppressed(true);
    return () => {
      globalOfflineSpeechPlaylist.setSuppressed(false);
    };
  }, []);

  // Persist user preferences cleanly (never let temporary commute stage overwrite saved singleRepeatCount)
  useEffect(() => {
    try {
      const persistedRepeat = activeCommuteRef.current
        ? loadSavedSingleRepeatCount(singleRepeatCount)
        : singleRepeatCount;
      const payload: StoredDrivePrefs = {
        playbackMode,
        repeatMode,
        singleRepeatCount: persistedRepeat,
        speedMultiplier,
        pacingMode,
        selectedCategory,
        includeChineseCue,
        blindMode,
        currentIndex,
        elementarySimpleMode,
        autoDeepFocusMask,
        shadowPauseSec,
        audioCueBeepsEnabled,
        coPilotQuizEnabled,
        dualAccentEnabled,
      };
      localStorage.setItem(DRIVE_PREFS_STORAGE_KEY, JSON.stringify(payload));
      if (!activeCommuteRef.current) {
        localStorage.setItem(DRIVE_SINGLE_REPEAT_STORAGE_KEY, String(singleRepeatCount));
      }
    } catch {}
  }, [playbackMode, repeatMode, singleRepeatCount, speedMultiplier, pacingMode, selectedCategory, includeChineseCue, blindMode, currentIndex, elementarySimpleMode, autoDeepFocusMask, shadowPauseSec, audioCueBeepsEnabled, coPilotQuizEnabled, dualAccentEnabled]);

  // 提示音文案格式化：當「跟讀提示音 (叮/咚)」關閉時，畫面與語音皆絕不出現「叮！」字樣
  const formatCuePrompt = useCallback((labelWithoutDing: string) => {
    return audioCueBeepsEnabledRef.current ? `叮！${labelWithoutDing}` : labelWithoutDing;
  }, []);

  // 全 6 大頻道皆支援行車安全 HUD 遮罩（若使用者開啟「播放時自動進入 HUD」即同步彈出且顯示「暫停播放」）
  useEffect(() => {
    const anyPlaying = isPlaying || isMiniStoryPlaying || isKbPlaying;
    if (anyPlaying) {
      if (autoDeepFocusMask && !deepFocusDismissedRef.current) {
        setShowDriveConfig(false);
        setIsTracklistOpen(false);
        setIsDeepFocusOpen(true);
      }
    } else if (!anyPlaying && !isDeepFocusOpen) {
      deepFocusDismissedRef.current = false;
    }
  }, [isPlaying, isMiniStoryPlaying, isKbPlaying, autoDeepFocusMask, isDeepFocusOpen]);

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
    const handleGlobalSpeedApplied = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.speed;
      if (typeof next === 'number' && Number.isFinite(next) && next >= 0.6 && next <= 1.4) {
        setSpeedMultiplier(next);
      }
    };
    const handleShadowPauseChanged = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.seconds;
      if (next === 0 || next === 2 || next === 3 || next === 5) {
        shadowPauseSecRef.current = next;
        setShadowPauseSec(next);
      }
    };
    window.addEventListener('fse-voice-changed', syncEngine);
    window.addEventListener('fse-drive-select-category', handleCategoryJump);
    window.addEventListener('fse-global-speed-applied', handleGlobalSpeedApplied);
    window.addEventListener('fse-shadow-pause-changed', handleShadowPauseChanged);
    return () => {
      window.removeEventListener('fse-voice-changed', syncEngine);
      window.removeEventListener('fse-drive-select-category', handleCategoryJump);
      window.removeEventListener('fse-global-speed-applied', handleGlobalSpeedApplied);
      window.removeEventListener('fse-shadow-pause-changed', handleShadowPauseChanged);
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
    setActiveBackchainIdx(null);
    setIsRecallEnglishHidden(false);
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

  // Filter playlist by commute routine lock, today_pack, micro3 lock, category, due review status, or bookmarks
  const playlist: PlaylistItem[] = useMemo(() => {
    if (activeCommute && activeCommute.lockedLessonIds.length > 0) {
      const byId = new Map(allPlaylistItems.map((it) => [it.lessonId, it]));
      const locked = activeCommute.lockedLessonIds
        .map((id) => byId.get(id))
        .filter((it): it is PlaylistItem => Boolean(it));
      if (locked.length > 0) return locked;
    }
    if (selectedCategory === 'today_pack') {
      const byId = new Map(allPlaylistItems.map((it) => [it.lessonId, it]));
      // 與綜合電台共用相同日期游標鹽值以計算錯開集合（確保 >= 70% 錯開、70% 生活興趣 + 30% 職場、去除同字根與相似句）
      const predictedRadioLessonIds = new Set<string>();
      if (currentDailyLessonId) predictedRadioLessonIds.add(currentDailyLessonId);
      const radioDailyRotated = orderPoolByDateRotation(lessons, {
        rotationState,
        seenIds: rotationState.seenLessonIds,
        salt: 'radio-daily-lessons',
        getId: (l) => l.id,
      });
      for (const l of radioDailyRotated.slice(0, 6)) predictedRadioLessonIds.add(l.id);
      const radioQuizRotated = orderPoolByDateRotation(lessons, {
        rotationState,
        seenIds: rotationState.seenLessonIds,
        salt: 'radio-copilot-quiz',
        getId: (l) => l.id,
      });
      for (const l of radioQuizRotated.slice(0, 3)) predictedRadioLessonIds.add(l.id);

      const featured10 = buildTodayFeatured10Lessons({
        allLessons: lessons,
        radioLessonIds: predictedRadioLessonIds,
        rotationState,
        preferredTodayLessonId: currentDailyLessonId,
      });
      const ordered = featured10
        .map((l) => byId.get(l.id))
        .filter((it): it is PlaylistItem => Boolean(it));
      if (ordered.length > 0) return ordered;
      return pickLockedMicroItems(allPlaylistItems, srsMap, 5, 5, 0, effectiveDailyMissionIds);
    }
    if (selectedCategory === 'long30') {
      const byId = new Map(allPlaylistItems.map((it) => [it.lessonId, it]));
      const targetIds = dailyPack?.longDriveLessonIds && dailyPack.longDriveLessonIds.length > 0
        ? dailyPack.longDriveLessonIds
        : effectiveDailyMissionIds;
      const picked: PlaylistItem[] = [];
      const seen = new Set<string>();
      for (const id of targetIds) {
        const it = byId.get(id);
        if (it && !seen.has(it.lessonId)) {
          seen.add(it.lessonId);
          picked.push(it);
        }
        if (picked.length >= 30) break;
      }
      if (picked.length < 30) {
        for (const it of allPlaylistItems) {
          if (!seen.has(it.lessonId)) {
            seen.add(it.lessonId);
            picked.push(it);
          }
          if (picked.length >= 30) break;
        }
      }
      return picked;
    }
    if (selectedCategory === 'micro3') {
      return pickLockedMicroItems(allPlaylistItems, srsMap, 2, 1, micro3BatchIndex, effectiveDailyMissionIds);
    }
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
      const rawCat = String(item.rawLesson?.category ?? '').toLowerCase();
      const text = `${String(item.scenario ?? '')} ${String(item.english ?? '')} ${String(item.chinese ?? '')}`.toLowerCase();
      if (selectedCategory === 'drive-alarm') {
        return rawCat === 'drive-alarm' || text.includes('alarm') || text.includes('error') || text.includes('pump') || text.includes('filter') || text.includes('valve') || text.includes('sensor') || text.includes('leak') || text.includes('警報') || text.includes('除錯');
      }
      if (selectedCategory === 'drive-handover') {
        return rawCat === 'drive-handover' || text.includes('shift') || text.includes('hand over') || text.includes('qa') || text.includes('hold') || text.includes('lot') || text.includes('senior') || text.includes('交接') || text.includes('輪班');
      }
      if (selectedCategory === 'drive-vendor') {
        return rawCat === 'drive-vendor' || text.includes('slowly') || text.includes('log file') || text.includes('spec') || text.includes('spare part') || text.includes('quick help') || text.includes('vendor') || text.includes('原廠') || text.includes('客戶');
      }
      if (selectedCategory === 'drive-daily') {
        return rawCat === 'drive-daily' || text.includes('coffee') || text.includes('traffic') || text.includes('break') || text.includes('trip home') || text.includes('lunch') || text.includes('通勤') || text.includes('日常');
      }
      if (selectedCategory === 'drive-self-talk') {
        return isSelfTalkLesson(item.rawLesson);
      }
      if (selectedCategory === 'aoi') return text.includes('aoi') || text.includes('substrate') || text.includes('bump') || text.includes('underfill') || text.includes('golden sample') || text.includes('sucker') || text.includes('roller') || text.includes('jig') || text.includes('ocv') || text.includes('ocr') || text.includes('光學') || text.includes('基板') || text.includes('錫球') || text.includes('公開單元');
      if (selectedCategory === 'machine') return text.includes('foup') || text.includes('arm') || text.includes('robot') || text.includes('vacuum') || text.includes('chamber') || text.includes('rf') || text.includes('plasma') || text.includes('mfc') || text.includes('gas') || text.includes('valve') || text.includes('alarm') || text.includes('error') || text.includes('sensor') || text.includes('motor') || text.includes('腔體') || text.includes('手臂') || text.includes('閥門') || text.includes('警報');
      if (selectedCategory === 'foup') return text.includes('foup') || text.includes('arm') || text.includes('robot') || text.includes('傳送') || text.includes('晶圓');
      if (selectedCategory === 'vacuum') return text.includes('vacuum') || text.includes('chamber') || text.includes('pressure') || text.includes('真空') || text.includes('腔體');
      if (selectedCategory === 'rf') return text.includes('rf') || text.includes('plasma') || text.includes('match') || text.includes('射頻') || text.includes('電漿');
      if (selectedCategory === 'mfc') return text.includes('mfc') || text.includes('gas') || text.includes('flow') || text.includes('valve') || text.includes('流量') || text.includes('閥門');
      if (selectedCategory === 'alarm') return text.includes('alarm') || text.includes('error') || text.includes('hold') || text.includes('report') || text.includes('警報') || text.includes('交接');
      return true;
    });
  }, [allPlaylistItems, selectedCategory, bookmarkedLessons, srsMap, micro3BatchIndex, activeCommute, effectiveDailyMissionIds, dailyPack, lessons, currentDailyLessonId, rotationState]);

  const playlistRef = useRef<PlaylistItem[]>(playlist);
  playlistRef.current = playlist;

  // 跨日或使用者點擊「🔄 立即換一批今日新句」時，自動切回「📅 今日隨車精選」第 1 句（當日內仍保留使用者手動切換的分類）
  const dailyPackSignature = dailyPack ? getDailyPackSignature(dailyPack) : '';
  useEffect(() => {
    if (!dailyPack) return;
    if (hasViewSyncedForDailyPack(FSE_DAILY_DRIVE_SYNCED_KEY, dailyPack)) return;
    markViewSyncedForDailyPack(FSE_DAILY_DRIVE_SYNCED_KEY, dailyPack);
    const wasPlaying = isPlayingRef.current;
    activeCommuteRef.current = null;
    setActiveCommute(null);
    setCommuteBatchIndex(0);
    setMicro3BatchIndex(0);
    setSelectedCategory('today_pack');
    currentIndexRef.current = 0;
    setCurrentIndex(0);
    if (wasPlaying) {
      stopPlaybackRef.current();
    }
  }, [dailyPackSignature, dailyPack]);

  // 通勤課表倒數計時器與多階段自動無縫切換（絕不在句子講到一半硬切音訊）
  useEffect(() => {
    if (!activeCommute || !isPlaying) return;
    const timer = setInterval(() => {
      const current = activeCommuteRef.current;
      if (!current || !isPlayingRef.current) return;
      const plan = COMMUTE_PLANS[current.planId];
      const nextRemaining = Math.max(0, current.remainingSeconds - 1);

      if (nextRemaining <= 0) {
        // 到點：安全中止現行播放迴圈，清空佇列，播放語音道別並自動停止
        const farewellId = ++commuteFarewellSessionRef.current;
        activeCommuteRef.current = null;
        setActiveCommute(null);
        pendingStageAnnouncementRef.current = null;
        stopPlaybackRef.current();
        setCurrentStepPrompt(`🎉 ${plan.label}課表完成！行車平安`);
        playSuccessChime();
        const isFarewellCancelled = () =>
          commuteFarewellSessionRef.current !== farewellId || isPlayingRef.current;
        void speakAsync(plan.farewellZh, 'zh-TW', 1.0, isFarewellCancelled, 240);
        return;
      }

      const elapsed = current.totalSeconds - nextRemaining;
      let nextStageIdx = 0;
      for (let i = plan.stages.length - 1; i >= 0; i--) {
        if (elapsed >= plan.stages[i].startSec) {
          nextStageIdx = i;
          break;
        }
      }

      if (nextStageIdx !== current.stageIndex) {
        const nextStage = plan.stages[nextStageIdx];
        playbackModeRef.current = nextStage.mode;
        setPlaybackMode(nextStage.mode);
        singleRepeatCountRef.current = nextStage.singleRepeatCount;
        setSingleRepeatCount(nextStage.singleRepeatCount);
        repeatModeRef.current = nextStage.repeatMode;
        setRepeatMode(nextStage.repeatMode);
        includeChineseCueRef.current = nextStage.includeChineseCue;
        setIncludeChineseCue(nextStage.includeChineseCue);
        pendingStageAnnouncementRef.current = nextStage.announceZh;

        const updated: ActiveCommuteState = {
          ...current,
          remainingSeconds: nextRemaining,
          stageIndex: nextStageIdx,
          stageName: nextStage.stageName,
        };
        activeCommuteRef.current = updated;
        setActiveCommute(updated);
      } else {
        const updated: ActiveCommuteState = {
          ...current,
          remainingSeconds: nextRemaining,
        };
        activeCommuteRef.current = updated;
        setActiveCommute(updated);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [Boolean(activeCommute), isPlaying]);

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

  // Default sync with Daily Drill's active lesson on first mount when no saved drive index overrides it
  useEffect(() => {
    if (didInitialDailySyncRef.current) return;
    if (!currentDailyLessonId || allPlaylistItems.length === 0) return;
    didInitialDailySyncRef.current = true;
    if (typeof initialPrefs.currentIndex === 'number') return;
    const matchIdx = allPlaylistItems.findIndex((item) => item.lessonId === currentDailyLessonId);
    if (matchIdx >= 0) {
      setSelectedCategory('all');
      currentIndexRef.current = matchIdx;
      setCurrentIndex(matchIdx);
    }
  }, [currentDailyLessonId, allPlaylistItems, initialPrefs.currentIndex]);

  // Close settings modal on Escape
  useEffect(() => {
    if (!showDriveConfig) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowDriveConfig(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDriveConfig]);

  // 背景自動與每日特訓進度同步（僅於未播放且在今日精選/全部清單時靜默對齊）
  useEffect(() => {
    if (!currentDailyLessonId || allPlaylistItems.length === 0) return;
    if (isPlayingRef.current || isMiniStoryPlayingRef.current || isKbPlayingRef.current) return;
    const matchIdx = playlist.findIndex((item) => item.lessonId === currentDailyLessonId);
    if (matchIdx >= 0 && matchIdx !== currentIndexRef.current) {
      currentIndexRef.current = matchIdx;
      setCurrentIndex(matchIdx);
    }
  }, [currentDailyLessonId, allPlaylistItems.length, playlist]);

  const safeCurrentIndexRef = useRef<number>(safeCurrentIndex);
  safeCurrentIndexRef.current = safeCurrentIndex;

  const currentItem = playlist[safeCurrentIndex];
  const currentStoryScript = useMemo(() => {
    if (!currentItem) return null;
    return buildDriveStoryScript(currentItem, safeCurrentIndex, playlist.length);
  }, [currentItem, safeCurrentIndex, playlist.length]);

  const currentBackchainSteps = useMemo(() => {
    const sentence = currentStoryScript?.elementary.simpleEnglish || currentItem?.english || '';
    return sentence ? buildBackchainingSteps(sentence) : [];
  }, [currentStoryScript, currentItem]);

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

  // Screen WakeLock handling (+ automatic re-acquire on visibility return across all 6 channels)
  const anyDriveAudioPlaying = isPlaying || isMiniStoryPlaying || isKbPlaying;
  useEffect(() => {
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && (navigator as any).wakeLock && !wakeLockRef.current) {
          const sentinel = await (navigator as any).wakeLock.request('screen');
          wakeLockRef.current = sentinel;
          sentinel?.addEventListener?.('release', () => {
            if (wakeLockRef.current === sentinel) {
              wakeLockRef.current = null;
            }
          });
        }
      } catch {
        // Gracefully ignore unsupported browsers or background restriction
      }
    };

    const handleVisibilityWakeLock = () => {
      if (
        document.visibilityState === 'visible' &&
        (isPlayingRef.current || isMiniStoryPlayingRef.current || isKbPlayingRef.current)
      ) {
        requestWakeLock();
      }
    };

    if (anyDriveAudioPlaying) {
      requestWakeLock();
      document.addEventListener('visibilitychange', handleVisibilityWakeLock);
    } else if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityWakeLock);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [anyDriveAudioPlaying]);

  // Sleep timer countdown (applies cleanly to all 6 channels)
  useEffect(() => {
    if (remainingSleepSeconds === null || remainingSleepSeconds <= 0 || !anyDriveAudioPlaying) return;
    const interval = setInterval(() => {
      setRemainingSleepSeconds((prev) => {
        if (prev === null || prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [remainingSleepSeconds !== null && remainingSleepSeconds > 0, anyDriveAudioPlaying]);

  // Trigger stop cleanly when sleep timer hits 0 (no side effects inside state updater)
  useEffect(() => {
    if (remainingSleepSeconds === 0 && anyDriveAudioPlaying) {
      stopPlaybackRef.current();
      stopKnowledgeChannelPlaybackRef.current();
      miniStorySessionRef.current += 1;
      isMiniStoryPlayingRef.current = false;
      setIsMiniStoryPlaying(false);
      setMiniStoryCountdown(null);
      setLiveNowPlaying(null);
      setSleepTimerMinutes(null);
      setRemainingSleepSeconds(null);
      setCommuteTimerOption('off');
      stopAfterRoundRef.current = false;
      playSuccessChime();
      setBookmarkToast('通勤定時時間已到，已溫和自動停播');
    }
  }, [remainingSleepSeconds, anyDriveAudioPlaying]);

  // 連續駕車播放滿 15 分鐘（900 秒）溫和中文語音防疲勞提醒
  useEffect(() => {
    if (!anyDriveAudioPlaying) {
      if (continuousDriveSecondsRef.current > 0 && lastDrivePauseAtRef.current === null) {
        lastDrivePauseAtRef.current = Date.now();
      }
      return;
    }

    // 若已暫停休息超過 5 分鐘，重新計算連續專注時長
    if (lastDrivePauseAtRef.current !== null) {
      if (Date.now() - lastDrivePauseAtRef.current >= 5 * 60 * 1000) {
        continuousDriveSecondsRef.current = 0;
        restReminderBlocksTriggeredRef.current = 0;
      }
      lastDrivePauseAtRef.current = null;
    }

    const timer = window.setInterval(() => {
      continuousDriveSecondsRef.current += 1;
      const completed15MinBlocks = Math.floor(continuousDriveSecondsRef.current / 900);
      if (completed15MinBlocks > restReminderBlocksTriggeredRef.current) {
        restReminderBlocksTriggeredRef.current = completed15MinBlocks;
        setBookmarkToast('已經專心聽滿 15 分鐘囉，今天的累積非常足夠了，記得適度休息一下！');
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setBookmarkToast(null), 6000);
        // 在目前播音自然間隙或溫和播報中文防疲勞提醒（不中斷使用者安全駕車）
        window.setTimeout(() => {
          speechEngine.speak(DRIVE_15_MIN_REST_VOICE_ZH, {
            lang: 'zh-TW',
            rate: 0.9,
          });
        }, 400);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [anyDriveAudioPlaying]);

  // Cleanup on unmount (strictly stop ALL 6 channels + Lo-Fi + car audio boost)
  useEffect(() => {
    return () => {
      sessionCounterRef.current++;
      driveThreeSpeedSessionRef.current++;
      miniStorySessionRef.current++;
      kbSessionRef.current++;
      isPlayingRef.current = false;
      isMiniStoryPlayingRef.current = false;
      isKbPlayingRef.current = false;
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
      stopLoFiRadioBed();
      stopAudioKeepAlive();
      setDriveModeAudioActive(false);
      pauseCarMediaSession();
      clearCarMediaSessionHandlers();
    };
  }, []);

  /**
   * 播放單句內容的音訊完整流程（整合 7 大免看螢幕聽學腳本 + US/UK 雙口音 + Web Audio 叮/咚節拍器 + 統一跟讀秒數）
   */
  const playItemSequence = async (
    item: PlaylistItem,
    sessionId: number,
    activeEnLang: 'en-US' | 'en-GB' = 'en-US'
  ): Promise<boolean> => {
    const isCancelled = () => sessionCounterRef.current !== sessionId || !isPlayingRef.current;

    if (!item || isCancelled()) return false;

    const activeSpeed = speedMultiplierRef.current;
    const isWeakReinforced = isWeakSlowReinforced(item.lessonId);
    const isGentleFocusItem = isWeakReinforced || isHighPriorityLesson(item.lessonId, loadSrsMap());
    const slowSpeed = isWeakReinforced
      ? Math.min(WEAK_SLOW_RATE, activeSpeed)
      : isGentleFocusItem
      ? Math.min(0.7, activeSpeed)
      : Math.max(0.62, Number((activeSpeed * 0.88).toFixed(2)));
    const normalSpeed = isWeakReinforced
      ? Math.min(WEAK_SLOW_RATE, activeSpeed)
      : isGentleFocusItem
      ? Math.min(activeSpeed, 0.75)
      : activeSpeed;
    const p = pauseDurationRef.current;
    const mode = playbackModeRef.current;
    const modeMeta = DRIVE_PLAYBACK_MODES.find((m) => m.id === mode) || DRIVE_PLAYBACK_MODES[0];
    const withChinese = mode === 'english_repeat' ? false : includeChineseCueRef.current;
    const pauseSec = shadowPauseSecRef.current;
    const accentTag = dualAccentEnabledRef.current
      ? activeEnLang === 'en-GB'
        ? '🇬🇧 UK'
        : '🇺🇸 US'
      : '';

    updateCarMediaSession(
      {
        title: `${cleanScenarioLabel(item.scenario)} · ${item.english}`,
        artist: `${item.chinese} · ${modeMeta.shortLabel}${accentTag ? ` · ${accentTag}` : ''}`,
        album: `FSE Studio 駕車隨身聽 (${currentIndexRef.current + 1}/${Math.max(1, playlistRef.current.length)})`
      },
      {
        onPlay: () => {
          if (!isPlayingRef.current) keyActionsRef.current.togglePlayPause();
        },
        onPause: () => {
          if (isPlayingRef.current) keyActionsRef.current.togglePlayPause();
        },
        onStop: () => {
          keyActionsRef.current.stopPlayback();
        },
        onNext: () => keyActionsRef.current.handleNextTrack(),
        onPrev: () => keyActionsRef.current.handlePrevTrack(),
        onSeekBackward: () => keyActionsRef.current.handleReplayCurrent(),
        onSeekForward: () => keyActionsRef.current.handleNextTrack(),
        playbackState: 'playing'
      }
    );

    const {
      english: rawCleanEnglish,
      chinese: rawCleanChinese,
      focusEnglish
    } = getCleanSpeechSegments(item);

    const hasDistinctFocus =
      Boolean(focusEnglish) &&
      focusEnglish.toLowerCase() !== rawCleanEnglish.toLowerCase();

    /**
     * 統一跟讀停頓倒數（附溫和叮/咚 Web Audio 節拍提示音）
     */
    const runGuidedPause = async (
      seconds: number,
      promptBuilder: (secLeft: number) => string,
      hideEnglish: boolean = false
    ): Promise<boolean> => {
      if (seconds <= 0) return !isCancelled();
      if (isCancelled()) return false;
      setEchoTotalSeconds(seconds);
      setIsRecallEnglishHidden(hideEnglish);
      isEchoWaitingRef.current = true;
      if (audioCueBeepsEnabledRef.current) {
        playDriveSpeakStartCue();
      }
      try {
        for (let sec = seconds; sec >= 1; sec--) {
          if (isCancelled()) return false;
          setIsEchoCountdown(sec);
          lastActiveTimestampRef.current = Date.now();
          setCurrentStepPrompt(promptBuilder(sec));
          await sleepWithCancel(1000, isCancelled);
        }
      } finally {
        isEchoWaitingRef.current = false;
        setIsEchoCountdown(null);
      }
      if (isCancelled()) return false;
      if (audioCueBeepsEnabledRef.current) {
        playDriveStepEndCue();
      }
      return true;
    };

    const syncDailyNowPlaying = (
      phase: DriveNowPlayingState['phase'],
      spokenText: string,
      opts?: {
        displayEn?: string;
        displayZh?: string;
        narrationZh?: string;
        hideEnglish?: boolean;
        badge?: string;
      }
    ) => {
      const targetEn = opts?.displayEn ?? rawCleanEnglish;
      const targetZh = opts?.displayZh ?? item.chinese;
      syncNowPlaying({
        channel: 'daily',
        badge: opts?.badge || `${modeMeta.shortLabel} · ${cleanScenarioLabel(item.scenario)}`,
        spokenText,
        displayEn: targetEn,
        displayZh: targetZh,
        displayKk: targetEn ? getSentenceKKPhonetic(targetEn) : '',
        displayPhonetic: targetEn
          ? getMandarinPhoneticFromSentence(targetEn, item.taiwanPhonetic)
          : '',
        narrationZh: opts?.narrationZh,
        phase,
        hideEnglish: opts?.hideEnglish ?? false,
      });
    };

    try {
      setActiveBlockIndex(null);
      setActiveBackchainIdx(null);
      setIsRecallEnglishHidden(false);

      // 回音法（Echo Method）：教練依使用者目前語速清晰唸 → 純安靜留白 1.5s 腦中回音 → 柔和提示音「叮」→ 留白 3s 讓使用者跟讀
      if (echoMethodEnabledRef.current) {
        const activeEchoSpeed = speedMultiplierRef.current || 0.75;
        const echoSpeedLabel = `${activeEchoSpeed.toFixed(2)}x`;
        setCurrentStepIndex(1);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('en', rawCleanEnglish, {
          displayEn: rawCleanEnglish,
          displayZh: item.chinese,
          narrationZh: `回音法 1/3 · 教練清晰唸 (${echoSpeedLabel})，先用耳朵記住聲音`,
          hideEnglish: false,
        });
        setCurrentStepPrompt(`回音法 1/3 · 教練清晰唸 (${echoSpeedLabel})`);
        await speakAsync(rawCleanEnglish, activeEnLang, activeEchoSpeed, isCancelled, 120);
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        syncDailyNowPlaying('echo', rawCleanEnglish, {
          displayEn: rawCleanEnglish,
          displayZh: item.chinese,
          narrationZh: '回音法 2/3 · 純安靜 1.5 秒，在腦中回播剛剛的聲音...',
          hideEnglish: false,
        });
        setCurrentStepPrompt('回音法 2/3 · 純安靜留白 1.5 秒（腦中回音）...');
        await sleepWithCancel(1500, isCancelled);
        if (isCancelled()) return false;

        setCurrentStepIndex(3);
        syncDailyNowPlaying('echo', rawCleanEnglish, {
          displayEn: rawCleanEnglish,
          displayZh: item.chinese,
          narrationZh: '回音法 3/3 · 聽到「叮」聲，留白 3 秒大聲跟讀！',
          hideEnglish: false,
        });
        playSoftFollowDing();
        const ok = await runGuidedPause(
          3,
          (sec) => `回音法 3/3 · 叮！換你開口跟讀（${sec}s）`,
          false
        );
        setActiveHighlightZone(null);
        if (!ok) return false;
        recordSentenceHeard(10);
        return true;
      }

      // 三段式聽力節奏（開啟時：盲聽英文 1 次 → 英中對照 1 次 → 柔和叮聲＋留白 3 秒跟讀）
      if (threeStepRhythmEnabledRef.current) {
        setCurrentStepIndex(1);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('en', rawCleanEnglish, {
          displayEn: rawCleanEnglish,
          displayZh: item.chinese,
          narrationZh: '第 1 段：純英文盲聽（先抓關鍵字與語調）',
          hideEnglish: true,
        });
        setCurrentStepPrompt(`三段節奏 1/3 · 純英文盲聽：先聽懂關鍵詞`);
        await speakAsync(rawCleanEnglish, activeEnLang, activeSpeed, isCancelled, 420);
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        syncDailyNowPlaying('zh', item.chinese, {
          displayEn: rawCleanEnglish,
          displayZh: item.chinese,
          narrationZh: '第 2 段：英中對照聽清楚意思',
          hideEnglish: false,
        });
        setCurrentStepPrompt(`三段節奏 2/3 · 英中對照：${item.chinese}`);
        await speakAsync(rawCleanEnglish, activeEnLang, activeSpeed, isCancelled, 380);
        if (isCancelled()) return false;
        if (withChinese && item.chinese) {
          await speakAsync(item.chinese, 'zh-TW', 0.9, isCancelled, 380);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(3);
        syncDailyNowPlaying('echo', rawCleanEnglish, {
          displayEn: rawCleanEnglish,
          displayZh: item.chinese,
          narrationZh: '第 3 段：聽見叮聲後，留白 3 秒開口跟讀',
          hideEnglish: false,
        });
        if (audioCueBeepsEnabledRef.current) {
          playSoftFollowDing();
        }
        const ok = await runGuidedPause(
          3,
          (sec) => `三段節奏 3/3 · 換你開口跟讀（${sec}s）：${rawCleanEnglish}`,
          false
        );
        setActiveHighlightZone(null);
        if (!ok) return false;
        recordSentenceHeard(12);
        return true;
      }

      // 模式 0 (預設): 情境拆解故事聽 / 進階實戰故事聽
      if (mode === 'story_mode') {
        const story = buildDriveStoryScript(item, currentIndexRef.current, Math.max(1, playlistRef.current.length));
        const useElementary = elementarySimpleModeRef.current;

        if (useElementary) {
          const elem = story.elementary;
          const elemSlowRate = Math.max(0.62, Number((activeSpeed * 0.9).toFixed(2)));

          // Step 1: 溫暖自然男聲情境導入（0.90x 舒緩清晰）
          setCurrentStepIndex(1);
          setActiveBlockIndex(null);
          setActiveHighlightZone(null);
          if (withChinese && elem.buddyIntroZh) {
            syncDailyNowPlaying('narration', elem.buddyIntroZh, {
              displayEn: elem.simpleEnglish,
              displayZh: elem.simpleChinese,
              narrationZh: elem.buddyIntroZh,
            });
            setCurrentStepPrompt(`情境導入：${elem.simpleChinese}`);
            await speakAsync(elem.buddyIntroZh, 'zh-TW', 0.9, isCancelled, 400);
            if (isCancelled()) return false;
          }

          // Step 2: 慢速聽清完整道地英文原句（與中文間保留 400ms 自然換氣停頓）
          setCurrentStepIndex(2);
          setActiveHighlightZone('main');
          syncDailyNowPlaying('en', elem.simpleEnglish, {
            displayEn: elem.simpleEnglish,
            displayZh: elem.simpleChinese,
          });
          setCurrentStepPrompt(`慢速完整句${accentTag ? ` (${accentTag})` : ''}：${elem.simpleEnglish}`);
          await speakAsync(elem.simpleEnglish, activeEnLang, elemSlowRate, isCancelled, 400);
          setActiveHighlightZone(null);
          if (isCancelled()) return false;

          // Step 3: 逐塊聲畫同步拆解
          setCurrentStepIndex(3);
          for (let bIdx = 0; bIdx < elem.blocks.length; bIdx++) {
            if (isCancelled()) return false;
            const block = elem.blocks[bIdx];
            setActiveBlockIndex(bIdx);
            syncDailyNowPlaying('en', block.en, {
              displayEn: elem.simpleEnglish,
              displayZh: elem.simpleChinese,
              narrationZh: `${block.stepLabel}：${block.en} ＝ ${block.zh}`,
            });
            setCurrentStepPrompt(`${block.stepLabel}：${block.en} ＝ ${block.zh}（${block.taiwanSound}）`);
            await speakAsync(block.en, activeEnLang, elemSlowRate, isCancelled, 300);
            if (isCancelled()) return false;
          }
          setActiveBlockIndex(null);
          if (withChinese && elem.batchedBreakdownZh) {
            syncDailyNowPlaying('zh', elem.batchedBreakdownZh, {
              displayEn: elem.simpleEnglish,
              displayZh: elem.simpleChinese,
              narrationZh: elem.batchedBreakdownZh,
            });
            setCurrentStepPrompt(`語塊串聯：${elem.blocks.map((b) => `${b.en}（${b.zh}）`).join(' + ')}`);
            await speakAsync(elem.batchedBreakdownZh, 'zh-TW', 1.0, isCancelled, 400);
            if (isCancelled()) return false;
          }

          // Step 4: 加一個 Please 變禮貌實戰句
          setCurrentStepIndex(4);
          setActiveHighlightZone('upgrade');
          if (withChinese && elem.easyUpgradeZh) {
            syncDailyNowPlaying('zh', elem.easyUpgradeZh, {
              displayEn: elem.easyUpgradeEn,
              displayZh: elem.easyUpgradeTranslationZh,
              narrationZh: elem.easyUpgradeZh,
            });
            setCurrentStepPrompt(`禮貌升級：${elem.easyUpgradeEn}`);
            await speakAsync(elem.easyUpgradeZh, 'zh-TW', 1.0, isCancelled, 400);
            if (isCancelled()) return false;
          }
          syncDailyNowPlaying('en', elem.easyUpgradeEn, {
            displayEn: elem.easyUpgradeEn,
            displayZh: elem.easyUpgradeTranslationZh,
          });
          setCurrentStepPrompt(`禮貌實戰：${elem.easyUpgradeEn}`);
          await speakAsync(elem.easyUpgradeEn, activeEnLang, elemSlowRate, isCancelled, 400);
          setActiveHighlightZone(null);
          if (isCancelled()) return false;

          // Step 5: 依統一跟讀停頓秒數開口跟讀 + 母語自然原速定型
          setCurrentStepIndex(5);
          setActiveHighlightZone('main');
          syncDailyNowPlaying('echo', elem.simpleEnglish, {
            displayEn: elem.simpleEnglish,
            displayZh: elem.simpleChinese,
          });
          if (pauseSec > 0) {
            const ok = await runGuidedPause(
              pauseSec,
              (sec) => formatCuePrompt(`換你開口跟讀（${sec} 秒）：${elem.simpleEnglish}`),
              false
            );
            if (!ok) return false;
          } else {
            await sleepWithCancel(400, isCancelled);
            if (isCancelled()) return false;
          }

          syncDailyNowPlaying('en', elem.simpleEnglish, {
            displayEn: elem.simpleEnglish,
            displayZh: elem.simpleChinese,
          });
          setCurrentStepPrompt(`自然連音定型${accentTag ? ` (${accentTag})` : ''}：${elem.simpleEnglish}`);
          await speakAsync(elem.simpleEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(520, p));
          setActiveHighlightZone(null);
          if (isCancelled()) return false;
          recordSentenceHeard(18);
        } else {
          // 進階實戰模式
          setCurrentStepIndex(1);
          setActiveBlockIndex(null);
          setActiveHighlightZone(null);
          if (withChinese && story.openingNarration) {
            syncDailyNowPlaying('narration', story.openingNarration, {
              narrationZh: story.openingNarration,
            });
            setCurrentStepPrompt(`情境引入：${story.episodeTitle}`);
            await speakAsync(story.openingNarration, 'zh-TW', 1.0, isCancelled, 400);
            if (isCancelled()) return false;
          }
          setActiveHighlightZone('main');
          syncDailyNowPlaying('en', rawCleanEnglish);
          setCurrentStepPrompt(`核心實戰句${accentTag ? ` (${accentTag})` : ''}（自然慢速聽清連音）`);
          await speakAsync(rawCleanEnglish, activeEnLang, slowSpeed, isCancelled, 400);
          setActiveHighlightZone(null);
          if (isCancelled()) return false;

          setCurrentStepIndex(2);
          if (withChinese && story.breakdownSegments.length > 0) {
            setCurrentStepPrompt('關鍵字塊拆解 — 動作與元件一次記住');
            for (const seg of story.breakdownSegments) {
              if (isCancelled()) return false;
              const segLang = seg.lang === 'en-US' ? activeEnLang : seg.lang;
              const segRate = seg.lang === 'en-US' ? slowSpeed : 1.0;
              syncDailyNowPlaying(seg.lang === 'en-US' ? 'en' : 'zh', seg.text);
              await speakAsync(seg.text, segLang, segRate, isCancelled, Math.max(300, seg.bufferAfterMs));
              if (isCancelled()) return false;
            }
            await sleepWithCancel(260, isCancelled);
            if (isCancelled()) return false;
          } else if (hasDistinctFocus) {
            syncDailyNowPlaying('en', focusEnglish);
            setCurrentStepPrompt(`核心關鍵詞：${focusEnglish}`);
            await speakAsync(focusEnglish, activeEnLang, slowSpeed, isCancelled, 400);
            if (isCancelled()) return false;
          }

          setCurrentStepIndex(3);
          for (let vIdx = 0; vIdx < story.variations.length; vIdx++) {
            const variation = story.variations[vIdx];
            if (isCancelled()) return false;
            setActiveHighlightZone(vIdx === 0 ? 'variation-0' : 'variation-1');
            if (withChinese && variation.chineseCue) {
              syncDailyNowPlaying('zh', variation.chineseCue, {
                displayEn: variation.english,
                displayZh: variation.chineseTranslation || item.chinese,
                narrationZh: variation.chineseCue,
              });
              setCurrentStepPrompt(`一句多用 · ${variation.tag}`);
              await speakAsync(variation.chineseCue, 'zh-TW', 1.0, isCancelled, 400);
              if (isCancelled()) return false;
            }
            syncDailyNowPlaying('en', variation.english, {
              displayEn: variation.english,
              displayZh: variation.chineseTranslation || item.chinese,
            });
            setCurrentStepPrompt(`${variation.tag}：${variation.english}`);
            await speakAsync(variation.english, activeEnLang, normalSpeed, isCancelled, 400);
            if (isCancelled()) return false;
          }
          setActiveHighlightZone(null);

          setCurrentStepIndex(4);
          setActiveHighlightZone('dialogue');
          if (withChinese && story.colleagueDialogue.promptZh) {
            syncDailyNowPlaying('narration', story.colleagueDialogue.promptZh, {
              displayEn: story.colleagueDialogue.questionEn,
              displayZh: story.colleagueDialogue.questionZh,
              narrationZh: story.colleagueDialogue.promptZh,
            });
            setCurrentStepPrompt('現場實戰接話 — 準備聽同事提問');
            await speakAsync(story.colleagueDialogue.promptZh, 'zh-TW', 1.0, isCancelled, 400);
            if (isCancelled()) return false;
          }
          syncDailyNowPlaying('en', story.colleagueDialogue.questionEn, {
            displayEn: story.colleagueDialogue.questionEn,
            displayZh: story.colleagueDialogue.questionZh,
          });
          setCurrentStepPrompt(`同事問：${story.colleagueDialogue.questionEn}`);
          await speakAsync(story.colleagueDialogue.questionEn, activeEnLang, normalSpeed, isCancelled, 350);
          if (isCancelled()) return false;

          syncDailyNowPlaying('echo', rawCleanEnglish);
          if (pauseSec > 0) {
            const ok = await runGuidedPause(
              pauseSec,
              (sec) => formatCuePrompt(`換你開口回答（${sec} 秒後播標準回覆）`),
              false
            );
            if (!ok) return false;
          } else {
            await sleepWithCancel(500, isCancelled);
            if (isCancelled()) return false;
          }

          setActiveHighlightZone('main');
          syncDailyNowPlaying('en', rawCleanEnglish);
          setCurrentStepPrompt(`標準實戰回覆：${rawCleanEnglish}`);
          await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, 400);
          if (isCancelled()) return false;

          setCurrentStepIndex(5);
          if (withChinese && story.closingCue) {
            syncDailyNowPlaying('zh', story.closingCue, { narrationZh: story.closingCue });
            setCurrentStepPrompt('原速定型收尾');
            await speakAsync(story.closingCue, 'zh-TW', 1.0, isCancelled, 400);
            if (isCancelled()) return false;
          }
          syncDailyNowPlaying('en', rawCleanEnglish);
          setCurrentStepPrompt(`母語自然原速定型${accentTag ? ` (${accentTag})` : ''}`);
          await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(520, p));
          setActiveHighlightZone(null);
          if (isCancelled()) return false;
        }
      }

      // 模式 1: Pimsleur 車用主動回想
      else if (mode === 'pimsleur_recall') {
        const recallSec = pauseSec > 0 ? pauseSec : 3;
        const reinforceSec = pauseSec > 0 ? Math.min(2, pauseSec) : 2;
        const zhCueText = rawCleanChinese || item.chinese;

        setCurrentStepIndex(1);
        setIsRecallEnglishHidden(true);
        syncDailyNowPlaying('quiz', zhCueText || item.chinese, { hideEnglish: true });
        setCurrentStepPrompt(`中文出題：「${item.chinese}」怎麼說？`);
        if (zhCueText) {
          await speakAsync(zhCueText, 'zh-TW', 1.0, isCancelled, 400);
          if (isCancelled()) return false;
        } else {
          await sleepWithCancel(400, isCancelled);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(2);
        const recallOk = await runGuidedPause(
          recallSec,
          (sec) => formatCuePrompt(`請直接用英文說出來（回想倒數 ${sec} 秒）`),
          true
        );
        if (!recallOk) return false;

        setCurrentStepIndex(3);
        setIsRecallEnglishHidden(false);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('answer', rawCleanEnglish, { hideEnglish: false });
        setCurrentStepPrompt(`標準解答${accentTag ? ` (${accentTag})` : ''}：${rawCleanEnglish}`);
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, 400);
        if (isCancelled()) return false;

        setCurrentStepIndex(4);
        syncDailyNowPlaying('echo', rawCleanEnglish, { hideEnglish: false });
        const repeatOk = await runGuidedPause(
          reinforceSec,
          (sec) => formatCuePrompt(`跟著大聲複誦一遍定型（${sec} 秒）`),
          false
        );
        if (!repeatOk) return false;

        syncDailyNowPlaying('en', rawCleanEnglish, { hideEnglish: false });
        setCurrentStepPrompt(`原速強化定型：${rawCleanEnglish}`);
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(480, p * 0.85));
        setActiveHighlightZone(null);
        if (isCancelled()) return false;
      }

      // 模式 1B: 多益問答闖關（超短英文提問 -> 2.5 秒開口搶答 -> 精簡自然正解＋中文解析 -> +15 職場英語力 XP）
      else if (mode === 'toeic_qa') {
        const qa =
          TOEIC_STARTER_QA_BANK[
            Math.abs(currentIndexRef.current) % TOEIC_STARTER_QA_BANK.length
          ];

        setCurrentStepIndex(1);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('quiz', qa.questionEn, {
          badge: `多益 Part 2 · ${qa.category} · ${qa.sceneTag}`,
          displayEn: qa.questionEn,
          displayZh: `${qa.questionZh}（聽完請開口回！）`,
          narrationZh: `關鍵問詞：${qa.category} · ${qa.sceneTag}`,
          hideEnglish: false,
        });
        setCurrentStepPrompt(`多益提問 (${qa.category})：${qa.questionEn}`);
        await speakAsync(qa.questionEn, activeEnLang, Math.max(0.75, normalSpeed * 0.95), isCancelled, 380);
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        const answerPauseOk = await runGuidedPause(
          3,
          (sec) => formatCuePrompt(`請在 2.5 秒內大聲說出你的回答（${sec}s）`),
          true
        );
        if (!answerPauseOk) return false;

        setCurrentStepIndex(3);
        syncDailyNowPlaying('answer', qa.answerEn, {
          badge: `多益正解 · ${qa.category} · +15 XP`,
          displayEn: qa.answerEn,
          displayZh: qa.answerZh,
          narrationZh: qa.tipZh,
          hideEnglish: false,
        });
        setCurrentStepPrompt(`自然正解：${qa.answerEn}（${qa.answerZh}）`);
        await speakAsync(qa.answerEn, activeEnLang, normalSpeed, isCancelled, 400);
        if (isCancelled()) return false;

        if (withChinese) {
          await speakAsync(`${qa.answerZh}。${qa.tipZh}`, 'zh-TW', 1.0, isCancelled, 420);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(4);
        const updatedXp = addCareerXp(15, `駕車多益問答：${qa.questionEn}`, { isToeic: true });
        setCareerXp(updatedXp);
        recordWeeklyToeicCompleted(dailyPack?.dateStr);
        syncDailyNowPlaying('en', qa.answerEn, {
          badge: `多益闖關完成 · 累積 ${updatedXp.xp} XP`,
          displayEn: qa.answerEn,
          displayZh: `${qa.answerZh} · ${qa.tipZh}`,
          narrationZh: `已累積 ${updatedXp.xp} 職場英語力 XP！`,
          hideEnglish: false,
        });
        await speakAsync(qa.answerEn, activeEnLang, normalSpeed, isCancelled, Math.max(480, p * 0.8));
        setActiveHighlightZone(null);
        if (isCancelled()) return false;
      }

      // 模式 2: 隨車倒推連讀
      else if (mode === 'backchain_drive') {
        const bcSteps = buildBackchainingSteps(rawCleanEnglish);

        setCurrentStepIndex(1);
        if (withChinese && rawCleanChinese) {
          syncDailyNowPlaying('zh', rawCleanChinese);
          setCurrentStepPrompt(`倒推目標句意：${item.chinese}`);
          await speakAsync(rawCleanChinese, 'zh-TW', 1.0, isCancelled, 400);
          if (isCancelled()) return false;
        } else {
          syncDailyNowPlaying('en', rawCleanEnglish);
          setCurrentStepPrompt(`倒推連讀預覽：${rawCleanEnglish}`);
          await speakAsync(rawCleanEnglish, activeEnLang, slowSpeed, isCancelled, 400);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(2);
        for (let bIdx = 0; bIdx < bcSteps.length; bIdx++) {
          if (isCancelled()) return false;
          const step = bcSteps[bIdx];
          setActiveBackchainIdx(bIdx);
          syncDailyNowPlaying('en', step.fullText, {
            displayEn: step.fullText,
            displayZh: item.chinese,
            narrationZh: `倒推第 ${bIdx + 1}/${bcSteps.length} 階`,
          });
          setCurrentStepPrompt(`倒推第 ${bIdx + 1}/${bcSteps.length} 階：${step.fullText}`);
          const stepRate = bIdx === bcSteps.length - 1 ? Math.min(normalSpeed, Math.max(slowSpeed, 0.88)) : slowSpeed;
          await speakAsync(step.fullText, activeEnLang, stepRate, isCancelled, 360);
          if (isCancelled()) return false;
        }
        setActiveBackchainIdx(null);

        setCurrentStepIndex(3);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('echo', rawCleanEnglish);
        if (pauseSec > 0) {
          const ok = await runGuidedPause(
            pauseSec,
            (sec) => formatCuePrompt(`順著尾音連貫唸完整句（${sec} 秒）`),
            false
          );
          if (!ok) return false;
        } else {
          await sleepWithCancel(450, isCancelled);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(4);
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt(`原速自然連讀定型${accentTag ? ` (${accentTag})` : ''}：${rawCleanEnglish}`);
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(520, p * 0.95));
        setActiveHighlightZone(null);
        if (isCancelled()) return false;
      }

      // 模式 3: 雙速聽力衝擊（配合慢速穩定體驗：0.90x 刺激 → 0.65x 超慢拆音 → 0.75x 舒適定型）
      else if (mode === 'dual_speed_shock') {
        const shockFollowSec = pauseSec > 0 ? pauseSec : 3;

        setCurrentStepIndex(1);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('en', rawCleanEnglish, { narrationZh: '0.90x 自然語速刺激' });
        setCurrentStepPrompt(`0.90x 自然語速刺激${accentTag ? ` (${accentTag})` : ''}：${rawCleanEnglish}`);
        await speakAsync(rawCleanEnglish, activeEnLang, 0.9, isCancelled, 160);
        if (isCancelled()) return false;
        await sleepWithCancel(800, isCancelled);
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        syncDailyNowPlaying('en', rawCleanEnglish, { narrationZh: '0.65x 超慢清晰拆音' });
        setCurrentStepPrompt(`0.65x 超慢清晰拆音：${rawCleanEnglish}`);
        await speakAsync(rawCleanEnglish, activeEnLang, 0.65, isCancelled, 420);
        if (isCancelled()) return false;

        setCurrentStepIndex(3);
        syncDailyNowPlaying('echo', rawCleanEnglish);
        const shockOk = await runGuidedPause(
          shockFollowSec,
          (sec) => formatCuePrompt(`趁腦中清晰節奏跟讀一遍（${sec} 秒）`),
          false
        );
        if (!shockOk) return false;

        setCurrentStepIndex(4);
        syncDailyNowPlaying('en', rawCleanEnglish, { narrationZh: '0.75x 舒適駕車定型' });
        setCurrentStepPrompt(`0.75x 舒適駕車定型${accentTag ? ` (${accentTag})` : ''}：${rawCleanEnglish}`);
        await speakAsync(rawCleanEnglish, activeEnLang, Math.min(0.9, Math.max(normalSpeed, 0.75)), isCancelled, Math.max(600, p * 0.9));
        setActiveHighlightZone(null);
        if (isCancelled()) return false;
      }

      // 模式 4: 開口回音跟讀特訓 (400ms 中英換氣停頓)
      else if (mode === 'follow_repeat') {
        setCurrentStepIndex(1);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt(`慢速示範${accentTag ? ` (${accentTag})` : ''}`);
        await speakAsync(rawCleanEnglish, activeEnLang, slowSpeed, isCancelled, 400);
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        if (withChinese && rawCleanChinese) {
          syncDailyNowPlaying('zh', rawCleanChinese);
          setCurrentStepPrompt(`重點句意：${item.chinese}`);
          await speakAsync(rawCleanChinese, 'zh-TW', 1.0, isCancelled, 400);
          if (isCancelled()) return false;
        } else {
          const focusTarget = hasDistinctFocus ? focusEnglish : rawCleanEnglish;
          syncDailyNowPlaying('en', focusTarget);
          setCurrentStepPrompt('關鍵語塊整理');
          await speakAsync(focusTarget, activeEnLang, slowSpeed, isCancelled, 400);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(3);
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt('原速示範（先聽語調，準備腦中回音）');
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, 220);
        if (isCancelled()) return false;
        setCurrentStepPrompt('腦中回音重播一次母語聲音...');
        await sleepWithCancel(950, isCancelled);
        if (isCancelled()) return false;

        setCurrentStepIndex(4);
        syncDailyNowPlaying('echo', rawCleanEnglish);
        if (pauseSec > 0) {
          const ok = await runGuidedPause(
            pauseSec,
            (sec) => formatCuePrompt(`模仿剛剛的回音大聲唸出（${sec} 秒）`),
            false
          );
          if (!ok) return false;
        } else {
          await sleepWithCancel(500, isCancelled);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(5);
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt('原速確認對音');
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(450, p * 0.9));
        setActiveHighlightZone(null);
        if (isCancelled()) return false;
      }

      // 模式 5: 主動回想 × SVO 精準拆解
      else if (mode === 'svo_breakdown') {
        const story = buildDriveStoryScript(item, currentIndexRef.current, Math.max(1, playlistRef.current.length));
        const verifiedBlocks = story.elementary.blocks;

        setCurrentStepIndex(1);
        if (withChinese && rawCleanChinese) {
          syncDailyNowPlaying('zh', rawCleanChinese);
          setCurrentStepPrompt(`主動回想：怎麼用英文說「${item.chinese}」？`);
          await speakAsync(rawCleanChinese, 'zh-TW', 1.0, isCancelled, 400);
          if (isCancelled()) return false;
          const ok = await runGuidedPause(
            pauseSec > 0 ? pauseSec : 2,
            (sec) => formatCuePrompt(`大腦組裝 SVO 語塊（${sec} 秒）`),
            false
          );
          if (!ok) return false;
        } else {
          syncDailyNowPlaying('en', rawCleanEnglish);
          setCurrentStepPrompt('完整原句先入耳');
          await speakAsync(rawCleanEnglish, activeEnLang, slowSpeed, isCancelled, 400);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(2);
        for (let bIdx = 0; bIdx < verifiedBlocks.length; bIdx++) {
          if (isCancelled()) return false;
          if (bIdx === verifiedBlocks.length - 1 && verifiedBlocks.length >= 2) {
            setCurrentStepIndex(3);
          }
          const block = verifiedBlocks[bIdx];
          setActiveBlockIndex(bIdx);
          syncDailyNowPlaying('en', block.en, {
            narrationZh: `${block.stepLabel}：${block.en}${block.zh ? `（${block.zh}）` : ''}`,
          });
          setCurrentStepPrompt(`${block.stepLabel}：${block.en}${block.zh ? `（${block.zh}）` : ''}`);
          await speakAsync(block.en, activeEnLang, slowSpeed, isCancelled, 400);
          if (isCancelled()) return false;
          if (withChinese && block.zh) {
            syncDailyNowPlaying('zh', block.zh);
            await speakAsync(block.zh, 'zh-TW', 1.0, isCancelled, 400);
            if (isCancelled()) return false;
          }
        }
        setActiveBlockIndex(null);

        setCurrentStepIndex(4);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt(`原速校正定型：${rawCleanEnglish}`);
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(500, p));
        setActiveHighlightZone(null);
        if (isCancelled()) return false;
      }

      // 模式 6: 純英文沉浸磨耳朵
      else if (mode === 'english_repeat') {
        setCurrentStepIndex(1);
        setActiveHighlightZone('main');
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt(`慢速清晰抓音${accentTag ? ` (${accentTag})` : ''}（純英零中文）`);
        await speakAsync(rawCleanEnglish, activeEnLang, slowSpeed, isCancelled, 400);
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        syncDailyNowPlaying('echo', rawCleanEnglish);
        if (pauseSec > 0) {
          const ok = await runGuidedPause(
            pauseSec,
            (sec) => formatCuePrompt(`純英跟讀停頓（${sec} 秒）`),
            false
          );
          if (!ok) return false;
        } else {
          setCurrentStepPrompt('腦中回音重播節奏...');
          await sleepWithCancel(Math.max(850, Math.round(p * 0.8)), isCancelled);
          if (isCancelled()) return false;
        }

        setCurrentStepIndex(3);
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt(`原速流暢定型${accentTag ? ` (${accentTag})` : ''}`);
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(480, p));
        setActiveHighlightZone(null);
        if (isCancelled()) return false;
      }

      // 模式備援: bilingual（中英文之間固定 400ms 自然換氣停頓）
      else if (mode === 'bilingual') {
        setCurrentStepIndex(1);
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt('清晰英文首聽');
        await speakAsync(rawCleanEnglish, activeEnLang, slowSpeed, isCancelled, 400);
        if (isCancelled()) return false;

        setCurrentStepIndex(2);
        if (withChinese && rawCleanChinese) {
          syncDailyNowPlaying('zh', rawCleanChinese);
          setCurrentStepPrompt(`中文點撥：${item.chinese}`);
          await speakAsync(rawCleanChinese, 'zh-TW', 1.0, isCancelled, 400);
          if (isCancelled()) return false;
        } else if (pauseSec > 0) {
          const ok = await runGuidedPause(pauseSec, (sec) => formatCuePrompt(`跟讀停頓（${sec} 秒）`), false);
          if (!ok) return false;
        }

        setCurrentStepIndex(3);
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt('原速定型收尾');
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(450, p));
        if (isCancelled()) return false;
      } else {
        setCurrentStepIndex(1);
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt('慢速清晰英文');
        await speakAsync(rawCleanEnglish, activeEnLang, slowSpeed, isCancelled, 400);
        if (isCancelled()) return false;
        if (pauseSec > 0) {
          setCurrentStepIndex(2);
          syncDailyNowPlaying('echo', rawCleanEnglish);
          const ok = await runGuidedPause(pauseSec, (sec) => formatCuePrompt(`跟讀停頓（${sec} 秒）`), false);
          if (!ok) return false;
        }
        setCurrentStepIndex(3);
        syncDailyNowPlaying('en', rawCleanEnglish);
        setCurrentStepPrompt('母語原速強化定型');
        await speakAsync(rawCleanEnglish, activeEnLang, normalSpeed, isCancelled, Math.max(480, p));
        if (isCancelled()) return false;
      }

      return true;
    } catch (err) {
      console.error("[DriveModeTab] Sequence error:", err);
      return false;
    } finally {
      setActiveBlockIndex(null);
      setActiveBackchainIdx(null);
      setIsRecallEnglishHidden(false);
      setActiveHighlightZone(null);
    }
  };

  /**
   * 副駕教練純語音交錯抽考（每完成 3 句自動插入：中文出題 → 3 秒靜音搶答 → 播 2 遍標準英文解答）
   */
  const runCoPilotVoiceQuiz = async (batch: PlaylistItem[], sessionId: number): Promise<boolean> => {
    const isCancelled = () => sessionCounterRef.current !== sessionId || !isPlayingRef.current;
    if (batch.length === 0 || isCancelled()) return false;

    const quizItem = batch[Math.floor(Math.random() * batch.length)];
    const { english: quizEn, chinese: quizZh } = getCleanSpeechSegments(quizItem);
    const displayZh = quizItem.chinese || quizZh;
    const speakZhPrompt =
      batch.length >= 3
        ? `剛才學了三句，現在考考你！${quizZh || displayZh}，英文怎麼說？`
        : `現在進入副駕抽考！${quizZh || displayZh}，英文怎麼說？`;

    try {
      setCoPilotQuizState({
        active: true,
        promptZh: displayZh,
        answerEn: quizEn,
        revealed: false,
      });
      setIsRecallEnglishHidden(true);
      syncNowPlaying({
        channel: 'daily',
        badge: '副駕語音抽考',
        spokenText: speakZhPrompt,
        displayEn: quizEn,
        displayZh,
        narrationZh: '聽完中文直接說出英文',
        phase: 'quiz',
        hideEnglish: true,
      });
      setCurrentStepPrompt(`副駕抽考：「${displayZh}」英文怎麼說？`);

      await speakAsync(speakZhPrompt, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
      if (isCancelled()) return false;

      // 3 秒靜音倒數讓駕駛開口作答
      setEchoTotalSeconds(3);
      isEchoWaitingRef.current = true;
      if (audioCueBeepsEnabledRef.current) {
        playDriveSpeakStartCue();
      }
      try {
        for (let sec = 3; sec >= 1; sec--) {
          if (isCancelled()) return false;
          setIsEchoCountdown(sec);
          lastActiveTimestampRef.current = Date.now();
          setCurrentStepPrompt(formatCuePrompt(`副駕抽考開口答（倒數 ${sec} 秒）：${displayZh}`));
          await sleepWithCancel(1000, isCancelled);
        }
      } finally {
        isEchoWaitingRef.current = false;
        setIsEchoCountdown(null);
      }
      if (isCancelled()) return false;

      if (audioCueBeepsEnabledRef.current) {
        playDriveStepEndCue();
      }

      // 揭曉答案並連續播放標準英文 2 次
      setIsRecallEnglishHidden(false);
      setCoPilotQuizState({
        active: true,
        promptZh: displayZh,
        answerEn: quizEn,
        revealed: true,
      });
      syncNowPlaying({
        channel: 'daily',
        badge: '副駕抽考 · 正解揭曉',
        spokenText: quizEn,
        displayEn: quizEn,
        displayZh,
        displayKk: getSentenceKKPhonetic(quizEn),
        displayPhonetic: getMandarinPhoneticFromSentence(quizEn, quizItem.taiwanPhonetic),
        phase: 'answer',
        hideEnglish: false,
      });

      const rate = speedMultiplierRef.current;
      const secondLang: 'en-US' | 'en-GB' = dualAccentEnabledRef.current ? 'en-GB' : 'en-US';

      setCurrentAccent('en-US');
      setCurrentStepPrompt(`抽考解答 (1/2)：${quizEn}`);
      await speakAsync(quizEn, 'en-US', rate, isCancelled, 400, RADIO_VOICE_PITCH.protagonist);
      if (isCancelled()) return false;

      setCurrentAccent(secondLang);
      setCurrentStepPrompt(`抽考解答 (2/2${secondLang === 'en-GB' ? ' · UK' : ''})：${quizEn}`);
      await speakAsync(quizEn, secondLang, rate, isCancelled, 520, RADIO_VOICE_PITCH.partner);
      if (isCancelled()) return false;

      return true;
    } finally {
      setIsRecallEnglishHidden(false);
      setCoPilotQuizState(null);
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

    // 確保其他頻道（知識庫 4 頻道、故事館、離線迷你播放器與殘留課表道別語音）完全停止，杜絕雙音軌重疊
    stopKnowledgeChannelPlaybackRef.current();
    miniStorySessionRef.current += 1;
    isMiniStoryPlayingRef.current = false;
    setIsMiniStoryPlaying(false);
    setMiniStoryCountdown(null);
    commuteFarewellSessionRef.current++;
    globalOfflineSpeechPlaylist.setSuppressed(true);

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
    setCurrentLoopNum(1);
    setCoPilotQuizState(null);
    setEngineHealthError(null);

    const runLoop = async () => {
      try {
        let idx = Math.min(Math.max(0, startIndex), Math.max(0, playlistRef.current.length - 1));
        let consecutiveLoopFailures = 0;
        let trackTurnCounter = 0;

        while (isPlayingRef.current && sessionCounterRef.current === newSessionId) {
          const currentList = playlistRef.current;
          if (currentList.length === 0) {
            stopPlayback();
            break;
          }

          if (idx >= currentList.length) {
            idx = 0;
          }

          // 若通勤課表切換了階段，在兩句之間平滑語音播報（絕不打斷上一句）
          if (pendingStageAnnouncementRef.current) {
            const announce = pendingStageAnnouncementRef.current;
            pendingStageAnnouncementRef.current = null;
            setCurrentStepPrompt(`🚗 ${announce}`);
            await speakAsync(
              announce,
              'zh-TW',
              1.0,
              () => !isPlayingRef.current || sessionCounterRef.current !== newSessionId,
              260
            );
            if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) break;
          }

          currentIndexRef.current = idx;
          setCurrentIndex(idx);
          const item = currentList[idx];
          let itemCompleted = false;

          if (item) {
            const loopsForThisItem = singleRepeatCountRef.current + getWeakExtraRepeatCount(item.lessonId);
            for (let loop = 0; loop < loopsForThisItem; loop++) {
              if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) return;
              setCurrentLoopNum(loop + 1);
              // 🌍 雙口音混播：開啟時第 1 遍美音 (en-US)、第 2 遍自動切英音 (en-GB)；若單遍連播則逐句輪流切換 US/UK
              const passLang: 'en-US' | 'en-GB' = dualAccentEnabledRef.current
                ? (loopsForThisItem > 1 ? loop : trackTurnCounter) % 2 === 1
                  ? 'en-GB'
                  : 'en-US'
                : 'en-US';
              setCurrentAccent(passLang);

              const success = await playItemSequence(item, newSessionId, passLang);
              if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) return;
              if (!success) {
                consecutiveLoopFailures += 1;
                if (consecutiveLoopFailures <= 3) {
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
              itemCompleted = true;
              if (loop < loopsForThisItem - 1) {
                await sleepWithCancel(320, () => !isPlayingRef.current || sessionCounterRef.current !== newSessionId);
              }
            }
          }

          if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) break;
          trackTurnCounter++;

          // 副駕教練抽考 ＋ 5 句回憶突襲（每播完 5 句隨機回頭抽考 1 句：還記得這句的意思嗎？-> 英文 -> 倒數 3 秒 -> 中文揭曉）
          if (item && itemCompleted) {
            recentQuizBatchRef.current.push(item);
            recentFiveRecallBatchRef.current.push(item);
            const activePlanState = activeCommuteRef.current;
            const activeStageDef = activePlanState
              ? COMMUTE_PLANS[activePlanState.planId].stages[activePlanState.stageIndex]
              : null;
            const quizThreshold = activeStageDef?.quizEvery ?? 3;
            const shouldTriggerQuiz =
              (coPilotQuizEnabledRef.current || Boolean(activeStageDef?.quizEvery)) &&
              recentQuizBatchRef.current.length >= quizThreshold;

            if (shouldTriggerQuiz) {
              const quizSnapshot = [...recentQuizBatchRef.current];
              recentQuizBatchRef.current = [];
              recentFiveRecallBatchRef.current = [];
              await runCoPilotVoiceQuiz(quizSnapshot, newSessionId);
              if (!isPlayingRef.current || sessionCounterRef.current !== newSessionId) break;
            } else if (recentFiveRecallBatchRef.current.length >= 5) {
              const recallPool = [...recentFiveRecallBatchRef.current];
              recentFiveRecallBatchRef.current = [];
              const picked = recallPool[Math.floor(Math.random() * recallPool.length)];
              if (picked) {
                const isCancelledRecall = () =>
                  !isPlayingRef.current || sessionCounterRef.current !== newSessionId;
                const zhRate = speechEngine.getChineseNarrationRate(speedMultiplierRef.current);
                setCurrentStepPrompt('5 句回憶突襲：還記得這句的意思嗎？');
                syncNowPlaying({
                  channel: 'daily',
                  badge: '5 句回憶突襲',
                  spokenText: picked.english,
                  displayEn: picked.english,
                  displayZh: '心裡先回想中文意思（3 秒後揭曉）',
                  phase: 'quiz',
                });
                await speakAsync('還記得這句的意思嗎？', 'zh-TW', zhRate, isCancelledRecall, 280);
                if (isCancelledRecall()) break;
                await speakAsync(picked.english, 'en-US', speedMultiplierRef.current, isCancelledRecall, 320);
                if (isCancelledRecall()) break;
                for (let sec = 3; sec >= 1; sec -= 1) {
                  setIsEchoCountdown(sec);
                  await sleepWithCancel(1000, isCancelledRecall);
                  if (isCancelledRecall()) break;
                }
                setIsEchoCountdown(null);
                if (isCancelledRecall()) break;
                syncNowPlaying({
                  channel: 'daily',
                  badge: '5 句回憶揭曉',
                  spokenText: picked.chinese,
                  displayEn: picked.english,
                  displayZh: picked.chinese,
                  phase: 'answer',
                });
                setCurrentStepPrompt(`回憶揭曉：${picked.chinese}`);
                await speakAsync(picked.chinese, 'zh-TW', zhRate, isCancelledRecall, 350);
                if (isCancelledRecall()) break;
              }
            }
          }

          if (!isAutoAdvanceRef.current) {
            stopPlayback();
            break;
          } else if (stopAfterRoundRef.current && idx >= currentList.length - 1) {
            stopAfterRoundRef.current = false;
            setCommuteTimerOption('off');
            playSuccessChime();
            stopPlayback();
            setBookmarkToast('本輪今日精選已播畢，通勤定時自動停播');
            break;
          } else {
            if (audioCueBeepsEnabledRef.current) {
              playDriveStepEndCue();
            }
            await sleepWithCancel(340, () => !isPlayingRef.current || sessionCounterRef.current !== newSessionId);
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

  const stopDriveThreeSpeed = () => {
    driveThreeSpeedSessionRef.current++;
    setDriveThreeSpeedStage(0);
    setDriveThreeSpeedCountdown(null);
  };

  const stopPlayback = () => {
    sessionCounterRef.current++;
    stopDriveThreeSpeed();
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
    setCoPilotQuizState(null);
    setCurrentAccent('en-US');
    setActiveBlockIndex(null);
    setActiveBackchainIdx(null);
    setIsRecallEnglishHidden(false);
    setCurrentLoopNum(1);
    setCurrentStepIndex(0);
    setCurrentStepPrompt('已暫停播放');
    setLiveNowPlaying(null);
    stopAudioKeepAlive();
    pauseCarMediaSession();
  };

  /**
   * 🚗 一鍵啟動通勤課表（短程 10 分鐘 / 中程 20 分鐘）
   */
  const handleStartCommuteRoutine = (planId: CommutePlanId) => {
    playWaferSnapSound();
    if (allPlaylistItems.length === 0) return;

    const plan = COMMUTE_PLANS[planId];
    const nextBatch = commuteBatchIndex;
    const lockedItems = pickLockedMicroItems(
      allPlaylistItems,
      srsMap,
      plan.dueTarget,
      plan.newTarget,
      nextBatch,
      effectiveDailyMissionIds
    );
    if (lockedItems.length === 0) return;

    commuteFarewellSessionRef.current++;
    stopKnowledgeChannelPlaybackRef.current();
    miniStorySessionRef.current += 1;
    isMiniStoryPlayingRef.current = false;
    setIsMiniStoryPlaying(false);
    setMiniStoryCountdown(null);
    setIsMiniStoryMode(false);
    isRadioMixModeRef.current = false;
    setIsRadioMixMode(false);
    activeChannelRef.current = 'daily';
    setActiveChannel('daily');
    stopPlayback();
    recentQuizBatchRef.current = [];
    pendingStageAnnouncementRef.current = `啟動${plan.label}通勤課表，鎖定 ${lockedItems.length} 句，${plan.stages[0].announceZh}`;

    const stage0 = plan.stages[0];
    playbackModeRef.current = stage0.mode;
    setPlaybackMode(stage0.mode);
    singleRepeatCountRef.current = stage0.singleRepeatCount;
    setSingleRepeatCount(stage0.singleRepeatCount);
    repeatModeRef.current = stage0.repeatMode;
    setRepeatMode(stage0.repeatMode);
    includeChineseCueRef.current = stage0.includeChineseCue;
    setIncludeChineseCue(stage0.includeChineseCue);

    const nextCommute: ActiveCommuteState = {
      planId,
      label: plan.label,
      totalSeconds: plan.totalSeconds,
      remainingSeconds: plan.totalSeconds,
      stageIndex: 0,
      totalStages: plan.stages.length,
      stageName: stage0.stageName,
      lockedLessonIds: lockedItems.map((it) => it.lessonId),
    };
    activeCommuteRef.current = nextCommute;
    setActiveCommute(nextCommute);
    playlistRef.current = lockedItems;
    currentIndexRef.current = 0;
    setCurrentIndex(0);
    setCommuteBatchIndex((prev) => prev + 1);
    setShowDriveConfig(false);

    const syncedNote = nextBatch === 0 && effectiveDailyMissionIds.length > 0 ? ' · 已同步今日任務' : '';
    setBookmarkToast(`🚗 已啟動「${plan.label}」· 鎖定 ${lockedItems.length} 句${syncedNote}（階段 1/${plan.stages.length} · ${stage0.stageName}）`);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setBookmarkToast(null);
    }, 3200);

    scheduleDelayedStart(0);
  };

  const handleStopCommuteRoutine = () => {
    playClickSound();
    activeCommuteRef.current = null;
    setActiveCommute(null);
    pendingStageAnnouncementRef.current = null;
    recentQuizBatchRef.current = [];
    const savedRepeat = loadSavedSingleRepeatCount(singleRepeatCountRef.current);
    singleRepeatCountRef.current = savedRepeat;
    setSingleRepeatCount(savedRepeat);
    stopPlayback();
    setBookmarkToast('已結束通勤課表，恢復自由選單模式');
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setBookmarkToast(null);
    }, 2200);
  };

  /**
   * 🎯 單趟 3 句微特訓鎖：切換或換下一組 3 句
   */
  const handleActivateMicro3 = (advanceBatch: boolean = false) => {
    playClickSound();
    const wasPlaying = isPlayingRef.current || isPlaying;
    activeCommuteRef.current = null;
    setActiveCommute(null);
    pendingStageAnnouncementRef.current = null;
    recentQuizBatchRef.current = [];

    const nextBatchIdx = advanceBatch ? micro3BatchIndex + 1 : micro3BatchIndex;
    const nextLocked = pickLockedMicroItems(
      allPlaylistItems,
      srsMap,
      2,
      1,
      nextBatchIdx,
      effectiveDailyMissionIds
    );

    setSelectedCategory('micro3');
    if (advanceBatch) {
      setMicro3BatchIndex(nextBatchIdx);
    }
    playlistRef.current = nextLocked;
    currentIndexRef.current = 0;
    setCurrentIndex(0);

    setBookmarkToast(
      advanceBatch
        ? `🎯 已切換下一組 3 句微特訓（第 ${nextBatchIdx + 1} 組）`
        : effectiveDailyMissionIds.length > 0
        ? '🎯 已鎖定「單趟 3 句微特訓」（已自動同步今日任務）'
        : '🎯 已鎖定「單趟 3 句微特訓」（2 句待複習 + 1 句新句）'
    );
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setBookmarkToast(null);
    }, 2600);

    if (wasPlaying) {
      stopPlayback();
      scheduleDelayedStart(0);
    }
  };

  // 一鍵「三段加速特訓」：0.7x 慢讀 (停2s跟唸) → 0.85x 順口 (停2s) → 1.0x 原速 (停2s)
  const handleDriveThreeSpeedDrill = async () => {
    playClickSound();
    if (driveThreeSpeedStage > 0) {
      stopDriveThreeSpeed();
      clearSpeechQueue();
      setCurrentStepPrompt('已停止三段加速特訓');
      return;
    }
    const targetEnglish =
      currentStoryScript?.elementary.simpleEnglish || currentItem?.english || '';
    if (!targetEnglish) return;

    stopKnowledgeChannelPlaybackRef.current();
    miniStorySessionRef.current += 1;
    isMiniStoryPlayingRef.current = false;
    setIsMiniStoryPlaying(false);
    setMiniStoryCountdown(null);
    setIsMiniStoryMode(false);
    isRadioMixModeRef.current = false;
    setIsRadioMixMode(false);
    activeChannelRef.current = 'daily';
    setActiveChannel('daily');
    stopPlayback();
    unlockAudioContext();
    primeMobileSpeechEngine();

    const myRampId = ++driveThreeSpeedSessionRef.current;
    const audioSessionId = beginSpeechSession();
    const isAborted = () =>
      driveThreeSpeedSessionRef.current !== myRampId ||
      !isSpeechSessionActive(audioSessionId);

    const stages: Array<{ stage: 1 | 2 | 3; rate: number; label: string }> = [
      { stage: 1, rate: 0.65, label: '第 1/3 段 · 0.65x 超慢抓音' },
      { stage: 2, rate: 0.75, label: '第 2/3 段 · 0.75x 舒適慢讀' },
      { stage: 3, rate: 0.9, label: '第 3/3 段 · 0.90x 自然標準' },
    ];

    try {
      for (const s of stages) {
        if (isAborted()) return;
        setDriveThreeSpeedStage(s.stage);
        setDriveThreeSpeedCountdown(null);
        setCurrentStepPrompt(`三段加速特訓：${s.label}`);
        await speakAsync(targetEnglish, 'en-US', s.rate, isAborted, 220);
        if (isAborted()) return;

        isEchoWaitingRef.current = true;
        try {
          for (let sec = 2; sec >= 1; sec--) {
            if (isAborted()) return;
            setDriveThreeSpeedCountdown(sec);
            setCurrentStepPrompt(`${s.label} — 開口跟唸倒數 ${sec}s`);
            await sleepWithCancel(1000, isAborted);
          }
        } finally {
          isEchoWaitingRef.current = false;
          setDriveThreeSpeedCountdown(null);
        }
      }
      if (!isAborted()) {
        setDriveThreeSpeedStage(0);
        setDriveThreeSpeedCountdown(null);
        setCurrentStepPrompt('完成三段加速特訓（0.65x → 0.75x → 0.90x）！');
        recordSentenceHeard(14);
        playSuccessChime();
      }
    } catch {
      if (driveThreeSpeedSessionRef.current === myRampId) {
        setDriveThreeSpeedStage(0);
        setDriveThreeSpeedCountdown(null);
      }
    }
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
    if (rating === 'hard') {
      recordWeakMark(currentItem.lessonId);
    } else if (rating === 'easy') {
      recordInstantKnow(currentItem.lessonId);
    } else {
      recordWeakCorrectAnswer(currentItem.lessonId);
    }
    setWeakSentenceMap(loadWeakSentenceMap());
    queueAutoServerSync(2500);
    const nowSlowReinforced = isWeakSlowReinforced(currentItem.lessonId);
    if (rating === 'hard') {
      recordSentenceMistake(currentItem.english, currentItem.lessonId);
    } else {
      recordSmoothSuccess(currentItem.english);
    }
    setBookmarkToast(
      rating === 'hard'
        ? nowSlowReinforced
          ? '已啟動「慢速強化中」· 自動 0.75x 並多播 1 次'
          : '已標記「再練」· 再標記 1 次將自動 0.75x 慢速強化'
        : `已標記「秒懂」· ${formatNextReviewLabel(updatedCard)}`
    );
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setBookmarkToast(null);
    }, 2600);
  };

  const handleSelectCommuteTimer = (optionId: CommuteTimerOptionId) => {
    playClickSound();
    const preset = COMMUTE_TIMER_PRESETS.find((p) => p.id === optionId) || COMMUTE_TIMER_PRESETS[0];
    setCommuteTimerOption(preset.id);
    stopAfterRoundRef.current = preset.stopAfterRound;
    setSleepTimerMinutes(preset.minutes);
    setRemainingSleepSeconds(preset.minutes !== null ? preset.minutes * 60 : null);
    if (preset.id !== 'off') {
      setBookmarkToast(`已設定通勤定時：${preset.label}`);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        toastTimerRef.current = null;
        setBookmarkToast(null);
      }, 2000);
    }
  };

  const handleSetSleepTimer = (minutes: number | null) => {
    if (minutes === 15) {
      handleSelectCommuteTimer('15m');
    } else if (minutes === 30) {
      handleSelectCommuteTimer('30m');
    } else {
      handleSelectCommuteTimer('off');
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
    miniStorySessionRef.current++;
    isPlayingRef.current = false;
    isMiniStoryPlayingRef.current = false;
    isStoryBedtimeModeRef.current = false;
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
    setIsMiniStoryPlaying(false);
    setIsStoryBedtimeMode(false);
    setIsEchoCountdown(null);
    setMiniStoryCountdown(null);
    setCurrentStepIndex(0);
    setCurrentStepPrompt('語音引擎與手機音訊通道已重新解鎖校準');
    setMiniStoryStepPrompt('語音引擎與手機音訊通道已重新解鎖校準');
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

  // =========================================================================
  // 🎧 有聲迷你故事館 & 📻 電台綜合模式（雙聲線＋Lo-Fi 底音自動閃避＋無限續寫預載）
  // =========================================================================
  const stopMiniStoryPlayback = useCallback(() => {
    miniStorySessionRef.current += 1;
    isMiniStoryPlayingRef.current = false;
    isEchoWaitingRef.current = false;
    clearSpeechQueue();
    stopAudioKeepAlive();
    stopLoFiRadioBed();
    pauseCarMediaSession();
    setIsMiniStoryPlaying(false);
    setMiniStoryCountdown(null);
    setCoPilotQuizState(null);
    setRadioSegmentLabel('');
    setLiveNowPlaying(null);
  }, []);

  // 零費用靜態輪播預載器（嚴格取消背景自動呼叫 Gemini API；AI 新故事僅在使用者主動點擊生成按鈕時才觸發）
  const triggerInfiniteNextStoryPreload = useCallback(
    async (_currentTheme: DriveMiniStoryTheme) => {
      if (
        !infiniteStoryModeRef.current ||
        isStoryBedtimeModeRef.current ||
        preloadStoryInFlightRef.current ||
        preloadedNextStoryIdRef.current
      ) {
        return;
      }
      const list = miniStoriesRef.current;
      if (list.length <= 1) return;
      const nextIdx = (activeStoryIndexRef.current + 1) % list.length;
      const nextOfflineStory = list[nextIdx];
      if (nextOfflineStory) {
        preloadedNextStoryIdRef.current = nextOfflineStory.id;
        setPreloadedNextTitle(nextOfflineStory.title);
      }
    },
    []
  );

  const startMiniStoryPlayback = useCallback(
    async (storyIdx: number, startSceneIdx: number = 0) => {
      const list = miniStoriesRef.current;
      if (list.length === 0) return;
      const safeIdx = ((storyIdx % list.length) + list.length) % list.length;
      const story = list[safeIdx];
      if (!story || !story.scenes || story.scenes.length === 0) return;

      // 若本次播放的正是剛預載好的故事，清除預載標記讓下一篇繼續自動預載
      if (preloadedNextStoryIdRef.current === story.id) {
        preloadedNextStoryIdRef.current = null;
        setPreloadedNextTitle(null);
      }

      // 確保一般隨車句庫與知識庫 4 頻道先安全停止，避免雙音軌重疊
      stopKnowledgeChannelPlaybackRef.current();
      stopPlaybackRef.current();
      unlockAudioContext();
      primeMobileSpeechEngine();
      startAudioKeepAlive();

      const mySession = ++miniStorySessionRef.current;
      const audioSessionId = beginSpeechSession();
      const isCancelled = () =>
        miniStorySessionRef.current !== mySession ||
        !isMiniStoryPlayingRef.current ||
        !isSpeechSessionActive(audioSessionId);

      activeStoryIndexRef.current = safeIdx;
      setActiveStoryIndex(safeIdx);
      isMiniStoryPlayingRef.current = true;
      setIsMiniStoryPlaying(true);
      setMiniStoryRound(1);
      setMiniStorySceneIndex(Math.max(0, Math.min(startSceneIdx, story.scenes.length - 1)));
      setMiniStoryCountdown(null);
      setCoPilotQuizState(null);

      try {
        const startBedtime = isStoryBedtimeModeRef.current;
        if (isRadioMixModeRef.current && !startBedtime) {
          setRadioSegmentLabel(`故事劇場：《${story.title}》`);
        }

        // 電台開播柔暖開場音效（睡前模式靜音）
        if (!startBedtime && startSceneIdx === 0 && audioCueBeepsEnabledRef.current) {
          playRadioOpeningJingle();
          await sleepWithCancel(460, isCancelled);
          if (isCancelled()) return;
        }

        // Step 1（雙人實戰對話故事限定）：15 秒輕鬆中文故事開場（同步更新 nowPlaying 與純黑 HUD）
        if (startSceneIdx === 0 && story.isRolePlayDialogue && story.storyOpeningZh) {
          const firstAdapted = getAdaptedSceneDetails(story.scenes[0], storyProtagonistRef.current);
          syncNowPlaying({
            channel: 'stories',
            badge: `Step 1 故事開場 · ${story.title}`,
            spokenText: story.storyOpeningZh,
            displayEn: firstAdapted.english,
            displayZh: firstAdapted.chinese,
            displayKk: firstAdapted.kk,
            displayPhonetic: firstAdapted.phonetic,
            narrationZh: story.storyOpeningZh,
            storySceneLabel: `${story.roleALabel || '對方 A'} × ${story.roleBLabel || '你 B'}`,
            phase: 'host',
          });
          setMiniStoryStepPrompt(`Step 1 · 15 秒故事開場：《${story.title}》`);
          await speakAsync(
            story.storyOpeningZh,
            'zh-TW',
            startBedtime ? 0.9 : 1.0,
            isCancelled,
            420,
            RADIO_VOICE_PITCH.host
          );
          if (isCancelled()) return;
        }

        // 第 1 輪（Step 2）：雙聲線情境旁白與 A/B 對話示範 → 0.85x 角色英文 → 靜默 2.5 秒主角開口跟說 → 1.0x 原速
        for (let sIdx = Math.max(0, startSceneIdx); sIdx < story.scenes.length; sIdx++) {
          if (isCancelled()) return;
          const scene = story.scenes[sIdx];
          const bedtime = isStoryBedtimeModeRef.current;
          const adapted = getAdaptedSceneDetails(scene, storyProtagonistRef.current);
          const spokenEnglish = adapted.english;
          const zhRate = bedtime
            ? speechEngine.getChineseNarrationRate(0.68)
            : speechEngine.getChineseNarrationRate(speedMultiplierRef.current);
          const enNormalRate = bedtime
            ? Math.min(0.75, speedMultiplierRef.current)
            : speedMultiplierRef.current;
          const rolePitch =
            scene.speakerRole === 'partner'
              ? RADIO_VOICE_PITCH.partner
              : RADIO_VOICE_PITCH.protagonist;
          const roleTag = scene.speakerLabel || (scene.speakerRole === 'partner' ? story.roleALabel || '搭檔 A' : story.roleBLabel || '你 B');
          const sceneLabel = `第 ${sIdx + 1}/${story.scenes.length} 幕 · ${roleTag}`;
          const storyBadge = bedtime
            ? `睡前柔聲 · ${story.title}`
            : story.isRolePlayDialogue
            ? `Step 2 雙人對話 · ${story.title}`
            : `迷你故事館 · ${story.title}`;
          const narrationWithPolysemy = scene.polysemyTip
            ? `${scene.narrationZh}｜一字多義：${scene.polysemyTip}`
            : scene.narrationZh;

          // 播到第 3 幕（index 2）指向下一篇內建離線故事（嚴格零背景 AI 呼叫）
          if (sIdx === 2 && infiniteStoryModeRef.current && !bedtime) {
            void triggerInfiniteNextStoryPreload(story.theme);
          }

          // 幕與幕之間播放 0.4 秒柔和三音過場音效
          if (sIdx > startSceneIdx && !bedtime && audioCueBeepsEnabledRef.current) {
            playRadioSceneTransitionCue();
            await sleepWithCancel(420, isCancelled);
            if (isCancelled()) return;
          }

          setMiniStoryRound(1);
          setMiniStorySceneIndex(sIdx);
          setMiniStoryCountdown(null);
          syncNowPlaying({
            channel: 'stories',
            badge: storyBadge,
            spokenText: scene.narrationZh || adapted.chinese,
            displayEn: spokenEnglish,
            displayZh: adapted.chinese,
            displayKk: adapted.kk,
            displayPhonetic: adapted.phonetic,
            narrationZh: narrationWithPolysemy,
            storySceneLabel: sceneLabel,
            phase: 'narration',
          });
          setMiniStoryStepPrompt(
            bedtime
              ? `睡前柔聲 · ${sceneLabel}`
              : `${sceneLabel}：說書旁白`
          );

          if (scene.narrationZh) {
            await speakAsync(
              scene.narrationZh,
              'zh-TW',
              zhRate,
              isCancelled,
              400,
              RADIO_VOICE_PITCH.host
            );
            if (isCancelled()) return;
          }

          syncNowPlaying({
            channel: 'stories',
            badge: storyBadge,
            spokenText: spokenEnglish,
            displayEn: spokenEnglish,
            displayZh: adapted.chinese,
            displayKk: adapted.kk,
            displayPhonetic: adapted.phonetic,
            narrationZh: scene.narrationZh,
            storySceneLabel: sceneLabel,
            phase: 'en',
          });
          const activeStoryRate = bedtime
            ? Math.min(0.68, speedMultiplierRef.current)
            : speedMultiplierRef.current;
          const activeStoryRateLabel = formatDriveRateLabel(activeStoryRate);
          setMiniStoryStepPrompt(
            `${sceneLabel}：${scene.speakerRole === 'partner' ? '搭檔' : '主角'} ${activeStoryRateLabel} 清晰示範`
          );
          await speakAsync(spokenEnglish, 'en-US', activeStoryRate, isCancelled, 350, rolePitch);
          if (isCancelled()) return;

          const storyFollowSec = shadowPauseSecRef.current;
          if (storyFollowSec > 0) {
            if (!bedtime && audioCueBeepsEnabledRef.current) {
              playDriveSpeakStartCue();
            }

            // 與全站統一的跟讀停頓秒數（2s / 3s / 5s）
            isEchoWaitingRef.current = true;
            setEchoTotalSeconds(storyFollowSec);
            syncNowPlaying({
              channel: 'stories',
              badge: storyBadge,
              spokenText: spokenEnglish,
              displayEn: spokenEnglish,
              displayZh: adapted.chinese,
              displayKk: adapted.kk,
              displayPhonetic: adapted.phonetic,
              narrationZh: scene.narrationZh,
              storySceneLabel: sceneLabel,
              phase: 'echo',
            });
            try {
              setMiniStoryStepPrompt(
                bedtime
                  ? `輕聲默念或放鬆回味（${storyFollowSec} 秒）`
                  : formatCuePrompt(`換你化身主角開口說這句（${storyFollowSec} 秒）`)
              );
              for (let secLeft = Math.ceil(storyFollowSec); secLeft >= 1; secLeft -= 1) {
                setMiniStoryCountdown(secLeft);
                await sleepWithCancel(1000, isCancelled);
                if (isCancelled()) return;
              }
            } finally {
              isEchoWaitingRef.current = false;
              setMiniStoryCountdown(null);
            }
          }

          syncNowPlaying({
            channel: 'stories',
            badge: storyBadge,
            spokenText: spokenEnglish,
            displayEn: spokenEnglish,
            displayZh: adapted.chinese,
            displayKk: adapted.kk,
            displayPhonetic: adapted.phonetic,
            narrationZh: scene.narrationZh,
            storySceneLabel: sceneLabel,
            phase: 'en',
          });
          setMiniStoryStepPrompt(
            bedtime
              ? `睡前柔聲 · ${sceneLabel} ${activeStoryRateLabel} 溫柔重播`
              : `${sceneLabel}：${formatDriveRateLabel(activeStoryRate)} 印證`
          );
          await speakAsync(spokenEnglish, 'en-US', activeStoryRate, isCancelled, 220, rolePitch);
          if (isCancelled()) return;

          await sleepWithCancel(bedtime ? 650 : 420, isCancelled);
        }

        if (isCancelled()) return;

        // 第 2 輪：全句串聯純英複習（閉眼過電影，你一定全聽得懂）
        const bedtimeRound2 = isStoryBedtimeModeRef.current;
        if (!bedtimeRound2 && audioCueBeepsEnabledRef.current) {
          playRadioSceneTransitionCue();
          await sleepWithCancel(420, isCancelled);
          if (isCancelled()) return;
        }

        // Step 3（免看螢幕「換我演主角」雙人對話對練，同步更新純黑 HUD）或 第 2 輪純英串聯
        if (story.isRolePlayDialogue && !bedtimeRound2) {
          const rolePlayIntroZh =
            '進入 Step 3 換我演主角！聽完對方或中文提示，停頓 3 秒輪到你開口回答，接著播放標準示範幫你對答案。';
          const firstSceneAdapted = getAdaptedSceneDetails(story.scenes[0], storyProtagonistRef.current);
          setMiniStoryRound(2);
          setMiniStorySceneIndex(0);
          syncNowPlaying({
            channel: 'stories',
            badge: `Step 3 換我演主角 · ${story.title}`,
            spokenText: rolePlayIntroZh,
            displayEn: firstSceneAdapted.english,
            displayZh: `換我演主角：${story.roleBLabel || '你 B'}`,
            displayKk: firstSceneAdapted.kk,
            displayPhonetic: firstSceneAdapted.phonetic,
            narrationZh: rolePlayIntroZh,
            storySceneLabel: `雙人實戰對練 (${story.scenes.length} 回合)`,
            phase: 'host',
          });
          setMiniStoryStepPrompt('Step 3 · 換我演主角雙人實戰對練');
          await speakAsync(rolePlayIntroZh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
          if (isCancelled()) return;

          for (let sIdx = 0; sIdx < story.scenes.length; sIdx++) {
            if (isCancelled()) return;
            const scene = story.scenes[sIdx];
            const adapted = getAdaptedSceneDetails(scene, storyProtagonistRef.current);
            const roleTag =
              scene.speakerLabel ||
              (scene.speakerRole === 'partner' ? story.roleALabel || '對方 A' : story.roleBLabel || '你 B');
            const sceneLabel = `回合 ${sIdx + 1}/${story.scenes.length} · ${roleTag}`;
            const polyHint = scene.polysemyTip ? `一字多義：${scene.polysemyTip}` : scene.narrationZh;

            setMiniStoryRound(2);
            setMiniStorySceneIndex(sIdx);

            if (scene.speakerRole === 'partner') {
              syncNowPlaying({
                channel: 'stories',
                badge: `Step 3 對方發言 · ${roleTag}`,
                spokenText: adapted.english,
                displayEn: adapted.english,
                displayZh: adapted.chinese,
                displayKk: adapted.kk,
                displayPhonetic: adapted.phonetic,
                narrationZh: polyHint,
                storySceneLabel: sceneLabel,
                phase: 'en',
              });
              setMiniStoryStepPrompt(`${roleTag} 發言：「${adapted.chinese}」`);
              await speakAsync(adapted.english, 'en-US', speedMultiplierRef.current || 0.75, isCancelled, 350, RADIO_VOICE_PITCH.partner);
              if (isCancelled()) return;
              await sleepWithCancel(450, isCancelled);
            } else {
              // 輪到使用者開口回應 B 角色：先顯示中文提示（隱藏英文）→ 2.7 秒開口停頓 → 播標準答句對答案
              const zhPrompt = `換你回答：${adapted.chinese}`;
              syncNowPlaying({
                channel: 'stories',
                badge: `Step 3 換你回答 · ${roleTag}`,
                spokenText: zhPrompt,
                displayEn: adapted.english,
                displayZh: zhPrompt,
                displayKk: adapted.kk,
                displayPhonetic: adapted.phonetic,
                narrationZh: '放輕鬆開口說，等等幫你播標準示範對答案',
                storySceneLabel: sceneLabel,
                phase: 'echo',
                hideEnglish: true,
              });
              setMiniStoryStepPrompt(formatCuePrompt(zhPrompt));
              await speakAsync(zhPrompt, 'zh-TW', 1.0, isCancelled, 260, RADIO_VOICE_PITCH.host);
              if (isCancelled()) return;

              if (audioCueBeepsEnabledRef.current) {
                playDriveSpeakStartCue();
              }

              isEchoWaitingRef.current = true;
              setEchoTotalSeconds(2.7);
              try {
                setMiniStoryCountdown(3);
                await sleepWithCancel(700, isCancelled);
                if (isCancelled()) return;
                setMiniStoryCountdown(2);
                await sleepWithCancel(1000, isCancelled);
                if (isCancelled()) return;
                setMiniStoryCountdown(1);
                await sleepWithCancel(1000, isCancelled);
                if (isCancelled()) return;
              } finally {
                isEchoWaitingRef.current = false;
                setMiniStoryCountdown(null);
              }

              syncNowPlaying({
                channel: 'stories',
                badge: `標準示範對答案 · ${roleTag}`,
                spokenText: adapted.english,
                displayEn: adapted.english,
                displayZh: adapted.chinese,
                displayKk: adapted.kk,
                displayPhonetic: adapted.phonetic,
                narrationZh: polyHint,
                storySceneLabel: sceneLabel,
                phase: 'en',
                hideEnglish: false,
              });
              setMiniStoryStepPrompt(`標準示範對答案：${adapted.english}`);
              await speakAsync(adapted.english, 'en-US', speedMultiplierRef.current || 0.75, isCancelled, 350, RADIO_VOICE_PITCH.protagonist);
              if (isCancelled()) return;
              await sleepWithCancel(550, isCancelled);
            }
          }

          if (isCancelled()) return;
          // 溫暖正向回饋＋頒發 25 職場英語力 XP＋觸發今日 0/2 微目標達標
          addCareerXp(25, `駕車完成雙人對話：《${story.title}》`, {
            isDialogue: true,
            taiwanDateStr: dailyPack?.dateStr,
          });
          setCareerXp(loadCareerXp());
          recordWeeklyStoryFinished(dailyPack?.dateStr);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('fse-dialogue-roleplay-completed', {
                detail: { storyId: story.id, title: story.title },
              })
            );
          }
          const praiseZh = '太棒了！你剛剛完成了一整段真實對話，今天表現超讚！';
          syncNowPlaying({
            channel: 'stories',
            badge: `對練完成 +25 XP · ${story.title}`,
            spokenText: praiseZh,
            displayEn: 'Great job! +25 XP',
            displayZh: story.funFactZh || praiseZh,
            narrationZh: praiseZh,
            storySceneLabel: '今日微目標已達標',
            phase: 'host',
          });
          setMiniStoryStepPrompt('對練完成 +25 XP！今天表現超讚！');
          await speakAsync(praiseZh, 'zh-TW', 1.0, isCancelled, 350, RADIO_VOICE_PITCH.host);
          if (isCancelled()) return;
        } else {
          const round2IntroZh = bedtimeRound2
            ? '閉眼過電影，你一定全聽得懂。現在輕鬆把這四句英文連起來聽一次。'
            : '太棒了！閉眼過電影，你一定全聽得懂！現在把剛剛四句英文連起來聽一次。';
          const firstSceneAdapted = getAdaptedSceneDetails(story.scenes[0], storyProtagonistRef.current);
          setMiniStoryRound(2);
          setMiniStorySceneIndex(0);
          syncNowPlaying({
            channel: 'stories',
            badge: `第 2 輪純英串聯 · ${story.title}`,
            spokenText: round2IntroZh,
            displayEn: firstSceneAdapted.english,
            displayZh: firstSceneAdapted.chinese,
            displayKk: firstSceneAdapted.kk,
            displayPhonetic: firstSceneAdapted.phonetic,
            narrationZh: `閉眼過電影，你一定全聽得懂 — ${getStorySceneCount(story)} 句純英串聯播放`,
            storySceneLabel: formatStorySceneBadge(0, getStorySceneCount(story)),
            phase: 'host',
          });
          setMiniStoryStepPrompt(`閉眼過電影，你一定全聽得懂 — ${getStorySceneCount(story)} 句純英串聯播放`);
          await speakAsync(
            round2IntroZh,
            'zh-TW',
            bedtimeRound2 ? 0.9 : 1.0,
            isCancelled,
            400,
            RADIO_VOICE_PITCH.host
          );
          if (isCancelled()) return;

          for (let sIdx = 0; sIdx < story.scenes.length; sIdx++) {
            if (isCancelled()) return;
            const scene = story.scenes[sIdx];
            const bedtimeNow = isStoryBedtimeModeRef.current;
            const adapted = getAdaptedSceneDetails(scene, storyProtagonistRef.current);
            const spokenEnglish = adapted.english;
            const rolePitch =
              scene.speakerRole === 'partner'
                ? RADIO_VOICE_PITCH.partner
                : RADIO_VOICE_PITCH.protagonist;
            const sceneLabel = `第 ${sIdx + 1}/${story.scenes.length} 幕`;
            setMiniStoryRound(2);
            setMiniStorySceneIndex(sIdx);
            syncNowPlaying({
              channel: 'stories',
              badge: `第 2 輪純英串聯 · ${story.title}`,
              spokenText: spokenEnglish,
              displayEn: spokenEnglish,
              displayZh: adapted.chinese,
              displayKk: adapted.kk,
              displayPhonetic: adapted.phonetic,
              narrationZh: '閉眼過電影，你一定全聽得懂',
              storySceneLabel: sceneLabel,
              phase: 'en',
            });
            setMiniStoryStepPrompt(`閉眼過電影 · 純英串聯 (${sIdx + 1}/${story.scenes.length})`);
            await speakAsync(
              spokenEnglish,
              'en-US',
              bedtimeNow ? Math.min(0.72, speedMultiplierRef.current) : (speedMultiplierRef.current || 0.75),
              isCancelled,
              260,
              rolePitch
            );
            if (isCancelled()) return;
            await sleepWithCancel(bedtimeNow ? 850 : 620, isCancelled);
          }
        }

        if (isCancelled()) return;

        // 睡前 3 分鐘助眠模式：播完今日這 1 篇即自動靜音停止
        if (isStoryBedtimeModeRef.current) {
          stopMiniStoryPlayback();
          setIsStoryBedtimeMode(false);
          isStoryBedtimeModeRef.current = false;
          setMiniStoryStepPrompt(`睡前 3 分鐘《${story.title}》已播畢，自動靜音停止，祝好夢晚安`);
          return;
        }

        // 電台綜合模式插播單元：2 題快問快答抽考 → 雙速聽力衝擊 → 下一篇故事
        if (isRadioMixModeRef.current) {
          if (audioCueBeepsEnabledRef.current) {
            playRadioSceneTransitionCue();
            await sleepWithCancel(420, isCancelled);
            if (isCancelled()) return;
          }
          const quizHostZh = '進入電台快問快答時間！剛才的故事裡有兩句超實用短句，聽完中文直接說出英文。';
          setRadioSegmentLabel('快問快答抽考 (2 題)');
          syncNowPlaying({
            channel: 'stories',
            badge: '電台快問快答 (2 題)',
            spokenText: quizHostZh,
            displayEn: 'Quick Q&A Time',
            displayZh: '現學現賣 2 題反射抽考',
            narrationZh: quizHostZh,
            phase: 'host',
          });
          setMiniStoryStepPrompt('電台快問快答時間！現學現賣 2 題反射抽考');
          await speakAsync(quizHostZh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
          if (isCancelled()) return;

          const quizIndices = [0, 2];
          for (let q = 0; q < quizIndices.length; q++) {
            if (isCancelled()) return;
            const sc = story.scenes[quizIndices[q]] || story.scenes[0];
            const adaptedQuiz = getAdaptedSceneDetails(sc, storyProtagonistRef.current);
            const ansEn = adaptedQuiz.english;
            const promptZh = adaptedQuiz.chinese;
            setCoPilotQuizState({
              active: true,
              promptZh,
              answerEn: ansEn,
              revealed: false,
            });
            syncNowPlaying({
              channel: 'stories',
              badge: `快問快答 (${q + 1}/2)`,
              spokenText: `第 ${q + 1} 題，${promptZh}，英文怎麼說？`,
              displayEn: ansEn,
              displayZh: promptZh,
              narrationZh: '聽完中文直接說出英文',
              phase: 'quiz',
              hideEnglish: true,
            });
            setMiniStoryStepPrompt(`快問快答 (${q + 1}/2)：「${promptZh}」英文怎麼說？`);
            await speakAsync(
              `第 ${q + 1} 題，${promptZh}，英文怎麼說？`,
              'zh-TW',
              1.0,
              isCancelled,
              400,
              RADIO_VOICE_PITCH.host
            );
            if (isCancelled()) return;

            if (audioCueBeepsEnabledRef.current) playDriveSpeakStartCue();
            isEchoWaitingRef.current = true;
            setEchoTotalSeconds(3);
            try {
              for (let sec = 3; sec >= 1; sec--) {
                if (isCancelled()) return;
                setMiniStoryCountdown(sec);
                await sleepWithCancel(1000, isCancelled);
              }
            } finally {
              isEchoWaitingRef.current = false;
              setMiniStoryCountdown(null);
            }
            if (isCancelled()) return;

            setCoPilotQuizState({
              active: true,
              promptZh,
              answerEn: ansEn,
              revealed: true,
            });
            syncNowPlaying({
              channel: 'stories',
              badge: `快問快答正解 (${q + 1}/2)`,
              spokenText: ansEn,
              displayEn: ansEn,
              displayZh: promptZh,
              displayKk: adaptedQuiz.kk,
              displayPhonetic: adaptedQuiz.phonetic,
              phase: 'answer',
              hideEnglish: false,
            });
            setMiniStoryStepPrompt(`正解 (${q + 1}/2)：${ansEn}`);
            await speakAsync(ansEn, 'en-US', speedMultiplierRef.current || 0.75, isCancelled, 380, RADIO_VOICE_PITCH.protagonist);
            if (isCancelled()) return;
            await speakAsync(ansEn, 'en-US', Math.min(0.9, (speedMultiplierRef.current || 0.75) + 0.08), isCancelled, 400, RADIO_VOICE_PITCH.partner);
            if (isCancelled()) return;
          }
          setCoPilotQuizState(null);

          // 單元 B：雙速聽力衝擊
          const shockPool = playlistRef.current.slice(0, 10);
          if (shockPool.length > 0 && !isCancelled()) {
            if (audioCueBeepsEnabledRef.current) {
              playRadioSceneTransitionCue();
              await sleepWithCancel(420, isCancelled);
              if (isCancelled()) return;
            }
            const shockIntroZh = '接著是雙速聽力衝擊，先用自然語速聽一遍，再放慢清晰拆音跟讀。';
            setRadioSegmentLabel('雙速聽力衝擊 (2 句)');
            syncNowPlaying({
              channel: 'stories',
              badge: '雙速聽力衝擊 (2 句)',
              spokenText: shockIntroZh,
              displayEn: 'Dual-Speed Listening',
              displayZh: '1.0x 自然刺激 → 0.70x 清晰拆音',
              narrationZh: shockIntroZh,
              phase: 'host',
            });
            setMiniStoryStepPrompt('電台雙速聽力衝擊：1.0x 自然刺激 → 0.70x 清晰拆音');
            await speakAsync(shockIntroZh, 'zh-TW', 0.9, isCancelled, 400, RADIO_VOICE_PITCH.host);
            if (isCancelled()) return;

            const startOffset = (safeIdx * 2) % shockPool.length;
            for (let k = 0; k < Math.min(2, shockPool.length); k++) {
              if (isCancelled()) return;
              const item = shockPool[(startOffset + k) % shockPool.length];
              const seg = getCleanSpeechSegments(item);
              const itemZh = item.chinese || seg.chinese;
              syncNowPlaying({
                channel: 'stories',
                badge: `雙速聽力衝擊 (${k + 1}/2)`,
                spokenText: seg.english,
                displayEn: seg.english,
                displayZh: itemZh,
                displayKk: getSentenceKKPhonetic(seg.english),
                displayPhonetic: getMandarinPhoneticFromSentence(seg.english, item.taiwanPhonetic),
                narrationZh: '1.0x 自然刺激 → 0.70x 清晰拆音',
                phase: 'en',
              });
              setMiniStoryStepPrompt(`雙速衝擊 (${k + 1}/2) · 1.0x 自然：${seg.english}`);
              await speakAsync(seg.english, 'en-US', 1.0, isCancelled, 260, RADIO_VOICE_PITCH.partner);
              if (isCancelled()) return;
              await sleepWithCancel(750, isCancelled);
              if (isCancelled()) return;

              setMiniStoryStepPrompt(`雙速衝擊 (${k + 1}/2) · 0.70x 清晰：${seg.english}`);
              await speakAsync(seg.english, 'en-US', 0.7, isCancelled, 300, RADIO_VOICE_PITCH.protagonist);
              if (isCancelled()) return;

              if (audioCueBeepsEnabledRef.current) playDriveSpeakStartCue();
              isEchoWaitingRef.current = true;
              setEchoTotalSeconds(2.5);
              syncNowPlaying({
                channel: 'stories',
                badge: `雙速聽力衝擊 (${k + 1}/2)`,
                spokenText: seg.english,
                displayEn: seg.english,
                displayZh: itemZh,
                displayKk: getSentenceKKPhonetic(seg.english),
                displayPhonetic: getMandarinPhoneticFromSentence(seg.english, item.taiwanPhonetic),
                narrationZh: '開口跟讀一遍',
                phase: 'echo',
              });
              try {
                setMiniStoryCountdown(2);
                await sleepWithCancel(1250, isCancelled);
                if (isCancelled()) return;
                setMiniStoryCountdown(1);
                await sleepWithCancel(1250, isCancelled);
                if (isCancelled()) return;
              } finally {
                isEchoWaitingRef.current = false;
                setMiniStoryCountdown(null);
              }
              if (isCancelled()) return;

              syncNowPlaying({
                channel: 'stories',
                badge: `雙速聽力衝擊 (${k + 1}/2)`,
                spokenText: seg.english,
                displayEn: seg.english,
                displayZh: itemZh,
                displayKk: getSentenceKKPhonetic(seg.english),
                displayPhonetic: getMandarinPhoneticFromSentence(seg.english, item.taiwanPhonetic),
                narrationZh: '0.75x 舒適駕車定型',
                phase: 'en',
              });
              setMiniStoryStepPrompt(`0.75x 舒適駕車定型：${seg.english}（${itemZh}）`);
              await speakAsync(seg.english, 'en-US', Math.min(0.9, Math.max(0.75, speedMultiplierRef.current || 0.75)), isCancelled, 600, RADIO_VOICE_PITCH.protagonist);
              if (isCancelled()) return;
            }
          }
        }

        if (isCancelled()) return;

        playSuccessChime();
        if (stopAfterRoundRef.current) {
          stopAfterRoundRef.current = false;
          setCommuteTimerOption('off');
          stopMiniStoryPlayback();
          setMiniStoryStepPrompt(`已播完《${story.title}》，通勤定時自動停播`);
          setBookmarkToast(`本篇《${story.title}》已播畢，通勤定時自動停播`);
          return;
        }
        setMiniStoryStepPrompt(`已聽完《${story.title}》！即將接續下一篇故事`);
        await sleepWithCancel(1100, isCancelled);
        if (isCancelled()) return;

        let nextIdx =
          repeatModeRef.current === 'one'
            ? safeIdx
            : (activeStoryIndexRef.current + 1) % Math.max(1, miniStoriesRef.current.length);
        if (preloadedNextStoryIdRef.current && repeatModeRef.current !== 'one') {
          const preloadedIdx = miniStoriesRef.current.findIndex(
            (s) => s.id === preloadedNextStoryIdRef.current
          );
          if (preloadedIdx >= 0) {
            nextIdx = preloadedIdx;
          }
        }
        void startMiniStoryPlayback(nextIdx, 0);
      } catch {
        if (miniStorySessionRef.current === mySession) {
          isMiniStoryPlayingRef.current = false;
          setIsMiniStoryPlaying(false);
          setMiniStoryCountdown(null);
          setCoPilotQuizState(null);
        }
      }
    },
    [stopMiniStoryPlayback, triggerInfiniteNextStoryPreload, syncNowPlaying, formatCuePrompt]
  );

  const toggleMiniStoryPlayPause = useCallback(() => {
    playWaferSnapSound();
    if (isMiniStoryPlayingRef.current) {
      stopMiniStoryPlayback();
      setMiniStoryStepPrompt('故事已暫停，點擊播放鍵即可繼續');
    } else {
      void startMiniStoryPlayback(activeStoryIndexRef.current, miniStorySceneIndex);
    }
  }, [stopMiniStoryPlayback, startMiniStoryPlayback, miniStorySceneIndex]);

  // 故事館「逐幕步進（第 1→2→3→4 幕，播完第 4 幕才自動跳下一篇故事）」
  const handleStoryStepScene = useCallback(
    (delta: 1 | -1) => {
      const list = miniStoriesRef.current;
      if (list.length === 0) return;
      playClickSound();
      const curStoryIdx = activeStoryIndexRef.current;
      const curStory = list[curStoryIdx] || list[0];
      const totalScenes = Math.max(1, curStory?.scenes.length || 4);
      const wasPlaying = isMiniStoryPlayingRef.current;

      let nextStoryIdx = curStoryIdx;
      let nextSceneIdx = miniStorySceneIndex + delta;

      if (nextSceneIdx >= totalScenes) {
        nextStoryIdx = (curStoryIdx + 1) % list.length;
        nextSceneIdx = 0;
      } else if (nextSceneIdx < 0) {
        nextStoryIdx = (curStoryIdx - 1 + list.length) % list.length;
        const prevStory = list[nextStoryIdx];
        nextSceneIdx = Math.max(0, (prevStory?.scenes.length || 1) - 1);
      }

      stopMiniStoryPlayback();
      activeStoryIndexRef.current = nextStoryIdx;
      setActiveStoryIndex(nextStoryIdx);
      setMiniStoryRound(1);
      setMiniStorySceneIndex(nextSceneIdx);
      if (wasPlaying) {
        setTimeout(() => void startMiniStoryPlayback(nextStoryIdx, nextSceneIdx), 60);
      }
    },
    [miniStorySceneIndex, stopMiniStoryPlayback, startMiniStoryPlayback]
  );

  const handleToggleRadioMixMode = useCallback(() => {
    playClickSound();
    const next = !isRadioMixModeRef.current;
    isRadioMixModeRef.current = next;
    setIsRadioMixMode(next);
    if (next) {
      stopKnowledgeChannelPlaybackRef.current();
      stopPlaybackRef.current();
      activeCommuteRef.current = null;
      setActiveCommute(null);
      setIsStoryBedtimeMode(false);
      isStoryBedtimeModeRef.current = false;
      activeChannelRef.current = 'stories';
      setActiveChannel('stories');
      setIsMiniStoryMode(true);
      playbackModeRef.current = 'radio_mix';
      setPlaybackMode('radio_mix');
      setRadioSegmentLabel('準備開播…');
      setMiniStoryStepPrompt('FSE 英文電台綜合模式開播：故事 → 2 題快問快答 → 雙速衝擊 → 下一篇');
      stopMiniStoryPlayback();
      setTimeout(() => void startMiniStoryPlayback(activeStoryIndexRef.current, 0), 60);
    } else {
      setRadioSegmentLabel('');
      setMiniStoryStepPrompt('已切換回標準雙輪有聲迷你故事連播');
    }
  }, [stopMiniStoryPlayback, startMiniStoryPlayback]);

  const handleNextMiniStory = useCallback(() => {
    const list = miniStoriesRef.current;
    if (list.length === 0) return;
    playClickSound();
    const wasPlaying = isMiniStoryPlayingRef.current;
    const nextIdx = (activeStoryIndexRef.current + 1) % list.length;
    stopMiniStoryPlayback();
    activeStoryIndexRef.current = nextIdx;
    setActiveStoryIndex(nextIdx);
    setMiniStoryRound(1);
    setMiniStorySceneIndex(0);
    if (wasPlaying) {
      setTimeout(() => void startMiniStoryPlayback(nextIdx, 0), 60);
    }
  }, [stopMiniStoryPlayback, startMiniStoryPlayback]);

  const handlePrevMiniStory = useCallback(() => {
    const list = miniStoriesRef.current;
    if (list.length === 0) return;
    playClickSound();
    const wasPlaying = isMiniStoryPlayingRef.current;
    const prevIdx = (activeStoryIndexRef.current - 1 + list.length) % list.length;
    stopMiniStoryPlayback();
    activeStoryIndexRef.current = prevIdx;
    setActiveStoryIndex(prevIdx);
    setMiniStoryRound(1);
    setMiniStorySceneIndex(0);
    if (wasPlaying) {
      setTimeout(() => void startMiniStoryPlayback(prevIdx, 0), 60);
    }
  }, [stopMiniStoryPlayback, startMiniStoryPlayback]);

  const handleReplayMiniStory = useCallback(() => {
    playClickSound();
    stopMiniStoryPlayback();
    setMiniStoryRound(1);
    setMiniStorySceneIndex(0);
    setTimeout(() => void startMiniStoryPlayback(activeStoryIndexRef.current, 0), 60);
  }, [stopMiniStoryPlayback, startMiniStoryPlayback]);

  const handleSelectMiniStory = useCallback(
    (index: number, autoPlay: boolean = true) => {
      const list = miniStoriesRef.current;
      if (index < 0 || index >= list.length) return;
      stopMiniStoryPlayback();
      activeStoryIndexRef.current = index;
      setActiveStoryIndex(index);
      setMiniStoryRound(1);
      setMiniStorySceneIndex(0);
      if (autoPlay) {
        setTimeout(() => void startMiniStoryPlayback(index, 0), 60);
      }
    },
    [stopMiniStoryPlayback, startMiniStoryPlayback]
  );

  const handleJumpToMiniStoryScene = useCallback(
    (sceneIdx: number) => {
      stopMiniStoryPlayback();
      setMiniStoryRound(1);
      setMiniStorySceneIndex(sceneIdx);
      setTimeout(() => void startMiniStoryPlayback(activeStoryIndexRef.current, sceneIdx), 60);
    },
    [stopMiniStoryPlayback, startMiniStoryPlayback]
  );

  const handleGenerateNewAiStory = useCallback(async () => {
    if (isGeneratingMiniStory) return;
    playClickSound();
    setIsGeneratingMiniStory(true);
    setMiniStoryGenMessage(null);
    try {
      const seedSentences = playlist
        .slice(0, 6)
        .map((it) => it.english)
        .filter(Boolean);
      const existingTitles = miniStoriesRef.current.map((s) => s.title);
      const existingSentences = miniStoriesRef.current
        .slice(0, 10)
        .flatMap((s) => s.scenes.map((sc) => sc.english))
        .filter(Boolean);
      const res = await requestDailyAiMiniStory({
        theme: selectedStoryGenTheme,
        seedSentences,
        existingTitles,
        existingSentences,
      });
      if (res.ok === false) {
        setMiniStoryGenMessage(res.error);
        return;
      }
      const existing = loadStoredAiMiniStories();
      const updatedAi = saveStoredAiMiniStories([res.story, ...existing]);
      const merged = getMergedMiniStories(updatedAi, dailyPack?.dateStr);
      setMiniStories(merged);
      miniStoriesRef.current = merged;
      activeStoryIndexRef.current = 0;
      setActiveStoryIndex(0);
      setMiniStoryRound(1);
      setMiniStorySceneIndex(0);
      playSuccessChime();
      setMiniStoryGenMessage(`✨ 已為你寫好新故事《${res.story.title}》並置頂！點擊播放立刻收聽`);
    } finally {
      setIsGeneratingMiniStory(false);
    }
  }, [isGeneratingMiniStory, playlist, selectedStoryGenTheme, dailyPack?.dateStr]);

  const handleGenerateBatch3Stories = useCallback(async () => {
    if (isGeneratingBatch) return;
    playClickSound();
    setIsGeneratingBatch(true);
    const topicMeta =
      STORY_BATCH_TOPICS.find((t) => t.id === selectedBatchTopic) || STORY_BATCH_TOPICS[0];
    setMiniStoryGenMessage(`🎲 正在依「${topicMeta.label}」一次連寫 3 篇全新雙語故事，請稍候…`);
    try {
      const existingTitles = miniStoriesRef.current.map((s) => s.title);
      const existingSentences = miniStoriesRef.current
        .slice(0, 12)
        .flatMap((s) => s.scenes.map((sc) => sc.english))
        .filter(Boolean);
      const res = await requestBatchAiMiniStories({
        topicId: selectedBatchTopic,
        existingTitles,
        existingSentences,
        dateStr: dailyPack?.dateStr,
      });
      if (res.ok === false) {
        setMiniStoryGenMessage(res.error);
        return;
      }
      const existing = loadStoredAiMiniStories();
      const updatedAi = saveStoredAiMiniStories([...res.stories, ...existing]);
      const merged = getMergedMiniStories(updatedAi, dailyPack?.dateStr);
      setMiniStories(merged);
      miniStoriesRef.current = merged;
      activeStoryIndexRef.current = 0;
      setActiveStoryIndex(0);
      setMiniStoryRound(1);
      setMiniStorySceneIndex(0);
      playSuccessChime();
      const titlesStr = res.stories.map((s) => `《${s.title}》`).join('、');
      setMiniStoryGenMessage(
        `🎉 已一次生成 ${res.stories.length} 篇「${topicMeta.label}」新故事並存入本機離線館：${titlesStr}`
      );
    } finally {
      setIsGeneratingBatch(false);
    }
  }, [isGeneratingBatch, selectedBatchTopic, dailyPack?.dateStr]);

  const handleToggleStoryBedtimeMode = useCallback(() => {
    const next = !isStoryBedtimeModeRef.current;
    isStoryBedtimeModeRef.current = next;
    setIsStoryBedtimeMode(next);
    if (next) {
      // 睡前 3 分鐘助眠模式：不播點擊音效，關閉電台綜合插播與 Lo-Fi，柔聲 0.68x 播完本篇即停
      isRadioMixModeRef.current = false;
      setIsRadioMixMode(false);
      stopMiniStoryPlayback();
      setIsMiniStoryMode(true);
      const targetIdx = activeStoryIndexRef.current;
      setMiniStoryRound(1);
      setMiniStorySceneIndex(0);
      setMiniStoryStepPrompt('睡前 3 分鐘模式啟動：0.68x 柔聲、無提示音，播完本篇即自動靜音停止');
      setTimeout(() => void startMiniStoryPlayback(targetIdx, 0), 60);
    } else {
      playClickSound();
      setMiniStoryStepPrompt('已結束睡前 3 分鐘模式，恢復一般雙輪連播');
    }
  }, [stopMiniStoryPlayback, startMiniStoryPlayback]);

  // ============================================================================
  // 全知識庫 6 大有聲頻道引擎（📻綜合電台 / 📅今日精選 / 🎧故事館 / 📚單字講堂 / 📖AOI有聲課 / ⭐收藏與筆記）
  // ============================================================================
  const [activeChannel, setActiveChannel] = useState<DriveAudioChannelId>('radio');
  const activeChannelRef = useRef<DriveAudioChannelId>('radio');
  activeChannelRef.current = activeChannel;

  const [vocabFilter, setVocabFilter] = useState<DriveVocabFilterId>('daily-core');
  const [vocabSearch, setVocabSearch] = useState<string>('');
  const [vocabIndex, setVocabIndex] = useState<number>(0);
  const [aoiIndex, setAoiIndex] = useState<number>(0);
  const [savedIndex, setSavedIndex] = useState<number>(0);
  const [radioIndex, setRadioIndex] = useState<number>(0);
  const [radioStorySceneIdx, setRadioStorySceneIdx] = useState<number>(0);
  const [radioQuizRevealed, setRadioQuizRevealed] = useState<boolean>(false);
  const [activeAoiTermText, setActiveAoiTermText] = useState<string>('');
  const [activeVocabVariationIdx, setActiveVocabVariationIdx] = useState<number | null>(null);
  const [kbBookmarkRevision, setKbBookmarkRevision] = useState<number>(0);

  const kbSessionRef = useRef<number>(0);
  const [kbStepPrompt, setKbStepPrompt] = useState<string>('');
  const [kbEchoCountdown, setKbEchoCountdown] = useState<number | null>(null);
  const [isSinglePreviewActive, setIsSinglePreviewActive] = useState<boolean>(false);
  const singlePreviewTokenRef = useRef<number>(0);
  const resumeAfterPreviewRef = useRef<{
    channel: Extract<DriveAudioChannelId, 'radio' | 'vocab' | 'aoi' | 'bookmarks'>;
    index: number;
  } | null>(null);

  const effectiveVocabPool = useMemo(
    () => (allVocab && allVocab.length > 0 ? allVocab : FAB_VOCAB),
    [allVocab]
  );

  const vocabTracks = useMemo(
    () =>
      buildDriveVocabTracks({
        allVocab: effectiveVocabPool,
        importedVocab,
        dailyCoreWords: dailyPack?.coreVocabWords || [],
        filter: vocabFilter,
        searchTerm: vocabSearch,
        rotationState,
        maxDailyCoreCount: 15,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      effectiveVocabPool,
      importedVocab,
      dailyPack?.coreVocabWords,
      vocabFilter,
      vocabSearch,
      customCardsTick,
      rotationState,
    ]
  );

  const radioVocabPool = useMemo(
    () =>
      buildDriveVocabTracks({
        allVocab: effectiveVocabPool,
        importedVocab,
        dailyCoreWords: dailyPack?.coreVocabWords || [],
        filter: 'all',
        rotationState,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effectiveVocabPool, importedVocab, dailyPack?.coreVocabWords, customCardsTick, rotationState]
  );

  const aoiChapters = useMemo(
    () => buildDriveAoiAudioChapters(autoArticles, rotationState),
    [autoArticles, rotationState]
  );

  const savedTracks = useMemo(
    () =>
      buildDriveSavedReviewTracks({
        bookmarkedLessons,
        allLessons: lessons,
        allVocab: effectiveVocabPool,
        srsMap,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookmarkedLessons, lessons, effectiveVocabPool, srsMap, kbBookmarkRevision, customCardsTick]
  );

  const dailyLessonsForRadio = useMemo(() => {
    const byId = new Map(lessons.map((l) => [l.id, l]));
    const ordered: Lesson[] = [];
    const seen = new Set<string>();
    if (currentDailyLessonId) {
      const homeLesson = byId.get(currentDailyLessonId);
      if (homeLesson) {
        ordered.push(homeLesson);
        seen.add(homeLesson.id);
      }
    }
    for (const id of effectiveDailyMissionIds) {
      if (seen.has(id)) continue;
      const found = byId.get(id);
      if (found) {
        ordered.push(found);
        seen.add(id);
      }
    }
    return ordered.length > 0 ? ordered : lessons;
  }, [lessons, effectiveDailyMissionIds, currentDailyLessonId]);

  const radioSegments = useMemo(
    () =>
      buildMixedRadioProgram({
        dailyLessons: dailyLessonsForRadio,
        allLessons: lessons,
        vocabTracks: radioVocabPool,
        miniStories,
        aoiChapters,
        blocks: 3,
        currentDailyLessonId,
        rotationState,
      }),
    [
      dailyLessonsForRadio,
      lessons,
      radioVocabPool,
      miniStories,
      aoiChapters,
      currentDailyLessonId,
      rotationState,
    ]
  );

  const safeVocabIndex = vocabTracks.length > 0 ? Math.min(vocabIndex, vocabTracks.length - 1) : 0;
  const safeAoiIndex = aoiChapters.length > 0 ? Math.min(aoiIndex, aoiChapters.length - 1) : 0;
  const safeSavedIndex = savedTracks.length > 0 ? Math.min(savedIndex, savedTracks.length - 1) : 0;
  const safeRadioIndex = radioSegments.length > 0 ? Math.min(radioIndex, radioSegments.length - 1) : 0;

  const vocabTracksRef = useRef(vocabTracks);
  vocabTracksRef.current = vocabTracks;
  const aoiChaptersRef = useRef(aoiChapters);
  aoiChaptersRef.current = aoiChapters;
  const savedTracksRef = useRef(savedTracks);
  savedTracksRef.current = savedTracks;
  const radioSegmentsRef = useRef(radioSegments);
  radioSegmentsRef.current = radioSegments;

  const stopKnowledgeChannelPlayback = useCallback(() => {
    kbSessionRef.current += 1;
    singlePreviewTokenRef.current += 1;
    resumeAfterPreviewRef.current = null;
    isKbPlayingRef.current = false;
    setIsKbPlaying(false);
    setIsSinglePreviewActive(false);
    setKbEchoCountdown(null);
    setActiveAoiTermText('');
    setActiveVocabVariationIdx(null);
    setRadioQuizRevealed(false);
    setLiveNowPlaying(null);
    clearSpeechQueue();
    stopLoFiRadioBed();
    pauseCarMediaSession();
  }, []);
  stopKnowledgeChannelPlaybackRef.current = stopKnowledgeChannelPlayback;

  const stopAllChannelAudio = useCallback(() => {
    stopPodcastPlaybackRef.current();
    stopKnowledgeChannelPlayback();
    stopMiniStoryPlayback();
    stopPlaybackRef.current();
    activeCommuteRef.current = null;
    setActiveCommute(null);
    setLiveNowPlaying(null);
    clearSpeechQueue();
    stopLoFiRadioBed();
  }, [stopKnowledgeChannelPlayback, stopMiniStoryPlayback]);

  // 離開駕車隨身聽時確保停止知識庫有聲頻道播音
  useEffect(() => {
    return () => {
      kbSessionRef.current += 1;
      isKbPlayingRef.current = false;
      clearSpeechQueue();
      stopLoFiRadioBed();
    };
  }, []);

  const runCountdownWithCancel = useCallback(
    async (seconds: number, label: string, isCancelled: () => boolean): Promise<boolean> => {
      if (seconds <= 0) return !isCancelled();
      if (audioCueBeepsEnabledRef.current) {
        playDriveSpeakStartCue();
      }
      const steps = Math.max(1, Math.round(seconds * 2));
      try {
        for (let s = steps; s >= 1; s -= 1) {
          if (isCancelled()) return false;
          const remaining = s / 2;
          setKbEchoCountdown(remaining);
          setKbStepPrompt(`${label}（${remaining.toFixed(1)}s）`);
          await sleepWithCancel(500, isCancelled);
        }
      } finally {
        setKbEchoCountdown(null);
      }
      return !isCancelled();
    },
    []
  );

  const kbPlaybackNavRef = useRef<{
    toggle: () => void;
    next: () => void;
    prev: () => void;
    replay: () => void;
  }>({
    toggle: () => {},
    next: () => {},
    prev: () => {},
    replay: () => {},
  });

  const startKnowledgeChannelPlayback = useCallback(
    async (
      channel: Extract<DriveAudioChannelId, 'radio' | 'vocab' | 'aoi' | 'bookmarks'>,
      startIdx: number
    ) => {
      stopMiniStoryPlayback();
      stopPlaybackRef.current();
      activeCommuteRef.current = null;
      setActiveCommute(null);
      setIsMiniStoryMode(false);
      isRadioMixModeRef.current = false;
      setIsRadioMixMode(false);

      const session = ++kbSessionRef.current;
      beginSpeechSession();
      setDriveModeAudioActive(true);
      unlockAudioContext();
      primeMobileSpeechEngine();
      startAudioKeepAlive();
      if (isLoFiRadioBedEnabled()) {
        startLoFiRadioBed();
      }

      isKbPlayingRef.current = true;
      setIsKbPlaying(true);

      const isCancelled = () =>
        kbSessionRef.current !== session || !isKbPlayingRef.current;
      const getActiveRate = () => speedMultiplierRef.current || 0.75;
      const getActiveRateLabel = () => formatDriveRateLabel(getActiveRate());
      const getActiveFollowSec = () => shadowPauseSecRef.current;

      const speakVocabTrack = async (
        track: typeof vocabTracks[number],
        maxVariations: 2 | 3 = 3,
        ownerChannel: 'vocab' | 'radio' = 'vocab',
        badgeOverride?: string
      ): Promise<boolean> => {
        if (!track || isCancelled()) return false;
        markDriveItemPlayed('vocab', track.id, radioVocabPool.length || 76);
        setActiveVocabVariationIdx(null);
        const badgeText =
          badgeOverride ||
          (track.wordVariations ? '單字講堂 · 一字多用變身' : '單字講堂 · 一字雙世界');
        updateCarMediaSession(
          {
            title: `${track.cleanWord} · ${track.translation}`,
            artist: track.wordVariations ? 'FSE 單字講堂 · 一字變身' : 'FSE 單字講堂',
            album: '全知識庫有聲電台',
          },
          {
            onPlay: () => kbPlaybackNavRef.current.toggle(),
            onPause: () => kbPlaybackNavRef.current.toggle(),
            onNext: () => kbPlaybackNavRef.current.next(),
            onPrev: () => kbPlaybackNavRef.current.prev(),
            playbackState: 'playing',
          }
        );

        syncNowPlaying({
          channel: ownerChannel,
          badge: badgeText,
          spokenText: track.cleanWord,
          displayEn: track.cleanWord,
          displayZh: track.translation,
          displayKk: track.kkPhonetic,
          displayPhonetic: track.taiwanSound,
          phase: 'en',
        });
        setKbStepPrompt(`${getActiveRateLabel()} 單字發音：${track.cleanWord}`);
        await speakAsync(track.cleanWord, 'en-US', getActiveRate(), isCancelled, 400, RADIO_VOICE_PITCH.protagonist);
        if (isCancelled()) return false;

        syncNowPlaying({
          channel: ownerChannel,
          badge: badgeText,
          spokenText: track.translation,
          displayEn: track.cleanWord,
          displayZh: track.translation,
          displayKk: track.kkPhonetic,
          displayPhonetic: track.taiwanSound,
          phase: 'zh',
        });
        setKbStepPrompt(`中文意義：${track.translation}`);
        await speakAsync(track.translation, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
        if (isCancelled()) return false;

        if (getActiveFollowSec() > 0) {
          syncNowPlaying({
            channel: ownerChannel,
            badge: badgeText,
            spokenText: track.cleanWord,
            displayEn: track.cleanWord,
            displayZh: track.translation,
            displayKk: track.kkPhonetic,
            displayPhonetic: track.taiwanSound,
            phase: 'echo',
          });
          if (!(await runCountdownWithCancel(getActiveFollowSec(), formatCuePrompt(`換你跟讀 ${track.cleanWord}`), isCancelled))) {
            return false;
          }
        }

        if (track.wordVariations && track.wordVariations.variations.length > 0) {
          const allVars = track.wordVariations.variations;
          let chosenIndices: number[] = allVars.map((_, i) => i);
          if (maxVariations === 2 && allVars.length >= 3) {
            const firstRole = allVars[0].role;
            const contrastingIdx = allVars.findIndex((v, i) => i > 0 && v.role !== firstRole);
            chosenIndices = contrastingIdx > 0 ? [0, contrastingIdx] : [0, 2];
          }

          for (let step = 0; step < chosenIndices.length; step += 1) {
            if (isCancelled()) return false;
            const origIdx = chosenIndices[step];
            const v = allVars[origIdx];
            setActiveVocabVariationIdx(origIdx);

            const coreLabel = formatWordVariationLabel(
              track.cleanWord,
              track.wordVariations.word,
              v.meaningZh
            );
            const introZh =
              step === 0
                ? `${track.wordVariations.word || track.cleanWord}，${v.audioLeadZh}`
                : `換個位置，${v.audioLeadZh}`;
            syncNowPlaying({
              channel: ownerChannel,
              badge: `${badgeText} (${step + 1}/${chosenIndices.length})`,
              spokenText: introZh,
              displayEn: v.en,
              displayZh: v.zh,
              displayKk: getSentenceKKPhonetic(v.en),
              displayPhonetic: getMandarinPhoneticFromSentence(v.en),
              narrationZh: `${v.role} · ${v.scene}：${coreLabel}`,
              phase: 'zh',
            });
            setKbStepPrompt(`[${v.role} · ${v.scene}] ${coreLabel}：${v.en}`);
            await speakAsync(introZh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
            if (isCancelled()) return false;

            syncNowPlaying({
              channel: ownerChannel,
              badge: `${badgeText} (${step + 1}/${chosenIndices.length})`,
              spokenText: v.en,
              displayEn: v.en,
              displayZh: v.zh,
              displayKk: getSentenceKKPhonetic(v.en),
              displayPhonetic: getMandarinPhoneticFromSentence(v.en),
              narrationZh: `${v.role} · ${v.scene}：${coreLabel}`,
              phase: 'en',
            });
            await speakAsync(
              v.en,
              'en-US',
              getActiveRate(),
              isCancelled,
              320,
              step % 2 === 0 ? RADIO_VOICE_PITCH.protagonist : RADIO_VOICE_PITCH.partner
            );
            if (isCancelled()) return false;

            if (getActiveFollowSec() > 0) {
              syncNowPlaying({
                channel: ownerChannel,
                badge: `${badgeText} (${step + 1}/${chosenIndices.length})`,
                spokenText: v.en,
                displayEn: v.en,
                displayZh: v.zh,
                displayKk: getSentenceKKPhonetic(v.en),
                displayPhonetic: getMandarinPhoneticFromSentence(v.en),
                narrationZh: `${v.role} · ${v.scene}`,
                phase: 'echo',
              });
              if (
                !(await runCountdownWithCancel(
                  getActiveFollowSec(),
                  formatCuePrompt(`[${v.role}] 跟唸：${v.en}`),
                  isCancelled
                ))
              ) {
                return false;
              }
            }
          }
          setActiveVocabVariationIdx(null);
        } else {
          syncNowPlaying({
            channel: ownerChannel,
            badge: `${badgeText} · 廠區用法`,
            spokenText: track.fabExample.en,
            displayEn: track.fabExample.en,
            displayZh: track.fabExample.zh || track.translation,
            displayKk: getSentenceKKPhonetic(track.fabExample.en),
            displayPhonetic: getMandarinPhoneticFromSentence(track.fabExample.en),
            narrationZh: `廠區用法 · ${track.cleanWord}（${track.translation}）`,
            phase: 'en',
          });
          setKbStepPrompt(`廠區用法 (${getActiveRateLabel()})：${track.fabExample.en}`);
          await speakAsync('廠區用法', 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
          if (isCancelled()) return false;
          await speakAsync(track.fabExample.en, 'en-US', getActiveRate(), isCancelled, 400, RADIO_VOICE_PITCH.protagonist);
          if (isCancelled()) return false;
          if (track.fabExample.zh) {
            await speakAsync(track.fabExample.zh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
            if (isCancelled()) return false;
          }

          if (track.lifeExample) {
            syncNowPlaying({
              channel: ownerChannel,
              badge: `${badgeText} · 生活用法`,
              spokenText: track.lifeExample.en,
              displayEn: track.lifeExample.en,
              displayZh: track.lifeExample.zh || track.translation,
              displayKk: getSentenceKKPhonetic(track.lifeExample.en),
              displayPhonetic: getMandarinPhoneticFromSentence(track.lifeExample.en),
              narrationZh: `生活用法 · ${track.cleanWord}（${track.translation}）`,
              phase: 'en',
            });
            setKbStepPrompt(`生活用法 (${getActiveRateLabel()})：${track.lifeExample.en}`);
            await speakAsync('生活用法', 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
            if (isCancelled()) return false;
            await speakAsync(track.lifeExample.en, 'en-US', getActiveRate(), isCancelled, 400, RADIO_VOICE_PITCH.partner);
            if (isCancelled()) return false;
            if (track.lifeExample.zh) {
              await speakAsync(track.lifeExample.zh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
              if (isCancelled()) return false;
            }
          }
        }

        syncNowPlaying({
          channel: ownerChannel,
          badge: badgeText,
          spokenText: track.cleanWord,
          displayEn: track.cleanWord,
          displayZh: track.translation,
          displayKk: track.kkPhonetic,
          displayPhonetic: track.taiwanSound,
          phase: 'en',
        });
        setKbStepPrompt(`${getActiveRateLabel()} 定型重播：${track.cleanWord}`);
        await speakAsync(track.cleanWord, 'en-US', getActiveRate(), isCancelled, 350, RADIO_VOICE_PITCH.protagonist);
        if (isCancelled()) return false;
        if (audioCueBeepsEnabledRef.current) playDriveStepEndCue();
        return true;
      };

      const speakAoiChapter = async (
        chapter: typeof aoiChapters[number],
        ownerChannel: 'aoi' | 'radio' = 'aoi',
        badgeOverride?: string
      ): Promise<boolean> => {
        if (!chapter || isCancelled()) return false;
        markDriveItemPlayed('aoi', chapter.id, aoiChaptersRef.current.length || 50);
        const badgeText = badgeOverride || `AOI 有聲課 · ${chapter.sourceBadge}`;
        updateCarMediaSession(
          {
            title: chapter.chapterTitle,
            artist: `FSE ${chapter.sourceBadge}`,
            album: 'AOI 有聲課',
          },
          {
            onPlay: () => kbPlaybackNavRef.current.toggle(),
            onPause: () => kbPlaybackNavRef.current.toggle(),
            onNext: () => kbPlaybackNavRef.current.next(),
            onPrev: () => kbPlaybackNavRef.current.prev(),
            playbackState: 'playing',
          }
        );

        setActiveAoiTermText('');
        syncNowPlaying({
          channel: ownerChannel,
          badge: badgeText,
          spokenText: `${chapter.chapterTitle}。${chapter.zhNarration}`,
          displayEn: chapter.exampleEn || chapter.keyTerms[0]?.en || chapter.chapterTitle,
          displayZh: chapter.chapterTitle,
          narrationZh: chapter.zhNarration,
          phase: 'narration',
        });
        setKbStepPrompt(`中文說書導讀：${chapter.chapterTitle}`);
        await speakAsync(
          `${chapter.chapterTitle}。${chapter.zhNarration}`,
          'zh-TW',
          1.0,
          isCancelled,
          400,
          RADIO_VOICE_PITCH.host
        );
        if (isCancelled()) return false;

        const termsToSpeak = chapter.keyTerms.slice(0, 3);
        for (const term of termsToSpeak) {
          if (isCancelled()) return false;
          setActiveAoiTermText(term.en);
          syncNowPlaying({
            channel: ownerChannel,
            badge: `${badgeText} · 關鍵術語`,
            spokenText: term.spokenEn || term.en,
            displayEn: term.en,
            displayZh: term.zh || chapter.chapterTitle,
            displayKk: getSentenceKKPhonetic(term.en),
            displayPhonetic: getMandarinPhoneticFromSentence(term.en),
            narrationZh: chapter.chapterTitle,
            phase: 'en',
          });
          setKbStepPrompt(`${getActiveRateLabel()} 英文術語：${term.en}（${term.zh}）`);
          await speakAsync(
            term.spokenEn || term.en,
            'en-US',
            getActiveRate(),
            isCancelled,
            400,
            RADIO_VOICE_PITCH.protagonist
          );
          if (isCancelled()) return false;
          if (term.zh) {
            await speakAsync(term.zh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
            if (isCancelled()) return false;
          }
        }

        if (chapter.exampleEn) {
          setActiveAoiTermText(chapter.exampleEn);
          syncNowPlaying({
            channel: ownerChannel,
            badge: `${badgeText} · 現場例句`,
            spokenText: chapter.exampleEn,
            displayEn: chapter.exampleEn,
            displayZh: chapter.chapterTitle,
            displayKk: getSentenceKKPhonetic(chapter.exampleEn),
            displayPhonetic: getMandarinPhoneticFromSentence(chapter.exampleEn),
            narrationZh: chapter.zhNarration,
            phase: 'en',
          });
          setKbStepPrompt(`${getActiveRateLabel()} 現場例句：${chapter.exampleEn}`);
          await speakAsync(
            chapter.exampleEn,
            'en-US',
            getActiveRate(),
            isCancelled,
            350,
            RADIO_VOICE_PITCH.protagonist
          );
          if (isCancelled()) return false;
          if (
            getActiveFollowSec() > 0 &&
            !(await runCountdownWithCancel(
              getActiveFollowSec(),
              formatCuePrompt('換你跟讀關鍵句'),
              isCancelled
            ))
          ) {
            return false;
          }
        } else if (termsToSpeak[0]) {
          if (
            getActiveFollowSec() > 0 &&
            !(await runCountdownWithCancel(
              getActiveFollowSec(),
              formatCuePrompt(`換你跟讀 ${termsToSpeak[0].en}`),
              isCancelled
            ))
          ) {
            return false;
          }
        }

        setActiveAoiTermText('');
        if (audioCueBeepsEnabledRef.current) playDriveStepEndCue();
        return true;
      };

      try {
        if (channel === 'vocab') {
          let idx = Math.max(0, startIdx);
          while (!isCancelled()) {
            const list = vocabTracksRef.current;
            if (list.length === 0) break;
            idx = idx % list.length;
            setVocabIndex(idx);
            const ok = await speakVocabTrack(list[idx], 3, 'vocab');
            if (!ok || isCancelled()) break;
            await sleepWithCancel(450, isCancelled);
            if (stopAfterRoundRef.current && idx >= list.length - 1) {
              stopAfterRoundRef.current = false;
              setCommuteTimerOption('off');
              playSuccessChime();
              setBookmarkToast('本輪單字講堂已播畢，通勤定時自動停播');
              break;
            }
            idx += 1;
          }
        } else if (channel === 'aoi') {
          let idx = Math.max(0, startIdx);
          while (!isCancelled()) {
            const list = aoiChaptersRef.current;
            if (list.length === 0) break;
            idx = idx % list.length;
            setAoiIndex(idx);
            const ok = await speakAoiChapter(list[idx], 'aoi');
            if (!ok || isCancelled()) break;
            await sleepWithCancel(550, isCancelled);
            if (stopAfterRoundRef.current && idx >= list.length - 1) {
              stopAfterRoundRef.current = false;
              setCommuteTimerOption('off');
              playSuccessChime();
              setBookmarkToast('本輪 AOI 有聲課已播畢，通勤定時自動停播');
              break;
            }
            idx += 1;
          }
        } else if (channel === 'bookmarks') {
          let idx = Math.max(0, startIdx);
          while (!isCancelled()) {
            const list = savedTracksRef.current;
            if (list.length === 0) break;
            idx = idx % list.length;
            setSavedIndex(idx);
            const item = list[idx];
            const cleanBadge = item.badge.replace(/^[★⭐]\s*/, '');
            updateCarMediaSession(
              {
                title: item.english,
                artist: cleanBadge,
                album: 'FSE 收藏與筆記',
              },
              {
                onPlay: () => kbPlaybackNavRef.current.toggle(),
                onPause: () => kbPlaybackNavRef.current.toggle(),
                onNext: () => kbPlaybackNavRef.current.next(),
                onPrev: () => kbPlaybackNavRef.current.prev(),
                playbackState: 'playing',
              }
            );

            syncNowPlaying({
              channel: 'bookmarks',
              badge: `收藏與筆記 · ${cleanBadge}`,
              spokenText: item.chinese,
              displayEn: item.english,
              displayZh: item.chinese,
              displayKk: getSentenceKKPhonetic(item.english),
              displayPhonetic: getMandarinPhoneticFromSentence(item.english),
              noteZh: item.noteZh,
              phase: 'zh',
            });
            setKbStepPrompt(`${cleanBadge}：${item.title}`);
            await speakAsync(item.chinese, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
            if (isCancelled()) break;

            syncNowPlaying({
              channel: 'bookmarks',
              badge: `收藏與筆記 · ${cleanBadge}`,
              spokenText: item.english,
              displayEn: item.english,
              displayZh: item.chinese,
              displayKk: getSentenceKKPhonetic(item.english),
              displayPhonetic: getMandarinPhoneticFromSentence(item.english),
              noteZh: item.noteZh,
              phase: 'en',
            });
            setKbStepPrompt(`${getActiveRateLabel()} 溫和強化：${item.english}`);
            await speakAsync(item.english, 'en-US', getActiveRate(), isCancelled, 400, RADIO_VOICE_PITCH.protagonist);
            if (isCancelled()) break;

            if (item.noteZh) {
              syncNowPlaying({
                channel: 'bookmarks',
                badge: `收藏與筆記 · 交接提醒`,
                spokenText: `筆記提醒：${item.noteZh}`,
                displayEn: item.english,
                displayZh: item.chinese,
                noteZh: item.noteZh,
                narrationZh: `我的交接筆記：${item.noteZh}`,
                phase: 'narration',
              });
              setKbStepPrompt(`我的交接筆記：${item.noteZh}`);
              await speakAsync(`筆記提醒：${item.noteZh}`, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
              if (isCancelled()) break;
            }
            if (
              getActiveFollowSec() > 0 &&
              !(await runCountdownWithCancel(getActiveFollowSec(), formatCuePrompt('開口跟讀強化'), isCancelled))
            ) {
              break;
            }

            syncNowPlaying({
              channel: 'bookmarks',
              badge: `收藏與筆記 · ${cleanBadge}`,
              spokenText: item.english,
              displayEn: item.english,
              displayZh: item.chinese,
              displayKk: getSentenceKKPhonetic(item.english),
              displayPhonetic: getMandarinPhoneticFromSentence(item.english),
              noteZh: item.noteZh,
              phase: 'en',
            });
            setKbStepPrompt(`${getActiveRateLabel()} 定型重播：${item.english}`);
            await speakAsync(item.english, 'en-US', getActiveRate(), isCancelled, 380, RADIO_VOICE_PITCH.protagonist);
            if (isCancelled()) break;
            if (audioCueBeepsEnabledRef.current) playDriveStepEndCue();
            await sleepWithCancel(450, isCancelled);
            if (stopAfterRoundRef.current && idx >= list.length - 1) {
              stopAfterRoundRef.current = false;
              setCommuteTimerOption('off');
              playSuccessChime();
              setBookmarkToast('本輪收藏與筆記已播畢，通勤定時自動停播');
              break;
            }
            idx += 1;
          }
        } else if (channel === 'radio') {
          let idx = Math.max(0, startIdx);
          if (idx === 0 && audioCueBeepsEnabledRef.current) {
            playRadioOpeningJingle();
            await sleepWithCancel(520, isCancelled);
          }
          while (!isCancelled()) {
            const list = radioSegmentsRef.current;
            if (list.length === 0) break;
            idx = idx % list.length;
            setRadioIndex(idx);
            const seg = list[idx];

            if (seg.playTransitionCue && audioCueBeepsEnabledRef.current) {
              playRadioSceneTransitionCue();
              await sleepWithCancel(420, isCancelled);
            }
            if (isCancelled()) break;

            if (seg.hostIntroZh) {
              const previewEn =
                seg.lesson?.english_sentence ||
                seg.vocabTrack?.cleanWord ||
                seg.miniStory?.title ||
                seg.aoiChapter?.exampleEn ||
                'FSE Radio';
              syncNowPlaying({
                channel: 'radio',
                badge: seg.segmentBadge,
                spokenText: seg.hostIntroZh,
                displayEn: String(previewEn),
                displayZh: seg.hostIntroZh,
                narrationZh: seg.hostIntroZh,
                phase: 'host',
              });
              setKbStepPrompt(`主持人：${seg.hostIntroZh}`);
              await speakAsync(seg.hostIntroZh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
              if (isCancelled()) break;
            }

            if (seg.kind === 'daily-sentence' && seg.lesson) {
              markDriveItemPlayed('lesson', seg.lesson.id, lessons.length || 129);
              const en = String(seg.lesson.english_sentence ?? '');
              const zh = String(seg.lesson.chinese_translation ?? '');
              const kk = getSentenceKKPhonetic(en);
              const ph = getMandarinPhoneticFromSentence(en, seg.lesson.phonetic_taiwan);
              updateCarMediaSession(
                {
                  title: en,
                  artist: seg.segmentBadge,
                  album: 'FSE 綜合電台',
                },
                {
                  onPlay: () => kbPlaybackNavRef.current.toggle(),
                  onPause: () => kbPlaybackNavRef.current.toggle(),
                  onNext: () => kbPlaybackNavRef.current.next(),
                  onPrev: () => kbPlaybackNavRef.current.prev(),
                  playbackState: 'playing',
                }
              );
              if (isSelfTalkLesson(seg.lesson)) {
                const selfTalkIntro = '試著跟著現在的動作，用英文轉播給自己聽！';
                syncNowPlaying({
                  channel: 'radio',
                  badge: seg.segmentBadge,
                  spokenText: selfTalkIntro,
                  displayEn: en,
                  displayZh: zh,
                  displayKk: kk,
                  displayPhonetic: ph,
                  narrationZh: selfTalkIntro,
                  phase: 'host',
                });
                setKbStepPrompt(`自言自語實況：${selfTalkIntro}`);
                await speakAsync(selfTalkIntro, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
                if (isCancelled()) break;
              }
              syncNowPlaying({
                channel: 'radio',
                badge: seg.segmentBadge,
                spokenText: en,
                displayEn: en,
                displayZh: zh,
                displayKk: kk,
                displayPhonetic: ph,
                phase: 'en',
              });
              setKbStepPrompt(`今日特訓 ${getActiveRateLabel()}：${en}`);
              await speakAsync(en, 'en-US', getActiveRate(), isCancelled, 400, RADIO_VOICE_PITCH.protagonist);
              if (isCancelled()) break;

              syncNowPlaying({
                channel: 'radio',
                badge: seg.segmentBadge,
                spokenText: zh,
                displayEn: en,
                displayZh: zh,
                displayKk: kk,
                displayPhonetic: ph,
                phase: 'zh',
              });
              setKbStepPrompt(`中文句意：${zh}`);
              await speakAsync(zh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
              if (isCancelled()) break;

              if (getActiveFollowSec() > 0) {
                syncNowPlaying({
                  channel: 'radio',
                  badge: seg.segmentBadge,
                  spokenText: en,
                  displayEn: en,
                  displayZh: zh,
                  displayKk: kk,
                  displayPhonetic: ph,
                  phase: 'echo',
                });
                if (!(await runCountdownWithCancel(getActiveFollowSec(), formatCuePrompt('開口跟讀今日新句'), isCancelled))) break;
              }

              syncNowPlaying({
                channel: 'radio',
                badge: seg.segmentBadge,
                spokenText: en,
                displayEn: en,
                displayZh: zh,
                displayKk: kk,
                displayPhonetic: ph,
                phase: 'en',
              });
              setKbStepPrompt(`${getActiveRateLabel()} 定型重播：${en}`);
              await speakAsync(en, 'en-US', getActiveRate(), isCancelled, 340, RADIO_VOICE_PITCH.protagonist);
              if (isCancelled()) break;
            } else if (seg.kind === 'vocab-spot' && seg.vocabTrack) {
              const ok = await speakVocabTrack(seg.vocabTrack, 2, 'radio', seg.segmentBadge);
              if (!ok || isCancelled()) break;
            } else if (seg.kind === 'mini-story' && seg.miniStory) {
              markDriveItemPlayed('story', seg.miniStory.id, miniStoriesRef.current.length || 44);
              updateCarMediaSession(
                {
                  title: seg.miniStory.title,
                  artist: seg.segmentBadge,
                  album: 'FSE 綜合電台',
                },
                {
                  onPlay: () => kbPlaybackNavRef.current.toggle(),
                  onPause: () => kbPlaybackNavRef.current.toggle(),
                  onNext: () => kbPlaybackNavRef.current.next(),
                  onPrev: () => kbPlaybackNavRef.current.prev(),
                  playbackState: 'playing',
                }
              );
              for (let sIdx = 0; sIdx < seg.miniStory.scenes.length; sIdx += 1) {
                if (isCancelled()) break;
                setRadioStorySceneIdx(sIdx);
                const scene = seg.miniStory.scenes[sIdx];
                const adapted = getAdaptedSceneDetails(scene, storyProtagonistRef.current);
                const sceneLabel = `第 ${sIdx + 1}/${seg.miniStory.scenes.length} 幕`;
                syncNowPlaying({
                  channel: 'radio',
                  badge: `${seg.segmentBadge} · ${seg.miniStory.title}`,
                  spokenText: scene.narrationZh,
                  displayEn: adapted.english,
                  displayZh: adapted.chinese,
                  displayKk: adapted.kk,
                  displayPhonetic: adapted.phonetic,
                  narrationZh: scene.narrationZh,
                  storySceneLabel: sceneLabel,
                  phase: 'narration',
                });
                setKbStepPrompt(`${sceneLabel}：${scene.narrationZh}`);
                await speakAsync(scene.narrationZh, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
                if (isCancelled()) break;

                syncNowPlaying({
                  channel: 'radio',
                  badge: `${seg.segmentBadge} · ${seg.miniStory.title}`,
                  spokenText: adapted.english,
                  displayEn: adapted.english,
                  displayZh: adapted.chinese,
                  displayKk: adapted.kk,
                  displayPhonetic: adapted.phonetic,
                  narrationZh: scene.narrationZh,
                  storySceneLabel: sceneLabel,
                  phase: 'en',
                });
                setKbStepPrompt(`故事英文 (${getActiveRateLabel()})：${adapted.english}`);
                await speakAsync(adapted.english, 'en-US', getActiveRate(), isCancelled, 350, RADIO_VOICE_PITCH.protagonist);
                if (isCancelled()) break;

                if (getActiveFollowSec() > 0) {
                  syncNowPlaying({
                    channel: 'radio',
                    badge: `${seg.segmentBadge} · ${seg.miniStory.title}`,
                    spokenText: adapted.english,
                    displayEn: adapted.english,
                    displayZh: adapted.chinese,
                    displayKk: adapted.kk,
                    displayPhonetic: adapted.phonetic,
                    narrationZh: scene.narrationZh,
                    storySceneLabel: sceneLabel,
                    phase: 'echo',
                  });
                  if (!(await runCountdownWithCancel(getActiveFollowSec(), formatCuePrompt('跟讀這幕英文'), isCancelled))) break;
                }
              }
              setRadioStorySceneIdx(0);
              if (isCancelled()) break;
            } else if (seg.kind === 'aoi-brief' && seg.aoiChapter) {
              const ok = await speakAoiChapter(seg.aoiChapter, 'radio', seg.segmentBadge);
              if (!ok || isCancelled()) break;
            } else if (seg.kind === 'copilot-quiz' && seg.quizPromptZh && seg.quizAnswerEn) {
              if (seg.lesson) markDriveItemPlayed('lesson', seg.lesson.id, lessons.length || 129);
              setRadioQuizRevealed(false);
              updateCarMediaSession(
                {
                  title: `快問快答：${seg.quizPromptZh}`,
                  artist: seg.segmentBadge,
                  album: 'FSE 綜合電台',
                },
                {
                  onPlay: () => kbPlaybackNavRef.current.toggle(),
                  onPause: () => kbPlaybackNavRef.current.toggle(),
                  onNext: () => kbPlaybackNavRef.current.next(),
                  onPrev: () => kbPlaybackNavRef.current.prev(),
                  playbackState: 'playing',
                }
              );
              const qSpoken = `請問，${seg.quizPromptZh}，英文怎麼說？`;
              syncNowPlaying({
                channel: 'radio',
                badge: seg.segmentBadge,
                spokenText: qSpoken,
                displayEn: seg.quizAnswerEn,
                displayZh: seg.quizPromptZh,
                narrationZh: '聽完中文直接說出英文',
                phase: 'quiz',
                hideEnglish: true,
              });
              setKbStepPrompt(`副駕提問：「${seg.quizPromptZh}」英文怎麼說？`);
              await speakAsync(qSpoken, 'zh-TW', 1.0, isCancelled, 400, RADIO_VOICE_PITCH.host);
              if (isCancelled()) break;
              const quizThinkSec = getActiveFollowSec() > 0 ? getActiveFollowSec() : 3;
              if (!(await runCountdownWithCancel(quizThinkSec, formatCuePrompt('搶答倒數'), isCancelled))) break;

              setRadioQuizRevealed(true);
              syncNowPlaying({
                channel: 'radio',
                badge: `${seg.segmentBadge} · 正解揭曉`,
                spokenText: seg.quizAnswerEn,
                displayEn: seg.quizAnswerEn,
                displayZh: seg.quizPromptZh,
                displayKk: getSentenceKKPhonetic(seg.quizAnswerEn),
                displayPhonetic: getMandarinPhoneticFromSentence(seg.quizAnswerEn),
                phase: 'answer',
                hideEnglish: false,
              });
              setKbStepPrompt(`正解揭曉 (${getActiveRateLabel()})：${seg.quizAnswerEn}`);
              await speakAsync(seg.quizAnswerEn, 'en-US', getActiveRate(), isCancelled, 350, RADIO_VOICE_PITCH.protagonist);
              if (isCancelled()) break;
              await speakAsync(seg.quizAnswerEn, 'en-US', getActiveRate(), isCancelled, 380, RADIO_VOICE_PITCH.partner);
              if (isCancelled()) break;
              recordSentenceHeard(12);
              setRadioQuizRevealed(false);
            } else if (seg.kind === 'chinglish-quiz' && seg.chinglishQuiz) {
              const itemQ = seg.chinglishQuiz;
              markDriveItemPlayed('chinglish', itemQ.id, 12);
              setRadioQuizRevealed(false);
              updateCarMediaSession(
                {
                  title: `中式英文抓錯：${itemQ.promptZh}`,
                  artist: seg.segmentBadge,
                  album: 'FSE 綜合電台',
                },
                {
                  onPlay: () => kbPlaybackNavRef.current.toggle(),
                  onPause: () => kbPlaybackNavRef.current.toggle(),
                  onNext: () => kbPlaybackNavRef.current.next(),
                  onPrev: () => kbPlaybackNavRef.current.prev(),
                  playbackState: 'playing',
                }
              );
              const quizThinkSec = getActiveFollowSec() > 0 ? getActiveFollowSec() : 3;
              syncNowPlaying({
                channel: 'radio',
                badge: seg.segmentBadge,
                spokenText: itemQ.promptZh,
                displayEn: itemQ.wrongLiteralEn,
                displayZh: `${itemQ.promptZh}（別直譯：${itemQ.wrongLiteralEn}）`,
                narrationZh: `想一想老外會怎麼說？（${quizThinkSec} 秒後揭曉）`,
                phase: 'quiz',
                hideEnglish: false,
              });
              setKbStepPrompt(`中式英文抓錯：「${itemQ.promptZh}」別說 ${itemQ.wrongLiteralEn}`);
              await speakAsync(`想說${itemQ.promptZh}，別直譯成`, 'zh-TW', 1.0, isCancelled, 220, RADIO_VOICE_PITCH.host);
              if (isCancelled()) break;
              await speakAsync(itemQ.wrongLiteralEn, 'en-US', getActiveRate(), isCancelled, 300, RADIO_VOICE_PITCH.partner);
              if (isCancelled()) break;
              if (!(await runCountdownWithCancel(quizThinkSec, formatCuePrompt('想想地道說法'), isCancelled))) break;

              setRadioQuizRevealed(true);
              syncNowPlaying({
                channel: 'radio',
                badge: `${seg.segmentBadge} · 地道正解`,
                spokenText: itemQ.nativeEn,
                displayEn: itemQ.nativeEn,
                displayZh: itemQ.exampleZh,
                displayKk: getSentenceKKPhonetic(itemQ.nativeEn),
                displayPhonetic: getMandarinPhoneticFromSentence(itemQ.nativeEn),
                narrationZh: itemQ.whyWrongZh,
                phase: 'answer',
                hideEnglish: false,
              });
              setKbStepPrompt(`地道正解 (${getActiveRateLabel()})：${itemQ.nativeEn} — ${itemQ.whyWrongZh}`);
              await speakAsync('應該說', 'zh-TW', 1.0, isCancelled, 200, RADIO_VOICE_PITCH.host);
              if (isCancelled()) break;
              await speakAsync(itemQ.nativeEn, 'en-US', getActiveRate(), isCancelled, 320, RADIO_VOICE_PITCH.protagonist);
              if (isCancelled()) break;
              await speakAsync(itemQ.exampleEn, 'en-US', getActiveRate(), isCancelled, 360, RADIO_VOICE_PITCH.protagonist);
              if (isCancelled()) break;
              if (audioCueBeepsEnabledRef.current) {
                playSoftFollowDing();
              }
              if (
                getActiveFollowSec() > 0 &&
                !(await runCountdownWithCancel(getActiveFollowSec(), formatCuePrompt('跟讀正確說法'), isCancelled))
              ) {
                break;
              }
              recordSentenceHeard(16);
              setRadioQuizRevealed(false);
            }

            await sleepWithCancel(420, isCancelled);
            if (stopAfterRoundRef.current && idx >= list.length - 1) {
              stopAfterRoundRef.current = false;
              setCommuteTimerOption('off');
              playSuccessChime();
              setBookmarkToast('本輪綜合電台已播畢，通勤定時自動停播');
              break;
            }
            idx += 1;
          }
        }
      } finally {
        if (kbSessionRef.current === session) {
          isKbPlayingRef.current = false;
          setIsKbPlaying(false);
          setKbEchoCountdown(null);
          setActiveAoiTermText('');
          setActiveVocabVariationIdx(null);
          setLiveNowPlaying(null);
          stopLoFiRadioBed();
        }
      }
    },
    [
      stopMiniStoryPlayback,
      runCountdownWithCancel,
      syncNowPlaying,
      formatCuePrompt,
    ]
  );

  const getActiveKbIndexAndLength = useCallback(() => {
    const ch = activeChannelRef.current;
    if (ch === 'radio') return { idx: safeRadioIndex, len: radioSegmentsRef.current.length };
    if (ch === 'vocab') return { idx: safeVocabIndex, len: vocabTracksRef.current.length };
    if (ch === 'aoi') return { idx: safeAoiIndex, len: aoiChaptersRef.current.length };
    if (ch === 'bookmarks') return { idx: safeSavedIndex, len: savedTracksRef.current.length };
    return { idx: 0, len: 0 };
  }, [safeRadioIndex, safeVocabIndex, safeAoiIndex, safeSavedIndex]);

  const setActiveKbIndex = useCallback((ch: DriveAudioChannelId, nextIdx: number) => {
    if (ch === 'radio') setRadioIndex(nextIdx);
    else if (ch === 'vocab') setVocabIndex(nextIdx);
    else if (ch === 'aoi') setAoiIndex(nextIdx);
    else if (ch === 'bookmarks') setSavedIndex(nextIdx);
  }, []);

  const handleKbTogglePlayPause = useCallback(() => {
    const ch = activeChannelRef.current;
    if (ch !== 'radio' && ch !== 'vocab' && ch !== 'aoi' && ch !== 'bookmarks') return;
    if (isKbPlayingRef.current) {
      stopKnowledgeChannelPlayback();
      return;
    }
    const { idx } = getActiveKbIndexAndLength();
    void startKnowledgeChannelPlayback(ch, idx);
  }, [stopKnowledgeChannelPlayback, getActiveKbIndexAndLength, startKnowledgeChannelPlayback]);

  const handleKbStepNav = useCallback(
    (delta: number) => {
      const ch = activeChannelRef.current;
      if (ch !== 'radio' && ch !== 'vocab' && ch !== 'aoi' && ch !== 'bookmarks') return;
      const { idx, len } = getActiveKbIndexAndLength();
      if (len === 0) return;
      const nextIdx = (idx + delta + len) % len;
      const wasPlaying = isKbPlayingRef.current;
      stopKnowledgeChannelPlayback();
      setActiveKbIndex(ch, nextIdx);
      if (wasPlaying) {
        setTimeout(() => void startKnowledgeChannelPlayback(ch, nextIdx), 55);
      }
    },
    [getActiveKbIndexAndLength, stopKnowledgeChannelPlayback, setActiveKbIndex, startKnowledgeChannelPlayback]
  );

  const handleKbReplay = useCallback(() => {
    const ch = activeChannelRef.current;
    if (ch !== 'radio' && ch !== 'vocab' && ch !== 'aoi' && ch !== 'bookmarks') return;
    const { idx } = getActiveKbIndexAndLength();
    stopKnowledgeChannelPlayback();
    setTimeout(() => void startKnowledgeChannelPlayback(ch, idx), 55);
  }, [getActiveKbIndexAndLength, stopKnowledgeChannelPlayback, startKnowledgeChannelPlayback]);

  kbPlaybackNavRef.current = {
    toggle: handleKbTogglePlayPause,
    next: () => handleKbStepNav(1),
    prev: () => handleKbStepNav(-1),
    replay: handleKbReplay,
  };

  const handleMarkCurrentKnowledgeReview = useCallback(() => {
    const ch = activeChannelRef.current;
    playDriveMarkReviewCue();

    const showReviewToast = (msg: string) => {
      setBookmarkToast(msg);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setBookmarkToast(null), 2600);
    };

    if (ch === 'vocab') {
      const tr = vocabTracksRef.current[safeVocabIndex];
      if (!tr) return;
      const { marked } = toggleDriveMarkedKbItem({
        id: `hud-vocab-${tr.id}`,
        kind: 'bookmark-vocab',
        title: `${tr.cleanWord} · ${tr.translation}`,
        english: tr.fabExample.en || tr.cleanWord,
        chinese: `${tr.translation}（${tr.fabExample.zh}）`,
        badge: '⭐ HUD 標記單字',
        sourceRefId: tr.id,
      });
      setKbBookmarkRevision((r) => r + 1);
      showReviewToast(
        marked
          ? `已將單字「${tr.cleanWord}」收進「收藏與筆記」待複習！`
          : `已從待複習移除單字「${tr.cleanWord}」`
      );
      return;
    }

    if (ch === 'aoi') {
      const chap = aoiChaptersRef.current[safeAoiIndex];
      if (!chap) return;
      const { marked } = toggleDriveMarkedKbItem({
        id: `hud-aoi-${chap.id}`,
        kind: 'bookmark-aoi',
        title: chap.chapterTitle,
        english: chap.exampleEn || chap.keyTerms[0]?.en || chap.chapterTitle,
        chinese: chap.chapterTitle,
        badge: `HUD 標記 ${chap.sourceBadge}`,
        sourceRefId: chap.id,
      });
      setKbBookmarkRevision((r) => r + 1);
      showReviewToast(
        marked
          ? `已將「${chap.chapterTitle}」收進「收藏與筆記」待複習！`
          : `已從待複習移除「${chap.chapterTitle}」`
      );
      return;
    }

    if (ch === 'radio') {
      const seg = radioSegmentsRef.current[safeRadioIndex];
      if (!seg) return;
      if (seg.vocabTrack) {
        const tr = seg.vocabTrack;
        toggleDriveMarkedKbItem({
          id: `hud-vocab-${tr.id}`,
          kind: 'bookmark-vocab',
          title: `${tr.cleanWord} · ${tr.translation}`,
          english: tr.fabExample.en || tr.cleanWord,
          chinese: `${tr.translation}（${tr.fabExample.zh}）`,
          badge: 'HUD 標記單字',
          sourceRefId: tr.id,
        });
        setKbBookmarkRevision((r) => r + 1);
        showReviewToast(`已將電台單字「${tr.cleanWord}」加入收藏待複習！`);
      } else if (seg.aoiChapter) {
        const chap = seg.aoiChapter;
        toggleDriveMarkedKbItem({
          id: `hud-aoi-${chap.id}`,
          kind: 'bookmark-aoi',
          title: chap.chapterTitle,
          english: chap.exampleEn || chap.chapterTitle,
          chinese: chap.chapterTitle,
          badge: `HUD 標記 ${chap.sourceBadge}`,
          sourceRefId: chap.id,
        });
        setKbBookmarkRevision((r) => r + 1);
        showReviewToast(`已將「${chap.chapterTitle}」加入收藏待複習！`);
      } else if (seg.lesson) {
        const { map: nextMap } = rateLessonMemory(seg.lesson.id, 'hard');
        setSrsMap(nextMap);
        if (onToggleBookmark && !bookmarkedLessons.some((b) => b.id === seg.lesson!.id)) {
          onToggleBookmark(seg.lesson);
        }
        setKbBookmarkRevision((r) => r + 1);
        showReviewToast(`已將電台句型標記待複習並收進「收藏與筆記」！`);
      }
      return;
    }

    if (ch === 'bookmarks') {
      const tr = savedTracksRef.current[safeSavedIndex];
      if (tr?.lessonId) {
        const { map: nextMap } = rateLessonMemory(tr.lessonId, 'hard');
        setSrsMap(nextMap);
      }
      showReviewToast('已優先排入下一輪重點複習！');
      return;
    }

    handleQuickRateCurrent('hard');
  }, [
    safeVocabIndex,
    safeAoiIndex,
    safeRadioIndex,
    safeSavedIndex,
    onToggleBookmark,
    bookmarkedLessons,
    handleQuickRateCurrent,
  ]);

  const isCurrentKbItemMarked = useMemo(() => {
    void kbBookmarkRevision;
    if (activeChannel === 'vocab') {
      const tr = vocabTracks[safeVocabIndex];
      return tr ? isDriveMarkedKbItem(`hud-vocab-${tr.id}`) : false;
    }
    if (activeChannel === 'aoi') {
      const chap = aoiChapters[safeAoiIndex];
      return chap ? isDriveMarkedKbItem(`hud-aoi-${chap.id}`) : false;
    }
    if (activeChannel === 'radio') {
      const seg = radioSegments[safeRadioIndex];
      if (seg?.vocabTrack) return isDriveMarkedKbItem(`hud-vocab-${seg.vocabTrack.id}`);
      if (seg?.aoiChapter) return isDriveMarkedKbItem(`hud-aoi-${seg.aoiChapter.id}`);
      if (seg?.lesson) return srsMap[seg.lesson.id]?.lastRating === 'hard';
    }
    if (activeChannel === 'bookmarks') return true;
    return currentItem ? srsMap[currentItem.lessonId]?.lastRating === 'hard' : false;
  }, [
    kbBookmarkRevision,
    activeChannel,
    vocabTracks,
    safeVocabIndex,
    aoiChapters,
    safeAoiIndex,
    radioSegments,
    safeRadioIndex,
    srsMap,
    currentItem,
  ]);

  const switchAudioChannel = useCallback(
    (nextChannel: DriveAudioChannelId, options?: { autoPlay?: boolean; targetIndex?: number }) => {
      // 切換頻道一律先呼叫全通道停音，並清除殘留焦點提示框，絕不讓雙音軌重疊
      (document.activeElement as HTMLElement | null)?.blur?.();
      stopAllChannelAudio();
      activeChannelRef.current = nextChannel;
      setActiveChannel(nextChannel);
      setKbStepPrompt('');

      if (nextChannel === 'stories') {
        isRadioMixModeRef.current = false;
        setIsRadioMixMode(false);
        setIsMiniStoryMode(true);
        if (options?.autoPlay) {
          setTimeout(() => void startMiniStoryPlayback(activeStoryIndexRef.current, 0), 70);
        }
        return;
      }

      setIsMiniStoryMode(false);
      isRadioMixModeRef.current = false;
      setIsRadioMixMode(false);

      if (nextChannel === 'daily') {
        setSelectedCategory('today_pack');
        currentIndexRef.current = 0;
        setCurrentIndex(0);
        if (options?.autoPlay) {
          scheduleDelayedStart(0);
        }
        return;
      }

      const startIdx = typeof options?.targetIndex === 'number' ? options.targetIndex : 0;
      if (typeof options?.targetIndex === 'number') {
        setActiveKbIndex(nextChannel, startIdx);
      }
      if (options?.autoPlay) {
        setTimeout(() => void startKnowledgeChannelPlayback(nextChannel, startIdx), 80);
      }
    },
    [
      stopAllChannelAudio,
      startMiniStoryPlayback,
      scheduleDelayedStart,
      setActiveKbIndex,
      startKnowledgeChannelPlayback,
    ]
  );

  // 雙向串聯：接收知識庫「🚗 帶去車上聽」啟動請求並自動定位頻道／篩選／章節立即開播
  const applyDriveLaunchRequest = useCallback(
    (req: DriveLaunchRequest | null) => {
      if (!req || !req.channel) return;
      setIsPodcastView(false);
      stopAllChannelAudio();

      if (req.channel === 'vocab') {
        const nextFilter = req.vocabFilter || 'all';
        const nextSearch = String(req.vocabSearch ?? '').trim();
        setVocabFilter(nextFilter);
        setVocabSearch(nextSearch);
        setVocabIndex(0);
        activeChannelRef.current = 'vocab';
        setActiveChannel('vocab');
        setIsMiniStoryMode(false);
        // 同步重建最新目標清單立即播放
        const immediateTracks = buildDriveVocabTracks({
          allVocab: effectiveVocabPool,
          importedVocab,
          dailyCoreWords: dailyPack?.coreVocabWords || [],
          filter: nextFilter,
          searchTerm: nextSearch,
        });
        vocabTracksRef.current = immediateTracks;
        if (req.openHud) {
          deepFocusDismissedRef.current = false;
          setIsDeepFocusOpen(true);
        }
        if (req.autoPlay !== false && immediateTracks.length > 0) {
          setTimeout(() => void startKnowledgeChannelPlayback('vocab', 0), 90);
        }
        return;
      }

      if (req.channel === 'aoi') {
        const targetIdx = findAoiChapterIndex(aoiChaptersRef.current, req.aoiChapterId);
        setAoiIndex(targetIdx);
        activeChannelRef.current = 'aoi';
        setActiveChannel('aoi');
        setIsMiniStoryMode(false);
        if (req.openHud) {
          deepFocusDismissedRef.current = false;
          setIsDeepFocusOpen(true);
        }
        if (req.autoPlay !== false && aoiChaptersRef.current.length > 0) {
          setTimeout(() => void startKnowledgeChannelPlayback('aoi', targetIdx), 90);
        }
        return;
      }

      if (req.channel === 'bookmarks') {
        setSavedIndex(0);
        activeChannelRef.current = 'bookmarks';
        setActiveChannel('bookmarks');
        setIsMiniStoryMode(false);
        setKbBookmarkRevision((r) => r + 1);
        if (req.openHud) {
          deepFocusDismissedRef.current = false;
          setIsDeepFocusOpen(true);
        }
        if (req.autoPlay !== false) {
          setTimeout(() => void startKnowledgeChannelPlayback('bookmarks', 0), 90);
        }
        return;
      }

      switchAudioChannel(req.channel, { autoPlay: req.autoPlay !== false });
      if (req.openHud) {
        deepFocusDismissedRef.current = false;
        setIsDeepFocusOpen(true);
      }
    },
    [
      stopAllChannelAudio,
      effectiveVocabPool,
      importedVocab,
      dailyPack?.coreVocabWords,
      startKnowledgeChannelPlayback,
      switchAudioChannel,
    ]
  );

  const lastHandledLaunchTsRef = useRef<number>(0);

  useEffect(() => {
    if (pendingDriveLaunch && pendingDriveLaunch.timestamp !== lastHandledLaunchTsRef.current) {
      lastHandledLaunchTsRef.current = pendingDriveLaunch.timestamp;
      consumePendingDriveLaunch();
      applyDriveLaunchRequest(pendingDriveLaunch);
      onConsumeDriveLaunch?.();
    }
  }, [pendingDriveLaunch, applyDriveLaunchRequest, onConsumeDriveLaunch]);

  useEffect(() => {
    const stored = consumePendingDriveLaunch();
    if (stored && stored.timestamp !== lastHandledLaunchTsRef.current) {
      lastHandledLaunchTsRef.current = stored.timestamp;
      applyDriveLaunchRequest(stored);
    }

    const onCustomLaunch = (e: Event) => {
      const detail = (e as CustomEvent<DriveLaunchRequest>).detail;
      if (detail && detail.timestamp !== lastHandledLaunchTsRef.current) {
        lastHandledLaunchTsRef.current = detail.timestamp;
        consumePendingDriveLaunch();
        applyDriveLaunchRequest(detail);
      }
    };
    window.addEventListener(DRIVE_LAUNCH_EVENT, onCustomLaunch as EventListener);
    return () => {
      window.removeEventListener(DRIVE_LAUNCH_EVENT, onCustomLaunch as EventListener);
    };
  }, [applyDriveLaunchRequest]);

  const activeChannelHud: HudKnowledgeChannelState | null = useMemo(() => {
    if (activeChannel === 'vocab') {
      const tr = vocabTracks[safeVocabIndex];
      if (!tr) return null;
      const activeVar =
        tr.wordVariations &&
        typeof activeVocabVariationIdx === 'number' &&
        tr.wordVariations.variations[activeVocabVariationIdx]
          ? {
              ...tr.wordVariations.variations[activeVocabVariationIdx],
              index: activeVocabVariationIdx,
              total: tr.wordVariations.variations.length,
            }
          : null;
      return {
        active: true,
        kind: 'vocab',
        badge: tr.wordVariations ? '單字講堂 · 一字多用變身' : '單字講堂 · 一字雙世界',
        primaryEn: tr.cleanWord,
        primaryZh: tr.translation,
        stressedParts: tr.stressedParts,
        dualWorldFabEn: tr.fabExample.en,
        dualWorldLifeEn: tr.lifeExample?.en,
        activeVariation: activeVar,
      };
    }

    if (activeChannel === 'aoi') {
      const chap = aoiChapters[safeAoiIndex];
      if (!chap) return null;
      return {
        active: true,
        kind: 'aoi',
        badge: `AOI 有聲課 · ${chap.sourceBadge}`,
        primaryEn: activeAoiTermText || chap.exampleEn || chap.keyTerms[0]?.en || '',
        primaryZh: chap.chapterTitle,
        activeAoiTermEn: activeAoiTermText || chap.exampleEn || chap.keyTerms[0]?.en || '',
        subtitleZh: chap.zhNarration,
      };
    }

    if (activeChannel === 'bookmarks') {
      const tr = savedTracks[safeSavedIndex];
      if (!tr) return null;
      return {
        active: true,
        kind: 'bookmarks',
        badge: `收藏與筆記 · ${tr.badge}`,
        primaryEn: tr.english,
        primaryZh: tr.chinese,
        noteZh: tr.noteZh,
      };
    }

    if (activeChannel === 'radio') {
      const seg = radioSegments[safeRadioIndex];
      if (!seg) return null;
      if (seg.kind === 'vocab-spot' && seg.vocabTrack) {
        const activeVar =
          seg.vocabTrack.wordVariations &&
          typeof activeVocabVariationIdx === 'number' &&
          seg.vocabTrack.wordVariations.variations[activeVocabVariationIdx]
            ? {
                ...seg.vocabTrack.wordVariations.variations[activeVocabVariationIdx],
                index: activeVocabVariationIdx,
                total: seg.vocabTrack.wordVariations.variations.length,
              }
            : null;
        return {
          active: true,
          kind: 'vocab',
          badge: seg.vocabTrack.wordVariations ? `${seg.segmentBadge} · 一字變身` : seg.segmentBadge,
          primaryEn: seg.vocabTrack.cleanWord,
          primaryZh: seg.vocabTrack.translation,
          stressedParts: seg.vocabTrack.stressedParts,
          dualWorldFabEn: seg.vocabTrack.fabExample.en,
          dualWorldLifeEn: seg.vocabTrack.lifeExample?.en,
          activeVariation: activeVar,
        };
      }
      if (seg.kind === 'aoi-brief' && seg.aoiChapter) {
        return {
          active: true,
          kind: 'aoi',
          badge: seg.segmentBadge,
          primaryEn: activeAoiTermText || seg.aoiChapter.exampleEn,
          primaryZh: seg.aoiChapter.chapterTitle,
          activeAoiTermEn: activeAoiTermText || seg.aoiChapter.exampleEn,
          subtitleZh: seg.aoiChapter.zhNarration,
        };
      }
      if (seg.kind === 'mini-story' && seg.miniStory) {
        const sc = seg.miniStory.scenes[radioStorySceneIdx] || seg.miniStory.scenes[0];
        const adapted = sc ? getAdaptedSceneDetails(sc, storyProtagonist) : null;
        return {
          active: true,
          kind: 'radio',
          badge: `${seg.segmentBadge} · ${seg.miniStory.title}`,
          primaryEn: adapted ? adapted.english : seg.miniStory.title,
          primaryZh: adapted ? adapted.chinese : '',
        };
      }
      if (seg.kind === 'copilot-quiz') {
        return {
          active: true,
          kind: 'radio',
          badge: seg.segmentBadge,
          primaryEn: radioQuizRevealed
            ? String(seg.quizAnswerEn ?? '')
            : `「${String(seg.quizPromptZh ?? '')}」怎麼說？`,
          primaryZh: radioQuizRevealed
            ? String(seg.quizPromptZh ?? '')
            : audioCueBeepsEnabled
            ? '聽見提示音直接開口回答…'
            : '直接開口用英文回答…',
        };
      }
      if (seg.kind === 'chinglish-quiz' && seg.chinglishQuiz) {
        return {
          active: true,
          kind: 'radio',
          badge: seg.segmentBadge,
          primaryEn: radioQuizRevealed
            ? seg.chinglishQuiz.nativeEn
            : `別說：${seg.chinglishQuiz.wrongLiteralEn}`,
          primaryZh: radioQuizRevealed
            ? `${seg.chinglishQuiz.exampleZh}（${seg.chinglishQuiz.whyWrongZh}）`
            : `想表達「${seg.chinglishQuiz.promptZh}」，老外怎麼說？`,
        };
      }
      return {
        active: true,
        kind: 'radio',
        badge: seg.segmentBadge,
        primaryEn: String(seg.lesson?.english_sentence ?? ''),
        primaryZh: String(seg.lesson?.chinese_translation ?? ''),
      };
    }

    return null;
  }, [
    activeChannel,
    vocabTracks,
    safeVocabIndex,
    aoiChapters,
    safeAoiIndex,
    activeAoiTermText,
    savedTracks,
    safeSavedIndex,
    radioSegments,
    safeRadioIndex,
    radioStorySceneIdx,
    storyProtagonist,
    radioQuizRevealed,
    activeVocabVariationIdx,
    audioCueBeepsEnabled,
  ]);

  const stopLegacyChannelsOnly = useCallback(() => {
    stopKnowledgeChannelPlayback();
    stopMiniStoryPlayback();
    stopPlaybackRef.current();
    activeCommuteRef.current = null;
    setActiveCommute(null);
    setLiveNowPlaying(null);
  }, [stopKnowledgeChannelPlayback, stopMiniStoryPlayback]);

  const showPodcastToast = useCallback((msg: string) => {
    setBookmarkToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setBookmarkToast(null), 2800);
  }, []);

  const resetBackgroundPauseFlag = useCallback(() => {
    setWasPausedByBackground(false);
  }, []);

  const handlePodcastEndOfRound = useCallback(() => {
    setCommuteTimerOption('off');
    stopAfterRoundRef.current = false;
  }, []);

  const bookmarkedLessonIdList = useMemo(
    () => bookmarkedLessons.map((l) => l.id),
    [bookmarkedLessons]
  );

  const podcast = useDrivePodcastPlayer({
    lessons,
    bookmarkedLessonIds: bookmarkedLessonIdList,
    speechRate: speedMultiplier,
    commuteTimerOption,
    isPodcastViewActive: isPodcastView,
    onStopOtherChannels: stopLegacyChannelsOnly,
    onShowToast: showPodcastToast,
    onResetBackgroundPauseFlag: resetBackgroundPauseFlag,
    onSleepTimerEndOfRound: handlePodcastEndOfRound,
  });
  stopPodcastPlaybackRef.current = podcast.stopPodcastPlayback;

  const isKnowledgeChannelActive =
    !isPodcastView &&
    (activeChannel === 'radio' ||
      activeChannel === 'vocab' ||
      activeChannel === 'aoi' ||
      activeChannel === 'bookmarks');

  const isStoriesChannelActive = !isPodcastView && (activeChannel === 'stories' || isMiniStoryMode);

  const activeResolvedChannel: DriveNowPlayingState['channel'] = isPodcastView
    ? 'radio'
    : isKnowledgeChannelActive
    ? (activeChannel as Extract<DriveAudioChannelId, 'radio' | 'vocab' | 'aoi' | 'bookmarks'>)
    : isStoriesChannelActive
    ? 'stories'
    : 'daily';

  // 全頻道唯一播放狀態（Podcast 3 頻道、進階頻道、行車 HUD、快捷鍵、Media Session 全數共用）
  const unifiedIsPlaying = isPodcastView
    ? podcast.isPlaying
    : isKnowledgeChannelActive
    ? isKbPlaying
    : isStoriesChannelActive
    ? isMiniStoryPlaying
    : isPlaying;

  const activeMiniStoryHud: HudMiniStoryState | null = useMemo(() => {
    if (!isStoriesChannelActive) return null;
    const safeIdx = miniStories.length > 0 ? Math.min(activeStoryIndex, miniStories.length - 1) : 0;
    const story = miniStories[safeIdx];
    if (!story) return null;
    const scene = story.scenes[miniStorySceneIndex] || story.scenes[0];
    if (!scene) return null;
    const adapted = getAdaptedSceneDetails(scene, storyProtagonist);
    return {
      active: true,
      title: story.title,
      themeLabel: story.themeLabel,
      round: miniStoryRound,
      sceneIndex: miniStorySceneIndex,
      totalScenes: story.scenes.length,
      narrationZh: scene.narrationZh,
      english: adapted.english,
      chinese: adapted.chinese,
      isDailyAi: story.isDailyAi,
      isBedtimeMode: isStoryBedtimeMode,
      protagonistLabel:
        storyProtagonist === 'I' ? 'I 我' : storyProtagonist === 'We' ? 'We 我們' : undefined,
    };
  }, [
    isStoriesChannelActive,
    miniStories,
    activeStoryIndex,
    miniStoryRound,
    miniStorySceneIndex,
    storyProtagonist,
    isStoryBedtimeMode,
  ]);

  const activeModeMeta = useMemo(() => {
    return DRIVE_PLAYBACK_MODES.find((m) => m.id === playbackMode) || DRIVE_PLAYBACK_MODES[0];
  }, [playbackMode]);

  // 單一真實來源 nowPlaying：不論自動連播或手動點選下方例句，只要 liveNowPlaying 屬於當前頻道即 100% 鎖定同步顯示
  const resolvedNowPlaying: DriveNowPlayingState = useMemo(() => {
    if (isPodcastView && podcast.currentItem) {
      const it = podcast.currentItem;
      const isQuizWaiting = it.kind === 'chinglish_quiz' && !podcast.quizRevealed;
      return {
        channel: 'radio',
        badge: `${podcast.activeChannelMeta.label} · ${it.badge}`,
        spokenText: isQuizWaiting ? (it.quizPromptZh || it.groupTitle) : it.english,
        displayEn: isQuizWaiting ? (it.wrongLiteralEn || it.groupTitle) : it.english,
        displayZh: isQuizWaiting
          ? `${it.quizPromptZh || it.groupTitle}${it.wrongLiteralEn ? `（常見直譯：${it.wrongLiteralEn}）` : ''}`
          : it.chinese,
        displayKk: isQuizWaiting ? '' : it.kk,
        displayPhonetic: isQuizWaiting ? '' : it.phonetic,
        narrationZh: it.narrationZh,
        storySceneLabel: it.sceneLabel,
        hideEnglish: isQuizWaiting,
        hideChinese: podcast.hideChineseForBlindGuess,
        phase: isQuizWaiting ? 'quiz' : podcast.isPlaying ? 'en' : 'idle',
      };
    }

    if (liveNowPlaying && liveNowPlaying.channel === activeResolvedChannel) {
      return liveNowPlaying;
    }

    if (activeResolvedChannel === 'stories') {
      const safeIdx = miniStories.length > 0 ? Math.min(activeStoryIndex, miniStories.length - 1) : 0;
      const story = miniStories[safeIdx];
      const scene = story?.scenes[miniStorySceneIndex] || story?.scenes[0];
      if (story && scene) {
        const adapted = getAdaptedSceneDetails(scene, storyProtagonist);
        return {
          channel: 'stories',
          badge: `迷你故事館 · ${story.title}`,
          spokenText: adapted.english,
          displayEn: adapted.english,
          displayZh: adapted.chinese,
          displayKk: adapted.kk,
          displayPhonetic: adapted.phonetic,
          narrationZh: scene.narrationZh,
          storySceneLabel: `第 ${miniStorySceneIndex + 1}/${story.scenes.length} 幕`,
          phase: 'idle',
        };
      }
    }

    if (activeResolvedChannel === 'radio') {
      const seg = radioSegments[safeRadioIndex];
      if (seg) {
        if (seg.kind === 'mini-story' && seg.miniStory) {
          const sc = seg.miniStory.scenes[radioStorySceneIdx] || seg.miniStory.scenes[0];
          const adapted = sc ? getAdaptedSceneDetails(sc, storyProtagonist) : null;
          return {
            channel: 'radio',
            badge: `${seg.segmentBadge} · ${seg.miniStory.title}`,
            spokenText: adapted?.english || seg.miniStory.title,
            displayEn: adapted?.english || seg.miniStory.title,
            displayZh: adapted?.chinese || '',
            displayKk: adapted?.kk,
            displayPhonetic: adapted?.phonetic,
            narrationZh: sc?.narrationZh,
            storySceneLabel: `第 ${radioStorySceneIdx + 1}/${seg.miniStory.scenes.length} 幕`,
            phase: 'idle',
          };
        }
        if (seg.kind === 'vocab-spot' && seg.vocabTrack) {
          return {
            channel: 'radio',
            badge: seg.segmentBadge,
            spokenText: seg.vocabTrack.cleanWord,
            displayEn: seg.vocabTrack.cleanWord,
            displayZh: seg.vocabTrack.translation,
            displayKk: seg.vocabTrack.kkPhonetic,
            displayPhonetic: seg.vocabTrack.taiwanSound,
            phase: 'idle',
          };
        }
        if (seg.kind === 'aoi-brief' && seg.aoiChapter) {
          return {
            channel: 'radio',
            badge: seg.segmentBadge,
            spokenText: seg.aoiChapter.chapterTitle,
            displayEn: activeAoiTermText || seg.aoiChapter.exampleEn || seg.aoiChapter.chapterTitle,
            displayZh: seg.aoiChapter.chapterTitle,
            narrationZh: seg.aoiChapter.zhNarration,
            phase: 'idle',
          };
        }
        if (seg.kind === 'copilot-quiz') {
          return {
            channel: 'radio',
            badge: seg.segmentBadge,
            spokenText: String(seg.quizPromptZh ?? ''),
            displayEn: String(seg.quizAnswerEn ?? ''),
            displayZh: String(seg.quizPromptZh ?? ''),
            hideEnglish: !radioQuizRevealed,
            phase: radioQuizRevealed ? 'answer' : 'quiz',
          };
        }
        if (seg.kind === 'chinglish-quiz' && seg.chinglishQuiz) {
          return {
            channel: 'radio',
            badge: seg.segmentBadge,
            spokenText: radioQuizRevealed ? seg.chinglishQuiz.nativeEn : seg.chinglishQuiz.promptZh,
            displayEn: radioQuizRevealed ? seg.chinglishQuiz.nativeEn : seg.chinglishQuiz.wrongLiteralEn,
            displayZh: radioQuizRevealed
              ? seg.chinglishQuiz.exampleZh
              : `${seg.chinglishQuiz.promptZh}（想想老外怎麼說）`,
            displayKk: radioQuizRevealed ? getSentenceKKPhonetic(seg.chinglishQuiz.nativeEn) : '',
            displayPhonetic: radioQuizRevealed ? getMandarinPhoneticFromSentence(seg.chinglishQuiz.nativeEn) : '',
            narrationZh: seg.chinglishQuiz.whyWrongZh,
            hideEnglish: false,
            phase: radioQuizRevealed ? 'answer' : 'quiz',
          };
        }
        const en = String(seg.lesson?.english_sentence ?? '');
        const zh = String(seg.lesson?.chinese_translation ?? '');
        return {
          channel: 'radio',
          badge: seg.segmentBadge,
          spokenText: en,
          displayEn: en,
          displayZh: zh,
          displayKk: en ? getSentenceKKPhonetic(en) : '',
          displayPhonetic: en ? getMandarinPhoneticFromSentence(en, seg.lesson?.phonetic_taiwan) : '',
          phase: 'idle',
        };
      }
    }

    if (activeResolvedChannel === 'vocab') {
      const tr = vocabTracks[safeVocabIndex];
      if (tr) {
        return {
          channel: 'vocab',
          badge: tr.wordVariations ? '單字講堂 · 一字多用變身' : '單字講堂 · 一字雙世界',
          spokenText: tr.cleanWord,
          displayEn: tr.cleanWord,
          displayZh: tr.translation,
          displayKk: tr.kkPhonetic,
          displayPhonetic: tr.taiwanSound,
          phase: 'idle',
        };
      }
    }

    if (activeResolvedChannel === 'aoi') {
      const chap = aoiChapters[safeAoiIndex];
      if (chap) {
        return {
          channel: 'aoi',
          badge: `AOI 有聲課 · ${chap.sourceBadge}`,
          spokenText: chap.chapterTitle,
          displayEn: activeAoiTermText || chap.exampleEn || chap.keyTerms[0]?.en || chap.chapterTitle,
          displayZh: chap.chapterTitle,
          narrationZh: chap.zhNarration,
          phase: 'idle',
        };
      }
    }

    if (activeResolvedChannel === 'bookmarks') {
      const tr = savedTracks[safeSavedIndex];
      if (tr) {
        return {
          channel: 'bookmarks',
          badge: `收藏與筆記 · ${tr.badge.replace(/^[★⭐]\s*/, '')}`,
          spokenText: tr.english,
          displayEn: tr.english,
          displayZh: tr.chinese,
          displayKk: tr.english ? getSentenceKKPhonetic(tr.english) : '',
          displayPhonetic: tr.english ? getMandarinPhoneticFromSentence(tr.english) : '',
          noteZh: tr.noteZh,
          phase: 'idle',
        };
      }
    }

    if (playbackMode === 'toeic_qa') {
      const qa = TOEIC_STARTER_QA_BANK[safeCurrentIndex % TOEIC_STARTER_QA_BANK.length];
      return {
        channel: 'daily',
        badge: `多益問答闖關 · ${qa.category} · ${qa.sceneTag}`,
        spokenText: qa.questionEn,
        displayEn: qa.questionEn,
        displayZh: `${qa.questionZh} → ${qa.answerEn}（${qa.answerZh}）`,
        displayKk: qa.questionKk,
        displayPhonetic: qa.questionPhonetic,
        narrationZh: qa.tipZh,
        hideEnglish: false,
        phase: 'idle',
      };
    }

    const dailyEn = currentStoryScript?.elementary.simpleEnglish || currentItem?.english || '';
    const dailyZh = currentStoryScript?.elementary.simpleChinese || currentItem?.chinese || '';
    return {
      channel: 'daily',
      badge: `${activeModeMeta.shortLabel}${currentItem ? ` · ${cleanScenarioLabel(currentItem.scenario)}` : ''}`,
      spokenText: dailyEn,
      displayEn: dailyEn,
      displayZh: dailyZh,
      displayKk: dailyEn ? getSentenceKKPhonetic(dailyEn) : '',
      displayPhonetic: dailyEn
        ? getMandarinPhoneticFromSentence(dailyEn, currentItem?.taiwanPhonetic)
        : '',
      hideEnglish: isRecallEnglishHidden,
      phase: 'idle',
    };
  }, [
    isPodcastView,
    podcast.currentItem,
    podcast.quizRevealed,
    podcast.hideChineseForBlindGuess,
    podcast.isPlaying,
    podcast.activeChannelMeta.label,
    unifiedIsPlaying,
    liveNowPlaying,
    activeResolvedChannel,
    miniStories,
    activeStoryIndex,
    miniStorySceneIndex,
    storyProtagonist,
    radioSegments,
    safeRadioIndex,
    radioStorySceneIdx,
    activeAoiTermText,
    radioQuizRevealed,
    vocabTracks,
    safeVocabIndex,
    aoiChapters,
    safeAoiIndex,
    savedTracks,
    safeSavedIndex,
    playbackMode,
    safeCurrentIndex,
    currentStoryScript,
    currentItem,
    isRecallEnglishHidden,
    activeModeMeta.shortLabel,
  ]);

  // 一鍵「換一批全新課表」：推進日期游標、標記本批已看過、立即重抽全頻道未聽內容
  const handleRefreshFreshCurriculum = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    playClickSound();
    stopAllChannelAudio();

    const shownStoryIds = radioSegmentsRef.current
      .map((s) => s.miniStory?.id)
      .filter((id): id is string => Boolean(id));
    if (miniStoriesRef.current[activeStoryIndexRef.current]?.id) {
      shownStoryIds.push(miniStoriesRef.current[activeStoryIndexRef.current].id);
    }
    const shownAoiIds = radioSegmentsRef.current
      .map((s) => s.aoiChapter?.id)
      .filter((id): id is string => Boolean(id));
    if (aoiChaptersRef.current[safeAoiIndex]?.id) {
      shownAoiIds.push(aoiChaptersRef.current[safeAoiIndex].id);
    }
    const shownVocabIds = [
      ...vocabTracksRef.current.map((v) => v.id),
      ...radioSegmentsRef.current
        .map((s) => s.vocabTrack?.id)
        .filter((id): id is string => Boolean(id)),
    ];
    const shownLessonIds = [
      ...radioSegmentsRef.current
        .map((s) => s.lesson?.id)
        .filter((id): id is string => Boolean(id)),
      ...playlist.map((p) => p.lessonId),
    ];
    const shownChinglishIds = radioSegmentsRef.current
      .map((s) => s.chinglishQuiz?.id)
      .filter((id): id is string => Boolean(id));

    const nextRot = advanceDriveCurriculumCursor({
      shownStoryIds,
      shownAoiIds,
      shownVocabIds,
      shownLessonIds,
      shownChinglishIds,
      totalStories: miniStoriesRef.current.length || 44,
      totalAoi: aoiChaptersRef.current.length || 50,
      totalVocab: radioVocabPool.length || 76,
      totalLessons: lessons.length || 129,
      totalChinglish: 12,
    });
    setRotationState(nextRot);
    setRadioIndex(0);
    setVocabIndex(0);
    setAoiIndex(0);
    setActiveStoryIndex(0);
    setMiniStorySceneIndex(0);
    currentIndexRef.current = 0;
    setCurrentIndex(0);
    setKbStepPrompt('已切換全新課表！所有頻道皆為最新未重複輪播內容');
    setBookmarkToast(`已換一批全新課表（第 ${nextRot.cursor + 1} 批）：電台、單字、故事與 AOI 全數更新！`);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setBookmarkToast(null), 3200);
  }, [
    stopAllChannelAudio,
    safeAoiIndex,
    playlist,
    radioVocabPool.length,
    lessons.length,
  ]);

  // 單一 activeSentence 互動點選同步器：立即 cancel 前句語音 → 同步更新上排大字與 HUD → 立刻以全站統一語速朗讀，播畢可平滑續播
  const handleSelectActiveSentence = useCallback(
    (payload: ActiveSentenceSelectionPayload) => {
      const targetChannel = activeResolvedChannel;
      const wasKbPlaying = isKbPlayingRef.current;
      const resumeTarget =
        wasKbPlaying &&
        (targetChannel === 'radio' ||
          targetChannel === 'vocab' ||
          targetChannel === 'aoi' ||
          targetChannel === 'bookmarks')
          ? {
              channel: targetChannel,
              index:
                targetChannel === 'radio'
                  ? safeRadioIndex
                  : targetChannel === 'vocab'
                  ? safeVocabIndex
                  : targetChannel === 'aoi'
                  ? safeAoiIndex
                  : safeSavedIndex,
            }
          : null;

      stopKnowledgeChannelPlayback();
      stopAllSpeech();
      const previewToken = ++singlePreviewTokenRef.current;
      resumeAfterPreviewRef.current = resumeTarget;
      setIsSinglePreviewActive(true);

      if (typeof payload.variationIndex === 'number' || payload.variationIndex === null) {
        setActiveVocabVariationIdx(payload.variationIndex ?? null);
      }
      const activeRate = payload.speakRate ?? speedMultiplierRef.current ?? 0.75;
      setKbStepPrompt(payload.promptText);
      syncNowPlaying({
        channel: targetChannel,
        badge: payload.badge,
        spokenText: payload.en,
        displayEn: payload.en,
        displayZh: payload.zh,
        displayKk: payload.kk || (payload.en ? getSentenceKKPhonetic(payload.en) : ''),
        displayPhonetic: payload.phonetic || (payload.en ? getMandarinPhoneticFromSentence(payload.en) : ''),
        narrationZh: payload.narrationZh || payload.badge,
        phase: 'en',
      });
      speakEnglish(payload.en, activeRate, () => {
        if (singlePreviewTokenRef.current !== previewToken) return;
        const pendingResume = resumeAfterPreviewRef.current;
        if (pendingResume) {
          resumeAfterPreviewRef.current = null;
          setTimeout(() => {
            if (singlePreviewTokenRef.current !== previewToken) return;
            setIsSinglePreviewActive(false);
            void startKnowledgeChannelPlayback(pendingResume.channel, pendingResume.index);
          }, 550);
        }
      });
      recordSentenceHeard(6);
    },
    [
      activeResolvedChannel,
      safeRadioIndex,
      safeVocabIndex,
      safeAoiIndex,
      safeSavedIndex,
      stopKnowledgeChannelPlayback,
      syncNowPlaying,
      startKnowledgeChannelPlayback,
    ]
  );

  const handleResumeFromSinglePreview = useCallback(() => {
    const ch = activeChannelRef.current;
    if (ch !== 'radio' && ch !== 'vocab' && ch !== 'aoi' && ch !== 'bookmarks') return;
    singlePreviewTokenRef.current += 1;
    resumeAfterPreviewRef.current = null;
    setIsSinglePreviewActive(false);
    setActiveVocabVariationIdx(null);
    const { idx } = getActiveKbIndexAndLength();
    void startKnowledgeChannelPlayback(ch, idx);
  }, [getActiveKbIndexAndLength, startKnowledgeChannelPlayback]);

  // 自動儲存斷點續播進度（頻道 + 單元索引 + 預覽句），重開頁面一鍵無縫接續
  useEffect(() => {
    if (!unifiedIsPlaying) return;
    const trackIndex =
      activeChannel === 'radio'
        ? safeRadioIndex
        : activeChannel === 'vocab'
        ? safeVocabIndex
        : activeChannel === 'aoi'
        ? safeAoiIndex
        : activeChannel === 'bookmarks'
        ? safeSavedIndex
        : activeChannel === 'stories' || isMiniStoryMode
        ? activeStoryIndex
        : safeCurrentIndex;
    const enText = resolvedNowPlaying.displayEn || '';
    if (!enText.trim()) return;
    const cpData = {
      channel: activeChannel,
      trackIndex,
      sceneIndex: activeChannel === 'stories' || isMiniStoryMode ? miniStorySceneIndex : undefined,
      en: enText,
      zh: resolvedNowPlaying.displayZh || '',
      contextLabel: resolvedNowPlaying.badge || undefined,
    };
    saveDriveResumeCheckpoint(cpData);
    setResumeCheckpoint({ ...cpData, updatedAt: Date.now() });
  }, [
    unifiedIsPlaying,
    activeChannel,
    safeRadioIndex,
    safeVocabIndex,
    safeAoiIndex,
    safeSavedIndex,
    activeStoryIndex,
    miniStorySceneIndex,
    safeCurrentIndex,
    isMiniStoryMode,
    resolvedNowPlaying.displayEn,
    resolvedNowPlaying.displayZh,
    resolvedNowPlaying.badge,
  ]);

  const handleResumeFromCheckpoint = useCallback(() => {
    const cp = loadDriveResumeCheckpoint();
    if (!cp) return;
    playClickSound();
    let ch = cp.channel;
    const clampIdx = (idx: number, len: number) =>
      len > 0 && Number.isFinite(idx) ? Math.max(0, Math.min(Math.floor(idx), len - 1)) : 0;

    if (ch === 'bookmarks' && savedTracksRef.current.length === 0) {
      ch = 'radio';
    }

    const safeIdx =
      ch === 'radio'
        ? clampIdx(cp.trackIndex, radioSegmentsRef.current.length)
        : ch === 'vocab'
        ? clampIdx(cp.trackIndex, vocabTracksRef.current.length)
        : ch === 'aoi'
        ? clampIdx(cp.trackIndex, aoiChaptersRef.current.length)
        : ch === 'bookmarks'
        ? clampIdx(cp.trackIndex, savedTracksRef.current.length)
        : ch === 'stories'
        ? clampIdx(cp.trackIndex, miniStoriesRef.current.length)
        : clampIdx(cp.trackIndex, playlist.length);

    const storyScenesLen = ch === 'stories' ? (miniStoriesRef.current[safeIdx]?.scenes?.length || 1) : 1;
    const safeSceneIdx =
      ch === 'stories' && typeof cp.sceneIndex === 'number'
        ? clampIdx(cp.sceneIndex, storyScenesLen)
        : 0;

    setLiveNowPlaying(null);
    switchAudioChannel(ch);
    if (ch === 'radio') setRadioIndex(safeIdx);
    else if (ch === 'vocab') setVocabIndex(safeIdx);
    else if (ch === 'aoi') setAoiIndex(safeIdx);
    else if (ch === 'bookmarks') setSavedIndex(safeIdx);
    else if (ch === 'stories') {
      activeStoryIndexRef.current = safeIdx;
      setActiveStoryIndex(safeIdx);
      setMiniStorySceneIndex(safeSceneIdx);
    } else {
      currentIndexRef.current = safeIdx;
      setCurrentIndex(safeIdx);
    }
    window.setTimeout(() => {
      if (ch === 'radio' || ch === 'vocab' || ch === 'aoi' || ch === 'bookmarks') {
        startKnowledgeChannelPlayback(ch, safeIdx);
      } else if (ch === 'stories') {
        startMiniStoryPlayback(safeIdx, safeSceneIdx);
      } else {
        startPlaybackRef.current(safeIdx);
      }
    }, 80);
  }, [switchAudioChannel, startKnowledgeChannelPlayback, startMiniStoryPlayback, playlist.length]);

  // 背景切頁 / 來電打斷：收到 SPEECH_BACKGROUND_PAUSED_EVENT 時安全同步所有頻道為暫停並保留斷點、顯示「繼續播放」
  useEffect(() => {
    const handleBackgroundPaused = () => {
      const wasAnyPlaying =
        podcast.isPlayingRef.current ||
        isPlayingRef.current ||
        isMiniStoryPlayingRef.current ||
        isKbPlayingRef.current;
      podcast.stopPodcastPlayback();
      stopPlaybackRef.current();
      stopMiniStoryPlayback();
      stopKnowledgeChannelPlaybackRef.current();
      if (wasAnyPlaying) {
        setWasPausedByBackground(true);
      }
    };
    window.addEventListener(SPEECH_BACKGROUND_PAUSED_EVENT, handleBackgroundPaused);
    return () => window.removeEventListener(SPEECH_BACKGROUND_PAUSED_EVENT, handleBackgroundPaused);
  }, [podcast.stopPodcastPlayback, podcast.isPlayingRef, stopMiniStoryPlayback]);

  // 全頻道唯一播放控制器（單次點擊即刻開播／暫停，徹底根治雙播放器打架）
  const handleUnifiedTogglePlayPause = useCallback(() => {
    setWasPausedByBackground(false);
    triggerHardwareVolumeTip(false);
    if (isPodcastView) {
      podcast.togglePlayPause();
    } else if (isKnowledgeChannelActive) {
      handleKbTogglePlayPause();
    } else if (isStoriesChannelActive) {
      toggleMiniStoryPlayPause();
    } else {
      togglePlayPause();
    }
  }, [
    triggerHardwareVolumeTip,
    isPodcastView,
    podcast.togglePlayPause,
    isKnowledgeChannelActive,
    isStoriesChannelActive,
    handleKbTogglePlayPause,
    toggleMiniStoryPlayPause,
    togglePlayPause,
  ]);

  const handleUnifiedPrev = useCallback(() => {
    if (isPodcastView) {
      podcast.handlePrev();
    } else if (isKnowledgeChannelActive) {
      handleKbStepNav(-1);
    } else if (isStoriesChannelActive) {
      handleStoryStepScene(-1);
    } else {
      handlePrevTrack();
    }
  }, [
    isPodcastView,
    podcast.handlePrev,
    isKnowledgeChannelActive,
    isStoriesChannelActive,
    handleKbStepNav,
    handleStoryStepScene,
    handlePrevTrack,
  ]);

  const handleUnifiedNext = useCallback(() => {
    if (isPodcastView) {
      podcast.handleNext();
    } else if (isKnowledgeChannelActive) {
      handleKbStepNav(1);
    } else if (isStoriesChannelActive) {
      handleStoryStepScene(1);
    } else {
      handleNextTrack();
    }
  }, [
    isPodcastView,
    podcast.handleNext,
    isKnowledgeChannelActive,
    isStoriesChannelActive,
    handleKbStepNav,
    handleStoryStepScene,
    handleNextTrack,
  ]);

  const handleUnifiedReplay = useCallback(() => {
    if (isPodcastView) {
      podcast.handleReplayCurrent();
      return;
    }
    const activeEn = resolvedNowPlaying?.displayEn || currentItem?.english || '';
    if (activeEn) {
      recordSentenceReplay(activeEn, currentItem?.lessonId);
    }
    if (isKnowledgeChannelActive) {
      handleKbReplay();
    } else if (isStoriesChannelActive) {
      handleReplayMiniStory();
    } else {
      handleReplayCurrent();
    }
  }, [
    isPodcastView,
    podcast.handleReplayCurrent,
    resolvedNowPlaying?.displayEn,
    currentItem?.english,
    currentItem?.lessonId,
    isKnowledgeChannelActive,
    isStoriesChannelActive,
    handleKbReplay,
    handleReplayMiniStory,
    handleReplayCurrent,
  ]);

  // HUD 左側盲按專屬：慢一階重聽（0.90x -> 0.75x -> 0.65x）
  const handleUnifiedSlowReplay = useCallback((): number => {
    if (isPodcastView) {
      return podcast.handleSlowReplayCurrent();
    }
    const slower = getOneStepSlowerRate(speedMultiplierRef.current || 0.75);
    const activeEn = resolvedNowPlaying?.displayEn || currentItem?.english || '';
    if (activeEn) {
      recordSentenceReplay(activeEn, currentItem?.lessonId);
      speechEngine.cancel();
      void speechEngine.speak(activeEn, { lang: 'en-US', rate: slower });
    } else {
      handleUnifiedReplay();
    }
    return slower;
  }, [
    isPodcastView,
    podcast.handleSlowReplayCurrent,
    resolvedNowPlaying?.displayEn,
    currentItem?.english,
    currentItem?.lessonId,
    handleUnifiedReplay,
  ]);

  const keyActionsRef = useRef({
    togglePlayPause: () => {},
    stopPlayback: () => {},
    handleNextTrack: () => {},
    handlePrevTrack: () => {},
    handleReplayCurrent: () => {},
    handleToggleBookmarkCurrent: () => {},
  });
  keyActionsRef.current = {
    togglePlayPause: handleUnifiedTogglePlayPause,
    stopPlayback: stopAllChannelAudio,
    handleNextTrack: handleUnifiedNext,
    handlePrevTrack: handleUnifiedPrev,
    handleReplayCurrent: handleUnifiedReplay,
    handleToggleBookmarkCurrent: isKnowledgeChannelActive
      ? handleMarkCurrentKnowledgeReview
      : handleToggleBookmarkCurrent,
  };

  const handleSelectPlaybackMode = useCallback((nextMode: AudioPlaybackMode) => {
    playClickSound();
    // 同幀立刻同步高亮狀態並清除舊的單句覆寫顯示
    setLiveNowPlaying(null);
    playbackModeRef.current = nextMode;
    setPlaybackMode(nextMode);

    if (nextMode === 'radio_mix') {
      stopKnowledgeChannelPlayback();
      stopPlaybackRef.current();
      activeCommuteRef.current = null;
      setActiveCommute(null);
      isStoryBedtimeModeRef.current = false;
      setIsStoryBedtimeMode(false);
      isRadioMixModeRef.current = true;
      setIsRadioMixMode(true);
      activeChannelRef.current = 'stories';
      setActiveChannel('stories');
      setIsMiniStoryMode(true);
      setShowDriveConfig(false);
      stopMiniStoryPlayback();
      setTimeout(() => void startMiniStoryPlayback(activeStoryIndexRef.current, 0), 60);
      return;
    }

    const wasPlayingDaily = isPlayingRef.current;
    const wasPlayingKb = isKbPlayingRef.current;
    if (activeChannelRef.current !== 'daily') {
      stopKnowledgeChannelPlayback();
      activeChannelRef.current = 'daily';
      setActiveChannel('daily');
    }
    if (isMiniStoryModeRef.current) {
      stopMiniStoryPlayback();
      setIsMiniStoryMode(false);
    }
    if (isRadioMixModeRef.current) {
      isRadioMixModeRef.current = false;
      setIsRadioMixMode(false);
    }
    // 切換「純英磨耳朵」時自動關閉中文旁白
    if (nextMode === 'english_repeat') {
      includeChineseCueRef.current = false;
      setIncludeChineseCue(false);
    }
    if (wasPlayingDaily || wasPlayingKb) {
      stopPlaybackRef.current();
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      transitionTimerRef.current = setTimeout(() => {
        transitionTimerRef.current = null;
        isTransitioningRef.current = false;
        startPlaybackRef.current(safeCurrentIndexRef.current);
      }, 55);
    }
  }, [stopKnowledgeChannelPlayback, stopMiniStoryPlayback, startMiniStoryPlayback]);

  const activeModeDesc = useMemo(() => {
    const pauseNote = shadowPauseSec > 0 ? `跟讀停頓 ${shadowPauseSec} 秒` : '跟讀停頓已關閉';
    const cuePrefix = audioCueBeepsEnabled ? '叮！' : '';
    if (playbackMode === 'radio_mix') {
      return 'FSE 英文電台：雙聲線有聲故事（搭暖調 Lo-Fi 底音）→ 2 題快問快答 → 快慢雙速暖耳 → 無縫接續下一篇故事！';
    }
    if (playbackMode === 'toeic_qa') {
      return '多益 Part 1/2 零基礎闖關：聽超短英文問句 → 2.5 秒開口搶答 → 播精簡自然正解與中文攻略，每題累積 +15 職場英語力 XP！';
    }
    if (playbackMode === 'pimsleur_recall') {
      const recallSec = shadowPauseSec > 0 ? shadowPauseSec : 3;
      const repeatSec = shadowPauseSec > 0 ? Math.min(2, shadowPauseSec) : 2;
      return `先聽中文出題 → ${cuePrefix}主動回想 ${recallSec} 秒 → 揭曉標準美語 → ${cuePrefix}跟讀 ${repeatSec} 秒定型（每句連播 ${singleRepeatCount} 次）。`;
    }
    if (playbackMode === 'backchain_drive') {
      return `從句尾往句首逐步疊加詞塊（chamber → the chamber → Purge the chamber）→ ${pauseNote} → 原速完整句定型。`;
    }
    if (playbackMode === 'dual_speed_shock') {
      const followSec = shadowPauseSec > 0 ? shadowPauseSec : 3;
      return `0.90x 自然語速刺激 → 0.8 秒緩衝 → 0.65x 超慢清晰拆音 → ${cuePrefix}跟讀 ${followSec} 秒 → 0.75x 舒適駕車定型。`;
    }
    if (playbackMode === 'follow_repeat') {
      return `慢速示範 → 句意理解 → 原速回音 → ${shadowPauseSec > 0 ? `${cuePrefix}開口跟讀 ${shadowPauseSec} 秒` : '無停頓直接對音'} → 原速確認。`;
    }
    if (playbackMode === 'english_repeat') {
      return `零中文干擾純英沉浸：慢速清晰抓音 → ${shadowPauseSec > 0 ? `${cuePrefix}純英跟讀 ${shadowPauseSec} 秒` : '腦中回音'} → 原速流暢定型。`;
    }
    if (playbackMode === 'svo_breakdown') {
      return `先給中文主動回想（${shadowPauseSec > 0 ? `${shadowPauseSec} 秒` : '2 秒'}）→ 逐塊聽懂 SVO 語塊 → 原速校正定型。`;
    }
    return `自然男聲帶入情境 → 語塊拆解與延伸 → ${shadowPauseSec > 0 ? `${cuePrefix}開口跟讀 ${shadowPauseSec} 秒` : '直接原速收尾'} → 母語定型。`;
  }, [playbackMode, shadowPauseSec, singleRepeatCount, audioCueBeepsEnabled]);

  // Sync navigator.mediaSession metadata & hardware controls (Bluetooth headset / CarPlay / steering wheel)
  useEffect(() => {
    const isNowPlaying = () =>
      activeChannelRef.current === 'radio' ||
      activeChannelRef.current === 'vocab' ||
      activeChannelRef.current === 'aoi' ||
      activeChannelRef.current === 'bookmarks'
        ? isKbPlayingRef.current
        : activeChannelRef.current === 'stories' || isMiniStoryModeRef.current
        ? isMiniStoryPlayingRef.current
        : isPlayingRef.current;

    const channelAlbum = isKnowledgeChannelActive
      ? `FSE Studio · ${DRIVE_AUDIO_CHANNELS.find((c) => c.id === activeChannel)?.label || '綜合電台'}`
      : isStoriesChannelActive
      ? `FSE Studio 有聲迷你故事館 (${activeStoryIndex + 1}/${Math.max(1, miniStories.length)})`
      : `FSE Studio 駕車隨身聽 (${safeCurrentIndex + 1}/${Math.max(1, playlist.length)})`;

    const metaTitle = resolvedNowPlaying.displayEn || resolvedNowPlaying.badge || 'FSE Studio 駕車隨身聽';
    const metaArtist =
      resolvedNowPlaying.displayZh ||
      resolvedNowPlaying.narrationZh ||
      activeModeMeta.shortLabel;

    updateCarMediaSession(
      {
        title: `${resolvedNowPlaying.badge} · ${metaTitle}`,
        artist: metaArtist,
        album: channelAlbum,
      },
      {
        onPlay: () => {
          if (!isNowPlaying()) keyActionsRef.current.togglePlayPause();
        },
        onPause: () => {
          if (isNowPlaying()) keyActionsRef.current.togglePlayPause();
        },
        onStop: () => {
          keyActionsRef.current.stopPlayback();
        },
        onNext: () => keyActionsRef.current.handleNextTrack(),
        onPrev: () => keyActionsRef.current.handlePrevTrack(),
        onSeekBackward: () => keyActionsRef.current.handleReplayCurrent(),
        onSeekForward: () => keyActionsRef.current.handleNextTrack(),
        playbackState: unifiedIsPlaying ? 'playing' : 'paused',
      }
    );
  }, [
    activeChannel,
    isKnowledgeChannelActive,
    isStoriesChannelActive,
    activeStoryIndex,
    miniStories.length,
    safeCurrentIndex,
    playlist.length,
    resolvedNowPlaying,
    unifiedIsPlaying,
    activeModeMeta.shortLabel,
  ]);

  // Keyboard Shortcuts (Space: Play/Pause, ArrowLeft/Right: Prev/Next, R: Replay, B: Bookmark, L: Tracklist, Esc: Close Modals)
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

  const stepList = useMemo(() => {
    if (playbackMode === 'toeic_qa') {
      return ['多益提問', '2.5s 搶答', '標準正解', 'XP 升級'];
    }
    if (playbackMode === 'pimsleur_recall') {
      const recallSec = shadowPauseSec > 0 ? shadowPauseSec : 3;
      const repeatSec = shadowPauseSec > 0 ? Math.min(2, shadowPauseSec) : 2;
      return ['中文出題', `回想 ${recallSec}s`, '英文解答', `跟讀 ${repeatSec}s`];
    }
    if (playbackMode === 'backchain_drive') {
      return [
        includeChineseCue ? '句意暖耳' : '慢速預覽',
        '句尾倒推',
        shadowPauseSec > 0 ? `跟讀 ${shadowPauseSec}s` : '順口緩衝',
        '原速連讀',
      ];
    }
    if (playbackMode === 'dual_speed_shock') {
      const followSec = shadowPauseSec > 0 ? shadowPauseSec : 3;
      return ['0.90x 刺激', '0.65x 拆音', `跟讀 ${followSec}s`, '0.75x 定型'];
    }
    if (playbackMode === 'story_mode') {
      return [
        includeChineseCue ? '情境引入' : '核心慢讀',
        '慢速全句',
        '語塊拆解',
        elementarySimpleMode ? '禮貌升級' : '現場問答',
        shadowPauseSec > 0 ? `跟讀 ${shadowPauseSec}s` : '原速定型',
      ];
    }
    if (playbackMode === 'follow_repeat') {
      return [
        '慢速示範',
        includeChineseCue ? '重點理解' : '核心字音',
        '原速回音',
        shadowPauseSec > 0 ? `開口 ${shadowPauseSec}s` : '快速對音',
        '原速確認',
      ];
    }
    if (playbackMode === 'english_repeat') {
      return [
        '慢速純英',
        shadowPauseSec > 0 ? `跟讀 ${shadowPauseSec}s` : '腦中回音',
        '原速定型',
      ];
    }
    if (playbackMode === 'svo_breakdown') {
      return [
        includeChineseCue ? `回想 ${shadowPauseSec > 0 ? shadowPauseSec : 2}s` : '原句入耳',
        '前段語塊',
        '後段語塊',
        '原速定型',
      ];
    }
    if (playbackMode === 'bilingual') {
      return ['清晰英文', includeChineseCue ? '簡潔釋義' : '語意消化', '原速定型'];
    }
    return activeModeMeta.steps;
  }, [shadowPauseSec, playbackMode, includeChineseCue, elementarySimpleMode, activeModeMeta]);

  // Filtered tracklist drawer items preserving exact original playlist index
  const drawerFilteredTracks = useMemo(() => {
    const indexed = playlist.map((item, originalIndex) => ({ item, originalIndex }));
    if (!tracklistSearch.trim()) return indexed;
    const q = String(tracklistSearch ?? '').toLowerCase();
    return indexed.filter(
      ({ item }) =>
        String(item.english ?? '').toLowerCase().includes(q) ||
        String(item.chinese ?? '').toLowerCase().includes(q) ||
        String(item.scenario ?? '').toLowerCase().includes(q) ||
        String(item.taiwanPhonetic ?? '').toLowerCase().includes(q)
    );
  }, [playlist, tracklistSearch]);

  return (
    <div
      id="drive-mode-container"
      className={`h-full flex-1 min-h-0 rounded-2xl sm:rounded-3xl transition-all duration-300 flex flex-col p-2.5 sm:p-4 select-none relative overflow-hidden ${
        isNightMode
          ? 'bg-slate-950 text-slate-100 border-2 border-slate-800/90 shadow-2xl'
          : 'bg-slate-900 text-slate-100 border-2 border-slate-700 shadow-xl'
      }`}
    >
      {/* Clean Focus Top Bar (Pinned Shrink-0) */}
      <div id="drive-top-bar" className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-slate-950 font-black shadow-md shadow-amber-500/20 shrink-0">
            {playbackMode === 'story_mode' ? (
              <BookOpen className="w-5 h-5 text-slate-950" />
            ) : playbackMode === 'pimsleur_recall' ? (
              <Brain className="w-5 h-5 text-slate-950" />
            ) : playbackMode === 'backchain_drive' ? (
              <Layers className="w-5 h-5 text-slate-950" />
            ) : (
              <Car className="w-5 h-5 text-slate-950" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-amber-300 tracking-wide font-mono truncate">
              {playbackMode === 'story_mode' ? '駕車故事學習' : '駕車隨身聽'}
            </h2>
            <p className="text-xs text-slate-300 hidden sm:block font-medium tabular-nums truncate">
              {activeModeMeta.shortLabel} · 連播 {singleRepeatCount}次 · 語速 {formatDriveRateLabel(speedMultiplier)}{shadowPauseSec > 0 ? ` · 跟讀 ${shadowPauseSec}s` : ' · 無停頓'}
            </p>
          </div>
        </div>

        <div id="drive-top-actions" className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
          {!isPodcastView && (
            <button
              id="drive-btn-back-podcast"
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                playClickSound();
                stopAllChannelAudio();
                setIsPodcastView(true);
              }}
              className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>返回 Podcast 電台</span>
            </button>
          )}

          {!isPodcastView && (
            <button
              id="drive-btn-refresh-curriculum"
              data-testid="drive-btn-refresh-curriculum"
              type="button"
              onClick={handleRefreshFreshCurriculum}
              aria-label="換一批全新課表"
              className="min-h-[38px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>換一批全新課表</span>
            </button>
          )}

          {!isPodcastView && !unifiedIsPlaying && resumeCheckpoint && resumeCheckpoint.en && (
            <button
              id="drive-btn-resume-checkpoint"
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                handleResumeFromCheckpoint();
              }}
              className="min-h-[38px] hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
              aria-label={`從上次斷點續播：${resumeCheckpoint.en}`}
            >
              <Play className="w-3.5 h-3.5 shrink-0 fill-emerald-300" />
              <span>續播上次</span>
            </button>
          )}
          {onOpenRedLightChallenge && (
            <button
              id="drive-btn-redlight-30s"
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                playClickSound();
                onOpenRedLightChallenge();
              }}
              className="min-h-[38px] hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-400/40 text-amber-300 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
              aria-label="等紅燈 30 秒快刷挑戰"
            >
              <Timer className="w-3.5 h-3.5 shrink-0" />
              <span>等紅燈 30 秒</span>
            </button>
          )}
          <button
            id="drive-btn-hud-top"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              playClickSound();
              deepFocusDismissedRef.current = false;
              setShowDriveConfig(false);
              setIsTracklistOpen(false);
              setIsDeepFocusOpen(true);
            }}
            className="min-h-[38px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-300 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
            aria-label="開啟全螢幕純黑防眩光行車盲按 HUD"
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span>純黑 HUD</span>
          </button>

          {!isPodcastView && (
            <button
              id="drive-btn-tracklist"
              onClick={(e) => {
                e.currentTarget.blur();
                playClickSound();
                setIsTracklistOpen(true);
              }}
              className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-cyan-300 text-xs font-black cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
              aria-label={activeChannel === 'stories' || isMiniStoryMode ? '故事館選集' : '隨身聽選集'}
            >
              <ListMusic className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="font-mono">
                {activeChannel === 'stories' || isMiniStoryMode
                  ? `${miniStories.length > 0 ? Math.min(activeStoryIndex + 1, miniStories.length) : 0}/${miniStories.length}`
                  : activeChannel === 'radio'
                  ? `${radioSegments.length > 0 ? safeRadioIndex + 1 : 0}/${radioSegments.length}`
                  : activeChannel === 'vocab'
                  ? `${vocabTracks.length > 0 ? safeVocabIndex + 1 : 0}/${vocabTracks.length}`
                  : activeChannel === 'aoi'
                  ? `${aoiChapters.length > 0 ? safeAoiIndex + 1 : 0}/${aoiChapters.length}`
                  : activeChannel === 'bookmarks'
                  ? `${savedTracks.length > 0 ? safeSavedIndex + 1 : 0}/${savedTracks.length}`
                  : `${playlist.length > 0 ? safeCurrentIndex + 1 : 0}/${playlist.length}`}
              </span>
              <span className="hidden md:inline">選集</span>
            </button>
          )}

          <button
            id="drive-btn-settings-top"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              playClickSound();
              setShowDriveConfig((prev) => !prev);
            }}
            aria-expanded={showDriveConfig}
            className={`min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer whitespace-nowrap shrink-0 ${
              showDriveConfig
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/20'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-slate-700 hover:border-amber-400/60'
            }`}
            aria-label="開啟播放設定彈窗"
          >
            <Settings2 className={`w-4 h-4 shrink-0 ${showDriveConfig ? 'text-slate-950' : 'text-amber-400'}`} />
            <span>播放設定</span>
            {remainingSleepSeconds !== null && !showDriveConfig && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 tabular-nums">
                {formatSeconds(remainingSleepSeconds)}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 6 大進階知識庫頻道列（僅於切換「進階頻道」時展開，預設維持極簡 3 頻道 Podcast 版面） */}
      {!isPodcastView && (
      <div
        id="drive-6channel-switcher"
        role="tablist"
        aria-label="駕車隨身聽 6 大有聲頻道"
        className="shrink-0 flex items-center gap-1.5 pt-2 pb-1.5 border-b border-slate-800/80 overflow-x-auto no-scrollbar"
      >
        {DRIVE_AUDIO_CHANNELS.map((ch) => {
          const isSelected = activeChannel === ch.id;
          const extraNoteReviewCount = Math.max(0, savedTracks.length - bookmarkedLessons.length);
          const badgeCount =
            ch.id === 'stories'
              ? miniStories.length
              : ch.id === 'vocab'
              ? vocabTracks.length
              : ch.id === 'aoi'
              ? aoiChapters.length
              : ch.id === 'bookmarks'
              ? bookmarkedLessons.length
              : null;

          return (
            <button
              key={ch.id}
              id={`drive-channel-btn-${ch.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={`${ch.label}：${ch.description}`}
              onClick={(e) => {
                e.currentTarget.blur();
                playClickSound();
                switchAudioChannel(ch.id);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm shadow-amber-500/20'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700/90 hover:border-amber-400/50'
              }`}
            >
              {ch.id === 'radio' ? (
                <Radio className="w-3.5 h-3.5 shrink-0" />
              ) : ch.id === 'daily' ? (
                <Calendar className="w-3.5 h-3.5 shrink-0" />
              ) : ch.id === 'stories' ? (
                <Headphones className="w-3.5 h-3.5 shrink-0" />
              ) : ch.id === 'vocab' ? (
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
              ) : ch.id === 'aoi' ? (
                <FileText className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Star className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {ch.id === 'bookmarks' && extraNoteReviewCount > 0
                  ? `收藏 ${bookmarkedLessons.length} · 筆記 ${extraNoteReviewCount}`
                  : ch.label}
              </span>
              {badgeCount !== null && !(ch.id === 'bookmarks' && extraNoteReviewCount > 0) && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md tabular-nums ${
                    isSelected
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
      )}

      {/* 📅 今日精選專屬：一鍵通勤課表 & 單趟 3 句微特訓快捷啟動列 */}
      {!isPodcastView && activeChannel === 'daily' && (
      <div
        id="drive-commute-quickbar"
        className="shrink-0 flex items-center justify-between gap-1.5 pt-2 pb-1 border-b border-slate-800/70 overflow-x-auto no-scrollbar"
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            id="drive-btn-today-pack"
            type="button"
            onClick={() => {
              playClickSound();
              const wasPlaying = isPlayingRef.current || isPlaying;
              stopMiniStoryPlayback();
              setIsMiniStoryMode(false);
              activeCommuteRef.current = null;
              setActiveCommute(null);
              pendingStageAnnouncementRef.current = null;
              recentQuizBatchRef.current = [];
              setSelectedCategory('today_pack');
              currentIndexRef.current = 0;
              setCurrentIndex(0);
              if (wasPlaying) {
                stopPlayback();
                scheduleDelayedStart(0);
              }
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              !isMiniStoryMode && !activeCommute && selectedCategory === 'today_pack'
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm shadow-amber-500/20'
                : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-500/40'
            }`}
            title="今日精選 10 句（今日新句 5 句＋到期複習 5 句），每天 00:00 自動換新"
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>今日隨車精選 ({effectiveDailyMissionIds.length || 10}句)</span>
          </button>

          <button
            id="drive-btn-long30"
            type="button"
            onClick={() => {
              playClickSound();
              const wasPlaying = isPlayingRef.current || isPlaying;
              stopMiniStoryPlayback();
              setIsMiniStoryMode(false);
              activeCommuteRef.current = null;
              setActiveCommute(null);
              pendingStageAnnouncementRef.current = null;
              recentQuizBatchRef.current = [];
              setSelectedCategory('long30');
              currentIndexRef.current = 0;
              setCurrentIndex(0);
              if (wasPlaying) {
                stopPlayback();
                scheduleDelayedStart(0);
              }
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              !isMiniStoryMode && !activeCommute && selectedCategory === 'long30'
                ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-sm shadow-cyan-500/20'
                : 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/40'
            }`}
            title="深度長程連播 30 句不間斷，適合長途通勤一次聽飽"
          >
            <Route className="w-3.5 h-3.5 shrink-0" />
            <span>深度長程 30 句</span>
          </button>

          <button
            id="drive-btn-mini-stories"
            type="button"
            onClick={() => {
              playClickSound();
              if (isMiniStoryMode && !isRadioMixMode) {
                switchAudioChannel('daily');
              } else {
                switchAudioChannel('stories');
              }
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              isMiniStoryMode && !isRadioMixMode
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm shadow-amber-500/25'
                : 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-amber-400/50'
            }`}
            title="30 篇雙語有聲迷你故事＋無限自動續寫＋選題材一次連生 3 篇，邊聽故事邊開口跟說"
          >
            <Headphones className="w-3.5 h-3.5 shrink-0" />
            <span>有聲迷你故事館 ({miniStories.length})</span>
          </button>

          <button
            id="drive-btn-radio-mix"
            type="button"
            onClick={handleToggleRadioMixMode}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              isMiniStoryMode && isRadioMixMode
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm shadow-amber-500/25'
                : 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-amber-500/45'
            }`}
            title="FSE 英文電台綜合模式：雙聲線故事 → 2 題快問快答 → 雙速聽力衝擊 → 下一篇故事（附暖調 Lo-Fi 底音）"
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>電台綜合模式</span>
          </button>

          <button
            id="drive-btn-commute-10"
            type="button"
            onClick={() => {
              stopMiniStoryPlayback();
              setIsMiniStoryMode(false);
              handleStartCommuteRoutine('commute10');
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              !isMiniStoryMode && activeCommute?.planId === 'commute10'
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm shadow-amber-500/20'
                : 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-amber-500/35'
            }`}
            title="鎖定 2 句待複習＋1 句新句：倒推暖身 → 主動回想 → 隨機抽考，10 分鐘自動道別停止"
          >
            <span>短程 10 分鐘</span>
          </button>

          <button
            id="drive-btn-commute-20"
            type="button"
            onClick={() => {
              stopMiniStoryPlayback();
              setIsMiniStoryMode(false);
              handleStartCommuteRoutine('commute20');
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              !isMiniStoryMode && activeCommute?.planId === 'commute20'
                ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-sm shadow-cyan-500/20'
                : 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/35'
            }`}
            title="鎖定 3 句待複習＋2 句新句：雙速衝擊 → 主動回想 → 副駕抽考 → 純英磨耳，20 分鐘自動停止"
          >
            <span>中程 20 分鐘</span>
          </button>

          <button
            id="drive-btn-micro3"
            type="button"
            onClick={() => {
              stopMiniStoryPlayback();
              setIsMiniStoryMode(false);
              handleActivateMicro3(false);
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              !isMiniStoryMode && !activeCommute && selectedCategory === 'micro3'
                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/35'
            }`}
            title="單趟精準鎖定 2 句待複習＋1 句最新未學，反覆練到肌肉記憶"
          >
            <span>單趟 3 句</span>
          </button>

          <button
            id="drive-btn-echo-method"
            type="button"
            aria-pressed={echoMethodEnabled}
            onClick={() => {
              const next = !echoMethodEnabled;
              echoMethodEnabledRef.current = next;
              setEchoMethodEnabled(next);
              if (next) {
                threeStepRhythmEnabledRef.current = false;
                setThreeStepRhythmEnabled(false);
                try {
                  localStorage.setItem('fse_drive_three_step_rhythm_v1', 'false');
                } catch {}
                playSoftFollowDing();
                setBookmarkToast(`已開啟回音法：${speedMultiplier.toFixed(2)}x 唸 → 靜默 1.5s 腦中回音 → 叮 → 3s 跟讀`);
              } else {
                playClickSound();
                setBookmarkToast('已關閉回音法，恢復一般播音模式');
              }
              try {
                localStorage.setItem('fse_drive_echo_method_v1', String(next));
              } catch {}
              if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
              toastTimerRef.current = setTimeout(() => setBookmarkToast(null), 3200);
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              echoMethodEnabled
                ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-sm shadow-emerald-500/25'
                : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
            }`}
            title={`回音法播音：教練 ${speedMultiplier.toFixed(2)}x 唸 → 純靜默 1.5s 腦中回音 → 叮 → 3s 跟讀`}
          >
            <Ear className="w-3.5 h-3.5 shrink-0" />
            <span>{echoMethodEnabled ? '回音法 ON' : '回音法'}</span>
          </button>

          {onOpenEarGym && (
            <button
              id="drive-btn-ear-gym"
              type="button"
              onClick={() => {
                playClickSound();
                stopPlayback();
                stopMiniStoryPlayback();
                onOpenEarGym();
              }}
              className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-black border bg-slate-900 hover:bg-slate-800 text-amber-200 border-amber-500/40 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
              title="10 秒混淆音耳朵體操（light/right、lock/rock、heat/hit）"
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              <span>10秒耳朵體操</span>
            </button>
          )}

          {!isMiniStoryMode && !activeCommute && selectedCategory === 'micro3' && (
            <button
              id="drive-btn-micro3-next"
              type="button"
              onClick={() => handleActivateMicro3(true)}
              className="min-h-[32px] px-2 py-1 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 hover:border-emerald-400/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              換下一組 3 句
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
          {activeCommute ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/45 text-amber-200 font-bold whitespace-nowrap tabular-nums">
              <Route className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                階段 {activeCommute.stageIndex + 1}/{activeCommute.totalStages} · {activeCommute.stageName}
              </span>
              <span className="text-amber-300 font-black">
                {formatSeconds(activeCommute.remainingSeconds)}
              </span>
              <button
                type="button"
                onClick={handleStopCommuteRoutine}
                className="ml-1 px-1.5 py-0.5 rounded bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white text-[10px] font-bold cursor-pointer"
                title="結束通勤課表"
              >
                結束
              </button>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2 text-slate-400 whitespace-nowrap">
              <span>{coPilotQuizEnabled ? '副駕每3句抽考：開' : '副駕抽考：關'}</span>
              {dualAccentEnabled && (
                <span className="text-cyan-300 font-bold">
                  {currentAccent === 'en-GB' ? 'UK 英音' : 'US 美音'}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Centered Portal Playback Settings Modal (Consolidates all secondary controls cleanly) */}
      {showDriveConfig && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="駕車隨身聽播放設定"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowDriveConfig(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm"
        >
          <motion.div
            id="drive-mode-selectors"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[86vh] bg-slate-950 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100"
          >
            <div className="px-4 py-3 bg-[#0B1120] border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Settings2 className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="text-sm font-black text-white truncate">駕車隨身聽 · 播放設定</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDriveConfig(false)}
                aria-label="關閉播放設定"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* 0. 一鍵通勤課表快捷啟動 */}
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-slate-400">一鍵通勤課表（自動鎖句＋多階段切換＋到點語音道別）</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="drive-setting-commute-10"
                    onClick={() => handleStartCommuteRoutine('commute10')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      activeCommute?.planId === 'commute10'
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-amber-500/35'
                    }`}
                  >
                    <div className="text-xs font-black">短程 10 分鐘（2 複習＋1 新句）</div>
                    <div className={`text-xs mt-0.5 ${activeCommute?.planId === 'commute10' ? 'text-slate-900' : 'text-slate-400'}`}>
                      倒推連讀暖身 → 主動回想×2 → 隨機抽考收尾
                    </div>
                  </button>
                  <button
                    type="button"
                    data-testid="drive-setting-commute-20"
                    onClick={() => handleStartCommuteRoutine('commute20')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      activeCommute?.planId === 'commute20'
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-cyan-500/35'
                    }`}
                  >
                    <div className="text-xs font-black">中程 20 分鐘（3 複習＋2 新句）</div>
                    <div className={`text-xs mt-0.5 ${activeCommute?.planId === 'commute20' ? 'text-slate-900' : 'text-slate-400'}`}>
                      快慢變速暖耳 → 主動回想 → 副駕抽考 → 純英磨耳
                    </div>
                  </button>
                </div>
              </div>

              {/* 1. 聆聽模式（8 大免看螢幕聽學腳本，同幀高亮同步） */}
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-slate-400">聆聽學習模式</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {[
                    { id: 'story_mode', label: '情境故事聽', icon: BookOpen },
                    { id: 'toeic_qa', label: '多益問答闖關', icon: Trophy },
                    { id: 'radio_mix', label: '電台綜合模式', icon: Radio },
                    { id: 'pimsleur_recall', label: 'Pimsleur 主動回想', icon: Brain },
                    { id: 'backchain_drive', label: '隨車倒推連讀', icon: Layers },
                    { id: 'dual_speed_shock', label: '雙速聽力衝擊', icon: Zap },
                    {
                      id: 'follow_repeat',
                      label: shadowPauseSec > 0 ? `回音跟讀 ${shadowPauseSec}s` : '回音跟讀',
                      icon: Mic,
                    },
                    { id: 'english_repeat', label: '純英磨耳朵', icon: Repeat },
                    { id: 'svo_breakdown', label: 'SVO 句構拆解', icon: Sparkles },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      id={`drive-mode-${mode.id}`}
                      data-testid={`drive-setting-mode-${mode.id}`}
                      type="button"
                      aria-pressed={playbackMode === mode.id}
                      onClick={() => handleSelectPlaybackMode(mode.id as AudioPlaybackMode)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition-colors text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        playbackMode === mode.id
                          ? 'bg-amber-400 text-slate-950 font-black shadow-md shadow-amber-500/20'
                          : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                      }`}
                    >
                      <mode.icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{mode.label}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-cyan-300/90 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 leading-relaxed">
                  {activeModeDesc}
                </p>
              </div>

              {/* 2. 跟讀停頓、單句連播次數與變速特訓 */}
              <div className="space-y-2">
                <div className="text-xs font-mono font-bold text-slate-400">跟讀節拍、連播次數與變速特訓</div>
                <div className="space-y-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-300 whitespace-nowrap">跟讀停頓</span>
                    <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-800" role="group" aria-label="跟讀停頓間隔">
                      {([0, 2, 3, 5] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          data-testid={`drive-setting-pause-${sec}`}
                          aria-pressed={shadowPauseSec === sec}
                          onClick={() => {
                            playClickSound();
                            shadowPauseSecRef.current = sec;
                            setShadowPauseSec(sec);
                            if (sec === 2 || sec === 3 || sec === 5) {
                              setUnifiedShadowPauseSec(sec);
                            }
                          }}
                          className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                            shadowPauseSec === sec
                              ? 'bg-amber-400 text-slate-950'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {sec === 0 ? '關閉' : `${sec} 秒`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <span className="text-xs font-bold text-slate-300 whitespace-nowrap">每句連播</span>
                    <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-800" role="group" aria-label="每句自動複讀次數">
                      {([1, 2, 3] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          data-testid={`drive-setting-repeat-${cnt}`}
                          aria-pressed={singleRepeatCount === cnt}
                          onClick={() => {
                            playClickSound();
                            singleRepeatCountRef.current = cnt;
                            persistSingleRepeatCount(cnt);
                            setSingleRepeatCount(cnt);
                          }}
                          className={`min-h-[30px] px-3 py-1 rounded-md text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                            singleRepeatCount === cnt
                              ? 'bg-amber-400 text-slate-950 font-black shadow-sm shadow-amber-500/25'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {cnt} 次
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      data-testid="drive-setting-audio-cue-beeps"
                      aria-pressed={audioCueBeepsEnabled}
                      onClick={() => {
                        const next = !audioCueBeepsEnabled;
                        audioCueBeepsEnabledRef.current = next;
                        setAudioCueBeepsEnabled(next);
                        if (next) {
                          playDriveSpeakStartCue();
                        } else {
                          playClickSound();
                        }
                      }}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                        audioCueBeepsEnabled
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45 font-black'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {audioCueBeepsEnabled ? <Bell className="w-3.5 h-3.5 shrink-0" /> : <BellOff className="w-3.5 h-3.5 shrink-0" />}
                      <span>跟讀提示音（叮/咚）：{audioCueBeepsEnabled ? '開' : '關'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="drive-setting-three-speed-drill"
                      onClick={() => {
                        setShowDriveConfig(false);
                        handleDriveThreeSpeedDrill();
                      }}
                      className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                        driveThreeSpeedStage > 0
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-950 hover:bg-slate-800 text-amber-300 border-amber-400/45'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>{driveThreeSpeedStage > 0 ? `停止三段特訓 (${driveThreeSpeedStage}/3)` : '啟動三段加速特訓'}</span>
                    </button>
                  </div>

                  {/* 三段式聽力節奏：盲聽英文 1 次 → 英中對照 1 次 → 柔和叮聲＋留白 3 秒跟讀 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-200 block">三段式聽力節奏</span>
                      <span className="text-[11px] text-slate-400 block">盲聽英文 1 次 → 英中對照 1 次 → 叮 3 秒跟讀</span>
                    </div>
                    <button
                      type="button"
                      data-testid="drive-setting-three-step-rhythm"
                      aria-pressed={threeStepRhythmEnabled}
                      onClick={() => {
                        const next = !threeStepRhythmEnabled;
                        threeStepRhythmEnabledRef.current = next;
                        setThreeStepRhythmEnabled(next);
                        try {
                          localStorage.setItem('fse_drive_three_step_rhythm_v1', String(next));
                        } catch {
                          // ignore
                        }
                        if (next) playSoftFollowDing();
                        else playClickSound();
                      }}
                      className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-black cursor-pointer transition-colors whitespace-nowrap ${
                        threeStepRhythmEnabled
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {threeStepRhythmEnabled ? '已開啟' : '未開啟'}
                    </button>
                  </div>

                  {/* 回音法（Echo Method）：依目前語速唸 → 靜默 1.5s 腦中回音 → 叮 → 3s 跟讀 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-200 block">回音法播音（Echo Method）</span>
                      <span className="text-[11px] text-slate-400 block">{speedMultiplier.toFixed(2)}x 清晰唸 → 純靜默 1.5s 回音 → 叮 3 秒跟讀</span>
                    </div>
                    <button
                      type="button"
                      data-testid="drive-setting-echo-method"
                      aria-pressed={echoMethodEnabled}
                      onClick={() => {
                        const next = !echoMethodEnabled;
                        echoMethodEnabledRef.current = next;
                        setEchoMethodEnabled(next);
                        if (next) {
                          threeStepRhythmEnabledRef.current = false;
                          setThreeStepRhythmEnabled(false);
                          try {
                            localStorage.setItem('fse_drive_three_step_rhythm_v1', 'false');
                          } catch {}
                          playSoftFollowDing();
                        } else {
                          playClickSound();
                        }
                        try {
                          localStorage.setItem('fse_drive_echo_method_v1', String(next));
                        } catch {}
                      }}
                      className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-black cursor-pointer transition-colors whitespace-nowrap ${
                        echoMethodEnabled
                          ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {echoMethodEnabled ? '已開啟' : '未開啟'}
                    </button>
                  </div>
                </div>
              </div>

              {/* 3. 播放清單主題 */}
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-slate-400">播放清單主題</div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
                  {[
                    { id: 'today_pack', label: `今日隨車精選 (${effectiveDailyMissionIds.length || 10})` },
                    { id: 'long30', label: '深度長程連播 (30句)' },
                    { id: 'all', label: `全部 (${lessons.length})` },
                    { id: 'drive-alarm', label: '機台警報與除錯' },
                    { id: 'drive-handover', label: '輪班交接溝通' },
                    { id: 'drive-vendor', label: '外籍原廠應對' },
                    { id: 'drive-daily', label: '日常與通勤' },
                    { id: 'drive-self-talk', label: '自言自語 (15句)' },
                    { id: 'micro3', label: '單趟 3 句' },
                    { id: 'aoi', label: 'AOI 光學' },
                    { id: 'machine', label: '機台與警報' },
                    { id: 'due', label: `待複習 (${dueCount})` },
                    { id: 'bookmarks', label: `收藏與筆記 (${savedTracks.length})` },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`drive-setting-category-${cat.id}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (cat.id === 'bookmarks') {
                          playClickSound();
                          setShowDriveConfig(false);
                          switchAudioChannel('bookmarks');
                          return;
                        }
                        stopMiniStoryPlayback();
                        setIsMiniStoryMode(false);
                        if (cat.id === 'micro3') {
                          handleActivateMicro3(false);
                          return;
                        }
                        playClickSound();
                        const wasPlaying = isPlayingRef.current || isPlaying;
                        activeCommuteRef.current = null;
                        setActiveCommute(null);
                        setSelectedCategory(cat.id);
                        currentIndexRef.current = 0;
                        setCurrentIndex(0);
                        if (wasPlaying) {
                          stopPlayback();
                          scheduleDelayedStart(0);
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap font-bold transition-colors border cursor-pointer ${
                        cat.id === 'bookmarks'
                          ? activeChannel === 'bookmarks'
                            ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/60 font-black'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                          : !isMiniStoryMode && !activeCommute && selectedCategory === cat.id
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/60 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                  {!activeCommute && selectedCategory === 'micro3' && (
                    <button
                      type="button"
                      onClick={() => handleActivateMicro3(true)}
                      className="px-2.5 py-1.5 rounded-lg whitespace-nowrap font-black transition-colors border bg-emerald-500/15 text-emerald-300 border-emerald-400/50 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      換下一組 3 句
                    </button>
                  )}
                </div>
              </div>

              {/* 4. 語速與播音選項 */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                      <span>全站統一朗讀語速（目前 {formatDriveRateLabel(speedMultiplier)}）</span>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      切換後自動同步套用至每日特訓、駕車隨身聽與口語跟讀
                    </span>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 tabular-nums">
                    {SPEECH_PRESET_OPTIONS.map((spd) => (
                      <button
                        key={spd.value}
                        type="button"
                        data-testid={`drive-setting-speed-${String(spd.value).replace('.', '_')}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          playClickSound();
                          setSpeedMultiplier(spd.value);
                          speedMultiplierRef.current = spd.value;
                          if (setSpeechSpeed) setSpeechSpeed(spd.value);
                          try {
                            localStorage.setItem('fse_shadowing_speed_v1', String(spd.value));
                            window.dispatchEvent(
                              new CustomEvent('fse-global-speed-applied', { detail: { speed: spd.value } })
                            );
                          } catch {}
                        }}
                        className={`min-h-[30px] px-2.5 py-1 rounded-lg font-mono font-bold text-xs transition-colors cursor-pointer whitespace-nowrap ${
                          Math.abs(speedMultiplier - spd.value) < 0.03
                            ? 'bg-amber-400 text-slate-950 font-black'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {spd.label.replace('（預設）', '')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 行車抗噪大聲與真人級主聲線選擇（零複雜滑桿，全站滿音量 1.0） */}
                <HumanVoiceAndCarAudioPanel
                  compact
                  onVolumeTestTriggered={() => triggerHardwareVolumeTip(true)}
                />

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    id="drive-btn-repeat-mode"
                    data-testid="drive-setting-repeat-mode"
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setRepeatMode((prev) => (prev === 'all' ? 'shuffle' : prev === 'shuffle' ? 'one' : 'all'));
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold cursor-pointer whitespace-nowrap ${
                      repeatMode === 'shuffle'
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/60 font-black'
                        : repeatMode === 'one'
                        ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 font-black'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    {repeatMode === 'shuffle' ? <Shuffle className="w-3.5 h-3.5 shrink-0" /> : <Repeat className="w-3.5 h-3.5 shrink-0" />}
                    <span>{repeatMode === 'all' ? '循序連播' : repeatMode === 'shuffle' ? '隨機播放' : '單句循環'}</span>
                  </button>

                  <button
                    id="drive-btn-chinese-cue"
                    data-testid="drive-setting-chinese-cue"
                    type="button"
                    aria-pressed={!includeChineseCue}
                    onClick={() => {
                      playClickSound();
                      const next = !includeChineseCue;
                      includeChineseCueRef.current = next;
                      setIncludeChineseCue(next);
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold cursor-pointer whitespace-nowrap ${
                      includeChineseCue
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60 font-black'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5 shrink-0" />
                    <span>{includeChineseCue ? '中文旁白：開' : '純英無旁白'}</span>
                  </button>

                  <button
                    id="drive-btn-copilot-quiz"
                    data-testid="drive-setting-copilot-quiz"
                    type="button"
                    aria-pressed={coPilotQuizEnabled}
                    onClick={() => {
                      playClickSound();
                      const next = !coPilotQuizEnabled;
                      coPilotQuizEnabledRef.current = next;
                      setCoPilotQuizEnabled(next);
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold cursor-pointer whitespace-nowrap ${
                      coPilotQuizEnabled
                        ? 'bg-amber-400/20 text-amber-200 border-amber-400/55 font-black'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                    title="每播完 3 句自動插入一次純語音抽考（中文出題 → 叮！3秒作答 → 播2遍英文解答）"
                  >
                    <Mic className="w-3.5 h-3.5 shrink-0" />
                    <span>副駕每3句抽考：{coPilotQuizEnabled ? '開' : '關'}</span>
                  </button>

                  <button
                    id="drive-btn-dual-accent"
                    data-testid="drive-setting-dual-accent"
                    type="button"
                    aria-pressed={dualAccentEnabled}
                    onClick={() => {
                      playClickSound();
                      const next = !dualAccentEnabled;
                      dualAccentEnabledRef.current = next;
                      setDualAccentEnabled(next);
                      if (!next) {
                        setCurrentAccent('en-US');
                      }
                      try {
                        const raw = localStorage.getItem(DRIVE_PREFS_STORAGE_KEY);
                        const parsed = raw ? (JSON.parse(raw) as StoredDrivePrefs) : {};
                        localStorage.setItem(
                          DRIVE_PREFS_STORAGE_KEY,
                          JSON.stringify({ ...parsed, dualAccentEnabled: next })
                        );
                      } catch {}
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold cursor-pointer whitespace-nowrap ${
                      dualAccentEnabled
                        ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60 font-black'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                    title="開啟後第 1 遍用美音 (US)、第 2 遍自動切英音 (UK)，鍛鍊多口音聽力適應力"
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>雙口音混播 (US/UK)：{dualAccentEnabled ? '開' : '關'}</span>
                  </button>

                  <button
                    id="drive-btn-blind-mode"
                    type="button"
                    aria-pressed={blindMode}
                    onClick={() => {
                      playClickSound();
                      setBlindMode((prev) => !prev);
                      setIsBlindRevealed(false);
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold cursor-pointer whitespace-nowrap ${
                      blindMode
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    {blindMode ? <EyeOff className="w-3.5 h-3.5 shrink-0" /> : <Eye className="w-3.5 h-3.5 shrink-0" />}
                    <span>{blindMode ? '盲聽開' : '盲聽測驗'}</span>
                  </button>

                  <button
                    id="drive-btn-timer"
                    type="button"
                    onClick={() => {
                      const order: CommuteTimerOptionId[] = ['off', '15m', '30m', 'end_of_round'];
                      const nextIdx = (order.indexOf(commuteTimerOption) + 1) % order.length;
                      handleSelectCommuteTimer(order[nextIdx]);
                    }}
                    className={`min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl font-bold border cursor-pointer whitespace-nowrap tabular-nums ${
                      commuteTimerOption !== 'off'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono">
                      {commuteTimerOption === 'end_of_round'
                        ? '播完本輪停'
                        : remainingSleepSeconds !== null
                        ? `定時 ${formatSeconds(remainingSleepSeconds)}`
                        : '通勤定時'}
                    </span>
                  </button>

                  <button
                    id="drive-btn-test-voice"
                    type="button"
                    onClick={handleTestVoice}
                    className="min-h-[34px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>試聽發音</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={autoDeepFocusMask}
                    onClick={() => {
                      playClickSound();
                      setAutoDeepFocusMask((prev) => !prev);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      autoDeepFocusMask
                        ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60 font-black'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5 shrink-0" />
                    <span>播放自動開 HUD：{autoDeepFocusMask ? '開' : '關'}</span>
                  </button>
                </div>
              </div>

              {/* 5. 本句記憶排程評級 */}
              {currentItem && (
                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-slate-400 flex items-center gap-1.5 tabular-nums">
                    <Brain className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>本句複習：{formatNextReviewLabel(srsMap[currentItem.lessonId])}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickRateCurrent('hard')}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                        srsMap[currentItem.lessonId]?.lastRating === 'hard'
                          ? 'bg-rose-500 text-white border-rose-400 font-black'
                          : 'bg-slate-900 hover:bg-rose-950/70 text-rose-300 border-rose-500/40'
                      }`}
                    >
                      生疏 · 待複習
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickRateCurrent('good')}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                        srsMap[currentItem.lessonId]?.lastRating === 'good' || srsMap[currentItem.lessonId]?.lastRating === 'easy'
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                          : 'bg-slate-900 hover:bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      已記熟
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="px-4 py-2.5 bg-[#0B1120] border-t border-slate-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowDriveConfig(false)}
                className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors"
              >
                完成設定
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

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

      {/* 行車硬體音量一次提醒（可手動關閉，不打擾播放） */}
      <AnimatePresence>
        {hardwareVolumeTipVisible && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            data-testid="drive-hardware-volume-tip"
            className="mb-1.5 px-3 py-2 rounded-xl bg-slate-900/95 border border-amber-400/45 text-amber-200 text-xs flex items-center justify-between gap-2 shadow-md"
          >
            <span className="flex items-center gap-2 leading-snug">
              <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
              <span>已開到網頁最大音量；行車中請將手機媒體／藍牙音量調至 80%–100%。</span>
            </span>
            <button
              type="button"
              onClick={() => setHardwareVolumeTipVisible(false)}
              aria-label="關閉音量提示"
              className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6 大有聲頻道核心主畫面（支援手機左右滑動 Swipe 快速切換上／下一句） */}
      <div
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
        onTouchStart={(e) => {
          if (e.touches.length === 1) {
            stageSwipeStartRef.current = {
              x: e.touches[0].clientX,
              y: e.touches[0].clientY,
            };
          }
        }}
        onTouchEnd={(e) => {
          const start = stageSwipeStartRef.current;
          stageSwipeStartRef.current = null;
          if (!start || e.changedTouches.length !== 1) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) >= 64 && Math.abs(dx) > Math.abs(dy) * 1.45) {
            if (dx < 0) {
              handleUnifiedNext();
            } else {
              handleUnifiedPrev();
            }
          }
        }}
      >
      {isPodcastView ? (
        <DrivePodcastStage
          activeChannel={podcast.podcastChannel}
          onSelectChannel={podcast.handleSelectChannel}
          onRefreshBatch={podcast.handleRefreshBatch}
          rhythmMode={podcast.rhythmMode}
          onSelectRhythm={podcast.handleSelectRhythm}
          loopMode={podcast.loopMode}
          queue={podcast.queue}
          currentIndex={podcast.currentIndex}
          currentItem={podcast.currentItem}
          remainingMinutes={podcast.remainingMinutes}
          isPlaying={podcast.isPlaying}
          stepPrompt={podcast.stepPrompt}
          countdownSeconds={podcast.countdownSeconds}
          hideChineseForBlindGuess={podcast.hideChineseForBlindGuess}
          quizRevealed={podcast.quizRevealed}
          rampStageLabel={podcast.rampStageLabel}
          repeatProgressLabel={podcast.repeatProgressLabel}
          isMarkedForReview={podcast.isCurrentMarkedForReview}
          onMarkForReview={podcast.handleMarkForReview}
          onMarkMastered7Days={podcast.handleMarkMastered7Days}
          onReplayCurrent={podcast.handleReplayCurrent}
          onSwitchToLegacyChannels={() => {
            playClickSound();
            podcast.stopPodcastPlayback();
            setIsPodcastView(false);
          }}
        />
      ) : isKnowledgeChannelActive ? (
        <div className="flex-1 min-h-0 my-1.5 overflow-y-auto overflow-x-hidden">
          <DriveKnowledgeChannelPanel
            channel={activeChannel as Extract<DriveAudioChannelId, 'radio' | 'vocab' | 'aoi' | 'bookmarks'>}
            isPlaying={isKbPlaying}
            stepPrompt={kbStepPrompt}
            echoCountdown={kbEchoCountdown}
            nowPlaying={resolvedNowPlaying}
            storyProtagonist={storyProtagonist}
            audioCueBeepsEnabled={audioCueBeepsEnabled}
            speechRate={speedMultiplier}
            isSinglePreviewActive={isSinglePreviewActive}
            onResumeAutoPlay={handleResumeFromSinglePreview}
            radioSegments={radioSegments}
            radioIndex={safeRadioIndex}
            radioStorySceneIdx={radioStorySceneIdx}
            radioQuizRevealed={radioQuizRevealed}
            onSelectRadioIndex={(idx) => {
              stopKnowledgeChannelPlayback();
              setLiveNowPlaying(null);
              setActiveVocabVariationIdx(null);
              setRadioIndex(idx);
              setTimeout(() => void startKnowledgeChannelPlayback('radio', idx), 60);
            }}
            vocabTracks={vocabTracks}
            vocabIndex={safeVocabIndex}
            activeVocabVariationIdx={activeVocabVariationIdx}
            vocabFilter={vocabFilter}
            vocabSearch={vocabSearch}
            onChangeVocabFilter={(nextFilter) => {
              const wasPlaying = isKbPlayingRef.current;
              stopKnowledgeChannelPlayback();
              setLiveNowPlaying(null);
              setActiveVocabVariationIdx(null);
              setVocabFilter(nextFilter);
              setVocabIndex(0);
              if (wasPlaying) {
                setTimeout(() => void startKnowledgeChannelPlayback('vocab', 0), 80);
              }
            }}
            onClearVocabSearch={() => {
              stopKnowledgeChannelPlayback();
              setLiveNowPlaying(null);
              setActiveVocabVariationIdx(null);
              setVocabSearch('');
              setVocabIndex(0);
            }}
            onSelectVocabIndex={(idx) => {
              stopKnowledgeChannelPlayback();
              setLiveNowPlaying(null);
              setActiveVocabVariationIdx(null);
              setVocabIndex(idx);
              setTimeout(() => void startKnowledgeChannelPlayback('vocab', idx), 60);
            }}
            aoiChapters={aoiChapters}
            aoiIndex={safeAoiIndex}
            activeAoiTermText={activeAoiTermText}
            onSelectAoiIndex={(idx) => {
              stopKnowledgeChannelPlayback();
              setLiveNowPlaying(null);
              setAoiIndex(idx);
              setTimeout(() => void startKnowledgeChannelPlayback('aoi', idx), 60);
            }}
            savedTracks={savedTracks}
            savedIndex={safeSavedIndex}
            onSelectSavedIndex={(idx) => {
              stopKnowledgeChannelPlayback();
              setLiveNowPlaying(null);
              setSavedIndex(idx);
              setTimeout(() => void startKnowledgeChannelPlayback('bookmarks', idx), 60);
            }}
            isCurrentMarked={isCurrentKbItemMarked}
            onMarkReview={handleMarkCurrentKnowledgeReview}
            onOpenHud={() => {
              deepFocusDismissedRef.current = false;
              setShowDriveConfig(false);
              setIsTracklistOpen(false);
              setIsDeepFocusOpen(true);
            }}
            onSwitchToRadio={() => switchAudioChannel('radio', { autoPlay: true })}
            onSelectActiveSentence={handleSelectActiveSentence}
          />
        </div>
      ) : activeChannel === 'stories' || isMiniStoryMode ? (
        <div className="flex-1 min-h-0 flex flex-col my-1.5 overflow-hidden">
          <DriveMiniStoryPanel
            stories={miniStories}
            activeStoryIndex={activeStoryIndex}
            isPlaying={isMiniStoryPlaying}
            activeRound={miniStoryRound}
            activeSceneIndex={miniStorySceneIndex}
            stepPrompt={miniStoryStepPrompt}
            countdownSec={miniStoryCountdown}
            protagonist={storyProtagonist}
            isBedtimeMode={isStoryBedtimeMode}
            isGeneratingStory={isGeneratingMiniStory}
            generateMessage={miniStoryGenMessage}
            selectedGenerateTheme={selectedStoryGenTheme}
            infiniteStoryMode={infiniteStoryMode}
            isPreloadingNextStory={isPreloadingNextStory}
            preloadedNextTitle={preloadedNextTitle}
            selectedBatchTopic={selectedBatchTopic}
            isGeneratingBatch={isGeneratingBatch}
            isRadioMixMode={isRadioMixMode}
            radioSegmentLabel={radioSegmentLabel}
            onToggleInfiniteStoryMode={() => setInfiniteStoryMode((prev) => !prev)}
            onChangeBatchTopic={setSelectedBatchTopic}
            onGenerateBatch3Stories={handleGenerateBatch3Stories}
            onToggleRadioMixMode={handleToggleRadioMixMode}
            onChangeProtagonist={setStoryProtagonist}
            onToggleBedtimeMode={handleToggleStoryBedtimeMode}
            onChangeGenerateTheme={setSelectedStoryGenTheme}
            onGenerateNewStory={handleGenerateNewAiStory}
            onSelectStory={handleSelectMiniStory}
            onTogglePlayPause={toggleMiniStoryPlayPause}
            onJumpToScene={handleJumpToMiniStoryScene}
            onOpenHud={() => {
              playClickSound();
              deepFocusDismissedRef.current = false;
              setShowDriveConfig(false);
              setIsTracklistOpen(false);
              setIsDeepFocusOpen(true);
            }}
          />
        </div>
      ) : (
      <div
        id="drive-main-hud"
        className={`relative flex-1 min-h-0 flex flex-col items-center text-center p-2.5 sm:p-3.5 rounded-2xl my-1.5 border transition-all overflow-hidden ${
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

        {/* 當前情境標籤、音訊發音狀態與收藏按鈕（固定頂部不捲走） */}
        <div className="shrink-0 w-full flex items-center justify-between mb-1.5 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/12 text-cyan-300 border border-cyan-500/30 truncate">
              {(currentItem?.scenario || '晶圓廠無塵室實戰').replace(/\s*[\(（][^\)）]*[\)）]/g, '').trim()}
            </span>
            {(currentItem?.rawLesson?.isImported || currentItem?.rawLesson?.category === 'custom-imported') && (
              <span className="text-xs font-mono font-bold text-emerald-400 shrink-0 hidden sm:inline">
                自訂導入
              </span>
            )}
            <span className="text-xs font-mono font-bold text-slate-400 tabular-nums shrink-0">
              {safeCurrentIndex + 1} / {playlist.length}
            </span>
            {singleRepeatCount > 1 && (
              <span className="text-xs font-mono font-black px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 border border-amber-400/35 tabular-nums shrink-0">
                第 {currentLoopNum}/{singleRepeatCount} 遍
              </span>
            )}
            {dualAccentEnabled && (
              <span className="text-xs font-mono font-black px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-200 border border-cyan-400/40 shrink-0">
                {currentAccent === 'en-GB' ? '🇬🇧 UK' : '🇺🇸 US'}
              </span>
            )}
          </div>

          {/* 視覺化動態標籤 */}
          <div className="flex items-center gap-2 shrink-0">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
              coPilotQuizState?.active
                ? 'bg-amber-400/20 text-amber-200 border-amber-400/50'
                : isSynthesizerSpeaking
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : isPlaying
                ? 'bg-amber-500/12 text-amber-300 border-amber-500/30'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}>
              <Activity className={`w-3.5 h-3.5 shrink-0 ${coPilotQuizState?.active ? 'text-amber-300' : isSynthesizerSpeaking ? 'text-emerald-400' : ''}`} />
              <span className="font-mono whitespace-nowrap">
                {coPilotQuizState?.active ? '抽考中' : isSynthesizerSpeaking ? '朗讀中' : isPlaying ? '準備中' : '就緒'}
              </span>
            </div>

            <button
              id="drive-btn-bookmark"
              onClick={(e) => {
                e.currentTarget.blur();
                handleToggleBookmarkCurrent();
              }}
              className={`p-2 rounded-2xl border transition-all active:scale-90 cursor-pointer ${
                isCurrentBookmarked
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/50 shadow-md shadow-amber-400/20'
                  : 'bg-slate-900/80 text-slate-400 border-slate-700/80 hover:text-slate-200'
              }`}
              aria-label="收藏此句至隨身清單"
            >
              {isCurrentBookmarked ? <BookmarkCheck className="w-4 h-4 text-amber-400" /> : <Bookmark className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 中間自適應捲動學習舞台（保留 >= pb-28 安全底距，確保如 Cool bike, man! 中文譯文永不被底列截半） */}
        <div className="flex-1 min-h-0 w-full overflow-y-auto flex flex-col items-center px-2 pt-0.5 pb-32 space-y-2">
          {/* 晶圓動態聲波核心 (Interactive Voice Orb — compact so English + KK + Chinese stay 100% visible above bottom bar) */}
          <div id="drive-speech-visualizer" className="shrink-0 flex flex-col items-center justify-center w-full">
            <VoiceOrb
              size="sm"
              state={
                isEchoCountdown !== null || driveThreeSpeedCountdown !== null
                  ? 'echo-pause'
                  : isSynthesizerSpeaking
                  ? 'speaking'
                  : 'idle'
              }
              echoSecondsLeft={isEchoCountdown ?? driveThreeSpeedCountdown}
              echoProgress={
                isEchoCountdown !== null
                  ? isEchoCountdown / Math.max(1, echoTotalSeconds)
                  : driveThreeSpeedCountdown !== null
                  ? driveThreeSpeedCountdown / 2
                  : 0.65
              }
              caption={
                coPilotQuizState?.active
                  ? coPilotQuizState.revealed
                    ? '副駕抽考 · 解答對音'
                    : '副駕抽考 · 開口說英文'
                  : isEchoCountdown !== null || driveThreeSpeedCountdown !== null
                  ? isRecallEnglishHidden
                    ? '主動回想 → 開口說英文'
                    : '腦中回音 → 準備開口'
                  : isSynthesizerSpeaking
                  ? '聲波朗讀中'
                  : isPlaying
                  ? '導讀準備中'
                  : '聲波核心待命'
              }
            />
          </div>

          {/* 副駕教練每 3 句純語音抽考即時卡片 */}
          {coPilotQuizState?.active && (
            <div className="w-full max-w-2xl mx-auto px-4 py-3 rounded-2xl bg-amber-400/12 border-2 border-amber-400/60 text-center space-y-2 shadow-lg">
              <div className="text-sm font-mono font-black text-amber-300 tracking-wide">
                副駕抽考中 · {coPilotQuizState.revealed ? '標準英文解答 (連播 2 遍)' : '請直接開口說出英文'}
              </div>
              <div className="text-xl sm:text-2xl font-black text-amber-200 leading-snug">
                「{coPilotQuizState.promptZh}」
              </div>
              {coPilotQuizState.revealed ? (
                <div className="font-en text-2xl sm:text-3xl font-black text-white tracking-[0.015em] pt-1">
                  {coPilotQuizState.answerEn}
                </div>
              ) : (
                <div className="text-sm text-amber-200 font-semibold">
                  {isEchoCountdown !== null
                    ? audioCueBeepsEnabled
                      ? `叮！開口作答倒數 ${isEchoCountdown} 秒…`
                      : `開口作答倒數 ${isEchoCountdown} 秒…`
                    : '仔細聽題，準備開口回答…'}
                </div>
              )}
            </div>
          )}

          {/* 核心英文大字（140ms 無阻塞換曲過渡，移除 my-auto 徹底避免倒推階梯展開時上方裁切） */}
          <motion.div
            key={`${safeCurrentIndex}-${playbackMode}-${blindMode && !isBlindRevealed ? 'blind' : 'show'}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-2 max-w-3xl py-0.5 pb-8 w-full"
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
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
                        className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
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
                        className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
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
                              type="button"
                              initial={{ opacity: 0, y: 4 }}
                              animate={{
                                opacity: isDimmed ? 0.6 : 1,
                                y: isFocused ? -2 : 0,
                              }}
                              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                              onClick={() => {
                                playClickSound();
                                setTappedSvoRole(null);
                                setTappedBlockIdx((prev) => (prev === bIdx ? null : bIdx));
                                setSvoRippleCounter((c) => c + 1);
                                speakEnglish(block.en, TAP_WORD_SLOW_RATE);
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

                              <span className="font-en study-en-word focus-en text-base sm:text-lg font-extrabold mt-0.5 break-words leading-snug">
                                {block.en}
                              </span>
                              {block.kkPhonetic && (
                                <span className="font-phonetic study-phonetic text-xs text-cyan-300/90 mt-0.5 break-all">
                                  {block.kkPhonetic}
                                </span>
                              )}
                              <span className="study-aux text-xs font-bold text-amber-300/90 mt-0.5">
                                {block.taiwanSound}
                              </span>
                              <span className="study-zh focus-zh text-xs font-semibold mt-0.5">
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
                        className={`w-full text-left px-3 py-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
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
                          <div className="font-en study-en-word focus-en text-sm sm:text-base font-extrabold mt-0.5 break-words">
                            {currentStoryScript.elementary.easyUpgradeEn}
                          </div>
                          <div className="text-xs focus-zh study-zh mt-0.5">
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
                                <div className="text-xs sm:text-sm font-en font-bold focus-en leading-snug">
                                  {v.english}
                                </div>
                                {v.chineseTranslation && (
                                  <div className="text-xs focus-zh mt-1">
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
                            <div className="text-xs sm:text-sm font-en focus-en font-bold">
                              {currentStoryScript.colleagueDialogue.questionEn}
                            </div>
                            <div className="text-xs focus-zh mt-0.5">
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

              {/* 多益問答闖關卡片＋職場英語力 XP 里程碑條 */}
              {playbackMode === 'toeic_qa' && (() => {
                const qa = TOEIC_STARTER_QA_BANK[safeCurrentIndex % TOEIC_STARTER_QA_BANK.length];
                const milestone = getCareerMilestoneStatus(careerXp.xp);
                return (
                  <div
                    id="drive-toeic-qa-card"
                    className="w-full max-w-2xl mx-auto mb-2 px-4 py-3.5 rounded-2xl bg-slate-900/95 border border-amber-400/45 text-left space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-amber-300 font-black flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 shrink-0" />
                        <span>多益問答闖關 · {qa.category} ({(safeCurrentIndex % TOEIC_STARTER_QA_BANK.length) + 1}/{TOEIC_STARTER_QA_BANK.length})</span>
                      </span>
                      <span className={`px-2 py-0.5 rounded-md border text-xs font-black ${milestone.current.badgeColor}`}>
                        {milestone.current.title} · {careerXp.xp} XP
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-slate-950/90 border border-cyan-500/35 p-3 space-y-1">
                        <div className="text-xs font-black text-cyan-300">題目 Q（{qa.sceneTag}）</div>
                        <div className="font-en text-xl sm:text-2xl font-black text-white">{qa.questionEn}</div>
                        <div className="text-sm font-bold text-slate-300">{qa.questionZh}</div>
                        <div className="text-xs font-mono text-slate-400">{qa.questionKk} {qa.questionPhonetic}</div>
                      </div>
                      <div className="rounded-xl bg-slate-950/90 border border-emerald-500/35 p-3 space-y-1">
                        <div className="text-xs font-black text-emerald-300">自然正解 A</div>
                        <div className="font-en text-xl sm:text-2xl font-black text-amber-300">{qa.answerEn}</div>
                        <div className="text-sm font-bold text-emerald-200">{qa.answerZh}</div>
                        <div className="text-xs font-mono text-slate-400">{qa.answerKk} {qa.answerPhonetic}</div>
                      </div>
                    </div>

                    <div className="text-xs sm:text-sm text-cyan-200 bg-cyan-950/35 border border-cyan-500/30 rounded-xl px-3 py-2">
                      考點口訣：{qa.tipZh}
                    </div>

                    {/* 職場英語力 XP 里程碑條 */}
                    <div className="space-y-1.5 pt-1 border-t border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-black text-slate-200">職場英語力進度條</span>
                        <span className="font-mono text-amber-300 font-bold">
                          {milestone.next
                            ? `距離「${milestone.next.title}」還差 ${milestone.xpToNext} XP`
                            : '已達成最高「多益 550 加薪門檻」！'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-amber-400 to-emerald-400 transition-all duration-300"
                          style={{ width: `${Math.max(8, milestone.progressPercent)}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1 text-center">
                        {CAREER_MILESTONES.map((m) => {
                          const unlocked = careerXp.xp >= m.minXp;
                          return (
                            <div
                              key={m.id}
                              className={`px-1.5 py-1 rounded-lg text-xs font-bold border ${
                                unlocked
                                  ? 'bg-amber-400/15 border-amber-400/45 text-amber-200'
                                  : 'bg-slate-950 border-slate-800 text-slate-500'
                              }`}
                            >
                              {m.title}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Pimsleur 車用主動回想模式導引卡片 */}
              {playbackMode === 'pimsleur_recall' && currentItem && (
                <div className="w-full max-w-2xl mx-auto mb-2 px-4 py-3 rounded-2xl bg-slate-900/90 border border-cyan-500/35 text-left space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-cyan-300 font-black flex items-center gap-1.5">
                      <Brain className="w-4 h-4 shrink-0" />
                      <span>Pimsleur 車用主動回想</span>
                    </span>
                    <span className="text-amber-300 font-bold tabular-nums">
                      {isRecallEnglishHidden ? '先聽中文 → 開口想英文' : '標準解答揭曉 → 立即跟讀'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-200">
                    先聽中文出題，{audioCueBeepsEnabled ? '聽到提示音後直接開口說出英文' : '靜音倒數開始後直接開口說出英文'}，接著聽標準解答再跟著覆誦一遍定型。
                  </p>
                </div>
              )}

              {/* 隨車倒推連讀階梯卡片（Backchaining: 尾詞 → 逐詞往句首疊加） */}
              {playbackMode === 'backchain_drive' && currentBackchainSteps.length > 0 && (
                <div className="w-full max-w-2xl mx-auto mb-2 px-3.5 py-2.5 rounded-2xl bg-slate-900/90 border border-amber-400/35 text-left space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-amber-300 font-black flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>隨車倒推連讀（句尾 → 句首）</span>
                    </span>
                    <span className="text-slate-400">點擊任意階梯立即跟聽</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {currentBackchainSteps.map((step, sIdx) => {
                      const isStepActive = activeBackchainIdx === sIdx;
                      return (
                        <button
                          key={`${safeCurrentIndex}-bc-${step.stepNum}`}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            speakEnglish(step.fullText, Math.max(0.7, speedMultiplier * 0.88));
                          }}
                          className={`w-full text-left px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            isStepActive
                              ? 'bg-amber-400/20 border-amber-400 ring-2 ring-amber-400/40'
                              : 'bg-slate-950/80 hover:bg-slate-800/80 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-5 h-5 rounded-md text-[10px] font-mono font-black flex items-center justify-center shrink-0 ${
                              isStepActive ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                            }`}>
                              {step.stepNum}
                            </span>
                            <span className="font-en text-sm sm:text-base font-extrabold text-white truncate">
                              {step.fullText}
                            </span>
                          </div>
                          {step.homophone && (
                            <span className="text-xs text-amber-300/90 font-semibold shrink-0 hidden sm:inline">
                              {step.homophone}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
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

                if (isRecallEnglishHidden) {
                  return (
                    <div className="space-y-3 rounded-2xl px-4 py-5 bg-cyan-950/35 border-2 border-dashed border-cyan-400/50">
                      <p className="study-zh focus-zh text-lg sm:text-2xl font-black text-amber-200 leading-relaxed">
                        「{displayChinese}」
                      </p>
                      <p className="text-xs sm:text-sm font-mono font-bold text-cyan-300">
                        請直接用英文說出來…（倒數結束後自動揭曉標準解答）
                      </p>
                    </div>
                  );
                }

                return (
                  <div
                    className={`space-y-2 rounded-2xl px-2 py-1.5 transition-all ${
                      playbackMode === 'backchain_drive' ? 'pb-10' : ''
                    } ${
                      activeHighlightZone === 'main'
                        ? 'bg-cyan-500/10 ring-1 ring-cyan-400/40'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <DualCodingIcon
                        text={displayEnglish}
                        fallbackText={displayChinese}
                        size={17}
                        showLabel
                      />
                      {currentItem && isSelfTalkLesson(currentItem.rawLesson) && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-black">
                          自言自語 · 跟著動作英文轉播
                        </span>
                      )}
                      {currentItem && isWeakSlowReinforced(currentItem.lessonId, weakSentenceMap) ? (
                        <span
                          data-testid="drive-weak-slow-badge"
                          title="此句累計標記再練 2 次以上：自動以 0.75x 慢速播放並多播 1 次"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/50 text-amber-200 text-xs font-bold"
                        >
                          <Gauge className="w-3 h-3 shrink-0" />
                          <span>慢速強化中</span>
                        </span>
                      ) : currentItem && isHighPriorityLesson(currentItem.lessonId, srsMap) ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-amber-200 text-xs font-bold">
                          0.75x 溫柔加強
                        </span>
                      ) : null}
                    </div>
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

                        const rhythmTokens = getEnglishRhythmTokens(displayEnglish);
                        return rhythmTokens.map((rTok, wIdx) => {
                          const token = rTok.raw;
                          const cleanToken = rTok.clean || token;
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
                                speakEnglish(cleanToken, TAP_WORD_SLOW_RATE);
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
                              className={`inline-flex flex-col items-center font-en study-en-hero text-3xl sm:text-4xl font-black leading-snug drop-shadow-md cursor-pointer transition-colors rounded-xl px-1.5 py-0.5 ${
                                isRoleMatched
                                  ? roleTokenFill
                                  : isInspected
                                  ? 'text-cyan-300 bg-cyan-500/15 ring-1 ring-cyan-400/50'
                                  : 'text-white hover:text-amber-300 hover:bg-slate-800/60'
                              }`}
                              title={`點擊以 0.65x 慢讀並查看 "${cleanToken}" 中英對照（${rTok.stressed ? '重音實字' : '輕讀虛字'}）`}
                            >
                              <span
                                aria-hidden="true"
                                className={`mb-1 rounded-full ${
                                  rTok.stressed
                                    ? 'w-2 h-2 bg-amber-400/85'
                                    : 'w-1 h-1 bg-slate-500/80 my-0.5'
                                }`}
                              />
                              <span>{token}</span>
                            </motion.button>
                          );
                        });
                      })()}
                    </div>

                    {/* 點字即時精準釋義條（隨時核對單字 KK / 諧音 / 中文意思） */}
                    {inspectedWord && (
                      <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 border border-cyan-500/40 text-sm shadow-lg max-w-full">
                        <span className="font-en font-extrabold text-white">{inspectedWord.word}</span>
                        {inspectedWord.kk && (
                          <span className="font-phonetic text-cyan-200">{inspectedWord.kk}</span>
                        )}
                        {inspectedWord.sound && (
                          <span className="font-bold text-amber-300">「{inspectedWord.sound}」</span>
                        )}
                        <span className="text-slate-100 font-semibold">{inspectedWord.meaning}</span>
                        <button
                          type="button"
                          onClick={() => setInspectedWord(null)}
                          className="text-slate-400 hover:text-slate-200 cursor-pointer ml-0.5"
                          aria-label="關閉單字解釋"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {/* KK 音標（全模式常駐顯示，與英文句 100% 同步） */}
                    {syncedKK && (
                      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-950/60 border border-cyan-500/35 text-cyan-200 text-sm sm:text-base font-phonetic study-phonetic font-bold max-w-full overflow-hidden">
                        <span className="text-cyan-300 font-black shrink-0">KK：</span>
                        <span className="break-words">{syncedKK}</span>
                      </div>
                    )}

                    <p className="study-zh text-xl sm:text-2xl font-bold text-amber-300 leading-snug break-words">
                      {displayChinese}
                    </p>

                    {/* 自然諧音口訣（全模式常駐顯示，自動與英文單字逐字對齊） */}
                    {syncedPhonetic && (
                      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-amber-200 study-aux text-sm sm:text-base font-bold max-w-full overflow-hidden">
                        <span className="text-slate-300 font-semibold shrink-0">自然諧音：</span>
                        <span className="break-words">{syncedPhonetic}</span>
                      </div>
                    )}

                    {/* 台式發音地雷嘴型小抄（自動偵測 th / v-f / r-l / 字尾氣音 / 長短母音） */}
                    {(() => {
                      const mouthTip = detectTaiwanPronunciationTip(displayEnglish);
                      if (!mouthTip) return null;
                      return (
                        <div className="max-w-xl mx-auto px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-left flex items-start gap-2">
                          <span className="shrink-0 mt-0.5 px-1.5 py-0.5 rounded bg-emerald-400/20 text-emerald-300 text-[11px] font-black">
                            嘴型小抄 · {mouthTip.badge}
                          </span>
                          <span className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                            {mouthTip.tipZh}
                          </span>
                        </div>
                      );
                    })()}

                    {/* 多元互動學英文工具（卡拉OK同步／角色扮演／拼句積木／遮罩自測／詞塊造句） */}
                    {displayEnglish && displayChinese && (
                      <div className="pt-3 text-left max-w-2xl mx-auto">
                        <InteractiveLearningModePanel
                          english={displayEnglish}
                          chinese={displayChinese}
                          kk={syncedKK || undefined}
                          phonetic={syncedPhonetic || undefined}
                          isParentPlaying={isPlaying}
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* S-V-O 精準中英對齊互動卡片（非語塊拆解模式、非主動回想遮蔽時顯示，點擊同步亮燈主句並觸發震盪波紋） */}
              {currentItem?.cleanSvo && !(playbackMode === 'story_mode' && elementarySimpleMode) && !isRecallEnglishHidden && playbackMode !== 'backchain_drive' && (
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
                        type="button"
                        animate={{
                          y: isActive ? -2 : 0,
                          opacity: isDimmed ? 0.6 : 1,
                        }}
                        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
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
                          <span className={`text-xs font-sans font-semibold ${isActive ? part.zhActive : part.zhIdle}`}>
                            {part.zh}
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}

            </>
          )}
          </motion.div>
        </div>

        {/* 步驟狀態導引燈與倒數進度（固定於卡片底部不捲走） */}
        <div className="shrink-0 w-full pt-1.5 border-t border-slate-800/70 space-y-1.5">
          {/* 跟讀倒數提示 */}
          <AnimatePresence>
            {isEchoCountdown !== null && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.14 }}
                className="inline-flex items-center gap-2 px-3.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs sm:text-sm font-black tabular-nums"
              >
                <Mic className="w-3.5 h-3.5 motion-safe:animate-pulse text-amber-300" />
                <span>{isRecallEnglishHidden ? `主動回想倒數：${isEchoCountdown} 秒` : `靜音停頓跟唸倒數：${isEchoCountdown} 秒`}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 當前執行提示字 */}
          <p className="text-sm sm:text-base font-bold text-amber-300 tracking-wider font-mono truncate">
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
                  key={`${playbackMode}-${stName}-${idx}`}
                  className={`relative flex-1 max-w-[130px] py-1 px-1.5 rounded-xl text-xs font-bold text-center border transition-colors duration-150 overflow-hidden ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 font-black border-amber-300 shadow-md shadow-amber-400/25'
                      : isPast
                      ? 'bg-slate-800/80 text-slate-200 border-slate-700/60'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800/80'
                  }`}
                >
                  <span className="truncate block">{stName}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      )}
      </div>

      {/* 底部盲操特大控制中心（固定於下半部拇指熱區 >= 48px，含極簡通勤定時停播列） */}
      <div id="drive-control-bar" className="shrink-0 mt-1 pb-[max(4px,env(safe-area-inset-bottom))] space-y-1.5">
        {/* 極簡通勤控制列：階梯單句循環 ＋ 抗噪大聲 ＋ 15分 / 30分 / 播完本輪停 */}
        <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {isPodcastView && (
              <button
                id="drive-btn-step-loop"
                data-testid="drive-btn-step-loop"
                type="button"
                onClick={podcast.handleCycleLoopMode}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  podcast.loopMode === 'ramp'
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : podcast.loopMode === 'repeat3'
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400/50'
                }`}
                title="點擊循環切換：播完自動下一句 → 單句循環 3 次 → 漸進加速 0.65x → 0.75x → 0.90x"
              >
                <Repeat className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {SENTENCE_LOOP_MODES.find((m) => m.id === podcast.loopMode)?.label || '播完自動下一句'}
                </span>
              </button>
            )}
            <button
              type="button"
              data-testid="drive-bar-anti-noise-toggle"
              aria-pressed={driveLoudEnabled}
              onClick={() => {
                playClickSound();
                const next = !driveLoudEnabled;
                setDriveLoudModeEnabled(next);
                setDriveLoudEnabled(next);
              }}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                driveLoudEnabled
                  ? 'bg-amber-400/15 border-amber-400/60 text-amber-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>抗噪大聲：{driveLoudEnabled ? '開' : '關'}</span>
            </button>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400 whitespace-nowrap tabular-nums">
              <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                {commuteTimerOption === 'end_of_round'
                  ? '定時：播完本輪停'
                  : remainingSleepSeconds !== null
                  ? `定時倒數 ${formatSeconds(remainingSleepSeconds)}`
                  : '通勤定時'}
              </span>
            </span>
          </div>
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-900/90 border border-slate-800 p-0.5">
            {COMMUTE_TIMER_PRESETS.filter((p) => p.id !== 'off').map((preset) => {
              const active = commuteTimerOption === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectCommuteTimer(active ? 'off' : preset.id)}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-400 text-slate-950 font-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
        {/* 三段加速特訓即時進度條（啟動時顯示第 1/3、2/3、3/3 段） */}
        {!isMiniStoryMode && driveThreeSpeedStage > 0 && (
          <div className="w-full px-3.5 py-2.5 rounded-2xl bg-[#0F172A] border border-amber-400/50 space-y-1.5 shadow-lg">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <span className="font-black text-amber-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>三段加速特訓 · 第 {driveThreeSpeedStage}/3 段</span>
              </span>
              <span className="text-xs font-bold text-cyan-300 tabular-nums">
                {driveThreeSpeedCountdown !== null
                  ? `跟唸停頓 ${driveThreeSpeedCountdown}s`
                  : driveThreeSpeedStage === 1
                  ? '0.65x 超慢'
                  : driveThreeSpeedStage === 2
                  ? '0.75x 舒適'
                  : '0.90x 標準'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { idx: 1, label: '1/3 · 0.65x 超慢' },
                { idx: 2, label: '2/3 · 0.75x 舒適' },
                { idx: 3, label: '3/3 · 0.90x 標準' },
              ].map((st) => (
                <div
                  key={st.idx}
                  className={`py-1 px-2 rounded-lg text-[10px] font-mono font-bold text-center border transition-colors ${
                    driveThreeSpeedStage === st.idx
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                      : driveThreeSpeedStage > st.idx
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-900 text-slate-500 border-slate-800'
                  }`}
                >
                  {st.label}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 全 6 頻道唯一盲操 4 顆特大核心按鍵：上一則/幕/句 / 播放跟讀（跨 2 欄）/ 下一則/幕/句 / 重播 */}
        <div className="grid grid-cols-5 gap-2 sm:gap-3 items-stretch">
          {/* 1. 上一則 / 上一幕 / 上一句 */}
          <RippleButton
            id="drive-btn-prev"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleUnifiedPrev();
            }}
            className="min-h-[72px] sm:min-h-[82px] rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 flex flex-col items-center justify-center gap-1 transition-colors shadow-lg cursor-pointer touch-manipulation min-w-0"
            aria-label={
              isPodcastView
                ? '上一則'
                : isStoriesChannelActive
                ? '上一幕'
                : isKnowledgeChannelActive
                ? '上一則'
                : '上一句'
            }
          >
            <SkipBack className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-slate-200 whitespace-nowrap">
              {isPodcastView ? '上一則' : isStoriesChannelActive ? '上一幕' : isKnowledgeChannelActive ? '上一則' : '上一句'}
            </span>
          </RippleButton>

          {/* 2. 唯一播放 / 暫停主鍵（跨 2 欄特寬，全頻道單次點擊即刻同步） */}
          <RippleButton
            id="drive-btn-play-pause"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleUnifiedTogglePlayPause();
            }}
            rippleColor="rgba(15, 23, 42, 0.28)"
            className={`col-span-2 min-h-[72px] sm:min-h-[82px] rounded-2xl flex items-center justify-center gap-2 sm:gap-3 transition-colors shadow-xl cursor-pointer touch-manipulation min-w-0 px-2 ${
              unifiedIsPlaying
                ? 'bg-amber-300 hover:bg-amber-200 text-slate-950 font-black ring-2 ring-amber-200'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950 font-black ring-2 ring-amber-300/80'
            }`}
            aria-label={unifiedIsPlaying ? '暫停播放' : wasPausedByBackground ? '繼續播放' : '開始自動循環播放'}
          >
            {unifiedIsPlaying ? (
              <>
                <Pause className="w-7 h-7 sm:w-8 sm:h-8 fill-slate-950 shrink-0" />
                <span className="text-sm sm:text-lg font-black whitespace-nowrap">
                  暫停播放
                </span>
              </>
            ) : (
              <>
                <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-slate-950 translate-x-0.5 shrink-0" />
                <span className="text-sm sm:text-lg font-black whitespace-nowrap">
                  {wasPausedByBackground
                    ? '繼續播放'
                    : isPodcastView
                    ? '開始收聽'
                    : isStoriesChannelActive
                    ? '播放迷你故事'
                    : isKnowledgeChannelActive
                    ? '開始播放'
                    : shadowPauseSec > 0
                    ? `播放 / ${shadowPauseSec}s 跟讀`
                    : '開始播放'}
                </span>
              </>
            )}
          </RippleButton>

          {/* 3. 下一則 / 下一幕 / 下一句 */}
          <RippleButton
            id="drive-btn-next"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleUnifiedNext();
            }}
            className="min-h-[72px] sm:min-h-[82px] rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 flex flex-col items-center justify-center gap-1 transition-colors shadow-lg cursor-pointer touch-manipulation min-w-0"
            aria-label={
              isPodcastView
                ? '下一則'
                : isStoriesChannelActive
                ? '下一幕'
                : isKnowledgeChannelActive
                ? '下一則'
                : '下一句'
            }
          >
            <SkipForward className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-slate-200 whitespace-nowrap">
              {isPodcastView ? '下一則' : isStoriesChannelActive ? '下一幕' : isKnowledgeChannelActive ? '下一則' : '下一句'}
            </span>
          </RippleButton>

          {/* 4. 重播 */}
          <RippleButton
            id="drive-btn-replay"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleUnifiedReplay();
            }}
            rippleColor="rgba(251, 191, 36, 0.35)"
            className="min-h-[72px] sm:min-h-[82px] rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 flex flex-col items-center justify-center gap-1 transition-colors shadow-lg cursor-pointer touch-manipulation min-w-0"
            aria-label="重播本段"
          >
            <RotateCcw className="w-6 h-6 sm:w-7 sm:h-7 text-amber-400 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-slate-200 whitespace-nowrap">
              重播
            </span>
          </RippleButton>
        </div>
      </div>

      {/* 快速選曲清單抽屜 Modal (Portal z-50，精準鎖定 originalIndex 絕不跳回第 1 筆) */}
      {isTracklistOpen && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="開車隨身聽快速選曲清單"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsTracklistOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0F172A] border border-slate-700/90 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-slate-100 relative"
          >
            {/* Header */}
            <div className="p-3.5 bg-[#0B1120] border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-400/15 text-amber-300 rounded-lg">
                  <ListMusic className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white">
                    {isStoriesChannelActive
                      ? '有聲迷你故事選集'
                      : activeChannel === 'radio'
                      ? '綜合電台節目表'
                      : activeChannel === 'vocab'
                      ? '單字講堂選集'
                      : activeChannel === 'aoi'
                      ? 'AOI 有聲課章節'
                      : activeChannel === 'bookmarks'
                      ? '收藏與筆記選集'
                      : '隨身聽選集'}
                  </h3>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {isStoriesChannelActive
                      ? `點擊故事立即跳轉播放（共 ${miniStories.length} 篇，含 AI 生成故事）`
                      : activeChannel === 'radio'
                      ? `點擊節目單元立即跳播（共 ${radioSegments.length} 段）`
                      : activeChannel === 'vocab'
                      ? `點擊單字立即跳轉講解（共 ${vocabTracks.length} 個單字）`
                      : activeChannel === 'aoi'
                      ? `點擊章節立即跳轉短講（共 ${aoiChapters.length} 章）`
                      : activeChannel === 'bookmarks'
                      ? `點擊收藏項目立即重溫（共 ${savedTracks.length} 則）`
                      : `點擊曲目立即跳轉播放（共 ${playlist.length} 首）`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsTracklistOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-slate-400 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Bar */}
            <div className="p-3 bg-[#0B1120]/70 border-b border-slate-800 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={tracklistSearch}
                  onChange={(e) => setTracklistSearch(e.target.value)}
                  placeholder={
                    isStoriesChannelActive
                      ? '搜尋故事名稱、主題或英文短句...'
                      : activeChannel === 'vocab'
                      ? '搜尋單字、中文釋義或例句...'
                      : activeChannel === 'aoi'
                      ? '搜尋 AOI 章節標題或英文術語...'
                      : activeChannel === 'radio'
                      ? '搜尋綜合電台節目單元...'
                      : activeChannel === 'bookmarks'
                      ? '搜尋收藏句型或交接筆記...'
                      : '搜尋英文句型、中文、情境...'
                  }
                  className="w-full bg-[#0B1120] border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400 font-sans shadow-inner"
                />
              </div>
            </div>

            {/* Tracklist List (All 6 Channels Supported) */}
            <div className="p-3 sm:p-4 overflow-y-auto space-y-2 flex-1">
              {activeChannel === 'radio' ? (
                (() => {
                  const q = String(tracklistSearch ?? '').trim().toLowerCase();
                  const filtered = radioSegments
                    .map((seg, originalIndex) => ({ seg, originalIndex }))
                    .filter(({ seg }) => {
                      if (!q) return true;
                      const hay = [
                        seg.segmentBadge,
                        seg.hostIntroZh,
                        seg.lesson?.english_sentence,
                        seg.lesson?.chinese_translation,
                        seg.vocabTrack?.cleanWord,
                        seg.vocabTrack?.translation,
                        seg.miniStory?.title,
                        seg.aoiChapter?.chapterTitle,
                        seg.quizPromptZh,
                        seg.quizAnswerEn,
                      ]
                        .filter(Boolean)
                        .join(' ')
                        .toLowerCase();
                      return hay.includes(q);
                    });
                  if (filtered.length === 0) {
                    return <div className="py-8 text-center text-slate-400 text-xs">未找到符合「{tracklistSearch}」的節目單元</div>;
                  }
                  return filtered.map(({ seg, originalIndex }) => {
                    const isCurrent = originalIndex === safeRadioIndex;
                    const primaryText =
                      seg.vocabTrack?.cleanWord ||
                      seg.miniStory?.title ||
                      seg.aoiChapter?.chapterTitle ||
                      seg.lesson?.english_sentence ||
                      seg.quizPromptZh ||
                      seg.segmentBadge;
                    const subText =
                      seg.vocabTrack?.translation ||
                      seg.lesson?.chinese_translation ||
                      seg.aoiChapter?.subtitle ||
                      seg.quizAnswerEn ||
                      seg.hostIntroZh;
                    return (
                      <button
                        type="button"
                        key={`${seg.id}-${originalIndex}`}
                        onClick={() => {
                          playClickSound();
                          setIsTracklistOpen(false);
                          stopKnowledgeChannelPlayback();
                          setRadioIndex(originalIndex);
                          setTimeout(() => void startKnowledgeChannelPlayback('radio', originalIndex), 60);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                            : 'bg-[#111827] border-slate-800/90 hover:border-slate-600 hover:bg-slate-800/80 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1 pointer-events-none">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 tabular-nums ${isCurrent ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'}`}>
                            {originalIndex + 1}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 leading-none">
                                {seg.segmentBadge}
                              </span>
                              {isCurrent && isKbPlaying && (
                                <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                                  <Volume2 className="w-3 h-3" />
                                  <span>播放中</span>
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-black truncate text-white mt-0.5">{primaryText}</div>
                            {subText && <div className="text-xs text-slate-400 truncate">{subText}</div>}
                          </div>
                        </div>
                      </button>
                    );
                  });
                })()
              ) : activeChannel === 'vocab' ? (
                (() => {
                  const q = String(tracklistSearch ?? '').trim().toLowerCase();
                  const filtered = vocabTracks
                    .map((tr, originalIndex) => ({ tr, originalIndex }))
                    .filter(({ tr }) => {
                      if (!q) return true;
                      return (
                        tr.cleanWord.toLowerCase().includes(q) ||
                        tr.translation.toLowerCase().includes(q) ||
                        tr.fabExample.en.toLowerCase().includes(q)
                      );
                    });
                  if (filtered.length === 0) {
                    return <div className="py-8 text-center text-slate-400 text-xs">未找到符合「{tracklistSearch}」的單字</div>;
                  }
                  return filtered.map(({ tr, originalIndex }) => {
                    const isCurrent = originalIndex === safeVocabIndex;
                    return (
                      <button
                        type="button"
                        key={`${tr.id}-${originalIndex}`}
                        onClick={() => {
                          playClickSound();
                          setIsTracklistOpen(false);
                          stopKnowledgeChannelPlayback();
                          setVocabIndex(originalIndex);
                          setTimeout(() => void startKnowledgeChannelPlayback('vocab', originalIndex), 60);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                            : 'bg-[#111827] border-slate-800/90 hover:border-slate-600 hover:bg-slate-800/80 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1 pointer-events-none">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 tabular-nums ${isCurrent ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'}`}>
                            {originalIndex + 1}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-en font-black text-white">{tr.cleanWord}</span>
                              {tr.kkPhonetic && <span className="text-xs font-phonetic text-cyan-300">{tr.kkPhonetic}</span>}
                              {isCurrent && isKbPlaying && (
                                <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                                  <Volume2 className="w-3 h-3" />
                                  <span>播放中</span>
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-amber-300 font-semibold truncate">{tr.translation}</div>
                            <div className="text-xs text-slate-400 truncate">{tr.fabExample.en}</div>
                          </div>
                        </div>
                      </button>
                    );
                  });
                })()
              ) : activeChannel === 'aoi' ? (
                (() => {
                  const q = String(tracklistSearch ?? '').trim().toLowerCase();
                  const filtered = aoiChapters
                    .map((chap, originalIndex) => ({ chap, originalIndex }))
                    .filter(({ chap }) => {
                      if (!q) return true;
                      return (
                        chap.chapterTitle.toLowerCase().includes(q) ||
                        chap.subtitle.toLowerCase().includes(q) ||
                        chap.exampleEn.toLowerCase().includes(q)
                      );
                    });
                  if (filtered.length === 0) {
                    return <div className="py-8 text-center text-slate-400 text-xs">未找到符合「{tracklistSearch}」的 AOI 章節</div>;
                  }
                  return filtered.map(({ chap, originalIndex }) => {
                    const isCurrent = originalIndex === safeAoiIndex;
                    return (
                      <button
                        type="button"
                        key={`${chap.id}-${originalIndex}`}
                        onClick={() => {
                          playClickSound();
                          setIsTracklistOpen(false);
                          stopKnowledgeChannelPlayback();
                          setAoiIndex(originalIndex);
                          setTimeout(() => void startKnowledgeChannelPlayback('aoi', originalIndex), 60);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                            : 'bg-[#111827] border-slate-800/90 hover:border-slate-600 hover:bg-slate-800/80 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1 pointer-events-none">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 tabular-nums ${isCurrent ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'}`}>
                            {originalIndex + 1}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 leading-none">
                                {chap.sourceBadge}
                              </span>
                              {isCurrent && isKbPlaying && (
                                <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                                  <Volume2 className="w-3 h-3" />
                                  <span>播放中</span>
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-black truncate text-white mt-0.5">{chap.chapterTitle}</div>
                            <div className="text-xs text-slate-400 truncate">{chap.exampleEn || chap.subtitle}</div>
                          </div>
                        </div>
                      </button>
                    );
                  });
                })()
              ) : activeChannel === 'bookmarks' ? (
                (() => {
                  const q = String(tracklistSearch ?? '').trim().toLowerCase();
                  const filtered = savedTracks
                    .map((tr, originalIndex) => ({ tr, originalIndex }))
                    .filter(({ tr }) => {
                      if (!q) return true;
                      return (
                        tr.english.toLowerCase().includes(q) ||
                        tr.chinese.toLowerCase().includes(q) ||
                        (tr.noteZh || '').toLowerCase().includes(q)
                      );
                    });
                  if (filtered.length === 0) {
                    return <div className="py-8 text-center text-slate-400 text-xs">未找到符合「{tracklistSearch}」的收藏項目</div>;
                  }
                  return filtered.map(({ tr, originalIndex }) => {
                    const isCurrent = originalIndex === safeSavedIndex;
                    return (
                      <button
                        type="button"
                        key={`${tr.id}-${originalIndex}`}
                        onClick={() => {
                          playClickSound();
                          setIsTracklistOpen(false);
                          stopKnowledgeChannelPlayback();
                          setSavedIndex(originalIndex);
                          setTimeout(() => void startKnowledgeChannelPlayback('bookmarks', originalIndex), 60);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                            : 'bg-[#111827] border-slate-800/90 hover:border-slate-600 hover:bg-slate-800/80 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1 pointer-events-none">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 tabular-nums ${isCurrent ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'}`}>
                            {originalIndex + 1}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 leading-none">
                                {tr.badge}
                              </span>
                              {isCurrent && isKbPlaying && (
                                <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                                  <Volume2 className="w-3 h-3" />
                                  <span>播放中</span>
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-black truncate text-white mt-0.5">{tr.english}</div>
                            <div className="text-xs text-slate-400 truncate">{tr.chinese}</div>
                          </div>
                        </div>
                      </button>
                    );
                  });
                })()
              ) : isStoriesChannelActive ? (
                (() => {
                  const q = String(tracklistSearch ?? '').trim().toLowerCase();
                  const filteredStories = miniStories
                    .map((story, originalIndex) => ({ story, originalIndex }))
                    .filter(({ story }) => {
                      if (!q) return true;
                      return (
                        String(story.title ?? '').toLowerCase().includes(q) ||
                        String(story.themeLabel ?? '').toLowerCase().includes(q) ||
                        story.scenes.some(
                          (sc) =>
                            String(sc.english ?? '').toLowerCase().includes(q) ||
                            String(sc.chinese ?? '').toLowerCase().includes(q)
                        )
                      );
                    });

                  if (filteredStories.length === 0) {
                    return (
                      <div className="py-8 text-center text-slate-400 text-xs">
                        未找到符合「{tracklistSearch}」的故事
                      </div>
                    );
                  }

                  return filteredStories.map(({ story, originalIndex }) => {
                    const isCurrent = originalIndex === activeStoryIndex;
                    return (
                      <button
                        type="button"
                        key={`${story.id}-${originalIndex}`}
                        onClick={() => {
                          playClickSound();
                          setIsTracklistOpen(false);
                          handleSelectMiniStory(originalIndex);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                            : 'bg-[#111827] border-slate-800/90 hover:border-slate-600 hover:bg-slate-800/80 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1 pointer-events-none">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 tabular-nums ${
                              isCurrent ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {originalIndex + 1}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 leading-none">
                                {story.isDailyAi ? 'AI 新故事' : story.themeLabel}
                              </span>
                              {isCurrent && isMiniStoryPlaying && (
                                <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                                  <Volume2 className="w-3 h-3" />
                                  <span>播放中</span>
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-black tracking-tight truncate text-white mt-0.5">
                              {story.title}
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              {story.scenes[0]?.english || ''}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  });
                })()
              ) : drawerFilteredTracks.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  未找到符合「{tracklistSearch}」的曲目
                </div>
              ) : (
                drawerFilteredTracks.map(({ item, originalIndex }) => {
                  const isCurrent = originalIndex === safeCurrentIndex;
                  return (
                    <button
                      type="button"
                      key={`${item.lessonId}-${originalIndex}`}
                      onClick={() => {
                        playClickSound();
                        setIsTracklistOpen(false);
                        stopPlayback();
                        currentIndexRef.current = originalIndex;
                        setCurrentIndex(originalIndex);
                        scheduleDelayedStart(originalIndex);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                          : 'bg-[#111827] border-slate-800/90 hover:border-slate-600 hover:bg-slate-800/80 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1 pointer-events-none">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 tabular-nums ${
                          isCurrent ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'
                        }`}>
                          {originalIndex + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 leading-none">
                              {item.scenario}
                            </span>
                            {isCurrent && isPlaying && (
                              <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                                <Volume2 className="w-3 h-3" />
                                <span>播放中</span>
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-black font-mono tracking-tight truncate text-white">
                            {item.english}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {item.chinese}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5 pointer-events-none">
                        {isCurrent ? (
                          <div className="p-1.5 rounded-lg bg-amber-400 text-slate-950">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        ) : (
                          <div className="p-1.5 rounded-lg bg-slate-800 text-slate-400">
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="p-3 bg-slate-950 border-t border-slate-800 flex justify-between items-center shrink-0 text-xs text-slate-400">
              <span className="text-xs font-mono tabular-nums">
                {activeChannel === 'radio'
                  ? `共 ${radioSegments.length} 段電台節目`
                  : activeChannel === 'vocab'
                  ? `共 ${vocabTracks.length} 個單字`
                  : activeChannel === 'aoi'
                  ? `共 ${aoiChapters.length} 章 AOI 短講`
                  : activeChannel === 'bookmarks'
                  ? `共 ${savedTracks.length} 則收藏筆記`
                  : isStoriesChannelActive
                  ? `共 ${miniStories.length} 篇迷你故事`
                  : `共 ${drawerFilteredTracks.length} 條可選曲目`}
              </span>
              <button
                type="button"
                onClick={() => setIsTracklistOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-colors text-xs"
              >
                關閉
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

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
          if (!unifiedIsPlaying) {
            handleUnifiedTogglePlayPause();
          }
        }}
      />

      {/* 全頻道適用：防眩光 100% 純黑行車安全 HUD 遮罩（100% 鎖定單一 nowPlaying 真實來源） */}
      <DriveDeepFocusOverlay
        isOpen={isDeepFocusOpen}
        isPlaying={unifiedIsPlaying}
        nowPlaying={resolvedNowPlaying}
        currentItem={currentItem}
        currentStoryScript={currentStoryScript}
        currentTrackNumber={
          isPodcastView
            ? podcast.queue.length > 0
              ? podcast.currentIndex + 1
              : 0
            : isKnowledgeChannelActive
            ? (activeChannel === 'radio'
                ? safeRadioIndex
                : activeChannel === 'vocab'
                ? safeVocabIndex
                : activeChannel === 'aoi'
                ? safeAoiIndex
                : safeSavedIndex) + 1
            : isStoriesChannelActive
            ? activeStoryIndex + 1
            : safeCurrentIndex + 1
        }
        totalTracks={
          isPodcastView
            ? podcast.queue.length
            : isKnowledgeChannelActive
            ? activeChannel === 'radio'
              ? radioSegments.length
              : activeChannel === 'vocab'
              ? vocabTracks.length
              : activeChannel === 'aoi'
              ? aoiChapters.length
              : savedTracks.length
            : isStoriesChannelActive
            ? miniStories.length
            : playlist.length
        }
        remainingMinutesText={isPodcastView ? `約剩 ${podcast.remainingMinutes} 分鐘` : ''}
        wasPausedByBackground={wasPausedByBackground}
        modeLabel={
          isPodcastView
            ? podcast.activeChannelMeta.label
            : isKnowledgeChannelActive
            ? DRIVE_AUDIO_CHANNELS.find((c) => c.id === activeChannel)?.label || '綜合電台'
            : isStoriesChannelActive
            ? isRadioMixMode
              ? '電台綜合模式'
              : '迷你故事館'
            : activeModeMeta.shortLabel
        }
        currentStepPrompt={
          isPodcastView
            ? podcast.stepPrompt
            : isKnowledgeChannelActive
            ? kbStepPrompt
            : isStoriesChannelActive
            ? miniStoryStepPrompt
            : currentStepPrompt
        }
        repeatProgressText={
          isPodcastView
            ? podcast.rampStageLabel || podcast.repeatProgressLabel || ''
            : isKnowledgeChannelActive
            ? ''
            : isStoriesChannelActive
            ? `第 ${miniStoryRound}/2 輪 · ${formatStorySceneBadge(miniStorySceneIndex, activeMiniStoryHud?.totalScenes || 4)}`
            : singleRepeatCount > 1
            ? `第 ${currentLoopNum}/${singleRepeatCount} 遍`
            : ''
        }
        isEchoCountdown={
          isPodcastView
            ? podcast.countdownSeconds
            : isKnowledgeChannelActive
            ? kbEchoCountdown
            : isStoriesChannelActive
            ? miniStoryCountdown
            : isEchoCountdown
        }
        echoTotalSeconds={
          isPodcastView
            ? 3
            : isKnowledgeChannelActive
            ? 2.5
            : isStoriesChannelActive
            ? coPilotQuizState?.active
              ? 3
              : 2.5
            : echoTotalSeconds
        }
        hideEnglishForRecall={
          isPodcastView || isKnowledgeChannelActive || isStoriesChannelActive ? false : isRecallEnglishHidden
        }
        isMarkedForReview={isPodcastView ? podcast.isCurrentMarkedForReview : isCurrentKbItemMarked}
        audioCueBeepsEnabled={audioCueBeepsEnabled}
        nextActionLabel={
          isPodcastView ? '下一則' : isStoriesChannelActive ? '下一幕' : isKnowledgeChannelActive ? '下一則' : '下一句'
        }
        prevActionLabel={
          isPodcastView ? '上一則' : isStoriesChannelActive ? '上一幕' : isKnowledgeChannelActive ? '上一則' : '上一句'
        }
        isRadioMixMode={isPodcastView || activeChannel === 'radio' || (isStoriesChannelActive && isRadioMixMode)}
        radioSegmentLabel={
          isPodcastView
            ? podcast.activeChannelMeta.label
            : activeChannel === 'radio'
            ? radioSegments[safeRadioIndex]?.segmentBadge || '綜合電台'
            : radioSegmentLabel
        }
        activeAccentLabel={
          !isPodcastView && !isKnowledgeChannelActive && !isStoriesChannelActive && dualAccentEnabled
            ? currentAccent === 'en-GB'
              ? 'UK 英音'
              : 'US 美音'
            : undefined
        }
        commuteStageLabel={
          !isPodcastView && !isKnowledgeChannelActive && !isStoriesChannelActive && activeCommute
            ? `階段 ${activeCommute.stageIndex + 1}/${activeCommute.totalStages} · ${activeCommute.stageName}`
            : undefined
        }
        commuteRemainingText={
          !isPodcastView && !isKnowledgeChannelActive && !isStoriesChannelActive && activeCommute
            ? formatSeconds(activeCommute.remainingSeconds)
            : undefined
        }
        coPilotQuizState={isPodcastView || isKnowledgeChannelActive ? null : coPilotQuizState}
        activeMiniStoryHud={
          isPodcastView || isKnowledgeChannelActive || coPilotQuizState?.active ? null : activeMiniStoryHud
        }
        activeChannelHud={!isPodcastView && isKnowledgeChannelActive ? activeChannelHud : null}
        onExit={() => {
          deepFocusDismissedRef.current = true;
          setIsDeepFocusOpen(false);
        }}
        onTogglePlayPause={handleUnifiedTogglePlayPause}
        onReplayCurrent={handleUnifiedReplay}
        onSlowReplayCurrent={handleUnifiedSlowReplay}
        onMarkMastered7Days={isPodcastView ? podcast.handleMarkMastered7Days : undefined}
        onNextTrack={handleUnifiedNext}
        onPrevTrack={handleUnifiedPrev}
        onMarkForReview={
          isPodcastView
            ? podcast.handleMarkForReview
            : isKnowledgeChannelActive
            ? handleMarkCurrentKnowledgeReview
            : () => handleQuickRateCurrent('hard')
        }
      />
    </div>
  );
};
