import React, { useEffect, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';

export const TIMETO_UPDATE_AVAILABLE_EVENT = 'timeto:update-available';

interface UpdateAvailableDetail {
  reason?: 'sw' | 'version';
  version?: string;
}

export const AppUpdateBanner: React.FC = () => {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleUpdateEvent = (_event: Event) => {
      setDismissed(false);
      setUpdateAvailable(true);
    };
    window.addEventListener(TIMETO_UPDATE_AVAILABLE_EVENT, handleUpdateEvent);
    return () => {
      window.removeEventListener(
        TIMETO_UPDATE_AVAILABLE_EVENT,
        handleUpdateEvent
      );
    };
  }, []);

  if (!updateAvailable || dismissed) return null;

  const handleApplyUpdate = async () => {
    setIsApplying(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        if (reg?.active) {
          reg.active.postMessage({ type: 'CLEAR_ALL_CACHES' });
        }
      }
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    } catch {
      // ignore and force reload
    }
    window.location.reload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="app-update-banner"
      dir="rtl"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-24px)] max-w-md rounded-2xl border border-[#00E5FF]/50 bg-[#061138] text-white px-4 py-3 shadow-[0_18px_40px_-10px_rgba(6,17,56,0.55)] flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-8 h-8 rounded-xl bg-[#0057FF] text-[#00E5FF] flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-black text-white truncate">
            نسخه جدید تایم‌تو آماده است
          </p>
          <p className="text-[11px] text-slate-300 truncate">
            برای دریافت آخرین بهبودها و رفع خطاها بروزرسانی کنید
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => void handleApplyUpdate()}
          disabled={isApplying}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00E5FF] hover:bg-[#38BDF8] text-[#061138] text-[11px] font-black transition cursor-pointer whitespace-nowrap disabled:opacity-70"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isApplying ? 'animate-spin' : ''}`}
          />
          <span>{isApplying ? 'در حال بروزرسانی...' : 'بروزرسانی'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="بستن اعلان بروزرسانی"
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export function dispatchTimetoUpdateAvailable(detail?: UpdateAvailableDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<UpdateAvailableDetail>(TIMETO_UPDATE_AVAILABLE_EVENT, {
      detail,
    })
  );
}
