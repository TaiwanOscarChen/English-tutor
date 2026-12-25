/**
 * Bilingual Active-Usage Bridge Engine (FSE Studio)
 * 四大免背硬翻譯中英文活用引擎：
 * 1. 中英混血過渡句（Code-Switching Bridge）：中文 → 工程師日常混講 → 全英文
 * 2. 一字雙世界活用（廠區＋生活對照）：48 個核心高頻詞彙雙場景活用
 * 3. 一句三語氣中文對照（熟同事超短版 / 標準現場版 / 主管原廠禮貌版）
 * 4. 台式直譯防踩雷（Chinglish Alert）：28 條台灣工程師最常踩雷直譯提醒
 */

export interface SentenceSvoComponents {
  subject?: string;
  action?: string;
  bridge?: string;
  object?: string;
}

export interface CodeSwitchingBridge {
  zh: string;
  hybrid: string;
  en: string;
}

export interface DualWorldWordUsage {
  word: string;
  zhCore: string;
  fab: {
    en: string;
    zh: string;
  };
  life: {
    en: string;
    zh: string;
  };
}

export interface ThreeToneVariant {
  id: 'casual' | 'standard' | 'polite';
  badge: string;
  toneNote: string;
  english: string;
  chinese: string;
}

export interface ChinglishAlertItem {
  id: string;
  keywords: string[];
  wrongEn: string;
  rightEn: string;
  tipZh: string;
}

