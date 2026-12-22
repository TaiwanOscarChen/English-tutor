import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Lesson, VocabItem } from '../types';
import { Zap, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { lookupWordDefinition } from '../utils/wordDictionary';
import { speakSingleEnglishWord } from '../utils/speech';
import { playSnap, playSuccess } from '../utils/uiSound';
import { RippleButton } from './RippleButton';
import { triggerFloatingFeedback } from './FloatingFeedback';
import { DualCodingIcon } from './DualCodingIcon';
import { DailyPack } from '../utils/dailySyncHub';

interface MatchPair {
  id: string;
  en: string;
  zh: string;
}

interface LaserBeam {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  status: 'correct' | 'wrong';
}

interface LaserMatchGameProps {
  currentLesson?: Lesson;
  allLessons?: Lesson[];
  vocabList?: VocabItem[];
  speechSpeed?: number;
  dailyPack?: DailyPack;
  onAllMatched?: () => void;
  onWrongMatch?: (word?: string) => void;
}

const FALLBACK_FAB_PAIRS: MatchPair[] = [
  { id: 'fb-wafer', en: 'wafer', zh: '晶圓' },
  { id: 'fb-chamber', en: 'chamber', zh: '反應腔體' },
  { id: 'fb-sensor', en: 'sensor', zh: '感測器' },
  { id: 'fb-align', en: 'align', zh: '對準校正' },
  { id: 'fb-alarm', en: 'alarm', zh: '異常警報' },
  { id: 'fb-vacuum', en: 'vacuum', zh: '真空狀態' },
  { id: 'fb-filter', en: 'filter', zh: '過濾濾芯' },
  { id: 'fb-inspect', en: 'inspect', zh: '光學檢視' },
  { id: 'fb-replace', en: 'replace', zh: '更換零件' },
  { id: 'fb-pressure', en: 'pressure', zh: '壓力數值' },
  { id: 'fb-recipe', en: 'recipe', zh: '製程配方' },
  { id: 'fb-robot', en: 'robot', zh: '傳片手臂' },
];

function cleanShortChinese(raw: string): string {
  return raw
    .replace(/\s*[\(（][^\)）]*[\)）]/g, '')
    .split(/[\/／;；、]/)[0]
    .trim();
}

