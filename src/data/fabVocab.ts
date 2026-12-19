import { VocabItem } from "../types";
export type { VocabItem } from "../types";
import { getWordKKPhonetic, lookupWordDefinition } from "../utils/wordDictionary";
import { sanitizeVocabItemToPublicSafe } from "../utils/pipSanitizer";
import { CORE_WORD_VARIATIONS } from "./wordVariations";
import { CORE_WORD_FAMILIES } from "./wordFamilies";
import { FISHING_SPEC_VOCAB } from "./interestDialoguesAndToeic";
import { getMandarinPhoneticFromSentence } from "../utils/lessonSentenceHelper";

const RAW_FAB_VOCAB: VocabItem[] = [
  {
    id: "v-1",
    word: "Sensor",
    kkPhonetic: "[ˈsɛnsɚ]",
    partOfSpeech: "n.",
    translation: "感應器 / 光電開關",
    taiwanPhonetic: "【 森 - 瑟 】",
    mandarinPhonetic: "【 森瑟 】",
    zhuyinPhonetic: "ㄙㄣ ㄙㄜˋ",
    memoryTrick: "在「森」林裡訊號微弱，感測器靈敏到「瑟」瑟作響！",
    cleanroomContext: "無塵室安全互鎖常透過光學感應器偵測機門是否確實關閉。",
    exampleSentence: "Test the sensor.",
    exampleTranslation: "測試感測器。",
    exampleSentenceZh: "測試感測器。",
    category: "equipment"
  },
  {
    id: "v-2",
    word: "Calibrate",
    kkPhonetic: "[ˈkæləˌbret]",
    partOfSpeech: "v.",
    translation: "校正 / 校準",
    taiwanPhonetic: "【 凱 - 利 - 布 - 瑞 - 特 】",
    mandarinPhonetic: "【 凱利布瑞特 】",
    memoryTrick: "「凱」旋「利」用「布」「瑞」哥「特」訓做精準「校正」！",
    cleanroomContext: "將晶圓搬運機械手臂座標位置精準校準至極小誤差範圍內。",
    exampleSentence: "Calibrate the motor.",
    exampleTranslation: "校準馬達。",
    exampleSentenceZh: "校準馬達。",
    category: "maintenance"
  },
  {
    id: "v-3",
    word: "Chamber",
    kkPhonetic: "[ˈtʃembɚ]",
    partOfSpeech: "n.",
    translation: "反應腔體 / 密閉真空室",
    taiwanPhonetic: "【 切 - 姆 - 伯 】",
    mandarinPhonetic: "【 錢伯 】",
    memoryTrick: "拿刀「切」「木」頭「伯」伯的密閉「腔體」！",
    cleanroomContext: "製程反應腔體抽氣後真空壓力必須達到高真空標準。",
    exampleSentence: "Clean the chamber.",
    exampleTranslation: "清潔反應腔體。",
    exampleSentenceZh: "清潔反應腔體。",
    category: "equipment"
  },
  {
    id: "v-4",
    word: "Vacuum",
    kkPhonetic: "[ˈvækjuəm]",
    partOfSpeech: "n./adj.",
    translation: "真空",
    taiwanPhonetic: "【 威 - 扣 - 姆 】",
    mandarinPhonetic: "【 威扣姆 】",
    memoryTrick: "「威」風大喊「扣」住阿「姆」的空氣變成「真空」！",
    cleanroomContext: "若真空度抽不下去，需立即檢查乾式幫浦與排氣管路是否漏氣。",
    exampleSentence: "Check the vacuum.",
    exampleTranslation: "檢查真空度。",
    exampleSentenceZh: "檢查真空度。",
    category: "process"
  },
  {
    id: "v-5",
    word: "LOTO",
    kkPhonetic: "[ˈloˌto]",
    partOfSpeech: "n.",
    translation: "工安斷電斷氣上鎖掛牌",
    taiwanPhonetic: "【 樂 - 扣 - 特 / 泰 - 扣 - 特 】",
    mandarinPhonetic: "【 樓透 】",
    memoryTrick: "「樂」透「扣」住安全鎖，工安「標」籤掛好不被懲罰！",
    cleanroomContext: "維修機台內部高壓電源或化學管路前，強制必做的斷電斷氣掛鎖安全程序。",
    exampleSentence: "Lock the power.",
    exampleTranslation: "將電源上鎖。",
    exampleSentenceZh: "將電源上鎖。",
    category: "safety"
  },
  {
    id: "v-6",
    word: "Interlock",
    kkPhonetic: "[ˈɪntɚˌlɑk]",
    partOfSpeech: "n.",
    translation: "互鎖安全保護機制",
    taiwanPhonetic: "【 因 - 特 - 樂 - 克 】",
    mandarinPhonetic: "【 因特洛克 】",
    memoryTrick: "「因」為「特」別「樂」意「克」服危險而觸發安全「互鎖」！",
    cleanroomContext: "安全互鎖保護機制可在防護門打開時自動切斷雷射與高壓電，保障人員安全。",
    exampleSentence: "Reset the interlock.",
    exampleTranslation: "重置安全互鎖。",
    exampleSentenceZh: "重置安全互鎖。",
    category: "safety"
  },
  {
    id: "v-7",
    word: "Handover",
    kkPhonetic: "[ˈhændˌovɚ]",
    partOfSpeech: "n.",
    translation: "交接班 / 任務轉交",
    taiwanPhonetic: "【 漢 - 德 - 歐 - 弗 】",
    mandarinPhonetic: "【 漢德歐弗 】",
    memoryTrick: "吃了「漢」堡手「德」意地「歐」「弗」完成「交接」！",
    cleanroomContext: "日班與夜班工程師換班時，逐項交接機台維修進度、警報代碼與待辦事項。",
    exampleSentence: "Finish shift handover.",
    exampleTranslation: "完成交接班。",
    exampleSentenceZh: "完成交接班。",
    category: "communication"
  },
  {
    id: "v-8",
    word: "Wafer",
    kkPhonetic: "[ˈwefɚ]",
    partOfSpeech: "n.",
    translation: "晶圓 / 矽晶圓片",
    taiwanPhonetic: "【 威 - 弗 】",
    mandarinPhonetic: "【 威弗 】",
    memoryTrick: "「威」風「弗」面吹過高價 12 吋「晶圓」！",
    cleanroomContext: "12 吋高純度矽晶圓片，通常以 25 片為一盒裝載於前開式晶圓盒內。",
    exampleSentence: "Transfer the wafer.",
    exampleTranslation: "搬送晶圓片。",
    exampleSentenceZh: "搬送晶圓片。",
    category: "equipment"
  },
  {
    id: "v-9",
    word: "MFC",
    kkPhonetic: "[ˌɛm ɛf ˈsi]",
    partOfSpeech: "n.",
    translation: "質量流量控制器 / 氣體管制閥",
    taiwanPhonetic: "【 恩 - 弗 - 西 】",
    mandarinPhonetic: "【 艾姆艾夫席 】",
    memoryTrick: "「恩」惠「弗」遠近，「西」特別準確控管氣體流量！",
    cleanroomContext: "精準控制氮氣、氬氣及製程氣體進入反應腔體的每分鐘流量。",
    exampleSentence: "Calibrate the MFC.",
    exampleTranslation: "校準流量控制器。",
    exampleSentenceZh: "校準流量控制器。",
    category: "equipment"
  },
  {
    id: "v-10",
    word: "Exhaust",
    kkPhonetic: "[ɪgˈzɔst]",
    partOfSpeech: "n.",
    translation: "廢氣排氣 / 負壓抽風",
    taiwanPhonetic: "【 伊格 - 佐 - 斯 - 特 】",
    mandarinPhonetic: "【 依格佐斯特 】",
    memoryTrick: "「伊格」工程師做「佐」證，「斯」特別拔除「特」酸廢氣！",
    cleanroomContext: "尾氣洗滌塔排氣管路必須維持穩定負壓，防止酸鹼或毒性氣體外洩。",
    exampleSentence: "Inspect the exhaust.",
    exampleTranslation: "檢查廢氣排氣。",
    exampleSentenceZh: "檢查廢氣排氣。",
    category: "maintenance"
  },
  {
    id: "v-11",
    word: "Loadport",
    kkPhonetic: "[ˈlodˌport]",
    partOfSpeech: "n.",
    translation: "晶圓盒載入對位介面",
    taiwanPhonetic: "【 洛 - 德 - 珀 - 特 】",
    mandarinPhonetic: "【 洛德珀特 】",
    memoryTrick: "「洛」下「德」國品質，「扣」緊晶圓盒對位載入口！",
    cleanroomContext: "機台前端晶圓載入台，負責自動固定晶圓盒並開啟前門。",
    exampleSentence: "Align the loadport.",
    exampleTranslation: "對齊晶圓載入口。",
    exampleSentenceZh: "對齊晶圓載入口。",
    category: "equipment"
  },
  {
    id: "v-12",
    word: "Particle",
    kkPhonetic: "[ˈpɑrtɪk!]",
    partOfSpeech: "n.",
    translation: "微塵粒子 / 落塵點",
    taiwanPhonetic: "【 趴 - 提 - 扣 】",
    mandarinPhonetic: "【 帕提扣 】",
    memoryTrick: "「趴」在桌上「提」起「扣」子檢查微塵粒子！",
    cleanroomContext: "無塵室落塵微粒數量必須嚴格監控，避免掉落在晶圓表面造成短路缺陷。",
    exampleSentence: "Check particle count.",
    exampleTranslation: "檢查微塵數量。",
    exampleSentenceZh: "檢查微塵數量。",
    category: "safety"
  },
  {
    id: "v-13",
    word: "E-Stop",
    kkPhonetic: "[ˈi stɑp]",
    partOfSpeech: "n.",
    translation: "緊急停止開關按鈕",
    taiwanPhonetic: "【 伊 - 斯 - 搭 - 普 】",
    mandarinPhonetic: "【 伊斯托普 】",
    memoryTrick: "「伊」「斯」坦堡工程師「搭」公車「普」通拍下緊急停止按鈕！",
    cleanroomContext: "機台外殼上的紅色香菇頭緊急按鈕，遇人員夾傷或漏氣危險時一拍立即斷電停機。",
    exampleSentence: "Reset the E-stop.",
    exampleTranslation: "重置緊急按鈕。",
    exampleSentenceZh: "重置緊急按鈕。",
    category: "safety"
  },
  {
    id: "v-14",
    word: "RF Generator",
    kkPhonetic: "[ˌɑr ɛf ˈdʒɛnəˌretɚ]",
    partOfSpeech: "n.",
    translation: "射頻電源產生器",
    taiwanPhonetic: "【 阿 - 弗 / 哲 - 內 - 瑞 - 特 】",
    mandarinPhonetic: "【 阿爾艾夫 哲內瑞特 】",
    memoryTrick: "「阿」「弗」哥哥「哲」理「內」涵「瑞」「特」調整高頻射頻電源！",
    cleanroomContext: "提供高頻射頻能量，在蝕刻或薄膜腔體內激發電漿。",
    exampleSentence: "Tune RF power.",
    exampleTranslation: "調諧射頻電源。",
    exampleSentenceZh: "調諧射頻電源。",
    category: "maintenance"
  },
  {
    id: "v-15",
    word: "Purge",
    kkPhonetic: "[pɝdʒ]",
    partOfSpeech: "v.",
    translation: "氣體吹掃 / 清除殘留氣體",
    taiwanPhonetic: "【 頗 - 哲 】",
    mandarinPhonetic: "【 珀居 】",
    memoryTrick: "「頗」有「哲」理地用高純氮氣進行氣體吹掃！",
    cleanroomContext: "打開腔體或拆卸管路前，務必先用高純度氮氣反覆吹掃排空殘留毒氣。",
    exampleSentence: "Purge the pipe.",
    exampleTranslation: "吹掃氣體管路。",
    exampleSentenceZh: "吹掃氣體管路。",
    category: "maintenance"
  },
  {
    id: "v-16",
    word: "OHT",
    kkPhonetic: "[ˌo etʃ ˈti]",
    partOfSpeech: "n.",
    translation: "天車晶圓自動空中搬運車",
    taiwanPhonetic: "【 歐 - 愛 - 區 - 踢 】",
    mandarinPhonetic: "【 歐愛區踢 】",
    memoryTrick: "「歐」「愛」高空軌道「區」「踢」速滑行，天車運送晶圓盒！",
    cleanroomContext: "無塵室天花板軌道上的全自動天車系統，負責跨區高速搬運晶圓盒。",
    exampleSentence: "The OHT docks.",
    exampleTranslation: "天車靠站對接。",
    exampleSentenceZh: "天車靠站對接。",
    category: "equipment"
  },
  {
    id: "v-17",
    word: "FOUP",
    kkPhonetic: "[fup]",
    partOfSpeech: "n.",
    translation: "前開式晶圓傳輸密封盒",
    taiwanPhonetic: "【 富 - 普 】",
    mandarinPhonetic: "【 伏普 】",
    memoryTrick: "晶圓廠最「富」裕高價的「普」通外殼，保護 25 片 12 吋矽晶圓！",
    cleanroomContext: "12 吋晶圓廠標準密封保護盒，內部維持充氮微環境以隔絕外部微塵與濕氣。",
    exampleSentence: "Clamp the FOUP.",
    exampleTranslation: "夾緊晶圓盒。",
    exampleSentenceZh: "夾緊晶圓盒。",
    category: "equipment"
  },
  {
    id: "v-18",
    word: "ESC",
    kkPhonetic: "[ˌi ɛs ˈsi]",
    partOfSpeech: "n.",
    translation: "靜電吸盤",
    taiwanPhonetic: "【 依 - 斯 - 西 】",
    mandarinPhonetic: "【 伊斯西 】",
    memoryTrick: "「依」照「斯」特林靜電高壓「西」住晶圓，防止真空蝕刻時飄動！",
    cleanroomContext: "利用庫侖靜電吸附力將晶圓平整固定在真空腔體載台上，並通入氦氣進行背冷。",
    exampleSentence: "Inspect the ESC.",
    exampleTranslation: "檢查靜電吸盤。",
    exampleSentenceZh: "檢查靜電吸盤。",
    category: "equipment"
  },
  {
    id: "v-19",
    word: "Slurry",
    kkPhonetic: "[ˈslɝɪ]",
    partOfSpeech: "n.",
    translation: "化學研磨液 / 研磨漿料",
    taiwanPhonetic: "【 斯 - 勒 - 瑞 】",
    mandarinPhonetic: "【 斯勒瑞 】",
    memoryTrick: "「斯」特別滑「勒」，「瑞」利無比平坦化拋光晶圓表面的研磨液！",
    cleanroomContext: "化學機械研磨製程中含奈米磨粒的拋光液，其流量直接決定晶圓平坦度。",
    exampleSentence: "Dispense the slurry.",
    exampleTranslation: "供應研磨液。",
    exampleSentenceZh: "供應研磨液。",
    category: "process"
  },
  {
    id: "v-20",
    word: "Recipe",
    kkPhonetic: "[ˈrɛsəpɪ]",
    partOfSpeech: "n.",
    translation: "機台製程配方 / 參數設定檔",
    taiwanPhonetic: "【 瑞 - 斯 - 闢 】",
    mandarinPhonetic: "【 瑞西披 】",
    memoryTrick: "「瑞」氣沖天「斯」特選「闢」室設定機台最佳溫度與氣體配方！",
    cleanroomContext: "製程工程師設定的機台製程參數檔，包含溫度、壓力、氣體流量與時間步驟。",
    exampleSentence: "Verify the recipe.",
    exampleTranslation: "驗證製程配方。",
    exampleSentenceZh: "驗證製程配方。",
    category: "process"
  },
  {
    id: "v-21",
    word: "Scrubber",
    kkPhonetic: "[ˈskrʌbɚ]",
    partOfSpeech: "n.",
    translation: "尾氣處理洗滌塔 / 水洗淨化器",
    taiwanPhonetic: "【 斯 - 克 - 拉 - 伯 】",
    mandarinPhonetic: "【 斯克拉伯 】",
    memoryTrick: "「斯」「克」服酸氣「拉」「伯」伯的尾氣洗滌處理塔！",
    cleanroomContext: "安裝於無塵室下層的尾氣處理設備，負責燃燒或水洗中和劇毒與自燃廢氣。",
    exampleSentence: "Purge the scrubber.",
    exampleTranslation: "吹掃尾氣洗滌塔。",
    exampleSentenceZh: "吹掃尾氣洗滌塔。",
    category: "safety"
  },
  {
    id: "v-22",
    word: "Chiller",
    kkPhonetic: "[ˈtʃɪlɚ]",
    partOfSpeech: "n.",
    translation: "冷卻水循環機 / 恆溫冰水機",
    taiwanPhonetic: "【 七 - 勒 】",
    mandarinPhonetic: "【 齊勒 】",
    memoryTrick: "「七」度冰水「勒」住高溫腔體的降溫冷水機！",
    cleanroomContext: "負責將反應腔體壁與下電極溫度精準恆溫控制的冷卻循環系統。",
    exampleSentence: "Check the chiller.",
    exampleTranslation: "檢查冰水機。",
    exampleSentenceZh: "檢查冰水機。",
    category: "equipment"
  },
  {
    id: "v-23",
    word: "Throttle Valve",
    kkPhonetic: "[ˈθrɑt! vælv]",
    partOfSpeech: "n.",
    translation: "真空蝶閥 / 壓力節流閥",
    taiwanPhonetic: "【 斯 - 羅 - 透 / 閥 】",
    mandarinPhonetic: "【 斯羅透 伐爾夫 】",
    memoryTrick: "「斯」「羅」轉「透」明壓力調節控制閥！",
    cleanroomContext: "藉由動態調整閥片開度大小，即時精準控制蝕刻與沉積腔體內的真空壓力。",
    exampleSentence: "Adjust the valve.",
    exampleTranslation: "調節節流閥門。",
    exampleSentenceZh: "調節節流閥門。",
    category: "equipment"
  },
  {
    id: "v-24",
    word: "Leak Check",
    kkPhonetic: "[lik tʃɛk]",
    partOfSpeech: "n./v.",
    translation: "氦氣測漏 / 真空抓漏檢驗",
    taiwanPhonetic: "【 利 - 克 / 切 - 克 】",
    mandarinPhonetic: "【 莉克 柴克 】",
    memoryTrick: "「利」害工程師「克」服難題「切」「克」氦氣測漏！",
    cleanroomContext: "完成開腔保養鎖緊腔體後，使用氦氣測漏儀驗證真空密封無洩漏。",
    exampleSentence: "Run leak check.",
    exampleTranslation: "執行氦氣測漏。",
    exampleSentenceZh: "執行氦氣測漏。",
    category: "maintenance"
  },
  {
    id: "v-25",
    word: "Interlock Bypass",
    kkPhonetic: "[ˈɪntɚˌlɑk ˈbaɪˌpæs]",
    partOfSpeech: "n.",
    translation: "安全互鎖旁路",
    taiwanPhonetic: "【 因 - 特 - 樂 - 克 / 拜 - 帕 - 斯 】",
    mandarinPhonetic: "【 因特洛克 拜帕斯 】",
    memoryTrick: "「因特樂克」「拜」「帕」斯跳過安全開關，必須主管嚴格簽核！",
    cleanroomContext: "維修調機需暫時強制跳過安全互鎖時，必須事先取得廠務與工安主管簽核許可。",
    exampleSentence: "Check bypass state.",
    exampleTranslation: "檢查旁路狀態。",
    exampleSentenceZh: "檢查旁路狀態。",
    category: "safety"
  },
  {
    id: "v-26",
    word: "Conditioner",
    kkPhonetic: "[kənˈdɪʃənɚ]",
    partOfSpeech: "n.",
    translation: "研磨墊修整器 / 金剛石修整盤",
    taiwanPhonetic: "【 肯 - 低 - 宣 - 呢 】",
    mandarinPhonetic: "【 肯迪宣呢 】",
    memoryTrick: "幫研磨墊做「肯定細修」的鑽石修整刮刀盤，維持移除速率！",
    cleanroomContext: "定期更換磨損的金剛石修整盤，以維持穩定的晶圓研磨移除率。",
    exampleSentence: "Inspect the conditioner.",
    exampleTranslation: "檢查研磨修整盤。",
    exampleSentenceZh: "檢查研磨修整盤。",
    category: "maintenance"
  },
  {
    id: "v-27",
    word: "Flange",
    kkPhonetic: "[flændʒ]",
    partOfSpeech: "n.",
    translation: "凸緣接口 / 金屬法蘭密封連接件",
    taiwanPhonetic: "【 扶 - 冷 - 吉 】",
    mandarinPhonetic: "【 扶冷吉 】",
    memoryTrick: "管路「扶」住「冷」氣的「金」屬接頭，螺栓務必對稱鎖緊！",
    cleanroomContext: "真空管路法蘭接頭螺栓必須以對角線順序均勻鎖緊，防止真空漏氣或偏移。",
    exampleSentence: "Tighten the flange.",
    exampleTranslation: "鎖緊法蘭接頭。",
    exampleSentenceZh: "鎖緊法蘭接頭。",
    category: "equipment"
  },
  {
    id: "v-28",
    word: "Viscosity",
    kkPhonetic: "[vɪsˈkɑsətɪ]",
    partOfSpeech: "n.",
    translation: "黏度 / 液體稠度",
    taiwanPhonetic: "【 微 - 斯 - 卡 - 斯 - 踢 】",
    mandarinPhonetic: "【 維斯卡斯梯 】",
    memoryTrick: "「微」微「斯」扯「卡」住「司機」的高黏稠液體！",
    cleanroomContext: "光阻劑或研磨液黏度過高會造成塗佈與拋光膜厚不均，甚至引發晶圓表面微刮痕。",
    exampleSentence: "Check slurry viscosity.",
    exampleTranslation: "檢測研磨液黏度。",
    exampleSentenceZh: "檢測研磨液黏度。",
    category: "process"
  },
  {
    id: "v-29",
    word: "Thermocouple",
    kkPhonetic: "[ˈθɝmoˌkʌp!]",
    partOfSpeech: "n.",
    translation: "熱電偶溫度感測器",
    taiwanPhonetic: "【 色 - 摸 - 考 - 頗 】",
    mandarinPhonetic: "【 瑟莫考普 】",
    memoryTrick: "「色」香味高溫「摸」出「考」量「頗」準的晶圓加熱感溫器！",
    cleanroomContext: "熱電偶感溫線負責即時回傳高溫爐管與加熱器的溫度訊號，確保控溫精準。",
    exampleSentence: "Calibrate the thermocouple.",
    exampleTranslation: "校正熱電偶。",
    exampleSentenceZh: "校正熱電偶。",
    category: "equipment"
  },
  {
    id: "v-30",
    word: "Manometer",
    kkPhonetic: "[məˈnɑmətɚ]",
    partOfSpeech: "n.",
    translation: "真空電容薄膜壓力計",
    taiwanPhonetic: "【 麥 - 諾 - 咪 - 特 】",
    mandarinPhonetic: "【 邁諾米特 】",
    memoryTrick: "「麥」香飄進「諾」大腔體，「咪」「特」精準量測毫托爾負壓！",
    cleanroomContext: "電容式薄膜真空壓力計，專門精準量測製程腔體內的毫托微壓。",
    exampleSentence: "Zero the manometer.",
    exampleTranslation: "將真空計歸零。",
    exampleSentenceZh: "將真空計歸零。",
    category: "equipment"
  },
  {
    id: "v-31",
    word: "Bellows",
    kkPhonetic: "[ˈbɛloz]",
    partOfSpeech: "n.",
    translation: "真空金屬伸縮波紋管",
    taiwanPhonetic: "【 白 - 漏 - 斯 】",
    mandarinPhonetic: "【 貝洛斯 】",
    memoryTrick: "「白」色金屬防止洩「漏」「斯」特可伸縮波紋管！",
    cleanroomContext: "可撓式金屬伸縮波紋管，用來吸收真空幫浦與機台腔體之間的機械震動並保持氣密。",
    exampleSentence: "Replace the bellows.",
    exampleTranslation: "更換伸縮波紋管。",
    exampleSentenceZh: "更換伸縮波紋管。",
    category: "equipment"
  },
  {
    id: "v-32",
    word: "O-Ring",
    kkPhonetic: "[ˈo rɪŋ]",
    partOfSpeech: "n.",
    translation: "氟橡膠真空密封圈",
    taiwanPhonetic: "【 歐 - 令 】",
    mandarinPhonetic: "【 歐令 】",
    memoryTrick: "「歐」規耐酸「令」牌圓圈，塗上氟素真空油脂保證密封！",
    cleanroomContext: "開腔保養時需仔細檢查氟橡膠密封環是否有裂痕或壓痕，並確認密封溝槽潔淨。",
    exampleSentence: "Replace the O-ring.",
    exampleTranslation: "更換真空密封圈。",
    exampleSentenceZh: "更換真空密封圈。",
    category: "maintenance"
  },
  {
    id: "v-33",
    word: "Turbo Pump",
    kkPhonetic: "[ˈtɝbo pʌmp]",
    partOfSpeech: "n.",
    translation: "渦輪分子超高真空幫浦",
    taiwanPhonetic: "【 特 - 伯 / 胖 - 普 】",
    mandarinPhonetic: "【 特伯龐普 】",
    memoryTrick: "「特」別高速轉動的「伯」伯，將腔體抽至極高真空！",
    cleanroomContext: "葉片以每分鐘數萬轉高速運轉，將製程腔體抽至超高真空環境。",
    exampleSentence: "Start the turbo pump.",
    exampleTranslation: "啟動渦輪真空幫浦。",
    exampleSentenceZh: "啟動渦輪真空幫浦。",
    category: "equipment"
  }
];

