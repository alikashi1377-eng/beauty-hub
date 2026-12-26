import {
  AppointmentItem,
  AppointmentStatus,
  DiscountCodeItem,
  DiscountCodeType,
  ServiceItem,
} from '../types';
import { jalaliDateTimeToTimestampMs } from './manualBookingEngine';

export type DiscountRuntimeStatus =
  | 'ACTIVE'
  | 'EXPIRED'
  | 'SCHEDULED'
  | 'EXHAUSTED'
  | 'INACTIVE';

export interface DiscountStatusInfo {
  status: DiscountRuntimeStatus;
  label: string;
  remainingText?: string;
  isUsableNow: boolean;
}

export interface DiscountValidationResult {
  valid: boolean;
  error?: string;
  discountCode?: DiscountCodeItem;
  originalTotalToman: number;
  eligibleSubtotalToman: number;
  discountAmountToman: number;
  finalTotalToman: number;
  appliedServiceTitles: string[];
}

export interface DiscountCodePerformanceItem {
  code: string;
  title?: string;
  campaignSource?: string;
  usedCount: number;
  discountGrantedToman: number;
  netRevenueToman: number;
}

export interface DiscountFinancialSummary {
  discountedBookingsCount: number;
  totalDiscountGrantedToman: number;
  grossBeforeDiscountsToman: number;
  netAfterDiscountsToman: number;
  activeCodesCount: number;
  expiredCodesCount: number;
  topUsedCode?: {
    code: string;
    usedCount: number;
    discountGrantedToman: number;
    netRevenueToman: number;
    campaignSource?: string;
  };
  perCodeBreakdown: DiscountCodePerformanceItem[];
}

export type DiscountQuickPresetId =
  | 'happy_hour'
  | 'winback'
  | 'instagram'
  | 'new_service';

export interface DiscountQuickPreset {
  id: DiscountQuickPresetId;
  title: string;
  shortLabel: string;
  description: string;
  codePrefix: string;
  defaultTitle: string;
  discountType: DiscountCodeType;
  discountValue: number;
  durationHours: number | null;
  applyToAllServices: boolean;
  minOrderToman?: number;
  maxDiscountToman?: number;
  firstVisitOnly: boolean;
  validWeekdays?: number[];
  validStartHour?: number;
  validEndHour?: number;
  campaignSource: string;
}

export const PERSIAN_WEEKDAY_LABELS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
] as const;

const PERSIAN_WEEKDAY_MAP: Record<string, number> = {
  شنبه: 0,
  یکشنبه: 1,
  دوشنبه: 2,
  'سه‌شنبه': 3,
  'سه شنبه': 3,
  چهارشنبه: 4,
  پنجشنبه: 5,
  جمعه: 6,
};

export const DISCOUNT_QUICK_PRESETS: readonly DiscountQuickPreset[] = [
  {
    id: 'happy_hour',
    title: 'پر کردن ساعات خلوت وسط هفته',
    shortLabel: 'ساعات خلوت',
    description: '۱۵٪ تخفیف فقط شنبه تا سه‌شنبه (۹ تا ۱۴) برای پر کردن تایم‌های خالی',
    codePrefix: 'MORNING',
    defaultTitle: 'تخفیف ساعات خلوت وسط هفته',
    discountType: 'PERCENT',
    discountValue: 15,
    durationHours: 168,
    applyToAllServices: true,
    firstVisitOnly: false,
    validWeekdays: [0, 1, 2, 3],
    validStartHour: 9,
    validEndHour: 14,
    campaignSource: 'ساعات خلوت',
  },
  {
    id: 'winback',
    title: 'بازگشت مشتریان قدیمی (۴۸ ساعته)',
    shortLabel: 'بازگشت مشتری',
    description: '۲۰٪ تخفیف فوری با انقضای ۴۸ ساعته، آماده ارسال پیامکی به مشتریان',
    codePrefix: 'BACK',
    defaultTitle: 'هدیه بازگشت ویژه مشتریان قدیمی',
    discountType: 'PERCENT',
    discountValue: 20,
    durationHours: 48,
    applyToAllServices: true,
    firstVisitOnly: false,
    campaignSource: 'بازگشت مشتریان',
  },
  {
    id: 'instagram',
    title: 'کد تبلیغات اینستاگرام یا معرفی دوستان',
    shortLabel: 'اینستاگرام / معرفی',
    description: '۱۰٪ تخفیف ویژه اولین مراجعه با گزارش دقیق فروش این کد',
    codePrefix: 'INSTA',
    defaultTitle: 'تخفیف اختصاصی فالوورهای اینستاگرام',
    discountType: 'PERCENT',
    discountValue: 10,
    durationHours: 720,
    applyToAllServices: true,
    firstVisitOnly: true,
    campaignSource: 'اینستاگرام',
  },
  {
    id: 'new_service',
    title: 'معرفی خدمت جدید یا پکیج مکمل',
    shortLabel: 'خدمت جدید / مکمل',
    description: '۱۵٪ تخفیف فقط روی خدمات انتخابی با حداقل مبلغ سبد برای افزایش فروش',
    codePrefix: 'NEW',
    defaultTitle: 'تخفیف معرفی خدمات منتخب و مکمل',
    discountType: 'PERCENT',
    discountValue: 15,
    durationHours: 336,
    applyToAllServices: false,
    minOrderToman: 600000,
    firstVisitOnly: false,
    campaignSource: 'خدمت جدید',
  },
];

