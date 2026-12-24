import { VocabItem, Lesson, SingleSoundSyllable } from '../types';
import { convertPhoneticToZhuyin } from '../utils/zhuyinHelper';
import { getWordKKPhonetic } from '../utils/wordDictionary';

export interface AoiNoteSheetMeta {
  id: 'all' | 'sheet-1' | 'sheet-2' | 'sheet-3' | 'sheet-4';
  shortLabel: string;
  title: string;
  subtitle: string;
  sourceTag: string;
}

export const AOI_NOTE_SHEETS: AoiNoteSheetMeta[] = [
  {
    id: 'all',
    shortLabel: '全部單元 (68詞)',
    title: '六面外觀 AOI 公開教材 · 完整四大章節與極簡短句',
    subtitle: '完整收錄系統 Log 查修分類、機台軟體操作介面、SECS/CIM 五態連線與各站別光學檢測共 68 個實戰詞彙',
    sourceTag: 'ALL'
  },
  {
    id: 'sheet-1',
    shortLabel: '單元 1：光學檢測與機構 (20詞)',
    title: '公開光學檢測單元 1：20 個光學檢測與機構核心單字',
    subtitle: 'Pre/Die Jump Sensor · JIG 板 · Tuning Light · Align · Layout · Substrate · C4 Bump · Die · Underfill · OCV/OCR · Cu Pad',
    sourceTag: '公開光學檢測單元 1'
  },
  {
    id: 'sheet-2',
    shortLabel: '單元 2：SECS/CIM 與五態 (16詞)',
    title: '公開光學檢測單元 2：SECS/CIM 自動化通訊與製程五階段狀態',
    subtitle: 'No Wafer → No Process → Wait Process → Processing → End Process · Insp Result Map · Super User · Control State',
    sourceTag: '公開光學檢測單元 2'
  },
  {
    id: 'sheet-3',
    shortLabel: '單元 3：系統 Log 查修總表 (20詞)',
    title: '公開光學檢測單元 3：系統 Log 查修分類、控制主機與管理功能',
    subtitle: 'Alarm / AOI / AOI Export / Auto Focus / Motion Roller / Position / Jump Die / Teach / Timer / SECS Log · Loader · Unloader · Golden Sample',
    sourceTag: '公開光學檢測單元 3'
  },
  {
    id: 'sheet-4',
    shortLabel: '單元 4：機台介面與運作控制 (12詞)',
    title: '公開光學檢測單元 4：機台主選單介面與運作控制按鈕',
    subtitle: 'Operation · Manual Mode · Hardware/Software Setup · SECS · Initial · Run/Stop Load · Main Process · Lot End · Die Jump Recipe',
    sourceTag: '公開光學檢測單元 4'
  }
];

type RawAoiVocabItem = Omit<VocabItem, 'zhuyinPhonetic' | 'kkPhonetic'> & {
  zhuyinPhonetic?: string;
  kkPhonetic?: string;
  singleSounds: SingleSoundSyllable[];
};

/**
 * 自動光學檢測公開工程教材：
 * 單元 1：完整寫入使用者指定的 20 個光學檢測學習單字
 * 單元 2：機台通訊與製程五階段狀態（5 個核心詞）
 * 單元 3：日誌診斷、吸嘴管理與黃金樣品（5 個核心詞）
 * 所有例句皆縮短為 3～4 個單字的極簡短句，一次學一個短句、零負擔秒背！
 */
