import { AppointmentStatus, type AppointmentItem, type PlatformBusinessNoticeItem } from '../types';

export const BUSINESS_WELCOME_NOTICE_TITLE =
  'به تایم‌تو خوش آمدید! کسب‌وکار شما آماده جذب مشتری است';
export const BUSINESS_WELCOME_NOTICE_MESSAGE =
  'صفحه رزرو آنلاین شما فعال است و مشتریان می‌توانند مستقیم نوبت بگیرند. برای جذب سریع‌تر مشتری، از کد تخفیف، استوری‌ساز اینستاگرام و کمپین‌ها استفاده کنید.';

export function isLegacyBusinessWelcomeNotice(
  notice: Pick<PlatformBusinessNoticeItem, 'title' | 'message'>
): boolean {
  const t = (notice.title || '').trim();
  const m = (notice.message || '').trim();
  return (
    t.includes('تکمیل پروفایل و تایید قرارداد') ||
    m.includes('تیک تایید مفاد قرارداد همکاری') ||
    m.includes('کسب‌وکار شما ثبت اولیه شد')
  );
}

export function isBusinessWelcomeNotice(
  notice: Pick<PlatformBusinessNoticeItem, 'title' | 'message'>
): boolean {
  return (
    (notice.title || '').trim() === BUSINESS_WELCOME_NOTICE_TITLE ||
    isLegacyBusinessWelcomeNotice(notice)
  );
}

export function normalizePlatformBusinessNotice(
  notice: PlatformBusinessNoticeItem
): PlatformBusinessNoticeItem {
  if (!isLegacyBusinessWelcomeNotice(notice)) {
    return notice;
  }
  return {
    ...notice,
    title: BUSINESS_WELCOME_NOTICE_TITLE,
    message: BUSINESS_WELCOME_NOTICE_MESSAGE,
  };
}

export interface BusinessPushPreferences {
  enabled: boolean;
  onNewBooking: boolean;
  onCancelled: boolean;
  onRescheduled: boolean;
  onWorkshopEnrollment: boolean;
  promptHandled: boolean;
  updatedAtMs: number;
}

export type BrowserNotifPermissionState = NotificationPermission | 'unsupported';

const DEFAULT_PUSH_PREFS: BusinessPushPreferences = {
  enabled: false,
  onNewBooking: true,
  onCancelled: true,
  onRescheduled: true,
  onWorkshopEnrollment: true,
  promptHandled: false,
  updatedAtMs: 0,
};

function storageKeyForBusiness(businessId?: string | null): string {
  const safeId = (businessId || 'default').trim() || 'default';
  return `timeto_biz_push_prefs_v1_${safeId}`;
}

export function getBrowserNotificationPermission(): BrowserNotifPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export function readBusinessPushPrefs(
  businessId?: string | null
): BusinessPushPreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_PUSH_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(storageKeyForBusiness(businessId));
    if (!raw) return { ...DEFAULT_PUSH_PREFS };
    const parsed = JSON.parse(raw) as Partial<BusinessPushPreferences>;
    return {
      ...DEFAULT_PUSH_PREFS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_PUSH_PREFS };
  }
}

export function saveBusinessPushPrefs(
  businessId: string | null | undefined,
  patch: Partial<BusinessPushPreferences>
): BusinessPushPreferences {
  const current = readBusinessPushPrefs(businessId);
  const next: BusinessPushPreferences = {
    ...current,
    ...patch,
    updatedAtMs: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        storageKeyForBusiness(businessId),
        JSON.stringify(next)
      );
    } catch {
      // ignore storage restrictions
    }
  }
  return next;
}

function sessionSnoozeKeyForBusiness(businessId?: string | null): string {
  const safeId = (businessId || 'default').trim() || 'default';
  return `timeto_biz_push_snoozed_v1_${safeId}`;
}

export function markBusinessPushPromptSnoozedSession(
  businessId?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(sessionSnoozeKeyForBusiness(businessId), '1');
  } catch {
    // ignore storage restrictions
  }
}

export function isBusinessPushPromptSnoozedSession(
  businessId?: string | null
): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.sessionStorage.getItem(sessionSnoozeKeyForBusiness(businessId)) ===
      '1'
    );
  } catch {
    return false;
  }
}

export function shouldAutoShowBusinessNotifPrompt(
  businessId?: string | null
): boolean {
  if (typeof window === 'undefined') return false;
  if (!businessId) return false;
  const prefs = readBusinessPushPrefs(businessId);
  const perm = getBrowserNotificationPermission();
  if (prefs.enabled || perm === 'granted' || perm === 'denied' || perm === 'unsupported') {
    return false;
  }
  if (isBusinessPushPromptSnoozedSession(businessId)) {
    return false;
  }
  return true;
}

