import type { ContentDomain, DriveMiniStory } from '../types';

export interface AntiMistranslationCard {
  id: string;
  term: string;
  domain: ContentDomain;
  wrongLiteralEn: string;
  wrongNoteZh: string;
  rightEn: string;
  rightZh: string;
  shortExampleEn: string;
  shortExampleZh: string;
  kkPhonetic: string;
  sceneTag: string;
}

export interface ChinglishQuizItem {
  id: string;
  domain: ContentDomain;
  categoryTag: string;
  promptZh: string;
  wrongLiteralEn: string;
  whyWrongZh: string;
  nativeEn: string;
  exampleEn: string;
  exampleZh: string;
  kkPhonetic: string;
}

export interface FieldQuickLookupItem {
  id: string;
  domain: ContentDomain;
  keywords: string[];
  zhTitle: string;
  naturalSpokenEn: string;
  naturalSpokenZh: string;
  fabTermEn: string;
  fabTermZh: string;
  kkPhonetic: string;
  avoidNoteZh?: string;
}

const HOBBY_HINTS =
  /釣魚|海釣|路亞|魚竿|捲線器|碳纖維|重機|機車|汽車|洗車|保養車|跑山|機油|胎壓|露營|釣具|3c|相機|鍵盤|耳機|手機|diy|fishing|reel|lure|rod|drag|carbon|moto|motorcycle|bike|helmet|tire|oil change|garage|camping|gadget/i;

const LIFE_HINTS =
  /咖啡|午餐|晚餐|宵夜|夜市|便當|點餐|餐廳|旅遊|機場|飯店|超商|買單|塞車|公車|站牌|生活|日常|美食|水餃|湯圓|高麗菜|伴手禮|電話|問路|購物|散步|週末|家庭|coffee|menu|dinner|lunch|order|check please|bus stop|traffic|travel|hotel|airport|passport|soup|noodle|dumpling|souvenir|weekend|grocery/i;

const FAB_HINTS =
  /無塵室|晶圓|機台|製程|氣體|真空|幫浦|感測器|光學|對焦|基板|焊錫|錫球|板彎|氣管|漏氣|警報|點檢|交接|交班|簽核|烘烤爐|烤箱|實驗設計|貼片|上料|下料|配方|吸嘴|良率|aoi|smt|dip|secs|cim|plc|wafer|fab|cleanroom|vacuum|pump|sensor|chamber|valve|alarm|recipe|solder|warpage|wetting|nozzle|loader|unloader|substrate|doe|mount data|heater|recalibrate|auto-teach|vision alignment|off-site|on-site/i;

/**
 * 嚴格領域隔離推論（hobby / life / fab）
 * 鐵律：hobby 與 life 絕不可退回 fab 預設值或工程術語。
 */
export function inferContentDomain(input: {
  domain?: ContentDomain;
  theme?: string;
  category?: string;
  scenario?: string;
  title?: string;
  text?: string;
}): ContentDomain {
  if (input.domain === 'fab' || input.domain === 'life' || input.domain === 'hobby') {
    return input.domain;
  }

  const theme = String(input.theme || '').toLowerCase();
  if (theme === 'moto' || theme === 'hobby') return 'hobby';
  if (theme === 'daily' || theme === 'life') return 'life';

  const combined = [
    input.category || '',
    input.scenario || '',
    input.title || '',
    input.text || '',
  ].join(' ');

  if (HOBBY_HINTS.test(combined)) return 'hobby';
  if (LIFE_HINTS.test(combined) && !FAB_HINTS.test(combined)) return 'life';
  if (FAB_HINTS.test(combined)) return 'fab';

  const cat = String(input.category || '').toLowerCase();
  if (
    cat.includes('daily') ||
    cat.includes('life') ||
    cat.includes('food') ||
    cat.includes('travel') ||
    cat.includes('生活')
  ) {
    return 'life';
  }
  if (cat.includes('hobby') || cat.includes('moto') || cat.includes('fish') || cat.includes('興趣')) {
    return 'hobby';
  }

  return 'fab';
}

/**
 * 1. 防機翻誤譯（antiMistranslation）雙境卡片庫
 * 專治現場最常翻錯的高頻中翻英地雷，所有例句控制在 3-6 字極簡短句
 */
