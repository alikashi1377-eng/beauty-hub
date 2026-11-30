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
