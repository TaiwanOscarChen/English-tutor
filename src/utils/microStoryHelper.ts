import { Lesson } from '../types';

/**
 * 針對既有 73+ 單元提供「一句一微故事（畫面聯想記憶）」：
 * 1. 若單元本身已附帶 micro_story（42 句擴充庫、未來所有 AI 每日生成單元），直接回傳。
 * 2. 若為既有內建／AOI／導入單元，優先比對專屬微場景，其次依關鍵動作與零件組裝 2 句自然生動白話微故事，
 *    確保全站 100% 每個句子皆有具體畫面感，幫助零基礎學習者一次記牢。
 */

const EXACT_ID_MICRO_STORIES: Record<string, string> = {
  'preset-1': '機台剛跳出感測異常，你拿著測試治具蹲到感應器前確認反應。你邊看訊號燈邊說 I test the sensor.，兩分鐘就確認線材沒斷！',
  'preset-2': '定期保養換完皮帶後，機械手臂的停止位置偏了一點點。你跟搭檔開啟校正模式說 We calibrate the motor.，歸零後精準度立刻回滿分！',
  'preset-4': '機台警示燈突然開始閃黃燈，螢幕跳出一行陌生代號。你走近面板冷靜說 I check the code.，三秒就查出是安全門未扣緊！',
  'preset-8': '氣體管路剛保養完，你和夥伴站在控制箱旁確認開關切換是否靈敏。你點下測試鍵說 We test the valve.，聽到清脆的切換聲就安心了！',
  'preset-9': '抽真空前為了避免漏氣白忙一場，你先檢查腔體密閉數值。你盯著錶頭對主管說 I test the chamber.，確認氣密完全沒問題！',
  'preset-10': '剛放進去的晶圓盒在載入口卡了一下，感測燈還沒變綠。你調整好定位銷並回報 We align the wafer.，傳片立刻順順滑進去！',
  'preset-11': '交班前準備開腔換零件，安全規定一定要先上鎖斷電掛牌。你把個人鎖頭扣上並提醒 I lock the power.，工安做到位才能安心修機！',
  'preset-12': '剛做完清潔保養，你順手把防塵蓋板確實扣緊免得震動異音。你確認卡榫喀一聲後說 We close the door.，機台立刻恢復安靜運轉！',
  'preset-13': '機台偵測到氣壓微幅偏低，你戴上手套準備把管路殘氣吹乾淨。你對旁邊夥伴說 I purge the chamber.，吹掃完真空值立刻穩穩降下來！',
  'preset-14': '產線剛排完小異常，你在平板上把換過的零件與時間點記下來。交接時你笑著說 We update the log.，下一班一看就全懂！',
  'preset-15': '雷射掃描偶爾會漏讀條碼，你拿出無塵拭紙輕輕擦拭讀頭玻璃。邊擦你邊默念 I clean the lens.，再掃一次條碼立刻秒讀成功！',
  'preset-16': '幫浦運轉聲音比平常悶一點，你決定直接換上新的濾芯避免跳機。你拿起備品對同事說 We replace the filter.，十分鐘就搞定回穩！',
  'preset-24': '早班忙碌的維修終於告一段落，你把所有數據整理成一份清楚的交接紀錄。送出表單時你跟搭檔說 We submit the log.，準時打卡下班！',
};

interface KeywordMicroStoryRule {
  keywords: string[];
  build: (en: string, zh: string) => string;
}

