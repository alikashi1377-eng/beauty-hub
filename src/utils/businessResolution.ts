import {
  BusinessItem,
  BusinessType,
  SubscriptionStatus,
  WorkingHourItem,
} from '../types';
import { AuthenticatedSessionUser } from '../services/apiClient';
import { toEnglishDigitsClient } from './formatters';

import { isAutoPreviewDemoUser } from './landingRedirectLogic';

function cleanDigits(raw?: string | null): string {
  return toEnglishDigitsClient(String(raw || '')).replace(/\D/g, '');
}

export function isSampleBusiness(
  b: Pick<BusinessItem, 'id' | 'isSampleShowcase'>
): boolean {
  return Boolean(b.isSampleShowcase || /^biz-[1-8]$/.test(b.id));
}

export function isBusinessOnboardingComplete(
  business:
    | Pick<
        BusinessItem,
        | 'id'
        | 'isSampleShowcase'
        | 'name'
        | 'address'
        | 'workingHoursConfigured'
        | 'workingHours'
        | 'contractAccepted'
        | 'approvalStatus'
      >
    | null
    | undefined
): boolean {
  if (!business) return false;
  if (isSampleBusiness(business)) return false;
  if (String(business.approvalStatus || '') === 'PENDING_INCOMPLETE') {
    return false;
  }
  const hasName = Boolean(business.name && business.name.trim().length > 0);
  const hasAddress = Boolean(
    business.address && business.address.trim().length > 0
  );
  const hasSavedWorkingHours =
    Array.isArray(business.workingHours) && business.workingHours.length > 0;
  const hasHours =
    Boolean(business.workingHoursConfigured) ||
    Boolean(business.contractAccepted) ||
    (business.workingHoursConfigured !== false &&
      business.approvalStatus === 'APPROVED' &&
      hasSavedWorkingHours);
  return hasName && hasAddress && hasHours;
}

export function doesBusinessBelongToUser(
  business: BusinessItem,
  authUser: AuthenticatedSessionUser
): boolean {
  if (isSampleBusiness(business)) return false;
  const memberships = authUser.businessMemberships || [];
  if (
    memberships.some(
      (m) =>
        business.id === m.businessId ||
        business.slug === m.businessSlug ||
        business.id === m.businessUuid
    )
  ) {
    return true;
  }

  const userPhone = cleanDigits(authUser.phone);
  if (!userPhone) return false;

  const ownerPhone = cleanDigits(business.ownerPhone);
  const displayPhone = cleanDigits(business.phoneDisplay);
  if (ownerPhone === userPhone || displayPhone === userPhone) {
    return true;
  }

  if (business.id === `biz-owner-${userPhone}`) {
    return true;
  }

  return false;
}

export type CustomerProfileBusinessAction =
  | 'LOGIN_TO_UPGRADE'
  | 'UPGRADE'
  | 'RESUME_ONBOARDING'
  | 'ENTER_PANEL'
  | 'ENTER_ADMIN';

/**
 * تعیین دکمه مجاز بخش کسب‌وکار در صفحه پروفایل مشتری (/me/profile)
 * جلوگیری کامل از نمایش لینک ورود به پیشخوان کسب‌وکار دیگران برای مهمان یا مشتری عادی
 */
export function resolveCustomerProfileBusinessAction(params: {
  authUser: AuthenticatedSessionUser | null;
  ownedBusinessId?: string | null;
  businesses: BusinessItem[];
  onboardingProgress?: {
    phase?: string;
    phone?: string;
  } | null;
}): CustomerProfileBusinessAction {
  const { authUser, ownedBusinessId, businesses, onboardingProgress } = params;

  if (!authUser) {
    return 'LOGIN_TO_UPGRADE';
  }

  if (isAutoPreviewDemoUser(authUser)) {
    return 'UPGRADE';
  }

  const realBusinesses = businesses.filter((b) => !isSampleBusiness(b));
  const ownBusiness =
    realBusinesses.find((b) => doesBusinessBelongToUser(b, authUser)) ??
    (ownedBusinessId
      ? realBusinesses.find(
          (b) => b.id === ownedBusinessId && doesBusinessBelongToUser(b, authUser)
        )
      : undefined) ??
    null;

  if (ownBusiness) {
    return 'ENTER_PANEL';
  }

  if (
    authUser.isPlatformAdmin &&
    Array.isArray(authUser.roles) &&
    authUser.roles.includes('PLATFORM_ADMIN')
  ) {
    return 'ENTER_ADMIN';
  }

  const hasBusinessRole =
    Array.isArray(authUser.roles) && authUser.roles.includes('BUSINESS_OWNER');
  const hasMemberships =
    Array.isArray(authUser.businessMemberships) &&
    authUser.businessMemberships.length > 0;

  if (hasBusinessRole || hasMemberships) {
    return 'ENTER_PANEL';
  }

  return 'UPGRADE';
}

