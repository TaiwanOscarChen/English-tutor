/**
 * FSE Studio 統一 AI 陪伴服務（aiService.ts）
 *
 * 成本與穩定度鐵律（$0 免費額度友善）：
 * 1. 所有 Gemini 呼叫透過後端 /api/ai/* 代理（前端零 API Key 暴露）。
 * 2. 永久快取至 localStorage（同一個詞／故事／解釋這輩子只打一次 API，斷網照樣能看能聽）。
 * 3. 每日輕量免費次數護欄（預設每日 30 次軟上限，快取命中不扣次數）。
 * 4. 強制 JSON 結構驗證 ＋ 離線／失敗自動優雅退回內建白話與趣味題庫，絕不崩潰或白屏。
 */

import { DriveMiniStory, DriveMiniStoryScene, DriveMiniStoryTheme } from '../types';
import {
  loadStoredAiMiniStories,
  saveStoredAiMiniStories,
} from '../data/driveMiniStories';
import { getTaiwanDateString, formatTaiwanMonthDay } from '../utils/dailyEngine';
import { getSentenceKKPhonetic } from '../utils/wordDictionary';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { loadSilentWeakPoints } from '../utils/silentWeakPointTracker';
import { loadWeakSentenceMap } from '../utils/weakSentenceTracker';
import { PRESET_LESSONS } from '../data/presetLessons';

export type AiStoryStyleId = 'funny' | 'fishing' | 'moto_diy' | 'food' | 'fab';
export type AiChatScenarioId = 'night_market' | 'fishing_shop' | 'directions' | 'fab_engineer';

export interface AiStoryLine {
  speaker: 'A' | 'B';
  en: string;
  zh: string;
  linkingTip?: string;
}

export interface AiGeneratedMiniStory {
  id: string;
  title: string;
  theme: AiStoryStyleId;
  hookLine: string;
  coreWord: string;
  steps: [string, string, string];
  lines: AiStoryLine[];
  funNote: string;
  cliffhanger: string;
  source: 'gemini' | 'cache' | 'offline_fallback';
  createdAt: number;
}

export interface AiChatReplyOption {
  en: string;
  zh: string;
}

export interface AiCompanionChatResponse {
  encouragementZh: string;
  naturalFixEn?: string;
  naturalFixZh?: string;
  aiReplyEn: string;
  aiReplyZh: string;
  suggestedReplies: AiChatReplyOption[];
  source: 'gemini' | 'cache' | 'offline_fallback';
}

export interface AiPlainExplainResult {
  sentence: string;
  friendExplainZh: string;
  lifeAnalogyZh: string;
  chunkFormula: string;
  taiwanPitfall: {
    wrongZh: string;
    rightZh: string;
    example: string;
  };
  source: 'gemini' | 'cache' | 'offline_fallback';
}

export interface AiDailyQuotaStatus {
  date: string;
  used: number;
  limit: number;
  remaining: number;
}

const AI_CACHE_STORAGE_KEY = 'fse_ai_companion_cache_v1';
const AI_DAILY_QUOTA_KEY = 'fse_ai_daily_quota_v1';
const DAILY_QUOTA_LIMIT = 30;
const MAX_CACHE_ENTRIES = 120;
export const AI_FETCH_TIMEOUT_MS = 8000;

async function fetchAiWithTimeout(
  url: string,
  body: Record<string, unknown>,
  timeoutMs: number = AI_FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    try {
      controller.abort();
    } catch {}
  }, timeoutMs);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

interface CacheEnvelope<T> {
  updatedAt: number;
  payload: T;
}

function getStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {}
  return null;
}

function readCacheStore(): Record<string, CacheEnvelope<unknown>> {
  const storage = getStorageSafe();
  if (!storage) return {};
  try {
    const raw = storage.getItem(AI_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, CacheEnvelope<unknown>>;
    }
  } catch {}
  return {};
}

function writeCacheStore(store: Record<string, CacheEnvelope<unknown>>): void {
  const storage = getStorageSafe();
  if (!storage) return;
  try {
    const entries = Object.entries(store);
    if (entries.length > MAX_CACHE_ENTRIES) {
      entries.sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0));
      const trimmed: Record<string, CacheEnvelope<unknown>> = {};
      for (const [k, v] of entries.slice(0, MAX_CACHE_ENTRIES)) {
        trimmed[k] = v;
      }
      storage.setItem(AI_CACHE_STORAGE_KEY, JSON.stringify(trimmed));
      return;
    }
    storage.setItem(AI_CACHE_STORAGE_KEY, JSON.stringify(store));
  } catch {}
}

