import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  AOI_PDF_CHAPTERS,
  AOI_PDF_LECTURE_ITEMS,
  AOI_PROCESS_STATE_STEPS,
  AOI_CHAPTER_QUIZZES,
  AoiChapterId,
  AoiLectureItem,
  AoiProcessStateStep
} from '../data/aoiPdfLectureData';
import { speakEnglish, speakChinese, cancelSpeech } from '../utils/speech';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';
import {
  BookOpen,
  Volume2,
  Play,
  Square,
  Search,
  CheckCircle2,
  XCircle,
  Sparkles,
  Layers,
  Cpu,
  Radio,
  ScanEye,
  ArrowRight,
  GraduationCap,
  Lightbulb,
  MessageSquareText,
  Filter,
  Car
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AoiStudyGuidePanelProps {
  speechSpeed: number;
  onSendToDriveAoi?: (chapterOrItemId?: string) => void;
}

const LEARNED_STORAGE_KEY = 'fse_aoi_pdf_learned_items_v1';

const CHAPTER_ICONS: Record<AoiChapterId, React.ComponentType<{ className?: string }>> = {
  logs: Layers,
  interface: Cpu,
  'secs-plc': Radio,
  'optical-items': ScanEye
};

export const AoiStudyGuidePanel: React.FC<AoiStudyGuidePanelProps> = ({
  speechSpeed,
  onSendToDriveAoi,
}) => {
  const [activeChapter, setActiveChapter] = useState<AoiChapterId>('logs');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeSpeakingId, setActiveSpeakingId] = useState<string | null>(null);
  const [isChapterTourRunning, setIsChapterTourRunning] = useState<boolean>(false);
  const [isPipelineTourRunning, setIsPipelineTourRunning] = useState<boolean>(false);
  const [activePipelineStep, setActivePipelineStep] = useState<number>(1);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [learnedIds, setLearnedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LEARNED_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const lectureSessionRef = useRef<number>(0);
  const lectureTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const stopLecturePlayback = () => {
    lectureSessionRef.current += 1;
    if (lectureTimerRef.current !== null) {
      window.clearTimeout(lectureTimerRef.current);
      lectureTimerRef.current = null;
    }
    cancelSpeech();
    setActiveSpeakingId(null);
    setIsChapterTourRunning(false);
    setIsPipelineTourRunning(false);
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      lectureSessionRef.current += 1;
      if (lectureTimerRef.current !== null) {
        window.clearTimeout(lectureTimerRef.current);
      }
      cancelSpeech();
    };
  }, []);

  useEffect(() => {
    setSelectedGroup('ALL');
    stopLecturePlayback();
  }, [activeChapter]);

  const markItemLearned = (id: string, forceLearned?: boolean) => {
    setLearnedIds((prev) => {
      const exists = prev.includes(id);
      const next =
        forceLearned === true
          ? exists
            ? prev
            : [...prev, id]
          : exists
          ? prev.filter((item) => item !== id)
          : [...prev, id];
      try {
        localStorage.setItem(LEARNED_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const chapterMeta = useMemo(
    () => AOI_PDF_CHAPTERS.find((c) => c.id === activeChapter) || AOI_PDF_CHAPTERS[0],
    [activeChapter]
  );

  const chapterItems = useMemo(
    () => AOI_PDF_LECTURE_ITEMS.filter((item) => item.chapterId === activeChapter),
    [activeChapter]
  );

  const availableGroups = useMemo(() => {
    const groups = new Set<string>();
    chapterItems.forEach((item) => groups.add(item.group));
    return ['ALL', ...Array.from(groups)];
  }, [chapterItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chapterItems.filter((item) => {
      const matchGroup = selectedGroup === 'ALL' || item.group === selectedGroup;
      if (!matchGroup) return false;
      if (!q) return true;
      return (
        item.english.toLowerCase().includes(q) ||
        item.chinese.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.exampleSentence.toLowerCase().includes(q)
      );
    });
  }, [chapterItems, selectedGroup, searchQuery]);

  const chapterQuizzes = useMemo(
    () => AOI_CHAPTER_QUIZZES.filter((q) => q.chapterId === activeChapter),
    [activeChapter]
  );

  const totalLearnableCount = AOI_PDF_LECTURE_ITEMS.length + AOI_PROCESS_STATE_STEPS.length;
  const totalLearnedCount = learnedIds.length;
  const progressPercent = Math.min(100, Math.round((totalLearnedCount / totalLearnableCount) * 100));

  const sleepWithSession = (ms: number, session: number): Promise<boolean> => {
    return new Promise((resolve) => {
      if (lectureSessionRef.current !== session || !isMountedRef.current) {
        resolve(false);
        return;
      }
      lectureTimerRef.current = window.setTimeout(() => {
        lectureTimerRef.current = null;
        resolve(lectureSessionRef.current === session && isMountedRef.current);
      }, ms);
    });
  };

  const speakBilingualItem = async (item: AoiLectureItem, session: number): Promise<boolean> => {
    if (lectureSessionRef.current !== session || !isMountedRef.current) return false;
    setActiveSpeakingId(item.id);
    await speakEnglish(item.spokenEnglish, Math.max(0.75, Math.min(1.05, speechSpeed)));
    if (!(await sleepWithSession(220, session))) return false;
    await speakChinese(item.lectureNarrationZh, 1.0);
    if (lectureSessionRef.current !== session || !isMountedRef.current) return false;
    markItemLearned(item.id, true);
    return true;
  };

  const handlePlaySingleLecture = async (item: AoiLectureItem) => {
    if (activeSpeakingId === item.id && !isChapterTourRunning) {
      stopLecturePlayback();
      return;
    }
    playClickSound();
    stopLecturePlayback();
    const mySession = ++lectureSessionRef.current;
    try {
      await speakBilingualItem(item, mySession);
    } finally {
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        setActiveSpeakingId(null);
      }
    }
  };

  const handleSpeakTermOnly = (item: AoiLectureItem) => {
    playClickSound();
    stopLecturePlayback();
    const mySession = ++lectureSessionRef.current;
    setActiveSpeakingId(item.id);
    speakEnglish(item.spokenEnglish, speechSpeed, () => {
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        setActiveSpeakingId(null);
      }
    });
  };

  const handleSpeakExampleOnly = (item: AoiLectureItem) => {
    playClickSound();
    stopLecturePlayback();
    const mySession = ++lectureSessionRef.current;
    setActiveSpeakingId(item.id);
    speakEnglish(item.exampleSentence, speechSpeed, () => {
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        setActiveSpeakingId(null);
      }
    });
  };

  const handleToggleChapterTour = async () => {
    if (isChapterTourRunning) {
      stopLecturePlayback();
      return;
    }
    playClickSound();
    stopLecturePlayback();
    const mySession = ++lectureSessionRef.current;
    setIsChapterTourRunning(true);
    try {
      await speakChinese(chapterMeta.overviewNarrationZh, 1.0);
      if (!(await sleepWithSession(300, mySession))) return;

      for (const item of filteredItems) {
        const ok = await speakBilingualItem(item, mySession);
        if (!ok) return;
        if (!(await sleepWithSession(360, mySession))) return;
      }
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        playSuccessChime();
      }
    } finally {
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        setIsChapterTourRunning(false);
        setActiveSpeakingId(null);
      }
    }
  };

  const handlePlayPipelineStep = async (stepObj: AoiProcessStateStep) => {
    playClickSound();
    stopLecturePlayback();
    setActivePipelineStep(stepObj.step);
    const mySession = ++lectureSessionRef.current;
    setActiveSpeakingId(stepObj.id);
    try {
      await speakEnglish(stepObj.english, Math.max(0.75, Math.min(1.05, speechSpeed)));
      if (!(await sleepWithSession(220, mySession))) return;
      await speakChinese(stepObj.lectureNarrationZh, 1.0);
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        markItemLearned(stepObj.id, true);
      }
    } finally {
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        setActiveSpeakingId(null);
      }
    }
  };

  const handleTogglePipelineTour = async () => {
    if (isPipelineTourRunning) {
      stopLecturePlayback();
      return;
    }
    playClickSound();
    stopLecturePlayback();
    const mySession = ++lectureSessionRef.current;
    setIsPipelineTourRunning(true);
    try {
      await speakChinese('現在依序帶你走一次機台執行生產時的五個標準製程狀態順序。', 1.0);
      if (!(await sleepWithSession(260, mySession))) return;
      for (const stepObj of AOI_PROCESS_STATE_STEPS) {
        if (lectureSessionRef.current !== mySession || !isMountedRef.current) return;
        setActivePipelineStep(stepObj.step);
        setActiveSpeakingId(stepObj.id);
        await speakEnglish(stepObj.english, Math.max(0.75, Math.min(1.05, speechSpeed)));
        if (!(await sleepWithSession(220, mySession))) return;
        await speakChinese(stepObj.lectureNarrationZh, 1.0);
        if (lectureSessionRef.current !== mySession || !isMountedRef.current) return;
        markItemLearned(stepObj.id, true);
        if (!(await sleepWithSession(320, mySession))) return;
      }
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        playSuccessChime();
      }
    } finally {
      if (lectureSessionRef.current === mySession && isMountedRef.current) {
        setIsPipelineTourRunning(false);
        setActiveSpeakingId(null);
      }
    }
  };

  const activeStepData =
    AOI_PROCESS_STATE_STEPS.find((s) => s.step === activePipelineStep) || AOI_PROCESS_STATE_STEPS[0];

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* 頂部導師講解總覽橫幅 */}
      <div className="bg-slate-900/95 border border-cyan-500/25 rounded-2xl p-4 sm:p-5 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-bold tracking-wide">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>AOI 機台系統總表 · 互動學習與雙語導師講解館</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-50 tracking-tight">
              四大核心章節完整建檔（Log 查修 / 主介面控制 / SECS 五態 / 光學檢測站別）
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              點擊任一英文術語立即聽母語發音，點擊「導師講解」即可聽中英雙語現場實務解說，支援整章連播帶讀與章節隨堂測驗。
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2 min-w-[200px]">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-1">
                <span>資料吸收進度</span>
                <span className="font-mono text-cyan-300 tabular-nums">
                  {totalLearnedCount} / {totalLearnableCount} ({progressPercent}%)
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onSendToDriveAoi && (
                <button
                  id="aoi-btn-send-to-drive"
                  type="button"
                  onClick={() => {
                    playClickSound();
                    stopLecturePlayback();
                    onSendToDriveAoi(activeChapter);
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-md whitespace-nowrap"
                  title="切到駕車隨身聽「📖 AOI 有聲課」並立刻播放本章有聲短講"
                >
                  <Car className="w-3.5 h-3.5 shrink-0" />
                  <span>🚗 帶去車上聽</span>
                </button>
              )}

              <button
                onClick={handleToggleChapterTour}
                className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md ${
                  isChapterTourRunning
                    ? 'bg-rose-500/20 text-rose-200 border border-rose-400/50 hover:bg-rose-500/30'
                    : 'bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 hover:brightness-110'
                }`}
              >
                {isChapterTourRunning ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>停止整章導師講解</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>一鍵整章導師帶讀講解 ({filteredItems.length}項)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* 四大章節切換列 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-4 pt-4 border-t border-slate-800/80">
          {AOI_PDF_CHAPTERS.map((ch) => {
            const Icon = CHAPTER_ICONS[ch.id];
            const isSelected = activeChapter === ch.id;
            const chItems = AOI_PDF_LECTURE_ITEMS.filter((i) => i.chapterId === ch.id);
            const chLearned = chItems.filter((i) => learnedIds.includes(i.id)).length;
            return (
              <button
                key={ch.id}
                onClick={() => {
                  playClickSound();
                  setActiveChapter(ch.id);
                }}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500/15 border-cyan-400/60 shadow-md shadow-cyan-500/10'
                    : 'bg-slate-950/60 border-slate-800/90 hover:border-slate-700 hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className={`text-[11px] font-bold flex items-center gap-1.5 ${isSelected ? 'text-cyan-300' : 'text-slate-400'}`}>
                    <Icon className="w-3.5 h-3.5" />
                    {ch.indexLabel}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {chLearned}/{chItems.length}
                  </span>
                </div>
                <div className={`text-xs sm:text-sm font-black truncate ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                  {ch.shortTitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 當前章節標題 + 分類篩選與即時搜尋 */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-100">{chapterMeta.title}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{chapterMeta.subtitle}</p>
          </div>
          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋中英文術語或用途..."
              className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
          </div>
        </div>

        {availableGroups.length > 2 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <Filter className="w-3.5 h-3.5 text-slate-500 mr-1" />
            {availableGroups.map((grp) => {
              const active = selectedGroup === grp;
              return (
                <button
                  key={grp}
                  onClick={() => {
                    playClickSound();
                    setSelectedGroup(grp);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                      : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {grp === 'ALL' ? `全部 (${chapterItems.length})` : grp}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 第三章專屬：互動式 5 階段製程狀態標準流程圖 (Process State / PLC Status) */}
      {activeChapter === 'secs-plc' && (
        <div className="bg-slate-900/95 border border-amber-500/30 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>製程狀態標準流程（Process State / PLC Status）互動圖解</span>
              </div>
              <h4 className="text-sm sm:text-base font-black text-slate-100 mt-0.5">
                機台執行生產時的 5 個標準狀態順序（點擊任一階段聽雙語講解）
              </h4>
            </div>
            <button
              onClick={handleTogglePipelineTour}
              className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                isPipelineTourRunning
                  ? 'bg-rose-500/20 text-rose-200 border border-rose-400/50'
                  : 'bg-amber-400 text-slate-950 hover:brightness-110'
              }`}
            >
              {isPipelineTourRunning ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>停止五態講解</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>依序步進語音講解</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {AOI_PROCESS_STATE_STEPS.map((st, idx) => {
              const isSelected = activePipelineStep === st.step;
              const isSpeaking = activeSpeakingId === st.id;
              const isDone = learnedIds.includes(st.id);
              return (
                <button
                  key={st.id}
                  onClick={() => handlePlayPipelineStep(st)}
                  className={`relative p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    isSpeaking
                      ? 'bg-amber-500/20 border-amber-400 ring-2 ring-amber-400/40'
                      : isSelected
                      ? 'bg-cyan-500/15 border-cyan-400/60'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                      STEP {st.step}
                    </span>
                    {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-xs sm:text-sm font-black text-white leading-snug">{st.english}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{st.chinese}</div>
                  {idx < AOI_PROCESS_STATE_STEPS.length - 1 && (
                    <ArrowRight className="hidden sm:block w-3.5 h-3.5 text-slate-600 absolute -right-2.5 top-1/2 -translate-y-1/2 z-10" />
                  )}
                </button>
              );
            })}
          </div>

          {/* 當前選中階段的深度講解面板 */}
          <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-black text-amber-300">第 {activeStepData.step} 階段</span>
                <span className="text-base font-black text-white">{activeStepData.english}</span>
                <span className="text-xs text-cyan-300 font-bold">({activeStepData.chinese})</span>
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                KK {activeStepData.kkPhonetic} · 諧音【{activeStepData.taiwanPhonetic}】
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              <strong className="text-amber-300">導師實務講解：</strong>
              {activeStepData.lectureNarrationZh}
            </p>
            <div className="text-[11px] text-emerald-300 flex items-center gap-1.5 pt-0.5">
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              <span>推進條件：{activeStepData.nextCondition}</span>
            </div>
          </div>
        </div>
      )}

      {/* 第四章專屬：OCV vs OCR 易混淆對比講解卡 */}
      {activeChapter === 'optical-items' && (
        <div className="bg-slate-900/95 border border-indigo-500/30 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-cyan-300">OCV Inspection · 字元檢測（驗證品質）</span>
              <button
                onClick={() => {
                  playClickSound();
                  speakEnglish('O C V Inspection. Optical Character Verification.', speechSpeed);
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-cyan-500/20 text-cyan-300 cursor-pointer"
                title="朗讀 OCV"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              <strong>V = Verification（驗證）</strong>：檢查雷射雕刻文字的<strong>印刷品質</strong>是否清晰、有無缺角、模糊或斷筆。
            </p>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-300">OCR Inspection · 字元辨識（讀取內容）</span>
              <button
                onClick={() => {
                  playClickSound();
                  speakEnglish('O C R Inspection. Optical Character Recognition.', speechSpeed);
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-amber-500/20 text-amber-300 cursor-pointer"
                title="朗讀 OCR"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              <strong>R = Recognition（辨識）</strong>：真正<strong>讀取並辨識</strong>產品表面印製的英文字母與數字批號內容是否正確。
            </p>
          </div>
        </div>
      )}

      {/* 條目卡片網格（對照表 + 語音發音 + 導師深度講解） */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeChapter}-${selectedGroup}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-3"
        >
          {filteredItems.map((item) => {
            const isSpeaking = activeSpeakingId === item.id;
            const isLearned = learnedIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                  isSpeaking
                    ? 'bg-cyan-500/10 border-cyan-400 ring-1 ring-cyan-400/50 shadow-lg shadow-cyan-500/10'
                    : isLearned
                    ? 'bg-slate-900/90 border-emerald-500/35'
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="space-y-2.5">
                  {/* 頂部類別與已掌握標記 */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-800 text-cyan-300 border border-slate-700/80">
                      {item.group}
                    </span>
                    <button
                      onClick={() => {
                        playClickSound();
                        markItemLearned(item.id);
                      }}
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer transition-colors ${
                        isLearned
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{isLearned ? '已掌握' : '標記學會'}</span>
                    </button>
                  </div>

                  {/* 英文術語 + 中文對照 + 發音按鈕 */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleSpeakTermOnly(item)}
                        className="text-left group flex items-center gap-2 cursor-pointer"
                        title="點擊朗讀英文術語"
                      >
                        <span className="text-base sm:text-lg font-black text-white group-hover:text-cyan-300 transition-colors">
                          {item.english}
                        </span>
                        <Volume2 className="w-4 h-4 text-cyan-400 shrink-0 opacity-80 group-hover:opacity-100" />
                      </button>
                    </div>
                    <div className="text-sm font-bold text-amber-300 mt-0.5">{item.chinese}</div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      KK {item.kkPhonetic} · 諧音【{item.taiwanPhonetic}】
                    </div>
                  </div>

                  {/* 原表用途說明 */}
                  <div className="text-xs text-slate-300 bg-slate-950/75 border border-slate-800/90 rounded-xl px-3 py-2 leading-relaxed">
                    <span className="text-slate-400 font-bold">用途定義：</span>
                    {item.description}
                  </div>

                  {/* 導師實務口語講解 */}
                  <div className="text-xs text-slate-200 bg-cyan-950/30 border border-cyan-500/20 rounded-xl px-3 py-2.5 leading-relaxed space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-cyan-300">
                      <MessageSquareText className="w-3.5 h-3.5" />
                      <span>導師現場講解</span>
                    </div>
                    <p>{item.lectureNarrationZh}</p>
                    <div className="text-[11px] text-amber-200/90 flex items-start gap-1.5 pt-1 border-t border-cyan-500/15">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{item.fieldTip}</span>
                    </div>
                  </div>
                </div>

                {/* 底部互動例句與導師語音講解操作列 */}
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => handleSpeakExampleOnly(item)}
                    className="text-left text-[11px] text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer flex items-center gap-1.5 min-w-0"
                    title="朗讀現場實用短句"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate font-semibold">{item.exampleSentence}</span>
                    <span className="text-slate-500 shrink-0">({item.exampleTranslation})</span>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onSendToDriveAoi && (
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          stopLecturePlayback();
                          onSendToDriveAoi(item.id);
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/45 flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                        title={`把「${item.english}」所屬短講帶去車上聽`}
                      >
                        <Car className="w-3 h-3 shrink-0" />
                        <span>車上聽</span>
                      </button>
                    )}

                    <button
                      onClick={() => handlePlaySingleLecture(item)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                        isSpeaking
                          ? 'bg-rose-500/20 text-rose-200 border border-rose-400/50'
                          : 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/40 hover:bg-cyan-500/25'
                      }`}
                    >
                      {isSpeaking ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>停止講解</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>雙語語音講解</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </motion.div>
      </AnimatePresence>

      {filteredItems.length === 0 && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
          找不到符合「{searchQuery}」的術語項目，請清除關鍵字或切換章節查看。
        </div>
      )}

      {/* 本章隨堂小測驗（即學即測） */}
      {chapterQuizzes.length > 0 && (
        <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{chapterMeta.indexLabel}即學即測</span>
              </div>
              <h4 className="text-sm sm:text-base font-black text-slate-100 mt-0.5">
                實戰觀念自我檢核（點選答案立即查看導師解析）
              </h4>
            </div>
          </div>

          <div className="space-y-3">
            {chapterQuizzes.map((q, qIdx) => {
              const selectedIdx = quizAnswers[q.id];
              const isAnswered = typeof selectedIdx === 'number';
              const isCorrect = isAnswered && selectedIdx === q.correctIndex;
              return (
                <div key={q.id} className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                  <div className="text-xs sm:text-sm font-bold text-slate-100">
                    Q{qIdx + 1}. {q.question}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = selectedIdx === optIdx;
                      const correctOpt = optIdx === q.correctIndex;
                      let btnStyle = 'bg-slate-900 border-slate-800 text-slate-300 hover:border-cyan-400/50';
                      if (isAnswered) {
                        if (correctOpt) {
                          btnStyle = 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 font-bold';
                        } else if (picked) {
                          btnStyle = 'bg-rose-500/20 border-rose-400/60 text-rose-200';
                        } else {
                          btnStyle = 'bg-slate-900/50 border-slate-800/60 text-slate-500';
                        }
                      }
                      return (
                        <button
                          key={optIdx}
                          onClick={() => {
                            if (optIdx === q.correctIndex) {
                              playSuccessChime();
                            } else {
                              playClickSound();
                            }
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                          }}
                          className={`text-left px-3 py-2 rounded-lg border text-xs transition-all cursor-pointer ${btnStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <div
                      className={`text-xs rounded-lg px-3 py-2 flex items-start gap-2 ${
                        isCorrect
                          ? 'bg-emerald-500/10 text-emerald-200 border border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-200 border border-amber-500/30'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <strong>{isCorrect ? '答對了！' : '再複習一下：'}</strong>
                        {q.explanation}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
