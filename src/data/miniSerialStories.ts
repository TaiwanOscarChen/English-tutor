/**
 * FSE Studio 初學者「一詞多故事」平行宇宙矩陣 ＋ 3 集連載迷你短劇庫
 *
 * 設計原則（專為 A1–A2 英文初學者）：
 * - 70% 趣味生活（海邊釣魚、重機汽車 DIY、夜市美食、日常搞笑）＋ 30% 廠區 AOI/SMT 實戰
 * - 每句嚴格控制在 3–6 個英文單字，一秒聽懂、開口不卡關
 * - 每篇故事皆附 3 步驟流程條（① → ② → ③）與連音標記（Check‿it / Hold‿on / Wait‿a）
 * - 100% 離線可用（無需網路即可播放與互動）
 */

export type MultiStoryThemeId = 'fishing' | 'moto_diy' | 'food' | 'funny' | 'fab';

export interface MultiStoryThemeMeta {
  id: MultiStoryThemeId;
  label: string;
  shortLabel: string;
  domain: 'hobby' | 'life' | 'fab';
  description: string;
}

export const MULTI_STORY_THEMES: readonly MultiStoryThemeMeta[] = [
  {
    id: 'fishing',
    label: '海邊釣魚趣',
    shortLabel: '海邊釣魚',
    domain: 'hobby',
    description: '浮標下沉、拉大魚、捲線器與港邊聊天',
  },
  {
    id: 'moto_diy',
    label: '重機汽車 DIY',
    shortLabel: '重機 DIY',
    domain: 'hobby',
    description: '車庫巡檢胎壓、換機油、山路跑車互助',
  },
  {
    id: 'food',
    label: '夜市與日常美食',
    shortLabel: '夜市美食',
    domain: 'life',
    description: '點鹹酥雞、手搖飲料少冰微糖、超商結帳',
  },
  {
    id: 'funny',
    label: '日常搞笑小意外',
    shortLabel: '搞笑日常',
    domain: 'life',
    description: '找鑰匙、戴反帽子、忘記帶錢包的爆笑插曲',
  },
  {
    id: 'fab',
    label: '廠區 AOI／SMT 實戰',
    shortLabel: '廠區實戰',
    domain: 'fab',
    description: '感測器排查、等五分鐘、與原廠簡短交接',
  },
] as const;

export interface BeginnerStoryLine {
  speaker: 'A' | 'B';
  en: string;
  linkingEn?: string;
  zh: string;
}

export interface ChunkSwapOption {
  slotWord: string;
  zhLabel: string;
  fullEn: string;
  fullZh: string;
}

export interface ParallelUniverseStory {
  id: string;
  coreWord: string;
  coreWordZh: string;
  theme: MultiStoryThemeId;
  domain: 'hobby' | 'life' | 'fab';
  title: string;
  hookZh: string;
  heroEn: string;
  heroLinkingEn: string;
  heroZh: string;
  steps: [string, string, string];
  lines: BeginnerStoryLine[];
  swapPatternTemplate: string;
  swapOptions: ChunkSwapOption[];
}

