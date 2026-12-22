import React, { useState, useRef, useEffect } from 'react';
import { Lesson, ContentDomain } from '../types';
import { LessonCard } from './LessonCard';
import { Bookmark, Search, Copy, CheckCircle2, Sparkles, Play, Pause, ArrowRight, Car, Plus, Volume2, Trash2, HardDrive } from 'lucide-react';
import { speakEnglish, cancelSpeech, globalAudioScheduler, SpeechSequenceStep } from '../utils/speech';
import { playClickSound } from '../utils/audioEffects';
import { SrsCardState, MemoryRating, isLessonDueForReview, isLessonMastered } from '../utils/srsScheduler';
import {
  CustomFieldCard,
  CUSTOM_FIELD_CARDS_EVENT,
  loadCustomFieldCards,
  addCustomFieldCard,
  toggleCustomFieldCardDrive,
  deleteCustomFieldCard,
  shouldShowCustomCardsBackupNudge,
  dismissCustomCardsBackupNudge,
} from '../utils/customFieldCards';

interface BookmarksTabProps {
  bookmarkedLessons: Lesson[];
  speechSpeed: number;
  onToggleBookmark: (lesson: Lesson) => void;
  visitedLessonIds?: string[];
  onMarkVisited?: (id: string) => void;
  onOpenVoiceSettings?: () => void;
  onNavigateDaily?: () => void;
  srsMap?: Record<string, SrsCardState>;
  onRateMemory?: (lessonId: string, rating: MemoryRating) => void;
  onSendToDriveBookmarks?: () => void;
}

