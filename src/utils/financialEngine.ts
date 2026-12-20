import {
  AppointmentItem,
  AppointmentStatus,
  BusinessItem,
  BusinessType,
  PaymentOrderItem,
  ServiceItem,
  SettlementRequestItem,
  SubscriptionStatus,
} from '../types';
import { getUpcomingJalaliDays, toEnglishDigitsClient } from './formatters';

/** ۴ ضریب استاندارد و پیشنهادی بیعانه آنلاین (حداقل الزامی ۲۰٪ تا ۱۰۰٪) */
export const ALLOWED_DEPOSIT_PERCENTS = [20, 30, 50, 100] as const;
export type AllowedDepositPercent =
  | (typeof ALLOWED_DEPOSIT_PERCENTS)[number]
  | number;

/** تعداد نوبت هدیه شروع فعالیت و مهلت ۷ روزه پیش از الزام به خرید اشتراک ماهانه */
export const FREE_TRIAL_BOOKING_QUOTA = 10;
export const FREE_TRIAL_DAYS_QUOTA = 7;
export const FREE_TRIAL_MS = FREE_TRIAL_DAYS_QUOTA * 24 * 60 * 60 * 1000;
/** سقف امکانات باز در طول دوره هدیه ۷ روزه / ۱۰ نوبت برای آزمایش کامل پلتفرم */
export const FREE_TRIAL_STAFF_LIMIT = 3;
export const FREE_TRIAL_MARKETING_SMS_QUOTA = 20;

export interface TimetoSmsPackageSpec {
  id: 'sms-pack-100' | 'sms-pack-200' | 'sms-pack-500';
  title: string;
  shortTitle: string;
  smsCount: number;
  priceToman: number;
  badge?: string;
  description: string;
  isPopular?: boolean;
}

/** کاتالوگ رسمی و یکسان بسته‌های شارژ پیامک بدون انقضا در سرور و کلاینت */
export const TIMETO_SMS_PACKAGES: TimetoSmsPackageSpec[] = [
  {
    id: 'sms-pack-100',
    title: 'بسته ۱۰۰ پیامک تبلیغاتی و یادآور',
    shortTitle: '۱۰۰ پیامک بدون انقضا',
    smsCount: 100,
    priceToman: 99_000,
    badge: 'شروع سریع',
    description: 'مناسب ارسال پیامک تخفیف و یادآور برای مشتریان وفادار بدون تاریخ انقضا.',
  },
  {
    id: 'sms-pack-200',
    title: 'بسته ۲۰۰ پیامک تبلیغاتی و یادآور',
    shortTitle: '۲۰۰ پیامک بدون انقضا',
    smsCount: 200,
    priceToman: 180_000,
    badge: 'پرفروش‌ترین بسته',
    description: 'بهترین انتخاب برای کمپین‌های ماهانه باشگاه مشتریان و بازگشت مشتریان غیرفعال.',
    isPopular: true,
  },
  {
    id: 'sms-pack-500',
    title: 'بسته ۵۰۰ پیامک تبلیغاتی و یادآور',
    shortTitle: '۵۰۰ پیامک بدون انقضا',
    smsCount: 500,
    priceToman: 390_000,
    badge: '۲۲٪ به‌صرفه‌تر',
    description: 'ویژه سالن‌ها و کلینیک‌های پرمراجع با کمترین هزینه به‌ازای هر پیامک بدون انقضا.',
  },
];

export function resolveCanonicalSmsPackage(params?: {
  itemId?: string | null;
  smsCount?: number | null;
}): TimetoSmsPackageSpec {
  const cleanId = String(params?.itemId || '').trim().toLowerCase();
  if (cleanId) {
    const byId = TIMETO_SMS_PACKAGES.find(
      (pkg) =>
        pkg.id === cleanId ||
        (cleanId.includes('500') && pkg.smsCount === 500) ||
        (cleanId.includes('200') && pkg.smsCount === 200) ||
        (cleanId.includes('100') && pkg.smsCount === 100)
    );
    if (byId) return byId;
  }
  const numericCount = Math.round(Number(params?.smsCount) || 0);
  if (numericCount >= 500) return TIMETO_SMS_PACKAGES[2];
  if (numericCount >= 200) return TIMETO_SMS_PACKAGES[1];
  if (numericCount > 0 && numericCount <= 100) return TIMETO_SMS_PACKAGES[0];
  return TIMETO_SMS_PACKAGES[1];
}

/**
 * مبنای اجرای محدودیت ۷ روزه برای کسب‌وکارهای قدیمی:
 * کسب‌وکارهایی که پیش از امروز (۲۱ آذر ۱۴۰۵ / 2026-12-12 به وقت تهران) ثبت‌نام کرده‌اند،
 * مهلت ۷ روزه آن‌ها از ابتدای امروز محاسبه می‌شود؛ کسب‌وکارهای جدید از زمان ثبت‌نام خودشان محاسبه خواهند شد.
 */
export const FREE_TRIAL_POLICY_ROLLOUT_AT_MS = Date.UTC(2026, 11, 11, 20, 30, 0);

export function resolveEffectiveFreeTrialStartedAtMs(params: {
  freeTrialStartedAtMs?: number | null;
  createdAtMs?: number | null;
  nowMs?: number;
}): number | null {
  const nowMs = params.nowMs ?? Date.now();
  const rawFreeTrialStart =
    typeof params.freeTrialStartedAtMs === 'number' &&
    Number.isFinite(params.freeTrialStartedAtMs) &&
    params.freeTrialStartedAtMs > 0
      ? params.freeTrialStartedAtMs
      : null;
  const rawCreatedAt =
    typeof params.createdAtMs === 'number' &&
    Number.isFinite(params.createdAtMs) &&
    params.createdAtMs > 0
      ? params.createdAtMs
      : null;

  const rawStartedAtMs = rawFreeTrialStart ?? rawCreatedAt;
  if (rawStartedAtMs === null) {
    return null;
  }

  if (
    nowMs >= FREE_TRIAL_POLICY_ROLLOUT_AT_MS &&
    rawStartedAtMs < FREE_TRIAL_POLICY_ROLLOUT_AT_MS
  ) {
    return FREE_TRIAL_POLICY_ROLLOUT_AT_MS;
  }

  return rawStartedAtMs;
}

export function resolveInitialFreeTrialStartMs(
  createdAtMs?: number | null,
  nowMs = Date.now()
): number {
  const baseMs =
    typeof createdAtMs === 'number' &&
    Number.isFinite(createdAtMs) &&
    createdAtMs > 0
      ? createdAtMs
      : nowMs;
  if (
    nowMs >= FREE_TRIAL_POLICY_ROLLOUT_AT_MS &&
    baseMs < FREE_TRIAL_POLICY_ROLLOUT_AT_MS
  ) {
    return FREE_TRIAL_POLICY_ROLLOUT_AT_MS;
  }
  return baseMs;
}

/** کف کارمزد درگاه زیبال (۱٪ با حداقل ۲,۲۰۰ تومان) — پرداخت توسط مشتری */
export const MIN_ZIBAL_GATEWAY_FEE_TOMAN = 2_200;

/** کف مالیات و زیرساخت پیامک رزرو آنلاین (۱٪ با حداقل ۱,۰۰۰ تومان) — پرداخت توسط مشتری */
export const MIN_TAX_AND_INFRA_FEE_TOMAN = 1_000;

/** کف قیمت مجاز ثبت خدمت برای جلوگیری از قیمت‌گذاری صوری */
export const MIN_SERVICE_PRICE_MEN_TOMAN = 80_000;
export const MIN_SERVICE_PRICE_GENERAL_TOMAN = 100_000;

export interface TimetoMonthlyPackageSpec {
  id: 'plan-independent' | 'plan-professional' | 'plan-vip-brand';
  code: 'BASIC' | 'PRO' | 'VIP';
  name: string;
  shortTitle: string;
  badge?: string;
  monthlyPriceToman: number;
  monthlyBookingCap: number;
  monthlyBookingCapLabel: string;
  staffLimitCount: number;
  staffLimitLabel: string;
  canPublishStories: boolean;
  canCreateComboPackages: boolean;
  adDiscountPercent: number;
  freeMarketingSmsMonthly: number;
  isRecommended?: boolean;
  audience: string;
  features: string[];
}