function toEnglishDigitsLocal(raw?: string): string {
  return String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/**
 * تشخیص وجود کاراکتر غیرانگلیسی (مثل حروف فارسی/عربی یا نمادهای نامجاز) در کد تخفیف
 */
export function hasNonEnglishDiscountCodeChars(raw: string): boolean {
  const digitsNormalized = toEnglishDigitsLocal(raw).trim().replace(/\s+/g, '');
  if (!digitsNormalized) return false;
  return /[^A-Za-z0-9_-]/.test(digitsNormalized);
}

/**
 * نرمال‌سازی کد تخفیف: تبدیل اعداد فارسی به انگلیسی، حروف بزرگ و پذیرش منحصراً حروف انگلیسی و اعداد
 */
export function normalizeDiscountCode(raw: string): string {
  return toEnglishDigitsLocal(raw)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

/**
 * ساخت کد تخفیف پیشنهادی خوانا برای صاحب کسب‌وکار
 */
export function generateSuggestedDiscountCode(
  prefix = 'OFF',
  discountValue?: number
): string {
  const cleanPrefix =
    normalizeDiscountCode(prefix).replace(/[^A-Z]/g, '').slice(0, 7) || 'TIMETO';
  const suffixVal =
    discountValue && discountValue > 0 && discountValue <= 95
      ? String(Math.round(discountValue))
      : String(Math.floor(10 + Math.random() * 89));
  const randChars = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `${cleanPrefix}${suffixVal}${randChars}`;
}

/**
 * استخراج شاخص روز هفته شمسی (۰=شنبه تا ۶=جمعه) از تاریخ جلالی نوبت
 */
const PERSIAN_WEEKDAY_ENTRIES_LONGEST_FIRST = Object.entries(
  PERSIAN_WEEKDAY_MAP
).sort((a, b) => b[0].length - a[0].length);

export function getJalaliWeekdayIndex(dateJalali?: string): number | null {
  const raw = String(dateJalali || '').trim();
  if (!raw) return null;

  // اگر نام روز هفته داخل رشته بود (ابتدا نام‌های طولانی‌تر بررسی می‌شوند تا «پنجشنبه» با «شنبه» اشتباه نشود)
  for (const [label, idx] of PERSIAN_WEEKDAY_ENTRIES_LONGEST_FIRST) {
    if (raw.includes(label)) return idx;
  }

  const ts = jalaliDateTimeToTimestampMs(raw, '12:00');
  if (!ts || !Number.isFinite(ts)) return null;

  try {
    const weekdayName = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      weekday: 'long',
    })
      .format(new Date(ts))
      .trim();
    if (weekdayName in PERSIAN_WEEKDAY_MAP) {
      return PERSIAN_WEEKDAY_MAP[weekdayName];
    }
  } catch {
    // fallback
  }

  // Fallback based on Tehran UTC+03:30 offset
  const tehranDay = new Date(ts + 3.5 * 60 * 60 * 1000).getUTCDay();
  return (tehranDay + 1) % 7;
}

/**
 * تبدیل ساعت نوبت (مثلاً «۱۰:۳۰» یا «14:00») به دقیقه از شروع روز
 */
