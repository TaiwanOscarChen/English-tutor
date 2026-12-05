import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RotateCw,
  SkipForward,
  Volume2,
  X
} from 'lucide-react';
import { DriveStoryScript, PlaylistItem } from '../utils/drivingAudioPlayer';
import { isAnySpeechPlaying, speakEnglish } from '../utils/speech';
import { getSentenceKKPhonetic, lookupWordDefinition } from '../utils/wordDictionary';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { playClickSound } from '../utils/audioEffects';

export interface DriveDeepFocusOverlayProps {
  isOpen: boolean;
  isPlaying: boolean;
  currentItem: PlaylistItem | undefined;
  currentStoryScript: DriveStoryScript | null;
  currentTrackNumber: number;
  totalTracks: number;
  isEchoCountdown: number | null;
  onExit: () => void;
  onTogglePlayPause: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
}

interface KeyWordFlashcard {
  id: string;
  roleLabel: string;
  word: string;
  meaningZh: string;
  kkPhonetic: string;
  taiwanSound: string;
  zhuyin: string;
  exampleEn: string;
  exampleZh: string;
  upgradeEn?: string;
  upgradeZh?: string;
  memoryTip?: string;
  isSentenceCard?: boolean;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'is', 'are', 'am', 'be',
  'it', 'this', 'that', 'and', 'or', 'for', 'with', 'by', 'as', 'from', 'please'
]);

function stripBracketDecorations(text?: string): string {
  if (!text) return '';
  return text.replace(/[【】[\]]/g, '').replace(/\s+/g, ' ').trim();
}

function buildStoryFlashcards(
  item: PlaylistItem | undefined,
  script: DriveStoryScript | null
): KeyWordFlashcard[] {
  if (!item) return [];

  const cards: KeyWordFlashcard[] = [];
  const seenWords = new Set<string>();

  const exampleEn = script?.elementary?.simpleEnglish || item.english;
  const exampleZh = script?.elementary?.simpleChinese || item.chinese;
  const upgradeEn = script?.elementary?.easyUpgradeEn;
  const upgradeZh = script?.elementary?.easyUpgradeTranslationZh || script?.elementary?.easyUpgradeZh;
  const lessonMemoryTip = item.rawLesson?.memory_trick;

  const pushCard = (
    rawWord: string,
    roleLabel: string,
    fallbackZh?: string,
    fallbackTaiwanSound?: string,
    isSentenceCard = false,
    explicitKk?: string
  ) => {
    const cleaned = rawWord.replace(/^[.,!?;:"'()]+|[.,!?;:"'()]+$/g, '').trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (!isSentenceCard && seenWords.has(key)) return;
    seenWords.add(key);

    const isMultiWord = cleaned.includes(' ');
    const dictEntry = !isSentenceCard && !isMultiWord ? lookupWordDefinition(cleaned) : undefined;
    const kk =
      explicitKk ||
      dictEntry?.kkPhonetic ||
      dictEntry?.ipa ||
      getSentenceKKPhonetic(cleaned) ||
      '';

    const rawSound =
      stripBracketDecorations(fallbackTaiwanSound) ||
      stripBracketDecorations(getMandarinPhoneticFromSentence(cleaned)) ||
      stripBracketDecorations(dictEntry?.mandarinPhonetic);

    const zhuyin = rawSound ? convertPhoneticToZhuyin(rawSound) : '';

    cards.push({
      id: `${item.lessonId}_${key}_${cards.length}`,
      roleLabel,
      word: cleaned,
      meaningZh: fallbackZh || dictEntry?.translation || item.chinese,
      kkPhonetic: kk,
      taiwanSound: rawSound,
      zhuyin,
      exampleEn,
      exampleZh,
      upgradeEn,
      upgradeZh,
      memoryTip: dictEntry?.memoryTrick || dictEntry?.cleanroomContext || lessonMemoryTip,
      isSentenceCard,
    });
  };

  // 1. Primary source: Authentic aligned story blocks (exact English = KK = homophone = Chinese)
  const blocks = script?.elementary?.blocks || [];
  for (const block of blocks) {
    const normalized = block.en.trim().toLowerCase();
    if (STOP_WORDS.has(normalized) && blocks.length > 2) continue;
    pushCard(
      block.en,
      block.stepLabel || '故事關鍵字',
      block.zh,
      block.taiwanSound,
      false,
      block.kkPhonetic
    );
  }

  // 2. Extract additional meaningful single keywords from the full English sentence (skip already covered words)
  const sentenceWords = item.english
    .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w.toLowerCase()));

  for (const w of sentenceWords) {
    if (cards.length >= 5) break;
    const dict = lookupWordDefinition(w);
    if (dict && dict.translation !== '工程術語') {
      pushCard(
        w,
        '單字精講',
        dict.translation,
        getMandarinPhoneticFromSentence(w),
        false,
        dict.kkPhonetic
      );
    }
  }

  // 3. Final summary card: full authentic core sentence for quick glance reinforcement
  pushCard(
    exampleEn,
    '本集核心句',
    exampleZh,
    getMandarinPhoneticFromSentence(exampleEn, item.taiwanPhonetic),
    true,
    getSentenceKKPhonetic(exampleEn)
  );

  return cards;
}

