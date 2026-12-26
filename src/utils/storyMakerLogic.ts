import {
  AppointmentItem,
  BusinessItem,
  DiscountCodeItem,
  MarketingCampaignItem,
  ServiceItem,
} from '../types';
import {
  buildCustomerBookingTimeSlots,
  findWorkingHourForDay,
  getUpcomingJalaliDays,
  normalizeJalaliDateKey,
  toEnglishDigitsClient,
  toPersianDigits,
} from './formatters';
import { getBlockedIntervalsForDay } from './timeBlockerLogic';

export type StoryTemplateType =
  | 'GLASS_ANNOUNCEMENT'
  | 'OCCASION_PASS'
  | 'QUICK_OFFER'
  | 'EMPTY_SLOTS'
  | 'SERVICE_MENU'
  // سازگاری با مقادیر قبلی URL پارامترها
  | 'DISCOUNT_CAMPAIGN'
  | 'SALON_SHOWCASE';

export type CanonicalStoryTemplateId =
  | 'GLASS_ANNOUNCEMENT'
  | 'OCCASION_PASS'
  | 'QUICK_OFFER'
  | 'EMPTY_SLOTS'
  | 'SERVICE_MENU';

export type StoryColorThemeId =
  | 'TIMETO_NAVY'
  | 'YALDA_POMEGRANATE'
  | 'TIMETO_ICE'
  | 'ROSE_CHAMPAIGN'
  | 'EMERALD_SILK'
  // سازگاری با نام‌های قبلی
  | 'ROYAL_BLUE'
  | 'ROSE_LUXE'
  | 'EMERALD_FRESH';

export type CanonicalStoryColorThemeId =
  | 'TIMETO_NAVY'
  | 'YALDA_POMEGRANATE'
  | 'TIMETO_ICE'
  | 'ROSE_CHAMPAIGN'
  | 'EMERALD_SILK';

export type SeasonalOccasionId =
  | 'YALDA'
  | 'FIRST_VISIT'
  | 'BEAUTY_PACKAGE'
  | 'WEEKEND_OFFER'
  | 'CUSTOM';

export interface StoryTemplateMeta {
  id: CanonicalStoryTemplateId;
  title: string;
  shortTag: string;
  description: string;
  defaultTheme: CanonicalStoryColorThemeId;
  supportsCampaign: boolean;
}

export const STORY_TEMPLATE_CATALOG: StoryTemplateMeta[] = [
  {
    id: 'GLASS_ANNOUNCEMENT',
    title: 'اطلاع‌رسانی و لینک رزرو',
    shortTag: 'معرفی سالن',
    description:
      'نمایش اختصاصی صفحه سالن شما در تایم‌تو با نام سالن و لینک مستقیم رزرو آنلاین',
    defaultTheme: 'TIMETO_ICE',
    supportsCampaign: false,
  },
  {
    id: 'OCCASION_PASS',
    title: 'جشنواره شب یلدا و کمپین',
    shortTag: 'کمپین و تخفیف',
    description:
      'قالب اختصاصی شب یلدا با لوگوی تایم‌تو، نام سالن شما، کد تخفیف واقعی و بازه کمپین',
    defaultTheme: 'YALDA_POMEGRANATE',
    supportsCampaign: true,
  },
  {
    id: 'QUICK_OFFER',
    title: 'تخفیف فوری و هدیه',
    shortTag: 'آفر لحظه‌ای',
    description:
      'پوستر خلاقانه تخفیف عمومی و فوری برای جذب سریع رزرو با قیمت قبل و بعد از تخفیف',
    defaultTheme: 'TIMETO_NAVY',
    supportsCampaign: true,
  },
  {
    id: 'EMPTY_SLOTS',
    title: 'ساعت‌های خالی رزرو',
    shortTag: 'تکمیل ظرفیت',
    description:
      'استخراج خودکار ساعت‌های خالی واقعی امروز و فردای سالن شما برای پرکردن نوبت‌ها',
    defaultTheme: 'TIMETO_NAVY',
    supportsCampaign: false,
  },
  {
    id: 'SERVICE_MENU',
    title: 'منوی خدمات و تعرفه',
    shortTag: 'معرفی خدمات',
    description:
      'معرفی شیک خدمات منتخب و تعرفه‌های واقعی سالن شما به‌صورت پویا',
    defaultTheme: 'ROSE_CHAMPAIGN',
    supportsCampaign: false,
  },
];