/** ۳ پکیج اشتراک ماهانه تایم‌تو (پس از اتمام ۱۰ نوبت یا مهلت ۷ روزه شروع — با کارمزد ۰٪ روی تمامی نوبت‌ها) */
export const TIMETO_MONTHLY_PACKAGES: TimetoMonthlyPackageSpec[] = [
  {
    id: 'plan-independent',
    code: 'BASIC',
    name: 'پکیج پایه (متخصص مستقل)',
    shortTitle: 'پکیج ۱: پایه (متخصص مستقل)',
    monthlyPriceToman: 690_000,
    monthlyBookingCap: 50,
    monthlyBookingCapLabel: 'تا ۵۰ نوبت آنلاین در ماه',
    staffLimitCount: 1,
    staffLimitLabel: '۱ متخصص فعال (شخصی)',
    canPublishStories: false,
    canCreateComboPackages: true,
    adDiscountPercent: 0,
    freeMarketingSmsMonthly: 0,
    audience:
      'ویژه متخصص‌های مستقل و تک‌نفره (فیشیال، ناخن، مژه، رنگ و لایت، پیرایش و تراپی مو)',
    features: [
      'پذیرش تا ۵۰ نوبت آنلاین در ماه + پیامک تایید و یادآوری خودکار دوطرفه',
      'کارمزد ۰٪ از نوبت‌ها (واریز ۱۰۰٪ بیعانه به کیف پول و تسویه هفتگی شبا)',
      'امکان ساخت «پکیج‌های ترکیبی و تخفیف‌دار خدمات» در پروفایل ✓',
      'تعریف ۱ متخصص فعال + لینک اختصاصی کوتاه بایو اینستاگرام و QR کد',
      'پرونده مشتریان، ثبت دخل روزانه و باشگاه وفاداری خودکار',
    ],
  },
  {
    id: 'plan-professional',
    code: 'PRO',
    name: 'پکیج حرفه‌ای ⭐ (پرفروش)',
    shortTitle: 'پکیج ۲: حرفه‌ای ⭐ (پیشنهادی)',
    badge: '⭐ پرفروش و پیشنهادی',
    monthlyPriceToman: 1_090_000,
    monthlyBookingCap: 130,
    monthlyBookingCapLabel: 'تا ۱۳۰ نوبت آنلاین در ماه',
    staffLimitCount: 3,
    staffLimitLabel: 'تا ۳ متخصص با تقویم مجزا',
    canPublishStories: true,
    canCreateComboPackages: true,
    adDiscountPercent: 15,
    freeMarketingSmsMonthly: 100,
    isRecommended: true,
    audience:
      'انتخاب اول متخصص‌های پرمشتری و تیم‌های زیبایی برای انتشار استوری، تیک آبی و تخفیف تبلیغات',
    features: [
      'پذیرش تا ۱۳۰ نوبت آنلاین در ماه + پیامک تایید و یادآوری خودکار دوطرفه',
      'کارمزد ۰٪ از نوبت‌ها (واریز ۱۰۰٪ بیعانه به کیف پول و تسویه هفتگی شبا)',
      'فعال شدن انتشار «استوری بالای پروفایل» (نمایش نمونه‌کار و تخفیف روز) ✓',
      '۱۵٪ تخفیف دائمی خرید «بنر ویژه صفحه اول» و «صدرنشینی نتایج جست‌وجو»',
      'تعریف تا ۳ متخصص با تقویم مجزا + ساخت پکیج‌های ترکیبی در صدر پروفایل ✓',
      'نشان اعتبار «مجموعه تاییدشده ✓» + ۱۰۰ پیامک تبلیغاتی هدیه ماهانه',
    ],
  },
  {
    id: 'plan-vip-brand',
    code: 'VIP',
    name: 'پکیج سالن و کلینیک VIP 👑',
    shortTitle: 'پکیج ۳: سالن و کلینیک VIP 👑',
    badge: '👑 ویژه سالن‌ها و مراکز بزرگ',
    monthlyPriceToman: 1_690_000,
    monthlyBookingCap: 400,
    monthlyBookingCapLabel: 'نامحدود (تا ۴۰۰ نوبت در ماه)',
    staffLimitCount: 10,
    staffLimitLabel: 'تا ۱۰ متخصص هم‌زمان',
    canPublishStories: true,
    canCreateComboPackages: true,
    adDiscountPercent: 30,
    freeMarketingSmsMonthly: 300,
    audience:
      'ویژه سالن‌های زیبایی، کلینیک‌ها و مجموعه‌های چندنفره با نوبت‌دهی بالا و حداکثر تخفیف بنر',
    features: [
      'نوبت‌دهی آنلاین نامحدود (تا ۴۰۰ نوبت در ماه) + پیامک خودکار دوطرفه',
      'کارمزد ۰٪ از نوبت‌ها (واریز ۱۰۰٪ بیعانه به کیف پول و تسویه هفتگی شبا)',
      '۳۰٪ تخفیف دائمی خرید «بنر ویژه صفحه اول» و «صدرنشینی نتایج جست‌وجو»',
      'انتشار استوری نامحدود با کادر طلایی VIP + نشان طلایی «منتخب شهر ★»',
      'تعریف تا ۱۰ متخصص با تقویم و خدمات مجزا + ساخت پکیج‌های ترکیبی VIP ✓',
      'اولویت نمایش بالاتر در لیست شهر + ۳۰۰ پیامک تبلیغاتی هدیه ماهانه',
      'فعال‌سازی رایگان بخش «دوره‌ها و ورکشاپ‌های حضوری و آنلاین» (به ارزش ۳۹۰ هزار تومان) ✓',
    ],
  },
];

export type TrialEndReason = 'TIME_EXPIRED' | 'QUOTA_REACHED' | null;

export interface BusinessSubscriptionQuotaStatus {
  isFreeTrial: boolean;
  activePackage: TimetoMonthlyPackageSpec | null;
  planId: string;
  planTitle: string;
  monthlyPriceToman: number;
  quotaLimit: number;
  usedBookingsCount: number;
  remainingBookingsCount: number;
  usagePercent: number;
  isNearQuotaLimit: boolean;
  freeTrialDaysLimit: number;
  freeTrialBonusBookings: number;
  trialDaysRemaining: number;
  trialStartedAtMs: number | null;
  trialExpiresAtMs: number | null;
  planCycleStartedAtMs: number | null;
  isTrialStarted: boolean;
  isTrialTimeExpired: boolean;
  trialEndReason: TrialEndReason;
  isBookingPaused: boolean;
  isQuotaExhausted: boolean;
  requiresSubscriptionPurchase: boolean;
  canPublishStories: boolean;
  canCreateComboPackages: boolean;
  canUseWorkshops: boolean;
  staffLimitCount: number;
  adDiscountPercent: number;
  freeMarketingSmsMonthly: number;
}

/**
 * تشخیص وضعیت فعلی اشتراک کسب‌وکار:
 * - در دوره هدیه ۷ روزه / ۱۰ نوبت (تا زمان فعال بودن)، قابلیت‌های کلیدی (تا ۳ متخصص، استوری، ۲۰ پیامک هدیه، ورکشاپ) باز هستند.
 * - پس از خرید اشتراک ماهانه، محدودیت‌ها دقیقاً بر اساس پلن خریداری‌شده (پایه/حرفه‌ای/VIP) و چرخه ۳۰ روزه جاری اعمال می‌شوند.
 * - در صورت تکمیل سهمیه نوبت یا اتمام مهلت زمانی، ثبت نوبت جدید متوقف و ارتقا یا تمدید پلن الزامی می‌شود.
 */
