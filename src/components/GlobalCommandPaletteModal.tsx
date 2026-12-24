import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  Search,
  X,
  Volume2,
  Sparkles,
  Zap,
  Layers,
  Sliders,
  ShieldAlert,
  Gamepad2,
  Bookmark,
  ArrowRight,
  FileText,
  ShieldCheck,
  Cpu,
  Car,
  Activity,
  Upload,
  Brain,
  MessageSquare,
  BookOpen,
  Trophy,
  Maximize2,
  AlertCircle
} from 'lucide-react';
import { FAB_VOCAB } from '../data/fabVocab';
import { getWordVariations } from '../data/wordVariations';
import { getWordFamily } from '../data/wordFamilies';
import { PRESET_ARTICLES } from '../data/presetArticles';
import { PRESET_LESSONS } from '../data/presetLessons';
import { INTEREST_STORY_DIALOGUES, TOEIC_STARTER_QA_BANK } from '../data/interestDialoguesAndToeic';
import { FIELD_3SEC_LOOKUP_BANK } from '../data/fieldUpgradesData';
import {
  EMERGENCY_FIELD_15_PHRASES,
  EmergencyFieldPhrase,
  SPEECH_RATE_CONFIG,
} from '../data/ssotAppConfig';
import { Article, Lesson, VocabItem } from '../types';
import { speakEnglish } from '../utils/speech';
import { playClickSound, playLaserScanSound } from '../utils/audioEffects';

interface GlobalCommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  speechSpeed: number;
  onNavigateTab: (tab: 'daily' | 'shadowing' | 'drive' | 'vendors' | 'knowledge', subTab?: string) => void;
  onOpenOfflineModal: () => void;
  onOpenEmergencyModal: () => void;
  onOpenScenarioModal: () => void;
  onOpenMatchGameModal: () => void;
  onOpenVoiceSettings: () => void;
  onOpenSystemHealth?: () => void;
  onOpenDecomposerModal?: (initialSentence?: string) => void;
  onOpenErrorCodeModal?: () => void;
  onOpenMediaImportModal?: () => void;
  onPracticeDueLessons?: () => void;
  onSelectLesson?: (lessonId: string) => void;
  importedVocab?: VocabItem[];
  importedLessons?: Lesson[];
  aiDailyLessons?: Lesson[];
  bookmarkedLessons?: Lesson[];
  autoVocab?: VocabItem[];
  autoLessons?: Lesson[];
  autoArticles?: Article[];
}

const safeStr = (val: unknown): string => String(val ?? '');
const safeLower = (val: unknown): string => String(val ?? '').toLowerCase();

