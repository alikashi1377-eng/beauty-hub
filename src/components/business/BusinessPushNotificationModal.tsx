import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, BellOff, BellRing, Check, ShieldAlert, X } from 'lucide-react';
import {
  BusinessPushPreferences,
  getBrowserNotificationPermission,
  markBusinessPushPromptSnoozedSession,
  readBusinessPushPrefs,
  requestBusinessBrowserNotifications,
  saveBusinessPushPrefs,
} from '../../utils/businessNotifications';

interface BusinessPushNotificationModalProps {
  isOpen: boolean;
  businessId?: string | null;
  businessName?: string;
  onClose: () => void;
  onStatusChange?: (prefs: BusinessPushPreferences, toastMsg?: string) => void;
}

export const BusinessPushNotificationModal: React.FC<
  BusinessPushNotificationModalProps
> = ({ isOpen, businessId, businessName, onClose, onStatusChange }) => {
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markBusinessPushPromptSnoozedSession(businessId);
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, businessId, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleEnableClick = async () => {
    setIsRequesting(true);
    try {
      const res = await requestBusinessBrowserNotifications(businessId);
      if (res.status === 'granted') {
        onStatusChange?.(
          res.prefs,
          'اعلان‌های گوشی برای رزرو و لغو نوبت با موفقیت روشن شد ✓'
        );
      } else if (res.status === 'denied') {
        onStatusChange?.(
          res.prefs,
          'دسترسی اعلان در مرورگر مسدود است؛ از تنظیمات سایت مرورگر Allow را بزنید.'
        );
      } else if (res.status === 'unsupported') {
        onStatusChange?.(
          res.prefs,
          'مرورگر فعلی از اعلان سیستم‌عامل پشتیبانی نمی‌کند؛ اعلان‌های داخل پنل فعال هستند.'
        );
      } else {
        onStatusChange?.(res.prefs);
      }
      onClose();
    } finally {
      setIsRequesting(false);
    }
  };

  const handleDismiss = () => {
    markBusinessPushPromptSnoozedSession(businessId);
    onClose();
  };

  return createPortal(
    <div
      data-testid="business-push-notif-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="timeto-notif-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#061138]/55 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
    >
      <div className="relative w-full max-w-[380px] rounded-[28px] bg-white border border-[#E2E8F0] shadow-[0_28px_70px_-18px_rgba(6,17,56,0.42)] p-6 sm:p-7 text-center space-y-5">
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="بستن پنجره اعلان"
          className="absolute top-4 left-4 w-9 h-9 rounded-full hover:bg-[#F1F5F9] text-[#64748B] flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* آیکون اختصاصی برند تایم‌تو */}
        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#061138] via-[#0B256B] to-[#0057FF] flex items-center justify-center shadow-[0_14px_30px_-8px_rgba(0,87,255,0.45)] ring-4 ring-[#EFF6FF]">
          <BellRing className="w-7 h-7 text-[#00E5FF]" />
        </div>

        <div className="space-y-2">
          <h2
            id="timeto-notif-modal-title"
            className="text-lg font-bold text-[#061138] leading-snug"
          >
            اعلان‌های لحظه‌ای را روشن کنید
          </h2>
          <p className="text-[13px] font-normal text-[#475569] leading-relaxed">
            تا رزرو تازه، لغو و جابه‌جایی نوبت‌های{' '}
            <span className="font-semibold text-[#061138]">
              {businessName || 'کسب‌وکار شما'}
            </span>{' '}
            همان لحظه روی گوشی‌تان بیاید. یک بار کافی است.
          </p>
          <p className="text-[11px] font-medium text-[#64748B] pt-0.5">
            بعد از زدن دکمه، مرورگر یا گوشی اجازه می‌خواهد؛ «Allow» را بزنید.
          </p>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={isRequesting}
            onClick={() => void handleEnableClick()}
            data-testid="enable-push-notif-btn"
            className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#0057FF] hover:bg-[#0044CC] active:scale-[0.99] disabled:opacity-60 text-white text-sm font-bold shadow-[0_10px_24px_-6px_rgba(0,87,255,0.5)] transition-all cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <Bell className="w-4 h-4 text-[#00E5FF]" />
            <span>
              {isRequesting ? 'در حال فعال‌سازی...' : 'روشن کردن اعلان'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            data-testid="dismiss-push-notif-btn"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-bold text-[#64748B] hover:text-[#061138] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            بعداً
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface BusinessNotificationPrefsPanelProps {
  businessId?: string | null;
  onShowToast?: (message: string) => void;
  compact?: boolean;
}

export const BusinessNotificationPrefsPanel: React.FC<
  BusinessNotificationPrefsPanelProps
> = ({ businessId, onShowToast, compact = false }) => {
  const [prefs, setPrefs] = useState<BusinessPushPreferences>(() =>
    readBusinessPushPrefs(businessId)
  );
  const [perm, setPerm] = useState(() => getBrowserNotificationPermission());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPrefs(readBusinessPushPrefs(businessId));
    setPerm(getBrowserNotificationPermission());
  }, [businessId]);

  const isPushReady = perm === 'granted' && prefs.enabled;

  const handleToggleMainPush = async () => {
    if (isPushReady) {
      const next = saveBusinessPushPrefs(businessId, {
        enabled: false,
        promptHandled: true,
      });
      setPrefs(next);
      onShowToast?.('اعلان گوشی روی این دستگاه غیرفعال شد.');
      return;
    }

    setBusy(true);
    try {
      const res = await requestBusinessBrowserNotifications(businessId);
      setPrefs(res.prefs);
      setPerm(getBrowserNotificationPermission());
      if (res.status === 'granted') {
        onShowToast?.('اعلان گوشی با موفقیت فعال شد ✓');
      } else if (res.status === 'denied') {
        onShowToast?.(
          'اعلان توسط مرورگر مسدود شده است؛ از نوار آدرس مرورگر گزینه Notifications را روی Allow بگذارید.'
        );
      } else if (res.status === 'unsupported') {
        onShowToast?.('این مرورگر از اعلان پوش پشتیبانی نمی‌کند.');
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleSubPref = (
    key: 'onNewBooking' | 'onCancelled' | 'onRescheduled' | 'onWorkshopEnrollment'
  ) => {
    const next = saveBusinessPushPrefs(businessId, {
      [key]: !prefs[key],
    });
    setPrefs(next);
    onShowToast?.('تنظیم اعلان ذخیره شد ✓');
  };

  return (
    <div
      data-testid="business-notification-prefs-panel"
      className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 ${
        isPushReady
          ? 'bg-[#F0FDF4]/80 border-[#BBF7D0]'
          : perm === 'denied'
            ? 'bg-[#FEF2F2]/80 border-[#FECACA]'
            : 'bg-[#F8FAFC] border-[#E2E8F0]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isPushReady
                ? 'bg-[#10B981] text-white'
                : perm === 'denied'
                  ? 'bg-[#EF4444] text-white'
                  : 'bg-[#061138] text-[#00E5FF]'
            }`}
          >
            {isPushReady ? (
              <Check className="w-4 h-4" />
            ) : perm === 'denied' ? (
              <BellOff className="w-4 h-4" />
            ) : (
              <BellRing className="w-4 h-4" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#061138] truncate">
              {isPushReady
                ? 'اعلان‌های گوشی و مرورگر روشن است'
                : perm === 'denied'
                  ? 'دسترسی اعلان در مرورگر بسته است'
                  : 'اعلان لحظه‌ای گوشی و مرورگر'}
            </p>
            <p className="text-[11px] text-[#64748B] leading-snug mt-0.5">
              {isPushReady
                ? 'رزرو جدید، لغو و تغییرات نوبت بلافاصله ارسال می‌شوند.'
                : perm === 'denied'
                  ? 'از قفل نوار آدرس بالای مرورگر، اجازه Notifications را فعال کنید.'
                  : 'با فعال‌سازی، نوبت‌های جدید حتی با بسته بودن تب پنل اطلاع‌رسانی می‌شوند.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleToggleMainPush()}
          className={`px-3.5 py-2 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer shrink-0 min-h-[40px] ${
            isPushReady
              ? 'bg-white border border-[#CBD5E1] text-[#334155] hover:bg-[#FEF2F2] hover:text-[#DC2626]'
              : 'bg-[#0057FF] hover:bg-[#0044CC] text-white'
          }`}
        >
          {busy
            ? 'صبر کنید...'
            : isPushReady
              ? 'خاموش کردن'
              : perm === 'denied'
                ? 'بررسی مجدد'
                : 'روشن کردن اعلان'}
        </button>
      </div>

      {!compact || isPushReady ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#E2E8F0]/80">
          {[
            { key: 'onNewBooking' as const, label: 'رزرو نوبت جدید مشتری' },
            { key: 'onCancelled' as const, label: 'لغو یا رد شدن نوبت' },
            { key: 'onRescheduled' as const, label: 'تغییر ساعت یا جابه‌جایی' },
            {
              key: 'onWorkshopEnrollment' as const,
              label: 'ثبت‌نام دوره و درخواست همکاری',
            },
          ].map((item) => {
            const active = prefs[item.key];
            return (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] cursor-pointer text-[11px] font-bold text-[#061138]"
              >
                <span className="truncate">{item.label}</span>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleSubPref(item.key)}
                  className="accent-[#0057FF] w-4 h-4 cursor-pointer shrink-0"
                />
              </label>
            );
          })}
        </div>
      ) : null}

      {perm === 'unsupported' ? (
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#B45309]">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>در آیفون برای دریافت اعلان، سایت را از منوی Share به Home Screen اضافه کنید.</span>
        </div>
      ) : null}
    </div>
  );
};
