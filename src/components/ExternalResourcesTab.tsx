import React from 'react';
import {
  Clock,
  Headphones,
  Layers,
  Moon,
  ExternalLink,
  BookOpen,
  PlayCircle,
  Tv,
  Globe2,
  Sparkles,
  CheckCircle2
} from 'lucide-react';

interface ExternalResourceCard {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  bestFor: string;
  url: string;
  secondaryUrl?: { label: string; url: string };
  icon: React.FC<{ className?: string }>;
  accentBorder: string;
}

const CURATED_RESOURCES: ExternalResourceCard[] = [
  {
    id: 'cambridge',
    title: '劍橋英漢（繁體）詞典',
    subtitle: 'Cambridge Dictionary · 繁體中文雙語釋義',
    badge: '必備工具書',
    description:
      '收錄最標準的美式 (US) 與英式 (UK) 真人錄音、精準音標與工程常見搭配詞，查字準確度遠勝一般機器翻譯。',
    bestFor: '查單字精準語意、聽美式原音、對照例句用法',
    url: 'https://dictionary.cambridge.org/dictionary/english-chinese-traditional/',
    icon: BookOpen,
    accentBorder: 'border-l-amber-400/70',
  },
  {
    id: 'youglish',
    title: 'YouGlish 真人影音發音',
    subtitle: '百萬部 YouTube 真實演講與科技訪談片段',
    badge: '耳朵校正神器',
    description:
      '輸入任何晶圓廠單字（如 sensor、align、vacuum），直接跳轉到美國母語人士真實說話的那一秒，反覆聽連音與語調。',
    bestFor: '聽老外真實語速、熟悉連音與重音節奏',
    url: 'https://youglish.com/',
    icon: PlayCircle,
    accentBorder: 'border-l-rose-400/70',
  },
  {
    id: 'voicetube',
    title: 'VoiceTube 看影片學英語',
    subtitle: '中英雙語字幕 · 單句重複播放與慢速跟讀',
    badge: '台灣新手首選',
    description:
      '精選科技、職場與日常短片，內建單句重複、0.75x 放慢與點擊查字功能，非常適合搭配史嘉琳回音法做 5 分鐘跟讀。',
    bestFor: '下班後看 3 分鐘短片練聽力與口說語感',
    url: 'https://tw.voicetube.com/',
    icon: Tv,
    accentBorder: 'border-l-cyan-400/70',
  },
  {
    id: 'british-council-bbc',
    title: 'British Council LearnEnglish & BBC Learning English',
    subtitle: '全球最權威免費分級英語教材庫',
    badge: '系統免費課程',
    description:
      '從零基礎 A1 到職場進階 B2 的完整聽說讀寫與 6 Minute English 免費音檔，沒有廣告干擾，適合長期穩定累積語感。',
    bestFor: '建立扎實句型文法與每天 6 分鐘通勤聽力',
    url: 'https://learnenglish.britishcouncil.org/',
    secondaryUrl: {
      label: '前往 BBC Learning English',
      url: 'https://www.youtube.com/user/bbclearningenglish/about',
    },
    icon: Globe2,
    accentBorder: 'border-l-emerald-400/70',
  },
];

export const ExternalResourcesTab: React.FC = () => {
  return (
    <div className="space-y-4 pb-24">
      {/* Pinned Top Card: 零基礎每日 15 分鐘 SOP */}
      <section className="bg-slate-900/95 border border-amber-400/40 rounded-2xl p-4 sm:p-5 shadow-xl space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-white">
                  零基礎每日 15 分鐘黃金 SOP
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black">
                  置頂推薦節奏
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                輪班時間零碎也能穩定進步：每天拆成 3 段各 5 分鐘，比週末硬背 2 小時有效 3 倍
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 border-l-2 border-l-amber-400 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Headphones className="w-4 h-4 shrink-0" />
                <span>第 1 段 · 通勤 5 分鐘</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">磨耳朵</span>
            </div>
            <div className="text-xs font-bold text-white">駕車隨身聽 + 2s/4s 跟讀停頓</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              開車或騎車前打開「駕車隨身聽」，開啟 2 秒或 4 秒停頓，聽完一句先在腦中回音再跟著唸。
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 border-l-2 border-l-cyan-400 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-cyan-300">
                <Layers className="w-4 h-4 shrink-0" />
                <span>第 2 段 · 午休 5 分鐘</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">練語序</span>
            </div>
            <div className="text-xs font-bold text-white">每日特訓 1–2 關拆解 + 盲測</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              只學 1 到 2 句新句型：先看右側 S → V → O 拆解，立刻切到「2. 盲測」與「3. 測驗」把語序印進腦中。
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 border-l-2 border-l-emerald-400 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-300">
                <Moon className="w-4 h-4 shrink-0" />
                <span>第 3 段 · 睡前 5 分鐘</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">固記憶</span>
            </div>
            <div className="text-xs font-bold text-white">清空「待複習」+ 錄音 A/B 對照</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              點擊頂部「待複習」膠囊清完到期句型，並挑 1 句進「口語跟讀」錄下自己的發音對比原音，睡覺時大腦會自動鞏固記憶。
            </p>
          </div>
        </div>
      </section>

      {/* 4 Curated Free External Resources */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-black text-white">精選 4 大免費外部學習管道</h3>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">皆為免費公開網站 · 另開新分頁</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CURATED_RESOURCES.map((res) => {
            const Icon = res.icon;
            return (
              <div
                key={res.id}
                className={`bg-slate-900/95 border border-slate-800 border-l-2 ${res.accentBorder} rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-slate-700 transition-colors`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-amber-300 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-black text-white leading-snug">{res.title}</h4>
                        <p className="text-[11px] text-slate-400 truncate">{res.subtitle}</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-[10px] font-mono font-bold text-amber-300 shrink-0">
                      {res.badge}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{res.description}</p>

                  <div className="flex items-start gap-1.5 text-[11px] text-emerald-300/90 bg-slate-950/80 border border-slate-800/80 rounded-xl px-2.5 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>最適合：{res.bestFor}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors"
                  >
                    <span>前往學習</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {res.secondaryUrl && (
                    <a
                      href={res.secondaryUrl.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold transition-colors"
                    >
                      <span>{res.secondaryUrl.label}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