export function getCachedAiResult<T>(cacheKey: string): T | null {
  const store = readCacheStore();
  const hit = store[cacheKey];
  if (!hit || hit.payload === undefined) return null;
  return hit.payload as T;
}

export function setCachedAiResult<T>(cacheKey: string, payload: T): void {
  const store = readCacheStore();
  store[cacheKey] = {
    updatedAt: Date.now(),
    payload,
  };
  writeCacheStore(store);
}

export function getAiDailyQuotaStatus(todayDate: string = getTaiwanDateString()): AiDailyQuotaStatus {
  const storage = getStorageSafe();
  let used = 0;
  if (storage) {
    try {
      const raw = storage.getItem(AI_DAILY_QUOTA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.date === todayDate && typeof parsed.used === 'number') {
          used = Math.max(0, Math.floor(parsed.used));
        }
      }
    } catch {}
  }
  const remaining = Math.max(0, DAILY_QUOTA_LIMIT - used);
  return {
    date: todayDate,
    used,
    limit: DAILY_QUOTA_LIMIT,
    remaining,
  };
}

function consumeDailyQuota(todayDate: string = getTaiwanDateString()): AiDailyQuotaStatus {
  const status = getAiDailyQuotaStatus(todayDate);
  const nextUsed = Math.min(DAILY_QUOTA_LIMIT, status.used + 1);
  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.setItem(
        AI_DAILY_QUOTA_KEY,
        JSON.stringify({ date: todayDate, used: nextUsed })
      );
    } catch {}
  }
  return {
    date: todayDate,
    used: nextUsed,
    limit: DAILY_QUOTA_LIMIT,
    remaining: Math.max(0, DAILY_QUOTA_LIMIT - nextUsed),
  };
}

function normalizeCacheToken(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 90);
}

function sanitizeSteps(rawSteps: unknown): [string, string, string] {
  if (Array.isArray(rawSteps)) {
    const cleaned = rawSteps
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .slice(0, 3);
    if (cleaned.length === 3) {
      return [cleaned[0], cleaned[1], cleaned[2]];
    }
  }
  return ['發現狀況', '開口確認', '輕鬆搞定'];
}

function validateAndNormalizeStory(
  raw: any,
  fallbackCoreWord: string,
  style: AiStoryStyleId,
  source: 'gemini' | 'cache' | 'offline_fallback'
): AiGeneratedMiniStory | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawLines = Array.isArray(raw.lines) ? raw.lines : [];
  const lines: AiStoryLine[] = rawLines
    .map((ln: any, idx: number): AiStoryLine | null => {
      const en = String(ln?.en || '').trim();
      const zh = String(ln?.zh || '').trim();
      if (!en || !zh) return null;
      const speaker: 'A' | 'B' = ln?.speaker === 'B' ? 'B' : ln?.speaker === 'A' ? 'A' : idx % 2 === 1 ? 'B' : 'A';
      const linkingTip = String(ln?.linkingTip || '').trim() || undefined;
      return { speaker, en, zh, linkingTip };
    })
    .filter((item): item is AiStoryLine => Boolean(item))
    .slice(0, 6);

  if (lines.length < 3) return null;

  return {
    id: `ai-story-${normalizeCacheToken(fallbackCoreWord)}-${style}-${Date.now().toString(36).slice(-4)}`,
    title: String(raw.title || '').trim() || `趣味故事：${fallbackCoreWord}`,
    theme: style,
    hookLine: String(raw.hookLine || '').trim() || '短短 30 秒，聽完馬上就會說。',
    coreWord: String(raw.coreWord || '').trim() || fallbackCoreWord,
    steps: sanitizeSteps(raw.steps),
    lines,
    funNote: String(raw.funNote || '').trim() || '短句直接講出口，老外一聽就秒懂！',
    cliffhanger: String(raw.cliffhanger || '').trim() || '下回再換個場景練一次，記憶更牢！',
    source,
    createdAt: Date.now(),
  };
}

/**
 * 離線／靜態備援：依風格產出 100% 初學者可聽可練的 3-6 字短對話故事
 */
