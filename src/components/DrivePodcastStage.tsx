import React, { useMemo } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Ear,
  EyeOff,
  Headphones,
  Radio,
  RefreshCw,
  Star,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  LISTENING_RHYTHMS,
  ListeningRhythmMode,
  PODCAST_CHANNELS,
  PodcastChannelId,
  PodcastQueueItem,
  SentenceLoopMode,
} from '../utils/drivePodcastEngine';
import { useKaraokeSync } from '../utils/speechEngine';

export interface DrivePodcastStageProps {
  activeChannel: PodcastChannelId;
  onSelectChannel: (channel: PodcastChannelId) => void;
  onRefreshBatch: () => void;
  rhythmMode: ListeningRhythmMode;
  onSelectRhythm: (mode: ListeningRhythmMode) => void;
  loopMode: SentenceLoopMode;
  queue: PodcastQueueItem[];
  currentIndex: number;
  currentItem: PodcastQueueItem | undefined;
  remainingMinutes: number;
  isPlaying: boolean;
  stepPrompt: string;
  countdownSeconds: number | null;
  hideChineseForBlindGuess: boolean;
  quizRevealed: boolean;
  rampStageLabel: string | null;
  repeatProgressLabel: string | null;
  isMarkedForReview: boolean;
  onMarkForReview: () => void;
  onMarkMastered7Days: () => void;
  onReplayCurrent: () => void;
  onSwitchToLegacyChannels: () => void;
}