export interface OccasionPresetMeta {
  id: SeasonalOccasionId;
  label: string;
  headline: string;
  subtitle: string;
  codePrefix: string;
  suggestedPercent: number;
  recommendedTheme: CanonicalStoryColorThemeId;
}

export const SEASONAL_OCCASION_PRESETS: OccasionPresetMeta[] = [
  {
    id: 'YALDA',
    label: 'شب یلدا',
    headline: 'جشنواره شب یلدا',
    subtitle: 'زیبایی و درخشش در بلندترین شب سال',
    codePrefix: 'YALDA',
    suggestedPercent: 20,
    recommendedTheme: 'YALDA_POMEGRANATE',
  },
  {
    id: 'FIRST_VISIT',
    label: 'اولین مراجعه',
    headline: 'هدیه اولین مراجعه',
    subtitle: 'تخفیف ویژه مشتریان جدید در رزرو آنلاین',
    codePrefix: 'WELCOME',
    suggestedPercent: 20,
    recommendedTheme: 'TIMETO_NAVY',
  },
  {
    id: 'BEAUTY_PACKAGE',
    label: 'پکیج زیبایی',
    headline: 'پکیج ویژه زیبایی سالن',
    subtitle: 'تخفیف ترکیبی خدمات پرطرفدار زیبایی و مراقبت',
    codePrefix: 'BEAUTY',
    suggestedPercent: 20,
    recommendedTheme: 'ROSE_CHAMPAIGN',
  },
  {
    id: 'WEEKEND_OFFER',
    label: 'تخفیف آخر هفته',
    headline: 'آفر ویژه آخر هفته',
    subtitle: 'ظرفیت محدود برای نوبت‌های پایان هفته',
    codePrefix: 'WEEKEND',
    suggestedPercent: 15,
    recommendedTheme: 'EMERALD_SILK',
  },
  {
    id: 'CUSTOM',
    label: 'مناسبت دلخواه',
    headline: 'پیشنهاد ویژه سالن',
    subtitle: 'رزرو سریع و آنلاین با ظرفیت محدود',
    codePrefix: 'OFFER',
    suggestedPercent: 15,
    recommendedTheme: 'TIMETO_NAVY',
  },
];

export interface StoryColorTheme {
  id: CanonicalStoryColorThemeId;
  label: string;
  swatchColor: string;
  isLightSurface: boolean;
  bgStart: string;
  bgEnd: string;
  accent: string;
  accentSecondary: string;
  badgeBg: string;
  badgeText: string;
  cardBg: string;
  cardBorder: string;
  textColor: string;
  mutedText: string;
  ctaBg: string;
  ctaText: string;
  posterTint: string;
  posterTitleColor: string;
}

