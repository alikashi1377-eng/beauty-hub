import {
  BusinessItem,
  BusinessWorkshopItem,
  WorkshopCurriculumLesson,
  WorkshopDeliveryMode,
  WorkshopLessonAttachment,
  WorkshopPricingType,
  WorkshopRegistrationItem,
} from '../types';
import { formatPriceToman, toPersianDigits } from './formatters';

import { resolveBusinessSubscriptionQuotaStatus } from './financialEngine';

/** هزینه فعال‌سازی ماهانه افزونه تخصصی دوره‌ها و ورکشاپ‌های آموزشی (تومان) */
export const WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN = 390000;
export const WORKSHOPS_ADDON_DURATION_DAYS = 30;

export type WorkshopsAccessSource = 'VIP_PLAN' | 'PAID_ADDON' | 'FREE_TRIAL' | 'LOCKED';

export function isBusinessInActiveFreeTrial(
  business:
    | Partial<
        Pick<
          BusinessItem,
          | 'id'
          | 'slug'
          | 'name'
          | 'subscriptionPlan'
          | 'subscriptionStatus'
          | 'isVipPartner'
          | 'trialDaysRemaining'
          | 'freeTrialStartedAtMs'
          | 'freeTrialDurationDays'
          | 'createdAtMs'
          | 'planExpiresAtMs'
        >
      >
    | null
    | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!business) return false;
  const hasTrialSignal = Boolean(
    business.subscriptionPlan ||
      business.subscriptionStatus ||
      business.freeTrialStartedAtMs ||
      business.createdAtMs ||
      typeof business.trialDaysRemaining === 'number'
  );
  if (!hasTrialSignal) return false;
  const status = resolveBusinessSubscriptionQuotaStatus({
    business: {
      id: business.id || 'tmp',
      slug: business.slug || '',
      name: business.name || '',
      subscriptionPlan: business.subscriptionPlan || '',
      isVipPartner: business.isVipPartner,
      subscriptionStatus: business.subscriptionStatus,
      trialDaysRemaining: business.trialDaysRemaining,
      freeTrialStartedAtMs: business.freeTrialStartedAtMs,
      freeTrialDurationDays: business.freeTrialDurationDays,
      createdAtMs: business.createdAtMs,
      planExpiresAtMs: business.planExpiresAtMs,
    },
    appointments: [],
    nowMs,
  });
  return status.isFreeTrial && !status.isQuotaExhausted;
}

export function isBusinessOnActiveVipPlan(
  business:
    | Partial<
        Pick<
          BusinessItem,
          'subscriptionPlan' | 'subscriptionStatus' | 'planExpiresAtMs'
        >
      >
    | null
    | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!business) return false;
  const rawPlan = String(business.subscriptionPlan || '').trim();
  if (!rawPlan) return false;
  const normalized = rawPlan.toLowerCase();
  const isVipPlanName =
    normalized.includes('plan-vip-brand') ||
    normalized.includes('vip') ||
    rawPlan.includes('کلینیک') ||
    rawPlan.includes('پیشرفته') ||
    rawPlan.includes('سفیر');
  if (!isVipPlanName) return false;

  const statusUpper = String(business.subscriptionStatus || '').toUpperCase();
  if (statusUpper === 'EXPIRED') return false;

  if (
    typeof business.planExpiresAtMs === 'number' &&
    business.planExpiresAtMs > 0 &&
    business.planExpiresAtMs < nowMs
  ) {
    return false;
  }
  return true;
}

export function isPaidWorkshopsAddonActive(
  business:
    | Pick<BusinessItem, 'workshopsAddonUnlocked' | 'workshopsAddonExpiresAtMs'>
    | null
    | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!business?.workshopsAddonUnlocked) return false;
  if (
    typeof business.workshopsAddonExpiresAtMs === 'number' &&
    business.workshopsAddonExpiresAtMs > 0 &&
    business.workshopsAddonExpiresAtMs < nowMs
  ) {
    return false;
  }
  return true;
}