export function resolveBusinessSubscriptionQuotaStatus(params: {
  business?:
    | (Pick<BusinessItem, 'id' | 'slug' | 'name' | 'subscriptionPlan' | 'isVipPartner'> &
        Partial<
          Pick<
            BusinessItem,
            | 'subscriptionStatus'
            | 'trialDaysRemaining'
            | 'freeTrialStartedAtMs'
            | 'freeTrialDurationDays'
            | 'freeTrialBonusBookings'
            | 'createdAtMs'
            | 'planCycleStartedAtMs'
            | 'planExpiresAtMs'
          >
        >)
    | null;
  appointments?: (Pick<
    AppointmentItem,
    'businessId' | 'businessSlug' | 'businessName' | 'status'
  > & { createdAtMs?: number })[];
  activePlanId?: string;
  nowMs?: number;
}): BusinessSubscriptionQuotaStatus {
  const { business, appointments = [], activePlanId, nowMs = Date.now() } = params;
  const rawPlanText = `${business?.subscriptionPlan || ''} ${activePlanId || ''}`.trim();
  const normalized = rawPlanText.toLowerCase();

  let matchedPackage: TimetoMonthlyPackageSpec | null = null;

  if (
    normalized.includes('plan-vip-brand') ||
    normalized.includes('vip') ||
    rawPlanText.includes('کلینیک') ||
    rawPlanText.includes('پیشرفته') ||
    rawPlanText.includes('سفیر')
  ) {
    matchedPackage = TIMETO_MONTHLY_PACKAGES[2];
  } else if (
    normalized.includes('plan-professional') ||
    /\bpro\b/.test(normalized) ||
    rawPlanText.includes('حرفه‌ای') ||
    rawPlanText.includes('حرفه ای') ||
    rawPlanText.includes('پرفروش')
  ) {
    matchedPackage = TIMETO_MONTHLY_PACKAGES[1];
  } else if (
    normalized.includes('plan-independent') ||
    /\bbasic\b/.test(normalized) ||
    rawPlanText.includes('متخصص مستقل') ||
    rawPlanText.includes('پکیج پایه') ||
    rawPlanText.includes('پلن پایه')
  ) {
    matchedPackage = TIMETO_MONTHLY_PACKAGES[0];
  }

  const allNonCancelledBizAppointments = business
    ? appointments.filter(
        (a) =>
          (a.businessId === business.id ||
            (business.slug && a.businessSlug === business.slug) ||
            (business.name && a.businessName === business.name)) &&
          a.status !== AppointmentStatus.Cancelled
      )
    : [];

  const dayMs = 24 * 60 * 60 * 1000;

  if (!matchedPackage) {
    const usedBookingsCount = allNonCancelledBizAppointments.length;
    const freeTrialBonusBookings = Math.max(
      0,
      Math.round(Number(business?.freeTrialBonusBookings) || 0)
    );
    const quotaLimit = FREE_TRIAL_BOOKING_QUOTA + freeTrialBonusBookings;
    const freeTrialDaysLimit = Math.max(
      1,
      Math.round(Number(business?.freeTrialDurationDays) || FREE_TRIAL_DAYS_QUOTA)
    );
    const trialStartedAtMs = resolveEffectiveFreeTrialStartedAtMs({
      freeTrialStartedAtMs: business?.freeTrialStartedAtMs,
      createdAtMs: business?.createdAtMs,
      nowMs,
    });
    const trialExpiresAtMs = trialStartedAtMs
      ? trialStartedAtMs + freeTrialDaysLimit * dayMs
      : null;

    let trialDaysRemaining = freeTrialDaysLimit;
    if (business?.subscriptionStatus === SubscriptionStatus.Expired) {
      trialDaysRemaining = 0;
    } else if (trialExpiresAtMs !== null) {
      const diffMs = trialExpiresAtMs - nowMs;
      trialDaysRemaining =
        diffMs <= 0 ? 0 : Math.min(freeTrialDaysLimit, Math.ceil(diffMs / dayMs));
    } else if (
      typeof business?.trialDaysRemaining === 'number' &&
      Number.isFinite(business.trialDaysRemaining)
    ) {
      trialDaysRemaining = Math.max(
        0,
        Math.min(freeTrialDaysLimit, Math.round(business.trialDaysRemaining))
      );
    }

    const remainingBookingsCount = Math.max(0, quotaLimit - usedBookingsCount);
    const isBookingQuotaReached = usedBookingsCount >= quotaLimit;
    const isTrialTimeExpired =
      business?.subscriptionStatus === SubscriptionStatus.Expired ||
      (trialExpiresAtMs !== null
        ? nowMs >= trialExpiresAtMs
        : trialDaysRemaining <= 0);
    const isQuotaExhausted = isBookingQuotaReached || isTrialTimeExpired;
    const trialEndReason: TrialEndReason = isTrialTimeExpired
      ? 'TIME_EXPIRED'
      : isBookingQuotaReached
        ? 'QUOTA_REACHED'
        : null;
    const usagePercent = Math.min(
      100,
      Math.round((usedBookingsCount / quotaLimit) * 100)
    );
    const isNearQuotaLimit =
      !isQuotaExhausted && (usagePercent >= 80 || trialDaysRemaining <= 2);

    return {
      isFreeTrial: true,
      activePackage: null,
      planId: 'plan-free-trial-10',
      planTitle: 'هدیه شروع فعالیت (۱۰ نوبت در ۷ روز · کارمزد ۰٪)',
      monthlyPriceToman: 0,
      quotaLimit,
      usedBookingsCount,
      remainingBookingsCount,
      usagePercent,
      isNearQuotaLimit,
      freeTrialDaysLimit,
      freeTrialBonusBookings,
      trialDaysRemaining,
      trialStartedAtMs,
      trialExpiresAtMs,
      planCycleStartedAtMs: trialStartedAtMs,
      isTrialStarted: trialStartedAtMs !== null,
      isTrialTimeExpired,
      trialEndReason,
      isBookingPaused: isQuotaExhausted,
      isQuotaExhausted,
      requiresSubscriptionPurchase: isQuotaExhausted,
      // در دوره هدیه فعال، امکانات کلیدی برای تجربه کامل صاحب کسب‌وکار باز است
      canPublishStories: !isQuotaExhausted,
      canCreateComboPackages: true,
      canUseWorkshops: !isQuotaExhausted,
      staffLimitCount: isQuotaExhausted ? 1 : FREE_TRIAL_STAFF_LIMIT,
      adDiscountPercent: 0,
      freeMarketingSmsMonthly: isQuotaExhausted ? 0 : FREE_TRIAL_MARKETING_SMS_QUOTA,
    };
  }

  const planExpiresAtMs =
    typeof business?.planExpiresAtMs === 'number' &&
    Number.isFinite(business.planExpiresAtMs) &&
    business.planExpiresAtMs > 0
      ? business.planExpiresAtMs
      : null;

  const explicitCycleStart =
    typeof business?.planCycleStartedAtMs === 'number' &&
    Number.isFinite(business.planCycleStartedAtMs) &&
    business.planCycleStartedAtMs > 0
      ? business.planCycleStartedAtMs
      : null;

  const inferredCycleStart =
    explicitCycleStart ??
    (planExpiresAtMs !== null ? Math.max(0, planExpiresAtMs - 30 * dayMs) : null);

  // شمارش دقیق نوبت‌های دوره ۳۰ روزه فعلی (نوبت‌های دوره هدیه یا ماه‌های قبل از سقف پلن جدید کسر نمی‌شوند)
  const cycleAppointments =
    inferredCycleStart !== null
      ? allNonCancelledBizAppointments.filter((a) => {
          const ts = Number(a.createdAtMs);
          if (!Number.isFinite(ts) || ts <= 0) {
            return explicitCycleStart === null;
          }
          return ts >= inferredCycleStart;
        })
      : allNonCancelledBizAppointments;

  const usedBookingsCount = cycleAppointments.length;
  const quotaLimit = matchedPackage.monthlyBookingCap;
  const remainingBookingsCount = Math.max(0, quotaLimit - usedBookingsCount);
  const planDaysRemaining =
    business?.subscriptionStatus === SubscriptionStatus.Expired
      ? 0
      : planExpiresAtMs !== null
        ? planExpiresAtMs <= nowMs
          ? 0
          : Math.ceil((planExpiresAtMs - nowMs) / dayMs)
        : typeof business?.trialDaysRemaining === 'number' &&
            Number.isFinite(business.trialDaysRemaining)
          ? Math.max(0, Math.round(business.trialDaysRemaining))
          : 30;
  const isTimeExpired =
    business?.subscriptionStatus === SubscriptionStatus.Expired ||
    (planExpiresAtMs !== null && nowMs >= planExpiresAtMs);
  const isBookingQuotaReached = usedBookingsCount >= quotaLimit;
  const isQuotaExhausted = isBookingQuotaReached || isTimeExpired;
  const trialEndReason: TrialEndReason = isTimeExpired
    ? 'TIME_EXPIRED'
    : isBookingQuotaReached
      ? 'QUOTA_REACHED'
      : null;
  const usagePercent = Math.min(
    100,
    Math.round((usedBookingsCount / quotaLimit) * 100)
  );
  const isNearQuotaLimit =
    !isQuotaExhausted && (usagePercent >= 80 || planDaysRemaining <= 3);

  return {
    isFreeTrial: false,
    activePackage: matchedPackage,
    planId: matchedPackage.id,
    planTitle: matchedPackage.name,
    monthlyPriceToman: matchedPackage.monthlyPriceToman,
    quotaLimit,
    usedBookingsCount,
    remainingBookingsCount,
    usagePercent,
    isNearQuotaLimit,
    freeTrialDaysLimit: FREE_TRIAL_DAYS_QUOTA,
    freeTrialBonusBookings: 0,
    trialDaysRemaining: planDaysRemaining,
    trialStartedAtMs: null,
    trialExpiresAtMs: planExpiresAtMs,
    planCycleStartedAtMs: inferredCycleStart,
    isTrialStarted: true,
    isTrialTimeExpired: isTimeExpired,
    trialEndReason,
    isBookingPaused: isQuotaExhausted,
    isQuotaExhausted,
    requiresSubscriptionPurchase: isQuotaExhausted,
    canPublishStories: !isTimeExpired && matchedPackage.canPublishStories,
    canCreateComboPackages: true,
    canUseWorkshops: !isTimeExpired && matchedPackage.code === 'VIP',
    staffLimitCount: matchedPackage.staffLimitCount,
    adDiscountPercent: isTimeExpired ? 0 : matchedPackage.adDiscountPercent,
    freeMarketingSmsMonthly: isTimeExpired ? 0 : matchedPackage.freeMarketingSmsMonthly,
  };
}

/** پیشنهاد پلن بعدی برای مودال ارتقا بر اساس پلن فعلی و قابلیت مورد نیاز */
export function getRecommendedUpgradePackage(
  quotaStatus: Pick<BusinessSubscriptionQuotaStatus, 'isFreeTrial' | 'activePackage'>,
  reason?: 'STAFF' | 'STORIES' | 'BOOKINGS' | 'WORKSHOPS' | 'SMS'
): TimetoMonthlyPackageSpec {
  if (reason === 'WORKSHOPS') {
    return TIMETO_MONTHLY_PACKAGES[2]; // VIP
  }
  if (quotaStatus.isFreeTrial) {
    return TIMETO_MONTHLY_PACKAGES[1]; // Pro
  }
  const code = quotaStatus.activePackage?.code;
  if (code === 'BASIC') {
    return TIMETO_MONTHLY_PACKAGES[1]; // Pro
  }
  if (code === 'PRO') {
    return TIMETO_MONTHLY_PACKAGES[2]; // VIP
  }
  return TIMETO_MONTHLY_PACKAGES[2]; // VIP renew
}

/** نرمال‌سازی درصد بیعانه واقعی سالن (حفظ دقیق هر ضریب انتخابی بین حداقل ۲۰٪ تا ۱۰۰٪؛ پیش‌فرض ۳۰٪ فقط در صورت نبود مقدار معتبر) */
export function normalizeDepositPercent(raw?: number | null): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 30;
  return Math.min(100, Math.max(20, Math.round(num)));
}

export interface CategoryCommissionConfig {
  maleCommissionPercent?: number;
  laserCommissionPercent?: number;
  femaleCommissionPercent?: number;
}

export interface ResolvedCommissionMeta {
  segment: 'MEN' | 'LASER' | 'WOMEN';
  commissionPercent: number;
  segmentTitle: string;
  categoryLabel: string;
  minServicePriceToman: number;
}

/**
 * تشخیص حوزه کسب‌وکار و کف قیمت مجاز خدمت.
 * در مدل جدید اشتراکی تایم‌تو (۱۰ نوبت هدیه شروع + اشتراک ماهانه)، کارمزد کسرشده از کسب‌وکار به صورت پیش‌فرض ۰٪ است.
 */
