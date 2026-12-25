import React, { useEffect, useState } from 'react';
import { Volume2, Car, Play, X, Sparkles, RotateCcw } from 'lucide-react';
import {
  CAR_BOOST_CHANGED_EVENT,
  isDriveLoudModeEnabled,
  setDriveLoudModeEnabled,
} from '../utils/carAudioBooster';
import {
  SPEECH_VOICES_STATUS_EVENT,
  VoiceScanStatus,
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
 * 1. 一鍵抗噪大聲開關（預設開啟：全站鎖定 volume=1.0 + 抗噪響度增益 + MediaSession 焦點）
 * 2. 行車音量測試按鈕（1 秒試聽英文＋中文＋提示音）
 * 3. 主聲線試聽寬版下拉選單（只列出高評分 en-US 與 zh-TW 聲線，最多各 5 個；掃描超時自動切換明確狀態不卡死）
 * 4. 底部「重置語音」按鈕（清空佇列、重新偵測聲線、以 0.75x / 滿音量 1.0 測試播放 "System ready."）
 * 5. 免費真人音質靜態引導（僅於裝置僅有低階機械聲線時顯示於最下方，可關閉）
 */
export const HumanVoiceAndCarAudioPanel: React.FC<HumanVoiceAndCarAudioPanelProps> = ({
  onVolumeTestTriggered,
  compact = false,
}) => {
  const [driveLoudOn, setDriveLoudOn] = useState<boolean>(() => isDriveLoudModeEnabled());
  const [enVoices, setEnVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [zhVoices, setZhVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceScanStatus, setVoiceScanStatus] = useState<VoiceScanStatus>(() =>
    speechEngine.getVoiceScanStatus()
  );
  const [selectedEnUri, setSelectedEnUri] = useState<string>(() =>
    getManualPreferredVoiceURI('en-US')
  );
  const [selectedZhUri, setSelectedZhUri] = useState<string>(() =>
    getManualPreferredVoiceURI('zh-TW')
  );
  const [isTestingVolume, setIsTestingVolume] = useState<boolean>(false);
  const [isResettingVoice, setIsResettingVoice] = useState<boolean>(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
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
      const snap = speechEngine.refreshLockedVoices();
      const topEn = getTopHumanVoices('en-US', 5);
      const topZh = getTopHumanVoices('zh-TW', 5);
      setEnVoices(topEn);
      setZhVoices(topZh);
      setVoiceScanStatus(snap.scanStatus);
      setSelectedEnUri(getManualPreferredVoiceURI('en-US'));
      setSelectedZhUri(getManualPreferredVoiceURI('zh-TW'));
      setIsLowQualityDevice(isDeviceUsingLowQualityVoices());
    };

    const syncBoost = () => {
      setDriveLoudOn(isDriveLoudModeEnabled());
    };

    syncVoices();
    void speechEngine.ensureVoicesReady(2100).then(syncVoices);

    window.addEventListener(CAR_BOOST_CHANGED_EVENT, syncBoost);
    window.addEventListener('fse-voice-changed', syncVoices);
    window.addEventListener(SPEECH_VOICES_STATUS_EVENT, syncVoices);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    }

    return () => {
      window.removeEventListener(CAR_BOOST_CHANGED_EVENT, syncBoost);
      window.removeEventListener('fse-voice-changed', syncVoices);
      window.removeEventListener(SPEECH_VOICES_STATUS_EVENT, syncVoices);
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

  const handleResetSpeechSystem = async () => {
    if (isResettingVoice) return;
    playClickSound();
    setIsResettingVoice(true);
    setResetFeedback(null);
    try {
      const snap = await speechEngine.resetSpeechSystem();
      const topEn = getTopHumanVoices('en-US', 5);
      const topZh = getTopHumanVoices('zh-TW', 5);
      setEnVoices(topEn);
      setZhVoices(topZh);
      setVoiceScanStatus(snap.scanStatus);
      setSelectedEnUri(getManualPreferredVoiceURI('en-US'));
      setSelectedZhUri(getManualPreferredVoiceURI('zh-TW'));
      setIsLowQualityDevice(isDeviceUsingLowQualityVoices());
      setResetFeedback(
        snap.enCount > 0 || snap.zhCount > 0
          ? `已重置並測試播放 System ready. (0.75x / 滿音量 · 英 ${snap.enCount} / 中 ${snap.zhCount} 組)`
          : '已重置語音並測試播放 System ready. (0.75x / 滿音量)'
      );
    } finally {
      setIsResettingVoice(false);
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

  const autoEnVoiceName = pickBestHumanVoice('en-US')?.name || '系統預設英文聲線';
  const autoZhVoiceName = pickBestHumanVoice('zh-TW')?.name || '系統預設中文聲線';

  const voiceStatusLabel =
    voiceScanStatus === 'scanning'
      ? '偵測中…'
      : enVoices.length > 0 || zhVoices.length > 0
      ? `英 ${enVoices.length} · 中 ${zhVoices.length} 組可用`
      : '使用系統預設聲線（已就緒）';

  return (
    <div className={`space-y-2.5 ${compact ? '' : 'space-y-3'}`}>
      {/* 1. 一鍵抗噪大聲開關 + 行車音量測試（強制單行 whitespace-nowrap 防折三行） */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/90 border border-slate-800 p-2.5">
        <button
          type="button"
          data-testid="drive-loud-mode-toggle"
          aria-pressed={driveLoudOn}
          onClick={handleToggleDriveLoud}
          className={`flex-1 min-w-[160px] min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer whitespace-nowrap ${
            driveLoudOn
              ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700 font-bold'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
            <Car className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">抗噪大聲：{driveLoudOn ? '開' : '關'}</span>
          </span>
          <span
            className={`text-[11px] font-mono whitespace-nowrap ${
              driveLoudOn ? 'text-slate-900 font-bold' : 'text-slate-400'
            }`}
          >
            {driveLoudOn ? '1.6x 滿音量' : '標準原音'}
          </span>
        </button>

        <button
          type="button"
          data-testid="car-volume-test-btn"
          onClick={() => void handleRunCarVolumeTest()}
          disabled={isTestingVolume}
          className="min-h-[42px] px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
          title="以最大音量播放一句清晰英文＋中文並附提示音，方便上路前確認車機音量"
        >
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>{isTestingVolume ? '測試中…' : '音量測試'}</span>
        </button>
      </div>

      {/* 2. 主聲線試聽寬版下拉選單（英文 / 中文各自獨立一行，避免窄選單擠壓） */}
      <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-200 whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>真人主聲線（嚴格中英分流）</span>
          </span>
          <span
            data-testid="voice-scan-status-label"
            className="text-[11px] font-bold text-slate-400 whitespace-nowrap"
          >
            {voiceStatusLabel}
          </span>
        </div>

        {/* 英文主聲線 */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              className="text-[11px] font-bold text-cyan-300"
              htmlFor="fse-en-voice-select"
            >
              英文聲線（優先 iPhone Enhanced / Natural）
            </label>
            <button
              type="button"
              onClick={() => handlePreviewVoice('en-US')}
              aria-label="試聽英文主聲線"
              className="min-h-[28px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Play className="w-3 h-3 fill-current shrink-0" />
              <span>試聽</span>
            </button>
          </div>
          <select
            id="fse-en-voice-select"
            data-testid="human-voice-select-en"
            value={selectedEnUri}
            onChange={(e) => handleSelectVoice('en-US', e.target.value)}
            className="w-full min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
          >
            <option value="">自動推薦：{autoEnVoiceName}</option>
            {enVoices.map((v) => (
              <option key={v.voiceURI || v.name} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>

        {/* 中文主聲線 */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              className="text-[11px] font-bold text-amber-300"
              htmlFor="fse-zh-voice-select"
            >
              中文聲線（嚴格鎖定 zh-TW）
            </label>
            <button
              type="button"
              onClick={() => handlePreviewVoice('zh-TW')}
              aria-label="試聽中文主聲線"
              className="min-h-[28px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Play className="w-3 h-3 fill-current shrink-0" />
              <span>試聽</span>
            </button>
          </div>
          <select
            id="fse-zh-voice-select"
            data-testid="human-voice-select-zh"
            value={selectedZhUri}
            onChange={(e) => handleSelectVoice('zh-TW', e.target.value)}
            className="w-full min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            <option value="">自動推薦：{autoZhVoiceName}</option>
            {zhVoices.map((v) => (
              <option key={v.voiceURI || v.name} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>

        {/* 底部一鍵「重置語音」救援按鈕 */}
        <div className="pt-1 border-t border-slate-800/80 space-y-1.5">
          <button
            type="button"
            data-testid="reset-speech-system-btn"
            onClick={() => void handleResetSpeechSystem()}
            disabled={isResettingVoice}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <RotateCcw className={`w-3.5 h-3.5 text-amber-400 shrink-0 ${isResettingVoice ? 'animate-spin' : ''}`} />
            <span>{isResettingVoice ? '重置並測試中…' : '重置語音（清空佇列並測試 System ready.）'}</span>
          </button>
          {resetFeedback && (
            <p className="text-[11px] font-bold text-emerald-300 leading-snug">
              {resetFeedback}
            </p>
          )}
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
