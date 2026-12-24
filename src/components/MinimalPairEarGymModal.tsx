import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Volume2, Ear, ChevronRight, RotateCcw, CheckCircle2, Sparkles } from 'lucide-react';
import { speechEngine } from '../utils/speechEngine';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';
import {
  MINIMAL_PAIR_EAR_GYM_ITEMS,
  getWarmTaiwanEncouragement,
} from '../utils/pronunciationCoach';

interface MinimalPairEarGymModalProps {
  isOpen: boolean;
  onClose: () => void;
  speechSpeed?: number;
}

export const MinimalPairEarGymModal: React.FC<MinimalPairEarGymModalProps> = ({
  isOpen,
  onClose,
  speechSpeed = 0.75,
}) => {
  const [pairIndex, setPairIndex] = useState(0);
  const [speakingSide, setSpeakingSide] = useState<'left' | 'right' | null>(null);
  const [isPlayingContrast, setIsPlayingContrast] = useState(false);
  const [quizTarget, setQuizTarget] = useState<'left' | 'right' | null>(null);
  const [pickedSide, setPickedSide] = useState<'left' | 'right' | null>(null);
  const [feedbackZh, setFeedbackZh] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const runTokenRef = useRef(0);

  const activePair = MINIMAL_PAIR_EAR_GYM_ITEMS[pairIndex % MINIMAL_PAIR_EAR_GYM_ITEMS.length];
  const effectiveRate = Math.min(0.85, Math.max(0.65, speechSpeed || 0.75));

  const stopAudio = useCallback(() => {
    runTokenRef.current += 1;
    speechEngine.cancel();
    setSpeakingSide(null);
    setIsPlayingContrast(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopAudio();
    }
    return () => stopAudio();
  }, [isOpen, stopAudio]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const selectPair = (nextIdx: number) => {
    playClickSound();
    stopAudio();
    setPairIndex(nextIdx);
    setQuizTarget(null);
    setPickedSide(null);
    setFeedbackZh(null);
  };

  const handlePlayContrast = async () => {
    playClickSound();
    stopAudio();
    const token = ++runTokenRef.current;
    setIsPlayingContrast(true);

    setSpeakingSide('left');
    await speechEngine.speak(activePair.left.word, { lang: 'en-US', rate: effectiveRate });
    if (runTokenRef.current !== token) return;

    await new Promise((r) => setTimeout(r, 420));
    if (runTokenRef.current !== token) return;

    setSpeakingSide('right');
    await speechEngine.speak(activePair.right.word, { lang: 'en-US', rate: effectiveRate });
    if (runTokenRef.current !== token) return;

    setSpeakingSide(null);
    setIsPlayingContrast(false);
  };

  const handleStartQuiz = async () => {
    playClickSound();
    stopAudio();
    const token = ++runTokenRef.current;
    const target: 'left' | 'right' = Math.random() < 0.5 ? 'left' : 'right';
    setQuizTarget(target);
    setPickedSide(null);
    setFeedbackZh(null);
    const word = target === 'left' ? activePair.left.word : activePair.right.word;
    await speechEngine.speak(word, { lang: 'en-US', rate: effectiveRate });
    if (runTokenRef.current !== token) return;
  };

  const handleReplayQuiz = async () => {
    if (!quizTarget) {
      await handleStartQuiz();
      return;
    }
    playClickSound();
    const word = quizTarget === 'left' ? activePair.left.word : activePair.right.word;
    await speechEngine.speak(word, { lang: 'en-US', rate: effectiveRate });
  };

  const handleAnswer = (side: 'left' | 'right') => {
    if (!quizTarget || pickedSide) return;
    playClickSound();
    setPickedSide(side);
    const isCorrect = side === quizTarget;
    setScore((prev) => ({ right: prev.right + (isCorrect ? 1 : 0), total: prev.total + 1 }));
    if (isCorrect) {
      playSuccessChime();
      setFeedbackZh(getWarmTaiwanEncouragement('quiz'));
    } else {
      const correctItem = quizTarget === 'left' ? activePair.left : activePair.right;
      setFeedbackZh(`剛才唸的是「${correctItem.word}」(${correctItem.zh})，再對比聽一次馬上就抓到感覺！`);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="10 秒混淆音耳朵體操"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#0B0F17] border border-slate-700 shadow-2xl p-4 sm:p-5 space-y-4 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Ear className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-black text-white truncate">10 秒混淆音耳朵體操</h2>
              <p className="text-[11px] text-slate-400">
                先對比聽兩字差異，再聽 1 題抓耳朵敏銳度
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {score.total > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-mono font-bold tabular-nums">
                答對 {score.right}/{score.total}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉耳朵體操"
              className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Contrast Pair Cards */}
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-black">
              {activePair.focusTag}
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              第 {pairIndex + 1} / {MINIMAL_PAIR_EAR_GYM_ITEMS.length} 組
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {(['left', 'right'] as const).map((side) => {
              const item = activePair[side];
              const isLit = speakingSide === side;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    stopAudio();
                    setSpeakingSide(side);
                    speechEngine.speak(item.word, { lang: 'en-US', rate: effectiveRate }).then(() => {
                      setSpeakingSide(null);
                    });
                  }}
                  className={`min-h-[84px] p-3 rounded-xl border text-center flex flex-col items-center justify-center gap-1 cursor-pointer ${
                    isLit
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md'
                      : 'bg-[#0B0F17] hover:bg-slate-900 text-white border-slate-700'
                  }`}
                >
                  <span className="font-en text-2xl font-black tracking-tight">{item.word}</span>
                  <span className={`font-phonetic text-xs font-bold ${isLit ? 'text-slate-900' : 'text-cyan-300'}`}>
                    {item.kk}
                  </span>
                  <span className={`text-xs font-semibold ${isLit ? 'text-slate-900' : 'text-slate-300'}`}>
                    {item.zh}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg bg-[#0B0F17] border border-slate-800 px-3 py-2 text-xs text-amber-200 leading-relaxed flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>{activePair.mouthTipZh}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePlayContrast}
              className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>{isPlayingContrast ? '對比播放中...' : '連續對比聽 2 遍差異'}</span>
            </button>
          </div>
        </div>

        {/* 1-Question Quick Ear Check */}
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-slate-200">1 題快測：剛才唸的是哪一個？</span>
            <button
              type="button"
              onClick={quizTarget ? handleReplayQuiz : handleStartQuiz}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {quizTarget ? <RotateCcw className="w-3.5 h-3.5" /> : <Ear className="w-3.5 h-3.5" />}
              <span>{quizTarget ? '再聽一次題目' : '播放聽力題'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {(['left', 'right'] as const).map((side) => {
              const item = activePair[side];
              const isAnswered = pickedSide !== null;
              const isCorrectChoice = quizTarget === side;
              const isPicked = pickedSide === side;
              let btnCls = 'bg-[#0B0F17] hover:bg-slate-900 border-slate-700 text-white';
              if (isAnswered && isCorrectChoice) {
                btnCls = 'bg-emerald-500/20 border-emerald-400 text-emerald-200';
              } else if (isAnswered && isPicked && !isCorrectChoice) {
                btnCls = 'bg-rose-500/20 border-rose-400 text-rose-200';
              }
              return (
                <button
                  key={`quiz-${side}`}
                  type="button"
                  disabled={!quizTarget || isAnswered}
                  onClick={() => handleAnswer(side)}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-sm font-black cursor-pointer disabled:opacity-50 ${btnCls}`}
                >
                  {item.word}（{item.zh.split('／')[0]}）
                </button>
              );
            })}
          </div>

          {feedbackZh && (
            <div className="rounded-lg bg-slate-900 border border-emerald-500/35 px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-start gap-2 text-xs font-bold text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{feedbackZh}</span>
              </div>
              <button
                type="button"
                onClick={() => selectPair((pairIndex + 1) % MINIMAL_PAIR_EAR_GYM_ITEMS.length)}
                className="shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
              >
                <span>下一組</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Pair Selector Pills */}
        <div className="flex flex-wrap gap-1.5">
          {MINIMAL_PAIR_EAR_GYM_ITEMS.map((item, idx) => {
            const active = idx === pairIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectPair(idx)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                    : 'bg-[#111827] hover:bg-slate-800 text-slate-300 border-slate-800'
                }`}
              >
                {item.left.word}/{item.right.word}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
