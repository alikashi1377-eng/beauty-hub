/**
 * Pure business logic helpers for Timeto business panel, Zibal order fulfillment,
 * customer directory aggregation, notification read-state filtering, onboarding flash guard,
 * and cancellation deposit refund computation.
 */

export type BusinessOrderPurpose =
  | 'sms_pack'
  | 'subscription_plan'
  | 'ad_package';

export interface BusinessOrderFulfillmentInput {
  orderId: string;
  businessId: string;
  businessName: string;
  purpose: BusinessOrderPurpose;
  amountToman: number;
  refNumber?: string;
  packageTitle?: string;
  smsCount?: number;
  targetPlanId?: 'basic' | 'pro' | 'vip';
  planIncludedSms?: number;
  adPlacement?: string;
  durationDays?: number;
  createdAtJalali?: string;
}

export interface BusinessOrderFulfillmentNotice {
  id: string;
  targetBusinessId: string;
  targetBusinessName?: string;
  title: string;
  message: string;
  createdAtJalali: string;
  readByBusinessIds: string[];
}

export interface BusinessMetaOrderPatchResult {
  alreadyFulfilled: boolean;
  nextExtraJson: Record<string, unknown>;
  notice: BusinessOrderFulfillmentNotice | null;
}

export function computeNextBusinessMetaForOrder(
  currentExtra: Record<string, unknown>,
  order: BusinessOrderFulfillmentInput,
  nowIso = new Date().toISOString()
): BusinessMetaOrderPatchResult {
  const prevFulfilled = Array.isArray(currentExtra.fulfilledOrderIds)
    ? (currentExtra.fulfilledOrderIds as unknown[]).map((x) => String(x || ''))
    : [];

  const dedupeKey = String(order.orderId || order.refNumber || '').trim();
  if (dedupeKey && prevFulfilled.includes(dedupeKey)) {
    return {
      alreadyFulfilled: true,
      nextExtraJson: { ...currentExtra },
      notice: null,
    };
  }

  const nextExtra: Record<string, unknown> = { ...currentExtra };
  const currentSms = Math.max(0, Number(currentExtra.extraSmsBalance) || 0);
  const createdAtJalali = order.createdAtJalali || 'هم‌اکنون';
  let noticeTitle = 'سفارش شما با موفقیت فعال شد';
  let noticeMessage = `پرداخت شما به مبلغ ${order.amountToman.toLocaleString('fa-IR')} تومان تایید و سرویس فعال گردید.`;

  if (order.purpose === 'sms_pack') {
    const addedSms = Math.max(1, Math.round(Number(order.smsCount) || 50));
    nextExtra.extraSmsBalance = currentSms + addedSms;
    nextExtra.lastSmsPackPurchasedAt = nowIso;
    noticeTitle = `بسته ${addedSms.toLocaleString('fa-IR')} پیامکی فعال شد`;
    noticeMessage = `شارژ ${addedSms.toLocaleString('fa-IR')} عدد پیامک به پنل بازاریابی و اطلاع‌رسانی کسب‌وکار شما اضافه شد. موجودی فعلی شما ${(currentSms + addedSms).toLocaleString('fa-IR')} پیامک است.${order.refNumber ? ` (کد پیگیری: ${order.refNumber})` : ''}`;
  } else if (order.purpose === 'subscription_plan') {
    const planId: 'basic' | 'pro' | 'vip' =
      order.targetPlanId === 'vip'
        ? 'vip'
        : order.targetPlanId === 'pro'
          ? 'pro'
          : 'basic';
    const includedSms =
      typeof order.planIncludedSms === 'number' && order.planIncludedSms >= 0
        ? Math.round(order.planIncludedSms)
        : planId === 'vip'
          ? 200
          : planId === 'pro'
            ? 50
            : 0;
    nextExtra.subscriptionPlan = planId;
    nextExtra.subscriptionStatus = 'ACTIVE';
    nextExtra.subscriptionStartedAt = nowIso;
    if (includedSms > 0) {
      nextExtra.extraSmsBalance = currentSms + includedSms;
    }
    const planLabel =
      order.packageTitle ||
      (planId === 'vip'
        ? 'پلن VIP طلایی'
        : planId === 'pro'
          ? 'پلن حرفه‌ای (Pro)'
          : 'پلن پایه');
    noticeTitle = `${planLabel} با موفقیت فعال شد`;
    noticeMessage = `اشتراک ${planLabel} برای کسب‌وکار شما فعال شد و تمام امکانات آن (از جمله ${includedSms > 0 ? `${includedSms.toLocaleString('fa-IR')} پیامک هدیه و ` : ''}استوری و مدیریت پیشرفته) در دسترس شماست.${order.refNumber ? ` (کد پیگیری: ${order.refNumber})` : ''}`;
  } else if (order.purpose === 'ad_package') {
    const durationDays = Math.max(1, Math.round(Number(order.durationDays) || 7));
    nextExtra.isSponsored = true;
    nextExtra.sponsoredRank = 1;
    nextExtra.adPlacement = order.adPlacement || 'FEATURED_TOP';
    nextExtra.adDurationDays = durationDays;
    nextExtra.adActivatedAt = nowIso;
    const adLabel = order.packageTitle || 'بسته تبلیغات و جایگاه ویژه';
    noticeTitle = `${adLabel} فعال شد`;
    noticeMessage = `تبلیغات کسب‌وکار شما (${adLabel}) به مدت ${durationDays.toLocaleString('fa-IR')} روز در جایگاه ویژه تایم تو فعال شد.${order.refNumber ? ` (کد پیگیری: ${order.refNumber})` : ''}`;
  }

  if (dedupeKey) {
    nextExtra.fulfilledOrderIds = [...prevFulfilled, dedupeKey].slice(-100);
  }

  const notice: BusinessOrderFulfillmentNotice = {
    id: `ntc-ord-${dedupeKey || Date.now()}`,
    targetBusinessId: order.businessId,
    targetBusinessName: order.businessName,
    title: noticeTitle,
    message: noticeMessage,
    createdAtJalali,
    readByBusinessIds: [],
  };

  return {
    alreadyFulfilled: false,
    nextExtraJson: nextExtra,
    notice,
  };
}

