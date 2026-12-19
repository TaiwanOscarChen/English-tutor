import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Sparkles,
  Volume2,
  Search,
  Bookmark,
  ShieldCheck,
  AlertCircle,
  Check,
  Copy,
  Headphones,
  Compass,
  Gauge,
  Monitor,
  MessageSquare,
  Lightbulb,
} from 'lucide-react';
import { VocabItem } from '../types';
import { speakEnglish } from '../utils/speech';
import { playSnap, playSuccess } from '../utils/uiSound';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { getSentenceKKPhonetic, lookupWordDefinition } from '../utils/wordDictionary';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { sanitizeLessonToPublicSafe, sanitizeTextToPublicSafe } from '../utils/pipSanitizer';

export type DecomposerContextTag = 'fishing' | 'dashboard' | 'computer' | 'general';

interface ContextTagConfig {
  id: DecomposerContextTag;
  label: string;
  placeholder: string;
  categoryLabel: string;
}

export const DECOMPOSER_CONTEXT_TAGS: ContextTagConfig[] = [
  {
    id: 'fishing',
    label: '釣具規格',
    placeholder: '例如：Max Drag 5kg · Medium Light',
    categoryLabel: '生活拆詞 · 釣具規格',
  },
  {
    id: 'dashboard',
    label: '汽機車儀表',
    placeholder: '例如：Low Tire Pressure',
    categoryLabel: '生活拆詞 · 汽機車儀表',
  },
  {
    id: 'computer',
    label: '電腦訊息',
    placeholder: '例如：Restart to Update',
    categoryLabel: '生活拆詞 · 電腦訊息',
  },
  {
    id: 'general',
    label: '一般句子',
    placeholder: '例如：We replace the dry pump.',
    categoryLabel: '生活拆詞 · 一般句型',
  },
];

export const DECOMPOSER_LIFE_EXAMPLES: Array<{
  context: DecomposerContextTag;
  label: string;
  text: string;
}> = [
  {
    context: 'fishing',
    label: '釣具規格',
    text: 'Max Drag 5kg · Medium Light',
  },
  {
    context: 'dashboard',
    label: '汽機車儀表',
    text: 'Low Tire Pressure',
  },
  {
    context: 'computer',
    label: '電腦訊息',
    text: 'Restart to Update',
  },
];

interface BuiltinPhraseExplanation {
  match: RegExp;
  context: DecomposerContextTag;
  chineseTranslation: string;
  plainExplanation: string;
  components: {
    subject: string;
    action: string;
    bridge: string;
    object: string;
  };
  memoryTrick: string;
  wordHints: Record<string, string>;
}