const existingRawWordKeys = new Set(
  RAW_FAB_VOCAB.map((item) =>
    String(item.word ?? '')
      .replace(/\s*[\(（][^\)）]*[\)）]/g, '')
      .trim()
      .toLowerCase()
  )
);

const POLYSEMOUS_CORE_VOCAB: VocabItem[] = CORE_WORD_VARIATIONS.filter(
  (entry) => !existingRawWordKeys.has(entry.word.toLowerCase())
).map((entry, idx) => {
  const dict = lookupWordDefinition(entry.word);
  const firstVar = entry.variations[0];
  const displayWord = entry.word.charAt(0).toUpperCase() + entry.word.slice(1);
  const roleParts = Array.from(
    new Set(
      entry.variations.map((v) =>
        v.role === '動作 V' ? 'v.' : v.role === '東西 O' ? 'n.' : 'adj.'
      )
    )
  ).join(' / ');
  const meaningsSummary = entry.variations.map((v) => v.meaningZh).join(' / ');
  const kkPhonetic = dict?.kkPhonetic || getWordKKPhonetic(entry.word) || '';
  const mandarinSound =
    dict?.mandarinPhonetic || getMandarinPhoneticFromSentence(entry.word) || `【 ${displayWord} 】`;
  const category: VocabItem['category'] =
    firstVar.scene === '🏭 廠區'
      ? idx % 2 === 0
        ? 'equipment'
        : 'maintenance'
      : 'communication';

  return {
    id: `v-var-${entry.word}`,
    word: displayWord,
    kkPhonetic,
    partOfSpeech: roleParts || 'v. / n.',
    translation: meaningsSummary,
    taiwanPhonetic: mandarinSound,
    mandarinPhonetic: mandarinSound,
    memoryTrick: `🔄 一字變身：${entry.summaryZh}（換位置就換意思，一次記 3 句！）`,
    cleanroomContext: `高頻變身核心字：在廠區與日常常依句中位置切換詞性（${entry.summaryZh}）。`,
    exampleSentence: firstVar.en,
    exampleTranslation: firstVar.zh,
    exampleSentenceZh: firstVar.zh,
    category,
  };
});

