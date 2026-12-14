import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const REAL_INSTALLED_STORAGE_KEY = 'timeto_pwa_real_appinstalled_v4';
const BANNER_DISMISS_STORAGE_KEY = 'timeto_pwa_banner_dismissed_v4';
const CARD_DISMISS_STORAGE_KEY = 'timeto_pwa_profile_card_dismissed_v1';

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const [isCardDismissed, setIsCardDismissed] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;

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

    setIsIOS(ios);
    setIsInAppBrowser(inApp);
    setIsMobileDevice(mobile);

    let realAppInstalled = false;
    let bannerDismissed = false;
    let cardDismissed = false;
    try {
      // پاک کردن کلید قدیمی که باعث مخفی شدن کاذب دکمه نصب در آیفون می‌شد
      window.localStorage.removeItem('timeto_pwa_confirmed_installed_v3');
      realAppInstalled =
        window.localStorage.getItem(REAL_INSTALLED_STORAGE_KEY) === '1';
      bannerDismissed =
        window.sessionStorage.getItem(BANNER_DISMISS_STORAGE_KEY) === '1';
      cardDismissed =
        window.localStorage.getItem(CARD_DISMISS_STORAGE_KEY) === '1';
    } catch {
      // ignore storage errors
    }

    setIsInstalled(isStandalone || realAppInstalled);
    setIsBannerDismissed(bannerDismissed);
    setIsCardDismissed(cardDismissed);

    const existingGlobalPrompt = (
      window as unknown as {
        __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
      }
    ).__deferredPwaPrompt;
    if (existingGlobalPrompt) {
      setDeferredPrompt(existingGlobalPrompt);
    }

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
      setIsInstalled(true);
      setIsBannerDismissed(true);
      setJustInstalled(true);
      setDeferredPrompt(null);
      (
        window as unknown as {
          __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
        }
      ).__deferredPwaPrompt = null;
      try {
        window.localStorage.setItem(REAL_INSTALLED_STORAGE_KEY, '1');
        window.sessionStorage.setItem(BANNER_DISMISS_STORAGE_KEY, '1');
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event('timeto-pwa-installed-success'));
    };

    const handleCustomSuccess = () => {
      setIsInstalled(true);
      setIsBannerDismissed(true);
      setJustInstalled(true);
    };

    const handleCardDismissedSync = () => {
      setIsCardDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener(
      'timeto-pwa-installed-success',
      handleCustomSuccess
    );
    window.addEventListener(
      'timeto-pwa-card-dismissed',
      handleCardDismissedSync
    );

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener(
        'timeto-pwa-installed-success',
        handleCustomSuccess
      );
      window.removeEventListener(
        'timeto-pwa-card-dismissed',
        handleCardDismissedSync
      );
    };
  }, []);

  const dismissBanner = () => {
    setIsBannerDismissed(true);
    try {
      window.sessionStorage.setItem(BANNER_DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  };

  const dismissCard = () => {
    setIsCardDismissed(true);
    try {
      window.localStorage.setItem(CARD_DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event('timeto-pwa-card-dismissed'));
  };

  const confirmInstalled = () => {
    setIsInstalled(true);
    setIsBannerDismissed(true);
    setJustInstalled(true);
    try {
      window.localStorage.setItem(REAL_INSTALLED_STORAGE_KEY, '1');
      window.sessionStorage.setItem(BANNER_DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event('timeto-pwa-installed-success'));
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
        setIsInstalled(true);
        setIsBannerDismissed(true);
        setJustInstalled(true);
        try {
          window.localStorage.setItem(REAL_INSTALLED_STORAGE_KEY, '1');
          window.sessionStorage.setItem(BANNER_DISMISS_STORAGE_KEY, '1');
        } catch {
          // ignore
        }
        window.dispatchEvent(new Event('timeto-pwa-installed-success'));
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      // If browser blocks or rejects native prompt (e.g. iframe or already consumed), fall back to manual guide cleanly
      return 'manual_guide';
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    justInstalled,
    isIOS,
    isInAppBrowser,
    isMobileDevice,
    isBannerDismissed,
    isCardDismissed,
    install,
    dismissBanner,
    dismissCard,
    confirmInstalled,
    dismissJustInstalled,
  };
}

