import {
  getBrowserNotificationPermission,
  showBrowserOrSwNotification,
  type BrowserNotifPermissionState,
} from './businessNotifications';
import { AppointmentItem, AppointmentStatus, BusinessWorkshopItem, WorkshopRegistrationItem } from '../types';
import { normalizeIranMobileInput } from './formatters';

export interface CustomerPushPreferences {
  enabled: boolean;
  onBookingConfirmed: boolean;
  onBookingCancelled: boolean;
  onBookingRescheduled: boolean;
  onBookingReminder: boolean;
  onWorkshopUpdates: boolean;
  promptDismissed: boolean;
  updatedAtMs: number;
}

export type CustomerNotificationEvent =
  | 'BOOKING_CONFIRMED'
  | 'BOOKING_CANCELLED'
  | 'BOOKING_RESCHEDULED'
  | 'BOOKING_REMINDER'
  | 'WORKSHOP_CONFIRMED'
  | 'WORKSHOP_REMINDER';

const CUSTOMER_PUSH_PREFS_PREFIX = 'timeto_customer_push_prefs_v1_';
const CUSTOMER_NOTIF_SENT_LOG_PREFIX = 'timeto_customer_notif_sent_v1_';

const DEFAULT_CUSTOMER_PUSH_PREFS: CustomerPushPreferences = {
  enabled: false,
  onBookingConfirmed: true,
  onBookingCancelled: true,
  onBookingRescheduled: true,
  onBookingReminder: true,
  onWorkshopUpdates: true,
  promptDismissed: false,
  updatedAtMs: 0,
};

function normalizeCustomerKey(userKey?: string | null): string {
  const raw = String(userKey || '').trim();
  if (!raw) return 'guest';
  const normalizedPhone = normalizeIranMobileInput(raw);
  return normalizedPhone || raw.toLowerCase();
}

export function readCustomerPushPrefs(
  userKey?: string | null,
  storage?: Pick<Storage, 'getItem'> | null
): CustomerPushPreferences {
  const key = normalizeCustomerKey(userKey);
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return { ...DEFAULT_CUSTOMER_PUSH_PREFS };
  try {
    const raw = store.getItem(`${CUSTOMER_PUSH_PREFS_PREFIX}${key}`);
    if (!raw) return { ...DEFAULT_CUSTOMER_PUSH_PREFS };
    const parsed = JSON.parse(raw) as Partial<CustomerPushPreferences>;
    return {
      ...DEFAULT_CUSTOMER_PUSH_PREFS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_CUSTOMER_PUSH_PREFS };
  }
}