const KEYWORD_MICRO_STORY_RULES: KeywordMicroStoryRule[] = [
  // === 主題隔離層（釣魚／汽機車／電腦／美食／日常／多益優先於無塵室模板）===
  {
    keywords: ['fishing line', 'fishing', 'rod', 'reel', 'drag', 'lure', 'bait', 'bite', '釣魚', '釣線', '釣竿', '捲線器', '路亞'],
    build: (en) =>
      `週末清晨你來到海邊釣點，在釣具店剛配好全新捲線器與碳纖竿，下竿前你拉緊釣線確認沒有毛邊。你轉頭對身旁釣友笑著說 ${en}，裝備確認到位就等大魚上鉤！`,
  },
  {
    keywords: ['motorcycle', 'scooter', 'helmet', 'chain', '重機', '機車', '安全帽', '鏈條', '跑山'],
    build: (en) =>
      `假日一早準備騎重機出門跑山，出發前你在車庫繞車巡檢一圈確認鏈條、煞車與安全帽扣環。你拍拍車友肩膀說 ${en}，確認車況滿分就能安心上路！`,
  },
  {
    keywords: ['tire', 'brake', 'oil change', 'parking', 'highway', '汽車', '輪胎', '胎壓', '煞車', '保養廠'],
    build: (en) =>
      `長途出遊前你把愛車開進保養廠快速檢查胎壓與煞車皮，師傅拿著胎壓計走過來跟你對焦。你很自然地說出 ${en}，把安全細節顧好開起來最安心！`,
  },
  {
    keywords: ['laptop', 'wifi', 'wi-fi', 'password', 'keyboard', 'mouse', 'restart pc', '電腦', '筆電', '密碼', '滑鼠'],
    build: (en) =>
      `在家整理新筆電或幫朋友排除網路問題時，螢幕跳出連線提示需要一步步確認。你一邊操作鍵盤一邊說 ${en}，幾秒鐘就把電腦設定搞定！`,
  },
  {
    keywords: ['night market', 'crispy', 'spicy', 'steak', 'noodles', 'iced tea', 'menu', 'food', '夜市', '美食', '點餐', '牛排', '雞排'],
    build: (en) =>
      `晚上逛熱鬧的夜市或和朋友聚餐，香氣四溢的攤位前正好有外國朋友好奇詢問餐點。你大方微笑說出 ${en}，輕鬆點餐聊天零壓力！`,
  },
  {
    keywords: ['toeic', 'salary', 'raise', 'interview', 'meeting', 'schedule', 'deadline', '多益', '加薪', '職場'],
    build: (en) =>
      `跨部門線上會議剛開始，主管快速確認本週進度與排程細節。你從容不迫地說出 ${en}，一句道地簡潔的職場英文立刻展現專業度！`,
  },
  // === 半導體與無塵室專屬情境 ===
  {
    keywords: ['jump sensor', 'jump'],
    build: (en) =>
      `凌晨機台突然亮紅燈警報，你拿著手電筒走近一看發現有跳片跡象。你立刻對搭檔喊出 ${en}，5 分鐘就順利排除跳片危機！`,
  },
  {
    keywords: ['purge', 'n2', 'nitrogen'],
    build: (en) =>
      `腔體剛完成檢修，開閥前必須先用氮氣把管路徹底吹掃乾淨。你戴好手套盯著流量計說 ${en}，安全確認完成就能準備抽真空！`,
  },
  {
    keywords: ['vacuum', 'leak', 'pressure'],
    build: (en) =>
      `夜班巡檢時真空曲線突然往上飄，整個機台區都緊張起來。你立刻拿起測漏工具喊出 ${en}，很快就在接頭處抓到細微漏氣！`,
  },
  {
    keywords: ['aoi', 'optical', 'lens', 'focus', 'light', 'illumination', 'camera'],
    build: (en) =>
      `光學檢測畫面突然變得霧霧的，連續兩片都跳出對焦警告。你站在機台前對夥伴說 ${en}，調完光源和鏡頭後影像立刻清晰銳利！`,
  },
  {
    keywords: ['substrate', 'bump', 'underfill', 'golden sample'],
    build: (en) =>
      `換完新批次前為了確認檢測標準沒有跑掉，你拿出標準樣品準備驗證。你邊點畫面邊說 ${en}，數據完美落點讓良率超放心！`,
  },
  {
    keywords: ['sucker', 'roller', 'jig', 'clamp', 'foup', 'arm', 'robot', 'wafer'],
    build: (en) =>
      `傳送軌道發出輕微異音，你馬上暫停進片蹲下來檢查機構夾爪位置。你對身旁同事說 ${en}，微調定位後傳片又滑順如新！`,
  },
  {
    keywords: ['align', 'calibrate', 'calibration'],
    build: (en) =>
      `剛換上新零件，第一片試跑的座標偏了半格。你打開校正畫面笑著對夥伴說 ${en}，三分鐘就讓機台回到出廠級精準度！`,
  },
  {
    keywords: ['sensor', 'plc', 'interlock', 'reset', 'alarm', 'error'],
    build: (en) =>
      `無塵室機台突然響起蜂鳴聲，螢幕亮起紅底警報提示。你不慌不忙走上前說 ${en}，照步驟查清訊號馬上解除警報！`,
  },
  {
    keywords: ['filter', 'clean', 'wipe', 'dust', 'particle'],
    build: (en) =>
      `落塵監測數值比昨天高了一格，你拿起無塵拭紙與酒精準備做重點清潔。你邊動作邊默念 ${en}，清理完粒子數立刻降回綠區！`,
  },
  {
    keywords: ['valve', 'gas', 'mfc', 'flow', 'pipe', 'line'],
    build: (en) =>
      `氣體流量數值在螢幕上微微抖動，製程同事急著問要不要暫停。你走進氣體盤櫃冷靜說 ${en}，調整閥門後曲線立刻拉成一條直線！`,
  },
  {
    keywords: ['pump', 'motor', 'fan', 'power', 'cable', 'heater', 'temp'],
    build: (en) =>
      `巡檢機房時你察覺機台溫度與運轉聲跟平常不太一樣。你馬上打開檢查蓋並回報 ${en}，提早抓出隱患避免半夜緊急跳機！`,
  },
  {
    keywords: ['log', 'report', 'shift', 'handover', 'pm', 'note', 'status', 'lot', 'qa', 'release'],
    build: (en) =>
      `早晚班交接前十分鐘，大家圍在機台看板前快速核對今天的重點。你清楚俐落地說出 ${en}，讓下一班同事一秒掌握全場狀態！`,
  },
  {
    keywords: ['slowly', 'repeat', 'spec', 'spare', 'part', 'help', 'photo', 'cause', 'confirm', 'together'],
    build: (en) =>
      `線上技術支援剛接通，面對國外工程師你深吸一口氣保持鎮定。你自然說出 ${en}，對方立刻聽懂並順利推進問題解法！`,
  },
  {
    keywords: ['coffee', 'traffic', 'break', 'lunch', 'dinner', 'raining', 'home', 'rest', 'work'],
    build: (en) =>
      `結束一段緊繃的無塵室工作，你和同事在休息區輕鬆聊起今天的小插曲。你笑著脫口而出 ${en}，英文就這樣自然融入每天的生活！`,
  },
];

