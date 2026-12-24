import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Timer,
  Volume2,
  X,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { CHINGLISH_QUIZ_BANK } from '../data/fieldUpgradesData';
import { speechEngine } from '../utils/speechEngine';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';

interface UltraShortSentence {
  id: string;
  en: string;
  zh: string;
  hint: string;
}

const ULTRA_SHORT_BANK: UltraShortSentence[] = [
  { id: 'us_1', en: 'On my way.', zh: '我正在路上了。', hint: '通勤超好用 3 字句' },
  { id: 'us_2', en: 'I got it.', zh: '我收到了，沒問題。', hint: '口語萬用回覆' },
  { id: 'us_3', en: 'Give me a second.', zh: '給我一秒鐘。', hint: '請對方稍等' },
  { id: 'us_4', en: 'All set now.', zh: '全部準備好了。', hint: '機台或日常收尾' },
  { id: 'us_5', en: 'Sounds good to me.', zh: '我覺得聽起來不錯。', hint: '自然答應提案' },
  { id: 'us_6', en: 'Let me double check.', zh: '讓我再確認一次。', hint: '廠區與生活必備' },
  { id: 'us_7', en: 'No rush at all.', zh: '完全不用急。', hint: '友善回應對方' },
  { id: 'us_8', en: 'I will handle it.', zh: '這個我來處理。', hint: '展現可靠感' },
  { id: 'us_9', en: 'Check the sensor.', zh: '檢查一下感測器。', hint: '廠區現場短句' },
  { id: 'us_10', en: 'Take your time.', zh: '慢慢來，不急。', hint: '日常高頻暖句' },
];

interface RedLightChallengeModalProps {
  isOpen: boolean;
  onClose: () => void;
  speechSpeed: number;
}

