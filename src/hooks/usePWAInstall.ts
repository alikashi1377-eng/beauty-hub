import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const FIRST_VISIT_BANNER_SEEN_KEY = 'timeto_pwa_first_visit_banner_seen_v5';
const LEGACY_INSTALLED_KEY = 'timeto_pwa_real_appinstalled_v4';
const LEGACY_CONFIRMED_KEY = 'timeto_pwa_confirmed_installed_v3';
const LEGACY_CARD_DISMISS_KEY = 'timeto_pwa_profile_card_dismissed_v1';

const BANNER_DISMISSED_EVENT = 'timeto-pwa-banner-dismissed';
const INSTALLED_SUCCESS_EVENT = 'timeto-pwa-installed-success';

function detectStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone ===
      true
  );
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    detectStandaloneDisplayMode()
  );
  const [isIOS, setIsIOS] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState<boolean>(true);
  const [justInstalled, setJustInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standaloneNow = detectStandaloneDisplayMode();
    const ua = window.navigator.userAgent.toLowerCase();
    const ios =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' &&
        window.navigator.maxTouchPoints > 1);
    const inApp =
      /instagram|fbav|fban|telegram|whatsapp|line\/|snapchat/.test(ua);
    const mobile =
      ios ||
      /android|webos|blackberry|iemobile|opera mini|mobile/.test(ua) ||
      window.matchMedia('(max-width: 767px)').matches;

    setIsStandalone(standaloneNow);
    setIsIOS(ios);
    setIsInAppBrowser(inApp);
    setIsMobileDevice(mobile);

    let hasSeenFirstVisitBanner = false;
    try {
      // پاک‌سازی کلیدهای قدیمی که پس از حذف اپ توسط کاربر، دکمه نصب مجدد را برای همیشه مخفی نگه می‌داشتند
      window.localStorage.removeItem(LEGACY_CONFIRMED_KEY);
      window.localStorage.removeItem(LEGACY_CARD_DISMISS_KEY);

      const alreadySeenNew =
        window.localStorage.getItem(FIRST_VISIT_BANNER_SEEN_KEY) === '1';
      const hadLegacyInstallFlag =
        window.localStorage.getItem(LEGACY_INSTALLED_KEY) === '1';

      if (hadLegacyInstallFlag && !alreadySeenNew) {
        window.localStorage.setItem(FIRST_VISIT_BANNER_SEEN_KEY, '1');
      }
      window.localStorage.removeItem(LEGACY_INSTALLED_KEY);

      hasSeenFirstVisitBanner =
        standaloneNow || alreadySeenNew || hadLegacyInstallFlag;
    } catch {
      hasSeenFirstVisitBanner = standaloneNow;
    }

    setIsBannerDismissed(hasSeenFirstVisitBanner);

    const existingGlobalPrompt = (
      window as unknown as {
        __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
      }
    ).__deferredPwaPrompt;
    if (existingGlobalPrompt) {
      setDeferredPrompt(existingGlobalPrompt);
    }

    const displayModeQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      setIsStandalone(event.matches);
      if (event.matches) {
        setIsBannerDismissed(true);
      }
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      (
        window as unknown as {
          __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
        }
      ).__deferredPwaPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsBannerDismissed(true);
      setJustInstalled(true);
      setDeferredPrompt(null);
      (
        window as unknown as {
          __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
        }
      ).__deferredPwaPrompt = null;
      try {
        window.localStorage.setItem(FIRST_VISIT_BANNER_SEEN_KEY, '1');
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event(INSTALLED_SUCCESS_EVENT));
    };

    const handleCustomSuccess = () => {
      setIsBannerDismissed(true);
      setJustInstalled(true);
    };

    const handleBannerDismissedSync = () => {
      setIsBannerDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener(INSTALLED_SUCCESS_EVENT, handleCustomSuccess);
    window.addEventListener(BANNER_DISMISSED_EVENT, handleBannerDismissedSync);
    if (typeof displayModeQuery.addEventListener === 'function') {
      displayModeQuery.addEventListener('change', handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener(INSTALLED_SUCCESS_EVENT, handleCustomSuccess);
      window.removeEventListener(
        BANNER_DISMISSED_EVENT,
        handleBannerDismissedSync
      );
      if (typeof displayModeQuery.removeEventListener === 'function') {
        displayModeQuery.removeEventListener('change', handleDisplayModeChange);
      }
    };
  }, []);

  const dismissBanner = () => {
    setIsBannerDismissed(true);
    try {
      window.localStorage.setItem(FIRST_VISIT_BANNER_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(BANNER_DISMISSED_EVENT));
  };

  /**
   * تأیید پایان راهنمای دستی نصب:
   * فقط بنر بازدید اول را برای همیشه می‌بندد و پیام موفقیت کوتاه نشان می‌دهد،
   * اما دکمه‌های دائمی «نصب مجدد» در پروفایل/تنظیمات/فوتر را فقط در حالت اجرای تمام‌صفحه (standalone) مخفی می‌کند
   * تا اگر کاربر بعداً اپ را حذف کرد، همیشه بتواند از مرورگر دوباره آن را نصب کند.
   */
  const confirmInstalled = () => {
    setIsBannerDismissed(true);
    setJustInstalled(true);
    try {
      window.localStorage.setItem(FIRST_VISIT_BANNER_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(BANNER_DISMISSED_EVENT));
    window.dispatchEvent(new Event(INSTALLED_SUCCESS_EVENT));
  };

  const dismissJustInstalled = () => {
    setJustInstalled(false);
  };

  const install = async (): Promise<
    'accepted' | 'dismissed' | 'manual_guide'
  > => {
    const activePrompt =
      deferredPrompt ||
      (
        window as unknown as {
          __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
        }
      ).__deferredPwaPrompt ||
      null;

    if (!activePrompt) {
      return 'manual_guide';
    }

    // Clear reference immediately because beforeinstallprompt can only be invoked once
    setDeferredPrompt(null);
    (
      window as unknown as {
        __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
      }
    ).__deferredPwaPrompt = null;

    try {
      await activePrompt.prompt();
      const choice = await activePrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setIsBannerDismissed(true);
        setJustInstalled(true);
        try {
          window.localStorage.setItem(FIRST_VISIT_BANNER_SEEN_KEY, '1');
        } catch {
          // ignore
        }
        window.dispatchEvent(new Event(BANNER_DISMISSED_EVENT));
        window.dispatchEvent(new Event(INSTALLED_SUCCESS_EVENT));
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'manual_guide';
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isStandalone,
    /** فقط وقتی اپ واقعاً در حالت نصب‌شده (Standalone) اجرا می‌شود true است؛ در مرورگر همیشه اجازه نصب مجدد می‌دهد */
    isInstalled: isStandalone,
    justInstalled,
    isIOS,
    isInAppBrowser,
    isMobileDevice,
    isBannerDismissed,
    isCardDismissed: false,
    install,
    dismissBanner,
    dismissCard: dismissBanner,
    confirmInstalled,
    dismissJustInstalled,
  };
}
