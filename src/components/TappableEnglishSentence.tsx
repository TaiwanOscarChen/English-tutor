import React, { useEffect, useRef, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { getWordKKPhonetic, lookupWordDefinition } from '../utils/wordDictionary';
import { speakSingleEnglishWord } from '../utils/speech';
import { playClickSound } from '../utils/audioEffects';

interface TappableEnglishSentenceProps {
  text: string;
  className?: string;
  wordClassName?: string;
  /** 點擊整個句子容器的額外行為若存在，此元件會 stopPropagation 僅觸發單字快查 */
  stopParentClick?: boolean;
}

interface ActiveWordBubble {
  word: string;
  meaningZh: string;
  kk: string;
  tokenIndex: number;
}

export const TappableEnglishSentence: React.FC<TappableEnglishSentenceProps> = ({
  text,
  className = '',
  wordClassName = '',
  stopParentClick = true,
}) => {
  const [bubble, setBubble] = useState<ActiveWordBubble | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBubble(null);
  }, [text]);

  useEffect(() => {
    if (!bubble) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setBubble(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [bubble]);

  const tokens = String(text || '').split(/(\s+)/);

  const handleWordClick = (e: React.MouseEvent, rawToken: string, tokenIndex: number) => {
    if (stopParentClick) {
      e.stopPropagation();
    }
    const cleanWord = rawToken.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
    if (!cleanWord || cleanWord.length < 2) return;

    playClickSound();
    const dict = lookupWordDefinition(cleanWord);
    const kk = dict?.kkPhonetic || dict?.ipa || getWordKKPhonetic(cleanWord) || '';
    const rawMeaning = dict?.translation || '';
    const meaningZh =
      rawMeaning && rawMeaning !== '工程術語' ? rawMeaning : '點按已以 0.65x 超慢發音';

    setBubble({
      word: cleanWord,
      meaningZh,
      kk,
      tokenIndex,
    });

    // 嚴格以 0.65x 超慢清晰朗讀單字（走廣播級引擎含藍牙預喚醒）
    speakSingleEnglishWord(cleanWord, 0.65);
  };

  return (
    <div ref={containerRef} className={`relative inline-block max-w-full ${className}`}>
      <span className="inline">
        {tokens.map((tok, idx) => {
          if (/^\s+$/.test(tok)) {
            return <React.Fragment key={idx}>{tok}</React.Fragment>;
          }
          const hasWord = /[A-Za-z]{2,}/.test(tok);
          if (!hasWord) {
            return <React.Fragment key={idx}>{tok}</React.Fragment>;
          }
          const isSelected = bubble?.tokenIndex === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => handleWordClick(e, tok, idx)}
              title="點擊以 0.65x 超慢速聽單字發音與中文意思"
              className={`inline p-0 m-0 bg-transparent border-0 font-inherit text-inherit rounded-md transition-colors cursor-pointer underline-offset-4 hover:underline hover:decoration-amber-400/70 ${
                isSelected ? 'bg-amber-400/20 text-amber-200 px-1 -mx-0.5' : ''
              } ${wordClassName}`}
            >
              {tok}
            </button>
          );
        })}
      </span>

      {bubble && (
        <div
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className="mt-2 inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/95 border border-amber-400/70 shadow-xl text-left z-30"
        >
          <span className="font-en text-sm font-black text-white">{bubble.word}</span>
          {bubble.kk && (
            <span className="font-mono text-xs text-cyan-300">{bubble.kk}</span>
          )}
          <span className="text-xs font-bold text-amber-200">{bubble.meaningZh}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playClickSound();
              speakSingleEnglishWord(bubble.word, 0.65);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer hover:bg-amber-300 transition-colors"
            title="再次以 0.65x 超慢速發音"
          >
            <Volume2 className="w-3 h-3 shrink-0" />
            <span>0.65x</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setBubble(null);
            }}
            aria-label="關閉單字氣泡"
            className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
