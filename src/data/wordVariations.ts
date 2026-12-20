/**
 * 核心多義單字變身庫 (One Word, Multiple Meanings — 30 High-Frequency Polysemous Words)
 * 專為零基礎成人與晶圓廠 FSE 設計：
 * - 收錄 30 個高頻變身字（共 90 句 3–6 字超短句）
 * - 每句清楚標註詞性角色（動作 V / 東西 O / 形容詞）與場景（🏭 廠區 / ☕ 日常 / 🍽️ 餐廳 / 🚗 通勤）
 * - 支援自動詞形比對（如 running -> run、checked -> check、lights -> light）與 null-safe 防呆
 */

import type { ContentDomain } from '../types';

export type WordVariationRole = '動作 V' | '東西 O' | '形容詞';
export type WordVariationScene = '廠區' | '日常' | '餐廳' | '通勤';

export function getWordVariationDomain(scene: WordVariationScene, sentenceEn?: string): ContentDomain {
  if (scene === '廠區') return 'fab';
  if (sentenceEn && /\b(rod|reel|drag|lure|carbon|moto|tire|helmet|oil|garage)\b/i.test(sentenceEn)) {
    return 'hobby';
  }
  return 'life';
}

export interface WordVariationSentence {
  role: WordVariationRole;
  scene: WordVariationScene;
  meaningZh: string;
  en: string;
  zh: string;
  /** 駕車單字講堂純聽語音引導短語，例如「當動詞是檢查」或「在餐廳當名詞是帳單」 */
  audioLeadZh: string;
}

export interface WordVariationEntry {
  word: string;
  aliases?: string[];
  summaryZh: string;
  variations: [WordVariationSentence, WordVariationSentence, WordVariationSentence];
}

