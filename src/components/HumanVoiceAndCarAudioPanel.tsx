import React, { useEffect, useState } from 'react';
import { Volume2, Car, Play, X, Sparkles } from 'lucide-react';
import {
  CAR_BOOST_CHANGED_EVENT,
  isDriveLoudModeEnabled,
  setDriveLoudModeEnabled,
} from '../utils/carAudioBooster';
import {
  getManualPreferredVoiceURI,
  getTopHumanVoices,
  isDeviceUsingLowQualityVoices,
  pickBestHumanVoice,
  setManualPreferredVoiceURI,
  speechEngine,
} from '../utils/speechEngine';
import { playClickSound, playDriveSpeakStartCue } from '../utils/audioEffects';

const LOW_QUALITY_TIP_DISMISSED_KEY = 'fse_low_quality_voice_tip_dismissed_v1';

interface HumanVoiceAndCarAudioPanelProps {
  /** 點擊「行車音量測試」後通知父層顯示角落硬體音量提醒（80%-100%） */
  onVolumeTestTriggered?: () => void;
  compact?: boolean;
}

/**
 * 極簡行車抗噪與真人主聲線控制面板（$0 純前端，嚴禁複雜 EQ/DSP/音調滑桿）：
 * 1. 一鍵行車聲音開關（預設開啟：全站鎖定 volume=1.0 + 抗噪響度增益 + MediaSession 焦點）
 * 2. 行車音量測試按鈕（1 秒試聽英文＋中文＋提示音）
 * 3. 主聲線試聽極簡下拉選單（只列出最高評分的 en-US 與 zh-TW 聲線，最多各 5 個）
 * 4. 免費真人音質靜態引導（僅於裝置僅有低階機械聲線時顯示於最下方，可關閉）
 */
