import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  X,
  Headphones,
  Brain,
  Mic,
  Layers,
  Volume2,
  BookOpen,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import { speakSingleEnglishWord, beginSpeechSession, isSpeechSessionActive } from '../utils/speech';
import { playClickSound } from '../utils/audioEffects';

interface BeginnerGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  speechSpeed?: number;
}

const KK_BATCH_1_FREE = [
  { sym: '/p/', ex: 'pump', zh: '幫浦' },
  { sym: '/b/', ex: 'board', zh: '治具板' },
  { sym: '/t/', ex: 'test', zh: '測試' },
  { sym: '/d/', ex: 'die', zh: '晶粒' },
  { sym: '/k/', ex: 'code', zh: '代碼' },
  { sym: '/g/', ex: 'gas', zh: '氣體' },
  { sym: '/f/', ex: 'filter', zh: '濾網' },
  { sym: '/v/', ex: 'valve', zh: '閥門' },
  { sym: '/s/', ex: 'sensor', zh: '感測器' },
  { sym: '/z/', ex: 'zero', zh: '歸零' },
  { sym: '/m/', ex: 'motor', zh: '馬達' },
  { sym: '/n/', ex: 'nozzle', zh: '吸嘴' },
  { sym: '/l/', ex: 'light', zh: '光源' },
  { sym: '/r/', ex: 'ready', zh: '就緒' },
  { sym: '/w/', ex: 'wafer', zh: '晶圓' },
  { sym: '/h/', ex: 'heater', zh: '加熱器' },
];

const KK_BATCH_2_TRAPS = [
  { sym: '/i/', trap: '念長音「衣」，不是短音「一」', ex: 'leak', zh: '洩漏 [lik]' },
  { sym: '/e/', trap: '念字母 A 的音（ㄟ），不是「欸」', ex: 'wafer', zh: '晶圓 [ˈwefɚ]' },
  { sym: '/o/', trap: '念字母 O 的音（ㄡ），嘴唇圓起來', ex: 'code', zh: '代碼 [kod]' },
  { sym: '/u/', trap: '念「屋」長音，不是「阿」', ex: 'tune', zh: '調校 [tun]' },
  { sym: '/ɑ/', trap: '大口「阿」音（像醫生檢查喉嚨）', ex: 'lot', zh: '批號 [lɑt]' },
  { sym: '/j/', trap: '念「伊」滑音（英文 Y 的音），不是 J！', ex: 'yield', zh: '良率 [jild]' },
];

const KK_BATCH_3_NEW = [
  { sym: '/ɪ/', hint: '短促「衣」', ex: 'jig', zh: '治具 [dʒɪg]' },
  { sym: '/ɛ/', hint: '嘴張一點「欸」', ex: 'ready', zh: '就緒 [ˈrɛdi]' },
  { sym: '/æ/', hint: '蝴蝶音大口「唉」', ex: 'vacuum', zh: '真空 [ˈvækjuəm]' },
  { sym: '/ʌ/', hint: '輕鬆短「阿」', ex: 'jump', zh: '跳晶 [dʒʌmp]' },
  { sym: '/ə/', hint: '輕聲「額」', ex: 'align', zh: '對準 [əˈlaɪn]' },
  { sym: '/ɚ/', hint: '捲舌「兒」', ex: 'sensor', zh: '感測器 [ˈsɛnsɚ]' },
  { sym: '/ɝ/', hint: '重音捲舌「兒」', ex: 'purge', zh: '吹掃 [pɝdʒ]' },
  { sym: '/ɔ/', hint: '圓唇「歐」', ex: 'board', zh: '機板 [bɔrd]' },
  { sym: '/ʊ/', hint: '短促「烏」', ex: 'good', zh: '正常 [gʊd]' },
  { sym: '/aɪ/', hint: '「愛」', ex: 'light', zh: '光源 [laɪt]' },
  { sym: '/aʊ/', hint: '「奧」', ex: 'count', zh: '計數 [kaʊnt]' },
  { sym: '/ɔɪ/', hint: '「歐衣」', ex: 'oil', zh: '機油 [ɔɪl]' },
  { sym: '/θ/', hint: '咬舌無聲「嘶」', ex: 'threshold', zh: '門檻值' },
  { sym: '/ð/', hint: '咬舌震動「茲」', ex: 'the', zh: '這個 [ðə]' },
  { sym: '/ʃ/', hint: '噓聲「西」', ex: 'shift', zh: '輪班 [ʃɪft]' },
  { sym: '/ʒ/', hint: '震動「日」', ex: 'measure', zh: '量測 [ˈmɛʒɚ]' },
  { sym: '/tʃ/', hint: '「去 / 切」', ex: 'chamber', zh: '腔體 [ˈtʃembɚ]' },
  { sym: '/dʒ/', hint: '「居 / 醬」', ex: 'gauge', zh: '壓力計 [gedʒ]' },
  { sym: '/ŋ/', hint: '鼻音「嗯」', ex: 'ring', zh: 'O型環 [rɪŋ]' },
];

