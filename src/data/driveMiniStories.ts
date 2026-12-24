import {
  DriveMiniStory,
  DriveMiniStoryProtagonist,
  DriveMiniStoryScene,
  DriveMiniStorySpeakerRole,
  DriveMiniStoryTheme,
  StoryBatchTopicId,
} from '../types';
import { getTaiwanDateString, formatTaiwanMonthDay } from '../utils/dailyEngine';
import { getSentenceKKPhonetic, getWordKKPhonetic } from '../utils/wordDictionary';
import { getMandarinPhoneticFromSentence } from '../utils/lessonSentenceHelper';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { INTEREST_STORY_DIALOGUES } from './interestDialoguesAndToeic';
import { AOI_SMT_FIELD_DIALOGUES, inferContentDomain } from './fieldUpgradesData';

export const AI_MINI_STORIES_STORAGE_KEY = 'fse_ai_mini_stories_v1';
export const LAST_DAILY_STORY_DATE_KEY = 'fse_last_daily_story_date';
export const MINI_STORIES_UPDATED_EVENT = 'fse-mini-stories-updated';
export const MAX_AI_MINI_STORIES = 60;
export const STORY_AI_TIMEOUT_MS = 20_000;
export const STORY_BATCH_AI_TIMEOUT_MS = 32_000;

export interface StoryBatchTopicMeta {
  id: StoryBatchTopicId;
  label: string;
  emoji: string;
  theme: DriveMiniStoryTheme;
  promptHint: string;
}

export const STORY_BATCH_TOPICS: StoryBatchTopicMeta[] = [
  {
    id: 'cleanroom_fun',
    label: '無塵室爆笑日常',
    emoji: '🧼',
    theme: 'cleanroom',
    promptHint: '無塵室裡輕鬆幽默的小插曲、穿無塵衣趣事、同事互助與可愛誤會',
  },
  {
    id: 'machine_rescue',
    label: '機台緊急救援',
    emoji: '🚨',
    theme: 'cleanroom',
    promptHint: '機台突發警報、斷電重開、真空/光學/感測器緊急排除與搶救良率',
  },
  {
    id: 'foreign_boss',
    label: '外籍主管應對',
    emoji: '🤝',
    theme: 'workplace',
    promptHint: '向美商/外籍主管簡報進度、回應急單交期、確認規格與自信溝通',
  },
  {
    id: 'moto_ride',
    label: '重機兜風',
    emoji: '🏍️',
    theme: 'moto',
    promptHint: '重機長途騎乘、海線/山路跑山、休息站喝咖啡、加油整裝與車友互動',
  },
  {
    id: 'abroad_travel',
    label: '出國旅遊',
    emoji: '✈️',
    theme: 'daily',
    promptHint: '出國自由行、飯店 Check-in、機場退稅、問路搭車與輕鬆觀光',
  },
  {
    id: 'food_life',
    label: '生活美食',
    emoji: '🍜',
    theme: 'daily',
    promptHint: '台灣夜市小吃、超商宵夜、咖啡廳點餐、下班聚餐與日常小確幸',
  },
];

export const MINI_STORY_THEME_META: Record<
  DriveMiniStoryTheme,
  { id: DriveMiniStoryTheme; label: string; shortLabel: string; desc: string }
> = {
  cleanroom: {
    id: 'cleanroom',
    label: '無塵室實戰',
    shortLabel: '無塵室',
    desc: '真空救援、急單交接、感測器排錯與預防保養',
  },
  workplace: {
    id: 'workplace',
    label: '原廠溝通',
    shortLabel: '原廠溝通',
    desc: '外籍原廠來訪、申請備品、參數請教與遠端簡報',
  },
  daily: {
    id: 'daily',
    label: '生活通勤',
    shortLabel: '生活通勤',
    desc: '熱咖啡、午休點餐、塞車通勤、散步與旅遊通關',
  },
  moto: {
    id: 'moto',
    label: '重機週末',
    shortLabel: '重機週末',
    desc: '車庫保養、雨後洗車、山路跑山、DIY 換裝與睡前收心',
  },
};

const FUNCTION_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'for', 'my', 'your', 'our',
  'is', 'am', 'are', 'it', 'me', 'us', 'this', 'that', 'and', 'or', 'some',
  'more', 'very', 'so', 'up', 'with', 'from',
]);

const CUSTOM_STRESS_MAP: Record<string, string> = {
  vacuum: 'VAC-uum',
  pressure: 'PRES-sure',
  sensor: 'SEN-sor',
  cooling: 'COOL-ing',
  water: 'WA-ter',
  filter: 'FIL-ter',
  chamber: 'CHAM-ber',
  dirty: 'DIR-ty',
  gently: 'GENT-ly',
  again: 'a-GAIN',
  normal: 'NOR-mal',
  safely: 'SAFE-ly',
  slowly: 'SLOW-ly',
  broken: 'BRO-ken',
  setting: 'SET-ting',
  coffee: 'COF-fee',
  sugar: 'SU-gar',
  menus: 'MEN-us',
  traffic: 'TRAF-fic',
  heavy: 'HEAV-y',
  today: 'to-DAY',
  english: 'ENG-lish',
  story: 'STO-ry',
  tired: 'TI-red',
  better: 'BET-ter',
  passport: 'PASS-port',
  traveling: 'TRAV-el-ing',
  engine: 'EN-gine',
  ready: 'READ-y',
  morning: 'MORN-ing',
  photo: 'PHO-to',
  remove: 're-MOVE',
  install: 'in-STALL',
  dinner: 'DIN-ner',
  review: 're-VIEW',
  alarm: 'a-LARM',
  tighten: 'TIGH-ten',
  submit: 'sub-MIT',
  reset: 're-SET',
  body: 'BOD-y',
  power: 'POW-er',
  system: 'SYS-tem',
  reboot: 're-BOOT',
  gloves: 'GLOVES',
  follow: 'FOL-low',
  safety: 'SAFE-ty',
  order: 'OR-der',
  finish: 'FIN-ish',
  tonight: 'to-NIGHT',
  record: 'REC-ord',
  happy: 'HAP-py',
  windy: 'WIND-y',
  careful: 'CARE-ful',
  noodles: 'NOO-dles',
  hungry: 'HUN-gry',
  market: 'MAR-ket',
  yummy: 'YUM-my',
  family: 'FAM-i-ly',
  profit: 'PROF-it',
  dividend: 'DIV-i-dend',
  booking: 'BOOK-ing',
  breakfast: 'BREAK-fast',
  highway: 'HIGH-way',
  helmet: 'HEL-met',
};

/**
 * 自動為 4–7 字英文短句產生清晰的重音標記（例：CHECK the VAC-uum GAUGE）
 */