export function buildOfflineFallbackStory(
  coreWord: string,
  style: AiStoryStyleId = 'funny'
): AiGeneratedMiniStory {
  const cleanWord = String(coreWord || 'check').trim() || 'check';
  const templates: Record<AiStoryStyleId, Omit<AiGeneratedMiniStory, 'id' | 'source' | 'createdAt'>> = {
    fishing: {
      title: `港邊釣魚趣：${cleanWord}`,
      theme: 'fishing',
      hookLine: '海邊浮標突然往下沉，手忙腳亂抓大魚！',
      coreWord: cleanWord,
      steps: ['浮標下沉', '檢查釣線', '拉起大魚'],
      lines: [
        { speaker: 'A', en: 'Wait a second!', zh: '等一下！', linkingTip: 'Wait‿a' },
        { speaker: 'B', en: 'Check the line now!', zh: '快看釣線！', linkingTip: 'Check‿the' },
        { speaker: 'A', en: 'It is a big fish!', zh: '是一隻大魚！', linkingTip: 'It‿is‿a' },
        { speaker: 'B', en: 'Hold it tight, man!', zh: '抓緊啦兄弟！', linkingTip: 'Hold‿it' },
        { speaker: 'A', en: 'Got it! So cool!', zh: '拉上來了！超帥！', linkingTip: 'Got‿it' },
      ],
      funNote: `在釣魚現場，用短短 3 到 5 個字就能把 ${cleanWord} 講得像老手一樣順！`,
      cliffhanger: '下一集：這隻魚超大，冰桶居然蓋不起來了…',
    },
    moto_diy: {
      title: `車庫重機 DIY：${cleanWord}`,
      theme: 'moto_diy',
      hookLine: '週六跑山出發前，先在車庫快速巡檢愛車。',
      coreWord: cleanWord,
      steps: ['熱車聽聲', '檢查胎壓', '帥氣出發'],
      lines: [
        { speaker: 'A', en: 'Check the front tire.', zh: '檢查一下前輪胎壓。', linkingTip: 'Check‿the' },
        { speaker: 'B', en: 'Looks a bit low.', zh: '看起來有點不夠氣。', linkingTip: 'Looks‿a' },
        { speaker: 'A', en: 'Let me pump it.', zh: '我來幫它打氣。', linkingTip: 'pump‿it' },
        { speaker: 'B', en: 'All good! Let us go.', zh: '都好了！出發吧。', linkingTip: 'Let‿us' },
      ],
      funNote: `修車跟巡機台一樣，${cleanWord} 配上名詞就是最實用的行動短句！`,
      cliffhanger: '下一集：騎到半山腰，車友的咖啡居然忘在後車廂…',
    },
    food: {
      title: `夜市點餐趣：${cleanWord}`,
      theme: 'food',
      hookLine: '肚子超餓衝進夜市，3 秒點完鹹酥雞跟冰紅茶。',
      coreWord: cleanWord,
      steps: ['排隊看單', '開口點餐', '開心開吃'],
      lines: [
        { speaker: 'A', en: 'One crispy chicken, please.', zh: '老闆，一份鹹酥雞謝謝。' },
        { speaker: 'B', en: 'Spicy or not spicy?', zh: '要辣還是不辣？' },
        { speaker: 'A', en: 'Not spicy, thank you.', zh: '不要辣，謝謝你。' },
        { speaker: 'B', en: 'Check your bag. Hot!', zh: '拿好袋子喔，很燙！', linkingTip: 'Check‿your' },
        { speaker: 'A', en: 'Smells so good!', zh: '聞起來超香的！' },
      ],
      funNote: '夜市點餐不用長句，直接講東西 + please 就 100 分！',
      cliffhanger: '下一集：老闆多送了兩塊甜不辣，怎麼用英文誇爆他？',
    },
    funny: {
      title: `搞笑小意外：${cleanWord}`,
      theme: 'funny',
      hookLine: '出門前瘋狂找鑰匙，結果它竟然就在手上！',
      coreWord: cleanWord,
      steps: ['找不到東西', '翻遍口袋', '笑翻收尾'],
      lines: [
        { speaker: 'A', en: 'Wait! Where is my key?', zh: '等等！我的鑰匙去哪了？', linkingTip: 'Where‿is' },
        { speaker: 'B', en: 'Check your left hand.', zh: '看一眼你的左手。', linkingTip: 'Check‿your' },
        { speaker: 'A', en: 'Oh no! It is here!', zh: '天啊！就在這裡！', linkingTip: 'It‿is' },
        { speaker: 'B', en: 'You need some coffee.', zh: '你真的需要來杯咖啡。' },
      ],
      funNote: `把 ${cleanWord} 放進搞笑生活裡，大腦一想到畫面就自然冒出英文！`,
      cliffhanger: '下一集：好不容易出門，才發現安全帽扣環還沒扣…',
    },
    fab: {
      title: `廠區快查交接：${cleanWord}`,
      theme: 'fab',
      hookLine: '機台亮黃燈別緊張，用 4 句超短英文跟原廠工程師對齊！',
      coreWord: cleanWord,
      steps: ['發現燈號', '查感測器', '確認恢復'],
      lines: [
        { speaker: 'A', en: 'Please wait five minutes.', zh: '請等我五分鐘。' },
        { speaker: 'B', en: 'Sure. Check the sensor.', zh: '好喔，檢查一下感測器。', linkingTip: 'Check‿the' },
        { speaker: 'A', en: 'Got it. Looks clean now.', zh: '看到了，現在看起來很乾淨。', linkingTip: 'Got‿it' },
        { speaker: 'B', en: 'Great! Run one test.', zh: '太棒了！跑一片測試看看。' },
      ],
      funNote: `在廠區不用背長句子，${cleanWord} + 零件名稱就是老外最愛聽的精準口令。`,
      cliffhanger: '下一集：測試片跑過了，怎麼用 4 個字漂亮交接給下一班？',
    },
  };

  const base = templates[style] || templates.funny;
  return {
    id: `offline-story-${normalizeCacheToken(cleanWord)}-${style}`,
    ...base,
    source: 'offline_fallback',
    createdAt: Date.now(),
  };
}

