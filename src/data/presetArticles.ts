import { Article } from '../types';

export const PRESET_ARTICLES: Article[] = [
  {
    id: 'art-aoi-manual',
    title: '【六面外觀 AOI 學習手冊】系統 Log 查修、軟體介面、SECS/CIM 五態與光學檢測術語全攻略',
    category: '機台排除',
    readTime: '5 分鐘',
    publishDate: '2026 年現場實戰手冊',
    summary: '完整收錄六面外觀光學檢查機四大核心模組：系統 Log 查修分類、主選單與運作控制按鈕、SECS/CIM 自動化五階段製程狀態，以及基板／錫球／晶粒／底膠／OCV／OCR 各站光學檢測英文短句。',
    contentSections: [
      {
        id: 'sec-aoi-1',
        englishText: 'Check the alarm log and position log.',
        chineseTranslation: '檢查警報紀錄與 XYZ 軸向位置紀錄（搭配 Auto Focus Log、Motion Roller Log、Jump Die Log 快速定位異常）。',
        phonetic: '【 切-克 ｜ 惹 ｜ 額拉姆 洛格 ｜ 安德 ｜ 珀姿宣 洛格 】',
        svoBreakdown: 'Check (動) + the alarm log and position log (查修日誌)'
      },
      {
        id: 'sec-aoi-2',
        englishText: 'Trace the timer log and SECS log.',
        chineseTranslation: '追蹤各站週期計時紀錄（Cycle Time）與工廠自動化 SECS 通訊封包紀錄，同步核對 Loader 與 Unloader 控制端狀態。',
        phonetic: '【 吹斯 ｜ 惹 ｜ 太默 洛格 ｜ 安德 ｜ 賽克斯 洛格 】',
        svoBreakdown: 'Trace (動) + the timer log and SECS log (週期與通訊日誌)'
      },
      {
        id: 'sec-aoi-3',
        englishText: 'Switch to manual mode and run initial.',
        chineseTranslation: '調機或排除異常時先切換至手動模式（Manual Mode），排除後執行原點復歸（Initial）；換批清線時依序操作 Stop Load 與 Lot End。',
        phonetic: '【 斯威取 ｜ 兔 ｜ 麥紐歐 莫德 ｜ 安德 ｜ 潤 伊尼修 】',
        svoBreakdown: 'Switch (動) + to manual mode (手動模式) + run initial (原點復歸)'
      },
      {
        id: 'sec-aoi-4',
        englishText: 'Set remote state and check result map.',
        chineseTranslation: '切回遠端連線模式（Control State Remote），確認載具在席（PRESENT）與到位（PLACEMENT），並檢視整片基板 OK/NG 檢測結果圖（Insp Result Map）。',
        phonetic: '【 賽特 ｜ 瑞莫特 斯泰特 ｜ 安德 ｜ 切-克 瑞造特 麥普 】',
        svoBreakdown: 'Set (動) + remote state (遠端模式) + check result map (檢測結果圖)'
      },
      {
        id: 'sec-aoi-5',
        englishText: 'Wait for processing to reach end process.',
        chineseTranslation: '掌握製程五階段標準順序：1. No Wafer（無料件）→ 2. No Process（未開工）→ 3. Wait Process（等待製程）→ 4. Processing（檢測中）→ 5. End Process（製程結束）。',
        phonetic: '【 威特 ｜ 佛 ｜ 普羅賽斯英 ｜ 兔 瑞取 ｜ 恩德 普羅賽斯 】',
        svoBreakdown: 'Wait (動) + for processing (檢測中) + end process (結束)'
      },
      {
        id: 'sec-aoi-6',
        englishText: 'Tune light and check bump, die, underfill, and OCR.',
        chineseTranslation: '調整光源（Tuning Light）與定位（Align）後，依站別完成基板（Substrate）、錫球（C4 Bump）、單／複數晶粒（Die / Couple Die）、底膠（Underfill）、被動元件（PC）、散熱片（Lid）、字元檢測辨識（OCV/OCR）與銅墊（Cu Pad）檢測。',
        phonetic: '【 圖恩 賴特 ｜ 安德 ｜ 切-克 棒普、戴、安德菲爾、歐西阿 】',
        svoBreakdown: 'Tune (動) + light (光源) + check optical inspection items (各站光學檢測)'
      }
    ],
    keyVocab: [
      { word: 'Alarm / Position / SECS Log', translation: '警報／位置／通訊紀錄', phonetic: '額拉姆 / 珀姿宣 / 賽克斯 洛格' },
      { word: 'Manual Mode / Initial', translation: '手動模式／原點復歸', phonetic: '麥紐歐莫德 / 伊尼修' },
      { word: 'Stop Load / Lot End', translation: '停止進料清線／結批', phonetic: '斯塔普洛德 / 拉特恩德' },
      { word: 'Sucker Manager / Golden Sample', translation: '吸嘴管理／黃金標準樣本', phonetic: '薩克麥尼居爾 / 勾登散婆' },
      { word: 'Insp Result Map', translation: '檢測結果圖 (OK/NG 分佈)', phonetic: '因斯佩 瑞造特 麥普' },
      { word: 'No Wafer → End Process', translation: '製程狀態五階段流程', phonetic: '諾威佛 → 恩德普羅賽斯' },
      { word: 'Tuning Light / Inspection Teach', translation: '調整光源／檢測教導', phonetic: '圖寧賴特 / 因斯佩克宣替取' },
      { word: 'Substrate / C4 Bump / Underfill', translation: '基板／錫球／底膠檢測', phonetic: '薩布斯吹特 / 西佛棒普 / 安德菲爾' },
      { word: 'OCV / OCR Inspection', translation: '字元檢測驗證／字元辨識讀取', phonetic: '歐西威 / 歐西阿' },
      { word: 'Die Jump Recipe / Pre Jump Sensor', translation: '跳晶粒配方／跳料前感測器', phonetic: '戴醬普瑞瑟批 / 普瑞醬普森瑟' }
    ],
    quizQuestions: [
      {
        id: 'q-aoi-1',
        question: '當機台各站動作變慢、需要排查 Cycle Time 耗時瓶頸時，應優先調閱哪一份系統紀錄？',
        options: ['Timer Log', 'Login Log', 'Button Log', 'Teach Log'],
        correctAnswerIndex: 0,
        explanation: 'Timer Log（計時器紀錄）專門記錄各站別動作週期（Cycle Time）與耗時，適合排查產能變慢問題。'
      },
      {
        id: 'q-aoi-2',
        question: '機台五階段製程狀態（Process State）的正確順序為何？',
        options: [
          'No Wafer → No Process → Wait Process → Processing → End Process',
          'Wait Process → No Wafer → Processing → No Process → End Process',
          'No Process → Processing → Wait Process → End Process → No Wafer',
          'Processing → End Process → Wait Process → No Wafer → No Process'
        ],
        correctAnswerIndex: 0,
        explanation: '標準 5 階段依序為：No Wafer（無料）→ No Process（已進料未開工）→ Wait Process（就緒等待）→ Processing（檢測中）→ End Process（結束準備下料）。'
      },
      {
        id: 'q-aoi-3',
        question: '光學檢測項目中，用來「讀取並辨識」產品表面英數字批號內容的是哪一項？',
        options: ['OCR Inspection', 'OCV Inspection', 'Underfill Inspection', 'Lid Inspection'],
        correctAnswerIndex: 0,
        explanation: 'OCR（Optical Character Recognition）負責辨識並讀取英數字批號；OCV（Verification）則側重驗證印刷品質清晰度。'
      }
    ]
  },
  {
    id: 'art-aoi-logs-guide',
    title: '【AOI 實戰講解一】系統 Log 紀錄 17 項分類查修心法：從 Alarm 到 SECS 通訊一次定位',
    category: '機台排除',
    readTime: '4 分鐘',
    publishDate: '2026 年 AOI 專題講解',
    summary: '依照「異常警報、光學檢測、機構動作、操作系統、通訊與上下料控制端」五大分類，逐一講解 17 份 AOI 查修日誌的實際使用時機與排查順序。',
    contentSections: [
      {
        id: 'sec-aoilog-1',
        englishText: 'Check the alarm log and auto focus log.',
        chineseTranslation: '機台跳機或影像失焦時，第一步看 Alarm Log（跳機時間點與錯誤碼），影像模糊則追 Auto Focus Log（自動對焦高度變化）與 AOI Analysis（瑕疵判定數據）。',
        phonetic: '【 切-克 ｜ 惹 ｜ 額拉姆 洛格 ｜ 安德 ｜ 歐托 佛克斯 洛格 】',
        svoBreakdown: 'Check (動) + alarm log and auto focus log (異常與對焦日誌)'
      },
      {
        id: 'sec-aoilog-2',
        englishText: 'Review motion roller, position, and jump die logs.',
        chineseTranslation: '機構傳送卡料查 Motion Roller Log（運動滾輪），懷疑馬達抓偏查 Position Log（XYZ 三軸座標），跳檢異常則核對 Jump Die Log（跳晶粒座標）。',
        phonetic: '【 瑞維優 ｜ 莫宣羅勒、婆姿宣、醬普戴 洛格 】',
        svoBreakdown: 'Review (動) + mechanical movement logs (三大機構動作日誌)'
      },
      {
        id: 'sec-aoilog-3',
        englishText: 'Trace button, login, teach, and timer logs.',
        chineseTranslation: '操作軌跡四寶：Button Log（按鈕點擊）、Login Log（帳號登入權限）、Teach Log（參數點位修改）與 Timer-Log（各站 Cycle Time 耗時分析），另搭配 Process / Machine / System Log 掌握整批與軟體底層狀態。',
        phonetic: '【 吹斯 ｜ 巴頓、洛格因、替取、太默 洛格 】',
        svoBreakdown: 'Trace (動) + operation and cycle logs (操作與計時日誌)'
      },
      {
        id: 'sec-aoilog-4',
        englishText: 'Verify SECS log, loader PC, and unloader PC.',
        chineseTranslation: '自動化派工與回傳異常時，查 SECS Log（CIM/MES 通訊封包），並分段確認上料端 AI 運算主機（Loader Controller）與下料端通訊主機（Unloader Controller）紀錄。',
        phonetic: '【 威瑞法依 ｜ 賽克斯 洛格 ｜ 羅德與安羅德主機 】',
        svoBreakdown: 'Verify (動) + SECS log and host controllers (通訊與上下料控制端)'
      }
    ],
    keyVocab: [
      { word: 'Alarm Log / Auto Focus Log', translation: '警報紀錄／自動對焦紀錄', phonetic: '額拉姆 / 歐托佛克斯 洛格' },
      { word: 'Motion Roller / Position Log', translation: '運動滾輪紀錄／XYZ位置紀錄', phonetic: '莫宣羅勒 / 婆姿宣 洛格' },
      { word: 'Teach Log / Timer-Log', translation: '教導紀錄／週期計時器紀錄', phonetic: '替取 / 太默 洛格' },
      { word: 'SECS Log / Loader & Unloader PC', translation: 'SECS通訊紀錄／上下料控制主機', phonetic: '賽克斯 洛格 / 羅德安羅德' }
    ],
    quizQuestions: [
      {
        id: 'q-aoilog-1',
        question: '要追蹤「某位工程師何時修改過教導點位參數」，應交叉比對哪兩份 Log？',
        options: ['Login Log 與 Teach Log', 'Jump Die Log 與 Timer-Log', 'Motion Roller Log 與 SECS Log', 'Auto Focus Log 與 Button Log'],
        correctAnswerIndex: 0,
        explanation: 'Login Log 記錄不同權限帳號登入時間，Teach Log 記錄參數教導與點位修改的歷史軌跡。'
      }
    ]
  },
  {
    id: 'art-aoi-ui-secs-guide',
    title: '【AOI 實戰講解二】機台主介面控制與 SECS/CIM 五階段製程狀態完整解析',
    category: '高頻交接',
    readTime: '4 分鐘',
    publishDate: '2026 年 AOI 專題講解',
    summary: '深入講解 7 大主選單、運作控制鈕、三大專用管理功能（Sucker Manager / Die Jump Recipe / Golden Sample），以及標準 5 階段 PLC 製程狀態流程。',
    contentSections: [
      {
        id: 'sec-aoiui-1',
        englishText: 'Use manual mode, then run initial.',
        chineseTranslation: '日常監控在 Operation 畫面；調機單動馬達、氣缸與吸嘴請切 Manual Mode；參數設定分 Hardware Setup（相機光源馬達）與 Software Setup（存檔路徑功能）；排除異常後執行 Initial（原點復歸）。',
        phonetic: '【 優斯 ｜ 曼紐歐 莫德 ｜ 潤 伊尼修 】',
        svoBreakdown: 'Use (動) + manual mode (手動調機) + run initial (原點復歸)'
      },
      {
        id: 'sec-aoiui-2',
        englishText: 'Press stop load before lot end.',
        chineseTranslation: '清線交接標準順序：先按 Stop Load（停止進料，讓機內剩餘料跑完），待進入 End Process 再執行 Lot End（結批）；並定期透過 Sucker Manager（吸嘴壽命）、Die Jump Recipe（跳晶粒配方）與 Golden Sample（黃金標準樣本）維持準確度。',
        phonetic: '【 普瑞斯 ｜ 斯塔普 洛德 ｜ 比佛 ｜ 拉特 恩德 】',
        svoBreakdown: 'Press (動) + stop load (停止進料) + lot end (結批)'
      },
      {
        id: 'sec-aoiui-3',
        englishText: 'Follow the five standard process states.',
        chineseTranslation: '機台五態標準順序：1. No Wafer（無料件）→ 2. No Process（已進料未開工）→ 3. Wait Process（就緒等待開始）→ 4. Processing（檢測製程中）→ 5. End Process（製程結束準備下料）。',
        phonetic: '【 發羅 ｜ 惹 ｜ 法依夫 普羅賽斯 斯泰茨 】',
        svoBreakdown: 'Follow (動) + five process states (五階段製程狀態)'
      },
      {
        id: 'sec-aoiui-4',
        englishText: 'Check present, placement, and remote state.',
        chineseTranslation: '自動化上線前必查：PRESENT（在席）與 PLACEMENT（到位）、Insp Result Map（整片 OK/NG 結果圖）、EC Count BGA（封裝元件計數）、Super User / Tool Sign Off（簽核驗收），並確認 Control State 為 Remote（遠端派工模式）。',
        phonetic: '【 切-克 ｜ 普瑞森特、普雷斯門特 ｜ 瑞莫特 斯泰特 】',
        svoBreakdown: 'Check (動) + handover signals and remote state (在席到位與遠端連線)'
      }
    ],
    keyVocab: [
      { word: 'Operation / Manual Mode', translation: '操作主畫面／手動模式', phonetic: '阿婆瑞宣 / 曼紐歐莫德' },
      { word: 'Sucker Manager / Golden Sample', translation: '吸嘴管理／黃金標準樣本', phonetic: '薩克麥尼居爾 / 勾登散婆' },
      { word: 'PRESENT / PLACEMENT', translation: '在席偵測／放置到位', phonetic: '普瑞森特 / 普雷斯門特' },
      { word: 'Control State (Remote)', translation: '遠端連線自動派工模式', phonetic: '康綽斯泰特 瑞莫特' }
    ],
    quizQuestions: [
      {
        id: 'q-aoiui-1',
        question: '機台已完成校正，準備交回工廠主機自動派工時，Control State 必須確認為何種模式？',
        options: ['Remote（遠端連線模式）', 'Manual Mode（手動模式）', 'No Process（尚未開工）', 'Stop Load（停止進料）'],
        correctAnswerIndex: 0,
        explanation: 'Control State (Remote) 代表遠端連線模式，由工廠主機自動派工與控制。'
      }
    ]
  },
  {
    id: 'art-aoi-optical-stations',
    title: '【AOI 實戰講解三】調機 10 大基礎操作與 10 大光學檢測站別（含 OCV vs OCR 辨析）',
    category: '無塵室心法',
    readTime: '5 分鐘',
    publishDate: '2026 年 AOI 專題講解',
    summary: '由淺入深解析 Pre Jump Sensor、JIG 板、Tuning Light、Align、Layout Transfer 到 Substrate、C4 Bump、Die、Underfill、PC、Lid、OCV/OCR 與 Cu Pad 十大檢測站別。',
    contentSections: [
      {
        id: 'sec-aoiopt-1',
        englishText: 'Place the JIG board and tune the light.',
        chineseTranslation: '調機前置四步：確認 Pre Jump Sensor（跳料前感測器）防呆、放入 JIG 板（校正視野與水平治具）、執行 Tuning Light（調整同軸／環形／背光亮度與均勻度）與 Inspection Teach（框選檢測區域與灰階公差）。',
        phonetic: '【 普雷斯 ｜ 吉格 博德 ｜ 圖恩 惹 賴特 】',
        svoBreakdown: 'Place (動) + JIG board (治具板) + tune light (調整光源)'
      },
      {
        id: 'sec-aoiopt-2',
        englishText: 'Align the layout and scan the 2D code.',
        chineseTranslation: '進料對位四關鍵：以基準點（Mark）做 Align（影像定位）、核對 Layout（行列排列模板）與 Layout Transfer（CAD/Map 轉檔）、啟用 Detect Empty（空盤空晶粒偵測），並讀取 2D Code（Data Matrix / QR Code）追蹤履歷。',
        phonetic: '【 額賴恩 ｜ 雷奧特 ｜ 斯干 兔迪 扣得 】',
        svoBreakdown: 'Align (動) + layout (模板對位) + scan 2D code (掃碼追蹤)'
      },
      {
        id: 'sec-aoiopt-3',
        englishText: 'Check substrate, C4 bump, die, and underfill.',
        chineseTranslation: '前段載板與晶片檢測：Substrate（載板刮傷髒污線路）、C4 Bump（覆晶錫球有無大小共面度）、Die（單晶粒崩角 Chipping 與裂痕 Crack）、Couple Die（多晶粒相對位置）以及 Underfill（底膠溢膠、爬膠與氣泡）。',
        phonetic: '【 切-克 ｜ 薩布斯吹特、西佛棒普、戴、安德菲爾 】',
        svoBreakdown: 'Check (動) + substrate, bump, die, and underfill (載板錫球晶粒底膠)'
      },
      {
        id: 'sec-aoiopt-4',
        englishText: 'Inspect passive components, lid, OCV, OCR, and Cu pad.',
        chineseTranslation: '後段元件與字元檢測：PC Inspection（電容電阻等被動元件缺件立碑偏移）、Lid（頂部散熱片平整貼合）、OCV（驗證雷雕文字清晰無缺角）、OCR（讀取辨識英數字批號）與 CU Pad（銅接墊氧化缺損）。',
        phonetic: '【 因斯佩克特 ｜ 批西、利德、歐西威、歐西阿、卡珀派德 】',
        svoBreakdown: 'Inspect (動) + PC, lid, OCV, OCR, and Cu pad (元件散熱字元銅墊)'
      }
    ],
    keyVocab: [
      { word: 'Pre Jump Sensor / JIG Board', translation: '跳料前感測器／校正治具板', phonetic: '普瑞醬普森瑟 / 吉格博德' },
      { word: 'Align / Layout Transfer', translation: '基準點定位／CAD模板轉換', phonetic: '額賴恩 / 雷奧特傳斯佛' },
      { word: 'Underfill / PC Inspection', translation: '底膠檢測／被動元件檢測', phonetic: '安德菲爾 / 批西檢測' },
      { word: 'OCV / OCR / CU Pad', translation: '字元品質驗證／字元辨識／銅墊', phonetic: '歐西威 / 歐西阿 / 卡珀派德' }
    ],
    quizQuestions: [
      {
        id: 'q-aoiopt-1',
        question: '要檢查晶片底部填充膠是否有溢膠超標、爬膠不足或氣泡缺膠，對應哪一個檢測項目？',
        options: ['Underfill Inspection', 'Lid Inspection', 'Substrate Inspection', 'C4 Bump Inspection'],
        correctAnswerIndex: 0,
        explanation: 'Underfill Inspection（底膠檢測）專門檢查晶片底部填充膠的溢膠範圍、爬膠高度與氣泡缺膠。'
      }
    ]
  },
  {
    id: 'art-1',
    title: '【無塵室交接心法】如何用 3 句 SVO 直覺英文回覆值班主管機台 Alarm？',
    category: '高頻交接',
    readTime: '3 分鐘',
    publishDate: '2026 年第 32 週實戰週報',
    summary: '當無塵室警報聲大作，值班主管或資深設備工程師趕到機台前時，掌握 SVO 國小語序拆解法能讓你在 10 秒內用超短句清楚交代進度。',
    contentSections: [
      {
        id: 'sec-1-1',
        englishText: 'I check the code.',
        chineseTranslation: '我檢查錯誤代碼。',
        phonetic: '【 愛 ｜ 切-克 ｜ 德 ｜ 扣-德 】',
        svoBreakdown: 'I (主) + check (動) + the code (名)'
      },
      {
        id: 'sec-1-2',
        englishText: 'We calibrate the sensor.',
        chineseTranslation: '我們校正這個感應器。',
        phonetic: '【 威 ｜ 柯-愛-利-伯-瑞-特 ｜ 德 ｜ 山-瑟 】',
        svoBreakdown: 'We (主) + calibrate (動) + the sensor (名)'
      },
      {
        id: 'sec-1-3',
        englishText: 'He resets the module.',
        chineseTranslation: '他重設這個模組。',
        phonetic: '【 嘻 ｜ 瑞-賽-特-斯 ｜ 德 ｜ 模-組 】',
        svoBreakdown: 'He (主) + resets (動) + the module (名)'
      }
    ],
    keyVocab: [
      { word: 'Check code', translation: '檢查代碼', phonetic: '切克 扣德' },
      { word: 'Calibrate', translation: '校正 / 標定', phonetic: '凱利布瑞特' },
      { word: 'Sensor', translation: '感應器', phonetic: '山瑟' },
      { word: 'Reset module', translation: '重設模組', phonetic: '瑞賽特 模組' }
    ],
    quizQuestions: [
      {
        id: 'q-1-1',
        question: '「I check the code」這句話的 [動作 Verb] 是哪一個字？',
        options: ['I', 'check', 'the', 'code'],
        correctAnswerIndex: 1,
        explanation: 'check 為動詞「檢查」，在此扮演句子最關鍵的動作核心。'
      },
      {
        id: 'q-1-2',
        question: '無塵室中當要表達「校正感應器」時，最適當的工程動詞是？',
        options: ['calibrate', 'eat', 'sleep', 'download'],
        correctAnswerIndex: 0,
        explanation: 'calibrate 為科技業校正、調整量測工具的標準專業術語。'
      }
    ]
  },
  {
    id: 'art-2',
    title: '【歲修特刊】乾式真空幫浦更換與上鎖掛牌工安程序雙語標準 SOP',
    category: '機台排除',
    readTime: '4 分鐘',
    publishDate: '2026 年最新晶圓指南',
    summary: '歲修保養期間，工安上鎖掛牌與真空幫浦更換是最高風險項目。本篇拆解必備極簡 4 字口說短句。',
    contentSections: [
      {
        id: 'sec-2-1',
        englishText: 'You lock the breaker.',
        chineseTranslation: '你鎖上電源斷路器。',
        phonetic: '【 優 ｜ 樂-克 ｜ 德 ｜ 瑞-克 】',
        svoBreakdown: 'You (主) + lock (動) + the breaker (名)'
      },
      {
        id: 'sec-2-2',
        englishText: 'We replace the pump.',
        chineseTranslation: '我們更換這個幫浦。',
        phonetic: '【 威 ｜ 瑞-普-雷-斯 ｜ 德 ｜ 胖-普 】',
        svoBreakdown: 'We (主) + replace (動) + the pump (名)'
      }
    ],
    keyVocab: [
      { word: 'Breaker', translation: '電源斷路器', phonetic: '瑞克' },
      { word: 'Lock', translation: '上鎖 / 鎖定', phonetic: '樂克' },
      { word: 'Pump', translation: '真空幫浦', phonetic: '胖普' },
      { word: 'Replace', translation: '更換', phonetic: '瑞普雷斯' }
    ],
    quizQuestions: [
      {
        id: 'q-2-1',
        question: '工安上 Lockout-Tagout 指的是什麼程序？',
        options: ['鎖定與掛牌斷電', '機台放片速測', '晶圓清潔程序', '下班簽到'],
        correctAnswerIndex: 0,
        explanation: 'Lockout-Tagout 是進入任何危險設備前上鎖掛牌的強制工安程序。'
      }
    ]
  },
  {
    id: 'art-3',
    title: '【自動化特刊】晶圓廠無塵室自動化搬運系統英語詞彙大解密',
    category: '晶圓趨勢',
    readTime: '3 分鐘',
    publishDate: '2026 年前沿晶圓技術',
    summary: '空中天車與自動化物料搬運系統構成了晶圓廠無塵室自動化運轉的血脈。學習如何用極簡英文描述天車異常狀況。',
    contentSections: [
      {
        id: 'sec-3-1',
        englishText: 'The robot stops here.',
        chineseTranslation: '天車搬運車在此停止。',
        phonetic: '【 德 ｜ 羅-伯 ｜ 斯搭普斯 ｜ 嘻-爾 】',
        svoBreakdown: 'The robot (主) + stops (動) + here (橋)'
      },
      {
        id: 'sec-3-2',
        englishText: 'I check the track.',
        chineseTranslation: '我檢查這個軌道。',
        phonetic: '【 愛 ｜ 切-克 ｜ 德 ｜ 揣-克 】',
        svoBreakdown: 'I (主) + check (動) + the track (名)'
      }
    ],
    keyVocab: [
      { word: 'Robot', translation: '搬運車 / 機器人', phonetic: '羅伯' },
      { word: 'Check track', translation: '檢查軌道', phonetic: '切克 揣克' }
    ],
    quizQuestions: [
      {
        id: 'q-3-1',
        question: '「I check the track」中的 [東西/部位] 是？',
        options: ['check', 'the track', 'I', 'stops'],
        correctAnswerIndex: 1,
        explanation: 'the track 為被檢查的名詞受詞。'
      }
    ]
  },
  {
    id: 'art-4',
    title: '【MFC 氣體控制校正】高純氮氣與反應氣體流量異常雙語對談 SOP',
    category: '機台排除',
    readTime: '3 分鐘',
    publishDate: '2026 年晶圓廠設備專題',
    summary: '質量流量控制器控制製程氣體進氣量。學習 2 句超極簡句向工程團隊描述校正程序。',
    contentSections: [
      {
        id: 'sec-4-1',
        englishText: 'We test the valve.',
        chineseTranslation: '我們測試這個閥門。',
        phonetic: '【 威 ｜ 泰-絲-特 ｜ 德 ｜ 閥-爾-夫 】',
        svoBreakdown: 'We (主) + test (動) + the valve (名)'
      },
      {
        id: 'sec-4-2',
        englishText: 'I check the gas.',
        chineseTranslation: '我檢查這個氣體。',
        phonetic: '【 愛 ｜ 切-克 ｜ 德 ｜ 蓋-斯 】',
        svoBreakdown: 'I (主) + check (動) + the gas (名)'
      }
    ],
    keyVocab: [
      { word: 'Valve', translation: '閥門', phonetic: '閥爾夫' },
      { word: 'Gas', translation: '氣體', phonetic: '蓋斯' }
    ],
    quizQuestions: [
      {
        id: 'q-4-1',
        question: '「We test the valve」中的動詞 test 中文含意是？',
        options: ['破壞', '測試 / 檢驗', '忽視', '複製'],
        correctAnswerIndex: 1,
        explanation: 'test 為檢測與測試數值的專業動詞。'
      }
    ]
  },
  {
    id: 'art-5',
    title: '【真空腔體壓差與 Leak Test】氦氣測漏與真空度下降標準語序雙語心法',
    category: '無塵室心法',
    readTime: '4 分鐘',
    publishDate: '2026 年無塵室實戰精選',
    summary: 'Chamber 真空度無法下降時，通常涉及 O-ring 劣化或測漏。學習用 2 句極簡超短句向團隊通報進度。',
    contentSections: [
      {
        id: 'sec-5-1',
        englishText: 'I test the chamber.',
        chineseTranslation: '我測試這個腔體。',
        phonetic: '【 愛 ｜ 泰-絲-特 ｜ 德 ｜ 切-姆-伯 】',
        svoBreakdown: 'I (主) + test (動) + the chamber (名)'
      },
      {
        id: 'sec-5-2',
        englishText: 'He replaces the seal.',
        chineseTranslation: '他更換密封圈。',
        phonetic: '【 嘻 ｜ 瑞-普-雷-斯 ｜ 德 ｜ 斯-爾 】',
        svoBreakdown: 'He (主) + replaces (動) + the seal (名)'
      }
    ],
    keyVocab: [
      { word: 'Chamber', translation: '真空腔體', phonetic: '切姆伯' },
      { word: 'Seal', translation: '密封環 / 封圈', phonetic: '斯爾' }
    ],
    quizQuestions: [
      {
        id: 'q-5-1',
        question: '「I test the chamber」這句話的主角是誰？',
        options: ['the chamber', 'I', 'test', 'leak'],
        correctAnswerIndex: 1,
        explanation: 'I 為執行該動作的主角發起人。'
      }
    ]
  },
  {
    id: 'art-6',
    title: '【EUV 微影極紫外光曝光】雷射對焦與光罩 Reticle 異常應變英文指南',
    category: '週報導讀',
    readTime: '4 分鐘',
    publishDate: '2026 年第 33 週技術特刊',
    summary: '極紫外光曝光機台在高精度對焦與光罩傳送時，如何用 SVO 極短句與資深設備工程師無縫溝通對齊狀態。',
    contentSections: [
      {
        id: 'sec-6-1',
        englishText: 'I align the laser.',
        chineseTranslation: '我對準雷射光束。',
        phonetic: '【 愛 ｜ 額-賴-恩 ｜ 德 ｜ 雷-澤 】',
        svoBreakdown: 'I (主) + align (動) + the laser (名)'
      },
      {
        id: 'sec-6-2',
        englishText: 'We clamp the reticle.',
        chineseTranslation: '我們夾緊光罩片。',
        phonetic: '【 威 ｜ 克-藍-普 ｜ 德 ｜ 瑞-提-扣 】',
        svoBreakdown: 'We (主) + clamp (動) + the reticle (名)'
      }
    ],
    keyVocab: [
      { word: 'Laser', translation: '雷射光束', phonetic: '雷澤' },
      { word: 'Reticle', translation: '光罩片 / 光罩載具', phonetic: '瑞提扣' },
      { word: 'Align', translation: '對準 / 校直', phonetic: '額賴恩' },
      { word: 'Clamp', translation: '夾持 / 夾緊', phonetic: '克藍普' }
    ],
    quizQuestions: [
      {
        id: 'q-6-1',
        question: '「We clamp the reticle」中的 reticle 在微影製程中是指什麼？',
        options: ['光罩片', '冷卻水管', '天花板天車', '螺絲起子'],
        correctAnswerIndex: 0,
        explanation: 'Reticle 為微影曝光製程專用的高精密電路光罩載具。'
      }
    ]
  },
  {
    id: 'art-7',
    title: '【CMP 研磨與平坦化】研磨液 Slurry 流量與拋光墊更換即時回報雙語指南',
    category: '機台排除',
    readTime: '3 分鐘',
    publishDate: '2026 年晶圓平坦化精選',
    summary: '化學機械研磨頭壓力與漿料流量波動時，現場設備與製程工程師的交接溝通金句。',
    contentSections: [
      {
        id: 'sec-7-1',
        englishText: 'We replace the pad.',
        chineseTranslation: '我們更換研磨墊。',
        phonetic: '【 威 ｜ 瑞-普-雷-斯 ｜ 德 ｜ 拍-德 】',
        svoBreakdown: 'We (主) + replace (動) + the pad (名)'
      },
      {
        id: 'sec-7-2',
        englishText: 'I dispense the slurry.',
        chineseTranslation: '我分配供給研磨液。',
        phonetic: '【 愛 ｜ 迪-斯-噴-斯 ｜ 德 ｜ 斯-勒-瑞 】',
        svoBreakdown: 'I (主) + dispense (動) + the slurry (名)'
      }
    ],
    keyVocab: [
      { word: 'Pad', translation: '研磨拋光墊', phonetic: '拍德' },
      { word: 'Slurry', translation: '研磨液 / 漿料', phonetic: '斯勒瑞' },
      { word: 'Dispense', translation: '分配 / 供給', phonetic: '迪斯噴斯' }
    ],
    quizQuestions: [
      {
        id: 'q-7-1',
        question: '「I dispense the slurry」中 dispense 的核心動作意思是？',
        options: ['分配 / 滴出供給', '銷毀', '重設電源', '擦拭外殼'],
        correctAnswerIndex: 0,
        explanation: 'dispense 在半導體液體/漿料系統中代表精準分配給料。'
      }
    ]
  }
];