export function buildSentenceStressText(sentence: string): string {
  const cleaned = String(sentence ?? '').trim();
  if (!cleaned) return '';
  const tokens = cleaned.split(/\s+/);
  return tokens
    .map((raw) => {
      const m = raw.match(/^([^a-zA-Z']*)([a-zA-Z']+)([^a-zA-Z']*)$/);
      if (!m) return raw;
      const [, pre, word, post] = m;
      const lower = word.toLowerCase();
      if (CUSTOM_STRESS_MAP[lower]) {
        return `${pre}${CUSTOM_STRESS_MAP[lower]}${post}`;
      }
      if (FUNCTION_WORDS.has(lower)) {
        return `${pre}${lower}${post}`;
      }
      // Check KK phonetic for primary stress if multi-syllable
      const kk = getWordKKPhonetic(lower);
      if (kk && kk.includes('ˈ') && lower.length >= 6) {
        return `${pre}${word.toUpperCase()}${post}`;
      }
      return `${pre}${word.toUpperCase()}${post}`;
    })
    .join(' ');
}

interface RawSceneSeed {
  keywordZh: string;
  narrationZh: string;
  english: string;
  chinese: string;
  phonetic?: string;
  kk?: string;
  speakerRole?: DriveMiniStorySpeakerRole;
}

interface RawStorySeed {
  id: string;
  title: string;
  theme: DriveMiniStoryTheme;
  summaryZh: string;
  scenes: [RawSceneSeed, RawSceneSeed, RawSceneSeed, RawSceneSeed];
}

function hydrateStoryScene(seed: RawSceneSeed, idx: number): DriveMiniStoryScene {
  const english = String(seed.english ?? '').trim();
  const phonetic =
    String(seed.phonetic ?? '').trim() || getMandarinPhoneticFromSentence(english);
  const kk = String(seed.kk ?? '').trim() || getSentenceKKPhonetic(english);
  const zhuyin = convertPhoneticToZhuyin(phonetic);
  const stressText = buildSentenceStressText(english);
  return {
    sceneIndex: idx + 1,
    keywordZh: seed.keywordZh,
    narrationZh: seed.narrationZh,
    english,
    chinese: seed.chinese,
    phonetic,
    zhuyin,
    stressText,
    kk,
    speakerRole: seed.speakerRole || (idx % 2 === 1 ? 'partner' : 'protagonist'),
  };
}

function hydrateMiniStory(seed: RawStorySeed): DriveMiniStory {
  const meta = MINI_STORY_THEME_META[seed.theme] || MINI_STORY_THEME_META.cleanroom;
  const scenes = seed.scenes.map((sc, idx) => hydrateStoryScene(sc, idx));
  return {
    id: seed.id,
    title: seed.title,
    theme: seed.theme,
    themeLabel: meta.label,
    durationLabel: '約 2.5 分鐘',
    summaryZh: seed.summaryZh,
    keywordsZh: scenes.map((s) => s.keywordZh || ''),
    scenes,
  };
}

const RAW_30_MINI_STORIES: RawStorySeed[] = [
  // =========================================================================
  // 【系列 A：無塵室與機台除錯】(1–5, 21–22)
  // =========================================================================
  {
    id: 'mini-story-01',
    title: '凌晨兩點的真空救援',
    theme: 'cleanroom',
    summaryZh: '大夜班真空紅燈亮起，從看錶、聽漏、鎖緊閥門到腔體就緒一氣呵成。',
    scenes: [
      {
        keywordZh: '真空計',
        narrationZh: '凌晨兩點，無塵室突然紅燈亮起伴隨蜂鳴聲，你立刻快步走向機台面板先看儀表數值。',
        english: 'Check the vacuum gauge.',
        chinese: '檢查真空計。',
      },
      {
        keywordZh: '洩漏',
        narrationZh: '你俯身沿著真空管路仔細傾聽，在彎頭接縫處聽見微弱的嘶嘶進氣聲，立刻回報搭檔。',
        english: 'We have a leak.',
        chinese: '我們有洩漏。',
      },
      {
        keywordZh: '閥門',
        narrationZh: '你立刻拿起板手對準微微鬆動的法蘭接頭，穩穩施力鎖緊確保完全氣密。',
        english: 'Tighten the loose valve.',
        chinese: '鎖緊鬆掉的閥門。',
      },
      {
        keywordZh: '就緒',
        narrationZh: '五分鐘後抽氣曲線平穩拉直，真空數值穩穩達標，你鬆了一口氣向產線回報。',
        english: 'The chamber is ready.',
        chinese: '腔體已經就緒。',
      },
    ],
  },
  {
    id: 'mini-story-02',
    title: '早班交接 60 秒救回急單',
    theme: 'cleanroom',
    summaryZh: '早班接手急單發現對位偏移，即時暫停、調光源、回穩產線並提交交接日誌。',
    scenes: [
      {
        keywordZh: '暫停',
        narrationZh: '早班剛交接，夜班提醒這批急單的對位有點偏了，為了保住良率你立刻喊停。',
        english: 'Please hold this lot.',
        chinese: '請先暫停這批貨。',
      },
      {
        keywordZh: '光源',
        narrationZh: '你打開光學檢測畫面發現影像太暗，果斷決定先把同軸亮度微調回最佳區間。',
        english: 'Tune the light first.',
        chinese: '先調整光源。',
      },
      {
        keywordZh: '產線',
        narrationZh: '調好亮度後馬上試跑一片確認，對位分數瞬間衝回滿分，良率完全回穩。',
        english: 'The line is fine.',
        chinese: '產線沒問題了。',
      },
      {
        keywordZh: '日誌',
        narrationZh: '急單順利放行後，你回到電腦前把這次調整步驟寫進紀錄，漂亮完成交接。',
        english: 'Submit the shift log.',
        chinese: '提交班別交接日誌。',
      },
    ],
  },
  {
    id: 'mini-story-03',
    title: '感測器誤報快速排除',
    theme: 'cleanroom',
    summaryZh: '機台連環卡料誤報，檢查跳晶感測器、發現灰塵、溫柔清潔並重測過關。',
    scenes: [
      {
        keywordZh: '感測器',
        narrationZh: '產線機台一直跳出卡料報錯，但軌道明明沒有晶圓，你決定先從光學感應端查起。',
        english: 'Check the jump sensor.',
        chinese: '檢查跳晶感測器。',
      },
      {
        keywordZh: '灰塵',
        narrationZh: '你拿起手電筒斜角一照，果然發現感測器小小的鏡頭表面沾了一層細微粉塵。',
        english: 'The lens is dirty.',
        chinese: '鏡頭髒了。',
      },
      {
        keywordZh: '清潔',
        narrationZh: '你抽出一張無塵擦拭紙沾少許純水，提醒自己動作放輕，小心把鏡頭擦亮。',
        english: 'Clean the lens gently.',
        chinese: '輕輕清潔鏡頭。',
      },
      {
        keywordZh: '測試',
        narrationZh: '擦拭完畢按下復歸鍵，你請搭檔跑一次乾跑測試，確認訊號燈穩定一次過關。',
        english: 'Test the sensor again.',
        chinese: '再測試一次感測器。',
      },
    ],
  },
  {
    id: 'mini-story-04',
    title: '機台過熱緊急降溫',
    theme: 'cleanroom',
    summaryZh: '巡檢發現幫浦發燙，立刻查冷卻水、重設水閥，看著溫度緩緩回到綠燈安全區。',
    scenes: [
      {
        keywordZh: '幫浦',
        narrationZh: '下午例行巡檢走到機台後方，一陣熱氣迎面逼來，你一摸管路旁邊立刻發現異常。',
        english: 'The pump is hot.',
        chinese: '幫浦過熱了。',
      },
      {
        keywordZh: '過熱',
        narrationZh: '幫浦溫度警報快要觸發了，你第一反應就是蹲下身先確認機台背後的冷卻水流量。',
        english: 'Check the cooling water.',
        chinese: '檢查冷卻水。',
      },
      {
        keywordZh: '冷卻水',
        narrationZh: '流量計浮標掉在低點，原來是進水閥稍微卡住，你立刻操作控制開關重新復位。',
        english: 'Reset the water valve.',
        chinese: '重設水閥。',
      },
      {
        keywordZh: '正常',
        narrationZh: '水流嘩啦一下恢復順暢，幾分鐘後監控溫度緩緩降回綠燈安全區，你放心點頭。',
        english: 'The temp is normal.',
        chinese: '溫度恢復正常了。',
      },
    ],
  },
  {
    id: 'mini-story-05',
    title: '預防保養 PM 換濾網',
    theme: 'cleanroom',
    summaryZh: '週三例行預防保養，安全停機、換掉黑濾網、吹掃腔體再順利復機生產。',
    scenes: [
      {
        keywordZh: '停機',
        narrationZh: '週三上午排定預防保養，確認最後一片晶圓送出後，你先依照標準程序安全停機。',
        english: 'Stop the tool safely.',
        chinese: '安全停止機台。',
      },
      {
        keywordZh: '濾網',
        narrationZh: '拆開側邊檢修蓋板，一眼看到舊濾網已經吸附粉塵變黑，立刻準備換上全新濾芯。',
        english: 'Swap the dirty filter.',
        chinese: '更換髒掉的濾網。',
      },
      {
        keywordZh: '更換',
        narrationZh: '新濾網安裝定位並鎖回外蓋後，為了確保腔體微塵歸零，你啟動氮氣吹掃程序。',
        english: 'Purge the chamber now.',
        chinese: '現在吹掃腔體。',
      },
      {
        keywordZh: '復機',
        narrationZh: '所有保養項目確認無誤、簽核放行完成，你按下綠色按鈕讓機台重新投入生產。',
        english: 'Start the tool again.',
        chinese: '重新啟動機台。',
      },
    ],
  },

  // =========================================================================
  // 【系列 B：外籍原廠與團隊溝通】(6–10)
  // =========================================================================
  {
    id: 'mini-story-06',
    title: '外籍原廠工程師來訪',
    theme: 'workplace',
    summaryZh: '面對講話超快的美商原廠不緊張，請他放慢、看紀錄檔、先確認再真誠致謝。',
    scenes: [
      {
        keywordZh: '慢一點',
        narrationZh: '美商原廠工程師飛來協助檢修，開口語速飛快，你保持從容微笑禮貌請他放慢。',
        english: 'Please speak more slowly.',
        chinese: '請說慢一點。',
      },
      {
        keywordZh: '紀錄檔',
        narrationZh: '對方放慢語速後，你順手打開筆電，指著昨天半夜跳出的錯誤碼畫面給他看。',
        english: 'Look at this log.',
        chinese: '看這份紀錄檔。',
      },
      {
        keywordZh: '先確認',
        narrationZh: '原廠建議調整一項控制參數，但你想先跟主管確認變更規格，沉穩地回答對方。',
        english: 'Let me check first.',
        chinese: '讓我先確認一下。',
      },
      {
        keywordZh: '謝謝',
        narrationZh: '確認完畢照著步驟調整，困擾三天的警報終於徹底解除，你握手向他真誠致謝。',
        english: 'Thanks for your help.',
        chinese: '謝謝你的幫忙。',
      },
    ],
  },
  {
    id: 'mini-story-07',
    title: '申請備品與料件支援',
    theme: 'workplace',
    summaryZh: '發現馬達零件燒毀，冷靜向原廠申請備品、查倉庫現貨並請廠商加急寄送。',
    scenes: [
      {
        keywordZh: '故障',
        narrationZh: '拆開傳動模組檢查異音，一眼就看見馬達軸承已經磨損燒黑，你向團隊說明現況。',
        english: 'This part is broken.',
        chinese: '這個零件壞了。',
      },
      {
        keywordZh: '備品',
        narrationZh: '這顆零件無法現場修復，你立刻打開信箱發訊息給原廠窗口，直接提出備品需求。',
        english: 'We need a spare.',
        chinese: '我們需要一顆備品。',
      },
      {
        keywordZh: '庫存',
        narrationZh: '為了搶時間，你先打內線給廠內物料倉庫，請同仁幫忙查一下架上有沒有現貨。',
        english: 'Check the stock now.',
        chinese: '現在檢查庫存。',
      },
      {
        keywordZh: '盡快',
        narrationZh: '確認廠內剛好缺料，原廠回覆新加坡有貨，你立刻拜託對方走急件最快寄出救產線。',
        english: 'Send it very soon.',
        chinese: '請盡快寄出。',
      },
    ],
  },
  {
    id: 'mini-story-08',
    title: '請教軟體設定與參數',
    theme: 'workplace',
    summaryZh: '新版軟體介面找不到對位設定，大方請原廠示範一次、記下重點並存檔生效。',
    scenes: [
      {
        keywordZh: '參數',
        narrationZh: '機台升級新版控制介面後，選單位置整個換了，你找半天找不到對位選項便開口問。',
        english: 'Where is this setting?',
        chinese: '這個設定在哪裡？',
      },
      {
        keywordZh: '教學',
        narrationZh: '原廠工程師口頭解釋了兩層選單，你拿好筆記本，直接請他在螢幕上示範操作一遍。',
        english: 'Show me one time.',
        chinese: '示範一次給我看。',
      },
      {
        keywordZh: '明白',
        narrationZh: '看著滑鼠點進去三秒就找到了，你恍然大悟笑著點頭，把操作邏輯記進筆記裡。',
        english: 'Got it, very clear.',
        chinese: '懂了，非常清楚。',
      },
      {
        keywordZh: '存檔',
        narrationZh: '把新的對位參數輸入完畢，你最後不忘提醒自己確認按下儲存讓設定正式生效。',
        english: 'Save the new file.',
        chinese: '儲存新檔案。',
      },
    ],
  },
  {
    id: 'mini-story-09',
    title: '遠端視訊會議簡報',
    theme: 'workplace',
    summaryZh: 'Teams 跨國視訊不怯場，先測聲音、分享螢幕、簡報修好異常並準時道別。',
    scenes: [
      {
        keywordZh: '聲音',
        narrationZh: '下午三點連上跨國 Teams 會議，戴好耳麥的第一秒，你自然開口確認對方收音。',
        english: 'Can you hear me?',
        chinese: '你聽得到我嗎？',
      },
      {
        keywordZh: '畫面',
        narrationZh: '大家回報聲音很清楚，你按下分享畫面，把剛整理好的良率趨勢簡報秀出來。',
        english: 'Look at my screen.',
        chinese: '看我的螢幕。',
      },
      {
        keywordZh: '進度',
        narrationZh: '指著圖表一路回升的綠線，你用最精簡有力的一句話，向主管回報修復成果。',
        english: 'We fixed the bug.',
        chinese: '我們修好異常了。',
      },
      {
        keywordZh: '結束',
        narrationZh: '所有問題討論完畢，會議準時在半小時內收尾，你微笑向視訊鏡頭揮手道別。',
        english: 'See you next week.',
        chinese: '下週見。',
      },
    ],
  },
  {
    id: 'mini-story-10',
    title: '跨部門借工具與協作',
    theme: 'workplace',
    summaryZh: '搬動精密模組需要支援，請同仁搭把手、遞工具、慢移對位，帥氣擊掌收工。',
    scenes: [
      {
        keywordZh: '幫忙',
        narrationZh: '拆裝光學底座時需要一邊扶住一邊對螺絲，你兩隻手不夠用，轉頭請隔壁同仁幫忙。',
        english: 'Give me a hand.',
        chinese: '幫我搭把手。',
      },
      {
        keywordZh: '工具',
        narrationZh: '你穩穩托住模組騰不出手，眼神看向工具車上的六角板手，請夥伴順手遞過來。',
        english: 'Pass me that tool.',
        chinese: '把那支工具遞給我。',
      },
      {
        keywordZh: '小心',
        narrationZh: '精密鏡頭模組非常嬌貴不能碰撞，兩人合力放進滑軌時，你輕聲提醒大家放慢動作。',
        english: 'Move it very slowly.',
        chinese: '非常緩慢地移動它。',
      },
      {
        keywordZh: '搞定',
        narrationZh: '喀噠一聲精準卡入定位，所有螺絲鎖緊歸位，你笑著跟搭檔擊掌開心收工。',
        english: 'Good job, all done.',
        chinese: '幹得好，全部搞定。',
      },
    ],
  },

  // =========================================================================
  // 【系列 C：日常生活與通勤點餐】(11–15)
  // =========================================================================
  {
    id: 'mini-story-11',
    title: '下班路上的熱咖啡小確幸',
    theme: 'daily',
    summaryZh: '下班走進超商點一杯無糖熱咖啡提神，帥氣結帳並順口祝店員美好的一天。',
    scenes: [
      {
        keywordZh: '熱咖啡',
        narrationZh: '剛結束忙碌的一班，下班走進亮著暖黃燈光的超商，你想來杯香濃熱咖啡提神。',
        english: 'One hot coffee, please.',
        chinese: '請給我一杯熱咖啡。',
      },
      {
        keywordZh: '無糖',
        narrationZh: '店員親切地問你需不需要加糖或奶精，你習慣喝原味咖啡香，立刻笑著回應。',
        english: 'No sugar for me.',
        chinese: '我不要加糖。',
      },
      {
        keywordZh: '不用找',
        narrationZh: '掏出零錢放進收銀盤，接過剛沖好熱騰騰的紙杯，你帥氣地對店員揮揮手說。',
        english: 'Keep the change, thanks.',
        chinese: '不用找了，謝謝。',
      },
      {
        keywordZh: '祝順心',
        narrationZh: '手裡捧著暖暖的咖啡推開門準備回家，臨走前順口送給店員一句溫暖的祝福。',
        english: 'Have a nice day.',
        chinese: '祝你有美好的一天。',
      },
    ],
  },
  {
    id: 'mini-story-12',
    title: '午休餐廳快速點餐',
    theme: 'daily',
    summaryZh: '午休走進小店吃飯，看菜單、指套餐、選內用，吃一口驚豔稱讚老闆超好吃。',
    scenes: [
      {
        keywordZh: '菜單',
        narrationZh: '中午十二點肚子餓壞了，你走進公司附近新開的簡餐小店，找好位子先禮貌要菜單。',
        english: 'May I see menus?',
        chinese: '我可以看菜單嗎？',
      },
      {
        keywordZh: '套餐',
        narrationZh: '翻開菜單一眼就看中招牌烤雞腿照片，附湯又附飲料，你指著圖片乾脆點下去。',
        english: 'I want this set.',
        chinese: '我要這個套餐。',
      },
      {
        keywordZh: '內用',
        narrationZh: '店員低頭快速記下餐點，抬頭確認今天是要在店裡享用還是打包帶回辦公室。',
        english: 'For here, thank you.',
        chinese: '內用，謝謝你。',
      },
      {
        keywordZh: '好吃',
        narrationZh: '熱呼呼的餐點上桌，你咬下外酥內嫩的第一口眼睛一亮，忍不住由衷稱讚老闆。',
        english: 'This tastes so good.',
        chinese: '這吃起來真好吃。',
      },
    ],
  },
  {
    id: 'mini-story-13',
    title: '高架橋塞車通勤日常',
    theme: 'daily',
    summaryZh: '傍晚高架橋塞車一片紅尾燈，放慢心態開藍牙聽英文故事，平安停進車庫報平安。',
    scenes: [
      {
        keywordZh: '塞車',
        narrationZh: '傍晚下班剛開上快速道路，眼前一整排亮紅色的煞車尾燈綿延不絕，車速慢了下來。',
        english: 'Traffic is heavy today.',
        chinese: '今天車流很塞。',
      },
      {
        keywordZh: '慢開',
        narrationZh: '與其急躁按喇叭不如放輕鬆，你深呼吸拉開安全車距，在心裡溫柔提醒自己。',
        english: 'Drive safe and slow.',
        chinese: '安全慢慢開。',
      },
      {
        keywordZh: '音樂',
        narrationZh: '既然塞車還要十幾分鐘，正好把塞車變成專屬進修教室，你按下藍牙播放鍵。',
        english: 'Play my English story.',
        chinese: '播放我的英文故事。',
      },
      {
        keywordZh: '到家',
        narrationZh: '聽完兩篇故事不知不覺就開下交流道，順利停進車庫熄火，馬上傳訊息給家人報平安。',
        english: 'I am home now.',
        chinese: '我現在到家了。',
      },
    ],
  },
  {
    id: 'mini-story-14',
    title: '下班散步舒壓時光',
    theme: 'daily',
    summaryZh: '忙完一整天伸懶腰，放下手機喘口氣、喝杯溫開水，吹著傍晚微風心情全放鬆。',
    scenes: [
      {
        keywordZh: '累了',
        narrationZh: '忙完一整天站了八個小時，走出廠區那一刻你大大伸了個懶腰，老實承認自己累了。',
        english: 'I am tired today.',
        chinese: '我今天累了。',
      },
      {
        keywordZh: '休息',
        narrationZh: '工作群組的訊息先放一邊，你決定把手機收進口袋，找張公園長椅好好喘口氣。',
        english: 'Let us take breaks.',
        chinese: '讓我們休息一下。',
      },
      {
        keywordZh: '喝水',
        narrationZh: '在無塵室忙起來常常忘記喝水，你打開保溫瓶倒了一杯溫熱開水慢慢補充水分。',
        english: 'Drink some warm water.',
        chinese: '喝點溫開水。',
      },
      {
        keywordZh: '輕鬆',
        narrationZh: '傍晚涼爽的微風拂過臉龐，肩膀緊繃感慢慢散開，你露出笑容覺得整個人復活了。',
        english: 'I feel much better.',
        chinese: '我覺得好多了。',
      },
    ],
  },
  {
    id: 'mini-story-15',
    title: '出國旅遊機場過海關',
    theme: 'daily',
    summaryZh: '久違的出國旅行，從容走過海關遞護照、說明旅遊五天，蓋章放行開心道謝。',
    scenes: [
      {
        keywordZh: '護照',
        narrationZh: '終於等到特休出國放鬆，飛機落地排隊輪到你走到海關櫃檯前，微笑雙手遞上證件。',
        english: 'Here is my passport.',
        chinese: '這是我的護照。',
      },
      {
        keywordZh: '旅遊',
        narrationZh: '海關人員翻開護照看了一眼，抬頭禮貌詢問你這次來訪的目的，你輕鬆自然回答。',
        english: 'I am here traveling.',
        chinese: '我來這裡旅遊。',
      },
      {
        keywordZh: '五天',
        narrationZh: '海關點點頭接著問你預計在這裡停留幾天，你立刻把五天行程爽快報給對方。',
        english: 'Just for five days.',
        chinese: '只待五天。',
      },
      {
        keywordZh: '謝謝',
        narrationZh: '砰的一聲清脆蓋上入境章把護照遞回來，你接過護照開心道謝，假期正式起飛。',
        english: 'Thank you very much.',
        chinese: '非常謝謝你。',
      },
    ],
  },

  // =========================================================================
  // 【系列 D：重機保養與週末生活】(16–20)
  // =========================================================================
  {
    id: 'mini-story-16',
    title: '週末車庫愛車保養時光',
    theme: 'moto',
    summaryZh: '週末放晴在車庫顧愛車，量胎壓、清鏈條、換機油，聽見飽滿聲浪帥氣出發兜風。',
    scenes: [
      {
        keywordZh: '胎壓',
        narrationZh: '週末早晨陽光正好，你拉開鐵捲門準備騎車出門，第一步先拿出胎壓計蹲在輪胎旁。',
        english: 'Check the tire pressure.',
        chinese: '檢查胎壓。',
      },
      {
        keywordZh: '鏈條',
        narrationZh: '接著架起駐車架轉動後輪，拿出刷子與清潔劑，把乾澀的鏈條仔細刷洗乾淨再上油。',
        english: 'Clean the chain well.',
        chinese: '把鏈條清乾淨。',
      },
      {
        keywordZh: '機油',
        narrationZh: '看了一下儀表板總里程剛好到了保養週期，你拿出工具幫愛車引擎換上全新機油。',
        english: 'Change the engine oil.',
        chinese: '更換機油。',
      },
      {
        keywordZh: '出發',
        narrationZh: '轉動鑰匙發動引擎，聽見低沉飽滿的排氣聲浪，你帥氣戴上安全帽準備出發囉。',
        english: 'Ready for a ride.',
        chinese: '準備出發兜風囉。',
      },
    ],
  },
  {
    id: 'mini-story-17',
    title: '雨後洗車與檢查煞車',
    theme: 'moto',
    summaryZh: '昨天淋了一身雨，今天幫愛車洗香香、擦乾車身、測前煞車，閃亮得像新車一樣。',
    scenes: [
      {
        keywordZh: '洗車',
        narrationZh: '昨天騎回家遇上突如其來的午後雷陣雨，車身濺滿泥點，今天放晴立刻幫愛車洗香香。',
        english: 'Wash the bike now.',
        chinese: '現在洗車。',
      },
      {
        keywordZh: '擦乾',
        narrationZh: '泡沫沖得乾乾淨淨後，你拿出厚實的超細纖維吸水布，細心把每一顆水珠擦乾不留水痕。',
        english: 'Dry the whole body.',
        chinese: '擦乾整個車身。',
      },
      {
        keywordZh: '煞車',
        narrationZh: '洗完車最重要的一步就是安全檢查，你推車往前滑行並輕輕拉動前煞車確認手感紮實。',
        english: 'Test the front brake.',
        chinese: '測試前煞車。',
      },
      {
        keywordZh: '閃亮',
        narrationZh: '退後兩步欣賞陽光灑在漆面上反光的模樣，亮晶晶的質感讓你忍不住滿意地讚嘆。',
        english: 'It looks brand new.',
        chinese: '看起來像新的一樣。',
      },
    ],
  },
  {
    id: 'mini-story-18',
    title: '車友相約山路跑山',
    theme: 'moto',
    summaryZh: '清晨超商與車友集合、加滿油箱、進山互相提醒急彎，抵達觀景台一起拍美照。',
    scenes: [
      {
        keywordZh: '早安',
        narrationZh: '清晨七點微風清爽，你騎進山腳超商停車場，遠遠看到老車友已經到了，開心打招呼。',
        english: 'Good morning, my friend.',
        chinese: '早安，我的朋友。',
      },
      {
        keywordZh: '加油',
        narrationZh: '進山之後加油站比較少，上路前大家先轉進路口加油站，把每台車的油箱一次加滿。',
        english: 'Fill up the tank.',
        chinese: '把油箱加滿。',
      },
      {
        keywordZh: '彎道',
        narrationZh: '轉進蜿蜒山路視野漸漸開闊，透過安全帽藍牙耳機，你貼心提醒後方車友前方急彎減速。',
        english: 'Watch the sharp turn.',
        chinese: '注意急彎。',
      },
      {
        keywordZh: '拍照',
        narrationZh: '順利抵達山頂觀景台，遠方雲海配上一字排開的愛車，大家笑著拿出手機留影紀念。',
        english: 'Take a nice photo.',
        chinese: '拍張好看的照片。',
      },
    ],
  },
  {
    id: 'mini-story-19',
    title: '零件到貨 DIY 換裝',
    theme: 'moto',
    summaryZh: '網購改裝拉桿到貨，開箱拆舊螺絲、鎖上新零件，一拉手感滑順超有成就感。',
    scenes: [
      {
        keywordZh: '包裹',
        narrationZh: '等了一整個星期的網購改裝拉桿終於寄到管理室，你一回到家就興奮地拿美工刀開箱。',
        english: 'Open the new box.',
        chinese: '打開新包裹。',
      },
      {
        keywordZh: '螺絲',
        narrationZh: '拿出隨身工具組套好規格，你小心翼翼逆時針旋轉，先把原本緊緊鎖住的舊螺絲拆下。',
        english: 'Remove the old screw.',
        chinese: '拆下舊螺絲。',
      },
      {
        keywordZh: '裝上',
        narrationZh: '確認墊片與彈簧方向都沒裝反，你對準孔位把嶄新的CNC零件穩穩安裝上去鎖妥。',
        english: 'Install the new part.',
        chinese: '裝上新零件。',
      },
      {
        keywordZh: '完美',
        narrationZh: '伸手試拉兩下離合器與煞車，阻尼滑順又貼合手掌弧度，DIY 成功超有成就感。',
        english: 'It fits so well.',
        chinese: '裝起來超合適。',
      },
    ],
  },
  {
    id: 'mini-story-20',
    title: '結束充實的一天準備休息',
    theme: 'moto',
    summaryZh: '回家吃頓熱騰騰晚餐、睡前花三分鐘聽完一篇故事、設好鬧鐘關燈微笑道晚安。',
    scenes: [
      {
        keywordZh: '晚餐',
        narrationZh: '充實的一天告一段落，回到家桌上擺著熱騰騰的家常料理，你坐下來滿足地稱讚。',
        english: 'Dinner is so nice.',
        chinese: '晚餐真豐盛。',
      },
      {
        keywordZh: '複習',
        narrationZh: '洗完熱水澡躺在床上，睡前不滑手機，只花三分鐘輕鬆聽完一篇英文小故事當作收心。',
        english: 'Review one short story.',
        chinese: '複習一篇短故事。',
      },
      {
        keywordZh: '鬧鐘',
        narrationZh: '把手機放到床頭櫃充電，順手確認明早起床上班的鬧鐘已經穩穩打開不會睡過頭。',
        english: 'Set the morning alarm.',
        chinese: '設定早上鬧鐘。',
      },
      {
        keywordZh: '晚安',
        narrationZh: '啪的一聲關掉床頭小燈，拉好棉被閉上眼睛，帶著滿滿成就感笑著對今天道晚安。',
        english: 'Good night, sweet dreams.',
        chinese: '晚安，祝好夢。',
      },
    ],
  },

  // =========================================================================
  // 【擴充精選 10 篇：實戰、通勤、美食、財經、出國與重機長途】(21–30)
  // =========================================================================
  {
    id: 'mini-story-21',
    title: '夜班機台突然斷電重開',
    theme: 'cleanroom',
    summaryZh: '大夜班廠區瞬間壓降，冷靜查電源、重開機台、檢視系統日誌並順利恢復運轉。',
    scenes: [
      {
        keywordZh: '斷電',
        narrationZh: '凌晨三點廠區電壓突然閃了一下，眼前的機台螢幕瞬間變黑，你馬上轉頭提醒夜班搭檔。',
        english: 'The power went off.',
        chinese: '電源突然斷掉了。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '總開關',
        narrationZh: '別慌！你先快步走到機台背面，拿手電筒照向配電箱，請搭檔確認無熔絲開關有沒有跳脫。',
        english: 'Check the main switch.',
        chinese: '檢查總開關。',
        speakerRole: 'partner',
      },
      {
        keywordZh: '重開機',
        narrationZh: '確認供電恢復正常且氣壓穩定後，你依照復電 SOP 沉穩按下開機鍵讓控制系統重新載入。',
        english: 'Reboot the system now.',
        chinese: '現在重新啟動系統。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '就緒',
        narrationZh: '三分鐘後所有模組全數亮起綠燈、零錯誤碼，你向中控室回報這台機台又恢復生龍活虎。',
        english: 'All systems are back.',
        chinese: '所有系統都回來了。',
        speakerRole: 'partner',
      },
    ],
  },
  {
    id: 'mini-story-22',
    title: '幫新人快速上手無塵室',
    theme: 'cleanroom',
    summaryZh: '親切帶領新進工程師進無塵室，戴雙層手套、跟著步驟走、安全第一並鼓勵勇敢發問。',
    scenes: [
      {
        keywordZh: '手套',
        narrationZh: '今天帶剛報到的新人第一次進無塵室，在更衣室吹完浴塵前，你溫柔提醒他先把無塵手套戴好。',
        english: 'Put on your gloves.',
        chinese: '戴上你的手套。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '跟著走',
        narrationZh: '推開氣密門走進長廊，機台排得滿滿的新人有點緊張，你微笑回頭請他跟著你的腳步走。',
        english: 'Follow me step by step.',
        chinese: '一步一步跟著我。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '安全第一',
        narrationZh: '準備開門巡檢機台內部前，你指著門口黃色警示標誌，叮嚀他速度不用急、安全永遠擺第一。',
        english: 'Safety always comes first.',
        chinese: '安全永遠擺第一。',
        speakerRole: 'partner',
      },
      {
        keywordZh: '隨時問',
        narrationZh: '跑完一輪巡檢新人漸漸放鬆了，你拍拍他肩膀笑著說，有任何不懂的地方隨時開口問沒關係。',
        english: 'Ask me any time.',
        chinese: '隨時都可以問我。',
        speakerRole: 'protagonist',
      },
    ],
  },
  {
    id: 'mini-story-23',
    title: '客戶緊急來電問交期',
    theme: 'workplace',
    summaryZh: '接到外籍客戶急電追問交期，從容接聽確認單號、承諾今晚完成並準時回傳進度。',
    scenes: [
      {
        keywordZh: '急單',
        narrationZh: '下午四點手機響起，是外籍客戶打來確認急單出貨時間，他語氣有點急地先開口詢問狀況。',
        english: 'When is our order ready?',
        chinese: '我們的訂單什麼時候好？',
        speakerRole: 'partner',
      },
      {
        keywordZh: '正在跑',
        narrationZh: '你立刻看了一眼產線即時看板，確認晶圓已經進入最後檢驗站，冷靜清楚地向客戶報進度。',
        english: 'Your lot is running.',
        chinese: '你們這批貨正在跑。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '今晚完成',
        narrationZh: '算好剩餘製程時間跟品保放行流程，你給出一個篤定又讓人安心的明確完工時間點。',
        english: 'We will finish tonight.',
        chinese: '我們今晚就會完成。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '通知你',
        narrationZh: '客戶聽完立刻放心了不少，你在掛電話前大方承諾，一打包放行馬上第一時間發信通知。',
        english: 'I will update you.',
        chinese: '我會再更新進度給你。',
        speakerRole: 'partner',
      },
    ],
  },
  {
    id: 'mini-story-24',
    title: '良率突然飆升的慶功咖啡',
    theme: 'workplace',
    summaryZh: '調校完參數隔天良率破紀錄，全組擊掌歡呼，主管開懷請大家喝咖啡慶祝。',
    scenes: [
      {
        keywordZh: '破紀錄',
        narrationZh: '早會一打開昨天熬夜微調後的良率報表，綠色長條直衝天花板，搭檔興奮地指著螢幕大喊。',
        english: 'We hit a new high.',
        chinese: '我們創下新高了。',
        speakerRole: 'partner',
      },
      {
        keywordZh: '超讚團隊',
        narrationZh: '上週大家一起反覆驗證光源與真空曲線，今天終於開花結果，你笑著大讚全組默契滿分。',
        english: 'Great job, everyone today.',
        chinese: '大家今天幹得太棒了。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '請喝咖啡',
        narrationZh: '部門主管走過來看到漂亮數字笑得合不攏嘴，立刻掏出卡片爽快宣布今天下午茶他買單。',
        english: 'Coffee is on me.',
        chinese: '咖啡算我請客。',
        speakerRole: 'partner',
      },
      {
        keywordZh: '乾杯慶祝',
        narrationZh: '一人手拿一杯香醇冰拿鐵，大家在茶水間舉杯輕碰，為這場漂亮的勝仗開心慶祝五分鐘。',
        english: 'Let us celebrate now.',
        chinese: '讓我們現在好好慶祝。',
        speakerRole: 'protagonist',
      },
    ],
  },
  {
    id: 'mini-story-25',
    title: '颱風天安全通勤回家',
    theme: 'daily',
    summaryZh: '颱風外圍環流帶來強風大雨，提早開車出發、減速開頭燈，平安回到溫暖的家報平安。',
    scenes: [
      {
        keywordZh: '強風大雨',
        narrationZh: '下班走到停車場出口，外面狂風吹得樹枝搖晃、雨滴猛拍擋風玻璃，天氣真的不太好。',
        english: 'It is very windy.',
        chinese: '外面風好大。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '開頭燈',
        narrationZh: '雨刷調到最快視線還是有點霧茫茫，出發前你提醒自己先把大燈打開讓前後車都看得清楚。',
        english: 'Turn on the lights.',
        chinese: '把車燈打開。',
        speakerRole: 'partner',
      },
      {
        keywordZh: '小心慢開',
        narrationZh: '經過積水路段輪胎濺起水花，你握緊方向盤放慢車速拉開距離，不趕時間平安最重要。',
        english: 'Be careful on roads.',
        chinese: '在路上要特別小心。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '平安到家',
        narrationZh: '順利把車停進室內車位，擦乾雨水推開家門那一刻超溫暖，立刻傳訊息跟大家報平安。',
        english: 'I made it home.',
        chinese: '我平安到家了。',
        speakerRole: 'protagonist',
      },
    ],
  },
  {
    id: 'mini-story-26',
    title: '便利商店買宵夜補體力',
    theme: 'daily',
    summaryZh: '下晚班肚子咕嚕叫，走進 24 小時超商挑熱泡麵、請店員加熱並微笑刷卡帶走。',
    scenes: [
      {
        keywordZh: '肚子餓',
        narrationZh: '剛下小夜班已經十一點多，肚子餓得咕嚕直叫，你推開街角 24 小時超商的自動門迎來暖氣。',
        english: 'I am so hungry.',
        chinese: '我真的好餓。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '微波加熱',
        narrationZh: '你在冷藏櫃挑了一盒熱銷的香辣牛肉乾拌麵，拿到櫃檯微笑請親切的晚班店員幫忙加熱。',
        english: 'Heat this up, please.',
        chinese: '請幫我把這個加熱。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '需要袋子',
        narrationZh: '微波爐叮的一聲香氣撲鼻，店員雙手遞過來時順口問你，需不需要加購一個提袋裝著走。',
        english: 'Do you need bags?',
        chinese: '你需要袋子嗎？',
        speakerRole: 'partner',
      },
      {
        keywordZh: '刷卡付款',
        narrationZh: '你舉起手機感應區準備付款，笑著說直接拿在手上暖暖的就好，快速結完帳準備大快朵頤。',
        english: 'I will pay by card.',
        chinese: '我用刷卡付款。',
        speakerRole: 'protagonist',
      },
    ],
  },
  {
    id: 'mini-story-27',
    title: '假日帶家人逛夜市吃小吃',
    theme: 'daily',
    summaryZh: '週六晚上帶全家逛熱鬧夜市，點現炸雞排、買珍奶、大家分著吃直呼幸福超美味。',
    scenes: [
      {
        keywordZh: '逛夜市',
        narrationZh: '難得休假天氣涼爽，你開車帶著家人來到燈火通明的台灣夜市，人潮熱鬧得讓人心情大好。',
        english: 'Let us walk around.',
        chinese: '我們到處逛逛吧。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '超香小吃',
        narrationZh: '剛轉進美食街就聞到現煎蔥油餅跟炭烤雞排的迷人香氣，家人眼睛一亮開心地拉著你喊。',
        english: 'That smells so good.',
        chinese: '那聞起來好香喔。',
        speakerRole: 'partner',
      },
      {
        keywordZh: '各來一份',
        narrationZh: '既然都來夜市了當然不能只吃一樣，你在攤位前大方比出手勢，點兩份熱騰騰小吃大家分著吃。',
        english: 'Give me two, please.',
        chinese: '請給我兩份。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '超好吃',
        narrationZh: '大家邊走邊咬著酥脆小吃配手搖飲，臉上都掛著大大的笑容，簡單又幸福的週末夜晚。',
        english: 'Everything is so yummy.',
        chinese: '每一樣都超好吃。',
        speakerRole: 'partner',
      },
    ],
  },
  {
    id: 'mini-story-28',
    title: '看懂美股與財經新聞小詞',
    theme: 'daily',
    summaryZh: '通勤順便滑一下美股盤後快訊，4 個超白話金融短句讓你輕鬆看懂市場漲跌與配息。',
    scenes: [
      {
        keywordZh: '開盤上漲',
        narrationZh: '早上喝咖啡順手瞄一眼美股收盤快訊，科技股一片綠油油往上衝，新聞主播立刻報出好消息。',
        english: 'The market is up.',
        chinese: '今天市場上漲了。',
        speakerRole: 'partner',
      },
      {
        keywordZh: '晶片股強',
        narrationZh: '接著畫面切到半導體類股排行榜，AI 需求火熱帶動營收暴增，身為工程師看了特別有感。',
        english: 'Chip stocks look strong.',
        chinese: '晶片股表現很強勢。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '拉回買點',
        narrationZh: '看到優質標的偶爾小幅拉回整理，你不追高殺低，心裡淡定盤算著逢低分批佈局的策略。',
        english: 'Buy on the dip.',
        chinese: '逢低拉回時買進。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '穩定配息',
        narrationZh: '長線存股最重要的就是紀律與現金流，收到季度股息入帳通知，穩穩累積未來退休底氣。',
        english: 'Hold for long profit.',
        chinese: '長期持有賺取獲利。',
        speakerRole: 'partner',
      },
    ],
  },
  {
    id: 'mini-story-29',
    title: '出國飯店辦理入住 Check-in',
    theme: 'daily',
    summaryZh: '出國拉著行李走進飯店大廳，輕鬆報訂房、拿房卡、問早餐時間，開啟完美度假模式。',
    scenes: [
      {
        keywordZh: '辦理入住',
        narrationZh: '拉著行李箱終於抵達預訂好的國外飯店，你走到整潔的大廳櫃檯，微笑向接待人員打招呼。',
        english: 'I have a booking.',
        chinese: '我有預約訂房。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '請看護照',
        narrationZh: '櫃檯人員笑容滿面地敲著鍵盤核對名單，親切地伸手請你出示護照確認訂房大名。',
        english: 'Your passport, please?',
        chinese: '請出示您的護照好嗎？',
        speakerRole: 'partner',
      },
      {
        keywordZh: '早餐幾點',
        narrationZh: '拿到質感滿滿的八樓感應房卡後，吃貨本能發作，你順口問了一句明天早上自助早餐幾點開始。',
        english: 'When is breakfast served?',
        chinese: '早餐是幾點供應？',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '祝愉快',
        narrationZh: '櫃檯人員告知早上七點到十點在二樓餐廳，還雙手指向電梯方向，祝你這趟住宿愉快。',
        english: 'Enjoy your stay here.',
        chinese: '祝您在這兒住得愉快。',
        speakerRole: 'partner',
      },
    ],
  },
  {
    id: 'mini-story-30',
    title: '重機長途騎乘加油休息站',
    theme: 'moto',
    summaryZh: '週末重機長途西濱兜風，進加油站加滿 98、停休息站拉筋喝冰咖啡再帥氣續航。',
    scenes: [
      {
        keywordZh: '快沒油',
        narrationZh: '沿著筆直的濱海公路迎風騎了兩百公里，低頭一看儀表板油表閃起黃燈，該找加油站囉。',
        english: 'We need gas soon.',
        chinese: '我們很快需要加油了。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '休息一下',
        narrationZh: '加滿油轉進海邊重機休息站停好車，你脫下全罩安全帽甩甩頭髮，笑著跟車友說歇會兒。',
        english: 'Let us rest here.',
        chinese: '我們在這裡休息一下。',
        speakerRole: 'partner',
      },
      {
        keywordZh: '伸展筋骨',
        narrationZh: '長途騎乘肩膀跟手腕多少有點痠，你手拿冰美式站在海風裡大大伸展手臂活動筋骨。',
        english: 'Stretch your legs well.',
        chinese: '好好伸展一下雙腳。',
        speakerRole: 'protagonist',
      },
      {
        keywordZh: '繼續出發',
        narrationZh: '體力滿格、日落橘光剛好灑在海面上，大家重新戴上安全帽扣緊手套，準備帥氣繼續出發。',
        english: 'Hit the road again.',
        chinese: '我們再次出發上路吧。',
        speakerRole: 'partner',
      },
    ],
  },
];

const hydrateDialogueStory = (story: DriveMiniStory): DriveMiniStory => ({
  ...story,
  domain: inferContentDomain({
    domain: story.domain,
    theme: story.theme,
    title: story.title,
    text: story.summaryZh,
  }),
  scenes: story.scenes.map((sc, idx) => {
    const base = hydrateStoryScene(
      {
        keywordZh: sc.keywordZh,
        narrationZh: sc.narrationZh,
        english: sc.english,
        chinese: sc.chinese,
        speakerRole: sc.speakerRole,
      },
      idx
    );
    const finalPhonetic = sc.phonetic || base.phonetic;
    return {
      ...base,
      ...sc,
      phonetic: finalPhonetic,
      kk: sc.kk || base.kk,
      zhuyin: sc.zhuyin || convertPhoneticToZhuyin(finalPhonetic) || base.zhuyin,
      stressText: sc.stressText || base.stressText,
    };
  }),
});

const HYDRATED_INTEREST_DIALOGUES: DriveMiniStory[] = INTEREST_STORY_DIALOGUES.map(hydrateDialogueStory);
const HYDRATED_AOI_SMT_DIALOGUES: DriveMiniStory[] = AOI_SMT_FIELD_DIALOGUES.map(hydrateDialogueStory);

/**
 * 44 篇內建雙語有聲迷你故事與雙人實戰對話（12 篇興趣與加薪對話 + 2 篇 AOI/SMT 實戰對話 + 30 篇經典故事）
 * 嚴格標記 domain: 'hobby' | 'life' | 'fab'，100% 離線 $0 運作。
 */
export const BUILTIN_MINI_STORIES: DriveMiniStory[] = [
  ...HYDRATED_INTEREST_DIALOGUES,
  ...HYDRATED_AOI_SMT_DIALOGUES,
  ...RAW_30_MINI_STORIES.map((raw) => {
    const hydrated = hydrateMiniStory(raw);
    return {
      ...hydrated,
      domain: inferContentDomain({
        theme: hydrated.theme,
        title: hydrated.title,
        text: hydrated.summaryZh,
      }),
    };
  }),
];

// =========================================================================
// 🔄 換主角改編引擎（原句 / I 我 / We 我們）
// =========================================================================
const IMPERATIVE_STARTERS = new Set([
  'check', 'tighten', 'tune', 'submit', 'clean', 'test', 'reset', 'stop',
  'swap', 'purge', 'start', 'look', 'send', 'show', 'save', 'give', 'pass',
  'move', 'keep', 'have', 'drive', 'play', 'drink', 'wash', 'dry', 'fill',
  'watch', 'take', 'open', 'remove', 'install', 'review', 'set', 'hold',
  'speak', 'change', 'release', 'report', 'adjust', 'align', 'verify', 'call',
]);

/**
 * 將故事中的祈使句或主詞句無痛改寫為 `I`（我）或 `We`（我們）主角版本
 * 例如：
 * - `Check the tire pressure.` -> `I check the tire pressure.` / `We check the tire pressure.`
 * - `Please hold this lot.` -> `I hold this lot.` / `We hold this lot.`
 * - `We have a leak.` -> `I have a leak.` (切 I 時)
 * - `I am home now.` -> `We are home now.` (切 We 時)
 */
export function adaptMiniStorySentence(
  english: string,
  protagonist: DriveMiniStoryProtagonist
): string {
  const trimmed = String(english ?? '').trim();
  if (!trimmed || protagonist === 'original') return trimmed;

  const subj = protagonist; // 'I' | 'We'
  const lower = trimmed.toLowerCase();

  // 1. Existing "I ..." <-> "We ..."
  if (/^i\s+am\b/i.test(trimmed)) {
    return subj === 'We' ? trimmed.replace(/^I\s+am\b/i, 'We are') : trimmed;
  }
  if (/^we\s+are\b/i.test(trimmed)) {
    return subj === 'I' ? trimmed.replace(/^We\s+are\b/i, 'I am') : trimmed;
  }
  if (/^i\s+/i.test(trimmed)) {
    return subj === 'We' ? trimmed.replace(/^I\s+/i, 'We ') : trimmed;
  }
  if (/^we\s+/i.test(trimmed)) {
    return subj === 'I' ? trimmed.replace(/^We\s+/i, 'I ') : trimmed;
  }

  // 2. "Let me ..." / "Let us ..."
  if (/^let\s+(?:me|us)\s+/i.test(trimmed)) {
    const rest = trimmed.replace(/^let\s+(?:me|us)\s+/i, '');
    return `${subj} ${rest.charAt(0).toLowerCase()}${rest.slice(1)}`;
  }

  // 3. "Please <verb>..."
  if (/^please\s+/i.test(trimmed)) {
    const rest = trimmed.replace(/^please\s+/i, '').trim();
    const firstWord = rest.split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, '').toLowerCase() || '';
    if (IMPERATIVE_STARTERS.has(firstWord)) {
      return `${subj} ${rest.charAt(0).toLowerCase()}${rest.slice(1)}`;
    }
  }

  // 4. "Ready for a ride."
  if (/^ready\s+for\b/i.test(trimmed)) {
    return subj === 'I'
      ? trimmed.replace(/^Ready\b/i, 'I am ready')
      : trimmed.replace(/^Ready\b/i, 'We are ready');
  }

  // 5. "Got it, very clear."
  if (/^got\s+it\b/i.test(trimmed)) {
    return `${subj} got it, very clear.`;
  }

  // 6. "One hot coffee, please." / "No sugar for me." / "Is this food good?"
  if (/^one\s+hot\s+coffee/i.test(lower)) {
    return `${subj} want one hot coffee.`;
  }
  if (/^no\s+sugar\s+for\s+me/i.test(lower)) {
    return `${subj} want no sugar.`;
  }
  if (/^is\s+this\s+food\s+good\??$/i.test(lower)) {
    return subj === 'I' ? 'Do I like this food?' : 'Do we like this food?';
  }
  if (/^is\s+this\s+([a-z]+)\s+ready\??$/i.test(lower)) {
    const noun = trimmed.match(/^is\s+this\s+([a-z]+)\s+ready\??$/i)?.[1] || 'one';
    return subj === 'I' ? `Am I ready for this ${noun}?` : `Are we ready for this ${noun}?`;
  }

  // 7. Standard imperative starting with base verb (Check / Tighten / Wash / Clean / ...)
  const firstToken = trimmed.split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, '').toLowerCase() || '';
  if (IMPERATIVE_STARTERS.has(firstToken)) {
    return `${subj} ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`;
  }

  // 8. Non-imperative statements / greetings ("The chamber is ready.", "Good night...") stay natural
  return trimmed;
}

/**
 * 判斷此幕英文句是否支援自然「換主角改編 (I / We)」；
 * 若無法自然改寫（例如固定寒暄或客觀狀態問句），UI 應顯示「本句為固定問句」並停用 I/We 避免點了無變化。
 */
export function canAdaptSceneProtagonist(
  scene: { english?: string } | null | undefined
): boolean {
  const en = String(scene?.english ?? '').trim();
  if (!en) return false;
  return (
    adaptMiniStorySentence(en, 'I') !== en ||
    adaptMiniStorySentence(en, 'We') !== en
  );
}

export function adaptMiniStoryChinese(
  chinese: string,
  protagonist: DriveMiniStoryProtagonist,
  wasEnglishAdapted: boolean = true
): string {
  const text = String(chinese ?? '').trim();
  if (!text || protagonist === 'original') return text;

  const subj = protagonist === 'I' ? '我' : '我們';

  if (/^我們/.test(text)) {
    return text.replace(/^我們/, subj);
  }
  if (/^我(?!們)/.test(text)) {
    return text.replace(/^我/, subj);
  }
  if (/^請先/.test(text)) {
    return text.replace(/^請先/, `${subj}先`);
  }
  if (/^請幫我們/.test(text)) {
    return text.replace(/^請幫我們/, `${subj}一起`);
  }
  if (/^請幫我/.test(text)) {
    return text.replace(/^請幫我/, `${subj}來`);
  }
  if (/^請把/.test(text)) {
    return text.replace(/^請把/, `${subj}把`);
  }
  if (/^請/.test(text)) {
    return text.replace(/^請/, subj);
  }
  if (/^讓我們/.test(text)) {
    return text.replace(/^讓我們/, subj);
  }
  if (/^讓我(?!們)/.test(text)) {
    return text.replace(/^讓我/, subj);
  }
  if (/^你們/.test(text)) {
    return text.replace(/^你們/, subj);
  }
  if (/^你(?!們)/.test(text)) {
    return text.replace(/^你/, subj);
  }

  if (wasEnglishAdapted) {
    const looksLikeNonPersonSubject =
      /^(這|那|機台|腔體|壓力|溫度|真空|系統|燈號|數值|報告|咖啡|油箱|路線|電池|感測器|警報|光學|晶圓|產線|結果|進度|時間)/.test(
        text
      );
    if (!looksLikeNonPersonSubject) {
      return `${subj}${text}`;
    }
  }

  return text;
}

export function getAdaptedSceneDetails(
  scene: DriveMiniStoryScene,
  protagonist: DriveMiniStoryProtagonist
): {
  english: string;
  chinese: string;
  kk: string;
  stressText: string;
  phonetic: string;
  zhuyin: string;
  wasAdapted: boolean;
} {
  const adaptedEn = adaptMiniStorySentence(scene.english, protagonist);
  const wasAdapted = adaptedEn !== scene.english;
  const adaptedZh = adaptMiniStoryChinese(scene.chinese, protagonist, wasAdapted);
  if (!wasAdapted && adaptedZh === scene.chinese) {
    const phonetic = scene.phonetic || getMandarinPhoneticFromSentence(scene.english);
    return {
      english: scene.english,
      chinese: scene.chinese,
      kk: scene.kk || getSentenceKKPhonetic(scene.english),
      stressText: scene.stressText || buildSentenceStressText(scene.english),
      phonetic,
      zhuyin: scene.zhuyin || convertPhoneticToZhuyin(phonetic),
      wasAdapted: false,
    };
  }
  const phonetic = getMandarinPhoneticFromSentence(adaptedEn);
  return {
    english: adaptedEn,
    chinese: adaptedZh,
    kk: getSentenceKKPhonetic(adaptedEn),
    stressText: buildSentenceStressText(adaptedEn),
    phonetic,
    zhuyin: convertPhoneticToZhuyin(phonetic),
    wasAdapted: true,
  };
}

// =========================================================================
// 每日自動輪換＋本機 AI 故事持久化
// =========================================================================
function hashDateToIndex(dateStr: string, mod: number): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return mod > 0 ? (h >>> 0) % mod : 0;
}