/**
 * 1. 「AI 換個故事教我」— 永久快取 ＋ 每日節流 ＋ 離線備援
 */
export async function generateAiMiniStory(params: {
  coreWord: string;
  baseSentence?: string;
  style: AiStoryStyleId;
  ultraSimple?: boolean;
  forceRefresh?: boolean;
}): Promise<AiGeneratedMiniStory> {
  const coreWord = String(params.coreWord || 'check').trim() || 'check';
  const style = params.style || 'funny';
  const ultraSimple = params.ultraSimple ?? true;
  const cacheKey = `story:${normalizeCacheToken(coreWord)}:${style}:${ultraSimple ? 'easy' : 'std'}`;

  if (!params.forceRefresh) {
    const cached = getCachedAiResult<AiGeneratedMiniStory>(cacheKey);
    if (cached && Array.isArray(cached.lines) && cached.lines.length >= 3) {
      return { ...cached, source: 'cache' };
    }
  }

  const quota = getAiDailyQuotaStatus();
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline || quota.remaining <= 0) {
    return buildOfflineFallbackStory(coreWord, style);
  }

  try {
    const res = await fetchAiWithTimeout('/api/ai/generate-story', {
      coreWord,
      baseSentence: params.baseSentence || '',
      style,
      ultraSimple,
    });

    if (!res.ok) {
      return buildOfflineFallbackStory(coreWord, style);
    }

    const json = await res.json();
    const validated = validateAndNormalizeStory(json?.data, coreWord, style, 'gemini');
    if (!validated) {
      return buildOfflineFallbackStory(coreWord, style);
    }

    consumeDailyQuota();
    setCachedAiResult(cacheKey, validated);
    return validated;
  } catch {
    return buildOfflineFallbackStory(coreWord, style);
  }
}

/**
 * 2. 「AI 情境聊天陪練」— 超短回覆（3-6字）＋ 2-3 顆新手一鍵氣泡 ＋ 零指責鼓勵
 */