export function parseSlotMinutesForDiscount(timeSlot?: string): number | null {
  const clean = toEnglishDigitsLocal(timeSlot).trim();
  const match = clean.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

/**
 * خلاصه خوانای فارسی محدودیت ساعات خلوت (روزهای هفته + بازه ساعتی)
 */
export function formatHappyHoursSummaryPersian(
  item: Pick<DiscountCodeItem, 'validWeekdays' | 'validStartHour' | 'validEndHour'>
): string | null {
  const parts: string[] = [];
  const days = Array.isArray(item.validWeekdays)
    ? Array.from(
        new Set(
          item.validWeekdays
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      ).sort((a, b) => a - b)
    : [];

  if (days.length > 0 && days.length < 7) {
    const isContiguous =
      days.length >= 3 &&
      days.every((d, idx) => idx === 0 || d === days[idx - 1] + 1);
    if (isContiguous) {
      parts.push(
        `${PERSIAN_WEEKDAY_LABELS[days[0]]} تا ${PERSIAN_WEEKDAY_LABELS[days[days.length - 1]]}`
      );
    } else {
      parts.push(days.map((d) => PERSIAN_WEEKDAY_LABELS[d]).join('، '));
    }
  }

  if (
    typeof item.validStartHour === 'number' &&
    typeof item.validEndHour === 'number' &&
    item.validStartHour >= 0 &&
    item.validEndHour > item.validStartHour &&
    item.validEndHour <= 24
  ) {
    const startFa = String(item.validStartHour).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
    const endFa = String(item.validEndHour).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
    parts.push(`ساعت ${startFa} تا ${endFa}`);
  }

  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * محاسبه متن زمان باقی‌مانده تا انقضا به فارسی
 */
export function formatRemainingTimePersian(remainingMs: number): string {
  if (remainingMs <= 0) return 'منقضی شده';
  const totalMinutes = Math.ceil(remainingMs / (60 * 1000));
  if (totalMinutes < 60) {
    return `${totalMinutes} دقیقه مانده`;
  }
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) {
    const remMins = totalMinutes % 60;
    return remMins > 0
      ? `${totalHours} ساعت و ${remMins} دقیقه مانده`
      : `${totalHours} ساعت مانده`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0
    ? `${days} روز و ${remHours} ساعت مانده`
    : `${days} روز مانده`;
}

/**
 * تشخیص وضعیت واقعی کد تخفیف در لحظه فعلی (با انقضای کاملاً خودکار بر اساس ساعت سیستم/سرور)
 */
export function getDiscountCodeRuntimeStatus(
  item: DiscountCodeItem,
  nowMs: number = Date.now()
): DiscountStatusInfo {
  if (!item.isActive) {
    return {
      status: 'INACTIVE',
      label: 'غیرفعال',
      isUsableNow: false,
    };
  }

  if (item.isTimeLimited) {
    if (
      typeof item.startsAtMs === 'number' &&
      item.startsAtMs > 0 &&
      nowMs < item.startsAtMs
    ) {
      return {
        status: 'SCHEDULED',
        label: 'در انتظار شروع',
        remainingText: `شروع تا ${formatRemainingTimePersian(item.startsAtMs - nowMs)}`,
        isUsableNow: false,
      };
    }

    if (
      typeof item.expiresAtMs === 'number' &&
      item.expiresAtMs > 0 &&
      nowMs >= item.expiresAtMs
    ) {
      return {
        status: 'EXPIRED',
        label: 'منقضی‌شده (خودکار)',
        remainingText: 'مهلت زمانی به پایان رسید',
        isUsableNow: false,
      };
    }
  }

  if (
    typeof item.maxTotalUses === 'number' &&
    item.maxTotalUses > 0 &&
    item.usedCount >= item.maxTotalUses
  ) {
    return {
      status: 'EXHAUSTED',
      label: 'تکمیل ظرفیت',
      remainingText: 'ظرفیت استفاده تکمیل شده است',
      isUsableNow: false,
    };
  }

  const remainingText =
    item.isTimeLimited &&
    typeof item.expiresAtMs === 'number' &&
    item.expiresAtMs > nowMs
      ? formatRemainingTimePersian(item.expiresAtMs - nowMs)
      : 'بدون محدودیت زمانی';

  return {
    status: 'ACTIVE',
    label: 'فعال',
    remainingText,
    isUsableNow: true,
  };
}

function normalizePhoneDigits(phone?: string): string {
  return toEnglishDigitsLocal(phone).replace(/\D/g, '');
}

/**
 * اعتبارسنجی دقیق و محاسبه تخفیف در لحظه پرداخت مشتری
 * - اعمال تخفیف دقیقاً روی خدمات مجاز (اگر چند خدمت انتخاب شده و فقط یکی مشمول باشد، فقط همان تخفیف می‌گیرد)
 * - بررسی انقضای خودکار زمان‌دار، محدودیت روز/ساعات خلوت، ظرفیت، حداقل سفارش و محدودیت اولین مراجعه
 */
export function validateAndCalculateDiscount(params: {
  codeInput: string;
  businessId: string;
  linkedSpecialistBusinessId?: string;
  selectedServices: Array<Pick<ServiceItem, 'id' | 'title' | 'priceToman'>>;
  addonsTotalToman?: number;
  discountCodes: DiscountCodeItem[];
  customerPhone?: string;
  existingAppointments?: AppointmentItem[];
  appointmentDateJalali?: string;
  appointmentTimeSlot?: string;
  nowMs?: number;
}): DiscountValidationResult {
  const {
    codeInput,
    businessId,
    linkedSpecialistBusinessId,
    selectedServices,
    addonsTotalToman = 0,
    discountCodes,
    customerPhone,
    existingAppointments = [],
    appointmentDateJalali,
    appointmentTimeSlot,
    nowMs = Date.now(),
  } = params;

  const servicesSubtotal = selectedServices.reduce(
    (sum, s) => sum + Math.max(0, Math.round(Number(s.priceToman) || 0)),
    0
  );
  const safeAddons = Math.max(0, Math.round(Number(addonsTotalToman) || 0));
  const originalTotalToman = servicesSubtotal + safeAddons;

  const normalizedInput = normalizeDiscountCode(codeInput);
  if (!normalizedInput) {
    return {
      valid: false,
      error: 'لطفاً کد تخفیف را وارد کنید.',
      originalTotalToman,
      eligibleSubtotalToman: 0,
      discountAmountToman: 0,
      finalTotalToman: originalTotalToman,
      appliedServiceTitles: [],
    };
  }

  const allowedBizIds = new Set(
    [businessId, linkedSpecialistBusinessId].filter(Boolean) as string[]
  );

  const matched = discountCodes.find(
    (dc) =>
      allowedBizIds.has(dc.businessId) &&
      normalizeDiscountCode(dc.code) === normalizedInput
  );

  if (!matched) {
    return {
      valid: false,
      error: 'کد تخفیف واردشده برای این مجموعه معتبر نیست.',
      originalTotalToman,
      eligibleSubtotalToman: 0,
      discountAmountToman: 0,
      finalTotalToman: originalTotalToman,
      appliedServiceTitles: [],
    };
  }

  const runtimeStatus = getDiscountCodeRuntimeStatus(matched, nowMs);
  if (runtimeStatus.status === 'INACTIVE') {
    return {
      valid: false,
      error: 'این کد تخفیف توسط مدیریت مجموعه غیرفعال شده است.',
      originalTotalToman,
      eligibleSubtotalToman: 0,
      discountAmountToman: 0,
      finalTotalToman: originalTotalToman,
      appliedServiceTitles: [],
    };
  }
  if (runtimeStatus.status === 'SCHEDULED') {
    return {
      valid: false,
      error: 'زمان شروع استفاده از این کد تخفیف هنوز فرا نرسیده است.',
      originalTotalToman,
      eligibleSubtotalToman: 0,
      discountAmountToman: 0,
      finalTotalToman: originalTotalToman,
      appliedServiceTitles: [],
    };
  }
  if (runtimeStatus.status === 'EXPIRED') {
    return {
      valid: false,
      error:
        'مهلت زمانی استفاده از این کد تخفیف به پایان رسیده و به‌صورت خودکار غیرفعال شده است.',
      originalTotalToman,
      eligibleSubtotalToman: 0,
      discountAmountToman: 0,
      finalTotalToman: originalTotalToman,
      appliedServiceTitles: [],
    };
  }
  if (runtimeStatus.status === 'EXHAUSTED') {
    return {
      valid: false,
      error: 'ظرفیت تعداد استفاده از این کد تخفیف تکمیل شده است.',
      originalTotalToman,
      eligibleSubtotalToman: 0,
      discountAmountToman: 0,
      finalTotalToman: originalTotalToman,
      appliedServiceTitles: [],
    };
  }

  // بررسی محدودیت روزهای هفته (ساعات خلوت)
  if (
    Array.isArray(matched.validWeekdays) &&
    matched.validWeekdays.length > 0 &&
    matched.validWeekdays.length < 7 &&
    appointmentDateJalali
  ) {
    const aptWeekday = getJalaliWeekdayIndex(appointmentDateJalali);
    if (aptWeekday !== null && !matched.validWeekdays.includes(aptWeekday)) {
      const daysText = matched.validWeekdays
        .slice()
        .sort((a, b) => a - b)
        .map((d) => PERSIAN_WEEKDAY_LABELS[d])
        .filter(Boolean)
        .join('، ');
      return {
        valid: false,
        error: `این کد تخفیف فقط برای نوبت‌های روزهای ${daysText} قابل استفاده است.`,
        originalTotalToman,
        eligibleSubtotalToman: 0,
        discountAmountToman: 0,
        finalTotalToman: originalTotalToman,
        appliedServiceTitles: [],
      };
    }
  }

  // بررسی محدودیت بازه ساعتی نوبت (ساعات خلوت)
  if (
    typeof matched.validStartHour === 'number' &&
    typeof matched.validEndHour === 'number' &&
    matched.validStartHour >= 0 &&
    matched.validEndHour > matched.validStartHour &&
    matched.validEndHour <= 24 &&
    appointmentTimeSlot
  ) {
    const slotMins = parseSlotMinutesForDiscount(appointmentTimeSlot);
    if (
      slotMins !== null &&
      (slotMins < matched.validStartHour * 60 || slotMins > matched.validEndHour * 60)
    ) {
      const startFa = String(matched.validStartHour).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
      const endFa = String(matched.validEndHour).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
      return {
        valid: false,
        error: `این کد تخفیف فقط برای نوبت‌های بین ساعت ${startFa} تا ${endFa} معتبر است.`,
        originalTotalToman,
        eligibleSubtotalToman: 0,
        discountAmountToman: 0,
        finalTotalToman: originalTotalToman,
        appliedServiceTitles: [],
      };
    }
  }

  if (matched.firstVisitOnly) {
    const cleanPhone = normalizePhoneDigits(customerPhone);
    if (cleanPhone.length >= 10) {
      const hasPreviousVisit = existingAppointments.some((apt) => {
        if (apt.status === AppointmentStatus.Cancelled) return false;
        if (!allowedBizIds.has(apt.businessId)) return false;
        const aptPhone = normalizePhoneDigits(apt.customerPhone);
        return aptPhone === cleanPhone;
      });
      if (hasPreviousVisit) {
        return {
          valid: false,
          error: 'این کد تخفیف مخصوص اولین مراجعه مشتریان جدید این مجموعه است.',
          originalTotalToman,
          eligibleSubtotalToman: 0,
          discountAmountToman: 0,
          finalTotalToman: originalTotalToman,
          appliedServiceTitles: [],
        };
      }
    }
  }

  // تعیین خدمات مشمول تخفیف
  const eligibleServices = matched.applyToAllServices
    ? selectedServices
    : selectedServices.filter((s) =>
        (matched.applicableServiceIds || []).includes(s.id)
      );

  if (eligibleServices.length === 0) {
    return {
      valid: false,
      error: 'این کد تخفیف شامل خدمات انتخاب‌شده در این نوبت نمی‌شود.',
      originalTotalToman,
      eligibleSubtotalToman: 0,
      discountAmountToman: 0,
      finalTotalToman: originalTotalToman,
      appliedServiceTitles: [],
    };
  }

  const eligibleSubtotalToman =
    eligibleServices.reduce(
      (sum, s) => sum + Math.max(0, Math.round(Number(s.priceToman) || 0)),
      0
    ) + (matched.applyToAllServices ? safeAddons : 0);

  if (
    typeof matched.minOrderToman === 'number' &&
    matched.minOrderToman > 0 &&
    eligibleSubtotalToman < matched.minOrderToman
  ) {
    return {
      valid: false,
      error: `حداقل مبلغ خدمات مشمول برای استفاده از این کد ${matched.minOrderToman.toLocaleString('fa-IR')} تومان است.`,
      originalTotalToman,
      eligibleSubtotalToman,
      discountAmountToman: 0,
      finalTotalToman: originalTotalToman,
      appliedServiceTitles: [],
    };
  }

  let rawDiscount = 0;
  if (matched.discountType === 'PERCENT') {
    const safePct = Math.max(1, Math.min(95, Number(matched.discountValue) || 0));
    rawDiscount = Math.round((eligibleSubtotalToman * safePct) / 100);
    if (
      typeof matched.maxDiscountToman === 'number' &&
      matched.maxDiscountToman > 0
    ) {
      rawDiscount = Math.min(rawDiscount, Math.round(matched.maxDiscountToman));
    }
  } else {
    rawDiscount = Math.max(0, Math.round(Number(matched.discountValue) || 0));
  }

  // مبلغ تخفیف هرگز از مبلغ خدمات مشمول یا کل سفارش بیشتر نمی‌شود
  const discountAmountToman = Math.max(
    0,
    Math.min(rawDiscount, eligibleSubtotalToman, originalTotalToman)
  );
  const finalTotalToman = Math.max(0, originalTotalToman - discountAmountToman);

  return {
    valid: true,
    discountCode: matched,
    originalTotalToman,
    eligibleSubtotalToman,
    discountAmountToman,
    finalTotalToman,
    appliedServiceTitles: eligibleServices.map((s) => s.title),
  };
}

/**
 * گزارش مالی دقیق کدهای تخفیف + تفکیک فروش هر کد برای سنجش بازدهی تبلیغات و معرفی دوستان
 */
export function computeDiscountFinancialSummary(params: {
  businessId: string;
  appointments: AppointmentItem[];
  discountCodes: DiscountCodeItem[];
  nowMs?: number;
}): DiscountFinancialSummary {
  const { businessId, appointments, discountCodes, nowMs = Date.now() } = params;

  const bizCodes = discountCodes.filter((c) => c.businessId === businessId);
  const codeMetaMap = new Map<string, DiscountCodeItem>();
  let activeCodesCount = 0;
  let expiredCodesCount = 0;

  bizCodes.forEach((c) => {
    codeMetaMap.set(normalizeDiscountCode(c.code), c);
    const st = getDiscountCodeRuntimeStatus(c, nowMs);
    if (st.status === 'ACTIVE') activeCodesCount += 1;
    else if (st.status === 'EXPIRED') expiredCodesCount += 1;
  });

  const activeApts = appointments.filter(
    (a) =>
      a.status !== AppointmentStatus.Cancelled &&
      (a.businessId === businessId ||
        a.settlementRecipientBusinessId === businessId)
  );

  let discountedBookingsCount = 0;
  let totalDiscountGrantedToman = 0;
  let grossBeforeDiscountsToman = 0;
  let netAfterDiscountsToman = 0;
  const perCodeMap = new Map<string, DiscountCodePerformanceItem>();

  activeApts.forEach((apt) => {
    const netPrice = Math.max(0, Number(apt.priceToman) || 0);
    const discAmt = Math.max(0, Number(apt.discountAmountToman) || 0);
    const origPrice =
      apt.originalPriceToman && apt.originalPriceToman >= netPrice
        ? apt.originalPriceToman
        : netPrice + discAmt;

    netAfterDiscountsToman += netPrice;
    grossBeforeDiscountsToman += origPrice;

    if (discAmt > 0 || apt.discountCode) {
      discountedBookingsCount += 1;
      totalDiscountGrantedToman += discAmt;
      const codeKey = normalizeDiscountCode(apt.discountCode || 'DISCOUNT');
      const meta = codeMetaMap.get(codeKey);
      const cur = perCodeMap.get(codeKey) || {
        code: codeKey,
        title: meta?.title,
        campaignSource: meta?.campaignSource,
        usedCount: 0,
        discountGrantedToman: 0,
        netRevenueToman: 0,
      };
      cur.usedCount += 1;
      cur.discountGrantedToman += discAmt;
      cur.netRevenueToman += netPrice;
      perCodeMap.set(codeKey, cur);
    }
  });

  const perCodeBreakdown = Array.from(perCodeMap.values()).sort(
    (a, b) =>
      b.netRevenueToman - a.netRevenueToman ||
      b.usedCount - a.usedCount ||
      b.discountGrantedToman - a.discountGrantedToman
  );

  const topUsedCode = perCodeBreakdown[0]
    ? {
        code: perCodeBreakdown[0].code,
        usedCount: perCodeBreakdown[0].usedCount,
        discountGrantedToman: perCodeBreakdown[0].discountGrantedToman,
        netRevenueToman: perCodeBreakdown[0].netRevenueToman,
        campaignSource: perCodeBreakdown[0].campaignSource,
      }
    : undefined;

  return {
    discountedBookingsCount,
    totalDiscountGrantedToman,
    grossBeforeDiscountsToman,
    netAfterDiscountsToman,
    activeCodesCount,
    expiredCodesCount,
    topUsedCode,
    perCodeBreakdown,
  };
}