export function loadStoredAiMiniStories(): DriveMiniStory[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AI_MINI_STORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (s): s is DriveMiniStory =>
          Boolean(
            s &&
              typeof s === 'object' &&
              typeof s.id === 'string' &&
              typeof s.title === 'string' &&
              Array.isArray(s.scenes) &&
              s.scenes.length >= 4
          )
      )
      .map((s) => {
        const scenes = s.scenes.slice(0, 4).map((sc, idx) => {
          const phonetic = String(sc?.phonetic ?? '').trim() || getMandarinPhoneticFromSentence(sc.english);
          const role: DriveMiniStorySpeakerRole =
            sc.speakerRole === 'partner'
              ? 'partner'
              : sc.speakerRole === 'protagonist'
              ? 'protagonist'
              : idx % 2 === 1
              ? 'partner'
              : 'protagonist';
          return {
            ...sc,
            sceneIndex: idx + 1,
            keywordZh: sc.keywordZh || `重點${idx + 1}`,
            phonetic,
            zhuyin: sc.zhuyin || convertPhoneticToZhuyin(phonetic),
            stressText: sc.stressText || buildSentenceStressText(sc.english),
            kk: sc.kk || getSentenceKKPhonetic(sc.english),
            speakerRole: role,
          };
        });
        return {
          ...s,
          keywordsZh:
            Array.isArray(s.keywordsZh) && s.keywordsZh.length >= 4
              ? s.keywordsZh.slice(0, 4)
              : scenes.map((sc) => sc.keywordZh || ''),
          scenes,
        };
      })
      .slice(0, MAX_AI_MINI_STORIES);
  } catch {
    return [];
  }
}

