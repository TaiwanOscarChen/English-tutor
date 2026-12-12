import React, { useState, useMemo } from 'react';
import { Volume2, Shuffle, Sparkles, Layers } from 'lucide-react';
import { motion } from 'motion/react';
import { speakEnglish, beginSpeechSession, isSpeechSessionActive } from '../utils/speech';
import { getSentenceKKPhonetic } from '../utils/wordDictionary';
import { formatSentenceWithLinkingArcs } from '../utils/linkingHelper';
import { playSnap } from '../utils/uiSound';

interface LegoVerb {
  en: string;
  zh: string;
  isInspectionVerb?: boolean;
}

interface LegoObject {
  en: string;
  zh: string;
  omitThe?: boolean;
}

interface LegoComplement {
  en: string;
  zh: string;
  kind: 'adverb' | 'status';
  adverbPrefixZh?: string;
}

const LEGO_VERBS: LegoVerb[] = [
  { en: 'Check', zh: '檢查', isInspectionVerb: true },
  { en: 'Clean', zh: '清潔' },
  { en: 'Replace', zh: '更換' },
  { en: 'Tune', zh: '調整' },
  { en: 'Inspect', zh: '檢測', isInspectionVerb: true },
  { en: 'Reset', zh: '重設' },
];

const LEGO_OBJECTS: LegoObject[] = [
  { en: 'jump sensor', zh: '跳晶感測器' },
  { en: 'vacuum pump', zh: '真空幫浦' },
  { en: 'light source', zh: '光源' },
  { en: 'Cu pad', zh: '銅焊墊' },
  { en: 'wafer stage', zh: '晶圓載台' },
  { en: 'chamber B', zh: 'B 腔體', omitThe: true },
];

const LEGO_COMPLEMENTS: LegoComplement[] = [
  { en: 'now', zh: '立刻', kind: 'adverb', adverbPrefixZh: '立刻' },
  { en: 'carefully', zh: '仔細地', kind: 'adverb', adverbPrefixZh: '仔細' },
  { en: 'is ready', zh: '已就緒', kind: 'status' },
  { en: 'has an alarm', zh: '發出警報', kind: 'status' },
  { en: 'is normal', zh: '一切正常', kind: 'status' },
];

interface SvoLegoFactoryProps {
  speechSpeed?: number;
}

