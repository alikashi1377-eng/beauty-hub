import {
  BusinessItem,
  BusinessWorkshopItem,
  WorkshopDeliveryMode,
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
      subLabel: `پیش‌پرداخت رزرو صندلی: ${formatPriceToman(safeDeposit)}`,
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
