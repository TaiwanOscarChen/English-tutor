import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Bot, User, Send, Volume2, Sparkles, RefreshCw, Copy, Check, Wrench, FileText, Cpu, Wand2, Scissors, Lightbulb, WifiOff } from 'lucide-react';
import { speakEnglish, cancelSpeech } from '../utils/speech';
import { sanitizeTextToPublicSafe } from '../utils/pipSanitizer';
import { motion, AnimatePresence } from 'motion/react';
import { FseRolePlaySimulator } from './FseRolePlaySimulator';
import { DailyPack, getDailyAiCoachTheme } from '../utils/dailySyncHub';

interface WordBreakdownChunk {
  part: string;
  reading: string;
  explanation: string;
}

interface WordBreakdownData {
  term: string;
  meaning_zh: string;
  kk_phonetic: string;
  elementary_breakdown: WordBreakdownChunk[];
  taiwan_phonetic: string;
  memory_story: string;
  fab_sentence_en: string;
  fab_sentence_zh: string;
  fab_sentence_svo: {
    subject: string;
    action: string;
    object: string;
  };
  fab_sentence_phonetic: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
  wordBreakdown?: WordBreakdownData;
}

interface AiTutorChatProps {
  speechSpeed: number;
  onDecomposePhrase?: (sentence: string) => void;
  isOffline?: boolean;
  dailyPack?: DailyPack;
}

const CHAT_STORAGE_KEY = 'fse_ai_tutor_messages';
const MAX_STORED_MESSAGES = 40;

const COACH_MODES = [
  { id: 'all', name: '全能解答', icon: Sparkles, promptPrefix: '' },
  { id: 'word_decompose', name: '單字拆解', icon: Scissors, promptPrefix: '' },
  { id: 'troubleshoot', name: '機台排錯', icon: Wrench, promptPrefix: '【機台排錯情境】請協助解答以下問題：' },
  { id: 'handover', name: '交接報告', icon: FileText, promptPrefix: '【無塵室交接報告】請提供英文說法與拆解：' },
  { id: 'pronounce', name: '語序拆解', icon: Cpu, promptPrefix: '【國小拆解 · 台味諧音】請幫我拆解這句英文：' },
];

const SAMPLE_DECOMPOSE_TERMS = [
  { term: 'calibration', zh: '校正' },
  { term: 'lithography', zh: '微影製程' },
  { term: 'substrate', zh: '基板' },
  { term: 'interlock', zh: '安全連鎖' },
  { term: 'contamination', zh: '微粒汙染' },
];

const CATEGORIZED_QUESTIONS = [
  { category: '排錯', text: '感測器訊號異常如何用 4 字英文向組長匯報？' },
  { category: '光學', text: '如何用 4 字短句說明「We tune the light」？' },
  { category: '拆句', text: '用國小拆解法說明「I check the substrate」' },
  { category: '諧音', text: '無塵室最常用的 5 個維修動詞與台味諧音記憶法' },
  { category: '交接', text: 'PM 保養完工交接實用 4 字超短句型' },
];

