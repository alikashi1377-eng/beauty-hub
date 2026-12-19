import React, { useEffect, useState } from 'react';
import {
  Download,
  Share,
  PlusSquare,
  X,
  CheckCircle2,
  Smartphone,
  ChevronLeft,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

const PWA_INSTALL_ICON_SRC = '/pwa-512x512.png?v=6';

/**
 * دکمه نصب اپلیکیشن (فقط وقتی اپ در حالت نصب‌شده اجرا نمی‌شود نمایش داده می‌شود)
 */
export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => {
  const { isStandalone, install, confirmInstalled } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isStandalone) return null;

  const handleInstallClick = async () => {
    const result = await install();
    if (result === 'manual_guide') {
      setGuideOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
        aria-label="نصب اپلیکیشن تایم تو روی گوشی"
      >
        <Download className="w-3.5 h-3.5 text-[#00E5FF]" />
        <span>نصب اپ</span>
      </button>

      <PWAInstallGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        onConfirmInstalled={() => {
          confirmInstalled();
          setGuideOpen(false);
        }}
      />
    </>
  );
};

const DEFAULT_PROFILE_INSTALL_DISMISSED_KEY =
  'timeto_pwa_profile_install_dismissed_v1';

/**
 * ردیف «نصب اپلیکیشن» برای پروفایل مشتری، تنظیمات کسب‌وکار و منوی کاربری.
 * در حالت dismissible کاربر می‌تواند با زدن ضربدر کارت را ببندد.
 * فقط زمانی نمایش داده می‌شود که کاربر داخل اپلیکیشن نصب‌شده (Standalone) نباشد.
 */
export const PWAProfileInstallRow: React.FC<{
  variant?: 'card' | 'menu-row';
  dismissible?: boolean;
  dismissStorageKey?: string;
}> = ({
  variant = 'card',
  dismissible = false,
  dismissStorageKey = DEFAULT_PROFILE_INSTALL_DISMISSED_KEY,
}) => {
  const { isStandalone, install, confirmInstalled } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!dismissible || typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(dismissStorageKey) === '1';
    } catch {
      return false;
    }
  });

  if (isStandalone || (dismissible && dismissed)) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(dismissStorageKey, '1');
    } catch {
      // ignore storage quota errors
    }
  };

  const handleAction = async () => {
    setStatusMessage(null);
    const res = await install();
    if (res === 'accepted') {
      setStatusMessage('اپلیکیشن تایم تو با موفقیت روی دستگاه شما نصب شد.');
    } else if (res === 'manual_guide') {
      setGuideOpen(true);
    } else if (res === 'dismissed') {
      setStatusMessage(
        'نصب لغو شد. هر زمان خواستید دوباره از همین بخش برای نصب اقدام کنید.'
      );
    }
  };

  return (
    <>
      {variant === 'menu-row' ? (
        <button
          type="button"
          data-testid="pwa-profile-install-row"
          onClick={() => void handleAction()}
          className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/80 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-right transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={PWA_INSTALL_ICON_SRC}
              alt="آیکون اپ تایم تو"
              className="w-6 h-6 rounded-lg object-cover bg-[#010414] shrink-0"
            />
            <span className="text-xs font-bold text-[#061138] dark:text-slate-100 truncate">
              نصب اپلیکیشن تایم تو
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] shrink-0">
            <Download className="w-3.5 h-3.5" />
            <span>نصب</span>
          </span>
        </button>
      ) : (
        <div className="space-y-2" data-testid="pwa-profile-install-row">
          <div className="w-full flex items-center gap-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E8EEF6] dark:border-slate-800 px-2 py-2 shadow-2xs">
            <button
              type="button"
              onClick={() => void handleAction()}
              className="flex-1 min-w-0 flex items-center justify-between gap-2.5 px-2 py-1.5 rounded-xl hover:bg-[#F8FAFC] dark:hover:bg-slate-800/70 text-right transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={PWA_INSTALL_ICON_SRC}
                  alt="اپلیکیشن تایم تو"
                  className="w-9 h-9 rounded-xl object-cover bg-[#010414] border border-[#E2E8F0] dark:border-slate-700 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-[13px] font-extrabold text-[#061138] dark:text-white truncate">
                    نصب اپلیکیشن تایم تو
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                    دسترسی سریع‌تر از صفحه اصلی گوشی
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 text-[#0057FF] dark:text-[#38BDF8]">
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EFF6FF] dark:bg-slate-800 text-[11px] font-extrabold">
                  <Download className="w-3.5 h-3.5" />
                  <span>نصب</span>
                </span>
                {!dismissible ? (
                  <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
                ) : null}
              </div>
            </button>

            {dismissible ? (
              <button
                type="button"
                onClick={handleDismiss}
                data-testid="pwa-profile-install-dismiss-btn"
                aria-label="بستن پیشنهاد نصب اپلیکیشن"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#94A3B8] hover:text-[#475569] dark:hover:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
          </div>

          {statusMessage ? (
            <p className="text-[11px] font-semibold text-[#334155] dark:text-slate-200 bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-xl px-3 py-2">
              {statusMessage}
            </p>
          ) : null}
        </div>
      )}

      <PWAInstallGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        onConfirmInstalled={() => {
          confirmInstalled();
          setGuideOpen(false);
        }}
      />
    </>
  );
};

