import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { dispatchTimetoUpdateAvailable } from './components/ui/AppUpdateBanner';

if (typeof window !== 'undefined') {
  const isPreviewOrIframe =
    import.meta.env.DEV ||
    window.self !== window.top ||
    window.location.hostname.endsWith('.run.app') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  // ۱. بررسی زنده نسخه سرور (/api/v1/app-version) جهت اطلاع‌رسانی خودکار بروزرسانی به تمام کاربران
  let initialServerVersion: string | null = null;
  const checkServerAppVersion = async () => {
    try {
      const res = await fetch('/api/v1/app-version', {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { version?: string };
      const nextVersion = String(data?.version || '').trim();
      if (!nextVersion) return;
      if (!initialServerVersion) {
        initialServerVersion = nextVersion;
        return;
      }
      if (nextVersion !== initialServerVersion) {
        dispatchTimetoUpdateAvailable({
          reason: 'version',
          version: nextVersion,
        });
      }
    } catch {
      // offline or unreachable — skip silently
    }
  };

  const scheduleInitialVersionCheck = () => {
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof winWithIdle.requestIdleCallback === 'function') {
      winWithIdle.requestIdleCallback(
        () => {
          void checkServerAppVersion();
        },
        { timeout: 3500 }
      );
    } else {
      window.setTimeout(() => {
        void checkServerAppVersion();
      }, 2500);
    }
  };
  scheduleInitialVersionCheck();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkServerAppVersion();
    }
  });
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkServerAppVersion();
    }
  }, 5 * 60 * 1000);

  // ۲. مدیریت Service Worker برای PWA در محیط تولید
  if ('serviceWorker' in navigator) {
    if (isPreviewOrIframe) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const registration of registrations) {
            void registration.unregister().catch(() => {});
          }
        })
        .catch(() => {});
    } else {
      let refreshing = false;
      const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadControllerAtBoot || refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js', { updateViaCache: 'none' })
          .then((registration) => {
            if (registration.waiting && navigator.serviceWorker.controller) {
              dispatchTimetoUpdateAvailable({ reason: 'sw' });
            }
            registration.addEventListener('updatefound', () => {
              const newWorker = registration.installing;
              if (!newWorker) return;
              newWorker.addEventListener('statechange', () => {
                if (
                  newWorker.state === 'installed' &&
                  navigator.serviceWorker.controller
                ) {
                  dispatchTimetoUpdateAvailable({ reason: 'sw' });
                }
              });
            });

            document.addEventListener('visibilitychange', () => {
              if (document.visibilityState === 'visible') {
                void registration.update().catch(() => {});
              }
            });
          })
          .catch(() => {
            // Service worker registration optional in restricted contexts
          });
      });
    }
  }
}

createRoot(document.getElementById('root')!).render(<App />);
