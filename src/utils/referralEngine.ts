import {
  AdminUserRecord,
  BusinessItem,
  CustomerRecord,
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

export interface ResolvedReferralOwner {
  code: string;
  referrerType: 'CUSTOMER' | 'BUSINESS';
  referrerEntityId: string;
  referrerName: string;
  referrerPhone?: string;
}

export interface ReferralResolutionResult {
  valid: boolean;
  normalizedCode: string;
  error?: string;
  owner?: ResolvedReferralOwner;
}

export interface ReferralFirstPlanPricing {
  hasDiscount: boolean;
  isEligibleBusiness: boolean;
  originalPriceToman: number;
  discountPercent: number;
  discountAmountToman: number;
  finalPayableToman: number;
  owner: ResolvedReferralOwner | null;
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
      error: 'لطفاً کد معرف را وارد کنید.',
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
 * محاسبه قیمت نیم‌بها (۵۰٪ تخفیف) برای اولین خرید پلن اشتراک با کد معرف معتبر
 */
export function computeReferralFirstPlanPricing(params: {
  planPriceToman: number;
  business?: Pick<
    BusinessItem,
    'referralDiscountRedeemed' | 'subscriptionPlan' | 'subscriptionStatus'
  > | null;
  activeReferralOwner?: ResolvedReferralOwner | null;
}): ReferralFirstPlanPricing {
  const safeBase = Math.max(0, Math.round(Number(params.planPriceToman) || 0));
  const isEligibleBusiness = isBusinessEligibleForReferralDiscount(
    params.business
  );
  const owner = params.activeReferralOwner || null;
  const hasDiscount = Boolean(isEligibleBusiness && owner && safeBase > 0);
  const discountAmountToman = hasDiscount
    ? Math.round((safeBase * REFERRAL_FIRST_PLAN_DISCOUNT_PERCENT) / 100)
    : 0;
  const finalPayableToman = Math.max(0, safeBase - discountAmountToman);

  return {
    hasDiscount,
    isEligibleBusiness,
    originalPriceToman: safeBase,
    discountPercent: hasDiscount ? REFERRAL_FIRST_PLAN_DISCOUNT_PERCENT : 0,
    discountAmountToman,
    finalPayableToman,
    owner,
  };
}