/**
 * نوار کوچک، ملایم و غیرمزاحم پایین صفحه فقط در بازدید اول.
 * پس از بستن یا اقدام برای نصب، به‌صورت دائمی در localStorage ثبت می‌شود تا دیگر کاربر را آزار ندهد.
 */
export const PWAMobileInstallBanner: React.FC<{ hasBottomNav?: boolean }> = ({
  hasBottomNav = false,
}) => {
  const {
    isStandalone,
    justInstalled,
    isBannerDismissed,
    install,
    dismissBanner,
    confirmInstalled,
    dismissJustInstalled,
  } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [isReadyToShow, setIsReadyToShow] = useState(false);

  useEffect(() => {
    if (!justInstalled) return;
    const timer = window.setTimeout(() => {
      dismissJustInstalled();
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [justInstalled, dismissJustInstalled]);

  useEffect(() => {
    if (typeof window === 'undefined' || isStandalone || isBannerDismissed) {
      return;
    }

    const handleScroll = () => {
      if (window.scrollY > 36) {
        setIsReadyToShow(true);
      }
    };

    const timer = window.setTimeout(() => {
      setIsReadyToShow(true);
    }, 2800);

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isStandalone, isBannerDismissed]);

  const bottomOffsetClass = hasBottomNav
    ? 'bottom-22 sm:bottom-5'
    : 'bottom-4 sm:bottom-5';

  if (justInstalled) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`fixed ${bottomOffsetClass} inset-x-3 sm:inset-x-auto sm:left-5 sm:w-88 z-50 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-[#061138] dark:text-white px-3.5 py-2.5 shadow-[0_12px_32px_-12px_rgba(6,17,56,0.25)] border border-[#A7F3D0] dark:border-emerald-800/80 flex items-center justify-between gap-2.5 animate-in fade-in slide-in-from-bottom-3 duration-300`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/70 text-[#059669] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <p className="text-xs font-bold text-[#065F46] dark:text-emerald-300 truncate">
            اپلیکیشن تایم تو به صفحه اصلی اضافه شد
          </p>
        </div>
        <button
          type="button"
          onClick={dismissJustInstalled}
          aria-label="بستن"
          className="w-6 h-6 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-slate-800 text-[#64748B] flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (isStandalone || (isBannerDismissed && !guideOpen) || (!isReadyToShow && !guideOpen)) {
    return null;
  }

  const handleAction = async () => {
    const res = await install();
    if (res === 'manual_guide') {
      setGuideOpen(true);
      dismissBanner();
    } else {
      dismissBanner();
    }
  };

  return (
    <>
      {!isBannerDismissed && isReadyToShow ? (
        <div
          role="region"
          data-testid="pwa-mobile-install-banner"
          aria-label="پیشنهاد نصب اپلیکیشن تایم تو"
          className={`fixed ${bottomOffsetClass} inset-x-3 sm:inset-x-auto sm:left-5 sm:w-[330px] z-40 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-[#061138] dark:text-white px-3 py-2.5 shadow-[0_12px_32px_-12px_rgba(6,17,56,0.22)] border border-[#E2E8F0] dark:border-slate-700/80 flex items-center justify-between gap-2.5 animate-in fade-in slide-in-from-bottom-3 duration-300`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={PWA_INSTALL_ICON_SRC}
              alt="Timeto"
              className="w-7 h-7 rounded-lg object-cover bg-[#010414] border border-[#E2E8F0] dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#061138] dark:text-white truncate leading-tight">
                نصب اپلیکیشن تایم تو
              </p>
              <p className="text-[10.5px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                دسترسی سریع‌تر روی گوشی
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void handleAction()}
              className="px-3 py-1.5 rounded-xl bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] dark:hover:bg-[#0044CC] text-white text-[11px] font-bold cursor-pointer transition-colors"
            >
              نصب
            </button>
            <button
              type="button"
              onClick={dismissBanner}
              data-testid="pwa-banner-dismiss-btn"
              aria-label="بستن پیشنهاد نصب"
              className="w-7 h-7 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-slate-800 text-[#64748B] dark:text-slate-400 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      <PWAInstallGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        onConfirmInstalled={() => {
          confirmInstalled();
          setGuideOpen(false);
        }}
      />
    </>
  );
};

export const PWAInstallGuideModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onConfirmInstalled: () => void;
}> = ({ isOpen, onClose, onConfirmInstalled }) => {
  const { isIOS, isInAppBrowser, isInstallable, install } = usePWAInstall();

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="راهنمای نصب اپلیکیشن تایم تو روی گوشی"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#061138]/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="relative py-5 px-5 bg-[#02081D] overflow-hidden flex flex-col items-center text-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="absolute top-3 left-3 w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <img
            src={PWA_INSTALL_ICON_SRC}
            alt="Timeto Mobile App Icon"
            className="w-14 h-14 rounded-2xl object-cover bg-[#010414] border border-[#00E5FF]/40 shadow-[0_0_24px_rgba(0,212,255,0.28)]"
          />
          <div className="text-white space-y-1">
            <span className="text-[11px] font-bold text-[#00E5FF] inline-flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5" />
              <span>
                {isIOS
                  ? 'نصب نسخه وب‌اپلیکیشن آیفون (iOS)'
                  : 'نصب وب‌اپلیکیشن روی گوشی'}
              </span>
            </span>
            <h3 className="text-base font-extrabold">
              افزودن آیکون Timeto به صفحه اصلی گوشی
            </h3>
          </div>
        </div>

        <div className="p-5 space-y-3.5 text-right">
          {isInstallable ? (
            <button
              type="button"
              onClick={() => {
                void install().then((res) => {
                  if (res === 'accepted') {
                    onConfirmInstalled();
                    onClose();
                  }
                });
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <Download className="w-4 h-4" />
              <span>نصب خودکار اپلیکیشن Timeto</span>
            </button>
          ) : null}

          {isInAppBrowser ? (
            <div className="p-3 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#FCD34D] dark:border-amber-700 text-[#92400E] dark:text-amber-200 text-xs space-y-1">
              <p className="font-extrabold">
                شما داخل مرورگر اینستاگرام یا تلگرام هستید
              </p>
              <p className="text-[11px] leading-relaxed font-semibold">
                ابتدا روی منوی سه نقطه <strong>(•••)</strong> بالای صفحه بزنید و
                گزینه <strong>Open in Safari / باز کردن در مرورگر اصلی</strong>{' '}
                را انتخاب کنید.
              </p>
            </div>
          ) : null}

          {isIOS ? (
            <p className="text-[11px] text-[#475569] dark:text-slate-300 font-semibold leading-relaxed">
              در گوشی‌های آیفون، نصب برنامه از طریق منوی پایین مرورگر{' '}
              <strong>Safari</strong> در چند ثانیه انجام می‌شود:
            </p>
          ) : null}

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-[#F4F7FB] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#061138] text-[#00E5FF] flex items-center justify-center shrink-0">
                <Share className="w-4 h-4" />
              </div>
              <div>
                <p className="font-extrabold text-[#0B132B] dark:text-slate-100">
                  {isIOS
                    ? '۱. در نوار پایین Safari دکمه Share (اشتراک‌گذاری) را بزنید'
                    : '۱. در بالای مرورگر کروم منوی سه نقطه (⋮) را بزنید'}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#F4F7FB] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#0057FF] text-white flex items-center justify-center shrink-0">
                <PlusSquare className="w-4 h-4" />
              </div>
              <div>
                <p className="font-extrabold text-[#0B132B] dark:text-slate-100">
                  {isIOS
                    ? '۲. منو را بالا بکشید و گزینه «Add to Home Screen» را بزنید'
                    : '۲. گزینه «Install App» یا «Add to Home Screen» را بزنید'}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#A7F3D0] dark:border-emerald-800 flex items-center gap-2.5 text-[#065F46] dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
              <span className="font-bold">
                ۳. دکمه Add را بزنید تا آیکون Timeto به صفحه اصلی اضافه شود
              </span>
            </div>
          </div>

          <div className="pt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={onConfirmInstalled}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              نصب کردم ✓
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 text-[#061138] dark:text-slate-200 text-xs font-extrabold cursor-pointer transition-colors"
            >
              بستن
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