export function normalizeIranPhone11(raw?: string | null): string {
  if (!raw) return '';
  const en = String(raw)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const digits = en.replace(/\D/g, '');
  if (/^09\d{9}$/.test(digits)) return digits;
  if (/^989\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  if (/^9\d{9}$/.test(digits)) return `0${digits}`;
  return digits;
}

export interface CustomerDirectoryRecord {
  id: string;
  businessId: string;
  fullName: string;
  phone: string;
  email?: string;
  birthdayJalali?: string;
  preferredSpecialist?: string;
  notes?: string;
  tags: string[];
  totalVisits: number;
  totalSpentToman: number;
  lastVisitJalali?: string;
  createdAtJalali: string;
  avatarUrl?: string;
}

export interface AppointmentLikeForCustomerMerge {
  id: string;
  businessId: string;
  customerName: string;
  customerPhone?: string;
  customerPhoneMasked?: string;
  specialistName?: string;
  dateJalali: string;
  priceToman: number;
  status: string;
}

/**
 * ادغام دقیق مشتریان ثبت‌شده دستی و مشتریان نوبت‌های آنلاین:
 * - اولویت کامل با شماره واقعی ۱۱ رقمی (customerPhone) به جای شماره ماسک‌شده (customerPhoneMasked)
 * - جلوگیری از تولید شماره‌های ناقص ۸ رقمی
 * - جمع دقیق تعداد مراجعات و مبلغ کل پرداختی برای هر مشتری در طول زمان
 */
export function mergeBusinessCustomersList(
  manualCustomers: CustomerDirectoryRecord[],
  appointments: AppointmentLikeForCustomerMerge[],
  businessId: string
): CustomerDirectoryRecord[] {
  const byKey = new Map<string, CustomerDirectoryRecord>();

  const buildCustomerKey = (phone11: string, rawMasked: string, fullName: string) => {
    if (/^09\d{9}$/.test(phone11)) return `phone:${phone11}`;
    const cleanName = fullName.trim().toLowerCase();
    const cleanMasked = rawMasked.trim();
    return `name:${cleanName}|${cleanMasked}`;
  };

  for (const c of manualCustomers) {
    if (c.businessId !== businessId) continue;
    const phone11 = normalizeIranPhone11(c.phone);
    const displayPhone = /^09\d{9}$/.test(phone11) ? phone11 : c.phone.trim();
    const key = buildCustomerKey(phone11, displayPhone, c.fullName);
    byKey.set(key, {
      ...c,
      phone: displayPhone,
      totalVisits: Math.max(0, Number(c.totalVisits) || 0),
      totalSpentToman: Math.max(0, Number(c.totalSpentToman) || 0),
    });
  }

  // Track which bookings have been counted per customer
  const manualKeys = new Set(byKey.keys());
  const bookingCountByKey = new Map<string, number>();
  const bookingSpentByKey = new Map<string, number>();

  for (const apt of appointments) {
    if (apt.businessId !== businessId) continue;
    const fullPhone11 = normalizeIranPhone11(apt.customerPhone);
    const hasFullPhone = /^09\d{9}$/.test(fullPhone11);
    const displayPhone = hasFullPhone
      ? fullPhone11
      : (apt.customerPhone && !apt.customerPhone.includes('*')
          ? apt.customerPhone.trim()
          : (apt.customerPhoneMasked || '').trim());

    const key = buildCustomerKey(
      hasFullPhone ? fullPhone11 : '',
      displayPhone,
      apt.customerName || 'مشتری'
    );

    const isActiveVisit = apt.status !== 'CANCELLED';
    const visitIncrement = isActiveVisit ? 1 : 0;
    const spentIncrement = isActiveVisit ? Math.max(0, Number(apt.priceToman) || 0) : 0;

    const prevBookingVisits = bookingCountByKey.get(key) || 0;
    const prevBookingSpent = bookingSpentByKey.get(key) || 0;
    bookingCountByKey.set(key, prevBookingVisits + visitIncrement);
    bookingSpentByKey.set(key, prevBookingSpent + spentIncrement);

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        id: `auto-cust-${apt.id}`,
        businessId,
        fullName: apt.customerName?.trim() || 'مشتری تایم تو',
        phone: displayPhone || 'ثبت نشده',
        preferredSpecialist: apt.specialistName,
        tags: ['رزرو آنلاین'],
        totalVisits: visitIncrement,
        totalSpentToman: spentIncrement,
        lastVisitJalali: apt.dateJalali,
        createdAtJalali: apt.dateJalali,
      });
    } else {
      const nextTags = existing.tags.includes('رزرو آنلاین')
        ? existing.tags
        : [...existing.tags, 'رزرو آنلاین'];
      const isManual = manualKeys.has(key);
      const nextVisits = isManual
        ? Math.max(existing.totalVisits, bookingCountByKey.get(key) || 0)
        : (bookingCountByKey.get(key) || 0);
      const nextSpent = isManual
        ? Math.max(existing.totalSpentToman, bookingSpentByKey.get(key) || 0)
        : (bookingSpentByKey.get(key) || 0);

      byKey.set(key, {
        ...existing,
        // اگر شماره کامل ۱۱ رقمی پیدا شد، جایگزین شماره ناقص یا ماسک‌شده شود
        phone:
          hasFullPhone && !/^09\d{9}$/.test(normalizeIranPhone11(existing.phone))
            ? fullPhone11
            : existing.phone,
        preferredSpecialist: existing.preferredSpecialist || apt.specialistName,
        tags: nextTags,
        totalVisits: nextVisits,
        totalSpentToman: nextSpent,
        lastVisitJalali: apt.dateJalali || existing.lastVisitJalali,
      });
    }
  }

  return Array.from(byKey.values());
}

export interface NoticeLike {
  id: string;
  targetBusinessId: 'ALL' | string;
  readByBusinessIds?: string[];
  isRead?: boolean;
}

/**
 * فیلتر قطعی اعلان‌های فعال (خوانده‌نشده):
 * اعلان‌هایی که در سرور یا کلاینت به عنوان خوانده‌شده ثبت شده‌اند، هرگز مجدداً نمایش داده نمی‌شوند.
 */