export const STORY_COLOR_THEMES: Record<CanonicalStoryColorThemeId, StoryColorTheme> = {
  TIMETO_NAVY: {
    id: 'TIMETO_NAVY',
    label: 'سرمه‌ای تایم‌تو',
    swatchColor: '#061138',
    isLightSurface: false,
    bgStart: '#040B24',
    bgEnd: '#0D266C',
    accent: '#0057FF',
    accentSecondary: '#38BDF8',
    badgeBg: '#061138',
    badgeText: '#FFFFFF',
    cardBg: 'rgba(255, 255, 255, 0.88)',
    cardBorder: 'rgba(6, 17, 56, 0.14)',
    textColor: '#061138',
    mutedText: '#475569',
    ctaBg: '#061138',
    ctaText: '#FFFFFF',
    posterTint: 'rgba(0, 87, 255, 0.08)',
    posterTitleColor: '#061138',
  },
  YALDA_POMEGRANATE: {
    id: 'YALDA_POMEGRANATE',
    label: 'اناری یلدایی',
    swatchColor: '#9E1332',
    isLightSurface: false,
    bgStart: '#430615',
    bgEnd: '#9E1332',
    accent: '#9E1332',
    accentSecondary: '#E11D48',
    badgeBg: '#9E1332',
    badgeText: '#FFFFFF',
    cardBg: 'rgba(255, 250, 251, 0.90)',
    cardBorder: 'rgba(158, 19, 50, 0.18)',
    textColor: '#7F0E27',
    mutedText: '#881337',
    ctaBg: '#9E1332',
    ctaText: '#FFFFFF',
    posterTint: 'rgba(225, 29, 72, 0.09)',
    posterTitleColor: '#881337',
  },
  TIMETO_ICE: {
    id: 'TIMETO_ICE',
    label: 'آبی یخی',
    swatchColor: '#0284C7',
    isLightSurface: true,
    bgStart: '#E0F2FE',
    bgEnd: '#0284C7',
    accent: '#0284C7',
    accentSecondary: '#0057FF',
    badgeBg: '#0284C7',
    badgeText: '#FFFFFF',
    cardBg: 'rgba(255, 255, 255, 0.90)',
    cardBorder: 'rgba(2, 132, 199, 0.18)',
    textColor: '#0C4A6E',
    mutedText: '#334155',
    ctaBg: '#0284C7',
    ctaText: '#FFFFFF',
    posterTint: 'rgba(14, 165, 233, 0.08)',
    posterTitleColor: '#0C4A6E',
  },
  ROSE_CHAMPAIGN: {
    id: 'ROSE_CHAMPAIGN',
    label: 'رزگلد سالنی',
    swatchColor: '#BE185D',
    isLightSurface: false,
    bgStart: '#831843',
    bgEnd: '#BE185D',
    accent: '#BE185D',
    accentSecondary: '#F472B6',
    badgeBg: '#BE185D',
    badgeText: '#FFFFFF',
    cardBg: 'rgba(255, 248, 251, 0.90)',
    cardBorder: 'rgba(190, 24, 93, 0.18)',
    textColor: '#831843',
    mutedText: '#9D174D',
    ctaBg: '#BE185D',
    ctaText: '#FFFFFF',
    posterTint: 'rgba(219, 39, 119, 0.08)',
    posterTitleColor: '#831843',
  },
  EMERALD_SILK: {
    id: 'EMERALD_SILK',
    label: 'زمردی شیک',
    swatchColor: '#059669',
    isLightSurface: false,
    bgStart: '#064E3B',
    bgEnd: '#059669',
    accent: '#059669',
    accentSecondary: '#10B981',
    badgeBg: '#065F46',
    badgeText: '#FFFFFF',
    cardBg: 'rgba(248, 255, 252, 0.90)',
    cardBorder: 'rgba(5, 150, 105, 0.18)',
    textColor: '#064E3B',
    mutedText: '#047857',
    ctaBg: '#065F46',
    ctaText: '#FFFFFF',
    posterTint: 'rgba(5, 150, 105, 0.08)',
    posterTitleColor: '#064E3B',
  },
};

export function resolveCanonicalStoryTemplate(
  raw?: string | null
): CanonicalStoryTemplateId {
  const val = String(raw || '').toUpperCase().trim();
  if (val === 'GLASS_ANNOUNCEMENT' || val === 'SALON_SHOWCASE') {
    return 'GLASS_ANNOUNCEMENT';
  }
  if (val === 'OCCASION_PASS' || val === 'DISCOUNT_CAMPAIGN') {
    return 'OCCASION_PASS';
  }
  if (val === 'QUICK_OFFER') return 'QUICK_OFFER';
  if (val === 'EMPTY_SLOTS') return 'EMPTY_SLOTS';
  if (val === 'SERVICE_MENU') return 'SERVICE_MENU';
  return 'OCCASION_PASS';
}

export function resolveCanonicalStoryTheme(
  raw?: string | null
): CanonicalStoryColorThemeId {
  const val = String(raw || '').toUpperCase().trim();
  if (val === 'TIMETO_ICE') return 'TIMETO_ICE';
  if (val === 'YALDA_POMEGRANATE') return 'YALDA_POMEGRANATE';
  if (val === 'ROSE_CHAMPAIGN' || val === 'ROSE_LUXE') {
    return 'ROSE_CHAMPAIGN';
  }
  if (val === 'EMERALD_SILK' || val === 'EMERALD_FRESH') {
    return 'EMERALD_SILK';
  }
  return 'TIMETO_NAVY';
}