export function buildOfflineCompanionChatReply(
  scenario: AiChatScenarioId,
  userMessage: string,
  turnIndex = 0
): AiCompanionChatResponse {
  const msg = String(userMessage || '').trim();
  const looksChinese = /[\u4e00-\u9fff]/.test(msg);

  const scripts: Record<AiChatScenarioId, Array<{ replyEn: string; replyZh: string; options: AiChatReplyOption[] }>> = {
    night_market: [
      {
        replyEn: 'Hi! What would you like?',
        replyZh: '哈囉！今天想點什麼？',
        options: [
          { en: 'One iced tea, please.', zh: '請給我一杯冰紅茶。' },
          { en: 'Crispy chicken, not spicy.', zh: '鹹酥雞一份，不要辣。' },
          { en: 'How much is this?', zh: '請問這個多少錢？' },
        ],
      },
      {
        replyEn: 'Sure! Anything to drink?',
        replyZh: '沒問題！要配點喝的嗎？',
        options: [
          { en: 'Less ice, please.', zh: '請幫我少冰。' },
          { en: 'No thanks. Just this.', zh: '不用了謝謝，這樣就好。' },
          { en: 'One cold water, please.', zh: '來一瓶冰水，謝謝。' },
        ],
      },
      {
        replyEn: 'Here you go! Enjoy!',
        replyZh: '你的餐點好囉！趁熱吃！',
        options: [
          { en: 'Thank you so much!', zh: '非常謝謝你！' },
          { en: 'Smells so good!', zh: '聞起來超香！' },
          { en: 'See you next time!', zh: '下次見！' },
        ],
      },
    ],
    fishing_shop: [
      {
        replyEn: 'Welcome! Fishing today?',
        replyZh: '歡迎光臨！今天要去釣魚嗎？',
        options: [
          { en: 'Yes! I need fishing line.', zh: '對！我需要買釣線。' },
          { en: 'Show me small hooks.', zh: '請給我看小魚鉤。' },
          { en: 'Any bait for big fish?', zh: '有釣大魚的魚餌嗎？' },
        ],
      },
      {
        replyEn: 'This line is very strong.',
        replyZh: '這捲釣線超耐拉的。',
        options: [
          { en: 'Great! I take one.', zh: '讚！我要買一捲。' },
          { en: 'How much is it?', zh: '請問這個多少錢？' },
          { en: 'Any lighter one?', zh: '有比較細一點的嗎？' },
        ],
      },
    ],
    directions: [
      {
        replyEn: 'Sure! Where are you going?',
        replyZh: '沒問題！請問你要去哪裡？',
        options: [
          { en: 'Where is the train station?', zh: '請問車站在哪裡？' },
          { en: 'Where is the restroom?', zh: '請問洗手間在哪裡？' },
          { en: 'Is it far from here?', zh: '離這裡會很遠嗎？' },
        ],
      },
      {
        replyEn: 'Go straight, then turn left.',
        replyZh: '直走，然後左轉就到了。',
        options: [
          { en: 'Got it! Thank you!', zh: '懂了！謝謝你！' },
          { en: 'About five minutes walk?', zh: '走路大概五分鐘嗎？' },
          { en: 'Can you point for me?', zh: '可以幫我指一下方向嗎？' },
        ],
      },
    ],
    fab_engineer: [
      {
        replyEn: 'Hi! Is the tool ready?',
        replyZh: '嗨！這台機台準備好了嗎？',
        options: [
          { en: 'Wait five minutes, please.', zh: '請等我五分鐘。' },
          { en: 'I am checking the sensor.', zh: '我正在檢查感測器。' },
          { en: 'Yes! All looks normal.', zh: '好了！目前都正常。' },
        ],
      },
      {
        replyEn: 'Great! Can we run one test?',
        replyZh: '太棒了！我們可以跑一片測試嗎？',
        options: [
          { en: 'Sure! Let us start.', zh: '沒問題！開始吧。' },
          { en: 'Hold on, check door first.', zh: '等一下，先確認門片。' },
          { en: 'Done! Sample confirmed.', zh: '好了！樣品已確認。' },
        ],
      },
    ],
  };

  const list = scripts[scenario] || scripts.night_market;
  const step = list[turnIndex % list.length];

  return {
    encouragementZh: looksChinese
      ? '直接講出意思超棒的！敢開口就贏一半，我幫你換成超短英文說法：'
      : '講得超自然！老外聽這句完全秒懂，我們繼續聊下去：',
    naturalFixEn: looksChinese ? step.options[0].en : undefined,
    naturalFixZh: looksChinese ? `下次這句可以直接說：${step.options[0].zh}` : undefined,
    aiReplyEn: step.replyEn,
    aiReplyZh: step.replyZh,
    suggestedReplies: step.options,
    source: 'offline_fallback',
  };
}

export async function sendAiCompanionChat(params: {
  scenario: AiChatScenarioId;
  userMessage: string;
  history: Array<{ role: 'user' | 'assistant'; en: string }>;
  turnIndex?: number;
}): Promise<AiCompanionChatResponse> {
  const scenario = params.scenario || 'night_market';
  const userMessage = String(params.userMessage || '').trim();
  const turnIndex = params.turnIndex ?? params.history.length;

  const cacheKey = `chat:${scenario}:${normalizeCacheToken(userMessage)}:${Math.min(3, turnIndex)}`;
  const cached = getCachedAiResult<AiCompanionChatResponse>(cacheKey);
  if (cached && cached.aiReplyEn && Array.isArray(cached.suggestedReplies)) {
    return { ...cached, source: 'cache' };
  }

  const quota = getAiDailyQuotaStatus();
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline || quota.remaining <= 0) {
    return buildOfflineCompanionChatReply(scenario, userMessage, turnIndex);
  }

  try {
    const res = await fetchAiWithTimeout('/api/ai/companion-chat', {
      scenario,
      userMessage,
      history: params.history.slice(-6),
    });

    if (!res.ok) {
      return buildOfflineCompanionChatReply(scenario, userMessage, turnIndex);
    }

    const json = await res.json();
    const d = json?.data;
    if (
      !d ||
      typeof d.aiReplyEn !== 'string' ||
      typeof d.aiReplyZh !== 'string' ||
      !Array.isArray(d.suggestedReplies) ||
      d.suggestedReplies.length === 0
    ) {
      return buildOfflineCompanionChatReply(scenario, userMessage, turnIndex);
    }

    const normalized: AiCompanionChatResponse = {
      encouragementZh: String(d.encouragementZh || '講得很好！繼續保持這個節奏！').trim(),
      naturalFixEn: String(d.naturalFixEn || '').trim() || undefined,
      naturalFixZh: String(d.naturalFixZh || '').trim() || undefined,
      aiReplyEn: d.aiReplyEn.trim(),
      aiReplyZh: d.aiReplyZh.trim(),
      suggestedReplies: d.suggestedReplies
        .filter((opt: any) => opt?.en && opt?.zh)
        .slice(0, 3)
        .map((opt: any) => ({ en: String(opt.en).trim(), zh: String(opt.zh).trim() })),
      source: 'gemini',
    };

    if (normalized.suggestedReplies.length === 0) {
      return buildOfflineCompanionChatReply(scenario, userMessage, turnIndex);
    }

    consumeDailyQuota();
    setCachedAiResult(cacheKey, normalized);
    return normalized;
  } catch {
    return buildOfflineCompanionChatReply(scenario, userMessage, turnIndex);
  }
}