export const CORE_WORD_VARIATIONS: WordVariationEntry[] = [
  {
    word: 'check',
    aliases: ['checks', 'checking', 'checked'],
    summaryZh: '查驗動作 vs 餐廳帳單',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '檢查',
        en: 'Check the sensor.',
        zh: '檢查感測器。',
        audioLeadZh: '在廠區當動詞是檢查',
      },
      {
        role: '動作 V',
        scene: '日常',
        meaningZh: '看一下',
        en: 'Check your phone.',
        zh: '看一下手機。',
        audioLeadZh: '日常當動詞是看一下',
      },
      {
        role: '東西 O',
        scene: '餐廳',
        meaningZh: '帳單',
        en: 'The check, please.',
        zh: '請給我帳單。',
        audioLeadZh: '在餐廳當名詞是帳單',
      },
    ],
  },
  {
    word: 'light',
    aliases: ['lights', 'lighting', 'lit'],
    summaryZh: '釣竿輕軟調 vs 廠區光源 vs 清淡飲食',
    variations: [
      {
        role: '形容詞',
        scene: '日常',
        meaningZh: '輕量／軟調',
        en: 'This rod is light.',
        zh: '這支釣竿很輕（軟調）。',
        audioLeadZh: '逛釣具店當形容詞是輕量軟調',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '光源',
        en: 'Tune the light first.',
        zh: '先調整光源。',
        audioLeadZh: '在廠區當名詞是光源',
      },
      {
        role: '形容詞',
        scene: '餐廳',
        meaningZh: '清淡的',
        en: 'I want a light meal.',
        zh: '我想要清淡的一餐。',
        audioLeadZh: '在餐廳當形容詞是清淡的',
      },
    ],
  },
  {
    word: 'run',
    aliases: ['runs', 'running', 'ran'],
    summaryZh: '運轉跑貨 vs 跑步 vs 經營',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '運轉',
        en: 'Run the test now.',
        zh: '現在執行測試運轉。',
        audioLeadZh: '在廠區當動詞是運轉執行',
      },
      {
        role: '動作 V',
        scene: '日常',
        meaningZh: '跑步',
        en: 'I run every morning.',
        zh: '我每天早上跑步。',
        audioLeadZh: '日常當動詞是跑步',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '一趟生產',
        en: 'Start a fresh run.',
        zh: '開始新的一趟生產。',
        audioLeadZh: '在廠區當名詞是一趟生產',
      },
    ],
  },
  {
    word: 'set',
    aliases: ['sets', 'setting'],
    summaryZh: '設定數值 vs 一整組工具 vs 準備好',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '設定',
        en: 'Set the pressure value.',
        zh: '設定壓力數值。',
        audioLeadZh: '在廠區當動詞是設定',
      },
      {
        role: '東西 O',
        scene: '餐廳',
        meaningZh: '套餐',
        en: 'Order the lunch set.',
        zh: '點一份午餐套餐。',
        audioLeadZh: '在餐廳當名詞是套餐或一組',
      },
      {
        role: '形容詞',
        scene: '日常',
        meaningZh: '準備就緒',
        en: 'We are all set.',
        zh: '我們全都準備就緒了。',
        audioLeadZh: '當形容詞是全部準備就緒',
      },
    ],
  },
  {
    word: 'hold',
    aliases: ['holds', 'holding', 'held'],
    summaryZh: '暫停扣貨 vs 拿著 vs 保留狀態',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '暫停扣留',
        en: 'Please hold this lot.',
        zh: '請先暫停扣留這批貨。',
        audioLeadZh: '在廠區當動詞是暫停扣留',
      },
      {
        role: '動作 V',
        scene: '日常',
        meaningZh: '拿著',
        en: 'Hold my hot coffee.',
        zh: '幫我拿著熱咖啡。',
        audioLeadZh: '日常當動詞是拿著握住',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '暫停狀態',
        en: 'This lot is on hold.',
        zh: '這批貨目前在暫停狀態。',
        audioLeadZh: '當名詞片語 on hold 是暫停狀態',
      },
    ],
  },
  {
    word: 'line',
    aliases: ['lines', 'lining', 'lined'],
    summaryZh: '海邊釣線 vs 廠區產線 vs 排隊隊伍',
    variations: [
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '釣線',
        en: 'Check the fishing line.',
        zh: '檢查一下釣魚線。',
        audioLeadZh: '去釣魚當名詞是釣線',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '產線',
        en: 'The line is running.',
        zh: '產線正在運轉。',
        audioLeadZh: '在廠區當名詞是產線或管線',
      },
      {
        role: '東西 O',
        scene: '餐廳',
        meaningZh: '排隊隊伍',
        en: 'The line is short.',
        zh: '排隊隊伍很短。',
        audioLeadZh: '在餐廳當名詞是排隊隊伍',
      },
    ],
  },
  {
    word: 'change',
    aliases: ['changes', 'changing', 'changed'],
    summaryZh: '更換零件 vs 零錢 vs 改變',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '更換',
        en: 'Change the dirty filter.',
        zh: '更換髒掉的濾網。',
        audioLeadZh: '在廠區當動詞是更換',
      },
      {
        role: '東西 O',
        scene: '餐廳',
        meaningZh: '零錢',
        en: 'Keep the small change.',
        zh: '不用找零錢了。',
        audioLeadZh: '結帳當名詞是零錢',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '變換',
        en: 'Change lanes safely now.',
        zh: '現在安全變換車道。',
        audioLeadZh: '開車當動詞是變換車道',
      },
    ],
  },
  {
    word: 'clean',
    aliases: ['cleans', 'cleaning', 'cleaned'],
    summaryZh: '清潔動作 vs 乾淨狀態',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '清潔',
        en: 'Clean the optical lens.',
        zh: '清潔光學鏡頭。',
        audioLeadZh: '在廠區當動詞是清潔',
      },
      {
        role: '形容詞',
        scene: '廠區',
        meaningZh: '乾淨的',
        en: 'The wafer is clean.',
        zh: '這片晶圓很乾淨。',
        audioLeadZh: '當形容詞是乾淨的',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '清理',
        en: 'Clean the front glass.',
        zh: '清理前擋風玻璃。',
        audioLeadZh: '日常開車當動詞是清理',
      },
    ],
  },
  {
    word: 'open',
    aliases: ['opens', 'opening', 'opened'],
    summaryZh: '打開動作 vs 開著／營業中',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '打開',
        en: 'Open the chamber door.',
        zh: '打開腔體門。',
        audioLeadZh: '在廠區當動詞是打開',
      },
      {
        role: '形容詞',
        scene: '餐廳',
        meaningZh: '營業中',
        en: 'The shop is open.',
        zh: '這家店正在營業中。',
        audioLeadZh: '在商店當形容詞是營業中',
      },
      {
        role: '形容詞',
        scene: '廠區',
        meaningZh: '開啟的',
        en: 'The valve is open.',
        zh: '閥門目前是開啟的。',
        audioLeadZh: '當形容詞是開啟狀態',
      },
    ],
  },
  {
    word: 'close',
    aliases: ['closes', 'closing', 'closed'],
    summaryZh: '關閉動作 vs 距離很近',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '關閉',
        en: 'Close the safety cover.',
        zh: '關閉安全防護蓋。',
        audioLeadZh: '當動詞是關閉',
      },
      {
        role: '形容詞',
        scene: '通勤',
        meaningZh: '很近的',
        en: 'The exit is close.',
        zh: '出口已經很近了。',
        audioLeadZh: '當形容詞是距離很近',
      },
      {
        role: '形容詞',
        scene: '日常',
        meaningZh: '接近的',
        en: 'The value is close.',
        zh: '這個數值很接近。',
        audioLeadZh: '也可以形容數值很接近',
      },
    ],
  },
  {
    word: 'test',
    aliases: ['tests', 'testing', 'tested'],
    summaryZh: '測試動作 vs 測驗／檢驗',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '測試',
        en: 'Test the vacuum pump.',
        zh: '測試真空幫浦。',
        audioLeadZh: '在廠區當動詞是測試',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '檢測',
        en: 'The leak test passed.',
        zh: '洩漏檢測通過了。',
        audioLeadZh: '當名詞是檢測項目',
      },
      {
        role: '東西 O',
        scene: '通勤',
        meaningZh: '考試',
        en: 'Pass the driving test.',
        zh: '通過駕照考試。',
        audioLeadZh: '日常當名詞是考試',
      },
    ],
  },
  {
    word: 'stop',
    aliases: ['stops', 'stopping', 'stopped'],
    summaryZh: '停止動作 vs 公車站／休息站',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '停止',
        en: 'Stop the motor now.',
        zh: '立刻停止馬達。',
        audioLeadZh: '當動詞是停止',
      },
      {
        role: '東西 O',
        scene: '通勤',
        meaningZh: '站牌／停靠站',
        en: 'Wait at the bus stop.',
        zh: '在公車站牌等車。',
        audioLeadZh: '通勤當名詞是停靠站',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '停車',
        en: 'Stop at red lights.',
        zh: '紅燈時要停車。',
        audioLeadZh: '開車當動詞是停車',
      },
    ],
  },
  {
    word: 'start',
    aliases: ['starts', 'starting', 'started'],
    summaryZh: '啟動開工 vs 起點開始',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '啟動',
        en: 'Start the auto mode.',
        zh: '啟動自動模式。',
        audioLeadZh: '在廠區當動詞是啟動',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '發動',
        en: 'Start the car engine.',
        zh: '發動汽車引擎。',
        audioLeadZh: '開車當動詞是發動引擎',
      },
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '好開始',
        en: 'Have a good start.',
        zh: '有個好的開始。',
        audioLeadZh: '當名詞是起點或開始',
      },
    ],
  },
  {
    word: 'pass',
    aliases: ['passes', 'passing', 'passed'],
    summaryZh: '通過檢驗 vs 遞過來 vs 通行證',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '通過',
        en: 'All wafers pass QA.',
        zh: '所有晶圓都通過品保。',
        audioLeadZh: '在廠區當動詞是通過檢驗',
      },
      {
        role: '動作 V',
        scene: '餐廳',
        meaningZh: '遞給',
        en: 'Pass me the salt.',
        zh: '把鹽遞給我。',
        audioLeadZh: '在餐桌當動詞是遞給我',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '通行證',
        en: 'Show your fab pass.',
        zh: '出示你的廠區通行證。',
        audioLeadZh: '當名詞是通行證',
      },
    ],
  },
  {
    word: 'log',
    aliases: ['logs', 'logging', 'logged'],
    summaryZh: '系統日誌 vs 記錄動作 vs 登入',
    variations: [
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '紀錄檔',
        en: 'Check the alarm log.',
        zh: '檢查警報紀錄檔。',
        audioLeadZh: '在廠區當名詞是紀錄檔',
      },
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '記錄',
        en: 'Log the error code.',
        zh: '把錯誤代碼記錄下來。',
        audioLeadZh: '當動詞是記錄下來',
      },
      {
        role: '動作 V',
        scene: '日常',
        meaningZh: '登入',
        en: 'Log in to work.',
        zh: '登入系統開始上班。',
        audioLeadZh: '搭配 in 當動詞是登入',
      },
    ],
  },
  {
    word: 'part',
    aliases: ['parts'],
    summaryZh: '機台零件 vs 一部分 vs 區域',
    variations: [
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '零件',
        en: 'We need a spare part.',
        zh: '我們需要備用零件。',
        audioLeadZh: '在廠區當名詞是零件',
      },
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '一部分',
        en: 'Read the first part.',
        zh: '先看第一部分。',
        audioLeadZh: '日常當名詞是一部分',
      },
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '角色／本分',
        en: 'Do your part well.',
        zh: '把自己的本分做好。',
        audioLeadZh: '也可以指自己的本分或角色',
      },
    ],
  },
  {
    word: 'fine',
    aliases: ['fines', 'fined'],
    summaryZh: '很好正常 vs 精細微調 vs 交通罰單',
    variations: [
      {
        role: '形容詞',
        scene: '廠區',
        meaningZh: '正常的',
        en: 'The tool looks fine.',
        zh: '機台看起來很正常。',
        audioLeadZh: '當形容詞是正常沒問題',
      },
      {
        role: '形容詞',
        scene: '廠區',
        meaningZh: '精細的',
        en: 'Make a fine check.',
        zh: '做一次精細檢查。',
        audioLeadZh: '在光學領域當形容詞是精細的',
      },
      {
        role: '東西 O',
        scene: '通勤',
        meaningZh: '罰單',
        en: 'Avoid a speeding fine.',
        zh: '小心別吃超速罰單。',
        audioLeadZh: '開車當名詞是交通罰單',
      },
    ],
  },
  {
    word: 'hot',
    aliases: ['hotter', 'hottest'],
    summaryZh: '機台過熱 vs 熱咖啡 vs 搶手熱門',
    variations: [
      {
        role: '形容詞',
        scene: '廠區',
        meaningZh: '過熱的',
        en: 'The pump is too hot.',
        zh: '幫浦太熱了。',
        audioLeadZh: '在廠區形容機台過熱',
      },
      {
        role: '形容詞',
        scene: '餐廳',
        meaningZh: '熱的',
        en: 'I need a hot coffee.',
        zh: '我需要一杯熱咖啡。',
        audioLeadZh: '在餐廳形容飲料是熱的',
      },
      {
        role: '形容詞',
        scene: '廠區',
        meaningZh: '超急件',
        en: 'This is a hot lot.',
        zh: '這是一批超急件。',
        audioLeadZh: '在晶圓廠 hot lot 指超急件',
      },
    ],
  },
  {
    word: 'clear',
    aliases: ['clears', 'clearing', 'cleared'],
    summaryZh: '清除警報 vs 清晰畫面 vs 暢通無阻',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '清除',
        en: 'Clear the alarm message.',
        zh: '清除警報訊息。',
        audioLeadZh: '在廠區當動詞是清除警報',
      },
      {
        role: '形容詞',
        scene: '廠區',
        meaningZh: '清晰的',
        en: 'The camera image is clear.',
        zh: '相機影像很清晰。',
        audioLeadZh: '當形容詞是清晰清楚',
      },
      {
        role: '形容詞',
        scene: '通勤',
        meaningZh: '暢通的',
        en: 'The road is clear now.',
        zh: '現在路況很暢通。',
        audioLeadZh: '開車當形容詞是路況暢通',
      },
    ],
  },
  {
    word: 'break',
    aliases: ['breaks', 'breaking', 'broke', 'broken'],
    summaryZh: '休息時間 vs 弄壞損毀 vs 暫停',
    variations: [
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '休息一下',
        en: 'Let us take a break.',
        zh: '我們休息一下吧。',
        audioLeadZh: '當名詞是休息時間',
      },
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '弄破／損壞',
        en: 'Do not break the wafer.',
        zh: '千萬別弄破晶圓。',
        audioLeadZh: '當動詞是弄壞或破裂',
      },
      {
        role: '東西 O',
        scene: '通勤',
        meaningZh: '中場休息',
        en: 'Take a short drive break.',
        zh: '開車中途小休一下。',
        audioLeadZh: '長途開車當名詞是短暫休息',
      },
    ],
  },
  {
    word: 'watch',
    aliases: ['watches', 'watching', 'watched'],
    summaryZh: '盯緊監看 vs 注意小心 vs 手錶',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '監看',
        en: 'Watch the pressure gauge.',
        zh: '盯緊壓力計。',
        audioLeadZh: '在廠區當動詞是監看盯緊',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '注意小心',
        en: 'Watch the side mirror.',
        zh: '注意側邊後照鏡。',
        audioLeadZh: '開車當動詞是注意小心',
      },
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '手錶',
        en: 'Check your smart watch.',
        zh: '看一下你的智慧手錶。',
        audioLeadZh: '當名詞是手錶',
      },
    ],
  },
  {
    word: 'turn',
    aliases: ['turns', 'turning', 'turned'],
    summaryZh: '轉動開關 vs 轉彎 vs 輪到誰',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '開啟／轉動',
        en: 'Turn on the power.',
        zh: '打開電源。',
        audioLeadZh: '在廠區當動詞是轉動或開關',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '轉彎',
        en: 'Turn left at the corner.',
        zh: '在路口向左轉。',
        audioLeadZh: '開車當動詞是轉彎',
      },
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '輪次',
        en: 'It is my turn now.',
        zh: '現在輪到我了。',
        audioLeadZh: '日常當名詞是輪到誰的次序',
      },
    ],
  },
  {
    word: 'fit',
    aliases: ['fits', 'fitting', 'fitted'],
    summaryZh: '尺寸合適吻合 vs 裝配妥當 vs 體態健康',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '吻合貼合',
        en: 'The seal fits well.',
        zh: '密封圈貼合得很好。',
        audioLeadZh: '在廠區當動詞是尺寸吻合',
      },
      {
        role: '形容詞',
        scene: '日常',
        meaningZh: '健康精實',
        en: 'Stay active and fit.',
        zh: '保持運動與健康體態。',
        audioLeadZh: '日常當形容詞是健康精實',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '放得下',
        en: 'The bag fits inside.',
        zh: '這袋子放得進車裡。',
        audioLeadZh: '日常當動詞是放得下裝得進',
      },
    ],
  },
  {
    word: 'cool',
    aliases: ['cools', 'cooling', 'cooled'],
    summaryZh: '冷卻降溫 vs 涼爽微涼 vs 很棒沒問題',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '冷卻',
        en: 'Cool the chamber down.',
        zh: '讓腔體冷卻降溫。',
        audioLeadZh: '在廠區當動詞是冷卻降溫',
      },
      {
        role: '形容詞',
        scene: '通勤',
        meaningZh: '涼爽的',
        en: 'The night air is cool.',
        zh: '夜裡的空氣很涼爽。',
        audioLeadZh: '日常當形容詞是涼爽的',
      },
      {
        role: '形容詞',
        scene: '日常',
        meaningZh: '很棒／沒問題',
        en: 'That sounds really cool.',
        zh: '聽起來超棒的。',
        audioLeadZh: '口語當形容詞是很棒或沒問題',
      },
    ],
  },
  {
    word: 'drive',
    aliases: ['drives', 'driving', 'drove', 'driven'],
    summaryZh: '開車駕駛 vs 馬達驅動 vs 磁碟機',
    variations: [
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '開車',
        en: 'Drive home safely tonight.',
        zh: '今晚平安開車回家。',
        audioLeadZh: '通勤當動詞是開車',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '驅動器／硬碟',
        en: 'Check the motor drive.',
        zh: '檢查馬達驅動器。',
        audioLeadZh: '在廠區當名詞是驅動器或磁碟機',
      },
      {
        role: '東西 O',
        scene: '通勤',
        meaningZh: '一趟車程',
        en: 'Enjoy the smooth drive.',
        zh: '享受順暢的車程。',
        audioLeadZh: '也可以當名詞指一趟車程',
      },
    ],
  },
  {
    word: 'shift',
    aliases: ['shifts', 'shifting', 'shifted'],
    summaryZh: '輪班班別 vs 位置偏移 vs 換檔',
    variations: [
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '班別／輪班',
        en: 'See you next shift.',
        zh: '下個班別見。',
        audioLeadZh: '在廠區當名詞是輪班班別',
      },
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '偏移移動',
        en: 'The stage shifted slightly.',
        zh: '載台稍微偏移了一點。',
        audioLeadZh: '當動詞是位置偏移',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '打檔／換檔',
        en: 'Shift into park gear.',
        zh: '把排檔打進停車檔。',
        audioLeadZh: '開車當動詞是換檔打檔',
      },
    ],
  },
  {
    word: 'drop',
    aliases: ['drops', 'dropping', 'dropped'],
    summaryZh: '數值下降 vs 掉落鬆脫 vs 一滴水滴',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '下降',
        en: 'Pressure dropped too fast.',
        zh: '壓力下降得太快了。',
        audioLeadZh: '在廠區當動詞是數值下降',
      },
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '掉落',
        en: 'Do not drop screws.',
        zh: '千萬別把螺絲弄掉。',
        audioLeadZh: '當動詞是不小心掉落',
      },
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '一滴',
        en: 'Wipe that water drop.',
        zh: '擦掉那一滴水。',
        audioLeadZh: '當名詞是一滴液體',
      },
    ],
  },
  {
    word: 'load',
    aliases: ['loads', 'loading', 'loaded'],
    summaryZh: '上料載入 vs 負載重量',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '上料／載入',
        en: 'Load the next FOUP.',
        zh: '把下一盒晶圓盒上料。',
        audioLeadZh: '在廠區當動詞是上料或載入配方',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '裝載搬上車',
        en: 'Load the tool bag.',
        zh: '把工具袋放上車。',
        audioLeadZh: '日常當動詞是把東西裝上車',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '負載',
        en: 'Check the motor load.',
        zh: '檢查馬達負載。',
        audioLeadZh: '在廠區當名詞是馬達負載',
      },
    ],
  },
  {
    word: 'lock',
    aliases: ['locks', 'locking', 'locked'],
    summaryZh: '鎖定動作 vs 安全鎖／互鎖',
    variations: [
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '鎖緊鎖定',
        en: 'Lock the wafer clamp.',
        zh: '鎖緊晶圓夾具。',
        audioLeadZh: '在廠區當動詞是鎖緊鎖定',
      },
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '安全門鎖',
        en: 'Check the door lock.',
        zh: '檢查安全門鎖。',
        audioLeadZh: '當名詞是門鎖或安全鎖',
      },
      {
        role: '動作 V',
        scene: '通勤',
        meaningZh: '上鎖',
        en: 'Lock the car doors.',
        zh: '把車門鎖好。',
        audioLeadZh: '開車下車當動詞是上鎖',
      },
    ],
  },
  {
    word: 'mark',
    aliases: ['marks', 'marking', 'marked'],
    summaryZh: '對位記號 vs 標記動作 vs 痕跡刮傷',
    variations: [
      {
        role: '東西 O',
        scene: '廠區',
        meaningZh: '對位記號',
        en: 'Find the align mark.',
        zh: '找到對位記號。',
        audioLeadZh: '在 AOI 廠區當名詞是對位記號',
      },
      {
        role: '動作 V',
        scene: '廠區',
        meaningZh: '標記',
        en: 'Mark the bad die.',
        zh: '把不良晶粒標記起來。',
        audioLeadZh: '當動詞是做標記',
      },
      {
        role: '東西 O',
        scene: '日常',
        meaningZh: '痕跡／印子',
        en: 'Clean that scratch mark.',
        zh: '清理掉那個刮痕印子。',
        audioLeadZh: '日常當名詞是痕跡或污漬印子',
      },
    ],
  },
];

