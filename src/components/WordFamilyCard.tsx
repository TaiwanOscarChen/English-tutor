import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { WordFamilyEntry, getWordFamily } from '../data/wordFamilies';
import { speakSingleEnglishWord } from '../utils/speech';
import { playClickSound } from '../utils/audioEffects';

interface WordFamilyCardProps {
  word?: string;
  family?: WordFamilyEntry | null;
  speechSpeed?: number;
  compact?: boolean;
  onSpeakWord?: (w: string) => void;
  className?: string;
}

export const WordFamilyCard: React.FC<WordFamilyCardProps> = ({
  word,
  family: externalFamily,
  speechSpeed = 0.9,
  compact = false,
  onSpeakWord,
  className = '',
}) => {
  const family = externalFamily ?? getWordFamily(word);
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!family || !Array.isArray(family.members) || family.members.length === 0) {
    return null;
  }

  const handleSpeak = (targetWord: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const safeWord = String(targetWord ?? '').trim();
    if (!safeWord) return;
    setPlayingWord(safeWord.toLowerCase());
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setPlayingWord((curr) => (curr === safeWord.toLowerCase() ? null : curr));
    }, 1400);

    if (onSpeakWord) {
      onSpeakWord(safeWord);
    } else {
      playClickSound();
      speakSingleEnglishWord(safeWord, Math.max(0.75, Math.min(1.0, speechSpeed)));
    }
  };

  return (
    <div
      className={`rounded-xl bg-slate-950/95 border border-emerald-500/35 ${
        compact ? 'p-2 space-y-1.5' : 'p-2.5 sm:p-3 space-y-2'
      } min-w-0 max-w-full ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span
          className={`${
            compact ? 'text-[10.5px]' : 'text-[11.5px]'
          } font-black text-emerald-300 truncate`}
        >
          🌳 字族親戚串聯（{family.rootWord} · {family.rootMeaningZh}）
        </span>
        <span className="text-[10px] text-slate-400 shrink-0">點擊親戚詞發音</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 min-w-0">
        {family.members.map((m) => {
          const isSpeaking = playingWord === m.word.toLowerCase();
          return (
            <button
              key={`${family.rootWord}-${m.word}`}
              type="button"
              onClick={(e) => handleSpeak(m.word, e)}
              className={`text-left rounded-lg border transition-all cursor-pointer min-w-0 ${
                compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
              } ${
                isSpeaking
                  ? 'bg-emerald-400/20 border-emerald-300 ring-1 ring-emerald-400/60'
                  : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 hover:border-emerald-400/45'
              }`}
              title={`點我聽發音：${m.word}（${m.meaningZh}）`}
            >
              <div className="flex items-center justify-between gap-1 min-w-0">
                <span
                  className={`font-en font-black truncate ${
                    compact ? 'text-xs' : 'text-[13px]'
                  } ${isSpeaking ? 'text-emerald-200' : 'text-amber-300'}`}
                >
                  {m.word}
                </span>
                <Volume2
                  className={`w-3 h-3 shrink-0 ${
                    isSpeaking ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                />
              </div>
              <div className="text-[11px] font-bold text-slate-100 leading-snug break-words mt-0.5">
                <span className="text-[10px] font-mono text-cyan-300/90 mr-1">
                  {m.partOfSpeech}
                </span>
                {m.meaningZh}
              </div>
              <div className="text-[10px] text-slate-400 leading-snug break-words mt-0.5">
                {m.morphTipZh}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