export function resolveBusinessCommissionMeta(
  business?: Pick<
    BusinessItem,
    | 'type'
    | 'typeLabel'
    | 'categorySlug'
    | 'targetGender'
    | 'name'
    | 'isVipPartner'
    | 'vipCommissionPercent'
  > | null,
  _config?: CategoryCommissionConfig
): ResolvedCommissionMeta {
  const combinedText = `${business?.typeLabel || ''} ${business?.categorySlug || ''} ${business?.name || ''}`.toLowerCase();

  // ۱. مراکز لیزر موهای زائد
  if (
    business?.categorySlug === 'laser-hair-removal' ||
    combinedText.includes('لیزر') ||
    combinedText.includes('laser')
  ) {
    const title = 'مرکز لیزر موهای زائد (کارمزد ۰٪ · مدل اشتراکی)';
    return {
      segment: 'LASER',
      commissionPercent: 0,
      segmentTitle: title,
      categoryLabel: title,
      minServicePriceToman: MIN_SERVICE_PRICE_GENERAL_TOMAN,
    };
  }

  // ۲. پیرایش و آرایشگاه آقایان
  if (
    business?.type === BusinessType.MenBarbershop ||
    business?.targetGender === 'MALE' ||
    business?.categorySlug === 'mens-barbershop' ||
    combinedText.includes('مردانه') ||
    combinedText.includes('آقایان') ||
    combinedText.includes('پیرایش')
  ) {
    const title = 'پیرایش و خدمات آقایان (کارمزد ۰٪ · مدل اشتراکی)';
    return {
      segment: 'MEN',
      commissionPercent: 0,
      segmentTitle: title,
      categoryLabel: title,
      minServicePriceToman: MIN_SERVICE_PRICE_MEN_TOMAN,
    };
  }

  // ۳. سالن‌های زیبایی و متخصصان بانوان
  const title = 'سالن زیبایی و خدمات بانوان (کارمزد ۰٪ · مدل اشتراکی)';
  return {
    segment: 'WOMEN',
    commissionPercent: 0,
    segmentTitle: title,
    categoryLabel: title,
    minServicePriceToman: MIN_SERVICE_PRICE_GENERAL_TOMAN,
  };
}

export interface BookingFinancialBreakdown {
  /** قیمت کل خدمات انتخابی مشتری */
  totalServicePriceToman: number;
  /** درصد بیعانه واقعی انتخابی سالن (۲۰ تا ۱۰۰٪) */
  depositPercent: number;
  /** مبلغ پایه بیعانه از کل خدمت (مثلاً ۳۰۰,۰۰۰ تومان از ۱,۰۰۰,۰۰۰ تومان) */
  baseDepositToman: number;
  depositBaseToman: number;
  /** مبلغ الباقی که مشتری حضوری در سالن می‌پردازد (مثلاً ۷۰۰,۰۰۰ تومان) */
  remainingInSalonToman: number;
  /** کارمزد ۱٪ درگاه زیبال (با کف ۲,۲۰۰ تومان) */
  zibalGatewayFeeToman: number;
  /** مالیات و زیرساخت پیامک رزرو آنلاین (۱٪ با کف ۱,۰۰۰ تومان) */
  valueAddedTaxFeeToman: number;
  /** مجموع ۲٪ کارمزد درگاه زیبال و مالیات که در فاکتور آنلاین مشتری لحاظ می‌شود */
  customerGatewayAndTaxFeeToman: number;
  /** مبلغ نهایی قابل پرداخت آنلاین توسط مشتری در درگاه زیبال (بیعانه پایه + ۲٪ درگاه و مالیات) */
  totalCustomerOnlinePayableToman: number;
  /** درصد کارمزد کسرشده از سالن (در مدل اشتراکی: ۰٪) */
  platformCommissionPercent: number;
  /** عنوان حوزه */
  platformCommissionSegmentTitle: string;
  /** مبلغ کارمزد کسرشده از سالن (در مدل اشتراکی: ۰ تومان) */
  platformCommissionToman: number;
  /** مبلغ خالص بیعانه که ۱۰۰٪ وارد کیف پول سالن‌دار می‌شود */
  salonNetDepositCreditedToman: number;
}

/**
 * محاسبه دقیق بیعانه، ۲٪ درگاه زیبال و مالیات مشتری، و واریز ۱۰۰٪ بیعانه (با کارمزد ۰٪) به کیف پول کسب‌وکار
 */
export function calculateBookingFinancialBreakdown(params: {
  totalServicePriceToman?: number;
  servicePriceToman?: number;
  depositPercent?: number | null;
  business?: Pick<
    BusinessItem,
    | 'type'
    | 'typeLabel'
    | 'categorySlug'
    | 'targetGender'
    | 'name'
    | 'isVipPartner'
    | 'vipCommissionPercent'
  > | null;
  commissionConfig?: CategoryCommissionConfig;
  config?: CategoryCommissionConfig;
}): BookingFinancialBreakdown {
  const safeTotalServicePrice = Math.max(
    0,
    Math.round(
      Number(params.totalServicePriceToman ?? params.servicePriceToman) || 0
    )
  );
  const depositPercent = normalizeDepositPercent(params.depositPercent);
  const baseDepositToman = Math.max(
    0,
    Math.round((safeTotalServicePrice * depositPercent) / 100)
  );
  const remainingInSalonToman = Math.max(
    0,
    safeTotalServicePrice - baseDepositToman
  );

  // ۱٪ کارمزد درگاه زیبال (حداقل ۲,۲۰۰ تومان) + ۱٪ مالیات و زیرساخت (حداقل ۱,۰۰۰ تومان) بر عهده مشتری
  const zibalGatewayFeeToman =
    baseDepositToman > 0
      ? Math.max(
          MIN_ZIBAL_GATEWAY_FEE_TOMAN,
          Math.round(baseDepositToman * 0.01)
        )
      : 0;
  const valueAddedTaxFeeToman =
    baseDepositToman > 0
      ? Math.max(
          MIN_TAX_AND_INFRA_FEE_TOMAN,
          Math.round(baseDepositToman * 0.01)
        )
      : 0;
  const customerGatewayAndTaxFeeToman =
    zibalGatewayFeeToman + valueAddedTaxFeeToman;

  const totalCustomerOnlinePayableToman =
    baseDepositToman + customerGatewayAndTaxFeeToman;

  const commMeta = resolveBusinessCommissionMeta(
    params.business,
    params.commissionConfig ?? params.config
  );

  // در مدل جدید (۱۰ نوبت هدیه شروع + اشتراک ماهانه)، کارمزد کسرشده از بیعانه سالن ۰ تومان است و ۱۰۰٪ بیعانه به کیف پول سالن واریز می‌شود
  const platformCommissionToman = 0;
  const salonNetDepositCreditedToman = baseDepositToman;

  return {
    totalServicePriceToman: safeTotalServicePrice,
    depositPercent,
    baseDepositToman,
    depositBaseToman: baseDepositToman,
    remainingInSalonToman,
    zibalGatewayFeeToman,
    valueAddedTaxFeeToman,
    customerGatewayAndTaxFeeToman,
    totalCustomerOnlinePayableToman,
    platformCommissionPercent: 0,
    platformCommissionSegmentTitle: commMeta.segmentTitle,
    platformCommissionToman,
    salonNetDepositCreditedToman,
  };
}

export interface BusinessSmsQuotaStatus {
  /** اعتبار شارژ خریداری‌شده (بدون انقضا) */
  extraSmsBalance: number;
  /** سهمیه پیامک هدیه دوره فعلی (۲۰ در هدیه، ۰ در پایه، ۱۰۰ در حرفه‌ای، ۳۰۰ در VIP) */
  planSmsQuota: number;
  /** تعداد پیامک مصرف‌شده از سهمیه هدیه دوره فعلی */
  planSmsUsedInCycle: number;
  /** باقی‌مانده سهمیه هدیه دوره فعلی */
  planSmsRemaining: number;
  /** کل پیامک‌های ارسال‌شده تاکنون (تاریخچه) */
  smsSentSoFar: number;
  /** کل سهمیه در دسترس (باقی‌مانده هدیه + اعتبار شارژ) */
  totalSmsQuota: number;
  /** تعداد دقیق پیامک قابل ارسال در لحظه */
  remainingSms: number;
  isLowSms: boolean;
  isExhausted: boolean;
  isFreeTrialSms: boolean;
}

export function resolveBusinessSmsQuotaStatus(params: {
  business?:
    | (Pick<
        BusinessItem,
        'id' | 'slug' | 'name' | 'subscriptionPlan' | 'isVipPartner' | 'extraSmsBalance' | 'smsSentCount'
      > &
        Partial<
          Pick<
            BusinessItem,
            | 'subscriptionStatus'
            | 'trialDaysRemaining'
            | 'freeTrialStartedAtMs'
            | 'freeTrialDurationDays'
            | 'createdAtMs'
            | 'planCycleStartedAtMs'
            | 'planExpiresAtMs'
            | 'planSmsUsedInCycle'
          >
        >)
    | null;
  appointments?: (Pick<
    AppointmentItem,
    'businessId' | 'businessSlug' | 'businessName' | 'status'
  > & { createdAtMs?: number })[];
  activePlanId?: string;
  nowMs?: number;
}): BusinessSmsQuotaStatus {
  const biz = params.business;
  const extraSmsBalance = Math.max(0, Math.round(Number(biz?.extraSmsBalance) || 0));
  const quotaStatus = resolveBusinessSubscriptionQuotaStatus({
    business: biz,
    appointments: params.appointments ?? [],
    activePlanId: params.activePlanId,
    nowMs: params.nowMs,
  });
  const planSmsQuota = Math.max(0, quotaStatus.freeMarketingSmsMonthly ?? 0);
  const smsSentSoFar = Math.max(0, Math.round(Number(biz?.smsSentCount) || 0));

  const hasExplicitCycleUsed =
    typeof biz?.planSmsUsedInCycle === 'number' &&
    Number.isFinite(biz.planSmsUsedInCycle);
  const planSmsUsedInCycle = hasExplicitCycleUsed
    ? Math.max(0, Math.min(planSmsQuota, Math.round(biz!.planSmsUsedInCycle!)))
    : Math.min(planSmsQuota, smsSentSoFar);

  const planSmsRemaining = Math.max(0, planSmsQuota - planSmsUsedInCycle);
  const remainingSms = planSmsRemaining + extraSmsBalance;
  const totalSmsQuota = planSmsQuota + extraSmsBalance;
  const isExhausted = remainingSms <= 0;
  const isLowSms = remainingSms > 0 && remainingSms <= 25;

  return {
    extraSmsBalance,
    planSmsQuota,
    planSmsUsedInCycle,
    planSmsRemaining,
    smsSentSoFar,
    totalSmsQuota,
    remainingSms,
    isLowSms,
    isExhausted,
    isFreeTrialSms: quotaStatus.isFreeTrial && planSmsQuota > 0,
  };
}