export function getWorkshopsAccessSource(
  business:
    | (Pick<BusinessItem, 'workshopsAddonUnlocked' | 'workshopsAddonExpiresAtMs'> &
        Partial<
          Pick<
            BusinessItem,
            | 'id'
            | 'slug'
            | 'name'
            | 'subscriptionPlan'
            | 'subscriptionStatus'
            | 'isVipPartner'
            | 'trialDaysRemaining'
            | 'freeTrialStartedAtMs'
            | 'freeTrialDurationDays'
            | 'createdAtMs'
            | 'planExpiresAtMs'
          >
        >)
    | null
    | undefined,
  nowMs: number = Date.now()
): WorkshopsAccessSource {
  if (isPaidWorkshopsAddonActive(business, nowMs)) {
    return 'PAID_ADDON';
  }
  if (isBusinessOnActiveVipPlan(business, nowMs)) {
    return 'VIP_PLAN';
  }
  if (isBusinessInActiveFreeTrial(business, nowMs)) {
    return 'FREE_TRIAL';
  }
  return 'LOCKED';
}

export function isWorkshopsAddonActive(
  business:
    | (Pick<BusinessItem, 'workshopsAddonUnlocked' | 'workshopsAddonExpiresAtMs'> &
        Partial<
          Pick<
            BusinessItem,
            | 'id'
            | 'slug'
            | 'name'
            | 'subscriptionPlan'
            | 'subscriptionStatus'
            | 'isVipPartner'
            | 'trialDaysRemaining'
            | 'freeTrialStartedAtMs'
            | 'freeTrialDurationDays'
            | 'createdAtMs'
            | 'planExpiresAtMs'
          >
        >)
    | null
    | undefined,
  nowMs: number = Date.now()
): boolean {
  return (
    isPaidWorkshopsAddonActive(business, nowMs) ||
    isBusinessOnActiveVipPlan(business, nowMs) ||
    isBusinessInActiveFreeTrial(business, nowMs)
  );
}

export function getWorkshopModeLabel(mode: WorkshopDeliveryMode): string {
  switch (mode) {
    case 'ONLINE':
      return 'آنلاین (وبینار زنده)';
    case 'HYBRID':
      return 'حضوری + آنلاین';
    case 'IN_PERSON':
    default:
      return 'حضوری';
  }
}

export function getWorkshopPricingSummary(
  workshop: Pick<
    BusinessWorkshopItem,
    'pricingType' | 'priceToman' | 'depositToman'
  >
): {
  primaryLabel: string;
  payableNowToman: number;
  paymentStatusOnSuccess: 'FREE' | 'PAID' | 'DEPOSIT_PAID';
  subLabel?: string;
} {
  if (workshop.pricingType === 'FREE' || workshop.priceToman <= 0) {
    return {
      primaryLabel: 'ثبت‌نام رایگان',
      payableNowToman: 0,
      paymentStatusOnSuccess: 'FREE',
    };
  }
  if (workshop.pricingType === 'PAID_DEPOSIT') {
    const safeDeposit =
      workshop.depositToman > 0 && workshop.depositToman < workshop.priceToman
        ? workshop.depositToman
        : Math.round(workshop.priceToman * 0.3);
    return {
      primaryLabel: formatPriceToman(workshop.priceToman),
      payableNowToman: safeDeposit,
      paymentStatusOnSuccess: 'DEPOSIT_PAID',
      subLabel: `قسط اول (هنگام ثبت‌نام): ${formatPriceToman(safeDeposit)}`,
    };
  }
  return {
    primaryLabel: formatPriceToman(workshop.priceToman),
    payableNowToman: workshop.priceToman,
    paymentStatusOnSuccess: 'PAID',
    subLabel: 'پرداخت کامل آنلاین',
  };
}

