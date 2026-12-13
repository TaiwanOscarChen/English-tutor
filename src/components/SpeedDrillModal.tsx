import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Zap,
  Volume2,
  Trophy,
  RotateCcw,
  Clock,
  CheckCircle2,
  AlertCircle,
  Flame,
  Play,
  Headphones
} from 'lucide-react';
import { Lesson } from '../types';
import { FAB_VOCAB } from '../data/fabVocab';
import {
  speakEnglish,
  stopAllSpeech,
  beginSpeechSession,
  isSpeechSessionActive,
  cleanEnglishText
} from '../utils/speech';
import {
  triggerHapticClick,
  triggerHapticWarning
} from '../utils/audioEffects';
import { playSnap, playSuccess, playError } from '../utils/uiSound';
import { GoldStarburst } from './GoldStarburst';
import { DailyPack, seededShuffle } from '../utils/dailySyncHub';

interface SpeedDrillModalProps {
  isOpen: boolean;
  onClose: () => void;
  lessons: Lesson[];
  visitedLessonIds: string[];
  onMarkNeedsReview?: (lessonId: string) => void;
  speechSpeed?: number;
  dailyPack?: DailyPack;
}

type DrillDirection = 'listen-zh' | 'listen-en';
type DrillPhase = 'ready' | 'playing' | 'finished';

interface DrillCardItem {
  id: string;
  english: string;
  chinese: string;
  sourceLabel: string;
  lessonId?: string;
}

interface ActiveQuestion {
  target: DrillCardItem;
  options: DrillCardItem[];
}

const DRILL_DURATION_MS = 30_000;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getComboMultiplier(streak: number): number {
  if (streak >= 7) return 4;
  if (streak >= 4) return 3;
  if (streak >= 2) return 2;
  return 1;
}

