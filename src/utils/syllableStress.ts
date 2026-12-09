// 單字重音節視覺化拆解引擎 (Primary Stressed Syllable Highlighter)
// 專為零基礎成人英文學習者設計：多音節單字直接以大寫粗體標出重音節（如 SEN-sor、a-LIGN、VAC-uum、READ-y）

export interface SyllableSegment {
  text: string;
  stressed: boolean;
}

// 高頻晶圓廠與日常多音節單字重音對照表（使用 * 標記主重音節，例如 '*sen-sor'）
const STRESS_PATTERN_MAP: Record<string, string> = {
  // 核心設備與感測器
  sensor: '*sen-sor',
  sensors: '*sen-sors',
  align: 'a-*lign',
  aligned: 'a-*ligned',
  alignment: 'a-*lign-ment',
  vacuum: '*vac-uum',
  ready: '*read-y',
  chamber: '*cham-ber',
  chambers: '*cham-bers',
  wafer: '*wa-fer',
  wafers: '*wa-fers',
  motor: '*mo-tor',
  motors: '*mo-tors',
  robot: '*ro-bot',
  robots: '*ro-bots',
  laser: '*la-ser',
  plasma: '*plas-ma',
  slurry: '*slur-ry',
  heater: '*hea-ter',
  chiller: '*chil-ler',
  filter: '*fil-ter',
  filters: '*fil-ters',
  scrubber: '*scrub-ber',
  exhaust: 'ex-*haust',
  pressure: '*pres-sure',
  signal: '*sig-nal',
  signals: '*sig-nals',
  power: '*pow-er',
  supply: 'sup-*ply',
  system: '*sys-tem',
  module: '*mod-ule',
  station: '*sta-tion',
  carrier: '*car-ri-er',
  cassette: 'cas-*sette',
  nozzle: '*noz-zle',
  gasket: '*gas-ket',
  cylinder: '*cyl-in-der',
  generator: '*gen-er-a-tor',
  frequency: '*fre-quen-cy',
  interlock: '*in-ter-lock',
  substrate: '*sub-strate',
  underfill: '*un-der-fill',
  barcode: '*bar-code',
  layout: '*lay-out',
  pattern: '*pat-tern',
  sample: '*sam-ple',
  golden: '*gold-en',
  dummy: '*dum-my',
  offset: '*off-set',
  focus: '*fo-cus',
  recipe: '*rec-i-pe',
  status: '*sta-tus',
  error: '*er-ror',
  alarm: 'a-*larm',
  warning: '*warn-ing',
  timeout: '*time-out',
  remote: 're-*mote',
  manual: '*man-u-al',
  auto: '*au-to',
  normal: '*nor-mal',
  stable: '*sta-ble',
  active: '*ac-tive',
  working: '*work-ing',
  running: '*run-ning',
  damaged: '*dam-aged',
  broken: '*bro-ken',
  missing: '*miss-ing',
  blocked: '*blocked',
  open: '*o-pen',
  empty: '*emp-ty',
  loaded: '*load-ed',
  unloaded: 'un-*load-ed',
  // 常用工程動詞
  calibrate: '*cal-i-brate',
  calibration: 'cal-i-*bra-tion',
  monitor: '*mon-i-tor',
  inspect: 'in-*spect',
  inspection: 'in-*spec-tion',
  replace: 're-*place',
  replaced: 're-*placed',
  adjust: 'ad-*just',
  adjusted: 'ad-*just-ed',
  verify: '*ver-i-fy',
  verified: '*ver-i-fied',
  confirm: 'con-*firm',
  confirmed: 'con-*firmed',
  reset: 're-*set',
  restart: 're-*start',
  reboot: 're-*boot',
  recover: 're-*cov-er',
  recovery: 're-*cov-er-y',
  transfer: '*trans-fer',
  measure: '*mea-sure',
  measurement: '*mea-sure-ment',
  optical: '*op-ti-cal',
  particle: '*par-ti-cle',
  particles: '*par-ti-cles',
  defect: '*de-fect',
  defects: '*de-fects',
  submit: 'sub-*mit',
  report: 're-*port',
  record: 're-*cord',
  update: 'up-*date',
  upload: 'up-*load',
  download: '*down-load',
  complete: 'com-*plete',
  completed: 'com-*plet-ed',
  finish: '*fin-ish',
  finished: '*fin-ished',
  follow: '*fol-low',
  bypass: '*by-pass',
  isolate: '*i-so-late',
  evacuate: 'e-*vac-u-ate',
  procedure: 'pro-*ce-dure',
  protocol: '*pro-to-col',
  maintenance: '*main-te-nance',
  preventive: 'pre-*ven-tive',
  emergency: 'e-*mer-gen-cy',
  safety: '*safe-ty',
  cleanroom: '*clean-room',
  handover: '*hand-o-ver',
  engineer: 'en-gi-*neer',
  temperature: '*tem-per-a-ture',
  contamination: 'con-tam-i-*na-tion',
  lithography: 'li-*thog-ra-phy',
  equipment: 'e-*quip-ment',
  parameter: 'pa-*ram-e-ter',
  parameters: 'pa-*ram-e-ters',
  component: 'com-*po-nent',
  interface: '*in-ter-face',
  controller: 'con-*trol-ler',
  voltage: '*volt-age',
  current: '*cur-rent',
  resistance: 're-*sis-tance',
  impedance: 'im-*pe-dance',
  chambered: '*cham-bered',
  immediately: 'im-*me-di-ate-ly',
  properly: '*prop-er-ly',
  correctly: 'cor-*rect-ly',
  today: 'to-*day',
  before: 'be-*fore',
  after: '*af-ter',
  during: '*dur-ing',
  again: 'a-*gain',
  readying: '*read-y-ing',
  checking: '*check-ing',
  testing: '*test-ing',
  tuning: '*tun-ing',
  leaking: '*leak-ing',
  clamping: '*clamp-ing',
  purging: '*purg-ing',
  cooling: '*cool-ing',
  heating: '*heat-ing',
  loading: '*load-ing',
  scanning: '*scan-ning',
  vision: '*vi-sion',
  camera: '*cam-er-a',
  image: '*im-age',
  surface: '*sur-face',
  circuit: '*cir-cuit',
  silicon: '*sil-i-con',
  package: '*pack-age',
  packaging: '*pack-ag-ing',
  assembly: 'as-*sem-bly',
  process: '*pro-cess',
  product: '*prod-uct',
  quality: '*qual-i-ty',
  standard: '*stan-dard',
  average: '*av-er-age',
  critical: '*crit-i-cal',
  warningly: '*warn-ing-ly',
  handler: '*han-dler',
  prober: '*pro-ber',
  tester: '*tes-ter',
  oven: '*o-ven',
  chamberb: '*cham-ber',
  position: 'po-*si-tion',
  location: 'lo-*ca-tion',
  rotation: 'ro-*ta-tion',
  vibration: 'vi-*bra-tion',
  condition: 'con-*di-tion',
  connection: 'con-*nec-tion',
  direction: 'di-*rec-tion',
  detection: 'de-*tec-tion',
  protection: 'pro-*tec-tion',
  production: 'pro-*duc-tion',
  machine: 'ma-*chine',
  panel: '*pan-el',
  button: '*but-ton',
  cable: '*ca-ble',
  level: '*lev-el',
  value: '*val-ue',
  limit: '*lim-it',
  window: '*win-dow',
  monitorin: '*mon-i-tor',
  monitoring: '*mon-i-tor-ing',
  calibrating: '*cal-i-brat-ing',
  inspecting: 'in-*spect-ing',
  replacing: 're-*plac-ing',
  adjusting: 'ad-*just-ing',
  verifying: '*ver-i-fy-ing',
  handling: '*han-dling',
  cleaning: '*clean-ing',
  matching: '*match-ing',
};

