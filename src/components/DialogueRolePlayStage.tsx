import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Gauge,
  Headphones,
  Lightbulb,
  MessageSquare,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  User,
  Users,
  Volume2,
} from 'lucide-react';
import { DriveMiniStory, DriveMiniStoryScene } from '../types';
import { cancelSpeech, speakChinese, speakEnglish } from '../utils/speech';
import {
  playClickSound,
  playDriveSpeakStartCue,
  playSuccessChime,
} from '../utils/audioEffects';
import { addCareerXp } from '../config/learnerProfile';
import { recordWeeklyStoryFinished } from '../utils/weeklyGrowthAndFreeze';
import { getTaiwanDateString } from '../utils/dailyEngine';
import { StoryThreeStepBar } from './StoryThreeStepBar';

export const DIALOGUE_COMPLETED_EVENT = 'fse-dialogue-roleplay-completed';

type RolePlayStep = 1 | 2 | 3;

interface DialogueRolePlayStageProps {
  story: DriveMiniStory;
  compact?: boolean;
  onCompleteDialogue?: (story: DriveMiniStory) => void;
}

const WARM_ENCOURAGEMENTS = [
  '這句回得超自然，明天遇到外國人就能直接講！',
  '太讚了！短短幾個字氣勢滿滿，完全不用死背文法！',
  '漂亮！嘴巴已經開始記住這個節奏了！',
  '超順！就是這樣輕鬆一來一往聊天！',
];

