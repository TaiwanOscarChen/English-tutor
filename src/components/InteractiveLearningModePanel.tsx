import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Mic,
  MicOff,
  RotateCcw,
  Shuffle,
  Users,
  Volume2,
} from 'lucide-react';
import {
  buildEnglishSkeletonHint,
  buildSwappableChunks,
  buildTapToBuildBlocks,
  compareSpokenSentence,
  inferSentenceDomain,
  SentenceDomain,
  SpeechComparisonResult,
  TapBuildBlock,
} from '../utils/interactiveChunkBuilder';
import {
  KaraokeBilingualDisplay,
  BilingualMaskMode,
} from './KaraokeBilingualDisplay';
import {
  cancelSpeech,
  speakBilingualQueue,
  speakEnglish,
  speakSingleEnglishWord,
} from '../utils/speech';
import { speechEngine, TAP_WORD_SLOW_RATE } from '../utils/speechEngine';
import { playClickSound } from '../utils/audioEffects';
import {
  recordSentenceMistake,
  recordSentenceReplay,
  recordSmoothSuccess,
} from '../utils/silentWeakPointTracker';

export type InteractiveLearningMode =
  | 'karaoke'
  | 'roleplay'
  | 'builder'
  | 'mask'
  | 'chunking';

export interface RolePlayLineInput {
  speaker: 'A' | 'B';
  speakerLabel?: string;
  en: string;
  zh: string;
}

interface InteractiveLearningModePanelProps {
  english: string;
  chinese: string;
  kk?: string;
  phonetic?: string;
  keyWordZh?: string;
  domain?: SentenceDomain;
  /** 若故事或 AOI 有雙人對話，可傳入供模式 2「角色扮演」直接接力 */
  dialogueLines?: RolePlayLineInput[];
  /** 若母元件正在播放目前句子，開啟即時同步高亮 */
  isParentPlaying?: boolean;
  /** 當使用者在詞塊造句切換替換句子時，可選同步通知外部 */
  onActiveSentencePreview?: (en: string, zh: string) => void;
  className?: string;
}

const MODE_TABS: Array<{
  id: InteractiveLearningMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'karaoke', label: '同步精聽', icon: Headphones },
  { id: 'roleplay', label: '角色扮演', icon: Users },
  { id: 'builder', label: '拼句積木', icon: Blocks },
  { id: 'mask', label: '遮罩自測', icon: EyeOff },
  { id: 'chunking', label: '詞塊造句', icon: Shuffle },
];

function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  );
}

export const InteractiveLearningModePanel: React.FC<
  InteractiveLearningModePanelProps