/**
 * 取得任何單元或子句型的 2 句「📖 現場小故事」（保證永不為空、安全防呆）
 */
export function getLessonMicroStory(
  lesson: Lesson | null | undefined,
  activeSentence?: { english?: string; chinese?: string; microStory?: string } | null
): string {
  const sentenceExplicit = String(activeSentence?.microStory ?? '').trim();
  if (sentenceExplicit) return sentenceExplicit;

  const lessonExplicit = String(lesson?.micro_story ?? '').trim();
  const activeEn = String(activeSentence?.english ?? lesson?.english_sentence ?? '').trim();
  const baseEn = String(lesson?.english_sentence ?? '').trim();

  // 若為句型 1 或相同主句，優先使用單元自帶的專屬現場小故事
  if (lessonExplicit && (!activeEn || activeEn.toLowerCase() === baseEn.toLowerCase())) {
    return lessonExplicit;
  }

  const lessonId = String(lesson?.id ?? '');
  if (
    lessonId &&
    EXACT_ID_MICRO_STORIES[lessonId] &&
    (!activeEn || activeEn.toLowerCase() === baseEn.toLowerCase())
  ) {
    return EXACT_ID_MICRO_STORIES[lessonId];
  }

  const cleanEn = activeEn || baseEn || 'Check the tool.';
  const cleanZh = String(activeSentence?.chinese ?? lesson?.chinese_translation ?? '').trim();
  const searchPool = `${cleanEn} ${String(lesson?.scenario ?? '')} ${cleanZh}`.toLowerCase();

  for (const rule of KEYWORD_MICRO_STORY_RULES) {
    if (rule.keywords.some((kw) => searchPool.includes(kw))) {
      return rule.build(cleanEn, cleanZh);
    }
  }

  // Fallback vivid 2-sentence story (respects non-fab topics so daily/life units never get cleanroom copy)
  const shortScenario = String(lesson?.scenario ?? '')
    .replace(/^🎬\s*/g, '')
    .replace(/【[^】]*】/g, '')
    .replace(/^情境[:：]?\s*/g, '')
    .trim();

  const isNonFabCategory =
    lesson?.category === 'daily' ||
    /(生活|日常|釣魚|重機|汽車|美食|夜市|電腦|多益|旅遊|咖啡|餐廳)/.test(searchPool);

  if (isNonFabCategory) {
    if (shortScenario) {
      return `在「${shortScenario}」的生活場景裡，你正需要自然流暢地開口回應對方。你輕鬆說出 ${cleanEn}，馬上就能把話接得順又道地！`;
    }
    return `日常生活中遇到需要用英文表達的瞬間，你放慢語速自信開口。你自然說出 ${cleanEn}，短短一句就能跟對方順暢對話！`;
  }

  if (shortScenario) {
    return `無塵室現場正遇到「${shortScenario}」的關鍵時刻，你走近機台確認細節。你果斷開口說出 ${cleanEn}，馬上和搭檔同步完成處理！`;
  }

  return `無塵室巡檢中遇到需要即時溝通的狀況，你冷靜看著機台與夥伴對焦。你自信地說出 ${cleanEn}，短短一句就讓現場動作完全到位！`;
}