export interface SmsDeductionResult {
  ok: boolean;
  recipientCount: number;
  remainingBefore: number;
  deductedFromPlan: number;
  deductedFromExtra: number;
  nextPlanSmsUsedInCycle: number;
  nextExtraSmsBalance: number;
  nextSmsSentCount: number;
  remainingAfter: number;
}

/**
 * کسر دقیق و دوکیف‌پولی اعتبار پیامک:
 * ابتدا از سهمیه هدیه دوره فعلی کسر می‌شود و پس از اتمام آن، از اعتبار شارژ خریداری‌شده (بدون انقضا) کم می‌گردد.
 */
export function computeSmsDeduction(params: {
  business?:
    | (Pick<
        BusinessItem,
        'id' | 'slug' | 'name' | 'subscriptionPlan' | 'isVipPartner' | 'extraSmsBalance' | 'smsSentCount'
      > &
        Partial<
          Pick<
            BusinessItem,
            | 'subscriptionStatus'
            | 'trialDaysRemaining'
            | 'freeTrialStartedAtMs'
            | 'freeTrialDurationDays'
            | 'createdAtMs'
            | 'planCycleStartedAtMs'
            | 'planExpiresAtMs'
            | 'planSmsUsedInCycle'
          >
        >)
    | null;
  recipientCount: number;
  appointments?: (Pick<
    AppointmentItem,
    'businessId' | 'businessSlug' | 'businessName' | 'status'
  > & { createdAtMs?: number })[];
  activePlanId?: string;
  nowMs?: number;
}): SmsDeductionResult {
  const count = Math.max(0, Math.round(Number(params.recipientCount) || 0));
  const status = resolveBusinessSmsQuotaStatus({
    business: params.business,
    appointments: params.appointments,
    activePlanId: params.activePlanId,
    nowMs: params.nowMs,
  });

  if (count <= 0 || count > status.remainingSms) {
    return {
      ok: false,
      recipientCount: count,
      remainingBefore: status.remainingSms,
      deductedFromPlan: 0,
      deductedFromExtra: 0,
      nextPlanSmsUsedInCycle: status.planSmsUsedInCycle,
      nextExtraSmsBalance: status.extraSmsBalance,
      nextSmsSentCount: status.smsSentSoFar,
      remainingAfter: status.remainingSms,
    };
  }

  const deductedFromPlan = Math.min(count, status.planSmsRemaining);
  const deductedFromExtra = count - deductedFromPlan;
  const nextPlanSmsUsedInCycle = status.planSmsUsedInCycle + deductedFromPlan;
  const nextExtraSmsBalance = Math.max(0, status.extraSmsBalance - deductedFromExtra);
  const nextSmsSentCount = status.smsSentSoFar + count;
  const remainingAfter = Math.max(0, status.remainingSms - count);

  return {
    ok: true,
    recipientCount: count,
    remainingBefore: status.remainingSms,
    deductedFromPlan,
    deductedFromExtra,
    nextPlanSmsUsedInCycle,
    nextExtraSmsBalance,
    nextSmsSentCount,
    remainingAfter,
  };
}

/**
 * قفل ضدتقلب ۱: اعتبارسنجی قیمت خدمت و جلوگیری از درج شماره تماس/آیدی/قیمت توافقی
 */
export function validateServiceAntiFraud(params: {
  title: string;
  description?: string;
  priceToman: number;
  requiresConsultation?: boolean;
  isActive?: boolean;
  business?: Pick<
    BusinessItem,
    'type' | 'typeLabel' | 'categorySlug' | 'targetGender' | 'name'
  > | null;
}): { valid: boolean; error?: string } {
  const meta = resolveBusinessCommissionMeta(params.business);
  const cleanTitle = (params.title || '').trim();
  const cleanDesc = (params.description || '').trim();
  const combined = toEnglishDigitsClient(`${cleanTitle} ${cleanDesc}`);

  if (
    params.isActive !== false &&
    params.priceToman < meta.minServicePriceToman
  ) {
    return {
      valid: false,
      error: `کف مجاز قیمت خدمت مبلغ ${meta.minServicePriceToman.toLocaleString('fa-IR')} تومان است (ثبت قیمت توافقی، صفر یا صوری مجاز نیست).`,
    };
  }

  if (/(\+?98|0)?9\d{9}/.test(combined.replace(/[\s\-_]/g, ''))) {
    return {
      valid: false,
      error:
        'درج شماره موبایل داخل عنوان یا توضیحات خدمت مجاز نیست. هماهنگی نوبت‌ها صرفاً از طریق سامانه انجام می‌شود.',
    };
  }

  if (/@[a-zA-Z0-9_.]{3,}/.test(combined)) {
    return {
      valid: false,
      error:
        'درج آیدی شبکه اجتماعی (@) داخل عنوان یا توضیحات خدمت مجاز نیست.',
    };
  }

  const circumventionKeywords = [
    'قیمت توافقی',
    'توافقی',
    'بدون بیعانه',
    'کارت به کارت',
    'تماس بگیرید',
    'پیام بدید',
    'دایرکت بدید',
  ];
  for (const kw of circumventionKeywords) {
    if (combined.includes(kw)) {
      return {
        valid: false,
        error: `استفاده از عبارت «${kw}» در عنوان یا توضیحات خدمت مجاز نیست؛ قیمت خدمت باید شفاف و دقیق درج شود.`,
      };
    }
  }

  return { valid: true };
}

/**
 * قفل ضدتقلب ۲: بررسی اینکه آیا زمان انجام نوبت فرا رسیده یا خدمت انجام شده است
 * تا سالن‌دار نتواند بیعانه نوبت‌های آینده را قبل از انجام کار برداشت کند
 */
export function isAppointmentEligibleForSettlement(
  apt: AppointmentItem
): boolean {
  if (apt.status === AppointmentStatus.Cancelled) return false;
  if (apt.status === AppointmentStatus.Completed || apt.inPersonSettled) {
    return true;
  }

  const todayEntry = getUpcomingJalaliDays(1)[0];
  const todayJalali = toEnglishDigitsClient(
    todayEntry?.dateJalali || todayEntry?.date || ''
  ).trim();
  const aptDate = toEnglishDigitsClient(String(apt.dateJalali || '')).trim();

  if (
    /^\d{4}\/\d{2}\/\d{2}$/.test(aptDate) &&
    /^\d{4}\/\d{2}\/\d{2}$/.test(todayJalali)
  ) {
    if (aptDate < todayJalali) return true;
    if (aptDate > todayJalali) return false;
    const aptTime = toEnglishDigitsClient(
      String(apt.timeSlot || '00:00')
    ).trim();
    const [hh, mm] = aptTime.split(':').map((v) => Number(v) || 0);
    const nowTehran = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' })
    );
    const nowMinutes = nowTehran.getHours() * 60 + nowTehran.getMinutes();
    const aptMinutes = hh * 60 + mm;
    return nowMinutes >= aptMinutes;
  }

  if (aptDate.includes('دیروز') || aptDate.includes('گذشته')) return true;
  if (aptDate.includes('فردا')) return false;

  return false;
}

/**
 * استخراج دقیق و بدون خطای بیعانه پرداخت‌شده، خالص سهم سالن (۱۰۰٪ بیعانه با کارمزد ۰٪) و الباقی حضوری برای هر نوبت
 */