export function saveStoredAiMiniStories(stories: DriveMiniStory[]): DriveMiniStory[] {
  const trimmed = stories.slice(0, MAX_AI_MINI_STORIES);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(AI_MINI_STORIES_STORAGE_KEY, JSON.stringify(trimmed));
      window.dispatchEvent(new CustomEvent(MINI_STORIES_UPDATED_EVENT, { detail: trimmed }));
    } catch {}
  }
  return trimmed;
}

/**
 * 合併 AI 新故事（置頂）＋ 20 篇內建故事（依台灣日期 YYYY-MM-DD 每天自動輪換今日主打篇目，同日重整穩定不跳動）
 */
export function getMergedMiniStories(
  aiStories?: DriveMiniStory[],
  dateStr: string = getTaiwanDateString()
): DriveMiniStory[] {
  const stored = Array.isArray(aiStories) ? aiStories : loadStoredAiMiniStories();
  const mmdd = formatTaiwanMonthDay(dateStr);

  // Rotate the 20 built-in stories deterministically by Taiwan date so today's recommended story changes daily
  const offset = hashDateToIndex(dateStr, BUILTIN_MINI_STORIES.length);
  const rotatedBuiltins: DriveMiniStory[] = [
    ...BUILTIN_MINI_STORIES.slice(offset),
    ...BUILTIN_MINI_STORIES.slice(0, offset),
  ].map((story, idx) =>
    idx === 0
      ? {
          ...story,
          isDailyFeatured: true,
          dailyDate: dateStr,
          dailyTag: `📅 今日精選 (${mmdd})`,
        }
      : {
          ...story,
          isDailyFeatured: false,
        }
  );

  const seen = new Set<string>();
  const result: DriveMiniStory[] = [];
  for (const s of [...stored, ...rotatedBuiltins]) {
    if (!s || !s.id || seen.has(s.id)) continue;
    seen.add(s.id);
    result.push(s);
  }
  return result;
}