export interface DiscountPricePreviewResult {
  originalPriceToman: number;
  discountedPriceToman: number;
  savedAmountToman: number;
  badgeText: string;
}

export function computeStoryDiscountPreview(params: {
  sampleBasePriceToman: number;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
}): DiscountPricePreviewResult {
  const base = Math.max(0, Math.round(Number(params.sampleBasePriceToman) || 0));
  const rawVal = Math.max(0, Math.round(Number(params.discountValue) || 0));

  if (params.discountType === 'PERCENT') {
    const pct = Math.min(95, rawVal);
    const saved = Math.round((base * pct) / 100);
    return {
      originalPriceToman: base,
      discountedPriceToman: Math.max(0, base - saved),
      savedAmountToman: saved,
      badgeText: `${toPersianDigits(pct)}٪ تخفیف`,
    };
  }

  const saved = Math.min(base, rawVal);
  return {
    originalPriceToman: base,
    discountedPriceToman: Math.max(0, base - saved),
    savedAmountToman: saved,
    badgeText: `${toPersianDigits(rawVal.toLocaleString('en-US'))} تومان تخفیف`,
  };
}

export function generateCampaignDiscountCode(params: {
  occasionId?: SeasonalOccasionId;
  title?: string;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  existingCodes?: ReadonlyArray<string>;
}): string {
  const existingSet = new Set(
    (params.existingCodes || []).map((c) => c.trim().toUpperCase())
  );
  const titleLower = (params.title || '').toLowerCase();
  let prefix = 'TIMETO';

  if (
    params.occasionId === 'YALDA' ||
    titleLower.includes('یلدا') ||
    titleLower.includes('yalda') ||
    titleLower.includes('چله')
  ) {
    prefix = 'YALDA';
  } else if (
    params.occasionId === 'FIRST_VISIT' ||
    titleLower.includes('اولین') ||
    titleLower.includes('مراجعه') ||
    titleLower.includes('welcome')
  ) {
    prefix = 'WELCOME';
  } else if (
    params.occasionId === 'BEAUTY_PACKAGE' ||
    titleLower.includes('پکیج') ||
    titleLower.includes('زیبایی') ||
    titleLower.includes('مراقبت')
  ) {
    prefix = 'BEAUTY';
  } else if (
    params.occasionId === 'WEEKEND_OFFER' ||
    titleLower.includes('آخر هفته') ||
    titleLower.includes('پایان هفته') ||
    titleLower.includes('weekend')
  ) {
    prefix = 'WEEKEND';
  } else {
    const asciiLetters = toEnglishDigitsClient(params.title || '')
      .replace(/[^A-Za-z]/g, '')
      .toUpperCase()
      .slice(0, 6);
    if (asciiLetters.length >= 3) {
      prefix = asciiLetters;
    } else {
      prefix = 'VIP';
    }
  }

  const numericSuffix =
    params.discountType === 'PERCENT'
      ? String(Math.min(95, Math.max(1, Math.round(params.discountValue))))
      : String(
          Math.max(10, Math.round((params.discountValue || 50_000) / 1000))
        );

  const baseCandidate = `${prefix}${numericSuffix}`.slice(0, 24);
  if (!existingSet.has(baseCandidate)) {
    return baseCandidate;
  }

  for (let i = 2; i <= 99; i += 1) {
    const numbered = `${baseCandidate}${i}`.slice(0, 24);
    if (!existingSet.has(numbered)) {
      return numbered;
    }
  }
  return `${prefix}${Date.now().toString().slice(-4)}`;
}

export interface CampaignWithDiscountInput {
  businessId: string;
  title: string;
  occasionId?: SeasonalOccasionId;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  applyToAllServices: boolean;
  applicableServiceIds: string[];
  usesPerCustomer: number;
  startEpochMs?: number;
  endEpochMs?: number;
  startLabelFa: string;
  endLabelFa: string;
  customPromoCode?: string;
  existingCodes?: ReadonlyArray<string>;
}