function normalizeForKaraokeMatch(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const DrivePodcastStage: React.FC<DrivePodcastStageProps> = ({
  activeChannel,
  onSelectChannel,
  onRefreshBatch,
  rhythmMode,
  onSelectRhythm,
  queue,
  currentIndex,
  currentItem,
  remainingMinutes,
  isPlaying,
  stepPrompt,
  countdownSeconds,
  hideChineseForBlindGuess,
  quizRevealed,
  rampStageLabel,
  repeatProgressLabel,
  isMarkedForReview,
  onMarkForReview,
  onMarkMastered7Days,
  onReplayCurrent,
  onSwitchToLegacyChannels,
}) => {
  const karaoke = useKaraokeSync();

  const isZhSpeaking = karaoke.isSpeaking && karaoke.lang.toLowerCase().startsWith('zh');

  const isEnKaraokeMatched = useMemo(() => {
    if (!currentItem?.english) return false;
    if (!karaoke.isSpeaking) return false;
    if (!karaoke.lang.toLowerCase().startsWith('en')) return false;
    if (karaoke.currentWordIndex < 0) return false;
    const spokenNorm = normalizeForKaraokeMatch(karaoke.fullText);
    const targetNorm = normalizeForKaraokeMatch(currentItem.english);
    if (!spokenNorm || !targetNorm) return false;
    return (
      spokenNorm === targetNorm ||
      spokenNorm.includes(targetNorm) ||
      targetNorm.includes(spokenNorm)
    );
  }, [karaoke.isSpeaking, karaoke.lang, karaoke.currentWordIndex, karaoke.fullText, currentItem?.english]);

  const renderKaraokeEnglish = (sentence: string) => {
    if (!isEnKaraokeMatched) return sentence;
    const tokens = sentence.split(/(\s+)/);
    let wordIdx = 0;
    return tokens.map((tok, i) => {
      if (!/[A-Za-z0-9]/.test(tok)) {
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      }
      const idx = wordIdx++;
      const isCurrent = idx === karaoke.currentWordIndex;
      const isPast = idx < karaoke.currentWordIndex;
      return (
        <span
          key={i}
          className={
            isCurrent
              ? 'bg-amber-400 text-slate-950 rounded-md px-1 -mx-0.5 shadow-sm shadow-amber-400/30'
              : isPast
              ? 'text-amber-200'
              : 'text-white'
          }
        >
          {tok}
        </span>
      );
    });
  };

  const trackDisplayNumber = queue.length > 0 ? Math.min(currentIndex + 1, queue.length) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden py-1.5">
      {/* Row 1: 3-Way One-Tap Podcast Channel Switcher + 換一批 */}
      <div className="shrink-0 flex items-center justify-between gap-2 flex-wrap">
        <div
          role="tablist"
          aria-label="上車一按就播情境電台頻道"
          className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-900/95 border border-slate-800 max-w-full overflow-x-auto no-scrollbar"
        >
          {PODCAST_CHANNELS.map((ch) => {
            const active = activeChannel === ch.id;
            return (
              <button
                key={ch.id}
                id={`drive-podcast-ch-${ch.id}`}
                data-testid={`drive-podcast-ch-${ch.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                title={ch.shortDesc}
                onClick={() => onSelectChannel(ch.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-sm shadow-amber-500/20'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                {ch.id === 'commute_chill' ? (
                  <Radio className="w-3.5 h-3.5 shrink-0" />
                ) : ch.id === 'pure_stories' ? (
                  <Headphones className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            id="drive-podcast-refresh-batch"
            data-testid="drive-podcast-refresh-batch"
            type="button"
            onClick={onRefreshBatch}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-400/45 text-cyan-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>換一批</span>
          </button>

          <button
            id="drive-podcast-legacy-toggle"
            type="button"
            onClick={onSwitchToLegacyChannels}
            className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="切換檢視單字、AOI 講義或收藏筆記頻道"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">進階頻道</span>
          </button>
        </div>
      </div>

      {/* Row 2: 3-Rhythm Segmented Switcher + Clean Unboxed Progress & Mastery Actions */}
      <div className="shrink-0 flex items-center justify-between gap-2 flex-wrap">
        <div
          role="radiogroup"
          aria-label="聽力節奏引擎"
          className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-slate-900/90 border border-slate-800"
        >
          {LISTENING_RHYTHMS.map((r) => {
            const active = rhythmMode === r.id;
            return (
              <button
                key={r.id}
                id={`drive-rhythm-${r.id}`}
                data-testid={`drive-rhythm-${r.id}`}
                type="button"
                role="radio"
                aria-checked={active}
                title={r.hint}
                onClick={() => onSelectRhythm(r.id)}
                className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {r.id === 'smooth' ? (
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                ) : r.id === 'echo' ? (
                  <Ear className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{r.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 text-xs text-slate-300 tabular-nums flex-wrap">
          <span
            data-testid="drive-podcast-progress"
            className="font-mono font-bold text-slate-200 whitespace-nowrap"
          >
            第 {trackDisplayNumber} / {queue.length} 則 · 約剩 {remainingMinutes} 分鐘
          </span>

          <button
            id="drive-podcast-mastered-7d"
            data-testid="drive-podcast-mastered-7d"
            type="button"
            onClick={onMarkMastered7Days}
            disabled={!currentItem}
            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-xs font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-40"
            title="標記已熟練，未來 7 天內不再重複排播並立刻切下一則"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>已熟練・7天不播</span>
          </button>

          <button
            id="drive-podcast-mark-review"
            type="button"
            onClick={onMarkForReview}
            disabled={!currentItem}
            aria-pressed={isMarkedForReview}
            className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-40 ${
              isMarkedForReview
                ? 'bg-amber-400/20 border-amber-400/70 text-amber-200'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300 hover:text-amber-200'
            }`}
            title="標記待複習，提高弱點權重"
          >
            <Star className={`w-3.5 h-3.5 shrink-0 ${isMarkedForReview ? 'fill-amber-300 text-amber-300' : ''}`} />
            <span>待複習</span>
          </button>
        </div>
      </div>

      {/* Center Focal Card: Single Anchor (Zero Clipping in 100dvh) */}
      <div className="flex-1 min-h-0 rounded-2xl bg-[#070B14] border border-slate-800/90 px-4 py-4 sm:px-6 sm:py-5 flex flex-col justify-between overflow-y-auto">
        {!currentItem ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
            <p className="text-base font-bold text-slate-300">本頻道目前無待播句子</p>
            <button
              type="button"
              onClick={onRefreshBatch}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
            >
              重新整理佇列
            </button>
          </div>
        ) : (
          <>
            {/* Context Metadata Line (Clean Unboxed Typographic Row) */}
            <div className="shrink-0 flex items-center justify-between gap-2 text-xs text-slate-400 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-black text-amber-300 shrink-0">{currentItem.badge}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate text-slate-200 font-semibold">{currentItem.groupTitle}</span>
                {currentItem.sceneLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-cyan-300 font-bold shrink-0">
                      {currentItem.sceneLabel}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 font-mono text-xs tabular-nums">
                {rampStageLabel && (
                  <span className="text-amber-300 font-black">{rampStageLabel}</span>
                )}
                {repeatProgressLabel && (
                  <span className="text-cyan-300 font-black">{repeatProgressLabel}</span>
                )}
              </div>
            </div>

            {/* Primary English + Synced Chinese Display */}
            <div
              role="button"
              tabIndex={0}
              onClick={onReplayCurrent}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onReplayCurrent();
                }
              }}
              aria-label="點擊重播本句英文"
              className="flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-3 py-3 cursor-pointer select-text"
            >
              {/* Chinglish Quiz / Anti-MT Pre-Reveal or Trap Note */}
              {currentItem.kind === 'chinglish_quiz' && !quizRevealed ? (
                <div className="space-y-3 max-w-2xl">
                  <div className="text-xl sm:text-3xl font-black text-amber-300 leading-snug text-balance">
                    {currentItem.quizPromptZh || currentItem.groupTitle}
                  </div>
                  {currentItem.wrongLiteralEn && (
                    <div className="text-sm sm:text-base font-mono text-rose-300/95">
                      常見中式直譯：{currentItem.wrongLiteralEn}
                    </div>
                  )}
                  <div className="text-xs sm:text-sm font-bold text-cyan-300">
                    {countdownSeconds !== null
                      ? `先在腦中想道地說法… 倒數 ${countdownSeconds} 秒`
                      : '準備揭曉母語道地說法…'}
                  </div>
                </div>
              ) : (
                <>
                  <div
                    data-testid="drive-podcast-english"
                    className="font-en text-2xl sm:text-4xl md:text-[2.6rem] font-black text-white leading-tight tracking-[0.01em] max-w-3xl text-balance"
                  >
                    {renderKaraokeEnglish(currentItem.english)}
                  </div>

                  {/* Chinese Subtitle: hidden during Blind Guess countdown until reveal */}
                  {hideChineseForBlindGuess ? (
                    <div
                      data-testid="drive-podcast-blind-mask"
                      className="px-4 py-2 rounded-xl bg-slate-900/90 border border-cyan-400/40 text-cyan-200 text-sm sm:text-base font-bold tabular-nums"
                    >
                      {countdownSeconds !== null
                        ? `盲聽猜意思中… ${countdownSeconds} 秒後揭曉中文`
                        : '先用耳朵猜意思，馬上揭曉中文…'}
                    </div>
                  ) : (
                    <div
                      data-testid="drive-podcast-chinese"
                      className={`text-lg sm:text-2xl font-bold leading-snug max-w-2xl rounded-xl px-3 py-1 text-balance ${
                        isZhSpeaking
                          ? 'bg-emerald-500/20 ring-1 ring-emerald-400/70 text-emerald-100'
                          : 'text-amber-300'
                      }`}
                    >
                      {currentItem.chinese}
                    </div>
                  )}

                  {/* Subtle KK + Taiwan Phonetic + Trap Note */}
                  {!hideChineseForBlindGuess && (currentItem.kk || currentItem.phonetic) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm font-mono text-slate-400">
                      {currentItem.kk && <span className="text-cyan-300/90">{currentItem.kk}</span>}
                      {currentItem.phonetic && <span>{currentItem.phonetic}</span>}
                    </div>
                  )}

                  {!hideChineseForBlindGuess && currentItem.wrongLiteralEn && (
                    <div className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                      <span className="text-rose-300 font-bold">別直翻：{currentItem.wrongLiteralEn}</span>
                      {currentItem.tipZh && (
                        <span className="text-slate-400"> · {currentItem.tipZh}</span>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bottom Live Karaoke Progress & Step Prompt */}
            <div className="shrink-0 pt-2 border-t border-slate-800/80 space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    isZhSpeaking ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{
                    width: karaoke.isSpeaking
                      ? `${Math.max(5, Math.min(100, karaoke.progress))}%`
                      : '0%',
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <span className="text-amber-300 font-bold truncate">
                  {stepPrompt || (isPlaying ? '播放中…' : '按下播放立即開聽')}
                </span>
                {countdownSeconds !== null && (
                  <span className="text-cyan-300 font-black tabular-nums shrink-0">
                    倒數 {countdownSeconds}s
                  </span>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
