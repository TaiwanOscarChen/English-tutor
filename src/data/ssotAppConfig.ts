/**
 * FSE Studio 單一資料中心設定與防呆常數 (SSOT — Single Source of Truth)
 *
 * 所有全站共用語速常數、提示音安全增益、通勤定時選項、單字中繼資料與幕數計算 helper
 * （getWordMeta / getSceneCount）、以及 Ctrl+K「現場急救 15 句」皆集中於此檔案。
 */

import { getWordKKPhonetic, lookupWordDefinition } from '../utils/wordDictionary';

export interface SpeechSpeedPresetItem {
  value: number;
  label: string;
  shortLabel: string;
  desc: string;
}

export const SPEECH_RATE_CONFIG = {
  ULTRA_SLOW: 0.65,
  COMFORT_DRIVE: 0.75,
  NATURAL: 0.9,
  TAP_WORD: 0.65,
  LINKING_SPLIT: 0.65,
  LINKING_NATURAL: 0.9,
  BEDTIME: 0.68,
  MIN: 0.6,
  MAX: 1.2,
  ZH_DELTA: 0.15,
  ZH_MAX: 0.95,
} as const;

export const SPEECH_PRESET_OPTIONS: readonly SpeechSpeedPresetItem[] = [
  {
    value: SPEECH_RATE_CONFIG.ULTRA_SLOW,
    label: '0.65x 超慢精聽',
    shortLabel: '0.65x',
    desc: '逐音節聽清尾音與連音',
  },
  {
    value: SPEECH_RATE_CONFIG.COMFORT_DRIVE,
    label: '0.75x 舒適駕車（預設）',
    shortLabel: '0.75x',
    desc: '開車聽最清楚不吃力',
  },
  {
    value: SPEECH_RATE_CONFIG.NATURAL,
    label: '0.90x 自然語速',
    shortLabel: '0.90x',
    desc: '接近母語日常流暢節奏',
  },
] as const;

/**
 * 全站 Web Audio 提示音安全規範：
 * - 固定 30ms (0.03s) 淡入淡出，消除爆音與喀擦聲
 * - 標準室內上限 MAX_GAIN = 0.22；車載宏亮抗噪上限 CAR_CABIN_MAX_GAIN = 0.42
 *   搭配 DynamicsCompressor 柔和限幅，在行車胎噪與空調噪音下依然清晰可辨、溫和不刺耳
 */
export const AUDIO_CUE_POLICY = {
  MAX_GAIN: 0.22,
  CAR_CABIN_MAX_GAIN: 0.42,
  FADE_MS: 30,
  FADE_SEC: 0.03,
  MIN_ENVELOPE_GAIN: 0.0001,
} as const;

export type CommuteTimerOptionId = 'off' | '15m' | '30m' | 'end_of_round';

export interface CommuteTimerPreset {
  id: CommuteTimerOptionId;
  minutes: number | null;
  stopAfterRound: boolean;
  label: string;
  shortLabel: string;
}

export const COMMUTE_TIMER_PRESETS: readonly CommuteTimerPreset[] = [
  { id: 'off', minutes: null, stopAfterRound: false, label: '關閉定時', shortLabel: '關' },
  { id: '15m', minutes: 15, stopAfterRound: false, label: '15 分後停播', shortLabel: '15分' },
  { id: '30m', minutes: 30, stopAfterRound: false, label: '30 分後停播', shortLabel: '30分' },
  {
    id: 'end_of_round',
    minutes: null,
    stopAfterRound: true,
    label: '播完本輪自動停',
    shortLabel: '本輪停',
  },
] as const;

/**
 * 單一來源：安全取得故事總幕數與格式化標籤，避免任何元件硬編碼「4 幕」
 */
export function getStorySceneCount(story: { scenes?: readonly unknown[] } | null | undefined): number {
  if (!story || !Array.isArray(story.scenes)) return 0;
  return story.scenes.length;
}

/** 單一來源別名：getSceneCount() 供所有故事與對話模組統一呼叫 */
export const getSceneCount = getStorySceneCount;

export interface WordMetaSSOT {
  word: string;
  kk: string;
  translation: string;
  taiwanPhonetic: string;
  memoryTrick: string;
}

/**
 * 單一來源：統一查詢單字釋義、KK 音標、諧音注音與記憶法，避免 UI 元件各自硬編碼
 */
export function getWordMeta(rawWord: string): WordMetaSSOT {
  const clean = String(rawWord || '')
    .trim()
    .replace(/^[^A-Za-z0-9'-]+|[^A-Za-z0-9'-]+$/g, '');
  if (!clean) {
    return { word: '', kk: '', translation: '', taiwanPhonetic: '', memoryTrick: '' };
  }
  const dict = lookupWordDefinition(clean);
  const kk = dict?.kkPhonetic || dict?.ipa || getWordKKPhonetic(clean) || '';
  return {
    word: dict?.word || clean,
    kk,
    translation: dict?.translation || '',
    taiwanPhonetic: dict?.taiwanPhonetic || '',
    memoryTrick: dict?.memoryTrick || '',
  };
}