export const BeginnerGuideModal: React.FC<BeginnerGuideModalProps> = ({
  isOpen,
  onClose,
  speechSpeed = 0.85,
}) => {
  const [activeSection, setActiveSection] = useState<'method' | 'kk'>('method');
  const [playingSym, setPlayingSym] = useState<string | null>(null);
  const clearTimerRef = useRef<number | null>(null);

  const handlePlayKkSample = (sym: string, exampleWord: string) => {
    playClickSound();
    const sid = beginSpeechSession();
    setPlayingSym(sym);
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
    }
    clearTimerRef.current = window.setTimeout(() => {
      if (isSpeechSessionActive(sid)) {
        setPlayingSym((curr) => (curr === sym ? null : curr));
      }
    }, 1200);

    speakSingleEnglishWord(exampleWord, speechSpeed, () => {
      if (isSpeechSessionActive(sid)) {
        if (clearTimerRef.current !== null) {
          window.clearTimeout(clearTimerRef.current);
          clearTimerRef.current = null;
        }
        setPlayingSym((curr) => (curr === sym ? null : curr));
      }
    });
  };

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setPlayingSym(null);
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const renderSoundWave = () => (
    <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
      <span className="w-[2.5px] h-2 bg-amber-300 rounded-full motion-safe:animate-pulse" />
      <span className="w-[2.5px] h-3 bg-amber-400 rounded-full motion-safe:animate-bounce" />
      <span className="w-[2.5px] h-1.5 bg-amber-300 rounded-full motion-safe:animate-pulse" />
    </span>
  );

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="30 秒新手懂學指南與 KK 三批速查表"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14 }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-950 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                30 秒新手懂學指南 · KK 音標三批速查表
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                零基礎成人專用：回音法節奏 + 諧音退場路線 + 點擊即可聽晶圓廠例字
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="關閉新手指南"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>關閉</span>
          </button>
        </div>

        {/* Section Switcher */}
        <div className="px-4 pt-3 pb-2 bg-slate-950 border-b border-slate-800/80 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setActiveSection('method');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-black transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                activeSection === 'method'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>30 秒學法（回音法 + 諧音退場）</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setActiveSection('kk');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-black transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                activeSection === 'kk'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>成人 KK 三批速記表（點擊試聽）</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeSection === 'method' ? (
            <>
              {/* Card 1: 史嘉琳回音法 3 步驟 */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-black">
                      核心心法 1
                    </span>
                    <h3 className="text-sm font-black text-white">
                      史嘉琳「回音法」3 步驟（每天只要 10–15 分鐘）
                    </h3>
                  </div>
                  <span className="text-[11px] font-bold text-rose-300 bg-rose-500/10 border border-rose-500/30 px-2 py-0.5 rounded-md">
                    切忌搶唸！一定要留空白
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 border-l-2 border-l-amber-400 space-y-1">
                    <div className="flex items-center gap-1.5 text-amber-300 text-xs font-black">
                      <Headphones className="w-4 h-4 shrink-0" />
                      <span>1. 專心聽完 1 句</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      先不開口、不急著跟。完整把整句的語調起伏、重音節（大寫粗體）聽進耳朵。
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 border-l-2 border-l-cyan-400 space-y-1">
                    <div className="flex items-center gap-1.5 text-cyan-300 text-xs font-black">
                      <Brain className="w-4 h-4 shrink-0" />
                      <span>2. 靜音停頓 2–3 秒</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      安靜 2–3 秒，讓剛才的母語聲音在腦中像「回音」一樣自動重播一遍。
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 border-l-2 border-l-emerald-400 space-y-1">
                    <div className="flex items-center gap-1.5 text-emerald-300 text-xs font-black">
                      <Mic className="w-4 h-4 shrink-0" />
                      <span>3. 大聲模仿唸出</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      照著腦中的回音直接模仿出來，再用口語跟讀「錄音 A/B 對照」聽聽哪裡不同。
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 2: 諧音退場路線 */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[11px] font-black">
                    核心心法 2
                  </span>
                  <h3 className="text-sm font-black text-white">
                    三階段「諧音退場路線」——善用上方標註切換器
                  </h3>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  中文諧音是幫零基礎「第一天敢開口」的輔助輪，熟了之後一定要逐步拿掉輔助輪，才能真正聽懂外國原廠工程師說話：
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-950 border border-amber-400/30 space-y-1">
                    <div className="text-[11px] font-mono font-black text-amber-300">第 1 週 · 破冰開口</div>
                    <div className="text-sm font-black text-white">新手全開</div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      同時看 KK + 注音 + 諧音，搭配 0.7x 慢讀把每個字順利唸出口。
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-cyan-400/30 space-y-1">
                    <div className="text-[11px] font-mono font-black text-cyan-300">聽熟 3 遍後 · 校正口音</div>
                    <div className="text-sm font-black text-white">進階 KK</div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      關掉中文諧音，只留 KK 音標與重音節，避免台式腔調定型。
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-emerald-400/30 space-y-1">
                    <div className="text-[11px] font-mono font-black text-emerald-300">最後階段 · 現場反射</div>
                    <div className="text-sm font-black text-white">實戰裸讀</div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      純英文直接看字念句（忘記的單字才點擊看提示），練出無塵室耳朵反射！
                    </p>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setActiveSection('kk');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer transition-colors"
                  >
                    <span>看 KK 三批速記表（其實只要背 19 個！）</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Batch 1: 16 Free */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <h3 className="text-sm font-black text-white">
                      第 1 批：16 個「與英文字母同音」免背清單
                    </h3>
                  </div>
                  <span className="text-[11px] text-emerald-300 font-mono">看字母就會念 · 點字試聽</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {KK_BATCH_1_FREE.map((item) => {
                    const isPlayingItem = playingSym === item.sym;
                    return (
                      <button
                        key={item.sym}
                        type="button"
                        onClick={() => handlePlayKkSample(item.sym, item.ex)}
                        className={`px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-1.5 cursor-pointer transition-all duration-150 active:scale-[0.98] ${
                          isPlayingItem
                            ? 'bg-amber-400/15 border border-amber-400 ring-1 ring-amber-400/50 shadow-md shadow-amber-500/15'
                            : 'bg-[#0B1120] hover:bg-slate-800 border border-slate-800 hover:border-amber-400/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`font-mono text-xs font-black ${isPlayingItem ? 'text-amber-300' : 'text-emerald-300'}`}>
                              {item.sym}
                            </span>
                            {isPlayingItem && (
                              <span className="text-[10px] font-bold text-amber-300">朗讀中</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-200 font-bold truncate">
                            {item.ex} <span className="text-slate-400 font-normal">{item.zh}</span>
                          </div>
                        </div>
                        {isPlayingItem ? renderSoundWave() : <Volume2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Batch 2: 6 Traps */}
              <div className="bg-[#111827] border border-amber-400/35 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <h3 className="text-sm font-black text-white">
                      第 2 批：6 個「長得像字母但發音不同」陷阱符號
                    </h3>
                  </div>
                  <span className="text-[11px] text-amber-300 font-mono">最常唸錯的 6 個</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KK_BATCH_2_TRAPS.map((item) => {
                    const isPlayingItem = playingSym === item.sym;
                    return (
                      <button
                        key={item.sym}
                        type="button"
                        onClick={() => handlePlayKkSample(item.sym, item.ex)}
                        className={`p-2.5 rounded-xl text-left flex items-center justify-between gap-2 cursor-pointer transition-all duration-150 active:scale-[0.98] ${
                          isPlayingItem
                            ? 'bg-amber-400/15 border border-amber-400 ring-1 ring-amber-400/50 shadow-md shadow-amber-500/15'
                            : 'bg-[#0B1120] hover:bg-slate-800 border border-slate-800 hover:border-amber-400/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-sm font-black text-amber-300">{item.sym}</span>
                            <span className="text-xs font-bold text-white">{item.ex}</span>
                            <span className="text-[11px] text-slate-400">{item.zh}</span>
                            {isPlayingItem && (
                              <span className="text-[10px] font-bold text-amber-300">朗讀中</span>
                            )}
                          </div>
                          <p className="text-[11px] text-amber-200/85 mt-0.5">{item.trap}</p>
                        </div>
                        {isPlayingItem ? renderSoundWave() : <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Batch 3: 19 New Symbols */}
              <div className="bg-[#111827] border border-slate-800/90 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                    <h3 className="text-sm font-black text-white">
                      第 3 批：19 個真正要認的新符號（附晶圓廠高頻例字）
                    </h3>
                  </div>
                  <span className="text-[11px] text-amber-300 font-mono">每天認 3 個，1 週搞定</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {KK_BATCH_3_NEW.map((item) => {
                    const isPlayingItem = playingSym === item.sym;
                    return (
                      <button
                        key={item.sym}
                        type="button"
                        onClick={() => handlePlayKkSample(item.sym, item.ex)}
                        className={`px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-1.5 cursor-pointer transition-all duration-150 active:scale-[0.98] ${
                          isPlayingItem
                            ? 'bg-amber-400/15 border border-amber-400 ring-1 ring-amber-400/50 shadow-md shadow-amber-500/15'
                            : 'bg-[#0B1120] hover:bg-slate-800 border border-slate-800 hover:border-amber-400/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`font-mono text-xs font-black ${isPlayingItem ? 'text-amber-300' : 'text-cyan-300'}`}>
                              {item.sym}
                            </span>
                            <span className="text-[11px] text-slate-300 font-semibold truncate">{item.hint}</span>
                            {isPlayingItem && (
                              <span className="text-[10px] font-bold text-amber-300 shrink-0">朗讀中</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            <strong className="text-slate-100">{item.ex}</strong> · {item.zh}
                          </div>
                        </div>
                        {isPlayingItem ? renderSoundWave() : <Volume2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>,
    document.body
  );
};