function extractLessonPairs(lesson: Lesson): MatchPair[] {
  const seenEn = new Set<string>();
  const seenZh = new Set<string>();
  const result: MatchPair[] = [];

  const words = (lesson.english_sentence || '')
    .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3);

  for (const w of words) {
    const key = w.toLowerCase();
    if (seenEn.has(key)) continue;
    const def = lookupWordDefinition(w);
    if (!def?.translation) continue;
    const shortZh = cleanShortChinese(def.translation);
    if (!shortZh || shortZh.length > 12 || seenZh.has(shortZh)) continue;
    seenEn.add(key);
    seenZh.add(shortZh);
    result.push({ id: `${lesson.id}-${key}`, en: w, zh: shortZh });
  }

  return result;
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed + 17;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const LaserMatchGame: React.FC<LaserMatchGameProps> = ({
  currentLesson,
  allLessons = [],
  vocabList,
  speechSpeed = 0.75,
  dailyPack,
  onAllMatched,
  onWrongMatch,
}) => {
  const [roundSeed, setRoundSeed] = useState(1);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [flashingGoldIds, setFlashingGoldIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<{ leftId: string; rightId: string } | null>(null);
  const [gentleTipWord, setGentleTipWord] = useState<string | null>(null);
  const [beams, setBeams] = useState<LaserBeam[]>([]);
  const [combo, setCombo] = useState(0);

  const boardRef = useRef<HTMLDivElement>(null);
  const leftRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const rightRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const beamSeqRef = useRef(0);

  const sourceKey = currentLesson?.id || `vocab-${vocabList?.length ?? 0}`;

  // Build 4 unique English-Chinese pairs (from currentLesson or vocabList)
  const pairs = useMemo<MatchPair[]>(() => {
    const pool: MatchPair[] = [];
    const seenEn = new Set<string>();
    const seenZh = new Set<string>();

    const addUnique = (p: MatchPair) => {
      const enKey = p.en.toLowerCase();
      if (seenEn.has(enKey) || seenZh.has(p.zh)) return;
      seenEn.add(enKey);
      seenZh.add(p.zh);
      pool.push(p);
    };

    const dailySeedOffset = dailyPack ? (dailyPack.seed % 10000) : 0;

    if (vocabList && vocabList.length > 0) {
      const coreSet = new Set(
        (dailyPack?.coreVocabWords || []).map((w) => String(w ?? '').toLowerCase())
      );
      const priorityPool: MatchPair[] = [];
      const normalPool: MatchPair[] = [];

      for (const v of vocabList) {
        const en = String(v.word ?? '').trim();
        const zh = cleanShortChinese(String(v.translation ?? ''));
        if (!en || !zh || zh.length > 14) continue;
        const enKey = en.toLowerCase();
        if (seenEn.has(enKey) || seenZh.has(zh)) continue;
        seenEn.add(enKey);
        seenZh.add(zh);
        const pair: MatchPair = { id: `v-${v.id}`, en, zh };
        if (coreSet.has(enKey)) {
          priorityPool.push(pair);
        } else {
          normalPool.push(pair);
        }
      }
      FALLBACK_FAB_PAIRS.forEach((p) => {
        const enKey = p.en.toLowerCase();
        if (seenEn.has(enKey) || seenZh.has(p.zh)) return;
        seenEn.add(enKey);
        seenZh.add(p.zh);
        normalPool.push(p);
      });
      const baseSeed = roundSeed * 41 + vocabList.length * 7 + dailySeedOffset;
      const shuffledPriority = deterministicShuffle(priorityPool, baseSeed);
      const shuffledNormal = deterministicShuffle(normalPool, baseSeed + 19);
      return (roundSeed === 1 ? [...shuffledPriority, ...shuffledNormal] : deterministicShuffle([...shuffledPriority, ...shuffledNormal], baseSeed + 37)).slice(0, 4);
    }

    const lessonPairs = currentLesson ? extractLessonPairs(currentLesson) : [];
    lessonPairs.forEach(addUnique);

    if (pool.length < 8 && currentLesson && allLessons.length > 0) {
      const idx = Math.max(0, allLessons.findIndex((l) => l.id === currentLesson.id));
      for (let offset = 1; offset <= 6 && pool.length < 10; offset++) {
        const neighbor = allLessons[(idx + offset) % allLessons.length];
        if (neighbor) extractLessonPairs(neighbor).forEach(addUnique);
      }
    }

    FALLBACK_FAB_PAIRS.forEach(addUnique);

    const baseSeed =
      sourceKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) + roundSeed * 31 + dailySeedOffset;
    const currentLessonCount = Math.min(2, lessonPairs.length);
    const mustInclude = pool.slice(0, currentLessonCount);
    const rest = deterministicShuffle(pool.slice(currentLessonCount), baseSeed);
    return [...mustInclude, ...rest].slice(0, 4);
  }, [currentLesson, allLessons, vocabList, sourceKey, roundSeed, dailyPack]);

  const shuffledRightPairs = useMemo(() => {
    const seed = roundSeed * 53 + pairs.length * 13;
    const shuffled = deterministicShuffle(pairs, seed);
    if (shuffled.length === 4 && shuffled.every((p, i) => p.id === pairs[i].id)) {
      return [shuffled[1], shuffled[3], shuffled[0], shuffled[2]];
    }
    return shuffled;
  }, [pairs, roundSeed]);

  // Reset state whenever lesson/source or round changes
  useEffect(() => {
    setSelectedLeftId(null);
    setMatchedIds([]);
    setFlashingGoldIds([]);
    setWrongPair(null);
    setGentleTipWord(null);
    setBeams([]);
    setCombo(0);
  }, [sourceKey, roundSeed]);

  const computeBeamCoords = (leftId: string, rightId: string) => {
    const board = boardRef.current;
    const leftEl = leftRefs.current[leftId];
    const rightEl = rightRefs.current[rightId];
    if (!board || !leftEl || !rightEl) return null;

    const bRect = board.getBoundingClientRect();
    const lRect = leftEl.getBoundingClientRect();
    const rRect = rightEl.getBoundingClientRect();

    return {
      x1: lRect.right - bRect.left - 2,
      y1: lRect.top - bRect.top + lRect.height / 2,
      x2: rRect.left - bRect.left + 2,
      y2: rRect.top - bRect.top + rRect.height / 2,
      rightEl,
    };
  };

  const handleSelectLeft = (pair: MatchPair) => {
    if (matchedIds.includes(pair.id) || flashingGoldIds.includes(pair.id)) return;
    playSnap();
    setSelectedLeftId(pair.id);
    speakSingleEnglishWord(pair.en, speechSpeed);
  };

  const handleSelectRight = (rightPair: MatchPair) => {
    if (!selectedLeftId) return;
    if (matchedIds.includes(rightPair.id) || flashingGoldIds.includes(rightPair.id)) return;

    const coords = computeBeamCoords(selectedLeftId, rightPair.id);
    const isCorrect = selectedLeftId === rightPair.id;
    const beamId = ++beamSeqRef.current;

    if (coords) {
      setBeams((prev) => [
        ...prev,
        {
          id: beamId,
          x1: coords.x1,
          y1: coords.y1,
          x2: coords.x2,
          y2: coords.y2,
          status: isCorrect ? 'correct' : 'wrong',
        },
      ]);
    }

    if (isCorrect) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setGentleTipWord(null);
      playSuccess();
      setFlashingGoldIds((prev) => [...prev, rightPair.id]);
      setSelectedLeftId(null);

      triggerFloatingFeedback({
        text: nextCombo >= 2 ? `🔥 Combo x${nextCombo}` : '+1 熟練',
        targetEl: coords?.rightEl ?? null,
        variant: 'gold',
        starburst: true,
      });

      const willCompleteAll = matchedIds.length + 1 >= pairs.length;
      window.setTimeout(() => {
        setMatchedIds((prev) => (prev.includes(rightPair.id) ? prev : [...prev, rightPair.id]));
        setBeams((prev) => prev.filter((b) => b.id !== beamId));
        if (willCompleteAll) {
          onAllMatched?.();
        }
      }, 360);
    } else {
      const leftPair = pairs.find((p) => p.id === selectedLeftId);
      setCombo(0);
      playSnap();
      setWrongPair({ leftId: selectedLeftId, rightId: rightPair.id });
      setGentleTipWord(leftPair?.en || null);
      onWrongMatch?.(leftPair?.en);
      setSelectedLeftId(null);

      window.setTimeout(() => {
        setBeams((prev) => prev.filter((b) => b.id !== beamId));
        setWrongPair(null);
      }, 360);
    }
  };

  const allCleared = pairs.length > 0 && matchedIds.length >= pairs.length;

  return (
    <div className="space-y-2.5 flex flex-col">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>點左邊英文，再連線右邊中文</span>
          {combo >= 2 && (
            <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[10px] font-black tabular-nums">
              Combo x{combo}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            playSnap();
            setRoundSeed((s) => s + 1);
          }}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-amber-300 text-[11px] font-bold cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          換一組
        </button>
      </div>

      {/* Interactive Laser Board */}
      <div
        ref={boardRef}
        className="relative rounded-xl bg-slate-950/90 border border-slate-800 p-3 min-h-[218px] flex flex-col justify-center overflow-hidden"
      >
        {/* SVG Neon Laser Overlay */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-20"
          aria-hidden="true"
        >
          <defs>
            <filter id="laser-gold-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#fbbf24" floodOpacity="0.95" />
            </filter>
            <filter id="laser-red-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#f59e0b" floodOpacity="0.85" />
            </filter>
          </defs>
          {beams.map((beam) => (
            <g key={beam.id}>
              <line
                x1={beam.x1}
                y1={beam.y1}
                x2={beam.x2}
                y2={beam.y2}
                stroke={beam.status === 'correct' ? '#fbbf24' : '#f59e0b'}
                strokeWidth="3.2"
                strokeLinecap="round"
                filter={beam.status === 'correct' ? 'url(#laser-gold-glow)' : 'url(#laser-red-glow)'}
                className="laser-line-draw"
              />
              <circle
                cx={beam.x1}
                cy={beam.y1}
                r="4"
                fill={beam.status === 'correct' ? '#fef08a' : '#fde68a'}
              />
              <circle
                cx={beam.x2}
                cy={beam.y2}
                r="4"
                fill={beam.status === 'correct' ? '#fef08a' : '#fde68a'}
              />
            </g>
          ))}
        </svg>

        {allCleared ? (
          <div className="py-6 flex flex-col items-center justify-center text-center gap-2.5">
            <div className="w-11 h-11 rounded-full bg-amber-400/20 border border-amber-400/60 flex items-center justify-center text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.3)]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black text-amber-300">⚡ 閃電連線全部清空！</p>
              <p className="text-xs text-slate-400 mt-0.5">這組核心單字已瞬間反應到位</p>
            </div>
            <RippleButton
              type="button"
              onClick={() => {
                playSnap();
                setRoundSeed((s) => s + 1);
              }}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shadow-md shadow-amber-500/20"
            >
              再戰一組 ⚡
            </RippleButton>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6 sm:gap-10 relative z-10">
            {/* Left Column: 4 English Cards */}
            <div className="space-y-2">
              {pairs.map((pair) => {
                const isMatched = matchedIds.includes(pair.id);
                const isFlashing = flashingGoldIds.includes(pair.id);
                const isSelected = selectedLeftId === pair.id;
                const isWrong = wrongPair?.leftId === pair.id;

                return (
                  <button
                    key={pair.id}
                    ref={(el) => {
                      leftRefs.current[pair.id] = el;
                    }}
                    type="button"
                    disabled={isMatched || isFlashing}
                    onClick={() => handleSelectLeft(pair)}
                    className={`w-full px-3 py-2.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-1.5 cursor-pointer ${
                      isMatched
                        ? 'laser-dissolve border-amber-400/40 bg-amber-400/10'
                        : isFlashing
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.65)] scale-[1.03]'
                        : isWrong
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : isSelected
                        ? 'bg-amber-400/20 border-amber-400 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.3)] scale-[1.02]'
                        : 'bg-slate-900/95 border-slate-700/90 text-slate-100 hover:border-amber-400/60 hover:bg-slate-800/90'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <DualCodingIcon text={pair.en} fallbackText={pair.zh} size={13} className="shrink-0" />
                      <span className="font-en font-extrabold text-sm truncate">{pair.en}</span>
                    </span>
                    <Volume2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isFlashing ? 'text-slate-950' : isSelected ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Right Column: 4 Shuffled Chinese Cards */}
            <div className="space-y-2">
              {shuffledRightPairs.map((pair) => {
                const isMatched = matchedIds.includes(pair.id);
                const isFlashing = flashingGoldIds.includes(pair.id);
                const isWrong = wrongPair?.rightId === pair.id;

                return (
                  <button
                    key={pair.id}
                    ref={(el) => {
                      rightRefs.current[pair.id] = el;
                    }}
                    type="button"
                    disabled={isMatched || isFlashing}
                    onClick={() => handleSelectRight(pair)}
                    className={`w-full px-3 py-2.5 rounded-xl border text-left transition-all duration-150 flex items-center justify-between gap-1.5 cursor-pointer ${
                      isMatched
                        ? 'laser-dissolve border-amber-400/40 bg-amber-400/10'
                        : isFlashing
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.65)] scale-[1.03]'
                        : isWrong
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : selectedLeftId
                        ? 'bg-slate-900/95 border-sky-500/45 text-slate-100 hover:border-amber-400 hover:bg-amber-400/10'
                        : 'bg-slate-900/95 border-slate-700/90 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-bold text-xs sm:text-sm truncate">{pair.zh}</span>
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isFlashing
                          ? 'bg-slate-950'
                          : selectedLeftId
                          ? 'bg-amber-400/80'
                          : 'bg-slate-700'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {gentleTipWord && !allCleared && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-950/35 border border-amber-400/40 text-[11px] text-amber-200">
          <span>差一點點！先聽一次 0.75x 再試，忘記 5 次是正常的</span>
          <button
            type="button"
            onClick={() => speakSingleEnglishWord(gentleTipWord, 0.75)}
            className="px-2 py-0.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-amber-100 text-[10px] font-black cursor-pointer whitespace-nowrap shrink-0"
          >
            0.75x 聽「{gentleTipWord}」
          </button>
        </div>
      )}
    </div>
  );
};
