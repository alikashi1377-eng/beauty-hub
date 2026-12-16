import { AppointmentItem, AppointmentStatus, WorkingHourItem } from '../types';
import {
  formatMinutesToPersianTime,
  isValidIranMobile,
  normalizeIranMobileInput,
  parseTimeToMinutes,
  resolveEffectiveWorkingHour,
  toEnglishDigitsClient,
  toPersianDigits,
} from './formatters';

export interface SlotConflictResult {
  hasConflict: boolean;
  conflictingAppointment?: AppointmentItem;
  conflictRangeLabel?: string;
}

export interface ManualBookingSlotOption {
  time: string;
  startMinutes: number;
  endMinutes: number;
  endLabel: string;
  available: boolean;
  reason?: 'BOOKED' | 'OUTSIDE_HOURS' | 'BLOCKED';
  blockedReason?: string;
  conflictingAppointment?: AppointmentItem;
}

export interface DueAppointmentReminder {
  appointment: AppointmentItem;
  stage: '24H' | '3H';
  phone: string;
  hoursUntilAppointment: number;
  messageText: string;
}

export interface AppointmentReminderScheduleSummary {
  appointmentAtMs: number | null;
  nextReminderAtMs: number | null;
  nextReminderLabel: string;
  offsetsHours: number[];
  status: 'SCHEDULED' | 'SENT_24H' | 'SENT_ALL' | 'DISABLED';
}

const TEHRAN_UTC_OFFSET_MINUTES = 210; // UTC+03:30 (Iran standard time, DST abolished)

const persianNumericDateFormatter = new Intl.DateTimeFormat(
  'en-US-u-ca-persian',
  {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }
);

const persianWeekdayAndDateFormatter = new Intl.DateTimeFormat(
  'fa-IR-u-ca-persian',
  {
    timeZone: 'Asia/Tehran',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }
);

const tehranTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function normalizeJalaliDateKey(raw?: string | null): string {
  const english = toEnglishDigitsClient(String(raw || ''))
    .trim()
    .replace(/-/g, '/');
  const match = english.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return english;
  const [, y, m, d] = match;
  return `${y}/${m.padStart(2, '0')}/${d.padStart(2, '0')}`;
}

