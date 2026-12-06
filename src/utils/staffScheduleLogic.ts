import type {
  BusinessItem,
  BusinessSpecialistAffiliation,
  SpecialistItem,
  WorkingHourItem,
} from '../types';
import { toEnglishDigitsClient, toPersianDigits } from './formatters';

export const STANDARD_WEEK_DAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
] as const;

export const PENDING_INVITE_HOST_STORAGE_KEY =
  'timeto_pending_invite_host_slug_v1';

function normalizePersianDayName(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[\u200C\u200B\u0640\s]+/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک');
}

function normalizePersianTimeOption(raw: string | undefined, fallback: string): string {
  const ascii = toEnglishDigitsClient(String(raw || '')).trim();
  const match = ascii.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const hh = String(Math.min(23, Math.max(0, Number(match[1])))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, Number(match[2])))).padStart(2, '0');
  return toPersianDigits(`${hh}:${mm}`);
}

/**
 * Builds an editable 7-day working-hour template for an internal specialist,
 * pre-filled from the parent salon's working hours so customization takes 2 taps.
 */
export function buildDefaultStaffWorkingHours(
  businessWorkingHours?: WorkingHourItem[] | null
): WorkingHourItem[] {
  const source = Array.isArray(businessWorkingHours)
    ? businessWorkingHours
    : [];
  return STANDARD_WEEK_DAYS.map((dayName) => {
    const matched = source.find(
      (wh) => normalizePersianDayName(wh.dayName) === normalizePersianDayName(dayName)
    );
    if (matched) {
      return {
        dayName,
        isOpen: Boolean(matched.isOpen),
        openTime: normalizePersianTimeOption(matched.openTime, '۰۹:۳۰'),
        closeTime: normalizePersianTimeOption(matched.closeTime, '۱۹:۳۰'),
        hasBreak: Boolean(matched.hasBreak),
        secondOpenTime: matched.secondOpenTime
          ? normalizePersianTimeOption(matched.secondOpenTime, '۱۶:۰۰')
          : undefined,
        secondCloseTime: matched.secondCloseTime
          ? normalizePersianTimeOption(matched.secondCloseTime, '۲۰:۰۰')
          : undefined,
      };
    }
    return {
      dayName,
      isOpen: dayName !== 'جمعه',
      openTime: '۰۹:۳۰',
      closeTime: '۱۹:۳۰',
    };
  });
}

/**
 * Resolves the effective working hours for a specialist during booking:
 * - If an internal specialist has `customWorkingHours`, use their dedicated schedule.
 * - Otherwise inherit the salon/business working hours seamlessly.
 */
export function resolveEffectiveSpecialistWorkingHours(
  businessWorkingHours: WorkingHourItem[],
  specialist?: Pick<SpecialistItem, 'customWorkingHours'> | null
): WorkingHourItem[] {
  if (
    specialist &&
    Array.isArray(specialist.customWorkingHours) &&
    specialist.customWorkingHours.length > 0
  ) {
    return specialist.customWorkingHours;
  }
  return businessWorkingHours;
}

/**
 * Returns a short, human-readable Persian summary label for an internal specialist's schedule.
 */
export function getStaffScheduleSummaryLabel(
  specialist?: Pick<SpecialistItem, 'customWorkingHours'> | null
): { isCustom: boolean; label: string; openDaysCount: number } {
  if (
    !specialist ||
    !Array.isArray(specialist.customWorkingHours) ||
    specialist.customWorkingHours.length === 0
  ) {
    return {
      isCustom: false,
      label: 'هم‌زمان با ساعات کل سالن',
      openDaysCount: 0,
    };
  }
  const openDays = specialist.customWorkingHours.filter((d) => d.isOpen);
  if (openDays.length === 0) {
    return {
      isCustom: true,
      label: 'برنامه اختصاصی · بدون روز فعال',
      openDaysCount: 0,
    };
  }
  return {
    isCustom: true,
    label: `برنامه اختصاصی · ${toPersianDigits(openDays.length)} روز در هفته`,
    openDaysCount: openDays.length,
  };
}

/**
 * Persists an ?inviteHost=<slug> param in sessionStorage across OTP login & registration steps.
 */