/**
 * 3. 「AI 白話無痛解釋」— 零文法術語 ＋ 生活比喻 ＋ 台灣常見誤譯雷區
 */
export function buildOfflinePlainExplain(
  sentence: string,
  zh?: string,
  coreWord?: string
): AiPlainExplainResult {
  const cleanEn = String(sentence || '').trim();
  const lower = cleanEn.toLowerCase();

  if (lower.includes('off site') || lower.includes('on site')) {
    return {
      sentence: cleanEn,
      friendExplainZh:
        '這組詞在工程現場天天用到，意思是「人有沒有在客戶廠區現場」，跟網路斷線完全無關喔！',
      lifeAnalogyZh:
        '就像點外送要確認你「人在家裡（on site）」還是「人已經出門不在現場（off site）」。',
      chunkFormula: 'on site（人在現場）↔ off site（人離開現場／外出支援）',
      taiwanPitfall: {
        wrongZh: '誤以為 off site 是「網頁離線 / offline」',
        rightZh: '真正意思是「人不在廠區現場 / 外出處理」',
        example: 'I am on site now.（我現在已經到現場了。）',
      },
      source: 'offline_fallback',
    };
  }

  if (lower.includes('check')) {
    return {
      sentence: cleanEn,
      friendExplainZh:
        '把 Check 放在句子最前面，就像中文直接說「看一下…／確認一下…」，不用拐彎抹角，老外最愛聽這種直接又清楚的說法。',
      lifeAnalogyZh:
        '就像騎重機出發前，朋友拍拍你說「看一下胎壓」，簡單俐落、一秒知道要做什麼。',
      chunkFormula: 'Check + [你想看的東西] = 確認一下某個東西',
      taiwanPitfall: {
        wrongZh: '常不小心說成 "See the sensor"（老外會以為只是眼睛瞄過去）',
        rightZh: '要「檢查確認狀態」一律用 Check 最道地！',
        example: 'Check it first.（先檢查一下。）',
      },
      source: 'offline_fallback',
    };
  }

  const focus = coreWord || cleanEn.split(/\s+/).slice(0, 2).join(' ');
  return {
    sentence: cleanEn,
    friendExplainZh: `這句「${cleanEn}」的意思就是「${zh || '直接把想法說出來'}」。別去背什麼文法規則，整句當成一個順口溜直接套用就對了！`,
    lifeAnalogyZh: `把它當作手機裡的「一鍵快捷鍵」——遇到這個場景時，直接按下「${focus}」開頭，對方馬上就懂你要表達什麼。`,
    chunkFormula: `${focus} + [換成你現場要講的名詞] = 一句變十句`,
    taiwanPitfall: {
      wrongZh: '台灣人常想把整句中文逐字翻成英文，反而卡在半路講不出來',
      rightZh: '老外更習慣先聽「動作＋關鍵字」的 3–6 字短句，越短越清楚！',
      example: cleanEn,
    },
    source: 'offline_fallback',
  };
}

