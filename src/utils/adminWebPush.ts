import { getSavedSessionToken } from '../services/apiClient';

export interface AdminWebPushStatus {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  isStandalonePwa: boolean;
  isIosBrowserNeedingInstall: boolean;
  isSubscribedOnDevice: boolean;
  serverSubscriptionCount: number;
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getSavedSessionToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra || {}),
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function detectAdminWebPushEnvironment(): {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  isStandalonePwa: boolean;
  isIosBrowserNeedingInstall: boolean;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      permission: 'unsupported',
      isStandalonePwa: false,
      isIosBrowserNeedingInstall: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const navWithStandalone = navigator as Navigator & { standalone?: boolean };
  const isStandalonePwa =
    Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
    Boolean(navWithStandalone.standalone);

  const hasPushApi =
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window;

  return {
    supported: hasPushApi,
    permission: 'Notification' in window ? Notification.permission : 'unsupported',
    isStandalonePwa,
    isIosBrowserNeedingInstall: isIos && !isStandalonePwa,
  };
}

async function ensureAdminServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration('/sw.js');
  const reg = existing || (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
  try {
    await reg.update();
  } catch {
    // ignore transient update failure
  }
  if (reg.waiting) {
    reg.waiting.postMessage({ type: 'SKIP_WAITING' });
  }
  await navigator.serviceWorker.ready;
  return reg;
}

export async function getAdminWebPushStatus(
  dataMode: 'real' | 'mock' = 'real'
): Promise<AdminWebPushStatus> {
  const env = detectAdminWebPushEnvironment();
  let isSubscribedOnDevice = false;
  let serverSubscriptionCount = 0;

  if (env.supported) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      isSubscribedOnDevice = Boolean(sub);

      if (dataMode === 'real') {
        const qs = sub?.endpoint
          ? `?endpoint=${encodeURIComponent(sub.endpoint)}`
          : '';
        const res = await fetch(`/api/v1/admin/push/status${qs}`, {
          credentials: 'include',
          headers: buildAuthHeaders(),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            subscribedCount?: number;
            hasEndpoint?: boolean;
          };
          serverSubscriptionCount = Number(json.subscribedCount || 0);
          if (sub && json.hasEndpoint === false) {
            // همگام‌سازی مجدد اشتراک مرورگر با سرور در صورت پاک شدن دیتابیس
            await fetch('/api/v1/admin/push/subscribe', {
              method: 'POST',
              credentials: 'include',
              headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
              body: JSON.stringify({ subscription: sub.toJSON() }),
            }).catch(() => {});
          }
        }
      }
    } catch {
      // ignore transient status errors
    }
  }

  return {
    ...env,
    isSubscribedOnDevice,
    serverSubscriptionCount,
  };
}

export async function enableAdminWebPush(
  dataMode: 'real' | 'mock' = 'real'
): Promise<{
  ok: boolean;
  message: string;
  status: AdminWebPushStatus;
}> {
  const env = detectAdminWebPushEnvironment();
  if (!env.supported) {
    const status = await getAdminWebPushStatus(dataMode);
    return {
      ok: false,
      message: env.isIosBrowserNeedingInstall
        ? 'در آیفون ابتدا از منوی Share گزینه Add to Home Screen را بزنید و پنل را از صفحه اصلی باز کنید.'
        : 'مرورگر فعلی از اعلان پس‌زمینه پشتیبانی نمی‌کند.',
      status,
    };
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();
  if (permission !== 'granted') {
    const status = await getAdminWebPushStatus(dataMode);
    return {
      ok: false,
      message:
        'دسترسی اعلان در مرورگر مسدود شده است. از تنظیمات مرورگر یا گوشی مجوز Notifications را فعال کنید.',
      status,
    };
  }

  const reg = await ensureAdminServiceWorkerRegistration();
  if (dataMode !== 'real') {
    const status = await getAdminWebPushStatus(dataMode);
    return {
      ok: true,
      message: 'اعلان مرورگر برای تست محلی فعال شد.',
      status: { ...status, isSubscribedOnDevice: true },
    };
  }

  const statusRes = await fetch('/api/v1/admin/push/status', {
    credentials: 'include',
    headers: buildAuthHeaders(),
  });
  if (!statusRes.ok) {
    const status = await getAdminWebPushStatus(dataMode);
    return {
      ok: false,
      message: 'خطا در ارتباط با سرور اعلان‌ها. لطفاً صفحه را یک بار تازه‌سازی کنید.',
      status,
    };
  }
  const statusJson = (await statusRes.json()) as { publicKey?: string };
  const publicKey = String(statusJson.publicKey || '').trim();
  if (!publicKey) {
    const status = await getAdminWebPushStatus(dataMode);
    return {
      ok: false,
      message: 'کلید امنیتی اعلان روی سرور آماده نیست.',
      status,
    };
  }

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const subRes = await fetch('/api/v1/admin/push/subscribe', {
    method: 'POST',
    credentials: 'include',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ subscription: sub.toJSON() }),
  });

  if (!subRes.ok) {
    const status = await getAdminWebPushStatus(dataMode);
    return {
      ok: false,
      message: 'ثبت اشتراک اعلان روی سرور انجام نشد.',
      status,
    };
  }

  const nextStatus = await getAdminWebPushStatus(dataMode);
  return {
    ok: true,
    message:
      'اعلان گوشی فعال شد! از این پس ثبت کسب‌وکارها و رزروهای جدید روی گوشی شما می‌آید.',
    status: nextStatus,
  };
}

export async function disableAdminWebPush(
  dataMode: 'real' | 'mock' = 'real'
): Promise<{
  ok: boolean;
  message: string;
  status: AdminWebPushStatus;
}> {
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        if (dataMode === 'real') {
          await fetch('/api/v1/admin/push/unsubscribe', {
            method: 'POST',
            credentials: 'include',
            headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ endpoint: sub.endpoint }),
          }).catch(() => {});
        }
        await sub.unsubscribe().catch(() => {});
      }
    }
  } catch {
    // ignore
  }
  const status = await getAdminWebPushStatus(dataMode);
  return {
    ok: true,
    message: 'ارسال اعلان پس‌زمینه روی این دستگاه غیرفعال شد.',
    status,
  };
}

export async function sendAdminTestPush(
  dataMode: 'real' | 'mock' = 'real'
): Promise<{ ok: boolean; message: string }> {
  if (dataMode !== 'real') {
    if ('serviceWorker' in navigator && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg) {
        await reg.showNotification('تست اعلان گوشی تایم‌تو', {
          body: 'اتصال اعلان روی این دستگاه فعال است.',
          dir: 'rtl',
          lang: 'fa',
          icon: '/pwa-192x192.png?v=6',
        });
        return { ok: true, message: 'اعلان آزمایشی نمایش داده شد.' };
      }
    }
    return { ok: false, message: 'ابتدا اعلان گوشی را فعال کنید.' };
  }

  const res = await fetch('/api/v1/admin/push/test', {
    method: 'POST',
    credentials: 'include',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    return { ok: false, message: 'ارسال اعلان آزمایشی ناموفق بود.' };
  }
  const data = (await res.json()) as { sent?: number; total?: number };
  if (!data.sent) {
    return {
      ok: false,
      message: 'دستگاه فعالی برای دریافت اعلان ثبت نشده است. مجدداً اعلان را فعال کنید.',
    };
  }
  return {
    ok: true,
    message: 'اعلان آزمایشی به گوشی شما ارسال شد.',
  };
}