export function filterActiveBusinessNotices<T extends NoticeLike>(
  notices: T[],
  businessId: string,
  locallyReadIds: ReadonlySet<string>
): T[] {
  return notices.filter((n) => {
    const matchesTarget =
      n.targetBusinessId === 'ALL' || n.targetBusinessId === businessId;
    if (!matchesTarget) return false;
    if (n.isRead) return false;
    if (Array.isArray(n.readByBusinessIds) && n.readByBusinessIds.includes(businessId)) {
      return false;
    }
    if (locallyReadIds.has(n.id)) return false;
    return true;
  });
}

/**
 * گارد جلوگیری از پرش ۱ تا ۲ ثانیه‌ای به صفحه Onboarding هنگام رفرش صفحه
 */
export function resolveOnboardingGateState(params: {
  isLoadingInitialData: boolean;
  isReadyForPublicShowcase: boolean;
  wasCachedReady: boolean;
  hasServicesLoaded: boolean;
}): 'loading' | 'dashboard' | 'onboarding' {
  if (params.isReadyForPublicShowcase) return 'dashboard';
  if (params.isLoadingInitialData) {
    return params.wasCachedReady ? 'dashboard' : 'loading';
  }
  if (params.wasCachedReady && !params.hasServicesLoaded) {
    return 'loading';
  }
  return 'onboarding';
}

export interface CancellationRefundCalcInput {
  depositPaidToman: number;
  cancelledByRole: 'CUSTOMER' | 'BUSINESS_OWNER';
  customRefundAmountToman?: number;
  isLateCustomerCancel?: boolean;
  lateCancellationPenaltyPercent?: number;
}

export interface CancellationRefundCalcResult {
  refundToCustomerWalletToman: number;
  salonPenaltyCreditToman: number;
}

/**
 * محاسبه دقیق عودت بیعانه به کیف پول مشتری در لغو نوبت (توسط مشتری یا صاحب سالن)
 */
export function calculateCancellationRefundForAppointment(
  input: CancellationRefundCalcInput
): CancellationRefundCalcResult {
  const deposit = Math.max(0, Math.round(Number(input.depositPaidToman) || 0));
  if (deposit <= 0) {
    return {
      refundToCustomerWalletToman: 0,
      salonPenaltyCreditToman: 0,
    };
  }

  if (typeof input.customRefundAmountToman === 'number' && Number.isFinite(input.customRefundAmountToman)) {
    const refund = Math.min(deposit, Math.max(0, Math.round(input.customRefundAmountToman)));
    return {
      refundToCustomerWalletToman: refund,
      salonPenaltyCreditToman: Math.max(0, deposit - refund),
    };
  }

  // لغو توسط صاحب سالن: همیشه ۱۰۰٪ بیعانه به کیف پول مشتری برمی‌گردد
  if (input.cancelledByRole === 'BUSINESS_OWNER') {
    return {
      refundToCustomerWalletToman: deposit,
      salonPenaltyCreditToman: 0,
    };
  }

  // لغو توسط مشتری پس از مهلت مجاز: کسر درصد جریمه تعیین‌شده سالن و بازگشت مابقی به کیف پول مشتری
  if (input.isLateCustomerCancel) {
    const penaltyPct = Math.min(
      100,
      Math.max(0, Number(input.lateCancellationPenaltyPercent ?? 50))
    );
    const penalty = Math.round((deposit * penaltyPct) / 100);
    return {
      refundToCustomerWalletToman: Math.max(0, deposit - penalty),
      salonPenaltyCreditToman: penalty,
    };
  }

  // لغو توسط مشتری در مهلت مجاز: ۱۰۰٪ بیعانه به کیف پول مشتری برمی‌گردد
  return {
    refundToCustomerWalletToman: deposit,
    salonPenaltyCreditToman: 0,
  };
}

export interface AppointmentCancellationPolicySummary {
  deadlineHours: number;
  latePenaltyPercent: number;
  refundPercentOnLateCancel: number;
  summaryText: string;
  lateCancelShortLabel: string;
}

function toFaNum(val: number): string {
  return String(val).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)] || d);
}

/**
 * قالب‌بندی دقیق و هم‌راستا با تنظیمات واقعی هر سالن برای کارت خلاصه نوبت و مودال لغو
 */
export function formatAppointmentCancellationPolicySummary(
  deadlineHoursRaw?: number | null,
  latePenaltyPercentRaw?: number | null
): AppointmentCancellationPolicySummary {
  const deadlineHours =
    typeof deadlineHoursRaw === 'number' &&
    Number.isFinite(deadlineHoursRaw) &&
    deadlineHoursRaw >= 1
      ? Math.min(168, Math.round(deadlineHoursRaw))
      : 24;

  const latePenaltyPercent =
    typeof latePenaltyPercentRaw === 'number' &&
    Number.isFinite(latePenaltyPercentRaw)
      ? Math.min(100, Math.max(0, Math.round(latePenaltyPercentRaw)))
      : 30;

  const refundPercentOnLateCancel = Math.max(0, 100 - latePenaltyPercent);
  const faHours = toFaNum(deadlineHours);
  const faPenalty = toFaNum(latePenaltyPercent);
  const faRefund = toFaNum(refundPercentOnLateCancel);

  let summaryText: string;
  let lateCancelShortLabel: string;

  if (latePenaltyPercent >= 100) {
    summaryText = `لغو رایگان تا ${faHours} ساعت قبل از نوبت با بازگشت کامل بیعانه به کیف پول؛ در صورت لغو دیرتر از این زمان، کل بیعانه (۱۰۰٪) به سالن تعلق می‌گیرد و بازگشت داده نمی‌شود.`;
    lateCancelShortLabel = `کمتر از ${faHours} ساعت · کل بیعانه (۱۰۰٪) برای سالن`;
  } else if (latePenaltyPercent <= 0) {
    summaryText = `لغو رایگان تا ${faHours} ساعت قبل از نوبت (و بدون جریمه دیرکرد) با بازگشت کامل ۱۰۰٪ بیعانه به کیف پول.`;
    lateCancelShortLabel = `کمتر از ${faHours} ساعت · بدون جریمه (بازگشت ۱۰۰٪)`;
  } else {
    summaryText = `لغو رایگان تا ${faHours} ساعت قبل از نوبت با بازگشت کامل بیعانه به کیف پول؛ کمتر از آن: کسر ${faPenalty}٪ خسارت برای سالن و بازگشت ${faRefund}٪ به کیف پول.`;
    lateCancelShortLabel = `کمتر از ${faHours} ساعت · کسر ${faPenalty}٪ برای سالن`;
  }

  return {
    deadlineHours,
    latePenaltyPercent,
    refundPercentOnLateCancel,
    summaryText,
    lateCancelShortLabel,
  };
}

