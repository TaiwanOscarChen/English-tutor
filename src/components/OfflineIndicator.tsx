import React, { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [justRestored, setJustRestored] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let restoreTimer: number | null = null;

    const handleOffline = () => {
      setIsOnline(false);
      setJustRestored(false);
    };
    const handleOnline = () => {
      setIsOnline(true);
      setJustRestored(true);
      if (restoreTimer) window.clearTimeout(restoreTimer);
      restoreTimer = window.setTimeout(() => setJustRestored(false), 3000);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (restoreTimer) window.clearTimeout(restoreTimer);
    };
  }, []);

  if (isOnline && !justRestored) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-offline-indicator"
      className={`fixed bottom-16 md:bottom-4 right-3 z-[80] px-3 py-1.5 rounded-xl border text-xs font-bold shadow-lg flex items-center gap-2 backdrop-blur-md transition-opacity ${
        !isOnline
          ? 'bg-slate-950/95 border-amber-400/50 text-amber-200'
          : 'bg-emerald-950/95 border-emerald-400/50 text-emerald-200'
      }`}
    >
      {!isOnline ? (
        <>
          <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>離線模式中 · 內建題庫與語音皆可正常使用</span>
        </>
      ) : (
        <>
          <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>已恢復網路連線</span>
        </>
      )}
    </div>
  );
};
