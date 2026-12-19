/**
 * FSE Studio 核心學習者畫像與教學憲法 (Learner Profile & Teaching Constitution)
 *
 * 本設定檔為全站單一真實來源 (SSOT)，自動注入所有 AI Prompt（每日新句、故事生成、AI 教練）、
 * 預設微目標（0/2）、零額外費用安全護欄（每日自動 AI 最多 1 次）、以及職場英語力／多益加薪里程碑。
 */

export interface LearnerTopicConfig {
  id: string;
  label: string;
  weight: number; // 占比參考 (%)
  description: string;
  sampleKeywords: string[];
}

export interface PolysemySpotlight {
  word: string;
  meanings: Array<{ context: string; zh: string; sampleEn: string }>;
}

export interface CareerMilestone {
  id: 'icebreaker' | 'daily_listener' | 'toeic_350' | 'toeic_550_raise';
  title: string;
  subtitle: string;
  minXp: number;
  badgeColor: string;
}

export interface CareerXpState {
  xp: number;
  toeicAnsweredCount: number;
  dialoguesCompletedCount: number;
  todayDialogueDates: string[]; // YYYY-MM-DD (Asia/Taipei)
  lastReason: string;
  updatedAt: number;
}

export const LEARNER_PROFILE = {
  id: 'tw-zero-beginner-engineer-v1',
  startingLevel: '零基礎起步（討厭死背單字與硬文法）',
  northStarGoal: '透過輕鬆有趣的生活小故事與雙人真實對話，每天無壓學一點，逐步累積職場溝通與多益加薪實力',
  teachingPhilosophy: {
    noIsolatedRoteMemorization: true,
    storyAndDialogueFirst: true,
    antiFrustrationMicroGoalTarget: 2,
    antiFrustrationMicroGoalText: '今日只要拿下 2 句或 1 段對話就達標',
    disableForcedFailCountdowns: true,
    sentenceWordRange: { min: 3, max: 6 },
    personaTone: '像一位懂玩車、懂釣魚、親切幽默的台灣工程師好朋友，絕不說教',
  },
  contentMixRatio: {
    interestDailyToeicPercent: 70,
    workplaceFabPercent: 30,
  },
  topics: [
    {
      id: 'fishing_tackle',
      label: '釣魚與釣具規格',
      weight: 18,
      description: '逛釣具店問竿子軟硬、捲線器煞車、線號與海邊大魚咬餌實戰',
      sampleKeywords: ['Rod', 'Reel', 'Drag', 'Line', 'Lure', 'Hook', 'Carbon', 'Light', 'Heavy', 'Waterproof', 'Cast', 'Bite'],
    },
    {
      id: 'moto_car_tips',
      label: '汽機車保養與開車小常識',
      weight: 16,
      description: '加油站車友聊天、保養廠查胎壓與煞車皮、儀表板油箱箭頭等實用小知識',
      sampleKeywords: ['Tire', 'Brake', 'Oil', 'Chain', 'Tank', 'Arrow', 'Engine', 'Mirror'],
    },
    {
      id: 'pc_3c_daily',
      label: '電腦與 3C 日常排除',
      weight: 10,
      description: '電腦當機、Wi-Fi 斷線、重開機與請同事幫忙看螢幕',
      sampleKeywords: ['Reboot', 'Screen', 'Cable', 'Battery', 'Backup'],
    },
    {
      id: 'food_survival',
      label: '美食點餐與出門救命對話',
      weight: 12,
      description: '急找廁所 4 字救命對話、超商飲料點餐、夜市美食與外國人聊天',
      sampleKeywords: ['Restroom', 'Ice', 'Sugar', 'Check', 'Spicy', 'Menu'],
    },
    {
      id: 'fun_facts_raise',
      label: '有趣小知識與職場加薪',
      weight: 14,
      description: '輕鬆幽默的 Fun Facts、面試自信談加薪、發薪日吃牛排與下班熱炒乾杯',
      sampleKeywords: ['Raise', 'Payday', 'Steak', 'Cheers', 'Bonus', 'Skill'],
    },
    {
      id: 'toeic_and_fab',
      label: '多益 Part 1/2 超短問答與無塵室實戰',
      weight: 30,
      description: 'Where/When/Who/What/How much/Can you/Do you 反射問答與高頻無塵室 4 字短句',
      sampleKeywords: ['Where', 'When', 'Check', 'Line', 'Light', 'Sensor', 'Ready'],
    },
  ] as LearnerTopicConfig[],
  polysemySpotlights: [
    {
      word: 'Line',
      meanings: [
        { context: '釣魚', zh: '釣線', sampleEn: 'Check the fishing line.' },
        { context: '廠區', zh: '產線／管線', sampleEn: 'Check the gas line.' },
        { context: '日常', zh: '排隊隊伍', sampleEn: 'Wait in the line.' },
      ],
    },
    {
      word: 'Light',
      meanings: [
        { context: '釣具', zh: '輕量／軟調', sampleEn: 'This rod is light.' },
        { context: '廠區', zh: '光源／燈號', sampleEn: 'Tune the light first.' },
        { context: '餐飲', zh: '清淡／微冰少糖', sampleEn: 'Keep it light, please.' },
      ],
    },
  ] as PolysemySpotlight[],
  pronunciationGuides: ['KK 音標', '重音節大寫標記', '標準台灣注音', '親切台味諧音'] as const,
} as const;