export const DialogueRolePlayStage: React.FC<DialogueRolePlayStageProps> = ({
  story,
  compact = false,
  onCompleteDialogue,
}) => {
  const [step, setStep] = useState<RolePlayStep>(1);
  const [isSlowMode, setIsSlowMode] = useState<boolean>(false);
  const [isPlayingDemo, setIsPlayingDemo] = useState<boolean>(false);
  const [activeTurnIdx, setActiveTurnIdx] = useState<number>(0);

  // Step 3 Role-Play state
  const [rolePhase, setRolePhase] = useState<
    'idle' | 'partner_speaking' | 'user_turn' | 'model_answer' | 'done'
  >('idle');
  const [userPauseSec, setUserPauseSec] = useState<number>(0);
  const [encouragementText, setEncouragementText] = useState<string>('');
  const [completedOnce, setCompletedOnce] = useState<boolean>(false);

  const runTokenRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const scenes: DriveMiniStoryScene[] = useMemo(() => story.scenes || [], [story.scenes]);
  const roleALabel = story.roleALabel || '對方 A';
  const roleBLabel = story.roleBLabel || '你（主角 B）';

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const stopPlayback = useCallback(() => {
    runTokenRef.current += 1;
    clearTimers();
    cancelSpeech();
    setIsPlayingDemo(false);
    setRolePhase('idle');
    setUserPauseSec(0);
  }, [clearTimers]);

  useEffect(() => {
    stopPlayback();
    setStep(1);
    setActiveTurnIdx(0);
    setEncouragementText('');
    setCompletedOnce(false);
  }, [story.id, stopPlayback]);

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      clearTimers();
      cancelSpeech();
    };
  }, [clearTimers]);

  const sleep = (ms: number, token: number) =>
    new Promise<boolean>((resolve) => {
      const id = window.setTimeout(() => {
        resolve(runTokenRef.current === token);
      }, ms);
      timersRef.current.push(id);
    });

  const speakAsync = (
    text: string,
    lang: 'en-US' | 'zh-TW',
    rate: number,
    token: number
  ) =>
    new Promise<boolean>((resolve) => {
      if (runTokenRef.current !== token) {
        resolve(false);
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve(runTokenRef.current === token);
      };
      const safetyMs = Math.max(4500, Math.min(18000, text.length * (lang === 'zh-TW' ? 320 : 160)));
      const safetyId = window.setTimeout(done, safetyMs);
      timersRef.current.push(safetyId);

      if (lang === 'zh-TW') {
        speakChinese(text, rate, done);
      } else {
        speakEnglish(text, rate, done);
      }
    });

  // Step 1: 唸 15 秒中文故事開場
  const handlePlayOpening = async () => {
    if (isPlayingDemo) {
      stopPlayback();
      return;
    }
    playClickSound();
    const token = ++runTokenRef.current;
    setIsPlayingDemo(true);
    const openingText = story.storyOpeningZh || story.summaryZh;
    await speakAsync(openingText, 'zh-TW', isSlowMode ? 0.92 : 1.0, token);
    if (runTokenRef.current === token) {
      setIsPlayingDemo(false);
    }
  };

  // Step 2: 播放 A/B 雙人對話示範
  const handlePlayDualDemo = async () => {
    if (isPlayingDemo) {
      stopPlayback();
      return;
    }
    playClickSound();
    const token = ++runTokenRef.current;
    setIsPlayingDemo(true);
    const baseRate = isSlowMode ? 0.65 : 0.75;

    for (let i = 0; i < scenes.length; i++) {
      if (runTokenRef.current !== token) return;
      const sc = scenes[i];
      setActiveTurnIdx(i);
      const isPartner = sc.speakerRole === 'partner';
      const rate = isPartner ? Math.max(0.62, baseRate - 0.02) : baseRate;
      const ok = await speakAsync(sc.english, 'en-US', rate, token);
      if (!ok) return;
      const okPause = await sleep(520, token);
      if (!okPause) return;
    }

    if (runTokenRef.current === token) {
      setIsPlayingDemo(false);
    }
  };

  // Step 3: 換我演主角（跟對方真實對話對練，支援從指定回合開始或重練單句）
  const runRolePlayFrom = useCallback(
    async (startIdx: number, singleTurnOnly = false) => {
      stopPlayback();
      const token = ++runTokenRef.current;
      setStep(3);
      setIsPlayingDemo(true);
      setEncouragementText('');
      const rate = isSlowMode ? 0.65 : 0.75;

      const endIdx = singleTurnOnly ? Math.min(startIdx + 1, scenes.length) : scenes.length;

      for (let i = startIdx; i < endIdx; i++) {
        if (runTokenRef.current !== token) return;
        const sc = scenes[i];
        setActiveTurnIdx(i);

        const isUserTurn = sc.speakerRole !== 'partner';
        if (!isUserTurn) {
          // 對方 A 開口說英文
          setRolePhase('partner_speaking');
          const okEn = await speakAsync(sc.english, 'en-US', rate, token);
          if (!okEn) return;
          const okGap = await sleep(420, token);
          if (!okGap) return;
        } else {
          // 輪到你（主角 B）開口回應：顯示中文意圖 + 溫和提示音 + 2.8 秒無壓留白 -> 播標準示範 + 溫暖鼓勵
          setRolePhase('user_turn');
          playDriveSpeakStartCue();
          const totalPauseSteps = 3; // 3 -> 2 -> 1 (~2.7s)
          for (let sec = totalPauseSteps; sec >= 1; sec--) {
            if (runTokenRef.current !== token) return;
            setUserPauseSec(sec);
            const okTick = await sleep(900, token);
            if (!okTick) return;
          }
          setUserPauseSec(0);

          setRolePhase('model_answer');
          const okModel = await speakAsync(sc.english, 'en-US', rate, token);
          if (!okModel) return;
          const cheers = WARM_ENCOURAGEMENTS[i % WARM_ENCOURAGEMENTS.length];
          setEncouragementText(cheers);
          const okHold = await sleep(850, token);
          if (!okHold) return;
        }
      }

      if (runTokenRef.current === token) {
        setIsPlayingDemo(false);
        if (!singleTurnOnly) {
          setRolePhase('done');
          playSuccessChime();
          if (!completedOnce) {
            setCompletedOnce(true);
            const today = getTaiwanDateString();
            addCareerXp(25, `完成雙人實戰對話《${story.title}》`, {
              isDialogue: true,
              taiwanDateStr: today,
            });
            recordWeeklyStoryFinished(today);
            try {
              window.dispatchEvent(
                new CustomEvent(DIALOGUE_COMPLETED_EVENT, {
                  detail: { storyId: story.id, title: story.title, dateStr: today },
                })
              );
            } catch {}
            onCompleteDialogue?.(story);
          }
        } else {
          setRolePhase('idle');
        }
      }
    },
    [completedOnce, isSlowMode, onCompleteDialogue, scenes, stopPlayback, story]
  );

  const currentScene = scenes[activeTurnIdx] || scenes[0];

  return (
    <div
      id={`dialogue-roleplay-stage-${story.id}`}
      className="rounded-2xl bg-slate-950/95 border border-cyan-500/35 p-3 sm:p-4 space-y-3 min-w-0 max-w-full"
    >
      {/* Top 3-Step Switcher + 0.65x Slow Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 1 as RolePlayStep, label: 'Step 1 · 15秒故事開場', icon: Headphones },
              { id: 2 as RolePlayStep, label: 'Step 2 · 雙人對話示範', icon: Users },
              { id: 3 as RolePlayStep, label: 'Step 3 · 換我演主角', icon: Mic },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = step === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playClickSound();
                  stopPlayback();
                  setStep(tab.id);
                }}
                className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? tab.id === 3
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm shadow-amber-500/25'
                      : 'bg-cyan-400 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* One-tap 0.65x Slow Toggle */}
        <button
          type="button"
          aria-pressed={isSlowMode}
          onClick={() => {
            playClickSound();
            setIsSlowMode((prev) => !prev);
          }}
          className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
            isSlowMode
              ? 'bg-emerald-400/20 text-emerald-200 border-emerald-400/60'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
          }`}
          title="一鍵切換 0.65x 超慢清晰跟練"
        >
          <Gauge className="w-3.5 h-3.5 shrink-0" />
          <span>{isSlowMode ? '超慢 0.65x：開' : '語速 0.75x'}</span>
        </button>
      </div>

      {/* 實戰對話 3 步驟情境流程條（隨目前對話回合自動亮起） */}
      <StoryThreeStepBar
        currentIndex={step === 1 ? 0 : activeTurnIdx}
        totalSteps={Math.max(1, scenes.length)}
        themeOrDomain={story.theme}
      />

      {/* STEP 1: 15 秒中文故事開場 + 幽默 Fun Fact */}
      {step === 1 && (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>先聽 15 秒故事畫面，輕鬆進入情境</span>
              </span>
              <button
                type="button"
                onClick={handlePlayOpening}
                className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-black border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isPlayingDemo
                    ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
                    : 'bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-200 border-cyan-400/50'
                }`}
              >
                {isPlayingDemo ? (
                  <>
                    <Square className="w-3 h-3 fill-current shrink-0" />
                    <span>停止唸開場</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>唸開場故事</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-sm sm:text-base text-slate-100 leading-relaxed font-medium">
              {story.storyOpeningZh || story.summaryZh}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-300">
              <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-200 font-bold">
                角色 A：{roleALabel}
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-200 font-bold">
                角色 B：{roleBLabel}
              </span>
            </div>
          </div>

          {story.funFactZh && (
            <div className="rounded-xl bg-amber-950/30 border border-amber-400/35 p-3 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
                {story.funFactZh}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                stopPlayback();
                setStep(2);
              }}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>下一步：聽 A/B 雙人示範</span>
            </button>
            <button
              type="button"
              onClick={() => runRolePlayFrom(0, false)}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span>直接跳進「換我演主角」對練</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: 雙人對話示範（A/B 雙聲線氣泡） */}
      {step === 2 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-300 font-bold">
              點擊任一氣泡單句聽，或一鍵連播 A / B 雙人自然來回對話：
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePlayDualDemo}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-black border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isPlayingDemo
                    ? 'bg-rose-500/20 text-rose-200 border-rose-400/55'
                    : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-cyan-300'
                }`}
              >
                {isPlayingDemo ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>停止示範</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>播放雙人示範</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => runRolePlayFrom(0, false)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span>換我演主角</span>
              </button>
            </div>
          </div>

          <div className={`space-y-2 ${compact ? 'max-h-72 overflow-y-auto pr-1' : ''}`}>
            {scenes.map((sc, idx) => {
              const isPartner = sc.speakerRole === 'partner';
              const isCurr = idx === activeTurnIdx && isPlayingDemo;
              return (
                <div
                  key={`${story.id}-turn-${idx}`}
                  ref={(el) => {
                    if (el && isCurr) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                  }}
                  onClick={() => {
                    playClickSound();
                    setActiveTurnIdx(idx);
                    speakEnglish(sc.english, isSlowMode ? 0.65 : 0.75);
                  }}
                  className={`rounded-xl border p-3 cursor-pointer transition-all ${
                    isCurr
                      ? 'bg-amber-400/15 border-amber-400/70 ring-1 ring-amber-400/50'
                      : isPartner
                      ? 'bg-slate-900/90 border-cyan-500/30 hover:border-cyan-400/60 mr-4'
                      : 'bg-slate-900/70 border-amber-500/30 hover:border-amber-400/60 ml-4'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-black ${
                        isPartner
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                          : 'bg-amber-400/20 text-amber-200 border border-amber-400/45'
                      }`}
                    >
                      <User className="w-3 h-3 shrink-0" />
                      <span>{sc.speakerLabel || (isPartner ? roleALabel : roleBLabel)}</span>
                    </span>
                    <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </div>
                  <div className="font-en text-lg sm:text-xl font-black text-white leading-snug">
                    {sc.english}
                  </div>
                  <div className="text-sm font-bold text-amber-300 mt-0.5">{sc.chinese}</div>
                  {(sc.kk || sc.phonetic) && (
                    <div className="text-xs font-mono text-slate-300 mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5">
                      {sc.kk && <span className="text-cyan-300">{sc.kk}</span>}
                      {sc.phonetic && <span>{sc.phonetic}</span>}
                    </div>
                  )}
                  {sc.polysemyTip && (
                    <div className="mt-1.5 px-2.5 py-1 rounded-lg bg-indigo-950/60 border border-indigo-400/35 text-xs text-indigo-200 font-medium">
                      一字多義：{sc.polysemyTip}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: 換我演主角（真實對話對練：先播對方 A -> 中文提示你該怎麼回 -> 2.8 秒無壓開口 -> 播 B 標準答案 + 溫暖鼓勵） */}
      {step === 3 && currentScene && (
        <div className="space-y-3">
          {/* Progress dots */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {scenes.map((sc, idx) => (
                <button
                  key={`${story.id}-dot-${idx}`}
                  type="button"
                  onClick={() => runRolePlayFrom(idx, true)}
                  className={`px-2 py-0.5 rounded-lg text-xs font-black border cursor-pointer transition-colors ${
                    idx === activeTurnIdx
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : idx < activeTurnIdx
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45'
                      : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}
                >
                  {idx + 1}. {sc.speakerRole === 'partner' ? '對方' : '你'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => runRolePlayFrom(activeTurnIdx, true)}
                className="min-h-[32px] px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="重練當前這一句"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>重練這一句</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isPlayingDemo) {
                    stopPlayback();
                  } else {
                    runRolePlayFrom(0, false);
                  }
                }}
                className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-black border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isPlayingDemo
                    ? 'bg-rose-500/20 text-rose-200 border-rose-400/55'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-300'
                }`}
              >
                {isPlayingDemo ? (
                  <>
                    <Square className="w-3 h-3 fill-current shrink-0" />
                    <span>暫停對練</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>從頭開始對練</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Live Interactive Role-Play Spotlight Card */}
          <div
            className={`rounded-2xl border p-4 space-y-2.5 transition-colors ${
              rolePhase === 'user_turn'
                ? 'bg-amber-950/35 border-amber-400/75 shadow-lg shadow-amber-500/15'
                : rolePhase === 'done'
                ? 'bg-emerald-950/35 border-emerald-400/70'
                : 'bg-slate-900/95 border-cyan-500/40'
            }`}
          >
            {rolePhase === 'done' ? (
              <div className="space-y-2 text-center py-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-black">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>實戰對話演練過關！+25 職場英語力 XP</span>
                </div>
                <div className="text-lg sm:text-xl font-black text-white">
                  太強了！你剛才完整演完《{story.title}》！
                </div>
                <p className="text-xs sm:text-sm text-emerald-200">
                  這段對話已經自動計入「今日只要拿下 2 句或 1 段對話就達標」進度，隨時可以切 0.65x 超慢速再玩一次！
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-xs font-black ${
                      currentScene.speakerRole === 'partner'
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {currentScene.speakerRole === 'partner'
                      ? `對方開口：${currentScene.speakerLabel || roleALabel}`
                      : rolePhase === 'user_turn'
                      ? '換你演主角！請大聲開口回這句'
                      : `主角示範：${currentScene.speakerLabel || roleBLabel}`}
                  </span>
                  {rolePhase === 'user_turn' && userPauseSec > 0 && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-mono text-xs font-black tabular-nums">
                      開口留白 {userPauseSec}s（免緊張）
                    </span>
                  )}
                </div>

                {rolePhase === 'user_turn' ? (
                  <div className="space-y-2 py-1">
                    <div className="text-xs font-bold text-amber-200">
                      你該怎麼回？（看中文直接說出英文，沒講完也不扣分！）
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-amber-300 leading-snug">
                      「{currentScene.chinese}」
                    </div>
                    {currentScene.phonetic && (
                      <div className="text-xs sm:text-sm font-mono text-slate-300">
                        諧音救命提示：{currentScene.phonetic}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="font-en text-2xl sm:text-3xl font-black text-white leading-snug">
                      {currentScene.english}
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-amber-300">
                      {currentScene.chinese}
                    </div>
                    {(currentScene.kk || currentScene.phonetic) && (
                      <div className="text-xs sm:text-sm font-mono text-slate-300 flex flex-wrap gap-x-3">
                        {currentScene.kk && <span className="text-cyan-300">{currentScene.kk}</span>}
                        {currentScene.phonetic && <span>{currentScene.phonetic}</span>}
                      </div>
                    )}
                  </div>
                )}

                {encouragementText && rolePhase === 'model_answer' && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{encouragementText}</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