export function hasAutoStoryRunToday(todayDate: string = getTaiwanDateString()): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(LAST_DAILY_STORY_DATE_KEY) === todayDate;
  } catch {
    return false;
  }
}

export function markAutoStoryRunToday(todayDate: string = getTaiwanDateString()): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LAST_DAILY_STORY_DATE_KEY, todayDate);
  } catch {}
}

export function normalizeAiMiniStory(
  raw: any,
  theme: DriveMiniStoryTheme,
  dateStr: string
): DriveMiniStory | null {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title ?? '').trim();
  const rawScenes = Array.isArray(raw.scenes) ? raw.scenes : [];
  if (!title || rawScenes.length < 4) return null;

  const scenes: DriveMiniStoryScene[] = rawScenes.slice(0, 6).map((sc: any, idx: number) => {
    const english = String(sc?.english ?? '').trim();
    const chinese = String(sc?.chinese ?? '').trim();
    const narrationZh = String(sc?.narrationZh ?? '').trim();
    const phonetic =
      String(sc?.phonetic ?? '').trim() || getMandarinPhoneticFromSentence(english);
    const kk = String(sc?.kk ?? '').trim() || getSentenceKKPhonetic(english);
    const zhuyin = convertPhoneticToZhuyin(phonetic);
    const stressText = buildSentenceStressText(english);
    const keywordZh =
      String(sc?.keywordZh ?? '').trim() ||
      (Array.isArray(raw.keywordsZh) ? String(raw.keywordsZh[idx] ?? '').trim() : '') ||
      chinese.replace(/[。，！？\s]/g, '').slice(0, 3) ||
      `關鍵${idx + 1}`;
    const rawRole = String(sc?.speakerRole ?? '').trim().toLowerCase();
    const speakerRole: DriveMiniStorySpeakerRole =
      rawRole === 'partner' ? 'partner' : rawRole === 'protagonist' ? 'protagonist' : idx % 2 === 1 ? 'partner' : 'protagonist';
    return {
      sceneIndex: idx + 1,
      keywordZh,
      narrationZh: narrationZh || `第 ${idx + 1} 幕：現場情況推進，輪到你開口說這句英文。`,
      english,
      chinese,
      phonetic,
      zhuyin,
      stressText,
      kk,
      speakerRole,
    };
  });

  if (scenes.some((s) => !s.english || !s.chinese)) return null;

  const meta = MINI_STORY_THEME_META[theme] || MINI_STORY_THEME_META.cleanroom;
  const mmdd = formatTaiwanMonthDay(dateStr);

  const resolvedSummaryZh =
    String(raw.summaryZh ?? '').trim() || `結合今日實戰短句編寫的 ${scenes.length} 幕${meta.label}有聲故事。`;

  return {
    id: `ai-story-${dateStr}-${Date.now().toString(36).slice(-4)}-${Math.random().toString(36).slice(2, 5)}`,
    title,
    theme,
    themeLabel: meta.label,
    durationLabel: '約 2.5 分鐘',
    summaryZh: resolvedSummaryZh,
    keywordsZh: scenes.map((sc) => sc.keywordZh || ''),
    scenes,
    isDailyAi: true,
    dailyDate: dateStr,
    dailyTag: `今日新故事 (${mmdd})`,
    domain: inferContentDomain({ theme, title: title || '', text: resolvedSummaryZh }),
    createdAt: Date.now(),
  };
}