export const BookmarksTab: React.FC<BookmarksTabProps> = ({
  bookmarkedLessons,
  speechSpeed,
  onToggleBookmark,
  visitedLessonIds = [],
  onMarkVisited,
  onOpenVoiceSettings,
  onNavigateDaily,
  srsMap,
  onRateMemory,
  onSendToDriveBookmarks
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [srsFilter, setSrsFilter] = useState<'all' | 'due' | 'mastered'>('all');
  const [slowPlayMode, setSlowPlayMode] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [currentPlayIndex, setCurrentPlayIndex] = useState<number | null>(null);
  const [customCards, setCustomCards] = useState<CustomFieldCard[]>(() => loadCustomFieldCards());
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [newWordEn, setNewWordEn] = useState('');
  const [newDomain, setNewDomain] = useState<ContentDomain>('fab');
  const [newMeaningZh, setNewMeaningZh] = useState('');
  const [newExampleEn, setNewExampleEn] = useState('');
  const [newIncludeInDrive, setNewIncludeInDrive] = useState(true);
  const [showBackupNudge, setShowBackupNudge] = useState<boolean>(() =>
    shouldShowCustomCardsBackupNudge(loadCustomFieldCards().length)
  );
  const isPlayingAllRef = useRef<boolean>(false);
  const isStartingPlayAllRef = useRef<boolean>(false);
  const playSessionRef = useRef<number>(0);
  const playTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const syncCustom = () => {
      const next = loadCustomFieldCards();
      setCustomCards(next);
      setShowBackupNudge(shouldShowCustomCardsBackupNudge(next.length));
    };
    window.addEventListener(CUSTOM_FIELD_CARDS_EVENT, syncCustom);
    window.addEventListener('storage', syncCustom);
    return () => {
      window.removeEventListener(CUSTOM_FIELD_CARDS_EVENT, syncCustom);
      window.removeEventListener('storage', syncCustom);
    };
  }, []);

  const handleCreateCustomCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWordEn.trim() || !newMeaningZh.trim()) return;
    playClickSound();
    const { card, cards } = addCustomFieldCard({
      en: newWordEn,
      domain: newDomain,
      zh: newMeaningZh,
      exampleEn: newExampleEn,
      includeInDrive: newIncludeInDrive,
    });
    if (card) {
      setCustomCards(cards);
      setShowBackupNudge(shouldShowCustomCardsBackupNudge(cards.length));
      setNewWordEn('');
      setNewMeaningZh('');
      setNewExampleEn('');
      setShowCustomForm(false);
      speakEnglish(card.exampleEn || card.en, 0.75);
    }
  };

  useEffect(() => {
    const handleSpeechInterrupted = () => {
      if (isStartingPlayAllRef.current) return;
      if (isPlayingAllRef.current) {
        playSessionRef.current += 1;
        isPlayingAllRef.current = false;
        setIsPlayingAll(false);
        setCurrentPlayIndex(null);
      }
    };
    window.addEventListener('fse-speech-interrupted', handleSpeechInterrupted);
    return () => {
      window.removeEventListener('fse-speech-interrupted', handleSpeechInterrupted);
      playSessionRef.current += 1;
      isPlayingAllRef.current = false;
      if (playTimerRef.current !== null) {
        window.clearTimeout(playTimerRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      cancelSpeech();
    };
  }, []);

  const dueCount = srsMap
    ? bookmarkedLessons.filter((l) => isLessonDueForReview(l.id, srsMap)).length
    : bookmarkedLessons.length;
  const masteredCount = srsMap
    ? bookmarkedLessons.filter((l) => isLessonMastered(l.id, srsMap)).length
    : 0;

  const filteredLessons = bookmarkedLessons.filter((l) => {
    if (srsFilter === 'due' && srsMap && !isLessonDueForReview(l.id, srsMap)) {
      return false;
    }
    if (srsFilter === 'mastered' && srsMap && !isLessonMastered(l.id, srsMap)) {
      return false;
    }
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      l.scenario.toLowerCase().includes(term) ||
      l.english_sentence.toLowerCase().includes(term) ||
      l.chinese_translation.toLowerCase().includes(term) ||
      (l.phonetic_taiwan && l.phonetic_taiwan.includes(term))
    );
  });

  const handleCopyAll = () => {
    if (bookmarkedLessons.length === 0) return;
    playClickSound();
    const text = bookmarkedLessons
      .map((l, i) => `【${i + 1}. ${l.scenario}】\n英文：${l.english_sentence}\n中文：${l.chinese_translation}\n諧音：${l.phonetic_taiwan || '無'}\n技巧：${l.memory_trick}\n`)
      .join('\n------------------------\n\n');
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      setCopiedAll(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedAll(false), 2500);
    } catch {}
  };

  const handlePlayAllSequence = () => {
    playClickSound();
    if (isPlayingAllRef.current) {
      playSessionRef.current += 1;
      isPlayingAllRef.current = false;
      if (playTimerRef.current !== null) {
        window.clearTimeout(playTimerRef.current);
        playTimerRef.current = null;
      }
      cancelSpeech();
      setIsPlayingAll(false);
      setCurrentPlayIndex(null);
      return;
    }

    if (filteredLessons.length === 0) return;

    const sessionId = ++playSessionRef.current;
    isPlayingAllRef.current = true;
    setIsPlayingAll(true);

    const effectiveRate = slowPlayMode ? 0.75 : speechSpeed;

    isStartingPlayAllRef.current = true;
    try {
      cancelSpeech();
      const steps: SpeechSequenceStep[] = filteredLessons.map((lesson, idx) => ({
        text: lesson.english_sentence,
        lang: 'en-US',
        rate: effectiveRate,
        delayAfterMs: 600,
        onStepStart: () => {
          if (playSessionRef.current !== sessionId) return;
          setCurrentPlayIndex(idx);
        }
      }));

      globalAudioScheduler.scheduleSequence(steps, {
        interrupt: false,
        isCancelled: () => !isPlayingAllRef.current || playSessionRef.current !== sessionId,
        onSequenceEnd: () => {
          if (playSessionRef.current === sessionId) {
            isPlayingAllRef.current = false;
            setIsPlayingAll(false);
            setCurrentPlayIndex(null);
          }
        }
      });
    } finally {
      isStartingPlayAllRef.current = false;
    }
  };

  return (
    <div className="space-y-3 max-w-6xl mx-auto animate-fade-in w-full min-w-0">
      
      {/* Header Banner */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 backdrop-blur-sm overflow-hidden litho-scanner-overlay litho-laser-line relative shrink-strict">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-xl text-slate-950 font-black shadow-md shadow-amber-500/20">
            <Bookmark className="w-5 h-5 fill-slate-950 text-slate-950" />
          </div>
          <div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black text-slate-100">
                個人晶圓收藏錦囊庫
              </h2>
              <span className="text-cyan-300 text-xs font-mono font-bold tabular-nums">
                · 已收藏 {bookmarkedLessons.length} 句
                {srsMap && bookmarkedLessons.length > 0
                  ? ` · 已記熟 ${masteredCount} 句`
                  : ''}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              無塵室實戰精選金句與 AI 拆解結果，進廠或交接前可隨時快速複習與連續播放！
            </p>
          </div>
        </div>

        {/* Action Controls */}
        {(bookmarkedLessons.length > 0 || Boolean(onSendToDriveBookmarks)) && (
          <div className="flex items-center gap-2 self-stretch sm:self-auto shrink-0 flex-wrap">
            {onSendToDriveBookmarks && (
              <button
                id="bookmarks-btn-send-to-drive"
                type="button"
                onClick={() => {
                  playClickSound();
                  onSendToDriveBookmarks();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap"
                title="切換到駕車隨身聽「⭐ 收藏與筆記」並立即開始溫和強化播放"
              >
                <Car className="w-3.5 h-3.5 shrink-0" />
                <span>帶去車上聽</span>
              </button>
            )}

            {bookmarkedLessons.length > 0 && (
            <>

            <button
              type="button"
              aria-pressed={slowPlayMode}
              onClick={() => {
                playClickSound();
                setSlowPlayMode((prev) => !prev);
              }}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer border whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                slowPlayMode
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-slate-700'
              }`}
              title="切換連續播放語速 (標準 vs 0.75x 慢速)"
            >
              {slowPlayMode ? '連播: 0.75x' : '連播: 標準'}
            </button>

            <button
              type="button"
              aria-pressed={isPlayingAll}
              onClick={handlePlayAllSequence}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm tabular-nums whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isPlayingAll
                  ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-400/50 font-black'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              }`}
              title="依序連續朗讀所有收藏金句"
            >
              {isPlayingAll ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-cyan-400" />}
              <span>{isPlayingAll ? `停止連播 (${(currentPlayIndex ?? 0) + 1}/${filteredLessons.length})` : '連續播放全部'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyAll}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="匯出並複製所有收藏金句到剪貼簿"
            >
              {copiedAll ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
              <span>{copiedAll ? '已複製全部！' : '匯出文字筆記'}</span>
            </button>
            </>
            )}
          </div>
        )}
      </div>

      {/* 我的現場生字（4 欄位極簡建卡，本機 localStorage 永久保存並可一鍵加入駕車清單） */}
      <div
        data-testid="custom-field-cards-section"
        className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-amber-300">
              我的現場生字 ({customCards.length})
            </h3>
            <p className="text-xs text-slate-400">
              記下今天機台、郵件或生活遇到的小生字，勾選即可自動加入駕車播放清單。
            </p>
          </div>
          <button
            type="button"
            data-testid="btn-toggle-custom-card-form"
            onClick={() => {
              playClickSound();
              setShowCustomForm((prev) => !prev);
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{showCustomForm ? '收合表單' : '新增現場生字'}</span>
          </button>
        </div>

        {showBackupNudge && (
          <div
            data-testid="custom-cards-backup-nudge"
            className="rounded-xl bg-cyan-950/50 border border-cyan-400/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-100"
          >
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span>你已經累積 {customCards.length} 張專屬現場字卡！建議到右上角「偏好 → 更多工具」下載一次 JSON 備份。</span>
            </span>
            <button
              type="button"
              onClick={() => {
                dismissCustomCardsBackupNudge();
                setShowBackupNudge(false);
              }}
              className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 text-cyan-200 font-bold cursor-pointer"
            >
              知道了
            </button>
          </div>
        )}

        {showCustomForm && (
          <form
            onSubmit={handleCreateCustomCard}
            data-testid="custom-field-card-form"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-950/90 border border-slate-800"
          >
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-300 block">1. 英文單字／片語 *</span>
              <input
                type="text"
                required
                value={newWordEn}
                onChange={(e) => setNewWordEn(e.target.value)}
                placeholder="例如：Warpage / Pneumatic tube"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-300 block">2. 類別 *</span>
              <select
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value as ContentDomain)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value="fab">廠區現場 (fab)</option>
                <option value="life">日常生活 (life)</option>
                <option value="hobby">個人興趣 (hobby)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-300 block">3. 正確中文意思 *</span>
              <input
                type="text"
                required
                value={newMeaningZh}
                onChange={(e) => setNewMeaningZh(e.target.value)}
                placeholder="例如：板彎變形／空壓氣管"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold text-slate-300 block">4. 3–6 字短例句</span>
              <input
                type="text"
                value={newExampleEn}
                onChange={(e) => setNewExampleEn(e.target.value)}
                placeholder="例如：Check the board warpage."
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </label>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newIncludeInDrive}
                  onChange={(e) => setNewIncludeInDrive(e.target.checked)}
                  className="accent-amber-400 w-4 h-4 rounded"
                />
                <span>自動加入「駕車隨身聽」播放清單</span>
              </label>

              <button
                type="submit"
                data-testid="btn-submit-custom-card"
                className="min-h-[36px] px-4 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                儲存並朗讀
              </button>
            </div>
          </form>
        )}

        {customCards.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {customCards.map((card) => (
              <div
                key={card.id}
                className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-black text-white">{card.en}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300">
                        {card.domain === 'fab' ? '廠區' : card.domain === 'hobby' ? '興趣' : '生活'}
                      </span>
                    </div>
                    <div className="text-xs text-amber-200 font-bold mt-0.5">{card.zh}</div>
                    {card.exampleEn && (
                      <div className="text-xs text-slate-300 font-mono mt-1">{card.exampleEn}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        speakEnglish(card.exampleEn || card.en, 0.75);
                      }}
                      title="0.75x 舒適朗讀"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        speakEnglish(card.exampleEn || card.en, 0.65);
                      }}
                      title="0.65x 超慢朗讀"
                      className="px-1.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-cyan-300 cursor-pointer"
                    >
                      0.65x
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        deleteCustomFieldCard(card.id);
                        setCustomCards(loadCustomFieldCards());
                      }}
                      title="刪除字卡"
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 text-slate-500 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      toggleCustomFieldCardDrive(card.id);
                      setCustomCards(loadCustomFieldCards());
                    }}
                    className={`font-bold cursor-pointer ${
                      card.includeInDrive ? 'text-emerald-300' : 'text-slate-500'
                    }`}
                  >
                    {card.includeInDrive ? '已加入駕車清單' : '未加入駕車清單（點擊加入）'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Search & SRS Filter Controls */}
      {bookmarkedLessons.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="搜尋收藏句型：輸入情境、英文關鍵字、中文意思或諧音..."
              className="w-full pl-10 pr-8 py-2 bg-slate-900/90 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 transition-all font-sans"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="清除搜尋條件"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          {srsMap && (
            <div
              role="tablist"
              aria-label="收藏複習狀態篩選"
              className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-1 rounded-xl text-xs shrink-0 self-start sm:self-auto"
            >
              {[
                { id: 'all' as const, label: `全部 (${bookmarkedLessons.length})` },
                { id: 'due' as const, label: `待複習 (${dueCount})` },
                { id: 'mastered' as const, label: `已記熟 (${masteredCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={srsFilter === tab.id}
                  onClick={() => {
                    playClickSound();
                    setSrsFilter(tab.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg font-mono font-bold tabular-nums whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    srsFilter === tab.id
                      ? 'bg-cyan-400 text-slate-950 font-black'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bookmarked Lessons List */}
      {bookmarkedLessons.length === 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-lg backdrop-blur-sm">
          <div className="w-12 h-12 bg-slate-800 text-amber-400 rounded-2xl mx-auto flex items-center justify-center border border-slate-700 shadow-inner">
            <Bookmark className="w-6 h-6" />
          </div>
          <h3 className="text-sm sm:text-base font-black text-slate-100">
            尚無收藏的無塵室實戰金句
          </h3>
          <p className="text-xs text-slate-400 font-medium max-w-md mx-auto leading-relaxed">
            在「每日特訓」教材右上角點擊「收藏」按鈕，或使用「AI 句子拆解器」將現場遇到的工程英文句子拆解後存入錦囊庫，即可在此集中複習與連續播放！
          </p>
          {onNavigateDaily && (
            <button
              onClick={() => {
                playClickSound();
                onNavigateDaily();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all cursor-pointer shadow-md"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>前往每日特訓挑重點收藏</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : filteredLessons.length === 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 text-center space-y-2">
          <p className="text-xs text-slate-400">找不到與「{searchTerm}」相符的收藏句子</p>
          <button
            onClick={() => setSearchTerm('')}
            className="text-xs text-cyan-400 hover:underline font-bold cursor-pointer"
          >
            清除搜尋條件
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLessons.map((lesson, idx) => (
            <div
              key={lesson.id || idx}
              className={`transition-colors ${
                currentPlayIndex === idx ? 'ring-2 ring-cyan-400/80 rounded-2xl' : ''
              }`}
            >
              <LessonCard
                lesson={lesson}
                speechSpeed={speechSpeed}
                isBookmarked={true}
                onToggleBookmark={onToggleBookmark}
                isVisited={visitedLessonIds.includes(lesson.id)}
                onMarkVisited={onMarkVisited}
                onOpenVoiceSettings={onOpenVoiceSettings}
                disableGlobalShortcuts={true}
                srsState={srsMap?.[lesson.id]}
                onRateMemory={onRateMemory}
              />
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
