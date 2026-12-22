import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Link2, Pencil, RotateCcw, Volume2, X } from 'lucide-react';
import { speechEngine, useKaraokeSync, TAP_WORD_SLOW_RATE } from '../utils/speechEngine';
import { speakEnglish, speakSingleEnglishWord } from '../utils/speech';
import { playClickSound } from '../utils/audioEffects';
import { detectLinkingPairs, playLinkingComparison } from '../utils/americanLinking';
import { recordMaskPeek, recordSentenceReplay } from '../utils/silentWeakPointTracker';
import { getWordMeta, SPEECH_RATE_CONFIG } from '../data/ssotAppConfig';
import { SelfRecordCompareButton } from './SelfRecordCompareButton';
import { useCardCustomOverride } from '../utils/cardCustomOverrides';

export type BilingualMaskMode = 'all' | 'hide-zh' | 'hide-en';

interface KaraokeBilingualDisplayProps {
  english: string;
  chinese: string;
  kk?: string;
  phonetic?: string;
  keyWordZh?: string;
  maskMode?: BilingualMaskMode;
  /** 若元件明確知道本句正在播放，可強制同步顯示高亮進度 */
  forceActive?: boolean;
  /** 尺寸層級：stage（主舞台大字）或 compact（卡片／故事場景內嵌） */
  size?: 'stage' | 'compact';
  className?: string;
}

interface WordBubbleState {
  word: string;
  kk: string;
  meaningZh: string;
  wordIndex: number;
}

function normalizeForSyncMatch(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function doesKaraokeTextMatch(spokenText: string, candidate: string): boolean {
  const a = normalizeForSyncMatch(spokenText);
  const b = normalizeForSyncMatch(candidate);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 6 && b.includes(a)) return true;
  if (b.length >= 6 && a.includes(b)) return true;
  // 前 3 個英文字重疊即視為同一句（涵蓋縮寫展開後微調）
  const aWords = a.split(' ').filter(Boolean);
  const bWords = b.split(' ').filter(Boolean);
  if (aWords.length >= 3 && bWords.length >= 3) {
    let overlap = 0;
    const bSet = new Set(bWords);
    for (const w of aWords) {
      if (w.length >= 2 && bSet.has(w)) overlap++;
    }
    if (overlap >= Math.min(3, Math.ceil(Math.min(aWords.length, bWords.length) * 0.6))) {
      return true;
    }
  }
  return false;
}