> = ({
  english,
  chinese,
  kk,
  phonetic,
  keyWordZh,
  domain,
  dialogueLines,
  isParentPlaying = false,
  onActiveSentencePreview,
  className = '',
}) => {
  const [mode, setMode] = useState<InteractiveLearningMode>('karaoke');
  const [maskMode, setMaskMode] = useState<BilingualMaskMode>('all');

  // 模式 2：角色扮演接力狀態
  const [rolePhase, setRolePhase] = useState<
    'idle' | 'speaking_a' | 'user_turn' | 'speaking_b' | 'done'
  >('idle');
  const [roleCountdown, setRoleCountdown] = useState<number>(3);
  const [roleHideKeywords, setRoleHideKeywords] = useState<boolean>(false);
  const roleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const roleRunTokenRef = useRef<number>(0);

  // 模式 3：拼句積木狀態
  const { ordered: orderedBlocks, shuffled: shuffledBlocks } = useMemo(
    () => buildTapToBuildBlocks(english),
    [english]
  );
  const [placedBlockIds, setPlacedBlockIds] = useState<string[]>([]);
  const [wrongBlockId, setWrongBlockId] = useState<string | null>(null);
  const [builderSolved, setBuilderSolved] = useState<boolean>(false);
  const hadBuilderMistakeRef = useRef<boolean>(false);

  // 模式 5：詞塊替換造句狀態
  const resolvedDomain = useMemo(
    () => inferSentenceDomain(english, chinese, domain),
    [english, chinese, domain]
  );
  const chunkModel = useMemo(
    () => buildSwappableChunks(english, chinese, resolvedDomain),
    [english, chinese, resolvedDomain]
  );
  const [activeSwapId, setActiveSwapId] = useState<string | null>(null);

  // 可選免費語音辨識（Feature Detection：不支援時完全隱藏不報錯）
  const speechRecSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const [isListeningRec, setIsListeningRec] = useState(false);
  const [recTranscript, setRecTranscript] = useState<string>('');
  const [recResult, setRecResult] = useState<SpeechComparisonResult | null>(null);
  const recInstanceRef = useRef<any>(null);

  // 切換句子時重置互動練習狀態
  useEffect(() => {
    roleRunTokenRef.current += 1;
    if (roleTimerRef.current) {
      clearInterval(roleTimerRef.current);
      roleTimerRef.current = null;
    }
    setRolePhase('idle');
    setRoleCountdown(3);
    setPlacedBlockIds([]);
    setWrongBlockId(null);
    setBuilderSolved(false);
    hadBuilderMistakeRef.current = false;
    setActiveSwapId(null);
    setRecTranscript('');
    setRecResult(null);
    if (recInstanceRef.current) {
      try {
        recInstanceRef.current.stop();
      } catch {}
      recInstanceRef.current = null;
      setIsListeningRec(false);
    }
  }, [english, chinese]);

  useEffect(() => {
    return () => {
      roleRunTokenRef.current += 1;
      if (roleTimerRef.current) {
        clearInterval(roleTimerRef.current);
        roleTimerRef.current = null;
      }
      if (recInstanceRef.current) {
        try {
          recInstanceRef.current.stop();
        } catch {}
      }
    };
  }, []);

  // 組合角色扮演 A / B 兩句（若未傳入雙人對話，依當前語境自動搭配真實現場問答）
  const rolePair = useMemo<{ lineA: RolePlayLineInput; lineB: RolePlayLineInput }>(() => {
    if (dialogueLines && dialogueLines.length >= 2) {
      return {
        lineA: dialogueLines[0],
        lineB: dialogueLines[1],
      };
    }
    if (resolvedDomain === 'fab') {
      return {
        lineA: {
          speaker: 'A',
          speakerLabel: '領班 / 廠區夥伴 (A)',
          en: 'Hey, what should we do on this station right now?',
          zh: '嘿，我們現在這台機台要先處理哪一步？',
        },
        lineB: {
          speaker: 'B',
          speakerLabel: '你來回應 (B)',
          en: english,
          zh: chinese,
        },
      };
    }
    if (resolvedDomain === 'hobby') {
      return {
        lineA: {
          speaker: 'A',
          speakerLabel: '同好夥伴 (A)',
          en: 'Looks good! What is our next move?',
          zh: '看起來不錯耶！我們下一步要怎麼做？',
        },
        lineB: {
          speaker: 'B',
          speakerLabel: '你來回應 (B)',
          en: english,
          zh: chinese,
        },
      };
    }
    return {
      lineA: {
        speaker: 'A',
        speakerLabel: '對話對象 (A)',
        en: 'Could you tell me what we need to do next?',
        zh: '可以跟我說我們接下來要怎麼做嗎？',
      },
      lineB: {
        speaker: 'B',
        speakerLabel: '你來回應 (B)',
        en: english,
        zh: chinese,
      },
    };
  }, [dialogueLines, resolvedDomain, english, chinese]);

  const roleBSkeleton = useMemo(
    () => buildEnglishSkeletonHint(rolePair.lineB.en),
    [rolePair.lineB.en]
  );

  // 模式 2：開始 A → 3 秒輪到你 → B 解答接力
  const startRolePlayRelay = () => {
    playClickSound();
    const token = ++roleRunTokenRef.current;
    if (roleTimerRef.current) {
      clearInterval(roleTimerRef.current);
      roleTimerRef.current = null;
    }
    cancelSpeech();
    setRolePhase('speaking_a');
    setRoleCountdown(3);

    const liveRate = speechEngine.getSpeechRate();
    const { promise } = speakBilingualQueue([
      {
        text: rolePair.lineA.en,
        lang: 'en-US',
        rate: liveRate,
        speakerRole: 'A',
        pauseAfterMs: 350,
      },
      {
        text: rolePair.lineA.zh,
        lang: 'zh-TW',
        pauseAfterMs: 250,
      },
    ]);

    promise.then((ok) => {
      if (!ok || token !== roleRunTokenRef.current) return;
      setRolePhase('user_turn');
      let remaining = 3;
      setRoleCountdown(remaining);
      roleTimerRef.current = setInterval(() => {
        if (token !== roleRunTokenRef.current) {
          if (roleTimerRef.current) clearInterval(roleTimerRef.current);
          return;
        }
        remaining -= 1;
        if (remaining > 0) {
          setRoleCountdown(remaining);
        } else {
          if (roleTimerRef.current) {
            clearInterval(roleTimerRef.current);
            roleTimerRef.current = null;
          }
          setRoleCountdown(0);
          setRolePhase('speaking_b');
          const { promise: pB } = speakBilingualQueue([
            {
              text: rolePair.lineB.en,
              lang: 'en-US',
              rate: speechEngine.getSpeechRate(),
              speakerRole: 'B',
              pauseAfterMs: 400,
            },
            {
              text: rolePair.lineB.zh,
              lang: 'zh-TW',
              pauseAfterMs: 180,
            },
          ]);
          pB.then(() => {
            if (token === roleRunTokenRef.current) {
              setRolePhase('done');
              recordSmoothSuccess(english);
            }
          });
        }
      }, 1000);
    });
  };

  // 模式 3：點擊拼句積木
  const handleBlockTap = (block: TapBuildBlock) => {
    if (builderSolved || placedBlockIds.includes(block.id)) return;
    playClickSound();
    // 每按一塊立刻唸出該詞塊的 0.65x 清晰發音
    const firstWord = block.text.split(/\s+/)[0] || block.text;
    if (block.text.includes(' ')) {
      speakEnglish(block.text, TAP_WORD_SLOW_RATE);
    } else {
      speakSingleEnglishWord(firstWord, TAP_WORD_SLOW_RATE);
    }

    const expectedNext = orderedBlocks[placedBlockIds.length];
    if (expectedNext && block.orderIndex === expectedNext.orderIndex) {
      const nextIds = [...placedBlockIds, block.id];
      setPlacedBlockIds(nextIds);
      setWrongBlockId(null);

      if (nextIds.length === orderedBlocks.length) {
        setBuilderSolved(true);
        if (!hadBuilderMistakeRef.current) {
          recordSmoothSuccess(english);
        }
        // 拼完立刻以全站舒適語速（預設 0.75x）朗讀完整英中解析
        setTimeout(() => {
          speakBilingualQueue([
            {
              text: english,
              lang: 'en-US',
              rate: speechEngine.getSpeechRate(),
              pauseAfterMs: 400,
            },
            {
              text: chinese,
              lang: 'zh-TW',
              pauseAfterMs: 150,
            },
          ]);
        }, 280);
      }
    } else {
      // 溫和輕微閃動提醒，零懲罰、不扣分，背景無感記錄弱點權重
      hadBuilderMistakeRef.current = true;
      recordSentenceMistake(english);
      setWrongBlockId(block.id);
      setTimeout(() => {
        setWrongBlockId((prev) => (prev === block.id ? null : prev));
      }, 450);
    }
  };

  // 模式 5：目前套用的詞塊造句內容
  const activeSwapOption = useMemo(
    () => chunkModel.swaps.find((s) => s.id === activeSwapId) || null,
    [chunkModel.swaps, activeSwapId]
  );
  const currentChunkEn = activeSwapOption ? activeSwapOption.fullEn : chunkModel.originalFullEn;
  const currentChunkZh = activeSwapOption ? activeSwapOption.fullZh : chunkModel.originalFullZh;

  const handleSelectChunkSwap = (swapId: string | null) => {
    playClickSound();
    setActiveSwapId(swapId);
    const chosen = swapId ? chunkModel.swaps.find((s) => s.id === swapId) : null;
    const nextEn = chosen ? chosen.fullEn : chunkModel.originalFullEn;
    const nextZh = chosen ? chosen.fullZh : chunkModel.originalFullZh;
    onActiveSentencePreview?.(nextEn, nextZh);
    speakBilingualQueue([
      {
        text: nextEn,
        lang: 'en-US',
        rate: speechEngine.getSpeechRate(),
        pauseAfterMs: 400,
      },
      {
        text: nextZh,
        lang: 'zh-TW',
        pauseAfterMs: 120,
      },
    ]);
  };

  // 可選免費語音辨識（按一下開口唸）
  const activeTargetForRec = mode === 'chunking' ? currentChunkEn : english;
  const handleToggleSpeechRecognition = () => {
    if (!speechRecSupported) return;
    playClickSound();
    if (isListeningRec && recInstanceRef.current) {
      try {
        recInstanceRef.current.stop();
      } catch {}
      setIsListeningRec(false);
      return;
    }

    cancelSpeech();
    const SpeechRecCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecCtor) return;

    try {
      const recognition = new SpeechRecCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recInstanceRef.current = recognition;
      setIsListeningRec(true);
      setRecTranscript('');

      recognition.onresult = (event: any) => {
        const transcript = String(event?.results?.[0]?.[0]?.transcript || '').trim();
        setRecTranscript(transcript);
        if (transcript) {
          const cmp = compareSpokenSentence(activeTargetForRec, transcript);
          setRecResult(cmp);
          if (cmp.scorePct < 70) {
            recordSentenceMistake(activeTargetForRec);
          } else if (cmp.scorePct >= 85) {
            recordSmoothSuccess(activeTargetForRec);
          }
        }
        setIsListeningRec(false);
      };
      recognition.onerror = () => {
        setIsListeningRec(false);
      };
      recognition.onend = () => {
        setIsListeningRec(false);
      };
      recognition.start();
    } catch {
      setIsListeningRec(false);
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {/* 精簡單排 5 模式切換列（每顆單一 Lucide SVG 圖示 + 4 字標籤，零雙圖標） */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          role="tablist"
          aria-label="多元互動學習模式"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/90 border border-slate-800 overflow-x-auto max-w-full"
        >
          {MODE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  playClickSound();
                  setMode(tab.id);
                  if (tab.id === 'mask' && maskMode === 'all') {
                    setMaskMode('hide-zh');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 右側快速控制：遮罩模式 3 段切換 OR 免費開口唸按鈕 */}
        <div className="flex items-center gap-1.5">
          {mode === 'mask' && (
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
              {(
                [
                  { id: 'all', label: '全顯示' },
                  { id: 'hide-zh', label: '遮中文' },
                  { id: 'hide-en', label: '遮英文' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setMaskMode(opt.id);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-black transition-colors cursor-pointer ${
                    maskMode === opt.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {speechRecSupported && (
            <button
              type="button"
              onClick={handleToggleSpeechRecognition}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-black border transition-colors cursor-pointer ${
                isListeningRec
                  ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                  : 'bg-slate-900 text-emerald-300 border-emerald-500/40 hover:bg-slate-800'
              }`}
              title="使用瀏覽器免費語音辨識核對發音"
            >
              {isListeningRec ? (
                <MicOff className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Mic className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isListeningRec ? '聆聽中…' : '按一下開口唸'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 模式 1：卡拉 OK 雙語同步精聽 & 模式 4：遮罩回想自測 */}
      {(mode === 'karaoke' || mode === 'mask') && (
        <KaraokeBilingualDisplay
          english={english}
          chinese={chinese}
          kk={kk}
          phonetic={phonetic}
          keyWordZh={keyWordZh}
          maskMode={mode === 'mask' ? maskMode : 'all'}
          forceActive={isParentPlaying}
          size="stage"
        />
      )}

      {/* 模式 2：角色扮演接力 (Role-Play) */}
      {mode === 'roleplay' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={startRolePlayRelay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>{rolePhase === 'idle' ? '開始雙人接力' : '重新接力一次'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setRoleHideKeywords((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:text-white text-xs font-bold cursor-pointer"
            >
              {roleHideKeywords ? (
                <Eye className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
              )}
              <span>{roleHideKeywords ? '遮關鍵字考自己' : '全顯示跟讀'}</span>
            </button>
          </div>

          {/* 角色 A（系統唸出） */}
          <div
            className={`rounded-xl p-3 border transition-all ${
              rolePhase === 'speaking_a'
                ? 'bg-cyan-500/15 border-cyan-400 shadow-sm'
                : 'bg-slate-900/70 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-black text-cyan-300">
                {rolePair.lineA.speakerLabel || '系統角色 A'}
              </span>
              {rolePhase === 'speaking_a' && (
                <span className="px-2 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[10px] font-black">
                  系統朗讀中
                </span>
              )}
            </div>
            <KaraokeBilingualDisplay
              english={rolePair.lineA.en}
              chinese={rolePair.lineA.zh}
              forceActive={rolePhase === 'speaking_a'}
              size="compact"
            />
          </div>

          {/* 角色 B（輪到使用者唸 → 3 秒倒數 → 系統解答驗證） */}
          <div
            className={`rounded-xl p-3 border transition-all ${
              rolePhase === 'user_turn'
                ? 'bg-amber-500/15 border-amber-400 shadow-sm'
                : rolePhase === 'speaking_b'
                ? 'bg-emerald-500/15 border-emerald-400 shadow-sm'
                : 'bg-slate-900/70 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-black text-amber-300">
                {rolePair.lineB.speakerLabel || '你的角色 B'}
              </span>
              {rolePhase === 'user_turn' && (
                <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-black tabular-nums">
                  換你開口唸 · {roleCountdown}s
                </span>
              )}
              {rolePhase === 'speaking_b' && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-slate-950 text-[10px] font-black">
                  解答驗證朗讀中
                </span>
              )}
              {rolePhase === 'done' && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-black">
                  本輪接力完成
                </span>
              )}
            </div>

            {roleHideKeywords && rolePhase !== 'speaking_b' && rolePhase !== 'done' ? (
              <div className="space-y-1.5">
                <div className="font-en text-lg sm:text-xl font-black text-amber-200 tracking-wide">
                  {roleBSkeleton}
                </div>
                <div className="text-sm font-bold text-slate-200">{rolePair.lineB.zh}</div>
              </div>
            ) : (
              <KaraokeBilingualDisplay
                english={rolePair.lineB.en}
                chinese={rolePair.lineB.zh}
                forceActive={rolePhase === 'speaking_b'}
                size="compact"
              />
            )}
          </div>
        </div>
      )}

      {/* 模式 3：拼句積木 (Tap-to-Build) */}
      {mode === 'builder' && (
        <div className="space-y-3">
          {/* 中文提示 + 聽發音提示 + 重置 */}
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-slate-400">依中文意思點選下方積木拼出句子</div>
              <div className="text-base sm:text-lg font-black text-amber-200">{chinese}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  recordSentenceReplay(english);
                  speakEnglish(english, TAP_WORD_SLOW_RATE);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-black cursor-pointer"
                title="聽 0.65x 提示發音"
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>聽提示</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setPlacedBlockIds([]);
                  setWrongBlockId(null);
                  setBuilderSolved(false);
                  hadBuilderMistakeRef.current = false;
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                title="重新拼句"
                aria-label="重新拼句"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 拼句進度區 */}
          <div
            className={`min-h-[54px] rounded-xl border-2 border-dashed p-2.5 flex flex-wrap items-center gap-2 transition-colors ${
              builderSolved
                ? 'border-emerald-400 bg-emerald-500/10'
                : 'border-slate-700 bg-slate-950/70'
            }`}
          >
            {placedBlockIds.length === 0 ? (
              <span className="text-xs text-slate-500 font-bold">
                點擊下方任一積木開始拼句（每按一塊都會朗讀發音）…
              </span>
            ) : (
              placedBlockIds.map((id) => {
                const blk = orderedBlocks.find((b) => b.id === id);
                if (!blk) return null;
                return (
                  <span
                    key={id}
                    className="font-en px-3 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-sm sm:text-base font-black"
                  >
                    {blk.text}
                  </span>
                );
              })
            )}
          </div>

          {/* 打散的大顆詞塊按鈕 */}
          {!builderSolved ? (
            <div className="flex flex-wrap gap-2">
              {shuffledBlocks.map((block) => {
                const used = placedBlockIds.includes(block.id);
                const isWrong = wrongBlockId === block.id;
                return (
                  <button
                    key={block.id}
                    type="button"
                    disabled={used}
                    onClick={() => handleBlockTap(block)}
                    className={`font-en px-3.5 py-2.5 rounded-xl text-sm sm:text-base font-black border transition-all ${
                      used
                        ? 'opacity-25 bg-slate-900 border-slate-800 text-slate-500 cursor-default'
                        : isWrong
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 translate-x-1 cursor-pointer'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 hover:border-amber-400/70 text-white cursor-pointer active:scale-95'
                    }`}
                  >
                    {block.text}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/60 px-3 py-2.5 space-y-2">
              <div className="flex items-center gap-1.5 text-emerald-300 text-xs font-black">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>拼句完成！已自動播放完整雙語發音</span>
              </div>
              <KaraokeBilingualDisplay
                english={english}
                chinese={chinese}
                kk={kk}
                phonetic={phonetic}
                size="compact"
              />
            </div>
          )}
        </div>
      )}

      {/* 模式 5：詞塊替換造句 (Chunking，嚴格遵守 domain 隔離) */}
      {mode === 'chunking' && (
        <div className="space-y-3">
          {/* 彩色結構標示 */}
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-black">
            <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 font-en">
              [結構塊] {chunkModel.headEn}
            </span>
            <span className="text-slate-500">+</span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/50 text-amber-200 font-en">
              [情境塊] {activeSwapOption ? activeSwapOption.en : chunkModel.tailEn}
            </span>
          </div>

          {/* 即時更新的雙語同步主顯示 */}
          <KaraokeBilingualDisplay
            english={currentChunkEn}
            chinese={currentChunkZh}
            size="stage"
          />

          {/* 一鍵替換情境詞塊 */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-slate-400">
              點選下方同情境詞塊，立即換句並同步唸出新中英文：
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSelectChunkSwap(null)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-colors cursor-pointer ${
                  activeSwapId === null
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-amber-400/60'
                }`}
              >
                原句：{chunkModel.tailEn.replace(/[.!?]+$/, '')}
              </button>
              {chunkModel.swaps.map((opt) => {
                const selected = activeSwapId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectChunkSwap(opt.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                        : 'bg-slate-900 text-slate-100 border-slate-700 hover:border-cyan-400/60'
                    }`}
                  >
                    <span className="font-en">{opt.en}</span>
                    <span className="ml-1.5 opacity-80">({opt.zh})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 可選免費語音辨識核對結果（綠字命中／黃字提醒＋0.65x 慢速重播） */}
      {speechRecSupported && recResult && (
        <div className="rounded-xl bg-slate-950/90 border border-slate-800 px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-black text-slate-200">
              發音比對完成：
              <span
                className={
                  recResult.scorePct >= 75 ? 'text-emerald-300 ml-1' : 'text-amber-300 ml-1'
                }
              >
                {recResult.matchedCount}/{recResult.totalCount} 字清晰命中 ({recResult.scorePct}%)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                speakEnglish(activeTargetForRec, TAP_WORD_SLOW_RATE);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer"
            >
              <Volume2 className="w-3 h-3 shrink-0" />
              <span>0.65x 慢速再聽一次</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 font-en text-sm font-black">
            {recResult.words.map((w, i) => (
              <span
                key={i}
                className={`px-2 py-0.5 rounded-md ${
                  w.matched
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                }`}
              >
                {w.token}
              </span>
            ))}
          </div>
          {recTranscript && (
            <div className="text-[11px] text-slate-400">
              辨識到語音：<span className="font-en text-slate-300">{recTranscript}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