/**
 * 呼叫後端 /api/daily-generate-story 生成 1 篇 4 幕雙語迷你故事（支援無限連續預載避開既有句型）
 */
export async function requestDailyAiMiniStory(options: {
  theme: DriveMiniStoryTheme;
  seedSentences?: string[];
  existingTitles?: string[];
  existingSentences?: string[];
  topicPrompt?: string;
  dateStr?: string;
}): Promise<{ ok: true; story: DriveMiniStory } | { ok: false; error: string; offline?: boolean }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      error: '目前為離線狀態，已為你保留 30 篇內建有聲迷你故事可隨時收聽',
      offline: true,
    };
  }

  const dateStr = options.dateStr || getTaiwanDateString();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), STORY_AI_TIMEOUT_MS);

  try {
    const res = await fetch('/api/daily-generate-story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        dateStr,
        theme: options.theme,
        seedSentences: (options.seedSentences || []).slice(0, 6),
        existingTitles: (options.existingTitles || []).slice(0, 45),
        existingSentences: (options.existingSentences || []).slice(0, 40),
        topicPrompt: options.topicPrompt || '',
      }),
    });
    window.clearTimeout(timeoutId);

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { ok: false, error: String(errData?.error || 'AI 故事寫手忙碌中，請稍後再試') };
    }

    const data = await res.json();
    const story = normalizeAiMiniStory(data?.story, options.theme, dateStr);
    if (!story) {
      return { ok: false, error: '故事格式不完整，已保留既有故事館' };
    }

    return { ok: true, story };
  } catch (err: any) {
    window.clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      return { ok: false, error: '故事生成逾時，已維持現有故事館穩定播放' };
    }
    return { ok: false, error: '網路暫時不穩，請稍後再試或先收聽內建 30 篇故事' };
  }
}