function stripAnnotations(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/\s*[\(（\[【\{][^\)）\]\}]*[\)）\]\}]/g, '')
    .replace(/[\u4e00-\u9fa5]/g, '')
    .replace(/[^\w\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanSentence(raw: string): string {
  return String(raw || '').replace(/\s+/g, ' ').trim();
}

function ensurePeriod(s: string): string {
  const trimmed = cleanSentence(s).replace(/[.!?]+$/, '');
  return trimmed ? `${trimmed}.` : '';
}

function lowerFirstExceptI(s: string): string {
  const trimmed = cleanSentence(s);
  if (!trimmed) return '';
  if (/^I(\b|')/.test(trimmed)) return trimmed;
  if (/^[A-Z0-9]{2,}\b/.test(trimmed)) return trimmed; // preserve acronyms like FOUP, PM, QA, C4, N2
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function capitalizeFirst(s: string): string {
  const trimmed = cleanSentence(s);
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

// ============================================================================
// 1. 中英混血過渡句（Code-Switching Bridge）
// ============================================================================

const VERB_HYBRID_PATTERNS: Array<{ re: RegExp; make: (obj: string) => string }> = [
  { re: /^(check|inspect|verify)$/i, make: (o) => `幫我 check 一下 ${o}` },
  { re: /^(clean|wipe)$/i, make: (o) => `先把 ${o} clean 一下` },
  { re: /^(tune|adjust|calibrate)$/i, make: (o) => `我們來 tune 一下 ${o}` },
  { re: /^(purge|flush)$/i, make: (o) => `先把 ${o} purge 乾淨` },
  { re: /^(align|center)$/i, make: (o) => `記得先 align 好 ${o}` },
  { re: /^(reset|restart|reboot)$/i, make: (o) => `直接把 ${o} reset 看看` },
  { re: /^(replace|swap|change)$/i, make: (o) => `我們直接 swap 新的 ${o}` },
  { re: /^(tighten|lock|clamp)$/i, make: (o) => `幫我把 ${o} 鎖緊 lock 住` },
  { re: /^(hold|pause|stop)$/i, make: (o) => `先 hold 住 ${o} 別動` },
  { re: /^(start|run|load)$/i, make: (o) => `可以開始 run ${o} 了` },
  { re: /^(test|scan)$/i, make: (o) => `先 test 一下 ${o} 看看` },
  { re: /^(open)$/i, make: (o) => `幫我 open ${o} 檢查一下` },
  { re: /^(close|shut)$/i, make: (o) => `確認後就把 ${o} close 起來` },
  { re: /^(fix|repair)$/i, make: (o) => `我們先去 fix ${o}` },
  { re: /^(log|record|report|save|export)$/i, make: (o) => `記得把 ${o} log 下來` },
  { re: /^(read|show)$/i, make: (o) => `幫我看一下這個 ${o}` },
];

export function buildCodeSwitchingBridge(
  english: string,
  chinese: string,
  components?: SentenceSvoComponents
): CodeSwitchingBridge {
  const en = cleanSentence(english);
  const zh = cleanSentence(chinese).replace(/[。！？]+$/, '') || '現場實戰句型';

  const rawAction = stripAnnotations(components?.action);
  const rawObject = stripAnnotations(components?.object);
  const rawSubject = stripAnnotations(components?.subject);

  const tokens = en
    .replace(/[.,!?;:]+$/g, '')
    .split(/\s+/)
    .filter(Boolean);

  const coreVerb = (rawAction.split(/\s+/)[0] || tokens[0] || '').replace(/[^a-zA-Z-]/g, '');
  const objPhrase = (rawObject || tokens.slice(Math.min(2, tokens.length - 1)).join(' '))
    .replace(/^(the|a|an)\s+/i, '')
    .trim();

  // Case A: Linking / Status sentences ("The chamber is ready.", "The pump is too hot.", "Pressure is low.")
  const isBeMatch = en.match(/^(.+?)\s+(is|are|looks?|stays?|feels?)\s+(.+?)[.!?]?$/i);
  if (isBeMatch) {
    const subjClean = isBeMatch[1].replace(/^(the|a|an)\s+/i, '').trim();
    const stateClean = isBeMatch[3].trim();
    const hybrid = `目前 ${subjClean} 已經 ${stateClean} 了`;
    return { zh, hybrid, en };
  }

  // Case B: "We have a leak." / "There is ..."
  const haveMatch = en.match(/^(?:we|i|it|the\s+\w+)\s+(?:have|has|need|needs)\s+(.+?)[.!?]?$/i);
  if (haveMatch) {
    const target = haveMatch[1].replace(/^(a|an|the)\s+/i, '').trim();
    const isNeed = /\bneeds?\b/i.test(en);
    const hybrid = isNeed ? `現場這邊需要 ${target}` : `這邊抓到一個 ${target}`;
    return { zh, hybrid, en };
  }

  // Case C: Polite request ("Please speak more slowly.", "Please hold this lot.")
  const pleaseMatch = en.match(/^please\s+([a-zA-Z]+)\s+(.+?)[.!?]?$/i);
  if (pleaseMatch) {
    const v = pleaseMatch[1].toLowerCase();
    const rest = pleaseMatch[2].replace(/^(the|this|that)\s+/i, '').trim();
    const hybrid = `麻煩先 ${v} 一下 ${rest}`;
    return { zh, hybrid, en };
  }

  // Case D: Action + Object patterns (Imperative or "I/We + verb + object")
  if (coreVerb && objPhrase) {
    const matchedPattern = VERB_HYBRID_PATTERNS.find((p) => p.re.test(coreVerb));
    if (matchedPattern) {
      let hybrid = matchedPattern.make(objPhrase);
      if (/^i$/i.test(rawSubject)) {
        hybrid = `我先去 ${coreVerb.toLowerCase()} 一下 ${objPhrase}`;
      } else if (/^we$/i.test(rawSubject)) {
        hybrid = `我們先 ${coreVerb.toLowerCase()} 一下 ${objPhrase}`;
      }
      return { zh, hybrid, en };
    }
    const prefix = /^i$/i.test(rawSubject)
      ? '我先'
      : /^we$/i.test(rawSubject)
      ? '我們先'
      : '幫我';
    return {
      zh,
      hybrid: `${prefix} ${coreVerb.toLowerCase()} 一下 ${objPhrase}`,
      en,
    };
  }

  // Smart fallback preserving key English words inside natural Mandarin
  const keyWords = tokens
    .filter((t) => t.length >= 3 && !/^(the|and|for|with|this|that|our|your)$/i.test(t))
    .slice(0, 2)
    .join(' ');
  return {
    zh,
    hybrid: keyWords ? `現場先處理 ${keyWords} 這段` : `現場直接講 ${en}`,
    en,
  };
}

// ============================================================================
// 2. 一字雙世界活用（廠區＋生活對照：48 個高頻核心字）
// ============================================================================

export const DUAL_WORLD_VOCAB_LIST: DualWorldWordUsage[] = [
  {
    word: 'check',
    zhCore: '檢查／確認',
    fab: { en: 'Check the vacuum gauge.', zh: '檢查真空計數值。' },
    life: { en: 'Check the bill, please.', zh: '麻煩幫我確認一下帳單。' },
  },
  {
    word: 'line',
    zhCore: '產線／排隊／路線',
    fab: { en: 'The line is running well.', zh: '產線目前運轉很順。' },
    life: { en: 'Stand in line for coffee.', zh: '排隊買咖啡。' },
  },
  {
    word: 'light',
    zhCore: '光源／燈光／輕的',
    fab: { en: 'Tune the light source first.', zh: '先微調光學光源。' },
    life: { en: 'Turn off the light before sleep.', zh: '睡前記得關燈。' },
  },
  {
    word: 'hold',
    zhCore: '暫停扣留／拿住／稍等',
    fab: { en: 'Please hold this wafer lot.', zh: '請先暫停扣留這批晶圓。' },
    life: { en: 'Hold my phone for a second.', zh: '幫我拿一下手機。' },
  },
  {
    word: 'purge',
    zhCore: '吹掃排氣／清空',
    fab: { en: 'Purge the chamber with N2.', zh: '用氮氣吹掃腔體。' },
    life: { en: 'Purge old files from the laptop.', zh: '把筆電裡的舊檔案清乾淨。' },
  },
  {
    word: 'clean',
    zhCore: '清潔／乾淨',
    fab: { en: 'Clean the optical lens gently.', zh: '輕輕清潔光學鏡頭。' },
    life: { en: 'Clean the desk after dinner.', zh: '吃完飯把桌子擦乾淨。' },
  },
  {
    word: 'open',
    zhCore: '打開／開啟／營業中',
    fab: { en: 'Open the chamber door slowly.', zh: '慢慢打開腔體門。' },
    life: { en: 'Is the coffee shop still open?', zh: '咖啡店現在還有開嗎？' },
  },
  {
    word: 'close',
    zhCore: '關閉／靠近',
    fab: { en: 'Close the safety cover now.', zh: '立刻關上安全護蓋。' },
    life: { en: 'Close the window, it is cold.', zh: '關一下窗戶，有點冷。' },
  },
  {
    word: 'change',
    zhCore: '更換／改變／零錢',
    fab: { en: 'Change the worn O-ring today.', zh: '今天換掉磨損的 O 型環。' },
    life: { en: 'Keep the change, thank you.', zh: '不用找零了，謝謝。' },
  },
  {
    word: 'test',
    zhCore: '測試／檢驗',
    fab: { en: 'I test the jump sensor.', zh: '我測試跳晶感測器。' },
    life: { en: 'Test the mic before the call.', zh: '開會前先測一下麥克風。' },
  },
  {
    word: 'set',
    zhCore: '設定／放置／一套',
    fab: { en: 'Set the pressure to target.', zh: '把壓力設定到目標值。' },
    life: { en: 'Set an alarm for six AM.', zh: '設一個早上六點的鬧鐘。' },
  },
  {
    word: 'run',
    zhCore: '運轉執行／跑步',
    fab: { en: 'Run the auto alignment recipe.', zh: '執行自動對位程式。' },
    life: { en: 'I run in the park after work.', zh: '我下班後會去公園跑步。' },
  },
  {
    word: 'ready',
    zhCore: '就緒／準備好',
    fab: { en: 'The chamber is ready for production.', zh: '腔體已就緒可上線生產。' },
    life: { en: 'Are you ready for lunch?', zh: '準備好去吃午餐了嗎？' },
  },
  {
    word: 'fine',
    zhCore: '正常良好／微調／沒事',
    fab: { en: 'The signal looks fine now.', zh: '訊號現在看起來都正常。' },
    life: { en: 'I am fine, just a bit tired.', zh: '我沒事，只是有點累。' },
  },
  {
    word: 'hot',
    zhCore: '過熱／熱騰騰的',
    fab: { en: 'The vacuum pump is too hot.', zh: '真空幫浦溫度太高了。' },
    life: { en: 'I need a hot coffee now.', zh: '我現在需要一杯熱咖啡。' },
  },
  {
    word: 'reset',
    zhCore: '重置／歸零重來',
    fab: { en: 'Reset the error code first.', zh: '先重置這個錯誤代碼。' },
    life: { en: 'Reset the Wi-Fi router at home.', zh: '重開一下家裡的 Wi-Fi 分享器。' },
  },
  {
    word: 'tighten',
    zhCore: '鎖緊／拉緊',
    fab: { en: 'Tighten the loose flange valve.', zh: '鎖緊鬆掉的法蘭閥門。' },
    life: { en: 'Tighten your seat belt, please.', zh: '請繫緊你的安全帶。' },
  },
  {
    word: 'swap',
    zhCore: '對調／快速替換',
    fab: { en: 'Swap the dirty air filter.', zh: '換掉髒掉的空氣濾網。' },
    life: { en: 'Can we swap shifts this Friday?', zh: '這週五我們可以換班嗎？' },
  },
  {
    word: 'stop',
    zhCore: '停止／車站',
    fab: { en: 'Stop the wafer stage immediately.', zh: '立刻停止晶圓載台。' },
    life: { en: 'Get off at the next bus stop.', zh: '下一站公車站下車。' },
  },
  {
    word: 'start',
    zhCore: '啟動／開始',
    fab: { en: 'Start the warm-up sequence.', zh: '啟動暖機程序。' },
    life: { en: 'Let us start the meeting now.', zh: '我們現在開始開會吧。' },
  },
  {
    word: 'fix',
    zhCore: '修復／固定／搞定',
    fab: { en: 'We fixed the sensor drift.', zh: '我們修好了感測器飄移。' },
    life: { en: 'I need to fix my bike tire.', zh: '我得去補一下腳踏車輪胎。' },
  },
  {
    word: 'align',
    zhCore: '對位／對齊',
    fab: { en: 'Align the wafer notch carefully.', zh: '仔細對準晶圓缺口。' },
    life: { en: 'Let us align our weekend plan.', zh: '我們對齊一下週末行程吧。' },
  },
  {
    word: 'sensor',
    zhCore: '感測器／感應器',
    fab: { en: 'Clean the optical jump sensor.', zh: '清潔光學跳晶感測器。' },
    life: { en: 'The parking sensor is beeping.', zh: '倒車雷達感應器在逼逼叫了。' },
  },
  {
    word: 'alarm',
    zhCore: '警報／鬧鐘',
    fab: { en: 'Clear the vacuum alarm log.', zh: '清除真空警報紀錄。' },
    life: { en: 'My morning alarm woke me up.', zh: '早上的鬧鐘把我叫醒了。' },
  },
  {
    word: 'log',
    zhCore: '日誌紀錄／登入',
    fab: { en: 'Hand over the shift log.', zh: '交接班次日誌。' },
    life: { en: 'Log in to check your order.', zh: '登入查看你的訂單。' },
  },
  {
    word: 'report',
    zhCore: '回報／報告',
    fab: { en: 'Report the issue to the lead.', zh: '向組長回報這個異常。' },
    life: { en: 'Check the weather report tonight.', zh: '看一下今晚的天氣預報。' },
  },
  {
    word: 'part',
    zhCore: '零件／部分',
    fab: { en: 'We need a spare part today.', zh: '我們今天需要一個備用零件。' },
    life: { en: 'That is the best part of the movie.', zh: '那是這部電影最精彩的部分。' },
  },
  {
    word: 'tool',
    zhCore: '機台／工具',
    fab: { en: 'The inspection tool is back online.', zh: '檢測機台已經恢復上線了。' },
    life: { en: 'Bring a tool kit for camping.', zh: '露營記得帶一組工具箱。' },
  },
  {
    word: 'filter',
    zhCore: '濾網／過濾器／濾鏡',
    fab: { en: 'Replace the HEPA filter now.', zh: '現在更換 HEPA 濾網。' },
    life: { en: 'Change the water filter at home.', zh: '換一下家裡的淨水器濾心。' },
  },
  {
    word: 'water',
    zhCore: '冷卻水／飲用水',
    fab: { en: 'Check the cooling water flow.', zh: '檢查冷卻水流量。' },
    life: { en: 'Could I have a glass of water?', zh: '可以給我一杯水嗎？' },
  },
  {
    word: 'pressure',
    zhCore: '壓力／氣壓',
    fab: { en: 'Vacuum pressure is stable now.', zh: '現在真空壓力很穩定。' },
    life: { en: 'Do not put too much pressure on yourself.', zh: '別給自己太大壓力。' },
  },
  {
    word: 'power',
    zhCore: '電源／功率／電力',
    fab: { en: 'Check the main power supply.', zh: '檢查主電源供應器。' },
    life: { en: 'My phone is out of power.', zh: '我的手機快沒電了。' },
  },
  {
    word: 'switch',
    zhCore: '開關／切換',
    fab: { en: 'Flip the interlock switch safely.', zh: '安全切換安全連鎖開關。' },
    life: { en: 'Switch to silent mode in class.', zh: '上課記得切換靜音模式。' },
  },
  {
    word: 'file',
    zhCore: '檔案／文件',
    fab: { en: 'Show me the error log file.', zh: '給我看一下錯誤日誌檔。' },
    life: { en: 'Send me the photo file later.', zh: '晚點把照片檔案傳給我。' },
  },
  {
    word: 'screen',
    zhCore: '螢幕／畫面／篩檢',
    fab: { en: 'Check the alarm on the screen.', zh: '看螢幕上的警報訊息。' },
    life: { en: 'Lower your phone screen brightness.', zh: '把手機螢幕亮度調暗一點。' },
  },
  {
    word: 'break',
    zhCore: '休息／中斷／損壞',
    fab: { en: 'Do not break the fragile wafer.', zh: '小心別弄破脆弱的晶圓。' },
    life: { en: 'Let us take a ten-minute break.', zh: '我們休息十分鐘吧。' },
  },
  {
    word: 'shift',
    zhCore: '輪班／偏移／切換',
    fab: { en: 'See you on the night shift.', zh: '晚班見！' },
    life: { en: 'Shift your chair a little left.', zh: '把椅子往左邊移一點。' },
  },
  {
    word: 'order',
    zhCore: '順序／指令／點餐',
    fab: { en: 'Follow the PM check order.', zh: '照著保養檢查順序操作。' },
    life: { en: 'I want to order an iced latte.', zh: '我想點一杯冰拿鐵。' },
  },
  {
    word: 'pass',
    zhCore: '通過測試／遞給',
    fab: { en: 'The wafer passed QA check.', zh: '這片晶圓通過品保檢驗了。' },
    life: { en: 'Please pass me the soy sauce.', zh: '麻煩幫我遞一下醬油。' },
  },
  {
    word: 'move',
    zhCore: '移動／搬動',
    fab: { en: 'Move the stage to home position.', zh: '把載台移回原點位置。' },
    life: { en: 'Can you move your car a bit?', zh: '可以幫我移一下車嗎？' },
  },
  {
    word: 'save',
    zhCore: '存檔／省下',
    fab: { en: 'Save the calibration recipe now.', zh: '立刻儲存校正參數檔。' },
    life: { en: 'Save some pizza for me.', zh: '幫我留幾片披薩。' },
  },
  {
    word: 'clear',
    zhCore: '清除／清楚的',
    fab: { en: 'Clear the fault before restart.', zh: '重啟前先清除故障碼。' },
    life: { en: 'The sky is super clear today.', zh: '今天天空超晴朗乾淨。' },
  },
  {
    word: 'cover',
    zhCore: '護蓋／代班／涵蓋',
    fab: { en: 'Lock the top safety cover.', zh: '鎖好頂部安全護蓋。' },
    life: { en: 'Can you cover my shift tomorrow?', zh: '明天你可以幫我代班嗎？' },
  },
  {
    word: 'drop',
    zhCore: '下降／掉落／順道送',
    fab: { en: 'Pressure dropped in chamber two.', zh: '二號腔體壓力下降了。' },
    life: { en: 'Drop me off at the MRT station.', zh: '放我在捷運站下車就好。' },
  },
  {
    word: 'pick',
    zhCore: '夾取／挑選／接送',
    fab: { en: 'The robot picks the wafer smoothly.', zh: '機械手臂平順夾取晶圓。' },
    life: { en: 'Pick up some milk on the way home.', zh: '回家路上順便買瓶牛奶。' },
  },
  {
    word: 'wait',
    zhCore: '等待／稍候',
    fab: { en: 'Wait for the QA sign-off.', zh: '等待品保人員簽核。' },
    life: { en: 'Wait for me at the front gate.', zh: '在大門口等我一下。' },
  },
  {
    word: 'slow',
    zhCore: '慢速／放慢',
    fab: { en: 'Please speak more slowly.', zh: '請說慢一點。' },
    life: { en: 'Traffic is really slow tonight.', zh: '今晚塞車開超慢。' },
  },
  {
    word: 'leak',
    zhCore: '洩漏／漏水／漏氣',
    fab: { en: 'We found a small vacuum leak.', zh: '我們找到一個微小的真空洩漏。' },
    life: { en: 'The kitchen pipe has a water leak.', zh: '廚房水管在漏水了。' },
  },
  {
    word: 'tune',
    zhCore: '調校／微調／調音',
    fab: { en: 'Tune the top light before scan.', zh: '掃描前先微調上方光源亮度。' },
    life: { en: 'Tune the guitar before we play.', zh: '開彈前先幫吉他調一下音。' },
  },
];

const DUAL_WORLD_MAP: Map<string, DualWorldWordUsage> = new Map(
  DUAL_WORLD_VOCAB_LIST.map((item) => [item.word.toLowerCase(), item])
);

const LEMMA_ALIASES: Record<string, string> = {
  checks: 'check', checked: 'check', checking: 'check',
  lines: 'line',
  lights: 'light', lighting: 'light',
  holds: 'hold', holding: 'hold', held: 'hold',
  purges: 'purge', purged: 'purge', purging: 'purge',
  cleans: 'clean', cleaned: 'clean', cleaning: 'clean',
  opens: 'open', opened: 'open', opening: 'open',
  closes: 'close', closed: 'close', closing: 'close',
  changes: 'change', changed: 'change', changing: 'change',
  tests: 'test', tested: 'test', testing: 'test',
  sets: 'set', setting: 'set',
  runs: 'run', running: 'run', ran: 'run',
  resets: 'reset', resetting: 'reset',
  tightens: 'tighten', tightened: 'tighten', tightening: 'tighten',
  swaps: 'swap', swapped: 'swap', swapping: 'swap',
  stops: 'stop', stopped: 'stop', stopping: 'stop',
  starts: 'start', started: 'start', starting: 'start',
  fixes: 'fix', fixed: 'fix', fixing: 'fix',
  aligns: 'align', aligned: 'align', aligning: 'align', alignment: 'align',
  sensors: 'sensor',
  alarms: 'alarm',
  logs: 'log', logged: 'log', logging: 'log',
  reports: 'report', reported: 'report', reporting: 'report',
  parts: 'part',
  tools: 'tool',
  filters: 'filter',
  pressures: 'pressure',
  switches: 'switch', switched: 'switch', switching: 'switch',
  files: 'file',
  screens: 'screen',
  breaks: 'break', broken: 'break', broke: 'break',
  shifts: 'shift',
  orders: 'order', ordered: 'order',
  passes: 'pass', passed: 'pass', passing: 'pass',
  moves: 'move', moved: 'move', moving: 'move',
  saves: 'save', saved: 'save', saving: 'save',
  clears: 'clear', cleared: 'clear', clearing: 'clear',
  covers: 'cover', covered: 'cover',
  drops: 'drop', dropped: 'drop', dropping: 'drop',
  picks: 'pick', picked: 'pick', picking: 'pick',
  waits: 'wait', waited: 'wait', waiting: 'wait',
  slowly: 'slow', slower: 'slow',
  leaks: 'leak', leaked: 'leak', leaking: 'leak',
  hotter: 'hot', overheat: 'hot',
  replace: 'swap', replaced: 'swap', replacing: 'swap',
  inspect: 'check', inspected: 'check', inspection: 'check',
  verify: 'check', verified: 'check',
  tunes: 'tune', tuned: 'tune', tuning: 'tune', adjust: 'align', calibrate: 'align',
};

export function getDualWorldWordUsage(rawWord?: string): DualWorldWordUsage | null {
  if (!rawWord) return null;
  const cleaned = rawWord
    .replace(/\s*[\(（][^\)）]*[\)）]/g, '')
    .replace(/^[^a-zA-Z0-9-]+|[^a-zA-Z0-9-]+$/g, '')
    .trim()
    .toLowerCase();
  if (!cleaned) return null;

  const direct = DUAL_WORLD_MAP.get(cleaned);
  if (direct) return direct;

  const alias = LEMMA_ALIASES[cleaned];
  if (alias && DUAL_WORLD_MAP.has(alias)) {
    return DUAL_WORLD_MAP.get(alias) || null;
  }

  // Multi-word phrase check (e.g. "jump sensor" -> "sensor", "vacuum leak" -> "leak")
  if (cleaned.includes(' ')) {
    const parts = cleaned.split(/\s+/).reverse();
    for (const part of parts) {
      const pClean = part.replace(/[^a-z-]/g, '');
      if (DUAL_WORLD_MAP.has(pClean)) return DUAL_WORLD_MAP.get(pClean) || null;
      if (LEMMA_ALIASES[pClean] && DUAL_WORLD_MAP.has(LEMMA_ALIASES[pClean])) {
        return DUAL_WORLD_MAP.get(LEMMA_ALIASES[pClean]) || null;
      }
    }
  }

  return null;
}

// ============================================================================
// 3. 一句三語氣中文對照（熟同事超短版 / 標準現場版 / 主管原廠禮貌版）
// ============================================================================

export function buildThreeToneVariants(
  english: string,
  chinese: string,
  components?: SentenceSvoComponents
): ThreeToneVariant[] {
  const standardEn = ensurePeriod(english);
  const standardZh = cleanSentence(chinese).replace(/[。！？]+$/, '') || '標準現場說法';
  const bodyNoPunct = standardEn.replace(/[.!?]+$/, '');

  const rawAction = stripAnnotations(components?.action);
  const rawObject = stripAnnotations(components?.object);

  const isQuestion = /\?$/.test(cleanSentence(english));
  const startsWithPlease = /^please\s+/i.test(bodyNoPunct);
  const isFirstPersonAction = /^(i|we)\s+(?!am\b|are\b|have\b|need\b)([a-zA-Z]+)\s+(.+)$/i.exec(bodyNoPunct);
  const isBeStatus = /^(.+?)\s+(is|are|looks?|stays?)\s+(.+)$/i.exec(bodyNoPunct);
  const isImperative =
    !isQuestion &&
    !isBeStatus &&
    !isFirstPersonAction &&
    !/^(i|we|you|he|she|it|they|this|that|there|the|my|our)\b/i.test(bodyNoPunct);

  let casualEn = standardEn;
  let casualZh = `${standardZh}一下。`;
  let politeEn = standardEn;
  let politeZh = `麻煩您，${standardZh}。`;

  if (startsWithPlease) {
    const core = bodyNoPunct.replace(/^please\s+/i, '').trim();
    casualEn = ensurePeriod(capitalizeFirst(core));
    casualZh = `${standardZh.replace(/^請先?|^麻煩/, '')}一下。`;
    politeEn = `Could you please ${lowerFirstExceptI(core)}?`;
    politeZh = `不好意思，方便幫我${standardZh.replace(/^請先?|^麻煩/, '')}嗎？`;
  } else if (isImperative) {
    const words = bodyNoPunct.split(/\s+/).filter(Boolean);
    if (words.length >= 4 && rawAction && rawObject) {
      const objWords = rawObject.split(/\s+/).filter(Boolean);
      const shortObj = objWords.length > 1 ? objWords[objWords.length - 1] : objWords[0];
      casualEn = ensurePeriod(`${capitalizeFirst(rawAction.split(/\s+/)[0])} the ${shortObj}`);
    } else {
      casualEn = standardEn;
    }
    casualZh = `先${standardZh.replace(/^請先?/, '')}一下。`;
    politeEn = `Could you ${lowerFirstExceptI(bodyNoPunct)}?`;
    politeZh = `方便幫我${standardZh.replace(/^請先?/, '')}嗎？`;
  } else if (isFirstPersonAction) {
    const verb = isFirstPersonAction[2];
    const rest = isFirstPersonAction[3];
    casualEn = ensurePeriod(`${capitalizeFirst(verb)} ${rest}`);
    casualZh = `先${standardZh.replace(/^我們?先?/, '')}。`;
    politeEn = `Let me ${lowerFirstExceptI(verb)} ${rest} for you.`;
    politeZh = `這邊由我來${standardZh.replace(/^我們?先?/, '')}，請放心。`;
  } else if (isBeStatus) {
    const subj = isBeStatus[1].replace(/^the\s+/i, '').trim();
    const state = isBeStatus[3].trim();
    casualEn = ensurePeriod(`${capitalizeFirst(subj)} — ${state}`);
    casualZh = `${standardZh.replace(/目前|已經/g, '')}喔！`;
    politeEn = `Just to update you, ${lowerFirstExceptI(bodyNoPunct)}.`;
    politeZh = `跟您回報一下，${standardZh}。`;
  } else if (isQuestion) {
    casualEn = cleanSentence(english);
    casualZh = `${standardZh}？`;
    politeEn = `Excuse me, ${lowerFirstExceptI(cleanSentence(english))}`;
    politeZh = `不好意思請問一下，${standardZh}？`;
  } else {
    casualEn = standardEn;
    casualZh = `${standardZh}喔。`;
    politeEn = `Just a quick note: ${lowerFirstExceptI(bodyNoPunct)}.`;
    politeZh = `跟您同步一下，${standardZh}。`;
  }

  return [
    {
      id: 'casual',
      badge: '熟同事超短版',
      toneNote: '機台旁快速口語',
      english: casualEn,
      chinese: casualZh,
    },
    {
      id: 'standard',
      badge: '標準現場版',
      toneNote: '交接最萬用',
      english: standardEn,
      chinese: `${standardZh}。`,
    },
    {
      id: 'polite',
      badge: '主管／原廠禮貌版',
      toneNote: '對外籍工程師／主管',
      english: politeEn,
      chinese: politeZh,
    },
  ];
}

// ============================================================================
// 4. ⚠️ 台式直譯防踩雷（Chinglish Alert — 28 條實戰雷區）
// ============================================================================

export const CHINGLISH_ALERT_BANK: ChinglishAlertItem[] = [
  {
    id: 'open-light',
    keywords: ['light', 'lamp', 'source', 'optical', 'laser', 'open'],
    wrongEn: 'Open the light',
    rightEn: 'Turn on the light',
    tipZh: '開燈／開光源用 turn on，open 只用於打開門蓋。',
  },
  {
    id: 'close-tool',
    keywords: ['close', 'power', 'pump', 'machine', 'tool', 'switch'],
    wrongEn: 'Close the machine',
    rightEn: 'Turn off / Shut down the tool',
    tipZh: '關機台／關電源要講 turn off 或 shut down，不要用 close。',
  },
  {
    id: 'check-see-see',
    keywords: ['check', 'inspect', 'verify', 'sensor', 'gauge'],
    wrongEn: 'Let me see see',
    rightEn: 'Let me check',
    tipZh: '「讓我看看」直接講 Let me check 或 Let me take a look。',
  },
  {
    id: 'have-a-leak',
    keywords: ['leak', 'vacuum', 'valve', 'pressure', 'chamber', 'alarm'],
    wrongEn: 'Have a leak here',
    rightEn: 'There is a leak / We have a leak',
    tipZh: '英文不能漏掉主詞，要補上 There is 或 We have。',
  },
  {
    id: 'very-tired',
    keywords: ['tired', 'hot', 'cold', 'ready', 'fine', 'good', 'busy', 'low', 'high', 'stable'],
    wrongEn: 'The pump very hot',
    rightEn: 'The pump is too hot',
    tipZh: '形容詞前一定要加 be 動詞 (is / are / am)，不能直接接 very。',
  },
  {
    id: 'wait-me',
    keywords: ['wait', 'qa', 'hold', 'lot', 'shift'],
    wrongEn: 'Wait me a second',
    rightEn: 'Wait for me a second',
    tipZh: '等人或等某件事要加介系詞 for：wait for the QA check。',
  },
  {
    id: 'speak-slowly',
    keywords: ['speak', 'slow', 'slowly', 'repeat', 'say', 'again'],
    wrongEn: 'Repeat again, please',
    rightEn: 'Could you say that again?',
    tipZh: 'repeat 本身就有「再一次」的意思，後面別再加 again。',
  },
  {
    id: 'look-screen',
    keywords: ['screen', 'log', 'file', 'spec', 'data', 'monitor', 'show'],
    wrongEn: 'Look the screen',
    rightEn: 'Look at the screen',
    tipZh: 'look 後面接物件要補 at；或直接用 Check the screen 更道地。',
  },
  {
    id: 'replace-swap',
    keywords: ['replace', 'swap', 'change', 'filter', 'part', 'spare', 'ring'],
    wrongEn: 'Change a new filter',
    rightEn: 'Replace / Swap the filter',
    tipZh: '「換一個新的零件」用 replace / swap the filter 最像原廠工程師。',
  },
  {
    id: 'purge-clean',
    keywords: ['purge', 'clean', 'wipe', 'dust', 'lens', 'wafer'],
    wrongEn: 'Clean it very clean',
    rightEn: 'Clean it thoroughly',
    tipZh: '「清乾淨」不要重複 clean，改用 thoroughly 或 completely。',
  },
  {
    id: 'align-tune',
    keywords: ['align', 'tune', 'adjust', 'calibrate', 'stage', 'notch', 'pad', 'bump'],
    wrongEn: 'Adjust it more good',
    rightEn: 'Fine-tune / Align it better',
    tipZh: '「調好一點」用 better 或 fine-tune，不要直譯 more good。',
  },
  {
    id: 'reset-error',
    keywords: ['reset', 'error', 'code', 'fault', 'clear', 'reboot'],
    wrongEn: 'Open again the tool',
    rightEn: 'Restart / Reset the tool',
    tipZh: '「重開機」直接講 restart 或 reset，不用 open again。',
  },
  {
    id: 'tighten-clamp',
    keywords: ['tighten', 'loose', 'clamp', 'foup', 'lock', 'bolt', 'cover'],
    wrongEn: 'Lock it more tight',
    rightEn: 'Tighten it up',
    tipZh: '「鎖緊一點」用動詞 tighten 最精準俐落。',
  },
  {
    id: 'handover-report',
    keywords: ['hand', 'handover', 'report', 'note', 'update', 'lead', 'engineer'],
    wrongEn: 'Report you the status',
    rightEn: 'Update you on the status',
    tipZh: 'report 後不直接接人，回報給主管講 update you 或 report to you。',
  },
  {
    id: 'thanks-help',
    keywords: ['thank', 'thanks', 'help', 'quick', 'support'],
    wrongEn: 'Very thanks your help',
    rightEn: 'Thanks for your quick help',
    tipZh: 'thank 是動詞不能接 very，講 Thanks a lot 或 Thank you very much。',
  },
  {
    id: 'discuss-about',
    keywords: ['discuss', 'talk', 'meeting', 'issue', 'problem'],
    wrongEn: 'Discuss about this issue',
    rightEn: 'Discuss this issue',
    tipZh: 'discuss 後直接加名詞，不需要多加 about。',
  },
  {
    id: 'return-back',
    keywords: ['return', 'back', 'home', 'origin', 'online'],
    wrongEn: 'Return back to home',
    rightEn: 'Return to home position',
    tipZh: 'return 本身就是「回去」，後面不用再加 back。',
  },
  {
    id: 'will-back',
    keywords: ['soon', 'minute', 'break', 'coffee', 'trip'],
    wrongEn: 'I will back soon',
    rightEn: 'I will be back soon',
    tipZh: 'back 是副詞，will 後面要補動詞 be：I will be back。',
  },
  {
    id: 'explain-me',
    keywords: ['explain', 'tell', 'teach', 'step', 'guide'],
    wrongEn: 'Explain me this step',
    rightEn: 'Explain this step to me',
    tipZh: 'explain 後面不能直接接人，要講 explain X to me。',
  },
  {
    id: 'listen-audio',
    keywords: ['listen', 'sound', 'noise', 'voice', 'audio'],
    wrongEn: 'Listen the pump sound',
    rightEn: 'Listen to the pump sound',
    tipZh: 'listen 後面接聽的對象一定要加 to。',
  },
  {
    id: 'how-to-say',
    keywords: ['how', 'mean', 'english', 'word'],
    wrongEn: 'How to say this in English?',
    rightEn: 'How do you say this in English?',
    tipZh: '問句需要助動詞 do you，講 How do you say...? 更自然。',
  },
  {
    id: 'cost-time',
    keywords: ['hour', 'time', 'long', 'take', 'finish'],
    wrongEn: 'It costs me 2 hours',
    rightEn: 'It takes me 2 hours',
    tipZh: '花「時間」用 take，花「金錢」才用 cost。',
  },
  {
    id: 'too-much',
    keywords: ['many', 'lot', 'wafer', 'wafers', 'errors', 'alarms'],
    wrongEn: 'Too much alarms',
    rightEn: 'Too many alarms',
    tipZh: '可數複數名詞 (alarms / wafers) 用 too many，不可數才用 too much。',
  },
  {
    id: 'help-favor',
    keywords: ['favor', 'assist', 'call', 'senior'],
    wrongEn: 'Give me a favor',
    rightEn: 'Do me a favor',
    tipZh: '「幫我一個忙」固定搭配是 do me a favor，不是 give。',
  },
  {
    id: 'boring-bored',
    keywords: ['feel', 'traffic', 'commute', 'drive'],
    wrongEn: 'I am boring in traffic',
    rightEn: 'I am bored in traffic',
    tipZh: '人覺得無聊用 -ed (bored)，事情很無聊才用 -ing (boring)。',
  },
  {
    id: 'i-have-go',
    keywords: ['done', 'finished', 'passed', 'complete', 'completed'],
    wrongEn: 'I have finish it',
    rightEn: 'I have finished it / It is done',
    tipZh: 'have 後面接過去分詞 (-ed)，口語最常直接說 It is done。',
  },
  {
    id: 'play-phone',
    keywords: ['phone', 'tablet', 'computer', 'pc', 'panel'],
    wrongEn: 'Play the panel',
    rightEn: 'Use / Operate the panel',
    tipZh: '操作手機或機台面板用 use / operate，不要直譯成 play。',
  },
  {
    id: 'eat-medicine',
    keywords: ['medicine', 'rest', 'water', 'lunch', 'dinner'],
    wrongEn: 'Eat some medicine',
    rightEn: 'Take some medicine',
    tipZh: '吃藥的英文固定用 take medicine，不用 eat。',
  },
];

export function matchChinglishAlert(
  english: string,
  chinese?: string,
  components?: SentenceSvoComponents
): ChinglishAlertItem {
  const haystack = `${english || ''} ${components?.action || ''} ${components?.object || ''} ${chinese || ''}`
    .toLowerCase();
  const words = new Set(haystack.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean));

  let bestItem: ChinglishAlertItem | null = null;
  let bestScore = 0;

  for (const item of CHINGLISH_ALERT_BANK) {
    let score = 0;
    for (const kw of item.keywords) {
      if (words.has(kw)) {
        score += 3;
      } else if (haystack.includes(kw)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  if (bestItem && bestScore > 0) {
    return bestItem;
  }

  // Deterministic relevant fallback by sentence hash so every lesson shows a crisp tip
  let hash = 0;
  for (let i = 0; i < haystack.length; i++) {
    hash = (hash * 31 + haystack.charCodeAt(i)) >>> 0;
  }
  return CHINGLISH_ALERT_BANK[hash % CHINGLISH_ALERT_BANK.length];
}