export const PARALLEL_UNIVERSE_STORIES: readonly ParallelUniverseStory[] = [
  {
    id: 'pu-check-fishing',
    coreWord: 'check',
    coreWordZh: '檢查／確認',
    theme: 'fishing',
    domain: 'hobby',
    title: '浮標沉了！快檢查釣線',
    hookZh: '海風剛吹過來，浮標一口氣被拉進水裡！',
    heroEn: 'Check the fishing line now.',
    heroLinkingEn: 'Check‿the fishing line now.',
    heroZh: '快點檢查釣線。',
    steps: ['浮標下沉', '檢查釣線', '拉起大魚'],
    lines: [
      { speaker: 'A', en: 'Look at the float!', linkingEn: 'Look‿at the float!', zh: '快看那個浮標！' },
      { speaker: 'B', en: 'Check the fishing line now.', linkingEn: 'Check‿the fishing line now.', zh: '快點檢查釣線。' },
      { speaker: 'A', en: 'Hold the rod tight!', linkingEn: 'Hold‿the rod tight!', zh: '抓緊釣竿！' },
      { speaker: 'B', en: 'Big fish! Nice catch!', zh: '是大魚！釣得太漂亮了！' },
    ],
    swapPatternTemplate: 'Check the [___] now.',
    swapOptions: [
      { slotWord: 'fishing line', zhLabel: '釣線', fullEn: 'Check the fishing line now.', fullZh: '快點檢查釣線。' },
      { slotWord: 'front tire', zhLabel: '前輪胎', fullEn: 'Check the front tire now.', fullZh: '現在檢查前輪胎。' },
      { slotWord: 'order bag', zhLabel: '外帶袋子', fullEn: 'Check the order bag now.', fullZh: '現在檢查外帶袋子。' },
      { slotWord: 'jump sensor', zhLabel: '跳晶感測器', fullEn: 'Check the jump sensor now.', fullZh: '現在檢查跳晶感測器。' },
    ],
  },
  {
    id: 'pu-check-moto',
    coreWord: 'check',
    coreWordZh: '檢查／確認',
    theme: 'moto_diy',
    domain: 'hobby',
    title: '跑山前 10 秒胎壓巡檢',
    hookZh: '週六早上集合準備上山，出發前先看一眼愛車輪胎。',
    heroEn: 'Check the front tire first.',
    heroLinkingEn: 'Check‿the front tire first.',
    heroZh: '先檢查一下前輪胎壓。',
    steps: ['準備出發', '檢查胎壓', '安心跑山'],
    lines: [
      { speaker: 'A', en: 'Ready for a ride?', linkingEn: 'Ready for‿a ride?', zh: '準備好去兜風了嗎？' },
      { speaker: 'B', en: 'Check the front tire first.', linkingEn: 'Check‿the front tire first.', zh: '先檢查一下前輪胎壓。' },
      { speaker: 'A', en: 'Feels solid and firm.', zh: '按起來很紮實飽滿。' },
      { speaker: 'B', en: 'Awesome! Let us go!', linkingEn: 'Awesome! Let‿us go!', zh: '太棒了！我們出發！' },
    ],
    swapPatternTemplate: 'Check the [___] first.',
    swapOptions: [
      { slotWord: 'front tire', zhLabel: '前輪胎', fullEn: 'Check the front tire first.', fullZh: '先檢查前輪胎。' },
      { slotWord: 'brake oil', zhLabel: '煞車油', fullEn: 'Check the brake oil first.', fullZh: '先檢查煞車油。' },
      { slotWord: 'helmet strap', zhLabel: '安全帽扣環', fullEn: 'Check the helmet strap first.', fullZh: '先檢查安全帽扣環。' },
      { slotWord: 'alarm log', zhLabel: '警報日誌', fullEn: 'Check the alarm log first.', fullZh: '先檢查警報日誌。' },
    ],
  },
  {
    id: 'pu-check-food',
    coreWord: 'check',
    coreWordZh: '檢查／確認',
    theme: 'food',
    domain: 'life',
    title: '夜市外帶防漏拿九層塔',
    hookZh: '老闆剛把熱騰騰的鹹酥雞遞給你，走之前確認一下！',
    heroEn: 'Check your bag, please.',
    heroLinkingEn: 'Check‿your bag, please.',
    heroZh: '請確認一下你的袋子。',
    steps: ['領取餐點', '核對袋子', '開心開吃'],
    lines: [
      { speaker: 'A', en: 'Here is your chicken!', linkingEn: 'Here‿is your chicken!', zh: '你的鹹酥雞好囉！' },
      { speaker: 'B', en: 'Check your bag, please.', linkingEn: 'Check‿your bag, please.', zh: '請確認一下你的袋子。' },
      { speaker: 'A', en: 'Garlic and basil inside?', zh: '蒜頭跟九層塔都在裡面嗎？' },
      { speaker: 'B', en: 'All in! Enjoy it!', linkingEn: 'All‿in! Enjoy‿it!', zh: '都在裡面啦！趁熱吃！' },
    ],
    swapPatternTemplate: 'Check your [___], please.',
    swapOptions: [
      { slotWord: 'bag', zhLabel: '外帶袋', fullEn: 'Check your bag, please.', fullZh: '請確認你的袋子。' },
      { slotWord: 'change', zhLabel: '找零', fullEn: 'Check your change, please.', fullZh: '請點一下找零。' },
      { slotWord: 'receipt', zhLabel: '發票收據', fullEn: 'Check your receipt, please.', fullZh: '請收好發票收據。' },
      { slotWord: 'screen', zhLabel: '機台畫面', fullEn: 'Check your screen, please.', fullZh: '請看一下你的畫面。' },
    ],
  },
  {
    id: 'pu-check-funny',
    coreWord: 'check',
    coreWordZh: '檢查／確認',
    theme: 'funny',
    domain: 'life',
    title: '找了五分鐘的墨鏡就在頭上',
    hookZh: '出門前翻遍整個客廳找不到墨鏡，結果朋友一看笑翻！',
    heroEn: 'Check your head, buddy!',
    heroLinkingEn: 'Check‿your head, buddy!',
    heroZh: '摸摸你頭上啦兄弟！',
    steps: ['狂找墨鏡', '朋友憋笑', '真相大白'],
    lines: [
      { speaker: 'A', en: 'Where are my glasses?', zh: '我的墨鏡去哪裡了？' },
      { speaker: 'B', en: 'Check your head, buddy!', linkingEn: 'Check‿your head, buddy!', zh: '摸摸你頭上啦兄弟！' },
      { speaker: 'A', en: 'Oh no! Right here!', zh: '天啊！就在這裡！' },
      { speaker: 'B', en: 'Time for strong coffee.', zh: '你該喝杯濃咖啡醒腦了。' },
    ],
    swapPatternTemplate: 'Check your [___], buddy!',
    swapOptions: [
      { slotWord: 'head', zhLabel: '頭頂', fullEn: 'Check your head, buddy!', fullZh: '摸摸頭上啦兄弟！' },
      { slotWord: 'pocket', zhLabel: '口袋', fullEn: 'Check your pocket, buddy!', fullZh: '摸摸口袋啦兄弟！' },
      { slotWord: 'left hand', zhLabel: '左手', fullEn: 'Check your left hand, buddy!', fullZh: '看看左手啦兄弟！' },
      { slotWord: 'badge', zhLabel: '識別證', fullEn: 'Check your badge, buddy!', fullZh: '看一下識別證啦兄弟！' },
    ],
  },
  {
    id: 'pu-check-fab',
    coreWord: 'check',
    coreWordZh: '檢查／確認',
    theme: 'fab',
    domain: 'fab',
    title: 'AOI 黃燈 3 步驟快速排查',
    hookZh: '機台跳出訊號警報，用最精簡的 4 字短句跟原廠工程師同步。',
    heroEn: 'Check the jump sensor.',
    heroLinkingEn: 'Check‿the jump sensor.',
    heroZh: '檢查這顆跳晶感測器。',
    steps: ['發現異狀', '檢查感測', '確認完工'],
    lines: [
      { speaker: 'A', en: 'Wait! Yellow light here.', zh: '等等！這裡亮黃燈了。' },
      { speaker: 'B', en: 'Check the jump sensor.', linkingEn: 'Check‿the jump sensor.', zh: '檢查這顆跳晶感測器。' },
      { speaker: 'A', en: 'It was just dusty.', zh: '只是沾到一點灰塵而已。' },
      { speaker: 'B', en: 'Clean it. All good!', linkingEn: 'Clean‿it. All good!', zh: '清乾淨就好，一切正常！' },
    ],
    swapPatternTemplate: 'Check the [___].',
    swapOptions: [
      { slotWord: 'jump sensor', zhLabel: '跳晶感測器', fullEn: 'Check the jump sensor.', fullZh: '檢查跳晶感測器。' },
      { slotWord: 'air pressure', zhLabel: '氣壓數值', fullEn: 'Check the air pressure.', fullZh: '檢查氣壓數值。' },
      { slotWord: 'alarm log', zhLabel: '警報紀錄', fullEn: 'Check the alarm log.', fullZh: '檢查警報紀錄。' },
      { slotWord: 'fishing rod', zhLabel: '釣竿（切生活）', fullEn: 'Check the fishing rod.', fullZh: '檢查一下釣竿。' },
    ],
  },
];

