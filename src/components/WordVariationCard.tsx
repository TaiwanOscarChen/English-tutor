import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert, Volume2 } from 'lucide-react';
import {
  WordVariationEntry,
  WordVariationRole,
  getWordVariations,
  splitChineseForMeaningHighlight,
  splitSentenceForCoreWordHighlight,
} from '../data/wordVariations';
import {
  ANTI_MISTRANSLATION_CARDS,
  AntiMistranslationCard,
} from '../data/fieldUpgradesData';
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
  /** 預設模式：'variation' 換位置變意思 或 'antiMistranslation' 防機翻誤譯 */
  initialMode?: 'variation' | 'antiMistranslation';
  /** 自訂點擊發音回呼（可整合既有停止連讀／音效控制） */
  onSpeakSentence?: (en: string, index: number) => void;
  /** 點選防機翻誤譯卡片例句時的同步回呼 */
  onSelectAntiMistranslation?: (card: AntiMistranslationCard) => void;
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
  speechSpeed = 0.85,
  compact = false,
  activeVariationIndex = null,
  initialMode = 'variation',
  onSpeakSentence,
  onSelectAntiMistranslation,
  className = '',
}) => {
  const entry = externalEntry ?? getWordVariations(word);
  const [mode, setMode] = useState<'variation' | 'antiMistranslation'>(
    entry ? initialMode : 'antiMistranslation'
  );
  const [localPlayingIdx, setLocalPlayingIdx] = useState<number | null>(null);
  const [activeAntiId, setActiveAntiId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!entry && initialMode === 'variation') return null;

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

  const handlePlayAntiCard = (card: AntiMistranslationCard, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveAntiId(card.id);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setActiveAntiId((curr) => (curr === card.id ? null : curr));
    }, 2200);

    if (onSelectAntiMistranslation) {
      onSelectAntiMistranslation(card);
    } else {
      playClickSound();
      speakEnglish(card.rightEn, speechSpeed);
    }
  };

  const visibleAntiCards = compact
    ? ANTI_MISTRANSLATION_CARDS.slice(0, 6)
    : ANTI_MISTRANSLATION_CARDS;

  return (
    <div
      className={`rounded-xl bg-slate-950/95 border border-amber-500/35 ${
        compact ? 'p-2 space-y-1.5' : 'p-2.5 sm:p-3 space-y-2'
      } min-w-0 max-w-full ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {mode === 'antiMistranslation' ? (
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          )}
          <span
            className={`${compact ? 'text-[10.5px]' : 'text-[11.5px]'} font-black ${
              mode === 'antiMistranslation' ? 'text-rose-300' : 'text-amber-300'
            } truncate`}
          >
            {mode === 'antiMistranslation'
              ? '防機翻誤譯雙境卡（點即聽正解）'
              : '換位置變意思（1 字學 3 句）'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {entry && (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setMode('variation');
              }}
              className={`px-2 py-0.5 rounded-md text-[10px] font-black border transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'variation'
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
              }`}
            >
              1字3句
            </button>
          )}
          <button
            type="button"
            data-testid="anti-mistranslation-tab"
            onClick={() => {
              playClickSound();
              setMode('antiMistranslation');
            }}
            className={`px-2 py-0.5 rounded-md text-[10px] font-black border transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'antiMistranslation'
                ? 'bg-rose-500 text-white border-rose-400'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
            }`}
          >
            防機翻誤譯
          </button>
        </div>
      </div>

      {mode === 'variation' && entry ? (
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
                      = {v.meaningZh}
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
      ) : (
        <div className="space-y-1.5 min-w-0 max-h-64 overflow-y-auto pr-0.5">
          {visibleAntiCards.map((card) => {
            const isHighlighted = activeAntiId === card.id;
            return (
              <div
                key={card.id}
                onClick={(e) => handlePlayAntiCard(card, e)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlePlayAntiCard(card, e as unknown as React.MouseEvent);
                  }
                }}
                className={`group flex items-start justify-between gap-2 rounded-lg border transition-all cursor-pointer px-2.5 py-2 min-w-0 ${
                  isHighlighted
                    ? 'bg-emerald-500/15 border-emerald-400 ring-1 ring-emerald-400/60'
                    : 'bg-slate-900/90 hover:bg-slate-800/95 border-slate-800 hover:border-rose-400/45'
                }`}
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[10px] font-black text-rose-300 whitespace-nowrap">
                      {card.sceneTag}
                    </span>
                    <span className="text-xs font-black text-white truncate">{card.term}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-rose-300/90 line-through">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span className="truncate">誤譯：{card.wrongLiteralEn}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-en text-xs sm:text-sm font-black text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-words">{card.rightEn}</span>
                  </div>
                  <div className="text-[11px] text-amber-200 font-bold">
                    {card.rightZh}
                    <span className="text-slate-400 font-normal ml-1.5">({card.wrongNoteZh})</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handlePlayAntiCard(card, e)}
                  aria-label={`朗讀 ${card.rightEn}`}
                  className={`shrink-0 flex items-center justify-center rounded-lg border transition-colors cursor-pointer w-8 h-8 ${
                    isHighlighted
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                      : 'bg-slate-950 text-emerald-300 border-slate-700 group-hover:bg-emerald-400/20'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