/**
 * تفکیک قطعی کسب‌وکار فعال هر کاربر (بدون نشت اطلاعات کسب‌وکار کاربر قبلی یا سایر سالن‌ها)
 */
export function resolveCurrentUserBusiness(params: {
  authUser: AuthenticatedSessionUser | null;
  ownedBusinessId: string | null;
  businesses: BusinessItem[];
  fallbackWorkingHours: WorkingHourItem[];
}): BusinessItem | null {
  const { authUser, ownedBusinessId, businesses, fallbackWorkingHours } = params;
  const realBusinesses = businesses.filter((b) => !isSampleBusiness(b));

  // اگر هیچ کاربری لاگین نیست، هرگز کسب‌وکار دیگران را به عنوان سالن فعال برنگردان
  if (!authUser) {
    return null;
  }

  const isSuperAdmin =
    Boolean(authUser.isPlatformAdmin) &&
    authUser.roles.includes('PLATFORM_ADMIN');

  // ۱. اگر مدیر کل پلتفرم به صورت عمدی یک کسب‌وکار را برای پیش‌نمایش/مدیریت انتخاب کرده باشد
  if (isSuperAdmin && ownedBusinessId) {
    const adminSelected = realBusinesses.find((b) => b.id === ownedBusinessId);
    if (adminSelected) return adminSelected;
  }

  // ۲. اگر ownedBusinessId به یک کسب‌وکار تکمیل‌شده متعلق به همین کاربر اشاره دارد، اولویت اول با آن است
  const ownedMatched = ownedBusinessId
    ? realBusinesses.find(
        (b) => b.id === ownedBusinessId && doesBusinessBelongToUser(b, authUser)
      )
    : undefined;
  if (ownedMatched && isBusinessOnboardingComplete(ownedMatched)) {
    return ownedMatched;
  }

  // ۳. تطبیق دقیق با عضویت‌های واقعی کاربر در سرور (businessMemberships) با اولویت کسب‌وکار تکمیل‌شده
  const memberships = authUser.businessMemberships || [];
  let firstIncompleteMemberBiz: BusinessItem | null = null;
  for (const membership of memberships) {
    const foundMemberBiz = realBusinesses.find(
      (b) =>
        b.id === membership.businessId ||
        b.slug === membership.businessSlug ||
        b.id === membership.businessUuid
    );
    if (foundMemberBiz) {
      if (isBusinessOnboardingComplete(foundMemberBiz)) {
        return foundMemberBiz;
      }
      if (!firstIncompleteMemberBiz) {
        firstIncompleteMemberBiz = foundMemberBiz;
      }
    }
  }

  // ۴. جستجوی دقیق بر اساس شماره موبایل صاحب کسب‌وکار (با اولویت کسب‌وکار تکمیل‌شده)
  const allMatchedByOwner = realBusinesses.filter((b) =>
    doesBusinessBelongToUser(b, authUser)
  );
  const completedOwnerBiz = allMatchedByOwner.find((b) =>
    isBusinessOnboardingComplete(b)
  );
  if (completedOwnerBiz) return completedOwnerBiz;

  if (ownedMatched) return ownedMatched;
  if (firstIncompleteMemberBiz) return firstIncompleteMemberBiz;
  if (allMatchedByOwner.length > 0) return allMatchedByOwner[0];

  // ۵. اگر کاربر نقش صاحب کسب‌وکار دارد ولی رکوردش هنوز در لیست businesses لود نشده،
  // یک فضای کاری خالیِ اختصاصی فقط با مشخصات خود همین کاربر بساز (هرگز سالن شخص دیگری برنگردان!)
  if (authUser.roles.includes('BUSINESS_OWNER')) {
    const userPhone = cleanDigits(authUser.phone);
    return {
      id: userPhone ? `biz-owner-${userPhone}` : 'biz-owner-zero',
      slug: userPhone ? `salon-${userPhone.slice(-4)}` : 'my-salon-workspace',
      name: '',
      type: BusinessType.WomenSalon,
      typeLabel: 'سالن زیبایی یا متخصص مستقل',
      categorySlug: 'hair-color',
      city: authUser.defaultCity || 'اصفهان',
      neighborhood: '',
      address: '',
      phoneDisplay: authUser.phone || '',
      ownerName: authUser.fullName || '',
      ownerPhone: authUser.phone || '',
      createdAtJalali: 'امروز',
      rating: 5.0,
      reviewCount: 0,
      startingPriceToman: 0,
      shortDescription: '',
      aboutText: '',
      verifiedBadge: false,
      approvalStatus: 'PENDING_REVIEW',
      subscriptionPlan: 'شروع رایگان (پایه)',
      subscriptionStatus: SubscriptionStatus.Trial,
      trialDaysRemaining: 7,
      freeTrialDurationDays: 7,
      extraSmsBalance: 0,
      smsSentCount: 0,
      workingHours: fallbackWorkingHours.map((h) => ({ ...h })),
      workingHoursConfigured: false,
      contractAccepted: false,
      visualTheme: 'violet',
      featured: false,
      isSampleShowcase: false,
    };
  }

  // اگر مدیر کل بدون انتخاب سالن خاص وارد پنل شود
  if (isSuperAdmin && realBusinesses.length > 0) {
    return realBusinesses[0];
  }

  return null;
}

