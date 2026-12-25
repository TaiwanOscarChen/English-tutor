import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lesson } from '../types';
import {
  ListeningRhythmMode,
  PODCAST_CHANNELS,
  PodcastChannelId,
  PodcastQueueItem,
  SentenceLoopMode,
  bindDriveMediaSessionHandlers,
  buildPodcastQueue,
  cycleSentenceLoopMode,
  estimateRemainingMinutes,
  getNextBatchCursor,
  getOneStepSlowerRate,
  loadPodcastCheckpoint,
  loadPodcastPrefs,
  markPodcastItemMastered7Days,
  markPodcastItemPlayed,
  restorePodcastQueueFromCheckpoint,
  savePodcastCheckpoint,
  savePodcastPrefs,
  syncDriveMediaSession,
} from '../utils/drivePodcastEngine';
import { speechEngine } from '../utils/speechEngine';
import { playClickSound, playDriveMarkReviewCue, playSoftFollowDing } from '../utils/audioEffects';
import { recordSentenceHeard } from '../utils/driveListeningStats';
import { recordSentenceMistake, recordSentenceReplay } from '../utils/silentWeakPointTracker';
import { CommuteTimerOptionId } from '../data/ssotAppConfig';
import { startAudioKeepAlive, stopAudioKeepAlive } from '../utils/audioKeepAlive';

export interface UseDrivePodcastPlayerOptions {
  lessons: Lesson[];
  bookmarkedLessonIds: string[];
  speechRate: number;
  commuteTimerOption: CommuteTimerOptionId;
  isPodcastViewActive: boolean;
  onStopOtherChannels: () => void;
  onShowToast: (msg: string) => void;
  onResetBackgroundPauseFlag: () => void;
  onSleepTimerEndOfRound?: () => void;
}