function createWelcomeMessage(): Message {
  return {
    id: 'welcome',
    role: 'assistant',
    content:
      '你好！我是你的 1-on-1 FSE 晶圓級英文教練。\n\n無論你在無塵室遇到機台異常排除、PM 保養交接，或是想把英文句子用「國小拆解 · 台味諧音」輕鬆學會，隨時點擊上方快捷選題或直接提問！',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
}

function loadPersistedMessages(): Message[] {
  if (typeof window === 'undefined') return [createWelcomeMessage()];
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [createWelcomeMessage()];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const valid = parsed
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .slice(-MAX_STORED_MESSAGES)
        .map((m) => ({
          id: String(m.id || `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
          role: m.role as 'user' | 'assistant',
          content: (sanitizeTextToPublicSafe(m.content).text || m.content)
            .replace(/✕/g, '·')
            .replace(/➔/g, '→'),
          timestamp: typeof m.timestamp === 'string' ? m.timestamp : undefined,
          wordBreakdown:
            m.wordBreakdown && typeof m.wordBreakdown.term === 'string'
              ? m.wordBreakdown
              : undefined,
        }));
      if (valid.length > 0) return valid;
    }
  } catch {}
  return [createWelcomeMessage()];
}

function extractEnglishSentences(content: string): string[] {
  const candidates = new Set<string>();
  const quotePattern = /[「"']([A-Za-z][A-Za-z0-9\s,'\-]{4,70}[.!?]?)[」"']/g;
  let match: RegExpExecArray | null;
  while ((match = quotePattern.exec(content)) !== null) {
    const phrase = match[1].trim();
    if (phrase.split(/\s+/).length >= 3) {
      candidates.add(phrase.replace(/[.,!?]+$/, '') + '.');
    }
  }

  const linePattern = /(?:^|\n)\s*(?:\d+\.|[-*•])\s*([A-Z][A-Za-z0-9\s,'\-]{5,70}[.!?])/g;
  while ((match = linePattern.exec(content)) !== null) {
    const phrase = match[1].trim();
    if (phrase.split(/\s+/).length >= 3) {
      candidates.add(phrase);
    }
  }

  return Array.from(candidates).slice(0, 4);
}

function renderFormattedInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-black text-amber-300">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-800/90 text-cyan-300 font-mono text-[0.9em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderStructuredContent(content: string): React.ReactNode {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 break-words">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith('### ') || line.startsWith('## ')) {
          const title = line.replace(/^#{2,3}\s+/, '');
          return (
            <div key={idx} className="font-black text-cyan-300 text-xs sm:text-sm pt-1">
              {renderFormattedInline(title)}
            </div>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <div
              key={idx}
              className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-400/30 text-amber-100/95"
            >
              {renderFormattedInline(line.slice(2))}
            </div>
          );
        }
        if (/^\s*[-*•]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="text-cyan-400 font-bold select-none">•</span>
              <span className="flex-1">{renderFormattedInline(line.replace(/^\s*[-*•]\s+/, ''))}</span>
            </div>
          );
        }
        if (/^\s*\d+\.\s+/.test(line)) {
          const numMatch = line.match(/^\s*(\d+\.)\s+(.*)$/);
          if (numMatch) {
            return (
              <div key={idx} className="flex items-start gap-1.5 pl-1">
                <span className="text-amber-300 font-mono font-bold shrink-0 tabular-nums">{numMatch[1]}</span>
                <span className="flex-1">{renderFormattedInline(numMatch[2])}</span>
              </div>
            );
          }
        }
        return <div key={idx}>{renderFormattedInline(line)}</div>;
      })}
    </div>
  );
}

export const AiTutorChat: React.FC<AiTutorChatProps> = ({ speechSpeed, onDecomposePhrase, isOffline = false, dailyPack }) => {
  const todayTheme = useMemo(
    () => dailyPack?.aiCoachTheme || getDailyAiCoachTheme(),
    [dailyPack]
  );
  const dailyQuickChips = todayTheme.quickChips?.length ? todayTheme.quickChips : CATEGORIZED_QUESTIONS;
  const [messages, setMessages] = useState<Message[]>(() => loadPersistedMessages());
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState('all');
  const [showTermSuggestions, setShowTermSuggestions] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [browserOffline, setBrowserOffline] = useState<boolean>(
    typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fallbackAbortRef = useRef<AbortController | null>(null);
  const fallbackTimeoutRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    const syncNetwork = () => {
      setBrowserOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    };
    syncNetwork();
    window.addEventListener('offline', syncNetwork);
    window.addEventListener('online', syncNetwork);
    return () => {
      window.removeEventListener('offline', syncNetwork);
      window.removeEventListener('online', syncNetwork);
    };
  }, []);

  // 嚴格比照每日更新中樞：只要 navigator.onLine !== false，絕不鎖死或誤判為離線
  const effectiveOffline =
    Boolean(isOffline) &&
    browserOffline &&
    typeof navigator !== 'undefined' &&
    navigator.onLine === false;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (fallbackTimeoutRef.current !== null) {
        window.clearTimeout(fallbackTimeoutRef.current);
      }
      abortControllerRef.current?.abort();
      fallbackAbortRef.current?.abort();
      cancelSpeech();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)));
    } catch {}
  }, [messages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  /**
   * 立即呼叫「國小拆解法 ✕ 台味諧音 ✕ 晶圓廠情境短句」單字拆解引擎，直接於對話中呈現
   */
  const handleWordDecompose = async (explicitTerm?: string) => {
    const rawTerm = (explicitTerm ?? input).trim();
    if (isLoading) return;

    if (!rawTerm) {
      setActiveMode('word_decompose');
      setShowTermSuggestions(true);
      inputRef.current?.focus();
      return;
    }

    const safeTerm = sanitizeTextToPublicSafe(rawTerm).text.trim() || rawTerm;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: Message = {
      id: 'u-wd-' + Date.now(),
      role: 'user',
      content: `【單字拆解】${safeTerm}`,
      timestamp: nowTime,
    };
    const assistantMsgId = 'a-wd-' + (Date.now() + 1);

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantMsgId, role: 'assistant', content: '', timestamp: nowTime },
    ]);
    setStreamingMsgId(assistantMsgId);
    if (!explicitTerm) setInput('');
    setShowTermSuggestions(false);
    setIsLoading(true);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 14000);

    try {
      const res = await fetch('/api/decompose-word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term: safeTerm }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Decompose failed (${res.status})`);
      }

      const data: WordBreakdownData = await res.json();
      if (!isMountedRef.current || (controller.signal.aborted && !timedOut)) return;

      const summaryText = `已為你拆解「${data.term}」（${data.meaning_zh}）！\n台味諧音：${data.taiwan_phonetic}\n記憶法：${data.memory_story}\n晶圓廠短句：「${data.fab_sentence_en}」（${data.fab_sentence_zh}）`;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, content: summaryText, wordBreakdown: data }
            : m
        )
      );
    } catch {
      if (!isMountedRef.current || (controller.signal.aborted && !timedOut)) return;
      const fallbackParts = safeTerm.replace(/[^a-zA-Z0-9-]/g, '').match(/.{1,4}/g) || [safeTerm];
      const fallbackData: WordBreakdownData = {
        term: safeTerm,
        meaning_zh: `無塵室專業術語「${safeTerm}」`,
        kk_phonetic: `/${safeTerm.toLowerCase()}/`,
        elementary_breakdown: fallbackParts.map((p, idx) => ({
          part: p,
          reading: p.toLowerCase(),
          explanation: `第 ${idx + 1} 段音節拆解`,
        })),
        taiwan_phonetic: `【${fallbackParts.join(' ｜ ')}】`,
        memory_story: `把「${safeTerm}」拆成 ${fallbackParts.join(' - ')} 分段慢唸三次，搭配現場動作立刻記牢！`,
        fab_sentence_en: `Please check the ${safeTerm.toLowerCase()} status.`,
        fab_sentence_zh: `請確認 ${safeTerm} 的狀態。`,
        fab_sentence_svo: {
          subject: 'You (你)',
          action: 'check (檢查)',
          object: `the ${safeTerm.toLowerCase()} status`,
        },
        fab_sentence_phonetic: `【普利斯 ｜ 卻克 ｜ 德 ｜ ${fallbackParts.join(' ｜ ')} ｜ 史戴特斯】`,
      };
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: `已為你拆解「${fallbackData.term}」：\n台味諧音：${fallbackData.taiwan_phonetic}\n晶圓廠短句：「${fallbackData.fab_sentence_en}」`,
                wordBreakdown: fallbackData,
              }
            : m
        )
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (isMountedRef.current) {
        setIsLoading(false);
        setStreamingMsgId(null);
      }
    }
  };

  const handleSend = async (customQuestion?: string) => {
    const rawInput = customQuestion || input.trim();
    if (!rawInput || isLoading) return;

    // 若使用者目前在「單字拆解」模式，直接自動呼叫國小拆解法引擎
    if (activeMode === 'word_decompose' && !customQuestion) {
      await handleWordDecompose(rawInput);
      return;
    }

    const safeQuestion = sanitizeTextToPublicSafe(rawInput).text || rawInput;
    const currentModeObj = COACH_MODES.find((m) => m.id === activeMode);
    const questionText =
      currentModeObj?.promptPrefix && !customQuestion
        ? `${currentModeObj.promptPrefix}${safeQuestion}`
        : safeQuestion;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: Message = {
      id: 'u-' + Date.now(),
      role: 'user',
      content: safeQuestion,
      timestamp: nowTime
    };

    const assistantMsgId = 'a-' + (Date.now() + 1);
    const historyPayload = messages.slice(-12).map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantMsgId, role: 'assistant', content: '', timestamp: nowTime }
    ]);
    setStreamingMsgId(assistantMsgId);
    if (!customQuestion) setInput('');
    setIsLoading(true);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let streamTimedOut = false;
    const timeoutId = window.setTimeout(() => {
      streamTimedOut = true;
      controller.abort();
    }, 16000);

    try {
      const streamRes = await fetch('/api/chat-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyPayload,
          userQuestion: questionText
        }),
        signal: controller.signal
      });

      if (!streamRes.ok || !streamRes.body) {
        throw new Error(`Stream unavailable (${streamRes.status})`);
      }

      const reader = streamRes.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let sseBuffer = '';
      let accumulated = '';
      let finalized = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });

        const blocks = sseBuffer.split('\n\n');
        sseBuffer = blocks.pop() || '';

        for (const block of blocks) {
          const lines = block.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const evt = JSON.parse(jsonStr);
              if (typeof evt.delta === 'string' && evt.delta.length > 0) {
                accumulated += evt.delta;
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantMsgId ? { ...m, content: accumulated } : m))
                );
              }
              if (evt.done) {
                finalized = true;
                const cleanFinal = sanitizeTextToPublicSafe(
                  evt.sanitizedFull || accumulated || '建議使用極簡 4 字 SVO 句型：「I test the sensor.」（我測試感應器）。'
                ).text;
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantMsgId ? { ...m, content: cleanFinal } : m))
                );
              }
            } catch {}
          }
        }
      }

      if (!finalized && accumulated.trim().length > 0) {
        const cleanFinal = sanitizeTextToPublicSafe(accumulated).text;
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, content: cleanFinal } : m))
        );
      } else if (!finalized && !accumulated.trim()) {
        throw new Error('Empty stream response');
      }
    } catch {
      if (!isMountedRef.current || (controller.signal.aborted && !streamTimedOut)) return;
      let fallbackTimedOut = false;
      try {
        fallbackAbortRef.current?.abort();
        const fallbackCtrl = new AbortController();
        fallbackAbortRef.current = fallbackCtrl;
        if (fallbackTimeoutRef.current !== null) {
          window.clearTimeout(fallbackTimeoutRef.current);
        }
        fallbackTimeoutRef.current = window.setTimeout(() => {
          fallbackTimedOut = true;
          fallbackCtrl.abort();
        }, 9000);
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyPayload,
            userQuestion: questionText
          }),
          signal: fallbackCtrl.signal
        });
        if (fallbackTimeoutRef.current !== null) {
          window.clearTimeout(fallbackTimeoutRef.current);
          fallbackTimeoutRef.current = null;
        }
        const data = await res.json();
        if (!isMountedRef.current || (fallbackCtrl.signal.aborted && !fallbackTimedOut)) return;
        const cleanReply = sanitizeTextToPublicSafe(
          data.reply || '建議使用極簡 4 字 SVO 句型：「I test the sensor.」（我測試感應器）或「We tune the light.」（我們調整光源）。'
        ).text;
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, content: cleanReply } : m))
        );
      } catch {
        if (!isMountedRef.current || (fallbackAbortRef.current?.signal.aborted && !fallbackTimedOut)) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content:
                    '【離線極簡教學應援】\n1. "I test the sensor." (我測試感應器)\n   諧音：【愛 ｜ 泰斯特 ｜ 德 ｜ 山瑟】\n2. "We tune the light." (我們調整光源)\n   諧音：【威 ｜ 吞 ｜ 德 ｜ 賴特】\n3. "Check the C4 bump." (檢查覆晶錫球)\n   諧音：【卻克 ｜ 德 ｜ C4 ｜ 棒普】'
                }
              : m
          )
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (isMountedRef.current) {
        setIsLoading(false);
        setStreamingMsgId(null);
      }
    }
  };

  const handleCopy = (text: string, id: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      setCopiedId(id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1500);
    } catch {}
  };

  const handleResetChat = () => {
    abortControllerRef.current?.abort();
    fallbackAbortRef.current?.abort();
    if (fallbackTimeoutRef.current !== null) {
      window.clearTimeout(fallbackTimeoutRef.current);
      fallbackTimeoutRef.current = null;
    }
    setIsLoading(false);
    setStreamingMsgId(null);
    const resetMsg: Message = {
      id: 'welcome-' + Date.now(),
      role: 'assistant',
      content: '對話紀錄已重置！請問今天想練習什麼無塵室情境？',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMessages([resetMsg]);
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify([resetMsg]));
    } catch {}
  };

  const [chatViewMode, setChatViewMode] = useState<'chat' | 'roleplay'>('chat');

  const modeCountLabel = useMemo(
    () => `已對話 ${Math.max(0, messages.filter((m) => m.role === 'user').length)} 輪`,
    [messages]
  );

  return (
    <div className="bg-[#111827] border border-slate-800/90 rounded-2xl shadow-xl max-w-4xl mx-auto flex flex-col h-[560px] backdrop-blur-md overflow-hidden text-slate-100 w-full shrink-strict litho-scanner-overlay litho-laser-line relative">
      {/* Compact Header with 1-on-1 vs FSE 3-Round Role-Play Mode Switch */}
      <div className="px-3 py-2 sm:px-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#0B1120] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 bg-amber-400 rounded-xl text-slate-950 font-black shadow-sm shrink-0">
            <Bot className="w-4 h-4 text-slate-950" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-black text-slate-100 font-mono">
                AI 晶圓極速教練
              </h2>
              {chatViewMode === 'chat' && (
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  · {streamingMsgId ? '即時串流輸出中' : modeCountLabel}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-medium hidden sm:block truncate">
              {chatViewMode === 'roleplay'
                ? '模擬無塵室交接、真空警報與 AOI 異常 3 回合英文應答'
                : '即時串流解析無塵室維修對話、Error Code 報告與「國小拆解法」'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[#111827] border border-slate-800" role="tablist" aria-label="教練模式切換">
            <button
              type="button"
              role="tab"
              aria-selected={chatViewMode === 'chat'}
              onClick={() => {
                cancelSpeech();
                setChatViewMode('chat');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                chatViewMode === 'chat'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              1-on-1 自由提問
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatViewMode === 'roleplay'}
              onClick={() => {
                cancelSpeech();
                setChatViewMode('roleplay');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                chatViewMode === 'roleplay'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              FSE 3回合實戰模擬
            </button>
          </div>

          {chatViewMode === 'chat' && (
            <button
              type="button"
              onClick={handleResetChat}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-slate-300 text-[11px] font-bold flex items-center gap-1 transition-all border border-slate-700/80 cursor-pointer"
              title="清空歷史紀錄"
            >
              <RefreshCw className="w-3 h-3 text-slate-400" />
              <span>重置</span>
            </button>
          )}
        </div>
      </div>

      {chatViewMode === 'roleplay' ? (
        <FseRolePlaySimulator speechSpeed={speechSpeed} />
      ) : (
        <>

      {/* Mode Selector Tags */}
      <div className="px-3 py-1.5 bg-slate-950/70 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs shrink-0">
        <span className="text-[11px] font-bold text-slate-400 shrink-0 mr-0.5">模式：</span>
        {COACH_MODES.map((mode) => {
          const Icon = mode.icon;
          const isActive = activeMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                setActiveMode(mode.id);
                setShowTermSuggestions(mode.id === 'word_decompose');
                if (mode.id === 'word_decompose') {
                  inputRef.current?.focus();
                }
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? mode.id === 'word_decompose'
                    ? 'bg-amber-400/20 text-amber-200 border border-amber-400/60 shadow-sm'
                    : 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/60 shadow-sm'
                  : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Icon
                className={`w-3 h-3 ${
                  isActive
                    ? mode.id === 'word_decompose'
                      ? 'text-amber-300'
                      : 'text-cyan-400'
                    : 'text-slate-400'
                }`}
              />
              <span>{mode.name}</span>
            </button>
          );
        })}
      </div>

      {/* 📅 今日實戰情境模擬（依星期自動輪替，與全站每日同步中樞一致） */}
      <div className="px-3 py-2 bg-amber-950/20 border-b border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-300 font-black whitespace-nowrap shrink-0">
            📅 今日實戰情境模擬
          </span>
          <span className="text-slate-200 font-bold truncate">
            {todayTheme.weekdayLabel} · {todayTheme.scenarioTitle}
          </span>
        </div>
        <button
          type="button"
          onClick={() => handleSend(todayTheme.quickPrompt)}
          disabled={isLoading}
          className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          title={todayTheme.quickPrompt}
        >
          開始今日模擬 →
        </button>
      </div>

      {/* Suggested Quick Questions (Daily Theme Matched Chips) */}
      <div className="px-3 py-2 bg-slate-950/40 border-b border-slate-800/60 flex flex-wrap items-center gap-1.5 text-[11px] shrink-0">
        <span className="text-amber-400 font-extrabold shrink-0 flex items-center gap-1 whitespace-nowrap">
          <Sparkles className="w-3 h-3 text-amber-400" />
          今日快問：
        </span>
        {dailyQuickChips.map((q, idx) => (
          <button
            key={`${todayTheme.weekday}-${idx}`}
            type="button"
            onClick={() => handleSend(q.text)}
            disabled={isLoading}
            title={q.text}
            className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-amber-300 font-bold transition-colors border border-slate-700/70 hover:border-amber-400/50 cursor-pointer text-[11px] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {q.category}
          </button>
        ))}
      </div>

      {/* Message List */}
      <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-3">
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isCurrentlyStreaming = streamingMsgId === msg.id;
            const extractedPhrases =
              msg.role === 'assistant' && !isCurrentlyStreaming && msg.content
                ? extractEnglishSentences(msg.content)
                : [];

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className={`flex items-start gap-2.5 ${
                  msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 font-black text-xs shadow-md relative ${
                    msg.role === 'user'
                      ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300/40'
                      : 'bg-gradient-to-tr from-cyan-600 to-indigo-600 text-white ring-2 ring-cyan-400/40'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <User className="w-4 h-4 text-slate-950" />
                  ) : (
                    <Bot className="w-4 h-4 text-white" />
                  )}
                </div>

                <div
                  className={`max-w-[88%] rounded-2xl p-3 text-xs sm:text-sm leading-relaxed space-y-2 shadow-md break-words min-w-0 ${
                    msg.role === 'user'
                      ? 'bg-amber-400 text-slate-950 font-extrabold rounded-tr-none'
                      : 'bg-slate-950/90 border border-slate-800 text-slate-100 font-medium rounded-tl-none backdrop-blur-sm'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                  ) : msg.wordBreakdown ? (
                    <div className="space-y-2.5">
                      {/* Header: Term + KK + Meaning + Audio */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-base sm:text-lg font-mono font-black text-amber-300">
                              {msg.wordBreakdown.term}
                            </span>
                            <span className="text-xs font-mono text-cyan-300">
                              {msg.wordBreakdown.kk_phonetic}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-slate-200 mt-0.5">
                            {msg.wordBreakdown.meaning_zh}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => speakEnglish(msg.wordBreakdown!.term, speechSpeed)}
                            className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            title="朗讀此專業術語"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>發音</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => speakEnglish(msg.wordBreakdown!.term, 0.7)}
                            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-mono text-[10px] font-bold cursor-pointer tabular-nums"
                            title="0.7x 慢速拆解發音"
                          >
                            0.7x
                          </button>
                        </div>
                      </div>

                      {/* 1. Elementary Syllable / Root Breakdown */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-mono font-black text-cyan-300 flex items-center gap-1">
                          <Scissors className="w-3 h-3" />
                          <span>國小拆解法（音節 / 字塊拆解）</span>
                        </div>
                        <div className="flex flex-wrap items-stretch gap-1.5">
                          {msg.wordBreakdown.elementary_breakdown.map((chunk, cIdx) => (
                            <div
                              key={cIdx}
                              className="flex-1 min-w-[100px] px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700/80 space-y-0.5"
                            >
                              <div className="flex items-baseline justify-between gap-1">
                                <span className="font-mono font-black text-sm text-slate-100">
                                  {chunk.part}
                                </span>
                                <span className="text-[11px] font-bold text-amber-300">
                                  {chunk.reading}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 leading-snug">
                                {chunk.explanation}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 2. Taiwan Phonetic + Vivid Memory Story */}
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/35 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="font-black text-amber-200">台味諧音記憶法：</span>
                          <span className="font-mono font-black text-amber-300">
                            {msg.wordBreakdown.taiwan_phonetic}
                          </span>
                        </div>
                        <p className="text-xs text-amber-100/95 leading-relaxed">
                          {msg.wordBreakdown.memory_story}
                        </p>
                      </div>

                      {/* 3. Cleanroom Fab Context Short Sentence */}
                      <div className="p-2.5 rounded-xl bg-slate-900/95 border border-cyan-500/30 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono font-black text-emerald-300">
                            晶圓廠現場實戰短句
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => speakEnglish(msg.wordBreakdown!.fab_sentence_en, speechSpeed)}
                              className="px-2 py-0.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>朗讀</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => speakEnglish(msg.wordBreakdown!.fab_sentence_en, 0.72)}
                              className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono text-[10px] font-bold cursor-pointer tabular-nums"
                            >
                              0.7x
                            </button>
                            {onDecomposePhrase && (
                              <button
                                type="button"
                                onClick={() => onDecomposePhrase(msg.wordBreakdown!.fab_sentence_en)}
                                className="px-1.5 py-0.5 rounded-md bg-amber-400/15 hover:bg-amber-400/30 text-amber-300 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                title="送入完整 SVO 拆解視窗"
                              >
                                <Wand2 className="w-2.5 h-2.5" />
                                <span>進階</span>
                              </button>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="text-sm font-mono font-black text-slate-100">
                            {msg.wordBreakdown.fab_sentence_en}
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5">
                            {msg.wordBreakdown.fab_sentence_zh}
                          </div>
                          <div className="text-[11px] font-mono text-amber-200/90 mt-1">
                            諧音：{msg.wordBreakdown.fab_sentence_phonetic}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800 text-[10px] font-mono">
                          <div className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-800">
                            <span className="text-cyan-400 font-bold block">S 主角</span>
                            <span className="text-slate-200 break-words">{msg.wordBreakdown.fab_sentence_svo.subject}</span>
                          </div>
                          <div className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-800">
                            <span className="text-amber-400 font-bold block">V 動作</span>
                            <span className="text-slate-200 break-words">{msg.wordBreakdown.fab_sentence_svo.action}</span>
                          </div>
                          <div className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-800">
                            <span className="text-emerald-400 font-bold block">O 對象</span>
                            <span className="text-slate-200 break-words">{msg.wordBreakdown.fab_sentence_svo.object}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : msg.content ? (
                    <div>
                      {renderStructuredContent(msg.content)}
                      {isCurrentlyStreaming && (
                        <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-cyan-400" />
                      )}
                    </div>
                  ) : (
                    <div className="text-xs font-mono text-cyan-300">
                      正在連線晶圓教練並即時拆解回覆...
                    </div>
                  )}

                  {/* Extracted English Phrase Practice Chips (for standard prose messages) */}
                  {!msg.wordBreakdown && extractedPhrases.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-800/70 flex flex-wrap items-center gap-1.5">
                      {extractedPhrases.map((phrase, pIdx) => (
                        <div
                          key={pIdx}
                          className="inline-flex items-center gap-1 bg-slate-900 border border-slate-700/80 rounded-lg px-2 py-1 text-[11px] max-w-full"
                        >
                          <span className="font-mono font-bold text-cyan-200 truncate max-w-[180px] sm:max-w-[240px]">
                            {phrase}
                          </span>
                          <button
                            type="button"
                            onClick={() => speakEnglish(phrase, speechSpeed)}
                            className="p-0.5 text-cyan-400 hover:text-cyan-200 cursor-pointer shrink-0"
                            title={`原速朗讀「${phrase}」`}
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => speakEnglish(phrase, 0.7)}
                            className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono font-bold text-[10px] cursor-pointer shrink-0 tabular-nums"
                            title={`0.7x 慢速朗讀「${phrase}」`}
                          >
                            0.7x
                          </button>
                          {onDecomposePhrase && (
                            <button
                              type="button"
                              onClick={() => onDecomposePhrase(phrase)}
                              className="px-1.5 py-0.5 rounded bg-amber-400/15 hover:bg-amber-400/30 text-amber-300 font-bold flex items-center gap-0.5 cursor-pointer shrink-0"
                              title={`將「${phrase}」送入 SVO 拆解器`}
                            >
                              <Wand2 className="w-2.5 h-2.5" />
                              <span>拆解</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    className={`pt-1 flex items-center justify-between text-[10px] tabular-nums ${
                      msg.role === 'user'
                        ? 'text-slate-800/80 border-t border-slate-900/20'
                        : 'text-slate-500 border-t border-slate-800/80'
                    }`}
                  >
                    <span>{msg.timestamp}</span>

                    {msg.role === 'assistant' && msg.content && !isCurrentlyStreaming && (
                      <div className="flex items-center gap-2.5">
                        {msg.id === messages[messages.length - 1]?.id &&
                          messages.some((m) => m.role === 'user') && (
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => {
                              const lastUser = [...messages].reverse().find((m) => m.role === 'user');
                              if (lastUser?.content) handleSend(lastUser.content);
                            }}
                            className="text-amber-300 hover:text-amber-200 flex items-center gap-0.5 font-bold cursor-pointer transition-colors disabled:opacity-50"
                            title="重新生成上一題回覆"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>重試</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.content, msg.id)}
                          className="text-slate-400 hover:text-cyan-300 flex items-center gap-0.5 cursor-pointer transition-colors"
                          title="複製回答內容"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === msg.id ? '已複製' : '複製'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            speakEnglish(msg.content.replace(/[\u4e00-\u9fa5]/g, ''), speechSpeed)
                          }
                          className="text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5 font-bold cursor-pointer transition-colors"
                          title="朗讀英文部分"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>朗讀</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        <div ref={chatEndRef} />
      </div>

      {/* Compact Input Bar + Quick Word Decompose Bar */}
      <div className="p-2.5 border-t border-slate-800 bg-slate-950/95 shrink-0 space-y-2">
        {(showTermSuggestions || activeMode === 'word_decompose') && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
            <span className="text-amber-300 font-black shrink-0 flex items-center gap-1">
              <Scissors className="w-3 h-3" />
              一鍵拆解範例：
            </span>
            {SAMPLE_DECOMPOSE_TERMS.map((item) => (
              <button
                key={item.term}
                type="button"
                disabled={isLoading}
                onClick={() => handleWordDecompose(item.term)}
                className="px-2 py-0.5 rounded-lg bg-amber-400/12 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 font-mono font-bold whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50"
              >
                {item.term} <span className="font-sans text-slate-300 font-normal">({item.zh})</span>
              </button>
            ))}
          </div>
        )}
        {effectiveOffline && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-amber-400/30 text-amber-200 text-xs font-medium">
            <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>目前離線，連線後即可使用 AI 即時問答</span>
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              activeMode === 'word_decompose'
                ? '輸入專業術語或困難單字（例: lithography、calibration、interlock）...'
                : activeMode === 'troubleshoot'
                ? '請輸入 Error Code 或異常現象 (例: Pump Overheat)...'
                : activeMode === 'handover'
                ? '請輸入欲交接內容 (例: 更換感應器並完成校正)...'
                : '輸入專業術語點「單字拆解」，或直接詢問無塵室英文問題...'
            }
            className="flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-sans shadow-inner"
          />
          <button
            id="ai-tutor-word-decompose-btn"
            type="button"
            disabled={isLoading}
            onClick={() => handleWordDecompose()}
            className={`px-3 py-2 rounded-xl font-black transition-all cursor-pointer disabled:opacity-50 shrink-0 flex items-center gap-1 text-xs border ${
              activeMode === 'word_decompose' || input.trim()
                ? 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400/60 text-cyan-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-amber-300'
            }`}
            title="立即呼叫國小拆解法，生成台味諧音記憶法與晶圓廠情境短句"
          >
            <Scissors className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">單字拆解</span>
          </button>
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl font-black transition-all cursor-pointer disabled:opacity-50 shadow-sm shrink-0 flex items-center gap-1 text-xs"
          >
            <span>發送</span>
            <Send className="w-3.5 h-3.5 text-slate-950" />
          </button>
        </form>
      </div>
        </>
      )}
    </div>
  );
};