export function resolveAppointmentFinancialBreakdown(params: {
  appointment: Pick<
    AppointmentItem,
    | 'priceToman'
    | 'depositPaidToman'
    | 'platformCommissionToman'
    | 'customerGatewayAndTaxFeeToman'
    | 'salonNetDepositCreditedToman'
    | 'bookingSource'
  >;
  business?: Pick<
    BusinessItem,
    | 'type'
    | 'typeLabel'
    | 'categorySlug'
    | 'targetGender'
    | 'name'
    | 'depositEnabled'
    | 'depositPercent'
    | 'isVipPartner'
    | 'vipCommissionPercent'
  > | null;
  service?: Pick<ServiceItem, 'priceToman'> | null;
  commissionConfig?: CategoryCommissionConfig;
}): BookingFinancialBreakdown {
  const rawPrice = Number(params.appointment.priceToman) || 0;
  const fallbackServicePrice = Number(params.service?.priceToman) || 0;
  const effectiveServicePrice =
    rawPrice > 0 ? rawPrice : fallbackServicePrice > 0 ? fallbackServicePrice : 0;

  const isDepositDisabled = params.business?.depositEnabled === false;
  const isManualBooking = params.appointment.bookingSource === 'MANUAL';
  const savedDeposit = Math.max(0, Number(params.appointment.depositPaidToman) || 0);

  if ((isDepositDisabled || isManualBooking) && savedDeposit <= 0) {
    const standardZero = calculateBookingFinancialBreakdown({
      totalServicePriceToman: effectiveServicePrice,
      depositPercent: 0,
      business: params.business,
      commissionConfig: params.commissionConfig,
    });
    return {
      ...standardZero,
      totalServicePriceToman: effectiveServicePrice,
      depositPercent: 0,
      baseDepositToman: 0,
      depositBaseToman: 0,
      zibalGatewayFeeToman: 0,
      valueAddedTaxFeeToman: 0,
      customerGatewayAndTaxFeeToman: 0,
      totalCustomerOnlinePayableToman: 0,
      remainingInSalonToman: effectiveServicePrice,
      platformCommissionPercent: 0,
      platformCommissionToman: 0,
      salonNetDepositCreditedToman: 0,
    };
  }

  const standard = calculateBookingFinancialBreakdown({
    totalServicePriceToman: effectiveServicePrice,
    depositPercent: params.business?.depositPercent,
    business: params.business,
    commissionConfig: params.commissionConfig,
  });

  if (savedDeposit <= 0) {
    if (effectiveServicePrice <= 0) {
      return {
        ...standard,
        totalServicePriceToman: 0,
        baseDepositToman: 0,
        depositBaseToman: 0,
        zibalGatewayFeeToman: 0,
        valueAddedTaxFeeToman: 0,
        customerGatewayAndTaxFeeToman: 0,
        totalCustomerOnlinePayableToman: 0,
        remainingInSalonToman: 0,
        platformCommissionPercent: 0,
        platformCommissionToman: 0,
        salonNetDepositCreditedToman: 0,
      };
    }
    return standard;
  }

  const baseDepositToman =
    savedDeposit === standard.totalCustomerOnlinePayableToman
      ? standard.baseDepositToman
      : effectiveServicePrice > 0
        ? Math.min(effectiveServicePrice, savedDeposit)
        : savedDeposit;

  const remainingInSalonToman = Math.max(
    0,
    effectiveServicePrice - baseDepositToman
  );

  return {
    ...standard,
    totalServicePriceToman: effectiveServicePrice,
    baseDepositToman,
    depositBaseToman: baseDepositToman,
    remainingInSalonToman,
    platformCommissionPercent: 0,
    platformCommissionToman: 0,
    salonNetDepositCreditedToman: baseDepositToman,
  };
}

function normalizePersianMatchText(value?: string | null): string {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .toLowerCase();
}

export function isSampleOrHiddenBusiness(
  business: Pick<BusinessItem, 'id' | 'slug' | 'name' | 'ownerName' | 'approvalStatus'>
): boolean {
  if (!business || !business.id) return true;
  if (/^biz-[1-8]$/.test(business.id)) return true;
  if (business.slug === 'royal-golzar') return true;
  if (business.approvalStatus === 'REJECTED') return true;
  if (
    String(business.name || '').includes('مهتاب') ||
    String(business.ownerName || '').includes('مهتاب')
  ) {
    return true;
  }
  return false;
}

export function isSampleOrHiddenAppointment(
  apt: Pick<AppointmentItem, 'id' | 'businessId' | 'businessSlug' | 'businessName'>
): boolean {
  if (!apt || !apt.id) return true;
  if (/^biz-[1-8]$/.test(apt.businessId || '')) return true;
  if (/^apt-(?:[1-9]|1[0-2]|100[1-9])$/.test(apt.id)) return true;
  if (apt.businessSlug === 'royal-golzar') return true;
  if (String(apt.businessName || '').includes('مهتاب')) return true;
  return false;
}

export function filterRealAdminBusinesses(businesses: BusinessItem[]): BusinessItem[] {
  const byKey = new Map<string, BusinessItem>();
  for (const b of businesses || []) {
    if (isSampleOrHiddenBusiness(b)) continue;
    const key = b.id || b.slug;
    if (key && !byKey.has(key)) {
      byKey.set(key, b);
    }
  }
  return Array.from(byKey.values());
}

export function dedupeAppointmentsCanonical(
  appointments: AppointmentItem[]
): AppointmentItem[] {
  const byId = new Map<string, AppointmentItem>();
  const refToId = new Map<string, string>();
  const statusPriority: Record<string, number> = {
    [AppointmentStatus.Completed]: 4,
    [AppointmentStatus.Confirmed]: 3,
    [AppointmentStatus.Pending]: 2,
    [AppointmentStatus.NoShow]: 1,
    [AppointmentStatus.Cancelled]: 0,
  };

  for (const apt of appointments || []) {
    if (isSampleOrHiddenAppointment(apt)) continue;
    const refKey = apt.referenceCode?.trim();
    const existingId = byId.has(apt.id)
      ? apt.id
      : refKey && refToId.has(refKey)
        ? refToId.get(refKey)!
        : undefined;

    if (!existingId) {
      byId.set(apt.id, apt);
      if (refKey) refToId.set(refKey, apt.id);
      continue;
    }

    const prev = byId.get(existingId)!;
    const prevScore =
      (statusPriority[prev.status] ?? 0) * 10 +
      (prev.priceToman > 0 ? 2 : 0) +
      ((prev.depositPaidToman ?? 0) > 0 ? 1 : 0);
    const nextScore =
      (statusPriority[apt.status] ?? 0) * 10 +
      (apt.priceToman > 0 ? 2 : 0) +
      ((apt.depositPaidToman ?? 0) > 0 ? 1 : 0);

    if (nextScore >= prevScore) {
      byId.set(existingId, { ...prev, ...apt, id: existingId });
    }
  }

  return Array.from(byId.values());
}

export function doesAppointmentBelongToBusiness(
  apt: Pick<AppointmentItem, 'businessId' | 'businessSlug' | 'businessName'>,
  biz: Pick<BusinessItem, 'id' | 'slug' | 'name'>
): boolean {
  if (apt.businessId && biz.id && apt.businessId === biz.id) return true;
  if (apt.businessSlug && biz.slug && apt.businessSlug === biz.slug) return true;
  const aptName = normalizePersianMatchText(apt.businessName);
  const bizName = normalizePersianMatchText(biz.name);
  if (aptName && bizName && aptName === bizName) return true;
  return false;
}

export function doesOrderBelongToBusiness(
  order: Pick<PaymentOrderItem, 'businessId' | 'businessName'>,
  biz: Pick<BusinessItem, 'id' | 'name'>
): boolean {
  if (order.businessId && biz.id && order.businessId === biz.id) return true;
  const orderName = normalizePersianMatchText(order.businessName);
  const bizName = normalizePersianMatchText(biz.name);
  return Boolean(orderName && bizName && orderName === bizName);
}

export function doesSettlementBelongToBusiness(
  settlement: Pick<SettlementRequestItem, 'businessId' | 'businessName'>,
  biz: Pick<BusinessItem, 'id' | 'name'>
): boolean {
  if (settlement.businessId && biz.id && settlement.businessId === biz.id) {
    return true;
  }
  const sName = normalizePersianMatchText(settlement.businessName);
  const bizName = normalizePersianMatchText(biz.name);
  return Boolean(sName && bizName && sName === bizName);
}

export interface AdminDepositLedgerEntry {
  appointment: AppointmentItem;
  business: BusinessItem;
  servicePriceToman: number;
  depositPaidToman: number;
  refundedToWalletToman: number;
  penaltyForSalonToman: number;
  salonCreditToman: number;
  isCancelled: boolean;
}

export interface BusinessFinancialDossierSummary {
  business: BusinessItem;
  bookings: AppointmentItem[];
  cancelledBookings: AppointmentItem[];
  cancelledBookingsCount: number;
  bookingsCount: number;
  pendingBookingsCount: number;
  confirmedBookingsCount: number;
  completedBookingsCount: number;
  depositEnabled: boolean;
  depositPercent: number;
  commissionPercent: number;
  totalServiceToman: number;
  totalDepositCollectedToman: number;
  /** جمع بیعانه‌های پرداخت‌شده روی نوبت‌های لغوشده (ورودی واقعی درگاه/کیف پول که پس از رزرو لغو شده است) */
  cancelledDepositsCollectedToman: number;
  /** سهم بازگشتی به اعتبار کیف پول مشتریان از نوبت‌های لغوشده */
  cancelledRefundedToWalletToman: number;
  /** سهم جریمه لغو دیرهنگام متعلق به سالن */
  cancelledPenaltyForSalonToman: number;
  /** جمع کل بیعانه‌های ورودی درگاه/کیف پول (فعال + لغوشده) */
  totalGatewayDepositsReceivedToman: number;
  totalRemainingInSalonToman: number;
  totalPlatformCommissionToman: number;
  totalSalonGrossNetToman: number;
  totalAlreadySettledToman: number;
  pendingSettlementRequestsToman: number;
  netPayableToman: number;
  approvedSubscriptionToman: number;
  pendingSubscriptionToman: number;
  freeTrialQuota: number;
  freeTrialUsed: number;
  freeTrialRemaining: number;
  hasActivePaidSubscription: boolean;
  latestPaidSettlement?: SettlementRequestItem;
  depositLedgerEntries: AdminDepositLedgerEntry[];
}