const RAW_AOI_HANDWRITTEN_VOCAB: RawAoiVocabItem[] = [
  // ================= 單元 1：20 個光學檢測核心學習單字 =================
  {
    id: 'aoi-s1-01',
    word: 'Die Jump Sensor',
    kkPhonetic: '[daɪ dʒʌmp ˈsɛnsɚ]',
    ipa: '/daɪ dʒʌmp ˈsɛn.sər/',
    syllables: 'Die · Jump · Sen·sor',
    zhuyinPhonetic: 'ㄉㄞ ㄐㄧㄤˋ-ㄆㄨˇ ㄙㄣ-ㄙㄜˋ',
    taiwanPhonetic: '【 戴 · 醬普 · 森瑟 】',
    singleSounds: [
      { sound: 'Die', kk: '[daɪ]', zhuyin: 'ㄉㄞ', homophone: '戴 (晶粒)' },
      { sound: 'Jump', kk: '[dʒʌmp]', zhuyin: 'ㄐㄧㄤˋ-ㄆㄨˇ', homophone: '醬普 (跳躍)' },
      { sound: 'Sen', kk: '[ˈsɛn]', zhuyin: 'ㄙㄣ', homophone: '森' },
      { sound: 'sor', kk: '[sɚ]', zhuyin: 'ㄙㄜˋ', homophone: '瑟 (感測器)' }
    ],
    partOfSpeech: 'n.',
    translation: '跳晶／跳料前感測器 (Pre / Die Jump Sensor)',
    cleanroomContext: '偵測料件進入下一站前是否發生跳料、翹起、疊晶或位置異常的光電感測器（現場亦稱 Pre Jump Sensor）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Check the jump sensor.',
    exampleTranslation: '檢查跳晶感測器。',
    exampleSentenceZh: '檢查跳晶感測器。',
    memoryTrick: 'Pre/Die(跳料前/晶粒) + Jump(跳起) + Sensor(感測器)＝進站防呆必查的跳料感測器！'
  },
  {
    id: 'aoi-s1-02',
    word: 'JIG Board',
    kkPhonetic: '[dʒɪg bord]',
    ipa: '/dʒɪɡ bɔːrd/',
    syllables: 'JIG · Board',
    zhuyinPhonetic: 'ㄐㄧˊ-ㄍㄜˊ ㄅㄛˊ-ㄉㄜˊ',
    taiwanPhonetic: '【 吉格 · 博德 】',
    singleSounds: [
      { sound: 'JIG', kk: '[dʒɪg]', zhuyin: 'ㄐㄧˊ-ㄍㄜˊ', homophone: '吉格 (治具)' },
      { sound: 'Board', kk: '[bord]', zhuyin: 'ㄅㄛˊ-ㄉㄜˊ', homophone: '博德 (板)' }
    ],
    partOfSpeech: 'n.',
    translation: 'JIG 板 / 定位治具板',
    cleanroomContext: '光學檢測機台用來校準鏡頭光軸、平台水平與基準座標的專用定位治具板',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Place the JIG board.',
    exampleTranslation: '放置定位治具板。',
    exampleSentenceZh: '放置定位治具板。',
    memoryTrick: 'JIG(治具) + Board(板子)＝調機與對焦必備的「JIG 定位治具板」！'
  },
  {
    id: 'aoi-s1-03',
    word: 'Inspection',
    kkPhonetic: '[ɪnˈspɛkʃən]',
    ipa: '/ɪnˈspɛk.ʃən/',
    syllables: 'In·spec·tion',
    zhuyinPhonetic: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 因 · 斯佩克 · 宣 】',
    singleSounds: [
      { sound: 'In', kk: '[ɪn]', zhuyin: 'ㄧㄣ', homophone: '因 (往內)' },
      { sound: 'spec', kk: '[ˈspɛk]', zhuyin: 'ㄙ-ㄆㄟˋ-ㄎㄜ', homophone: '斯佩克 (看)' },
      { sound: 'tion', kk: '[ʃən]', zhuyin: 'ㄒㄩㄢ', homophone: '宣 (名詞字尾)' }
    ],
    partOfSpeech: 'n.',
    translation: '檢測',
    cleanroomContext: '透過高解析光學鏡頭自動掃描晶圓或封裝基板表面缺陷的檢測程序',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Start the inspection.',
    exampleTranslation: '啟動光學檢測。',
    exampleSentenceZh: '啟動光學檢測。',
    memoryTrick: 'In(往內) + spec(看) + tion＝仔細往裡面看就是「檢測」！'
  },
  {
    id: 'aoi-s1-04',
    word: 'Tuning Light',
    kkPhonetic: '[ˈtunɪŋ laɪt]',
    ipa: '/ˈtuː.nɪŋ laɪt/',
    syllables: 'Tu·ning · Light',
    zhuyinPhonetic: 'ㄊㄨˊ-ㄋㄧㄥˊ ㄌㄞˋ-ㄊㄜ',
    taiwanPhonetic: '【 圖寧 · 賴特 】',
    singleSounds: [
      { sound: 'Tu', kk: '[ˈtu]', zhuyin: 'ㄊㄨˊ', homophone: '圖' },
      { sound: 'ning', kk: '[nɪŋ]', zhuyin: 'ㄋㄧㄥˊ', homophone: '寧 (調整)' },
      { sound: 'Light', kk: '[laɪt]', zhuyin: 'ㄌㄞˋ-ㄊㄜ', homophone: '賴特 (光源)' }
    ],
    partOfSpeech: 'n./v.',
    translation: '調整光源',
    cleanroomContext: '調整同軸光與環形光亮度比例，使缺陷與背景對比最清晰',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'We tune the light.',
    exampleTranslation: '我們調整光源。',
    exampleSentenceZh: '我們調整光源。',
    memoryTrick: 'Tuning(調校微調) + Light(燈光)＝「調整光源」！'
  },
  {
    id: 'aoi-s1-05',
    word: 'Inspection Teach',
    kkPhonetic: '[ɪnˈspɛkʃən titʃ]',
    ipa: '/ɪnˈspɛk.ʃən tiːtʃ/',
    syllables: 'In·spec·tion · Teach',
    zhuyinPhonetic: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ ㄊㄧˋ-ㄑㄩˇ',
    taiwanPhonetic: '【 因斯佩克宣 · 替取 】',
    singleSounds: [
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' },
      { sound: 'Teach', kk: '[titʃ]', zhuyin: 'ㄊㄧˋ-ㄑㄩˇ', homophone: '替取 (教導)' }
    ],
    partOfSpeech: 'n.',
    translation: '檢測教導',
    cleanroomContext: '在軟體框選檢測區域並設定基準影像，教導機台如何辨識良品與缺陷',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Run inspection teach.',
    exampleTranslation: '執行檢測教導。',
    exampleSentenceZh: '執行檢測教導。',
    memoryTrick: 'Inspection(檢測) + Teach(教導)＝教機台怎麼抓瑕疵的「檢測教導」！'
  },
  {
    id: 'aoi-s1-06',
    word: 'Align',
    kkPhonetic: '[əˈlaɪn]',
    ipa: '/əˈlaɪn/',
    syllables: 'A·lign',
    zhuyinPhonetic: 'ㄜ-ㄌㄞˋ-ㄣ',
    taiwanPhonetic: '【 額 · 賴恩 】',
    singleSounds: [
      { sound: 'A', kk: '[ə]', zhuyin: 'ㄜ', homophone: '額' },
      { sound: 'lign', kk: '[ˈlaɪn]', zhuyin: 'ㄌㄞˋ-ㄣ', homophone: '賴恩 (g不發音)' }
    ],
    partOfSpeech: 'v.',
    translation: '定位',
    cleanroomContext: '利用靶標十字對位點進行視覺角度與座標校正定位',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'We align the mark.',
    exampleTranslation: '我們對準定位標記。',
    exampleSentenceZh: '我們對準定位標記。',
    memoryTrick: 'A + lign(唸法像 line 線)＝對齊基準線就是「定位」（g 不發音）！'
  },
  {
    id: 'aoi-s1-07',
    word: 'Layout',
    kkPhonetic: '[ˈleˌaʊt]',
    ipa: '/ˈleɪ.aʊt/',
    syllables: 'Lay·out',
    zhuyinPhonetic: 'ㄌㄟˊ-ㄠˋ-ㄊㄜ',
    taiwanPhonetic: '【 雷 · 奧特 】',
    singleSounds: [
      { sound: 'Lay', kk: '[ˈle]', zhuyin: 'ㄌㄟˊ', homophone: '雷 (鋪設)' },
      { sound: 'out', kk: '[ˌaʊt]', zhuyin: 'ㄠˋ-ㄊㄜ', homophone: '奧特 (展開)' }
    ],
    partOfSpeech: 'n.',
    translation: '模板',
    cleanroomContext: '基板或晶圓上所有晶粒行列座標排列的幾何陣列模板',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Check the die layout.',
    exampleTranslation: '檢查晶粒模板。',
    exampleSentenceZh: '檢查晶粒模板。',
    memoryTrick: 'Lay(擺放) + out(展開出來)＝把晶粒排列展開的「模板」！'
  },
  {
    id: 'aoi-s1-08',
    word: 'Layout Transfer',
    kkPhonetic: '[ˈleˌaʊt ˈtrænsfɚ]',
    ipa: '/ˈleɪ.aʊt ˈtræns.fər/',
    syllables: 'Lay·out · Trans·fer',
    zhuyinPhonetic: 'ㄌㄟˊ-ㄠˋ-ㄊㄜ ㄔㄨㄢ-ㄙ-ㄈㄜ',
    taiwanPhonetic: '【 雷奧特 · 穿斯弗 】',
    singleSounds: [
      { sound: 'Layout', kk: '[ˈleˌaʊt]', zhuyin: 'ㄌㄟˊ-ㄠˋ-ㄊㄜ', homophone: '雷奧特 (模板)' },
      { sound: 'Trans', kk: '[ˈtræns]', zhuyin: 'ㄔㄨㄢ-ㄙ', homophone: '穿斯 (轉換)' },
      { sound: 'fer', kk: '[fɚ]', zhuyin: 'ㄈㄜ', homophone: '弗 (移轉)' }
    ],
    partOfSpeech: 'n.',
    translation: '模板轉換',
    cleanroomContext: '將設計圖檔或教導好的單顆模板座標轉換套用到整片基板陣列',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Run layout transfer.',
    exampleTranslation: '執行模板轉換。',
    exampleSentenceZh: '執行模板轉換。',
    memoryTrick: 'Layout(模板) + Transfer(轉換傳送)＝「模板轉換」！'
  },
  {
    id: 'aoi-s1-09',
    word: 'Detect Empty',
    kkPhonetic: '[dɪˈtɛkt ˈɛmptɪ]',
    ipa: '/dɪˈtɛkt ˈɛmp.ti/',
    syllables: 'De·tect · Emp·ty',
    zhuyinPhonetic: 'ㄉㄧ-ㄊㄟˋ-ㄎㄜ-ㄊㄜ ㄣ-ㄆㄨˇ-ㄊㄧˋ',
    taiwanPhonetic: '【 迪泰克特 · 恩普替 】',
    singleSounds: [
      { sound: 'De', kk: '[dɪ]', zhuyin: 'ㄉㄧ', homophone: '迪' },
      { sound: 'tect', kk: '[ˈtɛkt]', zhuyin: 'ㄊㄟˋ-ㄎㄜ-ㄊㄜ', homophone: '泰克特 (搜索)' },
      { sound: 'Emp', kk: '[ˈɛmp]', zhuyin: 'ㄣ-ㄆㄨˇ', homophone: '恩普' },
      { sound: 'ty', kk: '[tɪ]', zhuyin: 'ㄊㄧˋ', homophone: '替 (空的)' }
    ],
    partOfSpeech: 'v./n.',
    translation: '搜索無目標',
    cleanroomContext: '鏡頭搜索不到目標晶粒、空焊盤或插槽無基板（搜索無 / 沒找到）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Sensor detects empty.',
    exampleTranslation: '感測器搜索無目標。',
    exampleSentenceZh: '感測器搜索無目標。',
    memoryTrick: 'Detect(搜索偵測) + Empty(空的)＝「搜索無目標（沒找到）」！'
  },
  {
    id: 'aoi-s1-10',
    word: '2D Code',
    kkPhonetic: '[ˈtu ˈdi kod]',
    ipa: '/ˌtuːˈdiː koʊd/',
    syllables: '2·D · Code',
    zhuyinPhonetic: 'ㄊㄨˋ-ㄉㄧˊ ㄎㄡ-ㄉㄜˊ',
    taiwanPhonetic: '【 兔迪 · 扣得 】',
    singleSounds: [
      { sound: '2D', kk: '[ˈtu ˈdi]', zhuyin: 'ㄊㄨˋ-ㄉㄧˊ', homophone: '兔迪 (2維)' },
      { sound: 'Code', kk: '[kod]', zhuyin: 'ㄎㄡ-ㄉㄜˊ', homophone: '扣得 (條碼)' }
    ],
    partOfSpeech: 'n.',
    translation: '2維條碼',
    cleanroomContext: '雷射刻印於基板或晶圓載具上的 DataMatrix 二維追蹤條碼',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Scan the 2D code.',
    exampleTranslation: '掃描二維條碼。',
    exampleSentenceZh: '掃描二維條碼。',
    memoryTrick: '2D(二維平面) + Code(條碼代號)＝「2維條碼」！'
  },
  {
    id: 'aoi-s1-11',
    word: 'Substrate Inspection',
    kkPhonetic: '[ˈsʌbstret ɪnˈspɛkʃən]',
    ipa: '/ˈsʌb.streɪt ɪnˈspɛk.ʃən/',
    syllables: 'Sub·strate · In·spec·tion',
    zhuyinPhonetic: 'ㄙㄚˋ-ㄅㄨ-ㄙ-ㄘㄨㄟˋ-ㄊㄜ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 薩布斯翠特 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'Sub', kk: '[ˈsʌb]', zhuyin: 'ㄙㄚˋ-ㄅㄨ', homophone: '薩布 (底下)' },
      { sound: 'strate', kk: '[stret]', zhuyin: 'ㄙ-ㄘㄨㄟˋ-ㄊㄜ', homophone: '斯翠特 (基板層)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '基板檢測',
    cleanroomContext: '檢查封裝載板表面線路刮傷、異物污染或綠漆破損（標準拼法為 Substrate）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Run substrate inspection.',
    exampleTranslation: '執行基板檢測。',
    exampleSentenceZh: '執行基板檢測。',
    memoryTrick: 'Sub(在底下) + strate(層板)＝承載晶片的「基板檢測」（注意字尾是 -strate）！'
  },
  {
    id: 'aoi-s1-12',
    word: 'C4 Bump Inspection',
    kkPhonetic: '[ˈsi ˈfor bʌmp ɪnˈspɛkʃən]',
    ipa: '/ˌsiːˈfɔːr bʌmp ɪnˈspɛk.ʃən/',
    syllables: 'C·4 · Bump · In·spec·tion',
    zhuyinPhonetic: 'ㄒㄧ-ㄈㄛˊ ㄅㄤˋ-ㄆㄨˇ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 西佛 · 棒普 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'C4', kk: '[ˈsi ˈfor]', zhuyin: 'ㄒㄧ-ㄈㄛˊ', homophone: '西佛 (覆晶連接)' },
      { sound: 'Bump', kk: '[bʌmp]', zhuyin: 'ㄅㄤˋ-ㄆㄨˇ', homophone: '棒普 (錫球凸塊)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '錫球檢測',
    cleanroomContext: '檢測覆晶封裝微錫球凸塊是否缺球、橋接短路、偏移或大小異常',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Check the C4 bumps.',
    exampleTranslation: '檢查錫球凸塊。',
    exampleSentenceZh: '檢查錫球凸塊。',
    memoryTrick: 'C4 Bump(覆晶微錫球凸塊) + Inspection(檢測)＝「錫球檢測」！'
  },
  {
    id: 'aoi-s1-13',
    word: 'Die Inspection',
    kkPhonetic: '[daɪ ɪnˈspɛkʃən]',
    ipa: '/daɪ ɪnˈspɛk.ʃən/',
    syllables: 'Die · In·spec·tion',
    zhuyinPhonetic: 'ㄉㄞ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 戴 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'Die', kk: '[daɪ]', zhuyin: 'ㄉㄞ', homophone: '戴 (晶粒)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '晶粒檢測',
    cleanroomContext: '檢查單顆晶粒表面崩角、裂紋、刮傷與偏移',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Run die inspection.',
    exampleTranslation: '執行晶粒檢測。',
    exampleSentenceZh: '執行晶粒檢測。',
    memoryTrick: 'Die(晶粒) + Inspection(檢測)＝「晶粒檢測」！'
  },
  {
    id: 'aoi-s1-14',
    word: 'Couple Die Inspection',
    kkPhonetic: '[ˈkʌp! daɪ ɪnˈspɛkʃən]',
    ipa: '/ˈkʌp.əl daɪ ɪnˈspɛk.ʃən/',
    syllables: 'Cou·ple · Die · In·spec·tion',
    zhuyinPhonetic: 'ㄎㄚˇ-ㄆㄛˊ ㄉㄞ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 卡婆 · 戴 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'Couple', kk: '[ˈkʌp!]', zhuyin: 'ㄎㄚˇ-ㄆㄛˊ', homophone: '卡婆 (複數/成對)' },
      { sound: 'Die', kk: '[daɪ]', zhuyin: 'ㄉㄞ', homophone: '戴 (晶粒)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '複數晶粒檢測',
    cleanroomContext: '針對多晶片封裝上並排之複數晶粒進行相對間距與外觀檢測',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Check the couple dies.',
    exampleTranslation: '檢查複數晶粒。',
    exampleSentenceZh: '檢查複數晶粒。',
    memoryTrick: 'Couple(成雙、複數) + Die(晶粒) + Inspection＝「複數晶粒檢測」！'
  },
  {
    id: 'aoi-s1-15',
    word: 'Underfill Inspection',
    kkPhonetic: '[ˈʌndɚˌfɪl ɪnˈspɛkʃən]',
    ipa: '/ˈʌn.dər.fɪl ɪnˈspɛk.ʃən/',
    syllables: 'Un·der·fill · In·spec·tion',
    zhuyinPhonetic: 'ㄢ-ㄉㄜˊ-ㄈㄟ-ㄛ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 安德菲爾 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'Under', kk: '[ˈʌndɚ]', zhuyin: 'ㄢ-ㄉㄜˊ', homophone: '安德 (在底部)' },
      { sound: 'fill', kk: '[ˌfɪl]', zhuyin: 'ㄈㄟ-ㄛ', homophone: '菲爾 (填膠)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '底膠檢測',
    cleanroomContext: '檢測晶粒底部填充保護膠之爬膠寬度、溢膠範圍、氣泡與未填滿缺陷',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Check the underfill.',
    exampleTranslation: '檢查底膠狀態。',
    exampleSentenceZh: '檢查底膠狀態。',
    memoryTrick: 'Under(在底下) + fill(填滿)＝點在晶粒底下的「底膠檢測」！'
  },
  {
    id: 'aoi-s1-16',
    word: 'PC Inspection',
    kkPhonetic: '[ˈpi ˈsi ɪnˈspɛkʃən]',
    ipa: '/ˌpiːˈsiː ɪnˈspɛk.ʃən/',
    syllables: 'P·C · In·spec·tion',
    zhuyinPhonetic: 'ㄆㄧ-ㄒㄧ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 批西 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'PC', kk: '[ˈpi ˈsi]', zhuyin: 'ㄆㄧ-ㄒㄧ', homophone: '批西 (被動元件)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '被動元件檢測',
    cleanroomContext: '檢測基板表面貼裝的電容、電阻等被動元件是否缺件、立碑、偏移或極性反置',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Run PC inspection.',
    exampleTranslation: '執行被動元件檢測。',
    exampleSentenceZh: '執行被動元件檢測。',
    memoryTrick: 'PC 是 Passive Component（被動元件）縮寫，檢查小電容電阻有沒貼歪！'
  },
  {
    id: 'aoi-s1-17',
    word: 'Lid Inspection',
    kkPhonetic: '[lɪd ɪnˈspɛkʃən]',
    ipa: '/lɪd ɪnˈspɛk.ʃən/',
    syllables: 'Lid · In·spec·tion',
    zhuyinPhonetic: 'ㄌㄧˋ-ㄉㄜˊ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 利德 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'Lid', kk: '[lɪd]', zhuyin: 'ㄌㄧˋ-ㄉㄜˊ', homophone: '利德 (散熱上蓋)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '散熱片檢測',
    cleanroomContext: '檢測封裝均熱片金屬上蓋貼合平整度、表面刮傷、溢膠與印字品質',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Run lid inspection.',
    exampleTranslation: '執行散熱片檢測。',
    exampleSentenceZh: '執行散熱片檢測。',
    memoryTrick: 'Lid(蓋子/均熱上蓋) + Inspection＝封裝頂部金屬「散熱片檢測」！'
  },
  {
    id: 'aoi-s1-18',
    word: 'OCV Inspection',
    kkPhonetic: '[ˈo ˈsi ˈvi ɪnˈspɛkʃən]',
    ipa: '/ˌoʊ.siːˈviː ɪnˈspɛk.ʃən/',
    syllables: 'O·C·V · In·spec·tion',
    zhuyinPhonetic: 'ㄡ-ㄒㄧ-ㄨㄟˊ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 歐西維 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'OCV', kk: '[ˈo ˈsi ˈvi]', zhuyin: 'ㄡ-ㄒㄧ-ㄨㄟˊ', homophone: '歐西維 (字元驗證)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '字元檢測',
    cleanroomContext: '驗證產品表面雷射印字是否清晰、有無斷字、重影或印字不良',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Run OCV inspection.',
    exampleTranslation: '執行字元檢測。',
    exampleSentenceZh: '執行字元檢測。',
    memoryTrick: 'OCV (V=Verification 驗證檢查)＝檢查字印得對不對、清不清楚的「字元檢測」！'
  },
  {
    id: 'aoi-s1-19',
    word: 'OCR Inspection',
    kkPhonetic: '[ˈo ˈsi ˈɑr ɪnˈspɛkʃən]',
    ipa: '/ˌoʊ.siːˈɑːr ɪnˈspɛk.ʃən/',
    syllables: 'O·C·R · In·spec·tion',
    zhuyinPhonetic: 'ㄡ-ㄒㄧ-ㄚˇ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ',
    taiwanPhonetic: '【 歐西阿 · 因斯佩克宣 】',
    singleSounds: [
      { sound: 'OCR', kk: '[ˈo ˈsi ˈɑr]', zhuyin: 'ㄡ-ㄒㄧ-ㄚˇ', homophone: '歐西阿 (字元辨識)' },
      { sound: 'Inspection', kk: '[ɪnˈspɛkʃən]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '因斯佩克宣 (檢測)' }
    ],
    partOfSpeech: 'n.',
    translation: '字元辨識',
    cleanroomContext: '透過光學鏡頭自動讀取並辨識晶片或基板上的批號與刻號字串',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Run OCR inspection.',
    exampleTranslation: '執行字元辨識。',
    exampleSentenceZh: '執行字元辨識。',
    memoryTrick: 'OCR (R=Recognition 辨識讀取)＝把刻號唸出來並核對資料庫的「字元辨識」！'
  },
  {
    id: 'aoi-s1-20',
    word: 'Cu Pad',
    kkPhonetic: '[ˈkɑpɚ pæd]',
    ipa: '/ˈkɑː.pər pæd/',
    syllables: 'Cu · Pad',
    zhuyinPhonetic: 'ㄎㄚˇ-ㄆㄜˋ ㄆㄞˋ-ㄉㄜˊ',
    taiwanPhonetic: '【 卡珀 · 派德 】',
    singleSounds: [
      { sound: 'Cu', kk: '[ˈkɑpɚ]', zhuyin: 'ㄎㄚˇ-ㄆㄜˋ', homophone: '卡珀 (銅元素 Cu)' },
      { sound: 'Pad', kk: '[pæd]', zhuyin: 'ㄆㄞˋ-ㄉㄜˊ', homophone: '派德 (銅墊)' }
    ],
    partOfSpeech: 'n.',
    translation: '銅墊',
    cleanroomContext: '基板或晶圓表面裸露供導電接合的銅金屬焊墊，檢測是否氧化、異物或刮傷',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 1',
    exampleSentence: 'Inspect the Cu pad.',
    exampleTranslation: '檢查基板銅墊。',
    exampleSentenceZh: '檢查基板銅墊。',
    memoryTrick: 'Cu 是化學元素 Copper(銅)，Cu Pad 就是基板上的導電「銅墊」！'
  },

  // ================= 單元 2：設備通訊與製程狀態 =================
  {
    id: 'aoi-s2-01',
    word: 'Process State',
    kkPhonetic: '[ˈprɑsɛs stet]',
    ipa: '/ˈprɑː.sɛs steɪt/',
    syllables: 'Pro·cess · State',
    zhuyinPhonetic: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ ㄙ-ㄊㄟˋ-ㄊㄜ',
    taiwanPhonetic: '【 普羅賽斯 · 斯泰特 】',
    singleSounds: [
      { sound: 'Process', kk: '[ˈprɑsɛs]', zhuyin: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ', homophone: '普羅賽斯 (製程)' },
      { sound: 'State', kk: '[stet]', zhuyin: 'ㄙ-ㄊㄟˋ-ㄊㄜ', homophone: '斯泰特 (狀態)' }
    ],
    partOfSpeech: 'n.',
    translation: '製程狀態',
    cleanroomContext: '機台當前的生產階段（No Wafer → No Process → Wait Process → Processing → End Process）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Check the process state.',
    exampleTranslation: '檢查製程狀態。',
    exampleSentenceZh: '檢查製程狀態。',
    memoryTrick: 'Process(製程) + State(狀態)＝機台五階段「製程狀態」！'
  },
  {
    id: 'aoi-s2-02',
    word: 'Wait Process',
    kkPhonetic: '[wet ˈprɑsɛs]',
    ipa: '/weɪt ˈprɑː.sɛs/',
    syllables: 'Wait · Pro·cess',
    zhuyinPhonetic: 'ㄨㄟˋ-ㄊㄜ ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ',
    taiwanPhonetic: '【 威特 · 普羅賽斯 】',
    singleSounds: [
      { sound: 'Wait', kk: '[wet]', zhuyin: 'ㄨㄟˋ-ㄊㄜ', homophone: '威特 (等待)' },
      { sound: 'Process', kk: '[ˈprɑsɛs]', zhuyin: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ', homophone: '普羅賽斯 (製程)' }
    ],
    partOfSpeech: 'n.',
    translation: '等待製程',
    cleanroomContext: '基板已定位且配方就緒，等待開始檢測指令',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Tool waits for process.',
    exampleTranslation: '機台等待製程。',
    exampleSentenceZh: '機台等待製程。',
    memoryTrick: 'Wait(等待) + Process(製程)＝萬事俱備的「等待製程」！'
  },
  {
    id: 'aoi-s2-03',
    word: 'Processing',
    kkPhonetic: '[ˈprɑsɛsɪŋ]',
    ipa: '/ˈprɑː.sɛs.ɪŋ/',
    syllables: 'Pro·cess·ing',
    zhuyinPhonetic: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ-ㄧㄥ',
    taiwanPhonetic: '【 普羅賽斯英 】',
    singleSounds: [
      { sound: 'Process', kk: '[ˈprɑsɛs]', zhuyin: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ', homophone: '普羅賽斯 (製程)' },
      { sound: 'ing', kk: '[ɪŋ]', zhuyin: 'ㄧㄥ', homophone: '英 (進行中)' }
    ],
    partOfSpeech: 'n./adj.',
    translation: '製程中',
    cleanroomContext: '機台正高速移動光學鏡頭進行自動掃描與演算法比對',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'The tool is processing.',
    exampleTranslation: '機台正在檢測中。',
    exampleSentenceZh: '機台正在檢測中。',
    memoryTrick: 'Process + ing(正在進行)＝機台正在跑片「製程中」！'
  },
  {
    id: 'aoi-s2-04',
    word: 'PLC Status',
    kkPhonetic: '[ˈpi ˈɛl ˈsi ˈstetəs]',
    ipa: '/ˌpiː.ɛlˈsiː ˈsteɪ.təs/',
    syllables: 'P·L·C · Sta·tus',
    zhuyinPhonetic: 'ㄆㄧ-ㄞ-ㄡ-ㄒㄧ ㄙ-ㄊㄟˋ-ㄊㄜ-ㄙ',
    taiwanPhonetic: '【 批艾歐西 · 斯泰特斯 】',
    singleSounds: [
      { sound: 'PLC', kk: '[ˈpi ˈɛl ˈsi]', zhuyin: 'ㄆㄧ-ㄞ-ㄡ-ㄒㄧ', homophone: '批艾歐西 (控制器)' },
      { sound: 'Status', kk: '[ˈstetəs]', zhuyin: 'ㄙ-ㄊㄟˋ-ㄊㄜ-ㄙ', homophone: '斯泰特斯 (狀態)' }
    ],
    partOfSpeech: 'n.',
    translation: 'PLC 控制器狀態',
    cleanroomContext: '可程式邏輯控制器與氣壓閥、安全門鎖、馬達驅動器之連線狀態',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Check the PLC status.',
    exampleTranslation: '檢查控制器狀態。',
    exampleSentenceZh: '檢查控制器狀態。',
    memoryTrick: 'PLC(可程式控制器) + Status(狀態)＝硬體電控「PLC 狀態」！'
  },
  {
    id: 'aoi-s2-05',
    word: 'Control State',
    kkPhonetic: '[kənˈtrol stet]',
    ipa: '/kənˈtroʊl steɪt/',
    syllables: 'Con·trol · State',
    zhuyinPhonetic: 'ㄎㄣ-ㄔㄨㄛ ㄙ-ㄊㄟˋ-ㄊㄜ',
    taiwanPhonetic: '【 肯綽 · 斯泰特 】',
    singleSounds: [
      { sound: 'Control', kk: '[kənˈtrol]', zhuyin: 'ㄎㄣ-ㄔㄨㄛ', homophone: '肯綽 (控制)' },
      { sound: 'State', kk: '[stet]', zhuyin: 'ㄙ-ㄊㄟˋ-ㄊㄜ', homophone: '斯泰特 (狀態)' }
    ],
    partOfSpeech: 'n.',
    translation: '連線控制狀態',
    cleanroomContext: '機台與工廠自動化系統的連線控制權狀態（Remote 遠端 / Local 近端 / Offline 離線）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Set remote mode.',
    exampleTranslation: '設定遠端模式。',
    exampleSentenceZh: '設定遠端模式。',
    memoryTrick: 'Control State(連線控制狀態)＝量產必切 Remote（遠端）！'
  },
  {
    id: 'aoi-s2-06',
    word: 'No Wafer',
    kkPhonetic: '[no ˈwefɚ]',
    ipa: '/noʊ ˈweɪ.fər/',
    syllables: 'No · Wa·fer',
    zhuyinPhonetic: 'ㄋㄡ ㄨㄟ-ㄈㄜˋ',
    taiwanPhonetic: '【 諾 · 威佛 】',
    singleSounds: [
      { sound: 'No', kk: '[no]', zhuyin: 'ㄋㄡ', homophone: '諾 (無)' },
      { sound: 'Wafer', kk: '[ˈwefɚ]', zhuyin: 'ㄨㄟ-ㄈㄜˋ', homophone: '威佛 (晶圓/料件)' }
    ],
    partOfSpeech: 'n.',
    translation: '無晶圓／無待測料件（階段 1）',
    cleanroomContext: '製程五態第 1 階段：機台腔體或軌道內目前沒有待測晶圓或基板料件',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Status shows no wafer.',
    exampleTranslation: '狀態顯示無待測料件。',
    exampleSentenceZh: '狀態顯示無待測料件。',
    memoryTrick: '製程五態第 1 步：No Wafer（沒料件，準備進料）！'
  },
  {
    id: 'aoi-s2-07',
    word: 'No Process',
    kkPhonetic: '[no ˈprɑsɛs]',
    ipa: '/noʊ ˈprɑː.sɛs/',
    syllables: 'No · Pro·cess',
    zhuyinPhonetic: 'ㄋㄡ ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ',
    taiwanPhonetic: '【 諾 · 普羅賽斯 】',
    singleSounds: [
      { sound: 'No', kk: '[no]', zhuyin: 'ㄋㄡ', homophone: '諾 (尚未)' },
      { sound: 'Process', kk: '[ˈprɑsɛs]', zhuyin: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ', homophone: '普羅賽斯 (製程)' }
    ],
    partOfSpeech: 'n.',
    translation: '未執行製程（階段 2）',
    cleanroomContext: '製程五態第 2 階段：機台已有進料但尚未進入檢測製程程序',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'It is no process.',
    exampleTranslation: '目前尚未執行製程。',
    exampleSentenceZh: '目前尚未執行製程。',
    memoryTrick: '製程五態第 2 步：有進料但還沒開工＝No Process！'
  },
  {
    id: 'aoi-s2-08',
    word: 'End Process',
    kkPhonetic: '[ɛnd ˈprɑsɛs]',
    ipa: '/ɛnd ˈprɑː.sɛs/',
    syllables: 'End · Pro·cess',
    zhuyinPhonetic: 'ㄣ-ㄉㄜˊ ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ',
    taiwanPhonetic: '【 恩德 · 普羅賽斯 】',
    singleSounds: [
      { sound: 'End', kk: '[ɛnd]', zhuyin: 'ㄣ-ㄉㄜˊ', homophone: '恩德 (結束)' },
      { sound: 'Process', kk: '[ˈprɑsɛs]', zhuyin: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ', homophone: '普羅賽斯 (製程)' }
    ],
    partOfSpeech: 'n.',
    translation: '製程結束（階段 5）',
    cleanroomContext: '製程五態第 5 階段：整片基板檢測流程完成，準備傳送至下料端卸料',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Wait for end process.',
    exampleTranslation: '等待製程執行結束。',
    exampleSentenceZh: '等待製程執行結束。',
    memoryTrick: '五態最後一步：End(結束) + Process(製程)＝完工準備下料！'
  },
  {
    id: 'aoi-s2-09',
    word: 'EC Count BGA',
    kkPhonetic: '[ˈi ˈsi kaʊnt ˈbi ˈdʒi ˈe]',
    ipa: '/ˌiːˈsiː kaʊnt ˌbiː.dʒiːˈeɪ/',
    syllables: 'E·C · Count · B·G·A',
    zhuyinPhonetic: 'ㄧ-ㄒㄧ ㄎㄤˋ-ㄊㄜ ㄅㄧ-ㄐㄧ-ㄟ',
    taiwanPhonetic: '【 伊西 · 康特 · 逼機欸 】',
    singleSounds: [
      { sound: 'EC', kk: '[ˈi ˈsi]', zhuyin: 'ㄧ-ㄒㄧ', homophone: '伊西 (設備常數)' },
      { sound: 'Count', kk: '[kaʊnt]', zhuyin: 'ㄎㄤˋ-ㄊㄜ', homophone: '康特 (計數)' },
      { sound: 'BGA', kk: '[ˈbi ˈdʒi ˈe]', zhuyin: 'ㄅㄧ-ㄐㄧ-ㄟ', homophone: '逼機欸 (球閘陣列封裝)' }
    ],
    partOfSpeech: 'n.',
    translation: '計數器／BGA 封裝元件數量統計',
    cleanroomContext: 'SECS/GEM 設備常數計數器，用於統計當前批號的 BGA 封裝元件產出數量',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Check EC count BGA.',
    exampleTranslation: '檢查 BGA 元件計數。',
    exampleSentenceZh: '檢查 BGA 元件計數。',
    memoryTrick: 'Count(計數) + BGA(球腳封裝)＝對帳交接必核對的 BGA 數量統計！'
  },
  {
    id: 'aoi-s2-10',
    word: 'EC IO Trigger',
    kkPhonetic: '[ˈi ˈsi ˈaɪ ˈo ˈtrɪgɚ]',
    ipa: '/ˌiːˈsiː ˌaɪˈoʊ ˈtrɪɡ.ər/',
    syllables: 'E·C · I·O · Trig·ger',
    zhuyinPhonetic: 'ㄧ-ㄒㄧ ㄞ-ㄡ ㄔㄨㄟ-ㄍㄜˋ',
    taiwanPhonetic: '【 伊西 · 愛歐 · 崔格 】',
    singleSounds: [
      { sound: 'EC', kk: '[ˈi ˈsi]', zhuyin: 'ㄧ-ㄒㄧ', homophone: '伊西 (設備常數)' },
      { sound: 'IO', kk: '[ˈaɪ ˈo]', zhuyin: 'ㄞ-ㄡ', homophone: '愛歐 (輸入輸出)' },
      { sound: 'Trigger', kk: '[ˈtrɪgɚ]', zhuyin: 'ㄔㄨㄟ-ㄍㄜˋ', homophone: '崔格 (觸發訊號)' }
    ],
    partOfSpeech: 'n.',
    translation: '設備常數輸入輸出觸發訊號',
    cleanroomContext: 'SECS 通訊與電控介面間的設備常數（EC）I/O 事件觸發訊號設定',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Test the IO trigger.',
    exampleTranslation: '測試輸入輸出觸發訊號。',
    exampleSentenceZh: '測試輸入輸出觸發訊號。',
    memoryTrick: 'IO(輸入輸出) + Trigger(扳機觸發)＝訊號一來就啟動動作！'
  },
  {
    id: 'aoi-s2-11',
    word: 'Insp Result Map',
    kkPhonetic: '[ɪnˈspɛkt rɪˈzʌlt mæp]',
    ipa: '/ɪnˈspɛkt rɪˈzʌlt mæp/',
    syllables: 'Insp · Re·sult · Map',
    zhuyinPhonetic: 'ㄧㄣ-ㄙ-ㄆㄟˋ ㄖㄨㄟ-ㄗㄠˋ-ㄊㄜ ㄇㄞˋ-ㄆㄨ',
    taiwanPhonetic: '【 因斯佩 · 瑞造特 · 麥普 】',
    singleSounds: [
      { sound: 'Insp', kk: '[ɪnˈspɛkt]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ', homophone: '因斯佩 (檢測縮寫)' },
      { sound: 'Result', kk: '[rɪˈzʌlt]', zhuyin: 'ㄖㄨㄟ-ㄗㄠˋ-ㄊㄜ', homophone: '瑞造特 (結果)' },
      { sound: 'Map', kk: '[mæp]', zhuyin: 'ㄇㄞˋ-ㄆㄨ', homophone: '麥普 (分佈圖)' }
    ],
    partOfSpeech: 'n.',
    translation: '檢測結果圖 (OK/NG 分佈圖)',
    cleanroomContext: '以矩陣圖譜呈現整片基板上每顆晶粒的 OK 良品與 NG 瑕疵位置分佈，並上傳至 CIM/MES 系統',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Open the result map.',
    exampleTranslation: '開啟檢測結果分佈圖。',
    exampleSentenceZh: '開啟檢測結果分佈圖。',
    memoryTrick: 'Result(結果) + Map(地圖)＝一眼看清哪顆晶粒 NG 的「檢測結果圖」！'
  },
  {
    id: 'aoi-s2-12',
    word: 'Present Placement',
    kkPhonetic: '[ˈprɛznt ˈplesmənt]',
    ipa: '/ˈprɛz.ənt ˈpleɪs.mənt/',
    syllables: 'Pre·sent · Place·ment',
    zhuyinPhonetic: 'ㄆㄨ-ㄖㄨㄟˋ-ㄗㄥ-ㄊㄜ ㄆㄨ-ㄌㄟˋ-ㄙ-ㄇㄣ-ㄊㄜ',
    taiwanPhonetic: '【 普瑞森特 · 普雷斯門特 】',
    singleSounds: [
      { sound: 'Present', kk: '[ˈprɛznt]', zhuyin: 'ㄆㄨ-ㄖㄨㄟˋ-ㄗㄥ-ㄊㄜ', homophone: '普瑞森特 (在席偵測)' },
      { sound: 'Placement', kk: '[ˈplesmənt]', zhuyin: 'ㄆㄨ-ㄌㄟˋ-ㄙ-ㄇㄣ-ㄊㄜ', homophone: '普雷斯門特 (放置到位)' }
    ],
    partOfSpeech: 'n.',
    translation: '在席偵測／放置到位狀態',
    cleanroomContext: '載具 Load Port 感測器訊號：PRESENT 確認料盒存在，PLACEMENT 確認料盒水平放置到位',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Check present and placement.',
    exampleTranslation: '檢查在席與到位訊號。',
    exampleSentenceZh: '檢查在席與到位訊號。',
    memoryTrick: 'Present(有在場＝在席) + Placement(放好定位＝到位)＝上料必檢雙燈號！'
  },
  {
    id: 'aoi-s2-13',
    word: 'Tool Sign Off',
    kkPhonetic: '[tul saɪn ɔf]',
    ipa: '/tuːl saɪn ɔːf/',
    syllables: 'Tool · Sign · Off',
    zhuyinPhonetic: 'ㄊㄨˊ-ㄡ ㄙㄞˋ-ㄣ ㄛ-ㄈㄨ',
    taiwanPhonetic: '【 圖歐 · 賽恩 · 歐夫 】',
    singleSounds: [
      { sound: 'Tool', kk: '[tul]', zhuyin: 'ㄊㄨˊ-ㄡ', homophone: '圖歐 (機台)' },
      { sound: 'Sign Off', kk: '[saɪn ɔf]', zhuyin: 'ㄙㄞˋ-ㄣ ㄛ-ㄈㄨ', homophone: '賽恩歐夫 (簽核驗收)' }
    ],
    partOfSpeech: 'n.',
    translation: '機台簽核驗收／最高權限 Super User',
    cleanroomContext: '機台裝機、保養或改機完成後，由工程團隊核對驗證並簽署放行量產（常搭配 Super User 權限設定）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Finish tool sign off.',
    exampleTranslation: '完成機台簽核驗收。',
    exampleSentenceZh: '完成機台簽核驗收。',
    memoryTrick: 'Tool(機台) + Sign Off(簽名核准放行)＝工程驗收通過的關鍵字！'
  },
  {
    id: 'aoi-s2-14',
    word: 'Location ID',
    kkPhonetic: '[loˈkeʃən ˈaɪ ˈdi]',
    ipa: '/loʊˈkeɪ.ʃən ˌaɪˈdiː/',
    syllables: 'Lo·ca·tion · I·D',
    zhuyinPhonetic: 'ㄌㄡ-ㄎㄟˋ-ㄒㄩㄢ ㄞ-ㄉㄧ',
    taiwanPhonetic: '【 洛凱宣 · 愛迪 】',
    singleSounds: [
      { sound: 'Location', kk: '[loˈkeʃən]', zhuyin: 'ㄌㄡ-ㄎㄟˋ-ㄒㄩㄢ', homophone: '洛凱宣 (位置)' },
      { sound: 'ID', kk: '[ˈaɪ ˈdi]', zhuyin: 'ㄞ-ㄉㄧ', homophone: '愛迪 (編號)' }
    ],
    partOfSpeech: 'n.',
    translation: '機台位置編號（站別／版本／週期）',
    cleanroomContext: '工廠系統識別資訊，與 Section（站別區域）、On Duty TEL（值班電話）、Version（版本）、Cycle（週期）並列顯示',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Check the location ID.',
    exampleTranslation: '確認機台位置編號。',
    exampleSentenceZh: '確認機台位置編號。',
    memoryTrick: 'Location(位置) + ID(編號)＝報修與連線設定必核對的機台座標身分證！'
  },

  // ================= 單元 3：日誌診斷、吸嘴管理與黃金樣品 =================
  {
    id: 'aoi-s3-01',
    word: 'Alarm Log',
    kkPhonetic: '[əˈlɑrm lɔg]',
    ipa: '/əˈlɑːrm lɔːɡ/',
    syllables: 'A·larm · Log',
    zhuyinPhonetic: 'ㄜ-ㄌㄚˇ-ㄇㄨ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 額拉姆 · 洛格 】',
    singleSounds: [
      { sound: 'Alarm', kk: '[əˈlɑrm]', zhuyin: 'ㄜ-ㄌㄚˇ-ㄇㄨ', homophone: '額拉姆 (警報)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (日誌)' }
    ],
    partOfSpeech: 'n.',
    translation: '警報日誌',
    cleanroomContext: '記錄機台歷史故障代碼與發生時間的警報日誌',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check the alarm log.',
    exampleTranslation: '檢查警報日誌。',
    exampleSentenceZh: '檢查警報日誌。',
    memoryTrick: 'Alarm(警報) + Log(紀錄)＝追查當機原因必看的「警報日誌」！'
  },
  {
    id: 'aoi-s3-02',
    word: 'Auto Focus Log',
    kkPhonetic: '[ˈɔto ˈfokəs lɔg]',
    ipa: '/ˈɔː.toʊ ˈfoʊ.kəs lɔːɡ/',
    syllables: 'Au·to · Fo·cus · Log',
    zhuyinPhonetic: 'ㄡ-ㄊㄡˋ ㄈㄛˊ-ㄎㄜ-ㄙ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 歐透 · 佛克斯 · 洛格 】',
    singleSounds: [
      { sound: 'Auto', kk: '[ˈɔto]', zhuyin: 'ㄡ-ㄊㄡˋ', homophone: '歐透 (自動)' },
      { sound: 'Focus', kk: '[ˈfokəs]', zhuyin: 'ㄈㄛˊ-ㄎㄜ-ㄙ', homophone: '佛克斯 (對焦)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '自動對焦紀錄',
    cleanroomContext: '記錄雷射或光學鏡頭自動對焦補償數值的歷史日誌',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Open the focus log.',
    exampleTranslation: '開啟對焦紀錄。',
    exampleSentenceZh: '開啟對焦紀錄。',
    memoryTrick: 'Auto Focus(自動對焦) + Log(紀錄)＝拍不清楚時先查「自動對焦紀錄」！'
  },
  {
    id: 'aoi-s3-03',
    word: 'Motion Roller Log',
    kkPhonetic: '[ˈmoʃən ˈrolɚ lɔg]',
    ipa: '/ˈmoʊ.ʃən ˈroʊ.lər lɔːɡ/',
    syllables: 'Mo·tion · Rol·ler · Log',
    zhuyinPhonetic: 'ㄇㄛˋ-ㄒㄩㄢ ㄌㄨㄛˊ-ㄌㄜˋ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 莫宣 · 羅勒 · 洛格 】',
    singleSounds: [
      { sound: 'Motion', kk: '[ˈmoʃən]', zhuyin: 'ㄇㄛˋ-ㄒㄩㄢ', homophone: '莫宣 (運動)' },
      { sound: 'Roller', kk: '[ˈrolɚ]', zhuyin: 'ㄌㄨㄛˊ-ㄌㄜˋ', homophone: '羅勒 (滾輪)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (日誌)' }
    ],
    partOfSpeech: 'n.',
    translation: '滾輪傳動日誌',
    cleanroomContext: '記錄基板傳送軌道滾輪與伺服軸運動狀態的日誌',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check the roller log.',
    exampleTranslation: '檢查滾輪日誌。',
    exampleSentenceZh: '檢查滾輪日誌。',
    memoryTrick: 'Motion(運動) + Roller(滾輪) + Log(紀錄)＝卡板時必查的「滾輪傳動日誌」！'
  },
  {
    id: 'aoi-s3-04',
    word: 'Sucker Manager',
    kkPhonetic: '[ˈsʌkɚ ˈmænɪdʒɚ]',
    ipa: '/ˈsʌk.ər ˈmæn.ɪ.dʒər/',
    syllables: 'Suck·er · Man·a·ger',
    zhuyinPhonetic: 'ㄙㄚˋ-ㄎㄜ ㄇㄞˋ-ㄋㄧ-ㄐㄩ-ㄦ',
    taiwanPhonetic: '【 薩克 · 麥尼居爾 】',
    singleSounds: [
      { sound: 'Sucker', kk: '[ˈsʌkɚ]', zhuyin: 'ㄙㄚˋ-ㄎㄜ', homophone: '薩克 (真空吸嘴)' },
      { sound: 'Manager', kk: '[ˈmænɪdʒɚ]', zhuyin: 'ㄇㄞˋ-ㄋㄧ-ㄐㄩ-ㄦ', homophone: '麥尼居爾 (管理介面)' }
    ],
    partOfSpeech: 'n.',
    translation: '吸嘴管理',
    cleanroomContext: '控制與監測取放手臂真空吸嘴破真空、負壓閾值與啟閉狀態的管理畫面',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check sucker manager.',
    exampleTranslation: '檢查吸嘴管理。',
    exampleSentenceZh: '檢查吸嘴管理。',
    memoryTrick: 'Sucker(真空吸嘴) + Manager(管理員)＝吸不起基板時必看的「吸嘴管理」！'
  },
  {
    id: 'aoi-s3-05',
    word: 'Golden Sample',
    kkPhonetic: '[ˈgoldən ˈsæmp!]',
    ipa: '/ˈɡoʊl.dən ˈsæm.pəl/',
    syllables: 'Gol·den · Sam·ple',
    zhuyinPhonetic: 'ㄍㄡ-ㄉㄥ ㄙㄢˋ-ㄆㄛˊ',
    taiwanPhonetic: '【 勾登 · 散婆 】',
    singleSounds: [
      { sound: 'Golden', kk: '[ˈgoldən]', zhuyin: 'ㄍㄡ-ㄉㄥ', homophone: '勾登 (黃金標準)' },
      { sound: 'Sample', kk: '[ˈsæmp!]', zhuyin: 'ㄙㄢˋ-ㄆㄛˊ', homophone: '散婆 (樣本)' }
    ],
    partOfSpeech: 'n.',
    translation: '黃金樣本',
    cleanroomContext: '已知缺陷位置與標準特徵的基準樣品片，用於每日開機點檢驗證機台準確度',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Test the golden sample.',
    exampleTranslation: '測試黃金樣本。',
    exampleSentenceZh: '測試黃金樣本。',
    memoryTrick: 'Golden(黃金級標準) + Sample(樣品)＝開機點檢必測的「黃金樣本」！'
  },
  {
    id: 'aoi-s3-06',
    word: 'AOI Analysis',
    kkPhonetic: '[ˈe ˈo ˈaɪ əˈnæləsɪs]',
    ipa: '/ˌeɪ.oʊˈaɪ əˈnæl.ə.sɪs/',
    syllables: 'A·O·I · A·nal·y·sis',
    zhuyinPhonetic: 'ㄟ-ㄡ-ㄞ ㄜ-ㄋㄞˋ-ㄌㄜ-ㄙ-ㄙ',
    taiwanPhonetic: '【 欸歐愛 · 額奈勒西斯 】',
    singleSounds: [
      { sound: 'AOI', kk: '[ˈe ˈo ˈaɪ]', zhuyin: 'ㄟ-ㄡ-ㄞ', homophone: '欸歐愛 (自動光學檢測)' },
      { sound: 'Analysis', kk: '[əˈnæləsɪs]', zhuyin: 'ㄜ-ㄋㄞˋ-ㄌㄜ-ㄙ-ㄙ', homophone: '額奈勒西斯 (分析)' }
    ],
    partOfSpeech: 'n.',
    translation: '自動光學檢測分析',
    cleanroomContext: '於系統資料夾檢視光學影像檢測結果與瑕疵判定演算法的分析數據',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Open AOI analysis.',
    exampleTranslation: '開啟光學檢測分析。',
    exampleSentenceZh: '開啟光學檢測分析。',
    memoryTrick: 'AOI(光學檢測) + Analysis(分析)＝追查假點與誤判必看的分析紀錄！'
  },
  {
    id: 'aoi-s3-07',
    word: 'AOI Log',
    kkPhonetic: '[ˈe ˈo ˈaɪ lɔg]',
    ipa: '/ˌeɪ.oʊˈaɪ lɔːɡ/',
    syllables: 'A·O·I · Log',
    zhuyinPhonetic: 'ㄟ-ㄡ-ㄞ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 欸歐愛 · 洛格 】',
    singleSounds: [
      { sound: 'AOI', kk: '[ˈe ˈo ˈaɪ]', zhuyin: 'ㄟ-ㄡ-ㄞ', homophone: '欸歐愛 (光學檢測)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '檢測紀錄／檢測匯出 (AOI Export)',
    cleanroomContext: '記錄每次光學檢測歷史數據，並可搭配匯出功能輸出檢測報告供品質追查',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Export the AOI log.',
    exampleTranslation: '匯出光學檢測紀錄。',
    exampleSentenceZh: '匯出光學檢測紀錄。',
    memoryTrick: 'AOI Log(檢測日誌) + Export(匯出)＝打包檢測數據交給製程分析！'
  },
  {
    id: 'aoi-s3-08',
    word: 'Position Log',
    kkPhonetic: '[pəˈzɪʃən lɔg]',
    ipa: '/pəˈzɪʃ.ən lɔːɡ/',
    syllables: 'Po·si·tion · Log',
    zhuyinPhonetic: 'ㄆㄜ-ㄗ-ㄒㄩㄢ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 珀姿宣 · 洛格 】',
    singleSounds: [
      { sound: 'Position', kk: '[pəˈzɪʃən]', zhuyin: 'ㄆㄜ-ㄗ-ㄒㄩㄢ', homophone: '珀姿宣 (座標位置)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '位置紀錄 (XYZ 軸座標)',
    cleanroomContext: '追蹤伺服馬達 X、Y、Z 各軸移動座標與定位偏差的系統日誌',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check the position log.',
    exampleTranslation: '檢查軸向位置紀錄。',
    exampleSentenceZh: '檢查軸向位置紀錄。',
    memoryTrick: 'Position(位置座標) + Log(紀錄)＝排查取放偏移必看的 XYZ 座標紀錄！'
  },
  {
    id: 'aoi-s3-09',
    word: 'Jump Die Log',
    kkPhonetic: '[dʒʌmp daɪ lɔg]',
    ipa: '/dʒʌmp daɪ lɔːɡ/',
    syllables: 'Jump · Die · Log',
    zhuyinPhonetic: 'ㄐㄧㄤˋ-ㄆㄨˇ ㄉㄞ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 醬普 · 戴 · 洛格 】',
    singleSounds: [
      { sound: 'Jump', kk: '[dʒʌmp]', zhuyin: 'ㄐㄧㄤˋ-ㄆㄨˇ', homophone: '醬普 (跳過)' },
      { sound: 'Die', kk: '[daɪ]', zhuyin: 'ㄉㄞ', homophone: '戴 (晶粒)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '跳晶粒紀錄',
    cleanroomContext: '記錄基板上設定跳過不檢測或異常跳晶粒的座標位置歷史紀錄',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Review jump die log.',
    exampleTranslation: '檢視跳晶粒紀錄。',
    exampleSentenceZh: '檢視跳晶粒紀錄。',
    memoryTrick: 'Jump Die(跳過晶粒) + Log(紀錄)＝核對哪些顆粒被略過沒檢！'
  },
  {
    id: 'aoi-s3-10',
    word: 'Button Log',
    kkPhonetic: '[ˈbʌtn lɔg]',
    ipa: '/ˈbʌt.ən lɔːɡ/',
    syllables: 'But·ton · Log',
    zhuyinPhonetic: 'ㄅㄚˋ-ㄊㄣ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 巴騰 · 洛格 】',
    singleSounds: [
      { sound: 'Button', kk: '[ˈbʌtn]', zhuyin: 'ㄅㄚˋ-ㄊㄣ', homophone: '巴騰 (按鈕)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '按鈕操作紀錄',
    cleanroomContext: '記錄操作員與工程師點擊機台介面按鈕的完整時間與動作歷程',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check the button log.',
    exampleTranslation: '檢查按鈕操作紀錄。',
    exampleSentenceZh: '檢查按鈕操作紀錄。',
    memoryTrick: 'Button(按鈕) + Log(紀錄)＝還原異常前按了哪個鍵的最佳線索！'
  },
  {
    id: 'aoi-s3-11',
    word: 'Login Log',
    kkPhonetic: '[ˈlɔgɪn lɔg]',
    ipa: '/ˈlɔːɡ.ɪn lɔːɡ/',
    syllables: 'Log·in · Log',
    zhuyinPhonetic: 'ㄌㄨㄛˋ-ㄍㄜ-ㄧㄣ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 洛格因 · 洛格 】',
    singleSounds: [
      { sound: 'Login', kk: '[ˈlɔgɪn]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜ-ㄧㄣ', homophone: '洛格因 (帳號登入)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '登入紀錄',
    cleanroomContext: '記錄不同權限帳號（如工程師、操作員、管理員）登入與登出機台的時間',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Open the login log.',
    exampleTranslation: '開啟帳號登入紀錄。',
    exampleSentenceZh: '開啟帳號登入紀錄。',
    memoryTrick: 'Login(登入) + Log(紀錄)＝查核誰在何時登入修改機台！'
  },
  {
    id: 'aoi-s3-12',
    word: 'Teach Log',
    kkPhonetic: '[titʃ lɔg]',
    ipa: '/tiːtʃ lɔːɡ/',
    syllables: 'Teach · Log',
    zhuyinPhonetic: 'ㄊㄧˋ-ㄑㄩˇ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 替取 · 洛格 】',
    singleSounds: [
      { sound: 'Teach', kk: '[titʃ]', zhuyin: 'ㄊㄧˋ-ㄑㄩˇ', homophone: '替取 (參數教導)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '教導紀錄',
    cleanroomContext: '記錄參數教導（Teach）與手臂／鏡頭點位數值修改的歷史軌跡',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Verify the teach log.',
    exampleTranslation: '確認參數教導紀錄。',
    exampleSentenceZh: '確認參數教導紀錄。',
    memoryTrick: 'Teach(點位教導) + Log(紀錄)＝追蹤調機後點位改動歷史！'
  },
  {
    id: 'aoi-s3-13',
    word: 'Process Log',
    kkPhonetic: '[ˈprɑsɛs lɔg]',
    ipa: '/ˈprɑː.sɛs lɔːɡ/',
    syllables: 'Pro·cess · Log',
    zhuyinPhonetic: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 普羅賽斯 · 洛格 】',
    singleSounds: [
      { sound: 'Process', kk: '[ˈprɑsɛs]', zhuyin: 'ㄆㄨ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ', homophone: '普羅賽斯 (製程)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '製程紀錄',
    cleanroomContext: '記錄整批產品（Lot）從進料、檢測到出料的生產流程執行狀態',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Read the process log.',
    exampleTranslation: '查閱製程執行紀錄。',
    exampleSentenceZh: '查閱製程執行紀錄。',
    memoryTrick: 'Process(製程流程) + Log(紀錄)＝追蹤整批貨跑到哪一站！'
  },
  {
    id: 'aoi-s3-14',
    word: 'Machine Log',
    kkPhonetic: '[məˈʃin lɔg]',
    ipa: '/məˈʃiːn lɔːɡ/',
    syllables: 'Ma·chine · Log',
    zhuyinPhonetic: 'ㄇㄜ-ㄒㄧㄣ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 莫辛 · 洛格 】',
    singleSounds: [
      { sound: 'Machine', kk: '[məˈʃin]', zhuyin: 'ㄇㄜ-ㄒㄧㄣ', homophone: '莫辛 (機台)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '機台運作紀錄',
    cleanroomContext: '記錄機台整體開關機、自動／手動切換與各模組運作狀態歷程',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Save the machine log.',
    exampleTranslation: '儲存機台運作紀錄。',
    exampleSentenceZh: '儲存機台運作紀錄。',
    memoryTrick: 'Machine(整機設備) + Log(紀錄)＝掌握機台開關與狀態切換總表！'
  },
  {
    id: 'aoi-s3-15',
    word: 'System Log',
    kkPhonetic: '[ˈsɪstəm lɔg]',
    ipa: '/ˈsɪs.təm lɔːɡ/',
    syllables: 'Sys·tem · Log',
    zhuyinPhonetic: 'ㄙ-ㄙ-ㄊㄜ-ㄇㄨ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 西斯騰 · 洛格 】',
    singleSounds: [
      { sound: 'System', kk: '[ˈsɪstəm]', zhuyin: 'ㄙ-ㄙ-ㄊㄜ-ㄇㄨ', homophone: '西斯騰 (系統)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '系統紀錄',
    cleanroomContext: '記錄軟體底層運行、服務初始化與程式內部狀態的詳細系統日誌',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check the system log.',
    exampleTranslation: '檢查系統底層紀錄。',
    exampleSentenceZh: '檢查系統底層紀錄。',
    memoryTrick: 'System(軟體系統) + Log(紀錄)＝軟體閃退或卡頓時必查！'
  },
  {
    id: 'aoi-s3-16',
    word: 'Timer Log',
    kkPhonetic: '[ˈtaɪmɚ lɔg]',
    ipa: '/ˈtaɪ.mər lɔːɡ/',
    syllables: 'Ti·mer · Log',
    zhuyinPhonetic: 'ㄊㄞˋ-ㄇㄜˋ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 太默 · 洛格 】',
    singleSounds: [
      { sound: 'Timer', kk: '[ˈtaɪmɚ]', zhuyin: 'ㄊㄞˋ-ㄇㄜˋ', homophone: '太默 (計時器)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: '計時器紀錄 (Cycle Time)',
    cleanroomContext: '記錄各站別動作週期（Cycle Time）與拍照／移載耗時，用於排查產能變慢瓶頸',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check the timer log.',
    exampleTranslation: '檢查計時器週期紀錄。',
    exampleSentenceZh: '檢查計時器週期紀錄。',
    memoryTrick: 'Timer(碼表計時器) + Log(紀錄)＝抓出哪一站變慢的產能體檢表！'
  },
  {
    id: 'aoi-s3-17',
    word: 'SECS Log',
    kkPhonetic: '[sɛks lɔg]',
    ipa: '/sɛks lɔːɡ/',
    syllables: 'SECS · Log',
    zhuyinPhonetic: 'ㄙㄞˋ-ㄎㄜ-ㄙ ㄌㄨㄛˋ-ㄍㄜˊ',
    taiwanPhonetic: '【 賽克斯 · 洛格 】',
    singleSounds: [
      { sound: 'SECS', kk: '[sɛks]', zhuyin: 'ㄙㄞˋ-ㄎㄜ-ㄙ', homophone: '賽克斯 (自動化通訊協定)' },
      { sound: 'Log', kk: '[lɔg]', zhuyin: 'ㄌㄨㄛˋ-ㄍㄜˊ', homophone: '洛格 (紀錄)' }
    ],
    partOfSpeech: 'n.',
    translation: 'SECS 通訊紀錄',
    cleanroomContext: '追蹤機台與工廠自動化系統（CIM/MES）之間來往的 SECS/GEM 通訊封包',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Trace the SECS log.',
    exampleTranslation: '追蹤 SECS 通訊紀錄。',
    exampleSentenceZh: '追蹤 SECS 通訊紀錄。',
    memoryTrick: 'SECS(工廠通訊協定) + Log(紀錄)＝帳料不上傳或斷線時必查封包！'
  },
  {
    id: 'aoi-s3-18',
    word: 'Loader Inspection PC',
    kkPhonetic: '[ˈlodɚ ɪnˈspɛkʃən ˈpi ˈsi]',
    ipa: '/ˈloʊ.dər ɪnˈspɛk.ʃən ˌpiːˈsiː/',
    syllables: 'Load·er · In·spec·tion · P·C',
    zhuyinPhonetic: 'ㄌㄡ-ㄉㄜˋ ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ ㄆㄧ-ㄒㄧ',
    taiwanPhonetic: '【 洛德 · 因斯佩克宣 · 批西 】',
    singleSounds: [
      { sound: 'Loader', kk: '[ˈlodɚ]', zhuyin: 'ㄌㄡ-ㄉㄜˋ', homophone: '洛德 (上料端)' },
      { sound: 'Inspection PC', kk: '[ɪnˈspɛkʃən ˈpi ˈsi]', zhuyin: 'ㄧㄣ-ㄙ-ㄆㄟˋ-ㄎㄜ-ㄒㄩㄢ ㄆㄧ-ㄒㄧ', homophone: '光學運算主機' }
    ],
    partOfSpeech: 'n.',
    translation: '上料機控制端／AI 運算主機',
    cleanroomContext: '負責上料傳送控制與影像辨識運算的主控電腦紀錄資料夾',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check the loader PC.',
    exampleTranslation: '檢查上料端主機。',
    exampleSentenceZh: '檢查上料端主機。',
    memoryTrick: 'Loader(上料) + Inspection PC(影像運算主機)＝前端入料與影像判讀大腦！'
  },
  {
    id: 'aoi-s3-19',
    word: 'Unloader Host PC',
    kkPhonetic: '[ʌnˈlodɚ host ˈpi ˈsi]',
    ipa: '/ʌnˈloʊ.dər hoʊst ˌpiːˈsiː/',
    syllables: 'Un·load·er · Host · P·C',
    zhuyinPhonetic: 'ㄢ-ㄌㄡ-ㄉㄜˋ ㄏㄡ-ㄙ-ㄊㄜ ㄆㄧ-ㄒㄧ',
    taiwanPhonetic: '【 安洛德 · 侯斯特 · 批西 】',
    singleSounds: [
      { sound: 'Unloader', kk: '[ʌnˈlodɚ]', zhuyin: 'ㄢ-ㄌㄡ-ㄉㄜˋ', homophone: '安洛德 (下料端)' },
      { sound: 'Host PC', kk: '[host ˈpi ˈsi]', zhuyin: 'ㄏㄡ-ㄙ-ㄊㄜ ㄆㄧ-ㄒㄧ', homophone: '通訊主機' }
    ],
    partOfSpeech: 'n.',
    translation: '下料機控制端／SECS 通訊主機',
    cleanroomContext: '負責下料分選收料與工廠 SECS 自動化連線通訊的控制主機紀錄',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Check the unloader PC.',
    exampleTranslation: '檢查下料通訊主機。',
    exampleSentenceZh: '檢查下料通訊主機。',
    memoryTrick: 'Unloader(下料) + Host PC(通訊主機)＝收尾下料兼對外連線的總管！'
  },

  // ================= 單元 4：機台主介面選單與運作控制 =================
  {
    id: 'aoi-s4-01',
    word: 'Operation',
    kkPhonetic: '[ˌɑpəˈreʃən]',
    ipa: '/ˌɑː.pəˈreɪ.ʃən/',
    syllables: 'Op·er·a·tion',
    zhuyinPhonetic: 'ㄚ-ㄆㄜ-ㄖㄨㄟˋ-ㄒㄩㄢ',
    taiwanPhonetic: '【 阿珀瑞宣 】',
    singleSounds: [
      { sound: 'Op·er', kk: '[ˌɑpə]', zhuyin: 'ㄚ-ㄆㄜ', homophone: '阿珀 (運作)' },
      { sound: 'a·tion', kk: '[ˈreʃən]', zhuyin: 'ㄖㄨㄟˋ-ㄒㄩㄢ', homophone: '瑞宣 (操作)' }
    ],
    partOfSpeech: 'n.',
    translation: '操作主畫面',
    cleanroomContext: '機台軟體主選單分頁：日常生產監控、狀態檢視與自動跑貨的主畫面',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Open operation page.',
    exampleTranslation: '開啟操作主畫面。',
    exampleSentenceZh: '開啟操作主畫面。',
    memoryTrick: 'Operation(運作操作)＝日常跑貨盯盤最常停留的主頁！'
  },
  {
    id: 'aoi-s4-02',
    word: 'Manual Mode',
    kkPhonetic: '[ˈmænjuəl mod]',
    ipa: '/ˈmæn.ju.əl moʊd/',
    syllables: 'Man·u·al · Mode',
    zhuyinPhonetic: 'ㄇㄞˋ-ㄋㄧㄡ-ㄡ ㄇㄡ-ㄉㄜˊ',
    taiwanPhonetic: '【 麥紐歐 · 莫德 】',
    singleSounds: [
      { sound: 'Manual', kk: '[ˈmænjuəl]', zhuyin: 'ㄇㄞˋ-ㄋㄧㄡ-ㄡ', homophone: '麥紐歐 (手動)' },
      { sound: 'Mode', kk: '[mod]', zhuyin: 'ㄇㄡ-ㄉㄜˊ', homophone: '莫德 (模式)' }
    ],
    partOfSpeech: 'n.',
    translation: '手動模式',
    cleanroomContext: '調機或排除卡料時，用來單動控制各軸馬達、氣缸與吸嘴的手動操作介面',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Switch to manual mode.',
    exampleTranslation: '切換至手動模式。',
    exampleSentenceZh: '切換至手動模式。',
    memoryTrick: 'Manual(手動) + Mode(模式)＝調機單動馬達與吸嘴必切！'
  },
  {
    id: 'aoi-s4-03',
    word: 'Hardware Setup',
    kkPhonetic: '[ˈhɑrdˌwɛr ˈsɛtˌʌp]',
    ipa: '/ˈhɑːrd.wɛr ˈsɛt.ʌp/',
    syllables: 'Hard·ware · Set·up',
    zhuyinPhonetic: 'ㄏㄚˇ-ㄉㄜ-ㄨㄟˋ-ㄦ ㄙㄞˋ-ㄊㄜ-ㄚˋ-ㄆㄨ',
    taiwanPhonetic: '【 哈德威爾 · 賽特阿普 】',
    singleSounds: [
      { sound: 'Hardware', kk: '[ˈhɑrdˌwɛr]', zhuyin: 'ㄏㄚˇ-ㄉㄜ-ㄨㄟˋ-ㄦ', homophone: '哈德威爾 (硬體)' },
      { sound: 'Setup', kk: '[ˈsɛtˌʌp]', zhuyin: 'ㄙㄞˋ-ㄊㄜ-ㄚˋ-ㄆㄨ', homophone: '賽特阿普 (設定)' }
    ],
    partOfSpeech: 'n.',
    translation: '硬體設定',
    cleanroomContext: '設定光學相機曝光、光源亮度通道、馬達軸向限位等硬體基礎參數的分頁',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Check hardware setup.',
    exampleTranslation: '檢查硬體設定參數。',
    exampleSentenceZh: '檢查硬體設定參數。',
    memoryTrick: 'Hardware(看得到摸得到的硬體) + Setup(設定)＝相機光源與馬達設定頁！'
  },
  {
    id: 'aoi-s4-04',
    word: 'Software Setup',
    kkPhonetic: '[ˈsɔftˌwɛr ˈsɛtˌʌp]',
    ipa: '/ˈsɔːft.wɛr ˈsɛt.ʌp/',
    syllables: 'Soft·ware · Set·up',
    zhuyinPhonetic: 'ㄙㄛ-ㄈㄨ-ㄊㄜ-ㄨㄟˋ-ㄦ ㄙㄞˋ-ㄊㄜ-ㄚˋ-ㄆㄨ',
    taiwanPhonetic: '【 索夫特威爾 · 賽特阿普 】',
    singleSounds: [
      { sound: 'Software', kk: '[ˈsɔftˌwɛr]', zhuyin: 'ㄙㄛ-ㄈㄨ-ㄊㄜ-ㄨㄟˋ-ㄦ', homophone: '索夫特威爾 (軟體)' },
      { sound: 'Setup', kk: '[ˈsɛtˌʌp]', zhuyin: 'ㄙㄞˋ-ㄊㄜ-ㄚˋ-ㄆㄨ', homophone: '賽特阿普 (設定)' }
    ],
    partOfSpeech: 'n.',
    translation: '軟體設定',
    cleanroomContext: '設定系統資料路徑、影像存檔規則、警報通知與軟體功能開關的分頁',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Open software setup.',
    exampleTranslation: '開啟軟體設定頁面。',
    exampleSentenceZh: '開啟軟體設定頁面。',
    memoryTrick: 'Software(軟體系統) + Setup(設定)＝改存檔路徑與系統選項的地方！'
  },
  {
    id: 'aoi-s4-05',
    word: 'Alarm Report',
    kkPhonetic: '[əˈlɑrm rɪˈport]',
    ipa: '/əˈlɑːrm rɪˈpɔːrt/',
    syllables: 'A·larm · Re·port',
    zhuyinPhonetic: 'ㄜ-ㄌㄚˇ-ㄇㄨ ㄖㄨㄟ-ㄆㄛˋ-ㄊㄜ',
    taiwanPhonetic: '【 額拉姆 · 瑞波特 】',
    singleSounds: [
      { sound: 'Alarm', kk: '[əˈlɑrm]', zhuyin: 'ㄜ-ㄌㄚˇ-ㄇㄨ', homophone: '額拉姆 (警報)' },
      { sound: 'Report', kk: '[rɪˈport]', zhuyin: 'ㄖㄨㄟ-ㄆㄛˋ-ㄊㄜ', homophone: '瑞波特 (報告)' }
    ],
    partOfSpeech: 'n.',
    translation: '警報報告',
    cleanroomContext: '統計機台歷史異常發生頻率、Top 異常代碼與停機時間的報表介面',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Check the alarm report.',
    exampleTranslation: '檢視異常警報報告。',
    exampleSentenceZh: '檢視異常警報報告。',
    memoryTrick: 'Alarm(警報) + Report(統計報告)＝交接與週報抓高頻異常必看！'
  },
  {
    id: 'aoi-s4-06',
    word: 'Data Viewer',
    kkPhonetic: '[ˈdetə ˈvjuɚ]',
    ipa: '/ˈdeɪ.tə ˈvjuː.ər/',
    syllables: 'Da·ta · View·er',
    zhuyinPhonetic: 'ㄉㄟˋ-ㄊㄚ ㄈㄧㄨˋ-ㄦ',
    taiwanPhonetic: '【 戴塔 · 菲優爾 】',
    singleSounds: [
      { sound: 'Data', kk: '[ˈdetə]', zhuyin: 'ㄉㄟˋ-ㄊㄚ', homophone: '戴塔 (數據)' },
      { sound: 'Viewer', kk: '[ˈvjuɚ]', zhuyin: 'ㄈㄧㄨˋ-ㄦ', homophone: '菲優爾 (檢視器)' }
    ],
    partOfSpeech: 'n.',
    translation: '資料檢視器／操作手冊',
    cleanroomContext: '內建電子操作說明書（Manual）與歷史光學檢測數據影像的專用檢視工具',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Open the data viewer.',
    exampleTranslation: '開啟資料檢視器。',
    exampleSentenceZh: '開啟資料檢視器。',
    memoryTrick: 'Data(檢測數據) + Viewer(觀看器)＝調閱歷史檢測圖檔的工具！'
  },
  {
    id: 'aoi-s4-07',
    word: 'Initial',
    kkPhonetic: '[ɪˈnɪʃəl]',
    ipa: '/ɪˈnɪʃ.əl/',
    syllables: 'I·ni·tial',
    zhuyinPhonetic: 'ㄧ-ㄋㄧ-ㄒㄧㄡ',
    taiwanPhonetic: '【 伊尼修 】',
    singleSounds: [
      { sound: 'I·ni', kk: '[ɪˈnɪ]', zhuyin: 'ㄧ-ㄋㄧ', homophone: '伊尼 (起始)' },
      { sound: 'tial', kk: '[ʃəl]', zhuyin: 'ㄒㄧㄡ', homophone: '修 (復歸)' }
    ],
    partOfSpeech: 'v./n.',
    translation: '初始化（原點復歸）',
    cleanroomContext: '開機、急停解除或異常排除後，讓所有馬達軸向與機構回到原點基準位（Home）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Run machine initial.',
    exampleTranslation: '執行機台初始化復歸。',
    exampleSentenceZh: '執行機台初始化復歸。',
    memoryTrick: 'Initial(起始初始化)＝解完警報第一件事：按 Initial 全部回原點！'
  },
  {
    id: 'aoi-s4-08',
    word: 'Stop Load',
    kkPhonetic: '[stɑp lod]',
    ipa: '/stɑːp loʊd/',
    syllables: 'Stop · Load',
    zhuyinPhonetic: 'ㄙ-ㄊㄚˋ-ㄆㄨ ㄌㄡ-ㄉㄜˊ',
    taiwanPhonetic: '【 斯塔普 · 洛德 】',
    singleSounds: [
      { sound: 'Stop', kk: '[stɑp]', zhuyin: 'ㄙ-ㄊㄚˋ-ㄆㄨ', homophone: '斯塔普 (停止)' },
      { sound: 'Load', kk: '[lod]', zhuyin: 'ㄌㄡ-ㄉㄜˊ', homophone: '洛德 (進料)' }
    ],
    partOfSpeech: 'v./n.',
    translation: '停止進料（清線用）',
    cleanroomContext: '與 Run（運轉）、Stop（停止）並列：停止新料件入料，讓機內現有基板跑完清線',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Press stop load now.',
    exampleTranslation: '現在按下停止進料清線。',
    exampleSentenceZh: '現在按下停止進料清線。',
    memoryTrick: 'Stop(停) + Load(上料)＝準備保養或換批前，先按 Stop Load 把機內清乾淨！'
  },
  {
    id: 'aoi-s4-09',
    word: 'Lot End',
    kkPhonetic: '[lɑt ɛnd]',
    ipa: '/lɑːt ɛnd/',
    syllables: 'Lot · End',
    zhuyinPhonetic: 'ㄌㄚˋ-ㄊㄜ ㄣ-ㄉㄜˊ',
    taiwanPhonetic: '【 拉特 · 恩德 】',
    singleSounds: [
      { sound: 'Lot', kk: '[lɑt]', zhuyin: 'ㄌㄚˋ-ㄊㄜ', homophone: '拉特 (批號)' },
      { sound: 'End', kk: '[ɛnd]', zhuyin: 'ㄣ-ㄉㄜˊ', homophone: '恩德 (結算結束)' }
    ],
    partOfSpeech: 'n./v.',
    translation: '結批／主製程 (Main Process)',
    cleanroomContext: '結束當前批號生產並結算帳料上傳（與 Main Process 主製程按鈕搭配操作）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Confirm the lot end.',
    exampleTranslation: '確認批號結批完成。',
    exampleSentenceZh: '確認批號結批完成。',
    memoryTrick: 'Lot(整批貨) + End(結束)＝整批跑完按 Lot End 結算交班！'
  },
  {
    id: 'aoi-s4-10',
    word: 'Die Jump Recipe',
    kkPhonetic: '[daɪ dʒʌmp ˈrɛsəpi]',
    ipa: '/daɪ dʒʌmp ˈrɛs.ə.pi/',
    syllables: 'Die · Jump · Rec·i·pe',
    zhuyinPhonetic: 'ㄉㄞ ㄐㄧㄤˋ-ㄆㄨˇ ㄖㄨㄟˋ-ㄙㄜ-ㄆㄧ',
    taiwanPhonetic: '【 戴 · 醬普 · 瑞瑟批 】',
    singleSounds: [
      { sound: 'Die Jump', kk: '[daɪ dʒʌmp]', zhuyin: 'ㄉㄞ ㄐㄧㄤˋ-ㄆㄨˇ', homophone: '戴醬普 (跳晶粒)' },
      { sound: 'Recipe', kk: '[ˈrɛsəpi]', zhuyin: 'ㄖㄨㄟˋ-ㄙㄜ-ㄆㄧ', homophone: '瑞瑟批 (配方檔)' }
    ],
    partOfSpeech: 'n.',
    translation: '跳晶粒配方',
    cleanroomContext: '設定特定基板上不需執行檢測的晶粒座標點位配方檔案',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Load die jump recipe.',
    exampleTranslation: '載入跳晶粒配方檔。',
    exampleSentenceZh: '載入跳晶粒配方檔。',
    memoryTrick: 'Die Jump(跳過晶粒) + Recipe(食譜配方)＝告訴機台哪幾顆免檢的專用配方！'
  },
  {
    id: 'aoi-s3-20',
    word: 'AOI Export',
    kkPhonetic: '[e o aɪ ˈɛksport]',
    ipa: '/eɪ oʊ aɪ ˈɛk.spɔːrt/',
    syllables: 'A·O·I · Ex·port',
    zhuyinPhonetic: 'ㄟ ㄡ ㄞ ㄞˋ-ㄎㄜ-ㄙ-ㄅㄛˋ-ㄊㄜ',
    taiwanPhonetic: '【 A O I · 艾克斯波特 】',
    singleSounds: [
      { sound: 'AOI', kk: '[e o aɪ]', zhuyin: 'ㄟ ㄡ ㄞ', homophone: 'A-O-I (自動光學檢測)' },
      { sound: 'Export', kk: '[ˈɛksport]', zhuyin: 'ㄞˋ-ㄎㄜ-ㄙ-ㄅㄛˋ-ㄊㄜ', homophone: '艾克斯波特 (匯出報告)' }
    ],
    partOfSpeech: 'n.',
    translation: '檢測匯出報告',
    cleanroomContext: '將每次光學檢測的歷史良率數據與瑕疵明細匯出成報告檔案供工程分析',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 3',
    exampleSentence: 'Export the AOI report.',
    exampleTranslation: '匯出光學檢測報告。',
    exampleSentenceZh: '匯出光學檢測報告。',
    memoryTrick: 'AOI(光學檢測) + Export(出口匯出)＝把檢測歷史報表匯出存檔！'
  },
  {
    id: 'aoi-s4-11',
    word: 'SECS',
    kkPhonetic: '[sɛks]',
    ipa: '/sɛks/',
    syllables: 'SECS',
    zhuyinPhonetic: 'ㄙㄞˋ-ㄎㄜ-ㄙ',
    taiwanPhonetic: '【 賽克斯 】',
    singleSounds: [
      { sound: 'SECS', kk: '[sɛks]', zhuyin: 'ㄙㄞˋ-ㄎㄜ-ㄙ', homophone: '賽克斯 (自動化通訊標準)' }
    ],
    partOfSpeech: 'n.',
    translation: '自動化通訊（SECS/GEM）',
    cleanroomContext: '主選單分頁中用來檢視與設定機台與工廠主機之間 SECS/GEM 自動化連線狀態的介面',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Check the SECS status.',
    exampleTranslation: '檢查自動化通訊狀態。',
    exampleSentenceZh: '檢查自動化通訊狀態。',
    memoryTrick: 'SECS＝半導體設備標準通訊介面，修完機台一定要切回連線！'
  },
  {
    id: 'aoi-s4-12',
    word: 'Main Process',
    kkPhonetic: '[men ˈprɑsɛs]',
    ipa: '/meɪn ˈprɑː.sɛs/',
    syllables: 'Main · Pro·cess',
    zhuyinPhonetic: 'ㄇㄟㄣ ㄆㄨˇ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ',
    taiwanPhonetic: '【 梅恩 · 普羅賽斯 】',
    singleSounds: [
      { sound: 'Main', kk: '[men]', zhuyin: 'ㄇㄟㄣ', homophone: '梅恩 (主要)' },
      { sound: 'Process', kk: '[ˈprɑsɛs]', zhuyin: 'ㄆㄨˇ-ㄌㄨㄛˊ-ㄙㄞˋ-ㄙ', homophone: '普羅賽斯 (製程流程)' }
    ],
    partOfSpeech: 'n.',
    translation: '主製程',
    cleanroomContext: '運作控制鈕中負責啟動與執行主要光學檢測生產流程的核心按鈕，常與 Lot End 並列',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 4',
    exampleSentence: 'Run the main process.',
    exampleTranslation: '執行主要檢測製程。',
    exampleSentenceZh: '執行主要檢測製程。',
    memoryTrick: 'Main(主要) + Process(製程)＝正式開始跑貨的主流程！'
  },
  {
    id: 'aoi-s2-15',
    word: 'Super User',
    kkPhonetic: '[ˈsupɚ ˈjuzɚ]',
    ipa: '/ˈsuː.pər ˈjuː.zər/',
    syllables: 'Su·per · Us·er',
    zhuyinPhonetic: 'ㄙㄨ-ㄆㄛˋ ㄧㄡ-ㄙㄜˋ',
    taiwanPhonetic: '【 蘇珀 · 優瑟 】',
    singleSounds: [
      { sound: 'Super', kk: '[ˈsupɚ]', zhuyin: 'ㄙㄨ-ㄆㄛˋ', homophone: '蘇珀 (超級最高)' },
      { sound: 'User', kk: '[ˈjuzɚ]', zhuyin: 'ㄧㄡ-ㄙㄜˋ', homophone: '優瑟 (使用者帳號)' }
    ],
    partOfSpeech: 'n.',
    translation: '最高權限帳號',
    cleanroomContext: '設備工程師專用的最高管理權限帳號，用於進階硬體調機、參數變更與機台簽核驗收',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Verify super user login.',
    exampleTranslation: '確認最高權限帳號登入。',
    exampleSentenceZh: '確認最高權限帳號登入。',
    memoryTrick: 'Super(超級) + User(使用者)＝工程師專用最高權限帳號！'
  },
  {
    id: 'aoi-s2-16',
    word: 'Section and Cycle',
    kkPhonetic: '[ˈsɛkʃən ænd ˈsaɪkəl]',
    ipa: '/ˈsɛk.ʃən ænd ˈsaɪ.kəl/',
    syllables: 'Sec·tion · Cy·cle',
    zhuyinPhonetic: 'ㄙㄞˋ-ㄎㄜ-ㄒㄩㄢ ㄙㄞˋ-ㄎㄡˇ',
    taiwanPhonetic: '【 賽克宣 · 賽扣 】',
    singleSounds: [
      { sound: 'Section', kk: '[ˈsɛkʃən]', zhuyin: 'ㄙㄞˋ-ㄎㄜ-ㄒㄩㄢ', homophone: '賽克宣 (站別區域)' },
      { sound: 'Cycle', kk: '[ˈsaɪkəl]', zhuyin: 'ㄙㄞˋ-ㄎㄡˇ', homophone: '賽扣 (循環週期)' }
    ],
    partOfSpeech: 'n.',
    translation: '站別區域與循環週期',
    cleanroomContext: '機台狀態列中的核心識別資訊（含位置編號 Location ID、站別 Section、值班電話、軟體版本 Version 與循環週期 Cycle）',
    category: 'imported',
    isImported: true,
    sourceFileName: '公開光學檢測單元 2',
    exampleSentence: 'Check the cycle time.',
    exampleTranslation: '確認循環週期時間。',
    exampleSentenceZh: '確認循環週期時間。',
    memoryTrick: 'Section(站別區域) + Cycle(循環週期)＝機台資訊列必看的兩大指標！'
  }
];

export const AOI_HANDWRITTEN_VOCAB: VocabItem[] = RAW_AOI_HANDWRITTEN_VOCAB.map((item) => ({
  ...item,
  kkPhonetic: item.kkPhonetic || getWordKKPhonetic(item.word, item.ipa),
  zhuyinPhonetic: item.zhuyinPhonetic || convertPhoneticToZhuyin(item.taiwanPhonetic)
}));

/**
 * 將 20 個光學檢測核心單字與機台狀態拆分為「3～4 個單字」的超短句型教材，
 * 讓學員一次只學一個短動作＋一個核心單字，零負擔輕鬆秒背！
 */
export const AOI_HANDWRITTEN_LESSONS: Lesson[] = [
  {
    id: 'aoi-hw-lesson-1',
    scenario: '公開光學檢測單元 1 · 跳晶感測器',
    english_sentence: 'Check the jump sensor.',
    chinese_translation: '檢查跳晶感測器。',
    components: {
      subject: 'We (我們)',
      action: 'check (檢查)',
      bridge: 'the (這顆)',
      object: 'jump sensor (跳晶感測器).'
    },
    phonetic_taiwan: '【 切-克 ｜ 得 ｜ 醬普 ｜ 森瑟 】',
    memory_trick: '4字極簡句：Check(檢查) + the + jump sensor(跳晶感測器)！',
    additional_context: '極簡 4 字句：Check + the + jump sensor',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-2',
    scenario: '公開光學檢測單元 1 · JIG 定位治具板',
    english_sentence: 'Place the JIG board.',
    chinese_translation: '放置 JIG 定位治具板。',
    components: {
      subject: 'We (我們)',
      action: 'place (放置)',
      bridge: 'the (這塊)',
      object: 'JIG board (JIG定位治具板).'
    },
    phonetic_taiwan: '【 普雷斯 ｜ 得 ｜ 吉格 ｜ 博德 】',
    memory_trick: '4字極簡句：Place(放置) + the + JIG board(定位治具板)！',
    additional_context: '極簡 4 字句：Place + the + JIG board',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-3',
    scenario: '公開光學檢測單元 1 · 調整光源與啟動檢測',
    english_sentence: 'We tune the light.',
    chinese_translation: '我們調整光源。',
    components: {
      subject: 'We (我們)',
      action: 'tune (調整)',
      bridge: 'the (這組)',
      object: 'light (光源).'
    },
    phonetic_taiwan: '【 微 ｜ 圖恩 ｜ 得 ｜ 賴特 】',
    memory_trick: '4字極簡句：We(我們) + tune(調整) + the light(光源)，對應 Tuning Light！',
    additional_context: '極簡 4 字句：We + tune + the light',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-4',
    scenario: '公開光學檢測單元 1 · 檢測教導設定',
    english_sentence: 'Run inspection teach.',
    chinese_translation: '執行檢測教導。',
    components: {
      subject: 'We (我們)',
      action: 'run (執行)',
      bridge: '',
      object: 'inspection teach (檢測教導)'
    },
    phonetic_taiwan: '【 潤 ｜ 因斯佩克宣 ｜ 替取 】',
    memory_trick: '3字極簡句：Run(執行) + inspection teach(檢測教導)！',
    additional_context: '極簡 3 字句：Run + inspection teach',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-5',
    scenario: '公開光學檢測單元 1 · 定位與模板轉換',
    english_sentence: 'We align the layout.',
    chinese_translation: '我們對準定位模板。',
    components: {
      subject: 'We (我們)',
      action: 'align (定位對準)',
      bridge: 'the (這張)',
      object: 'layout (模板).'
    },
    phonetic_taiwan: '【 威 ｜ 額賴恩 ｜ 惹 ｜ 雷奧特 】',
    memory_trick: '4字極簡句：同時學會 Align(定位) 與 Layout(模板)！',
    additional_context: '極簡 4 字句：We + align + the layout',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-6',
    scenario: '公開光學檢測單元 1 · 二維條碼與搜索無目標',
    english_sentence: 'Scan the 2D code.',
    chinese_translation: '掃描二維條碼。',
    components: {
      subject: 'We (我們)',
      action: 'scan (掃描)',
      bridge: 'the (這個)',
      object: '2D code (二維條碼).'
    },
    phonetic_taiwan: '【 斯干 ｜ 惹 ｜ 兔迪 ｜ 扣得 】',
    memory_trick: '4字極簡句：Scan(掃描) + the + 2D code(二維條碼)！',
    additional_context: '極簡 4 字句：Scan + the + 2D code',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-7',
    scenario: '公開光學檢測單元 1 · 基板與錫球檢測',
    english_sentence: 'Check the C4 bumps.',
    chinese_translation: '檢查覆晶錫球。',
    components: {
      subject: 'We (我們)',
      action: 'check (檢查)',
      bridge: 'the (這些)',
      object: 'C4 bumps (覆晶錫球).'
    },
    phonetic_taiwan: '【 切-克 ｜ 惹 ｜ 西佛 ｜ 棒普斯 】',
    memory_trick: '4字極簡句：Check(檢查) + the + C4 bumps(錫球)！',
    additional_context: '極簡 4 字句：Check + the + C4 bumps',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-8',
    scenario: '公開光學檢測單元 1 · 晶粒與複數晶粒檢測',
    english_sentence: 'Check the couple dies.',
    chinese_translation: '檢查複數晶粒。',
    components: {
      subject: 'We (我們)',
      action: 'check (檢查)',
      bridge: 'the (這組)',
      object: 'couple dies (複數晶粒).'
    },
    phonetic_taiwan: '【 切-克 ｜ 惹 ｜ 卡婆 ｜ 戴茲 】',
    memory_trick: '4字極簡句：Check(檢查) + the + couple dies(複數晶粒)！',
    additional_context: '極簡 4 字句：Check + the + couple dies',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-9',
    scenario: '公開光學檢測單元 1 · 底膠與被動元件檢測',
    english_sentence: 'Check the underfill.',
    chinese_translation: '檢查底膠狀態。',
    components: {
      subject: 'We (我們)',
      action: 'check (檢查)',
      bridge: 'the (這層)',
      object: 'underfill (底膠).'
    },
    phonetic_taiwan: '【 切-克 ｜ 惹 ｜ 安德菲爾 】',
    memory_trick: '3字極簡句：Check(檢查) + the + underfill(底膠)！',
    additional_context: '極簡 3 字句：Check + the + underfill',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-10',
    scenario: '公開光學檢測單元 1 · 散熱片、字元與銅墊檢測',
    english_sentence: 'Inspect the Cu pad.',
    chinese_translation: '檢測基板銅墊。',
    components: {
      subject: 'We (我們)',
      action: 'inspect (檢測)',
      bridge: 'the (這塊)',
      object: 'Cu pad (銅墊).'
    },
    phonetic_taiwan: '【 因斯佩克特 ｜ 惹 ｜ 卡珀 ｜ 派德 】',
    memory_trick: '4字極簡句：Inspect(檢測) + the + Cu pad(銅墊)！',
    additional_context: '極簡 4 字句：Inspect + the + Cu pad',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-11',
    scenario: '公開光學檢測單元 2 · 檢查控制器與連線狀態',
    english_sentence: 'Check the PLC status.',
    chinese_translation: '檢查控制器狀態。',
    components: {
      subject: 'We (我們)',
      action: 'check (檢查)',
      bridge: 'the (這項)',
      object: 'PLC status (控制器狀態).'
    },
    phonetic_taiwan: '【 切-克 ｜ 惹 ｜ 批艾歐西 ｜ 斯泰特斯 】',
    memory_trick: '4字極簡句：Check + the + PLC status！',
    additional_context: '極簡 4 字句：Check + the + PLC status',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-12',
    scenario: '公開光學檢測單元 3 · 測試黃金標準樣品',
    english_sentence: 'Test the golden sample.',
    chinese_translation: '測試黃金樣本。',
    components: {
      subject: 'We (我們)',
      action: 'test (測試)',
      bridge: 'the (這片)',
      object: 'golden sample (黃金樣本).'
    },
    phonetic_taiwan: '【 泰斯特 ｜ 惹 ｜ 勾登 ｜ 散婆 】',
    memory_trick: '4字極簡句：Test + the + golden sample！',
    additional_context: '極簡 4 字句：Test + the + golden sample',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-13',
    scenario: '公開光學檢測單元 2 · 等待製程結束 (End Process)',
    english_sentence: 'Wait for end process.',
    chinese_translation: '等待製程結束。',
    components: {
      subject: 'We (我們)',
      action: 'wait (等待)',
      bridge: 'for (直到)',
      object: 'end process (製程結束).'
    },
    phonetic_taiwan: '【 威特 ｜ 佛 ｜ 恩德 ｜ 普羅賽斯 】',
    memory_trick: 'SECS/CIM 五態最後階段：End Process(製程結束)後才能做 Lot End！',
    additional_context: '極簡 4 字句：Wait + for + end process',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-14',
    scenario: '公開光學檢測單元 2 · 檢視檢測結果分佈圖 (Insp Result Map)',
    english_sentence: 'Open the result map.',
    chinese_translation: '開啟檢測結果圖。',
    components: {
      subject: 'We (我們)',
      action: 'open (開啟)',
      bridge: 'the (這張)',
      object: 'result map (檢測結果圖).'
    },
    phonetic_taiwan: '【 歐盆 ｜ 惹 ｜ 瑞造特 ｜ 麥普 】',
    memory_trick: '看整片良率分佈：Open + the + result map（紅點 NG、綠點 Pass）！',
    additional_context: '極簡 4 字句：Open + the + result map',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-15',
    scenario: '公開光學檢測單元 2 · 確認在位與放置 (Present / Placement)',
    english_sentence: 'Check present and placement.',
    chinese_translation: '確認在位與放置感應。',
    components: {
      subject: 'We (我們)',
      action: 'check (檢查)',
      bridge: '',
      object: 'present and placement (在位與放置)'
    },
    phonetic_taiwan: '【 切-克 ｜ 普瑞森特 ｜ 恩德 ｜ 普雷斯門特 】',
    memory_trick: '上料防呆雙開關：Present(有無物體) + Placement(有無放平)！',
    additional_context: '極簡 4 字句：Check + present + and + placement',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-16',
    scenario: '公開光學檢測單元 3 · 查詢馬達座標日誌 (Position Log)',
    english_sentence: 'Check the position log.',
    chinese_translation: '查詢位置日誌。',
    components: {
      subject: 'We (我們)',
      action: 'check (查詢)',
      bridge: 'the (這份)',
      object: 'position log (位置日誌).'
    },
    phonetic_taiwan: '【 切-克 ｜ 惹 ｜ 婆吉訓 ｜ 羅格 】',
    memory_trick: '遇到馬達撞機或抓偏：先開 Position Log 查 XY 座標紀錄！',
    additional_context: '極簡 4 字句：Check + the + position log',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-17',
    scenario: '公開光學檢測單元 3 · 追蹤主機連線日誌 (SECS Log)',
    english_sentence: 'Trace the SECS log.',
    chinese_translation: '追蹤 SECS 通訊日誌。',
    components: {
      subject: 'We (我們)',
      action: 'trace (追蹤)',
      bridge: 'the (這份)',
      object: 'SECS log (連線通訊日誌).'
    },
    phonetic_taiwan: '【 吹斯 ｜ 惹 ｜ 賽克斯 ｜ 羅格 】',
    memory_trick: 'CIM 斷線或帳務卡關必查：Trace + the + SECS log！',
    additional_context: '極簡 4 字句：Trace + the + SECS log',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-18',
    scenario: '公開光學檢測單元 4 · 切換至手動模式 (Manual Mode)',
    english_sentence: 'Switch to manual mode.',
    chinese_translation: '切換至手動模式。',
    components: {
      subject: 'We (我們)',
      action: 'switch (切換)',
      bridge: 'to (至)',
      object: 'manual mode (手動模式).'
    },
    phonetic_taiwan: '【 斯威區 ｜ 吐 ｜ 曼紐歐 ｜ 莫德 】',
    memory_trick: '現場單步調機排查前：先 Switch to Manual Mode！',
    additional_context: '極簡 4 字句：Switch + to + manual mode',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-19',
    scenario: '公開光學檢測單元 4 · 執行機台初始化復歸 (Initial)',
    english_sentence: 'Run machine initial.',
    chinese_translation: '執行機台初始化復歸。',
    components: {
      subject: 'We (我們)',
      action: 'run (執行)',
      bridge: 'machine (機台)',
      object: 'initial (初始化復歸).'
    },
    phonetic_taiwan: '【 軟 ｜ 嗎訊 ｜ 以尼秀 】',
    memory_trick: '開機或解除急停後必做：Run machine initial（全軸回原點）！',
    additional_context: '極簡 3 字句：Run + machine + initial',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-20',
    scenario: '公開光學檢測單元 4 · 立即停止上料 (Stop Load)',
    english_sentence: 'Press stop load now.',
    chinese_translation: '立即按下停止上料。',
    components: {
      subject: 'We (我們)',
      action: 'press (按下)',
      bridge: 'stop load (停止上料)',
      object: 'now (立刻).'
    },
    phonetic_taiwan: '【 普瑞斯 ｜ 斯塔普 ｜ 羅德 ｜ 鬧 】',
    memory_trick: '要收尾清機或交接結批：Press stop load now（停止入料、出完在製品）！',
    additional_context: '極簡 4 字句：Press + stop load + now',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-21',
    scenario: '公開光學檢測單元 3 · 檢查警報紀錄 (Alarm Log)',
    english_sentence: 'Check the alarm log.',
    chinese_translation: '檢查警報紀錄。',
    components: {
      subject: 'We (我們)',
      action: 'check (檢查)',
      bridge: 'the (這份)',
      object: 'alarm log (警報紀錄).'
    },
    phonetic_taiwan: '【 切-克 ｜ 惹 ｜ 額拉姆 ｜ 洛格 】',
    memory_trick: '跳機排查第一動作：Check + the + alarm log（先看時間與錯誤代碼）！',
    additional_context: '極簡 4 字句：Check + the + alarm log',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-22',
    scenario: '公開光學檢測單元 3 · 檢查計時器週期紀錄 (Timer-Log)',
    english_sentence: 'Check the timer log.',
    chinese_translation: '檢查計時器週期紀錄。',
    components: {
      subject: 'We (我們)',
      action: 'check (檢查)',
      bridge: 'the (這份)',
      object: 'timer log (計時器紀錄).'
    },
    phonetic_taiwan: '【 切-克 ｜ 惹 ｜ 太默 ｜ 洛格 】',
    memory_trick: '排查機台跑貨變慢與 Cycle Time 瓶頸：Check + the + timer log！',
    additional_context: '極簡 4 字句：Check + the + timer log',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-23',
    scenario: '公開光學檢測單元 3 · 匯出光學檢測報告 (AOI Export)',
    english_sentence: 'Export the AOI report.',
    chinese_translation: '匯出光學檢測報告。',
    components: {
      subject: 'We (我們)',
      action: 'export (匯出)',
      bridge: 'the (這份)',
      object: 'AOI report (光學檢測報告).'
    },
    phonetic_taiwan: '【 艾克斯波特 ｜ 惹 ｜ A O I ｜ 瑞波特 】',
    memory_trick: '交接良率分析必備：Export + the + AOI report！',
    additional_context: '極簡 4 字句：Export + the + AOI report',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-24',
    scenario: '公開光學檢測單元 4 · 執行主要檢測製程 (Main Process)',
    english_sentence: 'Run the main process.',
    chinese_translation: '執行主要檢測製程。',
    components: {
      subject: 'We (我們)',
      action: 'run (執行)',
      bridge: 'the (這項)',
      object: 'main process (主製程).'
    },
    phonetic_taiwan: '【 潤 ｜ 惹 ｜ 梅恩 ｜ 普羅賽斯 】',
    memory_trick: '完成復歸準備正式開跑：Run + the + main process！',
    additional_context: '極簡 4 字句：Run + the + main process',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-25',
    scenario: '公開光學檢測單元 4 · 載入跳晶粒配方 (Die Jump Recipe)',
    english_sentence: 'Load die jump recipe.',
    chinese_translation: '載入跳晶粒配方檔。',
    components: {
      subject: 'We (我們)',
      action: 'load (載入)',
      bridge: 'die jump (跳晶粒)',
      object: 'recipe (配方檔).'
    },
    phonetic_taiwan: '【 洛德 ｜ 戴 ｜ 醬普 ｜ 瑞瑟批 】',
    memory_trick: '指定特定免檢晶粒座標：Load + die jump + recipe！',
    additional_context: '極簡 4 字句：Load + die jump + recipe',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-26',
    scenario: '公開光學檢測單元 2 · 切換遠端連線模式 (Control State Remote)',
    english_sentence: 'Set control state remote.',
    chinese_translation: '切換至遠端連線模式。',
    components: {
      subject: 'We (我們)',
      action: 'set (設定)',
      bridge: 'control state (控制狀態)',
      object: 'remote (遠端模式).'
    },
    phonetic_taiwan: '【 賽特 ｜ 康綽 ｜ 斯泰特 ｜ 瑞莫特 】',
    memory_trick: '修機完畢交回工廠自動派工：Set + control state + remote！',
    additional_context: '極簡 4 字句：Set + control state + remote',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-27',
    scenario: '公開光學檢測單元 1 · 散熱片外觀與平整度檢測 (Lid Inspection)',
    english_sentence: 'Inspect the lid surface.',
    chinese_translation: '檢測散熱片金屬表面。',
    components: {
      subject: 'We (我們)',
      action: 'inspect (檢測)',
      bridge: 'the (這片)',
      object: 'lid surface (散熱片表面).'
    },
    phonetic_taiwan: '【 因斯佩克特 ｜ 惹 ｜ 利德 ｜ 瑟菲斯 】',
    memory_trick: 'Lid(金屬散熱蓋) + surface(表面)＝檢查散熱片刮傷與平整度！',
    additional_context: '極簡 4 字句：Inspect + the + lid surface',
    category: 'custom-imported'
  },
  {
    id: 'aoi-hw-lesson-28',
    scenario: '公開光學檢測單元 1 · 字元品質驗證與內容辨識 (OCV / OCR)',
    english_sentence: 'Run OCV and OCR.',
    chinese_translation: '執行字元驗證與辨識。',
    components: {
      subject: 'We (我們)',
      action: 'run (執行)',
      bridge: '',
      object: 'OCV and OCR (字元驗證與辨識)'
    },
    phonetic_taiwan: '【 潤 ｜ 歐西威 ｜ 恩德 ｜ 歐西阿 】',
    memory_trick: 'V=驗證字體清晰度，R=辨識讀取英數字批號內容！',
    additional_context: '極簡 4 字句：Run + OCV + and + OCR',
    category: 'custom-imported'
  }
];
