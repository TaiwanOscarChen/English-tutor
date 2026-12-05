/**
 * Semiconductor Fab Contextual Emotion Analyzer (晶圓廠上下文情緒感知引擎)
 *
 * 透過語意上下文與晶圓廠故障碼／警報特徵偵測，判斷語句是否屬於：
 * - `critical_alarm`：重度警報／具體故障碼／工安急迫事件（注入些微焦慮、呼吸緊湊感、聲音張力與子音銳度）
 * - `caution_alert`：警戒異常／故障排查情境（注入警覺張力與收緊口氣，維持高度清晰度）
 * - `neutral`：一般日常保養、簡報或交接對話（完全遵照使用者手動選擇之語氣）
 *
 * 設計重點：並非單純拉快語速，而是透過多維度聲學參數（基頻張力、人聲臨場感 2.8kHz、
 * 胸腔共振收束、壓縮瞬態銳度、極微生理顫音與神經語音角色韻律）自然呈現現場臨場感。
 */

export type ContextualEmotionLevel = 'neutral' | 'caution_alert' | 'critical_alarm';

export interface ContextualAcousticProfile {
  /** 伺服器神經語音基頻張力偏移 (Hz) */
  pitchDeltaHz: number;
  /** 極微節奏推進百分比（控制在 0~3%，避免單純加速破壞口語自然度） */
  rateNudgePercent: number;
  /** 人聲投射音量增益百分比 (%) */
  volumeBoostPercent: number;
  /** 2.8~3.5kHz 焦慮／緊張人聲臨場感頻段增益 (dB) */
  formantBoostDb: number;
  /** 240~300Hz 胸腔放鬆共鳴收束 (負值 dB，讓男聲由鬆弛轉為緊繃專注) */
  lowMidTrimDb: number;
  /** 動態壓縮器啟動閾值偏移 (dB)，使警報子音與故障碼更具穿透力 */
  compressorThresholdDb: number;
  /** 極微生理聲帶緊繃調變深度 (0 ~ 0.032，僅於重度警報啟動，無機器音) */
  microTremorDepth: number;
  /** 本機 Web Speech 離線備援之音高微調 */
  webSpeechPitchDelta: number;
  /** 本機 Web Speech 離線備援之語速微調倍率 */
  webSpeechRateScale: number;
}

export interface ContextualEmotionAnalysis {
  level: ContextualEmotionLevel;
  score: number;
  faultCodes: string[];
  matchedTriggers: string[];
  labelZh: string;
  shortTagZh: string;
  acousticProfile: ContextualAcousticProfile;
}

const NEUTRAL_PROFILE: ContextualAcousticProfile = {
  pitchDeltaHz: 0,
  rateNudgePercent: 0,
  volumeBoostPercent: 0,
  formantBoostDb: 0,
  lowMidTrimDb: 0,
  compressorThresholdDb: -2.5,
  microTremorDepth: 0,
  webSpeechPitchDelta: 0,
  webSpeechRateScale: 1.0,
};

const CAUTION_PROFILE: ContextualAcousticProfile = {
  pitchDeltaHz: 3,
  rateNudgePercent: 1,
  volumeBoostPercent: 3,
  formantBoostDb: 1.6,
  lowMidTrimDb: -1.0,
  compressorThresholdDb: -5.0,
  microTremorDepth: 0,
  webSpeechPitchDelta: 0.035,
  webSpeechRateScale: 1.01,
};

const CRITICAL_PROFILE: ContextualAcousticProfile = {
  pitchDeltaHz: 5,
  rateNudgePercent: 3,
  volumeBoostPercent: 6,
  formantBoostDb: 2.6,
  lowMidTrimDb: -1.7,
  compressorThresholdDb: -7.5,
  microTremorDepth: 0.026,
  webSpeechPitchDelta: 0.065,
  webSpeechRateScale: 1.03,
};