const coveredVocabKeys = new Set([
  ...existingRawWordKeys,
  ...POLYSEMOUS_CORE_VOCAB.map((item) => item.word.trim().toLowerCase()),
]);

const WORD_FAMILY_CORE_VOCAB: VocabItem[] = CORE_WORD_FAMILIES.filter(
  (fam) => !coveredVocabKeys.has(fam.rootWord.toLowerCase())
).map((fam) => {
  const dict = lookupWordDefinition(fam.rootWord);
  const displayWord = fam.rootWord.charAt(0).toUpperCase() + fam.rootWord.slice(1);
  const kkPhonetic = dict?.kkPhonetic || getWordKKPhonetic(fam.rootWord) || '';
  const mandarinSound =
    dict?.mandarinPhonetic || getMandarinPhoneticFromSentence(fam.rootWord) || `【 ${displayWord} 】`;
  const memberListText = fam.members.map((m) => `${m.word}（${m.meaningZh}）`).join('、');
  const exampleByRoot: Record<string, { en: string; zh: string; pos: string; cat: VocabItem['category'] }> = {
    align: {
      en: 'Align the wafer stage.',
      zh: '對準晶圓載台。',
      pos: 'v.',
      cat: 'equipment',
    },
    safe: {
      en: 'Keep the area safe.',
      zh: '保持現場區域安全。',
      pos: 'adj.',
      cat: 'safety',
    },
    inspect: {
      en: 'Inspect the wafer surface.',
      zh: '檢測晶圓表面。',
      pos: 'v.',
      cat: 'process',
    },
  };
  const ex = exampleByRoot[fam.rootWord.toLowerCase()] || {
    en: `Check the ${fam.rootWord.toLowerCase()} status.`,
    zh: `確認${fam.rootMeaningZh}狀態。`,
    pos: 'v. / n.',
    cat: 'equipment' as VocabItem['category'],
  };
  return {
    id: `v-fam-${fam.rootWord}`,
    word: displayWord,
    kkPhonetic,
    partOfSpeech: ex.pos,
    translation: fam.rootMeaningZh,
    taiwanPhonetic: mandarinSound,
    mandarinPhonetic: mandarinSound,
    memoryTrick: `🌳 字族親戚：${fam.rootWord}（${fam.rootMeaningZh}）→ ${memberListText}`,
    cleanroomContext: `晶圓廠與日常核心字根，記住 ${fam.rootWord} 就能一次看懂 ${fam.members.map((m) => m.word).join(' / ')}。`,
    exampleSentence: ex.en,
    exampleTranslation: ex.zh,
    exampleSentenceZh: ex.zh,
    category: ex.cat,
  };
});