function formatUtcMsAsJalaliKey(ms: number): string {
  const parts = persianNumericDateFormatter.formatToParts(new Date(ms));
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}/${String(map.month || '01').padStart(2, '0')}/${String(
    map.day || '01'
  ).padStart(2, '0')}`;
}

function jalaliKeyToOrdinalApprox(key: string): number | null {
  const match = key.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const monthDaysBefore =
    m <= 6 ? (m - 1) * 31 : 6 * 31 + (m - 7) * 30;
  return y * 365 + Math.floor(y / 4) + monthDaysBefore + d;
}

/**
 * تبدیل دقیق تاریخ شمسی (مثلاً ۱۴۰۵/۰۹/۱۷) و ساعت (مثلاً ۱۴:۳۰) به timestamp به وقت تهران (Asia/Tehran)
 * بدون وابستگی به کتابخانه بیرونی و دقیق برای روزهای امروز، هفته آینده و ماه‌های آتی
 */
export function jalaliDateTimeToTimestampMs(
  dateJalali: string,
  timeSlot: string,
  referenceNowMs: number = Date.now()
): number | null {
  const targetKey = normalizeJalaliDateKey(dateJalali);
  if (!/^\d{4}\/\d{2}\/\d{2}$/.test(targetKey)) return null;

  const mins = parseTimeToMinutes(timeSlot);
  if (mins < 0) return null;

  const dayMs = 24 * 60 * 60 * 1000;
  // شروع از نیمه‌شب به وقت تهران حول تاریخ مرجع
  const tehranOffsetMs = TEHRAN_UTC_OFFSET_MINUTES * 60 * 1000;
  const refTehranDayIndex = Math.floor((referenceNowMs + tehranOffsetMs) / dayMs);
  const refNoonUtcMs = refTehranDayIndex * dayMs + 12 * 60 * 60 * 1000 - tehranOffsetMs;

  const refKey = formatUtcMsAsJalaliKey(refNoonUtcMs);
  const refOrd = jalaliKeyToOrdinalApprox(refKey);
  const targetOrd = jalaliKeyToOrdinalApprox(targetKey);
  if (refOrd === null || targetOrd === null) return null;

  let probeNoonMs = refNoonUtcMs + (targetOrd - refOrd) * dayMs;

  for (let step = 0; step < 12; step += 1) {
    const probeKey = formatUtcMsAsJalaliKey(probeNoonMs);
    if (probeKey === targetKey) {
      const tehranMidnightUtcMs =
        probeNoonMs - 12 * 60 * 60 * 1000;
      return tehranMidnightUtcMs + mins * 60 * 1000;
    }
    const probeOrd = jalaliKeyToOrdinalApprox(probeKey);
    if (probeOrd === null) break;
    const diff = targetOrd - probeOrd;
    probeNoonMs += (diff === 0 ? (probeKey < targetKey ? 1 : -1) : diff) * dayMs;
  }

  return null;
}

/**
 * فرمت خوانای فارسی برای تاریخ و ساعت یک timestamp به وقت تهران
 */
export function formatTehranTimestampForReminder(ms: number): string {
  const datePart = persianWeekdayAndDateFormatter.format(new Date(ms));
  const timePart = toPersianDigits(tehranTimeFormatter.format(new Date(ms)));
  return `${datePart} ساعت ${timePart}`;
}

/**
 * بررسی دقیق تداخل زمانی نوبت جدید با تمام نوبت‌های فعال (آنلاین و دستی) در همان کسب‌وکار، تاریخ و متخصص
 */
export function findSlotConflict(params: {
  appointments: AppointmentItem[];
  businessId: string;
  businessSlug?: string;
  businessName?: string;
  dateJalali: string;
  timeSlot: string;
  durationMinutes: number;
  specialistId?: string;
  specialistName?: string;
  totalSpecialistsCount?: number;
  excludeAppointmentId?: string;
}): SlotConflictResult {
  const startMin = parseTimeToMinutes(params.timeSlot);
  if (startMin < 0) return { hasConflict: false };

  const duration = Math.max(15, Number(params.durationMinutes) || 30);
  const endMin = startMin + duration;
  const targetDateKey = normalizeJalaliDateKey(params.dateJalali);
  const multiStaff = (params.totalSpecialistsCount ?? 1) > 1;
  const normSpecId = String(params.specialistId || '').trim();
  const normSpecName = String(params.specialistName || '').trim();

  for (const apt of params.appointments) {
    if (!apt) continue;
    if (params.excludeAppointmentId && apt.id === params.excludeAppointmentId) {
      continue;
    }
    if (apt.status === AppointmentStatus.Cancelled) continue;

    const sameBiz =
      (params.businessId && apt.businessId === params.businessId) ||
      (params.businessSlug && apt.businessSlug === params.businessSlug) ||
      (params.businessName && apt.businessName === params.businessName);
    if (!sameBiz) continue;

    if (normalizeJalaliDateKey(apt.dateJalali) !== targetDateKey) continue;

    if (multiStaff && (normSpecId || normSpecName)) {
      const matchesId = Boolean(normSpecId) && apt.specialistId === normSpecId;
      const matchesName =
        Boolean(normSpecName) &&
        Boolean(apt.specialistName) &&
        apt.specialistName.trim() === normSpecName;
      if ((apt.specialistId || apt.specialistName) && !matchesId && !matchesName) {
        continue;
      }
    }

    const existingStart = parseTimeToMinutes(apt.timeSlot);
    if (existingStart < 0) continue;
    const existingDuration = Math.max(15, Number(apt.durationMinutes) || 45);
    const existingEnd = existingStart + existingDuration;

    if (startMin < existingEnd && endMin > existingStart) {
      return {
        hasConflict: true,
        conflictingAppointment: apt,
        conflictRangeLabel: `${formatMinutesToPersianTime(existingStart)} تا ${formatMinutesToPersianTime(existingEnd)}`,
      };
    }
  }

  return { hasConflict: false };
}

/**
 * تولید فهرست بازه‌های زمانی قابل انتخاب برای ثبت نوبت دستی با تشخیص لحظه‌ای تداخل و ساعات کاری
 */
export function buildManualBookingSlots(params: {
  dayWorkingHour?: WorkingHourItem;
  appointments: AppointmentItem[];
  businessId: string;
  businessSlug?: string;
  businessName?: string;
  dateJalali: string;
  durationMinutes: number;
  specialistId?: string;
  specialistName?: string;
  totalSpecialistsCount?: number;
  allowOutsideWorkingHours?: boolean;
  blockedIntervals?: Array<{
    start: number;
    end: number;
    title?: string;
  }>;
}): ManualBookingSlotOption[] {
  const effective = resolveEffectiveWorkingHour(params.dayWorkingHour);
  const duration = Math.max(15, Number(params.durationMinutes) || 30);

  if (effective && !effective.isOpen && !params.allowOutsideWorkingHours) {
    return [];
  }

  const s1Start = effective ? parseTimeToMinutes(effective.openTime) : 9 * 60;
  const s1End = effective ? parseTimeToMinutes(effective.closeTime) : 20 * 60 + 30;
  const validS1Start = s1Start >= 0 ? s1Start : 9 * 60;
  const validS1End = s1End > validS1Start ? s1End : 20 * 60 + 30;

  const shifts: Array<{ start: number; end: number }> = [
    { start: validS1Start, end: validS1End },
  ];
  if (
    effective?.hasBreak &&
    effective.secondOpenTime &&
    effective.secondCloseTime
  ) {
    const s2Start = parseTimeToMinutes(effective.secondOpenTime);
    const s2End = parseTimeToMinutes(effective.secondCloseTime);
    if (s2Start >= validS1End && s2End > s2Start) {
      shifts.push({ start: s2Start, end: s2End });
    }
  }

  const step = duration < 30 ? 15 : 30;
  const targetDateKey = normalizeJalaliDateKey(params.dateJalali);

  // جمع‌آوری پایان نوبت‌های موجود برای ارائه اسلات آزاد دقیقاً بعد از خدمات ۴۵ یا ۱۵ دقیقه‌ای
  const dayAptEnds: number[] = [];
  for (const apt of params.appointments) {
    if (!apt || apt.status === AppointmentStatus.Cancelled) continue;
    if (normalizeJalaliDateKey(apt.dateJalali) !== targetDateKey) continue;
    const st = parseTimeToMinutes(apt.timeSlot);
    if (st >= 0) {
      dayAptEnds.push(st + Math.max(15, Number(apt.durationMinutes) || 45));
    }
  }

  const results: ManualBookingSlotOption[] = [];
  const seen = new Set<number>();

  for (const shift of shifts) {
    const candidateMins = new Set<number>();
    for (let m = shift.start; m < shift.end; m += step) {
      candidateMins.add(m);
    }
    for (const endMin of dayAptEnds) {
      if (endMin >= shift.start && endMin < shift.end) {
        candidateMins.add(endMin);
      }
    }

    const sorted = Array.from(candidateMins).sort((a, b) => a - b);
    for (const m of sorted) {
      if (seen.has(m)) continue;
      seen.add(m);
      const time = formatMinutesToPersianTime(m);
      const endMinutes = m + duration;
      const endLabel = formatMinutesToPersianTime(endMinutes);

      if (endMinutes > shift.end && !params.allowOutsideWorkingHours) {
        results.push({
          time,
          startMinutes: m,
          endMinutes,
          endLabel,
          available: false,
          reason: 'OUTSIDE_HOURS',
        });
        continue;
      }

      if (!params.allowOutsideWorkingHours && Array.isArray(params.blockedIntervals)) {
        const matchedBlock = params.blockedIntervals.find(
          (iv) => m < iv.end && endMinutes > iv.start
        );
        if (matchedBlock) {
          results.push({
            time,
            startMinutes: m,
            endMinutes,
            endLabel,
            available: false,
            reason: 'BLOCKED',
            blockedReason: matchedBlock.title
              ? `بسته‌شده (${matchedBlock.title})`
              : 'بسته‌شده توسط سالن',
          });
          continue;
        }
      }

      const conflict = findSlotConflict({
        appointments: params.appointments,
        businessId: params.businessId,
        businessSlug: params.businessSlug,
        businessName: params.businessName,
        dateJalali: params.dateJalali,
        timeSlot: time,
        durationMinutes: duration,
        specialistId: params.specialistId,
        specialistName: params.specialistName,
        totalSpecialistsCount: params.totalSpecialistsCount,
      });

      if (conflict.hasConflict) {
        results.push({
          time,
          startMinutes: m,
          endMinutes,
          endLabel,
          available: false,
          reason: 'BOOKED',
          conflictingAppointment: conflict.conflictingAppointment,
        });
      } else {
        results.push({
          time,
          startMinutes: m,
          endMinutes,
          endLabel,
          available: true,
        });
      }
    }
  }

  return results;
}

/**
 * محاسبه زمان‌بندی دقیق پیامک یادآور خودکار برای هر نوبت (حتی نوبت‌های هفته یا ماه آینده)
 */
export function computeAppointmentReminderSchedule(params: {
  dateJalali: string;
  timeSlot: string;
  autoReminderEnabled?: boolean;
  reminderOffsetsHours?: number[];
  reminder24hSentAtMs?: number;
  reminder3hSentAtMs?: number;
  nowMs?: number;
}): AppointmentReminderScheduleSummary {
  const nowMs = params.nowMs ?? Date.now();
  const enabled = params.autoReminderEnabled !== false;
  const offsetsHours =
    params.reminderOffsetsHours && params.reminderOffsetsHours.length > 0
      ? [...params.reminderOffsetsHours].sort((a, b) => b - a)
      : [24, 3];

  const appointmentAtMs = jalaliDateTimeToTimestampMs(
    params.dateJalali,
    params.timeSlot,
    nowMs
  );

  if (!enabled) {
    return {
      appointmentAtMs,
      nextReminderAtMs: null,
      nextReminderLabel: 'یادآور خودکار غیرفعال است',
      offsetsHours,
      status: 'DISABLED',
    };
  }

  if (!appointmentAtMs) {
    return {
      appointmentAtMs: null,
      nextReminderAtMs: null,
      nextReminderLabel: 'یادآور خودکار پیش از نوبت فعال است',
      offsetsHours,
      status: 'SCHEDULED',
    };
  }

  const wants24 = offsetsHours.includes(24);
  const wants3 = offsetsHours.includes(3);
  const sent24 = Boolean(params.reminder24hSentAtMs);
  const sent3 = Boolean(params.reminder3hSentAtMs);

  const allRequiredSent =
    (!wants24 || sent24) && (!wants3 || sent3);

  if (allRequiredSent) {
    return {
      appointmentAtMs,
      nextReminderAtMs: null,
      nextReminderLabel: 'پیامک یادآور ارسال شده است ✓',
      offsetsHours,
      status: 'SENT_ALL',
    };
  }

  const t24 = appointmentAtMs - 24 * 60 * 60 * 1000;
  const t3 = appointmentAtMs - 3 * 60 * 60 * 1000;

  let nextReminderAtMs: number | null = null;
  if (wants24 && !sent24 && t24 > nowMs - 21 * 60 * 60 * 1000) {
    nextReminderAtMs = Math.max(nowMs, t24);
  } else if (wants3 && !sent3 && appointmentAtMs > nowMs) {
    nextReminderAtMs = Math.max(nowMs, t3);
  }

  const status: AppointmentReminderScheduleSummary['status'] =
    sent24 && wants3 && !sent3 ? 'SENT_24H' : 'SCHEDULED';

  const nextReminderLabel =
    nextReminderAtMs !== null
      ? `ارسال خودکار: ${formatTehranTimestampForReminder(nextReminderAtMs)}`
      : 'در صف یادآور خودکار';

  return {
    appointmentAtMs,
    nextReminderAtMs,
    nextReminderLabel,
    offsetsHours,
    status,
  };
}

/**
 * شناسایی تمام نوبت‌هایی که در لحظه فعلی به پنجره ارسال یادآور (۲۴ ساعت یا ۳ ساعت قبل) رسیده‌اند.
 * نوبت‌های هفته بعد تا زمان رسیدن به ۲۴ ساعت قبل، در صف «زمان‌بندی‌شده» می‌مانند و به‌موقع ارسال می‌شوند.
 */
export function findDueAppointmentReminders(
  appointments: AppointmentItem[],
  nowMs: number = Date.now()
): DueAppointmentReminder[] {
  const due: DueAppointmentReminder[] = [];

  for (const apt of appointments) {
    if (!apt) continue;
    if (
      apt.status !== AppointmentStatus.Confirmed &&
      apt.status !== AppointmentStatus.Pending
    ) {
      continue;
    }
    if (apt.autoReminderEnabled === false) continue;

    const rawPhone = apt.customerPhone || apt.customerPhoneMasked || '';
    const cleanPhone = normalizeIranMobileInput(rawPhone);
    if (!isValidIranMobile(cleanPhone)) continue;

    const appointmentAtMs = jalaliDateTimeToTimestampMs(
      apt.dateJalali,
      apt.timeSlot,
      nowMs
    );
    if (!appointmentAtMs) continue;

    const diffMs = appointmentAtMs - nowMs;
    if (diffMs <= 0) continue; // نوبت گذشته است

    const hoursUntil = diffMs / (60 * 60 * 1000);
    const offsets =
      apt.reminderOffsetsHours && apt.reminderOffsetsHours.length > 0
        ? apt.reminderOffsetsHours
        : [24, 3];

    if (offsets.includes(3) && hoursUntil <= 3 && !apt.reminder3hSentAtMs) {
      due.push({
        appointment: apt,
        stage: '3H',
        phone: cleanPhone,
        hoursUntilAppointment: hoursUntil,
        messageText: `${apt.customerName} عزیز، یادآوری نوبت «${apt.serviceTitle}» در ${apt.businessName} امروز ساعت ${toPersianDigits(apt.timeSlot)} (کمتر از ۳ ساعت دیگر). منتظر حضور شما هستیم.`,
      });
      continue;
    }

    if (
      offsets.includes(24) &&
      hoursUntil <= 24 &&
      hoursUntil > 3 &&
      !apt.reminder24hSentAtMs
    ) {
      due.push({
        appointment: apt,
        stage: '24H',
        phone: cleanPhone,
        hoursUntilAppointment: hoursUntil,
        messageText: `${apt.customerName} عزیز، یادآوری نوبت «${apt.serviceTitle}» در ${apt.businessName} برای ${toPersianDigits(apt.dateJalali)} ساعت ${toPersianDigits(apt.timeSlot)} (۲۴ ساعت مانده به مراجعه).`,
      });
    }
  }

  return due;
}