/**
 * 呼叫後端 /api/daily-generate-story-batch 一次連生 3 篇全新不重複故事，存入本機故事館供離線收聽
 */
export async function requestBatchAiMiniStories(options: {
  topicId: StoryBatchTopicId;
  existingTitles?: string[];
  existingSentences?: string[];
  dateStr?: string;
}): Promise<
  | { ok: true; stories: DriveMiniStory[]; fallback?: boolean }
  | { ok: false; error: string; offline?: boolean }
> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      error: '目前為離線狀態，無法連網生成新故事；內建 30 篇故事仍可隨時收聽',
      offline: true,
    };
  }

  const topicMeta =
    STORY_BATCH_TOPICS.find((t) => t.id === options.topicId) || STORY_BATCH_TOPICS[0];
  const dateStr = options.dateStr || getTaiwanDateString();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), STORY_BATCH_AI_TIMEOUT_MS);

  try {
    const res = await fetch('/api/daily-generate-story-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        dateStr,
        topicId: topicMeta.id,
        topicLabel: topicMeta.label,
        topicHint: topicMeta.promptHint,
        theme: topicMeta.theme,
        existingTitles: (options.existingTitles || []).slice(0, 50),
        existingSentences: (options.existingSentences || []).slice(0, 45),
      }),
    });
    window.clearTimeout(timeoutId);

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { ok: false, error: String(errData?.error || '批次故事生成暫時忙碌，請稍後再試') };
    }

    const data = await res.json();
    const rawList = Array.isArray(data?.stories) ? data.stories : [];
    const seenTitle = new Set<string>(
      (options.existingTitles || []).map((t) => String(t ?? '').trim().toLowerCase())
    );
    const normalized: DriveMiniStory[] = [];
    for (const item of rawList) {
      const st = normalizeAiMiniStory(item, topicMeta.theme, dateStr);
      if (!st) continue;
      const key = st.title.trim().toLowerCase();
      if (seenTitle.has(key)) continue;
      seenTitle.add(key);
      normalized.push({
        ...st,
        dailyTag: `${topicMeta.label} (${formatTaiwanMonthDay(dateStr)})`,
      });
    }

    if (normalized.length === 0) {
      return { ok: false, error: '未取得完整的新故事內容，請再試一次' };
    }

    return { ok: true, stories: normalized, fallback: Boolean(data?.fallback) };
  } catch (err: any) {
    window.clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      return { ok: false, error: '連生 3 篇故事逾時，已維持現有故事館正常運作' };
    }
    return { ok: false, error: '網路暫時不穩，請稍後再試或先收聽本機故事館' };
  }
}
