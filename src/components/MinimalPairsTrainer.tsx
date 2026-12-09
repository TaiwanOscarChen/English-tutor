import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Volume2, CheckCircle2, XCircle, RotateCcw, Trophy, Zap, Clock, Ear, Lock } from 'lucide-react';
import {
  speakSingleEnglishWord,
  beginSpeechSession,
  isSpeechSessionActive,
  stopAllSpeech,
} from '../utils/speech';
import { playSnap, playSuccess, playError } from '../utils/uiSound';
import { GoldStarburst } from './GoldStarburst';

export interface MinimalPairItem {
  id: string;
  category: string;
  plainHint: string;
  wordA: { en: string; kk: string; zh: string };
  wordB: { en: string; kk: string; zh: string };
  focusTag: string;
  mouthTip: string;
}

export const TAIWAN_FSE_MINIMAL_PAIRS: MinimalPairItem[] = [
  {
    id: 'mp-1',
    category: '長短母音 /i/ vs /ɪ/',
    plainHint: '長衣 vs 短衣',
    wordA: { en: 'leak', kk: '[lik]', zh: '洩漏（真空外洩）' },
    wordB: { en: 'lick', kk: '[lɪk]', zh: '舔' },
    focusTag: '長衣 [i] vs 短促 [ɪ]',
    mouthTip: 'leak 嘴角要往兩側拉開念長「衣」；lick 嘴部放鬆，短促收尾像「勒克」間的短衣。',
  },
  {
    id: 'mp-2',
    category: '長短母音 /ɪ/ vs /i/',
    plainHint: '短衣 vs 長衣',
    wordA: { en: 'chip', kk: '[tʃɪp]', zh: '晶片' },
    wordB: { en: 'cheap', kk: '[tʃip]', zh: '便宜的' },
    focusTag: '短促 [ɪ] vs 拉長 [i]',
    mouthTip: 'chip 唸短促俐落（切記不要拖長變成 cheap 便宜！）；cheap 嘴角向左右微笑拉長。',
  },
  {
    id: 'mp-3',
    category: '蝴蝶音 /æ/ vs /ɛ/ & 氣音',
    plainHint: '大口欸 vs 半開欸',
    wordA: { en: 'pad', kk: '[pæd]', zh: '銅墊 / 接點墊' },
    wordB: { en: 'bed', kk: '[bɛd]', zh: '床 / 基座' },
    focusTag: '送氣 /p/+大口 /æ/ vs /b/+半開 /ɛ/',
    mouthTip: 'pad 雙唇爆破送氣（手放嘴前要有風），下巴張大念蝴蝶音；bed 不送氣、聲帶震動且嘴巴開度較小。',
  },
  {
    id: 'mp-4',
    category: '捲舌 /r/ vs 頂上顎 /l/',
    plainHint: '頂齒背 L vs 捲舌 R',
    wordA: { en: 'light', kk: '[laɪt]', zh: '光源 / 燈號' },
    wordB: { en: 'right', kk: '[raɪt]', zh: '右側 / 正確' },
    focusTag: '舌尖頂齒背 /l/ vs 舌頭微捲 /r/',
    mouthTip: 'light 舌尖務必先頂住上門牙後方再彈開；right 嘴唇微微嘟圓、舌尖向後懸空捲起不碰上顎。',
  },
  {
    id: 'mp-5',
    category: '母音 /ɛ/ vs /ɪ/',
    plainHint: '開口欸 vs 短促衣',
    wordA: { en: 'check', kk: '[tʃɛk]', zh: '檢查' },
    wordB: { en: 'chick', kk: '[tʃɪk]', zh: '小雞' },
    focusTag: '開口 /ɛ/ vs 短促 /ɪ/',
    mouthTip: 'check 嘴巴略張、下巴微降念清楚「欸」；chick 舌位偏高且短促。',
  },
  {
    id: 'mp-6',
    category: '長短烏音 /ʊ/ vs /u/',
    plainHint: '短放鬆烏 vs 圓唇長烏',
    wordA: { en: 'pull', kk: '[pʊl]', zh: '拉出（模組）' },
    wordB: { en: 'pool', kk: '[pul]', zh: '池 / 備料池' },
    focusTag: '短促放鬆 /ʊ/ vs 圓唇拉長 /u/',
    mouthTip: 'pull 嘴唇放鬆短促收在舌尖頂上顎；pool 嘴唇明顯嘟圓拉長念「烏」。',
  },
  {
    id: 'mp-7',
    category: '短母音 /ɛ/ vs 雙母音 /e/',
    plainHint: '短欸 vs 滑音ㄟ衣',
    wordA: { en: 'test', kk: '[tɛst]', zh: '測試' },
    wordB: { en: 'taste', kk: '[test]', zh: '味道 / 品嚐' },
    focusTag: '單音 /ɛ/ vs 滑音 /eɪ/',
    mouthTip: 'test 直接俐落念短「欸」；taste 要完整滑出字母 A 的音（ㄟ→衣）再收 -st。',
  },
  {
    id: 'mp-8',
    category: '子音群 /kl/ vs /kr/',
    plainHint: '頂上顎 kl vs 捲舌 kr',
    wordA: { en: 'clean', kk: '[klin]', zh: '清潔 / 無塵' },
    wordB: { en: 'crane', kk: '[kren]', zh: '天車 / 起重機' },
    focusTag: '舌尖頂上顎 /l/ vs 捲舌 /r/',
    mouthTip: 'clean 發完 k 舌尖立刻頂上顎並拉長「衣」；crane 接捲舌 r 並念字母 A 的音。',
  },
  {
    id: 'mp-9',
    category: '咬下唇 /f/ vs /v/',
    plainHint: '咬唇吹氣 f vs 震動 v',
    wordA: { en: 'fan', kk: '[fæn]', zh: '風扇（FFU）' },
    wordB: { en: 'van', kk: '[væn]', zh: '廂型車' },
    focusTag: '無聲吐氣 /f/ vs 有聲震動 /v/',
    mouthTip: '兩字都是上牙輕咬下唇；fan 只吹氣喉嚨不震動，van 必須讓喉嚨聲帶明顯震動出聲。',
  },
  {
    id: 'mp-10',
    category: '咬舌音 /θ/ vs 舌尖 /t/',
    plainHint: '咬舌吐氣 th vs 爆破 t',
    wordA: { en: 'thin', kk: '[θɪn]', zh: '薄（薄膜/薄晶圓）' },
    wordB: { en: 'tin', kk: '[tɪn]', zh: '錫（錫球材料）' },
    focusTag: '咬舌吐氣 /θ/ vs 頂齒爆破 /t/',
    mouthTip: 'thin 舌尖一定要伸到上下牙之間輕咬並吐氣；tin 舌尖藏在齒背爆破，不可咬舌。',
  },
  {
    id: 'mp-11',
    category: '長短母音 /i/ vs /ɪ/',
    plainHint: '長衣 vs 短衣',
    wordA: { en: 'seat', kk: '[sit]', zh: '承座 / 定位槽' },
    wordB: { en: 'sit', kk: '[sɪt]', zh: '坐 / 靜置' },
    focusTag: '拉長 /i/ vs 短促 /ɪ/',
    mouthTip: 'seat 像微笑拉長念「西特」；sit 短促輕快念完，母音不拖長。',
  },
  {
    id: 'mp-12',
    category: '字首 /l/ vs /r/',
    plainHint: '頂齒背 L vs 捲舌 R',
    wordA: { en: 'lock', kk: '[lɑk]', zh: '上鎖（LOTO）' },
    wordB: { en: 'rock', kk: '[rɑk]', zh: '岩石 / 搖晃' },
    focusTag: '頂上顎 /l/ vs 捲舌 /r/',
    mouthTip: 'LOTO 鎖機的 lock 舌尖先頂住上門牙後方；rock 嘴唇先嘟起再捲舌發音。',
  },
  {
    id: 'mp-13',
    category: '字尾 /s/ vs 咬舌 /θ/',
    plainHint: '齒縫嘶 s vs 咬舌 th',
    wordA: { en: 'pass', kk: '[pæs]', zh: '通過（檢測 Pass）' },
    wordB: { en: 'path', kk: '[pæθ]', zh: '光路 / 路徑' },
    focusTag: '齒縫嘶音 /s/ vs 字尾咬舌 /θ/',
    mouthTip: 'pass 字尾上下齒輕合吹出清脆「嘶」；path 結尾舌尖要伸出來輕咬吐氣。',
  },
  {
    id: 'mp-14',
    category: '長短母音 /i/ vs /ɪ/',
    plainHint: '長衣 vs 短衣',
    wordA: { en: 'heat', kk: '[hit]', zh: '加熱 / 熱能' },
    wordB: { en: 'hit', kk: '[hɪt]', zh: '撞擊 / 命中' },
    focusTag: '拉長 /i/ vs 短促 /ɪ/',
    mouthTip: 'heat 嘴角拉開念長「希特」；hit 口腔放鬆短促收尾，避免現場把加熱講成撞擊。',
  },
  {
    id: 'mp-15',
    category: '單字尾 /d/ vs 暗 L /ld/',
    plainHint: '直接收 d vs 上抬暗 L',
    wordA: { en: 'code', kk: '[kod]', zh: '錯誤代碼（Error Code）' },
    wordB: { en: 'cold', kk: '[kold]', zh: '冷的 / 低溫' },
    focusTag: '純 /oʊd/ vs 舌尾上抬 /oʊld/',
    mouthTip: 'code 念完圓唇「歐」直接收 d；cold 在收 d 前舌尖必須先抬起來頂住上顎做出暗 L 音。',
  },
];

