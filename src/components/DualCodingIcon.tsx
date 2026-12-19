import React from 'react';

export type DualCodingConceptId =
  | 'fishing'
  | 'vehicle'
  | 'pc'
  | 'food'
  | 'daily'
  | 'purge'
  | 'inspect'
  | 'vacuum'
  | 'align'
  | 'sensor'
  | 'chamber'
  | 'light'
  | 'clamp'
  | 'clean'
  | 'replace'
  | 'log'
  | 'alarm';

export interface DualCodingConcept {
  id: DualCodingConceptId;
  labelZh: string;
  accentClass: string;
}

interface ConceptMatcher {
  concept: DualCodingConcept;
  patterns: RegExp[];
}

const CONCEPT_MATCHERS: ConceptMatcher[] = [
  {
    concept: { id: 'fishing', labelZh: '釣魚裝備', accentClass: 'text-sky-300' },
    patterns: [
      /\b(fishing|fish|rod|reel|drag|lure|bait|bite|tackle|hook)\b/i,
      /(釣魚|釣線|釣竿|釣具|捲線器|路亞|咬餌)/,
    ],
  },
  {
    concept: { id: 'vehicle', labelZh: '汽機車養護', accentClass: 'text-amber-300' },
    patterns: [
      /\b(motorcycle|scooter|helmet|tire|brake|parking|bus\s+stop|traffic)\b/i,
      /(重機|機車|汽車|輪胎|胎壓|煞車|安全帽|公車站)/,
    ],
  },
  {
    concept: { id: 'pc', labelZh: '電腦數位', accentClass: 'text-cyan-300' },
    patterns: [
      /\b(laptop|computer|wifi|wi-fi|password|keyboard|mouse)\b/i,
      /(電腦|筆電|密碼|滑鼠|鍵盤|網路)/,
    ],
  },
  {
    concept: { id: 'food', labelZh: '美食生活', accentClass: 'text-emerald-300' },
    patterns: [
      /\b(food|coffee|tea|steak|noodles|crispy|spicy|lunch|dinner|menu|restaurant|market)\b/i,
      /(美食|夜市|點餐|牛排|咖啡|飲料|雞排|餐廳)/,
    ],
  },
  {
    concept: { id: 'daily', labelZh: '生活實用', accentClass: 'text-teal-300' },
    patterns: [
      /\b(weekend|home|rest|friend|shopping|receipt|weather|raining)\b/i,
      /(生活|日常|週末|朋友|逛街|收據|天氣)/,
    ],
  },
  {
    concept: { id: 'purge', labelZh: '氣流吹掃', accentClass: 'text-sky-300' },
    patterns: [
      /\b(purge|purging|purged|blow|nitrogen|n2|gas|flow|mfc|vent|flush|exhaust|airflow|fan|ffu)\b/i,
      /(吹掃|吹驅|氮氣|氣體|氣流|流量|排氣|風扇)/,
    ],
  },
  {
    concept: { id: 'inspect', labelZh: '光學檢視', accentClass: 'text-amber-300' },
    patterns: [
      /\b(check|checking|checked|inspect|inspection|inspected|verify|scan|focus|zoom|lens|aoi|review|monitor|defect|bump|visual|ocr|ocv|sample)\b/i,
      /(檢查|檢視|檢測|對焦|鏡頭|確認|掃描|放大|瑕疵|光學)/,
    ],
  },
  {
    concept: { id: 'vacuum', labelZh: '真空壓力', accentClass: 'text-cyan-300' },
    patterns: [
      /\b(vacuum|leak|leakage|pump|pumping|pressure|gauge|torr|suction|valve)\b/i,
      /(真空|洩漏|漏氣|幫浦|壓力|抽氣|閥門)/,
    ],
  },
  {
    concept: { id: 'align', labelZh: '十字對位', accentClass: 'text-emerald-300' },
    patterns: [
      /\b(align|alignment|aligned|calibrate|calibration|calibrated|position|center|offset|stage|level|adjust|pitch|angle|teach)\b/i,
      /(對位|對準|校正|歸零|水平|偏移|定位|中心)/,
    ],
  },
  {
    concept: { id: 'sensor', labelZh: '感測訊號', accentClass: 'text-violet-300' },
    patterns: [
      /\b(sensor|signal|plc|detect|detected|trigger|interlock|switch|meter|temp|temperature|rf|plasma|power)\b/i,
      /(感測|訊號|偵測|聯鎖|溫度|射頻|電漿|開關)/,
    ],
  },
  {
    concept: { id: 'chamber', labelZh: '腔體機台', accentClass: 'text-slate-300' },
    patterns: [
      /\b(chamber|loadlock|door|seal|o-ring|lid|port|cover|slot|oven|furnace|tool|machine|module|unit)\b/i,
      /(腔體|反應室|腔門|密封|機台|模組|槽位)/,
    ],
  },
  {
    concept: { id: 'light', labelZh: '光源光束', accentClass: 'text-yellow-300' },
    patterns: [
      /\b(light|lighting|lamp|laser|optical|bright|brightness|beam|uv|led|mirror|illumination)\b/i,
      /(光源|燈|光束|雷射|照明|亮度|反射鏡)/,
    ],
  },
  {
    concept: { id: 'clamp', labelZh: '夾爪載具', accentClass: 'text-teal-300' },
    patterns: [
      /\b(clamp|clamped|foup|wafer|arm|robot|gripper|transfer|pick|load|unload|chuck|pin|carrier|substrate|cassette|jig|sucker|roller|holder)\b/i,
      /(夾爪|夾緊|晶圓|手臂|載具|傳送|基板|吸盤|治具)/,
    ],
  },
  {
    concept: { id: 'clean', labelZh: '無塵潔淨', accentClass: 'text-cyan-200' },
    patterns: [
      /\b(clean|cleaning|cleaned|wipe|wash|rinse|particle|filter|dust|ipa|cleanroom|dry|dirty|stain)\b/i,
      /(清潔|潔淨|擦拭|微粒|濾網|濾芯|無塵|髒污)/,
    ],
  },
  {
    concept: { id: 'replace', labelZh: '替換復歸', accentClass: 'text-amber-200' },
    patterns: [
      /\b(replace|replaced|swap|change|reset|restart|recover|recovery|cycle|pm|reboot|install|remove|update)\b/i,
      /(替換|更換|復歸|重啟|保養|恢復|拆裝)/,
    ],
  },
  {
    concept: { id: 'log', labelZh: '紀錄回報', accentClass: 'text-indigo-300' },
    patterns: [
      /\b(log|logged|report|reported|record|handover|shift|note|ticket|status|schedule|checklist|recipe|lot|spec|pass|data)\b/i,
      /(紀錄|記錄|回報|交接|輪班|報告|清單|配方|狀態)/,
    ],
  },
  {
    concept: { id: 'alarm', labelZh: '異常警報', accentClass: 'text-amber-400' },
    patterns: [
      /\b(alarm|alert|error|fault|stop|hold|warn|warning|emergency|safety|loto|lock|trip|code|abnormal|fail|failed|issue|problem)\b/i,
      /(警報|異常|錯誤|故障|停機|鎖定|工安|緊急|警告)/,
    ],
  },
];