export function computeWorkshopCapacityStats(
  workshop: Pick<BusinessWorkshopItem, 'id' | 'capacity'>,
  registrations: Pick<WorkshopRegistrationItem, 'workshopId' | 'attended'>[]
): {
  registeredCount: number;
  remainingSeats: number;
  isFull: boolean;
  attendedCount: number;
  fillPercent: number;
} {
  const safeCap = Math.max(1, Math.round(Number(workshop.capacity) || 1));
  const matched = registrations.filter((r) => r.workshopId === workshop.id);
  const registeredCount = matched.length;
  const attendedCount = matched.filter((r) => r.attended).length;
  const remainingSeats = Math.max(0, safeCap - registeredCount);
  const fillPercent = Math.min(
    100,
    Math.round((registeredCount / safeCap) * 100)
  );
  return {
    registeredCount,
    remainingSeats,
    isFull: remainingSeats <= 0,
    attendedCount,
    fillPercent,
  };
}

/**
 * فیلتر دوره‌های قابل نمایش در پروفایل عمومی:
 * تنها زمانی که افزونه آموزشی برای این کسب‌وکار فعال باشد و دوره منتشرشده داشته باشد.
 */
export function getPublicVisibleWorkshopsForBusiness(params: {
  business:
    | (Pick<
        BusinessItem,
        'id' | 'workshopsAddonUnlocked' | 'workshopsAddonExpiresAtMs'
      > &
        Partial<
          Pick<
            BusinessItem,
            'subscriptionPlan' | 'subscriptionStatus' | 'planExpiresAtMs'
          >
        >)
    | null
    | undefined;
  workshops: BusinessWorkshopItem[];
  nowMs?: number;
}): BusinessWorkshopItem[] {
  const { business, workshops, nowMs } = params;
  if (!business || !isWorkshopsAddonActive(business, nowMs)) {
    return [];
  }
  return workshops
    .filter((w) => w.businessId === business.id && w.isPublished)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/** ساخت لینک مستقیم ثبت‌نام اختصاصی دوره در ظاهر جدید برای قرار دادن در بیو/استوری اینستاگرام */
export function buildWorkshopDirectSharePath(params: {
  businessSlug: string;
  businessType?: string;
  workshopId: string;
}): string {
  return `/me/book/${encodeURIComponent(params.businessSlug)}?tab=workshops&workshop=${encodeURIComponent(params.workshopId)}`;
}

export function formatRemainingSeatsPersian(
  remainingSeats: number,
  capacity: number
): string {
  if (remainingSeats <= 0) return 'ظرفیت تکمیل شد';
  return `${toPersianDigits(remainingSeats)} صندلی باقی‌مانده از ${toPersianDigits(capacity)}`;
}

function toEnglishDigitsWorkshop(raw?: string | null): string {
  return String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/**
 * پاک‌سازی و اعتبارسنجی امن آدرس مدیا / لینک کلاس / PDF:
 * فقط https://، http:// و تصاویر/PDF استاندارد base64 با سقف امن پذیرفته می‌شوند.
 */
export function sanitizeCourseMediaUrl(raw?: string | null): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) {
    return val;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val)) {
    return val;
  }
  if (/^data:application\/pdf;base64,/i.test(val)) {
    return val;
  }
  return '';
}

/**
 * تشخیص خودکار نوع پخش‌کننده امن از روی آدرس ویدیو (آپارات، آروان، MP4/HLS مستقیم یا لینک اسپات‌پلیر)
 */