export interface PlatformAdminFinancialSummary {
  businessDossiers: BusinessFinancialDossierSummary[];
  realBusinesses: BusinessItem[];
  activeAppointments: AppointmentItem[];
  cancelledAppointments: AppointmentItem[];
  /** دفتر کل یکپارچه تمام نوبت‌های دارای بیعانه (فعال و لغوشده) برای شفافیت ۱۰۰٪ مالی */
  allDepositLedgerEntries: AdminDepositLedgerEntry[];
  totalBusinesses: number;
  activeBusinesses: number;
  pendingBusinesses: number;
  totalBookings: number;
  pendingBookings: number;
  confirmedBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalServiceVolumeToman: number;
  totalRemainingInSalonToman: number;
  /** بیعانه امانی نوبت‌های فعال (منتسب به سالن‌ها) */
  totalOnlineDepositsToman: number;
  /** جمع کل بیعانه‌های پرداخت‌شده روی نوبت‌های لغوشده */
  cancelledDepositsCollectedToman: number;
  /** جمع اعتبار بازگشتی به کیف پول مشتریان بابت لغو نوبت (تعهد کیف پول پلتفرم) */
  cancelledRefundedToWalletToman: number;
  /** جمع جریمه لغو دیرهنگام متعلق به سالن‌ها */
  cancelledPenaltyForSalonToman: number;
  /** کل بیعانه‌های واقعی واردشده به درگاه/کیف پول (نوبت‌های فعال + لغوشده) */
  totalGatewayDepositsReceivedToman: number;
  totalPaidSettlementsToman: number;
  totalPendingPayableToman: number;
  approvedOrdersToman: number;
  pendingOrdersToman: number;
  pendingOrdersCount: number;
  /** درآمد خالص پلتفرم تایم‌تو (فقط فروش اشتراک و تبلیغات — کارمزد نوبت ۰٪) */
  platformNetRevenueToman: number;
  /** گردش مالی کل آنلاین (کل بیعانه‌های دریافتی فعال و لغوشده + سفارش‌های تاییدشده اشتراک/تبلیغات، بدون دوباره‌شماری تسویه‌ها) */
  grossOnlineTurnoverToman: number;
}

/**
 * تفکیک دقیق مالی یک نوبت لغوشده: بیعانه پرداخت‌شده، بازگشت به کیف پول مشتری و سهم جریمه سالن
 */
export function resolveCancelledAppointmentDepositSplit(params: {
  appointment: AppointmentItem;
  business?: BusinessItem;
  service?: ServiceItem;
  commissionConfig?: CategoryCommissionConfig;
}): {
  servicePriceToman: number;
  depositPaidToman: number;
  refundedToWalletToman: number;
  penaltyForSalonToman: number;
} {
  const { appointment, business, service, commissionConfig } = params;
  const breakdown = resolveAppointmentFinancialBreakdown({
    appointment,
    business,
    service,
    commissionConfig,
  });

  const explicitDeposit =
    typeof appointment.depositPaidToman === 'number' &&
    Number.isFinite(appointment.depositPaidToman) &&
    appointment.depositPaidToman >= 0
      ? Math.round(appointment.depositPaidToman)
      : undefined;

  const depositPaidToman =
    explicitDeposit !== undefined
      ? explicitDeposit
      : breakdown.baseDepositToman;

  if (depositPaidToman <= 0) {
    return {
      servicePriceToman: breakdown.totalServicePriceToman,
      depositPaidToman: 0,
      refundedToWalletToman: 0,
      penaltyForSalonToman: 0,
    };
  }

  const hasExplicitRefund =
    typeof appointment.refundedToWalletToman === 'number' &&
    Number.isFinite(appointment.refundedToWalletToman) &&
    appointment.refundedToWalletToman >= 0;
  const hasExplicitPenalty =
    typeof appointment.cancellationPenaltyToman === 'number' &&
    Number.isFinite(appointment.cancellationPenaltyToman) &&
    appointment.cancellationPenaltyToman >= 0;

  let refundedToWalletToman = depositPaidToman;
  let penaltyForSalonToman = 0;

  if (hasExplicitRefund && hasExplicitPenalty) {
    refundedToWalletToman = Math.min(
      depositPaidToman,
      Math.round(appointment.refundedToWalletToman!)
    );
    penaltyForSalonToman = Math.min(
      depositPaidToman - refundedToWalletToman,
      Math.round(appointment.cancellationPenaltyToman!)
    );
  } else if (hasExplicitRefund) {
    refundedToWalletToman = Math.min(
      depositPaidToman,
      Math.round(appointment.refundedToWalletToman!)
    );
    penaltyForSalonToman = Math.max(0, depositPaidToman - refundedToWalletToman);
  } else if (hasExplicitPenalty) {
    penaltyForSalonToman = Math.min(
      depositPaidToman,
      Math.round(appointment.cancellationPenaltyToman!)
    );
    refundedToWalletToman = Math.max(0, depositPaidToman - penaltyForSalonToman);
  } else {
    // پیش‌فرض تراز: در لغو بدون جریمه ثبت‌شده، ۱۰۰٪ بیعانه به اعتبار کیف پول مشتری برگشته است
    refundedToWalletToman = depositPaidToman;
    penaltyForSalonToman = 0;
  }

  return {
    servicePriceToman: breakdown.totalServicePriceToman,
    depositPaidToman,
    refundedToWalletToman,
    penaltyForSalonToman,
  };
}

/**
 * منبع واحد و قطعی محاسبه وضعیت رزروها و مالی یک کسب‌وکار در پنل مدیریت کلان و تسویه شبا
 */
export function computeBusinessFinancialDossier(params: {
  business: BusinessItem;
  appointments: AppointmentItem[];
  services?: ServiceItem[];
  settlementRequests: SettlementRequestItem[];
  paymentOrders?: PaymentOrderItem[];
  commissionConfig?: CategoryCommissionConfig;
}): BusinessFinancialDossierSummary {
  const {
    business,
    appointments,
    services = [],
    settlementRequests,
    paymentOrders = [],
    commissionConfig,
  } = params;

  const dedupedApts = dedupeAppointmentsCanonical(appointments);
  const serviceById = new Map<string, ServiceItem>();
  for (const srv of services) {
    if (srv?.id) serviceById.set(srv.id, srv);
  }

  const allBizApts = dedupedApts.filter((a) => {
    if (a.settlementRecipientBusinessId) {
      return a.settlementRecipientBusinessId === business.id;
    }
    return doesAppointmentBelongToBusiness(a, business);
  });
  const cancelledBizApts = allBizApts.filter(
    (a) => a.status === AppointmentStatus.Cancelled
  );
  const cancelledBookingsCount = cancelledBizApts.length;
  const activeBizApts = allBizApts.filter(
    (a) => a.status !== AppointmentStatus.Cancelled
  );

  let totalServiceToman = 0;
  let totalDepositCollectedToman = 0;
  let totalRemainingInSalonToman = 0;
  let pendingBookingsCount = 0;
  let confirmedBookingsCount = 0;
  let completedBookingsCount = 0;
  const depositLedgerEntries: AdminDepositLedgerEntry[] = [];

  for (const apt of activeBizApts) {
    if (apt.status === AppointmentStatus.Pending) pendingBookingsCount += 1;
    else if (apt.status === AppointmentStatus.Confirmed) confirmedBookingsCount += 1;
    else if (apt.status === AppointmentStatus.Completed) completedBookingsCount += 1;

    const matchedService = apt.serviceId ? serviceById.get(apt.serviceId) : undefined;
    const breakdown = resolveAppointmentFinancialBreakdown({
      appointment: apt,
      business,
      service: matchedService,
      commissionConfig,
    });
    totalServiceToman += breakdown.totalServicePriceToman;
    totalDepositCollectedToman += breakdown.baseDepositToman;
    totalRemainingInSalonToman += breakdown.remainingInSalonToman;

    if (breakdown.baseDepositToman > 0 || breakdown.totalServicePriceToman > 0) {
      depositLedgerEntries.push({
        appointment: apt,
        business,
        servicePriceToman: breakdown.totalServicePriceToman,
        depositPaidToman: breakdown.baseDepositToman,
        refundedToWalletToman: 0,
        penaltyForSalonToman: 0,
        salonCreditToman: breakdown.baseDepositToman,
        isCancelled: false,
      });
    }
  }

  let cancelledDepositsCollectedToman = 0;
  let cancelledRefundedToWalletToman = 0;
  let cancelledPenaltyForSalonToman = 0;

  for (const apt of cancelledBizApts) {
    const matchedService = apt.serviceId ? serviceById.get(apt.serviceId) : undefined;
    const split = resolveCancelledAppointmentDepositSplit({
      appointment: apt,
      business,
      service: matchedService,
      commissionConfig,
    });
    cancelledDepositsCollectedToman += split.depositPaidToman;
    cancelledRefundedToWalletToman += split.refundedToWalletToman;
    cancelledPenaltyForSalonToman += split.penaltyForSalonToman;

    if (split.depositPaidToman > 0 || split.servicePriceToman > 0) {
      depositLedgerEntries.push({
        appointment: apt,
        business,
        servicePriceToman: split.servicePriceToman,
        depositPaidToman: split.depositPaidToman,
        refundedToWalletToman: split.refundedToWalletToman,
        penaltyForSalonToman: split.penaltyForSalonToman,
        salonCreditToman: split.penaltyForSalonToman,
        isCancelled: true,
      });
    }
  }

  const totalGatewayDepositsReceivedToman =
    totalDepositCollectedToman + cancelledDepositsCollectedToman;

  const bizSettlements = (settlementRequests || []).filter((s) =>
    doesSettlementBelongToBusiness(s, business)
  );
  const paidSettlements = bizSettlements.filter((s) => s.status === 'PAID');
  const totalAlreadySettledToman = paidSettlements.reduce(
    (sum, s) => sum + Math.max(0, Number(s.netPayoutToman || s.amountToman) || 0),
    0
  );
  const pendingSettlementRequestsToman = bizSettlements
    .filter((s) => s.status === 'PENDING')
    .reduce(
      (sum, s) => sum + Math.max(0, Number(s.netPayoutToman || s.amountToman) || 0),
      0
    );

  // سهم قابل پرداخت به سالن = بیعانه نوبت‌های فعال + جریمه لغو دیرهنگام (بیعانه‌های برگشتی به کیف پول مشتری متعلق به سالن نیست)
  const totalSalonGrossNetToman =
    totalDepositCollectedToman + cancelledPenaltyForSalonToman;
  const netPayableToman = Math.max(
    0,
    totalSalonGrossNetToman - totalAlreadySettledToman
  );

  const bizOrders = (paymentOrders || []).filter((o) =>
    doesOrderBelongToBusiness(o, business)
  );
  const approvedSubscriptionToman = bizOrders
    .filter((o) => o.status === 'APPROVED')
    .reduce((sum, o) => sum + Math.max(0, Number(o.amountToman) || 0), 0);
  const pendingSubscriptionToman = bizOrders
    .filter((o) => o.status === 'PENDING')
    .reduce((sum, o) => sum + Math.max(0, Number(o.amountToman) || 0), 0);

  const depositEnabled = business.depositEnabled !== false;
  const depositPercent = depositEnabled
    ? normalizeDepositPercent(business.depositPercent)
    : 0;
  const bookingsCount = activeBizApts.length;
  const freeTrialUsed = Math.min(FREE_TRIAL_BOOKING_QUOTA, bookingsCount);
  const freeTrialRemaining = Math.max(0, FREE_TRIAL_BOOKING_QUOTA - bookingsCount);
  const hasActivePaidSubscription =
    business.subscriptionStatus === 'ACTIVE' &&
    Boolean(business.subscriptionPlan) &&
    !String(business.subscriptionPlan).includes('رایگان');

  return {
    business,
    bookings: activeBizApts,
    cancelledBookings: cancelledBizApts,
    cancelledBookingsCount,
    bookingsCount,
    pendingBookingsCount,
    confirmedBookingsCount,
    completedBookingsCount,
    depositEnabled,
    depositPercent,
    commissionPercent: 0,
    totalServiceToman,
    totalDepositCollectedToman,
    cancelledDepositsCollectedToman,
    cancelledRefundedToWalletToman,
    cancelledPenaltyForSalonToman,
    totalGatewayDepositsReceivedToman,
    totalRemainingInSalonToman,
    totalPlatformCommissionToman: 0,
    totalSalonGrossNetToman,
    totalAlreadySettledToman,
    pendingSettlementRequestsToman,
    netPayableToman,
    approvedSubscriptionToman,
    pendingSubscriptionToman,
    freeTrialQuota: FREE_TRIAL_BOOKING_QUOTA,
    freeTrialUsed,
    freeTrialRemaining,
    hasActivePaidSubscription,
    latestPaidSettlement: paidSettlements[0],
    depositLedgerEntries,
  };
}