export interface MiniSerialEpisode {
  episodeNumber: number;
  episodeTitle: string;
  steps: [string, string, string];
  lines: BeginnerStoryLine[];
  cliffhangerZh: string;
}

export interface EpisodicMiniSerial {
  id: string;
  seriesTitle: string;
  theme: MultiStoryThemeId;
  domain: 'hobby' | 'life' | 'fab';
  taglineZh: string;
  episodes: MiniSerialEpisode[];
}

export const EPISODIC_MINI_SERIALS: readonly EpisodicMiniSerial[] = [
  {
    id: 'serial-fishing-ming',
    seriesTitle: '阿明海邊大物記',
    theme: 'fishing',
    domain: 'hobby',
    taglineZh: '每集 1 分鐘，跟著阿明從買餌到拉起神秘大魚！',
    episodes: [
      {
        episodeNumber: 1,
        episodeTitle: '第 1 集：港邊開張第一竿',
        steps: ['抵達港邊', '掛餌拋竿', '突然有動靜'],
        lines: [
          { speaker: 'A', en: 'Nice wind today, right?', zh: '今天海風很舒服對吧？' },
          { speaker: 'B', en: 'Yes! Cast your line.', zh: '超讚！快拋出你的釣線。' },
          { speaker: 'A', en: 'Wait! Something bit it!', linkingEn: 'Wait! Something bit‿it!', zh: '等等！有東西咬餌了！' },
          { speaker: 'B', en: 'Pull it up slow!', linkingEn: 'Pull‿it up slow!', zh: '慢慢往回拉！' },
        ],
        cliffhangerZh: '下集預告：捲線器發出尖叫聲，水下這隻到底有多重？',
      },
      {
        episodeNumber: 2,
        episodeTitle: '第 2 集：捲線器大戰三回合',
        steps: ['魚線拉緊', '調整煞車', '浮出水面'],
        lines: [
          { speaker: 'A', en: 'It is super heavy!', linkingEn: 'It‿is super heavy!', zh: '它超級重的啦！' },
          { speaker: 'B', en: 'Hold on! Turn the drag.', linkingEn: 'Hold‿on! Turn the drag.', zh: '撐住！轉一下煞車旋鈕。' },
          { speaker: 'A', en: 'My arms are shaking!', zh: '我的手臂都在抖了！' },
          { speaker: 'B', en: 'Get the net ready!', zh: '快把撈網準備好！' },
        ],
        cliffhangerZh: '下集預告：拉上岸的瞬間，全場釣客全部傻眼大笑…',
      },
      {
        episodeNumber: 3,
        episodeTitle: '第 3 集：史上最狂漁獲大揭曉',
        steps: ['撈網上岸', '全場笑翻', '合照慶功'],
        lines: [
          { speaker: 'A', en: 'Look! A giant sea bass!', zh: '快看！超大隻海鱸魚！' },
          { speaker: 'B', en: 'Take a photo quick!', linkingEn: 'Take‿a photo quick!', zh: '快點拍張照留念！' },
          { speaker: 'A', en: 'It will not fit inside!', zh: '冰桶居然裝不下啦！' },
          { speaker: 'B', en: 'Dinner is on you!', linkingEn: 'Dinner‿is on you!', zh: '今晚大餐你請客囉！' },
        ],
        cliffhangerZh: '本季完結！恭喜解鎖釣魚全套 12 句實戰短語。',
      },
    ],
  },
  {
    id: 'serial-moto-night',
    seriesTitle: '深夜重機救車記',
    theme: 'moto_diy',
    domain: 'hobby',
    taglineZh: '車友的電瓶突然沒電，3 集學會超實用修車口語！',
    episodes: [
      {
        episodeNumber: 1,
        episodeTitle: '第 1 集：休息站發不動了',
        steps: ['準備返程', '按鍵無聲', '檢查電瓶'],
        lines: [
          { speaker: 'A', en: 'Oh no! It will not start.', zh: '完蛋！車子發不動了。' },
          { speaker: 'B', en: 'Wait. Check the battery.', zh: '等等，先看電瓶。' },
          { speaker: 'A', en: 'The light is very dim.', zh: '儀表板燈超暗的。' },
          { speaker: 'B', en: 'Do not worry. I got tools.', zh: '別擔心，我有帶工具。' },
        ],
        cliffhangerZh: '下集預告：打開坐墊後，居然發現一個讓人哭笑不得的真相…',
      },
      {
        episodeNumber: 2,
        episodeTitle: '第 2 集：坐墊下的神秘開關',
        steps: ['打開坐墊', '鎖緊接頭', '測試啟動'],
        lines: [
          { speaker: 'A', en: 'Look at this loose wire.', linkingEn: 'Look‿at this loose wire.', zh: '你看這條電線鬆掉了。' },
          { speaker: 'B', en: 'Pass me the wrench, please.', zh: '麻煩遞給我扳手。' },
          { speaker: 'A', en: 'Tighten it up good.', linkingEn: 'Tighten‿it up good.', zh: '把它鎖緊一點。' },
          { speaker: 'B', en: 'Try it one more time!', linkingEn: 'Try‿it one more time!', zh: '再試發一次看看！' },
        ],
        cliffhangerZh: '下集預告：引擎怒吼復活！兩人決定衝去夜市吃宵夜慶祝！',
      },
      {
        episodeNumber: 3,
        episodeTitle: '第 3 集：引擎復活衝宵夜',
        steps: ['引擎發動', '擊掌歡呼', '出發吃麵'],
        lines: [
          { speaker: 'A', en: 'Yes! It sounds so clean!', zh: '成功了！引擎聲超順！' },
          { speaker: 'B', en: 'You saved my night!', zh: '你拯救了我的夜晚！' },
          { speaker: 'A', en: 'Hot beef noodles now?', zh: '現在去吃碗熱牛肉麵？' },
          { speaker: 'B', en: 'My treat! Follow me!', zh: '我請客！跟緊我！' },
        ],
        cliffhangerZh: '本季完結！你已經熟練 12 句超自然車庫與宵夜短句。',
      },
    ],
  },
  {
    id: 'serial-fab-rescue',
    seriesTitle: '夜市神救援 × 廠區交接',
    theme: 'fab',
    domain: 'fab',
    taglineZh: '白天外籍工程師來訪，晚上帶他逛台灣夜市！',
    episodes: [
      {
        episodeNumber: 1,
        episodeTitle: '第 1 集：白天的感測器小插曲',
        steps: ['發現異常', '調整光源', '測試通過'],
        lines: [
          { speaker: 'A', en: 'The image looks too dark.', zh: '這張影像看起來太暗了。' },
          { speaker: 'B', en: 'Let me tune the light.', zh: '我來微調一下光源。' },
          { speaker: 'A', en: 'Much better! Run one sample.', zh: '好太多了！跑一片樣品。' },
          { speaker: 'B', en: 'Sample confirmed! All pass!', zh: '樣品確認完成！全部通過！' },
        ],
        cliffhangerZh: '下集預告：下班後外籍工程師說肚子超餓，想挑戰台灣夜市！',
      },
      {
        episodeNumber: 2,
        episodeTitle: '第 2 集：帶外籍同事逛夜市',
        steps: ['走進夜市', '介紹美食', '點餐成功'],
        lines: [
          { speaker: 'A', en: 'Wow! What is that smell?', zh: '哇！那是什麼香味？' },
          { speaker: 'B', en: 'Crispy fried chicken! Try it!', linkingEn: 'Crispy fried chicken! Try‿it!', zh: '台灣鹹酥雞！試試看！' },
          { speaker: 'A', en: 'One order, not spicy please.', zh: '來一份，拜託不要辣。' },
          { speaker: 'B', en: 'Best night ever, right?', zh: '史上最棒的夜晚對吧？' },
        ],
        cliffhangerZh: '下集預告：隔天早會外籍同事竟然用台語跟你打招呼…',
      },
      {
        episodeNumber: 3,
        episodeTitle: '第 3 集：早會滿分漂亮交接',
        steps: ['早班進場', '簡短回報', '約定下回'],
        lines: [
          { speaker: 'A', en: 'Morning! How is the tool?', zh: '早安！機台今天狀況如何？' },
          { speaker: 'B', en: 'All readings look normal.', zh: '所有數值看起來都正常。' },
          { speaker: 'A', en: 'Thanks for last night!', zh: '謝謝你昨晚帶我逛夜市！' },
          { speaker: 'B', en: 'Anytime! Next time, fishing!', zh: '隨時歡迎！下次帶你去釣魚！' },
        ],
        cliffhangerZh: '本季完結！白天工作與晚上交朋友，用短句就能全部搞定！',
      },
    ],
  },
];

export function getStoriesByTheme(theme: MultiStoryThemeId): ParallelUniverseStory[] {
  return PARALLEL_UNIVERSE_STORIES.filter((s) => s.theme === theme);
}