export function useDrivePodcastPlayer({
  lessons,
  bookmarkedLessonIds,
  speechRate,
  commuteTimerOption,
  isPodcastViewActive,
  onStopOtherChannels,
  onShowToast,
  onResetBackgroundPauseFlag,
  onSleepTimerEndOfRound,
}: UseDrivePodcastPlayerOptions) {
  const initialPrefs = useMemo(() => loadPodcastPrefs(), []);

  const [podcastChannel, setPodcastChannel] = useState<PodcastChannelId>(() => {
    const cp = loadPodcastCheckpoint();
    return cp?.channel || initialPrefs.channel;
  });
  const [rhythmMode, setRhythmMode] = useState<ListeningRhythmMode>(initialPrefs.rhythm);
  const [loopMode, setLoopMode] = useState<SentenceLoopMode>(initialPrefs.loopMode);

  // Restore exact checkpoint queue on initial mount if available
  const initialQueueState = useMemo(() => {
    const cp = loadPodcastCheckpoint();
    if (cp) {
      const restored = restorePodcastQueueFromCheckpoint(cp, lessons, bookmarkedLessonIds);
      if (restored && restored.queue.length > 0) {
        return {
          channel: cp.channel,
          queue: restored.queue,
          index: restored.currentIndex,
        };
      }
    }
    const fresh = buildPodcastQueue(initialPrefs.channel, {
      lessons,
      bookmarkedLessonIds,
    });
    return {
      channel: initialPrefs.channel,
      queue: fresh,
      index: 0,
    };
    // Initial hydration only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [queue, setQueue] = useState<PodcastQueueItem[]>(initialQueueState.queue);
  const [currentIndex, setCurrentIndex] = useState<number>(initialQueueState.index);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [stepPrompt, setStepPrompt] = useState<string>('上車一按就播 · 已就緒');
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [hideChineseForBlindGuess, setHideChineseForBlindGuess] = useState<boolean>(false);
  const [quizRevealed, setQuizRevealed] = useState<boolean>(true);
  const [rampStageLabel, setRampStageLabel] = useState<string | null>(null);
  const [repeatProgressLabel, setRepeatProgressLabel] = useState<string | null>(null);
  const [markedReviewIds, setMarkedReviewIds] = useState<Record<string, boolean>>({});

  // Live refs for async playback loop
  const sessionRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const queueRef = useRef<PodcastQueueItem[]>(queue);
  const currentIndexRef = useRef<number>(currentIndex);
  const channelRef = useRef<PodcastChannelId>(podcastChannel);
  const rhythmRef = useRef<ListeningRhythmMode>(rhythmMode);
  const loopModeRef = useRef<SentenceLoopMode>(loopMode);
  const speechRateRef = useRef<number>(speechRate);
  const commuteTimerOptionRef = useRef<CommuteTimerOptionId>(commuteTimerOption);
  const sleepCancelRef = useRef<(() => void) | null>(null);

  queueRef.current = queue;
  currentIndexRef.current = currentIndex;
  channelRef.current = podcastChannel;
  rhythmRef.current = rhythmMode;
  loopModeRef.current = loopMode;
  speechRateRef.current = speechRate || 0.75;
  commuteTimerOptionRef.current = commuteTimerOption;

  // Rebuild queue if lessons load asynchronously and queue was empty
  useEffect(() => {
    if (queueRef.current.length === 0 && lessons.length > 0) {
      const built = buildPodcastQueue(channelRef.current, {
        lessons,
        bookmarkedLessonIds,
      });
      queueRef.current = built;
      setQueue(built);
      currentIndexRef.current = 0;
      setCurrentIndex(0);
    }
  }, [lessons, bookmarkedLessonIds]);

  const safeIndex = queue.length > 0 ? Math.max(0, Math.min(currentIndex, queue.length - 1)) : 0;
  const currentItem = queue[safeIndex];

  const activeChannelMeta = useMemo(
    () => PODCAST_CHANNELS.find((c) => c.id === podcastChannel) || PODCAST_CHANNELS[0],
    [podcastChannel]
  );

  const remainingMinutes = useMemo(
    () => estimateRemainingMinutes(queue, safeIndex, speechRate || 0.75, rhythmMode, loopMode),
    [queue, safeIndex, speechRate, rhythmMode, loopMode]
  );

  const persistCheckpoint = useCallback(
    (ch: PodcastChannelId, q: PodcastQueueItem[], idx: number) => {
      if (!q.length) return;
      const clamped = Math.max(0, Math.min(idx, q.length - 1));
      const item = q[clamped];
      savePodcastCheckpoint({
        channel: ch,
        queueIds: q.map((it) => it.id),
        currentIndex: clamped,
        sentenceIndex: item?.sceneIndex ?? 0,
      });
    },
    []
  );

  const stopPodcastPlayback = useCallback(() => {
    sessionRef.current += 1;
    isPlayingRef.current = false;
    setIsPlaying(false);
    setCountdownSeconds(null);
    setHideChineseForBlindGuess(false);
    setRampStageLabel(null);
    setRepeatProgressLabel(null);
    if (sleepCancelRef.current) {
      sleepCancelRef.current();
      sleepCancelRef.current = null;
    }
    speechEngine.cancel();
    stopAudioKeepAlive();
    persistCheckpoint(channelRef.current, queueRef.current, currentIndexRef.current);
  }, [persistCheckpoint]);

  const cancellableSleep = useCallback((ms: number, sessionId: number): Promise<boolean> => {
    return new Promise((resolve) => {
      if (sessionRef.current !== sessionId || ms <= 0) {
        resolve(sessionRef.current === sessionId);
        return;
      }
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        sleepCancelRef.current = null;
        resolve(sessionRef.current === sessionId);
      }, ms);

      sleepCancelRef.current = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(false);
      };
    });
  }, []);

  const runCountdown = useCallback(
    async (seconds: number, labelPrefix: string, sessionId: number): Promise<boolean> => {
      const whole = Math.max(1, Math.ceil(seconds));
      for (let s = whole; s >= 1; s -= 1) {
        if (sessionRef.current !== sessionId) return false;
        setCountdownSeconds(s);
        setStepPrompt(`${labelPrefix} ${s}s`);
        const ok = await cancellableSleep(1000, sessionId);
        if (!ok) {
          setCountdownSeconds(null);
          return false;
        }
      }
      setCountdownSeconds(null);
      return sessionRef.current === sessionId;
    },
    [cancellableSleep]
  );

  const speakGuarded = useCallback(
    async (text: string, lang: 'en-US' | 'zh-TW', rate: number, sessionId: number): Promise<boolean> => {
      if (sessionRef.current !== sessionId) return false;
      const clean = String(text || '').trim();
      if (!clean) return true;
      try {
        await speechEngine.speak(clean, { lang, rate });
      } catch {
        // Keep queue alive on transient speech error
      }
      return sessionRef.current === sessionId;
    },
    []
  );

  const runLoopFromIndex = useCallback(
    async (startIndex: number, firstItemOverrideRate?: number) => {
      const q = queueRef.current;
      if (!q.length) return;

      onStopOtherChannels();
      onResetBackgroundPauseFlag();
      speechEngine.unlockAudioOnGesture();
      startAudioKeepAlive();

      const sessionId = ++sessionRef.current;
      isPlayingRef.current = true;
      setIsPlaying(true);

      let idx = Math.max(0, Math.min(startIndex, q.length - 1));
      let overrideRate = firstItemOverrideRate;

      while (sessionRef.current === sessionId) {
        const liveQueue = queueRef.current;
        if (!liveQueue.length) break;

        if (idx >= liveQueue.length) {
          if (commuteTimerOptionRef.current === 'end_of_round') {
            setStepPrompt('本輪通勤播畢，祝你行車平安！');
            await speakGuarded('本輪通勤已播放完畢，祝你行車平安。', 'zh-TW', 0.9, sessionId);
            if (sessionRef.current === sessionId) {
              isPlayingRef.current = false;
              setIsPlaying(false);
              stopAudioKeepAlive();
              onSleepTimerEndOfRound?.();
            }
            break;
          }
          idx = 0;
        }

        const item = liveQueue[idx];
        currentIndexRef.current = idx;
        setCurrentIndex(idx);
        persistCheckpoint(channelRef.current, liveQueue, idx);

        const activeRate = overrideRate ?? (speechRateRef.current || 0.75);
        overrideRate = undefined;
        const zhRate = Math.min(activeRate + 0.15, 0.9);
        const activeRhythm = rhythmRef.current;
        const activeLoop = loopModeRef.current;

        setHideChineseForBlindGuess(false);
        setQuizRevealed(item.kind !== 'chinglish_quiz');
        setRampStageLabel(null);
        setRepeatProgressLabel(null);
        setCountdownSeconds(null);

        // Special flow: Chinglish Trap Quick Q&A
        if (item.kind === 'chinglish_quiz') {
          setStepPrompt('中式直譯抓錯 · 先想道地說法');
          const introZh = `${item.quizPromptZh || item.groupTitle}。常見中式直譯是錯誤說法，想想看老外怎麼說？`;
          if (!(await speakGuarded(introZh, 'zh-TW', zhRate, sessionId))) break;
          if (!(await runCountdown(3, '猜猜道地英文', sessionId))) break;
          if (sessionRef.current !== sessionId) break;

          setQuizRevealed(true);
          playSoftFollowDing();
          setStepPrompt(`道地英文 (${activeRate.toFixed(2)}x)`);
          if (!(await speakGuarded(item.english, 'en-US', activeRate, sessionId))) break;

          setStepPrompt('中文解析');
          const explainZh = `${item.chinese}。${item.tipZh || ''}`;
          if (!(await speakGuarded(explainZh, 'zh-TW', zhRate, sessionId))) break;

          setStepPrompt(`再聽一次自然定型 (${activeRate.toFixed(2)}x)`);
          if (!(await speakGuarded(item.english, 'en-US', activeRate, sessionId))) break;
        } else if (activeLoop === 'ramp') {
          // Step Loop Mode 3: 漸進加速循環 0.65x -> 0.75x -> 0.90x
          const rampSteps: Array<{ rate: number; label: string }> = [
            { rate: 0.65, label: '漸進 1/3 · 0.65x 超慢' },
            { rate: 0.75, label: '漸進 2/3 · 0.75x 舒適' },
            { rate: 0.9, label: '漸進 3/3 · 0.90x 自然' },
          ];
          let aborted = false;
          for (const st of rampSteps) {
            if (sessionRef.current !== sessionId) {
              aborted = true;
              break;
            }
            setRampStageLabel(st.label);
            setStepPrompt(`${st.label} · 英文朗讀`);
            if (!(await speakGuarded(item.english, 'en-US', st.rate, sessionId))) {
              aborted = true;
              break;
            }
            if (!(await cancellableSleep(380, sessionId))) {
              aborted = true;
              break;
            }
          }
          if (aborted) break;
          setRampStageLabel(null);
          setStepPrompt('中文同步釋義');
          if (!(await speakGuarded(item.chinese, 'zh-TW', zhRate, sessionId))) break;
        } else {
          // Standard or Repeat x3 combined with 3 listening rhythms
          const repeatTotal = activeLoop === 'repeat3' ? 3 : 1;
          let aborted = false;

          for (let pass = 1; pass <= repeatTotal; pass += 1) {
            if (sessionRef.current !== sessionId) {
              aborted = true;
              break;
            }
            if (repeatTotal > 1) {
              setRepeatProgressLabel(`單句循環 ${pass}/${repeatTotal}`);
            }

            if (activeRhythm === 'echo') {
              // Echo Mode: EN -> silent 1.5s mental echo -> soft 'ding' -> 3s speak-out -> ZH -> EN smooth wrap-up
              setStepPrompt(`回音示範 · 英文 (${activeRate.toFixed(2)}x)`);
              if (!(await speakGuarded(item.english, 'en-US', activeRate, sessionId))) {
                aborted = true;
                break;
              }
              setStepPrompt('靜默 1.5s · 腦中回音');
              if (!(await cancellableSleep(1500, sessionId))) {
                aborted = true;
                break;
              }
              playSoftFollowDing();
              if (!(await runCountdown(3, '聽到叮 · 開口跟讀', sessionId))) {
                aborted = true;
                break;
              }
              if (pass === repeatTotal) {
                setStepPrompt('中文對照');
                if (!(await speakGuarded(item.chinese, 'zh-TW', zhRate, sessionId))) {
                  aborted = true;
                  break;
                }
                setStepPrompt(`順讀收尾 (${activeRate.toFixed(2)}x)`);
                if (!(await speakGuarded(item.english, 'en-US', activeRate, sessionId))) {
                  aborted = true;
                  break;
                }
              }
            } else if (activeRhythm === 'blind_guess') {
              // Blind Guess Mode: EN x2 -> 3s countdown guess -> reveal & speak ZH
              setHideChineseForBlindGuess(true);
              setStepPrompt(`盲聽第 1 遍 (${activeRate.toFixed(2)}x)`);
              if (!(await speakGuarded(item.english, 'en-US', activeRate, sessionId))) {
                aborted = true;
                break;
              }
              if (!(await cancellableSleep(420, sessionId))) {
                aborted = true;
                break;
              }
              setStepPrompt(`盲聽第 2 遍 (${activeRate.toFixed(2)}x)`);
              if (!(await speakGuarded(item.english, 'en-US', activeRate, sessionId))) {
                aborted = true;
                break;
              }
              if (!(await runCountdown(3, '盲聽猜意倒數', sessionId))) {
                aborted = true;
                break;
              }
              setHideChineseForBlindGuess(false);
              playSoftFollowDing();
              setStepPrompt('揭曉中文釋義');
              if (!(await speakGuarded(item.chinese, 'zh-TW', zhRate, sessionId))) {
                aborted = true;
                break;
              }
            } else {
              // Smooth Mode: EN -> ZH -> breathing pause -> next
              setStepPrompt(`順聽英文 (${activeRate.toFixed(2)}x)`);
              if (!(await speakGuarded(item.english, 'en-US', activeRate, sessionId))) {
                aborted = true;
                break;
              }
              if (pass === 1) {
                setStepPrompt('中文同步釋義');
                if (!(await speakGuarded(item.chinese, 'zh-TW', zhRate, sessionId))) {
                  aborted = true;
                  break;
                }
              }
            }

            if (pass < repeatTotal) {
              if (!(await cancellableSleep(450, sessionId))) {
                aborted = true;
                break;
              }
            }
          }

          if (aborted) break;
        }

        // Completed item cleanly: rotate played item to back + log listening stat
        markPodcastItemPlayed(item.id);
        recordSentenceHeard(6);

        setStepPrompt('呼吸留白 · 準備下一則');
        if (!(await cancellableSleep(520, sessionId))) break;

        idx += 1;
      }
    },
    [
      onStopOtherChannels,
      onResetBackgroundPauseFlag,
      persistCheckpoint,
      speakGuarded,
      runCountdown,
      cancellableSleep,
      onSleepTimerEndOfRound,
    ]
  );

  const togglePlayPause = useCallback(() => {
    if (isPlayingRef.current) {
      stopPodcastPlayback();
      setStepPrompt('已暫停 · 點擊繼續播放');
      return;
    }
    void runLoopFromIndex(currentIndexRef.current);
  }, [stopPodcastPlayback, runLoopFromIndex]);

  const handleSelectChannel = useCallback(
    (nextChannel: PodcastChannelId) => {
      playClickSound();
      const wasPlaying = isPlayingRef.current;
      stopPodcastPlayback();
      channelRef.current = nextChannel;
      setPodcastChannel(nextChannel);
      savePodcastPrefs({ channel: nextChannel });

      const freshQueue = buildPodcastQueue(nextChannel, {
        lessons,
        bookmarkedLessonIds,
        batchOffset: getNextBatchCursor(false),
      });
      queueRef.current = freshQueue;
      setQueue(freshQueue);
      currentIndexRef.current = 0;
      setCurrentIndex(0);
      persistCheckpoint(nextChannel, freshQueue, 0);

      const meta = PODCAST_CHANNELS.find((c) => c.id === nextChannel);
      setStepPrompt(`已切換「${meta?.label || nextChannel}」· 共 ${freshQueue.length} 則`);
      onShowToast(`已切換「${meta?.label || nextChannel}」（${freshQueue.length} 則不重複佇列）`);

      if (wasPlaying && freshQueue.length > 0) {
        window.setTimeout(() => void runLoopFromIndex(0), 90);
      }
    },
    [stopPodcastPlayback, lessons, bookmarkedLessonIds, persistCheckpoint, onShowToast, runLoopFromIndex]
  );

  const handleRefreshBatch = useCallback(() => {
    playClickSound();
    const wasPlaying = isPlayingRef.current;
    stopPodcastPlayback();
    // Push current heard/shown first few items back so next batch is genuinely fresh
    const cur = queueRef.current[currentIndexRef.current];
    if (cur) markPodcastItemPlayed(cur.id);
    const nextCursor = getNextBatchCursor(true);
    const freshQueue = buildPodcastQueue(channelRef.current, {
      lessons,
      bookmarkedLessonIds,
      batchOffset: nextCursor,
    });
    queueRef.current = freshQueue;
    setQueue(freshQueue);
    currentIndexRef.current = 0;
    setCurrentIndex(0);
    persistCheckpoint(channelRef.current, freshQueue, 0);
    setStepPrompt(`已換一批全新不重複佇列（共 ${freshQueue.length} 則）`);
    onShowToast(`已換一批最新佇列（共 ${freshQueue.length} 則）`);

    if (wasPlaying && freshQueue.length > 0) {
      window.setTimeout(() => void runLoopFromIndex(0), 90);
    }
  }, [stopPodcastPlayback, lessons, bookmarkedLessonIds, persistCheckpoint, onShowToast, runLoopFromIndex]);

  const handleSelectRhythm = useCallback(
    (nextRhythm: ListeningRhythmMode) => {
      playClickSound();
      rhythmRef.current = nextRhythm;
      setRhythmMode(nextRhythm);
      savePodcastPrefs({ rhythm: nextRhythm });
      const label =
        nextRhythm === 'echo'
          ? '回音模式（EN → 1.5s 回音 → 叮 → 3s 跟讀 → ZH → 順讀）'
          : nextRhythm === 'blind_guess'
          ? '盲聽猜意（EN×2 → 3s 倒數猜意 → 揭曉中文）'
          : '順聽模式（EN → ZH → 留白 → 下一句）';
      onShowToast(`已切換：${label}`);
      if (isPlayingRef.current) {
        stopPodcastPlayback();
        window.setTimeout(() => void runLoopFromIndex(currentIndexRef.current), 70);
      }
    },
    [onShowToast, stopPodcastPlayback, runLoopFromIndex]
  );

  const handleCycleLoopMode = useCallback(() => {
    playClickSound();
    const next = cycleSentenceLoopMode(loopModeRef.current);
    loopModeRef.current = next;
    setLoopMode(next);
    savePodcastPrefs({ loopMode: next });
    const msg =
      next === 'repeat3'
        ? '單句循環 3 次（練熟再自動下一句）'
        : next === 'ramp'
        ? '漸進加速循環：0.65x → 0.75x → 0.90x'
        : '播完自動下一句';
    onShowToast(`單句節奏：${msg}`);
    if (isPlayingRef.current) {
      stopPodcastPlayback();
      window.setTimeout(() => void runLoopFromIndex(currentIndexRef.current), 70);
    }
  }, [onShowToast, stopPodcastPlayback, runLoopFromIndex]);

  const handleNext = useCallback(() => {
    const q = queueRef.current;
    if (!q.length) return;
    const wasPlaying = isPlayingRef.current;
    const nextIdx = (currentIndexRef.current + 1) % q.length;
    stopPodcastPlayback();
    currentIndexRef.current = nextIdx;
    setCurrentIndex(nextIdx);
    persistCheckpoint(channelRef.current, q, nextIdx);
    if (wasPlaying) {
      window.setTimeout(() => void runLoopFromIndex(nextIdx), 60);
    }
  }, [stopPodcastPlayback, persistCheckpoint, runLoopFromIndex]);

  const handlePrev = useCallback(() => {
    const q = queueRef.current;
    if (!q.length) return;
    const wasPlaying = isPlayingRef.current;
    const prevIdx = (currentIndexRef.current - 1 + q.length) % q.length;
    stopPodcastPlayback();
    currentIndexRef.current = prevIdx;
    setCurrentIndex(prevIdx);
    persistCheckpoint(channelRef.current, q, prevIdx);
    if (wasPlaying) {
      window.setTimeout(() => void runLoopFromIndex(prevIdx), 60);
    }
  }, [stopPodcastPlayback, persistCheckpoint, runLoopFromIndex]);

  const handleReplayCurrent = useCallback(() => {
    const item = queueRef.current[currentIndexRef.current];
    if (item?.english) {
      recordSentenceReplay(item.english, item.lessonId);
    }
    stopPodcastPlayback();
    window.setTimeout(() => void runLoopFromIndex(currentIndexRef.current), 60);
  }, [stopPodcastPlayback, runLoopFromIndex]);

  /**
   * HUD 左側盲按專屬：自動降一階語速重聽（0.90x -> 0.75x -> 0.65x）
   */
  const handleSlowReplayCurrent = useCallback((): number => {
    const slower = getOneStepSlowerRate(speechRateRef.current || 0.75);
    const item = queueRef.current[currentIndexRef.current];
    if (item?.english) {
      recordSentenceReplay(item.english, item.lessonId);
    }
    stopPodcastPlayback();
    window.setTimeout(() => void runLoopFromIndex(currentIndexRef.current, slower), 60);
    return slower;
  }, [stopPodcastPlayback, runLoopFromIndex]);

  const handleMarkForReview = useCallback(() => {
    const item = queueRef.current[currentIndexRef.current];
    if (!item) return;
    playDriveMarkReviewCue();
    recordSentenceMistake(item.english, item.lessonId);
    setMarkedReviewIds((prev) => ({ ...prev, [item.id]: true }));
    onShowToast('已標記待複習，將優先排入「弱點＋廠區衝刺」');
  }, [onShowToast]);

  const handleMarkMastered7Days = useCallback(() => {
    const q = queueRef.current;
    const idx = currentIndexRef.current;
    const item = q[idx];
    if (!item) return;

    playClickSound();
    markPodcastItemMastered7Days(item.id);
    const wasPlaying = isPlayingRef.current;
    stopPodcastPlayback();

    const remaining = q.filter((it) => it.id !== item.id);
    const nextQueue =
      remaining.length > 0
        ? remaining
        : buildPodcastQueue(channelRef.current, {
            lessons,
            bookmarkedLessonIds,
            batchOffset: getNextBatchCursor(true),
          });
    const nextIdx = nextQueue.length > 0 ? Math.min(idx, nextQueue.length - 1) : 0;

    queueRef.current = nextQueue;
    setQueue(nextQueue);
    currentIndexRef.current = nextIdx;
    setCurrentIndex(nextIdx);
    persistCheckpoint(channelRef.current, nextQueue, nextIdx);
    onShowToast('已標記熟練・7 天內不重複播放，自動切下一則');

    if (wasPlaying && nextQueue.length > 0) {
      window.setTimeout(() => void runLoopFromIndex(nextIdx), 70);
    }
  }, [stopPodcastPlayback, lessons, bookmarkedLessonIds, persistCheckpoint, onShowToast, runLoopFromIndex]);

  // Live Lockscreen / Car Steering-Wheel Media Session Sync when Podcast View is Active
  useEffect(() => {
    if (!isPodcastViewActive || !currentItem) return;
    syncDriveMediaSession({
      title: currentItem.english,
      artist: currentItem.chinese,
      album: `FSE 駕車隨身聽 · ${activeChannelMeta.label}`,
      isPlaying,
    });
  }, [isPodcastViewActive, currentItem, activeChannelMeta.label, isPlaying]);

  useEffect(() => {
    if (!isPodcastViewActive) return;
    return bindDriveMediaSessionHandlers({
      onPlay: () => {
        if (!isPlayingRef.current) void runLoopFromIndex(currentIndexRef.current);
      },
      onPause: () => {
        if (isPlayingRef.current) stopPodcastPlayback();
      },
      onPrev: () => handlePrev(),
      onNext: () => handleNext(),
    });
  }, [isPodcastViewActive, runLoopFromIndex, stopPodcastPlayback, handlePrev, handleNext]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      isPlayingRef.current = false;
      if (sleepCancelRef.current) {
        sleepCancelRef.current();
        sleepCancelRef.current = null;
      }
    };
  }, []);

  return {
    podcastChannel,
    activeChannelMeta,
    rhythmMode,
    loopMode,
    queue,
    currentIndex: safeIndex,
    currentItem,
    remainingMinutes,
    isPlaying,
    isPlayingRef,
    stepPrompt,
    countdownSeconds,
    hideChineseForBlindGuess,
    quizRevealed,
    rampStageLabel,
    repeatProgressLabel,
    isCurrentMarkedForReview: Boolean(currentItem && markedReviewIds[currentItem.id]),
    togglePlayPause,
    stopPodcastPlayback,
    handleSelectChannel,
    handleRefreshBatch,
    handleSelectRhythm,
    handleCycleLoopMode,
    handleNext,
    handlePrev,
    handleReplayCurrent,
    handleSlowReplayCurrent,
    handleMarkForReview,
    handleMarkMastered7Days,
  };
}