function parseStressPattern(pattern: string): SyllableSegment[] | null {
  const parts = pattern.split('-').filter(Boolean);
  if (parts.length < 2) return null;
  const segments: SyllableSegment[] = parts.map((raw) => {
    const stressed = raw.startsWith('*');
    const clean = stressed ? raw.slice(1) : raw;
    return {
      text: stressed ? clean.toUpperCase() : clean.toLowerCase(),
      stressed,
    };
  });
  return segments.some((s) => s.stressed) ? segments : null;
}

/**
 * 取得多音節單字的重音節視覺化片段（例如 sensor -> [{text: 'SEN', stressed: true}, {text: 'sor', stressed: false}]）
 * 單音節單字或縮寫（如 I, the, check, light, EUV, B）回傳 null，保持畫面清爽。
 */
export function getStressedSyllableParts(
  rawWord: string,
  syllablesHint?: string,
  kkPhonetic?: string
): SyllableSegment[] | null {
  const clean = rawWord.replace(/[^a-zA-Z]/g, '').toLowerCase();
  if (!clean || clean.length < 4) return null;

  // 全大寫縮寫（如 FOUP、EUV、AOI、PM）不拆音節
  const alphaOnly = rawWord.replace(/[^a-zA-Z]/g, '');
  if (alphaOnly.length >= 2 && alphaOnly === alphaOnly.toUpperCase()) {
    return null;
  }

  // 1. 優先查精準字典表
  const mapped = STRESS_PATTERN_MAP[clean];
  if (mapped) {
    return parseStressPattern(mapped);
  }

  // 2. 次選：依詞典提供的 syllablesHint (如 'read·y'、'cal·i·brate') 與 KK 音標重音符號推算
  if (syllablesHint && /[·.\-]/.test(syllablesHint)) {
    const rawSyls = syllablesHint
      .split(/[·.\-]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawSyls.length >= 2) {
      let stressedIdx = 0;
      if (kkPhonetic) {
        const cleanKk = kkPhonetic.replace(/[\[\]\/]/g, '');
        const markIdx = cleanKk.search(/[ˈ'`ˋ]/);
        if (markIdx > 0) {
          const ratio = markIdx / Math.max(1, cleanKk.length);
          stressedIdx = Math.min(rawSyls.length - 1, Math.max(0, Math.round(ratio * rawSyls.length)));
        }
      }
      return rawSyls.map((syl, idx) => ({
        text: idx === stressedIdx ? syl.toUpperCase() : syl.toLowerCase(),
        stressed: idx === stressedIdx,
      }));
    }
  }

  return null;
}