export async function showBrowserOrSwNotification(
  title: string,
  body: string,
  tag: string
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  const options: NotificationOptions = {
    body,
    tag,
    dir: 'rtl',
    lang: 'fa',
    icon: '/pwa-192x192.png?v=6',
    badge: '/pwa-192x192.png?v=6',
  };

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker?.controller) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // fallback to window Notification constructor
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export async function requestBusinessBrowserNotifications(
  businessId?: string | null
): Promise<{
  status: 'granted' | 'denied' | 'default' | 'unsupported';
  prefs: BusinessPushPreferences;
}> {
  const perm = getBrowserNotificationPermission();
  if (perm === 'unsupported') {
    const prefs = saveBusinessPushPrefs(businessId, {
      enabled: false,
      promptHandled: true,
    });
    return { status: 'unsupported', prefs };
  }

  if (perm === 'granted') {
    const prefs = saveBusinessPushPrefs(businessId, {
      enabled: true,
      promptHandled: true,
    });
    void showBrowserOrSwNotification(
      'اعلان‌های تایم‌تو فعال است ✓',
      'از این پس رزروهای جدید، لغو و تغییرات نوبت بلافاصله برای شما ارسال می‌شود.',
      'timeto-notif-welcome'
    );
    return { status: 'granted', prefs };
  }

  if (perm === 'denied') {
    const prefs = saveBusinessPushPrefs(businessId, {
      enabled: false,
      promptHandled: true,
    });
    return { status: 'denied', prefs };
  }

  try {
    const result = await Notification.requestPermission();
    const isGranted = result === 'granted';
    const prefs = saveBusinessPushPrefs(businessId, {
      enabled: isGranted,
      promptHandled: true,
    });
    if (isGranted) {
      void showBrowserOrSwNotification(
        'اعلان‌های گوشی تایم‌تو فعال شد ✓',
        'رزرو جدید، لغو و جابه‌جایی نوبت‌ها همان لحظه روی دستگاه شما نمایش داده می‌شود.',
        'timeto-notif-activated'
      );
    }
    return { status: result, prefs };
  } catch {
    const prefs = saveBusinessPushPrefs(businessId, {
      enabled: false,
      promptHandled: true,
    });
    return { status: 'denied', prefs };
  }
}

export function dispatchBusinessPushNotification(params: {
  businessId?: string | null;
  event: 'NEW_BOOKING' | 'CANCELLED' | 'RESCHEDULED' | 'WORKSHOP_ENROLLMENT';
  title: string;
  body: string;
  tag?: string;
}): void {
  const prefs = readBusinessPushPrefs(params.businessId);
  if (!prefs.enabled) return;
  if (params.event === 'NEW_BOOKING' && !prefs.onNewBooking) return;
  if (params.event === 'CANCELLED' && !prefs.onCancelled) return;
  if (params.event === 'RESCHEDULED' && !prefs.onRescheduled) return;
  if (params.event === 'WORKSHOP_ENROLLMENT' && !prefs.onWorkshopEnrollment) {
    return;
  }
  void showBrowserOrSwNotification(
    params.title,
    params.body,
    params.tag || `timeto-${params.event.toLowerCase()}`
  );
}

export interface BusinessAppointmentSnapshot {
  status: AppointmentStatus;
  dateJalali: string;
  timeSlot: string;
}

export interface BusinessDetectedNotification {
  event: 'NEW_BOOKING' | 'CANCELLED' | 'RESCHEDULED';
  title: string;
  body: string;
  tag: string;
}

/**
 * گارد جلوگیری از ارسال اعلان‌های کاذب روی نوبت‌های قدیمی در زمان بارگذاری اولیه داده‌ها
 */
export function shouldWaitBeforeInitializingNotificationSnapshot(params: {
  isLoadingInitialData: boolean;
  isBusinessWorkspaceLoading?: boolean;
}): boolean {
  return Boolean(params.isLoadingInitialData || params.isBusinessWorkspaceLoading);
}

/**
 * تشخیص نوبت‌های جدید یا لغو/تغییریافته برای ارسال اعلان لحظه‌ای روی دستگاه صاحب کسب‌وکار
 */
export function detectBusinessAppointmentTransitions(params: {
  previousMap: Record<string, BusinessAppointmentSnapshot>;
  currentAppointments: AppointmentItem[];
}): BusinessDetectedNotification[] {
  const alerts: BusinessDetectedNotification[] = [];

  for (const apt of params.currentAppointments) {
    const prev = params.previousMap[apt.id];
    const custLabel = apt.customerName || 'مشتری جدید';
    const srvLabel = apt.serviceTitle || 'خدمات زیبایی';

    if (!prev) {
      if (
        apt.status === AppointmentStatus.Pending ||
        apt.status === AppointmentStatus.Confirmed
      ) {
        alerts.push({
          event: 'NEW_BOOKING',
          title: `رزرو جدید در ${apt.businessName || 'سالن شما'}`,
          body: `${custLabel} · ${srvLabel} (${apt.dateJalali} ساعت ${apt.timeSlot})`,
          tag: `timeto-biz-new-${apt.id}`,
        });
      }
      continue;
    }

    if (
      prev.status !== AppointmentStatus.Cancelled &&
      apt.status === AppointmentStatus.Cancelled &&
      apt.cancelledByRole !== 'BUSINESS_OWNER'
    ) {
      alerts.push({
        event: 'CANCELLED',
        title: `لغو نوبت توسط ${custLabel}`,
        body: `${srvLabel} · ${apt.dateJalali} ساعت ${apt.timeSlot}`,
        tag: `timeto-biz-cancel-${apt.id}`,
      });
    } else if (
      apt.status !== AppointmentStatus.Cancelled &&
      (prev.dateJalali !== apt.dateJalali || prev.timeSlot !== apt.timeSlot)
    ) {
      alerts.push({
        event: 'RESCHEDULED',
        title: `تغییر زمان نوبت ${custLabel}`,
        body: `${srvLabel} · زمان جدید: ${apt.dateJalali} ساعت ${apt.timeSlot}`,
        tag: `timeto-biz-resched-${apt.id}-${apt.dateJalali}-${apt.timeSlot}`,
      });
    }
  }

  return alerts;
}