export async function explainSentencePlainly(params: {
  sentence: string;
  zh?: string;
  coreWord?: string;
}): Promise<AiPlainExplainResult> {
  const sentence = String(params.sentence || '').trim();
  if (!sentence) {
    return buildOfflinePlainExplain('Check the sensor.', '檢查感測器。', 'check');
  }

  const cacheKey = `explain:${normalizeCacheToken(sentence)}`;
  const cached = getCachedAiResult<AiPlainExplainResult>(cacheKey);
  if (cached && cached.friendExplainZh && cached.taiwanPitfall) {
    return { ...cached, source: 'cache' };
  }

  const quota = getAiDailyQuotaStatus();
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline || quota.remaining <= 0) {
    return buildOfflinePlainExplain(sentence, params.zh, params.coreWord);
  }

  try {
    const res = await fetchAiWithTimeout('/api/ai/plain-explain', {
      sentence,
      zh: params.zh || '',
      coreWord: params.coreWord || '',
    });

    if (!res.ok) {
      return buildOfflinePlainExplain(sentence, params.zh, params.coreWord);
    }

    const json = await res.json();
    const d = json?.data;
    if (!d || !d.friendExplainZh || !d.taiwanPitfall) {
      return buildOfflinePlainExplain(sentence, params.zh, params.coreWord);
    }

    const result: AiPlainExplainResult = {
      sentence,
      friendExplainZh: String(d.friendExplainZh).trim(),
      lifeAnalogyZh: String(d.lifeAnalogyZh || '').trim(),
      chunkFormula: String(d.chunkFormula || '').trim(),
      taiwanPitfall: {
        wrongZh: String(d.taiwanPitfall.wrongZh || '').trim(),
        rightZh: String(d.taiwanPitfall.rightZh || '').trim(),
        example: String(d.taiwanPitfall.example || sentence).trim(),
      },
      source: 'gemini',
    };

    consumeDailyQuota();
    setCachedAiResult(cacheKey, result);
    return result;
  } catch {
    return buildOfflinePlainExplain(sentence, params.zh, params.coreWord);
  }
}

/**
 * 自動從本機弱點追蹤器收集最近最常卡關的 3 個核心字詞
 */
export function collectTopWeakWordsForStory(maxCount = 3): string[] {
  const stop = new Set([
    'the', 'a', 'an', 'is', 'are', 'am', 'it', 'to', 'of', 'in', 'on', 'at', 'my', 'your', 'this', 'that', 'we', 'you', 'i', 'and', 'for', 'please',
  ]);
  const picked: string[] = [];
  const seen = new Set<string>();

  const extractToken = (text: string) => {
    const tokens = String(text || '')
      .replace(/[^a-zA-Z\s'-]/g, ' ')
      .split(/\s+/)
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w.length >= 3 && !stop.has(w));
    for (const tok of tokens) {
      if (!seen.has(tok)) {
        seen.add(tok);
        picked.push(tok);
        if (picked.length >= maxCount) return;
      }
    }
  };

  try {
    const silentMap = loadSilentWeakPoints();
    const sortedSilent = Object.values(silentMap).sort(
      (a, b) => b.weight - a.weight || b.updatedAt - a.updatedAt
    );
    for (const entry of sortedSilent) {
      extractToken(entry.sampleEn);
      if (picked.length >= maxCount) break;
    }
  } catch {}

  if (picked.length < maxCount) {
    try {
      const weakMap = loadWeakSentenceMap();
      const sortedWeak = Object.values(weakMap).sort(
        (a, b) => (b.weakCount || 0) - (a.weakCount || 0)
      );
      for (const rec of sortedWeak) {
        const lesson = PRESET_LESSONS.find((l) => l.id === rec.lessonId);
        if (lesson?.english_sentence) {
          extractToken(lesson.english_sentence);
        }
        if (picked.length >= maxCount) break;
      }
    } catch {}
  }

  const defaults = ['check', 'wait', 'sensor'];
  for (const d of defaults) {
    if (picked.length >= maxCount) break;
    if (!seen.has(d)) {
      seen.add(d);
      picked.push(d);
    }
  }
  return picked.slice(0, maxCount);
}

/**
 * 4. 「AI 弱點故事自動編劇」— 抓出近期常忘的 3 個字詞編進 5 句爆笑短劇
 */
export async function generateWeakWordsMiniStory(
  customWords?: string[],
  forceRefresh = false
): Promise<AiGeneratedMiniStory> {
  const words = (customWords && customWords.length > 0
    ? customWords
    : collectTopWeakWordsForStory(3)
  ).slice(0, 3);
  const wordLabel = words.join(' / ');
  const cacheKey = `weak_story:${words.map(normalizeCacheToken).sort().join('_')}`;

  if (!forceRefresh) {
    const cached = getCachedAiResult<AiGeneratedMiniStory>(cacheKey);
    if (cached && Array.isArray(cached.lines) && cached.lines.length >= 3) {
      return { ...cached, source: 'cache' };
    }
  }

  const quota = getAiDailyQuotaStatus();
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline || quota.remaining <= 0) {
    return buildOfflineWeakWordsStory(words);
  }

  try {
    const res = await fetchAiWithTimeout('/api/ai/weak-words-story', {
      words,
    });

    if (!res.ok) {
      return buildOfflineWeakWordsStory(words);
    }

    const json = await res.json();
    const validated = validateAndNormalizeStory(json?.data, wordLabel, 'funny', 'gemini');
    if (!validated) {
      return buildOfflineWeakWordsStory(words);
    }

    consumeDailyQuota();
    setCachedAiResult(cacheKey, validated);
    return validated;
  } catch {
    return buildOfflineWeakWordsStory(words);
  }
}

