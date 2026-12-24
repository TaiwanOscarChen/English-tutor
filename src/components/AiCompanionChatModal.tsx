import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Volume2,
  Send,
  Sparkles,
  MessageCircle,
  Utensils,
  Anchor,
  MapPin,
  Cpu,
  RotateCcw,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import {
  AiChatReplyOption,
  AiChatScenarioId,
  getAiDailyQuotaStatus,
  sendAiCompanionChat,
} from '../services/aiService';
import { speechEngine, useKaraokeSync } from '../utils/speechEngine';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  en: string;
  zh?: string;
  encouragementZh?: string;
  naturalFixEn?: string;
  naturalFixZh?: string;
  source?: 'gemini' | 'cache' | 'offline_fallback';
}

interface ScenarioConfig {
  id: AiChatScenarioId;
  label: string;
  icon: React.FC<{ className?: string }>;
  openingEn: string;
  openingZh: string;
  initialOptions: AiChatReplyOption[];
}

const CHAT_SCENARIOS: readonly ScenarioConfig[] = [
  {
    id: 'night_market',
    label: '夜市點餐',
    icon: Utensils,
    openingEn: 'Hi! What would you like?',
    openingZh: '哈囉！今天想點什麼？',
    initialOptions: [
      { en: 'Crispy chicken, not spicy.', zh: '鹹酥雞一份，不要辣。' },
      { en: 'One iced tea, less ice.', zh: '一杯冰紅茶，少冰。' },
      { en: 'How much is this?', zh: '請問這個多少錢？' },
    ],
  },
  {
    id: 'fishing_shop',
    label: '逛釣具店',
    icon: Anchor,
    openingEn: 'Welcome! Fishing today?',
    openingZh: '歡迎光臨！今天要去釣魚嗎？',
    initialOptions: [
      { en: 'Yes! I need fishing line.', zh: '對！我要買釣線。' },
      { en: 'Any bait for big fish?', zh: '有釣大魚的魚餌嗎？' },
      { en: 'Show me small hooks.', zh: '請給我看小魚鉤。' },
    ],
  },
  {
    id: 'directions',
    label: '路邊問路',
    icon: MapPin,
    openingEn: 'Hi! Need some help?',
    openingZh: '嗨！需要幫忙嗎？',
    initialOptions: [
      { en: 'Where is the station?', zh: '請問車站在哪裡？' },
      { en: 'Where is the restroom?', zh: '請問洗手間在哪裡？' },
      { en: 'Is it far from here?', zh: '離這裡會很遠嗎？' },
    ],
  },
  {
    id: 'fab_engineer',
    label: '廠區對機台',
    icon: Cpu,
    openingEn: 'Hi! Is this tool ready?',
    openingZh: '嗨！這台機台準備好了嗎？',
    initialOptions: [
      { en: 'Wait five minutes, please.', zh: '請等我五分鐘。' },
      { en: 'I am checking the sensor.', zh: '我正在檢查感測器。' },
      { en: 'Yes! All looks normal.', zh: '好了！目前都正常。' },
    ],
  },
];

export interface AiCompanionChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  speechSpeed: number;
  initialScenario?: AiChatScenarioId;
}

