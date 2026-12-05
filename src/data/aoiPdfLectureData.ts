export type AoiChapterId = 'logs' | 'interface' | 'secs-plc' | 'optical-items';

export interface AoiLectureItem {
  id: string;
  chapterId: AoiChapterId;
  group: string;
  english: string;
  spokenEnglish: string;
  chinese: string;
  kkPhonetic: string;
  taiwanPhonetic: string;
  description: string;
  lectureNarrationZh: string;
  fieldTip: string;
  exampleSentence: string;
  exampleTranslation: string;
}

export interface AoiProcessStateStep {
  step: number;
  id: string;
  english: string;
  chinese: string;
  kkPhonetic: string;
  taiwanPhonetic: string;
  summary: string;
  lectureNarrationZh: string;
  nextCondition: string;
}

export interface AoiChapterQuiz {
  id: string;
  chapterId: AoiChapterId;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AoiChapterMeta {
  id: AoiChapterId;
  indexLabel: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  overviewNarrationZh: string;
}

export const AOI_PDF_CHAPTERS: AoiChapterMeta[] = [
  {
    id: 'logs',
    indexLabel: '第一章',
    shortTitle: '系統 Log 總表',
    title: '一、系統 Log 紀錄總表（查修與異常分析用）',
    subtitle: '完整收錄 17 項異常警報、光學檢測、機構動作、操作系統、SECS 通訊與上下料控制主機紀錄',
    overviewNarrationZh:
      '第一章是系統日誌查修總表。當機台發生異常跳機、馬達偏移或產能變慢時，學會對應這十七種日誌分類，就能在第一時間精準鎖定問題來源。'
  },
  {
    id: 'interface',
    indexLabel: '第二章',
    shortTitle: '主介面與控制',
    title: '二、機台主介面選單與運作控制',
    subtitle: '掌握 7 大主選單分頁、3 組核心運作控制鈕與 3 項專用管理功能（吸嘴、跳晶粒配方、黃金樣本）',
    overviewNarrationZh:
      '第二章帶你認識機台主介面選單與運作控制按鈕。從日常自動跑貨、手動調機、原點復歸，到清線結批與黃金樣本校正，全部一次講清楚。'
  },
  {
    id: 'secs-plc',
    indexLabel: '第三章',
    shortTitle: 'SECS/CIM 五態',
    title: '三、SECS / CIM 自動化通訊與機台五態流程',
    subtitle: '解析 7 組自動化關鍵參數權限，並透過標準 5 階段製程狀態流程掌握晶圓進退料節奏',
    overviewNarrationZh:
      '第三章介紹工廠自動化通訊與機台狀態。重點在於看懂檢測結果分佈圖、在席到位訊號，以及機台從無晶圓到製程結束的五個標準狀態順序。'
  },
  {
    id: 'optical-items',
    indexLabel: '第四章',
    shortTitle: '光學檢測術語',
    title: '四、光學檢測項目與機構術語對照',
    subtitle: '涵蓋 10 項機構調機基礎操作與 10 大各站別光學檢測項目，附 OCV 與 OCR 實戰辨析',
    overviewNarrationZh:
      '第四章是最貼近現場調機的光學檢測術語總整理，前半部講解感測器、治具板、調光與對位模板，後半部逐一拆解十個各站別光學檢測項目。'
  }
];

export const AOI_PROCESS_STATE_STEPS: AoiProcessStateStep[] = [
  {
    step: 1,
    id: 'plc-step-1',
    english: 'No Wafer',
    chinese: '無晶圓／無待測料件',
    kkPhonetic: '[no ˋwefɚ]',
    taiwanPhonetic: '諾 威佛',
    summary: '機台載台目前為空，尚未偵測到任何基板或晶圓進入。',
    lectureNarrationZh:
      '第一階段 No Wafer，代表機台目前沒有晶圓或待測料件，處於空載待命狀態，這時可以安全進行日常點檢或更換治具。',
    nextCondition: '上料機送入基板並觸發在席感應後，進入下一階段'
  },
  {
    step: 2,
    id: 'plc-step-2',
    english: 'No Process',
    chinese: '有進料但尚未執行製程',
    kkPhonetic: '[no ˋprɑsɛs]',
    taiwanPhonetic: '諾 普羅賽斯',
    summary: '料件已進入機台內部，但尚未收到配方啟動或開工指令。',
    lectureNarrationZh:
      '第二階段 No Process，表示料件已經進站了，但還沒有開始跑製程。如果卡在這裡太久，要檢查是否尚未派工或配方還沒載入。',
    nextCondition: '配方驗證完成且各軸就定位後，切換為等待開始'
  },
  {
    step: 3,
    id: 'plc-step-3',
    english: 'Wait Process',
    chinese: '準備就緒，等待開始製程',
    kkPhonetic: '[wet ˋprɑsɛs]',
    taiwanPhonetic: '威特 普羅賽斯',
    summary: '硬體與配方皆已就緒，正等待系統或遠端主機下達開工觸發。',
    lectureNarrationZh:
      '第三階段 Wait Process，代表機台一切準備就緒，正在等待開工訊號。此時請確認控制狀態是否為遠端連線，或按下啟動鍵開始檢測。',
    nextCondition: '收到主機或操作員啟動訊號，立即開始光學掃描'
  },
  {
    step: 4,
    id: 'plc-step-4',
    english: 'Processing',
    chinese: '正在進行檢測製程中',
    kkPhonetic: '[ˋprɑsɛsɪŋ]',
    taiwanPhonetic: '普羅賽斯英',
    summary: '相機、光源與各軸馬達同步運轉，正在逐顆拍攝並判定瑕疵。',
    lectureNarrationZh:
      '第四階段 Processing，表示機台正在全速執行光學拍照與瑕疵檢測中。這個階段嚴禁隨意打開安全門，需透過操作主畫面監控良率。',
    nextCondition: '整片基板所有晶粒掃描完成並產出結果圖'
  },
  {
    step: 5,
    id: 'plc-step-5',
    english: 'End Process',
    chinese: '製程執行結束，準備下料',
    kkPhonetic: '[ɛnd ˋprɑsɛs]',
    taiwanPhonetic: '恩德 普羅賽斯',
    summary: '整片檢測數據已回傳並存檔，機構準備將料件移送至下料端。',
    lectureNarrationZh:
      '第五階段 End Process，代表這一輪檢測製程已經完整結束，數據已寫入結果圖，準備進行下料或執行結批作業。',
    nextCondition: '料件退出至下料機後，回到 No Wafer 迎接下一片'
  }
];

export const AOI_PDF_LECTURE_ITEMS: AoiLectureItem[] = [
  // ==================== 第一章：系統 Log 紀錄總表 (17 項) ====================
  {
    id: 'pdf-log-01',
    chapterId: 'logs',
    group: '異常與警報',
    english: 'Alarm Log',
    spokenEnglish: 'Alarm Log',
    chinese: '警報紀錄',
    kkPhonetic: '[əˋlɑrm lɔg]',
    taiwanPhonetic: '額拉姆 洛格',
    description: '記錄機台發生異常跳機的時間點與錯誤代碼',
    lectureNarrationZh:
      'Alarm Log 是警報紀錄。機台一跳機，工程師第一件事就是點開它，看準確的發生時間與錯誤代碼，才能判斷是感測器觸發還是馬達異常。',
    fieldTip: '交接班回報跳機原因時，務必先截圖或抄錄 Alarm Log 的時間戳記與代碼。',
    exampleSentence: 'Check the alarm log first.',
    exampleTranslation: '先檢查警報紀錄。'
  },
  {
    id: 'pdf-log-02',
    chapterId: 'logs',
    group: '光學檢測',
    english: 'AOI / AOI-Analysis',
    spokenEnglish: 'A O I Analysis',
    chinese: '自動光學檢測／檢測分析',
    kkPhonetic: '[e o aɪ əˋnæləsɪs]',
    taiwanPhonetic: 'A O I 額奈樂西斯',
    description: '查看影像檢測結果與瑕疵判定分析數據',
    lectureNarrationZh:
      'AOI Analysis 用來做影像檢測分析。如果發現某批產品誤殺率偏高，就要進來看瑕疵分數與影像特徵分析數據。',
    fieldTip: '排查過殺（Overkill）或漏檢（Escape）時的核心分析入口。',
    exampleSentence: 'Open the AOI analysis data.',
    exampleTranslation: '開啟光學檢測分析數據。'
  },
  {
    id: 'pdf-log-03',
    chapterId: 'logs',
    group: '光學檢測',
    english: 'AOI-Log / AOI Export',
    spokenEnglish: 'A O I Log and Export',
    chinese: '檢測紀錄／檢測匯出',
    kkPhonetic: '[e o aɪ lɔg ˋɛksport]',
    taiwanPhonetic: 'A O I 洛格 / 艾克斯波特',
    description: '記錄每次檢測的歷史數據與匯出報告（介面常簡寫為 AOI Exp）',
    lectureNarrationZh:
      'AOI Log 與檢測匯出功能，專門保存每一次檢測的歷史數據，並可將報告匯出提供給製程團隊進行良率追蹤。',
    fieldTip: '在機台介面看到 AOI Exp 時，指的是檢測數據的歷史匯出檔案。',
    exampleSentence: 'Export the AOI report.',
    exampleTranslation: '匯出光學檢測報告。'
  },
  {
    id: 'pdf-log-04',
    chapterId: 'logs',
    group: '光學檢測',
    english: 'Auto Focus Log',
    spokenEnglish: 'Auto Focus Log',
    chinese: '自動對焦紀錄',
    kkPhonetic: '[ˋɔto ˋfokəs lɔg]',
    taiwanPhonetic: '歐托 佛克斯 洛格',
    description: '追蹤相機自動對焦的高度與數值變化',
    lectureNarrationZh:
      'Auto Focus Log 是自動對焦紀錄。當拍出來的影像突然模糊或對焦失敗時，查這裡就能看出 Z 軸對焦高度是不是飄移了。',
    fieldTip: '若對焦數值劇烈跳動，優先檢查板面翹曲或雷射測距鏡頭是否髒污。',
    exampleSentence: 'Check the auto focus log.',
    exampleTranslation: '檢查自動對焦紀錄。'
  },
  {
    id: 'pdf-log-05',
    chapterId: 'logs',
    group: '機構與動作',
    english: 'Motion Roller Log',
    spokenEnglish: 'Motion Roller Log',
    chinese: '運動滾輪紀錄',
    kkPhonetic: '[ˋmoʃən ˋrolɚ lɔg]',
    taiwanPhonetic: '莫宣 羅勒 洛格',
    description: '記錄傳送滾輪與機構運轉狀態',
    lectureNarrationZh:
      'Motion Roller Log 記錄軌道傳送滾輪的運轉狀態。只要發生卡料、傳送逾時或基板歪斜，就要對照這份紀錄查軌道驅動。',
    fieldTip: '軌道卡板時，搭配檢查皮帶鬆緊與進出口感測器訊號。',
    exampleSentence: 'Review the motion roller log.',
    exampleTranslation: '檢視運動滾輪紀錄。'
  },
  {
    id: 'pdf-log-06',
    chapterId: 'logs',
    group: '機構與動作',
    english: 'Position Log',
    spokenEnglish: 'Position Log',
    chinese: '位置紀錄',
    kkPhonetic: '[pəˋzɪʃən lɔg]',
    taiwanPhonetic: '婆姿宣 洛格',
    description: '追蹤馬達各軸（XYZ）移動的座標位置',
    lectureNarrationZh:
      'Position Log 是位置紀錄，完整追蹤 X、Y、Z 三軸馬達的實際座標。懷疑機構抓偏、撞機或取放料不準，一定要開它核對座標。',
    fieldTip: '將目標點位與 Position Log 實際到達座標比對，即可抓出馬達失步。',
    exampleSentence: 'Check the position log.',
    exampleTranslation: '查詢馬達位置紀錄。'
  },
  {
    id: 'pdf-log-07',
    chapterId: 'logs',
    group: '機構與動作',
    english: 'Jump Die Log',
    spokenEnglish: 'Jump Die Log',
    chinese: '跳晶粒紀錄',
    kkPhonetic: '[dʒʌmp daɪ lɔg]',
    taiwanPhonetic: '醬普 戴 洛格',
    description: '記錄基板上跳過不檢測或異常晶粒的座標位置',
    lectureNarrationZh:
      'Jump Die Log 是跳晶粒紀錄，列出基板上被跳過不測、或是異常空缺晶粒的座標，幫助確認跳晶粒配方有沒有正確生效。',
    fieldTip: '若整片誤跳過多，請回頭核對 Die Jump Recipe 設定。',
    exampleSentence: 'Check the jump die log.',
    exampleTranslation: '檢查跳晶粒紀錄。'
  },
  {
    id: 'pdf-log-08',
    chapterId: 'logs',
    group: '操作與系統',
    english: 'Button Log',
    spokenEnglish: 'Button Log',
    chinese: '按鈕操作紀錄',
    kkPhonetic: '[ˋbʌtn lɔg]',
    taiwanPhonetic: '巴頓 洛格',
    description: '記錄操作人員點擊介面按鈕的歷史動作',
    lectureNarrationZh:
      'Button Log 忠實記錄操作員在畫面上按過哪些按鈕。需要還原異常前有沒有誤按停止或重設鍵時，查這裡一清二楚。',
    fieldTip: '常與 Alarm Log 交叉比對時間軸，還原事件前後完整經過。',
    exampleSentence: 'Trace the button log.',
    exampleTranslation: '追蹤按鈕操作紀錄。'
  },
  {
    id: 'pdf-log-09',
    chapterId: 'logs',
    group: '操作與系統',
    english: 'Login Log',
    spokenEnglish: 'Login Log',
    chinese: '登入紀錄',
    kkPhonetic: '[ˋlɔgɪn lɔg]',
    taiwanPhonetic: '洛格因 洛格',
    description: '記錄不同權限帳號（如工程師、操作員）登入時間',
    lectureNarrationZh:
      'Login Log 記錄了什麼時間、是哪個權限帳號登入系統，例如操作員或工程師帳號，方便稽核權限操作安全。',
    fieldTip: '參數遭到變更時，可同時對照 Login Log 與 Teach Log。',
    exampleSentence: 'Check the login log.',
    exampleTranslation: '檢查帳號登入紀錄。'
  },
  {
    id: 'pdf-log-10',
    chapterId: 'logs',
    group: '操作與系統',
    english: 'Teach Log',
    spokenEnglish: 'Teach Log',
    chinese: '教導紀錄',
    kkPhonetic: '[titʃ lɔg]',
    taiwanPhonetic: '替取 洛格',
    description: '記錄參數教導（Teach）與點位修改的歷史軌跡',
    lectureNarrationZh:
      'Teach Log 是教導紀錄，任何對位點位、吸嘴高度或檢測門檻的修改都會留下歷史軌跡，調機後若異常就能快速回溯。',
    fieldTip: '每次微調完配方或點位，記得確認 Teach Log 已正常寫入變更。',
    exampleSentence: 'Review the teach log.',
    exampleTranslation: '檢視參數教導紀錄。'
  },
  {
    id: 'pdf-log-11',
    chapterId: 'logs',
    group: '操作與系統',
    english: 'Process Log',
    spokenEnglish: 'Process Log',
    chinese: '製程紀錄',
    kkPhonetic: '[ˋprɑsɛs lɔg]',
    taiwanPhonetic: '普羅賽斯 洛格',
    description: '記錄整批產品（Lot）生產流程的執行狀態',
    lectureNarrationZh:
      'Process Log 記錄整批產品從開批、進料、檢測到結批的完整流程狀態，用來確認批號是否完整跑完。',
    fieldTip: '帳務數量對不上時，從 Process Log 檢查是否有中途退片或重測。',
    exampleSentence: 'Check the process log.',
    exampleTranslation: '檢查製程紀錄。'
  },
  {
    id: 'pdf-log-12',
    chapterId: 'logs',
    group: '操作與系統',
    english: 'Machine Log',
    spokenEnglish: 'Machine Log',
    chinese: '機台運作紀錄',
    kkPhonetic: '[məˋʃin lɔg]',
    taiwanPhonetic: '馬訊 洛格',
    description: '記錄機台整體開關機與運作狀態切換',
    lectureNarrationZh:
      'Machine Log 記錄機台整體的開關機、待機、運轉與停機狀態切換，用來統計稼動率與追查非預期重啟。',
    fieldTip: '交接計算機台停機時間（Downtime）的好幫手。',
    exampleSentence: 'Open the machine log.',
    exampleTranslation: '開啟機台運作紀錄。'
  },
  {
    id: 'pdf-log-13',
    chapterId: 'logs',
    group: '操作與系統',
    english: 'System Log',
    spokenEnglish: 'System Log',
    chinese: '系統紀錄',
    kkPhonetic: '[ˋsɪstəm lɔg]',
    taiwanPhonetic: '西斯騰 洛格',
    description: '記錄軟體底層運行與程式內部狀態',
    lectureNarrationZh:
      'System Log 偏重軟體底層的程式運作與例外狀態。當機台畫面當機、閃退或軟體沒回應時，這份日誌是給軟體團隊除錯的關鍵。',
    fieldTip: '回報軟體異常時，請打包當時段前後五分鐘的 System Log。',
    exampleSentence: 'Save the system log.',
    exampleTranslation: '存檔系統紀錄。'
  },
  {
    id: 'pdf-log-14',
    chapterId: 'logs',
    group: '操作與系統',
    english: 'Timer-Log',
    spokenEnglish: 'Timer Log',
    chinese: '計時器紀錄',
    kkPhonetic: '[ˋtaɪmɚ lɔg]',
    taiwanPhonetic: '太默 洛格',
    description: '記錄各站別動作週期（Cycle Time）與耗時',
    lectureNarrationZh:
      'Timer Log 是計時器紀錄，精準列出每個站別的動作週期與耗時。只要覺得機台跑貨變慢、產出下降，查它就能揪出瓶頸站。',
    fieldTip: '比對各站毫秒數（ms），可快速分辨是機構變慢還是演算法耗時。',
    exampleSentence: 'Check the timer log.',
    exampleTranslation: '檢查計時器週期紀錄。'
  },
  {
    id: 'pdf-log-15',
    chapterId: 'logs',
    group: '通訊與主機',
    english: 'SECS-Log / SECS Log',
    spokenEnglish: 'SECS Log',
    chinese: 'SECS 通訊紀錄',
    kkPhonetic: '[sɛks lɔg]',
    taiwanPhonetic: '賽克斯 洛格',
    description: '追蹤機台與工廠自動化系統（CIM/MES）的通訊封包',
    lectureNarrationZh:
      'SECS Log 記錄機台和工廠自動化主機之間來回傳送的通訊封包。遇到無法自動派工、結批失敗或斷線，一定要開它查訊息代碼。',
    fieldTip: '確認是否出現通訊逾時（Timeout）或主機拒絕指令。',
    exampleSentence: 'Trace the SECS log.',
    exampleTranslation: '追蹤 SECS 通訊紀錄。'
  },
  {
    id: 'pdf-log-16',
    chapterId: 'logs',
    group: '控制端主機',
    english: 'AI PC / Loader Controller',
    spokenEnglish: 'AI PC and Loader Controller',
    chinese: 'AI 主機／上料機控制端',
    kkPhonetic: '[e aɪ pi si ˋlodɚ]',
    taiwanPhonetic: 'AI 主機 / 羅德控制端',
    description: '上料端與 AI 影像運算主機的相關控制紀錄（常見資料夾標記為 Loader 端主機）',
    lectureNarrationZh:
      'AI 主機與上料機控制端，專門負責進料傳輸以及光學影像的高速 AI 運算。如果影像卡住或上料端沒反應，就查這一端主機的紀錄。',
    fieldTip: '上料端異常與 AI 推論延遲問題的分責判斷依據。',
    exampleSentence: 'Check the loader controller.',
    exampleTranslation: '檢查上料機控制端。'
  },
  {
    id: 'pdf-log-17',
    chapterId: 'logs',
    group: '控制端主機',
    english: 'SECS PC / Unloader Controller',
    spokenEnglish: 'SECS PC and Unloader Controller',
    chinese: 'SECS 通訊主機／下料機控制端',
    kkPhonetic: '[sɛks pi si ʌnˋlodɚ]',
    taiwanPhonetic: '賽克斯主機 / 安羅德控制端',
    description: '下料端與自動化通訊主機的相關控制紀錄（負責下料分選與工廠連線）',
    lectureNarrationZh:
      'SECS 通訊主機與下料機控制端，負責出料分選以及跟工廠主機回報結批結果。下料端卡料或回傳資料漏失時，優先檢查這組紀錄。',
    fieldTip: '核對下料分類盒與上報的檢測結果圖是否一致。',
    exampleSentence: 'Check the unloader controller.',
    exampleTranslation: '檢查下料機控制端。'
  },

  // ==================== 第二章：機台主介面選單與運作控制 (13 項) ====================
  {
    id: 'pdf-ui-01',
    chapterId: 'interface',
    group: '主選單分頁',
    english: 'Operation',
    spokenEnglish: 'Operation',
    chinese: '操作主畫面',
    kkPhonetic: '[͵ɑpəˋreʃən]',
    taiwanPhonetic: '阿婆瑞宣',
    description: '日常生產監控與自動跑貨的主介面',
    lectureNarrationZh:
      'Operation 是操作主畫面，平常自動生產時都停留在這個分頁，可以即時監控目前產量、良率分佈與機台狀態。',
    fieldTip: '調機完成交給產線前，務必切回 Operation 主畫面並確認狀態正常。',
    exampleSentence: 'Return to operation screen.',
    exampleTranslation: '切回操作主畫面。'
  },
  {
    id: 'pdf-ui-02',
    chapterId: 'interface',
    group: '主選單分頁',
    english: 'Manual Mode',
    spokenEnglish: 'Manual Mode',
    chinese: '手動模式',
    kkPhonetic: '[ˋmænjʊəl mod]',
    taiwanPhonetic: '曼紐歐 莫德',
    description: '調機時單動控制各軸馬達、氣缸、吸嘴的介面',
    lectureNarrationZh:
      'Manual Mode 是手動模式。維修或排除卡料時，切進來就能單獨控制某一軸馬達、氣缸或吸嘴真空，安全做單步測試。',
    fieldTip: '在手動模式移動軸向時，先確認治具與機構空間無干涉再慢速點動。',
    exampleSentence: 'Switch to manual mode.',
    exampleTranslation: '切換至手動模式。'
  },
  {
    id: 'pdf-ui-03',
    chapterId: 'interface',
    group: '主選單分頁',
    english: 'Hardware Setup',
    spokenEnglish: 'Hardware Setup',
    chinese: '硬體設定',
    kkPhonetic: '[ˋhɑrd͵wɛr ˋsɛtʌp]',
    taiwanPhonetic: '哈德威爾 賽特阿普',
    description: '設定相機、光源、馬達軸向等硬體參數',
    lectureNarrationZh:
      'Hardware Setup 是硬體設定頁面，舉凡相機曝光、光源亮度通道、馬達加減速與軸向極限等硬體參數都在這裡調整。',
    fieldTip: '更改硬體參數前先記下原始數值，避免影響既有配方穩定度。',
    exampleSentence: 'Open the hardware setup.',
    exampleTranslation: '開啟硬體設定。'
  },
  {
    id: 'pdf-ui-04',
    chapterId: 'interface',
    group: '主選單分頁',
    english: 'Software Setup',
    spokenEnglish: 'Software Setup',
    chinese: '軟體設定',
    kkPhonetic: '[ˋsɔft͵wɛr ˋsɛtʌp]',
    taiwanPhonetic: '索夫特威爾 賽特阿普',
    description: '設定系統路徑、存檔規則與軟體功能選項',
    lectureNarrationZh:
      'Software Setup 是軟體設定頁面，管理檢測圖片存檔路徑、日誌保留天數以及系統功能開關。',
    fieldTip: '硬碟空間將滿時，常需進 Software Setup 檢視圖片存檔規則。',
    exampleSentence: 'Check the software setup.',
    exampleTranslation: '檢查軟體設定。'
  },
  {
    id: 'pdf-ui-05',
    chapterId: 'interface',
    group: '主選單分頁',
    english: 'Log / Alarm Report',
    spokenEnglish: 'Log and Alarm Report',
    chinese: '紀錄／警報報告',
    kkPhonetic: '[lɔg əˋlɑrm rɪˋport]',
    taiwanPhonetic: '洛格 / 額拉姆 瑞波特',
    description: '查詢歷史操作紀錄與統計異常發生頻率',
    lectureNarrationZh:
      'Log 與 Alarm Report 頁面可以把一段期間內的操作紀錄和警報拉出統計報表，幫你找出最常重複跳機的頭號異常。',
    fieldTip: '週會檢討前五大異常（Top 5 Alarm）時直接由此匯出統計。',
    exampleSentence: 'Open the alarm report.',
    exampleTranslation: '開啟警報統計報告。'
  },
  {
    id: 'pdf-ui-06',
    chapterId: 'interface',
    group: '主選單分頁',
    english: 'Manual / Data Viewer',
    spokenEnglish: 'Manual and Data Viewer',
    chinese: '操作手冊／資料檢視器',
    kkPhonetic: '[ˋmænjʊəl ˋdetə ˋvjuɚ]',
    taiwanPhonetic: '曼紐歐 / 戴塔 維優爾',
    description: '內建電子說明書與檢測數據檢視工具',
    lectureNarrationZh:
      'Manual 與 Data Viewer 結合了內建電子說明書和檢測資料檢視器，忘記參數定義或想複查歷史檢測圖時直接從這裡看。',
    fieldTip: '現場不確定某個錯誤代碼意義時，可先查內建電子手冊。',
    exampleSentence: 'Open the data viewer.',
    exampleTranslation: '開啟資料檢視器。'
  },
  {
    id: 'pdf-ui-07',
    chapterId: 'interface',
    group: '主選單分頁',
    english: 'SECS',
    spokenEnglish: 'SECS',
    chinese: '自動化通訊',
    kkPhonetic: '[sɛks]',
    taiwanPhonetic: '賽克斯',
    description: '檢視與設定 SECS/GEM 連線狀態',
    lectureNarrationZh:
      'SECS 分頁專門用來檢視與切換 SECS/GEM 自動化連線狀態，像是確認目前是離線、本地還是遠端控制。',
    fieldTip: '機台修復完畢要交回產線自動跑貨時，務必確認 SECS 已恢復連線。',
    exampleSentence: 'Check the SECS status.',
    exampleTranslation: '檢查 SECS 連線狀態。'
  },
  {
    id: 'pdf-ui-08',
    chapterId: 'interface',
    group: '運作控制鈕',
    english: 'Initial',
    spokenEnglish: 'Initial',
    chinese: '初始化（原點復歸）',
    kkPhonetic: '[ɪˋnɪʃəl]',
    taiwanPhonetic: '以尼秀',
    description: '開機或異常排除後，讓所有機構回到原點基準位',
    lectureNarrationZh:
      'Initial 是初始化與原點復歸按鈕。每次重新開機或解除急停排除卡料後，都必須先按 Initial 讓全軸回到原點基準位才能開跑。',
    fieldTip: '按下 Initial 前，先確認軌道內沒有殘留歪斜的料件以免撞傷。',
    exampleSentence: 'Run machine initial.',
    exampleTranslation: '執行機台初始化復歸。'
  },
  {
    id: 'pdf-ui-09',
    chapterId: 'interface',
    group: '運作控制鈕',
    english: 'Run / Stop / Stop Load',
    spokenEnglish: 'Run, Stop, and Stop Load',
    chinese: '運轉／停止／停止進料',
    kkPhonetic: '[rʌn stɑp stɑp lod]',
    taiwanPhonetic: '潤 / 斯塔普 / 斯塔普 洛德',
    description: '控制機台開始自動生產、暫停或停止入料（清線用）',
    lectureNarrationZh:
      '這三個是最常用的控制按鈕：Run 開始自動生產，Stop 暫停運轉，而 Stop Load 則是停止進料，讓機台內剩餘產品跑完出料，專門用來清線。',
    fieldTip: '準備換批或停機保養前，先按 Stop Load 清線比直接按 Stop 更安全。',
    exampleSentence: 'Press stop load now.',
    exampleTranslation: '立即按下停止進料。'
  },
  {
    id: 'pdf-ui-10',
    chapterId: 'interface',
    group: '運作控制鈕',
    english: 'Lot End / Main Process',
    spokenEnglish: 'Lot End and Main Process',
    chinese: '結批／主製程',
    kkPhonetic: '[lɑt ɛnd men ˋprɑsɛs]',
    taiwanPhonetic: '拉特 恩德 / 梅恩 普羅賽斯',
    description: '結束當前批號生產結算／執行主要檢測流程',
    lectureNarrationZh:
      'Lot End 是結批，用來結束目前這一批產品的帳務與資料結算；Main Process 則是執行主要光學檢測流程。',
    fieldTip: '確認機台清線且狀態到 End Process 後，再執行 Lot End 結批。',
    exampleSentence: 'Run the main process.',
    exampleTranslation: '執行主要檢測流程。'
  },
  {
    id: 'pdf-ui-11',
    chapterId: 'interface',
    group: '專用管理功能',
    english: 'Sucker Manager',
    spokenEnglish: 'Sucker Manager',
    chinese: '吸嘴管理',
    kkPhonetic: '[ˋsʌkɚ ˋmænɪdʒɚ]',
    taiwanPhonetic: '薩克 麥尼居爾',
    description: '設定與管理取放料吸嘴（Nozzle）的參數與壽命',
    lectureNarrationZh:
      'Sucker Manager 是吸嘴管理功能，用來監控取放料吸嘴的使用次數、壽命預警與真空參數。吸嘴磨損常導致掉料，要定期在這裡保養歸零。',
    fieldTip: '更換新吸嘴（Nozzle）後，別忘了進 Sucker Manager 重設壽命計數。',
    exampleSentence: 'Check the sucker manager.',
    exampleTranslation: '檢查吸嘴壽命管理。'
  },
  {
    id: 'pdf-ui-12',
    chapterId: 'interface',
    group: '專用管理功能',
    english: 'Die Jump Recipe',
    spokenEnglish: 'Die Jump Recipe',
    chinese: '跳晶粒配方',
    kkPhonetic: '[daɪ dʒʌmp ˋrɛsəpi]',
    taiwanPhonetic: '戴 醬普 瑞瑟批',
    description: '設定特定基板不需檢測的晶粒位置配方檔',
    lectureNarrationZh:
      'Die Jump Recipe 是跳晶粒配方，可以指定整片基板上哪些特定座標的晶粒不需要檢測，直接跳過以節省檢測時間並避免誤報。',
    fieldTip: '切換產品型號時，務必確認對應的 Die Jump Recipe 是否正確載入。',
    exampleSentence: 'Load die jump recipe.',
    exampleTranslation: '載入跳晶粒配方檔。'
  },
  {
    id: 'pdf-ui-13',
    chapterId: 'interface',
    group: '專用管理功能',
    english: 'Golden Sample',
    spokenEnglish: 'Golden Sample',
    chinese: '黃金標準樣本',
    kkPhonetic: '[ˋgoldən ˋsæmpəl]',
    taiwanPhonetic: '勾登 散婆',
    description: '用於校正與驗證機台檢測準確度的標準良品',
    lectureNarrationZh:
      'Golden Sample 是黃金標準樣本，也就是用來做每日點檢與校驗的標準片。修機或調光後跑一片 Golden Sample，確認機台檢出率與準確度完全合格。',
    fieldTip: '機台大保養或動過光源鏡頭後，必須通過黃金樣本驗證才能放行量產。',
    exampleSentence: 'Test the golden sample.',
    exampleTranslation: '測試黃金標準樣本。'
  },

  // ==================== 第三章：SECS / CIM 自動化通訊參數 (7 組) ====================
  {
    id: 'pdf-secs-01',
    chapterId: 'secs-plc',
    group: '關鍵參數與權限',
    english: 'Count / EC Count BGA',
    spokenEnglish: 'Count and EC Count BGA',
    chinese: '計數器／BGA 封裝元件數量統計',
    kkPhonetic: '[kaʊnt i si kaʊnt bi dʒi e]',
    taiwanPhonetic: '康特 / EC 康特 BGA',
    description: '計數器與 BGA 封裝元件的檢測數量即時統計',
    lectureNarrationZh:
      'Count 與 EC Count BGA 用於即時統計機台檢測過的 BGA 封裝元件數量，確保實際產出與工廠帳務數量完全一致。',
    fieldTip: '若結批數量與系統不符，優先比對 EC Count BGA 計數值。',
    exampleSentence: 'Check the BGA count.',
    exampleTranslation: '核對 BGA 元件計數。'
  },
  {
    id: 'pdf-secs-02',
    chapterId: 'secs-plc',
    group: '關鍵參數與權限',
    english: 'EC IO Trigger',
    spokenEnglish: 'EC I O Trigger',
    chinese: '設備常數（EC）輸入輸出觸發訊號',
    kkPhonetic: '[i si aɪ o ˋtrɪgɚ]',
    taiwanPhonetic: 'EC I O 吹格',
    description: '設備常數（Equipment Constant）對應的 I/O 觸發交握訊號',
    lectureNarrationZh:
      'EC IO Trigger 是設備常數的輸入輸出觸發訊號，用來控制機台感測器或上下料交握的即時觸發條件。',
    fieldTip: '檢查自動化上報事件沒觸發時，確認對應的 EC IO Trigger 是否啟用。',
    exampleSentence: 'Check the IO trigger.',
    exampleTranslation: '檢查輸入輸出觸發訊號。'
  },
  {
    id: 'pdf-secs-03',
    chapterId: 'secs-plc',
    group: '關鍵參數與權限',
    english: 'Insp Result Map',
    spokenEnglish: 'Inspection Result Map',
    chinese: '檢測結果圖（整片 OK/NG 分佈圖）',
    kkPhonetic: '[ɪnˋspɛkʃən rɪˋzʌlt mæp]',
    taiwanPhonetic: '因斯佩 瑞造特 麥普',
    description: '以矩陣圖視覺化顯示整片基板每顆晶粒的 OK / NG 判定分佈',
    lectureNarrationZh:
      'Insp Result Map 是檢測結果圖，畫面會用不同顏色標出整片基板上每一顆晶粒的良品與不良品分佈，一眼就能看出瑕疵是不是集中在某個角落。',
    fieldTip: '如果 NG 集中成一條直線或同一側，通常是軌道歪斜或光源均勻度問題。',
    exampleSentence: 'Open the result map.',
    exampleTranslation: '開啟檢測結果圖。'
  },
  {
    id: 'pdf-secs-04',
    chapterId: 'secs-plc',
    group: '關鍵參數與權限',
    english: 'PRESENT / PLACEMENT',
    spokenEnglish: 'Present and Placement',
    chinese: '在席（料件存在）／放置到位狀態',
    kkPhonetic: '[ˋprɛzənt ˋplesmənt]',
    taiwanPhonetic: '普瑞森特 / 普雷斯門特',
    description: '在席感測（偵測料盒存在）與放置到位感測（確認已確實平放鎖定）',
    lectureNarrationZh:
      'PRESENT 與 PLACEMENT 是上料口最重要的雙重防呆感應：PRESENT 代表料盒已經放上來了，PLACEMENT 代表放得端正且確實到位，兩者同時亮燈才會啟動傳送。',
    fieldTip: '若 PRESENT 亮但 PLACEMENT 沒亮，通常是料盒放歪或防呆腳位未壓實。',
    exampleSentence: 'Check present and placement.',
    exampleTranslation: '確認在席與放置到位狀態。'
  },
  {
    id: 'pdf-secs-05',
    chapterId: 'secs-plc',
    group: '關鍵參數與權限',
    english: 'Super User / Tool Sign Off',
    spokenEnglish: 'Super User and Tool Sign Off',
    chinese: '最高權限帳號／機台簽核驗收',
    kkPhonetic: '[ˋsupɚ ˋjuzɚ tul saɪn ɔf]',
    taiwanPhonetic: '蘇珀 優瑟 / 圖爾 賽恩奧夫',
    description: '工程師最高權限登入帳號，以及機台修護後的正式簽核放行流程',
    lectureNarrationZh:
      'Super User 是系統最高權限帳號，只有授權工程師能調整核心參數；Tool Sign Off 則是機台維修驗證完成後的正式簽核驗收放行。',
    fieldTip: '高權限調機完成後記得登出 Super User，避免產線人員誤動核心設定。',
    exampleSentence: 'Complete the tool sign off.',
    exampleTranslation: '完成機台簽核驗收。'
  },
  {
    id: 'pdf-secs-06',
    chapterId: 'secs-plc',
    group: '關鍵參數與權限',
    english: 'Location ID / Section / On-Duty Phone / Version / Cycle',
    spokenEnglish: 'Location ID, Section, Version, and Cycle',
    chinese: '機台位置編號／站別區域／值班電話／軟體版本／循環週期',
    kkPhonetic: '[loˋkeʃən ˋsɛkʃən ˋvɝʒən ˋsaɪkəl]',
    taiwanPhonetic: '羅開宣 / 賽克宣 / 佛玄 / 賽扣',
    description: '系統資訊列必備欄位：機台位置編號、站別區域、值班聯絡電話、軟體版本與循環週期',
    lectureNarrationZh:
      '這組欄位出現在機台資訊列上，包含機台位置編號 Location ID、所屬站別 Section、值班電話、軟體版本 Version 以及循環週期 Cycle，報修與回報版本時都要核對。',
    fieldTip: '更新機台軟體後，第一時間確認畫面上的 Version 版本號是否更新正確。',
    exampleSentence: 'Check the software version.',
    exampleTranslation: '確認機台軟體版本。'
  },
  {
    id: 'pdf-secs-07',
    chapterId: 'secs-plc',
    group: '關鍵參數與權限',
    english: 'Control State (Remote)',
    spokenEnglish: 'Control State Remote',
    chinese: '控制狀態（遠端連線模式）',
    kkPhonetic: '[kənˋtrol stet rɪˋmot]',
    taiwanPhonetic: '康綽 斯泰特 瑞莫特',
    description: '控制狀態為「遠端連線模式」，由工廠自動化主機自動派工與控制',
    lectureNarrationZh:
      'Control State Remote 代表機台目前處於遠端連線模式，由工廠主機自動派工與收帳。切記修機時若切換過本地模式，完工後一定要切回 Remote。',
    fieldTip: '主機無法自動下發配方時，先看狀態列是否不小心停在 Local 或 Offline。',
    exampleSentence: 'Set control state remote.',
    exampleTranslation: '切換至遠端控制狀態。'
  },

  // ==================== 第四章：光學檢測項目與機構術語 (20 項) ====================
  // 4-1 機構與調機基礎操作 (10 項)
  {
    id: 'pdf-opt-01',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'Pre Jump Sensor',
    spokenEnglish: 'Pre Jump Sensor',
    chinese: '跳料前感測器',
    kkPhonetic: '[pri dʒʌmp ˋsɛnsɚ]',
    taiwanPhonetic: '普瑞 醬普 森瑟',
    description: '偵測料件在進入下一站前是否發生跳料或位置異常的感測器',
    lectureNarrationZh:
      'Pre Jump Sensor 是跳料前感測器，裝在進站之前，專門偵測晶粒或料件有沒有翹起來、跳料或位置異常，防止進站後撞壞鏡頭或壓碎基板。',
    fieldTip: '頻繁誤觸發跳料警報時，清潔感測器光眼並微調偵測高度。',
    exampleSentence: 'Check the jump sensor.',
    exampleTranslation: '檢查跳料前感測器。'
  },
  {
    id: 'pdf-opt-02',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'JIG Board',
    spokenEnglish: 'JIG Board',
    chinese: 'JIG 治具板',
    kkPhonetic: '[dʒɪg bord]',
    taiwanPhonetic: '吉格 博德',
    description: '用於校正相機視野、吸嘴水平或定位基準的專用治具',
    lectureNarrationZh:
      'JIG 板就是專用的校正治具板，用來校正相機視野倍率、吸嘴水平高度以及平台定位基準，調機必備。',
    fieldTip: '使用 JIG 板前請用無塵布擦拭基準點，避免灰塵影響光學校正精度。',
    exampleSentence: 'Place the JIG board.',
    exampleTranslation: '放置 JIG 治具板。'
  },
  {
    id: 'pdf-opt-03',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'Inspection',
    spokenEnglish: 'Inspection',
    chinese: '檢測',
    kkPhonetic: '[ɪnˋspɛkʃən]',
    taiwanPhonetic: '因斯佩克宣',
    description: '執行光學拍照與瑕疵判定的動作',
    lectureNarrationZh:
      'Inspection 就是檢測，指機台透過工業相機進行高解析光學拍照，並由演算法判定產品良品或瑕疵的核心動作。',
    fieldTip: '機台所有檢測站別名稱後面接的幾乎都是 Inspection，務必熟唸發音。',
    exampleSentence: 'Start the inspection now.',
    exampleTranslation: '立即開始光學檢測。'
  },
  {
    id: 'pdf-opt-04',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'Tuning Light',
    spokenEnglish: 'Tuning Light',
    chinese: '調整光源',
    kkPhonetic: '[ˋtjunɪŋ laɪt]',
    taiwanPhonetic: '圖寧 賴特',
    description: '調整同軸光、環形光或背光的亮度與均勻度，讓瑕疵特徵更明顯',
    lectureNarrationZh:
      'Tuning Light 是調整光源。不同材質需要不同角度的光，像是同軸光看鏡面、環形光看刮傷、背光看輪廓，調好亮度與均勻度，瑕疵才抓得準。',
    fieldTip: '亮度不要過曝（灰階 255 死白），保留清晰對比度最關鍵。',
    exampleSentence: 'We tune the light.',
    exampleTranslation: '我們調整光學光源。'
  },
  {
    id: 'pdf-opt-05',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'Inspection Teach',
    spokenEnglish: 'Inspection Teach',
    chinese: '檢測教導',
    kkPhonetic: '[ɪnˋspɛkʃən titʃ]',
    taiwanPhonetic: '因斯佩克宣 替取',
    description: '在軟體中框選檢測區域、設定灰階值與判定公差標準',
    lectureNarrationZh:
      'Inspection Teach 是檢測教導，也就是在軟體畫面裡框出要檢查的範圍、設定灰階閥值與公差條件，教會機台什麼叫良品、什麼叫瑕疵。',
    fieldTip: '教導完新參數務必存檔並用黃金樣本複測，確認沒有過殺。',
    exampleSentence: 'Run inspection teach.',
    exampleTranslation: '執行檢測參數教導。'
  },
  {
    id: 'pdf-opt-06',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'Align',
    spokenEnglish: 'Align',
    chinese: '定位',
    kkPhonetic: '[əˋlaɪn]',
    taiwanPhonetic: '額賴恩',
    description: '透過基準點（Mark）進行影像對位，修正產品放置的角度與偏移',
    lectureNarrationZh:
      'Align 是影像對位與定位。機台先找基板上的基準點 Mark，算出偏移量與旋轉角度並自動補償，確保後續每個檢測框都精準對齊。',
    fieldTip: '若出現 Align Fail，先檢查基準點光源對比度或是否被污漬遮蔽。',
    exampleSentence: 'We align the layout.',
    exampleTranslation: '我們進行影像定位對準。'
  },
  {
    id: 'pdf-opt-07',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'Layout',
    spokenEnglish: 'Layout',
    chinese: '模板',
    kkPhonetic: '[ˋle͵aʊt]',
    taiwanPhonetic: '雷奧特',
    description: '產品的排列圖譜（如幾行幾列的矩陣排布）',
    lectureNarrationZh:
      'Layout 是產品的排列模板，定義一整片基板上有幾行、幾列晶粒以及彼此間距，就像機台的導航地圖。',
    fieldTip: '新產品建檔時，行列數（Row / Column）與間距（Pitch）不可填反。',
    exampleSentence: 'Verify the board layout.',
    exampleTranslation: '確認基板排列模板。'
  },
  {
    id: 'pdf-opt-08',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'Layout Transfer',
    spokenEnglish: 'Layout Transfer',
    chinese: '模板轉換',
    kkPhonetic: '[ˋle͵aʊt trænsˋfɝ]',
    taiwanPhonetic: '雷奧特 傳斯佛',
    description: '將設計圖檔（如 CAD/Map）轉換成機台可讀取的檢測模板格式',
    lectureNarrationZh:
      'Layout Transfer 是模板轉換，負責把上游的 CAD 或 Map 設計圖檔，轉檔成這台光學機台看得懂的座標模板格式。',
    fieldTip: '轉檔後要核對座標原點方向（左上或左下），避免整片鏡像顛倒。',
    exampleSentence: 'Run the layout transfer.',
    exampleTranslation: '執行檢測模板轉換。'
  },
  {
    id: 'pdf-opt-09',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: 'Detect Empty',
    spokenEnglish: 'Detect Empty',
    chinese: '搜索／無（沒找到）',
    kkPhonetic: '[dɪˋtɛkt ˋɛmpti]',
    taiwanPhonetic: '迪泰克特 恩普提',
    description: '偵測該位置是否為空盤、無晶粒或找不到目標物',
    lectureNarrationZh:
      'Detect Empty 是空缺偵測，用來判斷這個格子是不是空的、沒放晶粒，或者相機搜索不到目標物，避免對空氣白做檢測。',
    fieldTip: '正常有晶粒卻誤判 Detect Empty 時，優先檢查背景光源亮度。',
    exampleSentence: 'Check detect empty error.',
    exampleTranslation: '排查空位未偵測異常。'
  },
  {
    id: 'pdf-opt-10',
    chapterId: 'optical-items',
    group: '機構與調機基礎操作',
    english: '2D Code',
    spokenEnglish: '2D Code',
    chinese: '二維條碼',
    kkPhonetic: '[tu di kod]',
    taiwanPhonetic: '兔迪 扣得',
    description: '讀取基板或產品上的 Data Matrix / QR Code 進行生產履歷追蹤',
    lectureNarrationZh:
      '2D Code 是二維條碼，包含 Data Matrix 與 QR Code。機台一進料就先掃描 2D Code，把每片基板的檢測影像跟生產履歷精準綁定。',
    fieldTip: '讀碼失敗時，先調整條碼閱讀器角度、曝光值或檢查雷雕對比度。',
    exampleSentence: 'Scan the 2D code.',
    exampleTranslation: '掃描基板二維條碼。'
  },

  // 4-2 各站別光學檢測項目 (10 項)
  {
    id: 'pdf-opt-11',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'Substrate Inspection',
    spokenEnglish: 'Substrate Inspection',
    chinese: '基板檢測',
    kkPhonetic: '[ˋsʌbstret ɪnˋspɛkʃən]',
    taiwanPhonetic: '薩布斯吹特 因斯佩克宣',
    description: '檢查載板（Substrate）表面是否有刮傷、髒污、異物或線路缺陷',
    lectureNarrationZh:
      'Substrate Inspection 是基板檢測，重點檢查封裝載板表面有沒有刮傷、異物髒污、綠漆剝落或銅線路斷裂等缺陷。',
    fieldTip: '載板反光強，調光時注意抑制雜散反光以免誤報髒污。',
    exampleSentence: 'Check the substrate surface.',
    exampleTranslation: '檢查載板表面狀態。'
  },
  {
    id: 'pdf-opt-12',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'C4 Bump Inspection',
    spokenEnglish: 'C4 Bump Inspection',
    chinese: '錫球檢測',
    kkPhonetic: '[si for bʌmp ɪnˋspɛkʃən]',
    taiwanPhonetic: '西佛 棒普 因斯佩克宣',
    description: '檢查覆晶凸塊（C4 Bump）錫球的有無、大小、共面度與偏移',
    lectureNarrationZh:
      'C4 Bump Inspection 是覆晶錫球檢測，針對微小的錫球凸塊檢查有沒有漏球、錫球直徑大小、位置偏移以及高度共面度是否平整。',
    fieldTip: '共面度（Coplanarity）異常會導致後續封裝空焊，屬於高關鍵檢測項目。',
    exampleSentence: 'Check the C4 bumps.',
    exampleTranslation: '檢查覆晶凸塊錫球。'
  },
  {
    id: 'pdf-opt-13',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'Die Inspection',
    spokenEnglish: 'Die Inspection',
    chinese: '晶粒檢測',
    kkPhonetic: '[daɪ ɪnˋspɛkʃən]',
    taiwanPhonetic: '戴 因斯佩克宣',
    description: '檢查單顆晶片（Die）表面是否有崩角（Chipping）、裂痕（Crack）或髒污',
    lectureNarrationZh:
      'Die Inspection 是晶粒檢測，專門盯著單顆裸晶圓矽片表面和四個邊角，抓出崩角 Chipping、微裂痕 Crack 與表面沾污。',
    fieldTip: '崩角與裂痕多出現在晶粒邊緣，對焦精度（Auto Focus）特別重要。',
    exampleSentence: 'Inspect the die edges.',
    exampleTranslation: '檢查晶粒邊緣有無崩角。'
  },
  {
    id: 'pdf-opt-14',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'Couple Die Inspection',
    spokenEnglish: 'Couple Die Inspection',
    chinese: '複數晶粒檢測',
    kkPhonetic: '[ˋkʌpəl daɪ ɪnˋspɛkʃən]',
    taiwanPhonetic: '卡婆 戴 因斯佩克宣',
    description: '針對多顆晶粒並排（如雙晶粒封裝）的相對位置與外觀檢測',
    lectureNarrationZh:
      'Couple Die Inspection 是複數晶粒檢測。針對同一顆封裝裡並排的多顆晶粒，除了看各自外觀，更要量測彼此間距與相對偏移。',
    fieldTip: '先進多晶片封裝常見項目，重點留意晶粒間距（Gap）與歪斜角度。',
    exampleSentence: 'Check the couple dies.',
    exampleTranslation: '檢查並排複數晶粒。'
  },
  {
    id: 'pdf-opt-15',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'Underfill Inspection',
    spokenEnglish: 'Underfill Inspection',
    chinese: '底膠檢測',
    kkPhonetic: '[ˋʌndɚ͵fɪl ɪnˋspɛkʃən]',
    taiwanPhonetic: '安德菲爾 因斯佩克宣',
    description: '檢查晶片底部填充膠（Underfill）的溢膠範圍、爬膠高度與氣泡缺膠',
    lectureNarrationZh:
      'Underfill Inspection 是底膠檢測。晶片底部點完填充膠後，檢查溢膠範圍有沒有超標、爬膠高度夠不夠，以及有沒有氣泡或漏點缺膠。',
    fieldTip: '溢膠若污染到周邊元件或金手指，必須立即攔截處理。',
    exampleSentence: 'Check the underfill glue.',
    exampleTranslation: '檢查晶片底部填充膠。'
  },
  {
    id: 'pdf-opt-16',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'PC Inspection',
    spokenEnglish: 'P C Inspection',
    chinese: '被動元件檢測',
    kkPhonetic: '[pi si ɪnˋspɛkʃən]',
    taiwanPhonetic: '批西 因斯佩克宣',
    description: '檢查基板上的電容、電阻等被動元件（Passive Component）是否缺件、立碑或偏移',
    lectureNarrationZh:
      'PC Inspection 裡的 PC 是 Passive Component，也就是電容與電阻這類被動元件。這站專門抓缺件、偏移、反面，以及像墓碑一樣翹起來的立碑缺陷。',
    fieldTip: '注意！這裡的 PC 指的是被動元件，不是個人電腦，交接時別搞混。',
    exampleSentence: 'Check the passive components.',
    exampleTranslation: '檢查基板上的被動元件。'
  },
  {
    id: 'pdf-opt-17',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'Lid Inspection',
    spokenEnglish: 'Lid Inspection',
    chinese: '散熱片檢測',
    kkPhonetic: '[lɪd ɪnˋspɛkʃən]',
    taiwanPhonetic: '利德 因斯佩克宣',
    description: '檢查封裝頂部金屬散熱蓋（Lid）的外觀、平整度與貼合狀況',
    lectureNarrationZh:
      'Lid Inspection 是散熱片檢測，檢查封裝最上方那片金屬散熱蓋有沒有刮傷、凹痕、歪斜，以及貼合平整度是否合乎規格。',
    fieldTip: '金屬表面易反光，通常需要柔和均勻的漫射光源來突顯刮痕。',
    exampleSentence: 'Inspect the lid surface.',
    exampleTranslation: '檢查散熱片金屬表面。'
  },
  {
    id: 'pdf-opt-18',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'OCV Inspection',
    spokenEnglish: 'O C V Inspection',
    chinese: '字元檢測（品質驗證）',
    kkPhonetic: '[o si vi ɪnˋspɛkʃən]',
    taiwanPhonetic: '歐西威 因斯佩克宣',
    description: '光學字元驗證（Optical Character Verification），比對雷射雕刻文字品質是否清晰、有無缺角',
    lectureNarrationZh:
      'OCV 是光學字元驗證，V 代表 Verification 驗證。它重點在檢查雷射雕刻的文字印得漂不漂亮、筆畫有沒有模糊、斷裂或缺角。',
    fieldTip: '記法：OCV 的 V＝Verify（驗證印刷品質清晰度）。',
    exampleSentence: 'Run OCV print check.',
    exampleTranslation: '執行字元印刷品質驗證。'
  },
  {
    id: 'pdf-opt-19',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'OCR Inspection',
    spokenEnglish: 'O C R Inspection',
    chinese: '字元辨識（內容讀取）',
    kkPhonetic: '[o si ɑr ɪnˋspɛkʃən]',
    taiwanPhonetic: '歐西阿 因斯佩克宣',
    description: '光學字元辨識（Optical Character Recognition），讀取並辨識產品表面印製的英數字批號內容',
    lectureNarrationZh:
      'OCR 是光學字元辨識，R 代表 Recognition 辨識。它負責把產品表面印的英文字母與數字真的讀出來，核對編碼內容正不正確。',
    fieldTip: '記法：OCR 的 R＝Read / Recognize（讀取辨識英數字內容）。',
    exampleSentence: 'Run OCV and OCR.',
    exampleTranslation: '執行字元驗證與辨識。'
  },
  {
    id: 'pdf-opt-20',
    chapterId: 'optical-items',
    group: '各站別光學檢測項目',
    english: 'CU Pad',
    spokenEnglish: 'Copper Pad',
    chinese: '銅墊檢測（無銅墊）',
    kkPhonetic: '[ˋkɑpɚ pæd]',
    taiwanPhonetic: '卡珀 派德',
    description: '檢查基板上的銅接墊（Copper Pad）是否有氧化、髒污或缺損（部分機型標註無銅墊項目）',
    lectureNarrationZh:
      'CU Pad 是銅接墊檢測，CU 是化學元素銅。用來檢查基板上銅接墊有沒有氧化變黑、髒污或缺損；若是無銅墊產品配方，該項目則會標記為不適用。',
    fieldTip: '銅墊氧化會明顯改變灰階顏色，確認產品規格是否有開啟此站檢測。',
    exampleSentence: 'Inspect the Cu pad.',
    exampleTranslation: '檢測基板銅接墊狀態。'
  }
];

export const AOI_CHAPTER_QUIZZES: AoiChapterQuiz[] = [
  // Chapter 1 Quizzes
  {
    id: 'quiz-log-1',
    chapterId: 'logs',
    question: '懷疑馬達 X/Y/Z 軸移動偏移或抓料位置不準時，最應優先調閱哪一份 Log？',
    options: ['Position Log', 'Login Log', 'Button Log', 'Timer-Log'],
    correctIndex: 0,
    explanation: 'Position Log 專門追蹤馬達各軸（XYZ）移動的實際座標位置，是排查抓偏與失步的第一線依據。'
  },
  {
    id: 'quiz-log-2',
    chapterId: 'logs',
    question: '覺得機台生產速度變慢、需要找出哪一站動作週期（Cycle Time）耗時最久時，該查哪一份？',
    options: ['Timer-Log', 'Teach Log', 'Alarm Log', 'Jump Die Log'],
    correctIndex: 0,
    explanation: 'Timer-Log 記錄各站別動作週期（Cycle Time）與耗時，能迅速定位產能瓶頸站。'
  },
  {
    id: 'quiz-log-3',
    chapterId: 'logs',
    question: '機台無法與工廠 CIM / MES 自動化系統正常溝通封包時，應追蹤哪一份日誌？',
    options: ['SECS Log', 'Auto Focus Log', 'Motion Roller Log', 'Machine Log'],
    correctIndex: 0,
    explanation: 'SECS Log 專門追蹤機台與工廠自動化系統（CIM/MES）之間的 SECS 通訊封包與交握紀錄。'
  },
  // Chapter 2 Quizzes
  {
    id: 'quiz-ui-1',
    chapterId: 'interface',
    question: '準備換批或停機前，希望機台「停止進新料，但把機台內剩餘產品跑完清線」，應按哪個按鈕？',
    options: ['Stop Load', 'Initial', 'Manual Mode', 'Software Setup'],
    correctIndex: 0,
    explanation: 'Stop Load（停止進料）會阻止新料進入，同時讓機內在製品完成檢測並下料，是最安全的清線方式。'
  },
  {
    id: 'quiz-ui-2',
    chapterId: 'interface',
    question: '更換取放料吸嘴（Nozzle）後，要重設吸嘴壽命計數與參數應進入哪個管理功能？',
    options: ['Sucker Manager', 'Die Jump Recipe', 'Golden Sample', 'Data Viewer'],
    correctIndex: 0,
    explanation: 'Sucker Manager（吸嘴管理）專門用來設定與監控取放料吸嘴（Nozzle）的參數與使用壽命。'
  },
  {
    id: 'quiz-ui-3',
    chapterId: 'interface',
    question: '開機或解除卡料異常後，讓所有機構安全回到原點基準位的功能是哪一個？',
    options: ['Initial', 'Lot End', 'Main Process', 'SECS'],
    correctIndex: 0,
    explanation: 'Initial（初始化／原點復歸）會讓各軸馬達與機構回到原點基準位，是復機開跑前的必備動作。'
  },
  // Chapter 3 Quizzes
  {
    id: 'quiz-secs-1',
    chapterId: 'secs-plc',
    question: '機台標準五階段製程狀態（Process State / PLC Status）的正確順序是？',
    options: [
      'No Wafer → No Process → Wait Process → Processing → End Process',
      'No Process → No Wafer → Wait Process → Processing → End Process',
      'No Wafer → Wait Process → No Process → Processing → End Process',
      'Wait Process → No Process → Processing → End Process → No Wafer'
    ],
    correctIndex: 0,
    explanation: '標準 5 階段順序為：1. No Wafer（無料）→ 2. No Process（已進料未開工）→ 3. Wait Process（就緒等待）→ 4. Processing（檢測中）→ 5. End Process（製程結束準備下料）。'
  },
  {
    id: 'quiz-secs-2',
    chapterId: 'secs-plc',
    question: '上料口雙感應訊號「PRESENT / PLACEMENT」分別代表什麼？',
    options: [
      '偵測料件存在（在席）／確認放置到位',
      '最高權限帳號／機台簽核驗收',
      '整片 OK/NG 分佈圖／遠端連線模式',
      '設備常數觸發／BGA 元件計數'
    ],
    correctIndex: 0,
    explanation: 'PRESENT 表示偵測到料件存在（在席），PLACEMENT 表示料件已確實放置平穩到位。'
  },
  {
    id: 'quiz-secs-3',
    chapterId: 'secs-plc',
    question: '想一眼查看整片基板每顆晶粒的 OK / NG 良率分佈圖，應該檢視哪個畫面？',
    options: ['Insp Result Map', 'EC IO Trigger', 'Tool Sign Off', 'Location ID'],
    correctIndex: 0,
    explanation: 'Insp Result Map（檢測結果圖）會以矩陣視覺化呈現整片基板每顆晶粒的 OK / NG 判定分佈。'
  },
  // Chapter 4 Quizzes
  {
    id: 'quiz-opt-1',
    chapterId: 'optical-items',
    question: '光學檢測中的 OCV Inspection 與 OCR Inspection 有什麼關鍵差別？',
    options: [
      'OCV 驗證文字印刷品質是否清晰無缺角；OCR 讀取並辨識英數字批號內容',
      'OCV 檢查底膠溢膠；OCR 檢查銅墊氧化',
      'OCV 檢查錫球高度；OCR 檢查散熱片平整度',
      '兩者完全相同，只是不同機台的簡寫'
    ],
    correctIndex: 0,
    explanation: 'OCV（Verification）側重驗證雷雕字元印刷品質是否清晰無缺角；OCR（Recognition）則負責讀取並辨識文字與數字內容。'
  },
  {
    id: 'quiz-opt-2',
    chapterId: 'optical-items',
    question: '站別項目「PC Inspection」中的 PC 指的是檢查什麼對象？',
    options: [
      '電容、電阻等被動元件（Passive Component）是否缺件、立碑或偏移',
      '上料端控制電腦（Personal Computer）的硬碟容量',
      '晶片底部的填充底膠（Underfill）溢膠範圍',
      '封裝頂部金屬散熱蓋（Lid）的刮傷'
    ],
    correctIndex: 0,
    explanation: 'PC Inspection 的 PC 是 Passive Component（被動元件），檢查基板上電容與電阻有無缺件、立碑或偏移。'
  },
  {
    id: 'quiz-opt-3',
    chapterId: 'optical-items',
    question: '「把上游 CAD/Map 設計圖檔轉換成機台可讀取的檢測模板格式」對應哪一個英文術語？',
    options: ['Layout Transfer', 'Tuning Light', 'Detect Empty', 'Pre Jump Sensor'],
    correctIndex: 0,
    explanation: 'Layout Transfer（模板轉換）負責將 CAD/Map 設計圖檔轉換為機台可讀取的檢測排列模板格式。'
  }
];