// 晶圓廠常見故障碼／警報代碼樣式（排除 SC-1 / LP-1 / PM-1 / 3nm 等正常詞彙）
const FAULT_CODE_PATTERNS: RegExp[] = [
  /\b(?:ERR|ERROR|ALM|ALARM|FLT|FAULT|WRN|WARN|INT|INTLK|CODE|EMO)[-_#\s]?(\d{2,5}[A-Z]?)\b/gi,
  /\b([EAFW][-_]?\d{3,5})\b/g,
  /(?:故障碼|錯誤碼|異常碼|警報碼|警報代碼|錯誤代碼)\s*[:：#]?\s*([A-Z0-9-]{2,10})?/gi,
];

// 明確否定／正常狀態防護（例如 "zero error", "no alarm", "no leak", "無異常"）
const NEGATED_NORMAL_REGEX =
  /\b(?:zero|no|without|clear(?:ed)?|resolv(?:ed|ing)|fixed|normal|free of)\s+(?:error|errors|alarm|alarms|fault|faults|leak|leaks|warning|warnings|defect|defects|tilt|drift|issue|issues)\b|(?:無異常|沒有異常|沒有警報|零錯誤|無誤|已排除|已解除警報|運作正常|恢復正常)/gi;

const CRITICAL_EN_RULES: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /\b(?:gas\s+leak|toxic\s+gas|chemical\s+(?:leak|spill)|acid\s+leak|tgms|scba)\b/i, label: '氣體／化學洩漏', weight: 6 },
  { pattern: /\b(?:vacuum\s+(?:leak|loss|failure)|chamber\s+leak|pressure\s+loss)\b/i, label: '真空洩漏／失壓', weight: 5 },
  { pattern: /\b(?:wafer\s+(?:break|broken|crack|cracked|shatter|collision|crash)|broken\s+wafer)\b/i, label: '晶圓破片／碰撞', weight: 5 },
  { pattern: /\b(?:emergency(?:\s+(?:stop|shutdown|off|evacuation))?|evacuate|emo\b|thermal\s+runaway|overheat(?:ing|ed)?|overpressure|fire\s+alarm|smoke\s+detected)\b/i, label: '緊急工安／過熱', weight: 6 },
  { pattern: /\b(?:red\s+alarm|critical\s+(?:alarm|fault|error)|alarm\s+triggered|interlock\s+(?:trip|tripped|triggered|alarm)|hard\s+down|tool\s+down|system\s+down|abort(?:ed|ing)?\s+(?:process|run|lot))\b/i, label: '機台重度跳警', weight: 5 },
  { pattern: /\b(?:shut\s*down\s+immediately|stop\s+(?:immediately|right\s+now|the\s+tool\s+now)|lock\s+the\s+valve|excursion|arcing)\b/i, label: '緊急停機處置', weight: 4 },
];

const CRITICAL_ZH_RULES: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /(?:毒氣洩漏|氣體洩漏|化學洩漏|酸液洩漏|洩漏警報)/, label: '氣體／化學洩漏', weight: 6 },
  { pattern: /(?:真空洩漏|真空喪失|腔體失壓|高壓警報|過熱警報)/, label: '真空／過熱異常', weight: 5 },
  { pattern: /(?:破片|晶圓破裂|晶圓碰撞|手臂撞機)/, label: '晶圓破片／碰撞', weight: 5 },
  { pattern: /(?:緊急停機|立即停機|紅色警報|嚴重警報|緊急疏散|安全連鎖觸發|互鎖觸發|觸發警報|機台當機|嚴重異常)/, label: '機台重度警報', weight: 5 },
  { pattern: /(?:立刻鎖定|馬上停機|立即關閉|立即中止)/, label: '緊急停機處置', weight: 4 },
];

const CAUTION_EN_RULES: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /\b(?:alarm|alarms|fault|faults|error\s+code|error|alert|warning)\b/i, label: '警報／故障訊號', weight: 2 },
  { pattern: /\b(?:interlock|ocap|out\s+of\s+spec|oos\b|excursion|malfunction)\b/i, label: '連鎖／異常規範', weight: 2 },
  { pattern: /\b(?:leak|leaking|drift|pressure\s+drop|temp(?:erature)?\s+(?:high|spike|drift)|fluctuation|unstable)\b/i, label: '製程漂移／壓降', weight: 2 },
  { pattern: /\b(?:stuck|jammed|jam\b|clogged|blocked|misaligned|vibration|particle\s+spike|contamination|failed|failure|timeout|abnormal)\b/i, label: '機台異常狀態', weight: 2 },
  { pattern: /\b(?:jump\s+sensor|sensor\s+jump|pump\s+fault|valve\s+stuck|rf\s+reflected|bypass|loto)\b/i, label: '感測器／關鍵工安', weight: 2 },
  { pattern: /\b(?:urgent|immediately|right\s+now|asap|hurry|check\s+now|troubleshoot)\b/i, label: '急迫處理語氣', weight: 2 },
];