export const AiCompanionChatModal: React.FC<AiCompanionChatModalProps> = ({
  isOpen,
  onClose,
  speechSpeed,
  initialScenario = 'night_market',
}) => {
  const [scenarioId, setScenarioId] = useState<AiChatScenarioId>(initialScenario);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [replyBubbles, setReplyBubbles] = useState<AiChatReplyOption[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [quotaRemaining, setQuotaRemaining] = useState(() => getAiDailyQuotaStatus().remaining);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const karaoke = useKaraokeSync();

  const initScenario = (id: AiChatScenarioId) => {
    const cfg = CHAT_SCENARIOS.find((s) => s.id === id) || CHAT_SCENARIOS[0];
    setScenarioId(cfg.id);
    setMessages([
      {
        id: `open-${Date.now()}`,
        role: 'assistant',
        en: cfg.openingEn,
        zh: cfg.openingZh,
      },
    ]);
    setReplyBubbles(cfg.initialOptions);
    setInputText('');
    setQuotaRemaining(getAiDailyQuotaStatus().remaining);
  };

  useEffect(() => {
    if (!isOpen) return;
    initScenario(scenarioId);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        speechEngine.cancel();
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('keydown', onEsc);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isOpen]);

  if (!isOpen) return null;

  const speakLine = (text: string) => {
    playClickSound();
    void speechEngine.speak(text, { lang: 'en-US', rate: speechSpeed });
  };

  const handleSend = async (rawText: string, zhHint?: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;
    playClickSound();

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      en: trimmed,
      zh: zhHint,
    };
    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setInputText('');
    setIsSending(true);

    try {
      const reply = await sendAiCompanionChat({
        scenario: scenarioId,
        userMessage: trimmed,
        history: nextHistory.map((m) => ({ role: m.role, en: m.en })),
        turnIndex: Math.floor(nextHistory.length / 2),
      });

      const assistantTurn: ChatTurn = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        en: reply.aiReplyEn,
        zh: reply.aiReplyZh,
        encouragementZh: reply.encouragementZh,
        naturalFixEn: reply.naturalFixEn,
        naturalFixZh: reply.naturalFixZh,
        source: reply.source,
      };
      setMessages((prev) => [...prev, assistantTurn]);
      setReplyBubbles(reply.suggestedReplies);
      setQuotaRemaining(getAiDailyQuotaStatus().remaining);
      playSuccessChime();
      void speechEngine.speak(reply.aiReplyEn, { lang: 'en-US', rate: speechSpeed });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      data-testid="ai-companion-chat-modal"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/85 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI 情境聊天陪練"
    >
      <div className="w-full max-w-2xl h-[92dvh] sm:h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F172A] border border-slate-800 shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-800/90 flex items-center justify-between gap-3 bg-[#0B1120]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-base sm:text-lg font-bold text-white">
              <MessageCircle className="w-5 h-5 text-amber-400 shrink-0" />
              <span>AI 聊天陪練</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              零壓力短句互動 · 不會打字直接點下方氣泡就能聊完全場 · 今日免費 AI 剩餘 {quotaRemaining} 次
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                initScenario(scenarioId);
              }}
              title="重新開始這場對話"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                speechEngine.cancel();
                onClose();
              }}
              aria-label="關閉聊天陪練"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scenario Selector */}
        <div className="shrink-0 px-4 py-3 border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto bg-slate-950/60">
          {CHAT_SCENARIOS.map((sc) => {
            const Icon = sc.icon;
            const active = sc.id === scenarioId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  initScenario(sc.id);
                }}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{sc.label}</span>
              </button>
            );
          })}
        </div>

        {/* Chat Stream */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {messages.map((turn) => {
            const isUser = turn.role === 'user';
            const isCurrentlySpeaking =
              karaoke.isSpeaking && karaoke.text.trim().toLowerCase() === turn.en.trim().toLowerCase();

            return (
              <div
                key={turn.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1.5`}
              >
                {!isUser && turn.encouragementZh && (
                  <div className="max-w-[90%] text-xs text-emerald-300 flex items-start gap-1.5 px-1">
                    <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>{turn.encouragementZh}</span>
                  </div>
                )}

                {!isUser && turn.naturalFixEn && (
                  <div className="max-w-[90%] rounded-xl bg-amber-400/10 border border-amber-400/30 px-3.5 py-2 space-y-1">
                    <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>老外更常這樣講</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-en text-sm sm:text-base font-bold text-white">
                        {turn.naturalFixEn}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakLine(turn.naturalFixEn!)}
                        aria-label="聽道地說法"
                        className="min-w-[36px] min-h-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                    {turn.naturalFixZh && (
                      <div className="text-xs text-slate-300">{turn.naturalFixZh}</div>
                    )}
                  </div>
                )}

                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 border space-y-1.5 ${
                    isUser
                      ? 'bg-cyan-500/15 border-cyan-500/40 text-white'
                      : isCurrentlySpeaking
                      ? 'bg-slate-900 border-amber-400 text-white shadow-md'
                      : 'bg-slate-900/95 border-slate-800 text-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-en text-lg sm:text-xl font-bold leading-snug tracking-tight">
                      {turn.en}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakLine(turn.en)}
                      aria-label="播放這句英文"
                      className="min-w-[38px] min-h-[38px] rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-amber-300 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  {turn.zh && (
                    <div className="text-sm sm:text-base text-slate-300 leading-relaxed">
                      {turn.zh}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-center gap-2 text-sm text-slate-400 px-1">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              <span>AI 夥伴正在回覆中…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Beginner 1-Tap Reply Bubbles + Optional Free Input */}
        <div className="shrink-0 border-t border-slate-800 bg-[#0B1120] p-4 pb-[max(16px,env(safe-area-inset-bottom))] space-y-3">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-400">
              不知道怎麼回？點一顆氣泡直接開口接話（點喇叭可先試聽）
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {replyBubbles.map((opt, idx) => (
                <div
                  key={`${opt.en}-${idx}`}
                  className="flex items-stretch rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-400/60 transition-colors overflow-hidden"
                >
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => handleSend(opt.en, opt.zh)}
                    className="flex-1 min-h-[48px] px-3 py-2 text-left cursor-pointer disabled:opacity-50"
                  >
                    <div className="font-en text-sm font-bold text-white leading-snug">
                      {opt.en}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 leading-snug">{opt.zh}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakLine(opt.en)}
                    aria-label={`先試聽 ${opt.en}`}
                    className="w-11 border-l border-slate-800 bg-slate-950/70 hover:bg-slate-800 text-amber-300 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend(inputText);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="也可以自己打英文或中文試試看（打錯也沒關係）…"
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-slate-900 border border-slate-800 focus:border-amber-400/70 focus:outline-none text-sm text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isSending}
              className="min-w-[48px] min-h-[48px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline text-sm">送出</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
