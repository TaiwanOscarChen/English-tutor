import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Square,
  Volume2,
  Lightbulb,
  CheckCircle2,
  RotateCcw,
  Eye,
  EyeOff,
  Sparkles,
  ArrowUpRight,
  HelpCircle,
  MessageSquare,
} from 'lucide-react';
import { Lesson } from '../types';
import {
  buildBackchainingSteps,
  buildSnowballStages,
  buildClozeExercise,
  buildContextTrigger,
} from '../utils/sentenceTrainingEngine';
import {
  getMandarinPhoneticFromSentence,
} from '../utils/lessonSentenceHelper';
import { getWordKKPhonetic } from '../utils/wordDictionary';
import {
  speakEnglish,
  stopAllSpeech,
  globalAudioScheduler,
  unlockAudioContext,
} from '../utils/speech';
import { playSnap, playSuccess } from '../utils/uiSound';
import { DualCodingIcon } from './DualCodingIcon';

export type TrainingMethodId = 'backchaining' | 'snowball' | 'cloze' | 'context';

interface SentenceMethodTrainerProps {
  lesson: Lesson;
  sentence: string;
  chinese: string;
  components: {
    subject: string;
    action: string;
    bridge?: string;
    object: string;
  };
  speechSpeed: number;
  activeMethod: TrainingMethodId;
  onPracticeSuccess?: (pointsLabel: string, targetEl?: HTMLElement | null) => void;
  onPracticeMistake?: (word?: string) => void;
}

const normalizeWordKey = (token: string): string =>
  token.replace(/^[^a-zA-Z0-9-]+|[^a-zA-Z0-9-]+$/g, '').toLowerCase();