export const ANTI_MISTRANSLATION_CARDS: AntiMistranslationCard[] = [
  {
    id: 'anti-mount-data',
    term: 'Mount data / Import mount data',
    domain: 'fab',
    wrongLiteralEn: 'Mountain data / Stick data',
    wrongNoteZh: '機翻常翻成「掛載資料」或字面「山」，SMT 現場其實是指貼片座標檔',
    rightEn: 'Import the mount data.',
    rightZh: '匯入貼片座標檔。',
    shortExampleEn: 'Import mount data first.',
    shortExampleZh: '先匯入貼片座標檔。',
    kkPhonetic: '[ɪmˈpɔrt maʊnt ˈdetə]',
    sceneTag: 'SMT 貼片防誤譯',
  },
  {
    id: 'anti-doe',
    term: 'DOE (Design of Experiments)',
    domain: 'fab',
    wrongLiteralEn: 'Do E / Female deer',
    wrongNoteZh: '不是母鹿也不是隨便測試，是工程界標準「實驗設計（跑參數矩陣）」',
    rightEn: 'Run a quick DOE.',
    rightZh: '跑一組實驗設計參數。',
    shortExampleEn: 'We need a DOE test.',
    shortExampleZh: '我們要跑實驗設計驗證。',
    kkPhonetic: '[ˈdi ˈo ˈi]',
    sceneTag: '製程驗證防誤譯',
  },
  {
    id: 'anti-offsite-onsite',
    term: 'off-site vs on-site',
    domain: 'fab',
    wrongLiteralEn: 'Out company / In factory',
    wrongNoteZh: '外派駐廠不用講 out company；到客戶廠叫 on-site，遠端或廠外叫 off-site',
    rightEn: 'I am on-site today.',
    rightZh: '我今天駐廠（在客戶現場）。',
    shortExampleEn: 'Join off-site tomorrow.',
    shortExampleZh: '明天改遠端／廠外支援。',
    kkPhonetic: '[ˈɔf saɪt / ˈɑn saɪt]',
    sceneTag: '駐廠外派防誤譯',
  },
  {
    id: 'anti-presentation-end',
    term: '簡報結束 / 報告結束',
    domain: 'fab',
    wrongLiteralEn: 'My report is finish.',
    wrongNoteZh: '少說 finish 當收尾，母語職場最自然簡短是這兩句',
    rightEn: "That's all. Thank you.",
    rightZh: '以上報告完畢，謝謝大家。',
    shortExampleEn: 'Thank you for listening.',
    shortExampleZh: '謝謝各位聆聽（簡報結束）。',
    kkPhonetic: '[ðæts ɔl θæŋk ju]',
    sceneTag: '簡報收尾防誤譯',
  },
  {
    id: 'anti-oven-baking',
    term: '烤箱 / 烘烤爐 (Oven / Baking oven)',
    domain: 'fab',
    wrongLiteralEn: 'Roast box / Bake machine',
    wrongNoteZh: '製程用工業烘烤爐講 oven 或 curing oven，別直翻烤肉箱',
    rightEn: 'Put it in the oven.',
    rightZh: '把料件放進烘烤爐。',
    shortExampleEn: 'Check the baking oven.',
    shortExampleZh: '檢查烘烤爐狀態。',
    kkPhonetic: '[ˈʌvən / ˈbekɪŋ ˈʌvən]',
    sceneTag: '機台設備防誤譯',
  },
  {
    id: 'anti-sample-confirmed',
    term: '樣品已確認 (Sample confirmed)',
    domain: 'fab',
    wrongLiteralEn: 'Sample is already OK check.',
    wrongNoteZh: '交接或回信只要 2-3 字最專業俐落',
    rightEn: 'Sample confirmed.',
    rightZh: '樣品已確認。',
    shortExampleEn: 'Sample confirmed. Ready now.',
    shortExampleZh: '樣品已確認，可以開始了。',
    kkPhonetic: '[ˈsæmpəl kənˈfɝmd]',
    sceneTag: '交接確認防誤譯',
  },
  {
    id: 'anti-lower-left',
    term: '左下角 (Lower left corner)',
    domain: 'fab',
    wrongLiteralEn: 'Down left angle',
    wrongNoteZh: '看 AOI 影像別說 down left angle，用 lower left corner 一秒定位',
    rightEn: 'Check the lower left corner.',
    rightZh: '看一下左下角。',
    shortExampleEn: 'Zoom in lower left corner.',
    shortExampleZh: '放大左下角位置。',
    kkPhonetic: '[ˈloɚ lɛft ˈkɔrnɚ]',
    sceneTag: 'AOI 定位防誤譯',
  },
  {
    id: 'anti-move-left',
    term: '往左邊移 (Move to the left side)',
    domain: 'fab',
    wrongLiteralEn: 'Go left hand side walk',
    wrongNoteZh: '調治具、移動鏡頭或移物最自然的一句指令',
    rightEn: 'Move to the left side.',
    rightZh: '移到左邊那一側。',
    shortExampleEn: 'Move it slightly left.',
    shortExampleZh: '往左微調一點。',
    kkPhonetic: '[muv tu ðə lɛft saɪd]',
    sceneTag: '現場調機防誤譯',
  },
  {
    id: 'anti-heater-temp',
    term: '加熱器溫度 (Heater temp)',
    domain: 'fab',
    wrongLiteralEn: 'Hot machine degree',
    wrongNoteZh: '口語常把 temperature 簡稱 temp，說 heater temp 最像老手',
    rightEn: 'Check the heater temp.',
    rightZh: '檢查加熱器溫度。',
    shortExampleEn: 'Heater temp looks stable.',
    shortExampleZh: '加熱器溫度看起來很穩。',
    kkPhonetic: '[ˈhitɚ tɛmp]',
    sceneTag: '溫控點檢防誤譯',
  },
  {
    id: 'anti-rehearsal',
    term: '先排練一下 (Quick rehearsal)',
    domain: 'life',
    wrongLiteralEn: 'Practice show one time',
    wrongNoteZh: '上台簡報或稽核前順稿，用 rehearsal（彩排／排練）最精準',
    rightEn: "Let's do a quick rehearsal.",
    rightZh: '我們先快速排練一次。',
    shortExampleEn: 'One quick rehearsal first.',
    shortExampleZh: '先快速彩排一遍。',
    kkPhonetic: '[kwɪk rɪˈhɝsəl]',
    sceneTag: '簡報排練防誤譯',
  },
];

