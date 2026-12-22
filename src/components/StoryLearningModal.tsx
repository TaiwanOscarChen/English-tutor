import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  X,
  Play,
  Pause,
  Volume2,
  Lock,
  Unlock,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  BookOpen,
  ArrowRight,
  HelpCircle,
  Car,
  Shuffle,
  Lightbulb,
  SkipForward,
  Trophy,
  Headphones,
  Gauge,
  Minus,
  Plus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Lesson } from '../types';
import {
  buildDrivePlaylist,
  getCleanSpeechSegments,
  speakAsync,
  clearSpeechQueue,
  sleepWithCancel,
} from '../utils/drivingAudioPlayer';
import {
  buildStoryInteractiveEpisode,
  ScrambleTile,
} from '../utils/storyChallengeBuilder';
import { VoiceToneSelector } from './VoiceToneSelector';
import {
  isAnySpeechPlaying,
  speakEnglish,
  speakChinese,
  unlockAudioContext,
  primeMobileSpeechEngine,
  updateActiveSpeechPlaybackRate,
} from '../utils/speech';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';

interface StoryLearningModalProps {
  isOpen: boolean;
  onClose: () => void;
  lessons: Lesson[];
  initialLessonId?: string;
  speechSpeed: number;
  onMarkLessonVisited?: (lessonId: string) => void;
  onOpenFullDriveMode?: () => void;
}

type ChallengeMode = 'both' | 'fill_only' | 'scramble_only';

type EpisodePhase =
  | 'ready'
  | 'playing_seg1'
  | 'challenge_fill'
  | 'unlocked_seg1'
  | 'playing_seg2'
  | 'challenge_scramble'
  | 'episode_cleared';

type SegmentSpeedKey =
  | 'seg1Narration'
  | 'seg1English'
  | 'seg2Extension'
  | 'challengeAudio';

interface StorySegmentSpeeds {
  seg1Narration: number;
  seg1English: number;
  seg2Extension: number;
  challengeAudio: number;
}

const STORY_SEGMENT_SPEEDS_KEY = 'fse_story_segment_speeds_v1';

const SEGMENT_META: Array<{
  key: SegmentSpeedKey;
  label: string;
  hint: string;
  min: number;
  max: number;
  isChinese?: boolean;
}> = [
  {
    key: 'seg1Narration',
    label: '第 1 段 · 情境旁白（中文）',
    hint: '現場故事引入與中文提示語速',
    min: 0.6,
    max: 1.2,
    isChinese: true,
  },
  {
    key: 'seg1English',
    label: '第 1 段 · 核心英文與拆解',
    hint: '主句與關鍵字音節（聽力輔助建議 0.65x~0.80x）',
    min: 0.55,
    max: 1.2,
  },
  {
    key: 'seg2Extension',
    label: '第 2 段 · 實戰延伸與老外提問',
    hint: '一句多用變化句與外國同事提問語速',
    min: 0.55,
    max: 1.2,
  },
  {
    key: 'challengeAudio',
    label: '挑戰提示音與通關定型原音',
    hint: '填空／重組提示音與通關收尾朗讀語速',
    min: 0.55,
    max: 1.2,
  },
];

function clampSpeed(val: number, min = 0.55, max = 1.2): number {
  const rounded = Math.round(val * 20) / 20;
  return Math.max(min, Math.min(max, Number(rounded.toFixed(2))));
}

function getDefaultSegmentSpeeds(baseSpeed: number): StorySegmentSpeeds {
  const safeBase = clampSpeed(baseSpeed >= 0.55 && baseSpeed <= 1.2 ? baseSpeed : 0.75);
  return {
    seg1Narration: 0.9,
    seg1English: clampSpeed(Math.min(safeBase, safeBase * 0.9), 0.55, 1.2),
    seg2Extension: safeBase,
    challengeAudio: safeBase,
  };
}

function loadStoredSegmentSpeeds(baseSpeed: number): StorySegmentSpeeds {
  const defaults = getDefaultSegmentSpeeds(baseSpeed);
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(STORY_SEGMENT_SPEEDS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        seg1Narration:
          typeof parsed.seg1Narration === 'number'
            ? clampSpeed(parsed.seg1Narration, 0.6, 1.2)
            : defaults.seg1Narration,
        seg1English:
          typeof parsed.seg1English === 'number'
            ? clampSpeed(parsed.seg1English, 0.55, 1.2)
            : defaults.seg1English,
        seg2Extension:
          typeof parsed.seg2Extension === 'number'
            ? clampSpeed(parsed.seg2Extension, 0.55, 1.2)
            : defaults.seg2Extension,
        challengeAudio:
          typeof parsed.challengeAudio === 'number'
            ? clampSpeed(parsed.challengeAudio, 0.55, 1.2)
            : defaults.challengeAudio,
      };
    }
  } catch {}
  return defaults;
}