export const RedLightChallengeModal: React.FC<RedLightChallengeModalProps> = ({
  isOpen,
  onClose,
  speechSpeed,
}) => {
  const [roundSeed, setRoundSeed] = useState(0);
  const [step, setStep] = useState<0 | 1 | 2>(0); // 0: ultra-short #1, 1: Chinglish trap, 2: Done
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [revealedShort, setRevealedShort] = useState(false);
  const [pickedOption, setPickedOption] = useState<'wrong' | 'right' | null>(null);

  const challengePair = useMemo(() => {
    const shortIdx = Math.floor(Math.random() * ULTRA_SHORT_BANK.length);
    const quizIdx = Math.floor(Math.random() * CHINGLISH_QUIZ_BANK.length);
    const quiz = CHINGLISH_QUIZ_BANK[quizIdx];
    const swapOrder = (shortIdx + quizIdx) % 2 === 1;
    return {
      shortItem: ULTRA_SHORT_BANK[shortIdx],
      quizItem: quiz,
      swapOrder,
    };
  }, [roundSeed, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    setSecondsLeft(30);
    setRevealedShort(false);
    setPickedOption(null);

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        speechEngine.cancel();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      speechEngine.cancel();
    };
  }, [isOpen, roundSeed, onClose]);

  useEffect(() => {
    if (!isOpen || step === 2) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, step]);

  if (!isOpen || typeof document === 'undefined') return null;

  const playSentence = (en: string) => {
    playClickSound();
    speechEngine.speak(en, { lang: 'en-US', rate: speechSpeed, speakerRole: 'A' });
  };

  const handleRestart = () => {
    playClickSound();
    setRoundSeed((s) => s + 1);
  };

  const quizOptions = challengePair.swapOrder
    ? [
        { kind: 'right' as const, text: challengePair.quizItem.nativeEn },
        { kind: 'wrong' as const, text: challengePair.quizItem.wrongLiteralEn },
      ]
    : [
        { kind: 'wrong' as const, text: challengePair.quizItem.wrongLiteralEn },
        { kind: 'right' as const, text: challengePair.quizItem.nativeEn },
      ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="等紅燈 30 秒挑戰"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          speechEngine.cancel();
          onClose();
        }
      }}
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-2xl bg-[#111827] border border-slate-700 shadow-2xl text-slate-100 flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-[#0B0F17]">
          <div className="flex items-center gap-2 min-w-0">
            <Timer className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-black text-white truncate">等紅燈 30 秒快刷</h2>
              <p className="text-xs text-slate-400">1 句生活極短句 ＋ 1 題抓台式英文</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2.5 py-1 rounded-lg font-mono text-sm font-black tabular-nums border ${
                secondsLeft <= 8
                  ? 'bg-rose-950/60 border-rose-500/50 text-rose-300'
                  : 'bg-amber-400/15 border-amber-400/40 text-amber-300'
              }`}
            >
              {secondsLeft}s
            </span>
            <button
              type="button"
              aria-label="關閉 30 秒挑戰"
              onClick={() => {
                speechEngine.cancel();
                onClose();
              }}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {step === 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>第 1 / 2 題 · 極短生活句聽力</span>
                <span className="text-amber-300">{challengePair.shortItem.hint}</span>
              </div>

              <div className="rounded-2xl bg-[#0B0F17] border border-slate-800 p-5 text-center space-y-3">
                <p className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {challengePair.shortItem.en}
                </p>
                {revealedShort ? (
                  <p className="text-lg font-bold text-amber-300">{challengePair.shortItem.zh}</p>
                ) : (
                  <p className="text-sm text-slate-400">先聽唸一遍，心裡想出中文意思再揭曉</p>
                )}

                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => playSentence(challengePair.shortItem.en)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>唸給我聽</span>
                  </button>
                  {!revealedShort ? (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setRevealedShort(true);
                        playSentence(challengePair.shortItem.en);
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-bold text-sm cursor-pointer"
                    >
                      揭曉中文
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setStep(1);
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>下一題</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>第 2 / 2 題 · 哪一句才是老外自然說法？</span>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              </div>

              <div className="rounded-xl bg-[#0B0F17] border border-slate-800 p-4">
                <p className="text-xs text-slate-400 mb-1">想表達的意思：</p>
                <p className="text-lg font-black text-amber-300">{challengePair.quizItem.promptZh}</p>
              </div>

              <div className="space-y-2.5">
                {quizOptions.map((opt) => {
                  const isPicked = pickedOption === opt.kind;
                  const showResult = pickedOption !== null;
                  const isCorrect = opt.kind === 'right';
                  let btnStyle = 'bg-slate-900 border-slate-700 text-white hover:border-amber-400/60';
                  if (showResult && isCorrect) {
                    btnStyle = 'bg-emerald-950/60 border-emerald-400 text-emerald-200';
                  } else if (showResult && isPicked && !isCorrect) {
                    btnStyle = 'bg-rose-950/60 border-rose-500 text-rose-200';
                  }
                  return (
                    <button
                      key={opt.kind}
                      type="button"
                      onClick={() => {
                        if (pickedOption) return;
                        setPickedOption(opt.kind);
                        if (opt.kind === 'right') {
                          playSuccessChime();
                        } else {
                          playClickSound();
                        }
                        speechEngine.speak(challengePair.quizItem.nativeEn, {
                          lang: 'en-US',
                          rate: speechSpeed,
                          speakerRole: 'A',
                        });
                      }}
                      className={`w-full text-left p-4 rounded-xl border text-base font-bold transition-colors cursor-pointer ${btnStyle}`}
                    >
                      {opt.text}
                    </button>
                  );
                })}
              </div>

              {pickedOption && (
                <div className="rounded-xl bg-slate-900 border border-slate-700 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-emerald-300">
                    {pickedOption === 'right' ? '答對了！這句超自然：' : '抓到台式直譯！正確說法：'}
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {challengePair.quizItem.whyWrongZh}
                  </p>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        playSuccessChime();
                        setStep(2);
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>完成這輪</span>
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="py-5 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-black text-white">紅燈 30 秒達陣！</h3>
                <p className="text-sm text-slate-300 tabular-nums">
                  花費 {Math.max(1, 30 - secondsLeft)} 秒完成 2 題口語熱身，綠燈安心出發。
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>再刷 30 秒</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    speechEngine.cancel();
                    onClose();
                  }}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer"
                >
                  收工返回
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
