import {
  AdminPromoCodeItem,
  AdminUserRecord,
  BusinessItem,
  CustomerRecord,
  PromoCommissionType,
  PromoDiscountType,
  ReferralOwnerType,
  ReferralRedemptionItem,
  ReferralSettingsConfig,
  SubscriptionStatus,
} from '../types';
import {
  generateCustomerReferralCode,
  normalizeIranianCustomerPhone,
} from './customerPortalLogic';
import { toEnglishDigitsClient } from './formatters';

export const REFERRAL_FIRST_PLAN_DISCOUNT_PERCENT = 50;
export const REFERRER_REWARD_TOMAN = 100_000;
export const PENDING_REFERRAL_STORAGE_KEY = 'timeto_pending_referral_code_v1';

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettingsConfig = {
  enabled: true,
  firstPlanDiscountPercent: REFERRAL_FIRST_PLAN_DISCOUNT_PERCENT,
  referrerRewardToman: REFERRER_REWARD_TOMAN,
  maxDiscountToman: null,
  helperNote: '',
};

export interface ResolvedReferralOwner {
  code: string;
  referrerType: ReferralOwnerType;
  referrerEntityId: string;
  referrerName: string;
  referrerPhone?: string;
  sourceType?: 'GLOBAL_REFERRAL' | 'ADMIN_PROMO';
  promoCodeId?: string;
  promoTitle?: string;
  discountType?: PromoDiscountType;
  discountValue?: number;
  maxDiscountToman?: number | null;
  allowedPlanIds?: string[];
  oncePerBusiness?: boolean;
  maxTotalUses?: number | null;
  expiresAtJalali?: string | null;
  commissionType?: PromoCommissionType;
  commissionValue?: number;
}

export interface ReferralResolutionResult {
  valid: boolean;
  normalizedCode: string;
  error?: string;
  owner?: ResolvedReferralOwner;
  promoCode?: AdminPromoCodeItem;
}

export interface ReferralFirstPlanPricing {
  hasDiscount: boolean;
  isEligibleBusiness: boolean;
  originalPriceToman: number;
  discountPercent: number;
  discountAmountToman: number;
  finalPayableToman: number;
  owner: ResolvedReferralOwner | null;
  sourceType?: 'GLOBAL_REFERRAL' | 'ADMIN_PROMO';
  discountType?: PromoDiscountType;
  promoTitle?: string;
  rewardAmountToman?: number;
  commissionType?: PromoCommissionType;
  commissionValue?: number;
  eligibilityError?: string;
}

export function sanitizeReferralSettings(
  raw?: Partial<ReferralSettingsConfig> | null
): ReferralSettingsConfig {
  const enabled =
    typeof raw?.enabled === 'boolean'
      ? raw.enabled
      : DEFAULT_REFERRAL_SETTINGS.enabled;
  const pctRaw = Number(raw?.firstPlanDiscountPercent);
  const firstPlanDiscountPercent = Number.isFinite(pctRaw)
    ? Math.max(0, Math.min(90, Math.round(pctRaw)))
    : DEFAULT_REFERRAL_SETTINGS.firstPlanDiscountPercent;
  const rewardRaw = Number(raw?.referrerRewardToman);
  const referrerRewardToman = Number.isFinite(rewardRaw)
    ? Math.max(0, Math.round(rewardRaw))
    : DEFAULT_REFERRAL_SETTINGS.referrerRewardToman;
  const capRaw =
    raw?.maxDiscountToman === null || raw?.maxDiscountToman === undefined
      ? null
      : Number(raw.maxDiscountToman);
  const maxDiscountToman =
    capRaw !== null && Number.isFinite(capRaw) && capRaw > 0
      ? Math.round(capRaw)
      : null;
  const helperNote =
    typeof raw?.helperNote === 'string'
      ? raw.helperNote.trim().slice(0, 240)
      : '';
  return {
    enabled,
    firstPlanDiscountPercent,
    referrerRewardToman,
    maxDiscountToman,
    helperNote,
    ...(typeof raw?.updatedAt === 'string' && raw.updatedAt
      ? { updatedAt: raw.updatedAt }
      : {}),
    ...(typeof raw?.updatedByName === 'string' && raw.updatedByName
      ? { updatedByName: raw.updatedByName }
      : {}),
  };
}