/**
 * 2. 擴充 AOI 光學現場排錯 & SMT/DIP 選擇性焊錫與機電維護 2 人實戰對話故事
 * 嚴格遵守每句 3-6 個英文單字、4-6 句真實雙人對話、domain: 'fab'
 */
export const AOI_SMT_FIELD_DIALOGUES: DriveMiniStory[] = [
  {
    id: 'story-aoi-optical-debug-01',
    title: 'AOI 光學排錯：陰影、板彎與吃錫不良',
    theme: 'cleanroom',
    themeLabel: 'AOI 光學實戰',
    durationLabel: '約 2 分鐘',
    domain: 'fab',
    isRolePlayDialogue: true,
    roleALabel: '產線工程師 A',
    roleBLabel: '你（AOI 支援 B）',
    summaryZh: '面對誤報陰影、基板板彎、吃錫不良與高度失焦，用 6 句超短英文完成重新教導校準。',
    storyOpeningZh:
      '現場 AOI 連續跳假警報，你走過去看螢幕：原來是頂光太強造成陰影，加上板子微微翹曲。聽聽兩人怎麼用 4 到 5 個字快速排錯！',
    funFactZh: '現場口語把光學調整講 tune the lighting，板彎叫 board warpage，吃錫不良叫 poor solder wetting。',
    keywordsZh: ['陰影光源', '板彎', '吃錫不良', '元件高度', '自動教導'],
    scenes: [
      {
        sceneIndex: 1,
        keywordZh: '陰影與光源',
        narrationZh: '螢幕畫面左邊一團黑，A 先指出陰影太重需要調光。',
        english: 'Too much shadow here.',
        chinese: '這邊陰影太重了。',
        phonetic: '吐 瑪屈 謝抖 希爾',
        zhuyin: 'ㄊㄨˋ ㄇㄚˇ-ㄑㄩ ㄒㄧㄝˋ-ㄉㄡˇ ㄒㄧ-ㄦ',
        kk: '[tu mʌtʃ ˈʃædo hɪr]',
        speakerRole: 'partner',
        speakerLabel: '產線工程師 A',
        polysemyTip: 'shadow = 陰影（光學檢測最常造成誤判）',
      },
      {
        sceneIndex: 2,
        keywordZh: '調頂部光源',
        narrationZh: '你立刻回應把頂光亮度微調一下。',
        english: 'Adjust the top lighting.',
        chinese: '調整一下頂部光源。',
        phonetic: '額加斯特 勒 踏普 賴廷',
        zhuyin: 'ㄜ-ㄐㄧㄚ-ㄙ-ㄊㄜ ㄌㄜ ㄊㄚˋ-ㄆㄨ ㄌㄞˋ-ㄊㄧㄥˊ',
        kk: '[əˈdʒʌst ðə tɑp ˈlaɪtɪŋ]',
        speakerRole: 'protagonist',
        speakerLabel: '你（AOI 支援 B）',
        polysemyTip: 'lighting = 照明／光源設定',
      },
      {
        sceneIndex: 3,
        keywordZh: '基板板彎',
        narrationZh: '調完燈發現板子邊緣不平，A 提醒有板彎。',
        english: 'The board has warpage.',
        chinese: '這片板子有板彎。',
        phonetic: '勒 博德 亥茲 沃匹居',
        zhuyin: 'ㄌㄜ ㄅㄛˊ-ㄉㄜˊ ㄏㄞˋ-ㄗ ㄨㄛˋ-ㄆㄧ-ㄐㄩ',
        kk: '[ðə bɔrd hæz ˈwɔrpɪdʒ]',
        speakerRole: 'partner',
        speakerLabel: '產線工程師 A',
        polysemyTip: 'board warpage = 板彎／翹曲',
      },
      {
        sceneIndex: 4,
        keywordZh: '吃錫不良',
        narrationZh: '放大左下角焊點，你發現有吃錫不良。',
        english: 'Check poor solder wetting.',
        chinese: '檢查吃錫不良的位置。',
        phonetic: '卻克 普爾 沙德 威廷',
        zhuyin: 'ㄑㄩㄝˋ-ㄎㄜ ㄆㄨˇ-ㄦ ㄕㄚ-ㄉㄜˊ ㄨㄟ-ㄊㄧㄥˊ',
        kk: '[tʃɛk pʊr ˈsɑdɚ ˈwɛtɪŋ]',
        speakerRole: 'protagonist',
        speakerLabel: '你（AOI 支援 B）',
        polysemyTip: 'solder wetting = 焊錫潤濕（吃錫狀態）',
      },
      {
        sceneIndex: 5,
        keywordZh: '高度與對焦',
        narrationZh: '大顆零件高度不同，A 提醒對焦確認高度。',
        english: 'Check component height focus.',
        chinese: '確認元件高度與對焦。',
        phonetic: '卻克 康波嫩特 亥特 佛克斯',
        zhuyin: 'ㄑㄩㄝˋ-ㄎㄜ ㄎㄤ-ㄅㄛ-ㄋㄣ-ㄊㄜ ㄏㄞˋ-ㄊㄜ ㄈㄛˊ-ㄎㄜ-ㄙ',
        kk: '[tʃɛk kəmˈponənt haɪt ˈfokəs]',
        speakerRole: 'partner',
        speakerLabel: '產線工程師 A',
        polysemyTip: 'component height = 元件高度；focus = 焦距',
      },
      {
        sceneIndex: 6,
        keywordZh: '自動教導校準',
        narrationZh: '你跑一次自動教導並重新校準，收工！',
        english: 'Run auto-teach and recalibrate.',
        chinese: '執行自動教導並重新校準。',
        phonetic: '讓 歐透替取 安 瑞卡利布瑞特',
        zhuyin: 'ㄖㄤˋ ㄡ-ㄊㄡˋ-ㄊㄧˋ-ㄑㄩˇ ㄢ ㄖㄨㄟˋ-ㄎㄚˇ-ㄌㄧˋ-ㄅㄨ-ㄖㄨㄟˋ-ㄊㄜ',
        kk: '[rʌn ˈɔto titʃ ænd riˈkæləˌbret]',
        speakerRole: 'protagonist',
        speakerLabel: '你（AOI 支援 B）',
        polysemyTip: 'recalibrate = 重新校準（re- 再次 + calibrate 校準）',
      },
    ],
  },
  {
    id: 'story-smt-dip-maintenance-02',
    title: 'SMT / DIP 選擇性焊錫與氣管檢修',
    theme: 'cleanroom',
    themeLabel: 'SMT 機電保養',
    durationLabel: '約 2 分鐘',
    domain: 'fab',
    isRolePlayDialogue: true,
    roleALabel: '設備技師 A',
    roleBLabel: '你（維護工程師 B）',
    summaryZh: '手焊太慢改選擇性焊錫，並快速更換漏氣氣管、做氣密測試與視覺對位，全句 3-5 字。',
    storyOpeningZh:
      '產線 DIP 插件區剛換上選擇性焊錫機，突然聽見嘶嘶漏氣聲！聽聽兩位工程師如何用超簡短英文搞定換氣管、測漏與對位。',
    funFactZh: '氣壓管在廠內直接講 air tube，測漏叫 leak check，視覺對位叫 vision alignment，短又超好用。',
    keywordsZh: ['選擇性焊錫', '氣管漏氣', '更換氣管', '氣密測試', '視覺對位'],
    scenes: [
      {
        sceneIndex: 1,
        keywordZh: '改選擇性焊錫',
        narrationZh: 'A 說手焊太花時間，建議直接上選擇性焊錫。',
        english: 'Try selective soldering now.',
        chinese: '現在改用選擇性焊錫。',
        phonetic: '踹 賽雷克提夫 沙德林 鬧',
        zhuyin: 'ㄔㄨㄞˋ ㄙㄞˋ-ㄌㄟˊ-ㄎㄜ-ㄊㄧˊ-ㄈㄨ ㄕㄚ-ㄉㄜˊ-ㄌㄧㄥˊ ㄋㄠˋ',
        kk: '[traɪ səˈlɛktɪv ˈsɑdɚɪŋ naʊ]',
        speakerRole: 'partner',
        speakerLabel: '設備技師 A',
        polysemyTip: 'selective soldering = 選擇性焊錫（取代 DIP 傳統手焊）',
      },
      {
        sceneIndex: 2,
        keywordZh: '氣管漏氣',
        narrationZh: '你一聽聲音就抓到問題：氣管在漏氣。',
        english: 'The air tube leaks.',
        chinese: '這條氣管在漏氣。',
        phonetic: '勒 艾爾 兔布 利克斯',
        zhuyin: 'ㄌㄜ ㄞˋ-ㄦ ㄊㄨˋ-ㄅㄨ ㄌㄧˋ-ㄎㄜ-ㄙ',
        kk: '[ðə ɛr tub liks]',
        speakerRole: 'protagonist',
        speakerLabel: '你（維護工程師 B）',
        polysemyTip: 'air tube = 氣壓管／空壓管',
      },
      {
        sceneIndex: 3,
        keywordZh: '更換氣管',
        narrationZh: 'A 立刻拿備品過來，請你先換掉氣管。',
        english: 'Replace the air tube.',
        chinese: '把這條氣管換掉。',
        phonetic: '瑞普雷斯 勒 艾爾 兔布',
        zhuyin: 'ㄖㄨㄟˋ-ㄆㄨ-ㄌㄟˋ-ㄙ ㄌㄜ ㄞˋ-ㄦ ㄊㄨˋ-ㄅㄨ',
        kk: '[rɪˈples ðə ɛr tub]',
        speakerRole: 'partner',
        speakerLabel: '設備技師 A',
        polysemyTip: 'replace = 更換（換新零件萬用動詞）',
      },
      {
        sceneIndex: 4,
        keywordZh: '測漏檢查',
        narrationZh: '接好新管子後，你做個快速測漏確認氣壓穩定。',
        english: 'Run a quick leak check.',
        chinese: '做一次快速測漏檢查。',
        phonetic: '讓 額 奎克 利克 卻克',
        zhuyin: 'ㄖㄤˋ ㄜ ㄎㄨㄟˊ-ㄎㄜ ㄌㄧˋ-ㄎㄜ ㄑㄩㄝˋ-ㄎㄜ',
        kk: '[rʌn ə kwɪk lik tʃɛk]',
        speakerRole: 'protagonist',
        speakerLabel: '你（維護工程師 B）',
        polysemyTip: 'leak check = 測漏／氣密檢查',
      },
      {
        sceneIndex: 5,
        keywordZh: '視覺對位',
        narrationZh: '氣壓正常了，A 請你最後確認視覺對位就放行。',
        english: 'Check the vision alignment.',
        chinese: '檢查一下視覺對位。',
        phonetic: '卻克 勒 維準 額賴門特',
        zhuyin: 'ㄑㄩㄝˋ-ㄎㄜ ㄌㄜ ㄨㄟˊ-ㄓㄨㄣˇ ㄜ-ㄌㄞˋ-ㄇㄣ-ㄊㄜ',
        kk: '[tʃɛk ðə ˈvɪʒən əˈlaɪnmənt]',
        speakerRole: 'partner',
        speakerLabel: '設備技師 A',
        polysemyTip: 'vision alignment = 視覺對位校準',
      },
    ],
  },
];