export function matchDualCodingConcept(text?: string | null): DualCodingConcept | null {
  const source = String(text ?? '').trim();
  if (!source) return null;
  for (const item of CONCEPT_MATCHERS) {
    if (item.patterns.some((re) => re.test(source))) {
      return item.concept;
    }
  }
  return null;
}

interface DualCodingIconProps {
  text?: string | null;
  fallbackText?: string | null;
  size?: number;
  className?: string;
  showLabel?: boolean;
}

const renderConceptGlyph = (id: DualCodingConceptId) => {
  switch (id) {
    case 'fishing':
      return (
        <>
          <path d="M4 17c2-4 6-6 11-5 2 .4 3.5 1.5 5 3-1.5 1.5-3 2.6-5 3-5 1-9-1-11-5Z" />
          <path d="M4 12l2.5 2.5L4 17" />
          <circle cx="15.5" cy="14" r="0.9" fill="currentColor" stroke="none" />
          <path d="M12 3v6a2 2 0 0 0 4 0" />
        </>
      );
    case 'vehicle':
      return (
        <>
          <circle cx="7" cy="17" r="2.5" />
          <circle cx="17" cy="17" r="2.5" />
          <path d="M4.5 17H3v-4l2.5-4h9l3 4H21v4h-1.5" />
          <path d="M9.5 17h5" />
        </>
      );
    case 'pc':
      return (
        <>
          <rect x="4" y="5" width="16" height="11" rx="2" />
          <path d="M2.5 19h19" />
        </>
      );
    case 'food':
      return (
        <>
          <path d="M4 11h16a7 7 0 0 1-14 0Z" />
          <path d="M8 7c0-1.2 1-2 1-3M12 7c0-1.2 1-2 1-3M16 7c0-1.2 1-2 1-3" />
          <path d="M6 19h12" />
        </>
      );
    case 'daily':
      return (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
        </>
      );
    case 'purge':
      return (
        <>
          <path d="M3 8h11a2.5 2.5 0 1 0-2.2-3.7" />
          <path d="M3 12h15a2.5 2.5 0 1 1-2.2 3.7" />
          <path d="M3 16h8" />
        </>
      );
    case 'inspect':
      return (
        <>
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="M15.2 15.2 20 20" />
          <path d="M8.5 10.5h4" />
        </>
      );
    case 'vacuum':
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M8 12h8" />
          <path d="M10.5 9.5 8 12l2.5 2.5" />
          <path d="M13.5 9.5 16 12l-2.5 2.5" />
        </>
      );
    case 'align':
      return (
        <>
          <circle cx="12" cy="12" r="6.5" />
          <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
        </>
      );
    case 'sensor':
      return (
        <>
          <circle cx="12" cy="12" r="2" />
          <path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6" />
          <path d="M15.8 8.2a5.4 5.4 0 0 1 0 7.6" />
          <path d="M5.2 5.2a9.6 9.6 0 0 0 0 13.6" />
          <path d="M18.8 5.2a9.6 9.6 0 0 1 0 13.6" />
        </>
      );
    case 'chamber':
      return (
        <>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
          <path d="M7.5 4.5v15" />
          <path d="M11 10h6M11 14h4" />
        </>
      );
    case 'light':
      return (
        <>
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" />
        </>
      );
    case 'clamp':
      return (
        <>
          <path d="M7 5 4.5 9.5V15L7 19" />
          <path d="M17 5 19.5 9.5V15L17 19" />
          <rect x="8.5" y="9" width="7" height="6" rx="1.2" />
        </>
      );
    case 'clean':
      return (
        <>
          <path d="M12 3.5 13.8 8.7 19 10.5l-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8Z" />
          <path d="M18.5 16.5v3M17 18h3" />
        </>
      );
    case 'replace':
      return (
        <>
          <path d="M19 8.5A7.5 7.5 0 0 0 6.5 6.8L4.5 9" />
          <path d="M4.5 5v4h4" />
          <path d="M5 15.5a7.5 7.5 0 0 0 12.5 1.7L19.5 15" />
          <path d="M19.5 19v-4h-4" />
        </>
      );
    case 'log':
      return (
        <>
          <rect x="5" y="4" width="14" height="16" rx="2" />
          <path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" />
          <path d="M8.5 9.5h7M8.5 13h7M8.5 16.5h4.5" />
        </>
      );
    case 'alarm':
      return (
        <>
          <path d="M7 16v-3a5 5 0 0 1 10 0v3" />
          <path d="M5 16h14a1 1 0 0 1 1 1v2H4v-2a1 1 0 0 1 1-1Z" />
          <path d="M12 3.5v2M5.5 6.5l1.4 1.4M18.5 6.5l-1.4 1.4" />
        </>
      );
  }
};

export const DualCodingIcon: React.FC<DualCodingIconProps> = ({
  text,
  fallbackText,
  size = 14,
  className = '',
  showLabel = false,
}) => {
  const concept = matchDualCodingConcept(text) || matchDualCodingConcept(fallbackText);
  if (!concept) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 ${concept.accentClass} ${className}`}
      title={`視覺記憶圖示：${concept.labelZh}`}
      aria-label={concept.labelZh}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0"
      >
        {renderConceptGlyph(concept.id)}
      </svg>
      {showLabel && (
        <span className="text-[10px] font-sans font-bold leading-none opacity-85 whitespace-nowrap">
          {concept.labelZh}
        </span>
      )}
    </span>
  );
};