export const KaraokeBilingualDisplay: React.FC<KaraokeBilingualDisplayProps> = ({
  english,
  chinese,
  kk,
  phonetic,
  keyWordZh,
  maskMode = 'all',
  forceActive = false,
  size = 'stage',
  className = '',
}) => {
  const karaoke = useKaraokeSync();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [wordBubble, setWordBubble] = useState<WordBubbleState | null>(null);
  const [revealedZh, setRevealedZh] = useState(false);
  const [revealedEn, setRevealedEn] = useState(false);
  const [linkingPhase, setLinkingPhase] = useState<'idle' | 'split' | 'natural'>('idle');
  const linkingRunRef = useRef<{ cancel: () => void } | null>(null);
  const { override: cardOverride, saveOverride, resetOverride } = useCardCustomOverride(english);
  const [isEditingCard, setIsEditingCard] = useState(false);
  const [draftZh, setDraftZh] = useState('');
  const [draftFabPhrase, setDraftFabPhrase] = useState('');

  const effectiveChinese = cardOverride?.customZh || chinese;
  const linkingAnalysis = useMemo(() => detectLinkingPairs(english), [english]);

  // 切換句子或遮罩模式時重置已揭曉狀態與單字氣泡
  useEffect(() => {
    setWordBubble(null);
    setRevealedZh(false);
    setRevealedEn(false);
    setIsEditingCard(false);
    linkingRunRef.current?.cancel();
    linkingRunRef.current = null;
    setLinkingPhase('idle');
  }, [english, chinese, maskMode]);

  useEffect(() => {
    return () => {
      linkingRunRef.current?.cancel();
      linkingRunRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!wordBubble) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setWordBubble(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [wordBubble]);

  const isEnSpeakingThis = useMemo(() => {
    if (!karaoke.isSpeaking) return false;
    if (karaoke.lang !== 'en-US' && karaoke.lang !== 'en-GB') return false;
    return forceActive || doesKaraokeTextMatch(karaoke.text, english);
  }, [karaoke.isSpeaking, karaoke.lang, karaoke.text, english, forceActive]);

  const isZhSpeakingThis = useMemo(() => {
    if (!karaoke.isSpeaking) return false;
    if (karaoke.lang !== 'zh-TW') return false;
    return forceActive || doesKaraokeTextMatch(karaoke.text, chinese);
  }, [karaoke.isSpeaking, karaoke.lang, karaoke.text, chinese, forceActive]);

  // 拆解英文句子為保留空白的 token，並為每個單字編上與語音引擎一致的 wordIdx
  const tokenizedEnglish = useMemo(() => {
    const rawTokens = String(english || '').split(/(\s+)/);
    let wordCounter = 0;
    return rawTokens.map((tok) => {
      const isWord = /[A-Za-z0-9]/.test(tok);
      const wordIndex = isWord ? wordCounter++ : -1;
      return { tok, isWord, wordIndex };
    });
  }, [english]);

  const isEnBlurred = maskMode === 'hide-en' && !revealedEn;
  const isZhBlurred = maskMode === 'hide-zh' && !revealedZh;

  const handleWordTap = (e: React.MouseEvent, rawTok: string, wordIndex: number) => {
    e.stopPropagation();
    const cleanWord = rawTok.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9'-]+$/g, '');
    if (!cleanWord || cleanWord.length < 2) return;
    playClickSound();
    const meta = getWordMeta(cleanWord);
    const wordKk = meta.kk;
    const meaningZh =
      meta.translation && meta.translation !== '工程術語'
        ? meta.translation
        : '已以 0.65x 超慢清晰發音';
    setWordBubble({ word: cleanWord, kk: wordKk, meaningZh, wordIndex });
    speakSingleEnglishWord(cleanWord, TAP_WORD_SLOW_RATE);
  };

  const handleRevealEnglish = (e: React.MouseEvent) => {
    e.stopPropagation();
    playClickSound();
    setRevealedEn(true);
    recordMaskPeek(english);
    speakEnglish(english, speechEngine.getSpeechRate());
  };

  const handleRevealChinese = (e: React.MouseEvent) => {
    e.stopPropagation();
    playClickSound();
    setRevealedZh(true);
    recordMaskPeek(english);
  };

  const handlePlayLinkingCompare = (e: React.MouseEvent) => {
    e.stopPropagation();
    playClickSound();
    recordSentenceReplay(english);
    linkingRunRef.current?.cancel();
    linkingRunRef.current = playLinkingComparison(english, {
      onPhaseChange: (phase) => setLinkingPhase(phase),
    });
  };

  const enTextClass =
    size === 'stage'
      ? 'font-en text-2xl sm:text-3xl font-black leading-snug tracking-tight text-white'
      : 'font-en text-lg sm:text-xl font-black leading-snug text-white';

  const zhTextClass =
    size === 'stage'
      ? 'text-base sm:text-lg font-bold leading-relaxed'
      : 'text-sm sm:text-base font-bold leading-relaxed';

  return (
    <div ref={containerRef} className={`space-y-2.5 ${className}`}>
      {/* 英文卡拉 OK 逐字同步主句（點擊任意單字即查中文＋KK＋0.65x 超慢發音） */}
      <div className="relative">
        <div
          className={`transition-all rounded-xl ${
            isEnSpeakingThis
              ? 'ring-1 ring-amber-400/50 bg-amber-400/[0.06] px-2.5 py-2 -mx-1'
              : ''
          }`}
        >
          <div className={`${enTextClass} ${isEnBlurred ? 'blur-md select-none opacity-55' : ''}`}>
            {tokenizedEnglish.map((item, idx) => {
              if (!item.isWord) {
                const prevItem = idx > 0 ? tokenizedEnglish[idx - 1] : null;
                const showTie =
                  Boolean(prevItem?.isWord) &&
                  linkingAnalysis.linkAfterWordIndices.has(prevItem!.wordIndex);
                if (showTie) {
                  return (
                    <span
                      key={idx}
                      aria-hidden="true"
                      className="text-cyan-400/90 font-normal select-none mx-[1px]"
                      title="美式連音滑接處"
                    >
                      ‿
                    </span>
                  );
                }
                return <React.Fragment key={idx}>{item.tok}</React.Fragment>;
              }
              const isCurrentWord =
                isEnSpeakingThis &&
                karaoke.currentWordIndex >= 0 &&
                item.wordIndex === karaoke.currentWordIndex;
              const isSpokenPast =
                isEnSpeakingThis &&
                karaoke.currentWordIndex >= 0 &&
                item.wordIndex < karaoke.currentWordIndex;
              const isTapped = wordBubble?.wordIndex === item.wordIndex;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isEnBlurred}
                  onClick={(e) => handleWordTap(e, item.tok, item.wordIndex)}
                  title={`點擊聽 ${SPEECH_RATE_CONFIG.TAP_WORD.toFixed(2)}x 慢速發音與中文意思`}
                  className={`inline p-0 m-0 bg-transparent border-0 font-inherit text-inherit rounded-md transition-all cursor-pointer ${
                    isCurrentWord
                      ? 'bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 -mx-0.5 shadow-sm'
                      : isTapped
                      ? 'bg-cyan-400/25 text-cyan-200 px-1 -mx-0.5'
                      : isSpokenPast
                      ? 'text-amber-200/95'
                      : 'hover:underline hover:decoration-amber-400/70 underline-offset-4'
                  }`}
                >
                  {item.tok}
                </button>
              );
            })}
          </div>
        </div>

        {/* 遮英文自測覆蓋層 */}
        {isEnBlurred && (
          <button
            type="button"
            onClick={handleRevealEnglish}
            className="absolute inset-0 flex items-center justify-center rounded-xl bg-slate-950/55 border border-dashed border-amber-400/60 text-amber-200 text-xs sm:text-sm font-black gap-1.5 cursor-pointer hover:bg-slate-950/40 transition-colors"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>點此揭曉英文並自動發音驗證</span>
          </button>
        )}
      </div>

      {/* 單字即時中文＋KK＋0.65x 氣泡 */}
      {wordBubble && (
        <div
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/95 border border-amber-400/70 shadow-lg text-left"
        >
          <span className="font-en text-sm font-black text-white">{wordBubble.word}</span>
          {wordBubble.kk && (
            <span className="font-mono text-xs text-cyan-300">{wordBubble.kk}</span>
          )}
          <span className="text-xs font-bold text-amber-200">{wordBubble.meaningZh}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playClickSound();
              speakSingleEnglishWord(wordBubble.word, TAP_WORD_SLOW_RATE);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer hover:bg-amber-300"
          >
            <Volume2 className="w-3 h-3 shrink-0" />
            <span>0.65x</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setWordBubble(null);
            }}
            aria-label="關閉單字氣泡"
            className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 美式連音對比試聽 ＋ 3 秒自錄回放對比 */}
      {!isEnBlurred && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
          {linkingAnalysis.pairs.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-300 min-w-0">
              <span className="font-mono font-bold text-cyan-300">
                {linkingAnalysis.pairs.map((p) => p.displayPair).join(' · ')}
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-400 truncate max-w-[240px] sm:max-w-none">
                {linkingAnalysis.pairs[0].tipZh}
              </span>
            </div>
          ) : (
            <span className="sr-only">口說對比工具</span>
          )}
          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            {linkingAnalysis.pairs.length > 0 && (
              <button
                type="button"
                onClick={handlePlayLinkingCompare}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  linkingPhase !== 'idle'
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black'
                    : 'bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/40'
                }`}
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {linkingPhase === 'split'
                    ? `拆字 ${SPEECH_RATE_CONFIG.LINKING_SPLIT.toFixed(2)}x`
                    : linkingPhase === 'natural'
                    ? `自然 ${SPEECH_RATE_CONFIG.LINKING_NATURAL.toFixed(2)}x`
                    : `拆字 ${SPEECH_RATE_CONFIG.LINKING_SPLIT.toFixed(2)}x → 自然 ${SPEECH_RATE_CONFIG.LINKING_NATURAL.toFixed(2)}x`}
                </span>
              </button>
            )}
            <SelfRecordCompareButton english={english} compact={size === 'compact'} />
          </div>
        </div>
      )}

      {/* 清晰中文翻譯（支援卡片角落就地微調與還原預設） */}
      {(effectiveChinese || isEditingCard) && (
        <div className="relative">
          <div
            className={`rounded-xl px-3 py-2 transition-all border ${
              isZhSpeakingThis
                ? 'bg-emerald-500/15 border-emerald-400/80 text-emerald-100 shadow-sm'
                : 'bg-slate-900/60 border-slate-800/80 text-slate-200'
            }`}
          >
            {isEditingCard ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-amber-300">
                    卡片就地微調（存於本機並同步備份）
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingCard(false)}
                    aria-label="取消編輯"
                    className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={draftZh}
                  onChange={(e) => setDraftZh(e.target.value)}
                  placeholder="自訂中文解釋（留空則用系統預設）"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
                />
                <input
                  type="text"
                  value={draftFabPhrase}
                  onChange={(e) => setDraftFabPhrase(e.target.value)}
                  placeholder="廠區慣用說法／個人記憶備註（選填）"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-cyan-200 placeholder-slate-500 outline-none focus:border-cyan-400"
                />
                <div className="flex items-center justify-end gap-1.5">
                  {cardOverride && (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        resetOverride();
                        setIsEditingCard(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3 shrink-0" />
                      <span>還原預設</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      saveOverride({
                        customZh: draftZh.trim() === chinese.trim() ? '' : draftZh,
                        customFabPhrase: draftFabPhrase,
                      });
                      setIsEditingCard(false);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>儲存微調</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className={`${zhTextClass} ${isZhBlurred ? 'blur-md select-none opacity-55' : ''}`}>
                    {effectiveChinese}
                  </p>
                  {!isZhBlurred && cardOverride?.customFabPhrase && (
                    <p className="text-xs font-bold text-cyan-300">
                      廠區慣用：{cardOverride.customFabPhrase}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isZhSpeakingThis && !isZhBlurred && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-slate-950 text-[11px] font-black">
                      中文解說中
                    </span>
                  )}
                  {!isZhBlurred && (
                    <button
                      type="button"
                      data-testid="card-inline-edit-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        playClickSound();
                        setDraftZh(cardOverride?.customZh || chinese);
                        setDraftFabPhrase(cardOverride?.customFabPhrase || '');
                        setIsEditingCard(true);
                      }}
                      title={cardOverride ? '編輯自訂微調（已覆蓋預設）' : '微調這句中文或廠區慣用說法'}
                      aria-label="微調卡片中文與廠區說法"
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        cardOverride
                          ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-600'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {isZhBlurred && (
            <button
              type="button"
              onClick={handleRevealChinese}
              className="absolute inset-0 flex items-center justify-center rounded-xl bg-slate-950/55 border border-dashed border-cyan-400/60 text-cyan-200 text-xs sm:text-sm font-black gap-1.5 cursor-pointer hover:bg-slate-950/40 transition-colors"
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>點此揭曉中文意思</span>
            </button>
          )}
        </div>
      )}

      {/* KK 音標 ／ 重點詞中文輔助列 */}
      {(kk || phonetic || keyWordZh) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {kk && (
            <span className="font-mono font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-400/30 px-2 py-0.5 rounded-md">
              {kk}
            </span>
          )}
          {phonetic && (
            <span className="text-slate-300 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md">
              {phonetic}
            </span>
          )}
          {keyWordZh && (
            <span className="text-amber-200 bg-amber-500/10 border border-amber-400/30 px-2 py-0.5 rounded-md font-bold">
              {keyWordZh}
            </span>
          )}
        </div>
      )}

      {/* 卡拉 OK 實時播放進度條 */}
      {(isEnSpeakingThis || isZhSpeakingThis) && (
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-100 rounded-full ${
              isEnSpeakingThis ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
            style={{ width: `${Math.max(4, Math.min(100, karaoke.progress))}%` }}
          />
        </div>
      )}
    </div>
  );
};