const BUILTIN_LIFE_PHRASES: BuiltinPhraseExplanation[] = [
  {
    match: /max\s*drag/i,
    context: 'fishing',
    chineseTranslation: '最大煞車力 5 公斤 · 中輕調性（ML 軟硬適中）',
    plainExplanation:
      '捲線器與釣竿最常看到的規格！Max Drag 5kg 代表出線煞車最高能拉住 5 公斤拉力；Medium Light（ML）是中等偏軟調性，拋輕餌順手、中魚也有彈性不易斷線。',
    components: {
      subject: 'Max Drag (最大煞車力)',
      action: '5kg (上限拉力)',
      bridge: '·',
      object: 'Medium Light (中輕調性)',
    },
    memoryTrick:
      '看到 Max 就想「最高極限」，Drag 是捲線器「拖住魚的煞車力」，Medium Light 就是常見的 ML 竿調！',
    wordHints: {
      max: '最大、上限',
      drag: '煞車力、阻力',
      medium: '中等',
      light: '輕量、偏軟',
    },
  },
  {
    match: /low\s*tire\s*pressure/i,
    context: 'dashboard',
    chineseTranslation: '胎壓過低（請盡快檢查輪胎氣壓）',
    plainExplanation:
      '汽機車儀表板亮燈時常見的提醒！Low 是「偏低」、Tire 是「輪胎」、Pressure 是「壓力」，合起來就是胎壓不足，記得去加油站或車行補氣。',
    components: {
      subject: 'Low (偏低)',
      action: 'Tire (輪胎)',
      bridge: '—',
      object: 'Pressure (氣壓)',
    },
    memoryTrick:
      'Tire（輪胎）＋ Pressure（壓力）就是「胎壓」，前面多一個 Low 就是「太低要打氣啦」！',
    wordHints: {
      low: '過低、不足',
      tire: '輪胎',
      pressure: '壓力、胎壓',
    },
  },
  {
    match: /restart\s*to\s*update/i,
    context: 'computer',
    chineseTranslation: '重新啟動以完成更新',
    plainExplanation:
      'Windows 或手機常跳出的系統提示！Restart 是「重新開機」、to 是「為了」、Update 是「更新」，按下去就會重開並安裝好新版本。',
    components: {
      subject: 'Restart (重新啟動)',
      action: 'Update (更新)',
      bridge: 'to (為了)',
      object: 'System (系統)',
    },
    memoryTrick:
      'Re（再一次）＋ Start（開始）＝ 重開機；to Update 就是「去更新」，合起來超直覺！',
    wordHints: {
      restart: '重新啟動',
      to: '為了、用來',
      update: '更新',
    },
  },
  {
    match: /check\s*engine/i,
    context: 'dashboard',
    chineseTranslation: '引擎故障警示燈（請檢查引擎系統）',
    plainExplanation:
      '儀表板黃色引擎燈亮起時的文字提示，表示感測器或排放系統有異常，建議盡早到保養廠插電腦檢測。',
    components: {
      subject: 'Check (檢查)',
      action: 'Inspect',
      bridge: '—',
      object: 'Engine (引擎)',
    },
    memoryTrick: 'Check 就是「檢查」，Engine 就是「引擎」，兩個字一看就懂！',
    wordHints: {
      check: '檢查',
      engine: '引擎',
    },
  },
  {
    match: /disk\s*space\s*low|low\s*disk\s*space/i,
    context: 'computer',
    chineseTranslation: '硬碟剩餘空間不足',
    plainExplanation:
      '電腦提示儲存空間快滿了，建議清理下載資料夾或把大檔案移到外接硬碟。',
    components: {
      subject: 'Disk Space (硬碟空間)',
      action: 'is Low (偏低不足)',
      bridge: '—',
      object: 'Storage',
    },
    memoryTrick: 'Disk（硬碟）＋ Space（空間）＋ Low（太低），清理檔案就解決！',
    wordHints: {
      disk: '磁碟、硬碟',
      space: '空間',
      low: '偏低、不足',
    },
  },
];

const MINI_LIFE_GLOSSARY: Record<string, string> = {
  max: '最大、上限',
  min: '最小、下限',
  drag: '煞車力、阻力',
  medium: '中等',
  light: '輕量、偏軟',
  heavy: '重型、偏硬',
  gear: '齒輪、檔位',
  ratio: '齒比、比例',
  line: '釣線、線路',
  saltwater: '海水適用',
  freshwater: '淡水適用',
  low: '偏低、不足',
  high: '過高',
  tire: '輪胎',
  pressure: '壓力、胎壓',
  engine: '引擎',
  oil: '機油',
  brake: '煞車',
  battery: '電池',
  fluid: '油液',
  temperature: '溫度',
  warning: '警示',
  restart: '重新啟動',
  reboot: '重新開機',
  update: '更新',
  upgrade: '升級',
  install: '安裝',
  required: '必需的',
  denied: '已拒絕',
  access: '存取權限',
  disk: '硬碟',
  space: '空間',
  error: '錯誤',
  failed: '失敗',
  timeout: '逾時',
  check: '檢查',
  replace: '更換',
  reset: '重設',
  to: '為了',
};

interface AiQuickDecomposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookmarkLesson?: (lesson: any) => void;
  onSaveToVocabHall?: (vocabItem: VocabItem) => void;
  initialSentence?: string;
}

function extractPronounceableTokens(sentence: string): string[] {
  return sentence
    .replace(/[·•|/]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ''))
    .filter((w) => /[a-zA-Z]/.test(w))
    .slice(0, 12);
}