function buildOfflineWeakWordsStory(words: string[]): AiGeneratedMiniStory {
  const w1 = words[0] || 'check';
  const w2 = words[1] || 'wait';
  const w3 = words[2] || 'sensor';
  return {
    id: `offline-weak-${words.map(normalizeCacheToken).join('-')}`,
    title: `弱點爆笑特訓：${w1} × ${w2}`,
    theme: 'funny',
    hookLine: `把最近最常卡住的「${words.join('、')}」一次串成 5 句超好笑短劇！`,
    coreWord: words.join(' / '),
    steps: ['遇見熟詞', '搞笑反轉', '一次記牢'],
    lines: [
      { speaker: 'A', en: `Wait! Did you see ${w3}?`, zh: `等等！你有看到 ${w3} 嗎？` },
      { speaker: 'B', en: `Relax. Let me ${w1} it.`, zh: `放輕鬆，讓我來處理 ${w1}。` },
      { speaker: 'A', en: `Please ${w2} one second!`, zh: `拜託先 ${w2} 一秒鐘！` },
      { speaker: 'B', en: `Haha! Look right here.`, zh: '哈哈！就在你眼前啦。' },
      { speaker: 'A', en: 'Got it! Easy now!', zh: '懂了！現在超簡單！' },
    ],
    funNote: `把常忘的詞放進 5 句搞笑故事裡，開車聽兩遍就能笑著記住！`,
    cliffhanger: '存進駕車故事館，明天上班路上再複習一次就永遠不會忘！',
    source: 'offline_fallback',
    createdAt: Date.now(),
  };
}

/**
 * 將 AI 產出的迷你故事永久存進駕車故事館（離線也能重複播放）
 */
export function saveAiMiniStoryToDriveLibrary(story: AiGeneratedMiniStory): DriveMiniStory {
  const dateStr = getTaiwanDateString();
  const mmdd = formatTaiwanMonthDay(dateStr);

  const themeMap: Record<AiStoryStyleId, DriveMiniStoryTheme> = {
    fishing: 'daily',
    moto_diy: 'moto',
    food: 'daily',
    funny: 'daily',
    fab: 'cleanroom',
  };
  const labelMap: Record<AiStoryStyleId, string> = {
    fishing: '海邊釣魚趣',
    moto_diy: '重機汽車 DIY',
    food: '夜市日常美食',
    funny: '搞笑日常',
    fab: '廠區實戰',
  };

  const scenes: DriveMiniStoryScene[] = story.lines.map((line, idx) => {
    const phonetic = getMandarinPhoneticFromSentence(line.en);
    const kk = getSentenceKKPhonetic(line.en);
    const zhuyin = convertPhoneticToZhuyin(phonetic);
    return {
      sceneIndex: idx + 1,
      keywordZh: story.steps[Math.min(2, Math.floor((idx / Math.max(1, story.lines.length)) * 3))],
      narrationZh: idx === 0 ? story.hookLine : `第 ${idx + 1} 句：${line.speaker === 'A' ? '對方開口說' : '換你輕鬆回應'}`,
      english: line.en,
      chinese: line.zh,
      phonetic,
      zhuyin,
      stressText: line.en,
      kk,
      speakerRole: line.speaker === 'A' ? 'partner' : 'protagonist',
    };
  });

  const driveStory: DriveMiniStory = {
    id: story.id,
    title: story.title,
    theme: themeMap[story.theme] || 'daily',
    themeLabel: labelMap[story.theme] || '趣味生活',
    durationLabel: '約 1.5 分鐘',
    summaryZh: story.hookLine,
    keywordsZh: [...story.steps],
    scenes,
    isDailyAi: true,
    dailyDate: dateStr,
    dailyTag: `AI 故事 (${mmdd})`,
    domain: story.theme === 'fab' ? 'fab' : story.theme === 'moto_diy' || story.theme === 'fishing' ? 'hobby' : 'life',
    createdAt: story.createdAt || Date.now(),
  };

  const existing = loadStoredAiMiniStories();
  const deduped = [driveStory, ...existing.filter((s) => s.id !== driveStory.id && s.title !== driveStory.title)];
  saveStoredAiMiniStories(deduped);
  return driveStory;
}