export function savePendingInviteHostSlug(slug: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  const clean = String(slug || '').trim();
  try {
    if (clean) {
      window.sessionStorage.setItem(PENDING_INVITE_HOST_STORAGE_KEY, clean);
    } else {
      window.sessionStorage.removeItem(PENDING_INVITE_HOST_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function readPendingInviteHostSlug(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (
      window.sessionStorage.getItem(PENDING_INVITE_HOST_STORAGE_KEY) || ''
    ).trim();
  } catch {
    return '';
  }
}

export function clearPendingInviteHostSlug(): void {
  savePendingInviteHostSlug(null);
}

/**
 * Finds all pending host invitations (`INVITED_BY_HOST`) targeting an independent specialist business
 * by either linked specialistBusinessId or normalized mobile phone.
 */
export function findPendingHostInvitesForSpecialist(params: {
  affiliations: BusinessSpecialistAffiliation[];
  specialistBusiness?: Pick<BusinessItem, 'id' | 'ownerPhone' | 'phoneDisplay'> | null;
  fallbackPhone?: string | null;
}): BusinessSpecialistAffiliation[] {
  const { affiliations, specialistBusiness, fallbackPhone } = params;
  const cleanSpecPhone = toEnglishDigitsClient(
    String(
      specialistBusiness?.ownerPhone ||
        specialistBusiness?.phoneDisplay ||
        fallbackPhone ||
        ''
    )
  ).replace(/\D/g, '');

  return (affiliations || []).filter((a) => {
    if (a.status !== 'INVITED_BY_HOST') return false;
    if (specialistBusiness?.id && a.specialistBusinessId === specialistBusiness.id) {
      return true;
    }
    const cleanAffPhone = toEnglishDigitsClient(
      String(a.specialistPhone || '')
    ).replace(/\D/g, '');
    return Boolean(cleanSpecPhone && cleanAffPhone && cleanAffPhone === cleanSpecPhone);
  });
}

export interface SpecialistLookupCandidate {
  businessId: string;
  slug: string;
  displayName: string;
  businessName: string;
  roleTitle: string;
  city: string;
  avatarUrl?: string;
  maskedPhone: string;
  matchedPhone?: string;
  isIndependentProfile: boolean;
  categorySlugs: string[];
  servicesCount: number;
}

function normalizeSearchText(raw: string): string {
  return toEnglishDigitsClient(String(raw || ''))
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200C\u200B\u0640]+/g, ' ')
    .replace(/\s+/g, ' ');
}

export function maskIranMobileDisplay(rawPhone?: string | null): string {
  const digits = toEnglishDigitsClient(String(rawPhone || '')).replace(
    /\D/g,
    ''
  );
  if (/^09\d{9}$/.test(digits)) {
    return toPersianDigits(`${digits.slice(0, 4)}***${digits.slice(7)}`);
  }
  const trimmed = String(rawPhone || '').trim();
  return trimmed ? toPersianDigits(trimmed) : '';
}

/**
 * Finds an already-registered specialist business matching an 11-digit Iran mobile phone
 * (checking both ownerPhone and phoneDisplay after normalizing Persian/Arabic digits).
 * Prioritizes INDEPENDENT_SPECIALIST profiles and falls back to any non-sample registered business.
 */
export function findRegisteredSpecialistByPhone(
  businesses: BusinessItem[],
  rawPhone: string,
  excludeBusinessId?: string
): BusinessItem | null {
  const cleanPhone = toEnglishDigitsClient(String(rawPhone || '')).replace(
    /\D/g,
    ''
  );
  if (!/^09\d{9}$/.test(cleanPhone)) return null;

  const matchesPhone = (b: BusinessItem): boolean => {
    if (b.isSampleShowcase) return false;
    if (excludeBusinessId && b.id === excludeBusinessId) return false;
    const candidates = [b.ownerPhone, b.phoneDisplay];
    return candidates.some((candidate) => {
      const digits = toEnglishDigitsClient(String(candidate || '')).replace(
        /\D/g,
        ''
      );
      return digits === cleanPhone;
    });
  };

  return (
    (businesses || []).find(
      (b) => b.type === 'INDEPENDENT_SPECIALIST' && matchesPhone(b)
    ) ||
    (businesses || []).find((b) => matchesPhone(b)) ||
    null
  );
}

/**
 * Searches registered specialists/businesses locally by partial name (e.g. «سارا»),
 * role title, city, or phone number (exact 11 digits or partial digits).
 */
export function searchRegisteredSpecialists(
  businesses: BusinessItem[],
  rawQuery: string,
  options?: {
    excludeBusinessId?: string;
    servicesCountByBusinessId?: Record<string, number>;
  }
): SpecialistLookupCandidate[] {
  const trimmed = String(rawQuery || '').trim();
  if (trimmed.length < 2) return [];

  const cleanDigits = toEnglishDigitsClient(trimmed).replace(/\D/g, '');
  const isExactPhone = /^09\d{9}$/.test(cleanDigits);
  const normalizedQ = normalizeSearchText(trimmed);
  const excludeId = options?.excludeBusinessId;
  const counts = options?.servicesCountByBusinessId || {};

  const scored: Array<{ score: number; item: SpecialistLookupCandidate }> = [];

  for (const b of businesses || []) {
    if (b.isSampleShowcase) continue;
    if (excludeId && b.id === excludeId) continue;

    const isIndependent = b.type === 'INDEPENDENT_SPECIALIST';
    const displayName = (b.ownerName || b.name || '').trim();
    const businessName = (b.name || '').trim();
    const roleTitle = (b.typeLabel || 'متخصص زیبایی').trim();
    const city = (b.city || 'تهران').trim();

    const phoneCandidates = [b.ownerPhone, b.phoneDisplay]
      .map((p) => toEnglishDigitsClient(String(p || '')).replace(/\D/g, ''))
      .filter((p) => /^09\d{9}$/.test(p));
    const primaryPhone = phoneCandidates[0] || '';

    let score = 0;
    let matchedExactPhone = false;

    if (isExactPhone) {
      if (phoneCandidates.includes(cleanDigits)) {
        matchedExactPhone = true;
        score = isIndependent ? 120 : 100;
      }
    } else {
      const haystack = normalizeSearchText(
        `${displayName} ${businessName} ${roleTitle} ${city} ${b.slug || ''}`
      );
      if (normalizedQ && haystack.includes(normalizedQ)) {
        const startsName =
          normalizeSearchText(displayName).startsWith(normalizedQ) ||
          normalizeSearchText(businessName).startsWith(normalizedQ);
        score = (isIndependent ? 75 : 45) + (startsName ? 20 : 0);
      } else if (
        cleanDigits.length >= 4 &&
        phoneCandidates.some((p) => p.includes(cleanDigits))
      ) {
        score = isIndependent ? 60 : 35;
      }
    }

    if (score <= 0) continue;

    const catSlugs = Array.from(
      new Set(
        [
          b.categorySlug,
          ...(Array.isArray(b.categorySlugs) ? b.categorySlugs : []),
        ].filter((s): s is string => Boolean(s && s.trim()))
      )
    );

    scored.push({
      score,
      item: {
        businessId: b.id,
        slug: b.slug,
        displayName,
        businessName,
        roleTitle,
        city,
        avatarUrl: b.avatarUrl,
        maskedPhone: maskIranMobileDisplay(primaryPhone || b.phoneDisplay),
        matchedPhone: matchedExactPhone
          ? cleanDigits
          : primaryPhone || undefined,
        isIndependentProfile: isIndependent,
        categorySlugs: catSlugs,
        servicesCount: counts[b.id] || 0,
      },
    });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((entry) => entry.item);
}

/**
 * Computes auto-filled invite form fields from a matched registered specialist business.
 */
export function computeAutoFilledInviteFields(
  specialist: Pick<
    BusinessItem,
    'ownerName' | 'name' | 'typeLabel' | 'categorySlug' | 'categorySlugs'
  >,
  hostLineSlugs: string[]
): {
  name: string;
  roleTitle: string;
  allowedCategorySlugs: string[];
} {
  const name = (specialist.ownerName || specialist.name || '').trim();
  const roleTitle = (specialist.typeLabel || '').trim();
  const specSlugs = Array.from(
    new Set(
      [
        specialist.categorySlug,
        ...(Array.isArray(specialist.categorySlugs)
          ? specialist.categorySlugs
          : []),
      ].filter((s): s is string => Boolean(s && s.trim()))
    )
  );
  const overlapping = hostLineSlugs.filter((slug) => specSlugs.includes(slug));
  return {
    name,
    roleTitle,
    allowedCategorySlugs:
      overlapping.length > 0 ? overlapping : hostLineSlugs,
  };
}