const ROUND_TIME_SEC = 8;

interface MinimalPairsTrainerProps {
  speechSpeed?: number;
}

export const MinimalPairsTrainer: React.FC<MinimalPairsTrainerProps> = ({ speechSpeed = 0.85 }) => {
  const [pairIdx, setPairIdx] = useState<number>(0);
  const [targetSide, setTargetSide] = useState<'A' | 'B'>(() => (Math.random() < 0.5 ? 'A' : 'B'));
  const [selectedSide, setSelectedSide] = useState<'A' | 'B' | null>(null);
  const [timedOut, setTimedOut] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(ROUND_TIME_SEC);
  const [isPlayingWord, setIsPlayingWord] = useState<'target' | 'A' | 'B' | null>(null);
  const [hasPlayedCurrentPrompt, setHasPlayedCurrentPrompt] = useState<boolean>(false);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [totalAnswered, setTotalAnswered] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [isTimerActive, setIsTimerActive] = useState<boolean>(false);
  const [celebrationTick, setCelebrationTick] = useState<number>(0);

  const timerRef = useRef<number | null>(null);
  const speechResetTimerRef = useRef<number | null>(null);

  const currentPair = TAIWAN_FSE_MINIMAL_PAIRS[pairIdx % TAIWAN_FSE_MINIMAL_PAIRS.length];
  const targetWord = targetSide === 'A' ? currentPair.wordA : currentPair.wordB;
  const isAnswered = selectedSide !== null || timedOut;
  const isCorrect = selectedSide === targetSide;

  const accuracy = useMemo(
    () => (totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0),
    [correctCount, totalAnswered]
  );

  const clearSpeechResetTimer = () => {
    if (speechResetTimerRef.current !== null) {
      window.clearTimeout(speechResetTimerRef.current);
      speechResetTimerRef.current = null;
    }
  };

  const resetAudioState = () => {
    clearSpeechResetTimer();
    stopAllSpeech();
    setIsPlayingWord(null);
  };

  const playTargetAudio = (rate: number = speechSpeed, startClock: boolean = true) => {
    clearSpeechResetTimer();
    const sid = beginSpeechSession();
    setIsPlayingWord('target');
    setHasPlayedCurrentPrompt(true);
    if (startClock && !isAnswered) {
      setIsTimerActive(true);
    }
    // 3.5s safety reset in case browser SpeechSynthesis onend never fires
    speechResetTimerRef.current = window.setTimeout(() => {
      if (isSpeechSessionActive(sid)) {
        setIsPlayingWord(null);
      }
      speechResetTimerRef.current = null;
    }, 3500);

    speakSingleEnglishWord(targetWord.en, rate, () => {
      if (isSpeechSessionActive(sid)) {
        clearSpeechResetTimer();
        setIsPlayingWord(null);
      }
    });
  };

  const playSpecificSide = (side: 'A' | 'B', rate: number = speechSpeed) => {
    playSnap();
    clearSpeechResetTimer();
    const sid = beginSpeechSession();
    setIsPlayingWord(side);
    const word = side === 'A' ? currentPair.wordA.en : currentPair.wordB.en;

    speechResetTimerRef.current = window.setTimeout(() => {
      if (isSpeechSessionActive(sid)) {
        setIsPlayingWord(null);
      }
      speechResetTimerRef.current = null;
    }, 3500);

    speakSingleEnglishWord(word, rate, () => {
      if (isSpeechSessionActive(sid)) {
        clearSpeechResetTimer();
        setIsPlayingWord(null);
      }
    });
  };

  // Countdown timer per question once started
  useEffect(() => {
    if (!isTimerActive || isAnswered) {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          clearSpeechResetTimer();
          stopAllSpeech();
          setIsPlayingWord(null);
          setTimedOut(true);
          setIsTimerActive(false);
          setTotalAnswered((t) => t + 1);
          setStreak(0);
          playError();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isTimerActive, isAnswered]);

  useEffect(() => {
    return () => {
      clearSpeechResetTimer();
      stopAllSpeech();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const handleChoose = (side: 'A' | 'B') => {
    if (isAnswered || !hasPlayedCurrentPrompt) return;
    resetAudioState();
    setSelectedSide(side);
    setIsTimerActive(false);
    setTotalAnswered((t) => t + 1);
    if (side === targetSide) {
      playSuccess();
      setCorrectCount((c) => c + 1);
      setStreak((s) => {
        const next = s + 1;
        setBestStreak((b) => Math.max(b, next));
        if (next >= 3) {
          setCelebrationTick((tick) => tick + 1);
        }
        return next;
      });
    } else {
      playError();
      setStreak(0);
    }
  };

  const handleNextPair = (targetIndex?: number) => {
    playSnap();
    clearSpeechResetTimer();
    const nextIdx =
      typeof targetIndex === 'number'
        ? targetIndex
        : (pairIdx + 1) % TAIWAN_FSE_MINIMAL_PAIRS.length;
    const nextSide: 'A' | 'B' = Math.random() < 0.5 ? 'A' : 'B';
    const nextPair = TAIWAN_FSE_MINIMAL_PAIRS[nextIdx];
    const nextTarget = nextSide === 'A' ? nextPair.wordA : nextPair.wordB;

    setPairIdx(nextIdx);
    setTargetSide(nextSide);
    setSelectedSide(null);
    setTimedOut(false);
    setTimeLeft(ROUND_TIME_SEC);
    setHasPlayedCurrentPrompt(true);
    setIsTimerActive(true);

    const sid = beginSpeechSession();
    setIsPlayingWord('target');
    speechResetTimerRef.current = window.setTimeout(() => {
      if (isSpeechSessionActive(sid)) {
        setIsPlayingWord(null);
      }
      speechResetTimerRef.current = null;
    }, 3500);

    speakSingleEnglishWord(nextTarget.en, speechSpeed, () => {
      if (isSpeechSessionActive(sid)) {
        clearSpeechResetTimer();
        setIsPlayingWord(null);
      }
    });
  };

  const handleResetStats = () => {
    playSnap();
    resetAudioState();
    setCorrectCount(0);
    setTotalAnswered(0);
    setStreak(0);
    setSelectedSide(null);
    setTimedOut(false);
    setTimeLeft(ROUND_TIME_SEC);
    setIsTimerActive(false);
    setHasPlayedCurrentPrompt(false);
    setTargetSide(Math.random() < 0.5 ? 'A' : 'B');
  };

  const timePercent = Math.round((timeLeft / ROUND_TIME_SEC) * 100);
  const optionsLocked = !hasPlayedCurrentPrompt && !isAnswered;

  const primaryAudioLabel =
    isPlayingWord === 'target' && !isAnswered
      ? '正在播放題目音...'
      : isAnswered || hasPlayedCurrentPrompt
      ? '重播題目音'
      : '播放題目發音（開始計時）';

  return (
    <div className="w-full max-w-4xl mx-auto space-y-2.5">
      {/* Top Stats & Progress Bar */}
      <div className="relative bg-[#111827] border border-slate-800/90 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
        <GoldStarburst triggerKey={celebrationTick} />
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 text-sm font-black focus-en">
            <Ear className="w-4 h-4 text-amber-400 shrink-0" />
            <span>台灣工程師易混淆音 · 限時辨音特訓</span>
          </div>
          <p className="text-xs focus-aux">
            15 組晶圓廠最常聽錯發音，先播音聽題再二選一，即時看嘴型舌位拆解
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
          <span className="focus-zh">
            第 <strong className="text-amber-300">{pairIdx + 1}</strong>/{TAIWAN_FSE_MINIMAL_PAIRS.length} 組
          </span>
          <span className="text-slate-700">·</span>
          <span className="focus-zh">
            準確率 <strong className="text-emerald-300">{accuracy}%</strong>
          </span>
          <span className="text-slate-700">·</span>
          <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
            <Zap className="w-3.5 h-3.5" />
            連對 {streak} {bestStreak > 0 ? `(最佳 ${bestStreak})` : ''}
          </span>
          {totalAnswered > 0 && (
            <button
              type="button"
              onClick={handleResetStats}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              title="重置本輪統計"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Listening Challenge Card */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-2xl p-3 sm:p-3.5 space-y-3 shadow-xl">
        {/* Category, Plain-Chinese Contrast Hint & Countdown Header */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 text-amber-300 font-black whitespace-nowrap">
                {currentPair.plainHint}
              </span>
              <span className="font-phonetic font-bold text-slate-300 truncate">
                {currentPair.category}
              </span>
            </div>
            <span
              className={`font-mono font-bold tabular-nums inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                timeLeft <= 3 && isTimerActive ? 'text-rose-400' : 'text-slate-400'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {isAnswered ? '已揭曉' : isTimerActive ? `剩餘 ${timeLeft}s` : '請先播音聽題'}
            </span>
          </div>

          <div className="w-full h-1.5 bg-[#0B1120] rounded-full overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                isAnswered
                  ? isCorrect
                    ? 'bg-emerald-400'
                    : 'bg-rose-400'
                  : timeLeft <= 3
                  ? 'bg-rose-400'
                  : 'bg-amber-400'
              }`}
              style={{ width: `${isAnswered ? 100 : timePercent}%` }}
            />
          </div>
        </div>

        {/* Audio Play Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 py-1.5">
          <button
            type="button"
            onClick={() => {
              playSnap();
              playTargetAudio(speechSpeed, !isAnswered);
            }}
            className={`min-h-[44px] px-5 py-2.5 rounded-xl font-black text-sm flex items-center gap-2 transition-colors cursor-pointer shadow-md whitespace-nowrap ${
              isPlayingWord === 'target' && !isAnswered
                ? 'bg-amber-300 text-slate-950 ring-2 ring-amber-400/50'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            <Volume2 className="w-4 h-4 shrink-0" />
            <span>{primaryAudioLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSnap();
              playTargetAudio(0.7, !isAnswered);
            }}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B1120] hover:bg-slate-800 border border-slate-700 hover:border-amber-400/50 text-slate-200 text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums"
          >
            0.7x 慢聽
          </button>
        </div>

        {/* Pre-Playback Guidance Banner */}
        {optionsLocked && (
          <div className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-200 text-xs font-bold">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>請先點擊上方播音聽題，再選擇選項 A 或 B</span>
          </div>
        )}

        {/* Two Choice Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(['A', 'B'] as const).map((side) => {
            const option = side === 'A' ? currentPair.wordA : currentPair.wordB;
            const isTarget = side === targetSide;
            const isPicked = selectedSide === side;

            let cardStyle = optionsLocked
              ? 'bg-[#0B1120]/55 border-slate-800/70 opacity-60'
              : 'bg-[#0B1120] hover:bg-slate-800/90 border-slate-800 hover:border-amber-400/60 focus-en';
            if (isAnswered) {
              if (isTarget) {
                cardStyle = 'bg-emerald-500/12 border-emerald-400 focus-en ring-1 ring-emerald-400/40';
              } else if (isPicked) {
                cardStyle = 'bg-rose-500/12 border-rose-400 text-rose-100';
              } else {
                cardStyle = 'bg-[#0B1120]/60 border-slate-800/60 focus-meta';
              }
            }

            return (
              <div
                key={side}
                className={`rounded-2xl border p-3 sm:p-3.5 transition-colors duration-150 ${cardStyle}`}
              >
                <button
                  type="button"
                  disabled={isAnswered || optionsLocked}
                  onClick={() => handleChoose(side)}
                  className="w-full text-left space-y-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold focus-aux">
                      選項 {side}
                    </span>
                    {optionsLocked && (
                      <span className="text-[10px] font-bold text-slate-500">播音後解鎖</span>
                    )}
                    {isAnswered && isTarget && (
                      <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        正確答案
                      </span>
                    )}
                    {isAnswered && isPicked && !isTarget && (
                      <span className="inline-flex items-center gap-1 text-xs font-black text-rose-300">
                        <XCircle className="w-4 h-4" />
                        你選了這個
                      </span>
                    )}
                  </div>

                  <div className="font-en study-en-hero text-2xl sm:text-3xl font-extrabold leading-tight">
                    {option.en}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-phonetic study-phonetic text-amber-300 font-bold">{option.kk}</span>
                    <span className="text-slate-600">·</span>
                    <span className="focus-zh study-zh">{option.zh}</span>
                  </div>
                </button>

                {isAnswered && (
                  <div className="mt-2.5 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => playSpecificSide(side, 0.8)}
                      className={`w-full py-1.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        isPlayingWord === side
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span className="font-en">對比聽 {option.en}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Result & Mouth/Tongue Position Tip */}
        {isAnswered && (
          <div
            className={`rounded-xl border p-3 space-y-1.5 ${
              isCorrect
                ? 'bg-emerald-950/30 border-emerald-500/40'
                : 'bg-amber-950/25 border-amber-400/45'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black">
                {isCorrect ? (
                  <>
                    <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-emerald-300">答對了！耳朵分辨很精準</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-amber-200">
                      {timedOut ? '時間到！' : '差一點！'}剛剛唸的是{' '}
                      <strong className="font-en focus-en">{targetWord.en}</strong>{' '}
                      <span className="font-phonetic text-amber-300">({targetWord.kk})</span>
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleNextPair()}
                className="min-h-[34px] px-3.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors whitespace-nowrap"
              >
                下一組 →
              </button>
            </div>
            <p className="text-xs focus-zh leading-relaxed">
              <strong className="text-amber-300">嘴型／舌位秘訣（{currentPair.plainHint}）：</strong>
              {currentPair.mouthTip}
            </p>
          </div>
        )}

        {/* Quick 15-Pair Jump Selector */}
        <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
          <div className="text-[11px] font-mono focus-aux">快速切換 15 組易混淆音：</div>
          <div className="flex flex-wrap gap-1.5">
            {TAIWAN_FSE_MINIMAL_PAIRS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleNextPair(idx)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-en font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  idx === pairIdx
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                    : 'bg-[#0B1120] hover:bg-slate-800 text-slate-300 border-slate-800 hover:border-amber-400/40'
                }`}
              >
                {p.wordA.en} / {p.wordB.en}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
