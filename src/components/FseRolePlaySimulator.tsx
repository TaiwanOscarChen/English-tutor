import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  Mic,
  MicOff,
  Send,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  User,
  Headphones,
  Award,
  Eye,
  EyeOff
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  speakEnglish,
  cancelSpeech,
  beginSpeechSession,
  isSpeechSessionActive
} from '../utils/speech';
import { getSentenceKKPhonetic } from '../utils/wordDictionary';
import { playClickSound, playSuccessChime } from '../utils/audioEffects';

interface ReplyHint {
  en: string;
  zh: string;
  tag: string;
}

interface RolePlayRound {
  roundNumber: 1 | 2 | 3;
  speakerName: string;
  speakerRole: string;
  questionEn: string;
  questionZh: string;
  hints: [ReplyHint, ReplyHint, ReplyHint];
  keywords: string[];
  supervisorFollowUp: string;
}

interface RolePlayTheme {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  rounds: [RolePlayRound, RolePlayRound, RolePlayRound];
}

const ROLE_PLAY_THEMES: RolePlayTheme[] = [
  {
    id: 'handover',
    title: '無塵室交接',
    subtitle: 'Shift Handover · 夜班/日班狀態回報',
    badge: '交接必考',
    rounds: [
      {
        roundNumber: 1,
        speakerName: 'Alex (Lead FSE)',
        speakerRole: '外籍值班組長',
        questionEn: 'Morning! Is tool number five ready for production?',
        questionZh: '早安！5 號機台現在準備好可以量產了嗎？',
        hints: [
          { en: 'Tool five is ready.', zh: '5 號機已就緒。', tag: '直接確認' },
          { en: 'We check sensor now.', zh: '我們正在檢查感測器。', tag: '檢查中' },
          { en: 'Chamber needs warm up.', zh: '腔體還需要暖機。', tag: '尚未就緒' },
        ],
        keywords: ['ready', 'check', 'sensor', 'chamber', 'tool', 'warm', 'normal'],
        supervisorFollowUp: 'Got it, thanks for the clear status update.',
      },
      {
        roundNumber: 2,
        speakerName: 'Alex (Lead FSE)',
        speakerRole: '外籍值班組長',
        questionEn: 'Did the dummy wafer test pass without any particle issue?',
        questionZh: '擋片測試通過了嗎？有沒有微粒異常？',
        hints: [
          { en: 'Dummy wafer test passed.', zh: '擋片測試已通過。', tag: '順利通過' },
          { en: 'Particle count is normal.', zh: '微粒數值一切正常。', tag: '數據正常' },
          { en: 'We clean chamber first.', zh: '我們先清潔腔體。', tag: '需先清潔' },
        ],
        keywords: ['pass', 'passed', 'dummy', 'particle', 'normal', 'clean', 'ok', 'yes'],
        supervisorFollowUp: 'Great. Good catch checking particle specs early.',
      },
      {
        roundNumber: 3,
        speakerName: 'Alex (Lead FSE)',
        speakerRole: '外籍值班組長',
        questionEn: 'What should the next shift monitor closely?',
        questionZh: '下一班同事需要特別盯緊哪一項參數？',
        hints: [
          { en: 'Monitor vacuum pressure closely.', zh: '請密切監控真空壓力。', tag: '盯真空' },
          { en: 'Check light source daily.', zh: '請每日點檢光源狀態。', tag: '盯光源' },
          { en: 'Watch robot transfer time.', zh: '注意手臂搬送時間。', tag: '盯手臂' },
        ],
        keywords: ['monitor', 'vacuum', 'pressure', 'check', 'light', 'robot', 'watch', 'sensor'],
        supervisorFollowUp: 'Logged in handover report. Appreciate your work!',
      },
    ],
  },
  {
    id: 'vacuum-alarm',
    title: '機台真空警報回報',
    subtitle: 'Vacuum Alarm · 腔體異常與恢復預估',
    badge: '緊急通報',
    rounds: [
      {
        roundNumber: 1,
        speakerName: 'Sarah (Fab Supervisor)',
        speakerRole: '無塵室主管',
        questionEn: 'We just got a vacuum alarm. Which chamber triggered it?',
        questionZh: '剛才跳出真空警報，是哪一個腔體觸發的？',
        hints: [
          { en: 'Chamber B has leak.', zh: 'B 腔體發生真空外洩。', tag: '明確定位' },
          { en: 'Turbo pump stopped now.', zh: '渦輪幫浦目前停機。', tag: '幫浦異常' },
          { en: 'Vacuum valve is stuck.', zh: '真空閥門卡住了。', tag: '閥門卡住' },
        ],
        keywords: ['chamber', 'leak', 'vacuum', 'pump', 'valve', 'alarm', 'b'],
        supervisorFollowUp: 'Understood. Hold the incoming wafer lot immediately.',
      },
      {
        roundNumber: 2,
        speakerName: 'Sarah (Fab Supervisor)',
        speakerRole: '無塵室主管',
        questionEn: 'What action are you taking right now to isolate the leak?',
        questionZh: '你現在正在執行什麼處置動作來隔離外洩？',
        hints: [
          { en: 'We replace the O-ring.', zh: '我們正在更換密封圈。', tag: '換密封圈' },
          { en: 'We run leak check.', zh: '我們正在做測漏檢查。', tag: '執行測漏' },
          { en: 'We inspect pump seal.', zh: '我們正在檢查幫浦密封。', tag: '檢幫浦' },
        ],
        keywords: ['replace', 'o-ring', 'leak', 'check', 'inspect', 'seal', 'pump', 'clean'],
        supervisorFollowUp: 'Good procedure. Make sure the interlock stays safe.',
      },
      {
        roundNumber: 3,
        speakerName: 'Sarah (Fab Supervisor)',
        speakerRole: '無塵室主管',
        questionEn: 'When can we pump down and release the tool?',
        questionZh: '大約什麼時候可以重新抽真空並放行機台？',
        hints: [
          { en: 'Ready in thirty minutes.', zh: '三十分鐘後即可就緒。', tag: '30分鐘' },
          { en: 'Pump down starts now.', zh: '現在開始重新抽真空。', tag: '開始抽氣' },
          { en: 'Need one hour check.', zh: '需要一小時確認穩定。', tag: '1小時' },
        ],
        keywords: ['ready', 'minutes', 'hour', 'pump', 'now', 'soon', 'release', 'check'],
        supervisorFollowUp: 'Copy that. Ping me once base pressure is stable.',
      },
    ],
  },
  {
    id: 'aoi-debug',
    title: 'AOI 光學異常排查',
    subtitle: 'AOI Optical Debug · 跳晶感測與光源校準',
    badge: 'AOI 實戰',
    rounds: [
      {
        roundNumber: 1,
        speakerName: 'Mark (Process Eng)',
        speakerRole: '製程工程師',
        questionEn: 'The AOI false alarm rate jumped. What did you find?',
        questionZh: 'AOI 誤報率突然飆高，你現場查到了什麼？',
        hints: [
          { en: 'Jump sensor is dirty.', zh: '跳晶感測器表面髒污。', tag: '感測器髒' },
          { en: 'Light source is dim.', zh: '光學光源亮度偏暗。', tag: '光源偏暗' },
          { en: 'Focus offset drifted slightly.', zh: '焦距偏移量稍微跑掉。', tag: '焦距偏移' },
        ],
        keywords: ['sensor', 'jump', 'light', 'focus', 'dirty', 'dim', 'offset', 'camera'],
        supervisorFollowUp: 'That explains the false calls on Cu pad inspection.',
      },
      {
        roundNumber: 2,
        speakerName: 'Mark (Process Eng)',
        speakerRole: '製程工程師',
        questionEn: 'Have you tuned the light and cleaned the optical lens?',
        questionZh: '你調整好光源並清潔光學鏡頭了嗎？',
        hints: [
          { en: 'We tuned light already.', zh: '我們已調整好光源。', tag: '已調光源' },
          { en: 'Lens is clean now.', zh: '鏡頭現在已經乾淨。', tag: '已清鏡頭' },
          { en: 'Resetting jump sensor now.', zh: '正在重設跳晶感測器。', tag: '重設感測' },
        ],
        keywords: ['tune', 'tuned', 'light', 'clean', 'cleaned', 'lens', 'reset', 'yes'],
        supervisorFollowUp: 'Awesome. Let us verify repeatability before running production.',
      },
      {
        roundNumber: 3,
        speakerName: 'Mark (Process Eng)',
        speakerRole: '製程工程師',
        questionEn: 'Did the golden sample verification match our baseline spec?',
        questionZh: '黃金標準樣品驗證結果有符合基準規格嗎？',
        hints: [
          { en: 'Golden sample matches spec.', zh: '黃金樣品完全符合規格。', tag: '符合規格' },
          { en: 'Focus log looks stable.', zh: '對焦日誌曲線非常穩定。', tag: '日誌穩定' },
          { en: 'Ready to run lot.', zh: '可以恢復批貨量產。', tag: '可恢復生產' },
        ],
        keywords: ['golden', 'sample', 'spec', 'match', 'stable', 'ready', 'pass', 'normal'],
        supervisorFollowUp: 'Perfect troubleshooting. Tool is cleared for production!',
      },
    ],
  },
];