export function buildCampaignAndDiscountPayloads(
  input: CampaignWithDiscountInput
): {
  campaignPayload: Omit<MarketingCampaignItem, 'id'>;
  discountCodePayload: Omit<
    DiscountCodeItem,
    'id' | 'usedCount' | 'createdAtJalali' | 'createdAtMs'
  >;
  dateRangeLabel: string;
  promoCode: string;
} {
  const cleanTitle = input.title.trim() || 'جشنواره ویژه سالن';
  const dateRangeLabel =
    input.startLabelFa && input.endLabelFa && input.startLabelFa !== input.endLabelFa
      ? `${input.startLabelFa} تا ${input.endLabelFa}`
      : input.startLabelFa || 'زمان محدود';

  const generated = generateCampaignDiscountCode({
    occasionId: input.occasionId,
    title: cleanTitle,
    discountType: input.discountType,
    discountValue: input.discountValue,
    existingCodes: input.existingCodes,
  });

  const cleanCustom = toEnglishDigitsClient(input.customPromoCode || '')
    .replace(/[^A-Za-z0-9_-]/g, '')
    .toUpperCase();

  const promoCode = cleanCustom.length >= 3 ? cleanCustom.slice(0, 24) : generated;

  const now = Date.now();
  const safeStartMs = input.startEpochMs ? input.startEpochMs - 12 * 3600_000 : now;
  // پایان روز پایانی (دست‌کم ۶ ساعت در آینده تا اعتبارسنجی addDiscountCode قبول کند)
  const rawEndMs = input.endEpochMs
    ? input.endEpochMs + 12 * 3600_000
    : now + 7 * 86_400_000;
  const safeExpiresMs = Math.max(now + 6 * 3600_000, rawEndMs);

  const normalizedDiscountPercent =
    input.discountType === 'PERCENT'
      ? Math.min(95, Math.max(1, Math.round(input.discountValue)))
      : 0;

  const campaignPayload: Omit<MarketingCampaignItem, 'id'> = {
    businessId: input.businessId,
    title: cleanTitle,
    targetSegment: `${
      input.applyToAllServices
        ? 'همه خدمات'
        : `${toPersianDigits(input.applicableServiceIds.length)} خدمت منتخب`
    } · کد ${promoCode}`,
    discountPercent: normalizedDiscountPercent,
    channel: 'اینستاگرام و واتساپ (استوری‌ساز)',
    statusLabel: `فعال · ${dateRangeLabel}`,
    createdAtJalali: dateRangeLabel,
  };

  const discountCodePayload: Omit<
    DiscountCodeItem,
    'id' | 'usedCount' | 'createdAtJalali' | 'createdAtMs'
  > = {
    businessId: input.businessId,
    code: promoCode,
    title: cleanTitle,
    discountType: input.discountType,
    discountValue: Math.max(1, Math.round(input.discountValue)),
    applyToAllServices: input.applyToAllServices,
    applicableServiceIds: input.applyToAllServices
      ? []
      : Array.from(new Set(input.applicableServiceIds)),
    isTimeLimited: true,
    startsAtMs: safeStartMs,
    expiresAtMs: safeExpiresMs,
    maxTotalUses:
      input.usesPerCustomer > 0
        ? Math.max(10, input.usesPerCustomer * 30)
        : undefined,
    firstVisitOnly: false,
    campaignSource: cleanTitle,
    isActive: true,
  };

  return {
    campaignPayload,
    discountCodePayload,
    dateRangeLabel,
    promoCode,
  };
}