export function resolveVideoEmbedInfo(
  rawUrl?: string,
  provider?: string
): {
  kind: 'IFRAME_EMBED' | 'HTML5_VIDEO' | 'EXTERNAL_LINK' | 'NONE';
  src: string;
  providerLabel: string;
} {
  const safeUrl = sanitizeCourseMediaUrl(rawUrl);
  if (!safeUrl) {
    return { kind: 'NONE', src: '', providerLabel: 'بدون لینک' };
  }

  const lower = safeUrl.toLowerCase();
  const aparatMatch = safeUrl.match(/aparat\.com\/v\/([A-Za-z0-9_-]+)/i);
  if (aparatMatch?.[1]) {
    return {
      kind: 'IFRAME_EMBED',
      src: `https://www.aparat.com/video/video/embed/videohash/${aparatMatch[1]}/vt/frame`,
      providerLabel: 'آپارات (پخش ابری)',
    };
  }
  if (lower.includes('aparat.com/video/video/embed')) {
    return {
      kind: 'IFRAME_EMBED',
      src: safeUrl,
      providerLabel: 'آپارات (پخش ابری)',
    };
  }
  if (
    lower.includes('arvanvod.ir') ||
    lower.includes('arvancloud') ||
    provider === 'ARVAN'
  ) {
    if (/\.(mp4|webm|m3u8)(\?|$)/i.test(lower)) {
      return {
        kind: 'HTML5_VIDEO',
        src: safeUrl,
        providerLabel: 'آروان کلود',
      };
    }
    return {
      kind: 'IFRAME_EMBED',
      src: safeUrl,
      providerLabel: 'آروان کلود',
    };
  }

  if (/\.(mp4|webm|m3u8|ogg)(\?|$)/i.test(lower)) {
    return {
      kind: 'HTML5_VIDEO',
      src: safeUrl,
      providerLabel: 'استریم مستقیم ابری',
    };
  }

  return {
    kind: 'EXTERNAL_LINK',
    src: safeUrl,
    providerLabel: 'لینک پخش ابری',
  };
}

/**
 * تبدیل تاریخ شمسی (مثلاً ۱۴۰۵/۰۹/۱۵) به عدد مقایسه‌پذیر YYYYMMDD برای بررسی سررسید اقساط
 */
export function parseJalaliComparableInt(raw?: string | null): number | null {
  const clean = toEnglishDigitsWorkshop(raw).trim();
  const match = clean.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1390 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return y * 10000 + m * 100 + d;
}

export function getTodayJalaliString(nowMs: number = Date.now()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(nowMs));
    const y = parts.find((p) => p.type === 'year')?.value || '1405';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return toPersianDigits(`${y}/${m}/${d}`);
  } catch {
    return '۱۴۰۵/۰۹/۱۵';
  }
}