/**
 * تشخیص اینکه آیا کاربر لاگین‌شده یک مشتری عادی (بدون سالن یا پروفایل متخصص فعال) است
 * و می‌تواند از داخل پروفایل خود اقدام به ثبت سالن یا فعالیت به عنوان متخصص مستقل کند.
 */
export function canCustomerUpgradeToBusiness(params: {
  authUser:
    | {
        phone?: string | null;
        roles?: string[];
        isPlatformAdmin?: boolean;
        businessMemberships?: Array<{ businessId?: string }>;
      }
    | null
    | undefined;
  ownedBusinessId?: string | null;
  businesses?: Array<{
    id: string;
    isSampleShowcase?: boolean;
    ownerPhone?: string | null;
    phoneDisplay?: string | null;
  }>;
}): boolean {
  const { authUser, ownedBusinessId, businesses = [] } = params;
  if (!authUser) return false;

  const isPlatformAdmin =
    Boolean(authUser.isPlatformAdmin) &&
    Boolean(authUser.roles?.includes('PLATFORM_ADMIN'));
  if (isPlatformAdmin) return false;

  if (
    Boolean(ownedBusinessId) ||
    Boolean(authUser.roles?.includes('BUSINESS_OWNER')) ||
    Boolean(authUser.businessMemberships?.length)
  ) {
    return false;
  }

  const normalizeDigits = (val?: string | null) =>
    String(val || '')
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/\D/g, '');

  const userPhone = normalizeDigits(authUser.phone);
  if (userPhone) {
    const ownsRealBusiness = businesses.some((b) => {
      if (b.isSampleShowcase || /^biz-[1-8]$/.test(b.id)) return false;
      const bPhone = normalizeDigits(b.ownerPhone || b.phoneDisplay);
      return bPhone === userPhone;
    });
    if (ownsRealBusiness) return false;
  }

  return true;
}

/**
 * گارد جلوگیری از باز شدن مجدد پاپ‌آپ ورود/ثبت‌نام برای کاربرانی که قبلاً وارد شده‌اند
 */
export function shouldAllowAuthModalOpen(params: {
  authUser: { roles?: string[] } | null | undefined;
  currentBusiness?: { isSampleShowcase?: boolean } | null | undefined;
  initialScreen?: string;
  isActiveSessionInProgress?: boolean;
}): boolean {
  const {
    authUser,
    currentBusiness,
    initialScreen,
    isActiveSessionInProgress = false,
  } = params;
  if (isActiveSessionInProgress) return true;
  if (!authUser) return true;

  // تنها حالت مجاز برای کاربر لاگین‌شده: مشتری عادی که هنوز سالن ندارد و روی ارتقا به ثبت سالن کلیک کرده است
  const isAlreadyBusinessOwner =
    Boolean(authUser.roles?.includes('BUSINESS_OWNER')) ||
    Boolean(currentBusiness && !currentBusiness.isSampleShowcase);

  if (initialScreen === 'REGISTER_STEP_4_SALON' && !isAlreadyBusinessOwner) {
    return true;
  }

  return false;
}

/**
 * ساخت لینک هوشمند ورود به فرآیند رزرو از پروفایل سالن:
 * اگر کاربر از قبل یک یا چند خدمت انتخاب کرده باشد، مستقیماً تب «انتخاب خدمت» را رد کرده
 * و بسته به تعداد متخصصان سالن به مرحله متخصص (۲) یا زمان (۳) هدایت می‌شود.
 */