export type BusinessOwnerRouteDecision =
  | 'LOGGING_OUT'
  | 'LOADING'
  | 'ALLOW'
  | 'REDIRECT_LOGIN'
  | 'REDIRECT_CUSTOMER'
  | 'REDIRECT_ONBOARDING';

export function evaluateBusinessOwnerRouteAccess(params: {
  authUser: AuthenticatedSessionUser | null;
  currentBusiness: BusinessItem | null;
  businesses: BusinessItem[];
  isLoadingInitialData: boolean;
  isWorkspaceSyncing?: boolean;
  isLoggingOut: boolean;
  dataMode: 'real' | 'mock';
}): BusinessOwnerRouteDecision {
  const {
    authUser,
    currentBusiness,
    businesses,
    isLoadingInitialData,
    isWorkspaceSyncing = false,
    isLoggingOut,
    dataMode,
  } = params;

  if (isLoggingOut) {
    return 'LOGGING_OUT';
  }

  const isSuperAdmin = Boolean(
    authUser &&
      authUser.isPlatformAdmin &&
      authUser.roles.includes('PLATFORM_ADMIN')
  );

  const isCompleted = Boolean(
    authUser &&
      (isBusinessOnboardingComplete(currentBusiness) ||
        businesses.some(
          (b) =>
            doesBusinessBelongToUser(b, authUser) &&
            isBusinessOnboardingComplete(b)
        ))
  );

  const isStaffMemberOnly = Boolean(
    authUser &&
      (authUser.businessMemberships || []).length > 0 &&
      !authUser.roles.includes('BUSINESS_OWNER')
  );

  const hasAuthoritativePanelContext = Boolean(
    authUser && (isSuperAdmin || isCompleted || isStaffMemberOnly)
  );

  if ((isLoadingInitialData || isWorkspaceSyncing) && !hasAuthoritativePanelContext) {
    return 'LOADING';
  }

  if (dataMode === 'mock' && isAutoPreviewDemoUser(authUser)) {
    return 'ALLOW';
  }

  if (!authUser) {
    return 'REDIRECT_LOGIN';
  }

  if (isSuperAdmin) {
    return 'ALLOW';
  }

  const ownsRealBusiness =
    Boolean(currentBusiness && doesBusinessBelongToUser(currentBusiness, authUser)) ||
    businesses.some((b) => doesBusinessBelongToUser(b, authUser));

  const hasBusinessRole =
    authUser.roles.includes('BUSINESS_OWNER') ||
    (authUser.businessMemberships || []).length > 0;

  if (!ownsRealBusiness && !hasBusinessRole) {
    return 'REDIRECT_CUSTOMER';
  }

  return 'ALLOW';
}

export const STAFF_ALLOWED_BUSINESS_PATHS = new Set<string>([
  '/app',
  '/app/calendar',
  '/app/appointments',
  '/app/time-blocker',
  '/app/customers',
]);

/**
 * تشخیص اینکه آیا کاربر جاری در کسب‌وکار فعال فقط نقش همکار/متخصص (STAFF) دارد
 * تا منوی پنل روی «میز کار من» متمرکز شود و گزینه‌های مالی/اشتراک/تبلیغات مالک پنهان بماند.
 */
export function isStaffOnlyForBusiness(
  authUser: AuthenticatedSessionUser | null | undefined,
  business?: BusinessItem | null
): boolean {
  if (!authUser) return false;
  const isSuperAdmin =
    authUser.isPlatformAdmin && authUser.roles.includes('PLATFORM_ADMIN');
  if (isSuperAdmin) return false;

  const memberships = authUser.businessMemberships || [];
  if (business) {
    const activeMemberships = memberships.filter(
      (m) => m.businessId === business.id || m.businessSlug === business.slug
    );
    if (activeMemberships.length > 0) {
      const hasOwnerOrManager = activeMemberships.some(
        (m) => m.memberRole === 'OWNER' || m.memberRole === 'MANAGER'
      );
      if (hasOwnerOrManager) return false;
      const isDirectOwner =
        Boolean(authUser.phone && business.ownerPhone) &&
        cleanDigits(authUser.phone) === cleanDigits(business.ownerPhone);
      if (isDirectOwner) return false;
      return activeMemberships.some((m) => m.memberRole === 'STAFF');
    }
  }

  return memberships.length > 0 && !authUser.roles.includes('BUSINESS_OWNER');
}