const CAUTION_ZH_RULES: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /(?:警報|跳警|故障|異常|警告|報錯)/, label: '警報／故障訊號', weight: 2 },
  { pattern: /(?:安全連鎖|互鎖|異常處置|斷電掛牌)/, label: '安全連鎖／SOP', weight: 2 },
  { pattern: /(?:漏氣|洩漏|壓降|漂移|偏離|超標|過高|過低|不穩|超時)/, label: '參數異常波動', weight: 2 },
  { pattern: /(?:卡片|卡住|阻塞|失準|微粒飆升|污染|失效|跳晶)/, label: '機台異常狀態', weight: 2 },
  { pattern: /(?:立刻|馬上|緊急|盡快|快點)/, label: '急迫處理語氣', weight: 2 },
];

/**
 * 分析文字的晶圓廠故障碼與警報情緒語境
 */
export function analyzeSpeechContextEmotion(rawText: string): ContextualEmotionAnalysis {
  const text = (rawText || '').trim();
  if (!text) {
    return {
      level: 'neutral',
      score: 0,
      faultCodes: [],
      matchedTriggers: [],
      labelZh: '標準語境',
      shortTagZh: '標準',
      acousticProfile: NEUTRAL_PROFILE,
    };
  }

  // 先移除明確否定正常片語（例如 "with zero error"、"無異常"），避免誤觸焦慮情緒
  const sanitized = text.replace(NEGATED_NORMAL_REGEX, ' ');

  const faultCodeSet = new Set<string>();
  const triggerSet = new Set<string>();
  let score = 0;

  // 1. 偵測具體故障碼／警報代碼
  for (const regex of FAULT_CODE_PATTERNS) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(sanitized)) !== null) {
      const token = (match[0] || '').trim();
      // 過濾非故障碼的純單位或常見型號
      if (!token || /^(?:sc-?\d|lp-?\d|pm-?\d|f\d{1,2}$)/i.test(token)) continue;
      faultCodeSet.add(token.toUpperCase());
    }
  }

  if (faultCodeSet.size > 0) {
    score += 5;
    triggerSet.add(`故障碼 ${Array.from(faultCodeSet)[0]}`);
  }

  // 2. 重度警報關鍵語境
  for (const rule of CRITICAL_EN_RULES) {
    if (rule.pattern.test(sanitized)) {
      score += rule.weight;
      triggerSet.add(rule.label);
    }
  }
  for (const rule of CRITICAL_ZH_RULES) {
    if (rule.pattern.test(sanitized)) {
      score += rule.weight;
      triggerSet.add(rule.label);
    }
  }

  // 3. 警戒異常／故障排查關鍵語境
  for (const rule of CAUTION_EN_RULES) {
    if (rule.pattern.test(sanitized)) {
      score += rule.weight;
      triggerSet.add(rule.label);
    }
  }
  for (const rule of CAUTION_ZH_RULES) {
    if (rule.pattern.test(sanitized)) {
      score += rule.weight;
      triggerSet.add(rule.label);
    }
  }

  // 4. 驚嘆號與緊迫語氣微加權（僅在已有異常詞彙時加分，避免單純歡呼 "Great job!" 誤觸）
  if (score > 0 && /[!！]/.test(sanitized)) {
    score += 1;
  }

  const faultCodes = Array.from(faultCodeSet).slice(0, 3);
  const matchedTriggers = Array.from(triggerSet).slice(0, 3);

  if (score >= 5) {
    return {
      level: 'critical_alarm',
      score,
      faultCodes,
      matchedTriggers,
      labelZh: faultCodes.length > 0
        ? `警報故障碼感知（${faultCodes[0]} · 微焦慮急促）`
        : `警報情境感知（${matchedTriggers[0] || '緊急異常'} · 微焦慮急促）`,
      shortTagZh: faultCodes.length > 0 ? `故障碼 ${faultCodes[0]}` : '警報微焦慮',
      acousticProfile: CRITICAL_PROFILE,
    };
  }

  if (score >= 2) {
    return {
      level: 'caution_alert',
      score,
      faultCodes,
      matchedTriggers,
      labelZh: `異常警戒感知（${matchedTriggers[0] || '故障排查'} · 緊繃專注）`,
      shortTagZh: '警戒緊繃',
      acousticProfile: CAUTION_PROFILE,
    };
  }

  return {
    level: 'neutral',
    score: 0,
    faultCodes: [],
    matchedTriggers: [],
    labelZh: '標準語境',
    shortTagZh: '標準',
    acousticProfile: NEUTRAL_PROFILE,
  };
}