export function formatStorySceneBadge(sceneIndexZeroBased: number, totalScenes: number): string {
  const safeTotal = Math.max(1, totalScenes);
  const safeCurrent = Math.min(safeTotal, Math.max(1, sceneIndexZeroBased + 1));
  return `第 ${safeCurrent}/${safeTotal} 幕`;
}

export function formatRateDisplay(rate: number): string {
  const safe = Number.isFinite(rate) ? rate : SPEECH_RATE_CONFIG.COMFORT_DRIVE;
  return `${safe.toFixed(2)}x`;
}

/**
 * Ctrl+K「現場急救 15 句」單一資料來源（廠區實戰 + 日常臨時溝通）
 * 支援一鍵代唸與全螢幕放大英文卡直接給外國人看
 */
export interface EmergencyFieldPhrase {
  id: string;
  category: 'fab' | 'daily';
  categoryLabel: string;
  zhTitle: string;
  en: string;
  kk: string;
  phonetic: string;
  keywords: string[];
}

export const EMERGENCY_FIELD_15_PHRASES: readonly EmergencyFieldPhrase[] = [
  {
    id: 'emg-01',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '請等我 5 分鐘，我正在查這台機台',
    en: 'Please wait five minutes. I am checking this tool now.',
    kk: '/pliz wet faɪv ˈmɪnɪts | aɪ æm ˈtʃɛkɪŋ ðɪs tul naʊ/',
    phonetic: '普利斯 威特 買夫 密尼茲，愛 艾姆 切金 迪斯 兔歐 鬧',
    keywords: ['等我5分鐘', '5分鐘', '稍等', '等一下', '查機台', 'wait', 'five minutes', 'check'],
  },
  {
    id: 'emg-02',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '這裡有異音，我先停機檢查一下',
    en: 'There is a strange noise here. Let me pause and check it first.',
    kk: '/ðɛr ɪz ə strendʒ nɔɪz hɪr | lɛt mi pɔz ænd tʃɛk ɪt fɝst/',
    phonetic: '雷爾 依斯 阿 史川居 諾伊斯 希爾，雷特 米 帕斯 安 切克 依特 佛斯特',
    keywords: ['異音', '怪聲', '噪音', '檢查', 'noise', 'strange', 'sound', 'check'],
  },
  {
    id: 'emg-03',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '我先拍照確認這個警報畫面',
    en: 'Let me take a photo of this alarm screen to confirm first.',
    kk: '/lɛt mi tek ə ˈfoʊtoʊ ʌv ðɪs əˈlɑrm skrin tu kənˈfɝm fɝst/',
    phonetic: '雷特 米 鐵克 阿 佛頭 歐夫 迪斯 阿朗 史克林 吐 肯佛姆 佛斯特',
    keywords: ['拍照確認', '拍照', '截圖', '警報畫面', 'photo', 'alarm', 'confirm'],
  },
  {
    id: 'emg-04',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '機台待機中，目前沒有進料',
    en: 'This tool is on standby right now. No wafers are running.',
    kk: '/ðɪs tul ɪz ɑn ˈstændbaɪ raɪt naʊ | noʊ ˈweɪfɚz ɑr ˈrʌnɪŋ/',
    phonetic: '迪斯 兔歐 依斯 昂 史丹拜 瑞特 鬧，諾 威佛斯 阿 軟寧',
    keywords: ['機台待機中', '待機', '沒進料', 'standby', 'idle', 'tool'],
  },
  {
    id: 'emg-05',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '安全連鎖已觸發，請先確認門片與氣壓',
    en: 'The safety interlock tripped. Please check the door and air pressure first.',
    kk: '/ðə ˈseɪfti ˈɪntɚlɑk trɪpt | pliz tʃɛk ðə dɔr ænd ɛr ˈprɛʃɚ fɝst/',
    phonetic: '德 賽夫踢 因特拉客 垂普特，普利斯 切克 德 多爾 安 艾爾 普瑞雪 佛斯特',
    keywords: ['安全連鎖', '門片', '氣壓', 'interlock', 'door', 'pressure'],
  },
  {
    id: 'emg-06',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '我們需要更換零件，大約需要 20 分鐘',
    en: 'We need to replace this part. It will take about twenty minutes.',
    kk: '/wi nid tu rɪˈples ðɪs pɑrt | ɪt wɪl tek əˈbaʊt ˈtwɛnti ˈmɪnɪts/',
    phonetic: '威 尼德 吐 瑞普雷斯 迪斯 帕特，依特 威爾 鐵克 阿抱特 團踢 密尼茲',
    keywords: ['更換零件', '換零件', '更換', '20分鐘', 'replace', 'part', 'minutes'],
  },
  {
    id: 'emg-07',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '請講慢一點，可以再說一次嗎？',
    en: 'Could you speak a bit slower and say that again?',
    kk: '/kʊd ju spik ə bɪt ˈsloʊɚ ænd seɪ ðæt əˈɡɛn/',
    phonetic: '庫德 優 史畢克 阿 畢特 史洛爾 安 塞 雷特 阿甘',
    keywords: ['慢一點', '再說一次', '聽不懂', 'slower', 'again', 'repeat'],
  },
  {
    id: 'emg-08',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '校正已完成，我們現在可以跑一片測試片',
    en: 'Calibration is done. We can run one test wafer now.',
    kk: '/ˌkæləˈbreʃən ɪz dʌn | wi kæn rʌn wʌn tɛst ˈweɪfɚ naʊ/',
    phonetic: '凱勒布雷迅 依斯 黨，威 肯 軟 萬 泰斯特 威佛 鬧',
    keywords: ['校正完成', '測試片', 'calibration', 'test', 'wafer'],
  },
  {
    id: 'emg-09',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '可以寫下錯誤代碼或料號給我看嗎？',
    en: 'Could you write down the error code or part number for me?',
    kk: '/kʊd ju raɪt daʊn ði ˈɛrɚ koʊd ɔr pɑrt ˈnʌmbɚ fɔr mi/',
    phonetic: '庫德 優 瑞特 檔 迪 艾若 扣德 歐 帕特 難柏 佛 米',
    keywords: ['寫下來', '錯誤代碼', '料號', 'error code', 'part number', 'write'],
  },
  {
    id: 'emg-10',
    category: 'fab',
    categoryLabel: '廠區急救',
    zhTitle: '目前數據都正常，已交接給下一班',
    en: 'All readings look normal now. I have handed it over to the next shift.',
    kk: '/ɔl ˈridɪŋz lʊk ˈnɔrməl naʊ | aɪ hæv ˈhændɪd ɪt ˈoʊvɚ tu ðə nɛkst ʃɪft/',
    phonetic: '歐 瑞丁斯 路克 諾某 鬧，愛 哈夫 漢迪德 依特 歐佛 吐 德 奈克斯特 希夫特',
    keywords: ['正常', '交接', '下一班', 'normal', 'handover', 'shift'],
  },
  {
    id: 'emg-11',
    category: 'daily',
    categoryLabel: '日常急救',
    zhTitle: '不好意思，我英文不太流利，請幫我看這個畫面',
    en: 'Excuse me, my English is limited. Please take a look at this screen.',
    kk: '/ɪkˈskjuz mi | maɪ ˈɪŋɡlɪʃ ɪz ˈlɪmɪtɪd | pliz tek ə lʊk æt ðɪs skrin/',
    phonetic: '依克斯Q斯 米，麥 音格利許 依斯 利密提德，普利斯 鐵克 阿 路克 愛特 迪斯 史克林',
    keywords: ['不好意思', '英文不好', '看畫面', 'excuse me', 'screen', 'help'],
  },
  {
    id: 'emg-12',
    category: 'daily',
    categoryLabel: '日常急救',
    zhTitle: '不好意思，請問洗手間／出口在哪裡？',
    en: 'Excuse me, where is the restroom and the nearest exit?',
    kk: '/ɪkˈskjuz mi | wɛr ɪz ðə ˈrɛstrum ænd ðə ˈnɪrɪst ˈɛɡzɪt/',
    phonetic: '依克斯Q斯 米，威爾 依斯 德 瑞斯特倫 安 德 尼爾瑞斯特 艾克西特',
    keywords: ['廁所', '洗手間', '出口', 'restroom', 'exit', 'where'],
  },
  {
    id: 'emg-13',
    category: 'daily',
    categoryLabel: '日常急救',
    zhTitle: '我要外帶，不要辣，謝謝',
    en: 'I would like this to go, not spicy please. Thank you.',
    kk: '/aɪ wʊd laɪk ðɪs tu ɡoʊ | nɑt ˈspaɪsi pliz | θæŋk ju/',
    phonetic: '愛 伍德 萊克 迪斯 吐 勾，納特 史派西 普利斯，仙克 優',
    keywords: ['外帶', '不要辣', '點餐', 'to go', 'spicy', 'food'],
  },
  {
    id: 'emg-14',
    category: 'daily',
    categoryLabel: '日常急救',
    zhTitle: '請問可以刷卡嗎？麻煩給我收據',
    en: 'Can I pay by credit card? May I have a receipt, please?',
    kk: '/kæn aɪ peɪ baɪ ˈkrɛdɪt kɑrd | meɪ aɪ hæv ə rɪˈsit pliz/',
    phonetic: '肯 愛 佩 拜 克瑞迪特 卡德，美 愛 哈夫 阿 瑞西特 普利斯',
    keywords: ['刷卡', '結帳', '收據', 'credit card', 'receipt', 'pay'],
  },
  {
    id: 'emg-15',
    category: 'daily',
    categoryLabel: '日常急救',
    zhTitle: '我迷路了，請問怎麼去這個地址？',
    en: 'I am lost. Could you show me how to get to this address?',
    kk: '/aɪ æm lɔst | kʊd ju ʃoʊ mi haʊ tu ɡɛt tu ðɪs ˈædrɛs/',
    phonetic: '愛 艾姆 洛斯特，庫德 優 秀 米 豪 吐 給特 吐 迪斯 愛德瑞斯',
    keywords: ['迷路', '地址', '怎麼去', 'lost', 'address', 'directions'],
  },
] as const;
