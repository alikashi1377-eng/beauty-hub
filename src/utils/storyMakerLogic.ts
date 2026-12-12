import {
  AppointmentItem,
  BusinessItem,
  ServiceItem,
} from '../types';
import {
  buildCustomerBookingTimeSlots,
  findWorkingHourForDay,
  getUpcomingJalaliDays,
  normalizeJalaliDateKey,
  toPersianDigits,
} from './formatters';
import { getBlockedIntervalsForDay } from './timeBlockerLogic';

export type StoryTemplateType =
  | 'DISCOUNT_CAMPAIGN'
  | 'EMPTY_SLOTS'
  | 'SALON_SHOWCASE';

export type StoryColorThemeId =
  | 'TIMETO_NAVY'
  | 'ROYAL_BLUE'
  | 'ROSE_LUXE'
  | 'EMERALD_FRESH';

export interface StoryColorTheme {
  id: StoryColorThemeId;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  cardBg: string;
  textColor: string;
  mutedText: string;
}

export const STORY_COLOR_THEMES: Record<StoryColorThemeId, StoryColorTheme> = {
  TIMETO_NAVY: {
    id: 'TIMETO_NAVY',
    label: 'سرمه‌ای تایم‌تو',
    bgStart: '#061138',
    bgEnd: '#0B1E5B',
    accent: '#00E5FF',
    badgeBg: '#0057FF',
    badgeText: '#FFFFFF',
    cardBg: 'rgba(255, 255, 255, 0.09)',
    textColor: '#FFFFFF',
    mutedText: '#CBD5E1',
  },
  ROYAL_BLUE: {
    id: 'ROYAL_BLUE',
    label: 'آبی الکتریک',
    bgStart: '#0057FF',
    bgEnd: '#002E99',
    accent: '#7DF9FF',
    badgeBg: '#061138',
    badgeText: '#00E5FF',
    cardBg: 'rgba(255, 255, 255, 0.14)',
    textColor: '#FFFFFF',
    mutedText: '#E0ECFF',
  },
  ROSE_LUXE: {
    id: 'ROSE_LUXE',
    label: 'رزگلد لوکس',
    bgStart: '#4C0519',
    bgEnd: '#9F1239',
    accent: '#FDA4AF',
    badgeBg: '#FFF1F2',
    badgeText: '#881337',
    cardBg: 'rgba(255, 255, 255, 0.12)',
    textColor: '#FFFFFF',
    mutedText: '#FFE4E6',
  },
  EMERALD_FRESH: {
    id: 'EMERALD_FRESH',
    label: 'زمردی مدرن',
    bgStart: '#064E3B',
    bgEnd: '#047857',
    accent: '#6EE7B7',
    badgeBg: '#ECFDF5',
    badgeText: '#065F46',
    cardBg: 'rgba(255, 255, 255, 0.12)',
    textColor: '#FFFFFF',
    mutedText: '#D1FAE5',
  },
};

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

export function extractAvailableStorySlotsForBusiness(params: {
  business?: BusinessItem | null;
  appointments: AppointmentItem[];
  dayOffset?: number;
  maxSlots?: number;
}): {
  dayLabel: string;
  dateJalali: string;
  slots: string[];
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
    };
  }

  const workingHour = findWorkingHourForDay(
    params.business.workingHours,
    targetDay?.dayName
  );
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
  // Pick evenly distributed slots so the story looks balanced
  if (available.length <= limit) {
    return { dayLabel, dateJalali, slots: available };
  }
  const picked: string[] = [];
  const step = available.length / limit;
  for (let i = 0; i < limit; i += 1) {
    const idx = Math.min(available.length - 1, Math.floor(i * step));
    if (!picked.includes(available[idx])) {
      picked.push(available[idx]);
    }
  }
  return { dayLabel, dateJalali, slots: picked };
}

export function buildStoryShareCaption(params: {
  template: StoryTemplateType;
  businessName: string;
  headline: string;
  badgeText?: string;
  dateRangeText?: string;
  bookingUrl: string;
  slots?: string[];
  services?: ServiceItem[];
}): string {
  const lines: string[] = [];
  if (params.template === 'DISCOUNT_CAMPAIGN') {
    lines.push(`✨ ${params.headline || 'جشنواره تخفیف ویژه'} در ${params.businessName}`);
    if (params.badgeText) lines.push(`🎁 ${params.badgeText}`);
    if (params.dateRangeText) lines.push(`📅 اعتبار: ${params.dateRangeText}`);
  } else if (params.template === 'EMPTY_SLOTS') {
    lines.push(`⏰ تایم‌های خالی ${params.headline || 'امروز'} در ${params.businessName}`);
    if (params.slots && params.slots.length > 0) {
      lines.push(`ساعت‌های آزاد: ${params.slots.join(' · ')}`);
    }
  } else {
    lines.push(`💎 رزرو آنلاین ۲۴ ساعته در ${params.businessName}`);
    if (params.services && params.services.length > 0) {
      lines.push(
        `خدمات محبوب: ${params.services
          .slice(0, 3)
          .map((s) => s.title)
          .join('، ')}`
      );
    }
  }
  lines.push(`🔗 رزرو فوری بدون معطلی: ${params.bookingUrl}`);
  return lines.join('\n');
}