export const SpeedDrillModal: React.FC<SpeedDrillModalProps> = ({
  isOpen,
  onClose,
  lessons,
  visitedLessonIds,
  onMarkNeedsReview,
  speechSpeed = 0.9,
  dailyPack,
}) => {
  const [phase, setPhase] = useState<DrillPhase>('ready');
  const [direction, setDirection] = useState<DrillDirection>('listen-zh');
  const [timeLeftMs, setTimeLeftMs] = useState<number>(DRILL_DURATION_MS);
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [totalAnswered, setTotalAnswered] = useState<number>(0);
  const [missedItems, setMissedItems] = useState<DrillCardItem[]>([]);
  const [question, setQuestion] = useState<ActiveQuestion | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [shakeWrongId, setShakeWrongId] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [burstKey, setBurstKey] = useState<number>(0);

  const timerRef = useRef<number | null>(null);
  const nextTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endTimeRef = useRef<number>(0);
  const lastTargetIdRef = useRef<string | null>(null);
  const dailyQueueRef = useRef<DrillCardItem[]>([]);
  const onCloseRef = useRef(onClose);
  const backdropMouseDownRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // 動態彙整今日新句 + 今日核心單字 + 已學關卡 + 晶圓廠核心單字庫
  const { cardPool, dailyPriorityCards } = useMemo<{ cardPool: DrillCardItem[]; dailyPriorityCards: DrillCardItem[] }>(() => {
    const visitedSet = new Set(visitedLessonIds);
    const dailyLessonIdSet = new Set(dailyPack?.driveLessonIds || []);
    const dailyCoreWordSet = new Set(
      (dailyPack?.coreVocabWords || []).map((w) => String(w ?? '').toLowerCase())
    );
    const lessonById = new Map(lessons.map((l) => [l.id, l]));

    const seenEnglish = new Set<string>();
    const items: DrillCardItem[] = [];
    const priorityItems: DrillCardItem[] = [];

    const pushLesson = (l: Lesson, label: string, isPriority: boolean) => {
      const en = cleanEnglishText(String(l.english_sentence ?? ''));
      const zh = String(l.chinese_translation ?? '').trim();
      if (!en || !zh) return;
      const key = en.toLowerCase();
      if (seenEnglish.has(key)) return;
      seenEnglish.add(key);
      const card: DrillCardItem = {
        id: `lesson-${l.id}`,
        english: en,
        chinese: zh,
        sourceLabel: label,
        lessonId: l.id,
      };
      items.push(card);
      if (isPriority) priorityItems.push(card);
    };

    // 1) 今日 DailyPack 精選 5 句最優先
    for (const id of dailyPack?.driveLessonIds || []) {
      const l = lessonById.get(id);
      if (l) pushLesson(l, `📅 今日精選 (${dailyPack?.mmdd || '今日'})`, true);
    }

    // 2) 今日核心單字優先
    for (const v of FAB_VOCAB) {
      const en = cleanEnglishText(String(v.word ?? ''));
      const zh = String(v.translation ?? '').trim();
      if (!en || !zh) continue;
      const key = en.toLowerCase();
      if (!dailyCoreWordSet.has(key) || seenEnglish.has(key)) continue;
      seenEnglish.add(key);
      const card: DrillCardItem = {
        id: `vocab-${v.id}`,
        english: en,
        chinese: zh,
        sourceLabel: '📅 今日單字',
      };
      items.push(card);
      priorityItems.push(card);
    }

    // 3) 已學關卡（不足補教材庫）
    const learnedLessons = lessons.filter((l) => visitedSet.has(l.id) && !dailyLessonIdSet.has(l.id));
    const sourceLessons = learnedLessons.length >= 6 ? learnedLessons : lessons.slice(0, 30);
    for (const l of sourceLessons) {
      pushLesson(l, visitedSet.has(l.id) ? '已學關卡' : '每日特訓', false);
    }

    // 4) 其餘晶圓詞庫
    for (const v of FAB_VOCAB) {
      const en = cleanEnglishText(String(v.word ?? ''));
      const zh = String(v.translation ?? '').trim();
      if (!en || !zh) continue;
      const key = en.toLowerCase();
      if (seenEnglish.has(key)) continue;
      seenEnglish.add(key);
      items.push({
        id: `vocab-${v.id}`,
        english: en,
        chinese: zh,
        sourceLabel: '晶圓詞庫',
      });
    }

    return {
      cardPool: items,
      dailyPriorityCards: dailyPack
        ? seededShuffle(priorityItems, dailyPack.seed, 'speed-drill-daily')
        : priorityItems,
    };
  }, [lessons, visitedLessonIds, dailyPack]);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (nextTimeoutRef.current !== null) {
      clearTimeout(nextTimeoutRef.current);
      nextTimeoutRef.current = null;
    }
  }, []);

  const speakCard = useCallback((text: string, rate: number = speechSpeed) => {
    const sessionId = beginSpeechSession();
    setIsSpeaking(true);
    speakEnglish(text, rate, () => {
      if (isSpeechSessionActive(sessionId)) {
        setIsSpeaking(false);
      }
    });
  }, [speechSpeed]);

  const pickNextQuestion = useCallback(
    (autoPlay: boolean = true) => {
      if (cardPool.length < 4) return;
      let target: DrillCardItem | undefined;
      while (dailyQueueRef.current.length > 0 && !target) {
        const nextDaily = dailyQueueRef.current.shift();
        if (nextDaily && nextDaily.id !== lastTargetIdRef.current) {
          target = nextDaily;
        }
      }
      if (!target) {
        const candidates = cardPool.filter((c) => c.id !== lastTargetIdRef.current);
        const poolToUse = candidates.length > 0 ? candidates : cardPool;
        target = poolToUse[Math.floor(Math.random() * poolToUse.length)];
      }
      lastTargetIdRef.current = target.id;

      const distractors = shuffleArray(cardPool.filter((c) => c.id !== target.id)).slice(0, 3);
      const options = shuffleArray([target, ...distractors]);

      setQuestion({ target, options });
      setSelectedId(null);
      setIsLocked(false);
      setShakeWrongId(null);

      if (autoPlay) {
        speakCard(target.english, speechSpeed);
      }
    },
    [cardPool, speakCard, speechSpeed]
  );

  const startRound = useCallback(() => {
    playSnap();
    clearTimers();
    stopAllSpeech();

    setScore(0);
    setStreak(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setTotalAnswered(0);
    setMissedItems([]);
    setTimeLeftMs(DRILL_DURATION_MS);
    setPhase('playing');

    dailyQueueRef.current = [...dailyPriorityCards];
    endTimeRef.current = Date.now() + DRILL_DURATION_MS;
    pickNextQuestion(true);

    timerRef.current = window.setInterval(() => {
      const remaining = Math.max(0, endTimeRef.current - Date.now());
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        if (nextTimeoutRef.current !== null) {
          clearTimeout(nextTimeoutRef.current);
          nextTimeoutRef.current = null;
        }
        stopAllSpeech();
        setIsSpeaking(false);
        setPhase('finished');
        playSuccess();
      }
    }, 100);
  }, [clearTimers, pickNextQuestion]);

  // Reset & cleanup when modal opens/closes (onCloseRef prevents spurious resets on parent re-renders)
  useEffect(() => {
    if (!isOpen) {
      backdropMouseDownRef.current = false;
      clearTimers();
      stopAllSpeech();
      setIsSpeaking(false);
      setPhase('ready');
      setTimeLeftMs(DRILL_DURATION_MS);
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        clearTimers();
        stopAllSpeech();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
      stopAllSpeech();
    };
  }, [clearTimers]);

  const handleSelectOption = (option: DrillCardItem) => {
    if (!question || isLocked || phase !== 'playing') return;
    setSelectedId(option.id);
    setIsLocked(true);
    setTotalAnswered((n) => n + 1);

    const isCorrect = option.id === question.target.id;
    if (isCorrect) {
      playSuccess();
      triggerHapticClick();
      setCorrectCount((n) => n + 1);
      setStreak((prev) => {
        const nextStreak = prev + 1;
        const mult = getComboMultiplier(nextStreak);
        setScore((s) => s + 10 * mult);
        setMaxCombo((m) => Math.max(m, nextStreak));
        if (nextStreak === 3 || nextStreak === 5 || (nextStreak > 5 && nextStreak % 5 === 0)) {
          setBurstKey((k) => k + 1);
        }
        return nextStreak;
      });
    } else {
      playError();
      triggerHapticWarning();
      setStreak(0);
      setShakeWrongId(option.id);
      setMissedItems((prev) =>
        prev.some((p) => p.id === question.target.id) ? prev : [...prev, question.target]
      );
      if (question.target.lessonId && onMarkNeedsReview) {
        onMarkNeedsReview(question.target.lessonId);
      }
    }

    if (nextTimeoutRef.current !== null) clearTimeout(nextTimeoutRef.current);
    nextTimeoutRef.current = setTimeout(() => {
      nextTimeoutRef.current = null;
      if (endTimeRef.current - Date.now() > 250) {
        pickNextQuestion(true);
      }
    }, isCorrect ? 360 : 850);
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const secondsDisplay = (timeLeftMs / 1000).toFixed(1);
  const progressPct = Math.max(0, Math.min(100, (timeLeftMs / DRILL_DURATION_MS) * 100));
  const currentMultiplier = getComboMultiplier(streak);
  const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="30 秒聽音搶答閃卡"
      onPointerDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && backdropMouseDownRef.current) {
          backdropMouseDownRef.current = false;
          clearTimers();
          stopAllSpeech();
          onCloseRef.current();
        } else {
          backdropMouseDownRef.current = false;
        }
      }}
      className="fixed inset-0 z-[70] pointer-events-auto flex items-center justify-center p-3 sm:p-5 bg-[#070B14]/85 backdrop-blur-md"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="relative pointer-events-auto w-full max-w-xl bg-[#0F172A] border border-slate-700/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] text-slate-100"
      >
        <GoldStarburst triggerKey={burstKey} />
        {/* Top Modal Header */}
        <div className="px-4 py-3 bg-[#0B1120] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-300 shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                30 秒聽音搶答
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                已學關卡 + 晶圓詞庫即時出題 · 答錯自動加入待複習
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              clearTimers();
              stopAllSpeech();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-slate-300 hover:text-white transition-all cursor-pointer shrink-0"
            aria-label="關閉 30 秒聽音搶答"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto scrollbar-thin space-y-3 flex-1">
          {/* Direction Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center p-1 rounded-xl bg-[#0B1120] border border-slate-800"
              role="group"
              aria-label="聽音搶答模式"
            >
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  playSnap();
                  setDirection('listen-zh');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 ${
                  direction === 'listen-zh'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                聽音選中文
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  playSnap();
                  setDirection('listen-en');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 ${
                  direction === 'listen-en'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                聽音選英文
              </button>
            </div>

            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              題庫：{cardPool.length} 題
            </span>
          </div>

          {/* Ready State */}
          {phase === 'ready' && (
            <div className="p-5 rounded-2xl bg-[#111827] border border-slate-800/90 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 text-amber-300 mx-auto flex items-center justify-center">
                <Headphones className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base sm:text-lg font-black text-white">
                  準備好 30 秒聽力極速反應了嗎？
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">
                  系統會直接播放英文語音，請在 30 秒內盡可能答對最多題。連續答對觸發{' '}
                  <span className="text-amber-300 font-bold">Combo x2 / x3 / x4</span> 加成；答錯的關卡句會自動排入{' '}
                  <span className="text-cyan-300 font-bold">SM-2 待複習</span>！
                </p>
              </div>
              <button
                type="button"
                disabled={cardPool.length < 4}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  startRound();
                }}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-amber-400/20 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>開始 30 秒搶答</span>
              </button>
            </div>
          )}

          {/* Active Playing State */}
          {phase === 'playing' && question && (
            <div className="space-y-3.5">
              {/* Countdown + Score + Combo HUD */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                  <div className="flex items-center gap-1.5 font-black text-slate-200">
                    <Clock className={`w-4 h-4 ${timeLeftMs <= 7000 ? 'text-rose-400' : 'text-amber-400'}`} />
                    <span className={timeLeftMs <= 7000 ? 'text-rose-300' : 'text-amber-300'}>
                      {secondsDisplay}s
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {streak >= 2 && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400/60 text-amber-300 font-black flex items-center gap-1 fse-glow-pulse">
                        <Flame className="w-3.5 h-3.5 text-amber-400" />
                        <span>Combo x{currentMultiplier} ({streak}連勝)</span>
                      </span>
                    )}
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#0B1120] border border-slate-800 text-emerald-300 font-black">
                      分數 {score}
                    </span>
                  </div>
                </div>

                {/* Smooth 30s Bar */}
                <div className="h-2 w-full rounded-full bg-[#0B1120] border border-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      timeLeftMs <= 7000
                        ? 'bg-rose-500'
                        : 'bg-gradient-to-r from-amber-400 to-cyan-400'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Audio Prompt Card */}
              <div className="p-4 rounded-2xl bg-[#111827] border border-slate-800/90 flex flex-col items-center text-center gap-2.5">
                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                  {question.target.sourceLabel} · 仔細聽發音並搶答
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakCard(question.target.english, speechSpeed)}
                    className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98] ${
                      isSpeaking
                        ? 'bg-amber-300 text-slate-950 ring-2 ring-amber-200'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>{isSpeaking ? '播放中...' : '再聽一次'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => speakCard(question.target.english, 0.72)}
                    className="px-3 py-2.5 rounded-xl bg-[#0B1120] hover:bg-slate-800 active:scale-[0.98] border border-slate-700 text-cyan-300 text-xs font-mono font-bold cursor-pointer transition-all"
                  >
                    0.7x 慢聽
                  </button>
                </div>

                {/* Reveal English gently only after answering */}
                {isLocked && (
                  <div className="text-xs pt-1">
                    <span className="focus-aux">正解：</span>
                    <span className="font-en focus-en font-bold">{question.target.english}</span>
                    <span className="focus-zh">（{question.target.chinese}）</span>
                  </div>
                )}
              </div>

              {/* 4 Answer Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {question.options.map((opt, idx) => {
                  const isTarget = opt.id === question.target.id;
                  const isPicked = selectedId === opt.id;
                  const isWrongPicked = isLocked && isPicked && !isTarget;
                  const isCorrectShown = isLocked && isTarget;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isLocked}
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full min-h-[54px] p-2.5 sm:p-3 rounded-xl border text-left transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2.5 ${
                        shakeWrongId === opt.id ? 'animate-shake' : ''
                      } ${
                        isCorrectShown
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100 font-black fse-glow-pulse'
                          : isWrongPicked
                          ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                          : 'bg-[#111827] hover:bg-slate-800/90 border-slate-800 hover:border-amber-400/55 focus-en'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg font-mono text-xs font-black flex items-center justify-center shrink-0 ${
                          isCorrectShown
                            ? 'bg-emerald-400 text-slate-950'
                            : isWrongPicked
                            ? 'bg-rose-500 text-white'
                            : 'bg-[#0B1120] text-slate-400 border border-slate-800'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span
                        className={`text-xs sm:text-sm font-bold leading-snug break-words flex-1 ${
                          direction === 'listen-en' ? 'font-en focus-en' : 'focus-zh'
                        }`}
                      >
                        {direction === 'listen-zh' ? opt.chinese : opt.english}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Finished Summary */}
          {phase === 'finished' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#111827] border border-amber-400/45 text-center space-y-3 fse-glow-pulse">
                <Trophy className="w-8 h-8 text-amber-400 mx-auto" />
                <div>
                  <div className="text-3xl font-mono font-black text-amber-300 tabular-nums">
                    {score} 分
                  </div>
                  <p className="text-xs text-slate-300 mt-1 tabular-nums">
                    共搶答 {totalAnswered} 題 · 答對 {correctCount} 題（正確率 {accuracy}%）· 最高連勝 {maxCombo}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={startRound}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>再挑戰 30 秒</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearTimers();
                      stopAllSpeech();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-slate-200 font-bold text-xs cursor-pointer transition-all whitespace-nowrap shrink-0"
                  >
                    返回學習
                  </button>
                </div>
              </div>

              {/* Missed Items Auto-Enqueued to SRS */}
              {missedItems.length > 0 ? (
                <div className="p-3.5 rounded-2xl bg-[#111827] border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-black text-rose-300 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                      <span>本回合答錯題目 ({missedItems.length})</span>
                    </span>
                    <span className="text-[11px] text-cyan-300">關卡句已自動排入「待複習」</span>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {missedItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => speakCard(item.english, 0.78)}
                        className="w-full p-2.5 rounded-xl bg-[#0B1120] hover:bg-slate-800/90 active:scale-[0.98] border border-slate-800 text-left flex items-center justify-between gap-2 cursor-pointer transition-all"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-en font-bold focus-en truncate">
                            {item.english}
                          </div>
                          <div className="text-[11px] focus-zh truncate">
                            {item.chinese}
                          </div>
                        </div>
                        <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>完美零失誤！反應速度已達無塵室即戰力！</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
