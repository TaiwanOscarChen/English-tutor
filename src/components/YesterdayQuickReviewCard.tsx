import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, Eye, Check, RotateCcw, X, Sparkles } from 'lucide-react';
import { Lesson } from '../types';
import { speakEnglish } from '../utils/speech';
import { playSnap, playSuccess } from '../utils/uiSound';
import { getEffectiveWeakAwareRate } from '../utils/weakSentenceTracker';

interface YesterdayQuickReviewCardProps {
  lessons: Lesson[];
  speechSpeed: number;
  onRateKnown: (lessonId: string) => void;
  onRatePracticeAgain: (lessonId: string) => void;
  onCompleteOrDismiss: () => void;
}

export const YesterdayQuickReviewCard: React.FC<YesterdayQuickReviewCardProps> = ({
  lessons,
  speechSpeed,
  onRateKnown,
  onRatePracticeAgain,
  onCompleteOrDismiss,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [completedToast, setCompletedToast] = useState(false);

  if (!lessons || lessons.length === 0) return null;

  const currentLesson = lessons[currentIdx];
  const total = lessons.length;

  const handleSpeak = () => {
    if (!currentLesson) return;
    playSnap();
    const rate = getEffectiveWeakAwareRate(currentLesson.id, speechSpeed);
    speakEnglish(currentLesson.english_sentence, rate);
  };

  const advanceOrFinish = (action: 'known' | 'again') => {
    if (!currentLesson) return;
    if (action === 'known') {
      playSuccess();
      onRateKnown(currentLesson.id);
    } else {
      playSnap();
      onRatePracticeAgain(currentLesson.id);
    }

    if (currentIdx + 1 < total) {
      setCurrentIdx((prev) => prev + 1);
      setIsRevealed(false);
    } else {
      setCompletedToast(true);
      setTimeout(() => {
        onCompleteOrDismiss();
      }, 900);
    }
  };

  return (
    <AnimatePresence>
      <motion.section
        data-testid="yesterday-quick-review-card"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, height: 0, marginBottom: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full rounded-2xl bg-slate-900/95 border border-cyan-500/35 px-3.5 py-2.5 shadow-lg shrink-0"
      >
        {completedToast ? (
          <div className="flex items-center justify-between gap-2 py-1 text-xs font-bold text-emerald-300">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>昨日快篩完成！記憶已經重新點亮，繼續今天的 2 句微目標吧。</span>
            </span>
          </div>
        ) : currentLesson ? (
          <div className="space-y-2">
            {/* Compact Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 text-xs font-black text-cyan-300 whitespace-nowrap">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>昨日 {total} 句 10 秒快篩</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-slate-300 tabular-nums">
                  {currentIdx + 1}/{total}
                </span>
              </div>
              <button
                type="button"
                data-testid="yesterday-review-dismiss"
                onClick={() => {
                  playSnap();
                  onCompleteOrDismiss();
                }}
                aria-label="收起昨日快篩"
                className="p-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Body: Chinese Prompt + Audio + Tap-to-Reveal English */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm sm:text-base font-bold text-amber-200 leading-snug">
                  {currentLesson.chinese_translation || currentLesson.scenario}
                </p>
                {isRevealed ? (
                  <p
                    data-testid="yesterday-review-english"
                    className="font-en text-sm sm:text-base font-black text-white tracking-wide"
                  >
                    {currentLesson.english_sentence}
                  </p>
                ) : (
                  <button
                    type="button"
                    data-testid="yesterday-review-reveal"
                    onClick={() => {
                      playSnap();
                      setIsRevealed(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>點這裡看英文解答</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                <button
                  type="button"
                  data-testid="yesterday-review-speak"
                  onClick={handleSpeak}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <span>聽語音</span>
                </button>
                <button
                  type="button"
                  data-testid="yesterday-review-known"
                  onClick={() => advanceOrFinish('known')}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>記得</span>
                </button>
                <button
                  type="button"
                  data-testid="yesterday-review-again"
                  onClick={() => advanceOrFinish('again')}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>再練</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </motion.section>
    </AnimatePresence>
  );
};