function parseJalaliIntLocal(raw?: string | null): number | null {
  const clean = toEnglishDigitsClient(String(raw || '')).trim();
  const m = clean.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1390 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return y * 10000 + mo * 100 + d;
}

function getTodayJalaliIntTehran(nowMs: number = Date.now()): number | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(nowMs));
    const y = Number(
      toEnglishDigitsClient(parts.find((p) => p.type === 'year')?.value || '')
    );
    const mo = Number(
      toEnglishDigitsClient(parts.find((p) => p.type === 'month')?.value || '')
    );
    const d = Number(
      toEnglishDigitsClient(parts.find((p) => p.type === 'day')?.value || '')
    );
    if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) {
      return null;
    }
    return y * 10000 + mo * 100 + d;
  } catch {
    return null;
  }
}

export function isAdminPromoCodeExpired(
  expiresAtJalali?: string | null,
  nowMs: number = Date.now()
): boolean {
  if (!expiresAtJalali || !String(expiresAtJalali).trim()) return false;
  const expInt = parseJalaliIntLocal(expiresAtJalali);
  const todayInt = getTodayJalaliIntTehran(nowMs);
  if (!expInt || !todayInt) return false;
  return expInt < todayInt;
}

export function generateReadablePromoCode(prefix = 'TIMETO'): string {
  const safePrefix = normalizeReferralCodeInput(prefix)
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return safePrefix ? `${safePrefix}-${suffix}` : `TM-${suffix}`;
}

export function normalizePlanShortId(raw?: string | null): 'basic' | 'pro' | 'vip' | '' {
  const token = String(raw || '').toLowerCase().trim();
  if (!token) return '';
  if (token.includes('vip')) return 'vip';
  if (token.includes('pro') || token.includes('professional') || token.includes('حرف')) {
    return 'pro';
  }
  if (token.includes('basic') || token.includes('پایه')) return 'basic';
  return '';
}

export function computeCommissionAmountToman(
  commissionType: PromoCommissionType | undefined,
  commissionValue: number | undefined,
  finalPaidToman: number
): number {
  const safePaid = Math.max(0, Math.round(Number(finalPaidToman) || 0));
  const val = Math.max(0, Number(commissionValue) || 0);
  if (!commissionType || commissionType === 'NONE' || val <= 0) return 0;
  if (commissionType === 'FIXED') return Math.round(val);
  const pct = Math.min(100, val);
  return Math.round((safePaid * pct) / 100);
}

export function resolvePromoCodeUsageCount(
  promo: Pick<AdminPromoCodeItem, 'id' | 'code' | 'usedCount'>,
  redemptions?: Array<Pick<ReferralRedemptionItem, 'promoCodeId' | 'referralCode'>>
): number {
  if (!Array.isArray(redemptions)) return Math.max(0, Number(promo.usedCount) || 0);
  const normCode = normalizeReferralCodeInput(promo.code);
  const matched = redemptions.filter((r) => {
    if (r.promoCodeId && r.promoCodeId === promo.id) return true;
    return normalizeReferralCodeInput(r.referralCode) === normCode;
  }).length;
  return Math.max(matched, Number(promo.usedCount) || 0);
}

