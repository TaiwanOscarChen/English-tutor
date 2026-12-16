/**
 * 字族親戚串聯庫 (Word Families — 30 High-Frequency Fab & Daily Word Families)
 * 語言學實證（Paul Nation / Morphological Awareness）：
 * 記 1 個核心字根，順手串聯 2–3 個同字族親戚詞（字首 re-/un-、字尾 -er/-ing/-ment/-ty/-ly），
 * 零基礎學習者不用死背，立刻看懂半導體廠區與日常生活衍生字！
 */

export interface WordFamilyMember {
  word: string;
  partOfSpeech: string;
  meaningZh: string;
  /** 一句超短構詞提示（如「+ er 變成工具/清潔劑」） */
  morphTipZh: string;
}

export interface WordFamilyEntry {
  rootWord: string;
  rootMeaningZh: string;
  aliases?: string[];
  members: WordFamilyMember[];
}

export const CORE_WORD_FAMILIES: WordFamilyEntry[] = [
  {
    rootWord: 'clean',
    rootMeaningZh: '清潔／乾淨',
    aliases: ['cleans', 'cleaned'],
    members: [
      { word: 'cleaner', partOfSpeech: 'n.', meaningZh: '清潔劑／清潔人員', morphTipZh: '+ er → 清潔工具或人' },
      { word: 'cleanroom', partOfSpeech: 'n.', meaningZh: '無塵室', morphTipZh: 'clean + room → 潔淨室' },
      { word: 'cleaning', partOfSpeech: 'n.', meaningZh: '清潔作業', morphTipZh: '+ ing → 清潔流程' },
    ],
  },
  {
    rootWord: 'check',
    rootMeaningZh: '檢查／確認',
    aliases: ['checks', 'checking', 'checked'],
    members: [
      { word: 'checklist', partOfSpeech: 'n.', meaningZh: '點檢表／檢查清單', morphTipZh: 'check + list → 檢查表' },
      { word: 'recheck', partOfSpeech: 'v.', meaningZh: '複檢／再次確認', morphTipZh: 're- 再一次 + check' },
      { word: 'checkup', partOfSpeech: 'n.', meaningZh: '全面檢修／健檢', morphTipZh: 'check + up → 總檢查' },
    ],
  },
  {
    rootWord: 'align',
    rootMeaningZh: '對位／校準',
    aliases: ['aligns', 'aligning', 'aligned'],
    members: [
      { word: 'alignment', partOfSpeech: 'n.', meaningZh: '對位精度／對準狀態', morphTipZh: '+ ment → 名詞狀態' },
      { word: 'realign', partOfSpeech: 'v.', meaningZh: '重新對位', morphTipZh: 're- 重新 + align' },
      { word: 'misaligned', partOfSpeech: 'adj.', meaningZh: '偏位的／沒對準', morphTipZh: 'mis- 錯誤 + aligned' },
    ],
  },
  {
    rootWord: 'safe',
    rootMeaningZh: '安全的',
    aliases: ['safer', 'safest'],
    members: [
      { word: 'safety', partOfSpeech: 'n.', meaningZh: '工安／安全性', morphTipZh: '+ ty → 安全概念名詞' },
      { word: 'safely', partOfSpeech: 'adv.', meaningZh: '安全地', morphTipZh: '+ ly → 安全地執行' },
      { word: 'unsafe', partOfSpeech: 'adj.', meaningZh: '不安全的／危險的', morphTipZh: 'un- 否定 + safe' },
    ],
  },
  {
    rootWord: 'run',
    rootMeaningZh: '運轉／跑批',
    aliases: ['runs', 'ran'],
    members: [
      { word: 'running', partOfSpeech: 'adj.', meaningZh: '運轉中的', morphTipZh: '+ ing → 正在跑機' },
      { word: 'rerun', partOfSpeech: 'v./n.', meaningZh: '重跑測試／重測', morphTipZh: 're- 再跑一次 + run' },
      { word: 'runtime', partOfSpeech: 'n.', meaningZh: '運轉時間', morphTipZh: 'run + time → 跑機時數' },
    ],
  },
  {
    rootWord: 'light',
    rootMeaningZh: '光源／輕的',
    aliases: ['lights', 'lit'],
    members: [
      { word: 'lighting', partOfSpeech: 'n.', meaningZh: '照明／光學打光', morphTipZh: '+ ing → 整體光源系統' },
      { word: 'backlight', partOfSpeech: 'n.', meaningZh: '背光源', morphTipZh: 'back + light → AOI 背光' },
      { word: 'lightly', partOfSpeech: 'adv.', meaningZh: '輕輕地', morphTipZh: '+ ly → 輕微施力' },
    ],
  },
  {
    rootWord: 'set',
    rootMeaningZh: '設定／一組',
    aliases: ['sets', 'setting'],
    members: [
      { word: 'setup', partOfSpeech: 'n.', meaningZh: '裝機設定／架機', morphTipZh: 'set + up → 初期配置' },
      { word: 'reset', partOfSpeech: 'v.', meaningZh: '重設／復歸警報', morphTipZh: 're- 重來 + set' },
      { word: 'preset', partOfSpeech: 'adj./n.', meaningZh: '預設參數', morphTipZh: 'pre- 預先 + set' },
    ],
  },
  {
    rootWord: 'hold',
    rootMeaningZh: '暫停扣留／握住',
    aliases: ['holds', 'held'],
    members: [
      { word: 'holder', partOfSpeech: 'n.', meaningZh: '固定座／夾具', morphTipZh: '+ er → 握住東西的座' },
      { word: 'holding', partOfSpeech: 'n.', meaningZh: '暫停保留中', morphTipZh: '+ ing → 扣留狀態' },
      { word: 'uphold', partOfSpeech: 'v.', meaningZh: '維持標準', morphTipZh: 'up + hold → 撐住標準' },
    ],
  },
  {
    rootWord: 'line',
    rootMeaningZh: '產線／管線',
    aliases: ['lines', 'lined'],
    members: [
      { word: 'inline', partOfSpeech: 'adj.', meaningZh: '線上即時檢測的', morphTipZh: 'in + line → 直接在產線上' },
      { word: 'offline', partOfSpeech: 'adj.', meaningZh: '離線的／停線', morphTipZh: 'off + line → 離開產線' },
      { word: 'guideline', partOfSpeech: 'n.', meaningZh: '作業準則／指南', morphTipZh: 'guide + line → 基準線' },
    ],
  },
  {
    rootWord: 'change',
    rootMeaningZh: '更換／改變',
    aliases: ['changes', 'changed', 'changing'],
    members: [
      { word: 'changeover', partOfSpeech: 'n.', meaningZh: '換線／切換產品', morphTipZh: 'change + over → 產線換型' },
      { word: 'exchange', partOfSpeech: 'v./n.', meaningZh: '對調／互換備品', morphTipZh: 'ex- 互 + change' },
      { word: 'unchanged', partOfSpeech: 'adj.', meaningZh: '維持不變的', morphTipZh: 'un- 未 + changed' },
    ],
  },
  {
    rootWord: 'open',
    rootMeaningZh: '打開／開啟',
    aliases: ['opens', 'opened'],
    members: [
      { word: 'opening', partOfSpeech: 'n.', meaningZh: '開口／視窗孔位', morphTipZh: '+ ing → 通道開口' },
      { word: 'reopen', partOfSpeech: 'v.', meaningZh: '重新開啟', morphTipZh: 're- 再次 + open' },
      { word: 'openly', partOfSpeech: 'adv.', meaningZh: '坦率公開地', morphTipZh: '+ ly → 公開溝通' },
    ],
  },
  {
    rootWord: 'close',
    rootMeaningZh: '關閉／靠近',
    aliases: ['closes', 'closed', 'closing'],
    members: [
      { word: 'closely', partOfSpeech: 'adv.', meaningZh: '仔細密切地', morphTipZh: '+ ly → 盯緊觀察' },
      { word: 'closure', partOfSpeech: 'n.', meaningZh: '結案／封閉', morphTipZh: '+ ure → 案件關閉結案' },
      { word: 'enclose', partOfSpeech: 'v.', meaningZh: '密封包覆', morphTipZh: 'en- 包入 + close' },
    ],
  },
  {
    rootWord: 'test',
    rootMeaningZh: '測試／檢驗',
    aliases: ['tests', 'tested'],
    members: [
      { word: 'testing', partOfSpeech: 'n.', meaningZh: '測試階段／驗證作業', morphTipZh: '+ ing → 測試作業' },
      { word: 'tester', partOfSpeech: 'n.', meaningZh: '測試機台／測試員', morphTipZh: '+ er → 執行測試的機器' },
      { word: 'retest', partOfSpeech: 'v./n.', meaningZh: '複測／重測', morphTipZh: 're- 再次 + test' },
    ],
  },
  {
    rootWord: 'stop',
    rootMeaningZh: '停止／停機',
    aliases: ['stops', 'stopped', 'stopping'],
    members: [
      { word: 'stopper', partOfSpeech: 'n.', meaningZh: '止擋塊／定位擋板', morphTipZh: '+ er → 擋住晶圓盒的塊' },
      { word: 'nonstop', partOfSpeech: 'adj.', meaningZh: '不間斷連轉的', morphTipZh: 'non- 不 + stop' },
      { word: 'stoppage', partOfSpeech: 'n.', meaningZh: '停線事故', morphTipZh: '+ age → 停機事件' },
    ],
  },
  {
    rootWord: 'start',
    rootMeaningZh: '啟動／開始',
    aliases: ['starts', 'started', 'starting'],
    members: [
      { word: 'restart', partOfSpeech: 'v./n.', meaningZh: '重新啟動／重開機', morphTipZh: 're- 重新 + start' },
      { word: 'startup', partOfSpeech: 'n.', meaningZh: '開機暖機階段', morphTipZh: 'start + up → 啟動過程' },
      { word: 'starter', partOfSpeech: 'n.', meaningZh: '啟動器', morphTipZh: '+ er → 啟動裝置' },
    ],
  },
  {
    rootWord: 'pass',
    rootMeaningZh: '通過／合格',
    aliases: ['passes', 'passed', 'passing'],
    members: [
      { word: 'bypass', partOfSpeech: 'v./n.', meaningZh: '旁通／略過此站', morphTipZh: 'by- 繞過 + pass' },
      { word: 'passage', partOfSpeech: 'n.', meaningZh: '通道／氣道', morphTipZh: '+ age → 通過的路徑' },
      { word: 'overpass', partOfSpeech: 'n.', meaningZh: '高架橋／跨線道', morphTipZh: 'over + pass → 跨越道' },
    ],
  },
  {
    rootWord: 'log',
    rootMeaningZh: '日誌／記錄',
    aliases: ['logs', 'logged'],
    members: [
      { word: 'login', partOfSpeech: 'n./v.', meaningZh: '登入帳號', morphTipZh: 'log + in → 登入系統' },
      { word: 'logout', partOfSpeech: 'n./v.', meaningZh: '登出帳號', morphTipZh: 'log + out → 登出交接' },
      { word: 'logging', partOfSpeech: 'n.', meaningZh: '系統紀錄寫入', morphTipZh: '+ ing → 持續寫日誌' },
    ],
  },
  {
    rootWord: 'part',
    rootMeaningZh: '零件／部分',
    aliases: ['parts'],
    members: [
      { word: 'partial', partOfSpeech: 'adj.', meaningZh: '部分的／局部的', morphTipZh: '+ ial → 只影響局部' },
      { word: 'partner', partOfSpeech: 'n.', meaningZh: '搭檔／夥伴', morphTipZh: '+ ner → 一起分擔的人' },
      { word: 'depart', partOfSpeech: 'v.', meaningZh: '出發離開', morphTipZh: 'de- 離 + part' },
    ],
  },
  {
    rootWord: 'clear',
    rootMeaningZh: '清除／清晰',
    aliases: ['clears', 'cleared', 'clearing'],
    members: [
      { word: 'clearly', partOfSpeech: 'adv.', meaningZh: '清楚地', morphTipZh: '+ ly → 清楚說明' },
      { word: 'clearance', partOfSpeech: 'n.', meaningZh: '間隙餘裕／放行許可', morphTipZh: '+ ance → 安全間隙' },
      { word: 'unclear', partOfSpeech: 'adj.', meaningZh: '不明確的／模糊的', morphTipZh: 'un- 不 + clear' },
    ],
  },
  {
    rootWord: 'break',
    rootMeaningZh: '休息／斷裂',
    aliases: ['breaks', 'broke', 'broken'],
    members: [
      { word: 'breakdown', partOfSpeech: 'n.', meaningZh: '故障拋錨／逐項拆解', morphTipZh: 'break + down → 機台宕機' },
      { word: 'breaker', partOfSpeech: 'n.', meaningZh: '斷路器／無熔絲開關', morphTipZh: '+ er → 切斷電源的開關' },
      { word: 'breakable', partOfSpeech: 'adj.', meaningZh: '易碎的', morphTipZh: '+ able → 容易破裂' },
    ],
  },
  {
    rootWord: 'watch',
    rootMeaningZh: '監看／手錶',
    aliases: ['watches', 'watched', 'watching'],
    members: [
      { word: 'watchdog', partOfSpeech: 'n.', meaningZh: '看門狗計時保護', morphTipZh: 'watch + dog → 系統防當機' },
      { word: 'watchful', partOfSpeech: 'adj.', meaningZh: '警覺留意的', morphTipZh: '+ ful → 高度留意' },
      { word: 'stopwatch', partOfSpeech: 'n.', meaningZh: '碼錶', morphTipZh: 'stop + watch → 計時錶' },
    ],
  },
  {
    rootWord: 'turn',
    rootMeaningZh: '轉動／輪到',
    aliases: ['turns', 'turned', 'turning'],
    members: [
      { word: 'return', partOfSpeech: 'v./n.', meaningZh: '回到／歸還原位', morphTipZh: 're- 回 + turn' },
      { word: 'turnaround', partOfSpeech: 'n.', meaningZh: '週轉時間 (TAT)', morphTipZh: 'turn + around → 修復交期' },
      { word: 'overturn', partOfSpeech: 'v.', meaningZh: '翻轉／推翻', morphTipZh: 'over + turn → 翻覆' },
    ],
  },
  {
    rootWord: 'cool',
    rootMeaningZh: '冷卻／涼爽',
    aliases: ['cools', 'cooled'],
    members: [
      { word: 'cooler', partOfSpeech: 'n.', meaningZh: '冷卻器／冰水機', morphTipZh: '+ er → 降溫設備' },
      { word: 'cooling', partOfSpeech: 'n.', meaningZh: '冷卻系統／散熱', morphTipZh: '+ ing → 散熱製程' },
      { word: 'coolant', partOfSpeech: 'n.', meaningZh: '冷卻液', morphTipZh: '+ ant → 降溫液體' },
    ],
  },
  {
    rootWord: 'drive',
    rootMeaningZh: '開車／驅動',
    aliases: ['drives', 'driving', 'drove', 'driven'],
    members: [
      { word: 'driver', partOfSpeech: 'n.', meaningZh: '驅動程式／駕駛／起子', morphTipZh: '+ er → 驅動者或工具' },
      { word: 'screwdriver', partOfSpeech: 'n.', meaningZh: '螺絲起子', morphTipZh: 'screw + driver → 轉螺絲工具' },
      { word: 'overdrive', partOfSpeech: 'n.', meaningZh: '超速驅動／過載', morphTipZh: 'over + drive → 過度驅動' },
    ],
  },
  {
    rootWord: 'shift',
    rootMeaningZh: '輪班／偏移',
    aliases: ['shifts', 'shifted', 'shifting'],
    members: [
      { word: 'shifter', partOfSpeech: 'n.', meaningZh: '排檔桿／位移機構', morphTipZh: '+ er → 切換檔位元件' },
      { word: 'nightshift', partOfSpeech: 'n.', meaningZh: '夜班', morphTipZh: 'night + shift → 夜間輪班' },
      { word: 'makeshift', partOfSpeech: 'adj.', meaningZh: '臨時應急的', morphTipZh: 'make + shift → 暫時替代' },
    ],
  },
  {
    rootWord: 'load',
    rootMeaningZh: '上料／負載',
    aliases: ['loads', 'loaded', 'loading'],
    members: [
      { word: 'loader', partOfSpeech: 'n.', meaningZh: '上料機／裝載模組', morphTipZh: '+ er → 上料機構' },
      { word: 'unload', partOfSpeech: 'v.', meaningZh: '下料／卸載', morphTipZh: 'un- 反向 + load' },
      { word: 'overload', partOfSpeech: 'v./n.', meaningZh: '過載／超負荷警報', morphTipZh: 'over- 過度 + load' },
    ],
  },
  {
    rootWord: 'lock',
    rootMeaningZh: '鎖定／鎖頭',
    aliases: ['locks', 'locked', 'locking'],
    members: [
      { word: 'interlock', partOfSpeech: 'n.', meaningZh: '安全互鎖', morphTipZh: 'inter- 連動 + lock' },
      { word: 'unlock', partOfSpeech: 'v.', meaningZh: '解鎖開啟', morphTipZh: 'un- 解除 + lock' },
      { word: 'lockout', partOfSpeech: 'n.', meaningZh: '掛牌上鎖 (LOTO)', morphTipZh: 'lock + out → 維修斷電鎖定' },
    ],
  },
  {
    rootWord: 'mark',
    rootMeaningZh: '標記／對位點',
    aliases: ['marks', 'marked', 'marking'],
    members: [
      { word: 'marker', partOfSpeech: 'n.', meaningZh: '記號筆／標記點', morphTipZh: '+ er → 做記號的工具' },
      { word: 'benchmark', partOfSpeech: 'n.', meaningZh: '基準標準／黃金比對', morphTipZh: 'bench + mark → 衡量基準' },
      { word: 'remark', partOfSpeech: 'n.', meaningZh: '備註說明', morphTipZh: 're- + mark → 補充備註' },
    ],
  },
  {
    rootWord: 'calibrate',
    rootMeaningZh: '校正／校準',
    aliases: ['calibrates', 'calibrated', 'calibrating'],
    members: [
      { word: 'calibration', partOfSpeech: 'n.', meaningZh: '校準作業／校正報告', morphTipZh: '+ tion → 校正名詞' },
      { word: 'recalibrate', partOfSpeech: 'v.', meaningZh: '重新校正', morphTipZh: 're- 重新 + calibrate' },
      { word: 'calibrator', partOfSpeech: 'n.', meaningZh: '校正儀器／治具', morphTipZh: '+ or → 校正設備' },
    ],
  },
  {
    rootWord: 'inspect',
    rootMeaningZh: '檢測／檢驗',
    aliases: ['inspects', 'inspected', 'inspecting'],
    members: [
      { word: 'inspection', partOfSpeech: 'n.', meaningZh: '光學檢測／點檢', morphTipZh: '+ tion → AOI 檢測' },
      { word: 'inspector', partOfSpeech: 'n.', meaningZh: '檢驗人員／稽核員', morphTipZh: '+ or → 檢查的人' },
      { word: 'reinspect', partOfSpeech: 'v.', meaningZh: '重新檢測／複檢', morphTipZh: 're- 再次 + inspect' },
    ],
  },
];