export const GlobalCommandPaletteModal: React.FC<GlobalCommandPaletteModalProps> = ({
  isOpen,
  onClose,
  speechSpeed,
  onNavigateTab,
  onOpenOfflineModal,
  onOpenEmergencyModal,
  onOpenScenarioModal,
  onOpenMatchGameModal,
  onOpenVoiceSettings,
  onOpenSystemHealth,
  onOpenDecomposerModal,
  onOpenErrorCodeModal,
  onOpenMediaImportModal,
  onPracticeDueLessons,
  onSelectLesson,
  importedVocab = [],
  importedLessons = [],
  aiDailyLessons = [],
  bookmarkedLessons = [],
  autoVocab = [],
  autoLessons = [],
  autoArticles = []
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFlatIndex, setActiveFlatIndex] = useState<number>(0);
  const [activePaletteView, setActivePaletteView] = useState<'all' | 'emergency15'>('all');
  const [emergencyCategoryFilter, setEmergencyCategoryFilter] = useState<'all' | 'fab' | 'daily'>('all');
  const [fullscreenPhrase, setFullscreenPhrase] = useState<EmergencyFieldPhrase | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const backdropPointerDownRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      backdropPointerDownRef.current = false;
      setFullscreenPhrase(null);
      return;
    }
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 50);
    setSearchQuery('');
    setActiveFlatIndex(0);
    setActivePaletteView('all');
    setEmergencyCategoryFilter('all');
    setFullscreenPhrase(null);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen]);

  const query = safeLower(searchQuery).trim();

  // 0. 現場急救 15 句（SSOT，支援關鍵字篩選與廠區/日常分類）
  const matchedEmergency15 = useMemo(() => {
    const base =
      emergencyCategoryFilter === 'all'
        ? EMERGENCY_FIELD_15_PHRASES
        : EMERGENCY_FIELD_15_PHRASES.filter((p) => p.category === emergencyCategoryFilter);
    if (!query) return base;
    return base.filter(
      (p) =>
        safeLower(p.zhTitle).includes(query) ||
        safeLower(p.en).includes(query) ||
        safeLower(p.categoryLabel).includes(query) ||
        p.keywords.some((kw) => safeLower(kw).includes(query) || query.includes(safeLower(kw)))
    );
  }, [emergencyCategoryFilter, query]);

  // Merge and deduplicate vocab across preset, imported, and 3-day bundle
  const mergedVocab = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<VocabItem & { _sourceTag: string }> = [];
    const pushItem = (v: VocabItem | null | undefined, tag: string) => {
      if (!v || typeof v !== 'object') return;
      const key = safeLower(v.word).trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push({ ...v, _sourceTag: tag });
    };
    (Array.isArray(importedVocab) ? importedVocab : []).forEach((v) =>
      pushItem(v, safeStr(v?.id).startsWith('aoi-') ? 'AOI單音' : '導入')
    );
    (Array.isArray(autoVocab) ? autoVocab : []).forEach((v) => pushItem(v, '3天更新'));
    FAB_VOCAB.forEach((v) => pushItem(v, '核心'));
    return list;
  }, [importedVocab, autoVocab]);

  // Merge and deduplicate lessons across AI daily, imported, 3-day bundle, bookmarks, and preset
  const mergedLessons = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<Lesson & { _sourceTag: string }> = [];
    const pushLesson = (l: Lesson | null | undefined, tag: string) => {
      if (!l || typeof l !== 'object') return;
      const key = safeLower(l.english_sentence).trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push({ ...l, _sourceTag: tag });
    };
    (Array.isArray(aiDailyLessons) ? aiDailyLessons : []).forEach((l) =>
      pushLesson(l, safeStr(l?.dailyTag) || '今日新句')
    );
    (Array.isArray(importedLessons) ? importedLessons : []).forEach((l) => pushLesson(l, '導入'));
    (Array.isArray(autoLessons) ? autoLessons : []).forEach((l) => pushLesson(l, '3天更新'));
    (Array.isArray(bookmarkedLessons) ? bookmarkedLessons : []).forEach((l) => pushLesson(l, '收藏'));
    PRESET_LESSONS.forEach((l) => pushLesson(l, '預設'));
    return list;
  }, [aiDailyLessons, importedLessons, autoLessons, bookmarkedLessons]);

  const mergedArticles = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<Article & { _sourceTag: string }> = [];
    (Array.isArray(autoArticles) ? autoArticles : []).forEach((a) => {
      if (!a || typeof a !== 'object') return;
      const id = safeStr(a.id);
      if (id && !seen.has(id)) {
        seen.add(id);
        list.push({ ...a, _sourceTag: '3天更新' });
      }
    });
    PRESET_ARTICLES.forEach((a) => {
      if (!a || typeof a !== 'object') return;
      const id = safeStr(a.id);
      if (id && !seen.has(id)) {
        seen.add(id);
        list.push({ ...a, _sourceTag: 'SOP' });
      }
    });
    return list;
  }, [autoArticles]);

  // 1. Actions
  const quickActions = [
    onPracticeDueLessons && {
      id: 'act-due-srs',
      type: 'action',
      title: '今日 SM-2 待複習句型特訓 (記憶曲線複習)',
      subtitle: '篩選尚未熟記與到期的核心句型，強化長期記憶留存',
      icon: Brain,
      badge: '記憶曲線',
      action: () => {
        onClose();
        onPracticeDueLessons();
      }
    },
    {
      id: 'act-ai-tutor',
      type: 'action',
      title: 'FSE AI 專屬英文口語教練 (即時串流對話)',
      subtitle: '模擬機台異常回報、值班交接與英文短句即時拆解點撥',
      icon: MessageSquare,
      badge: 'AI 教練',
      action: () => {
        onClose();
        onNavigateTab('knowledge', 'tutor');
      }
    },
    onOpenMediaImportModal && {
      id: 'act-media-import',
      type: 'action',
      title: '單音與教材導入系統 (照片 / 文字轉單音 & KK音標)',
      subtitle: '支援貼上截圖、機台畫面或筆記，自動資安去識別化並拆解單音',
      icon: Upload,
      badge: '導入工具',
      action: () => {
        onClose();
        onOpenMediaImportModal();
      }
    },
    {
      id: 'act-decomposer',
      type: 'action',
      title: 'AI 萬能句子國小拆解器 (貼上工程英文秒拆 S+V+O+注音)',
      subtitle: '遇到看不懂的機台手冊或技術文件，貼上立即拆解成國小積木與諧音',
      icon: Sparkles,
      badge: 'AI 拆句神器',
      action: () => {
        onClose();
        onOpenDecomposerModal?.();
      }
    },
    {
      id: 'act-error-code',
      type: 'action',
      title: 'AI 機台 Error Code 交接金句產生器',
      subtitle: '輸入機台 Alarm 或異常現象，自動生成 3 句極簡 Shift Handover 交接英文',
      icon: Cpu,
      badge: 'AI 故障交接',
      action: () => {
        onClose();
        onOpenErrorCodeModal?.();
      }
    },
    {
      id: 'act-drive',
      type: 'action',
      title: '無塵室通勤隨身聽 (純淨聽力與回音跟讀電台)',
      subtitle: '支援三遍連播、睡眠定時、回音倒數與車機 MediaSession 控制',
      icon: Car,
      badge: '通勤必備',
      action: () => {
        onClose();
        onNavigateTab('drive');
      }
    },
    {
      id: 'act-diagnostics',
      type: 'action',
      title: 'AI 弱點雷達診斷與成就技能樹中心',
      subtitle: '分析 SVO 積木與口說停頓熱點，一鍵生成 3 句針對性補強特訓與匯出報告',
      icon: Activity,
      badge: 'AI 診斷補強',
      action: () => {
        onClose();
        onNavigateTab('knowledge', 'diagnostics');
      }
    },
    {
      id: 'act-bookmarks',
      type: 'action',
      title: '個人晶圓收藏錦囊庫 (集中複習與連續播放)',
      subtitle: '檢視所有收藏的重點句型，支援一鍵連續朗讀與匯出筆記',
      icon: Bookmark,
      badge: '收藏錦囊',
      action: () => {
        onClose();
        onNavigateTab('knowledge', 'bookmarks');
      }
    },
    {
      id: 'act-shadowing',
      type: 'action',
      title: 'AI 口語跟讀與發音評測中心 (麥克風即時打分)',
      subtitle: '即時評測 EUV、FOUP、真空外洩、機台交接流利度與準確分',
      icon: Sparkles,
      badge: '語音評測',
      action: () => {
        onClose();
        onNavigateTab('shadowing');
      }
    },
    {
      id: 'act-vendors',
      type: 'action',
      title: '五大製程設備專區（曝光／蝕刻／薄膜／量測／光學檢測）',
      subtitle: '曝光、蝕刻、薄膜、量測與 AOI 光學檢測標準作業流程與技術支援模擬',
      icon: Zap,
      badge: '通用設備',
      action: () => {
        onClose();
        onNavigateTab('vendors');
      }
    },
    {
      id: 'act-health',
      type: 'action',
      title: '晶圓系統強化監控中心 (AI / 語音 / 資料自癒)',
      subtitle: '即時檢測全系統健康度、AI 連線、語音發音與儲存自癒',
      icon: ShieldCheck,
      badge: '系統強化',
      action: () => {
        onClose();
        onOpenSystemHealth?.();
      }
    },
    {
      id: 'act-scenario',
      type: 'action',
      title: '無塵室實戰對話情境模擬闖關',
      subtitle: '設備交接、良率會議與大夜班應對',
      icon: Zap,
      badge: '互動模擬',
      action: () => {
        onClose();
        onOpenScenarioModal();
      }
    },
    {
      id: 'act-sos',
      type: 'action',
      title: '無塵室緊急事故應變與廣播手冊 (SOS)',
      subtitle: '氣體洩漏、HF 化學噴濺、破片處理 SOP',
      icon: ShieldAlert,
      badge: '工安求救',
      action: () => {
        onClose();
        onOpenEmergencyModal();
      }
    },
    {
      id: 'act-offline',
      type: 'action',
      title: '無塵室離線快取字卡與連續朗讀',
      subtitle: '斷網即用 150+ 專業晶圓廠單字清單',
      icon: Layers,
      badge: '無塵室離線',
      action: () => {
        onClose();
        onOpenOfflineModal();
      }
    },
    {
      id: 'act-game',
      type: 'action',
      title: '晶圓術語連連看配對遊戲',
      subtitle: '限時考驗中英術語直覺反應速度',
      icon: Gamepad2,
      badge: '趣味測驗',
      action: () => {
        onClose();
        onOpenMatchGameModal();
      }
    },
    {
      id: 'act-voice',
      type: 'action',
      title: '語音調音與發音診斷中心',
      subtitle: '調整 Speech Synthesis 語速與聲線',
      icon: Sliders,
      badge: '語音設定',
      action: () => {
        onClose();
        onOpenVoiceSettings();
      }
    }
  ]
    .filter(Boolean)
    .filter(
      (act: any) =>
        !query ||
        safeLower(act?.title).includes(query) ||
        safeLower(act?.subtitle).includes(query) ||
        safeLower(act?.badge).includes(query)
    ) as Array<{
      id: string;
      type: string;
      title: string;
      subtitle: string;
      icon: React.FC<any>;
      badge: string;
      action: () => void;
    }>;

  // 2. Vocabularies (null-safe matching across word, translation, word variations & word families)
  const matchedVocab = mergedVocab.filter((v) => {
    if (!query) return true;
    const baseMatch =
      safeLower(v?.word).includes(query) ||
      safeLower(v?.translation).includes(query) ||
      safeLower(v?.category).includes(query) ||
      safeLower(v?.kkPhonetic).includes(query) ||
      safeLower(v?.taiwanPhonetic).includes(query) ||
      safeLower(v?.memoryTrick).includes(query) ||
      safeLower(v?.exampleSentence).includes(query) ||
      safeLower(v?._sourceTag).includes(query);
    if (baseMatch) return true;
    const fam = getWordFamily(v?.word);
    if (
      fam &&
      (safeLower(fam.rootWord).includes(query) ||
        safeLower(fam.rootMeaningZh).includes(query) ||
        fam.members.some(
          (m) =>
            safeLower(m?.word).includes(query) ||
            safeLower(m?.meaningZh).includes(query)
        ))
    ) {
      return true;
    }
    const vars = getWordVariations(v?.word);
    if (
      vars &&
      (safeLower(vars.summaryZh).includes(query) ||
        vars.variations.some(
          (vr) =>
            safeLower(vr?.en).includes(query) ||
            safeLower(vr?.zh).includes(query) ||
            safeLower(vr?.meaningZh).includes(query)
        ))
    ) {
      return true;
    }
    return false;
  }).slice(0, query ? 10 : 6);

  // 3. Articles
  const matchedArticles = mergedArticles.filter(
    (a) =>
      !query ||
      safeLower(a?.title).includes(query) ||
      safeLower(a?.category).includes(query) ||
      safeLower(a?.summary).includes(query) ||
      safeLower(a?.readTime).includes(query) ||
      safeLower(a?._sourceTag).includes(query)
  ).slice(0, 4);

  // 4. Lessons (covers built-in, AI daily, imported, 3-day, bookmarks, and 3-stage patterns)
  const matchedLessons = mergedLessons.filter(
    (l) =>
      !query ||
      safeLower(l?.english_sentence).includes(query) ||
      safeLower(l?.chinese_translation).includes(query) ||
      safeLower(l?.scenario).includes(query) ||
      safeLower(l?.phonetic_taiwan).includes(query) ||
      safeLower(l?.memory_trick).includes(query) ||
      safeLower(l?.micro_story).includes(query) ||
      safeLower(l?.category).includes(query) ||
      safeLower(l?.dailyTag).includes(query) ||
      safeLower(l?.weekdayTheme).includes(query) ||
      safeLower(l?._sourceTag).includes(query) ||
      (Array.isArray(l?.sentencePatterns) &&
        l.sentencePatterns.some(
          (sp) =>
            safeLower(sp?.english).includes(query) ||
            safeLower(sp?.chinese).includes(query)
        ))
  ).slice(0, query ? 8 : 5);

  // 5. 12 篇生活興趣與職場雙人對話故事 (null-safe matching)
  const matchedStories = INTEREST_STORY_DIALOGUES.filter((st) => {
    if (!query) return false;
    return (
      safeLower(st?.title).includes(query) ||
      safeLower(st?.themeLabel).includes(query) ||
      safeLower(st?.summaryZh).includes(query) ||
      safeLower(st?.storyOpeningZh).includes(query) ||
      safeLower(st?.funFactZh).includes(query) ||
      (Array.isArray(st?.scenes) &&
        st.scenes.some(
          (sc) =>
            safeLower(sc?.english).includes(query) ||
            safeLower(sc?.chinese).includes(query) ||
            safeLower(sc?.keywordZh).includes(query) ||
            safeLower(sc?.polysemyTip).includes(query)
        ))
    );
  }).slice(0, 5);

  // 6. 30 組零基礎多益 Part 1/2 超短問答 (null-safe matching)
  const matchedToeicQa = TOEIC_STARTER_QA_BANK.filter((qa) => {
    if (!query) return false;
    return (
      safeLower(qa?.category).includes(query) ||
      safeLower(qa?.sceneTag).includes(query) ||
      safeLower(qa?.questionEn).includes(query) ||
      safeLower(qa?.questionZh).includes(query) ||
      safeLower(qa?.answerEn).includes(query) ||
      safeLower(qa?.answerZh).includes(query) ||
      safeLower(qa?.tipZh).includes(query)
    );
  }).slice(0, 6);

  // 7. 現場 3 秒開口速查（輸入中文關鍵字：左下、板彎、簡報結束、已確認、氣管、駐外、實驗設計...）
  const matchedFieldLookup = useMemo(() => {
    if (!query) return FIELD_3SEC_LOOKUP_BANK.slice(0, 4);
    return FIELD_3SEC_LOOKUP_BANK.filter(
      (item) =>
        item.keywords.some((kw) => safeLower(kw).includes(query) || query.includes(safeLower(kw))) ||
        safeLower(item.zhTitle).includes(query) ||
        safeLower(item.naturalSpokenEn).includes(query) ||
        safeLower(item.fabTermEn).includes(query)
    ).slice(0, 6);
  }, [query]);

  const flatHandlers: Array<() => void> = [
    ...quickActions.map((act) => () => {
      playLaserScanSound();
      act.action();
    }),
    ...matchedVocab.map((vocab) => () => {
      playClickSound();
      speakEnglish(vocab.word, speechSpeed);
    }),
    ...matchedArticles.map(() => () => {
      playLaserScanSound();
      onClose();
      onNavigateTab('knowledge', 'articles');
    }),
    ...matchedLessons.map((lesson) => () => {
      playClickSound();
      if (onSelectLesson) {
        onSelectLesson(lesson.id);
      }
      speakEnglish(lesson.english_sentence, speechSpeed);
      onClose();
    }),
    ...matchedStories.map((st) => () => {
      playClickSound();
      if (st.scenes?.[0]?.english) {
        speakEnglish(st.scenes[0].english, speechSpeed);
      }
      onClose();
      onNavigateTab('drive');
    }),
    ...matchedToeicQa.map((qa) => () => {
      playClickSound();
      speakEnglish(`${qa.questionEn} ${qa.answerEn}`, speechSpeed);
    }),
  ];

  // Global keydown listeners for Palette (Cmd+K, ArrowUp/Down, Enter)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (fullscreenPhrase) {
          setFullscreenPhrase(null);
        } else {
          onClose();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setFullscreenPhrase(null);
        onClose();
        return;
      }
      if (fullscreenPhrase) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (flatHandlers.length > 0) {
          setActiveFlatIndex((prev) => (prev + 1) % flatHandlers.length);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (flatHandlers.length > 0) {
          setActiveFlatIndex((prev) => (prev - 1 + flatHandlers.length) % flatHandlers.length);
        }
      } else if (e.key === 'Enter') {
        const handler = flatHandlers[activeFlatIndex];
        if (handler) {
          e.preventDefault();
          handler();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, activeFlatIndex, flatHandlers, fullscreenPhrase]);

  if (!isOpen || typeof document === 'undefined') return null;

  const totalResultsCount = flatHandlers.length;
  const vocabStartOffset = quickActions.length;
  const articleStartOffset = vocabStartOffset + matchedVocab.length;
  const lessonStartOffset = articleStartOffset + matchedArticles.length;
  const storyStartOffset = lessonStartOffset + matchedLessons.length;
  const toeicStartOffset = storyStartOffset + matchedStories.length;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="全域指令與術語快搜"
      className="fixed inset-0 z-[9995] pointer-events-auto flex items-start justify-center pt-10 sm:pt-16 p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && backdropPointerDownRef.current) {
          backdropPointerDownRef.current = false;
          onClose();
        } else {
          backdropPointerDownRef.current = false;
        }
      }}
    >
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[84vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Search Input Bar */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="p-3.5 sm:p-4 bg-slate-950 border-b border-slate-800 flex items-center gap-3 shrink-0"
        >
          <Search className="w-5 h-5 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setActiveFlatIndex(0);
            }}
            placeholder="搜尋單字、例句或單元..."
            className="flex-1 bg-transparent text-sm sm:text-base text-slate-100 placeholder-slate-500 outline-none font-medium"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFlatIndex(0);
              }}
              aria-label="清除搜尋關鍵字"
              className="p-1 rounded-lg text-slate-500 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            aria-label="關閉指令搜尋面板"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="px-2.5 py-1 rounded-lg text-[11px] font-mono text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            ESC 關閉
          </button>
        </div>

        {/* 模式切換列：全部搜尋 vs 現場急救 15 句 */}
        <div className="px-3.5 sm:px-4 py-2 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setActivePaletteView('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                activePaletteView === 'all'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              全部快搜
            </button>
            <button
              type="button"
              data-testid="palette-emergency-15-tab"
              onClick={() => {
                playClickSound();
                setActivePaletteView('emergency15');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                activePaletteView === 'emergency15'
                  ? 'bg-rose-500 text-white'
                  : 'text-rose-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>現場急救 15 句</span>
            </button>
          </div>

          {activePaletteView === 'emergency15' && (
            <div className="inline-flex items-center gap-1">
              {(
                [
                  { id: 'all', label: '全部 15' },
                  { id: 'fab', label: '廠區 10' },
                  { id: 'daily', label: '日常 5' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setEmergencyCategoryFilter(cat.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors cursor-pointer ${
                    emergencyCategoryFilter === cat.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Results List */}
        <div role="listbox" aria-label="搜尋結果" className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {activePaletteView === 'emergency15' ? (
            <div data-testid="emergency-15-full-list" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-black text-rose-300">
                  現場急救 15 句（支援一鍵代唸＋全螢幕放大英文卡給外國人看）
                </span>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {matchedEmergency15.length} / {EMERGENCY_FIELD_15_PHRASES.length} 句
                </span>
              </div>
              {matchedEmergency15.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  查無符合「{searchQuery}」的急救句，清空關鍵字即可顯示全部 15 句。
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {matchedEmergency15.map((phrase, idx) => (
                    <div
                      key={phrase.id}
                      className="p-3.5 rounded-2xl bg-slate-950/95 border border-rose-500/30 hover:border-amber-400/60 flex flex-col justify-between gap-3 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black text-rose-300">
                            #{String(idx + 1).padStart(2, '0')} · {phrase.categoryLabel}
                          </span>
                        </div>
                        <div className="text-xs font-black text-amber-200">{phrase.zhTitle}</div>
                        <div className="font-en text-sm sm:text-base font-black text-white leading-snug">
                          {phrase.en}
                        </div>
                        <div className="text-[11px] font-mono text-cyan-300/90">{phrase.kk}</div>
                        <div className="text-[11px] text-slate-400">{phrase.phonetic}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            speakEnglish(phrase.en, speechSpeed);
                          }}
                          className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4 shrink-0" />
                          <span>一鍵代唸</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setFullscreenPhrase(phrase);
                          }}
                          className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-cyan-400 hover:text-slate-950 text-cyan-200 border border-cyan-500/40 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Maximize2 className="w-4 h-4 shrink-0" />
                          <span>全螢幕給看</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : totalResultsCount === 0 && matchedFieldLookup.length === 0 && matchedEmergency15.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs space-y-2">
              <Search className="w-8 h-8 mx-auto text-slate-600 opacity-50" />
              <p>查無符合 "{searchQuery}" 的晶圓廠術語或工具</p>
              <p className="text-[11px] text-slate-500">
                試試輸入「稍等」、「停機」、「慢一點」、「左下」、「板彎」或切換上方「現場急救 15 句」
              </p>
              {onOpenDecomposerModal && (
                <button
                  type="button"
                  onClick={() => {
                    const phrase = searchQuery.trim();
                    onClose();
                    onOpenDecomposerModal(phrase || undefined);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>用 AI 拆解「{searchQuery}」</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* 現場急救 15 句精選入口（一鍵代唸＋全螢幕放大英文卡） */}
              {matchedEmergency15.length > 0 && (
                <div data-testid="emergency-15-quick-preview" className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-2">
                    <span className="text-[11px] font-mono font-bold text-rose-300 uppercase tracking-wider">
                      現場急救 15 句（一鍵代唸 · 全螢幕放大給外國人看）
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setActivePaletteView('emergency15');
                      }}
                      className="text-[11px] font-black text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                    >
                      查看全部 15 句
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matchedEmergency15.slice(0, query ? 6 : 4).map((phrase) => (
                      <div
                        key={phrase.id}
                        className="p-3 rounded-2xl bg-slate-950/95 border border-rose-500/35 flex flex-col justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-rose-300">{phrase.zhTitle}</div>
                          <div className="font-en text-sm font-black text-white mt-0.5 leading-snug">
                            {phrase.en}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              speakEnglish(phrase.en, speechSpeed);
                            }}
                            className="flex-1 min-h-[40px] px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5 shrink-0" />
                            <span>一鍵代唸</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              setFullscreenPhrase(phrase);
                            }}
                            className="flex-1 min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-cyan-400 hover:text-slate-950 text-cyan-200 text-[11px] font-black inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                          >
                            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                            <span>全螢幕給看</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 現場 3 秒開口速查（中搜秒出：最自然 1 句口語 + 廠區精準詞 + 一鍵播音） */}
              {matchedFieldLookup.length > 0 && (
                <div data-testid="field-3sec-lookup-section" className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-2">
                    <span className="text-[11px] font-mono font-bold text-amber-300 uppercase tracking-wider">
                      現場 3 秒開口速查（輸入：左下／板彎／簡報結束／已確認／氣管）
                    </span>
                    {!query && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {['左下', '板彎', '簡報結束', '已確認', '氣管'].map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => setSearchQuery(kw)}
                            className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-cyan-200 cursor-pointer"
                          >
                            {kw}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matchedFieldLookup.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-2xl bg-slate-950/95 border border-amber-400/35 flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-xs font-black text-amber-300">{item.zhTitle}</span>
                            <div className="text-sm font-black text-white mt-0.5 leading-snug">
                              {item.naturalSpokenEn}
                            </div>
                            <div className="text-[11px] text-cyan-300 font-mono mt-0.5">
                              廠區精準詞：{item.fabTermEn}（{item.fabTermZh}）
                            </div>
                            {item.avoidNoteZh && (
                              <div className="text-[10px] text-rose-300/90 mt-0.5">
                                {item.avoidNoteZh}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                playClickSound();
                                speakEnglish(item.naturalSpokenEn, speechSpeed);
                              }}
                              aria-label={`播放 ${item.zhTitle}`}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5 shrink-0" />
                              <span>播音</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playClickSound();
                                speakEnglish(item.naturalSpokenEn, speechSpeed);
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 text-[10px] font-mono font-bold cursor-pointer tabular-nums"
                              title={`全域語速 ${speechSpeed.toFixed(2)}x 朗讀`}
                            >
                              {speechSpeed.toFixed(2)}x
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Actions */}
              {quickActions.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono font-bold text-slate-400 px-2 uppercase tracking-wider">
                    常用快捷功能與 AI 工具
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {quickActions.map((act, idx) => {
                      const Icon = act.icon;
                      const isHighlighted = activeFlatIndex === idx;
                      return (
                        <div
                          key={act.id}
                          role="option"
                          aria-selected={isHighlighted}
                          tabIndex={0}
                          onMouseEnter={() => setActiveFlatIndex(idx)}
                          onClick={() => {
                            playLaserScanSound();
                            act.action();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              playLaserScanSound();
                              act.action();
                            }
                          }}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                            isHighlighted
                              ? 'bg-slate-800/95 border-cyan-400 ring-1 ring-cyan-400/50'
                              : 'bg-slate-950/80 hover:bg-slate-800/90 border-slate-800/90 hover:border-cyan-400/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center shrink-0 transition-colors">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-100 break-words group-hover:text-cyan-300">
                                {act.title}
                              </p>
                              <p className="text-[11px] text-slate-400 break-words">
                                {act.subtitle}
                              </p>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-900 text-slate-300 border border-slate-700 shrink-0">
                            {act.badge}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Vocabularies */}
              {matchedVocab.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono font-bold text-amber-400 px-2 uppercase tracking-wider flex items-center justify-between tabular-nums">
                    <span>晶圓廠與導入單音字庫 ({matchedVocab.length})</span>
                    <span className="text-[10px] text-slate-500">點擊立即朗讀發音</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matchedVocab.map((vocab, idx) => {
                      const flatIdx = vocabStartOffset + idx;
                      const isHighlighted = activeFlatIndex === flatIdx;
                      return (
                        <div
                          key={vocab.id}
                          role="option"
                          aria-selected={isHighlighted}
                          tabIndex={0}
                          onMouseEnter={() => setActiveFlatIndex(flatIdx)}
                          onClick={() => {
                            playClickSound();
                            speakEnglish(vocab.word, speechSpeed);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              playClickSound();
                              speakEnglish(vocab.word, speechSpeed);
                            }
                          }}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            isHighlighted
                              ? 'bg-slate-800/95 border-amber-400 ring-1 ring-amber-400/50'
                              : 'bg-slate-950/80 hover:bg-slate-800/90 border-slate-800/90 hover:border-amber-400/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-black text-xs text-amber-300 break-words group-hover:text-amber-200">
                                {vocab.word}
                              </span>
                              {vocab.kkPhonetic && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-200 border border-cyan-500/30 font-mono">
                                  {vocab.kkPhonetic}
                                </span>
                              )}
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 font-mono">
                                {vocab._sourceTag}
                              </span>
                            </div>
                            <p className="text-xs text-slate-200 break-words mt-0.5 font-semibold">
                              {vocab.translation}
                            </p>
                            {vocab.memoryTrick && (
                              <p className="text-[10px] text-cyan-300/90 break-words font-mono mt-0.5">
                                {vocab.memoryTrick}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`以 0.65x 慢速播放 ${vocab.word}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                speakEnglish(vocab.word, SPEECH_RATE_CONFIG.ULTRA_SLOW);
                              }}
                              className="px-1.5 py-1 rounded-lg bg-slate-900 hover:bg-cyan-400 hover:text-slate-950 text-cyan-300 text-[10px] font-mono font-bold transition-all cursor-pointer tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                              title="0.65x 超慢精聽"
                            >
                              0.65x
                            </button>
                            <button
                              type="button"
                              aria-label={`播放 ${vocab.word} 發音`}
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                speakEnglish(vocab.word, speechSpeed);
                              }}
                              className="p-2 rounded-xl bg-slate-900 hover:bg-amber-400 hover:text-slate-950 text-slate-400 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                              title="播放發音"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Preset & Updated Articles */}
              {matchedArticles.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono font-bold text-cyan-400 px-2 uppercase tracking-wider tabular-nums">
                    無塵室 SOP 專題文章 ({matchedArticles.length})
                  </div>
                  <div className="space-y-2">
                    {matchedArticles.map((article, idx) => {
                      const flatIdx = articleStartOffset + idx;
                      const isHighlighted = activeFlatIndex === flatIdx;
                      return (
                        <div
                          key={article.id}
                          role="option"
                          aria-selected={isHighlighted}
                          tabIndex={0}
                          onMouseEnter={() => setActiveFlatIndex(flatIdx)}
                          onClick={() => {
                            playLaserScanSound();
                            onClose();
                            onNavigateTab('knowledge', 'articles');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              playLaserScanSound();
                              onClose();
                              onNavigateTab('knowledge', 'articles');
                            }
                          }}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                            isHighlighted
                              ? 'bg-slate-800/95 border-cyan-400 ring-1 ring-cyan-400/50'
                              : 'bg-slate-950/80 hover:bg-slate-800/90 border-slate-800 hover:border-cyan-400/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-100 break-words group-hover:text-cyan-300">
                                {article.title}
                              </p>
                              <p className="text-[11px] text-slate-400 break-words">
                                {article._sourceTag} · {article.category} · {article.readTime}
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-cyan-300 shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Merged Lessons (Preset + Imported + 3-Day + Bookmarked) */}
              {matchedLessons.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono font-bold text-emerald-400 px-2 uppercase tracking-wider flex items-center justify-between tabular-nums">
                    <span>實戰句型關卡（含導入與收藏）({matchedLessons.length})</span>
                    <span className="text-[10px] text-slate-500">點擊直接跳轉該關卡</span>
                  </div>
                  <div className="space-y-2">
                    {matchedLessons.map((lesson, idx) => {
                      const flatIdx = lessonStartOffset + idx;
                      const isHighlighted = activeFlatIndex === flatIdx;
                      return (
                        <div
                          key={lesson.id}
                          role="option"
                          aria-selected={isHighlighted}
                          tabIndex={0}
                          onMouseEnter={() => setActiveFlatIndex(flatIdx)}
                          onClick={() => {
                            playClickSound();
                            if (onSelectLesson) {
                              onSelectLesson(lesson.id);
                            }
                            speakEnglish(lesson.english_sentence, speechSpeed);
                            onClose();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              playClickSound();
                              if (onSelectLesson) {
                                onSelectLesson(lesson.id);
                              }
                              speakEnglish(lesson.english_sentence, speechSpeed);
                              onClose();
                            }
                          }}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                            isHighlighted
                              ? 'bg-slate-800/95 border-emerald-400 ring-1 ring-emerald-400/50'
                              : 'bg-slate-950/80 hover:bg-slate-800/90 border-slate-800 hover:border-emerald-400/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 font-mono">
                                {lesson._sourceTag}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
                                {lesson.scenario.replace(/^🎬\s*情境：\s*/, '')}
                              </span>
                              <p className="font-mono text-xs font-bold text-emerald-300 break-words">
                                {lesson.english_sentence}
                              </p>
                            </div>
                            <p className="text-xs text-slate-300 break-words mt-0.5">
                              {lesson.chinese_translation}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label="以 0.65x 慢速試聽句型"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                speakEnglish(lesson.english_sentence, SPEECH_RATE_CONFIG.ULTRA_SLOW);
                              }}
                              className="px-1.5 py-1 rounded-lg bg-slate-900 hover:bg-cyan-400 hover:text-slate-950 text-cyan-300 text-[10px] font-mono font-bold transition-all cursor-pointer tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                              title="0.65x 超慢試聽"
                            >
                              0.65x
                            </button>
                            <button
                              type="button"
                              aria-label="試聽句型發音"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                speakEnglish(lesson.english_sentence, speechSpeed);
                              }}
                              className="p-1.5 rounded-xl bg-slate-900 hover:bg-emerald-400 hover:text-slate-950 text-slate-400 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                              title="僅試聽發音"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-300" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {/* 12 篇生活興趣與職場雙人對話故事 */}
              {matchedStories.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-mono font-bold text-amber-400 px-2 uppercase tracking-wider flex items-center justify-between tabular-nums">
                    <span>生活故事與雙人對話 ({matchedStories.length})</span>
                    <span className="text-xs text-slate-500">點擊前往故事館對練</span>
                  </div>
                  <div className="space-y-2">
                    {matchedStories.map((st, idx) => {
                      const flatIdx = storyStartOffset + idx;
                      const isHighlighted = activeFlatIndex === flatIdx;
                      return (
                        <div
                          key={st.id}
                          role="option"
                          aria-selected={isHighlighted}
                          tabIndex={0}
                          onMouseEnter={() => setActiveFlatIndex(flatIdx)}
                          onClick={() => {
                            playClickSound();
                            if (st.scenes?.[0]?.english) speakEnglish(st.scenes[0].english, speechSpeed);
                            onClose();
                            onNavigateTab('drive');
                          }}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                            isHighlighted
                              ? 'bg-slate-800/95 border-amber-400 ring-1 ring-amber-400/50'
                              : 'bg-slate-950/80 hover:bg-slate-800/90 border-slate-800 hover:border-amber-400/50'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <BookOpen className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-xs font-black text-amber-200 break-words">
                                {st.title}
                              </p>
                              <p className="text-xs text-slate-300 break-words mt-0.5">
                                {st.summaryZh}
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 30 組零基礎多益 Part 1/2 超短問答 */}
              {matchedToeicQa.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-mono font-bold text-cyan-400 px-2 uppercase tracking-wider flex items-center justify-between tabular-nums">
                    <span>多益 Part 1/2 超短問答 ({matchedToeicQa.length})</span>
                    <span className="text-xs text-slate-500">點擊立即試聽問答</span>
                  </div>
                  <div className="space-y-2">
                    {matchedToeicQa.map((qa, idx) => {
                      const flatIdx = toeicStartOffset + idx;
                      const isHighlighted = activeFlatIndex === flatIdx;
                      return (
                        <div
                          key={qa.id}
                          role="option"
                          aria-selected={isHighlighted}
                          tabIndex={0}
                          onMouseEnter={() => setActiveFlatIndex(flatIdx)}
                          onClick={() => {
                            playClickSound();
                            speakEnglish(`${qa.questionEn} ${qa.answerEn}`, speechSpeed);
                          }}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                            isHighlighted
                              ? 'bg-slate-800/95 border-cyan-400 ring-1 ring-cyan-400/50'
                              : 'bg-slate-950/80 hover:bg-slate-800/90 border-slate-800 hover:border-cyan-400/50'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Trophy className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-bold">
                                  {qa.category}
                                </span>
                                <span className="font-mono text-xs font-bold text-white">
                                  {qa.questionEn}
                                </span>
                                <span className="font-mono text-xs font-bold text-emerald-300">
                                  → {qa.answerEn}
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 mt-0.5">
                                {qa.questionZh} → {qa.answerZh}
                              </p>
                            </div>
                          </div>
                          <Volume2 className="w-4 h-4 text-cyan-400 shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono shrink-0 flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span>導航：</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 text-[10px]">
              ↑ ↓ 選擇
            </kbd>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 text-[10px]">
              Enter 執行
            </kbd>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 text-[10px]">
              ⌘K
            </kbd>
          </div>
          <span className="tabular-nums">共 {totalResultsCount} 筆結果 · 現場急救 15 句隨時待命</span>
        </div>
      </motion.div>

      {/* 全螢幕放大英文卡（直接舉起手機給外國人看，100dvh＋安全區＋下半部大按鈕） */}
      {fullscreenPhrase && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="全螢幕英文急救卡"
          data-testid="emergency-fullscreen-card"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[10010] h-dvh w-screen bg-slate-950 text-white flex flex-col justify-between p-6 sm:p-10 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-black text-amber-300 tracking-wide">
              {fullscreenPhrase.categoryLabel} · {fullscreenPhrase.zhTitle}
            </span>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setFullscreenPhrase(null);
              }}
              aria-label="關閉全螢幕英文卡"
              className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <X className="w-5 h-5 shrink-0" />
              <span>關閉</span>
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center text-center px-2 sm:px-8 gap-5">
            <p className="font-en text-3xl sm:text-5xl md:text-6xl font-black text-white leading-tight tracking-tight text-balance max-w-4xl">
              {fullscreenPhrase.en}
            </p>
            <p className="text-sm sm:text-lg font-mono text-cyan-300/90">
              {fullscreenPhrase.kk}
            </p>
            <p className="text-sm sm:text-base font-bold text-slate-400">
              {fullscreenPhrase.zhTitle}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-2xl w-full mx-auto">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                speakEnglish(fullscreenPhrase.en, speechSpeed);
              }}
              className="col-span-2 sm:col-span-1 min-h-[56px] px-4 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm sm:text-base font-black inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform"
            >
              <Volume2 className="w-5 h-5 shrink-0" />
              <span>大聲代唸</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                speakEnglish(fullscreenPhrase.en, SPEECH_RATE_CONFIG.ULTRA_SLOW);
              }}
              className="min-h-[56px] px-4 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-200 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>0.65x 慢念</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setFullscreenPhrase(null);
              }}
              className="min-h-[56px] px-4 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-4 h-4 shrink-0" />
              <span>返回清單</span>
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