export const StoryLearningModal: React.FC<StoryLearningModalProps> = ({
  isOpen,
  onClose,
  lessons,
  initialLessonId,
  speechSpeed,
  onMarkLessonVisited,
  onOpenFullDriveMode,
}) => {
  const playlist = useMemo(() => buildDrivePlaylist(lessons), [lessons]);

  const initialIndex = useMemo(() => {
    if (!initialLessonId || playlist.length === 0) return 0;
    const found = playlist.findIndex((p) => p.lessonId === initialLessonId);
    return found >= 0 ? found : 0;
  }, [initialLessonId, playlist]);

  const [episodeIndex, setEpisodeIndex] = useState<number>(initialIndex);
  const [challengeMode, setChallengeMode] = useState<ChallengeMode>('both');
  const [phase, setPhase] = useState<EpisodePhase>('ready');
  const [segmentSpeeds, setSegmentSpeeds] = useState<StorySegmentSpeeds>(() =>
    loadStoredSegmentSpeeds(speechSpeed)
  );
  const [showSpeedPanel, setShowSpeedPanel] = useState<boolean>(false);
  const [activeSpeakingSegment, setActiveSpeakingSegment] = useState<SegmentSpeedKey | null>(null);
  const [speedSyncToast, setSpeedSyncToast] = useState<string | null>(null);
  const [withChineseGuide, setWithChineseGuide] = useState<boolean>(true);
  const [elementarySimpleMode, setElementarySimpleMode] = useState<boolean>(true);
  const [activeNarrationText, setActiveNarrationText] = useState<string>(
    '自然男聲「國小 3 字入門」已就緒，按下開始聽故事，只需練 3 個字就能通關！'
  );
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [waveBars, setWaveBars] = useState<number[]>(() => new Array(16).fill(18));

  // Challenge 1: Word Fill-in-the-Blank state
  const [selectedFillOption, setSelectedFillOption] = useState<string | null>(null);
  const [fillStatus, setFillStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [showFillHint, setShowFillHint] = useState<boolean>(false);

  // Challenge 2: Key Sentence Scramble state
  const [placedTiles, setPlacedTiles] = useState<ScrambleTile[]>([]);
  const [scrambleStatus, setScrambleStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');

  // Session progress metrics
  const [clearedEpisodesCount, setClearedEpisodesCount] = useState<number>(0);
  const [challengeStreak, setChallengeStreak] = useState<number>(0);

  // Live refs so async story audio ALWAYS reads the newest segment speeds without stale closures
  const segmentSpeedsRef = useRef<StorySegmentSpeeds>(segmentSpeeds);
  segmentSpeedsRef.current = segmentSpeeds;
  const activeSpeakingSegmentRef = useRef<SegmentSpeedKey | null>(null);
  const speedToastTimerRef = useRef<number | null>(null);

  // Concurrency guard for async audio flow
  const sessionRef = useRef<number>(0);
  const isPlayingSegmentRef = useRef<boolean>(false);

  const safeIndex = playlist.length > 0 ? episodeIndex % playlist.length : 0;
  const currentEpisode = useMemo(() => {
    if (playlist.length === 0) return null;
    return buildStoryInteractiveEpisode(
      playlist[safeIndex],
      playlist,
      safeIndex,
      elementarySimpleMode
    );
  }, [playlist, safeIndex, elementarySimpleMode]);

  const setLiveSpeakingSegment = useCallback((key: SegmentSpeedKey | null) => {
    activeSpeakingSegmentRef.current = key;
    setActiveSpeakingSegment(key);
  }, []);

  const flashSpeedSyncToast = useCallback((msg: string) => {
    setSpeedSyncToast(msg);
    if (speedToastTimerRef.current !== null) {
      window.clearTimeout(speedToastTimerRef.current);
    }
    speedToastTimerRef.current = window.setTimeout(() => {
      speedToastTimerRef.current = null;
      setSpeedSyncToast(null);
    }, 2000);
  }, []);

  const updateSegmentSpeed = useCallback(
    (key: SegmentSpeedKey, rawNextSpeed: number) => {
      const meta = SEGMENT_META.find((m) => m.key === key);
      const nextVal = clampSpeed(rawNextSpeed, meta?.min ?? 0.55, meta?.max ?? 1.2);
      const nextSpeeds: StorySegmentSpeeds = {
        ...segmentSpeedsRef.current,
        [key]: nextVal,
      };
      segmentSpeedsRef.current = nextSpeeds;
      setSegmentSpeeds(nextSpeeds);
      try {
        localStorage.setItem(STORY_SEGMENT_SPEEDS_KEY, JSON.stringify(nextSpeeds));
      } catch {}

      // 若目前正好在播這一段的 AI 語音，立刻即時同步 playbackRate，不需等待下一句
      let liveSynced = false;
      if (activeSpeakingSegmentRef.current === key && isAnySpeechPlaying()) {
        liveSynced = updateActiveSpeechPlaybackRate(nextVal);
      }
      flashSpeedSyncToast(
        `${meta?.label.split(' · ')[1] || '段落'}語速已設為 ${nextVal.toFixed(2)}x${
          liveSynced ? '（已即時同步播音）' : '（下次發音立即生效）'
        }`
      );
    },
    [flashSpeedSyncToast]
  );

  const applySpeedPreset = useCallback(
    (preset: 'ultra_slow' | 'recommended' | 'native') => {
      playClickSound();
      let nextSpeeds: StorySegmentSpeeds;
      let presetName = '';
      if (preset === 'ultra_slow') {
        nextSpeeds = {
          seg1Narration: 0.8,
          seg1English: 0.65,
          seg2Extension: 0.65,
          challengeAudio: 0.65,
        };
        presetName = '超慢清聽模式 (英文 0.65x)';
      } else if (preset === 'native') {
        nextSpeeds = {
          seg1Narration: 0.95,
          seg1English: 0.9,
          seg2Extension: 0.9,
          challengeAudio: 0.9,
        };
        presetName = '自然語速模式 (英文 0.90x)';
      } else {
        nextSpeeds = {
          seg1Narration: 0.9,
          seg1English: 0.75,
          seg2Extension: 0.75,
          challengeAudio: 0.75,
        };
        presetName = '舒適駕車推薦配速 (英文 0.75x)';
      }
      segmentSpeedsRef.current = nextSpeeds;
      setSegmentSpeeds(nextSpeeds);
      try {
        localStorage.setItem(STORY_SEGMENT_SPEEDS_KEY, JSON.stringify(nextSpeeds));
      } catch {}
      if (activeSpeakingSegmentRef.current && isAnySpeechPlaying()) {
        updateActiveSpeechPlaybackRate(nextSpeeds[activeSpeakingSegmentRef.current]);
      }
      flashSpeedSyncToast(`已套用「${presetName}」並同步至 AI 發音`);
    },
    [flashSpeedSyncToast]
  );

  const handleTestSegmentVoice = useCallback(
    (key: SegmentSpeedKey) => {
      if (!currentEpisode) return;
      playClickSound();
      unlockAudioContext();
      primeMobileSpeechEngine();
      const rate = segmentSpeedsRef.current[key];
      setLiveSpeakingSegment(key);
      if (key === 'seg1Narration') {
        speakChinese(
          currentEpisode.script.openingNarration || '想像一下，現場機台剛跳出提示。',
          rate
        );
      } else if (key === 'seg1English') {
        speakEnglish(currentEpisode.item.english, rate);
      } else if (key === 'seg2Extension') {
        const sample =
          currentEpisode.script.variations[0]?.english ||
          currentEpisode.script.colleagueDialogue.questionEn ||
          currentEpisode.item.english;
        speakEnglish(sample, rate);
      } else {
        speakEnglish(currentEpisode.fillBlank.fullSentence, rate);
      }
    },
    [currentEpisode, setLiveSpeakingSegment]
  );

  const stopAudioSafely = useCallback(() => {
    sessionRef.current++;
    isPlayingSegmentRef.current = false;
    setLiveSpeakingSegment(null);
    clearSpeechQueue();
    setIsSpeaking(false);
  }, [setLiveSpeakingSegment]);

  // Reset to requested daily lesson whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setEpisodeIndex(initialIndex);
      setPhase('ready');
      setSelectedFillOption(null);
      setFillStatus('idle');
      setShowFillHint(false);
      setPlacedTiles([]);
      setScrambleStatus('idle');
      setActiveNarrationText(
        '點擊「開始聽故事」，先聽現場情境與關鍵句，再完成即時挑戰解鎖下一段！'
      );
    } else {
      stopAudioSafely();
    }
  }, [isOpen, initialIndex, stopAudioSafely]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (speedToastTimerRef.current !== null) {
        window.clearTimeout(speedToastTimerRef.current);
      }
      stopAudioSafely();
    };
  }, [stopAudioSafely]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopAudioSafely();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, stopAudioSafely]);

  // Live speaking equalizer animation (throttled to ~10fps with zero idle re-renders)
  useEffect(() => {
    if (!isOpen) return;
    let tick = 0;
    let lastActive: boolean | null = null;
    let settledIdle = false;

    const intervalId = window.setInterval(() => {
      const active = isAnySpeechPlaying();
      if (active !== lastActive) {
        lastActive = active;
        setIsSpeaking(active);
      }
      if (active) {
        tick++;
        settledIdle = false;
        setWaveBars(
          Array.from({ length: 16 }, (_, i) =>
            Math.max(16, Math.min(100, (Math.sin(tick * 0.45 + i * 0.48) * 0.45 + 0.55) * 95))
          )
        );
      } else if (!settledIdle) {
        setWaveBars((prev) => {
          let stillDecaying = false;
          const next = prev.map((v) => {
            const decayed = Math.max(12, v * 0.72);
            if (decayed > 12.5) stillDecaying = true;
            return decayed;
          });
          if (!stillDecaying) {
            settledIdle = true;
            return prev.map(() => 12);
          }
          return next;
        });
      }
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [isOpen]);

  const resetEpisodeChallenges = useCallback(() => {
    setSelectedFillOption(null);
    setFillStatus('idle');
    setShowFillHint(false);
    setPlacedTiles([]);
    setScrambleStatus('idle');
  }, []);

  /**
   * 播放第 1 段故事：自然情境引入 (seg1Narration) ➔ 核心英文句與拆解 (seg1English)
   * 每句播放前皆即時讀取 segmentSpeedsRef，確保調整後的語速立即同步到 AI 發音
   */
  const playSegmentOne = useCallback(async () => {
    if (!currentEpisode) return;
    stopAudioSafely();
    unlockAudioContext();
    primeMobileSpeechEngine();

    const mySession = ++sessionRef.current;
    const isCancelled = () => sessionRef.current !== mySession;
    isPlayingSegmentRef.current = true;
    setPhase('playing_seg1');

    const { item, script } = currentEpisode;
    const segs = getCleanSpeechSegments(item);

    try {
      if (elementarySimpleMode) {
        const elem = script.elementary;
        if (withChineseGuide && elem.buddyIntroZh) {
          setLiveSpeakingSegment('seg1Narration');
          setActiveNarrationText(elem.buddyIntroZh);
          await speakAsync(
            elem.buddyIntroZh,
            'zh-TW',
            segmentSpeedsRef.current.seg1Narration,
            isCancelled,
            240
          );
          if (isCancelled()) return;
        }

        setLiveSpeakingSegment('seg1English');
        setActiveNarrationText(`國小 3 字金句：${elem.simpleEnglish}（${elem.simpleChinese}）`);
        await speakAsync(
          elem.simpleEnglish,
          'en-US',
          segmentSpeedsRef.current.seg1English,
          isCancelled,
          340
        );
        if (isCancelled()) return;

        if (withChineseGuide && elem.batchedBreakdownZh) {
          setLiveSpeakingSegment('seg1Narration');
          setActiveNarrationText(elem.batchedBreakdownZh);
          await speakAsync(
            elem.batchedBreakdownZh,
            'zh-TW',
            segmentSpeedsRef.current.seg1Narration,
            isCancelled,
            240
          );
          if (isCancelled()) return;
        }
      } else {
        if (withChineseGuide && script.openingNarration) {
          setLiveSpeakingSegment('seg1Narration');
          setActiveNarrationText(script.openingNarration);
          await speakAsync(
            script.openingNarration,
            'zh-TW',
            segmentSpeedsRef.current.seg1Narration,
            isCancelled,
            240
          );
          if (isCancelled()) return;
        }

        setLiveSpeakingSegment('seg1English');
        setActiveNarrationText(`核心實戰句：${segs.english}`);
        await speakAsync(
          segs.english,
          'en-US',
          segmentSpeedsRef.current.seg1English,
          isCancelled,
          320
        );
        if (isCancelled()) return;

        if (withChineseGuide && script.breakdownSegments.length > 0) {
          setActiveNarrationText(script.breakdownNarration);
          for (const seg of script.breakdownSegments) {
            if (isCancelled()) return;
            const segKey: SegmentSpeedKey = seg.lang === 'en-US' ? 'seg1English' : 'seg1Narration';
            setLiveSpeakingSegment(segKey);
            const rate = segmentSpeedsRef.current[segKey];
            await speakAsync(seg.text, seg.lang, rate, isCancelled, seg.bufferAfterMs);
            if (isCancelled()) return;
          }
        }
      }

      await sleepWithCancel(260, isCancelled);
      if (isCancelled()) return;

      isPlayingSegmentRef.current = false;
      setLiveSpeakingSegment(null);
      if (challengeMode === 'scramble_only') {
        playSegmentTwoRef.current();
      } else {
        setActiveNarrationText('🔒 第 1 段結束！選出正確單字就能繼續下一段');
        setPhase('challenge_fill');
      }
    } catch {
      if (!isCancelled()) {
        isPlayingSegmentRef.current = false;
        setLiveSpeakingSegment(null);
        setPhase(challengeMode === 'scramble_only' ? 'challenge_scramble' : 'challenge_fill');
      }
    }
  }, [currentEpisode, withChineseGuide, elementarySimpleMode, challengeMode, stopAudioSafely, setLiveSpeakingSegment]);

  /**
   * 播放第 2 段故事：國小加 Please 簡單禮貌句 / 進階實戰延伸 (seg2Extension)
   */
  const playSegmentTwo = useCallback(async () => {
    if (!currentEpisode) return;
    stopAudioSafely();
    unlockAudioContext();
    primeMobileSpeechEngine();

    const mySession = ++sessionRef.current;
    const isCancelled = () => sessionRef.current !== mySession;
    isPlayingSegmentRef.current = true;
    setPhase('playing_seg2');

    const { script } = currentEpisode;

    try {
      if (elementarySimpleMode) {
        const elem = script.elementary;
        if (withChineseGuide && elem.easyUpgradeZh) {
          setLiveSpeakingSegment('seg1Narration');
          setActiveNarrationText(elem.easyUpgradeZh);
          await speakAsync(
            elem.easyUpgradeZh,
            'zh-TW',
            segmentSpeedsRef.current.seg1Narration,
            isCancelled,
            180
          );
          if (isCancelled()) return;
        }
        setLiveSpeakingSegment('seg2Extension');
        setActiveNarrationText(`加 1 字禮貌句：${elem.easyUpgradeEn}`);
        await speakAsync(
          elem.easyUpgradeEn,
          'en-US',
          segmentSpeedsRef.current.seg2Extension,
          isCancelled,
          320
        );
        if (isCancelled()) return;
      } else {
        for (const variation of script.variations) {
          if (isCancelled()) return;
          if (withChineseGuide && variation.chineseCue) {
            setLiveSpeakingSegment('seg1Narration');
            setActiveNarrationText(`${variation.tag}：${variation.chineseCue}`);
            await speakAsync(
              variation.chineseCue,
              'zh-TW',
              segmentSpeedsRef.current.seg1Narration,
              isCancelled,
              160
            );
            if (isCancelled()) return;
          }
          setLiveSpeakingSegment('seg2Extension');
          setActiveNarrationText(`${variation.tag}：${variation.english}`);
          await speakAsync(
            variation.english,
            'en-US',
            segmentSpeedsRef.current.seg2Extension,
            isCancelled,
            340
          );
          if (isCancelled()) return;
        }

        if (withChineseGuide && script.colleagueDialogue.promptZh) {
          setLiveSpeakingSegment('seg1Narration');
          setActiveNarrationText('老外同事現場提問：準備接話！');
          await speakAsync(
            '現在聽聽外國同事怎麼問，等一下重組英文回答他：',
            'zh-TW',
            segmentSpeedsRef.current.seg1Narration,
            isCancelled,
            180
          );
          if (isCancelled()) return;
        }

        setLiveSpeakingSegment('seg2Extension');
        setActiveNarrationText(`同事問：${script.colleagueDialogue.questionEn}`);
        await speakAsync(
          script.colleagueDialogue.questionEn,
          'en-US',
          segmentSpeedsRef.current.seg2Extension,
          isCancelled,
          300
        );
        if (isCancelled()) return;
      }

      isPlayingSegmentRef.current = false;
      setLiveSpeakingSegment(null);
      setActiveNarrationText(
        elementarySimpleMode
          ? '🔒 第 2 段結束！把這 3 個超簡單單字照順序排好就過關！'
          : '🔒 第 2 段結束！請完成「關鍵句重組挑戰」解鎖本集通關與下一段故事'
      );
      setPhase('challenge_scramble');
    } catch {
      if (!isCancelled()) {
        isPlayingSegmentRef.current = false;
        setLiveSpeakingSegment(null);
        setPhase('challenge_scramble');
      }
    }
  }, [currentEpisode, withChineseGuide, elementarySimpleMode, stopAudioSafely, setLiveSpeakingSegment]);

  const playSegmentTwoRef = useRef(playSegmentTwo);
  playSegmentTwoRef.current = playSegmentTwo;

  const markEpisodeCleared = useCallback(
    (episodeLessonId: string, fullSentence: string) => {
      playSuccessChime();
      setClearedEpisodesCount((prev) => prev + 1);
      setPhase('episode_cleared');
      setActiveNarrationText(`通關成功！自然原音定型：${fullSentence}`);
      if (onMarkLessonVisited) {
        onMarkLessonVisited(episodeLessonId);
      }
      try {
        confetti({
          particleCount: 36,
          spread: 55,
          origin: { y: 0.72 },
          colors: ['#22d3ee', '#fbbf24', '#34d399'],
        });
      } catch {}
      setLiveSpeakingSegment('challengeAudio');
      speakEnglish(fullSentence, segmentSpeedsRef.current.challengeAudio);
    },
    [onMarkLessonVisited, setLiveSpeakingSegment]
  );

  // Handle Fill-in-the-Blank option selection
  const handleSelectFillOption = (option: string) => {
    if (!currentEpisode || fillStatus === 'correct') return;
    playClickSound();
    setSelectedFillOption(option);

    const isCorrect =
      option.trim().toLowerCase() ===
      currentEpisode.fillBlank.targetWord.trim().toLowerCase();

    if (isCorrect) {
      setFillStatus('correct');
      setChallengeStreak((prev) => prev + 1);
      if (challengeMode === 'fill_only') {
        markEpisodeCleared(
          currentEpisode.item.lessonId,
          currentEpisode.fillBlank.fullSentence
        );
      } else {
        playSuccessChime();
        setPhase('unlocked_seg1');
        setActiveNarrationText(
          `答對了！「${currentEpisode.fillBlank.targetWord}」已解鎖第 2 段延伸實戰故事`
        );
        setLiveSpeakingSegment('challengeAudio');
        speakEnglish(
          currentEpisode.fillBlank.fullSentence,
          segmentSpeedsRef.current.challengeAudio
        );
      }
    } else {
      setFillStatus('wrong');
      setShowFillHint(true);
      setChallengeStreak(0);
    }
  };

  // Remaining tiles in Scramble word bank
  const availableScrambleTiles = useMemo(() => {
    if (!currentEpisode) return [];
    const placedIds = new Set(placedTiles.map((t) => t.id));
    return currentEpisode.scramble.shuffledChunks.filter((t) => !placedIds.has(t.id));
  }, [currentEpisode, placedTiles]);

  const validateScrambleAttempt = useCallback(
    (candidateTiles: ScrambleTile[]) => {
      if (!currentEpisode) return;
      const targetChunks = currentEpisode.scramble.orderedChunks;
      if (candidateTiles.length !== targetChunks.length) return;

      const userJoined = candidateTiles
        .map((t) => t.text.trim())
        .join(' ')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      const expectedJoined = targetChunks
        .map((t) => t.trim())
        .join(' ')
        .replace(/\s+/g, ' ')
        .toLowerCase();

      if (userJoined === expectedJoined) {
        setScrambleStatus('correct');
        setChallengeStreak((prev) => prev + 1);
        markEpisodeCleared(
          currentEpisode.item.lessonId,
          currentEpisode.scramble.targetSentence
        );
      } else {
        setScrambleStatus('wrong');
        setChallengeStreak(0);
      }
    },
    [currentEpisode, markEpisodeCleared]
  );

  const handleTapBankTile = (tile: ScrambleTile) => {
    if (!currentEpisode || scrambleStatus === 'correct') return;
    playClickSound();
    setScrambleStatus('idle');
    const nextPlaced = [...placedTiles, tile];
    setPlacedTiles(nextPlaced);
    if (nextPlaced.length === currentEpisode.scramble.orderedChunks.length) {
      validateScrambleAttempt(nextPlaced);
    }
  };

  const handleRemovePlacedTile = (tileId: string) => {
    if (scrambleStatus === 'correct') return;
    playClickSound();
    setScrambleStatus('idle');
    setPlacedTiles((prev) => prev.filter((t) => t.id !== tileId));
  };

  const handleScrambleHintNext = () => {
    if (!currentEpisode || scrambleStatus === 'correct') return;
    playClickSound();
    const targetChunks = currentEpisode.scramble.orderedChunks;

    let validPrefixLen = 0;
    while (
      validPrefixLen < placedTiles.length &&
      validPrefixLen < targetChunks.length &&
      placedTiles[validPrefixLen].text.toLowerCase() ===
        targetChunks[validPrefixLen].toLowerCase()
    ) {
      validPrefixLen++;
    }

    const keptPrefix = placedTiles.slice(0, validPrefixLen);
    const keptIds = new Set(keptPrefix.map((t) => t.id));
    const neededText = targetChunks[validPrefixLen];
    if (!neededText) return;

    const matchingTile = currentEpisode.scramble.shuffledChunks.find(
      (t) => !keptIds.has(t.id) && t.text.toLowerCase() === neededText.toLowerCase()
    );
    if (!matchingTile) return;

    const nextPlaced = [...keptPrefix, matchingTile];
    setScrambleStatus('idle');
    setPlacedTiles(nextPlaced);
    if (nextPlaced.length === targetChunks.length) {
      validateScrambleAttempt(nextPlaced);
    }
  };

  const handleAdvanceToNextEpisode = () => {
    if (playlist.length === 0) return;
    playClickSound();
    stopAudioSafely();
    resetEpisodeChallenges();
    const nextIdx = (safeIndex + 1) % playlist.length;
    setEpisodeIndex(nextIdx);
    setPhase('ready');
    setActiveNarrationText('已切換下一集故事！點擊「開始聽故事」繼續互動闖關');
  };

  const handleJumpToChallengeNow = () => {
    playClickSound();
    stopAudioSafely();
    if (phase === 'playing_seg1' || phase === 'ready') {
      if (challengeMode === 'scramble_only') {
        setPhase('challenge_scramble');
        setActiveNarrationText('🔒 請完成「關鍵句重組挑戰」解鎖下一集故事');
      } else {
        setPhase('challenge_fill');
        setActiveNarrationText('🔒 請完成「單字填空挑戰」解鎖下一段故事');
      }
    } else if (phase === 'playing_seg2') {
      setPhase('challenge_scramble');
      setActiveNarrationText('🔒 請完成「關鍵句重組挑戰」解鎖下一集故事');
    }
  };

  if (!isOpen || !currentEpisode) return null;

  const isLockedOnChallenge =
    phase === 'challenge_fill' || phase === 'challenge_scramble';
  const isPlayingNow = phase === 'playing_seg1' || phase === 'playing_seg2';

  // Determine the currently relevant segment key for inline quick stepper
  const contextualSegmentKey: SegmentSpeedKey =
    activeSpeakingSegment ||
    (phase === 'playing_seg1' || phase === 'ready'
      ? 'seg1English'
      : phase === 'playing_seg2' || phase === 'unlocked_seg1'
      ? 'seg2Extension'
      : 'challengeAudio');

  const contextualMeta =
    SEGMENT_META.find((m) => m.key === contextualSegmentKey) || SEGMENT_META[1];
  const contextualSpeed = segmentSpeeds[contextualSegmentKey];

  const progressSteps =
    challengeMode === 'fill_only'
      ? [
          { id: 'seg1', label: '① 聽現場故事', active: phase === 'playing_seg1', done: phase === 'challenge_fill' || phase === 'episode_cleared' },
          { id: 'fill', label: '② 單字填空解鎖', active: phase === 'challenge_fill', done: phase === 'episode_cleared' },
        ]
      : challengeMode === 'scramble_only'
      ? [
          { id: 'seg1', label: '① 聽情境與延伸', active: phase === 'playing_seg1' || phase === 'playing_seg2', done: phase === 'challenge_scramble' || phase === 'episode_cleared' },
          { id: 'scramble', label: '② 關鍵句重組', active: phase === 'challenge_scramble', done: phase === 'episode_cleared' },
        ]
      : [
          { id: 'seg1', label: '① 情境故事', active: phase === 'playing_seg1', done: ['challenge_fill', 'unlocked_seg1', 'playing_seg2', 'challenge_scramble', 'episode_cleared'].includes(phase) },
          { id: 'fill', label: '② 單字填空', active: phase === 'challenge_fill', done: ['unlocked_seg1', 'playing_seg2', 'challenge_scramble', 'episode_cleared'].includes(phase) },
          { id: 'seg2', label: '③ 實戰延伸', active: phase === 'unlocked_seg1' || phase === 'playing_seg2', done: ['challenge_scramble', 'episode_cleared'].includes(phase) },
          { id: 'scramble', label: '④ 句型重組', active: phase === 'challenge_scramble', done: phase === 'episode_cleared' },
        ];

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/85 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-learning-modal-title"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18 }}
          className="w-full max-w-2xl max-h-[92vh] bg-slate-950 border border-slate-700/90 rounded-2xl shadow-2xl shadow-black/60 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 sm:px-5 py-3.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-300 shrink-0">
                  <Headphones className="w-4 h-4" />
                </span>
                <h2
                  id="story-learning-modal-title"
                  className="text-base sm:text-lg font-black text-slate-100 truncate"
                >
                  故事中學習 · 即時互動闖關
                </h2>
              </div>
              <p className="text-[11px] font-mono text-cyan-300/90 mt-0.5 truncate">
                {currentEpisode.script.episodeTitle} · {currentEpisode.script.chapterTag}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                id="story-modal-speed-toggle-btn"
                type="button"
                onClick={() => {
                  playClickSound();
                  setShowSpeedPanel((prev) => !prev);
                }}
                aria-expanded={showSpeedPanel}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
                  showSpeedPanel
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-cyan-300'
                }`}
                title="獨立調整每一段落的 AI 發音語速，協助克服聽力障礙"
              >
                <Gauge className="w-3.5 h-3.5 shrink-0" />
                <span>分段語速</span>
                {showSpeedPanel ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  stopAudioSafely();
                  onClose();
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                aria-label="關閉故事中學習視窗"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Expandable Per-Segment Independent Speed Panel */}
          <AnimatePresence>
            {showSpeedPanel && (
              <motion.div
                id="story-segment-speed-panel"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden border-b border-cyan-500/30 bg-slate-900/95 shrink-0"
              >
                <div className="p-3.5 sm:p-4 space-y-3">
                  {/* Top Row: Hearing-Aid Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5" />
                      <span>各段落獨立語速（調整後立即同步 AI 發音）</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applySpeedPreset('ultra_slow')}
                        className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold cursor-pointer"
                      >
                        超慢清聽 0.65x
                      </button>
                      <button
                        type="button"
                        onClick={() => applySpeedPreset('recommended')}
                        className="px-2 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-[11px] font-bold cursor-pointer"
                      >
                        聽力強化推薦
                      </button>
                      <button
                        type="button"
                        onClick={() => applySpeedPreset('native')}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer"
                      >
                        自然原速 1.0x
                      </button>
                    </div>
                  </div>

                  {/* Voice Tone Adjuster inside Story Learning Modal */}
                  <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                    <VoiceToneSelector
                      variant="compact"
                      speechSpeed={segmentSpeeds.seg1English}
                      previewText={currentEpisode.item.english}
                      className="w-full justify-between"
                    />
                  </div>

                  {/* 4 Independent Segment Speed Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SEGMENT_META.map((seg) => {
                      const val = segmentSpeeds[seg.key];
                      const isLiveSeg = activeSpeakingSegment === seg.key && isSpeaking;
                      return (
                        <div
                          key={seg.key}
                          className={`p-2.5 rounded-xl border space-y-1.5 transition-colors ${
                            isLiveSeg
                              ? 'bg-cyan-950/45 border-cyan-400/60'
                              : 'bg-slate-950/90 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] font-black text-slate-100 flex items-center gap-1.5 truncate">
                                <span className="truncate">{seg.label}</span>
                                {isLiveSeg && (
                                  <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                                    ● 播音中
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {seg.hint}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleTestSegmentVoice(seg.key)}
                              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                              title={`以 ${val.toFixed(2)}x 試聽此段落 AI 發音`}
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>試聽</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                playClickSound();
                                updateSegmentSpeed(seg.key, val - 0.05);
                              }}
                              disabled={val <= seg.min}
                              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
                              aria-label={`調慢${seg.label}語速`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>

                            <input
                              type="range"
                              min={seg.min}
                              max={seg.max}
                              step={0.05}
                              value={val}
                              onChange={(e) =>
                                updateSegmentSpeed(seg.key, parseFloat(e.target.value))
                              }
                              aria-label={`${seg.label}語速滑桿`}
                              className="flex-1 accent-cyan-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                            />

                            <button
                              type="button"
                              onClick={() => {
                                playClickSound();
                                updateSegmentSpeed(seg.key, val + 0.05);
                              }}
                              disabled={val >= seg.max}
                              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
                              aria-label={`加快${seg.label}語速`}
                            >
                              <Plus className="w-3 h-3" />
                            </button>

                            <span className="w-11 text-right font-mono font-black text-xs text-amber-300 tabular-nums shrink-0">
                              {val.toFixed(2)}x
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Challenge Mode & Stage Progress Bar */}
          <div className="px-4 sm:px-5 py-2.5 bg-slate-900/60 border-b border-slate-800/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                {[
                  { id: 'both', label: '雙關卡闖關' },
                  { id: 'fill_only', label: '單字填空' },
                  { id: 'scramble_only', label: '關鍵句重組' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      stopAudioSafely();
                      setChallengeMode(m.id as ChallengeMode);
                      resetEpisodeChallenges();
                      setPhase('ready');
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      challengeMode === m.id
                        ? 'bg-amber-400 text-slate-950 font-black'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* 國小 3 字超簡單 / 進階原句切換 */}
                <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      stopAudioSafely();
                      resetEpisodeChallenges();
                      setElementarySimpleMode(true);
                      setPhase('ready');
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      elementarySimpleMode
                        ? 'bg-emerald-500 text-slate-950 font-black'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    國小 3 字入門
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      stopAudioSafely();
                      resetEpisodeChallenges();
                      setElementarySimpleMode(false);
                      setPhase('ready');
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      !elementarySimpleMode
                        ? 'bg-cyan-500 text-slate-950 font-black'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    進階原句
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setWithChineseGuide((prev) => !prev);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    withChineseGuide
                      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {withChineseGuide ? '男聲中文引導：開' : '純英文聽力'}
                </button>
              </div>
            </div>

            {/* Step Indicator */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {progressSteps.map((st) => (
                <div
                  key={st.id}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-between gap-1 transition-colors ${
                    st.done
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : st.active
                      ? 'bg-amber-400/15 border-amber-400/50 text-amber-200'
                      : 'bg-slate-950/70 border-slate-800 text-slate-500'
                  }`}
                >
                  <span className="truncate">{st.label}</span>
                  {st.done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : st.active ? (
                    <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                  ) : (
                    <Lock className="w-3 h-3 text-slate-600 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Scrollable Main Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Live Speed Sync Toast */}
            <AnimatePresence>
              {speedSyncToast && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="px-3 py-1.5 rounded-xl bg-cyan-950/80 border border-cyan-400/45 text-cyan-200 text-xs font-bold text-center"
                >
                  {speedSyncToast}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Upper Section: Live Story Audio Stage */}
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-300">
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>現場故事場景</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                    {currentEpisode.script.storyCardSummary}
                  </p>
                </div>

                {/* Mini Visualizer */}
                <div
                  className="flex items-end gap-0.5 h-7 w-20 shrink-0 px-1.5 py-1 rounded-lg bg-slate-950 border border-slate-800"
                  aria-hidden="true"
                >
                  {waveBars.map((h, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-full transition-all duration-75 ${
                        isSpeaking
                          ? 'bg-gradient-to-t from-cyan-500 to-amber-300'
                          : 'bg-slate-700'
                      }`}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>

              {/* Elementary 3-Word Building Blocks (點擊任一塊慢速男聲朗讀) */}
              {elementarySimpleMode && (
                <div className="grid grid-cols-3 gap-2">
                  {currentEpisode.script.elementary.blocks.map((block, bIdx) => (
                    <button
                      key={bIdx}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setLiveSpeakingSegment('seg1English');
                        speakEnglish(block.en, segmentSpeedsRef.current.seg1English);
                      }}
                      className="flex flex-col items-center justify-center px-2 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-emerald-500/35 hover:border-emerald-400 transition-colors cursor-pointer text-center"
                      title={`點擊用自然男聲慢讀「${block.en}」`}
                    >
                      <span className="text-[10px] font-mono font-bold text-emerald-400">
                        {block.stepLabel}
                      </span>
                      <span className="text-sm sm:text-base font-black font-mono text-white mt-0.5 break-words">
                        {block.en}
                      </span>
                      <span className="text-xs font-black text-amber-300 mt-0.5">
                        {block.taiwanSound}
                      </span>
                      <span className="text-[11px] text-slate-400 font-sans">
                        {block.zh}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Active Subtitle Box */}
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs sm:text-sm text-slate-100 font-medium leading-relaxed flex items-center justify-between gap-3">
                <span className="min-w-0 break-words">{activeNarrationText}</span>
                {isPlayingNow && (
                  <button
                    type="button"
                    onClick={handleJumpToChallengeNow}
                    className="px-2.5 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-[11px] font-bold shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    直接挑戰
                  </button>
                )}
              </div>

              {/* Audio Action Buttons + Live Contextual Segment Speed Stepper */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {phase === 'ready' && (
                    <button
                      id="story-modal-start-btn"
                      type="button"
                      onClick={() => {
                        playClickSound();
                        playSegmentOne();
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>開始聽本集故事</span>
                    </button>
                  )}

                  {isPlayingNow && (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        stopAudioSafely();
                        setPhase(phase === 'playing_seg1' ? 'ready' : 'unlocked_seg1');
                        setActiveNarrationText('已暫停播放，隨時可重新聆聽或直接進入挑戰');
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      <span>暫停故事</span>
                    </button>
                  )}

                  {!isPlayingNow && phase !== 'ready' && (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        if (phase === 'challenge_fill') {
                          playSegmentOne();
                        } else if (phase === 'challenge_scramble') {
                          playSegmentTwo();
                        } else {
                          setLiveSpeakingSegment('challengeAudio');
                          speakEnglish(
                            currentEpisode.item.english,
                            segmentSpeedsRef.current.challengeAudio
                          );
                        }
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                      <span>
                        {phase === 'challenge_fill'
                          ? '重聽第 1 段故事'
                          : phase === 'challenge_scramble'
                          ? '重聽第 2 段故事'
                          : '重聽核心原音'}
                      </span>
                    </button>
                  )}

                  {phase === 'ready' && (
                    <button
                      type="button"
                      onClick={handleJumpToChallengeNow}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5 text-cyan-400" />
                      <span>略過旁白直接挑戰</span>
                    </button>
                  )}
                </div>

                {/* Inline Live Speed Stepper for Active Segment */}
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px]"
                  title="即時調整當前段落 AI 語速"
                >
                  <span className="text-slate-400 font-bold truncate max-w-[96px]">
                    {contextualMeta.label.split(' · ')[1] || '本段語速'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      updateSegmentSpeed(contextualSegmentKey, contextualSpeed - 0.05);
                    }}
                    disabled={contextualSpeed <= contextualMeta.min}
                    className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
                    aria-label="調慢當前段落語速"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setShowSpeedPanel((prev) => !prev);
                    }}
                    className="font-mono font-black text-amber-300 tabular-nums px-1 hover:text-cyan-300 cursor-pointer"
                    title="點擊展開完整四段獨立語速面板"
                  >
                    {contextualSpeed.toFixed(2)}x
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      updateSegmentSpeed(contextualSegmentKey, contextualSpeed + 0.05);
                    }}
                    disabled={contextualSpeed >= contextualMeta.max}
                    className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
                    aria-label="加快當前段落語速"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Lower Section: Interactive Challenge Gate */}
            {phase === 'ready' || phase === 'playing_seg1' || phase === 'playing_seg2' ? (
              <div className="rounded-2xl bg-slate-900/50 border border-dashed border-slate-700/90 p-5 text-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 mx-auto flex items-center justify-center text-amber-300">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="text-sm font-black text-slate-200">
                  {phase === 'playing_seg2'
                    ? '第 2 段播完即將解鎖【關鍵句重組】挑戰'
                    : '聽完故事段落後，將觸發【單字填空 / 關鍵句重組】即時挑戰'}
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                  專心聽關鍵動詞、機台元件與實戰延伸用法；覺得太快可隨時點上方「分段語速」個別放慢！
                </p>
              </div>
            ) : null}

            {/* CHALLENGE 1: WORD FILL-IN-THE-BLANK */}
            {(phase === 'challenge_fill' || phase === 'unlocked_seg1') && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
                  phase === 'unlocked_seg1'
                    ? 'bg-emerald-950/25 border-emerald-500/45'
                    : 'bg-slate-900/95 border-amber-400/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {phase === 'unlocked_seg1' ? (
                      <Unlock className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Lock className="w-4 h-4 text-amber-400" />
                    )}
                    <span className="text-sm font-black text-slate-100">
                      {phase === 'unlocked_seg1'
                        ? '關卡 ① 已解鎖！可以繼續聽第 2 段延伸故事'
                        : '關卡 ① · 故事單字填空（完成解鎖下一段）'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setLiveSpeakingSegment('challengeAudio');
                      speakEnglish(
                        currentEpisode.fillBlank.fullSentence,
                        segmentSpeedsRef.current.challengeAudio
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 tabular-nums"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>聽提示音 ({segmentSpeeds.challengeAudio.toFixed(2)}x)</span>
                  </button>
                </div>

                {/* Sentence with Blank */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-center">
                  <div className="text-lg sm:text-2xl font-mono font-black text-slate-100 leading-relaxed flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
                    {currentEpisode.fillBlank.beforeBlank && (
                      <span>{currentEpisode.fillBlank.beforeBlank.trim()}</span>
                    )}
                    <span
                      className={`inline-flex items-center justify-center min-w-[110px] px-3 py-1 rounded-xl border-2 text-base sm:text-xl transition-all ${
                        fillStatus === 'correct'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : fillStatus === 'wrong'
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                          : 'bg-amber-400/10 border-dashed border-amber-400/70 text-amber-300'
                      }`}
                    >
                      {fillStatus === 'correct'
                        ? currentEpisode.fillBlank.targetWord
                        : selectedFillOption || '________'}
                    </span>
                    {currentEpisode.fillBlank.afterBlank && (
                      <span>{currentEpisode.fillBlank.afterBlank.trim()}</span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400 font-sans">
                    中文句意：{currentEpisode.fillBlank.chineseTranslation}
                  </p>
                  {showFillHint && fillStatus !== 'correct' && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-bold">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>空格提示：{currentEpisode.fillBlank.targetHintZh}（可點「分段語速」放慢再聽）</span>
                    </div>
                  )}
                </div>

                {/* 4 Choice Tiles */}
                <div className="grid grid-cols-2 gap-2.5">
                  {currentEpisode.fillBlank.options.map((opt) => {
                    const isPicked = selectedFillOption === opt;
                    const isRightOpt =
                      opt.toLowerCase() ===
                      currentEpisode.fillBlank.targetWord.toLowerCase();
                    let styleClass =
                      'bg-slate-950 hover:bg-slate-800 border-slate-700 hover:border-cyan-400/60 text-slate-100';
                    if (fillStatus === 'correct' && isRightOpt) {
                      styleClass =
                        'bg-emerald-500/25 border-emerald-400 text-emerald-100 shadow-lg shadow-emerald-500/15';
                    } else if (isPicked && fillStatus === 'wrong') {
                      styleClass = 'bg-rose-500/20 border-rose-500/70 text-rose-200';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={fillStatus === 'correct'}
                        onClick={() => handleSelectFillOption(opt)}
                        className={`min-h-[48px] px-3 py-2.5 rounded-xl border-2 font-mono font-black text-sm sm:text-base transition-all cursor-pointer disabled:cursor-default ${styleClass}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {phase === 'unlocked_seg1' && (
                  <div className="pt-1 flex justify-end">
                    <button
                      id="story-modal-continue-seg2-btn"
                      type="button"
                      onClick={() => {
                        playClickSound();
                        playSegmentTwo();
                      }}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-sm flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-cyan-500/20"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>繼續聽第 2 段故事（實戰延伸與問答）</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {/* CHALLENGE 2: KEY SENTENCE SCRAMBLE */}
            {phase === 'challenge_scramble' && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-slate-900/95 border border-cyan-400/45 p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-cyan-400" />
                    <span className="text-sm font-black text-slate-100">
                      關卡 ② · 關鍵句重組（答對解鎖下一集故事）
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setLiveSpeakingSegment('challengeAudio');
                      speakEnglish(
                        currentEpisode.scramble.targetSentence,
                        segmentSpeedsRef.current.challengeAudio
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 tabular-nums"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>聽原句提示 ({segmentSpeeds.challengeAudio.toFixed(2)}x)</span>
                  </button>
                </div>

                {/* Colleague Q + Chinese Target */}
                <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/25 space-y-1">
                  <div className="text-[11px] font-mono text-cyan-300 font-bold">
                    外國同事問：{currentEpisode.scramble.promptContextEn}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-100">
                    請重組你要回答的英文：「{currentEpisode.scramble.chineseTarget}」
                  </div>
                </div>

                {/* Answer Construction Tray */}
                <div
                  className={`min-h-[68px] p-3 rounded-xl border-2 flex flex-wrap items-center gap-2 transition-colors ${
                    scrambleStatus === 'wrong'
                      ? 'bg-rose-950/25 border-rose-500/60'
                      : 'bg-slate-950 border-slate-700'
                  }`}
                >
                  {placedTiles.length === 0 ? (
                    <span className="text-xs text-slate-500 font-mono mx-auto">
                      依序點擊下方英文語塊，組合完整實戰回覆...
                    </span>
                  ) : (
                    placedTiles.map((tile) => (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => handleRemovePlacedTile(tile.id)}
                        className="px-3 py-2 rounded-lg bg-cyan-500/20 hover:bg-rose-500/20 border border-cyan-400/60 text-cyan-100 font-mono font-bold text-sm cursor-pointer transition-colors"
                        title="點擊退回詞庫"
                      >
                        {tile.text}
                      </button>
                    ))
                  )}
                </div>

                {scrambleStatus === 'wrong' && (
                  <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
                    <span>順序差一點點！點擊上方語塊可退回，或點「提示下一字」</span>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setPlacedTiles([]);
                        setScrambleStatus('idle');
                      }}
                      className="px-2 py-1 rounded-md bg-rose-500/25 hover:bg-rose-500/40 text-rose-100 shrink-0 cursor-pointer"
                    >
                      清空重排
                    </button>
                  </div>
                )}

                {/* Shuffled Word Bank */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {availableScrambleTiles.map((tile) => (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => handleTapBankTile(tile)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border-2 border-slate-700 hover:border-amber-400/70 text-slate-100 font-mono font-bold text-sm transition-all active:scale-95 cursor-pointer"
                    >
                      {tile.text}
                    </button>
                  ))}
                </div>

                {/* Scramble Helper Controls */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setPlacedTiles([]);
                      setScrambleStatus('idle');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>清空重來</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleScrambleHintNext}
                    className="px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
                    <span>提示下一個字</span>
                  </button>
                </div>
              </motion.div>
            )}

            {/* EPISODE CLEARED CELEBRATION */}
            {phase === 'episode_cleared' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl bg-emerald-950/35 border border-emerald-500/50 p-5 space-y-3 text-center"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 mx-auto flex items-center justify-center text-emerald-300">
                  <Trophy className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base sm:text-lg font-black text-emerald-200">
                    本集故事挑戰全數通關！
                  </h3>
                  <p className="text-sm sm:text-base font-mono font-bold text-slate-100">
                    {currentEpisode.item.english}
                  </p>
                  <p className="text-xs text-slate-300 font-sans">
                    {currentEpisode.item.chinese}
                  </p>
                </div>

                {/* Bonus Practical Variations Recap */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-left">
                  {currentEpisode.script.variations.map((v, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setLiveSpeakingSegment('seg2Extension');
                        speakEnglish(v.english, segmentSpeedsRef.current.seg2Extension);
                      }}
                      className="p-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-slate-800 hover:border-emerald-400/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-amber-300 font-bold">
                        <span>延伸應用 · {v.tag}</span>
                        <Volume2 className="w-3 h-3 text-cyan-400" />
                      </div>
                      <div className="text-xs font-mono text-slate-100 mt-0.5">
                        {v.english}
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </div>

          {/* Footer Bar: Strict Lock / Unlock Progression */}
          <div className="px-4 sm:px-5 py-3 bg-slate-900/95 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 text-xs font-mono text-slate-400 tabular-nums">
              <span>
                已通關 <strong className="text-emerald-300">{clearedEpisodesCount}</strong> 集
              </span>
              <span className="text-slate-700">·</span>
              <span>
                連勝 <strong className="text-amber-300">{challengeStreak}</strong> 題
              </span>
              {onOpenFullDriveMode && (
                <>
                  <span className="text-slate-700 hidden sm:inline">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      stopAudioSafely();
                      onClose();
                      onOpenFullDriveMode();
                    }}
                    className="hidden sm:inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-bold cursor-pointer"
                  >
                    <Car className="w-3.5 h-3.5" />
                    <span>切換免手駕車模式</span>
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {isLockedOnChallenge ? (
                <button
                  type="button"
                  disabled
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 text-xs font-bold flex items-center gap-1.5 cursor-not-allowed"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>完成上方挑戰以解鎖下一段</span>
                </button>
              ) : phase === 'unlocked_seg1' ? (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    playSegmentTwo();
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>繼續聽第 2 段</span>
                </button>
              ) : phase === 'episode_cleared' ? (
                <button
                  id="story-modal-next-episode-btn"
                  type="button"
                  onClick={handleAdvanceToNextEpisode}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20"
                >
                  <span>解鎖下一集故事</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    if (isPlayingNow) {
                      handleJumpToChallengeNow();
                    } else {
                      playSegmentOne();
                    }
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlayingNow ? (
                    <>
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>立即進入挑戰</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>開始聽故事</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