export const ZERO_COST_POLICY = {
  strictZeroExtraCost: true,
  storageMode: 'client-localStorage-only',
  speechSynthesisMode: 'free-native-browser-speechSynthesis-and-webaudio',
  allowPaidThirdPartyTts: false,
  allowPaidBackendDb: false,
  maxAutoGeminiCallsPerTaiwanDay: 1,
  manualAiTriggerOnlyOnUserClick: true,
  offlineStaticBankPrimary: true,
} as const;

/**
 * 注入全站所有 Gemini AI Prompt 的統一教學憲法系統指令
 */
export const LEARNER_AI_SYSTEM_PROMPT = `【FSE Studio 學習者畫像與教學憲法（務必嚴格遵守）】
1. 對象與目標：零基礎成人學習者，討厭枯燥背單字與硬文法；希望每天輕鬆學一點、有畫面感，逐步累積生活對話、職場溝通與多益（TOEIC 350→550）加薪實力。
2. 教學鐵律（禁止乾背）：絕不輸出枯燥孤立的單字表或複雜文法術語！每個單字與句子都必須放進「生活小故事」或「雙人真實對話」裡，讓使用者馬上能拿來一來一往開口說。
3. 極簡字數門檻：所有英文主句與對話回合嚴格控制在 3–6 個英文單字（超短、高頻、秒開口），避免生僻長字。
4. 說話口吻：像一位親切幽默、懂玩重機／汽車保養、懂釣魚與釣具規格的台灣工程師好朋友，給予溫暖鼓勵、零壓力、絕不說教。
5. 內容配比（70% 興趣與日常多益 + 30% 無塵室實戰）：自然融合釣魚釣具（Rod/Reel/Drag/Line/Lure）、汽機車保養開車小常識、電腦3C、美食點餐／找廁所救命句、幽默 Fun Fact、多益 Part 1/2 超短問答與無塵室短句。
6. 一字多義與發音輔助：遇到多義字（例如 Line=釣線/產線/排隊、Light=輕軟調/光源/清淡）時順手點出跨場景意思，並提供 KK 音標、重音節、台灣注音與親切台味諧音。`;

export function buildLearnerAwarePrompt(taskInstruction: string): string {
  return `${LEARNER_AI_SYSTEM_PROMPT}\n\n${String(taskInstruction || '').trim()}`;
}

// ==========================================
// $0-Cost 每日自動 Gemini API 鎖定護欄（每天最多 1 次）
// ==========================================
export const DAILY_AUTO_AI_LOCK_KEY = 'fse_daily_auto_ai_lock_v1';

export interface DailyAutoAiLockRecord {
  dateStr: string;
  count: number;
  kind: 'unit' | 'story' | 'other';
  lockedAt: number;
}

export function getDailyAutoAiLockInfo(): DailyAutoAiLockRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DAILY_AUTO_AI_LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.dateStr !== 'string') return null;
    return {
      dateStr: parsed.dateStr,
      count: typeof parsed.count === 'number' ? parsed.count : 1,
      kind: parsed.kind === 'story' || parsed.kind === 'other' ? parsed.kind : 'unit',
      lockedAt: typeof parsed.lockedAt === 'number' ? parsed.lockedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

/**
 * 檢查今日台灣日期是否仍允許背景自動呼叫 Gemini API（嚴格上限：1 次／天）
 */
export function canRunDailyAutoAiToday(taiwanDateStr: string): boolean {
  if (!taiwanDateStr) return false;
  const record = getDailyAutoAiLockInfo();
  if (!record) return true;
  if (record.dateStr !== taiwanDateStr) return true;
  return record.count < ZERO_COST_POLICY.maxAutoGeminiCallsPerTaiwanDay;
}

/**
 * 鎖定今日自動 AI 額度，確保跨頁籤／重整絕不重複觸發免費額度消耗
 */
export function markDailyAutoAiRunToday(
  taiwanDateStr: string,
  kind: 'unit' | 'story' | 'other' = 'unit'
): DailyAutoAiLockRecord {
  const existing = getDailyAutoAiLockInfo();
  const nextCount =
    existing && existing.dateStr === taiwanDateStr ? existing.count + 1 : 1;
  const record: DailyAutoAiLockRecord = {
    dateStr: taiwanDateStr,
    count: nextCount,
    kind,
    lockedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DAILY_AUTO_AI_LOCK_KEY, JSON.stringify(record));
    } catch {}
  }
  return record;
}