export function buildLocalFallbackDecomposition(
  sentence: string,
  contextTag: DecomposerContextTag = 'general'
) {
  const clean = sentence.trim().replace(/\s+/g, ' ');
  const matchedPreset = BUILTIN_LIFE_PHRASES.find((p) => p.match.test(clean));
  if (matchedPreset) {
    return {
      english_sentence: clean,
      chinese_translation: matchedPreset.chineseTranslation,
      plain_explanation: matchedPreset.plainExplanation,
      components: matchedPreset.components,
      phonetic_taiwan: getMandarinPhoneticFromSentence(clean),
      memory_trick: matchedPreset.memoryTrick,
      word_hints: matchedPreset.wordHints,
    };
  }

  const tokens = clean.replace(/[.!?]+$/, '').split(/\s+/).filter(Boolean);
  const wordHints: Record<string, string> = {};
  for (const token of extractPronounceableTokens(clean)) {
    const key = token.toLowerCase();
    const dict = lookupWordDefinition(key);
    if (MINI_LIFE_GLOSSARY[key]) {
      wordHints[key] = MINI_LIFE_GLOSSARY[key];
    } else if (dict && dict.translation && dict.translation !== '工程術語') {
      wordHints[key] = dict.translation;
    }
  }

  const hintSummary = Object.entries(wordHints)
    .slice(0, 4)
    .map(([k, v]) => `${k}（${v}）`)
    .join('、');

  const contextIntro: Record<DecomposerContextTag, string> = {
    fishing: '釣具包裝與規格標示拆解',
    dashboard: '汽機車儀表板警示詞彙拆解',
    computer: '電腦與系統提示訊息拆解',
    general: '日常與職場實用短句拆解',
  };

  const subject = tokens[0] || 'We';
  const action = tokens[1] || 'check';
  const bridge =
    tokens.length > 3 && /^(the|a|an|in|on|at|to|for|with|from)$/i.test(tokens[2]) ? tokens[2] : '';
  const object = tokens.slice(bridge ? 3 : 2).join(' ') || tokens[tokens.length - 1] || '';

  return {
    english_sentence: clean,
    chinese_translation: hintSummary
      ? `${contextIntro[contextTag]}：${hintSummary}`
      : `${contextIntro[contextTag]}（本機零費用即時解析）`,
    plain_explanation: hintSummary
      ? `逐字白話意思：${hintSummary}。點擊下方各個英文單字可單獨聽發音，也能一鍵存入「單字講堂」開車順便聽！`
      : `已將「${clean}」拆成好唸的結構與注音諧音。點擊下方各個英文單字可逐字聽發音，也能一鍵存入「單字講堂」反覆聽熟！`,
    components: {
      subject,
      action,
      bridge,
      object,
    },
    phonetic_taiwan: getMandarinPhoneticFromSentence(clean),
    memory_trick: `先抓開頭「${subject}」配「${action}」，再跟著注音節奏慢慢唸兩遍，開車也能輕鬆聽熟！`,
    word_hints: wordHints,
  };
}

function buildVocabItemFromDecomposed(
  decomposed: any,
  contextTag: DecomposerContextTag
): VocabItem {
  const ctxMeta = DECOMPOSER_CONTEXT_TAGS.find((t) => t.id === contextTag) || DECOMPOSER_CONTEXT_TAGS[3];
  const rawWord = String(decomposed?.english_sentence || '').trim();
  const kk = getSentenceKKPhonetic(rawWord) || '';
  const mandarin = String(decomposed?.phonetic_taiwan || getMandarinPhoneticFromSentence(rawWord)).trim();
  const translation = String(decomposed?.chinese_translation || '日常實用英文').trim();
  const memoryTrick = String(
    decomposed?.plain_explanation || decomposed?.memory_trick || '貼上即可拆解並於駕車單字講堂反覆收聽。'
  ).trim();

  return {
    id: `decomposer-vocab-${Date.now()}`,
    word: rawWord,
    partOfSpeech: rawWord.includes(' ') ? '片語' : '單字',
    translation,
    kkPhonetic: kk,
    taiwanPhonetic: mandarin,
    mandarinPhonetic: mandarin,
    zhuyinPhonetic: convertPhoneticToZhuyin(mandarin),
    memoryTrick,
    exampleSentence: rawWord,
    exampleTranslation: translation,
    exampleSentenceZh: translation,
    cleanroomContext: ctxMeta.categoryLabel,
    category: 'imported',
    isImported: true,
    sourceFileName: ctxMeta.categoryLabel,
  };
}

