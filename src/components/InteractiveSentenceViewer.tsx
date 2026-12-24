import React, { useState, useRef, useEffect, useImperativeHandle } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, Info, Volume2, Copy, Check, ExternalLink, Eye, RotateCw } from 'lucide-react';
import { lookupWordDefinitionWithContext, WordDefinition, getWordKKPhonetic } from '../utils/wordDictionary';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { getStressedSyllableParts } from '../utils/syllableStress';
import { shouldLinkWords, isWeakFormWord } from '../utils/linkingHelper';
import {
  speakSingleEnglishWord,
  speakSyllableBreakdown,
  speakEnglish,
  speakChinese,
  stopAllSpeech,
  beginSpeechSession,
  isSpeechSessionActive,
  useSpeechQueue,
  globalAudioScheduler,
  cleanEnglishText,
  SpeechProgressPayload
} from '../utils/speech';
import {
  playSnap,
  getStoredLinkingHints,
  LINKING_HINTS_CHANGED_EVENT
} from '../utils/uiSound';
import { TiltCard } from './TiltCard';
import { DualCodingIcon } from './DualCodingIcon';
import { buildCodeSwitchingBridge, getDualWorldWordUsage } from '../utils/bilingualBridgeEngine';
import { WordVariationCard } from './WordVariationCard';
import { WordFamilyCard } from './WordFamilyCard';

export type AnnotationLevel = 'full' | 'kk' | 'raw';

export interface InteractiveSentenceViewerHandle {
  toggleStepReading: () => void;
  isStepReading: () => boolean;
}

interface InteractiveSentenceViewerProps {
  sentence: string;
  chinese?: string;
  phonetic?: string;
  mandarinPhonetic?: string;
  components?: {
    subject: string;
    action: string;
    bridge?: string;
    object: string;
  };
  highlightSvo?: 'subject' | 'action' | 'bridge' | 'object' | null;
  onSelectSvoRole?: (role: 'subject' | 'action' | 'bridge' | 'object' | null) => void;
  activeReadingWordIndex?: number | null;
  speechSpeed?: number;
  highlightWords?: string[];
  className?: string;
  compact?: boolean;
  annotationLevel?: AnnotationLevel;
  onStepReadingChange?: (active: boolean) => void;
  onFlipRevealSpeak?: () => void;
  enableFlipSelfTest?: boolean;
  showInlineChinese?: boolean;
}

export const InteractiveSentenceViewer = React.forwardRef<
  InteractiveSentenceViewerHandle,
  InteractiveSentenceViewerProps