interface TurnLog {
  roundNumber: number;
  questionEn: string;
  userReply: string;
  supervisorFollowUp: string;
  matchedKeywords: number;
  usedHint: boolean;
}

interface FseRolePlaySimulatorProps {
  speechSpeed?: number;
}

export const FseRolePlaySimulator: React.FC<FseRolePlaySimulatorProps> = ({ speechSpeed = 0.85 }) => {
  const [selectedThemeId, setSelectedThemeId] = useState<string>(ROLE_PLAY_THEMES[0].id);
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [logs, setLogs] = useState<TurnLog[]>([]);
  const [customInput, setCustomInput] = useState<string>('');
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [showChineseHint, setShowChineseHint] = useState<boolean>(true);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isListeningMic, setIsListeningMic] = useState<boolean>(false);
  const [micNotice, setMicNotice] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);

  const theme = ROLE_PLAY_THEMES.find((t) => t.id === selectedThemeId) || ROLE_PLAY_THEMES[0];
  const currentRound = theme.rounds[Math.min(roundIdx, theme.rounds.length - 1)];

  const speakLine = (text: string, rate: number = speechSpeed) => {
    const sessionId = beginSpeechSession();
    setIsSpeaking(true);
    speakEnglish(text, rate, () => {
      if (isSpeechSessionActive(sessionId)) {
        setIsSpeaking(false);
      }
    });
  };

  // Speak the supervisor's English question automatically when entering a new round
  useEffect(() => {
    if (isCompleted) return;
    const timer = setTimeout(() => {
      speakLine(currentRound.questionEn, speechSpeed);
    }, 180);
    return () => {
      clearTimeout(timer);
    };
  }, [selectedThemeId, roundIdx, isCompleted]);

  useEffect(() => {
    return () => {
      cancelSpeech();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    };
  }, []);

  const resetTheme = (nextThemeId: string) => {
    playClickSound();
    cancelSpeech();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
    }
    setIsListeningMic(false);
    setMicNotice(null);
    setSelectedThemeId(nextThemeId);
    setRoundIdx(0);
    setLogs([]);
    setCustomInput('');
    setIsCompleted(false);
  };

  const submitReply = (replyText: string, usedHint: boolean) => {
    const trimmed = replyText.trim();
    if (!trimmed || isCompleted) return;
    playClickSound();
    setMicNotice(null);

    const lower = trimmed.toLowerCase();
    const matchedKeywords = currentRound.keywords.filter((kw) => lower.includes(kw)).length;

    const nextLog: TurnLog = {
      roundNumber: currentRound.roundNumber,
      questionEn: currentRound.questionEn,
      userReply: trimmed,
      supervisorFollowUp: currentRound.supervisorFollowUp,
      matchedKeywords,
      usedHint,
    };

    const updatedLogs = [...logs, nextLog];
    setLogs(updatedLogs);
    setCustomInput('');

    // Play brief supervisor follow-up or advance to next round
    if (roundIdx + 1 < theme.rounds.length) {
      setRoundIdx((r) => r + 1);
    } else {
      setIsCompleted(true);
      playSuccessChime();
      speakLine(currentRound.supervisorFollowUp, speechSpeed);
    }
  };

  const handleToggleVoiceInput = () => {
    playClickSound();
    setMicNotice(null);

    if (isListeningMic && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListeningMic(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicNotice('此環境未開放語音輸入，請直接點選上方 4 字回覆提示卡或打字輸入。');
      return;
    }

    try {
      cancelSpeech();
      const rec = new SpeechRecognition();
      recognitionRef.current = rec;
      rec.lang = 'en-US';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onstart = () => setIsListeningMic(true);
      rec.onresult = (ev: any) => {
        const text = ev?.results?.[0]?.[0]?.transcript || '';
        if (text.trim()) {
          setCustomInput(text.trim());
        }
      };
      rec.onerror = () => {
        setIsListeningMic(false);
        setMicNotice('麥克風無法啟用，請點選 4 字提示卡或使用鍵盤回覆。');
      };
      rec.onend = () => setIsListeningMic(false);
      rec.start();
    } catch {
      setIsListeningMic(false);
      setMicNotice('麥克風權限受限，請點選 4 字提示卡或直接打字回覆。');
    }
  };

  // Compute summary metrics after 3 rounds
  const totalKeywordHits = logs.reduce((acc, l) => acc + l.matchedKeywords, 0);
  const independentRounds = logs.filter((l) => !l.usedHint).length;
  const computedScore = Math.min(
    100,
    Math.max(72, 74 + totalKeywordHits * 5 + independentRounds * 4)
  );

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#0B1120] text-slate-100">
      {/* 3-Theme Selector Strip */}
      <div className="px-3 py-2 bg-[#0F172A] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {ROLE_PLAY_THEMES.map((t) => {
            const active = t.id === theme.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => resetTheme(t.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all active:scale-[0.98] cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                    : 'bg-[#111827] hover:bg-slate-800 text-slate-300 border-slate-800'
                }`}
              >
                <span>{t.title}</span>
                <span
                  className={`text-[10px] px-1 rounded ${
                    active ? 'bg-slate-950/15 text-slate-950' : 'bg-slate-800 text-amber-300'
                  }`}
                >
                  {t.badge}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setShowChineseHint((v) => !v);
            }}
            className="px-2 py-1 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-800 text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            {showChineseHint ? <Eye className="w-3 h-3 text-cyan-400" /> : <EyeOff className="w-3 h-3 text-slate-400" />}
            <span>{showChineseHint ? '中文提示：開' : '全英挑戰'}</span>
          </button>

          <span className="px-2 py-1 rounded-lg bg-[#111827] border border-slate-800 text-amber-300 font-black tabular-nums">
            {isCompleted ? '3 / 3 完成' : `第 ${currentRound.roundNumber} / 3 回合`}
          </span>
        </div>
      </div>

      {/* Main Conversation & Interaction Area */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-2.5">
        {/* Past Turns Log */}
        {logs.map((entry) => (
          <div key={entry.roundNumber} className="space-y-1.5">
            <div className="p-2.5 rounded-xl bg-[#111827] border border-slate-800/90 max-w-[92%]">
              <div className="text-[10px] font-mono focus-aux mb-0.5 tabular-nums">
                Round {entry.roundNumber} · 對方提問
              </div>
              <div className="text-xs font-en focus-en">{entry.questionEn}</div>
            </div>

            <div className="ml-auto p-2.5 rounded-xl bg-amber-400/12 border border-amber-400/40 max-w-[88%] text-right">
              <div className="text-[10px] font-mono text-amber-300 mb-0.5 flex items-center justify-end gap-1">
                <User className="w-3 h-3" />
                <span>你的現場回覆</span>
              </div>
              <div className="text-xs sm:text-sm font-en font-bold focus-en">{entry.userReply}</div>
            </div>

            <div className="px-3 py-1.5 rounded-lg bg-emerald-950/35 border border-emerald-500/30 text-[11px] text-emerald-200 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="font-en">主管回應：{entry.supervisorFollowUp}</span>
            </div>
          </div>
        ))}

        {/* Active Round Prompt Card */}
        {!isCompleted ? (
          <motion.div
            key={`${theme.id}-r-${roundIdx}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="space-y-3"
          >
            <div className="p-3 rounded-2xl bg-[#111827] border border-cyan-500/40 space-y-2 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-[10px] font-mono font-black tabular-nums">
                    Round {currentRound.roundNumber} / 3
                  </span>
                  <span className="text-xs font-bold focus-zh">
                    {currentRound.speakerName} · {currentRound.speakerRole}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakLine(currentRound.questionEn, 0.72)}
                    className="px-2 py-1 rounded-lg bg-[#0B1120] hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-300 cursor-pointer transition-all active:scale-[0.98]"
                  >
                    0.7x 慢聽
                  </button>
                  <button
                    type="button"
                    onClick={() => speakLine(currentRound.questionEn, speechSpeed)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-black flex items-center gap-1 cursor-pointer transition-all active:scale-[0.98] ${
                      isSpeaking
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isSpeaking ? '提問中...' : '重聽提問'}</span>
                  </button>
                </div>
              </div>

              <div className="font-en study-en-word focus-en text-sm sm:text-base font-extrabold leading-relaxed">
                “{currentRound.questionEn}”
              </div>

              {showChineseHint && (
                <div className="text-xs focus-zh study-zh bg-[#0B1120] px-2.5 py-1.5 rounded-lg border border-slate-800">
                  中文語意：{currentRound.questionZh}
                </div>
              )}
            </div>

            {/* 3 Clickable 4-Word Reply Hint Cards */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono font-bold text-amber-300 flex items-center gap-1.5 px-0.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>點選任一張 4 字實戰回覆卡（即點即唸並送出），或下方自由輸入／語音回覆：</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {currentRound.hints.map((hint, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      speakLine(hint.en, speechSpeed);
                      submitReply(hint.en, true);
                    }}
                    className="w-full p-2.5 rounded-xl bg-[#111827] hover:bg-slate-800/90 active:scale-[0.98] border border-slate-800/90 hover:border-amber-400/60 text-left transition-all cursor-pointer flex flex-col justify-between gap-1"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-mono font-black text-amber-300">
                        {hint.tag}
                      </span>
                      <Headphones className="w-3 h-3 text-slate-500 shrink-0" />
                    </div>
                    <div className="text-xs sm:text-sm font-en font-extrabold focus-en leading-snug">
                      {hint.en}
                    </div>
                    <div className="text-[10px] font-phonetic study-phonetic text-cyan-300/85 truncate">
                      {getSentenceKKPhonetic(hint.en)}
                    </div>
                    <div className="text-[11px] focus-zh">{hint.zh}</div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          /* Final Performance Summary Card after Round 3 */
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="p-4 rounded-2xl bg-[#111827] border border-amber-400/50 space-y-3 fse-glow-pulse"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-6 h-6 text-amber-400 shrink-0" />
                <div>
                  <h4 className="text-sm sm:text-base font-black text-white">
                    實戰表現評語 · {theme.title}
                  </h4>
                  <p className="text-xs text-slate-300">
                    已完成全部 3 回合無塵室全英應答！
                  </p>
                </div>
              </div>

              <div className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-mono font-black text-base tabular-nums">
                {computedScore} 分
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B1120] border border-slate-800 text-xs text-slate-200 leading-relaxed space-y-1">
              <p className="font-bold text-emerald-300">
                {computedScore >= 90
                  ? '🏆 現場即戰力滿分！你的 4 字短句精準命中主管關心焦點，節奏乾淨俐落。'
                  : '✅ 表現穩健！已能順利完成外籍工程師交接與異常回報，建議下一輪嘗試關閉中文提示挑戰全英聽答。'}
              </p>
              <p className="text-slate-400 tabular-nums">
                關鍵術語命中：{totalKeywordHits} 次 · 自由應答回合：{independentRounds} / 3 回合
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => resetTheme(theme.id)}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重練本情境</span>
              </button>
              {ROLE_PLAY_THEMES.filter((t) => t.id !== theme.id).map((nextTheme) => (
                <button
                  key={nextTheme.id}
                  type="button"
                  onClick={() => resetTheme(nextTheme.id)}
                  className="px-3 py-2 rounded-xl bg-[#0B1120] hover:bg-slate-800 active:scale-[0.98] border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer transition-all"
                >
                  挑戰：{nextTheme.title}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      {/* Free Text / Voice Input Footer (Active while not completed) */}
      {!isCompleted && (
        <div className="p-3 bg-[#0F172A] border-t border-slate-800 space-y-1.5 shrink-0">
          {micNotice && (
            <div className="text-[11px] text-amber-300 px-1">{micNotice}</div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitReply(customInput, false);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              className={`p-2 rounded-xl border transition-all active:scale-[0.98] cursor-pointer shrink-0 ${
                isListeningMic
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'bg-[#111827] hover:bg-slate-800 text-cyan-300 border-slate-700'
              }`}
              title="使用麥克風英文語音回覆"
              aria-label="語音輸入回覆"
            >
              {isListeningMic ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="自由輸入英文回覆（例：Chamber B has leak.）..."
              className="flex-1 bg-[#0B1120] border border-slate-700/90 rounded-xl px-3 py-2 text-xs sm:text-sm focus-en placeholder-slate-500 font-en focus:outline-none focus:border-amber-400"
            />

            <button
              type="submit"
              disabled={!customInput.trim()}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer transition-all disabled:opacity-45 shrink-0"
            >
              <span>回覆</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