/**
 * منبع واحد و تضمینی محاسبه آمار کلان پلتفرم در تمام صفحات پنل مدیریت (/admin, /admin/payments, /admin/reports)
 * جمع ردیف‌های کسب‌وکارها همواره دقیقاً برابر با ارقام کلان بالای داشبورد است (بدون دوباره‌شماری تسویه شبا و بدون ناپدیدشدن بیعانه نوبت‌های لغوشده).
 */
export function computePlatformAdminSummary(params: {
  businesses: BusinessItem[];
  appointments: AppointmentItem[];
  services?: ServiceItem[];
  settlementRequests: SettlementRequestItem[];
  paymentOrders: PaymentOrderItem[];
  commissionConfig?: CategoryCommissionConfig;
}): PlatformAdminFinancialSummary {
  const realBusinesses = filterRealAdminBusinesses(params.businesses);
  const dedupedApts = dedupeAppointmentsCanonical(params.appointments);

  // هر نوبت فقط یک‌بار به اولین کسب‌وکار متناظرش منتسب می‌شود تا هیچ‌گونه هم‌پوشانی یا دوباره‌شماری رخ ندهد
  const assignedAptIds = new Set<string>();
  const businessDossiers: BusinessFinancialDossierSummary[] = realBusinesses.map(
    (biz) => {
      const bizMatchedApts = dedupedApts.filter((apt) => {
        if (assignedAptIds.has(apt.id)) return false;
        if (doesAppointmentBelongToBusiness(apt, biz)) {
          assignedAptIds.add(apt.id);
          return true;
        }
        return false;
      });
      return computeBusinessFinancialDossier({
        business: biz,
        appointments: bizMatchedApts,
        services: params.services,
        settlementRequests: params.settlementRequests,
        paymentOrders: params.paymentOrders,
        commissionConfig: params.commissionConfig,
      });
    }
  );

  // مرتب‌سازی: ابتدا سالن‌های دارای مانده تسویه‌نشده یا ورودی بیعانه (حتی نوبت لغوشده) یا نوبت بیشتر
  businessDossiers.sort(
    (a, b) =>
      b.netPayableToman - a.netPayableToman ||
      b.totalGatewayDepositsReceivedToman - a.totalGatewayDepositsReceivedToman ||
      b.bookingsCount - a.bookingsCount ||
      b.cancelledBookingsCount - a.cancelledBookingsCount ||
      b.totalServiceToman - a.totalServiceToman
  );

  const activeAppointments = businessDossiers.flatMap((d) => d.bookings);
  const cancelledAppointments = businessDossiers.flatMap((d) => d.cancelledBookings);
  const allDepositLedgerEntries = businessDossiers
    .flatMap((d) => d.depositLedgerEntries)
    .sort((a, b) => {
      const timeDiff = (b.appointment.createdAtMs || 0) - (a.appointment.createdAtMs || 0);
      if (timeDiff !== 0) return timeDiff;
      return String(b.appointment.dateJalali || '').localeCompare(
        String(a.appointment.dateJalali || '')
      );
    });

  const totalBookings = businessDossiers.reduce((s, d) => s + d.bookingsCount, 0);
  const pendingBookings = businessDossiers.reduce(
    (s, d) => s + d.pendingBookingsCount,
    0
  );
  const confirmedBookings = businessDossiers.reduce(
    (s, d) => s + d.confirmedBookingsCount,
    0
  );
  const completedBookings = businessDossiers.reduce(
    (s, d) => s + d.completedBookingsCount,
    0
  );
  const cancelledBookings = businessDossiers.reduce(
    (s, d) => s + d.cancelledBookingsCount,
    0
  );
  const totalServiceVolumeToman = businessDossiers.reduce(
    (s, d) => s + d.totalServiceToman,
    0
  );
  const totalRemainingInSalonToman = businessDossiers.reduce(
    (s, d) => s + d.totalRemainingInSalonToman,
    0
  );
  const totalOnlineDepositsToman = businessDossiers.reduce(
    (s, d) => s + d.totalDepositCollectedToman,
    0
  );
  const cancelledDepositsCollectedToman = businessDossiers.reduce(
    (s, d) => s + d.cancelledDepositsCollectedToman,
    0
  );
  const cancelledRefundedToWalletToman = businessDossiers.reduce(
    (s, d) => s + d.cancelledRefundedToWalletToman,
    0
  );
  const cancelledPenaltyForSalonToman = businessDossiers.reduce(
    (s, d) => s + d.cancelledPenaltyForSalonToman,
    0
  );
  const totalGatewayDepositsReceivedToman =
    totalOnlineDepositsToman + cancelledDepositsCollectedToman;
  const totalPaidSettlementsToman = businessDossiers.reduce(
    (s, d) => s + d.totalAlreadySettledToman,
    0
  );
  const totalPendingPayableToman = businessDossiers.reduce(
    (s, d) => s + d.netPayableToman,
    0
  );

  const validOrders = (params.paymentOrders || []).filter(
    (o) =>
      o &&
      o.id &&
      !/^biz-[1-8]$/.test(o.businessId || '') &&
      !String(o.businessName || '').includes('مهتاب')
  );
  const approvedOrdersToman = validOrders
    .filter((o) => o.status === 'APPROVED')
    .reduce((sum, o) => sum + Math.max(0, Number(o.amountToman) || 0), 0);
  const pendingOrders = validOrders.filter((o) => o.status === 'PENDING');
  const pendingOrdersToman = pendingOrders.reduce(
    (sum, o) => sum + Math.max(0, Number(o.amountToman) || 0),
    0
  );

  const activeBusinesses = realBusinesses.filter(
    (b) => b.approvalStatus === 'APPROVED'
  ).length;
  const pendingBusinesses = realBusinesses.filter(
    (b) => b.approvalStatus === 'PENDING_REVIEW'
  ).length;

  return {
    businessDossiers,
    realBusinesses,
    activeAppointments,
    cancelledAppointments,
    allDepositLedgerEntries,
    totalBusinesses: realBusinesses.length,
    activeBusinesses,
    pendingBusinesses,
    totalBookings,
    pendingBookings,
    confirmedBookings,
    completedBookings,
    cancelledBookings,
    totalServiceVolumeToman,
    totalRemainingInSalonToman,
    totalOnlineDepositsToman,
    cancelledDepositsCollectedToman,
    cancelledRefundedToWalletToman,
    cancelledPenaltyForSalonToman,
    totalGatewayDepositsReceivedToman,
    totalPaidSettlementsToman,
    totalPendingPayableToman,
    approvedOrdersToman,
    pendingOrdersToman,
    pendingOrdersCount: pendingOrders.length,
    platformNetRevenueToman: approvedOrdersToman,
    grossOnlineTurnoverToman:
      totalGatewayDepositsReceivedToman + approvedOrdersToman,
  };
}