export const HumanVoiceAndCarAudioPanel: React.FC<HumanVoiceAndCarAudioPanelProps> = ({
  onVolumeTestTriggered,
  compact = false,
}) => {
  const [driveLoudOn, setDriveLoudOn] = useState<boolean>(() => isDriveLoudModeEnabled());
  const [enVoices, setEnVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [zhVoices, setZhVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedEnUri, setSelectedEnUri] = useState<string>(() =>
    getManualPreferredVoiceURI('en-US')
  );
  const [selectedZhUri, setSelectedZhUri] = useState<string>(() =>
    getManualPreferredVoiceURI('zh-TW')
  );
  const [isTestingVolume, setIsTestingVolume] = useState<boolean>(false);
  const [isLowQualityDevice, setIsLowQualityDevice] = useState<boolean>(false);
  const [tipDismissed, setTipDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOW_QUALITY_TIP_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncVoices = () => {
      speechEngine.refreshLockedVoices();
      const topEn = getTopHumanVoices('en-US', 5);
      const topZh = getTopHumanVoices('zh-TW', 5);
      setEnVoices(topEn);
      setZhVoices(topZh);
      setSelectedEnUri(getManualPreferredVoiceURI('en-US'));
      setSelectedZhUri(getManualPreferredVoiceURI('zh-TW'));
      setIsLowQualityDevice(isDeviceUsingLowQualityVoices());
    };

    const syncBoost = () => {
      setDriveLoudOn(isDriveLoudModeEnabled());
    };

    syncVoices();
    void speechEngine.ensureVoicesReady(800).then(syncVoices);

    window.addEventListener(CAR_BOOST_CHANGED_EVENT, syncBoost);
    window.addEventListener('fse-voice-changed', syncVoices);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    }

    return () => {
      window.removeEventListener(CAR_BOOST_CHANGED_EVENT, syncBoost);
      window.removeEventListener('fse-voice-changed', syncVoices);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
      }
    };
  }, []);

  const handleToggleDriveLoud = () => {
    playClickSound();
    const next = setDriveLoudModeEnabled(!driveLoudOn);
    setDriveLoudOn(next);
  };

  const handleRunCarVolumeTest = async () => {
    setIsTestingVolume(true);
    onVolumeTestTriggered?.();
    try {
      await speechEngine.playCarVolumeTest(playDriveSpeakStartCue);
    } finally {
      setIsTestingVolume(false);
    }
  };

  const handleSelectVoice = (lang: 'en-US' | 'zh-TW', uri: string) => {
    playClickSound();
    setManualPreferredVoiceURI(lang, uri);
    speechEngine.refreshLockedVoices();
    if (lang === 'en-US') {
      setSelectedEnUri(uri);
    } else {
      setSelectedZhUri(uri);
    }
  };

  const handlePreviewVoice = (lang: 'en-US' | 'zh-TW') => {
    playClickSound();
    const sampleText =
      lang === 'en-US'
        ? 'Check the sensor now. Ready for the next step?'
        : '這組中文聲音自然清楚，開車聽也不費力。';
    void speechEngine.speak(sampleText, {
      lang,
      volume: 1.0,
      interrupt: true,
    });
  };

  const handleDismissTip = () => {
    setTipDismissed(true);
    try {
      localStorage.setItem(LOW_QUALITY_TIP_DISMISSED_KEY, 'true');
    } catch {}
  };

  const autoEnVoiceName = pickBestHumanVoice('en-US')?.name || '系統自動推薦';
  const autoZhVoiceName = pickBestHumanVoice('zh-TW')?.name || '系統自動推薦';

  return (
    <div className={`space-y-2.5 ${compact ? '' : 'space-y-3'}`}>
      {/* 1. 一鍵行車聲音開關 + 行車音量測試 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/90 border border-slate-800 p-2.5">
        <button
          type="button"
          data-testid="drive-loud-mode-toggle"
          aria-pressed={driveLoudOn}
          onClick={handleToggleDriveLoud}
          className={`flex-1 min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
            driveLoudOn
              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700 font-bold'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs">
            <Car className="w-4 h-4 shrink-0" />
            <span>行車大聲抗噪：{driveLoudOn ? '開' : '關'}</span>
          </span>
          <span
            className={`text-[11px] font-mono ${
              driveLoudOn ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            {driveLoudOn ? '1.6x ＋ 滿音量' : '標準原音'}
          </span>
        </button>

        <button
          type="button"
          data-testid="car-volume-test-btn"
          onClick={() => void handleRunCarVolumeTest()}
          disabled={isTestingVolume}
          className="min-h-[42px] px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60 transition-colors"
          title="以最大音量播放一句清晰英文＋中文並附提示音，方便上路前確認車機音量"
        >
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>{isTestingVolume ? '測試播放中…' : '行車音量測試'}</span>
        </button>
      </div>

      {/* 2. 主聲線試聽極簡下拉選單（只列出高評分 en-US 與 zh-TW，最多各 5 個） */}
      <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>主聲線試聽（自動鎖定最高自然度）</span>
          </span>
        </div>

        {/* 英文主聲線 */}
        <div className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor="fse-en-voice-select">
            英文主聲線
          </label>
          <span className="text-[11px] font-bold text-cyan-300 shrink-0 w-10">英文</span>
          <select
            id="fse-en-voice-select"
            data-testid="human-voice-select-en"
            value={selectedEnUri}
            onChange={(e) => handleSelectVoice('en-US', e.target.value)}
            className="flex-1 min-w-0 min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
          >
            <option value="">自動推薦：{autoEnVoiceName}</option>
            {enVoices.map((v) => (
              <option key={v.voiceURI || v.name} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => handlePreviewVoice('en-US')}
            aria-label="試聽英文主聲線"
            className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Play className="w-3 h-3 fill-current shrink-0" />
            <span>試聽</span>
          </button>
        </div>

        {/* 中文主聲線 */}
        <div className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor="fse-zh-voice-select">
            中文主聲線
          </label>
          <span className="text-[11px] font-bold text-amber-300 shrink-0 w-10">中文</span>
          <select
            id="fse-zh-voice-select"
            data-testid="human-voice-select-zh"
            value={selectedZhUri}
            onChange={(e) => handleSelectVoice('zh-TW', e.target.value)}
            className="flex-1 min-w-0 min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            <option value="">自動推薦：{autoZhVoiceName}</option>
            {zhVoices.map((v) => (
              <option key={v.voiceURI || v.name} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => handlePreviewVoice('zh-TW')}
            aria-label="試聽中文主聲線"
            className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Play className="w-3 h-3 fill-current shrink-0" />
            <span>試聽</span>
          </button>
        </div>
      </div>

      {/* 3. 免費真人音質引導（僅偵測裝置只有低階機械聲線時顯示於最下方，可關閉） */}
      {isLowQualityDevice && !tipDismissed && (
        <div
          data-testid="low-quality-voice-tip"
          className="rounded-xl bg-slate-900/80 border border-slate-700/80 px-3 py-2 text-[11px] text-slate-300 leading-relaxed flex items-start justify-between gap-2"
        >
          <span>
            想更像真人？改用 <strong className="text-white">Edge 瀏覽器</strong>（內建免費微軟 Natural 真人音）或到{' '}
            <strong className="text-white">iPhone 設定 → 輔助使用 → 語音 → 下載「增強版」聲音</strong>。
          </span>
          <button
            type="button"
            onClick={handleDismissTip}
            aria-label="關閉真人音質提示"
            className="p-0.5 text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
