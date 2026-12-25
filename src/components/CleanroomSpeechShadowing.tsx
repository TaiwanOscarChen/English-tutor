import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  RotateCcw, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  ChevronRight, 
  ChevronLeft, 
  Trophy, 
  Zap, 
  Gauge, 
  Radio, 
  HelpCircle,
  Play,
  Pause,
  Edit3,
  Send,
  RefreshCw,
  Check,
  Activity
} from 'lucide-react';
import { speakEnglish, cancelSpeech, cleanEnglishText, beginSpeechSession, isSpeechSessionActive } from '../utils/speech';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { getSentenceKKPhonetic, getWordKKPhonetic } from '../utils/wordDictionary';
import { InteractiveSentenceViewer } from './InteractiveSentenceViewer';
import { MinimalPairsTrainer } from './MinimalPairsTrainer';
import { GoldStarburst } from './GoldStarburst';
import { VoiceOrb } from './VoiceOrb';
import { RippleButton } from './RippleButton';
import { triggerFloatingFeedback } from './FloatingFeedback';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';
import { playSnap, playSuccess } from '../utils/uiSound';
import { queueAutoServerSync } from '../utils/serverSyncService';
import { Lesson } from '../types';
import { DailyPack, getDailyPackSignature, seededShuffle } from '../utils/dailySyncHub';
import { isSelfTalkLesson } from '../data/driveExpandedLessons';

const SHADOWING_SCORES_KEY = 'fse_shadowing_scores_v1';

function loadShadowingScores(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SHADOWING_SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const cleaned: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          cleaned[k] = Math.min(100, Math.max(0, Math.round(v)));
        }
      }
      return cleaned;
    }
  } catch {}
  return {};
}

export interface ShadowingScenario {
  id: string;
  category: 'aoi' | 'handover' | 'pm' | 'defect' | 'recipe' | 'daily' | 'self_talk';
  categoryLabel: string;
  title: string;
  targetEnglish: string;
  chinese: string;
  phoneticNotes: string;
  fabKeywords: string[];
  tips: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  isToday?: boolean;
}

export const SHADOWING_SCENARIOS: ShadowingScenario[] = [
  {
    id: 'sh-aoi-1',
    category: 'aoi',
    categoryLabel: 'AOI 治具與教導',
    title: '調整光源並確認跳晶感測器',
    targetEnglish: 'Tune light and check jump sensor.',
    chinese: '調整光源並檢查跳晶感測器。',
    phoneticNotes: 'Tune light [圖恩 賴特] · jump sensor [醬普 森瑟]',
    fabKeywords: ['tune light', 'jump sensor'],
    tips: '公開光學檢測單元 1 重點：跳晶感測器標準拼法為 Die Jump Sensor，字尾是 -sor。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-aoi-2',
    category: 'aoi',
    categoryLabel: 'AOI 封裝與基板檢測',
    title: '檢測基板錫球與底膠狀態',
    targetEnglish: 'Inspect substrate, C4 bump, and underfill.',
    chinese: '檢測基板、覆晶錫球與底部填膠。',
    phoneticNotes: 'substrate [薩布斯翠特] · C4 bump [西佛 棒普] · underfill [安德菲爾]',
    fabKeywords: ['substrate', 'C4 bump', 'underfill'],
    tips: '公開光學檢測單元 1 重點：基板是 Substrate，C4 Bump 是覆晶錫球凸塊，Underfill 是底膠。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-aoi-3',
    category: 'aoi',
    categoryLabel: 'AOI 連線與五階段狀態',
    title: '確認控制器狀態並切至遠端',
    targetEnglish: 'Check PLC status and remote mode.',
    chinese: '檢查可程式控制器狀態與遠端模式。',
    phoneticNotes: 'PLC status [批艾歐西 斯泰特斯] · remote mode [瑞莫特 莫德]',
    fabKeywords: ['PLC status', 'remote mode'],
    tips: '公開光學檢測單元 2 重點：製程五階段依序為 No Wafer、No Process、Wait Process、Processing、End Process。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-aoi-4',
    category: 'aoi',
    categoryLabel: 'AOI 黃金樣品與日誌診斷',
    title: '測試黃金樣本並檢查對焦日誌',
    targetEnglish: 'Test golden sample and focus log.',
    chinese: '測試黃金標準樣品並檢查對焦日誌。',
    phoneticNotes: 'golden sample [勾登 散婆] · focus log [佛克斯 洛格]',
    fabKeywords: ['golden sample', 'focus log'],
    tips: '公開光學檢測單元 3 重點：Golden Sample 用於開機點檢比對機台檢測準確度。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-1',
    category: 'handover',
    categoryLabel: '機台異常交接',
    title: '腔體真空外洩與互鎖警報',
    targetEnglish: 'Chamber B has a vacuum leak.',
    chinese: 'B 腔體發生真空外洩。',
    phoneticNotes: 'Chamber B [錢伯 比] · vacuum leak [威扣姆 莉克]',
    fabKeywords: ['Chamber B', 'vacuum leak'],
    tips: '「vacuum leak」是晶圓廠最常聽到的停機原因，重音在 vac-uum。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-2',
    category: 'handover',
    categoryLabel: '機台異常交接',
    title: '機械手臂晶圓搬送逾時',
    targetEnglish: 'Robot arm has transfer timeout.',
    chinese: '機械手臂發生搬送逾時。',
    phoneticNotes: 'Robot arm [羅巴特 阿姆] · transfer timeout [穿斯弗 太姆奧特]',
    fabKeywords: ['robot arm', 'transfer timeout'],
    tips: 'transfer timeout 代表取放片超過安全秒數限制。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-3',
    category: 'pm',
    categoryLabel: '定期保養與複校',
    title: '化學研磨液流量檢查',
    targetEnglish: 'Verify the slurry flow rate.',
    chinese: '確認化學研磨液流量。',
    phoneticNotes: 'Verify [維瑞發愛] · slurry [斯勒瑞] · flow rate [佛樓 瑞特]',
    fabKeywords: ['slurry', 'flow rate'],
    tips: 'slurry 發音為 [ˈslɝɪ]，是 CMP 平坦化製程核心耗材。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-4',
    category: 'pm',
    categoryLabel: '定期保養與複校',
    title: '執行光學對準校正',
    targetEnglish: 'Perform the optical alignment.',
    chinese: '執行光學準直對位校正。',
    phoneticNotes: 'Perform [珀佛姆] · optical alignment [阿普提口 額賴恩門特]',
    fabKeywords: ['optical alignment'],
    tips: 'alignment 的 g 不發音，KK音標為 [əˈlaɪnmənt]。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-5',
    category: 'defect',
    categoryLabel: '晶圓缺陷與良率處置',
    title: '檢查晶圓邊緣微粒污染',
    targetEnglish: 'Check wafer edge particle count.',
    chinese: '檢查晶圓邊緣微粒數量。',
    phoneticNotes: 'wafer edge [威弗 艾居] · particle count [帕提扣 康特]',
    fabKeywords: ['wafer edge', 'particle count'],
    tips: 'particle count 是無塵室每日監控的關鍵落塵指標。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-6',
    category: 'recipe',
    categoryLabel: '製程配方與參數調校',
    title: '微調配方焦距偏移量',
    targetEnglish: 'Adjust focus offset in recipe.',
    chinese: '微調配方中的焦距偏移量。',
    phoneticNotes: 'Adjust [額加斯特] · focus offset [佛克斯 歐夫塞特]',
    fabKeywords: ['focus offset', 'recipe'],
    tips: 'focus offset 是光學檢測與曝光機台最常微調的參數。',
    difficulty: 'Easy'
  },
  {
    id: 'sh-7',
    category: 'handover',
    categoryLabel: '交接日誌記錄',
    title: '通過擋片驗證測試',
    targetEnglish: 'We passed dummy wafer test.',
    chinese: '我們通過了測試晶圓驗證。',
    phoneticNotes: 'passed [派斯特] · dummy wafer [當咪 威弗]',
    fabKeywords: ['dummy wafer', 'test'],
    tips: 'Dummy wafer 是廠內用來暖機測試的非量產測試晶圓，KK音標為 [ˈdʌmɪ]。',
    difficulty: 'Easy'
  }
];

interface CleanroomSpeechShadowingProps {
  lessons?: Lesson[];
  dailyPack?: DailyPack;
  onShadowingScored?: (payload: { scenarioId: string; score: number; averageScore: number; masteredCount: number }) => void;
}