export const AiQuickDecomposerModal: React.FC<AiQuickDecomposerModalProps> = ({
  isOpen,
  onClose,
  onBookmarkLesson,
  onSaveToVocabHall,
  initialSentence,
}) => {
  const [contextTag, setContextTag] = useState<DecomposerContextTag>('fishing');
  const [inputSentence, setInputSentence] = useState<string>('Max Drag 5kg · Medium Light');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [decomposedResult, setDecomposedResult] = useState<any | null>(null);
  const [sanitizedCount, setSanitizedCount] = useState<number>(0);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);
  const [isSavedToVocabHall, setIsSavedToVocabHall] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);
  const userCancelledRef = useRef<boolean>(false);
  const copyTimerRef = useRef<number | null>(null);

  const handleCloseSafe = useCallback(() => {
    userCancelledRef.current = true;
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    onClose();
  }, [onClose]);

  const applyLocalFallback = useCallback(
    (
      sanitizedText: string,
      extraSanitizeCount: number,
      notice: string | null,
      activeCtx: DecomposerContextTag
    ) => {
      const fallback = buildLocalFallbackDecomposition(sanitizedText, activeCtx);
      const { lesson: safeLesson, changes } = sanitizeLessonToPublicSafe({
        id: 'decomposed-' + Date.now(),
        scenario: '生活拆詞即時解析',
        ...fallback,
      });
      setSanitizedCount(extraSanitizeCount + changes.length);
      setDecomposedResult({
        ...safeLesson,
        plain_explanation: fallback.plain_explanation,
        word_hints: fallback.word_hints,
      });
      setErrorNotice(notice);
      setIsLoading(false);
    },
    []
  );

  const runDecompose = useCallback(
    async (targetSentence: string, playSfx = true, overrideContext?: DecomposerContextTag) => {
      const trimmed = targetSentence.trim();
      if (!trimmed) return;
      if (playSfx) playSnap();

      const activeCtx = overrideContext || contextTag;

      // 中止前次請求
      userCancelledRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;

      setDecomposedResult(null);
      setErrorNotice(null);
      setIsBookmarked(false);
      setIsSavedToVocabHall(false);

      const sanitizedInput = sanitizeTextToPublicSafe(trimmed);

      // 若命中內建生活常見標示（釣具規格 / 汽機車儀表 / 電腦訊息），零費用毫秒級直接回傳最精準白話解說
      if (BUILTIN_LIFE_PHRASES.some((p) => p.match.test(sanitizedInput.text))) {
        applyLocalFallback(sanitizedInput.text, sanitizedInput.reasons.length, null, activeCtx);
        playSuccess();
        return;
      }

      // 僅在瀏覽器真實斷網時直接改用本機離線備援
      const isCurrentlyOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;

      if (isCurrentlyOffline) {
        applyLocalFallback(
          sanitizedInput.text,
          sanitizedInput.reasons.length,
          '目前為離線模式，已立即啟用本機離線拆詞與逐字發音解析。',
          activeCtx
        );
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      let didTimeout = false;
      const timeoutId = window.setTimeout(() => {
        didTimeout = true;
        controller.abort();
      }, 10000);

      setIsLoading(true);

      try {
        const response = await fetch('/api/decompose-sentence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sentenceText: sanitizedInput.text,
            contextTag: activeCtx,
          }),
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();
        if (userCancelledRef.current) return;
        const localHints = buildLocalFallbackDecomposition(sanitizedInput.text, activeCtx);
        const { lesson: safeLesson, changes } = sanitizeLessonToPublicSafe({
          id: 'decomposed-' + Date.now(),
          scenario: 'AI 隨手拆解解密句型',
          english_sentence: data.english_sentence || sanitizedInput.text,
          chinese_translation: data.chinese_translation || localHints.chinese_translation,
          components: data.components || localHints.components,
          phonetic_taiwan: data.phonetic_taiwan || getMandarinPhoneticFromSentence(sanitizedInput.text),
          memory_trick: data.memory_trick || localHints.memory_trick,
        });
        setSanitizedCount(sanitizedInput.reasons.length + changes.length);
        setDecomposedResult({
          ...safeLesson,
          plain_explanation: data.plain_explanation || data.memory_trick || localHints.plain_explanation,
          word_hints: localHints.word_hints,
        });
        setIsLoading(false);
        playSuccess();
      } catch {
        if (userCancelledRef.current) {
          setIsLoading(false);
          return;
        }
        applyLocalFallback(
          sanitizedInput.text,
          sanitizedInput.reasons.length,
          didTimeout
            ? 'AI 拆解逾時（超過 10 秒），已自動切換為本機即時拆詞與逐字發音。'
            : '已啟用本機零費用即時拆詞與逐字發音解析。',
          activeCtx
        );
      } finally {
        window.clearTimeout(timeoutId);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsLoading(false);
      }
    },
    [applyLocalFallback, contextTag]
  );

  useEffect(() => {
    if (isOpen && initialSentence && initialSentence.trim()) {
      const target = initialSentence.trim();
      setInputSentence(target);
      runDecompose(target, false);
    }
  }, [isOpen, initialSentence, runDecompose]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      userCancelledRef.current = true;
      abortRef.current?.abort();
      abortRef.current = null;
      setIsLoading(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseSafe();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleCloseSafe]);

  if (!isOpen || typeof document === 'undefined') return null;

  const activeContextConfig =
    DECOMPOSER_CONTEXT_TAGS.find((t) => t.id === contextTag) || DECOMPOSER_CONTEXT_TAGS[3];

  const renderContextIcon = (id: DecomposerContextTag) => {
    switch (id) {
      case 'fishing':
        return <Compass className="w-3.5 h-3.5 shrink-0" />;
      case 'dashboard':
        return <Gauge className="w-3.5 h-3.5 shrink-0" />;
      case 'computer':
        return <Monitor className="w-3.5 h-3.5 shrink-0" />;
      default:
        return <MessageSquare className="w-3.5 h-3.5 shrink-0" />;
    }
  };

  const handleSaveToVocabHall = () => {
    if (!decomposedResult || isSavedToVocabHall) return;
    playSuccess();
    const vocabItem = buildVocabItemFromDecomposed(decomposedResult, contextTag);
    if (onSaveToVocabHall) {
      onSaveToVocabHall(vocabItem);
    } else {
      try {
        const raw = localStorage.getItem('fse_imported_vocab');
        const parsed = raw ? (JSON.parse(raw) as VocabItem[]) : [];
        const existing = Array.isArray(parsed) ? parsed : [];
        const deduped = [
          vocabItem,
          ...existing.filter((item) => item.word.toLowerCase() !== vocabItem.word.toLowerCase()),
        ];
        localStorage.setItem('fse_imported_vocab', JSON.stringify(deduped));
      } catch {}
    }
    setIsSavedToVocabHall(true);
  };

  const handleCopyDecomposed = () => {
    if (!decomposedResult) return;
    playSnap();
    const kk = getSentenceKKPhonetic(decomposedResult.english_sentence);
    const zh = convertPhoneticToZhuyin(decomposedResult.phonetic_taiwan || '')
      .trim()
      .replace(/^【\s*|\s*】$/g, '')
      .trim();
    const homophone = (decomposedResult.phonetic_taiwan || '')
      .trim()
      .replace(/^【\s*|\s*】$/g, '')
      .trim();
    const bridgeText =
      decomposedResult.components?.bridge &&
      !/^(null|undefined|none|n\/a|無|-|—)$/i.test(decomposedResult.components.bridge.trim())
        ? decomposedResult.components.bridge
        : '—';
    const text = [
      decomposedResult.english_sentence,
      decomposedResult.chinese_translation,
      `SVO: ${decomposedResult.components?.subject || ''} / ${decomposedResult.components?.action || ''} / ${bridgeText} / ${decomposedResult.components?.object || ''}`,
      kk ? `KK音標: ${kk}` : '',
      zh ? `注音: ${zh}` : '',
      homophone ? `諧音: ${homophone}` : '',
      decomposedResult.memory_trick ? `記憶口訣: ${decomposedResult.memory_trick}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      setIsCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setIsCopied(false), 1800);
    } catch {}
  };

  const wordTokens = decomposedResult
    ? extractPronounceableTokens(decomposedResult.english_sentence || '')
    : [];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI 萬能拆句器"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleCloseSafe();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseSafe();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0B1120]/85 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 4 }}
        transition={{ duration: 0.14 }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl rounded-2xl bg-[#0F172A] border border-slate-700/90 p-5 shadow-2xl text-slate-100 flex flex-col max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-400/15 text-amber-300 border border-amber-400/35 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-100 truncate">
                AI 萬能拆句器 · 商品包裝與生活英文即時拆解
              </h2>
              <p className="text-xs text-slate-400 truncate">
                貼上釣具規格、儀表警示或電腦訊息，立刻看白話意思並存入單字講堂
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="關閉 AI 拆句視窗"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              playSnap();
              handleCloseSafe();
            }}
            className="p-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/80 transition-all active:scale-[0.98] cursor-pointer shrink-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="py-4 space-y-3.5">
          {/* Quick Context Tags */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {DECOMPOSER_CONTEXT_TAGS.map((tag) => {
              const active = contextTag === tag.id;
              return (
                <button
                  key={tag.id}
                  type="button"
                  data-testid={`decomposer-context-${tag.id}`}
                  aria-pressed={active}
                  onClick={() => {
                    playSnap();
                    setContextTag(tag.id);
                    const matchedEx = DECOMPOSER_LIFE_EXAMPLES.find((ex) => ex.context === tag.id);
                    if (matchedEx) {
                      setInputSentence(matchedEx.text);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-cyan-400/20 text-cyan-200 border-cyan-400/60'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {renderContextIcon(tag.id)}
                  <span>{tag.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              輸入或貼上看到的英文標示、規格或句子：
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runDecompose(inputSentence);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                data-testid="decomposer-input"
                value={inputSentence}
                onChange={(e) => setInputSentence(e.target.value)}
                placeholder={activeContextConfig.placeholder}
                className="flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                data-testid="decomposer-submit-btn"
                disabled={isLoading || !inputSentence.trim()}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-amber-300 hover:from-cyan-300 hover:to-amber-200 shadow-md active:scale-95 transition-all flex items-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Search className={`w-3.5 h-3.5 ${isLoading ? 'motion-safe:animate-spin' : ''}`} />
                <span>{isLoading ? '拆解中...' : '即刻拆解'}</span>
              </button>
            </form>
          </div>

          {/* Built-in Life Examples */}
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <span className="text-slate-400 text-[11px] font-semibold">生活範例：</span>
            {DECOMPOSER_LIFE_EXAMPLES.map((ex) => (
              <button
                key={ex.text}
                type="button"
                data-testid={`decomposer-example-${ex.context}`}
                onClick={() => {
                  setContextTag(ex.context);
                  setInputSentence(ex.text);
                  runDecompose(ex.text, true, ex.context);
                }}
                className="px-2.5 py-1 rounded-md bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-800 hover:border-cyan-500/50 text-[11px] font-medium cursor-pointer transition-colors"
              >
                {ex.text}
              </button>
            ))}
          </div>

          {errorNotice && (
            <div className="px-3 py-2 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{errorNotice}</span>
            </div>
          )}

          {/* Result View */}
          <AnimatePresence>
            {decomposedResult && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-xl bg-slate-950/90 border border-cyan-500/30 space-y-3"
              >
                {/* InfoSec Badge */}
                <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-[11px] text-emerald-300 font-bold">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>已通過公開資訊檢核（無資安風險）</span>
                  </span>
                  {sanitizedCount > 0 && (
                    <span className="text-[10px] font-mono text-amber-300 tabular-nums">
                      已去識別化轉換 {sanitizedCount} 處敏感詞
                    </span>
                  )}
                </div>

                {/* Sentence Header & Actions */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 pb-2.5 border-b border-slate-800">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5 flex-wrap">
                      <span className="font-en break-words">{decomposedResult.english_sentence}</span>
                      <button
                        type="button"
                        onClick={() => speakEnglish(decomposedResult.english_sentence)}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400 cursor-pointer shrink-0"
                        title="原速朗讀"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => speakEnglish(decomposedResult.english_sentence, 0.7)}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-mono text-[10px] font-bold cursor-pointer shrink-0 tabular-nums"
                        title="0.7x 慢速精聽"
                      >
                        0.7x
                      </button>
                    </h3>
                    <p className="text-xs text-amber-200 font-semibold mt-1">
                      {decomposedResult.chinese_translation}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <button
                      type="button"
                      data-testid="decomposer-save-to-vocab-hall"
                      disabled={isSavedToVocabHall}
                      onClick={handleSaveToVocabHall}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                        isSavedToVocabHall
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45'
                          : 'bg-cyan-500/20 text-cyan-200 border-cyan-400/45 hover:bg-cyan-500/30'
                      }`}
                    >
                      {isSavedToVocabHall ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Headphones className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{isSavedToVocabHall ? '已存入單字講堂' : '存入單字講堂'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyDecomposed}
                      className="px-2 py-1.5 rounded-lg border bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700 text-xs flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                      title="複製拆解卡片內容"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-cyan-400" />
                      )}
                      <span>{isCopied ? '已複製' : '複製'}</span>
                    </button>

                    {onBookmarkLesson && (
                      <button
                        type="button"
                        disabled={isBookmarked}
                        onClick={() => {
                          playSuccess();
                          setIsBookmarked(true);
                          onBookmarkLesson({
                            id: 'decomposed-' + Date.now(),
                            scenario: activeContextConfig.categoryLabel,
                            english_sentence: decomposedResult.english_sentence,
                            chinese_translation: decomposedResult.chinese_translation,
                            components: decomposedResult.components,
                            phonetic_taiwan: decomposedResult.phonetic_taiwan,
                            memory_trick: decomposedResult.memory_trick,
                          });
                        }}
                        className={`px-2 py-1.5 rounded-lg border text-xs flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap ${
                          isBookmarked
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/30'
                        }`}
                      >
                        {isBookmarked ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                        <span>{isBookmarked ? '已收藏' : '收藏此句'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Plain-language explanation + clickable word-by-word pronunciation */}
                {decomposedResult.plain_explanation && (
                  <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-200 leading-relaxed">
                    <span className="text-amber-300 font-bold block mb-0.5">白話解說：</span>
                    {decomposedResult.plain_explanation}
                  </div>
                )}

                {wordTokens.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-400">
                      逐字點擊聽發音：
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {wordTokens.map((tok, i) => {
                        const hint =
                          decomposedResult.word_hints?.[tok.toLowerCase()] ||
                          MINI_LIFE_GLOSSARY[tok.toLowerCase()] ||
                          '';
                        return (
                          <button
                            key={`${tok}-${i}`}
                            type="button"
                            onClick={() => {
                              playSnap();
                              speakEnglish(tok, 0.82);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-cyan-400/60 text-xs cursor-pointer transition-colors"
                          >
                            <Volume2 className="w-3 h-3 text-cyan-400 shrink-0" />
                            <span className="font-en font-bold text-slate-100">{tok}</span>
                            {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* SVO Components Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/30">
                    <span className="text-[10px] text-indigo-300 block font-bold">主角 / 核心</span>
                    <span className="font-semibold text-slate-100">{decomposedResult.components?.subject}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                    <span className="text-[10px] text-emerald-300 block font-bold">動作 / 狀態</span>
                    <span className="font-semibold text-slate-100">{decomposedResult.components?.action}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30">
                    <span className="text-[10px] text-amber-300 block font-bold">目標 / 規格</span>
                    <span className="font-semibold text-slate-100">{decomposedResult.components?.object}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/30">
                    <span className="text-[10px] text-purple-300 block font-bold">橋樑連接</span>
                    <span className="font-semibold text-slate-100">
                      {decomposedResult.components?.bridge &&
                      !/^(null|undefined|none|n\/a|無|-|—)$/i.test(decomposedResult.components.bridge.trim())
                        ? decomposedResult.components.bridge
                        : '— (直接連接)'}
                    </span>
                  </div>
                </div>

                {/* KK Phonetic + Zhuyin + Taiwan Homophone */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-start gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-mono font-bold shrink-0">
                      KK音標
                    </span>
                    <span className="font-mono font-bold text-cyan-200 tracking-wide break-words">
                      {getSentenceKKPhonetic(decomposedResult.english_sentence)}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-mono font-bold shrink-0">
                      注音
                    </span>
                    <span className="font-mono font-bold text-amber-300 tracking-wide break-words">
                      {(() => {
                        const zh = convertPhoneticToZhuyin(decomposedResult.phonetic_taiwan);
                        const clean = zh.trim().replace(/^【\s*|\s*】$/g, '').trim();
                        return clean ? `【 ${clean} 】` : '';
                      })()}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-bold shrink-0">
                      諧音
                    </span>
                    <span className="font-sans font-bold text-emerald-300 tracking-wide break-words">
                      {(() => {
                        const clean = (decomposedResult.phonetic_taiwan || '')
                          .trim()
                          .replace(/^【\s*|\s*】$/g, '')
                          .trim();
                        return clean ? `【 ${clean} 】` : '';
                      })()}
                    </span>
                  </div>
                </div>

                {/* Memory Trick */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                  <span className="text-cyan-400 font-bold flex items-center gap-1.5 mb-0.5">
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                    <span>畫面記憶小訣竅</span>
                  </span>
                  {decomposedResult.memory_trick}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>,
    document.body
  );
};