// 建置 O(1) 快速查詢索引（含原形＋常見詞形變化）
const VARIATION_LOOKUP_MAP = new Map<string, WordVariationEntry>();
for (const entry of CORE_WORD_VARIATIONS) {
  VARIATION_LOOKUP_MAP.set(entry.word.toLowerCase(), entry);
  if (Array.isArray(entry.aliases)) {
    for (const alias of entry.aliases) {
      VARIATION_LOOKUP_MAP.set(alias.toLowerCase(), entry);
    }
  }
}

/**
 * Null-safe 查詢單字的「一字多用變身（1 字 3 句）」資料
 * 支援括號清理與複合片語內核心字比對（如 "check (檢查)"、"light source"、"door lock"）
 */
export function getWordVariations(rawWord?: unknown): WordVariationEntry | null {
  const cleaned = String(rawWord ?? '')
    .replace(/\s*[\(（\[【][^\)）\]】]*[\)）\]】]/g, '')
    .replace(/[^a-zA-Z\s-]/g, ' ')
    .trim()
    .toLowerCase();
  if (!cleaned) return null;

  const exact = VARIATION_LOOKUP_MAP.get(cleaned);
  if (exact) return exact;

  // 若為雙字片語（如 "align mark"、"motor load"），檢查其中的核心變身字
  const tokens = cleaned.split(/[\s-]+/).filter(Boolean);
  for (const token of tokens) {
    const hit = VARIATION_LOOKUP_MAP.get(token);
    if (hit) return hit;
  }

  return null;
}