export function addDaysToJalaliApprox(rawDate: string, addDays: number): string {
  const comp = parseJalaliComparableInt(rawDate);
  if (!comp) return rawDate;
  let y = Math.floor(comp / 10000);
  let m = Math.floor((comp % 10000) / 100);
  let d = (comp % 100) + addDays;
  while (d > 30) {
    d -= 30;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  return toPersianDigits(`${y}/${mm}/${dd}`);
}

/**
 * محاسبه خودکار مبلغ و تاریخ سررسید تک‌تک اقساط (از قسط ۱ تا قسط N) بر اساس شهریه کل، تعداد اقساط و بازه زمانی
 */
export function computeWorkshopInstallmentPlanPreview(params: {
  totalPriceToman: number;
  installmentCount: number;
  firstDueDateJalali?: string;
  anchorStartDateJalali?: string;
  intervalDays?: number;
  registeredAtJalali?: string;
  explicitFirstInstallmentAmountToman?: number;
}): Array<{
  installmentNumber: number;
  title: string;
  amountToman: number;
  dueDateJalali: string;
  isPaidOnSignup: boolean;
}> {
  const total = Math.max(0, Math.round(Number(params.totalPriceToman) || 0));
  const count = Math.max(2, Math.min(12, Math.round(Number(params.installmentCount) || 2)));
  const intervalDays = Math.max(7, Math.min(90, Math.round(Number(params.intervalDays) || 30)));
  const signupDate = params.registeredAtJalali?.trim() || getTodayJalaliString();
  const baseAnchor = params.anchorStartDateJalali?.trim() || signupDate;
  const secondDue =
    params.firstDueDateJalali?.trim() ||
    addDaysToJalaliApprox(baseAnchor, intervalDays);

  if (total <= 0) {
    return [];
  }

  const firstAmt =
    typeof params.explicitFirstInstallmentAmountToman === 'number' &&
    params.explicitFirstInstallmentAmountToman > 0 &&
    params.explicitFirstInstallmentAmountToman < total
      ? Math.round(params.explicitFirstInstallmentAmountToman)
      : Math.round(total / count);

  const remaining = Math.max(0, total - firstAmt);
  const remainingCount = count - 1;
  const baseRemainingAmt = Math.round(remaining / remainingCount);

  const rows: Array<{
    installmentNumber: number;
    title: string;
    amountToman: number;
    dueDateJalali: string;
    isPaidOnSignup: boolean;
  }> = [
    {
      installmentNumber: 1,
      title: 'قسط اول (هنگام ثبت‌نام)',
      amountToman: firstAmt,
      dueDateJalali: signupDate,
      isPaidOnSignup: true,
    },
  ];

  let allocatedRemaining = 0;
  for (let i = 2; i <= count; i += 1) {
    const isLast = i === count;
    const amt = isLast
      ? Math.max(0, remaining - allocatedRemaining)
      : baseRemainingAmt;
    allocatedRemaining += amt;
    const dueDate =
      i === 2
        ? secondDue
        : addDaysToJalaliApprox(secondDue, (i - 2) * intervalDays);
    rows.push({
      installmentNumber: i,
      title: isLast
        ? `قسط ${toPersianDigits(i)} (تسویه نهایی)`
        : `قسط ${toPersianDigits(i)}`,
      amountToman: amt,
      dueDateJalali: dueDate,
      isPaidOnSignup: false,
    });
  }

  return rows;
}

/**
 * ساخت خودکار جدول اقساط ۱ تا ۱۲ مرحله‌ای برای ثبت‌نام دوره
 */
export function buildWorkshopInstallmentSchedule(params: {
  workshop: Pick<
    BusinessWorkshopItem,
    | 'pricingType'
    | 'priceToman'
    | 'depositToman'
    | 'installmentCount'
    | 'installmentIntervalDays'
    | 'installmentDueDatesJalali'
    | 'secondInstallmentDateJalali'
    | 'thirdInstallmentDateJalali'
    | 'dateJalali'
  >;
  initialPaymentStatus: 'FREE' | 'PAID' | 'DEPOSIT_PAID';
  amountPaidToman: number;
  registeredAtJalali: string;
  trackingCode?: string;
  nowMs?: number;
}): Array<{
  installmentNumber: number;
  title: string;
  amountToman: number;
  dueDateJalali: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE' | 'WAIVED';
  paidAtMs?: number;
  trackingCode?: string;
}> {
  const { workshop, initialPaymentStatus, amountPaidToman, registeredAtJalali } =
    params;
  const nowMs = params.nowMs ?? Date.now();
  const total = Math.max(0, Math.round(Number(workshop.priceToman) || 0));

  if (
    workshop.pricingType === 'FREE' ||
    initialPaymentStatus === 'FREE' ||
    total <= 0
  ) {
    return [];
  }

  const paidNow = Math.max(0, Math.round(Number(amountPaidToman) || 0));
  if (initialPaymentStatus === 'PAID' || paidNow >= total) {
    return [
      {
        installmentNumber: 1,
        title: 'شهریه کامل دوره',
        amountToman: total,
        dueDateJalali: registeredAtJalali,
        status: 'PAID',
        paidAtMs: nowMs,
        trackingCode: params.trackingCode,
      },
    ];
  }

  const count = Math.max(
    2,
    Math.min(12, Math.round(Number(workshop.installmentCount) || 2))
  );

  const firstPaid = Math.min(total, Math.max(1000, paidNow));
  const remaining = Math.max(0, total - firstPaid);
  if (remaining <= 0) {
    return [
      {
        installmentNumber: 1,
        title: 'شهریه کامل دوره',
        amountToman: firstPaid,
        dueDateJalali: registeredAtJalali,
        status: 'PAID',
        paidAtMs: nowMs,
        trackingCode: params.trackingCode,
      },
    ];
  }

  const intervalDays = Math.max(
    7,
    Math.min(90, Math.round(Number(workshop.installmentIntervalDays) || 30))
  );
  const baseAnchorDate = workshop.dateJalali || registeredAtJalali;
  const secondDue =
    workshop.installmentDueDatesJalali?.[0]?.trim() ||
    workshop.secondInstallmentDateJalali?.trim() ||
    addDaysToJalaliApprox(baseAnchorDate, count <= 3 && !workshop.installmentIntervalDays ? 15 : intervalDays);

  if (count === 2) {
    return [
      {
        installmentNumber: 1,
        title: 'قسط اول (هنگام ثبت‌نام)',
        amountToman: firstPaid,
        dueDateJalali: registeredAtJalali,
        status: 'PAID',
        paidAtMs: nowMs,
        trackingCode: params.trackingCode,
      },
      {
        installmentNumber: 2,
        title: 'قسط دوم (تسویه نهایی)',
        amountToman: remaining,
        dueDateJalali: secondDue,
        status: 'PENDING',
      },
    ];
  }

  const remainingCount = count - 1;
  const baseAmt = Math.round(remaining / remainingCount);
  const thirdDueFallback =
    workshop.thirdInstallmentDateJalali?.trim() ||
    addDaysToJalaliApprox(secondDue, count === 3 && !workshop.installmentIntervalDays ? 25 : intervalDays);

  const items: Array<{
    installmentNumber: number;
    title: string;
    amountToman: number;
    dueDateJalali: string;
    status: 'PAID' | 'PENDING' | 'OVERDUE' | 'WAIVED';
    paidAtMs?: number;
    trackingCode?: string;
  }> = [
    {
      installmentNumber: 1,
      title: 'قسط اول (هنگام ثبت‌نام)',
      amountToman: firstPaid,
      dueDateJalali: registeredAtJalali,
      status: 'PAID',
      paidAtMs: nowMs,
      trackingCode: params.trackingCode,
    },
  ];

  let allocated = 0;
  for (let i = 2; i <= count; i += 1) {
    const isLast = i === count;
    const amt = isLast ? Math.max(0, remaining - allocated) : baseAmt;
    allocated += amt;
    const explicitFromList = workshop.installmentDueDatesJalali?.[i - 2]?.trim();
    const dueDate =
      explicitFromList ||
      (i === 2
        ? secondDue
        : i === 3
          ? thirdDueFallback
          : addDaysToJalaliApprox(secondDue, (i - 2) * intervalDays));

    items.push({
      installmentNumber: i,
      title: isLast
        ? `قسط ${toPersianDigits(i)} (تسویه نهایی)`
        : `قسط ${toPersianDigits(i)} دوره`,
      amountToman: amt,
      dueDateJalali: dueDate,
      status: 'PENDING',
    });
  }

  return items;
}

/**
 * ارزیابی لحظه‌ای دسترسی هنرجو به کلاس درس، وضعیت اقساط معوق و درصد پیشرفت
 */
export function resolveWorkshopClassroomAccess(params: {
  workshop: BusinessWorkshopItem;
  registration: WorkshopRegistrationItem | null | undefined;
  todayJalali?: string;
}): {
  accessState: 'UNLOCKED' | 'LOCKED_OVERDUE_INSTALLMENT' | 'LOCKED_UNREGISTERED';
  effectiveInstallments: WorkshopRegistrationItem['installments'];
  overdueInstallment?: NonNullable<WorkshopRegistrationItem['installments']>[number];
  nextPendingInstallment?: NonNullable<
    WorkshopRegistrationItem['installments']
  >[number];
  paidTotalToman: number;
  remainingTotalToman: number;
  totalLessonsCount: number;
  completedLessonsCount: number;
  progressPercent: number;
} {
  const { workshop, registration } = params;
  const modules = workshop.academyConfig?.modules || [];
  const allLessons = modules.flatMap((m) => m.lessons || []);
  const totalLessonsCount = allLessons.length;

  if (!registration) {
    return {
      accessState: 'LOCKED_UNREGISTERED',
      effectiveInstallments: [],
      paidTotalToman: 0,
      remainingTotalToman: workshop.priceToman || 0,
      totalLessonsCount,
      completedLessonsCount: 0,
      progressPercent: 0,
    };
  }

  const completedSet = new Set(registration.completedLessonIds || []);
  const completedLessonsCount = allLessons.filter((l) =>
    completedSet.has(l.id)
  ).length;
  const progressPercent =
    totalLessonsCount > 0
      ? Math.min(
          100,
          Math.round((completedLessonsCount / totalLessonsCount) * 100)
        )
      : 0;

  const baseSchedule =
    registration.installments && registration.installments.length > 0
      ? registration.installments
      : buildWorkshopInstallmentSchedule({
          workshop,
          initialPaymentStatus: registration.paymentStatus,
          amountPaidToman: registration.amountPaidToman,
          registeredAtJalali: registration.registeredAtJalali,
          trackingCode: registration.trackingCode,
          nowMs: registration.registeredAtMs,
        });

  const todayStr = params.todayJalali || getTodayJalaliString();
  const graceDays = Math.max(
    0,
    Number(workshop.academyConfig?.installmentGraceDays ?? 3)
  );
  const effectiveTodayWithGraceLimit = parseJalaliComparableInt(todayStr);

  const effectiveInstallments = baseSchedule.map((inst) => {
    if (inst.status === 'PAID' || inst.status === 'WAIVED') return inst;
    const dueWithGrace = parseJalaliComparableInt(
      addDaysToJalaliApprox(inst.dueDateJalali, graceDays)
    );
    if (
      dueWithGrace &&
      effectiveTodayWithGraceLimit &&
      effectiveTodayWithGraceLimit > dueWithGrace
    ) {
      return { ...inst, status: 'OVERDUE' as const };
    }
    return inst;
  });

  const overdueInstallment = effectiveInstallments.find(
    (i) => i.status === 'OVERDUE'
  );
  const nextPendingInstallment =
    overdueInstallment ||
    effectiveInstallments.find((i) => i.status === 'PENDING');

  const paidTotalToman =
    effectiveInstallments.length > 0
      ? effectiveInstallments
          .filter((i) => i.status === 'PAID' || i.status === 'WAIVED')
          .reduce((sum, i) => sum + (i.amountToman || 0), 0)
      : registration.amountPaidToman || 0;

  const remainingTotalToman = effectiveInstallments
    .filter((i) => i.status === 'PENDING' || i.status === 'OVERDUE')
    .reduce((sum, i) => sum + (i.amountToman || 0), 0);

  const autoLockEnabled =
    workshop.academyConfig?.autoLockOnOverdue !== false;

  const isLockedOverdue =
    Boolean(overdueInstallment) &&
    autoLockEnabled &&
    !registration.manualAccessOverride;

  return {
    accessState: isLockedOverdue ? 'LOCKED_OVERDUE_INSTALLMENT' : 'UNLOCKED',
    effectiveInstallments,
    overdueInstallment,
    nextPendingInstallment,
    paidTotalToman,
    remainingTotalToman,
    totalLessonsCount,
    completedLessonsCount,
    progressPercent,
  };
}

/**
 * استخراج یکپارچه تمام بخش‌های محتوایی یک جلسه (سازگار با جلسات ترکیبی جدید و جلسات تک‌رسانه‌ای قدیمی)
 */
export function resolveLessonAttachments(
  lesson: WorkshopCurriculumLesson
): WorkshopLessonAttachment[] {
  if (Array.isArray(lesson.attachments) && lesson.attachments.length > 0) {
    return lesson.attachments;
  }

  const out: WorkshopLessonAttachment[] = [];
  const lessonKind = lesson.lessonType || lesson.type || 'CLOUD_VIDEO';
  const safeMedia = sanitizeCourseMediaUrl(lesson.mediaUrl);
  const safeDownload = sanitizeCourseMediaUrl(lesson.downloadUrl);
  const bodyText = (lesson.description || lesson.noteText || '').trim();

  if (lessonKind === 'CLOUD_VIDEO' && safeMedia) {
    out.push({
      id: `${lesson.id}-att-video`,
      kind: 'VIDEO',
      provider: lesson.videoProvider || 'APARAT',
      url: safeMedia,
    });
  } else if (lessonKind === 'PDF_HANDOUT' && (safeDownload || safeMedia)) {
    out.push({
      id: `${lesson.id}-att-pdf`,
      kind: 'PDF',
      url: safeDownload || safeMedia,
    });
  } else if (lessonKind === 'IMAGE_GUIDE' && (safeDownload || safeMedia)) {
    out.push({
      id: `${lesson.id}-att-image`,
      kind: 'IMAGE',
      url: safeDownload || safeMedia,
    });
  }

  if (lessonKind === 'CLOUD_VIDEO' && safeDownload && safeDownload !== safeMedia) {
    const isImage =
      /^data:image\//i.test(safeDownload) ||
      /\.(png|jpe?g|webp|gif)(\?|$)/i.test(safeDownload);
    out.push({
      id: `${lesson.id}-att-extra`,
      kind: isImage ? 'IMAGE' : 'PDF',
      url: safeDownload,
    });
  }

  if (bodyText) {
    out.push({
      id: `${lesson.id}-att-note`,
      kind: 'NOTE',
      noteText: bodyText,
    });
  }

  return out;
}

/**
 * خلاصه متنی کوتاه از انواع محتوای موجود در یک جلسه برای نمایش تمیز بدون کپسول
 */
export function summarizeLessonAttachmentKinds(
  lesson: WorkshopCurriculumLesson
): string[] {
  const lessonKind = lesson.lessonType || lesson.type || 'CLOUD_VIDEO';
  if (lessonKind === 'SPOTPLAYER') {
    const labels = ['اسپات‌پلیر'];
    const extras = resolveLessonAttachments(lesson);
    if (extras.some((a) => a.kind === 'PDF')) labels.push('جزوه PDF');
    if (extras.some((a) => a.kind === 'IMAGE')) labels.push('تصویر راهنما');
    if (extras.some((a) => a.kind === 'NOTE')) labels.push('متن و تمرین');
    return labels;
  }

  const attachments = resolveLessonAttachments(lesson);
  if (attachments.length === 0) {
    if (lessonKind === 'PDF_HANDOUT') return ['جزوه PDF'];
    if (lessonKind === 'IMAGE_GUIDE') return ['تصویر راهنما'];
    if (lessonKind === 'TEXT_NOTE') return ['متن و تمرین'];
    return ['ویدیو'];
  }

  const seen = new Set<string>();
  const labels: string[] = [];
  for (const att of attachments) {
    const label =
      att.kind === 'VIDEO'
        ? 'ویدیو'
        : att.kind === 'PDF'
          ? 'جزوه PDF'
          : att.kind === 'IMAGE'
            ? 'تصویر راهنما'
            : 'متن و تمرین';
    if (!seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels;
}

/**
 * حذف لینک‌های خصوصی جلسات و کلید لایسنس برای نمای عمومی پیش از ثبت‌نام یا هنگام قفل بودن قسط
 */
export function redactWorkshopCurriculumForPublic(
  workshop: BusinessWorkshopItem
): BusinessWorkshopItem {
  if (!workshop.academyConfig) return workshop;
  return {
    ...workshop,
    academyConfig: {
      ...workshop.academyConfig,
      liveClassUrl: undefined,
      supportGroupUrl: undefined,
      spotPlayerCourseCode: undefined,
      announcements: [],
      lessonQuestions: [],
      modules: (workshop.academyConfig.modules || []).map((mod) => ({
        ...mod,
        lessons: (mod.lessons || []).map((les) =>
          les.isFreePreview
            ? les
            : {
                ...les,
                mediaUrl: undefined,
                downloadUrl: undefined,
                noteText: undefined,
                description: undefined,
                attachments: Array.isArray(les.attachments)
                  ? les.attachments.map((att) => ({
                      ...att,
                      url: undefined,
                      noteText: undefined,
                    }))
                  : undefined,
              }
        ),
      })),
    },
  };
}