export const SvoLegoFactory: React.FC<SvoLegoFactoryProps> = ({ speechSpeed = 0.85 }) => {
  const [verbIdx, setVerbIdx] = useState<number>(0);
  const [objIdx, setObjIdx] = useState<number>(0);
  const [compIdx, setCompIdx] = useState<number>(0);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [assembleTick, setAssembleTick] = useState<number>(0);

  const verb = LEGO_VERBS[verbIdx];
  const obj = LEGO_OBJECTS[objIdx];
  const comp = LEGO_COMPLEMENTS[compIdx];

  const assembled = useMemo(() => {
    const nounPhrase = obj.omitThe ? obj.en : `the ${obj.en}`;
    let english = '';
    let chinese = '';

    if (comp.kind === 'adverb') {
      english = `${verb.en} ${nounPhrase} ${comp.en}.`;
      chinese = `請${comp.adverbPrefixZh || comp.zh}${verb.zh}${obj.zh}。`;
    } else if (verb.isInspectionVerb) {
      english = `${verb.en} if ${nounPhrase} ${comp.en}.`;
      chinese = `請${verb.zh}${obj.zh}是否${comp.zh}。`;
    } else {
      english = `${verb.en} ${nounPhrase}; it ${comp.en}.`;
      chinese = `請${verb.zh}${obj.zh}，目前它${comp.zh}。`;
    }

    const kk = getSentenceKKPhonetic(english);
    const linked = formatSentenceWithLinkingArcs(english).replace(/_/g, ' ');
    return { english, chinese, kk, linked };
  }, [verb, obj, comp]);

  const handleSpeak = (rate: number = speechSpeed) => {
    playSnap();
    const sessionId = beginSpeechSession();
    setIsSpeaking(true);
    speakEnglish(assembled.english, rate, () => {
      if (isSpeechSessionActive(sessionId)) {
        setIsSpeaking(false);
      }
    });
  };

  const handlePick = (setter: React.Dispatch<React.SetStateAction<number>>, idx: number) => {
    playSnap();
    setter(idx);
    setAssembleTick((t) => t + 1);
  };

  const handleRandomize = () => {
    playSnap();
    setVerbIdx(Math.floor(Math.random() * LEGO_VERBS.length));
    setObjIdx(Math.floor(Math.random() * LEGO_OBJECTS.length));
    setCompIdx(Math.floor(Math.random() * LEGO_COMPLEMENTS.length));
    setAssembleTick((t) => t + 1);
  };

  return (
    <div className="p-3 rounded-xl bg-[#111827] border border-slate-800/90 space-y-2.5 min-w-0 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        <div className="flex items-center gap-1.5 min-w-0">
          <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-xs font-mono font-black text-amber-300">
            SVO 樂高造句工廠
          </span>
          <span className="text-[10px] text-slate-400 hidden sm:inline">
            點選三欄積木，現場秒組 FSE 實戰句
          </span>
        </div>

        <button
          type="button"
          onClick={handleRandomize}
          className="px-2.5 py-1 rounded-lg bg-[#0B1120] hover:bg-slate-800 active:scale-[0.98] border border-slate-700 hover:border-amber-400/50 text-[11px] font-mono font-bold text-amber-300 flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
        >
          <Shuffle className="w-3 h-3 shrink-0" />
          <span>隨機組句</span>
        </button>
      </div>

      {/* 3-Column Clickable Lego Blocks */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 min-w-0 max-w-full">
        {/* Column 1: Verb V */}
        <div className="p-2 rounded-xl bg-[#0B1120] border border-slate-800 space-y-1.5 min-w-0 max-w-full overflow-hidden">
          <div className="text-[10px] font-mono font-black text-rose-300 px-1 flex items-center justify-between">
            <span>[動作 V]</span>
            <span className="text-slate-500">做什麼</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-1">
            {LEGO_VERBS.map((item, idx) => {
              const active = idx === verbIdx;
              return (
                <button
                  key={item.en}
                  type="button"
                  onClick={() => handlePick(setVerbIdx, idx)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors duration-75 cursor-pointer flex items-center justify-between gap-1 ${
                    active
                      ? 'bg-rose-500/20 border-rose-400 focus-en font-extrabold'
                      : 'bg-[#111827] hover:bg-slate-800/80 border-slate-800/90 text-slate-300'
                  }`}
                >
                  <span className="text-xs font-en truncate">{item.en}</span>
                  <span className={`text-[10px] shrink-0 ${active ? 'text-rose-200' : 'focus-meta'}`}>
                    {item.zh}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 2: Object O */}
        <div className="p-2 rounded-xl bg-[#0B1120] border border-slate-800 space-y-1.5 min-w-0 max-w-full overflow-hidden">
          <div className="text-[10px] font-mono font-black text-emerald-300 px-1 flex items-center justify-between">
            <span>[對象 O]</span>
            <span className="focus-meta">哪個部件</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-1">
            {LEGO_OBJECTS.map((item, idx) => {
              const active = idx === objIdx;
              return (
                <button
                  key={item.en}
                  type="button"
                  onClick={() => handlePick(setObjIdx, idx)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors duration-75 cursor-pointer flex items-center justify-between gap-1 ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-400 focus-en font-extrabold'
                      : 'bg-[#111827] hover:bg-slate-800/80 border-slate-800/90 text-slate-300'
                  }`}
                >
                  <span className="text-xs font-en truncate">{item.en}</span>
                  <span className={`text-[10px] shrink-0 ${active ? 'text-emerald-200' : 'focus-meta'}`}>
                    {item.zh}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 3: Status / Complement */}
        <div className="p-2 rounded-xl bg-[#0B1120] border border-slate-800 space-y-1.5 min-w-0 max-w-full overflow-hidden">
          <div className="text-[10px] font-mono font-black text-cyan-300 px-1 flex items-center justify-between">
            <span>[狀態 / 補語]</span>
            <span className="focus-meta">狀況與時機</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-1">
            {LEGO_COMPLEMENTS.map((item, idx) => {
              const active = idx === compIdx;
              return (
                <button
                  key={item.en}
                  type="button"
                  onClick={() => handlePick(setCompIdx, idx)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors duration-75 cursor-pointer flex items-center justify-between gap-1 ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 focus-en font-extrabold'
                      : 'bg-[#111827] hover:bg-slate-800/80 border-slate-800/90 text-slate-300'
                  }`}
                >
                  <span className="text-xs font-en truncate">{item.en}</span>
                  <span className={`text-[10px] shrink-0 ${active ? 'text-cyan-200' : 'focus-meta'}`}>
                    {item.zh}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Assembled Sentence Preview + KK + Linking Arc + TTS */}
      <motion.div
        key={assembleTick}
        initial={{ opacity: 0.75, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14 }}
        className="p-3 rounded-xl bg-[#0B1120] border border-amber-400/45 space-y-2 shadow-inner"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-mono font-black text-amber-300 flex items-center gap-1">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>即時組裝結果（含連音弧線 ‿）</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSpeak(0.7)}
              className="px-2.5 py-1 rounded-lg bg-[#111827] hover:bg-slate-800 active:scale-[0.98] border border-slate-700 text-slate-200 text-[11px] font-mono font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 tabular-nums"
            >
              0.7x 慢讀
            </button>
            <button
              type="button"
              onClick={() => handleSpeak(speechSpeed)}
              className={`px-3 py-1 rounded-lg text-[11px] font-mono font-black flex items-center gap-1 cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                isSpeaking
                  ? 'bg-amber-300 text-slate-950 ring-1 ring-amber-200'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isSpeaking ? '朗讀中' : '朗讀'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <div className="font-en study-en-word focus-en text-base sm:text-lg font-extrabold leading-snug break-words">
            {assembled.linked}
          </div>
          <div className="font-phonetic study-phonetic text-xs text-cyan-300/90 break-words">
            KK: {assembled.kk}
          </div>
          <div className="study-zh focus-zh text-xs sm:text-sm font-bold">
            {assembled.chinese}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