export function saveCustomerPushPrefs(
  userKey: string | null | undefined,
  patch: Partial<CustomerPushPreferences>,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null
): CustomerPushPreferences {
  const key = normalizeCustomerKey(userKey);
  const current = readCustomerPushPrefs(key, storage);
  const next: CustomerPushPreferences = {
    ...current,
    ...patch,
    updatedAtMs: Date.now(),
  };
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  try {
    store?.setItem(`${CUSTOMER_PUSH_PREFS_PREFIX}${key}`, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function dismissCustomerNotifPrompt(userKey?: string | null): void {
  saveCustomerPushPrefs(userKey, { promptDismissed: true });
}

export function disableCustomerBrowserNotifications(
  userKey?: string | null
): CustomerPushPreferences {
  return saveCustomerPushPrefs(userKey, {
    enabled: false,
    promptDismissed: true,
  });
}

export function getCustomerNotificationUiStatus(
  userKey?: string | null
): {
  permission: BrowserNotifPermissionState;
  enabled: boolean;
  prefs: CustomerPushPreferences;
} {
  const permission = getBrowserNotificationPermission();
  const prefs = readCustomerPushPrefs(userKey);
  const enabled = Boolean(prefs.enabled && permission === 'granted');
  return { permission, enabled, prefs };
}

export function shouldShowCustomerNotifPromptCard(
  userKey?: string | null
): boolean {
  if (typeof window === 'undefined') return false;
  const { permission, enabled, prefs } = getCustomerNotificationUiStatus(userKey);
  if (enabled || prefs.promptDismissed || permission === 'unsupported') {
    return false;
  }
  return true;
}

export async function requestCustomerBrowserNotifications(
  userKey?: string | null
): Promise<{
  status: 'granted' | 'denied' | 'default' | 'unsupported';
  prefs: CustomerPushPreferences;
}> {
  const perm = getBrowserNotificationPermission();
  if (perm === 'unsupported') {
    const prefs = saveCustomerPushPrefs(userKey, { enabled: false });
    return { status: 'unsupported', prefs };
  }

  let finalPerm: NotificationPermission =
    perm === 'granted' || perm === 'denied' ? perm : 'default';

  if (finalPerm === 'default') {
    try {
      finalPerm = await Notification.requestPermission();
    } catch {
      finalPerm = 'denied';
    }
  }

  if (finalPerm === 'granted') {
    const prefs = saveCustomerPushPrefs(userKey, {
      enabled: true,
      promptDismissed: true,
    });
    void showBrowserOrSwNotification(
      'اعلان‌های تایم‌تو فعال شد',
      'از این پس تایید، لغو، جابه‌جایی و یادآوری نوبت‌ها و ورکشاپ‌های شما روی گوشی ارسال می‌شود.',
      `timeto-customer-welcome-${Date.now()}`
    );
    return { status: 'granted', prefs };
  }

  const prefs = saveCustomerPushPrefs(userKey, { enabled: false });
  return { status: finalPerm, prefs };
}

export function hasDispatchedCustomerNotifKey(
  userKey: string | null | undefined,
  dedupeKey: string,
  storage?: Pick<Storage, 'getItem'> | null
): boolean {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return false;
  try {
    const raw = store.getItem(
      `${CUSTOMER_NOTIF_SENT_LOG_PREFIX}${normalizeCustomerKey(userKey)}`
    );
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(dedupeKey);
  } catch {
    return false;
  }
}

export function markCustomerNotifKeyDispatched(
  userKey: string | null | undefined,
  dedupeKey: string,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null
): void {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;
  try {
    const storageKey = `${CUSTOMER_NOTIF_SENT_LOG_PREFIX}${normalizeCustomerKey(userKey)}`;
    const raw = store.getItem(storageKey);
    const prev: string[] = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(prev)
      ? Array.from(new Set([...prev.slice(-120), dedupeKey]))
      : [dedupeKey];
    store.setItem(storageKey, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function dispatchCustomerPushNotification(params: {
  userKey?: string | null;
  event: CustomerNotificationEvent;
  title: string;
  body: string;
  tag?: string;
  dedupeKey?: string;
}): boolean {
  if (typeof window === 'undefined') return false;
  const prefs = readCustomerPushPrefs(params.userKey);
  if (!prefs.enabled) return false;
  if (getBrowserNotificationPermission() !== 'granted') return false;

  if (params.event === 'BOOKING_CONFIRMED' && !prefs.onBookingConfirmed) {
    return false;
  }
  if (params.event === 'BOOKING_CANCELLED' && !prefs.onBookingCancelled) {
    return false;
  }
  if (params.event === 'BOOKING_RESCHEDULED' && !prefs.onBookingRescheduled) {
    return false;
  }
  if (params.event === 'BOOKING_REMINDER' && !prefs.onBookingReminder) {
    return false;
  }
  if (
    (params.event === 'WORKSHOP_CONFIRMED' ||
      params.event === 'WORKSHOP_REMINDER') &&
    !prefs.onWorkshopUpdates
  ) {
    return false;
  }

  if (
    params.dedupeKey &&
    hasDispatchedCustomerNotifKey(params.userKey, params.dedupeKey)
  ) {
    return false;
  }
  if (params.dedupeKey) {
    markCustomerNotifKeyDispatched(params.userKey, params.dedupeKey);
  }

  void showBrowserOrSwNotification(
    params.title,
    params.body,
    params.tag || `timeto-cust-${params.event}-${Date.now()}`
  );
  return true;
}

export interface CustomerAppointmentSnapshot {
  status: AppointmentStatus;
  dateJalali: string;
  timeSlot: string;
}

export interface CustomerDetectedNotification {
  event: CustomerNotificationEvent;
  title: string;
  body: string;
  dedupeKey: string;
}

/**
 * تشخیص تغییرات وضعیت یا زمان نوبت‌های مشتری برای ارسال اعلان واقعی
 * (تایید، لغو و جابه‌جایی نوبت)
 */
export function detectCustomerAppointmentTransitions(params: {
  previousMap: Record<string, CustomerAppointmentSnapshot>;
  currentAppointments: AppointmentItem[];
}): CustomerDetectedNotification[] {
  const alerts: CustomerDetectedNotification[] = [];

  for (const appt of params.currentAppointments) {
    const prev = params.previousMap[appt.id];
    const salonLabel = appt.businessName || 'سالن زیبایی';
    const serviceLabel = appt.serviceTitle || 'خدمات زیبایی';

    if (!prev) {
      if (appt.status === AppointmentStatus.Confirmed) {
        alerts.push({
          event: 'BOOKING_CONFIRMED',
          title: `نوبت شما در ${salonLabel} ثبت شد`,
          body: `${serviceLabel} — ${appt.dateJalali} ساعت ${appt.timeSlot}`,
          dedupeKey: `appt-confirmed-${appt.id}-${appt.dateJalali}-${appt.timeSlot}`,
        });
      }
      continue;
    }

    if (
      prev.status !== AppointmentStatus.Confirmed &&
      appt.status === AppointmentStatus.Confirmed
    ) {
      alerts.push({
        event: 'BOOKING_CONFIRMED',
        title: `نوبت شما در ${salonLabel} تایید شد`,
        body: `${serviceLabel} برای ${appt.dateJalali} ساعت ${appt.timeSlot} تایید گردید.`,
        dedupeKey: `appt-confirmed-${appt.id}-${appt.dateJalali}-${appt.timeSlot}`,
      });
    } else if (
      prev.status !== AppointmentStatus.Cancelled &&
      appt.status === AppointmentStatus.Cancelled
    ) {
      alerts.push({
        event: 'BOOKING_CANCELLED',
        title: `نوبت شما در ${salonLabel} لغو شد`,
        body: `رزرو ${serviceLabel} (${appt.dateJalali} ساعت ${appt.timeSlot}) لغو گردید.`,
        dedupeKey: `appt-cancelled-${appt.id}`,
      });
    } else if (
      appt.status !== AppointmentStatus.Cancelled &&
      (prev.dateJalali !== appt.dateJalali || prev.timeSlot !== appt.timeSlot)
    ) {
      alerts.push({
        event: 'BOOKING_RESCHEDULED',
        title: `زمان نوبت شما در ${salonLabel} تغییر کرد`,
        body: `زمان جدید ${serviceLabel}: ${appt.dateJalali} ساعت ${appt.timeSlot}`,
        dedupeKey: `appt-rescheduled-${appt.id}-${appt.dateJalali}-${appt.timeSlot}`,
      });
    }
  }

  return alerts;
}

/**
 * استخراج یادآوری‌های نوبت‌ها و ورکشاپ‌های نزدیک (تا ۲۴ ساعت آینده) برای ارسال اعلان واقعی
 */
export function findUpcomingCustomerReminders(params: {
  appointments: AppointmentItem[];
  workshopRegistrations: WorkshopRegistrationItem[];
  workshops: BusinessWorkshopItem[];
  todayDateJalali: string;
  tomorrowDateJalali?: string;
}): CustomerDetectedNotification[] {
  const reminders: CustomerDetectedNotification[] = [];
  const targetDates = new Set(
    [params.todayDateJalali, params.tomorrowDateJalali].filter(
      (d): d is string => Boolean(d && d.trim())
    )
  );

  for (const appt of params.appointments) {
    if (
      appt.status !== AppointmentStatus.Confirmed &&
      appt.status !== AppointmentStatus.Pending
    ) {
      continue;
    }
    if (!targetDates.has(appt.dateJalali)) continue;
    const isToday = appt.dateJalali === params.todayDateJalali;
    reminders.push({
      event: 'BOOKING_REMINDER',
      title: isToday
        ? `یادآوری نوبت امروز در ${appt.businessName}`
        : `یادآوری نوبت فردا در ${appt.businessName}`,
      body: `${appt.serviceTitle} — ${appt.dateJalali} ساعت ${appt.timeSlot}`,
      dedupeKey: `appt-reminder-${appt.id}-${appt.dateJalali}`,
    });
  }

  for (const reg of params.workshopRegistrations) {
    const ws = params.workshops.find((w) => w.id === reg.workshopId);
    if (!ws || ws.isPublished === false || !targetDates.has(ws.dateJalali)) continue;
    const isToday = ws.dateJalali === params.todayDateJalali;
    reminders.push({
      event: 'WORKSHOP_REMINDER',
      title: isToday
        ? `یادآوری ورکشاپ امروز: ${ws.title}`
        : `یادآوری ورکشاپ فردا: ${ws.title}`,
      body: `زمان برگزاری: ${ws.dateJalali} ساعت ${ws.timeLabel}`,
      dedupeKey: `ws-reminder-${reg.id}-${ws.dateJalali}`,
    });
  }

  return reminders;
}