/**
 * 將英文例句拆解成片段以便精準以琥珀金粗體標示核心變身字（完全免 dangerouslySetInnerHTML）
 */
export function splitSentenceForCoreWordHighlight(
  sentence: string,
  entry: WordVariationEntry
): Array<{ text: string; isCore: boolean }> {
  const safeSentence = String(sentence ?? '');
  if (!safeSentence) return [];
  const targets = [entry.word, ...(entry.aliases || [])]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (targets.length === 0) return [{ text: safeSentence, isCore: false }];

  const regex = new RegExp(`\\b(${targets.join('|')})\\b`, 'gi');
  const parts: Array<{ text: string; isCore: boolean }> = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(safeSentence)) !== null) {
    if (match.index > lastIdx) {
      parts.push({ text: safeSentence.slice(lastIdx, match.index), isCore: false });
    }
    parts.push({ text: match[0], isCore: true });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < safeSentence.length) {
    parts.push({ text: safeSentence.slice(lastIdx), isCore: false });
  }
  return parts.length > 0 ? parts : [{ text: safeSentence, isCore: false }];
}

/**
 * 將中文例句拆解成片段以便粗體標出該字在此句的核心意思
 */
export function splitChineseForMeaningHighlight(
  zhSentence: string,
  meaningZh: string
): Array<{ text: string; isMeaning: boolean }> {
  const safeZh = String(zhSentence ?? '');
  const safeMeaning = String(meaningZh ?? '').trim();
  if (!safeZh) return [];
  if (!safeMeaning) return [{ text: safeZh, isMeaning: false }];

  const candidates = safeMeaning
    .split(/[／/]/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const cand of candidates) {
    const idx = safeZh.indexOf(cand);
    if (idx >= 0) {
      const out: Array<{ text: string; isMeaning: boolean }> = [];
      if (idx > 0) out.push({ text: safeZh.slice(0, idx), isMeaning: false });
      out.push({ text: safeZh.slice(idx, idx + cand.length), isMeaning: true });
      if (idx + cand.length < safeZh.length) {
        out.push({ text: safeZh.slice(idx + cand.length), isMeaning: false });
      }
      return out;
    }
  }

  return [{ text: safeZh, isMeaning: false }];
}