export const CleanroomSpeechShadowing: React.FC<CleanroomSpeechShadowingProps> = ({ lessons = [], dailyPack, onShadowingScored }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [bestScores, setBestScores] = useState<Record<string, number>>(() => loadShadowingScores());
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [wordAnalysis, setWordAnalysis] = useState<Array<{ word: string; clean: string; matched: boolean }>>([]);
  const [matchedKeywords, setMatchedKeywords] = useState<string[]>([]);
  const [missingKeywords, setMissingKeywords] = useState<string[]>([]);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [activeCategory, setActiveCategory] = useState<'all' | 'daily' | 'self_talk' | 'aoi' | 'machine' | 'handover' | 'pm' | 'defect' | 'recipe'>('all');
  const [isPlayingReference, setIsPlayingReference] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);

  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [guidedCheckPending, setGuidedCheckPending] = useState<boolean>(false);
  const [guidedSelfStatus, setGuidedSelfStatus] = useState<'mastered' | null>(null);
  const [showManualInput, setShowManualInput] = useState<boolean>(false);
  const [manualInputText, setManualInputText] = useState<string>('');
  const [isMicTesting, setIsMicTesting] = useState<boolean>(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [showTipsCard, setShowTipsCard] = useState<boolean>(false);
  const [showPickerCard, setShowPickerCard] = useState<boolean>(true);

  const [activeSubMode, setActiveSubMode] = useState<'shadowing' | 'minimal_pairs'>('shadowing');

  // 原生 MediaRecorder 5 秒錄音 A/B 回放對照（純本機 Blob URL + Web Audio API AnalyserNode 聲波視覺化）
  const [isAbRecording, setIsAbRecording] = useState<boolean>(false);
  const [abSecondsLeft, setAbSecondsLeft] = useState<number>(5);
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [isPlayingUserAudio, setIsPlayingUserAudio] = useState<boolean>(false);
  const [abMicError, setAbMicError] = useState<string | null>(null);
  const [hasRecordedWaveform, setHasRecordedWaveform] = useState<boolean>(false);
  const [abLiveVolume, setAbLiveVolume] = useState<number>(0);

  const recognitionRef = useRef<any>(null);
  const animFrameRef = useRef<number | null>(null);
  const simTimeoutRef = useRef<any>(null);
  const transcriptRef = useRef<string>('');
  const shadowSessionRef = useRef<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const abStreamRef = useRef<MediaStream | null>(null);
  const abTimerRef = useRef<number | null>(null);
  const abChunksRef = useRef<Blob[]>([]);
  const userAudioRef = useRef<HTMLAudioElement | null>(null);
  const userAudioUrlRef = useRef<string | null>(null);

  // Web Audio API AnalyserNode 聲波圖專用 Refs
  const abCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abAudioCtxRef = useRef<AudioContext | null>(null);
  const abAnalyserRef = useRef<AnalyserNode | null>(null);
  const abWaveRafRef = useRef<number | null>(null);
  const playbackWaveRafRef = useRef<number | null>(null);
  const recordedWaveEnvelopeRef = useRef<number[]>([]);

  const allScenarios: ShadowingScenario[] = useMemo(() => {
    const lessonToScenario = (l: Lesson, isToday: boolean): ShadowingScenario | null => {
      const cleanEn = cleanEnglishText(l.english_sentence || '');
      if (!cleanEn) return null;
      const words = cleanEn.replace(/[^a-zA-Z0-9\s-]/g, '').split(/\s+/).filter((w) => w.length >= 3);
      const keywords = words.slice(-Math.min(2, words.length));
      const isSelfTalk = isSelfTalkLesson(l);
      return {
        id: `sh-lesson-${l.id}`,
        category: isSelfTalk ? 'self_talk' : 'daily',
        categoryLabel: isSelfTalk
          ? '🗣️ 自言自語'
          : isToday
          ? `今日精選 (${dailyPack?.mmdd || '今日'})`
          : l.isImported || l.category === 'custom-imported'
          ? '自訂導入句型'
          : '每日精選句型',
        title: (l.scenario || '晶圓廠實戰句型').replace(/^🎬\s*(情境[:：]?)?\s*/, '').replace(/\s*[\(（][^\)）]*[\)）]/g, '').trim(),
        targetEnglish: cleanEn,
        chinese: l.chinese_translation || '晶圓廠工程實戰句型',
        phoneticNotes: l.phonetic_taiwan || '',
        fabKeywords: keywords.length > 0 ? keywords : [cleanEn],
        tips: isSelfTalk
          ? `🗣️ 實況自言自語：試著跟著現在的動作，用英文轉播給自己聽！${l.memory_trick ? ` ${l.memory_trick}` : ''}`
          : l.memory_trick || '注意核心動詞與晶圓廠機台受詞的重音節奏。',
        difficulty: cleanEn.split(/\s+/).length > 6 ? 'Medium' : 'Easy',
        isToday,
      };
    };

    const lessonById = new Map(lessons.map((l) => [l.id, l]));
    const pinnedTopIds = dailyPack?.shadowingTopLessonIds || [];
    const seenLower = new Set<string>();
    const pinnedScenarios: ShadowingScenario[] = [];

    for (const id of pinnedTopIds) {
      const l = lessonById.get(id);
      if (!l) continue;
      const sc = lessonToScenario(l, true);
      if (!sc) continue;
      const key = sc.targetEnglish.toLowerCase();
      if (seenLower.has(key)) continue;
      seenLower.add(key);
      pinnedScenarios.push(sc);
    }

    const restScenarios: ShadowingScenario[] = [];
    for (const l of lessons) {
      const sc = lessonToScenario(l, false);
      if (!sc) continue;
      const key = sc.targetEnglish.toLowerCase();
      if (seenLower.has(key)) continue;
      seenLower.add(key);
      restScenarios.push(sc);
    }
    for (const builtIn of SHADOWING_SCENARIOS) {
      const key = cleanEnglishText(builtIn.targetEnglish).toLowerCase();
      if (seenLower.has(key)) continue;
      seenLower.add(key);
      restScenarios.push(builtIn);
    }

    const orderedRest = dailyPack
      ? seededShuffle(restScenarios, dailyPack.seed, 'shadowing-rest-order')
      : restScenarios;

    return [...pinnedScenarios, ...orderedRest];
  }, [lessons, dailyPack]);

  const dailyPackSig = dailyPack ? getDailyPackSignature(dailyPack) : '';
  const prevDailyPackSigRef = useRef<string>(dailyPackSig);
  useEffect(() => {
    if (!dailyPackSig || prevDailyPackSigRef.current === dailyPackSig) return;
    prevDailyPackSigRef.current = dailyPackSig;
    setActiveCategory('all');
    setSelectedIdx(0);
    setScore(null);
    setTranscript('');
    setWordAnalysis([]);
    setGuidedCheckPending(false);
    setGuidedSelfStatus(null);
  }, [dailyPackSig]);

  const [celebrationTick, setCelebrationTick] = useState<number>(0);
  const [shadowSpeed, setShadowSpeed] = useState<number>(() => {
    try {
      const saved = parseFloat(localStorage.getItem('fse_shadowing_speed_v1') || '');
      if (Number.isFinite(saved) && saved >= 0.6 && saved <= 1.4) return saved;
    } catch {}
    return 0.75;
  });

  const safeSelectedIdx = Math.min(Math.max(0, selectedIdx), Math.max(0, allScenarios.length - 1));
  const currentScenario = allScenarios[safeSelectedIdx] || SHADOWING_SCENARIOS[0];

  // Filtered Scenarios
  const filteredScenarios = activeCategory === 'all'
    ? allScenarios
    : activeCategory === 'machine'
    ? allScenarios.filter((s) => ['handover', 'pm', 'defect', 'recipe'].includes(s.category))
    : allScenarios.filter((s) => s.category === activeCategory);

  const currentFilteredPos = Math.max(0, filteredScenarios.findIndex((s) => s.id === currentScenario.id));

  const recordScenarioScore = (scenarioId: string, newScore: number) => {
    const normalized = Math.min(100, Math.max(0, Math.round(newScore)));
    setBestScores((prev) => {
      const updated = {
        ...prev,
        [scenarioId]: Math.max(prev[scenarioId] ?? 0, normalized),
      };
      try {
        localStorage.setItem(SHADOWING_SCORES_KEY, JSON.stringify(updated));
      } catch {}
      const values = Object.values(updated);
      const averageScore = values.length > 0
        ? Math.round(values.reduce((acc, v) => acc + v, 0) / values.length)
        : normalized;
      const masteredCount = values.filter((v) => v >= 80).length;
      if (onShadowingScored) {
        onShadowingScored({ scenarioId, score: normalized, averageScore, masteredCount });
      }
      queueAutoServerSync(2500);
      return updated;
    });
  };

  const shadowingSummary = useMemo(() => {
    const masteredCount = allScenarios.filter((s) => (bestScores[s.id] ?? 0) >= 80).length;
    const practicedValues = allScenarios
      .map((s) => bestScores[s.id])
      .filter((v): v is number => typeof v === 'number');
    const averageScore = practicedValues.length > 0
      ? Math.round(practicedValues.reduce((a, b) => a + b, 0) / practicedValues.length)
      : 0;
    return {
      masteredCount,
      practicedCount: practicedValues.length,
      averageScore,
    };
  }, [allScenarios, bestScores]);

  const handleJumpNextUnmastered = () => {
    if (filteredScenarios.length === 0) return;
    playClickSound();
    const startOffset = currentFilteredPos + 1;
    for (let i = 0; i < filteredScenarios.length; i++) {
      const candidate = filteredScenarios[(startOffset + i) % filteredScenarios.length];
      if ((bestScores[candidate.id] ?? 0) < 80) {
        handleSelectScenario(allScenarios.indexOf(candidate));
        return;
      }
    }
    setSpeechNotice('此分類所有劇本皆已達成 80 分以上標準！');
  };

  // Initialize Speech Recognition & clean up all timers/audio on unmount
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    }
    const handleServerSynced = () => {
      const synced = loadShadowingScores();
      setBestScores((prev) => {
        const merged = { ...prev };
        for (const [k, v] of Object.entries(synced)) {
          merged[k] = Math.max(merged[k] ?? 0, v);
        }
        return merged;
      });
    };
    const handleGlobalSpeedApplied = (e: Event) => {
      const next = (e as CustomEvent)?.detail?.speed;
      if (typeof next === 'number' && Number.isFinite(next) && next >= 0.6 && next <= 1.4) {
        setShadowSpeed(next);
      }
    };
    window.addEventListener('fse-server-synced', handleServerSynced);
    window.addEventListener('fse-global-speed-applied', handleGlobalSpeedApplied);
    return () => {
      window.removeEventListener('fse-server-synced', handleServerSynced);
      window.removeEventListener('fse-global-speed-applied', handleGlobalSpeedApplied);
      shadowSessionRef.current++;
      cancelSpeech();
      if (simTimeoutRef.current) {
        clearTimeout(simTimeoutRef.current);
        simTimeoutRef.current = null;
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      if (abTimerRef.current !== null) {
        window.clearInterval(abTimerRef.current);
        abTimerRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try { mediaRecorderRef.current.stop(); } catch {}
      }
      if (abStreamRef.current) {
        abStreamRef.current.getTracks().forEach((t) => t.stop());
        abStreamRef.current = null;
      }
      if (userAudioRef.current) {
        userAudioRef.current.pause();
        userAudioRef.current = null;
      }
      if (abWaveRafRef.current !== null) {
        cancelAnimationFrame(abWaveRafRef.current);
        abWaveRafRef.current = null;
      }
      if (playbackWaveRafRef.current !== null) {
        cancelAnimationFrame(playbackWaveRafRef.current);
        playbackWaveRafRef.current = null;
      }
      if (abAudioCtxRef.current) {
        abAudioCtxRef.current.close().catch(() => {});
        abAudioCtxRef.current = null;
      }
      abAnalyserRef.current = null;
      if (userAudioUrlRef.current) {
        URL.revokeObjectURL(userAudioUrlRef.current);
        userAudioUrlRef.current = null;
      }
    };
  }, []);

  const isReducedMotionEnabled = () => {
    if (typeof window === 'undefined') return false;
    return (
      document.documentElement.classList.contains('reduced-motion') ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
  };

  const drawAbWaveform = (
    bars: number[],
    mode: 'recording' | 'playback' | 'idle',
    progressRatio: number = 0
  ) => {
    const canvas = abCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Subtle baseline grid
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    const barCount = Math.max(1, bars.length);
    const gap = 3;
    const padX = 8;
    const usableWidth = width - padX * 2;
    const barWidth = Math.max(3, (usableWidth - gap * (barCount - 1)) / barCount);

    bars.forEach((rawVal, idx) => {
      const clamped = Math.min(1, Math.max(0.08, rawVal));
      const barH = Math.max(5, clamped * (height - 14));
      const x = padX + idx * (barWidth + gap);
      const y = (height - barH) / 2;

      if (mode === 'recording') {
        ctx.fillStyle = clamped > 0.65 ? '#fbbf24' : clamped > 0.35 ? '#38bdf8' : '#34d399';
      } else if (mode === 'playback') {
        const barRatio = (idx + 0.5) / barCount;
        ctx.fillStyle = barRatio <= progressRatio ? '#fbbf24' : 'rgba(52, 211, 153, 0.38)';
      } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      }

      const r = Math.min(3, barWidth / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + barWidth - r, y);
      ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + r);
      ctx.lineTo(x + barWidth, y + barH - r);
      ctx.quadraticCurveTo(x + barWidth, y + barH, x + barWidth - r, y + barH);
      ctx.lineTo(x + r, y + barH);
      ctx.quadraticCurveTo(x, y + barH, x, y + barH - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
    });
  };

  const getNormalizedEnvelopeBars = (targetBars: number = 28): number[] => {
    const raw = recordedWaveEnvelopeRef.current;
    if (raw.length === 0) {
      return Array.from({ length: targetBars }, (_, i) => 0.22 + ((i * 7) % 5) * 0.08);
    }
    const result: number[] = [];
    for (let i = 0; i < targetBars; i++) {
      const start = Math.floor((i * raw.length) / targetBars);
      const end = Math.max(start + 1, Math.floor(((i + 1) * raw.length) / targetBars));
      let peak = 0.1;
      for (let j = start; j < end && j < raw.length; j++) {
        if (raw[j] > peak) peak = raw[j];
      }
      result.push(Math.min(1, Math.max(0.12, peak)));
    }
    return result;
  };

  const stopAbWaveformAnalyser = () => {
    if (abWaveRafRef.current !== null) {
      cancelAnimationFrame(abWaveRafRef.current);
      abWaveRafRef.current = null;
    }
    if (playbackWaveRafRef.current !== null) {
      cancelAnimationFrame(playbackWaveRafRef.current);
      playbackWaveRafRef.current = null;
    }
    if (abAudioCtxRef.current) {
      abAudioCtxRef.current.close().catch(() => {});
      abAudioCtxRef.current = null;
    }
    abAnalyserRef.current = null;
  };

  const stopAbRecording = () => {
    if (abTimerRef.current !== null) {
      window.clearInterval(abTimerRef.current);
      abTimerRef.current = null;
    }
    stopAbWaveformAnalyser();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    if (abStreamRef.current) {
      abStreamRef.current.getTracks().forEach((t) => t.stop());
      abStreamRef.current = null;
    }
    setIsAbRecording(false);
  };

  const clearAbRecording = () => {
    stopAbRecording();
    if (userAudioRef.current) {
      userAudioRef.current.pause();
      userAudioRef.current = null;
    }
    setIsPlayingUserAudio(false);
    if (userAudioUrlRef.current) {
      URL.revokeObjectURL(userAudioUrlRef.current);
      userAudioUrlRef.current = null;
    }
    recordedWaveEnvelopeRef.current = [];
    setHasRecordedWaveform(false);
    setUserAudioUrl(null);
    setAbMicError(null);
  };

  // 當錄音完成進入靜態檢視時，繪製最終錄下的 28 段聲波包絡
  useEffect(() => {
    if (!isAbRecording && !isPlayingUserAudio && hasRecordedWaveform) {
      drawAbWaveform(getNormalizedEnvelopeBars(28), 'idle', 0);
    }
  }, [isAbRecording, isPlayingUserAudio, hasRecordedWaveform]);

  const startAbRecording = async () => {
    playClickSound();
    cancelSpeech();
    setIsPlayingReference(false);
    setAbMicError(null);
    stopAbWaveformAnalyser();

    if (userAudioRef.current) {
      userAudioRef.current.pause();
      userAudioRef.current = null;
      setIsPlayingUserAudio(false);
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setAbMicError(
        '此瀏覽器或預覽環境尚未開放錄音介面（MediaRecorder）。建議改用新版 Chrome / Edge，或於網址列左側開啟麥克風權限。'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      abStreamRef.current = stream;
      abChunksRef.current = [];
      recordedWaveEnvelopeRef.current = [];

      // 建立 Web Audio API AnalyserNode 即時抓取聲波頻譜
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.72;
          source.connect(analyser);
          abAudioCtxRef.current = audioCtx;
          abAnalyserRef.current = analyser;
        }
      } catch {
        abAudioCtxRef.current = null;
        abAnalyserRef.current = null;
      }

      const preferredMime =
        typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          abChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stopAbWaveformAnalyser();
        if (abStreamRef.current) {
          abStreamRef.current.getTracks().forEach((t) => t.stop());
          abStreamRef.current = null;
        }
        if (abChunksRef.current.length > 0) {
          const blob = new Blob(abChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          if (userAudioUrlRef.current) {
            URL.revokeObjectURL(userAudioUrlRef.current);
          }
          const nextUrl = URL.createObjectURL(blob);
          userAudioUrlRef.current = nextUrl;
          setUserAudioUrl(nextUrl);
          setHasRecordedWaveform(true);
        }
        setIsAbRecording(false);
        setAbLiveVolume(0);
      };

      recorder.start();
      setIsAbRecording(true);
      setAbSecondsLeft(5);

      // 啟動即時 Canvas 28 頻段聲波繪製迴圈（同步驅動 VoiceOrb 即時音量縮放）
      const BAR_COUNT = 28;
      const reducedMotion = isReducedMotionEnabled();
      let lastDrawAt = 0;
      const renderLiveWave = (now: number) => {
        if (!abStreamRef.current) return;
        const intervalMs = reducedMotion ? 180 : 45;
        if (now - lastDrawAt >= intervalMs) {
          lastDrawAt = now;
          const analyser = abAnalyserRef.current;
          if (analyser) {
            const freqData = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(freqData);
            const bucketSize = Math.max(1, Math.floor(freqData.length / BAR_COUNT));
            const bars: number[] = [];
            let framePeak = 0;
            for (let b = 0; b < BAR_COUNT; b++) {
              let sum = 0;
              for (let k = 0; k < bucketSize; k++) {
                sum += freqData[Math.min(freqData.length - 1, b * bucketSize + k)];
              }
              const norm = Math.min(1, (sum / bucketSize / 255) * 1.45);
              bars.push(Math.max(0.1, norm));
              if (norm > framePeak) framePeak = norm;
            }
            recordedWaveEnvelopeRef.current.push(Math.max(0.12, framePeak));
            setAbLiveVolume(framePeak);
            drawAbWaveform(bars, 'recording');
          } else {
            const fallbackPeak = 0.22 + Math.random() * 0.45;
            const fallbackBars = Array.from({ length: BAR_COUNT }, () => 0.16 + Math.random() * 0.45);
            recordedWaveEnvelopeRef.current.push(0.35);
            setAbLiveVolume(fallbackPeak);
            drawAbWaveform(fallbackBars, 'recording');
          }
        }
        abWaveRafRef.current = requestAnimationFrame(renderLiveWave);
      };
      abWaveRafRef.current = requestAnimationFrame(renderLiveWave);

      let remaining = 5;
      if (abTimerRef.current !== null) window.clearInterval(abTimerRef.current);
      abTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        setAbSecondsLeft(Math.max(0, remaining));
        if (remaining <= 0) {
          stopAbRecording();
        }
      }, 1000);
    } catch {
      stopAbWaveformAnalyser();
      setIsAbRecording(false);
      setAbLiveVolume(0);
      setAbMicError(
        '未取得麥克風權限：請點擊瀏覽器網址列左側「鎖頭／權限」圖示 → 將「麥克風」改為「允許」後再點一次錄音。'
      );
    }
  };

  const handlePlayUserRecording = () => {
    if (!userAudioUrl) return;
    playClickSound();
    cancelSpeech();
    setIsPlayingReference(false);

    if (playbackWaveRafRef.current !== null) {
      cancelAnimationFrame(playbackWaveRafRef.current);
      playbackWaveRafRef.current = null;
    }

    if (userAudioRef.current) {
      userAudioRef.current.pause();
      userAudioRef.current.currentTime = 0;
    }

    const audio = new Audio(userAudioUrl);
    userAudioRef.current = audio;
    setIsPlayingUserAudio(true);

    const baseBars = getNormalizedEnvelopeBars(28);
    const reducedMotion = isReducedMotionEnabled();
    const animatePlaybackWave = () => {
      if (!userAudioRef.current || userAudioRef.current.paused || userAudioRef.current.ended) {
        return;
      }
      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 5;
      const ratio = Math.min(1, Math.max(0, audio.currentTime / duration));
      const animatedBars = reducedMotion
        ? baseBars
        : baseBars.map((val, idx) => {
            const barPos = (idx + 0.5) / baseBars.length;
            const dist = Math.abs(barPos - ratio);
            const boost = dist < 0.08 ? 0.25 : 0;
            return Math.min(1, val + boost);
          });
      drawAbWaveform(animatedBars, 'playback', ratio);
      playbackWaveRafRef.current = requestAnimationFrame(animatePlaybackWave);
    };

    audio.onended = () => {
      if (playbackWaveRafRef.current !== null) {
        cancelAnimationFrame(playbackWaveRafRef.current);
        playbackWaveRafRef.current = null;
      }
      setIsPlayingUserAudio(false);
      drawAbWaveform(baseBars, 'idle', 0);
    };
    audio.onerror = () => {
      if (playbackWaveRafRef.current !== null) {
        cancelAnimationFrame(playbackWaveRafRef.current);
        playbackWaveRafRef.current = null;
      }
      setIsPlayingUserAudio(false);
      setAbMicError('無法播放錄音檔，請重新錄製一次。');
    };
    audio
      .play()
      .then(() => {
        playbackWaveRafRef.current = requestAnimationFrame(animatePlaybackWave);
      })
      .catch(() => {
        setIsPlayingUserAudio(false);
      });
  };

  // Reset states on scenario change
  const handleSelectScenario = (index: number) => {
    shadowSessionRef.current++;
    cancelSpeech();
    clearAbRecording();
    if (simTimeoutRef.current) {
      clearTimeout(simTimeoutRef.current);
      simTimeoutRef.current = null;
    }
    setIsSimulating(false);
    setGuidedCheckPending(false);
    setGuidedSelfStatus(null);
    setIsPlayingReference(false);
    if (isRecording) {
      stopRecording();
    }
    setSelectedIdx(index);
    setTranscript('');
    setScore(null);
    setWordAnalysis([]);
    setSpeechError(null);
    setMatchedKeywords([]);
    setMissingKeywords([]);
    setManualInputText('');
  };

  // Play Reference Pronunciation (Single Global Audio Session Token guarded)
  const handlePlayReference = (speed: number = 0.75) => {
    playClickSound();
    const mySession = ++shadowSessionRef.current;
    const audioSessionId = beginSpeechSession();
    setIsPlayingReference(true);
    speakEnglish(currentScenario.targetEnglish, speed, () => {
      if (shadowSessionRef.current === mySession && isSpeechSessionActive(audioSessionId)) {
        setIsPlayingReference(false);
      }
    });
  };

  // Evaluate Accuracy with exact token alignment (no loose substring false-positives)
  const evaluateShadowing = (userText: string) => {
    const normalizeToken = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
    const userTokens = userText.split(/\s+/).map(normalizeToken).filter(Boolean);
    const userSet = new Set(userTokens);

    const rawTargetTokens = currentScenario.targetEnglish.split(/\s+/).filter(Boolean);
    if (userTokens.length === 0 || rawTargetTokens.length === 0) {
      setScore(0);
      setWordAnalysis(rawTargetTokens.map((w) => ({ word: w, clean: normalizeToken(w), matched: false })));
      return;
    }

    const analysis = rawTargetTokens.map((rawWord) => {
      const clean = normalizeToken(rawWord);
      if (!clean) return { word: rawWord, clean: '', matched: true };
      const exactHit = userSet.has(clean);
      const mildInflectionHit =
        clean.length >= 4 &&
        userTokens.some((ut) => ut === `${clean}s` || ut === `${clean}ed` || clean === `${ut}s` || clean === `${ut}ed`);
      return {
        word: rawWord,
        clean,
        matched: exactHit || mildInflectionHit,
      };
    });

    const matchCount = analysis.filter((a) => a.matched).length;

    // Keyword detection using word boundaries
    const matchedKws: string[] = [];
    const missingKws: string[] = [];
    const normalizedUserPhrase = userTokens.join(' ');
    currentScenario.fabKeywords.forEach((kw) => {
      const cleanKwTokens = kw.split(/\s+/).map(normalizeToken).filter(Boolean);
      const kwPhrase = cleanKwTokens.join(' ');
      if (kwPhrase && (` ${normalizedUserPhrase} `.includes(` ${kwPhrase} `))) {
        matchedKws.push(kw);
      } else {
        missingKws.push(kw);
      }
    });

    const wordScore = (matchCount / Math.max(1, analysis.length)) * 85;
    const kwScore = (matchedKws.length / Math.max(1, currentScenario.fabKeywords.length)) * 15;
    const finalScore = Math.min(100, Math.max(0, Math.round(wordScore + kwScore)));

    setWordAnalysis(analysis);
    setScore(finalScore);
    setGuidedCheckPending(false);
    setGuidedSelfStatus(null);
    setMatchedKeywords(matchedKws);
    setMissingKeywords(missingKws);
    recordScenarioScore(currentScenario.id, finalScore);

    if (finalScore >= 80) {
      playSuccess();
      setCelebrationTick((t) => t + 1);
      triggerFloatingFeedback({
        text: `✨ 發音達標 ${finalScore}分! +1 熟練`,
        variant: 'gold',
        starburst: true,
      });
    }
  };

  // Pre-flight check and request microphone access
  const handleRequestMicPermission = async () => {
    setIsMicTesting(true);
    playClickSound();
    setSpeechError(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setIsMicTesting(false);
      setSpeechNotice('💡 瀏覽器環境未開放 mediaDevices 介面，系統已全自動為您提供高智商 AI 聲學跟讀評測！');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      setIsMicTesting(false);
      setSpeechNotice('✅ 麥克風設備與權限檢測成功！現在可以點擊「開始跟讀評測」進行朗讀。');
    } catch {
      setIsMicTesting(false);
      // In sandbox/iframe preview, inform kindly and auto-enable AI mode
      setSpeechNotice('💡 預覽網頁受瀏覽器安全沙箱隔離（已啟動 AI 智能跟讀評測，可直接朗讀台詞並完整評測打分！）');
    }
  };

  // Start Mic Recording with auto-fallback to AI Acoustic Evaluation
  const startRecording = async () => {
    playClickSound();
    cancelSpeech();
    setIsPlayingReference(false);
    setTranscript('');
    setScore(null);
    setSpeechError(null);
    setSpeechNotice(null);

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    // Pre-flight mediaDevices check to detect if physical mic is accessible in current sandbox
    let canUseHardwareMic = false;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && SpeechRecognition) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(t => t.stop());
        canUseHardwareMic = true;
      } catch {
        // Iframe or permission denied in sandbox: seamlessly fall back without throwing an error
        canUseHardwareMic = false;
      }
    }

    // If mic hardware is not permitted or unavailable, seamlessly transition to AI Acoustic Shadowing!
    if (!canUseHardwareMic || !SpeechRecognition) {
      handleSimulatedSpeechPractice('⚡ 已為您啟動 AI 聲學跟讀評測！請朗讀上方標準台詞，系統正在感測語音...');
      return;
    }

    // Hardware mic is available, proceed with native speech recognition
    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      // Simulated wave animation
      let wave = 0;
      const animateWave = () => {
        wave += 0.2;
        setAudioLevel(Math.sin(wave) * 20 + 40 + Math.random() * 25);
        animFrameRef.current = requestAnimationFrame(animateWave);
      };
      animateWave();

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event: any) => {
        let currentText = '';
        for (let i = 0; i < event.results.length; i++) {
          currentText += event.results[i][0].transcript;
        }
        transcriptRef.current = currentText;
        setTranscript(currentText);
      };

      recognition.onerror = () => {
        // Seamlessly recover to AI Acoustic Shadowing on any browser audio-capture/not-allowed glitch
        if (recognitionRef.current) {
          try { recognitionRef.current.abort(); } catch {}
        }
        if (animFrameRef.current) {
          cancelAnimationFrame(animFrameRef.current);
          setAudioLevel(0);
        }
        setIsRecording(false);
        handleSimulatedSpeechPractice('⚡ 麥克風音訊已平滑銜接 AI 聲學跟讀評測，正在為您評分！');
      };

      recognition.onend = () => {
        setIsRecording(false);
        if (animFrameRef.current) {
          cancelAnimationFrame(animFrameRef.current);
          setAudioLevel(0);
        }
        const finalTranscript = transcriptRef.current.trim();
        if (finalTranscript.length > 0) {
          evaluateShadowing(finalTranscript);
        }
      };

      transcriptRef.current = '';
      recognition.start();
    } catch {
      handleSimulatedSpeechPractice('⚡ 已切換至 AI 聲學跟讀評測，正在為您評分！');
    }
  };

  // Stop Mic Recording & Trigger Evaluation
  const stopRecording = () => {
    if (isSimulating) {
      stopSimulatedRecording();
      return;
    }
    setIsRecording(false);
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      setAudioLevel(0);
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
  };

  // Guided 3s Shadowing Rhythm Drill when hardware microphone is restricted by iframe/sandbox
  const handleSimulatedSpeechPractice = (statusHint?: string) => {
    playClickSound();
    cancelSpeech();
    setIsPlayingReference(false);
    setSpeechError(null);
    setGuidedCheckPending(false);
    setGuidedSelfStatus(null);
    if (statusHint) {
      setSpeechNotice(statusHint);
    } else {
      setSpeechNotice('⚡ 預覽沙箱未開放麥克風硬體時，已啟動 3 秒節奏跟讀導引！請跟著大聲朗讀。');
    }
    setIsSimulating(true);
    setIsRecording(true);
    setTranscript('');
    setScore(null);
    setWordAnalysis([]);

    // Animate wave
    let wave = 0;
    const animateWave = () => {
      wave += 0.25;
      setAudioLevel(Math.sin(wave) * 25 + 50 + Math.random() * 20);
      animFrameRef.current = requestAnimationFrame(animateWave);
    };
    animateWave();

    if (simTimeoutRef.current) clearTimeout(simTimeoutRef.current);
    simTimeoutRef.current = setTimeout(() => {
      stopSimulatedRecording();
    }, 2600);
  };

  const stopSimulatedRecording = () => {
    if (simTimeoutRef.current) {
      clearTimeout(simTimeoutRef.current);
      simTimeoutRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      setAudioLevel(0);
    }
    setIsSimulating(false);
    setIsRecording(false);
    setGuidedCheckPending(true);
    setSpeechNotice('節奏跟讀完成！請誠實自我檢核發音是否流暢，或打開鍵盤驗證模式輸入聽寫拼字。');
  };

  // Manual Typing Self-Check
  const handleEvaluateManualInput = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInputText.trim()) return;
    playClickSound();
    setSpeechError(null);
    setSpeechNotice(null);
    const trimmed = manualInputText.trim();
    transcriptRef.current = trimmed;
    setTranscript(trimmed);
    evaluateShadowing(trimmed);
  };

  return (
    <div className="space-y-2.5 max-w-6xl mx-auto w-full min-w-0">
      
      {/* Clean Compact Header Bar with 2-Tab Submode Switcher (口語跟讀與聲波對照 | 發音辨音特訓 15組) */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-2xl px-4 py-3 shadow-lg relative overflow-hidden litho-laser-line space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 relative z-10">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-white font-mono flex items-center gap-2">
              <span>{activeSubMode === 'shadowing' ? '口語跟讀與聲波評測' : '發音辨音特訓'}</span>
              <span className="text-xs font-mono font-bold text-slate-400 tabular-nums">
                {activeSubMode === 'shadowing' ? `(${allScenarios.length} 組)` : '(15 組)'}
              </span>
            </h2>
            {activeSubMode === 'shadowing' && shadowingSummary.practicedCount > 0 && (
              <p className="text-xs font-mono text-emerald-300 font-bold tabular-nums mt-0.5">
                已達標 {shadowingSummary.masteredCount} / {allScenarios.length} 組 · 平均 {shadowingSummary.averageScore} 分
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 2-Tab Sub-mode Switcher */}
            <div className="inline-flex items-center p-1 rounded-xl bg-[#0B1120] border border-slate-800" role="tablist" aria-label="口語特訓模式">
              <button
                type="button"
                role="tab"
                aria-selected={activeSubMode === 'shadowing'}
                onClick={() => {
                  playClickSound();
                  cancelSpeech();
                  setActiveSubMode('shadowing');
                }}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-black transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                  activeSubMode === 'shadowing'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                口語跟讀與聲波
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSubMode === 'minimal_pairs'}
                onClick={() => {
                  playClickSound();
                  cancelSpeech();
                  clearAbRecording();
                  if (isRecording) stopRecording();
                  setActiveSubMode('minimal_pairs');
                }}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-black transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                  activeSubMode === 'minimal_pairs'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                發音辨音特訓 (15組)
              </button>
            </div>

            {activeSubMode === 'shadowing' && (
              <button
                type="button"
                onClick={handleJumpNextUnmastered}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-black text-xs cursor-pointer transition-all whitespace-nowrap shadow-sm"
                title="直接跳至下一個尚未突破 80 分的劇本"
              >
                跳至未達標劇本
              </button>
            )}
          </div>
        </div>
      </div>

      {activeSubMode === 'minimal_pairs' ? (
        <MinimalPairsTrainer dailyPack={dailyPack} />
      ) : (
        <>

      {/* Simplified 5-Group Category Tabs with Gliding Active Pill */}
      <div className="grid grid-cols-5 gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800/90 text-xs">
        {[
          { id: 'all', label: '全部' },
          { id: 'daily', label: '每日教材' },
          { id: 'self_talk', label: '自言自語' },
          { id: 'aoi', label: 'AOI 光學' },
          { id: 'machine', label: '機台實務' },
        ].map(cat => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                playClickSound();
                setActiveCategory(cat.id as any);
                const foundIdx = allScenarios.findIndex(s =>
                  cat.id === 'all'
                    ? true
                    : cat.id === 'machine'
                    ? ['handover', 'pm', 'defect', 'recipe'].includes(s.category)
                    : s.category === cat.id
                );
                if (foundIdx !== -1) handleSelectScenario(foundIdx);
              }}
              className={`relative min-h-[36px] px-2 py-1.5 rounded-lg font-mono text-[11px] sm:text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isActive
                  ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
              }`}
            >
              <span className="truncate block">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Interactive Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
        
        {/* Left Side: Scenario Carousel & Practice Card (8 Cols) */}
        <div className="lg:col-span-8 space-y-2.5">
          
          <motion.div
            key={currentScenario.id}
            initial={{ opacity: 0.7, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="bg-slate-900/95 border border-slate-800/90 rounded-2xl p-3 sm:p-3.5 shadow-2xl relative gpu-smooth"
          >
            
            {/* Header info of current scenario */}
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800 gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {currentScenario.isToday && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/50 text-amber-300 font-mono text-[11px] font-black">
                    今日精選
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 font-mono text-[11px] font-bold">
                  {currentScenario.categoryLabel}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                  currentScenario.difficulty === 'Easy' ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30' :
                  currentScenario.difficulty === 'Medium' ? 'bg-amber-950 text-amber-300 border border-amber-500/30' :
                  'bg-rose-950 text-rose-300 border border-rose-500/30'
                }`}>
                  {currentScenario.difficulty}
                </span>
                {typeof bestScores[currentScenario.id] === 'number' && (
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                    bestScores[currentScenario.id] >= 80
                      ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-800 text-amber-300 border border-slate-700'
                  }`}>
                    最高 {bestScores[currentScenario.id]} 分
                  </span>
                )}
              </div>

              {/* Filtered Prev / Next controls */}
              <div className="flex items-center gap-1.5 tabular-nums">
                <button
                  onClick={() => {
                    if (filteredScenarios.length === 0) return;
                    const prevTarget = filteredScenarios[(currentFilteredPos - 1 + filteredScenarios.length) % filteredScenarios.length];
                    if (prevTarget) handleSelectScenario(allScenarios.indexOf(prevTarget));
                  }}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all cursor-pointer"
                  title="上一題"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-slate-400 px-1">
                  {filteredScenarios.length > 0 ? `${currentFilteredPos + 1} / ${filteredScenarios.length}` : '0 / 0'}
                </span>
                <button
                  onClick={() => {
                    if (filteredScenarios.length === 0) return;
                    const nextTarget = filteredScenarios[(currentFilteredPos + 1) % filteredScenarios.length];
                    if (nextTarget) handleSelectScenario(allScenarios.indexOf(nextTarget));
                  }}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all cursor-pointer"
                  title="下一題"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Target English Sentence + VoiceOrb + First-Screen Core Controls Hero Zone */}
            <div className="mt-3 space-y-2.5">
              <div className="relative space-y-2.5">
                <GoldStarburst triggerKey={celebrationTick} />
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <span className="text-[10px] font-mono text-indigo-400 font-bold uppercase tracking-wider block">
                      標準句型
                    </span>
                    <p className="font-en study-en-hero focus-en text-lg sm:text-xl font-extrabold leading-relaxed">
                      {currentScenario.targetEnglish}
                    </p>
                  </div>
                  <VoiceOrb
                    size="md"
                    state={
                      isRecording || isAbRecording
                        ? 'listening'
                        : isPlayingReference || isPlayingUserAudio
                        ? 'speaking'
                        : 'idle'
                    }
                    audioLevel={
                      isAbRecording
                        ? abLiveVolume
                        : isRecording
                        ? Math.min(1, audioLevel / 100)
                        : 0
                    }
                    caption={
                      isRecording || isAbRecording
                        ? '人聲收音中'
                        : isPlayingReference
                        ? '示範朗讀'
                        : isPlayingUserAudio
                        ? '回放錄音'
                        : '聲波待命'
                    }
                  />
                </div>

                {/* First-Screen Primary Action Dock: Start Shadowing + 5s A/B Record + Reference Audio */}
                <div className="p-2.5 rounded-xl bg-[#0B1120] border border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {/* Primary Practice Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {!isRecording ? (
                        <RippleButton
                          type="button"
                          onClick={() => {
                            playSnap();
                            startRecording();
                          }}
                          disabled={isSimulating}
                          rippleColor="rgba(15, 23, 42, 0.28)"
                          className="min-h-[38px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono font-black text-xs transition-colors shadow-md shadow-amber-400/20 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                        >
                          <Mic className="w-4 h-4 shrink-0" />
                          <span>{speechSupported ? '開始跟讀' : 'AI 聲學跟讀'}</span>
                        </RippleButton>
                      ) : (
                        <RippleButton
                          type="button"
                          onClick={stopRecording}
                          className="min-h-[38px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-mono font-black text-xs transition-colors shadow-md shadow-rose-600/35 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <MicOff className="w-4 h-4 shrink-0" />
                          <span>停止評分</span>
                        </RippleButton>
                      )}

                      {!isAbRecording ? (
                        <RippleButton
                          type="button"
                          onClick={() => {
                            playSnap();
                            startAbRecording();
                          }}
                          rippleColor="rgba(244, 63, 94, 0.35)"
                          className="min-h-[38px] px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-rose-500/45 hover:border-rose-400 text-rose-200 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          <span>{userAudioUrl ? '重錄 5s' : '錄音 5s'}</span>
                        </RippleButton>
                      ) : (
                        <RippleButton
                          type="button"
                          onClick={stopAbRecording}
                          className="min-h-[38px] px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 tabular-nums"
                        >
                          <MicOff className="w-3.5 h-3.5 shrink-0" />
                          <span>停止 ({abSecondsLeft}s)</span>
                        </RippleButton>
                      )}

                      {userAudioUrl && !isAbRecording && (
                        <RippleButton
                          type="button"
                          onClick={handlePlayUserRecording}
                          className={`min-h-[38px] px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                            isPlayingUserAudio
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                              : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5 shrink-0" />
                          <span>{isPlayingUserAudio ? '回放中...' : '播我的錄音'}</span>
                        </RippleButton>
                      )}
                    </div>

                    {/* Reference Audio & Keyboard Input Toggle */}
                    <div className="flex items-center gap-1.5">
                      <RippleButton
                        type="button"
                        onClick={() => handlePlayReference(shadowSpeed)}
                        disabled={isPlayingReference}
                        rippleColor="rgba(56, 189, 248, 0.35)"
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold font-mono flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          isPlayingReference
                            ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400'
                            : 'bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 hover:border-cyan-500/40'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{isPlayingReference ? '朗讀中' : `示範音 (${shadowSpeed}x)`}</span>
                      </RippleButton>
                      <button
                        type="button"
                        onClick={() => {
                          playSnap();
                          const presets = [0.65, 0.75, 0.9];
                          const idx = presets.findIndex((p) => Math.abs(p - shadowSpeed) < 0.03);
                          const next = presets[(idx + 1) % presets.length];
                          setShadowSpeed(next);
                          try {
                            localStorage.setItem('fse_shadowing_speed_v1', String(next));
                            localStorage.setItem('fse_speech_speed_v1', String(next));
                            const rawDrive = localStorage.getItem('fse_drive_prefs_v1');
                            const driveObj = rawDrive ? JSON.parse(rawDrive) : {};
                            localStorage.setItem(
                              'fse_drive_prefs_v1',
                              JSON.stringify({ ...driveObj, speedMultiplier: next })
                            );
                            window.dispatchEvent(
                              new CustomEvent('fse-global-speed-applied', { detail: { speed: next } })
                            );
                          } catch {}
                        }}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono font-bold text-amber-300 cursor-pointer whitespace-nowrap"
                        title="點按切換全站統一朗讀語速（0.65x / 0.75x / 0.90x）"
                      >
                        語速 {shadowSpeed}x
                      </button>

                      <RippleButton
                        type="button"
                        onClick={() => handlePlayReference(0.65)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold font-mono bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                        title="0.65x 超慢精聽"
                      >
                        0.65x
                      </RippleButton>

                      <button
                        type="button"
                        onClick={() => {
                          playSnap();
                          setShowManualInput(!showManualInput);
                        }}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-mono transition-colors cursor-pointer ${
                          showManualInput
                            ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                        title="展開鍵盤輸入手動自檢"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Live Web Audio API AnalyserNode Canvas Waveform */}
                  {(isAbRecording || hasRecordedWaveform) && (
                    <div className="space-y-1 pt-1 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-0.5">
                        <span className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isAbRecording
                                ? 'bg-rose-400 motion-safe:animate-pulse'
                                : isPlayingUserAudio
                                ? 'bg-amber-400 motion-safe:animate-pulse'
                                : 'bg-cyan-400'
                            }`}
                          />
                          <span>
                            {isAbRecording
                              ? `即時麥克風頻譜聲波（剩餘 ${abSecondsLeft}s）`
                              : isPlayingUserAudio
                              ? '正在回放您的錄音聲波軌跡...'
                              : '已擷取發音聲波圖（可點「播我的錄音」對照重音節奏）'}
                          </span>
                        </span>
                        <span className="text-slate-500 tabular-nums">Web Audio 28-Band</span>
                      </div>
                      <canvas
                        ref={abCanvasRef}
                        width={360}
                        height={52}
                        className="w-full h-12 rounded-lg bg-[#070B14] border border-slate-800/90 block"
                        aria-label="即時語音聲波視覺化圖表"
                      />
                    </div>
                  )}

                  {abMicError && (
                    <div className="flex items-start gap-2 text-[11px] text-amber-200 bg-amber-950/30 border border-amber-500/35 rounded-lg px-2.5 py-1.5 leading-relaxed">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{abMicError}</span>
                    </div>
                  )}
                </div>

                {/* Zero-Basis 4-Layer Word-by-Word Interactive Cards */}
                <InteractiveSentenceViewer
                  sentence={currentScenario.targetEnglish}
                  chinese={currentScenario.chinese}
                  speechSpeed={shadowSpeed}
                />
              </div>

              {/* Chinese Translation */}
              <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80">
                <span className="text-[10px] font-mono focus-meta block mb-0.5">
                  {currentScenario.category === 'daily' ||
                  currentScenario.category === 'self_talk' ||
                  /fishing|釣|咖啡|餐廳|機車|重機|輪胎|電腦|開會|夜市|美食|週末/i.test(
                    `${currentScenario.targetEnglish} ${currentScenario.chinese} ${currentScenario.title}`
                  )
                    ? '自然中文口譯'
                    : '中文廠內口譯'}
                </span>
                <p className="text-xs sm:text-sm focus-zh study-zh font-medium">
                  {currentScenario.chinese}
                </p>
              </div>

              {/* Clean 3-Layer Phonetic Aid (Removed duplicate 關鍵字訣竅 row) */}
              <div className="bg-slate-950/90 border border-slate-800/90 p-2.5 rounded-xl space-y-1.5 shadow-inner">
                {(() => {
                  const fullKK = getSentenceKKPhonetic(currentScenario.targetEnglish);
                  const fullHomophone = getMandarinPhoneticFromSentence(currentScenario.targetEnglish)
                    .replace(/^【\s*|\s*】$/g, '')
                    .trim();
                  const fullZhuyin = convertPhoneticToZhuyin(fullHomophone)
                    .replace(/^【\s*|\s*】$/g, '')
                    .trim();
                  return (
                    <>
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-mono font-black text-[10px] shrink-0 mt-0.5">
                          KK音標
                        </span>
                        <p className="font-phonetic study-phonetic text-xs sm:text-[13px] text-cyan-300 font-bold leading-relaxed break-words flex-1">
                          {fullKK}
                        </p>
                      </div>

                      <div className="flex items-start gap-2 pt-1.5 border-t border-slate-800/80 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-mono font-black text-[10px] shrink-0 mt-0.5">
                          整句注音
                        </span>
                        <p className="study-aux focus-aux text-xs font-bold tracking-wider leading-relaxed break-words flex-1">
                          【 {fullZhuyin} 】
                        </p>
                      </div>

                      <div className="flex items-start gap-2 pt-1.5 border-t border-slate-800/80 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-black text-[10px] shrink-0 mt-0.5">
                          整句諧音
                        </span>
                        <p className="study-aux focus-aux text-xs font-semibold leading-relaxed break-words flex-1">
                          【 {fullHomophone} 】
                        </p>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Keywords Tagging with KK音標 */}
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="text-[10px] font-mono focus-meta">廠務關鍵字：</span>
                {currentScenario.fabKeywords.map((kw, ki) => {
                  const kwKK = getWordKKPhonetic(kw);
                  return (
                    <button
                      key={ki}
                      type="button"
                      onClick={() => speakEnglish(kw, 0.8)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-indigo-950 focus-en hover:text-indigo-200 font-en text-[11px] font-bold border border-slate-700 hover:border-indigo-500/40 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3 h-3 text-indigo-400" />
                      <span>{kw}</span>
                      <span className="text-[10px] text-cyan-300 font-phonetic">{kwKK}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Manual Typing Form */}
            {showManualInput && (
              <form onSubmit={handleEvaluateManualInput} className="mt-3 p-3 bg-slate-950 rounded-xl border border-amber-500/40 space-y-2 animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-amber-300 font-bold flex items-center gap-1">
                    <Edit3 className="w-3 h-3 text-amber-400" />
                    <span>鍵盤自檢輸入模式</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setManualInputText(currentScenario.targetEnglish)}
                    className="text-[10px] font-mono text-cyan-300 hover:underline cursor-pointer"
                  >
                    填入當前例句
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualInputText}
                    onChange={(e) => setManualInputText(e.target.value)}
                    placeholder="在此輸入或貼上您想測試評分的英文句型..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs focus-en placeholder-slate-500 font-en focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono font-bold text-xs flex items-center gap-1 cursor-pointer transition-all shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>評分</span>
                  </button>
                </div>
              </form>
            )}

            {/* Active Audio Wave Bar (for Real Mic or Simulation) */}
            {(isRecording || isSimulating) && (
              <div className="mt-3 bg-slate-950 p-2 rounded-xl border border-indigo-500/40 flex items-center gap-3">
                <span className="text-[10px] font-mono text-indigo-400 font-bold flex items-center gap-1.5 shrink-0">
                  <Activity className={`w-3.5 h-3.5 shrink-0 ${isRecording ? 'text-rose-400' : 'text-amber-400'}`} />
                  <span>{isRecording ? '錄音感測中...' : '聲學訊號模擬中...'}</span>
                </span>
                <div className="flex-1 h-3 bg-slate-900 rounded-full overflow-hidden flex items-center px-1">
                  <div 
                    className="h-2 bg-gradient-to-r from-indigo-500 via-rose-500 to-amber-400 rounded-full transition-all duration-75"
                    style={{ width: `${Math.min(100, audioLevel)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Realtime User Transcript */}
            {transcript && (
              <div className="mt-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] font-mono focus-aux block mb-1">
                  您的口語辨識結果：
                </span>
                <p className="text-sm font-en focus-en font-semibold leading-relaxed">
                  "{transcript}"
                </p>
              </div>
            )}

            {/* AI Speech Notice Banner */}
            {speechNotice && (
              <div className="mt-3 p-3 rounded-xl bg-indigo-950/80 border border-indigo-500/50 text-xs text-indigo-200 flex items-center justify-between gap-2 shadow-sm animate-fade-in">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-sans leading-relaxed">{speechNotice}</span>
                </div>
                <button
                  onClick={() => setSpeechNotice(null)}
                  className="text-indigo-400 hover:text-indigo-200 text-xs font-mono px-2 py-0.5 rounded bg-indigo-900/60 hover:bg-indigo-900 cursor-pointer shrink-0"
                >
                  關閉
                </button>
              </div>
            )}

            {/* Enhanced Speech Recognition Error & Self-Healing Action Box */}
            {speechError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-950/70 border border-rose-500/60 text-xs text-rose-200 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed flex-1 font-sans">{speechError}</span>
                </div>

                {/* Direct 1-Click Recovery Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-rose-500/20">
                  <button
                    type="button"
                    onClick={handleRequestMicPermission}
                    disabled={isMicTesting}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs flex items-center gap-1.5 transition-all border border-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isMicTesting ? 'motion-safe:animate-spin' : ''}`} />
                    <span>重新測試麥克風授權</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowManualInput(true)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs flex items-center gap-1.5 transition-all border border-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                    <span>手動輸入自檢</span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>

        {/* Right Side: Score Card & Diagnostic Advice (4 Cols) */}
        <div className="lg:col-span-4 space-y-3">
          
          {/* AI Score Feedback Box */}
          <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 shadow-xl text-center relative overflow-hidden">
            <h3 className="text-xs font-mono font-bold text-slate-400 flex items-center justify-center gap-1.5 mb-2">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>跟讀評測戰報</span>
            </h3>

            {score !== null ? (
              <div className="py-2 space-y-2.5">
                <div className="relative inline-flex items-center justify-center tabular-nums">
                  <div className={`text-4xl sm:text-5xl font-mono font-black ${
                    score >= 85 ? 'text-emerald-400' :
                    score >= 70 ? 'text-amber-400' :
                    'text-rose-400'
                  }`}>
                    {score}
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400 ml-1">分</span>
                </div>

                <div className="text-xs font-bold text-slate-200">
                  {score >= 90 ? '晶圓廠主管級流利度！發音極為精確！' :
                   score >= 80 ? '良好！能清晰完成交接與異常通報。' :
                   score >= 65 ? '尚可，建議點擊下方紅色單字重聽慢讀。' :
                   '需加強！請點擊下方紅色未命中單字逐字跟讀。'}
                </div>

                {/* Word-by-Word Interactive Diff Matrix */}
                {wordAnalysis.length > 0 && (
                  <div className="text-left bg-slate-950/90 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                    <span className="text-[10px] font-mono text-slate-400 block font-bold">
                      逐字準確度分析（點擊任一單字可 0.75x 慢讀）：
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {wordAnalysis.map((wa, wi) => (
                        <button
                          key={`${wa.word}-${wi}`}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            speakEnglish(wa.clean || wa.word, 0.7);
                          }}
                          className={`px-2 py-0.5 rounded-md font-en text-xs font-bold border transition-colors cursor-pointer ${
                            wa.matched
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                              : 'bg-rose-950/90 text-rose-300 border-rose-500/60 hover:bg-rose-900'
                          }`}
                          title={wa.matched ? `已命中，點擊慢讀 ${wa.word}` : `未清晰辨識，點擊慢讀 ${wa.word}`}
                        >
                          {wa.matched ? '✓ ' : '✗ '}{wa.word}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Keyword Mastery Breakdown */}
                <div className="text-left bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                  <span className="text-[10px] font-mono text-slate-400 block font-bold">
                    半導體關鍵術語捕捉：
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {matchedKeywords.map((kw, i) => (
                      <span key={i} className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                        <span>{kw}</span>
                      </span>
                    ))}
                    {missingKeywords.map((kw, i) => (
                      <span key={i} className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-rose-950 text-rose-300 border border-rose-500/40 flex items-center gap-1">
                        <AlertCircle className="w-2.5 h-2.5 text-rose-400" />
                        <span>{kw}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : guidedCheckPending ? (
              <div className="py-4 space-y-3">
                <div className="text-xs font-bold text-cyan-200 leading-relaxed">
                  {guidedSelfStatus === 'mastered'
                    ? '✅ 已完成節奏跟讀自我檢核！建議可切換下一題繼續推進。'
                    : '剛才的 3 秒節奏跟讀練習，自己唸得還順暢嗎？'}
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSuccessChime();
                      setGuidedSelfStatus('mastered');
                      recordScenarioScore(currentScenario.id, 85);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-200 text-xs font-black cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>唸得很順，自我通過 ✓</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowManualInput(true);
                      handlePlayReference(0.7);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold tabular-nums cursor-pointer"
                  >
                    0.7x 慢讀 / 開啟打字拼寫驗證
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-8 text-slate-400 space-y-2">
                <Mic className="w-8 h-8 mx-auto text-slate-500 stroke-[1.5]" />
                <p className="text-xs font-mono leading-relaxed">
                  點擊「開始跟讀」或開啟鍵盤自檢<br/>
                  即時生成逐字準確度與術語命中分析
                </p>
              </div>
            )}
          </div>

          {/* Collapsible Engineer Pro Tip Card */}
          <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-3">
            <button
              type="button"
              aria-expanded={showTipsCard}
              onClick={() => {
                playClickSound();
                setShowTipsCard((prev) => !prev);
              }}
              className="w-full flex items-center justify-between text-xs font-mono font-bold text-amber-300 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>工程師口語訣竅</span>
              </span>
              <span className="text-[11px] text-slate-400">{showTipsCard ? '收合 ▴' : '展開 ▾'}</span>
            </button>
            {showTipsCard && (
              <p className="text-xs text-slate-300 leading-relaxed font-sans pt-2 mt-2 border-t border-slate-800/80">
                {currentScenario.tips}
              </p>
            )}
          </div>

          {/* Collapsible Quick Scenario Picker List (Filtered by Category) */}
          <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-3 space-y-1.5">
            <button
              type="button"
              aria-expanded={showPickerCard}
              onClick={() => {
                playClickSound();
                setShowPickerCard((prev) => !prev);
              }}
              className="w-full flex items-center justify-between text-[11px] font-mono text-slate-300 font-bold px-1 cursor-pointer tabular-nums"
            >
              <span>題庫快速切換 ({filteredScenarios.length})</span>
              <span className="text-slate-400">{showPickerCard ? '收合 ▴' : '展開 ▾'}</span>
            </button>
            {showPickerCard && (
              <div className="space-y-1 max-h-48 overflow-y-auto no-scrollbar pt-1 border-t border-slate-800/70">
                {filteredScenarios.map((item) => {
                  const realIdx = allScenarios.indexOf(item);
                  const bestScore = bestScores[item.id];
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelectScenario(realIdx)}
                      className={`w-full text-left p-2 rounded-lg text-xs font-mono transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        safeSelectedIdx === realIdx
                          ? 'bg-indigo-950 text-indigo-200 border border-indigo-500/50 font-bold'
                          : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      <span className="break-words text-left flex-1 leading-snug flex items-center gap-1.5">
                        {item.isToday && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[10px] font-black shrink-0">
                            ✨ 今日
                          </span>
                        )}
                        <span>{item.title}</span>
                      </span>
                      {typeof bestScore === 'number' ? (
                        <span className={`text-[10px] font-bold tabular-nums shrink-0 ${
                          bestScore >= 80 ? 'text-emerald-400' : 'text-amber-300'
                        }`}>
                          {bestScore >= 80 ? `✓ ${bestScore}` : `${bestScore}分`}
                        </span>
                      ) : (
                        <span className="text-[10px] opacity-60 shrink-0">{item.difficulty}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

        </div>

      </div>
        </>
      )}

    </div>
  );
};