export const SentenceMethodTrainer: React.FC<SentenceMethodTrainerProps> = ({
  lesson,
  sentence,
  chinese,
  components,
  speechSpeed,
  activeMethod,
  onPracticeSuccess,
  onPracticeMistake,
}) => {
  // === Mode 1: Backchaining ===
  const backchainSteps = useMemo(() => buildBackchainingSteps(sentence), [sentence]);
  const [activeBackStepIdx, setActiveBackStepIdx] = useState<number | null>(null);
  const [isBackchainPlaying, setIsBackchainPlaying] = useState(false);
  const [isBackchainPausing, setIsBackchainPausing] = useState(false);

  // === Mode 2: Sentence Snowball ===
  const snowballStages = useMemo(
    () => buildSnowballStages(sentence, chinese, components),
    [sentence, chinese, components]
  );
  const [activeSnowballIdx, setActiveSnowballIdx] = useState<number | null>(null);
  const [isSnowballPlaying, setIsSnowballPlaying] = useState(false);

  // === Mode 3: Progressive Cloze Active Recall ===
  const [clozeTargetKind, setClozeTargetKind] = useState<'verb' | 'object'>('verb');
  const clozeExercise = useMemo(
    () => buildClozeExercise(sentence, chinese, components, clozeTargetKind),
    [sentence, chinese, components, clozeTargetKind]
  );
  const [clozeHintLevel, setClozeHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [clozeInput, setClozeInput] = useState('');
  const [clozeStatus, setClozeStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [clozeScoreCount, setClozeScoreCount] = useState(0);

  // === Mode 4: Cleanroom Context Trigger ===
  const contextPrompt = useMemo(
    () => buildContextTrigger(lesson, sentence, chinese, components),
    [lesson, sentence, chinese, components]
  );
  const [isContextRevealed, setIsContextRevealed] = useState(false);
  const [contextMastered, setContextMastered] = useState(false);

  const sessionRef = useRef<number>(0);

  const cancelPlayback = () => {
    sessionRef.current += 1;
    stopAllSpeech();
    setIsBackchainPlaying(false);
    setIsBackchainPausing(false);
    setActiveBackStepIdx(null);
    setIsSnowballPlaying(false);
    setActiveSnowballIdx(null);
  };

  // Reset states cleanly whenever sentence, lesson, or active method changes
  useEffect(() => {
    cancelPlayback();
    setClozeHintLevel(0);
    setClozeInput('');
    setClozeStatus('idle');
    setIsContextRevealed(false);
    setContextMastered(false);
    return () => {
      sessionRef.current += 1;
    };
  }, [lesson.id, sentence, activeMethod]);

  // Reset cloze inputs when switching between verb/object blank
  useEffect(() => {
    setClozeHintLevel(0);
    setClozeInput('');
    setClozeStatus('idle');
  }, [clozeTargetKind]);

  const sleepCancellable = (ms: number, mySession: number) =>
    new Promise<void>((resolve) => {
      const start = Date.now();
      const timer = window.setInterval(() => {
        if (sessionRef.current !== mySession || Date.now() - start >= ms) {
          window.clearInterval(timer);
          resolve();
        }
      }, 60);
    });

  // === Mode 1 Handler: Backchaining Auto-Drill (1.5s pause between steps) ===
  const handleToggleBackchainDrill = async () => {
    if (isBackchainPlaying) {
      playSnap();
      cancelPlayback();
      return;
    }
    const mySession = ++sessionRef.current;
    const isCancelled = () => sessionRef.current !== mySession;
    stopAllSpeech();
    unlockAudioContext();
    playSnap();
    setIsBackchainPlaying(true);
    setIsBackchainPausing(false);

    try {
      for (let i = 0; i < backchainSteps.length; i++) {
        if (isCancelled()) return;
        setActiveBackStepIdx(i);
        setIsBackchainPausing(false);
        const rate = i === backchainSteps.length - 1 ? speechSpeed : Math.max(0.65, Number((speechSpeed - 0.1).toFixed(2)));
        await globalAudioScheduler.enqueue(backchainSteps[i].fullText, 'en-US', rate, 120, isCancelled);
        if (isCancelled()) return;

        if (i < backchainSteps.length - 1) {
          setIsBackchainPausing(true);
          await sleepCancellable(1500, mySession);
          if (isCancelled()) return;
          setIsBackchainPausing(false);
        }
      }
    } finally {
      if (!isCancelled()) {
        setIsBackchainPlaying(false);
        setIsBackchainPausing(false);
        setActiveBackStepIdx(null);
      }
    }
  };

  // === Mode 2 Handler: Snowball 4-Stage Auto-Play ===
  const handleToggleSnowballPlayAll = async () => {
    if (isSnowballPlaying) {
      playSnap();
      cancelPlayback();
      return;
    }
    const mySession = ++sessionRef.current;
    const isCancelled = () => sessionRef.current !== mySession;
    stopAllSpeech();
    unlockAudioContext();
    playSnap();
    setIsSnowballPlaying(true);

    try {
      for (let i = 0; i < snowballStages.length; i++) {
        if (isCancelled()) return;
        setActiveSnowballIdx(i);
        await globalAudioScheduler.enqueue(
          snowballStages[i].sentence,
          'en-US',
          Math.max(0.82, speechSpeed),
          200,
          isCancelled
        );
        if (isCancelled()) return;
        if (i < snowballStages.length - 1) {
          await sleepCancellable(900, mySession);
        }
      }
    } finally {
      if (!isCancelled()) {
        setIsSnowballPlaying(false);
        setActiveSnowballIdx(null);
      }
    }
  };

  // === Mode 3 Handlers: Cloze Active Recall ===
  const verifyClozeAnswer = (rawGuess: string, targetEl?: HTMLElement | null) => {
    const cleanGuess = rawGuess.trim().replace(/[.,!?;:]+$/g, '');
    if (!cleanGuess) return;
    if (cleanGuess.toLowerCase() === clozeExercise.answer.toLowerCase()) {
      setClozeInput(clozeExercise.answer);
      setClozeStatus('correct');
      setClozeScoreCount((c) => c + 1);
      playSuccess();
      speakEnglish(sentence, speechSpeed);
      onPracticeSuccess?.('+10 主動回憶', targetEl ?? null);
    } else {
      setClozeStatus('wrong');
      playSnap();
      onPracticeMistake?.(clozeExercise.answer);
    }
  };

  const handleAdvanceClozeHint = () => {
    playSnap();
    if (clozeHintLevel === 0) {
      setClozeHintLevel(1);
    } else if (clozeHintLevel === 1) {
      setClozeHintLevel(2);
    } else if (clozeHintLevel === 2) {
      setClozeHintLevel(3);
      setClozeInput(clozeExercise.answer);
      setClozeStatus('correct');
      speakEnglish(sentence, speechSpeed);
    }
  };

  // === Mode 4 Handler: Context Trigger ===
  const handleRevealContext = () => {
    playSnap();
    setIsContextRevealed(true);
    speakEnglish(sentence, speechSpeed);
  };

  const sentenceHomophone = useMemo(
    () => getMandarinPhoneticFromSentence(sentence).replace(/^【\s*|\s*】$/g, '').trim(),
    [sentence]
  );
  const sentenceKK = useMemo(() => {
    return sentence
      .replace(/[.,!?;:]+$/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => getWordKKPhonetic(w.replace(/^[^a-zA-Z0-9-]+|[^a-zA-Z0-9-]+$/g, '')))
      .filter(Boolean)
      .join(' ');
  }, [sentence]);

  // ============================================================================
  // RENDER BY ACTIVE TRAINING METHOD
  // ============================================================================

  if (activeMethod === 'backchaining') {
    return (
      <div className="space-y-2.5 flex-1 flex flex-col min-h-0 min-w-0 max-w-full overflow-x-hidden">
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="min-w-0">
            <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <span>倒推連讀法（Backchaining · 0.75x）</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              先只聽 2 遍 → 用氣音只動嘴型跟唸 → 順了再出聲（從句尾往回疊加，徹底不打結）。
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleBackchainDrill}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-black shrink-0 whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
              isBackchainPlaying
                ? 'bg-rose-500 hover:bg-rose-400 text-white'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            {isBackchainPlaying ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>停止帶讀</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>▶ 階梯帶讀</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-1.5 flex-1">
          {backchainSteps.map((st, idx) => {
            const isActive = activeBackStepIdx === idx;
            const isFinal = idx === backchainSteps.length - 1;
            return (
              <button
                key={`bc-${st.stepNum}-${st.fullText}`}
                type="button"
                onClick={() => {
                  cancelPlayback();
                  playSnap();
                  setActiveBackStepIdx(idx);
                  speakEnglish(st.fullText, Math.max(0.78, speechSpeed), () => {
                    setActiveBackStepIdx((curr) => (curr === idx ? null : curr));
                  });
                }}
                className={`w-full px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isActive
                    ? 'bg-amber-400/15 border-amber-400 ring-1 ring-amber-400/40'
                    : isFinal
                    ? 'bg-slate-900/95 border-slate-700 hover:border-amber-400/50'
                    : 'bg-slate-900/65 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400 tabular-nums">
                    <span className={isActive ? 'text-amber-300 font-black' : 'text-slate-400 font-bold'}>
                      Step {st.stepNum}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{isFinal ? '完整連讀' : idx === 0 ? '先穩住句尾' : `往前加「${st.addedWord}」`}</span>
                    {isActive && isBackchainPausing && (
                      <span className="text-cyan-300 font-bold">· 停頓 1.5s 換你開口</span>
                    )}
                  </div>
                  <div className="font-en text-sm sm:text-[15px] font-extrabold tracking-[0.015em] flex flex-wrap items-baseline gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/40">
                      {st.addedWord}
                    </span>
                    {st.previousTail && (
                      <span className={isActive ? 'text-white' : 'text-slate-200'}>
                        {st.previousTail}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {st.homophone && <span>{st.homophone}</span>}
                    {st.kk && <span className="font-phonetic text-slate-500">/{st.kk}/</span>}
                  </div>
                </div>
                <div
                  className={`p-2 rounded-lg border shrink-0 ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeMethod === 'snowball') {
    return (
      <div className="space-y-2.5 flex-1 flex flex-col min-h-0 min-w-0 max-w-full overflow-x-hidden">
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="min-w-0">
            <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              <span>雪球擴句法（Sentence Snowball）</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              看懂英文怎麼從 2 字核心骨幹，一塊塊「積木加料」長成完整交接句。
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleSnowballPlayAll}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-black shrink-0 whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
              isSnowballPlaying
                ? 'bg-rose-500 hover:bg-rose-400 text-white'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            {isSnowballPlaying ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>停止</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>依序聽 4 階</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-1.5 flex-1">
          {snowballStages.map((stage, idx) => {
            const isActive = activeSnowballIdx === idx;
            const addedSet = new Set(stage.addedWords);
            const words = stage.sentence.split(/\s+/).filter(Boolean);
            return (
              <button
                key={`sb-${stage.stageNum}-${stage.sentence}`}
                type="button"
                onClick={() => {
                  cancelPlayback();
                  playSnap();
                  setActiveSnowballIdx(idx);
                  speakEnglish(stage.sentence, speechSpeed, () => {
                    setActiveSnowballIdx((curr) => (curr === idx ? null : curr));
                  });
                }}
                className={`w-full px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isActive
                    ? 'bg-amber-400/15 border-amber-400 ring-1 ring-amber-400/40'
                    : 'bg-slate-900/75 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 tabular-nums">
                    <span className="text-amber-300 font-black">
                      {stage.stageNum}. {stage.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{stage.subLabel}</span>
                  </div>
                  <div className="font-en text-sm font-extrabold tracking-[0.015em] flex flex-wrap items-baseline gap-1">
                    {words.map((w, wIdx) => {
                      const isAdded = idx > 0 && addedSet.has(normalizeWordKey(w));
                      return (
                        <span
                          key={wIdx}
                          className={
                            isAdded
                              ? 'px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/45'
                              : isActive
                              ? 'text-white'
                              : 'text-slate-100'
                          }
                        >
                          {w}
                        </span>
                      );
                    })}
                  </div>
                  <div className="text-[11px] text-slate-400 leading-snug">{stage.chineseNote}</div>
                </div>
                <div
                  className={`p-2 rounded-lg border shrink-0 ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeMethod === 'cloze') {
    const hintButtonLabel =
      clozeHintLevel === 0
        ? '提示 1/3：首字母'
        : clozeHintLevel === 1
        ? '提示 2/3：音節＋中文'
        : clozeHintLevel === 2
        ? '提示 3/3：揭曉發音'
        : '已揭曉答案';

    return (
      <div className="space-y-2.5 flex-1 flex flex-col min-h-0 min-w-0 max-w-full overflow-x-hidden">
        {/* Header + Target Toggle */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2 flex-wrap min-w-0 max-w-full">
          <div className="min-w-0">
            <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>漸進提示克漏字（Cloze Active Recall）</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              每次只挖 1 個核心字，可點擊選項或直接打字，卡關就按 3 階提示。
            </p>
          </div>
          <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSnap();
                setClozeTargetKind('verb');
              }}
              className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                clozeTargetKind === 'verb'
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              挖動詞 V
            </button>
            <button
              type="button"
              onClick={() => {
                playSnap();
                setClozeTargetKind('object');
              }}
              className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                clozeTargetKind === 'object'
                  ? 'bg-amber-400 text-slate-950 font-black'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              挖名詞 O
            </button>
          </div>
        </div>

        {/* Cloze Sentence Stage */}
        <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5">
          <div className="font-en text-base sm:text-lg font-extrabold text-slate-100 leading-relaxed flex flex-wrap items-baseline gap-1.5">
            {clozeExercise.beforeBlank && <span>{clozeExercise.beforeBlank}</span>}
            <span
              className={`inline-flex items-center justify-center min-w-[84px] px-2.5 py-0.5 rounded-lg border-2 border-dashed font-en font-black transition-colors ${
                clozeStatus === 'correct'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : clozeStatus === 'wrong'
                  ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                  : 'bg-amber-400/10 border-amber-400/60 text-amber-300'
              }`}
            >
              {clozeStatus === 'correct' ? clozeExercise.answer : '______'}
              {clozeExercise.trailingPunct}
            </span>
            {clozeExercise.afterBlank && <span>{clozeExercise.afterBlank}</span>}
          </div>

          {clozeStatus === 'wrong' && (
            <div className="px-2.5 py-1.5 rounded-lg bg-amber-400/10 border border-amber-400/35 text-[11px] text-amber-200 flex flex-wrap items-center justify-between gap-2">
              <span>差一點點！先聽一次 0.75x 再試，忘記 5 次是正常的</span>
              <button
                type="button"
                onClick={() => {
                  playSnap();
                  speakEnglish(sentence, 0.75);
                }}
                className="px-2 py-0.5 rounded bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-mono font-bold text-[10px] cursor-pointer whitespace-nowrap"
              >
                0.75x 慢聽
              </button>
            </div>
          )}

          <div className="text-xs text-slate-300 font-semibold flex items-center justify-between gap-2">
            <span>中文句意：{chinese}</span>
            {clozeScoreCount > 0 && (
              <span className="text-[11px] font-mono text-emerald-300 font-bold tabular-nums shrink-0">
                已答對 {clozeScoreCount} 次
              </span>
            )}
          </div>

          {/* 3-Stage Progressive Hint Bar */}
          <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={clozeHintLevel >= 3 || clozeStatus === 'correct'}
                onClick={handleAdvanceClozeHint}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 border border-amber-400/40 text-amber-300 text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>{hintButtonLabel}</span>
              </button>

              {clozeStatus === 'correct' && (
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    setClozeTargetKind((prev) => (prev === 'verb' ? 'object' : 'verb'));
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold cursor-pointer flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>換挖{clozeTargetKind === 'verb' ? '名詞 O' : '動詞 V'}</span>
                </button>
              )}
            </div>

            {clozeHintLevel >= 1 && (
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-amber-200 font-mono space-y-1">
                <div>1 階提示 · 首字母與字數：{clozeExercise.hint1FirstLetter}</div>
                {clozeHintLevel >= 2 && (
                  <div className="text-slate-200 font-sans">
                    2 階提示 · 音節 <strong className="font-en text-amber-300">{clozeExercise.hint2SyllableMeaning.syllables}</strong>
                    {clozeExercise.hint2SyllableMeaning.kk && (
                      <span className="font-phonetic text-slate-400 ml-1.5">{clozeExercise.hint2SyllableMeaning.kk}</span>
                    )}
                    {clozeExercise.hint2SyllableMeaning.homophone && (
                      <span className="text-cyan-300 ml-1.5">({clozeExercise.hint2SyllableMeaning.homophone})</span>
                    )}
                    <span className="text-slate-300 ml-1.5">· 意思：{clozeExercise.hint2SyllableMeaning.meaning}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Quick-Pick Word Chips */}
        <div className="grid grid-cols-2 gap-1.5">
          {clozeExercise.choices.map((choice) => {
            const isAnswer = choice.toLowerCase() === clozeExercise.answer.toLowerCase();
            const showCorrect = clozeStatus === 'correct' && isAnswer;
            return (
              <button
                key={choice}
                type="button"
                disabled={clozeStatus === 'correct'}
                onClick={(e) => verifyClozeAnswer(choice, e.currentTarget)}
                className={`py-2 px-3 rounded-xl border text-xs sm:text-sm font-en font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  showCorrect
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-900/85 hover:bg-slate-800 border-slate-800 hover:border-amber-400/50 text-slate-100'
                }`}
              >
                <span>{choice}</span>
                {showCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Keyboard Typing Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verifyClozeAnswer(clozeInput, e.currentTarget);
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            value={clozeInput}
            onChange={(e) => {
              setClozeInput(e.target.value);
              if (clozeStatus === 'wrong') setClozeStatus('idle');
            }}
            disabled={clozeStatus === 'correct'}
            placeholder="或直接輸入英文單字按 Enter..."
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 text-xs font-en text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={clozeStatus === 'correct' || !clozeInput.trim()}
            className="min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
          >
            核對
          </button>
        </form>
      </div>
    );
  }

  // === Mode 4: Context Trigger ===
  return (
    <div className="space-y-2.5 flex-1 flex flex-col min-h-0 min-w-0 max-w-full overflow-x-hidden">
      <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 min-w-0 max-w-full">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-black text-amber-300 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>無塵室情境反射題（Context Trigger）</span>
            <DualCodingIcon text={sentence} fallbackText={chinese} size={15} />
          </span>
          <span className="text-slate-400 font-semibold truncate">{contextPrompt.sceneBadge}</span>
        </div>

        <p className="text-sm sm:text-[15px] font-bold text-slate-100 leading-relaxed">
          {contextPrompt.scenarioPrompt}
        </p>

        <div className="text-[11px] text-slate-400">{contextPrompt.hintTip}</div>
      </div>

      {/* Concealed / Revealed Answer Card */}
      {!isContextRevealed ? (
        <div className="p-4 rounded-xl bg-slate-950/90 border border-dashed border-amber-400/45 flex flex-col items-center justify-center text-center gap-3 flex-1 min-h-[140px]">
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-300 flex items-center justify-center gap-1.5">
              <EyeOff className="w-4 h-4 text-amber-400" />
              <span>先別看英文，試著直接開口說出來</span>
            </div>
            <p className="text-[11px] text-slate-500">
              訓練「廠區情境 → 英文直覺反應」，開口唸完再揭曉對照原音。
            </p>
          </div>
          <button
            type="button"
            onClick={handleRevealContext}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm whitespace-nowrap"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>揭曉現場說法並播原音</span>
          </button>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-slate-950 border border-amber-400/50 space-y-2.5 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>現場標準說法</span>
              </div>
              <div className="font-en text-lg sm:text-xl font-extrabold text-white tracking-[0.015em] break-words">
                {sentence}
              </div>
              <div className="text-xs text-slate-300 font-semibold">{chinese}</div>
              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5">
                {sentenceHomophone && <span className="text-cyan-300">{sentenceHomophone}</span>}
                {sentenceKK && <span className="font-phonetic text-slate-400">{sentenceKK}</span>}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playSnap();
                speakEnglish(sentence, speechSpeed);
              }}
              aria-label="再聽一次現場說法"
              className="p-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shrink-0 transition-colors"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                playSnap();
                setIsContextRevealed(false);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-bold cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>遮住再試一次</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                playSuccess();
                setContextMastered(true);
                onPracticeSuccess?.('✨ 情境反射達成', e.currentTarget);
              }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                contextMastered
                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{contextMastered ? '已掌握此情境反射' : '我有說出來！標記熟練'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