// ==========================================
// 職場英語力 XP 與多益加薪里程碑（100% localStorage）
// ==========================================
export const CAREER_XP_STORAGE_KEY = 'fse_career_xp_v1';
export const CAREER_XP_UPDATED_EVENT = 'fse-career-xp-updated';

export const CAREER_MILESTONES: CareerMilestone[] = [
  {
    id: 'icebreaker',
    title: '新手破冰',
    subtitle: '敢開口說出 3–5 字短句',
    minXp: 0,
    badgeColor: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/12',
  },
  {
    id: 'daily_listener',
    title: '聽懂日常',
    subtitle: '生活對話、釣具車友與點餐順暢回應',
    minXp: 120,
    badgeColor: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/12',
  },
  {
    id: 'toeic_350',
    title: '多益 350',
    subtitle: '聽懂 Part 1/2 關鍵問詞與職場基本指令',
    minXp: 300,
    badgeColor: 'text-amber-300 border-amber-400/50 bg-amber-400/15',
  },
  {
    id: 'toeic_550_raise',
    title: '多益 550 加薪門檻',
    subtitle: '外籍主管溝通＋履歷加分達標！',
    minXp: 600,
    badgeColor: 'text-fuchsia-200 border-fuchsia-400/50 bg-fuchsia-500/20',
  },
];

export function loadCareerXp(): CareerXpState {
  const fallback: CareerXpState = {
    xp: 0,
    toeicAnsweredCount: 0,
    dialoguesCompletedCount: 0,
    todayDialogueDates: [],
    lastReason: '',
    updatedAt: 0,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(CAREER_XP_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      xp: typeof parsed?.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.round(parsed.xp)) : 0,
      toeicAnsweredCount:
        typeof parsed?.toeicAnsweredCount === 'number' ? Math.max(0, parsed.toeicAnsweredCount) : 0,
      dialoguesCompletedCount:
        typeof parsed?.dialoguesCompletedCount === 'number' ? Math.max(0, parsed.dialoguesCompletedCount) : 0,
      todayDialogueDates: Array.isArray(parsed?.todayDialogueDates)
        ? parsed.todayDialogueDates.filter((d: unknown): d is string => typeof d === 'string').slice(-30)
        : [],
      lastReason: typeof parsed?.lastReason === 'string' ? parsed.lastReason : '',
      updatedAt: typeof parsed?.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return fallback;
  }
}

export function addCareerXp(
  delta: number,
  reason: string,
  options?: { isToeic?: boolean; isDialogue?: boolean; taiwanDateStr?: string }
): CareerXpState {
  const current = loadCareerXp();
  const safeDelta = Math.max(1, Math.round(delta));
  const nextDates = [...current.todayDialogueDates];
  if (options?.isDialogue && options?.taiwanDateStr) {
    nextDates.push(options.taiwanDateStr);
  }
  const next: CareerXpState = {
    xp: current.xp + safeDelta,
    toeicAnsweredCount: current.toeicAnsweredCount + (options?.isToeic ? 1 : 0),
    dialoguesCompletedCount: current.dialoguesCompletedCount + (options?.isDialogue ? 1 : 0),
    todayDialogueDates: nextDates.slice(-30),
    lastReason: reason,
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CAREER_XP_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(CAREER_XP_UPDATED_EVENT, { detail: next }));
    } catch {}
  }
  return next;
}

export function getCareerMilestoneStatus(xp: number): {
  current: CareerMilestone;
  next: CareerMilestone | null;
  progressPercent: number;
  xpToNext: number;
} {
  const safeXp = Math.max(0, xp);
  let currentIdx = 0;
  for (let i = 0; i < CAREER_MILESTONES.length; i++) {
    if (safeXp >= CAREER_MILESTONES[i].minXp) {
      currentIdx = i;
    }
  }
  const current = CAREER_MILESTONES[currentIdx];
  const next = CAREER_MILESTONES[currentIdx + 1] || null;
  if (!next) {
    return { current, next: null, progressPercent: 100, xpToNext: 0 };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const gained = Math.max(0, safeXp - current.minXp);
  return {
    current,
    next,
    progressPercent: Math.min(100, Math.round((gained / span) * 100)),
    xpToNext: Math.max(0, next.minXp - safeXp),
  };
}