export const DriveDeepFocusOverlay: React.FC<DriveDeepFocusOverlayProps> = ({
  isOpen,
  isPlaying,
  currentItem,
  currentStoryScript,
  currentTrackNumber,
  totalTracks,
  isEchoCountdown,
  onExit,
  onTogglePlayPause,
  onNextTrack,
  onPrevTrack,
}) => {
  const [isFlashcardOpen, setIsFlashcardOpen] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [whisperText, setWhisperText] = useState<string | null>(null);
  const [pullProgress, setPullProgress] = useState(0);
  const [cardDragX, setCardDragX] = useState(0);
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chromeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const whisperTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Live animation refs (zero React re-renders during 60fps canvas animation)
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const isEchoCountdownRef = useRef(isEchoCountdown);
  isEchoCountdownRef.current = isEchoCountdown;
  const isFlashcardOpenRef = useRef(isFlashcardOpen);
  isFlashcardOpenRef.current = isFlashcardOpen;

  // Pointer / Touch gesture tracking refs
  const pointerStartRef = useRef<{ x: number; y: number; time: number; active: boolean; pointerId: number } | null>(null);
  const cardPointerStartRef = useRef<{ x: number; y: number; time: number; active: boolean; pointerId: number } | null>(null);

  const flashcards = useMemo(
    () => buildStoryFlashcards(currentItem, currentStoryScript),
    [currentItem, currentStoryScript]
  );

  const safeCardIndex = flashcards.length > 0 ? Math.min(cardIndex, flashcards.length - 1) : 0;
  const activeCard = flashcards[safeCardIndex];

  // Reset card state when switching story episode
  useEffect(() => {
    setCardIndex(0);
    setIsFlipped(false);
  }, [currentItem?.lessonId]);

  // Reset overlay transient states when opening/closing
  useEffect(() => {
    if (!isOpen) {
      setIsFlashcardOpen(false);
      setIsFlipped(false);
      setPullProgress(0);
      setCardDragX(0);
      setWhisperText(null);
      return;
    }
    // Briefly display subtle gesture hint & exit affordance, then auto-hide completely for pure waveform focus
    setChromeVisible(true);
    if (chromeTimerRef.current) clearTimeout(chromeTimerRef.current);
    chromeTimerRef.current = setTimeout(() => {
      setChromeVisible(false);
    }, 3200);

    return () => {
      if (chromeTimerRef.current) clearTimeout(chromeTimerRef.current);
      if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
      if (speakingTimerRef.current) clearTimeout(speakingTimerRef.current);
    };
  }, [isOpen]);

  // Prevent background page scrolling while Deep Focus Mask covers the viewport
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const revealChromeBriefly = useCallback((durationMs = 3000) => {
    setChromeVisible(true);
    if (chromeTimerRef.current) clearTimeout(chromeTimerRef.current);
    chromeTimerRef.current = setTimeout(() => {
      setChromeVisible(false);
    }, durationMs);
  }, []);

  const showWhisper = useCallback((msg: string) => {
    setWhisperText(msg);
    if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = setTimeout(() => {
      setWhisperText(null);
    }, 1450);
  }, []);

  const openFlashcards = useCallback(() => {
    if (flashcards.length === 0) return;
    playClickSound();
    setIsFlashcardOpen(true);
    setIsFlipped(false);
    setPullProgress(0);
  }, [flashcards.length]);

  const closeFlashcards = useCallback(() => {
    playClickSound();
    setIsFlashcardOpen(false);
    setIsFlipped(false);
    setCardDragX(0);
    revealChromeBriefly(1800);
  }, [revealChromeBriefly]);

  const goToNextCard = useCallback(() => {
    if (flashcards.length <= 1) return;
    playClickSound();
    setIsFlipped(false);
    setCardIndex((prev) => (prev + 1) % flashcards.length);
  }, [flashcards.length]);

  const goToPrevCard = useCallback(() => {
    if (flashcards.length <= 1) return;
    playClickSound();
    setIsFlipped(false);
    setCardIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
  }, [flashcards.length]);

  const handlePronounceCard = useCallback((e: React.MouseEvent, card: KeyWordFlashcard) => {
    e.stopPropagation();
    playClickSound();
    setSpeakingCardId(card.id);
    speakEnglish(card.word, card.isSentenceCard ? 0.82 : 0.76);
    if (speakingTimerRef.current) clearTimeout(speakingTimerRef.current);
    speakingTimerRef.current = setTimeout(() => {
      setSpeakingCardId(null);
    }, card.isSentenceCard ? 2600 : 1400);
  }, []);

  // Keyboard navigation while Deep Focus Mask is active (captures events before DriveModeTab)
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (isFlashcardOpenRef.current) {
          closeFlashcards();
        } else {
          onExit();
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        if (!isFlashcardOpenRef.current) {
          openFlashcards();
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        if (isFlashcardOpenRef.current) {
          closeFlashcards();
        }
        return;
      }

      if (isFlashcardOpenRef.current) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          goToNextCard();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          goToPrevCard();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          setIsFlipped((prev) => !prev);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [isOpen, closeFlashcards, openFlashcards, goToNextCard, goToPrevCard, onExit]);

  // 60fps Canvas Dynamic Voice Waveform Visualizer
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let phase = 0;
    let smoothEnergy = 0.08;
    let echoBlend = 0;
    let dimBlend = 0;
    let lastFrameTime = performance.now();

    // Organic cadence oscillators simulating natural human vocal formants when speech is active
    const render = (now: number) => {
      const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;

      const speaking = isAnySpeechPlaying();
      const playing = isPlayingRef.current;
      const inEcho = isEchoCountdownRef.current !== null;
      const cardOpen = isFlashcardOpenRef.current;

      // Target acoustic energy envelope
      let targetEnergy = 0.05;
      if (speaking) {
        // Multi-frequency syllable modulation so waveform rises and falls like real spoken prosody
        const syllableEnv =
          0.55 +
          0.25 * Math.sin(now * 0.0085) +
          0.14 * Math.sin(now * 0.019 + 1.3) +
          0.08 * Math.cos(now * 0.031 + 0.5);
        targetEnergy = prefersReducedMotion ? 0.42 : Math.max(0.28, Math.min(1.0, syllableEnv));
      } else if (inEcho) {
        targetEnergy = 0.24 + 0.08 * Math.sin(now * 0.004);
      } else if (playing) {
        // Gentle breathing baseline between story phrases
        targetEnergy = 0.14 + 0.04 * Math.sin(now * 0.0024);
      } else {
        targetEnergy = 0.045;
      }

      // Fast attack when speech begins, silky exponential release when pausing
      const attackRate = targetEnergy > smoothEnergy ? 7.5 : 3.2;
      smoothEnergy += (targetEnergy - smoothEnergy) * Math.min(1, dt * attackRate);
      echoBlend += ((inEcho ? 1 : 0) - echoBlend) * Math.min(1, dt * 4.5);
      dimBlend += ((cardOpen ? 1 : 0) - dimBlend) * Math.min(1, dt * 5.0);

      const speedFactor = prefersReducedMotion ? 0.35 : (0.65 + smoothEnergy * 2.15);
      phase += dt * speedFactor * 2.4;

      // Clear obsidian backdrop
      ctx.fillStyle = '#02040a';
      ctx.fillRect(0, 0, width, height);

      const centerY = height * 0.5;
      const centerX = width * 0.5;
      const maxAmp = Math.min(height * 0.24, 156) * smoothEnergy * (1 - dimBlend * 0.45);
      const visibilityAlpha = 1 - dimBlend * 0.52;

      // 1. Subtle night-safe ambient center aura (amber-gold while listening, cool cyan during 3s follow-along)
      const auraRadius = Math.max(width, height) * (0.22 + smoothEnergy * 0.12);
      const aura = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, auraRadius);
      const rCore = Math.round(245 * (1 - echoBlend) + 56 * echoBlend);
      const gCore = Math.round(168 * (1 - echoBlend) + 189 * echoBlend);
      const bCore = Math.round(52 * (1 - echoBlend) + 248 * echoBlend);

      aura.addColorStop(0, `rgba(${rCore}, ${gCore}, ${bCore}, ${(0.11 * smoothEnergy + 0.025) * visibilityAlpha})`);
      aura.addColorStop(0.55, `rgba(56, 128, 214, ${(0.045 * smoothEnergy + 0.01) * visibilityAlpha})`);
      aura.addColorStop(1, 'rgba(2, 4, 10, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      // 2. Subtle quiet acoustic horizon guideline
      ctx.beginPath();
      ctx.moveTo(width * 0.08, centerY);
      ctx.lineTo(width * 0.92, centerY);
      ctx.strokeStyle = `rgba(148, 163, 184, ${0.07 * visibilityAlpha})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 3. Four layered acoustic silk wave ribbons with Gaussian edge tapering
      const layers = [
        {
          freq: 1.55,
          phaseMul: 0.72,
          phaseOffset: 0.0,
          ampScale: 0.88,
          lineWidth: 1.6,
          colorStart: `rgba(56, 189, 248, ${0.08 * visibilityAlpha})`,
          colorMid: `rgba(99, 102, 241, ${0.36 * visibilityAlpha})`,
          colorEnd: `rgba(56, 189, 248, ${0.08 * visibilityAlpha})`,
          fillAlpha: 0.055 * visibilityAlpha,
          fillRgb: '99, 102, 241',
        },
        {
          freq: 2.35,
          phaseMul: -1.05,
          phaseOffset: 1.7,
          ampScale: 0.74,
          lineWidth: 2.0,
          colorStart: `rgba(34, 211, 238, ${0.06 * visibilityAlpha})`,
          colorMid: `rgba(56, 189, 248, ${(0.48 + echoBlend * 0.25) * visibilityAlpha})`,
          colorEnd: `rgba(34, 211, 238, ${0.06 * visibilityAlpha})`,
          fillAlpha: 0.06 * visibilityAlpha,
          fillRgb: '56, 189, 248',
        },
        {
          freq: 1.95,
          phaseMul: 1.25,
          phaseOffset: 0.6,
          ampScale: 1.0,
          lineWidth: 2.8,
          colorStart: `rgba(${rCore}, ${gCore}, ${bCore}, ${0.06 * visibilityAlpha})`,
          colorMid: `rgba(${rCore}, ${gCore}, ${bCore}, ${(0.88) * visibilityAlpha})`,
          colorEnd: `rgba(${rCore}, ${gCore}, ${bCore}, ${0.06 * visibilityAlpha})`,
          fillAlpha: 0.085 * visibilityAlpha,
          fillRgb: `${rCore}, ${gCore}, ${bCore}`,
        },
        {
          freq: 3.15,
          phaseMul: 1.65,
          phaseOffset: 2.8,
          ampScale: 0.56,
          lineWidth: 1.35,
          colorStart: `rgba(254, 243, 199, ${0.04 * visibilityAlpha})`,
          colorMid: `rgba(254, 243, 199, ${(0.72 * (0.4 + smoothEnergy * 0.6)) * visibilityAlpha})`,
          colorEnd: `rgba(254, 243, 199, ${0.04 * visibilityAlpha})`,
          fillAlpha: 0,
          fillRgb: '254, 243, 199',
        },
      ];

      const sampleCount = width < 640 ? 96 : 144;
      const startX = width * 0.04;
      const spanW = width * 0.92;

      for (let l = 0; l < layers.length; l++) {
        const layer = layers[l];
        const strokeGrad = ctx.createLinearGradient(startX, centerY, startX + spanW, centerY);
        strokeGrad.addColorStop(0, layer.colorStart);
        strokeGrad.addColorStop(0.5, layer.colorMid);
        strokeGrad.addColorStop(1, layer.colorEnd);

        ctx.beginPath();
        for (let i = 0; i <= sampleCount; i++) {
          const u = i / sampleCount; // 0..1
          const x = startX + u * spanW;
          // Smooth bell-curve envelope so wave tapers cleanly to 0 at screen edges
          const distFromCenter = (u - 0.5) * 2; // -1..1
          const envelope = Math.exp(-distFromCenter * distFromCenter * 3.1);

          const primary = Math.sin(u * Math.PI * 2 * layer.freq + phase * layer.phaseMul + layer.phaseOffset);
          const harmonic =
            0.42 * Math.sin(u * Math.PI * 2 * (layer.freq * 1.85) - phase * 1.35 + layer.phaseOffset * 1.4) +
            0.22 * Math.cos(u * Math.PI * 2 * (layer.freq * 2.9) + phase * 0.85);

          const y = centerY + (primary * 0.72 + harmonic * 0.28) * maxAmp * layer.ampScale * envelope;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = layer.lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Soft mirrored translucent acoustic body fill
        if (layer.fillAlpha > 0) {
          ctx.lineTo(startX + spanW, centerY);
          ctx.lineTo(startX, centerY);
          ctx.closePath();
          ctx.fillStyle = `rgba(${layer.fillRgb}, ${layer.fillAlpha * (0.4 + smoothEnergy * 0.6)})`;
          ctx.fill();
        }
      }

      // 4. Delicate vertical harmonic ticks along center axis when actively speaking
      const barCount = width < 640 ? 28 : 44;
      const barSpan = width * 0.58;
      const barStart = (width - barSpan) * 0.5;
      for (let i = 0; i < barCount; i++) {
        const u = i / (barCount - 1);
        const x = barStart + u * barSpan;
        const d = (u - 0.5) * 2;
        const env = Math.exp(-d * d * 2.8);
        const pulse = Math.abs(Math.sin(u * 9.5 + phase * 1.9) * Math.cos(u * 4.2 - phase * 1.1));
        const barH = (2 + pulse * maxAmp * 0.68) * env;
        ctx.beginPath();
        ctx.moveTo(x, centerY - barH);
        ctx.lineTo(x, centerY + barH);
        ctx.strokeStyle = `rgba(${rCore}, ${gCore}, ${bCore}, ${(0.12 + 0.24 * smoothEnergy) * env * visibilityAlpha})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen]);

  // Stage pointer/touch swipe handlers (works on mobile touch & desktop mouse drag)
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isFlashcardOpen) return;
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      active: true,
      pointerId: e.pointerId,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current?.active || isFlashcardOpen) return;
    const dy = e.clientY - pointerStartRef.current.y;
    const dx = e.clientX - pointerStartRef.current.x;

    // Show subtle rising feedback when swiping up or left to summon flashcards
    if (dy < -12 || dx < -18) {
      const progress = Math.min(1, Math.max(-dy / 70, -dx / 85));
      setPullProgress(progress);
    } else {
      setPullProgress(0);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    setPullProgress(0);
    if (!start?.active || isFlashcardOpen) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const elapsed = Date.now() - start.time;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Swipe Up or Swipe Left -> Summon Key Word Flashcards
    if ((dy < -46 && absY >= absX * 0.75) || (dx < -55 && absX > absY)) {
      openFlashcards();
      return;
    }

    // Swipe Down -> Exit Deep Focus Mask
    if (dy > 110 && absY > absX * 1.2) {
      playClickSound();
      onExit();
      return;
    }

    // Gentle Tap -> Toggle Play / Pause + briefly surface minimal controls
    if (absX < 14 && absY < 14 && elapsed < 320) {
      const willPlay = !isPlaying;
      onTogglePlayPause();
      showWhisper(willPlay ? '繼續聆聽故事' : '已暫停');
      revealChromeBriefly(2800);
    }
  };

  // Flashcard container swipe handlers (Left/Right: switch card, Down: dismiss)
  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    cardPointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      active: true,
      pointerId: e.pointerId,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = cardPointerStartRef.current;
    if (!start?.active) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
      setCardDragX(Math.max(-90, Math.min(90, dx * 0.45)));
    }
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = cardPointerStartRef.current;
    cardPointerStartRef.current = null;
    setCardDragX(0);
    if (!start?.active) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const elapsed = Date.now() - start.time;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (dy > 62 && absY > absX * 1.1) {
      closeFlashcards();
      return;
    }

    if (dx < -45 && absX > absY) {
      goToNextCard();
      return;
    }

    if (dx > 45 && absX > absY) {
      goToPrevCard();
      return;
    }

    // Tap on card face flips front/back
    if (absX < 12 && absY < 12 && elapsed < 300) {
      playClickSound();
      setIsFlipped((prev) => !prev);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="drive-deep-focus-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="深層專注聆聽遮罩"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          onMouseMove={() => {
            if (!isFlashcardOpen) revealChromeBriefly(2600);
          }}
          className="fixed inset-0 z-[90] bg-[#02040a] text-slate-100 select-none overflow-hidden"
        >
          {/* Full-screen 60fps Dynamic Voice Waveform Canvas */}
          <div
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={() => {
              pointerStartRef.current = null;
              setPullProgress(0);
            }}
            className="absolute inset-0 touch-none cursor-pointer"
          >
            <canvas ref={canvasRef} className="block w-full h-full" />
          </div>

          {/* Minimal Auto-Hiding Top Exit Trigger (completely hidden during listening, appears briefly on entry or interaction) */}
          <div
            className={`fixed top-0 left-0 right-0 z-20 flex items-center justify-between px-5 pt-5 pb-3 transition-opacity duration-500 ${
              chromeVisible && !isFlashcardOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <div className="text-xs font-medium text-slate-400/90 tabular-nums truncate max-w-[60vw]">
              {currentItem ? (
                <>
                  <span>第 {currentTrackNumber} / {totalTracks} 集</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{isPlaying ? '深層專注中' : '已暫停'}</span>
                </>
              ) : (
                <span>深層專注中</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                onExit();
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900/75 hover:bg-slate-800/90 border border-slate-700/70 text-slate-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-4 h-4 shrink-0" />
              <span>退出專注</span>
            </button>
          </div>

          {/* Brief Center Whisper Feedback (only shown for 1.4s on tap play/pause) */}
          <AnimatePresence>
            {whisperText && !isFlashcardOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-x-0 top-1/2 -translate-y-24 flex justify-center pointer-events-none z-20"
              >
                <span className="text-sm font-medium tracking-wide text-amber-200/90">
                  {whisperText}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle Gesture Pull-Up Feedback Indicator */}
          {pullProgress > 0.08 && !isFlashcardOpen && (
            <div
              style={{
                opacity: Math.min(1, pullProgress * 1.15),
                transform: `translateY(${(1 - pullProgress) * 18}px)`,
              }}
              className="fixed inset-x-0 bottom-12 flex flex-col items-center gap-1 pointer-events-none z-20"
            >
              <ChevronUp className="w-5 h-5 text-amber-300" />
              <span className="text-xs font-medium text-amber-200 tracking-wide">
                放開開啟關鍵單字快閃卡
              </span>
            </div>
          )}

          {/* Minimal Auto-Hiding Bottom Swipe Hint (auto-fades to 0 so ONLY waveform remains during story audio) */}
          <div
            className={`fixed bottom-0 left-0 right-0 z-20 flex flex-col items-center pb-7 pt-4 transition-opacity duration-500 ${
              chromeVisible && !isFlashcardOpen && pullProgress <= 0.08
                ? 'opacity-100'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={openFlashcards}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-amber-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ChevronUp className="w-4 h-4 text-amber-400/80 shrink-0" />
              <span>上滑或左滑呼叫關鍵單字快閃卡</span>
            </button>
          </div>

          {/* Key Word Flashcard Overlay (Summoned via Swipe Up / Swipe Left) */}
          <AnimatePresence>
            {isFlashcardOpen && activeCard && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-30 flex flex-col justify-end sm:justify-center items-center bg-[#02040a]/70 backdrop-blur-sm p-0 sm:p-6"
                onClick={(e) => {
                  if (e.target === e.currentTarget) closeFlashcards();
                }}
              >
                <motion.div
                  initial={{ y: 72, opacity: 0, scale: 0.98 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ y: 84, opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  onPointerDown={handleCardPointerDown}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={handleCardPointerUp}
                  onPointerCancel={() => {
                    cardPointerStartRef.current = null;
                    setCardDragX(0);
                  }}
                  className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-slate-950/95 border-t sm:border border-slate-800 shadow-2xl overflow-hidden touch-none"
                >
                  {/* Sheet Grab Handle & Header */}
                  <div className="pt-3 px-5 pb-3 border-b border-slate-800/80">
                    <div className="w-10 h-1.5 rounded-full bg-slate-700/80 mx-auto mb-3" />
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-slate-400 tabular-nums">
                          <span className="text-amber-300 font-semibold">關鍵單字快閃卡</span>
                          <span aria-hidden="true">·</span>
                          <span>{activeCard.roleLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{safeCardIndex + 1} / {flashcards.length}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={closeFlashcards}
                        aria-label="收合快閃卡回到波形專注"
                        className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer shrink-0"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* Interactive Flashcard Face (Tap to flip Front / Back, Swipe Left / Right to switch) */}
                  <div className="px-5 py-6 sm:px-7 sm:py-7">
                    <div
                      style={{
                        transform: `translateX(${cardDragX}px)`,
                        transition: cardDragX === 0 ? 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
                      }}
                      className="min-h-[248px] flex flex-col justify-between rounded-2xl bg-slate-900/75 border border-slate-800/90 p-5 sm:p-6 cursor-pointer"
                    >
                      {!isFlipped ? (
                        <>
                          {/* Front: Key Word + Phonetics + Meaning */}
                          <div className="space-y-3 text-center">
                            <div
                              className={`font-bold tracking-tight text-white break-words ${
                                activeCard.isSentenceCard
                                  ? 'text-xl sm:text-2xl leading-snug'
                                  : 'text-3xl sm:text-4xl'
                              }`}
                            >
                              {activeCard.word}
                            </div>

                            {activeCard.kkPhonetic && (
                              <div className="text-sm font-mono text-cyan-300/95 tracking-wide">
                                {activeCard.kkPhonetic}
                              </div>
                            )}

                            <div className="pt-1 text-lg sm:text-xl font-semibold text-amber-300">
                              {activeCard.meaningZh}
                            </div>
                          </div>

                          {/* Taiwan Homophone & Zhuyin Aid */}
                          {(activeCard.taiwanSound || activeCard.zhuyin) && (
                            <div className="mt-5 pt-4 border-t border-slate-800/80 space-y-1.5 text-center">
                              {activeCard.taiwanSound && (
                                <div className="text-sm text-slate-200 font-medium">
                                  <span className="text-slate-400 mr-2">諧音</span>
                                  <span>{activeCard.taiwanSound}</span>
                                </div>
                              )}
                              {activeCard.zhuyin && (
                                <div className="text-xs text-slate-400 tracking-wide">
                                  <span className="mr-2">注音</span>
                                  <span>{activeCard.zhuyin}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Action Strip: Slow Pronunciation & Flip Hint */}
                          <div className="mt-5 flex items-center justify-between gap-3 pt-2">
                            <button
                              type="button"
                              onClick={(e) => handlePronounceCard(e, activeCard)}
                              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-colors cursor-pointer whitespace-nowrap ${
                                speakingCardId === activeCard.id
                                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                                  : 'bg-slate-800/90 hover:bg-slate-700 text-slate-100 border-slate-700'
                              }`}
                            >
                              <Volume2 className="w-4 h-4 shrink-0" />
                              <span>{speakingCardId === activeCard.id ? '發音中' : '慢速念這張'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                setIsFlipped(true);
                              }}
                              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-cyan-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <RotateCw className="w-3.5 h-3.5 shrink-0" />
                              <span>看故事例句</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          {/* Back: Full Story Sentence + Polite Upgrade + Memory Tip */}
                          <div className="space-y-4">
                            <div>
                              <div className="text-xs text-slate-400 mb-1">本集故事原句</div>
                              <div className="text-lg font-bold text-white leading-snug">
                                {activeCard.exampleEn}
                              </div>
                              <div className="text-sm text-amber-300 mt-1">
                                {activeCard.exampleZh}
                              </div>
                            </div>

                            {activeCard.upgradeEn && (
                              <div className="pt-3 border-t border-slate-800/80">
                                <div className="text-xs text-slate-400 mb-1">禮貌加分說法</div>
                                <div className="text-sm font-semibold text-cyan-200">
                                  {activeCard.upgradeEn}
                                </div>
                                {activeCard.upgradeZh && (
                                  <div className="text-xs text-slate-400 mt-0.5">
                                    {activeCard.upgradeZh}
                                  </div>
                                )}
                              </div>
                            )}

                            {activeCard.memoryTip && (
                              <div className="pt-3 border-t border-slate-800/80">
                                <div className="text-xs text-slate-400 mb-1">記憶要訣</div>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                  {activeCard.memoryTip}
                                </p>
                              </div>
                            )}
                          </div>

                          <div className="mt-5 flex items-center justify-between gap-3 pt-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                speakEnglish(activeCard.exampleEn, 0.82);
                              }}
                              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Volume2 className="w-4 h-4 shrink-0" />
                              <span>聽整句發音</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                setIsFlipped(false);
                              }}
                              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-amber-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <RotateCw className="w-3.5 h-3.5 shrink-0" />
                              <span>回單字正面</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Progress Dots / Segments (functional navigation) */}
                    {flashcards.length > 1 && (
                      <div className="flex items-center justify-center gap-1.5 mt-4">
                        {flashcards.map((fc, idx) => (
                          <button
                            key={fc.id}
                            type="button"
                            aria-label={`切換到第 ${idx + 1} 張單字卡`}
                            onClick={() => {
                              playClickSound();
                              setIsFlipped(false);
                              setCardIndex(idx);
                            }}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              idx === safeCardIndex
                                ? 'w-6 bg-amber-400'
                                : 'w-2 bg-slate-700 hover:bg-slate-500'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Thumb-Zone Bottom Controls */}
                  <div className="px-5 pb-5 pt-3 border-t border-slate-800/80 bg-slate-950 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={goToPrevCard}
                      disabled={flashcards.length <= 1}
                      aria-label="上一張單字卡"
                      className="min-h-[46px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" />
                      <span>上一張</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          onTogglePlayPause();
                        }}
                        aria-label={isPlaying ? '暫停故事音頻' : '繼續播放故事音頻'}
                        className="min-h-[46px] min-w-[46px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4 fill-current shrink-0" />
                            <span>暫停</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current shrink-0" />
                            <span>播放</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          onNextTrack();
                        }}
                        aria-label="下一集故事"
                        title="下一集故事"
                        className="min-h-[46px] min-w-[46px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={goToNextCard}
                      disabled={flashcards.length <= 1}
                      aria-label="下一張單字卡"
                      className="min-h-[46px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>下一張</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>

                  {/* Quiet Footer Swipe Hint */}
                  <div className="pb-3.5 text-center text-[11px] text-slate-500">
                    左右滑切換單字 · 下滑返回波形專注
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