export function extractAvailableStorySlotsForBusiness(params: {
  business?: BusinessItem | null;
  appointments: AppointmentItem[];
  dayOffset?: number;
  maxSlots?: number;
}): {
  dayLabel: string;
  dateJalali: string;
  slots: string[];
  isClosedDay: boolean;
} {
  const days = getUpcomingJalaliDays(Math.max(2, (params.dayOffset ?? 0) + 1));
  const targetDay = days[params.dayOffset ?? 0] ?? days[0];
  const dateJalali = targetDay?.dateJalali || 'امروز';
  const dayLabel =
    (params.dayOffset ?? 0) === 0
      ? `امروز (${targetDay?.dayName || ''})`
      : (params.dayOffset ?? 0) === 1
        ? `فردا (${targetDay?.dayName || ''})`
        : targetDay?.fullLabel || dateJalali;

  if (!params.business) {
    return {
      dayLabel,
      dateJalali,
      slots: ['۱۱:۰۰', '۱۳:۳۰', '۱۶:۰۰', '۱۸:۳۰'],
      isClosedDay: false,
    };
  }

  const workingHour = findWorkingHourForDay(
    params.business.workingHours,
    targetDay?.dayName
  );
  if (workingHour && !workingHour.isOpen) {
    return {
      dayLabel,
      dateJalali,
      slots: [],
      isClosedDay: true,
    };
  }
  const targetDateKey = normalizeJalaliDateKey(dateJalali);
  const dayAppointments = params.appointments.filter(
    (a) =>
      (a.businessId === params.business?.id ||
        a.businessSlug === params.business?.slug) &&
      normalizeJalaliDateKey(a.dateJalali) === targetDateKey
  );
  const blockedIntervals = getBlockedIntervalsForDay(
    params.business.blockedTimeSlots,
    {
      dateJalali,
      dayName: targetDay?.dayName,
    }
  );

  const built = buildCustomerBookingTimeSlots({
    dayWorkingHour: workingHour,
    durationMinutes: 60,
    bookedAppointments: dayAppointments,
    blockedIntervals,
  });

  const available = built.allSlots
    .filter((s) => s.available)
    .map((s) => s.time);

  const limit = Math.max(1, params.maxSlots ?? 6);
  if (available.length <= limit) {
    return { dayLabel, dateJalali, slots: available, isClosedDay: false };
  }
  const picked: string[] = [];
  const step = available.length / limit;
  for (let i = 0; i < limit; i += 1) {
    const idx = Math.min(available.length - 1, Math.floor(i * step));
    if (!picked.includes(available[idx])) {
      picked.push(available[idx]);
    }
  }
  return { dayLabel, dateJalali, slots: picked, isClosedDay: false };
}

export function buildStoryShareCaption(params: {
  template: StoryTemplateType;
  businessName: string;
  headline: string;
  badgeText?: string;
  dateRangeText?: string;
  promoCode?: string;
  bookingUrl: string;
  slots?: string[];
  services?: ServiceItem[];
}): string {
  const canonical = resolveCanonicalStoryTemplate(params.template);
  const lines: string[] = [];

  if (canonical === 'OCCASION_PASS' || canonical === 'QUICK_OFFER') {
    lines.push(
      `✨ ${params.headline || 'پیشنهاد ویژه'} در ${params.businessName}`
    );
    if (params.badgeText) lines.push(`🎁 ${params.badgeText}`);
    if (params.promoCode) {
      lines.push(`🏷️ کد تخفیف رزرو آنلاین: ${params.promoCode}`);
    }
    if (params.dateRangeText) lines.push(`📅 اعتبار: ${params.dateRangeText}`);
  } else if (canonical === 'EMPTY_SLOTS') {
    lines.push(
      `⏰ تایم‌های خالی ${params.headline || 'امروز'} در ${params.businessName}`
    );
    if (params.slots && params.slots.length > 0) {
      lines.push(`ساعت‌های آزاد: ${params.slots.join(' · ')}`);
    }
  } else if (canonical === 'SERVICE_MENU') {
    lines.push(`💎 منوی خدمات تخصصی ${params.businessName}`);
    if (params.services && params.services.length > 0) {
      lines.push(
        params.services
          .slice(0, 4)
          .map((s) => `• ${s.title}`)
          .join('\n')
      );
    }
  } else {
    lines.push(
      `✨ رزرو آنلاین ۲۴ ساعته نوبت در ${params.businessName}`
    );
    lines.push('بدون نیاز به تماس و انتظار، ساعت دلخواهت رو خودت انتخاب کن');
  }

  lines.push(`🔗 رزرو آنی: ${params.bookingUrl}`);
  return lines.join('\n');
}