/**
 * 3. 中式英文抓錯駕車抽考庫（12 題，融入綜合電台自動輪播）
 * 節奏：中文出題＋好笑直譯 → 停頓 3 秒讓駕駛想 → 揭曉道地英文＋生活短句
 */
export const CHINGLISH_QUIZ_BANK: ChinglishQuizItem[] = [
  {
    id: 'cq-souvenir',
    domain: 'life',
    categoryTag: '旅遊美食抓錯',
    promptZh: '「伴手禮」英文怎麼說？',
    wrongLiteralEn: 'Hand gift / Follow hand gift',
    whyWrongZh: '老外聽 hand gift 會以為是「手部禮物」，旅遊土產或伴手禮直接說 souvenir！',
    nativeEn: 'souvenir / local treats',
    exampleEn: 'I bought local souvenirs.',
    exampleZh: '我買了當地伴手禮。',
    kkPhonetic: '[ˌsuvəˈnɪr]',
  },
  {
    id: 'cq-last-three-digits',
    domain: 'life',
    categoryTag: '生活取貨抓錯',
    promptZh: '超商取貨問「電話後三碼」怎麼說？',
    wrongLiteralEn: 'Phone back three number',
    whyWrongZh: '後三碼的「碼」是 digit（單一數字），最後三碼用 last three digits 最道地！',
    nativeEn: 'the last three digits',
    exampleEn: 'Last three digits, please.',
    exampleZh: '請報電話後三碼。',
    kkPhonetic: '[læst θri ˈdɪdʒɪts]',
  },
  {
    id: 'cq-too-much-free-time',
    domain: 'life',
    categoryTag: '幽默口語抓錯',
    promptZh: '開玩笑說「你吃飽太閒喔？」怎麼說？',
    wrongLiteralEn: 'Are you eat full too free?',
    whyWrongZh: '英文不用「吃飽」形容太閒，直接說「你閒時間太多囉」！',
    nativeEn: 'You have too much free time.',
    exampleEn: 'Too much free time today?',
    exampleZh: '你今天吃飽太閒喔？',
    kkPhonetic: '[tu mʌtʃ fri taɪm]',
  },
  {
    id: 'cq-dumplings-float',
    domain: 'life',
    categoryTag: '下廚美食抓錯',
    promptZh: '「水餃浮起來就熟了」英文怎麼說？',
    wrongLiteralEn: 'Dumplings fly up then ripe.',
    whyWrongZh: '食物煮熟叫 done 或 cooked（ripe 是水果熟成），浮起來叫 float！',
    nativeEn: 'Done when they float.',
    exampleEn: 'They are done when they float.',
    exampleZh: '浮起來就煮熟了。',
    kkPhonetic: '[dʌn wɛn ðe flot]',
  },
  {
    id: 'cq-presentation-end',
    domain: 'fab',
    categoryTag: '簡報收尾抓錯',
    promptZh: '英文簡報最後說「簡報結束，謝謝」怎麼講？',
    wrongLiteralEn: 'My presentation is over finish.',
    whyWrongZh: '不用講 over finish，職場最乾淨俐落是 That is all, thank you！',
    nativeEn: "That's all. Thank you.",
    exampleEn: "That's all. Any questions?",
    exampleZh: '簡報結束，請問有問題嗎？',
    kkPhonetic: '[ðæts ɔl ˈɛnɪ ˈkwɛstʃənz]',
  },
  {
    id: 'cq-tangyuan',
    domain: 'life',
    categoryTag: '台灣小吃抓錯',
    promptZh: '冬至吃「湯圓」英文怎麼介紹？',
    wrongLiteralEn: 'Soup circle / Soup ball',
    whyWrongZh: '講 soup ball 老外聽不懂，說 sweet rice balls（甜糯米球）一聽就懂！',
    nativeEn: 'sweet rice balls',
    exampleEn: 'Try these sweet rice balls.',
    exampleZh: '試試看這個湯圓。',
    kkPhonetic: '[swit raɪs bɔlz]',
  },
  {
    id: 'cq-stir-fried-cabbage',
    domain: 'life',
    categoryTag: '熱炒點餐抓錯',
    promptZh: '熱炒店點「清炒高麗菜」怎麼說？',
    wrongLiteralEn: 'Clear fry high beautiful vegetable',
    whyWrongZh: '大火快炒是 stir-fried，高麗菜是 cabbage，清炒高麗菜只要三個字！',
    nativeEn: 'stir-fried cabbage',
    exampleEn: 'One stir-fried cabbage, please.',
    exampleZh: '請給我一份清炒高麗菜。',
    kkPhonetic: '[ˈstɝ fraɪd ˈkæbɪdʒ]',
  },
  {
    id: 'cq-on-site',
    domain: 'fab',
    categoryTag: '職場外派抓錯',
    promptZh: '「我今天在客戶廠駐點」怎麼說？',
    wrongLiteralEn: 'I live in customer factory.',
    whyWrongZh: '不用說 live in factory，工程師駐廠支援標準講法就是 on-site！',
    nativeEn: 'I am on-site today.',
    exampleEn: 'I will be on-site.',
    exampleZh: '我會去現場駐點。',
    kkPhonetic: '[ˈɑn saɪt]',
  },
  {
    id: 'cq-lower-left',
    domain: 'fab',
    categoryTag: 'AOI 方向抓錯',
    promptZh: '指著螢幕說「看左下角」怎麼講？',
    wrongLiteralEn: 'Look down left angle.',
    whyWrongZh: '角落是 corner 不是 angle，左下角說 lower left corner 最準！',
    nativeEn: 'the lower left corner',
    exampleEn: 'Check the lower left corner.',
    exampleZh: '檢查看一下左下角。',
    kkPhonetic: '[ˈloɚ lɛft ˈkɔrnɚ]',
  },
  {
    id: 'cq-turn-on-light',
    domain: 'life',
    categoryTag: '日常動詞抓錯',
    promptZh: '「開燈／關燈」英文動詞別再用錯！',
    wrongLiteralEn: 'Open the light / Close the light',
    whyWrongZh: '電器開關用 turn on / turn off，open 跟 close 只用在門窗或盒子！',
    nativeEn: 'Turn on the light.',
    exampleEn: 'Please turn off the light.',
    exampleZh: '請幫忙關燈。',
    kkPhonetic: '[tɝn ɑn ðə laɪt]',
  },
  {
    id: 'cq-check-bill',
    domain: 'life',
    categoryTag: '餐廳結帳抓錯',
    promptZh: '在餐廳叫服務生「結帳買單」怎麼說？',
    wrongLiteralEn: 'Give me pay money.',
    whyWrongZh: '超簡單只要兩個字 Check, please，禮貌又自然！',
    nativeEn: 'Check, please.',
    exampleEn: 'Excuse me, check please.',
    exampleZh: '不好意思，我要結帳。',
    kkPhonetic: '[tʃɛk pliz]',
  },
  {
    id: 'cq-rehearsal',
    domain: 'fab',
    categoryTag: '會議準備抓錯',
    promptZh: '簡報前說「我們先排練一次」怎麼講？',
    wrongLiteralEn: 'We play one time before.',
    whyWrongZh: '正式排練或彩排叫 rehearsal，加 quick 就是輕鬆順一次稿！',
    nativeEn: "Let's do a quick rehearsal.",
    exampleEn: 'Ready for a quick rehearsal?',
    exampleZh: '準備好先快速排練了嗎？',
    kkPhonetic: '[kwɪk rɪˈhɝsəl]',
  },
];