export function evaluateAdminPromoCode(params: {
  promo: Pick<
    AdminPromoCodeItem,
    | 'id'
    | 'code'
    | 'title'
    | 'discountType'
    | 'discountValue'
    | 'maxDiscountToman'
    | 'allowedPlanIds'
    | 'maxTotalUses'
    | 'oncePerBusiness'
    | 'expiresAtJalali'
    | 'isActive'
    | 'commissionType'
    | 'commissionValue'
    | 'usedCount'
  >;
  planId?: string;
  planPriceToman: number;
  businessId?: string;
  redemptions?: Array<
    Pick<
      ReferralRedemptionItem,
      'promoCodeId' | 'referralCode' | 'referredBusinessId'
    >
  >;
  nowMs?: number;
}): {
  eligible: boolean;
  error?: string;
  discountPercent: number;
  discountAmountToman: number;
  finalPayableToman: number;
  commissionAmountToman: number;
} {
  const safeBase = Math.max(0, Math.round(Number(params.planPriceToman) || 0));
  const { promo } = params;
  const zeroResult = (error: string) => ({
    eligible: false,
    error,
    discountPercent: 0,
    discountAmountToman: 0,
    finalPayableToman: safeBase,
    commissionAmountToman: 0,
  });

  if (!promo.isActive) {
    return zeroResult('این کد تخفیف غیرفعال شده است.');
  }
  if (isAdminPromoCodeExpired(promo.expiresAtJalali, params.nowMs)) {
    return zeroResult('مهلت استفاده از این کد تخفیف به پایان رسیده است.');
  }

  const allowed = Array.isArray(promo.allowedPlanIds)
    ? promo.allowedPlanIds.map((p) => normalizePlanShortId(p) || p.toLowerCase()).filter(Boolean)
    : [];
  if (allowed.length > 0 && params.planId) {
    const targetShort = normalizePlanShortId(params.planId) || params.planId.toLowerCase();
    if (!allowed.includes(targetShort)) {
      return zeroResult('این کد تخفیف برای پلن انتخاب‌شده مجاز نیست.');
    }
  }

  const currentUses = resolvePromoCodeUsageCount(promo, params.redemptions);
  if (
    typeof promo.maxTotalUses === 'number' &&
    promo.maxTotalUses > 0 &&
    currentUses >= promo.maxTotalUses
  ) {
    return zeroResult('ظرفیت استفاده از این کد تخفیف تکمیل شده است.');
  }

  if (promo.oncePerBusiness && params.businessId && Array.isArray(params.redemptions)) {
    const normCode = normalizeReferralCodeInput(promo.code);
    const usedByThisBiz = params.redemptions.some(
      (r) =>
        r.referredBusinessId === params.businessId &&
        (r.promoCodeId === promo.id ||
          normalizeReferralCodeInput(r.referralCode) === normCode)
    );
    if (usedByThisBiz) {
      return zeroResult('شما قبلاً از این کد تخفیف برای این کسب‌وکار استفاده کرده‌اید.');
    }
  }

  let discountAmountToman = 0;
  let discountPercent = 0;
  if (promo.discountType === 'PERCENT') {
    const pct = Math.max(0, Math.min(95, Number(promo.discountValue) || 0));
    discountPercent = Math.round(pct);
    discountAmountToman = Math.round((safeBase * pct) / 100);
    if (
      typeof promo.maxDiscountToman === 'number' &&
      promo.maxDiscountToman > 0
    ) {
      discountAmountToman = Math.min(
        discountAmountToman,
        Math.round(promo.maxDiscountToman)
      );
    }
  } else {
    discountAmountToman = Math.min(
      safeBase,
      Math.max(0, Math.round(Number(promo.discountValue) || 0))
    );
    discountPercent =
      safeBase > 0 ? Math.round((discountAmountToman / safeBase) * 100) : 0;
  }

  discountAmountToman = Math.min(safeBase, Math.max(0, discountAmountToman));
  const finalPayableToman = Math.max(
    safeBase > 0 ? 1000 : 0,
    safeBase - discountAmountToman
  );
  const effectiveDiscount = Math.max(0, safeBase - finalPayableToman);
  const commissionAmountToman = computeCommissionAmountToman(
    promo.commissionType,
    promo.commissionValue,
    finalPayableToman
  );

  return {
    eligible: true,
    discountPercent,
    discountAmountToman: effectiveDiscount,
    finalPayableToman,
    commissionAmountToman,
  };
}

export function resolvePromoCodeToOwner(
  promo: AdminPromoCodeItem
): ResolvedReferralOwner {
  return {
    code: normalizeReferralCodeInput(promo.code),
    referrerType: promo.assignedEntityType || 'MARKETER',
    referrerEntityId: promo.assignedEntityId || `promo-${promo.id}`,
    referrerName:
      promo.assignedOwnerName?.trim() || promo.title || 'کد تخفیف اختصاصی',
    referrerPhone: promo.assignedOwnerPhone?.trim() || undefined,
    sourceType: 'ADMIN_PROMO',
    promoCodeId: promo.id,
    promoTitle: promo.title,
    discountType: promo.discountType,
    discountValue: promo.discountValue,
    maxDiscountToman: promo.maxDiscountToman ?? null,
    allowedPlanIds: Array.isArray(promo.allowedPlanIds)
      ? promo.allowedPlanIds
      : [],
    oncePerBusiness: Boolean(promo.oncePerBusiness),
    maxTotalUses: promo.maxTotalUses ?? null,
    expiresAtJalali: promo.expiresAtJalali ?? null,
    commissionType: promo.commissionType,
    commissionValue: promo.commissionValue,
  };
}