>(({
  sentence,
  chinese,
  phonetic,
  components,
  highlightSvo,
  onSelectSvoRole,
  activeReadingWordIndex = null,
  speechSpeed = 0.75,
  className = '',
  annotationLevel = 'full',
  onStepReadingChange,
  onFlipRevealSpeak,
  enableFlipSelfTest = true,
  showInlineChinese = false,
}, ref) => {
  const [selectedWord, setSelectedWord] = useState<WordDefinition | null>(null);
  const [activeWordIndex, setActiveWordIndex] = useState<number | null>(null);
  const [isStepReading, setIsStepReading] = useState<boolean>(false);
  const [copiedWordCard, setCopiedWordCard] = useState<boolean>(false);
  const [showLinking, setShowLinking] = useState<boolean>(() => getStoredLinkingHints());
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [wordFlipMode, setWordFlipMode] = useState<boolean>(false);
  const [flippedWordIndices, setFlippedWordIndices] = useState<Record<number, boolean>>({});
  const [showCodeSwitchBridge, setShowCodeSwitchBridge] = useState<boolean>(false);
  const [rippleState, setRippleState] = useState<{ index: number; seq: number } | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const rippleTimerRef = useRef<number | null>(null);
  const stepSessionRef = useRef<number>(0);
  const localSpeechTokenRef = useRef<number>(0);
  const isStartingStepRef = useRef<boolean>(false);

  // Sync linking hints toggle from top-right Preferences Drawer
  useEffect(() => {
    const syncLinking = () => setShowLinking(getStoredLinkingHints());
    window.addEventListener(LINKING_HINTS_CHANGED_EVENT, syncLinking);
    window.addEventListener('storage', syncLinking);
    return () => {
      window.removeEventListener(LINKING_HINTS_CHANGED_EVENT, syncLinking);
      window.removeEventListener('storage', syncLinking);
    };
  }, []);

  const {
    isPlaying: isQueuePlaying,
    currentTask,
    wordIndex: queueWordIndex
  } = useSpeechQueue();

  // Notify parent when step reading state changes (for synchronized right-side chunk glow)
  useEffect(() => {
    onStepReadingChange?.(isStepReading);
  }, [isStepReading, onStepReadingChange]);

  // Stop step reading & clear active word indicator immediately if sentence changes, unmounts, or speech is interrupted globally
  useEffect(() => {
    setIsFlipped(false);
    setFlippedWordIndices({});
    setSelectedWord(null);
    const handleSpeechInterrupted = () => {
      if (isStartingStepRef.current) return;
      stepSessionRef.current += 1;
      localSpeechTokenRef.current = -1;
      setIsStepReading(false);
      setActiveWordIndex(null);
    };
    window.addEventListener('fse-speech-interrupted', handleSpeechInterrupted);
    return () => {
      window.removeEventListener('fse-speech-interrupted', handleSpeechInterrupted);
      stepSessionRef.current += 1;
      localSpeechTokenRef.current = -1;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      if (rippleTimerRef.current !== null) {
        window.clearTimeout(rippleTimerRef.current);
        rippleTimerRef.current = null;
      }
      setIsStepReading(false);
      setActiveWordIndex(null);
    };
  }, [sentence]);

  // Escape dismisses open word detail card
  useEffect(() => {
    if (!selectedWord) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleCloseWordModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedWord]);

  // Helper to strip Chinese/emoji annotations from component strings
  const stripComponentAnnotations = (raw?: string) => {
    if (!raw) return '';
    return raw
      .replace(/\s*[\(（\[【\{][^\)）\]\}]*[\)）\]\}]/g, '')
      .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
      .replace(/[\u4e00-\u9fa5]/g, '')
      .replace(/[.,!?;:]+$/g, '')
      .trim()
      .toLowerCase();
  };

  // 將句子拆分為單字與標點符號 token，並對齊整句音標分段與 SVO 角色
  const tokens = React.useMemo(() => {
    if (!sentence) return [];
    const phoneticSegments = phonetic
      ? phonetic
          .replace(/^【\s*|\s*】$/g, '')
          .split(/[｜|]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const subjWords = stripComponentAnnotations(components?.subject).split(/\s+/).filter(Boolean);
    const actWords = stripComponentAnnotations(components?.action).split(/\s+/).filter(Boolean);
    const bridgeWords = stripComponentAnnotations(components?.bridge || '').split(/\s+/).filter(Boolean);
    const objWords = stripComponentAnnotations(components?.object).split(/\s+/).filter(Boolean);

    const rawList = sentence.split(/\s+/).filter(Boolean);

    const KNOWN_VERBS = new Set([
      'check', 'checks', 'checked', 'place', 'places', 'start', 'starts', 'run', 'runs',
      'scan', 'scans', 'inspect', 'inspects', 'test', 'tests', 'calibrate', 'calibrates',
      'clean', 'cleans', 'lock', 'locks', 'reset', 'resets', 'finish', 'verify', 'verifies',
      'replace', 'replaces', 'adjust', 'adjusts', 'purge', 'purges', 'stop', 'open', 'close',
      'align', 'aligns', 'tune', 'tunes', 'read', 'reads', 'save', 'fix', 'fixes', 'teach',
      'fill', 'perform', 'performs', 'submit', 'submits', 'clamps', 'clamp', 'passed', 'pass',
      'has', 'have', 'had', 'is', 'are', 'was', 'were', 'looks', 'look', 'seems', 'stays',
      'encountered', 'detected', 'needs', 'need', 'wait', 'switch', 'press', 'export', 'trace', 'load', 'set'
    ]);
    const BRIDGE_WORDS = new Set(['the', 'a', 'an', 'this', 'that', 'to', 'in', 'on', 'at', 'for', 'with', 'of', 'from', 'and']);
    const hasExplicitComponents = Boolean(components && (subjWords.length > 0 || actWords.length > 0));
    const detectedMainVerbIdx = !hasExplicitComponents
      ? rawList.findIndex((tok) => {
          const c = tok.replace(/^[^a-zA-Z0-9-]+|[^a-zA-Z0-9-]+$/g, '').toLowerCase();
          return KNOWN_VERBS.has(c);
        })
      : -1;

    return rawList.map((rawToken, idx) => {
      const clean = rawToken.replace(/^[^a-zA-Z0-9-]+|[^a-zA-Z0-9-]+$/g, '');
      const lowerClean = clean.toLowerCase();
      const def = clean ? lookupWordDefinitionWithContext(clean, sentence) : null;
      const rawKk = clean ? (def?.kkPhonetic || getWordKKPhonetic(clean, def?.ipa)) : '';
      const kk = rawKk ? rawKk.replace(/ˋ/g, 'ˈ').replace(/͵/g, 'ˌ') : '';
      const segPhonetic = phoneticSegments[idx] || '';

      // Single source of truth for word homophone: matches right-side 連讀口訣 100%
      const unifiedWordHomophone = clean
        ? getMandarinPhoneticFromSentence(clean)
            .replace(/^【\s*|\s*】$/g, '')
            .trim()
        : '';
      const hasMappedUnified = Boolean(unifiedWordHomophone && unifiedWordHomophone.toLowerCase() !== lowerClean);
      const rawMandarin = (
        (hasMappedUnified ? unifiedWordHomophone : '') ||
        def?.mandarinPhonetic ||
        def?.taiwanPhonetic ||
        segPhonetic ||
        ''
      )
        .replace(/^【\s*|\s*】$/g, '')
        .replace(/\s*-\s*/g, '')
        .trim();

      const rawZhuyinSource = rawMandarin || def?.taiwanPhonetic || segPhonetic;
      const zhuyinClean = rawZhuyinSource
        ? convertPhoneticToZhuyin(rawZhuyinSource).replace(/^【\s*|\s*】$/g, '').replace(/\s*-\s*/g, ' ').trim()
        : '';

      let svoRole: 'subject' | 'action' | 'bridge' | 'object' = 'object';

      if (hasExplicitComponents) {
        if (subjWords.length > 0 && idx < subjWords.length && subjWords.includes(lowerClean)) {
          svoRole = 'subject';
        } else if (
          (bridgeWords.includes(lowerClean) || BRIDGE_WORDS.has(lowerClean)) &&
          idx >= Math.max(1, subjWords.length) &&
          idx < rawList.length - 1
        ) {
          svoRole = 'bridge';
        } else if (idx === 0 && KNOWN_VERBS.has(lowerClean) && !subjWords.includes(lowerClean)) {
          svoRole = 'action';
        } else if (actWords.includes(lowerClean)) {
          svoRole = 'action';
        } else if (objWords.includes(lowerClean) || idx === rawList.length - 1) {
          svoRole = 'object';
        } else if (KNOWN_VERBS.has(lowerClean)) {
          svoRole = 'action';
        }
      } else if (detectedMainVerbIdx >= 0) {
        if (idx < detectedMainVerbIdx) {
          svoRole = 'subject';
        } else if (idx === detectedMainVerbIdx) {
          svoRole = 'action';
        } else if (BRIDGE_WORDS.has(lowerClean) && idx < rawList.length - 1) {
          svoRole = 'bridge';
        } else if (KNOWN_VERBS.has(lowerClean) && rawList[idx - 1]?.toLowerCase() === 'and') {
          svoRole = 'action';
        } else {
          svoRole = 'object';
        }
      } else {
        if (BRIDGE_WORDS.has(lowerClean) && idx > 0 && idx < rawList.length - 1) {
          svoRole = 'bridge';
        } else if (idx === 0) {
          svoRole = 'subject';
        } else {
          svoRole = 'object';
        }
      }

      const stressedSyllables = clean ? getStressedSyllableParts(clean, def?.syllables, kk) : null;

      return {
        id: `${idx}-${rawToken}`,
        raw: rawToken,
        clean,
        def,
        kk,
        zhuyin: zhuyinClean,
        homophone: rawMandarin,
        stressedSyllables,
        svoRole,
        index: idx
      };
    });
  }, [sentence, phonetic, components]);

  const isSentencePlayingInQueue = Boolean(
    isQueuePlaying &&
      currentTask &&
      (currentTask.rawText === sentence || currentTask.text === cleanEnglishText(sentence))
  );

  const effectiveActiveWordIndex =
    activeWordIndex !== null
      ? activeWordIndex
      : activeReadingWordIndex !== null && activeReadingWordIndex >= 0 && activeReadingWordIndex < tokens.length
      ? activeReadingWordIndex
      : isSentencePlayingInQueue && queueWordIndex >= 0 && queueWordIndex < tokens.length
      ? queueWordIndex
      : null;

  // Synchronize SVO role highlight with the currently spoken word during live sentence reading
  useEffect(() => {
    if (!onSelectSvoRole) return;
    if (effectiveActiveWordIndex !== null && tokens[effectiveActiveWordIndex]) {
      onSelectSvoRole(tokens[effectiveActiveWordIndex].svoRole);
    } else if (!isQueuePlaying && !isStepReading && !selectedWord) {
      onSelectSvoRole(null);
    }
  }, [effectiveActiveWordIndex, isQueuePlaying, isStepReading, selectedWord, tokens]);

  const stopStepReading = () => {
    stepSessionRef.current += 1;
    localSpeechTokenRef.current = -1;
    setIsStepReading(false);
  };

  const handleSentenceProgress = (payload: SpeechProgressPayload, sessionToken: number) => {
    if (!isSpeechSessionActive(sessionToken) || localSpeechTokenRef.current !== sessionToken) return;
    if (payload.wordIndex >= 0 && payload.wordIndex < tokens.length) {
      setActiveWordIndex(payload.wordIndex);
      if (onSelectSvoRole) {
        onSelectSvoRole(tokens[payload.wordIndex].svoRole);
      }
    }
  };

  // 逐字慢讀模式：單一全域 Audio Session Token 保護，依序清晰讀完每個字並同步外框光暈
  const toggleStepByStepReading = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    playSnap();

    if (isStepReading) {
      stopStepReading();
      stopAllSpeech();
      setActiveWordIndex(null);
      if (onSelectSvoRole) onSelectSvoRole(null);
      return;
    }

    const validTokens = tokens.filter((t) => Boolean(t.clean));
    if (validTokens.length === 0) return;

    isStartingStepRef.current = true;
    try {
      const globalSessionToken = beginSpeechSession();
      localSpeechTokenRef.current = globalSessionToken;
      const mySession = ++stepSessionRef.current;
      setIsStepReading(true);

      const sequenceSteps = [
        ...validTokens.map((tk) => ({
          text: tk.clean,
          lang: 'en-US' as const,
          rate: 0.75,
          bufferAfterMs: 240,
          onStepStart: () => {
            if (stepSessionRef.current !== mySession || !isSpeechSessionActive(globalSessionToken)) return;
            setActiveWordIndex(tk.index);
            if (onSelectSvoRole) onSelectSvoRole(tk.svoRole);
            if (annotationLevel !== 'raw' && tk.def) setSelectedWord(tk.def);
          }
        })),
        {
          text: sentence,
          lang: 'en-US' as const,
          rate: 0.75,
          bufferAfterMs: 160,
          onStepStart: () => {
            if (stepSessionRef.current !== mySession || !isSpeechSessionActive(globalSessionToken)) return;
            setActiveWordIndex(0);
            if (tokens[0] && onSelectSvoRole) onSelectSvoRole(tokens[0].svoRole);
          },
          onStepProgress: (payload: SpeechProgressPayload) => {
            if (stepSessionRef.current !== mySession || !isSpeechSessionActive(globalSessionToken)) return;
            handleSentenceProgress(payload, globalSessionToken);
          }
        }
      ];

      globalAudioScheduler.scheduleSequence(sequenceSteps, {
        interrupt: false,
        isCancelled: () => stepSessionRef.current !== mySession || !isSpeechSessionActive(globalSessionToken),
        onSequenceEnd: () => {
          if (stepSessionRef.current === mySession && isSpeechSessionActive(globalSessionToken)) {
            setIsStepReading(false);
            setActiveWordIndex(null);
            if (!selectedWord && onSelectSvoRole) onSelectSvoRole(null);
          }
        }
      });
    } finally {
      isStartingStepRef.current = false;
    }
  };

  useImperativeHandle(ref, () => ({
    toggleStepReading: () => toggleStepByStepReading(),
    isStepReading: () => isStepReading,
  }));

  const handleWordClick = (
    token: {
      clean: string;
      def: WordDefinition | null;
      svoRole: 'subject' | 'action' | 'bridge' | 'object';
      index: number;
      kk?: string;
      zhuyin?: string;
      homophone?: string;
    },
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    if (!token.clean) return;

    stopStepReading();
    playSnap();
    setRippleState((prev) => ({ index: token.index, seq: (prev?.seq || 0) + 1 }));
    if (rippleTimerRef.current !== null) {
      window.clearTimeout(rippleTimerRef.current);
    }
    rippleTimerRef.current = window.setTimeout(() => {
      rippleTimerRef.current = null;
      setRippleState(null);
    }, 460);

    isStartingStepRef.current = true;
    try {
      const globalSessionToken = beginSpeechSession();
      localSpeechTokenRef.current = globalSessionToken;
      if (token.def) {
        setSelectedWord(token.def);
      } else {
        const rolePosMap: Record<'subject' | 'action' | 'bridge' | 'object', string> = {
          subject: 'n./pron. 主角',
          action: 'v. 動作',
          bridge: 'prep./art. 橋樑',
          object: 'n. 機台/對象'
        };
        setSelectedWord({
          word: token.clean,
          lemma: token.clean.toLowerCase(),
          ipa: token.kk || getWordKKPhonetic(token.clean) || '',
          kkPhonetic: token.kk || getWordKKPhonetic(token.clean) || '',
          taiwanPhonetic: token.homophone || '',
          mandarinPhonetic: token.homophone || '',
          translation: `${rolePosMap[token.svoRole]} · 句中核心詞彙`,
          partOfSpeech: rolePosMap[token.svoRole]
        });
      }
      setActiveWordIndex(token.index);
      if (onSelectSvoRole) onSelectSvoRole(token.svoRole);

      speakSingleEnglishWord(token.clean, 0.75, () => {
        if (isSpeechSessionActive(globalSessionToken) && localSpeechTokenRef.current === globalSessionToken) {
          setActiveWordIndex((curr) => (curr === token.index ? null : curr));
        }
      });
    } finally {
      isStartingStepRef.current = false;
    }
  };

  const handleToggleHeroFlip = () => {
    if (!enableFlipSelfTest) return;
    playSnap();
    const nextFlipped = !isFlipped;
    setIsFlipped(nextFlipped);
    if (!nextFlipped) {
      // 翻回正面自動朗讀該句核對答案
      if (onFlipRevealSpeak) {
        onFlipRevealSpeak();
      } else {
        isStartingStepRef.current = true;
        try {
          const sid = beginSpeechSession();
          localSpeechTokenRef.current = sid;
          speakEnglish(
            sentence,
            speechSpeed,
            () => {
              if (!isSpeechSessionActive(sid) || localSpeechTokenRef.current !== sid) return;
              setActiveWordIndex(null);
            },
            undefined,
            100,
            false,
            (payload) => handleSentenceProgress(payload, sid)
          );
        } finally {
          isStartingStepRef.current = false;
        }
      }
    }
  };

  const handleCloseWordModal = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    stopStepReading();
    setSelectedWord(null);
    setActiveWordIndex(null);
    if (onSelectSvoRole) onSelectSvoRole(null);
  };

  const gridColsClass =
    tokens.length <= 4
      ? 'grid-cols-2'
      : 'grid-cols-2 sm:grid-cols-3';

  // 收斂低飽和度語法側邊色條 + 琥珀焦點配色
  const getRoleTheme = (role: 'subject' | 'action' | 'bridge' | 'object') => {
    switch (role) {
      case 'subject':
        return {
          badge: '主角',
          badgeClass: 'bg-sky-500/12 text-sky-300/90 border-sky-400/25',
          stripeClass: 'border-l-2 border-l-sky-400/60',
          activeClass: 'border-sky-400/70 bg-slate-900 ring-1 ring-sky-400/40',
          heroHighlight: 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/50',
        };
      case 'action':
        return {
          badge: '動作',
          badgeClass: 'bg-rose-500/12 text-rose-300/90 border-rose-400/25',
          stripeClass: 'border-l-2 border-l-rose-400/60',
          activeClass: 'border-rose-400/70 bg-slate-900 ring-1 ring-rose-400/40',
          heroHighlight: 'bg-rose-400/20 text-rose-200 ring-1 ring-rose-400/50',
        };
      case 'bridge':
        return {
          badge: '橋樑',
          badgeClass: 'bg-indigo-500/12 text-indigo-300/90 border-indigo-400/25',
          stripeClass: 'border-l-2 border-l-indigo-400/60',
          activeClass: 'border-indigo-400/70 bg-slate-900 ring-1 ring-indigo-400/40',
          heroHighlight: 'bg-indigo-400/20 text-indigo-200 ring-1 ring-indigo-400/50',
        };
      case 'object':
      default:
        return {
          badge: '東西',
          badgeClass: 'bg-emerald-500/12 text-emerald-300/90 border-emerald-400/25',
          stripeClass: 'border-l-2 border-l-emerald-400/60',
          activeClass: 'border-emerald-400/70 bg-slate-900 ring-1 ring-emerald-400/40',
          heroHighlight: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/50',
        };
    }
  };

  const isAudioActivelyPlaying = isStepReading || isSentencePlayingInQueue || effectiveActiveWordIndex !== null;

  return (
    <div className={`w-full flex flex-col items-stretch select-none space-y-2 ${className}`}>
      {/* 完整英文原句主顯示框（支援 3D 翻牌自測 + 卡拉 OK 跳動波浪） */}
      <div className="w-full bg-[#111827] border border-slate-800/90 rounded-xl p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-1.5 border-b border-slate-800/80 pb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-sans font-bold text-amber-300 tracking-wide shrink-0 whitespace-nowrap">
              音讀焦點
            </span>
            <DualCodingIcon
              text={sentence}
              fallbackText={chinese}
              size={14}
              showLabel
              className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-800"
            />
            {isAudioActivelyPlaying && (
              <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                <span className="mini-eq-bar bg-amber-400" style={{ animationDelay: '0ms' }} />
                <span className="mini-eq-bar bg-cyan-400" style={{ animationDelay: '130ms' }} />
                <span className="mini-eq-bar bg-amber-300" style={{ animationDelay: '260ms' }} />
                <span className="mini-eq-bar bg-emerald-400" style={{ animationDelay: '90ms' }} />
              </span>
            )}
            {effectiveActiveWordIndex !== null && tokens[effectiveActiveWordIndex] && (
              <span className="px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/35 text-[10px] font-en font-bold truncate max-w-[140px]">
                {tokens[effectiveActiveWordIndex].clean || tokens[effectiveActiveWordIndex].raw}
              </span>
            )}
          </div>

          {enableFlipSelfTest && (
            <button
              type="button"
              onClick={handleToggleHeroFlip}
              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                isFlipped
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-400 hover:text-amber-300 border-slate-800'
              }`}
              title={isFlipped ? '翻回英文正面並自動朗讀對答案' : '點主句翻轉自測（看中文開口唸）'}
            >
              <Eye className="w-3 h-3 shrink-0" />
              <span>{isFlipped ? '看答案' : '翻牌自測'}</span>
            </button>
          )}
        </div>

        {/* 3D Flip Hero Sentence Card (點擊卡片空白或右眼翻轉自測) */}
        <div className="flip-perspective w-full">
          <div className={`flip-card-inner ${isFlipped ? 'is-flipped' : ''}`}>
            {/* Front Face: Interactive English Sentence + Karaoke Bounce & Linking Glow */}
            <div
              onClick={() => {
                if (enableFlipSelfTest && !isFlipped) handleToggleHeroFlip();
              }}
              className={`flip-card-face bg-[#0B1120] border border-slate-800/90 hover:border-amber-400/35 rounded-xl px-2.5 py-2 space-y-1 transition-colors ${
                enableFlipSelfTest ? 'cursor-pointer' : ''
              }`}
              title={enableFlipSelfTest ? '點擊單字聽發音 · 點空白處翻牌自測' : undefined}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-x-0.5 gap-y-1 font-en study-en-hero font-extrabold select-text min-w-0 flex-1">
                  {tokens.map((tk, tkIdx) => {
                    const isCurWord = effectiveActiveWordIndex === tk.index;
                    const isRoleMatch = !isCurWord && highlightSvo === tk.svoRole;
                    const isRoleDimmed = !isCurWord && Boolean(highlightSvo) && highlightSvo !== tk.svoRole;
                    const isWeak = showLinking && !isCurWord && !isRoleMatch && isWeakFormWord(tk.clean);
                    const linkToNext =
                      showLinking &&
                      tkIdx < tokens.length - 1 &&
                      shouldLinkWords(tk.raw, tokens[tkIdx + 1].raw);
                    const isLinkGlowing =
                      linkToNext &&
                      (effectiveActiveWordIndex === tk.index || effectiveActiveWordIndex === tk.index + 1);
                    const theme = getRoleTheme(tk.svoRole);
                    return (
                      <React.Fragment key={`hero-${tk.id}`}>
                        <button
                          type="button"
                          disabled={!tk.clean}
                          aria-pressed={isCurWord || isRoleMatch}
                          onClick={(e) => handleWordClick(tk, e)}
                          onMouseEnter={() => {
                            if (onSelectSvoRole && !isStepReading && !isQueuePlaying) onSelectSvoRole(tk.svoRole);
                          }}
                          onMouseLeave={() => {
                            if (onSelectSvoRole && !isStepReading && !isQueuePlaying && activeWordIndex === null) {
                              onSelectSvoRole(null);
                            }
                          }}
                          className={`relative rounded-lg px-1.5 py-0.5 transition-transform duration-150 active:scale-[0.98] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            tk.clean ? 'cursor-pointer' : 'cursor-default'
                          } ${
                            isCurWord
                              ? `-translate-y-1 bg-amber-400 text-slate-950 shadow-sm shadow-amber-400/30 ${
                                  isStepReading ? 'slow-read-halo' : ''
                                }`
                              : isRoleMatch
                              ? `${theme.heroHighlight} -translate-y-0.5`
                              : isWeak
                              ? 'focus-aux font-semibold hover:text-amber-300 hover:bg-slate-900'
                              : 'focus-en hover:text-amber-300 hover:bg-slate-900'
                          } ${isRoleDimmed ? 'opacity-45' : isWeak ? 'opacity-75' : 'opacity-100'}`}
                          title={
                            isWeak
                              ? `${tk.clean}（弱讀功能字）${tk.def?.translation ? ` · ${tk.def.translation}` : ''}`
                              : tk.def?.translation
                              ? `${tk.clean}: ${tk.def.translation}`
                              : tk.clean
                          }
                        >
                          <span>{tk.raw}</span>
                          {isCurWord && (
                            <span
                              aria-hidden="true"
                              className="karaoke-gold-flow absolute left-1 right-1 -bottom-0.5 h-[2.5px] rounded-full bg-gradient-to-r from-amber-200 via-yellow-300 to-cyan-300"
                            />
                          )}
                        </button>
                        {linkToNext && (
                          <span
                            className={`font-sans font-black text-base leading-none mx-0.5 select-none transition-all duration-150 ${
                              isLinkGlowing
                                ? 'text-amber-300 scale-125 drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                                : 'text-amber-400/85'
                            }`}
                            title={`連音：${tk.clean} ‿ ${tokens[tkIdx + 1].clean}`}
                            aria-label="連音"
                          >
                            ‿
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
                {enableFlipSelfTest && (
                  <Eye
                    className="w-3.5 h-3.5 text-slate-500 hover:text-amber-300 shrink-0 mt-1 transition-colors"
                    aria-hidden="true"
                  />
                )}
              </div>

              {isStepReading ? (
                <div className="pt-1 border-t border-amber-400/30 text-[11px] font-sans text-amber-200/95 leading-snug">
                  0.75x 慢讀引導：先只聽 2 遍 → 用氣音只動嘴型跟唸 → 順了再出聲
                </div>
              ) : showLinking ? (
                <div className="pt-1 border-t border-slate-800/70 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-sans focus-aux">
                  <span>
                    <strong className="text-amber-400 text-xs">‿</strong> 連音滑讀
                  </span>
                  <span className="focus-meta">·</span>
                  <span>柔色字輕唸</span>
                </div>
              ) : null}
            </div>

            {/* Back Face: Blind-Recall Self-Test (看中文，開口唸 -> 點擊翻回自動朗讀) */}
            {enableFlipSelfTest && (
              <button
                type="button"
                onClick={handleToggleHeroFlip}
                className="flip-card-back w-full h-full bg-slate-900 border border-amber-400/55 rounded-xl px-3 py-2.5 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer shadow-inner"
              >
                <span className="text-[10px] font-bold text-amber-300 tracking-wide">
                  看中文，開口唸
                </span>
                <span className="text-sm sm:text-base font-extrabold focus-en leading-snug line-clamp-2">
                  {chinese || '試著直接唸出這句英文'}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-black whitespace-nowrap">
                  看答案
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 中文翻譯直接置於英文主句正下方（確保一屏模式完整可見、絕不被裁切） */}
        {showInlineChinese && chinese && !isFlipped && (() => {
          const codeSwitch = buildCodeSwitchingBridge(sentence, chinese, components);
          return (
            <div className="w-full space-y-1.5 min-w-0 max-w-full">
              <button
                type="button"
                onClick={() => {
                  playSnap();
                  speakChinese(chinese, 1.0);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900/85 hover:bg-slate-900 border border-slate-800/90 flex items-center gap-2 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                title="點擊朗讀中文句意"
              >
                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px] font-sans font-black shrink-0 border border-amber-400/35 leading-none flex items-center gap-1 whitespace-nowrap">
                  <Volume2 className="w-2.5 h-2.5 text-amber-300" />
                  <span>中文</span>
                </span>
                <span className="focus-zh study-zh font-semibold text-slate-100 leading-snug break-words min-w-0 flex-1">
                  {chinese}
                </span>
              </button>

              {/* 💬 中英混血過渡句（Code-Switching Bridge：中文 → 工程師日常混講 → 全英文） */}
              <div
                id="code-switching-bridge-bar"
                className="w-full rounded-lg bg-slate-900/70 border border-cyan-500/25 overflow-hidden min-w-0 max-w-full"
              >
                <button
                  type="button"
                  aria-expanded={showCodeSwitchBridge}
                  onClick={() => {
                    playSnap();
                    setShowCodeSwitchBridge((prev) => !prev);
                  }}
                  className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-slate-900/90 transition-colors cursor-pointer min-w-0"
                  title="展開中文 → 日常混講 → 全英文三階段無痛過渡"
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span className="text-[10px] font-black text-cyan-300 whitespace-nowrap shrink-0">
                      工程師日常過渡法
                    </span>
                    <span className="text-[11px] text-slate-300 truncate min-w-0">
                      {codeSwitch.hybrid}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-cyan-300/90 whitespace-nowrap shrink-0">
                    {showCodeSwitchBridge ? '收合 ▴' : '三階橋接 ▾'}
                  </span>
                </button>

                {showCodeSwitchBridge && (
                  <div className="px-2.5 pb-2 pt-1.5 border-t border-slate-800/80 bg-slate-950/75 space-y-1 text-[11px] min-w-0">
                    <div className="flex items-start gap-1.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold shrink-0 whitespace-nowrap">
                        1. 中文
                      </span>
                      <span className="text-slate-300 break-words min-w-0 flex-1">{codeSwitch.zh}</span>
                    </div>
                    <div className="flex items-start gap-1.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-[10px] font-bold shrink-0 whitespace-nowrap">
                        2. 混講
                      </span>
                      <span className="text-cyan-100 font-semibold break-words min-w-0 flex-1">
                        {codeSwitch.hybrid}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playSnap();
                        speakEnglish(codeSwitch.en, speechSpeed);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/35 text-left transition-colors cursor-pointer min-w-0"
                      title="點擊朗讀全英文版"
                    >
                      <div className="flex items-baseline gap-1.5 min-w-0 flex-1">
                        <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black shrink-0 whitespace-nowrap">
                          3. 全英
                        </span>
                        <span className="font-en font-extrabold text-amber-200 break-words min-w-0 flex-1">
                          {codeSwitch.en}
                        </span>
                      </div>
                      <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* 單字卡模式微切換列（可切 3D 翻牌自測模式） */}
        {tokens.length > 0 && (
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-[10px] font-bold text-slate-400">
              {wordFlipMode ? '3D 翻牌自測：點單字卡翻面看中文與音標' : '點單字發音與詳解'}
            </span>
            <button
              type="button"
              onClick={() => {
                playSnap();
                setWordFlipMode((prev) => !prev);
                setFlippedWordIndices({});
              }}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                wordFlipMode
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/60'
                  : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:text-amber-300 hover:border-slate-700'
              }`}
              title="切換單字卡 3D 翻牌自測模式"
            >
              <RotateCw className="w-2.5 h-2.5" />
              <span>{wordFlipMode ? '結束翻牌' : '3D 翻牌'}</span>
            </button>
          </div>
        )}

        {/* 單字卡陣列：3D 游標傾斜反光 (TiltCard) + 可選 3D 翻牌 + 點擊波紋 + 重音拍點放大 */}
        <div className={`grid ${gridColsClass} gap-1.5 w-full items-stretch`}>
          {tokens.map((token) => {
            const isSelected = effectiveActiveWordIndex === token.index;
            const isRoleHighlighted = !isSelected && highlightSvo === token.svoRole;
            const isRoleDimmed = !isSelected && Boolean(highlightSvo) && highlightSvo !== token.svoRole;
            const hasCleanWord = Boolean(token.clean);
            const roleTheme = getRoleTheme(token.svoRole);
            const isRippling = rippleState?.index === token.index;
            const isCardFlipped = wordFlipMode && Boolean(flippedWordIndices[token.index]);
            const meaningShort = token.def?.translation
              ? token.def.translation
                  .replace(/\s*[\(（][^\)）]*[\)）]/g, '')
                  .split('/')[0]
                  .trim()
              : '';

            if (wordFlipMode) {
              return (
                <TiltCard key={token.id} maxTilt={5} className="w-full h-full">
                  <div className="flip-perspective w-full h-full min-h-[104px]">
                    <div
                      onClick={(e) => {
                        if (!hasCleanWord) return;
                        e.stopPropagation();
                        playSnap();
                        setFlippedWordIndices((prev) => ({
                          ...prev,
                          [token.index]: !prev[token.index],
                        }));
                        if (token.clean) {
                          speakSingleEnglishWord(token.clean, speechSpeed);
                        }
                      }}
                      role="button"
                      tabIndex={hasCleanWord ? 0 : -1}
                      onKeyDown={(e) => {
                        if (hasCleanWord && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          playSnap();
                          setFlippedWordIndices((prev) => ({
                            ...prev,
                            [token.index]: !prev[token.index],
                          }));
                          if (token.clean) speakSingleEnglishWord(token.clean, speechSpeed);
                        }
                      }}
                      className={`flip-card-inner w-full h-full min-h-[104px] cursor-pointer ${
                        isCardFlipped ? 'is-flipped' : ''
                      }`}
                    >
                      {/* Front Face: English Word Only + Dual Coding Visual Cue */}
                      <div
                        className={`flip-card-face w-full h-full min-h-[104px] px-2.5 py-2 rounded-xl border flex flex-col justify-between text-left bg-slate-950/95 border-slate-800/90 hover:border-amber-400/60 ${roleTheme.stripeClass}`}
                      >
                        <div className="w-full flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-bold border leading-none ${roleTheme.badgeClass}`}>
                              {roleTheme.badge}
                            </span>
                            <DualCodingIcon text={token.clean} fallbackText={meaningShort} size={13} />
                          </div>
                          <RotateCw className="w-3 h-3 text-amber-400/70 shrink-0" />
                        </div>
                        <div className="font-en study-en-word font-extrabold text-slate-100 break-words my-auto">
                          {token.clean || token.raw.replace(/[.,!?;:]+$/g, '')}
                        </div>
                        <span className="text-[10px] text-slate-500">點擊翻面看意思</span>
                      </div>

                      {/* Back Face: Dual Coding Icon + Chinese + KK + Zhuyin */}
                      <div className="flip-card-back w-full h-full min-h-[104px] px-2.5 py-2 leading-tight overflow-visible rounded-xl border border-amber-400/65 bg-slate-900 flex flex-col justify-between text-left shadow-inner">
                        <div className="w-full flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <DualCodingIcon text={token.clean} fallbackText={meaningShort} size={14} />
                            <span className="text-[10px] font-bold text-amber-300 truncate leading-tight">
                              {token.clean || token.raw}
                            </span>
                          </div>
                          <Volume2 className="w-3 h-3 text-amber-300 shrink-0" />
                        </div>
                        <div className="my-auto space-y-0.5 leading-tight">
                          <div className="study-zh font-bold text-white break-words leading-tight">
                            {meaningShort || '核心字彙'}
                          </div>
                          {token.kk && (
                            <div className="font-phonetic text-[11px] leading-tight text-amber-200/90 truncate">
                              {token.kk}
                            </div>
                          )}
                          {token.zhuyin && (
                            <div className="text-[10px] leading-tight text-slate-300 truncate pb-0.5">{token.zhuyin}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </TiltCard>
              );
            }

            return (
              <TiltCard key={token.id} maxTilt={5} disabled={!hasCleanWord} className="w-full h-full">
                <button
                  type="button"
                  onClick={(e) => handleWordClick(token, e)}
                  onMouseEnter={() => {
                    if (onSelectSvoRole && !isStepReading && !isQueuePlaying) onSelectSvoRole(token.svoRole);
                  }}
                  onMouseLeave={() => {
                    if (onSelectSvoRole && !isStepReading && !isQueuePlaying && activeWordIndex === null) onSelectSvoRole(null);
                  }}
                  disabled={!hasCleanWord}
                  className={`group relative px-2.5 py-1 rounded-xl text-xs transition-all duration-150 cursor-pointer text-left w-full h-full flex flex-col items-start justify-start gap-0.5 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? isStepReading
                        ? '-translate-y-0.5 bg-amber-400/18 text-amber-100 border-amber-400 slow-read-halo'
                        : '-translate-y-0.5 bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                      : isRoleHighlighted
                      ? `-translate-y-0.5 focus-en ${roleTheme.stripeClass} ${roleTheme.activeClass} fse-glow-pulse`
                      : `bg-slate-950/90 focus-en border-slate-800/90 hover:border-slate-700 hover:bg-slate-900/90 ${roleTheme.stripeClass}`
                  } ${isRoleDimmed ? 'opacity-55' : 'opacity-100'} ${!hasCleanWord ? 'opacity-65 cursor-default' : ''}`}
                >
                  {/* 450ms 琥珀金音波擴散環 */}
                  {isRippling && (
                    <span key={rippleState.seq} className="word-ripple-ring" aria-hidden="true" />
                  )}

                  {/* 頂部語序對應標籤 + 雙重編碼意義圖示 + 喇叭 */}
                  <div className="w-full flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-bold border whitespace-nowrap leading-none ${
                          isSelected && !isStepReading
                            ? 'bg-slate-950/20 text-slate-950 border-slate-950/30'
                            : roleTheme.badgeClass
                        }`}
                      >
                        {roleTheme.badge}
                      </span>
                      <DualCodingIcon
                        text={token.clean}
                        fallbackText={meaningShort}
                        size={13}
                        className={isSelected && !isStepReading ? '!text-slate-950' : ''}
                      />
                    </div>
                    <Volume2
                      className={`w-3 h-3 shrink-0 ${
                        isSelected && !isStepReading
                          ? 'text-slate-950'
                          : isSelected && isStepReading
                          ? 'text-amber-300'
                          : 'text-slate-500 group-hover:text-amber-300'
                      }`}
                    />
                  </div>

                  {/* 第一層（焦點 1）：英文單字（重音節隨朗讀微放大拍點）+ KK音標 */}
                  <div
                    className={`w-full flex items-baseline justify-between gap-1 flex-wrap min-w-0 ${
                      annotationLevel !== 'raw' ? 'border-b border-current/10 pb-0.5' : 'py-0.5'
                    }`}
                  >
                    <span className="font-en study-en-word font-extrabold break-words min-w-0">
                      {annotationLevel !== 'raw' && token.stressedSyllables ? (
                        <span title="大寫琥珀金為主重音節">
                          {token.stressedSyllables.map((seg, segIdx) => (
                            <React.Fragment key={segIdx}>
                              {segIdx > 0 && (
                                <span
                                  className={
                                    isSelected && !isStepReading
                                      ? 'text-slate-900/50 font-normal'
                                      : 'text-slate-600 font-normal'
                                  }
                                >
                                  -
                                </span>
                              )}
                              <span
                                className={`${
                                  seg.stressed && isSelected ? 'stress-beat-active ' : ''
                                }${
                                  seg.stressed
                                    ? isSelected && !isStepReading
                                      ? 'font-black underline decoration-slate-950/60 underline-offset-2'
                                      : 'text-amber-400 font-extrabold'
                                    : isSelected && !isStepReading
                                    ? 'font-semibold text-slate-900/80'
                                    : 'font-semibold focus-en'
                                }`}
                              >
                                {seg.text}
                              </span>
                            </React.Fragment>
                          ))}
                        </span>
                      ) : (
                        token.clean || token.raw.replace(/[.,!?;:]+$/g, '')
                      )}
                    </span>
                    {annotationLevel !== 'raw' && token.kk && (
                      <span
                        className={`font-phonetic study-phonetic font-medium whitespace-nowrap ${
                          isSelected && !isStepReading ? 'text-slate-900' : 'focus-zh'
                        }`}
                      >
                        {token.kk}
                      </span>
                    )}
                  </div>

                  {/* 第二層（焦點 2）：繁體中文詞義 */}
                  {annotationLevel !== 'raw' && meaningShort && (
                    <span
                      className={`block w-full study-zh font-sans font-bold break-words whitespace-normal ${
                        isSelected && !isStepReading ? 'text-slate-950' : 'focus-zh'
                      }`}
                    >
                      {meaningShort}
                    </span>
                  )}

                  {/* 第三層（焦點 3）：注音直讀 */}
                  {annotationLevel === 'full' && token.zhuyin && (
                    <div
                      className={`w-full flex flex-wrap items-center gap-x-1 gap-y-0.5 study-aux font-sans font-medium ${
                        isSelected && !isStepReading ? 'text-slate-900 font-bold' : 'focus-aux'
                      }`}
                    >
                      {token.zhuyin.split(/\s+/).filter(Boolean).map((syl, sIdx) => (
                        <span key={sIdx} className="inline-block whitespace-nowrap">
                          {syl}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* 第四層（焦點 3）：台味諧音直讀 */}
                  {annotationLevel === 'full' && token.homophone && (
                    <span
                      className={`block w-full study-aux font-sans font-normal break-words whitespace-normal ${
                        isSelected && !isStepReading ? 'text-slate-950 font-bold' : 'focus-aux'
                      }`}
                    >
                      諧音：{token.homophone}
                    </span>
                  )}

                  {annotationLevel === 'raw' && (
                    <span className="text-[10px] font-sans focus-meta group-hover:text-amber-300/80 transition-colors">
                      點擊查提示
                    </span>
                  )}
                </button>
              </TiltCard>
            );
          })}
        </div>
      </div>

      {/* 點擊單字彈出的詳細解析卡 (140ms 純 opacity + y:4 過渡，裸讀模式下點字立即顯示完整提示) */}
      <AnimatePresence>
        {selectedWord && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.14 }}
            className="w-full mt-2 p-3.5 bg-slate-900/95 rounded-2xl border border-amber-400/50 shadow-xl shadow-black/40 text-left relative overflow-hidden"
          >
            {/* Top Row: Word, POS, Audio, Close */}
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5 mb-2.5 flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <DualCodingIcon
                  text={selectedWord.word}
                  fallbackText={selectedWord.translation}
                  size={18}
                  className="p-1 rounded-lg bg-slate-950 border border-slate-800"
                />
                <span className="text-lg sm:text-xl font-en font-extrabold focus-en">
                  {(() => {
                    const kkForStress = selectedWord.kkPhonetic || getWordKKPhonetic(selectedWord.word, selectedWord.ipa);
                    const stressParts = getStressedSyllableParts(selectedWord.word, selectedWord.syllables, kkForStress);
                    if (!stressParts) return selectedWord.word;
                    return (
                      <span title="大寫琥珀金為主重音節">
                        {stressParts.map((seg, idx) => (
                          <React.Fragment key={idx}>
                            {idx > 0 && <span className="text-slate-500 font-normal">-</span>}
                            <span className={seg.stressed ? 'text-amber-400 font-black' : 'focus-en font-semibold'}>
                              {seg.text}
                            </span>
                          </React.Fragment>
                        ))}
                      </span>
                    );
                  })()}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 border border-amber-400/30 font-mono font-bold leading-none">
                  {selectedWord.partOfSpeech}
                </span>
                {selectedWord.category && (
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 font-mono uppercase leading-none">
                    {selectedWord.category}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    isStartingStepRef.current = true;
                    try {
                      speakSingleEnglishWord(selectedWord.word, 0.75);
                    } finally {
                      isStartingStepRef.current = false;
                    }
                  }}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-mono font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums"
                  title="0.75x 慢讀單字"
                >
                  <span>0.75x</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    isStartingStepRef.current = true;
                    try {
                      speakSyllableBreakdown(selectedWord.syllables || selectedWord.word);
                    } finally {
                      isStartingStepRef.current = false;
                    }
                  }}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-mono font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  title="音節慢速拆解發音"
                >
                  <span>音節</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    isStartingStepRef.current = true;
                    try {
                      speakSingleEnglishWord(selectedWord.word, speechSpeed);
                    } finally {
                      isStartingStepRef.current = false;
                    }
                  }}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 border border-amber-300 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  title={`發音 (${speechSpeed.toFixed(2)}x)`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>發音</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    const kk = selectedWord.kkPhonetic || getWordKKPhonetic(selectedWord.word, selectedWord.ipa);
                    const zhSrc = selectedWord.mandarinPhonetic || selectedWord.taiwanPhonetic || '';
                    const zh = zhSrc ? convertPhoneticToZhuyin(zhSrc) : '';
                    const summary = `${selectedWord.word} (${selectedWord.partOfSpeech}) ${selectedWord.translation}${kk ? ` · KK ${kk}` : ''}${zh ? ` · 注音 ${zh}` : ''}`;
                    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                      navigator.clipboard.writeText(summary).catch(() => {});
                    }
                    setCopiedWordCard(true);
                    if (copyTimerRef.current !== null) {
                      window.clearTimeout(copyTimerRef.current);
                    }
                    copyTimerRef.current = window.setTimeout(() => {
                      copyTimerRef.current = null;
                      setCopiedWordCard(false);
                    }, 1800);
                  }}
                  className="min-h-[32px] px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  title="複製單字與音標筆記"
                >
                  {copiedWordCard ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleCloseWordModal}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  title="關閉單字釋義 (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Translation & Phonetic Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-sm sm:text-base font-black text-slate-100 flex items-center gap-1.5">
                  <span>{selectedWord.translation}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSnap();
                    isStartingStepRef.current = true;
                    try {
                      speakChinese(selectedWord.translation, 0.95);
                    } finally {
                      isStartingStepRef.current = false;
                    }
                  }}
                  className="px-2 py-0.5 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-amber-300 text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  title="朗讀中文詞義"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>聽中文</span>
                </button>
              </div>

              {/* Phonetic Badges: KK (.font-phonetic), Syllables, Zhuyin, Homophone */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
                {(selectedWord.kkPhonetic || getWordKKPhonetic(selectedWord.word, selectedWord.ipa)) && (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-700 focus-zh font-phonetic study-phonetic font-semibold flex items-center gap-1">
                    <span className="text-[10px] text-amber-400 font-sans font-bold">KK</span>
                    <span>{selectedWord.kkPhonetic || getWordKKPhonetic(selectedWord.word, selectedWord.ipa)}</span>
                  </span>
                )}

                {selectedWord.syllables && (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 focus-zh font-en font-semibold tracking-wider flex items-center gap-1">
                    <span className="text-[10px] focus-meta font-sans">音節</span>
                    <span>{selectedWord.syllables}</span>
                  </span>
                )}

                {(selectedWord.mandarinPhonetic || selectedWord.taiwanPhonetic) && (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-700 focus-aux font-sans font-medium tracking-wider flex items-center gap-1">
                    <span className="text-[10px] focus-meta font-sans">注音</span>
                    <span>
                      {(() => {
                        const zh = convertPhoneticToZhuyin(selectedWord.mandarinPhonetic || selectedWord.taiwanPhonetic || '');
                        const clean = zh.trim().replace(/^【\s*|\s*】$/g, '').trim();
                        return clean ? `【 ${clean} 】` : '';
                      })()}
                    </span>
                  </span>
                )}

                {selectedWord.mandarinPhonetic && (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-700 focus-aux font-sans font-normal tracking-wider flex items-center gap-1">
                    <span className="text-[10px] focus-meta font-sans">諧音</span>
                    <span>
                      {(() => {
                        const clean = selectedWord.mandarinPhonetic.trim().replace(/^【\s*|\s*】$/g, '').trim();
                        return clean ? `【 ${clean} 】` : '';
                      })()}
                    </span>
                  </span>
                )}
              </div>

              {selectedWord.cleanroomContext && (
                <div className="text-xs text-slate-300 bg-slate-950/80 p-2 rounded-xl border border-slate-800 flex items-start gap-1.5 mt-1 leading-relaxed">
                  <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{selectedWord.cleanroomContext}</span>
                </div>
              )}

              {selectedWord.memoryTrick && (
                <div className="text-xs text-amber-200/90 bg-amber-950/20 p-2 rounded-xl border border-amber-500/25 flex items-start gap-1.5 leading-relaxed">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{selectedWord.memoryTrick}</span>
                </div>
              )}

              {/* 🏭 一字雙世界活用（廠區用法 ＋ ☕ 生活用法對照） */}
              {(() => {
                const dualWorld = getDualWorldWordUsage(selectedWord.word);
                if (!dualWorld) return null;
                return (
                  <div
                    id="word-dual-world-usage"
                    className="p-2.5 rounded-xl bg-slate-950/90 border border-cyan-500/30 space-y-1.5 min-w-0 max-w-full"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-black text-cyan-300">
                        一字雙世界活用（{dualWorld.word} · {dualWorld.zhCore}）
                      </span>
                      <span className="text-[10px] text-slate-500">點擊例句發音</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          playSnap();
                          isStartingStepRef.current = true;
                          try {
                            speakEnglish(dualWorld.fab.en, speechSpeed);
                          } finally {
                            isStartingStepRef.current = false;
                          }
                        }}
                        className="p-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-amber-500/30 text-left transition-colors cursor-pointer space-y-0.5 min-w-0"
                        title="朗讀廠區實戰用法"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-black text-amber-300">🏭 廠區用法</span>
                          <Volume2 className="w-3 h-3 text-amber-300 shrink-0" />
                        </div>
                        <div className="font-en text-xs font-extrabold text-slate-100 break-words">
                          {dualWorld.fab.en}
                        </div>
                        <div className="text-[11px] text-slate-300 break-words">{dualWorld.fab.zh}</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playSnap();
                          isStartingStepRef.current = true;
                          try {
                            speakEnglish(dualWorld.life.en, speechSpeed);
                          } finally {
                            isStartingStepRef.current = false;
                          }
                        }}
                        className="p-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/30 text-left transition-colors cursor-pointer space-y-0.5 min-w-0"
                        title="朗讀日常生活用法"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-black text-emerald-300">☕ 生活用法</span>
                          <Volume2 className="w-3 h-3 text-emerald-300 shrink-0" />
                        </div>
                        <div className="font-en text-xs font-extrabold text-slate-100 break-words">
                          {dualWorld.life.en}
                        </div>
                        <div className="text-[11px] text-slate-300 break-words">{dualWorld.life.zh}</div>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* 🔄 一字多用變身（同字 3 句連學） */}
              <WordVariationCard
                word={selectedWord.word}
                speechSpeed={speechSpeed}
                onSpeakSentence={(en) => {
                  playSnap();
                  isStartingStepRef.current = true;
                  try {
                    speakEnglish(en, speechSpeed);
                  } finally {
                    isStartingStepRef.current = false;
                  }
                }}
              />

              {/* 🌳 字族親戚串聯（Word Families） */}
              <WordFamilyCard
                word={selectedWord.word}
                speechSpeed={speechSpeed}
                onSpeakWord={(w) => {
                  playSnap();
                  isStartingStepRef.current = true;
                  try {
                    speakSingleEnglishWord(w, Math.max(0.75, Math.min(1.0, speechSpeed)));
                  } finally {
                    isStartingStepRef.current = false;
                  }
                }}
              />

              {/* 外部免費權威詞典與真人影音發音快連 */}
              <div className="pt-2 mt-1 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                <a
                  href={`https://dictionary.cambridge.org/dictionary/english-chinese-traditional/${encodeURIComponent(selectedWord.word.trim().toLowerCase())}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-200 hover:text-amber-300 border border-slate-700 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>劍橋詞典</span>
                  <ExternalLink className="w-3 h-3 text-amber-400 shrink-0" />
                </a>
                <a
                  href={`https://youglish.com/pronounce/${encodeURIComponent(selectedWord.word.trim().toLowerCase())}/english/us`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-200 hover:text-cyan-300 border border-slate-700 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>真人發音</span>
                  <ExternalLink className="w-3 h-3 text-cyan-400 shrink-0" />
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

InteractiveSentenceViewer.displayName = 'InteractiveSentenceViewer';