/**
 * 4. Ctrl+K「現場 3 秒開口速查」中文關鍵字即時對照表
 * 輸入中文（如「左下」「板彎」「簡報結束」「已確認」「氣管」「駐外」「實驗設計」）
 * 立刻列出：① 最自然 1 句口語、② 廠區精準詞、③ 一鍵播音
 */
export const FIELD_3SEC_LOOKUP_BANK: FieldQuickLookupItem[] = [
  {
    id: 'lookup-lower-left',
    domain: 'fab',
    keywords: ['左下', '左下角', '左邊', '角落', 'lower left'],
    zhTitle: '左下角／往左移',
    naturalSpokenEn: 'Check the lower left corner.',
    naturalSpokenZh: '檢查看一下左下角。',
    fabTermEn: 'lower left corner / move to the left side',
    fabTermZh: '左下角定位／移往左側',
    kkPhonetic: '[ˈloɚ lɛft ˈkɔrnɚ]',
    avoidNoteZh: '勿說 down left angle',
  },
  {
    id: 'lookup-warpage',
    domain: 'fab',
    keywords: ['板彎', '翹曲', '變形', '彎曲', 'warpage', 'board'],
    zhTitle: '基板板彎／翹曲',
    naturalSpokenEn: 'The board has warpage.',
    naturalSpokenZh: '這片板子有板彎。',
    fabTermEn: 'board warpage',
    fabTermZh: 'PCB / 基板板彎變形',
    kkPhonetic: '[bɔrd ˈwɔrpɪdʒ]',
  },
  {
    id: 'lookup-presentation-end',
    domain: 'fab',
    keywords: ['簡報結束', '報告結束', '簡報', '報告', '收尾', '結束', 'thank you'],
    zhTitle: '簡報結束／報告完畢',
    naturalSpokenEn: "That's all. Thank you.",
    naturalSpokenZh: '以上報告完畢，謝謝大家。',
    fabTermEn: 'Thank you for listening. / Any questions?',
    fabTermZh: '職場會議標準收尾句',
    kkPhonetic: '[ðæts ɔl θæŋk ju]',
    avoidNoteZh: '勿說 my report is finish',
  },
  {
    id: 'lookup-confirmed',
    domain: 'fab',
    keywords: ['已確認', '確認', '樣品', 'sample', 'confirmed', 'ok'],
    zhTitle: '樣品已確認／確認完成',
    naturalSpokenEn: 'Sample confirmed.',
    naturalSpokenZh: '樣品已確認。',
    fabTermEn: 'Sample confirmed / Verified',
    fabTermZh: '樣品簽核確認放行',
    kkPhonetic: '[ˈsæmpəl kənˈfɝmd]',
  },
  {
    id: 'lookup-air-tube',
    domain: 'fab',
    keywords: ['氣管', '空壓管', '漏氣', '測漏', '管路', 'air tube', 'leak'],
    zhTitle: '氣管更換／漏氣測漏',
    naturalSpokenEn: 'Replace the air tube.',
    naturalSpokenZh: '把這條氣管換掉。',
    fabTermEn: 'air tube / leak check',
    fabTermZh: '空壓氣管／氣密測漏',
    kkPhonetic: '[rɪˈples ðə ɛr tub]',
  },
  {
    id: 'lookup-offsite',
    domain: 'fab',
    keywords: ['駐外', '駐廠', '外派', '遠端', '出差', 'off site', 'on site', 'offsite', 'onsite'],
    zhTitle: '駐外／遠端 vs 駐廠支援',
    naturalSpokenEn: 'I am on-site today.',
    naturalSpokenZh: '我今天駐廠支援（廠外用 off-site）。',
    fabTermEn: 'off-site (廠外/遠端) vs on-site (駐廠現場)',
    fabTermZh: '外派與遠端支援標準用法',
    kkPhonetic: '[ˈɔf saɪt / ˈɑn saɪt]',
  },
  {
    id: 'lookup-doe',
    domain: 'fab',
    keywords: ['實驗設計', '實驗', '測試參數', '跑參數', 'doe'],
    zhTitle: '實驗設計 (DOE)',
    naturalSpokenEn: 'Run a quick DOE.',
    naturalSpokenZh: '跑一組實驗設計參數。',
    fabTermEn: 'DOE (Design of Experiments)',
    fabTermZh: '製程參數矩陣實驗設計',
    kkPhonetic: '[ˈdi ˈo ˈi]',
  },
  {
    id: 'lookup-mount-data',
    domain: 'fab',
    keywords: ['貼片', '座標檔', '匯入', 'mount', 'smt'],
    zhTitle: '匯入貼片座標檔',
    naturalSpokenEn: 'Import the mount data.',
    naturalSpokenZh: '匯入貼片座標檔。',
    fabTermEn: 'Mount data / Import mount data',
    fabTermZh: 'SMT 貼片座標／裝載資料',
    kkPhonetic: '[ɪmˈpɔrt maʊnt ˈdetə]',
  },
  {
    id: 'lookup-heater',
    domain: 'fab',
    keywords: ['加熱器', '溫度', '烤箱', '烘烤爐', 'heater', 'oven', 'temp'],
    zhTitle: '加熱器溫度／烘烤爐',
    naturalSpokenEn: 'Check the heater temp.',
    naturalSpokenZh: '檢查加熱器溫度。',
    fabTermEn: 'heater temp / baking oven',
    fabTermZh: '加熱器溫控／工業烘烤爐',
    kkPhonetic: '[ˈhitɚ tɛmp]',
  },
  {
    id: 'lookup-solder-wetting',
    domain: 'fab',
    keywords: ['吃錫', '焊錫', '選擇性焊錫', '空焊', 'solder', 'wetting', 'dip'],
    zhTitle: '吃錫不良／選擇性焊錫',
    naturalSpokenEn: 'Check poor solder wetting.',
    naturalSpokenZh: '檢查吃錫不良處。',
    fabTermEn: 'poor solder wetting / selective soldering',
    fabTermZh: '焊點潤濕不良／DIP 選擇性焊錫',
    kkPhonetic: '[pʊr ˈsɑdɚ ˈwɛtɪŋ]',
  },
  {
    id: 'lookup-optical-shadow',
    domain: 'fab',
    keywords: ['陰影', '光源', '對焦', '高度', '校準', '自動教導', 'shadow', 'lighting', 'focus', 'recalibrate'],
    zhTitle: 'AOI 陰影調光／重新校準',
    naturalSpokenEn: 'Adjust the top lighting.',
    naturalSpokenZh: '調整頂部光源。',
    fabTermEn: 'shadow / lighting / component height / auto-teach / recalibrate',
    fabTermZh: 'AOI 光學調光、對焦與自動教導',
    kkPhonetic: '[əˈdʒʌst ðə tɑp ˈlaɪtɪŋ]',
  },
  {
    id: 'lookup-vision-alignment',
    domain: 'fab',
    keywords: ['對位', '視覺', '偏移', 'alignment', 'vision'],
    zhTitle: '視覺對位校準',
    naturalSpokenEn: 'Check the vision alignment.',
    naturalSpokenZh: '檢查視覺對位。',
    fabTermEn: 'vision alignment',
    fabTermZh: '光學視覺自動對位',
    kkPhonetic: '[ˈvɪʒən əˈlaɪnmənt]',
  },
  {
    id: 'lookup-rehearsal',
    domain: 'life',
    keywords: ['排練', '彩排', '預演', '順稿', 'rehearsal'],
    zhTitle: '先快速排練一次',
    naturalSpokenEn: "Let's do a quick rehearsal.",
    naturalSpokenZh: '我們先快速排練一次。',
    fabTermEn: 'quick rehearsal / dry run',
    fabTermZh: '簡報彩排／無實料預演',
    kkPhonetic: '[kwɪk rɪˈhɝsəl]',
  },
  {
    id: 'lookup-fishing',
    domain: 'hobby',
    keywords: ['釣魚', '魚竿', '捲線器', '釣線', '路亞', '煞車', '碳纖維', 'fishing', 'rod', 'reel'],
    zhTitle: '釣魚裝備英文速查',
    naturalSpokenEn: 'Check the drag and line.',
    naturalSpokenZh: '確認一下捲線器煞車跟釣線。',
    fabTermEn: 'Rod (竿) · Reel (捲線器) · Drag (煞車) · Line (線) · Lure (路亞) · Carbon (碳纖)',
    fabTermZh: '海釣與路亞休閒裝備詞彙',
    kkPhonetic: '[rɑd / ril / dræɡ / laɪn / lʊr]',
  },
];