export function normalizeReferralCodeInput(raw?: string | null): string {
  return toEnglishDigitsClient(String(raw || ''))
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

/**
 * تولید کد معرف یکتا و ثابت برای هر کسب‌وکار بر اساس شماره موبایل مالک یا شناسه کسب‌وکار
 */
export function generateBusinessReferralCode(seed?: string | null): string {
  const cleanSeed = toEnglishDigitsClient(String(seed || '')).trim();
  if (!cleanSeed) return 'TM-742910';

  const normalizedPhone = normalizeIranianCustomerPhone(cleanSeed).replace(/\D/g, '');
  const source = normalizedPhone.length >= 6 ? normalizedPhone : cleanSeed;

  let hash = 2166136261;
  for (let i = 0; i < source.length; i += 1) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const sixDigits = String((Math.abs(hash) % 900000) + 100000);
  return `TM-${sixDigits}`;
}

export function savePendingReferralCodeToStorage(code?: string | null): void {
  if (typeof window === 'undefined') return;
  const normalized = normalizeReferralCodeInput(code);
  try {
    if (!normalized) {
      window.localStorage.removeItem(PENDING_REFERRAL_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PENDING_REFERRAL_STORAGE_KEY, normalized);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getPendingReferralCodeFromStorage(): string {
  if (typeof window === 'undefined') return '';
  try {
    return normalizeReferralCodeInput(
      window.localStorage.getItem(PENDING_REFERRAL_STORAGE_KEY) || ''
    );
  } catch {
    return '';
  }
}

export function clearPendingReferralCodeFromStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PENDING_REFERRAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function cleanPhoneForMatch(raw?: string | null): string {
  const digits = toEnglishDigitsClient(String(raw || '')).replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('9')) return `0${digits}`;
  if (digits.length === 12 && digits.startsWith('989')) return `0${digits.slice(2)}`;
  return digits;
}

/**
 * جست‌وجو و اعتبارسنجی یکپارچه کد معرف بین مشتریان تایم‌تو و کسب‌وکارهای ثبت‌شده
 * همراه با جلوگیری از خودمعرفی (Self-Referral) و نمایش دقیق نام معرف
 */
export function resolveReferralCodeOwner(params: {
  code?: string | null;
  businesses?: Array<
    Pick<
      BusinessItem,
      | 'id'
      | 'name'
      | 'ownerName'
      | 'ownerPhone'
      | 'phoneDisplay'
      | 'businessReferralCode'
      | 'isSampleShowcase'
    >
  >;
  customers?: Array<
    Pick<CustomerRecord, 'id' | 'fullName' | 'phone' | 'phoneMasked'>
  >;
  adminUsers?: Array<Pick<AdminUserRecord, 'id' | 'fullName' | 'phone' | 'roleLabel'>>;
  promoCodes?: AdminPromoCodeItem[];
  referralSettings?: Partial<ReferralSettingsConfig> | null;
  redemptions?: Array<
    Pick<
      ReferralRedemptionItem,
      'promoCodeId' | 'referralCode' | 'referredBusinessId'
    >
  >;
  planId?: string;
  currentBusiness?: Pick<
    BusinessItem,
    'id' | 'ownerPhone' | 'phoneDisplay' | 'businessReferralCode'
  > | null;
  currentUserPhone?: string | null;
  currentUserName?: string | null;
}): ReferralResolutionResult {
  const normalizedCode = normalizeReferralCodeInput(params.code);
  if (!normalizedCode) {
    return {
      valid: false,
      normalizedCode: '',
      error: 'لطفاً کد معرف یا تخفیف را وارد کنید.',
    };
  }

  // ۰. اولویت اول: بررسی کدهای تخفیف اختصاصی تعریف‌شده توسط مدیر سامانه
  if (Array.isArray(params.promoCodes) && params.promoCodes.length > 0) {
    const matchedPromo = params.promoCodes.find(
      (p) => normalizeReferralCodeInput(p.code) === normalizedCode
    );
    if (matchedPromo) {
      const check = evaluateAdminPromoCode({
        promo: matchedPromo,
        planId: params.planId,
        planPriceToman: 1_000_000,
        businessId: params.currentBusiness?.id,
        redemptions: params.redemptions,
      });
      if (!check.eligible) {
        return {
          valid: false,
          normalizedCode,
          error: check.error || 'این کد تخفیف قابل استفاده نیست.',
          promoCode: matchedPromo,
        };
      }
      return {
        valid: true,
        normalizedCode,
        owner: resolvePromoCodeToOwner(matchedPromo),
        promoCode: matchedPromo,
      };
    }
  }

  const effectiveSettings = sanitizeReferralSettings(params.referralSettings);
  if (!effectiveSettings.enabled) {
    return {
      valid: false,
      normalizedCode,
      error: 'در حال حاضر برنامه معرفی سراسری غیرفعال است.',
    };
  }

  const currentBizOwnerPhone = cleanPhoneForMatch(
    params.currentBusiness?.ownerPhone ||
      params.currentBusiness?.phoneDisplay ||
      params.currentUserPhone
  );
  const currentBizId = params.currentBusiness?.id || '';
  const currentUserCustomerCode = currentBizOwnerPhone
    ? generateCustomerReferralCode(currentBizOwnerPhone)
    : '';
  const currentBizSelfCode = params.currentBusiness
    ? normalizeReferralCodeInput(
        params.currentBusiness.businessReferralCode ||
          generateBusinessReferralCode(
            params.currentBusiness.ownerPhone ||
              params.currentBusiness.phoneDisplay ||
              params.currentBusiness.id
          )
      )
    : '';

  if (
    (currentUserCustomerCode && normalizedCode === currentUserCustomerCode) ||
    (currentBizSelfCode && normalizedCode === currentBizSelfCode)
  ) {
    return {
      valid: false,
      normalizedCode,
      error: 'امکان استفاده از کد معرف خودتان برای تخفیف اولین پلن وجود ندارد.',
    };
  }

  // ۱. بررسی کد معرف کسب‌وکارها (هم TM-* و هم کد مشتری مالک کسب‌وکار)
  const businesses = params.businesses || [];
  for (const biz of businesses) {
    const bizOwnPhone = cleanPhoneForMatch(biz.ownerPhone || biz.phoneDisplay);
    const bizCode = normalizeReferralCodeInput(
      biz.businessReferralCode ||
        generateBusinessReferralCode(biz.ownerPhone || biz.phoneDisplay || biz.id)
    );
    const matchesBizCode = normalizedCode === bizCode;
    const matchesOwnerCustomerCode =
      Boolean(bizOwnPhone) &&
      normalizedCode === generateCustomerReferralCode(bizOwnPhone);

    if (matchesBizCode || matchesOwnerCustomerCode) {
      if (
        (currentBizId && biz.id === currentBizId) ||
        (currentBizOwnerPhone && bizOwnPhone && currentBizOwnerPhone === bizOwnPhone)
      ) {
        return {
          valid: false,
          normalizedCode,
          error: 'کد معرف نمی‌تواند متعلق به خود مالک کسب‌وکار باشد.',
        };
      }
      const displayName = biz.name
        ? `${biz.name}${biz.ownerName ? ` (${biz.ownerName})` : ''}`
        : biz.ownerName || 'کسب‌وکار همکار تایم‌تو';
      return {
        valid: true,
        normalizedCode: matchesBizCode ? bizCode : normalizedCode,
        owner: {
          code: matchesBizCode ? bizCode : normalizedCode,
          referrerType: matchesBizCode ? 'BUSINESS' : 'CUSTOMER',
          referrerEntityId: biz.id,
          referrerName: displayName,
          referrerPhone: bizOwnPhone || undefined,
        },
      };
    }
  }

  // ۲. بررسی مشتریان ثبت‌شده در سیستم
  const customers = params.customers || [];
  for (const c of customers) {
    const cPhone = cleanPhoneForMatch(c.phone || c.phoneMasked);
    if (!cPhone || !/^09\d{9}$/.test(cPhone)) continue;
    const customerCode = generateCustomerReferralCode(cPhone);
    if (normalizedCode === customerCode) {
      if (currentBizOwnerPhone && cPhone === currentBizOwnerPhone) {
        return {
          valid: false,
          normalizedCode,
          error: 'امکان استفاده از کد معرف خودتان وجود ندارد.',
        };
      }
      return {
        valid: true,
        normalizedCode: customerCode,
        owner: {
          code: customerCode,
          referrerType: 'CUSTOMER',
          referrerEntityId: c.id || `cust-${cPhone}`,
          referrerName: c.fullName || 'مشتری تایم‌تو',
          referrerPhone: cPhone,
        },
      };
    }
  }

  // ۳. بررسی کاربران ادمین/عادی پنل (adminUsers)
  const adminUsers = params.adminUsers || [];
  for (const u of adminUsers) {
    const uPhone = cleanPhoneForMatch(u.phone);
    if (!uPhone || !/^09\d{9}$/.test(uPhone)) continue;
    const userCode = generateCustomerReferralCode(uPhone);
    if (normalizedCode === userCode) {
      if (currentBizOwnerPhone && uPhone === currentBizOwnerPhone) {
        return {
          valid: false,
          normalizedCode,
          error: 'امکان استفاده از کد معرف خودتان وجود ندارد.',
        };
      }
      return {
        valid: true,
        normalizedCode: userCode,
        owner: {
          code: userCode,
          referrerType: 'CUSTOMER',
          referrerEntityId: u.id,
          referrerName: u.fullName || 'کاربر تایم‌تو',
          referrerPhone: uPhone,
        },
      };
    }
  }

  // ۴. کد پیش‌فرض دمو مهمان مشتری (874830) وقتی مشتری واردشده نیست یا حساب مهمان کد را به اشتراک گذاشته
  if (normalizedCode === '874830') {
    return {
      valid: true,
      normalizedCode: '874830',
      owner: {
        code: '874830',
        referrerType: 'CUSTOMER',
        referrerEntityId: 'cust-guest-ref',
        referrerName: 'مشتری معرف تایم‌تو',
      },
    };
  }

  // ۵. بررسی کاربر لاگین‌شده فعلی به عنوان مشتری (در حالت تست بدون کسب‌وکار هم‌شماره)
  if (params.currentUserPhone) {
    const authPhone = cleanPhoneForMatch(params.currentUserPhone);
    if (
      authPhone &&
      normalizedCode === generateCustomerReferralCode(authPhone) &&
      !currentBizOwnerPhone
    ) {
      return {
        valid: true,
        normalizedCode,
        owner: {
          code: normalizedCode,
          referrerType: 'CUSTOMER',
          referrerEntityId: `user-${authPhone}`,
          referrerName: params.currentUserName || 'کاربر تایم‌تو',
          referrerPhone: authPhone,
        },
      };
    }
  }

  return {
    valid: false,
    normalizedCode,
    error:
      'کد معرف واردشده معتبر نیست. کد ۶ رقمی مشتری یا کد TM کسب‌وکار معرف را بررسی کنید.',
  };
}

/**
 * آیا کسب‌وکار هنوز مجاز به دریافت تخفیف ۵۰٪ اولین پلن با کد معرف است؟
 * (فقط یک‌بار و تا قبل از خرید اولین پلن ماهانه)
 */
export function isBusinessEligibleForReferralDiscount(
  business?: Pick<
    BusinessItem,
    'referralDiscountRedeemed' | 'subscriptionPlan' | 'subscriptionStatus'
  > | null
): boolean {
  if (!business) return true;
  if (business.referralDiscountRedeemed) return false;
  const planText = String(business.subscriptionPlan || '').toLowerCase().trim();
  const hasPaidPlanBefore =
    business.subscriptionStatus === SubscriptionStatus.Active &&
    (planText.includes('پایه') ||
      planText.includes('حرفه‌ای') ||
      planText.includes('حرفه ای') ||
      planText.includes('vip') ||
      planText.includes('پکیج') ||
      /\b(basic|pro|vip)\b/.test(planText)) &&
    !planText.includes('رایگان');
  return !hasPaidPlanBefore;
}

/**
 * محاسبه قیمت خرید پلن اشتراک با پشتیبانی از:
 * ۱) کدهای تخفیف اختصاصی مدیر (درصدی/ثابت، محدودیت پلن، سقف استفاده، انقضا، پورسانت فردی)
 * ۲) کدهای معرفی عادی کاربران/کسب‌وکارها بر اساس تنظیمات زنده سراسری
 */
export function computeReferralFirstPlanPricing(params: {
  planPriceToman: number;
  planId?: string;
  business?: Pick<
    BusinessItem,
    'id' | 'referralDiscountRedeemed' | 'subscriptionPlan' | 'subscriptionStatus'
  > | null;
  activeReferralOwner?: ResolvedReferralOwner | null;
  referralSettings?: Partial<ReferralSettingsConfig> | null;
  promoCodes?: AdminPromoCodeItem[];
  redemptions?: Array<
    Pick<
      ReferralRedemptionItem,
      'promoCodeId' | 'referralCode' | 'referredBusinessId'
    >
  >;
}): ReferralFirstPlanPricing {
  const safeBase = Math.max(0, Math.round(Number(params.planPriceToman) || 0));
  const isEligibleBusiness = isBusinessEligibleForReferralDiscount(
    params.business
  );
  const owner = params.activeReferralOwner || null;

  if (!owner || safeBase <= 0) {
    return {
      hasDiscount: false,
      isEligibleBusiness,
      originalPriceToman: safeBase,
      discountPercent: 0,
      discountAmountToman: 0,
      finalPayableToman: safeBase,
      owner,
    };
  }

  // اگر کد اختصاصی مدیر باشد، محدودیت پلن و قواعد اختصاصی آن اعمال می‌شود (حتی برای تمدید/ارتقا در صورت مجاز بودن)
  if (owner.sourceType === 'ADMIN_PROMO') {
    const matchedPromo =
      params.promoCodes?.find(
        (p) =>
          p.id === owner.promoCodeId ||
          normalizeReferralCodeInput(p.code) === normalizeReferralCodeInput(owner.code)
      ) || {
        id: owner.promoCodeId || owner.code,
        code: owner.code,
        title: owner.promoTitle || owner.referrerName,
        discountType: owner.discountType || 'PERCENT',
        discountValue: owner.discountValue ?? 0,
        maxDiscountToman: owner.maxDiscountToman ?? null,
        allowedPlanIds: owner.allowedPlanIds || [],
        maxTotalUses: owner.maxTotalUses ?? null,
        oncePerBusiness: Boolean(owner.oncePerBusiness),
        expiresAtJalali: owner.expiresAtJalali ?? null,
        isActive: true,
        commissionType: owner.commissionType || 'NONE',
        commissionValue: owner.commissionValue || 0,
        usedCount: 0,
      };
    const evaluated = evaluateAdminPromoCode({
      promo: matchedPromo,
      planId: params.planId,
      planPriceToman: safeBase,
      businessId: params.business?.id,
      redemptions: params.redemptions,
    });
    return {
      hasDiscount: evaluated.eligible && evaluated.discountAmountToman > 0,
      isEligibleBusiness: evaluated.eligible,
      originalPriceToman: safeBase,
      discountPercent: evaluated.discountPercent,
      discountAmountToman: evaluated.discountAmountToman,
      finalPayableToman: evaluated.finalPayableToman,
      owner,
      sourceType: 'ADMIN_PROMO',
      discountType: matchedPromo.discountType,
      promoTitle: matchedPromo.title,
      rewardAmountToman: evaluated.commissionAmountToman,
      commissionType: matchedPromo.commissionType,
      commissionValue: matchedPromo.commissionValue,
      eligibilityError: evaluated.error,
    };
  }

  // حالت پیش‌فرض: کد معرفی سراسری کاربران/کسب‌وکارها
  const effectiveSettings = sanitizeReferralSettings(params.referralSettings);
  const canApplyGlobal =
    effectiveSettings.enabled &&
    isEligibleBusiness &&
    effectiveSettings.firstPlanDiscountPercent > 0;
  let discountAmountToman = canApplyGlobal
    ? Math.round((safeBase * effectiveSettings.firstPlanDiscountPercent) / 100)
    : 0;
  if (
    canApplyGlobal &&
    effectiveSettings.maxDiscountToman &&
    effectiveSettings.maxDiscountToman > 0
  ) {
    discountAmountToman = Math.min(
      discountAmountToman,
      effectiveSettings.maxDiscountToman
    );
  }
  const finalPayableToman = Math.max(0, safeBase - discountAmountToman);
  const effectivePercent =
    safeBase > 0 && discountAmountToman > 0
      ? Math.round((discountAmountToman / safeBase) * 100)
      : 0;

  return {
    hasDiscount: canApplyGlobal && discountAmountToman > 0,
    isEligibleBusiness: isEligibleBusiness && effectiveSettings.enabled,
    originalPriceToman: safeBase,
    discountPercent: effectivePercent,
    discountAmountToman,
    finalPayableToman,
    owner,
    sourceType: 'GLOBAL_REFERRAL',
    discountType: 'PERCENT',
    rewardAmountToman: effectiveSettings.referrerRewardToman,
    commissionType: 'FIXED',
    commissionValue: effectiveSettings.referrerRewardToman,
  };
}