// O(1) 雙向索引：查字根、詞形或任何字族親戚詞都能立刻串起整個字族！
const WORD_FAMILY_LOOKUP = new Map<string, WordFamilyEntry>();
for (const fam of CORE_WORD_FAMILIES) {
  WORD_FAMILY_LOOKUP.set(fam.rootWord.toLowerCase(), fam);
  if (Array.isArray(fam.aliases)) {
    for (const a of fam.aliases) {
      WORD_FAMILY_LOOKUP.set(a.toLowerCase(), fam);
    }
  }
  for (const m of fam.members) {
    const mKey = m.word.toLowerCase();
    if (!WORD_FAMILY_LOOKUP.has(mKey)) {
      WORD_FAMILY_LOOKUP.set(mKey, fam);
    }
  }
}

/**
 * Null-safe 查詢單字的「🌳 字族親戚串聯 (Word Families)」
 * 支援括號清理、複數/過去式、以及複合片語中的核心字根（例如 "cleanroom"、"door lock"、"align mark"）
 */
export function getWordFamily(rawWord?: unknown): WordFamilyEntry | null {
  const cleaned = String(rawWord ?? '')
    .replace(/\s*[\(（\[【][^\)）\]】]*[\)）\]】]/g, '')
    .replace(/[^a-zA-Z\s-]/g, ' ')
    .trim()
    .toLowerCase();
  if (!cleaned) return null;

  const exact = WORD_FAMILY_LOOKUP.get(cleaned);
  if (exact) return exact;

  const tokens = cleaned.split(/[\s-]+/).filter(Boolean);
  for (const token of tokens) {
    const hit = WORD_FAMILY_LOOKUP.get(token);
    if (hit) return hit;
  }

  return null;
}
