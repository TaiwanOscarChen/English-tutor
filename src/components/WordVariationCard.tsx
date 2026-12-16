import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, Volume2 } from 'lucide-react';
import {
  WordVariationEntry,
  WordVariationRole,
  getWordVariations,
  splitChineseForMeaningHighlight,
  splitSentenceForCoreWordHighlight,
} from '../data/wordVariations';
import { speakEnglish } from '../utils/speech';
import { playClickSound } from '../utils/audioEffects';

interface WordVariationCardProps {
  /** 傳入單字字串（自動查詢 30 字變身庫） */
  word?: string;
  /** 或直接傳入已查好的變身條目 */
  entry?: WordVariationEntry | null;
  speechSpeed?: number;
  /** 精簡卡片模式（用於單字庫多欄卡片） */
  compact?: boolean;
  /** 外部受控高亮索引（例如駕車單字講堂正在朗讀第 0/1/2 句變身） */
  activeVariationIndex?: number | null;
  /** 自訂點擊發音回呼（可整合既有停止連讀／音效控制） */
  onSpeakSentence?: (en: string, index: number) => void;
  /** 額外 className */
  className?: string;
}

export function getRoleBadgeClass(role: WordVariationRole): string {
  switch (role) {
    case '動作 V':
      return 'bg-amber-400/20 text-amber-300 border-amber-400/45';
    case '東西 O':
      return 'bg-cyan-500/20 text-cyan-300 border-cyan-400/45';
    case '形容詞':
    default:
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45';
  }
}

export const WordVariationCard: React.FC<WordVariationCardProps> = ({
  word,
  entry: externalEntry,
  speechSpeed = 0.9,
  compact = false,
  activeVariationIndex = null,
  onSpeakSentence,
  className = '',
}) => {
  const entry = externalEntry ?? getWordVariations(word);
  const [localPlayingIdx, setLocalPlayingIdx] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!entry) return null;

  const effectiveActiveIdx =
    typeof activeVariationIndex === 'number' ? activeVariationIndex : localPlayingIdx;

  const handlePlay = (en: string, idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setLocalPlayingIdx(idx);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setLocalPlayingIdx((curr) => (curr === idx ? null : curr));
    }, 1800);

    if (onSpeakSentence) {
      onSpeakSentence(en, idx);
    } else {
      playClickSound();
      speakEnglish(en, speechSpeed);
    }
  };

  return (
    <div
      className={`rounded-xl bg-slate-950/95 border border-amber-500/35 ${
        compact ? 'p-2 space-y-1.5' : 'p-2.5 sm:p-3 space-y-2'
      } min-w-0 max-w-full ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <RefreshCw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className={`${compact ? 'text-[10.5px]' : 'text-[11.5px]'} font-black text-amber-300 truncate`}>
            換位置變意思（1 字學 3 句）
          </span>
        </div>
        <span className="text-[10px] font-bold text-slate-400 shrink-0 hidden sm:inline">
          {entry.summaryZh}
        </span>
      </div>

      <div className="space-y-1.5 min-w-0">
        {entry.variations.map((v, idx) => {
          const isHighlighted = effectiveActiveIdx === idx;
          const enParts = splitSentenceForCoreWordHighlight(v.en, entry);
          const zhParts = splitChineseForMeaningHighlight(v.zh, v.meaningZh);

          return (
            <div
              key={`${entry.word}-${idx}-${v.role}-${v.scene}`}
              onClick={(e) => handlePlay(v.en, idx, e)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handlePlay(v.en, idx, e as unknown as React.MouseEvent);
                }
              }}
              className={`group flex items-center justify-between gap-2 rounded-lg border transition-all cursor-pointer min-w-0 ${
                compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
              } ${
                isHighlighted
                  ? 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                  : 'bg-slate-900/90 hover:bg-slate-800/95 border-slate-800 hover:border-amber-500/45'
              }`}
              title={`點我朗讀：${v.en}`}
            >
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-black leading-none whitespace-nowrap ${getRoleBadgeClass(
                      v.role
                    )}`}
                  >
                    {v.role}
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700/80 text-[10px] font-bold text-slate-300 leading-none whitespace-nowrap">
                    {v.scene}
                  </span>
                  <span className="text-[10px] font-bold text-amber-200/85 truncate">
                    ＝ {v.meaningZh}
                  </span>
                </div>

                <div
                  className={`font-en ${
                    compact ? 'text-xs' : 'text-[13px]'
                  } font-semibold text-slate-100 leading-snug break-words`}
                >
                  {enParts.map((part, pIdx) =>
                    part.isCore ? (
                      <strong
                        key={pIdx}
                        className={`font-black px-1 py-0.5 rounded ${
                          isHighlighted
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-amber-400/20 text-amber-300'
                        }`}
                      >
                        {part.text}
                      </strong>
                    ) : (
                      <span key={pIdx}>{part.text}</span>
                    )
                  )}
                </div>

                <div
                  className={`${
                    compact ? 'text-[10.5px]' : 'text-[11.5px]'
                  } text-slate-300 leading-snug break-words`}
                >
                  {zhParts.map((part, zIdx) =>
                    part.isMeaning ? (
                      <strong key={zIdx} className="font-black text-amber-200">
                        {part.text}
                      </strong>
                    ) : (
                      <span key={zIdx}>{part.text}</span>
                    )
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => handlePlay(v.en, idx, e)}
                aria-label={`朗讀 ${v.en}`}
                className={`shrink-0 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  compact ? 'w-7 h-7' : 'w-8 h-8'
                } ${
                  isHighlighted
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-950 text-amber-300 border-slate-700 group-hover:bg-amber-400/20 group-hover:border-amber-400/60'
                }`}
              >
                <Volume2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