export function buildSalonBookingTargetUrl(params: {
  businessSlug: string;
  selectedServiceIds: string[];
  selectedAddonKeys?: string[];
  specialistsCount: number;
}): string {
  const { businessSlug, selectedAddonKeys = [], specialistsCount } = params;
  const uniqueServiceIds = Array.from(
    new Set(
      (params.selectedServiceIds || [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );

  if (uniqueServiceIds.length === 0) {
    return `/booking/${businessSlug}`;
  }

  const query = new URLSearchParams();
  query.set('service', uniqueServiceIds[0]);
  query.set('services', uniqueServiceIds.join(','));

  const uniqueAddons = Array.from(
    new Set(
      selectedAddonKeys.map((k) => String(k || '').trim()).filter(Boolean)
    )
  );
  if (uniqueAddons.length > 0) {
    query.set('addons', uniqueAddons.join(','));
  }

  const targetStep = specialistsCount <= 1 ? '3' : '2';
  query.set('step', targetStep);

  return `/booking/${businessSlug}?${query.toString()}`;
}

/**
 * تعیین گام اولیه هوشمند در صفحه رزرو (/booking/:slug):
 * - اگر step=1 صراحتاً درخواست شده باشد (مثلاً ویرایش خدمات از صفحه تایید)، گام ۱ نمایش داده می‌شود.
 * - اگر کاربر با خدمات از پیش انتخاب‌شده وارد شده باشد، گام ۱ رد شده و به گام متخصص (۲) یا زمان (۳) می‌رود.
 * - اگر سالن ۰ یا ۱ متخصص داشته باشد، گام متخصص (۲) نیز خودکار رد شده و مستقیماً گام زمان (۳) باز می‌شود.
 */
export function resolveInitialBookingStep(params: {
  stepParam?: string | null;
  hasPreselectedServices: boolean;
  specialistsCount: number;
}): 1 | 2 | 3 {
  const { stepParam, hasPreselectedServices, specialistsCount } = params;

  if (stepParam === '1') return 1;
  if (stepParam === '3') return 3;
  if (stepParam === '2') {
    return specialistsCount <= 1 ? 3 : 2;
  }

  if (hasPreselectedServices) {
    return specialistsCount <= 1 ? 3 : 2;
  }

  return 1;
}

export interface DashboardBusinessRef {
  id: string;
  slug?: string;
  name?: string;
}

export interface DashboardAppointmentLike {
  id: string;
  businessId: string;
  businessSlug?: string;
  businessName?: string;
  customerName: string;
  customerPhone?: string;
  customerPhoneMasked?: string;
  serviceId?: string;
  serviceTitle: string;
  specialistId?: string;
  specialistName?: string;
  dateJalali: string;
  timeSlot: string;
  durationMinutes?: number;
  priceToman: number;
  depositPaidToman?: number;
  createdAtMs?: number;
  status: string;
  inPersonSettled?: boolean;
  inPersonSettledAmountToman?: number;
}

export interface DashboardCustomerLike {
  id: string;
  businessId?: string;
  fullName: string;
  phone?: string;
  phoneMasked?: string;
  totalVisits?: number;
  totalSpentToman?: number;
}

export interface DashboardIncomeLogLike {
  id: string;
  businessId: string;
  dateJalali: string;
  amountToman: number;
  appointmentId?: string;
}

function normalizeDashboardDigitsToEn(raw?: string | null): string {
  return String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function normalizeDashboardJalaliDate(raw?: string | null): string {
  const en = normalizeDashboardDigitsToEn(raw).trim().replace(/-/g, '/');
  const match = en.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return en;
  return `${match[1]}/${match[2].padStart(2, '0')}/${match[3].padStart(2, '0')}`;
}

export function parseDashboardTimeSlotMinutes(raw?: string | null): number {
  const en = normalizeDashboardDigitsToEn(raw).trim();
  const match = en.match(/(\d{1,2}):(\d{2})/);
  if (!match) return 24 * 60;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 24 * 60;
  return h * 60 + m;
}

export interface BusinessDashboardOverviewResult<
  TApt extends DashboardAppointmentLike = DashboardAppointmentLike,
> {
  todayDateKey: string;
  pendingAppointments: TApt[];
  pendingCount: number;
  overduePendingCount: number;
  todayAppointments: TApt[];
  todayTotalCount: number;
  todayPendingCount: number;
  todayConfirmedCount: number;
  todayCompletedCount: number;
  todayCancelledCount: number;
  upcomingFutureDaysCount: number;
  customersCount: number;
  loyaltyCounts: {
    bronze: number;
    silver: number;
    gold: number;
  };
  todayRevenueToman: number;
  totalRevenueToman: number;
}

/**
 * محاسبه دقیق و یکپارچه تمامی شاخص‌ها و صف‌های پیشخوان کسب‌وکار:
 * - تفکیک دقیق نوبت‌های «امروز» بر اساس تاریخ شمسی نرمال‌شده (به ترتیب ساعت حضور)
 * - مرتب‌سازی نوبت‌های در انتظار تایید بر اساس فوریت SLA (بیش از ۳۰ دقیقه اول) و نزدیک‌ترین زمان
 * - شمارش دقیق مشتریان سالن با ادغام دستی + رزرو آنلاین (هم‌تراز با صفحه باشگاه مشتریان)
 * - محاسبه دقیق درآمد امروز و کل بدون شمارش مضاعف
 */
export function computeBusinessDashboardOverview<
  TApt extends DashboardAppointmentLike,
>(params: {
  business: DashboardBusinessRef | null | undefined;
  appointments: TApt[];
  customers: DashboardCustomerLike[];
  dailyIncomeLogs: DashboardIncomeLogLike[];
  todayJalali: string;
  nowMs?: number;
}): BusinessDashboardOverviewResult<TApt> {
  const { business, appointments, customers, dailyIncomeLogs, todayJalali } =
    params;
  const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  const todayDateKey = normalizeDashboardJalaliDate(todayJalali);

  if (!business) {
    return {
      todayDateKey,
      pendingAppointments: [],
      pendingCount: 0,
      overduePendingCount: 0,
      todayAppointments: [],
      todayTotalCount: 0,
      todayPendingCount: 0,
      todayConfirmedCount: 0,
      todayCompletedCount: 0,
      todayCancelledCount: 0,
      upcomingFutureDaysCount: 0,
      customersCount: 0,
      loyaltyCounts: { bronze: 0, silver: 0, gold: 0 },
      todayRevenueToman: 0,
      totalRevenueToman: 0,
    };
  }

  const bizAppointments = appointments.filter(
    (a) =>
      a.businessId === business.id ||
      (business.slug && a.businessSlug === business.slug) ||
      (business.name && a.businessName === business.name)
  );

  // ۱. نوبت‌های در انتظار تایید (مرتب‌شده بر اساس فوریت SLA و نزدیک‌ترین تاریخ/ساعت)
  const SLA_OVERDUE_MS = 30 * 60 * 1000;
  const pendingAppointments = bizAppointments
    .filter((a) => a.status === 'PENDING')
    .sort((a, b) => {
      const aElapsed =
        a.createdAtMs && a.createdAtMs > 0 ? nowMs - a.createdAtMs : 15 * 60 * 1000;
      const bElapsed =
        b.createdAtMs && b.createdAtMs > 0 ? nowMs - b.createdAtMs : 15 * 60 * 1000;
      const aOverdue = aElapsed >= SLA_OVERDUE_MS ? 1 : 0;
      const bOverdue = bElapsed >= SLA_OVERDUE_MS ? 1 : 0;
      if (aOverdue !== bOverdue) return bOverdue - aOverdue;

      const dateCmp = normalizeDashboardJalaliDate(a.dateJalali).localeCompare(
        normalizeDashboardJalaliDate(b.dateJalali)
      );
      if (dateCmp !== 0) return dateCmp;

      const timeCmp =
        parseDashboardTimeSlotMinutes(a.timeSlot) -
        parseDashboardTimeSlotMinutes(b.timeSlot);
      if (timeCmp !== 0) return timeCmp;

      return bElapsed - aElapsed;
    });

  const overduePendingCount = pendingAppointments.filter((a) => {
    const elapsed =
      a.createdAtMs && a.createdAtMs > 0 ? nowMs - a.createdAtMs : 15 * 60 * 1000;
    return elapsed >= SLA_OVERDUE_MS;
  }).length;

  // ۲. نوبت‌های دقیقاً امروز (حذف لغوشده‌ها و مرتب‌سازی صعودی بر اساس ساعت)
  let todayCancelledCount = 0;
  let upcomingFutureDaysCount = 0;
  const todayAppointmentsRaw: TApt[] = [];

  for (const apt of bizAppointments) {
    const aptDateKey = normalizeDashboardJalaliDate(apt.dateJalali);
    if (aptDateKey === todayDateKey) {
      if (apt.status === 'CANCELLED') {
        todayCancelledCount += 1;
      } else {
        todayAppointmentsRaw.push(apt);
      }
    } else if (
      aptDateKey > todayDateKey &&
      apt.status !== 'CANCELLED' &&
      apt.status !== 'COMPLETED'
    ) {
      upcomingFutureDaysCount += 1;
    }
  }

  const todayAppointments = todayAppointmentsRaw.sort((a, b) => {
    const timeDiff =
      parseDashboardTimeSlotMinutes(a.timeSlot) -
      parseDashboardTimeSlotMinutes(b.timeSlot);
    if (timeDiff !== 0) return timeDiff;
    return String(a.id).localeCompare(String(b.id));
  });

  const todayPendingCount = todayAppointments.filter(
    (a) => a.status === 'PENDING'
  ).length;
  const todayCompletedCount = todayAppointments.filter(
    (a) => a.status === 'COMPLETED' || Boolean(a.inPersonSettled)
  ).length;
  const todayConfirmedCount = todayAppointments.filter(
    (a) => a.status === 'CONFIRMED' && !a.inPersonSettled
  ).length;

  // ۳. شمارش دقیق و یکپارچه مشتریان سالن (هم‌تراز با صفحه مشتریان)
  const isJaziniBiz =
    business.id === 'biz-real-jazini' ||
    business.slug === 'amirhossein-jazini-barber' ||
    (business.name || '').includes('جزینی');

  const ownManualCustomers = customers.filter((c) => {
    if (
      !isJaziniBiz &&
      ((c.fullName || '').includes('معید پناهی') ||
        c.businessId === 'biz-real-jazini')
    ) {
      return false;
    }
    if (!c.businessId) return false;
    return c.businessId === business.id || c.businessId === business.slug;
  });

  const visitsByKey = new Map<string, number>();
  const manualKeys = new Set<string>();
  const bookingVisitsByKey = new Map<string, number>();

  for (const c of ownManualCustomers) {
    const full11 = normalizeIranPhone11(c.phone || '');
    const hasFull11 = /^09\d{9}$/.test(full11);
    const key = hasFull11
      ? `phone:${full11}`
      : `manual:${(c.fullName || '').trim().toLowerCase()}|${c.id}`;
    manualKeys.add(key);
    visitsByKey.set(key, Math.max(0, Number(c.totalVisits) || 0));
  }

  for (const apt of bizAppointments) {
    const full11 = normalizeIranPhone11(apt.customerPhone || '');
    const hasFull11 = /^09\d{9}$/.test(full11);
    const fallbackDisplay =
      apt.customerPhone && !apt.customerPhone.includes('*')
        ? apt.customerPhone.trim()
        : (apt.customerPhoneMasked || '').trim();
    const key = hasFull11
      ? `phone:${full11}`
      : `name:${(apt.customerName || 'مشتری').trim().toLowerCase()}|${fallbackDisplay}`;

    const isActiveBooking = apt.status !== 'CANCELLED';
    const nextBookingVisits =
      (bookingVisitsByKey.get(key) || 0) + (isActiveBooking ? 1 : 0);
    bookingVisitsByKey.set(key, nextBookingVisits);

    const existingVisits = visitsByKey.get(key);
    if (existingVisits === undefined) {
      visitsByKey.set(key, nextBookingVisits);
    } else if (manualKeys.has(key)) {
      visitsByKey.set(key, Math.max(existingVisits, nextBookingVisits));
    } else {
      visitsByKey.set(key, nextBookingVisits);
    }
  }

  let bronze = 0;
  let silver = 0;
  let gold = 0;
  for (const visits of visitsByKey.values()) {
    if (visits >= 5) gold += 1;
    else if (visits >= 3) silver += 1;
    else bronze += 1;
  }

  // ۴. خلاصه مالی دقیق (امروز + کل) بدون شمارش مضاعف
  const bizLogs = dailyIncomeLogs.filter((l) => l.businessId === business.id);
  const loggedAppointmentIds = new Set(
    bizLogs.map((l) => l.appointmentId).filter(Boolean)
  );

  const todayLogsTotal = bizLogs
    .filter((l) => normalizeDashboardJalaliDate(l.dateJalali) === todayDateKey)
    .reduce((sum, l) => sum + Math.max(0, Number(l.amountToman) || 0), 0);

  const todayAppointmentsRevenue = todayAppointments.reduce((sum, a) => {
    const deposit = Math.max(0, Number(a.depositPaidToman) || 0);
    const extraInPerson =
      a.inPersonSettled && !loggedAppointmentIds.has(a.id)
        ? Math.max(0, Number(a.inPersonSettledAmountToman) || 0)
        : 0;
    return sum + deposit + extraInPerson;
  }, 0);

  const totalLogsRevenue = bizLogs.reduce(
    (sum, l) => sum + Math.max(0, Number(l.amountToman) || 0),
    0
  );
  const totalOnlineDepositsAndUnlogged = bizAppointments
    .filter((a) => a.status !== 'CANCELLED')
    .reduce((sum, a) => {
      const deposit = Math.max(0, Number(a.depositPaidToman) || 0);
      const extraInPerson =
        a.inPersonSettled && !loggedAppointmentIds.has(a.id)
          ? Math.max(0, Number(a.inPersonSettledAmountToman) || 0)
          : 0;
      return sum + deposit + extraInPerson;
    }, 0);

  return {
    todayDateKey,
    pendingAppointments,
    pendingCount: pendingAppointments.length,
    overduePendingCount,
    todayAppointments,
    todayTotalCount: todayAppointments.length,
    todayPendingCount,
    todayConfirmedCount,
    todayCompletedCount,
    todayCancelledCount,
    upcomingFutureDaysCount,
    customersCount: visitsByKey.size,
    loyaltyCounts: { bronze, silver, gold },
    todayRevenueToman: todayLogsTotal + todayAppointmentsRevenue,
    totalRevenueToman: totalLogsRevenue + totalOnlineDepositsAndUnlogged,
  };
}

export type BusinessApprovalState = 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED';

export function isValidApprovalStatus(
  value: unknown
): value is BusinessApprovalState {
  return (
    value === 'APPROVED' ||
    value === 'PENDING_REVIEW' ||
    value === 'REJECTED'
  );
}

export interface MergeBusinessApprovalStatusInput {
  baseStatus?: unknown;
  overrideStatus?: unknown;
  pendingApprovalStatus?: unknown;
  authoritativeFromServer: boolean;
  isForceRejected?: boolean;
}

/**
 * تعیین قطعی وضعیت تایید/رد کسب‌وکار هنگام ادغام داده‌های سرور و کش محلی:
 * ۱. اگر کسب‌وکار در لیست رد دائمی (مثلاً رکورد آزمایشی مسدود) باشد => REJECTED
 * ۲. اگر تصمیم تازه مدیر کل هنوز در حال ثبت یا همگام‌سازی است (pendingApprovalStatus) => همان وضعیت جدید حفظ می‌شود
 * ۳. در حالت همگام‌سازی قطعی سرور (authoritativeFromServer) => وضعیت دیتابیس مرجع است (در صورت معتبر بودن)
 * ۴. در حالت محلی/دمو یا قبل از دریافت سرور => override ثبت‌شده توسط مدیر کل (تایید یا رد) بر وضعیت پایه اولویت کامل دارد
 */
export function resolveMergedBusinessApprovalStatus(
  input: MergeBusinessApprovalStatusInput
): BusinessApprovalState {
  if (input.isForceRejected) return 'REJECTED';

  if (isValidApprovalStatus(input.pendingApprovalStatus)) {
    return input.pendingApprovalStatus;
  }

  if (input.authoritativeFromServer) {
    if (isValidApprovalStatus(input.baseStatus)) {
      return input.baseStatus;
    }
    return 'PENDING_REVIEW';
  }

  if (isValidApprovalStatus(input.overrideStatus)) {
    return input.overrideStatus;
  }

  if (isValidApprovalStatus(input.baseStatus)) {
    return input.baseStatus;
  }

  return 'PENDING_REVIEW';
}

export interface BusinessPublicVisibilityInput {
  id: string;
  approvalStatus?: unknown;
  verifiedBadge?: boolean;
  isSampleShowcase?: boolean;
  contractAccepted?: boolean;
  isProfileComplete: boolean;
  activeServicesCount: number;
  hasAddress: boolean;
  isVipPartner?: boolean;
  isSponsored?: boolean;
}

/**
 * تصمیم‌گیری شفاف درباره نمایش یک کسب‌وکار در ویترین عمومی پلتفرم:
 * - کسب‌وکارهای در انتظار بررسی (PENDING_REVIEW) و رد صلاحیت‌شده (REJECTED) هرگز نمایش داده نمی‌شوند.
 * - کسب‌وکارهای نمونه نمایشی (biz-1..8) هرگز نمایش داده نمی‌شوند.
 * - کسب‌وکاری که توسط مدیر کل تایید شده (APPROVED + verifiedBadge) بلافاصله در پلتفرم قابل نمایش است.
 */
export function isBusinessPubliclyVisible(
  input: BusinessPublicVisibilityInput
): boolean {
  if (input.approvalStatus !== 'APPROVED') return false;
  if (input.isSampleShowcase || /^biz-[1-8]$/.test(String(input.id || ''))) {
    return false;
  }

  // تایید صریح مدیر کل (تیک احراز تاییدشده) موجب انتشار فوری کسب‌وکار در پلتفرم می‌شود
  if (input.verifiedBadge === true) {
    return true;
  }

  if (input.contractAccepted === false) return false;
  if (input.isProfileComplete) return true;

  if (
    input.activeServicesCount >= 1 &&
    input.hasAddress &&
    (Boolean(input.contractAccepted) ||
      Boolean(input.isVipPartner) ||
      Boolean(input.isSponsored))
  ) {
    return true;
  }

  return false;
}

export type AdminExecutiveTab =
  | 'approval'
  | 'financial'
  | 'bookings'
  | 'analytics';

export type AdminAnalyticsMetric =
  | 'bookings'
  | 'volume'
  | 'deposits'
  | 'payable';

/**
 * نرمال‌سازی متن و ارقام فارسی/عربی/انگلیسی برای جست‌وجوی دقیق در پنل مدیریت کلان
 */
export function normalizeAdminSearchText(value?: string | null): string {
  return String(value || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export interface AdminExecutiveDossierInput<TBiz = Record<string, unknown>> {
  business: TBiz & {
    id: string;
    approvalStatus?: string;
    bankShebaNumber?: string;
    bankCardNumber?: string;
    createdAtJalali?: string;
  };
  bookingsCount: number;
  cancelledBookingsCount: number;
  totalServiceToman: number;
  totalDepositCollectedToman: number;
  netPayableToman: number;
  isQuotaExhausted: boolean;
}

export interface AdminExecutiveMetricsResult<TBiz> {
  pendingApprovalBusinesses: Array<
    TBiz & {
      id: string;
      approvalStatus?: string;
      bankShebaNumber?: string;
      bankCardNumber?: string;
      createdAtJalali?: string;
    }
  >;
  totalBusinessesCount: number;
  approvedBusinessesCount: number;
  pendingBusinessesCount: number;
  payableBusinessesCount: number;
  missingBankPayableCount: number;
  quotaExhaustedBusinessesCount: number;
  openSupportTicketsCount: number;
  pendingOrdersCount: number;
  unreadNotificationsCount: number;
  urgentActionCount: number;
  recommendedTab: AdminExecutiveTab;
}

/**
 * تجمیع دقیق و یکپارچه شاخص‌های مدیریتی و رادار اقدامات فوری در داشبورد مدیریت کلان:
 * - صف تایید کسب‌وکارها صرفاً شامل موارد PENDING_REVIEW است و ۱۰۰٪ با شمارنده بالای صفحه تراز می‌شود.
 * - تیکت‌های باز پشتیبانی، سفارش‌های تاییدنشده و سالن‌های دارای مانده تسویه شبا بدون دوباره‌شماری شمارش می‌شوند.
 */
export function buildAdminExecutiveMetrics<TBiz>(params: {
  dossiers: AdminExecutiveDossierInput<TBiz>[];
  supportTickets?: Array<{ id?: string; status?: string }>;
  pendingOrdersCount?: number;
  unreadNotificationsCount?: number;
}): AdminExecutiveMetricsResult<TBiz> {
  const dossiers = params.dossiers || [];
  const pendingApprovalBusinesses = dossiers
    .filter((d) => d.business.approvalStatus === 'PENDING_REVIEW')
    .map((d) => d.business);

  const approvedBusinessesCount = dossiers.filter(
    (d) => d.business.approvalStatus === 'APPROVED'
  ).length;
  const pendingBusinessesCount = pendingApprovalBusinesses.length;
  const payableBusinessesCount = dossiers.filter(
    (d) => d.netPayableToman > 0
  ).length;
  const missingBankPayableCount = dossiers.filter(
    (d) =>
      d.netPayableToman > 0 &&
      !String(d.business.bankShebaNumber || '').trim() &&
      !String(d.business.bankCardNumber || '').trim()
  ).length;
  const quotaExhaustedBusinessesCount = dossiers.filter(
    (d) => d.isQuotaExhausted
  ).length;

  const openSupportTicketsCount = (params.supportTickets || []).filter(
    (t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS'
  ).length;
  const pendingOrdersCount = Math.max(0, Number(params.pendingOrdersCount) || 0);
  const unreadNotificationsCount = Math.max(
    0,
    Number(params.unreadNotificationsCount) || 0
  );

  const urgentActionCount =
    pendingBusinessesCount +
    pendingOrdersCount +
    openSupportTicketsCount +
    payableBusinessesCount;

  const recommendedTab: AdminExecutiveTab =
    pendingBusinessesCount > 0 ? 'approval' : 'financial';

  return {
    pendingApprovalBusinesses,
    totalBusinessesCount: dossiers.length,
    approvedBusinessesCount,
    pendingBusinessesCount,
    payableBusinessesCount,
    missingBankPayableCount,
    quotaExhaustedBusinessesCount,
    openSupportTicketsCount,
    pendingOrdersCount,
    unreadNotificationsCount,
    urgentActionCount,
    recommendedTab,
  };
}

/**
 * رتبه‌بندی پویا کسب‌وکارها بر اساس شاخص انتخابی نمودار عملکرد (تعداد رزرو، حجم خدمات، بیعانه یا مانده شبا)
 */
export function rankAdminDossiersByMetric<
  TDossier extends {
    business: { id: string; name?: string };
    bookingsCount: number;
    totalServiceToman: number;
    totalDepositCollectedToman: number;
    netPayableToman: number;
  },
>(
  dossiers: TDossier[],
  metric: AdminAnalyticsMetric,
  limit = 8
): Array<{ dossier: TDossier; value: number; barPercent: number }> {
  const getValue = (d: TDossier): number => {
    if (metric === 'bookings') return Math.max(0, d.bookingsCount);
    if (metric === 'volume') return Math.max(0, d.totalServiceToman);
    if (metric === 'deposits') return Math.max(0, d.totalDepositCollectedToman);
    return Math.max(0, d.netPayableToman);
  };

  const sorted = [...(dossiers || [])].sort((a, b) => {
    const diff = getValue(b) - getValue(a);
    if (diff !== 0) return diff;
    return (
      b.bookingsCount - a.bookingsCount ||
      b.totalServiceToman - a.totalServiceToman ||
      String(a.business.name || '').localeCompare(String(b.business.name || ''), 'fa')
    );
  });

  const top = sorted.slice(0, Math.max(1, limit));
  const maxVal = Math.max(1, ...top.map(getValue));

  return top.map((dossier) => {
    const value = getValue(dossier);
    const barPercent =
      value > 0 ? Math.max(4, Math.min(100, Math.round((value / maxVal) * 100))) : 0;
    return { dossier, value, barPercent };
  });
}

export interface AdminLiveBookingRowLike {
  apt: {
    id: string;
    status: string;
    customerName?: string;
    customerPhone?: string;
    referenceCode?: string;
    serviceTitle?: string;
    specialistName?: string;
    dateJalali?: string;
    timeSlot?: string;
    createdAtMs?: number;
  };
  biz: {
    name?: string;
    city?: string;
  };
}

/**
 * فیلتر و مرتب‌سازی نزولی (جدیدترین اول) دفتر زنده نوبت‌های سامانه با پشتیبانی از ارقام فارسی و انگلیسی
 */
export function filterAndSortAdminBookings<TRow extends AdminLiveBookingRowLike>(
  rows: TRow[],
  params: { query?: string; status?: string }
): TRow[] {
  const normQuery = normalizeAdminSearchText(params.query);
  const statusFilter = params.status || 'ALL';

  const filtered = (rows || []).filter(({ apt, biz }) => {
    if (statusFilter !== 'ALL' && apt.status !== statusFilter) {
      return false;
    }
    if (!normQuery) return true;
    const haystack = normalizeAdminSearchText(
      [
        apt.customerName,
        apt.customerPhone,
        apt.referenceCode,
        biz.name,
        biz.city,
        apt.serviceTitle,
        apt.specialistName,
        apt.dateJalali,
      ].join(' ')
    );
    return haystack.includes(normQuery);
  });

  return [...filtered].sort((a, b) => {
    const timeDiff = (b.apt.createdAtMs || 0) - (a.apt.createdAtMs || 0);
    if (timeDiff !== 0) return timeDiff;
    const dateCmp = normalizeAdminSearchText(b.apt.dateJalali).localeCompare(
      normalizeAdminSearchText(a.apt.dateJalali)
    );
    if (dateCmp !== 0) return dateCmp;
    return normalizeAdminSearchText(b.apt.timeSlot).localeCompare(
      normalizeAdminSearchText(a.apt.timeSlot)
    );
  });
}