const existingFabWordKeys = new Set(
  [...RAW_FAB_VOCAB, ...POLYSEMOUS_CORE_VOCAB, ...WORD_FAMILY_CORE_VOCAB].map((v) =>
    v.word.trim().toLowerCase()
  )
);

const UNIQUE_FISHING_SPEC_VOCAB: VocabItem[] = FISHING_SPEC_VOCAB.filter(
  (item) => !existingFabWordKeys.has(item.word.trim().toLowerCase())
);

export const FAB_VOCAB: VocabItem[] = [
  ...FISHING_SPEC_VOCAB.filter((item) => existingFabWordKeys.has(item.word.trim().toLowerCase()) ? false : true),
  ...RAW_FAB_VOCAB,
  ...POLYSEMOUS_CORE_VOCAB,
  ...WORD_FAMILY_CORE_VOCAB,
].filter((item, idx, arr) => {
  const key = item.word.trim().toLowerCase();
  return arr.findIndex((x) => x.word.trim().toLowerCase() === key) === idx;
}).map((item) => {
  const sanitized = sanitizeVocabItemToPublicSafe(item).item;
  return {
    ...sanitized,
    kkPhonetic: sanitized.kkPhonetic || getWordKKPhonetic(sanitized.word, sanitized.ipa),
  };
});

// Keep UNIQUE_FISHING_SPEC_VOCAB referenced for clarity/export
export const FISHING_TACKLE_VOCAB_LIST: VocabItem[] = FISHING_SPEC_VOCAB;
void UNIQUE_FISHING_SPEC_VOCAB;
