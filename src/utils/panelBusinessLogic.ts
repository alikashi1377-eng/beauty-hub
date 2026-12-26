/**
 * Pure business logic helpers for Timeto business panel, Zibal order fulfillment,
 * customer directory aggregation, notification read-state filtering, onboarding flash guard,
 * and cancellation deposit refund computation.
 */

export type BusinessOrderPurpose =
  | 'sms_pack'
  | 'subscription_plan'
  | 'ad_package'
  | 'workshops_addon';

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
          ? 300
          : planId === 'pro'
            ? 100
            : 0;
    const parsedNowMs = Date.parse(nowIso);
    const baseNowMs = Number.isFinite(parsedNowMs) ? parsedNowMs : Date.now();
    const prevExpiryMs = Number(currentExtra.planExpiresAtMs) || 0;
    const planStartBaseMs = Math.max(baseNowMs, prevExpiryMs);
    nextExtra.subscriptionPlan = planId;
    nextExtra.subscriptionStatus = 'ACTIVE';
    nextExtra.subscriptionStartedAt = nowIso;
    nextExtra.planCycleStartedAtMs = baseNowMs;
    nextExtra.planExpiresAtMs = planStartBaseMs + 30 * 24 * 60 * 60 * 1000;
    nextExtra.trialDaysRemaining = 30;
    nextExtra.contractAccepted = true;
    if (!nextExtra.contractAcceptedAtJalali) {
      nextExtra.contractAcceptedAtJalali = createdAtJalali;
    }
    // بازنشانی سهمیه پیامک هدیه دوره جدید بدون تغییر یا سوختن اعتبار بسته‌های خریداری‌شده (extraSmsBalance)
    nextExtra.planSmsUsedInCycle = 0;
    const planLabel =
      order.packageTitle ||
      (planId === 'vip'
        ? 'پکیج سالن و کلینیک VIP'
        : planId === 'pro'
          ? 'پکیج حرفه‌ای (Pro)'
          : 'پکیج پایه (متخصص مستقل)');
    const perkSummary =
      planId === 'vip'
        ? `تا ۴۰۰ نوبت ماهانه، ۱۰ متخصص، استوری، ورکشاپ رایگان و ${includedSms.toLocaleString('fa-IR')} پیامک هدیه ماهانه`
        : planId === 'pro'
          ? `تا ۱۳۰ نوبت ماهانه، ۳ متخصص، استوری و ${includedSms.toLocaleString('fa-IR')} پیامک هدیه ماهانه`
          : 'تا ۵۰ نوبت ماهانه و ۱ متخصص فعال';
    noticeTitle = `${planLabel} با موفقیت فعال شد`;
    noticeMessage = `اشتراک ${planLabel} برای کسب‌وکار شما فعال شد (${perkSummary}).${order.refNumber ? ` (کد پیگیری: ${order.refNumber})` : ''}`;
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
  } else if (order.purpose === 'workshops_addon') {
    const durationDays = Math.max(1, Math.round(Number(order.durationDays) || 30));
    const baseMs = Math.max(
      Date.now(),
      Number(currentExtra.workshopsAddonExpiresAtMs) || 0
    );
    nextExtra.workshopsAddonUnlocked = true;
    nextExtra.workshopsAddonExpiresAtMs =
      baseMs + durationDays * 24 * 60 * 60 * 1000;
    noticeTitle = 'افزونه دوره‌ها و ورکشاپ‌های آموزشی فعال شد';
    noticeMessage = `بخش تخصصی دوره‌ها و ورکشاپ‌های آموزشی به مدت ${durationDays.toLocaleString('fa-IR')} روز روی پنل و ویترین کسب‌وکار شما باز شد.${order.refNumber ? ` (کد پیگیری: ${order.refNumber})` : ''}`;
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

export function extractCustomerMobile11(
  phone?: string | null,
  phoneMasked?: string | null
): string {
  const fromPhone = normalizeIranPhone11(phone);
  if (/^09\d{9}$/.test(fromPhone)) return fromPhone;
  const rawMasked = String(phoneMasked || '').trim();
  if (rawMasked && !rawMasked.includes('*')) {
    const fromMasked = normalizeIranPhone11(rawMasked);
    if (/^09\d{9}$/.test(fromMasked)) return fromMasked;
  }
  return '';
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

export interface ResolvedAppointmentCancellationRefund {
  actualPaidDepositToman: number;
  isLateCustomerCancel: boolean;
  refundToCustomerWalletToman: number;
  salonPenaltyCreditToman: number;
}

/**
 * محاسبه امن و واقعی استرداد بیعانه هنگام لغو نوبت:
 * - برای نوبت‌های دستی یا نوبت‌های با بیعانه ۰ هرگز مبلغ صوری از قیمت خدمت ساخته نمی‌شود.
 * - برای لغو توسط مشتری، دیرهنگام بودن بر اساس زمان واقعی نوبت و مهلت لغو سالن محاسبه شده
 *   و امکان دستکاری مبلغ بازگشتی از سمت کلاینت وجود ندارد.
 */
export function resolveAppointmentCancellationRefund(params: {
  bookingSource?: 'ONLINE' | 'MANUAL';
  depositPaidToman?: number;
  priceToman?: number;
  depositPercent?: number;
  cancelledByRole: 'CUSTOMER' | 'BUSINESS_OWNER';
  appointmentAtMs?: number | null;
  nowMs?: number;
  cancellationDeadlineHours?: number | null;
  lateCancellationPenaltyPercent?: number | null;
  customRefundAmountToman?: number;
}): ResolvedAppointmentCancellationRefund {
  const hasExplicitDeposit =
    typeof params.depositPaidToman === 'number' &&
    Number.isFinite(params.depositPaidToman);
  const actualPaidDepositToman = hasExplicitDeposit
    ? Math.max(0, Math.round(params.depositPaidToman!))
    : params.bookingSource === 'MANUAL'
      ? 0
      : Math.max(
          0,
          Math.round(
            (Number(params.priceToman) || 0) *
              (Math.max(0, Math.min(100, Number(params.depositPercent) || 0)) /
                100)
          )
        );

  if (actualPaidDepositToman <= 0) {
    return {
      actualPaidDepositToman: 0,
      isLateCustomerCancel: false,
      refundToCustomerWalletToman: 0,
      salonPenaltyCreditToman: 0,
    };
  }

  const deadlineHours =
    typeof params.cancellationDeadlineHours === 'number' &&
    Number.isFinite(params.cancellationDeadlineHours) &&
    params.cancellationDeadlineHours >= 0
      ? params.cancellationDeadlineHours
      : 24;

  const nowMs = params.nowMs ?? Date.now();
  const isLateCustomerCancel =
    params.cancelledByRole === 'CUSTOMER' &&
    typeof params.appointmentAtMs === 'number' &&
    Number.isFinite(params.appointmentAtMs) &&
    params.appointmentAtMs - nowMs < deadlineHours * 3_600_000;

  const calc = calculateCancellationRefundForAppointment({
    depositPaidToman: actualPaidDepositToman,
    cancelledByRole: params.cancelledByRole,
    isLateCustomerCancel,
    lateCancellationPenaltyPercent:
      typeof params.lateCancellationPenaltyPercent === 'number' &&
      Number.isFinite(params.lateCancellationPenaltyPercent)
        ? params.lateCancellationPenaltyPercent
        : 30,
    customRefundAmountToman:
      params.cancelledByRole === 'BUSINESS_OWNER'
        ? params.customRefundAmountToman
        : undefined,
  });

  return {
    actualPaidDepositToman,
    isLateCustomerCancel,
    refundToCustomerWalletToman: calc.refundToCustomerWalletToman,
    salonPenaltyCreditToman: calc.salonPenaltyCreditToman,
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

  const normalizeDigits = (val?: string | null) =>
    String(val || '')
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/\D/g, '');

  const userPhone = normalizeDigits(authUser.phone);

  if (
    Boolean(authUser.roles?.includes('BUSINESS_OWNER')) ||
    Boolean(authUser.businessMemberships?.length)
  ) {
    return false;
  }

  if (ownedBusinessId) {
    const matchedOwned = businesses.find((b) => b.id === ownedBusinessId);
    if (!matchedOwned) {
      if (businesses.length === 0) return false;
    } else if (!matchedOwned.isSampleShowcase && !/^biz-[1-8]$/.test(matchedOwned.id)) {
      const bPhone = normalizeDigits(
        matchedOwned.ownerPhone || matchedOwned.phoneDisplay
      );
      if (!userPhone || !bPhone || bPhone === userPhone) {
        return false;
      }
    }
  }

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
  authUser:
    | { sessionId?: string; userId?: string; roles?: string[] }
    | null
    | undefined;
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
  if (
    authUser.sessionId === 'sess-preview-admin' ||
    authUser.userId === 'usr-preview-admin'
  ) {
    return true;
  }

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
    return `/me/book/${businessSlug}`;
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

  return `/me/book/${businessSlug}?${query.toString()}`;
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
  city?: string;
  totalVisits?: number;
  lastVisitJalali?: string;
  totalSpentToman?: number;
  favoriteService?: string;
  notes?: string;
  sourceLabel?: 'MANUAL' | 'BULK_IMPORT' | 'ONLINE_BOOKING';
  isBlocked?: boolean;
  blockedReason?: string;
  blockedAtJalali?: string;
}

export interface UnifiedSalonCustomerItem {
  id: string;
  businessId?: string;
  fullName: string;
  phoneMasked: string;
  phone?: string;
  city: string;
  totalVisits: number;
  lastVisitJalali: string;
  totalSpentToman: number;
  favoriteService: string;
  notes: string;
  sourceLabel?: 'MANUAL' | 'BULK_IMPORT' | 'ONLINE_BOOKING';
  isBlocked?: boolean;
  blockedReason?: string;
  blockedAtJalali?: string;
}

function toPersianDigitsLocal(raw: string): string {
  return String(raw).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)] || d);
}

/**
 * تجمیع یکتا و بدون تکرار مشتریان سالن (پرونده‌های دستی + نوبت‌های آنلاین/دستی)
 * قاعده قطعی: ادغام فقط و فقط بر اساس شماره موبایل ۱۱ رقمی یکسان (۰۹xxxxxxxxx)
 */
export function buildUnifiedSalonCustomers<
  TCustomer extends DashboardCustomerLike,
  TApt extends DashboardAppointmentLike & {
    notes?: string;
  },
>(params: {
  business: (DashboardBusinessRef & { city?: string }) | null | undefined;
  customers: TCustomer[];
  appointments: TApt[];
  deletedCustomerKeys?: ReadonlyArray<string> | ReadonlySet<string>;
}): UnifiedSalonCustomerItem[] {
  const { business, customers, appointments, deletedCustomerKeys } = params;
  if (!business) return [];

  const deletedSet = new Set<string>(
    deletedCustomerKeys ? Array.from(deletedCustomerKeys) : []
  );
  const isDeletedCustomer = (id?: string, phone11?: string): boolean => {
    if (id && deletedSet.has(id)) return true;
    if (phone11 && /^09\d{9}$/.test(phone11)) {
      if (deletedSet.has(`phone:${phone11}`) || deletedSet.has(phone11)) {
        return true;
      }
    }
    return false;
  };

  const byKey = new Map<string, UnifiedSalonCustomerItem>();
  const manualKeys = new Set<string>();
  const bookingVisitsByKey = new Map<string, number>();
  const bookingSpentByKey = new Map<string, number>();

  const isJaziniBiz =
    business.id === 'biz-real-jazini' ||
    business.slug === 'amirhossein-jazini-barber' ||
    (business.name || '').includes('جزینی');

  const ownBusinessCustomers = customers.filter((c) => {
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

  for (const c of ownBusinessCustomers) {
    const full11 = extractCustomerMobile11(c.phone, c.phoneMasked);
    const hasFull11 = /^09\d{9}$/.test(full11);
    if (isDeletedCustomer(c.id, hasFull11 ? full11 : undefined)) {
      continue;
    }
    const key = hasFull11 ? `phone:${full11}` : `manual:${c.id}`;
    manualKeys.add(key);

    const existing = byKey.get(key);
    const cleanPhone = hasFull11 ? full11 : c.phone;
    const displayMasked = hasFull11
      ? toPersianDigitsLocal(full11)
      : (c.phoneMasked || 'ثبت حضوری').trim();

    if (existing) {
      byKey.set(key, {
        ...existing,
        fullName: existing.fullName || c.fullName,
        phone: cleanPhone || existing.phone,
        phoneMasked: hasFull11 ? toPersianDigitsLocal(full11) : existing.phoneMasked,
        totalVisits: Math.max(
          existing.totalVisits,
          Math.max(0, Number(c.totalVisits) || 0)
        ),
        totalSpentToman: Math.max(
          existing.totalSpentToman,
          Math.max(0, Number(c.totalSpentToman) || 0)
        ),
        lastVisitJalali: c.lastVisitJalali || existing.lastVisitJalali,
        favoriteService: existing.favoriteService || c.favoriteService || '',
        notes: existing.notes || c.notes || '',
        isBlocked: Boolean(existing.isBlocked || c.isBlocked),
      });
    } else {
      byKey.set(key, {
        id: c.id,
        businessId: c.businessId,
        fullName: c.fullName,
        phone: cleanPhone,
        phoneMasked: displayMasked,
        city: c.city || business.city || 'اصفهان',
        totalVisits: Math.max(0, Number(c.totalVisits) || 0),
        lastVisitJalali: c.lastVisitJalali || '',
        totalSpentToman: Math.max(0, Number(c.totalSpentToman) || 0),
        favoriteService: c.favoriteService || '',
        notes: c.notes || '',
        sourceLabel: c.sourceLabel,
        isBlocked: c.isBlocked,
        blockedReason: c.blockedReason,
        blockedAtJalali: c.blockedAtJalali,
      });
    }
  }

  const bizAppointments = appointments.filter(
    (a) =>
      a.businessId === business.id ||
      (business.slug && a.businessSlug === business.slug) ||
      (business.name && a.businessName === business.name)
  );

  for (const apt of bizAppointments) {
    const full11 = extractCustomerMobile11(
      apt.customerPhone,
      apt.customerPhoneMasked
    );
    const hasFull11 = /^09\d{9}$/.test(full11) && full11 !== '09000000000';
    const derivedId = `cust-apt-${apt.id}`;
    if (isDeletedCustomer(derivedId, hasFull11 ? full11 : undefined)) {
      continue;
    }
    const rawFallback =
      apt.customerPhone && !apt.customerPhone.includes('*')
        ? apt.customerPhone.trim()
        : (apt.customerPhoneMasked || '').trim();
    const fallbackDisplay =
      normalizeIranPhone11(rawFallback) === '09000000000' ? '' : rawFallback;
    const key = hasFull11 ? `phone:${full11}` : `apt:${apt.id}`;

    const isActiveBooking = apt.status !== 'CANCELLED';
    const nextBookingVisits =
      (bookingVisitsByKey.get(key) || 0) + (isActiveBooking ? 1 : 0);
    const nextBookingSpent =
      (bookingSpentByKey.get(key) || 0) +
      (isActiveBooking ? Math.max(0, Number(apt.priceToman) || 0) : 0);
    bookingVisitsByKey.set(key, nextBookingVisits);
    bookingSpentByKey.set(key, nextBookingSpent);

    const existing = byKey.get(key);
    if (existing) {
      const isManual = manualKeys.has(key);
      byKey.set(key, {
        ...existing,
        phone: hasFull11 ? full11 : existing.phone,
        phoneMasked: hasFull11
          ? toPersianDigitsLocal(full11)
          : existing.phoneMasked || fallbackDisplay,
        totalVisits: isManual
          ? Math.max(existing.totalVisits || 0, nextBookingVisits)
          : nextBookingVisits,
        totalSpentToman: isManual
          ? Math.max(existing.totalSpentToman || 0, nextBookingSpent)
          : nextBookingSpent,
        lastVisitJalali: apt.dateJalali || existing.lastVisitJalali,
        favoriteService: existing.favoriteService || apt.serviceTitle,
      });
    } else {
      byKey.set(key, {
        id: `cust-apt-${apt.id}`,
        businessId: business.id,
        fullName: apt.customerName || 'مشتری نوبت آنلاین',
        phone: hasFull11 ? full11 : undefined,
        phoneMasked: hasFull11
          ? toPersianDigitsLocal(full11)
          : fallbackDisplay || 'ثبت نشده',
        city: business.city || 'اصفهان',
        totalVisits: nextBookingVisits,
        lastVisitJalali: apt.dateJalali || '',
        totalSpentToman: nextBookingSpent,
        favoriteService: apt.serviceTitle || 'خدمات سالن',
        notes: apt.notes || 'ثبت‌شده از طریق رزرو آنلاین نوبت',
        sourceLabel: 'ONLINE_BOOKING',
      });
    }
  }

  return Array.from(byKey.values());
}

/**
 * به‌روزرسانی یا ثبت پرونده مشتری هنگام ثبت نوبت دستی:
 * ادغام منحصراً بر اساس شماره موبایل ۱۱ رقمی یکسان انجام می‌شود و هرگز روی نام مشابه ادغام نمی‌کند.
 */
export function upsertCustomerOnManualBooking<
  TCustomer extends UnifiedSalonCustomerItem,
>(params: {
  prevCustomers: TCustomer[];
  businessId: string;
  businessSlug?: string;
  city?: string;
  customerName: string;
  cleanPhone: string;
  serviceTitle: string;
  priceToman: number;
  dateJalali: string;
  notes?: string;
  nowMs: number;
  /** آیا در صورت تطابق شماره موبایل با مشتری قبلی، نام پرونده با نام جدید جایگزین شود؟ (پیش‌فرض: false برای حفظ نام ثبت‌شده) */
  overwriteExistingName?: boolean;
}): TCustomer[] {
  const {
    prevCustomers,
    businessId,
    businessSlug,
    city,
    customerName,
    cleanPhone,
    serviceTitle,
    priceToman,
    dateJalali,
    notes,
    nowMs,
    overwriteExistingName = false,
  } = params;

  const cleanName = customerName.trim();
  const hasValidPhone = /^09\d{9}$/.test(cleanPhone) && cleanPhone !== '09000000000';

  if (hasValidPhone) {
    const matchingIndices: number[] = [];
    for (let i = 0; i < prevCustomers.length; i += 1) {
      const c = prevCustomers[i];
      const belongsToBiz =
        c.businessId === businessId ||
        (businessSlug ? c.businessId === businessSlug : false) ||
        !c.businessId;
      if (!belongsToBiz) continue;
      if (extractCustomerMobile11(c.phone, c.phoneMasked) === cleanPhone) {
        matchingIndices.push(i);
      }
    }

    if (matchingIndices.length > 0) {
      const primary = prevCustomers[matchingIndices[0]];
      const mergedMaxVisits = matchingIndices.reduce(
        (max, idx) => Math.max(max, Number(prevCustomers[idx].totalVisits) || 0),
        0
      );
      const mergedMaxSpent = matchingIndices.reduce(
        (max, idx) =>
          Math.max(max, Number(prevCustomers[idx].totalSpentToman) || 0),
        0
      );

      const existingNameClean = String(primary.fullName || '').trim();
      const isGenericExistingName =
        !existingNameClean ||
        existingNameClean === 'مشتری نوبت آنلاین' ||
        existingNameClean === 'مشتری حضوری';
      const resolvedFullName =
        overwriteExistingName || isGenericExistingName
          ? cleanName || existingNameClean
          : existingNameClean;

      const updatedPrimary: TCustomer = {
        ...primary,
        businessId,
        fullName: resolvedFullName,
        phone: cleanPhone,
        phoneMasked: toPersianDigitsLocal(cleanPhone),
        totalVisits: mergedMaxVisits + 1,
        lastVisitJalali: dateJalali,
        favoriteService: serviceTitle || primary.favoriteService,
        totalSpentToman: mergedMaxSpent + Math.max(0, priceToman || 0),
        notes: notes?.trim() || primary.notes,
      };

      const duplicateIndices = new Set(matchingIndices.slice(1));
      const next: TCustomer[] = [];
      for (let i = 0; i < prevCustomers.length; i += 1) {
        if (i === matchingIndices[0]) {
          next.push(updatedPrimary);
        } else if (!duplicateIndices.has(i)) {
          next.push(prevCustomers[i]);
        }
      }
      return next;
    }
  }

  const newCustomer: UnifiedSalonCustomerItem = {
    id: `cust-manual-${nowMs}`,
    businessId,
    fullName: cleanName,
    phone: hasValidPhone ? cleanPhone : undefined,
    phoneMasked: hasValidPhone ? toPersianDigitsLocal(cleanPhone) : 'ثبت حضوری',
    city: city || 'اصفهان',
    notes: notes?.trim() || 'نوبت دستی ثبت‌شده در سالن',
    totalVisits: 1,
    lastVisitJalali: dateJalali,
    favoriteService: serviceTitle,
    totalSpentToman: Math.max(0, priceToman || 0),
    sourceLabel: 'MANUAL',
  };

  return [newCustomer as TCustomer, ...prevCustomers];
}

export interface GuidedServiceCategoryGroupLike {
  id: string;
  title: string;
  categorySlug: string;
  items: ReadonlyArray<{ title: string }>;
}

/**
 * تشخیص دقیق تعلق یک خدمت به گروه راهنمای خدمات بدون هم‌پوشانی بین زیرشاخه‌های هم‌اسلاگ (مثل کوتاهی مو و رنگ و لایت)
 */
export function doesServiceBelongToGuidedGroup(
  srv: { title: string; category: string; categorySlug: string },
  group: GuidedServiceCategoryGroupLike,
  allGroups?: ReadonlyArray<GuidedServiceCategoryGroupLike>
): boolean {
  const srvCat = String(srv.category || '').trim();
  const groupTitle = String(group.title || '').trim();
  if (srvCat && srvCat === groupTitle) return true;

  // اگر عنوان دسته خدمت صراحتاً متعلق به یک گروه شناخته‌شده دیگر است، هرگز نباید از طریق اسلاگ مشترک به گروه همسایه نشت کند
  if (
    srvCat &&
    Array.isArray(allGroups) &&
    allGroups.some(
      (other) => other.id !== group.id && String(other.title || '').trim() === srvCat
    )
  ) {
    return false;
  }

  if (srv.categorySlug === group.id) return true;
  if (group.id.startsWith('custom-') || group.id.startsWith('custom:')) {
    if (srv.categorySlug === group.categorySlug) return true;
  }

  const cleanTitle = String(srv.title || '').trim();
  if (
    cleanTitle &&
    group.items.some((item) => String(item.title || '').trim() === cleanTitle)
  ) {
    return true;
  }
  return false;
}

/**
 * اعتبارسنجی شماره موبایل در نوبت دستی:
 * - اگر فیلد موبایل پر شده باشد، در هر حالتی (حتی بدون پیامک) باید شماره معتبر ۱۱ رقمی ایران باشد (رد ورودی‌هایی مثل «123»)
 * - اگر فیلد موبایل کاملاً خالی باشد، فقط در صورت غیرفعال بودن پیامک (مراجع حضوری) مجاز است
 */
export function validateManualBookingPhoneInput(params: {
  rawPhone?: string | null;
  smsEnabled: boolean;
}): { valid: boolean; cleanPhone: string; error?: string } {
  const trimmed = String(params.rawPhone || '').trim();
  const normalized = normalizeIranPhone11(trimmed);
  const isValidMobile =
    /^09\d{9}$/.test(normalized) && normalized !== '09000000000';

  if (trimmed.length > 0) {
    if (!isValidMobile) {
      return {
        valid: false,
        cleanPhone: '',
        error:
          'شماره موبایل واردشده معتبر نیست. شماره ۱۱ رقمی با شروع ۰۹ (مثلاً ۰۹۱۳۱۲۳۴۵۶۷) وارد کنید یا برای مشتری حضوری بدون شماره، این فیلد را خالی بگذارید.',
      };
    }
    return { valid: true, cleanPhone: normalized };
  }

  if (params.smsEnabled) {
    return {
      valid: false,
      cleanPhone: '',
      error:
        'برای ارسال پیامک تایید یا یادآور خودکار، شماره موبایل معتبر ۱۱ رقمی (مثلاً ۰۹۱۳۱۲۳۴۵۶۷) وارد کنید یا ارسال پیامک را غیرفعال نمایید.',
    };
  }

  return { valid: true, cleanPhone: '' };
}

/**
 * بررسی آمادگی واقعی گام‌های ویزارد ثبت خدمات (جلوگیری از تیک سبز و فعال‌سازی با ۰ خدمت قیمت‌گذاری‌شده)
 */
export function resolveGuidedWizardReadiness(params: {
  wizardStep: 1 | 2 | 3 | 4;
  selectedCount: number;
  configuredCount: number;
}): {
  step1Done: boolean;
  step2Done: boolean;
  step2NeedsAttention: boolean;
  step3Done: boolean;
  canActivate: boolean;
} {
  const { wizardStep, selectedCount, configuredCount } = params;
  const hasSelected = selectedCount > 0;
  const hasPriced = configuredCount > 0;
  return {
    step1Done: wizardStep > 1 && hasSelected,
    step2Done: wizardStep > 2 && hasPriced,
    step2NeedsAttention: wizardStep > 2 && !hasPriced,
    step3Done: wizardStep > 3 && hasPriced,
    canActivate: hasPriced,
  };
}

/**
 * کنترل سازگاری قوانین رزرو (حداقل زمان پیش‌ازنوبت باید اکیداً کمتر از حداکثر بازه رزرو آینده باشد)
 */
export function validateBookingRulesConsistency(params: {
  minAdvanceNoticeMinutes: number;
  maxFutureBookingDays: number;
}): { valid: boolean; error?: string } {
  const minNotice = Math.max(0, Math.round(Number(params.minAdvanceNoticeMinutes) || 0));
  const maxDays = Math.max(1, Math.round(Number(params.maxFutureBookingDays) || 1));
  const maxWindowMinutes = maxDays * 24 * 60;

  if (minNotice >= maxWindowMinutes) {
    const noticeDays = (minNotice / 1440).toFixed(minNotice % 1440 === 0 ? 0 : 1);
    return {
      valid: false,
      error: `قوانین رزرو با هم تناقض دارند: حداقل فاصله پیش‌ازنوبت (${toPersianDigitsLocal(noticeDays)} روز) نمی‌تواند بیشتر یا برابر با سقف رزرو آینده (${toPersianDigitsLocal(String(maxDays))} روز) باشد، زیرا هیچ ساعتی برای رزرو باقی نمی‌ماند.`,
    };
  }
  return { valid: true };
}

/**
 * بررسی مجاز بودن ثبت نوبت دستی برای یک مشتری (جلوگیری از ثبت نوبت برای مشتری مسدودشده)
 */
export function canCreateManualBookingForCustomer(
  customer: { isBlocked?: boolean; fullName?: string } | null | undefined
): { allowed: boolean; reason?: string } {
  if (customer?.isBlocked) {
    return {
      allowed: false,
      reason: `مشتری «${customer.fullName || 'انتخاب‌شده'}» مسدود شده است؛ برای ثبت نوبت جدید ابتدا از بخش مشتریان رفع مسدودیت کنید.`,
    };
  }
  return { allowed: true };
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

export function getCurrentTehranMinutes(nowMs: number = Date.now()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(nowMs));
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      return (hour % 24) * 60 + minute;
    }
  } catch {
    // fallback to local time
  }
  const d = new Date(nowMs);
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * مرتب‌سازی هوشمند نوبت‌های امروز برای صاحب کسب‌وکار:
 * ۱. نوبت‌های پیش‌رو (ساعت فعلی یا آینده امروز و انجام‌نشده) در بالا، به ترتیب نزدیک‌ترین ساعت
 * ۲. نوبت‌های گذشته امروز (تایم گذشته ولی هنوز تسویه‌نشده، سپس انجام‌شده/تسویه‌شده) در پایین
 */
export function sortTodayAppointmentsForOwner<
  TApt extends DashboardAppointmentLike,
>(
  appointments: TApt[],
  nowMinutes: number
): {
  upcoming: TApt[];
  passed: TApt[];
  ordered: TApt[];
  nextUpId: string | null;
} {
  const upcoming: TApt[] = [];
  const passedUnsettled: TApt[] = [];
  const done: TApt[] = [];

  for (const apt of appointments) {
    if (apt.status === 'CANCELLED') continue;
    const isDone =
      apt.status === 'COMPLETED' || Boolean(apt.inPersonSettled);
    if (isDone) {
      done.push(apt);
      continue;
    }
    const slotMin = parseDashboardTimeSlotMinutes(apt.timeSlot);
    if (slotMin < nowMinutes) {
      passedUnsettled.push(apt);
    } else {
      upcoming.push(apt);
    }
  }

  upcoming.sort((a, b) => {
    const diff =
      parseDashboardTimeSlotMinutes(a.timeSlot) -
      parseDashboardTimeSlotMinutes(b.timeSlot);
    return diff !== 0 ? diff : String(a.id).localeCompare(String(b.id));
  });

  // نوبت‌های گذشته‌ای که هنوز تسویه نشده‌اند: نزدیک‌ترین به الان اول تا سریع‌تر تسویه شوند
  passedUnsettled.sort((a, b) => {
    const diff =
      parseDashboardTimeSlotMinutes(b.timeSlot) -
      parseDashboardTimeSlotMinutes(a.timeSlot);
    return diff !== 0 ? diff : String(a.id).localeCompare(String(b.id));
  });

  done.sort((a, b) => {
    const diff =
      parseDashboardTimeSlotMinutes(b.timeSlot) -
      parseDashboardTimeSlotMinutes(a.timeSlot);
    return diff !== 0 ? diff : String(a.id).localeCompare(String(b.id));
  });

  const passed = [...passedUnsettled, ...done];
  const nextConfirmed = upcoming.find((a) => a.status === 'CONFIRMED');
  const nextUpId = nextConfirmed?.id ?? upcoming[0]?.id ?? null;

  return {
    upcoming,
    passed,
    ordered: [...upcoming, ...passed],
    nextUpId,
  };
}

/**
 * مرتب‌سازی هوشمند صف تایید نوبت‌ها:
 * نوبت‌های دارای زمان معتبر (امروزِ نگذشته یا روزهای آینده) بالا و فوری‌ترها اول؛
 * نوبت‌های در انتظار تاییدی که تاریخ یا ساعتشان گذشته به پایین منتقل می‌شوند.
 */
export function sortPendingQueueForOwner<
  TApt extends DashboardAppointmentLike,
>(
  pendingAppointments: TApt[],
  todayDateKey: string,
  nowMinutes: number,
  nowMs: number = Date.now()
): {
  actionable: TApt[];
  expired: TApt[];
  ordered: TApt[];
} {
  const SLA_OVERDUE_MS = 30 * 60 * 1000;
  const actionable: TApt[] = [];
  const expired: TApt[] = [];

  for (const apt of pendingAppointments) {
    if (apt.status !== 'PENDING') continue;
    const aptDateKey = normalizeDashboardJalaliDate(apt.dateJalali);
    const slotMin = parseDashboardTimeSlotMinutes(apt.timeSlot);
    const isExpired =
      (aptDateKey && aptDateKey < todayDateKey) ||
      (aptDateKey === todayDateKey && slotMin < nowMinutes);
    if (isExpired) {
      expired.push(apt);
    } else {
      actionable.push(apt);
    }
  }

  const comparePending = (a: TApt, b: TApt) => {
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
  };

  actionable.sort(comparePending);
  expired.sort((a, b) => {
    const dateCmp = normalizeDashboardJalaliDate(b.dateJalali).localeCompare(
      normalizeDashboardJalaliDate(a.dateJalali)
    );
    if (dateCmp !== 0) return dateCmp;
    return (
      parseDashboardTimeSlotMinutes(b.timeSlot) -
      parseDashboardTimeSlotMinutes(a.timeSlot)
    );
  });

  return {
    actionable,
    expired,
    ordered: [...actionable, ...expired],
  };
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
  cancelledAppointments: TApt[];
  upcomingFutureDaysCount: number;
  upcomingFutureAppointments: TApt[];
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
      cancelledAppointments: [],
      upcomingFutureDaysCount: 0,
      upcomingFutureAppointments: [],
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

  // ۲. نوبت‌های دقیقاً امروز + نوبت‌های پیش‌رو روزهای آینده (حذف لغوشده‌ها و مرتب‌سازی صعودی بر اساس تاریخ و ساعت)
  let todayCancelledCount = 0;
  let upcomingFutureDaysCount = 0;
  const todayAppointmentsRaw: TApt[] = [];
  const upcomingFutureRaw: TApt[] = [];
  const cancelledRaw: TApt[] = [];

  for (const apt of bizAppointments) {
    const aptDateKey = normalizeDashboardJalaliDate(apt.dateJalali);
    if (apt.status === 'CANCELLED') {
      cancelledRaw.push(apt);
      if (aptDateKey === todayDateKey) {
        todayCancelledCount += 1;
      }
      continue;
    }
    if (aptDateKey === todayDateKey) {
      todayAppointmentsRaw.push(apt);
    } else if (aptDateKey > todayDateKey && apt.status !== 'COMPLETED') {
      upcomingFutureDaysCount += 1;
      upcomingFutureRaw.push(apt);
    }
  }

  const cancelledAppointments = cancelledRaw.sort((a, b) => {
    const dateDiff = normalizeDashboardJalaliDate(b.dateJalali).localeCompare(
      normalizeDashboardJalaliDate(a.dateJalali)
    );
    if (dateDiff !== 0) return dateDiff;
    const timeDiff =
      parseDashboardTimeSlotMinutes(b.timeSlot) -
      parseDashboardTimeSlotMinutes(a.timeSlot);
    if (timeDiff !== 0) return timeDiff;
    return String(b.id).localeCompare(String(a.id));
  });

  const todayAppointments = todayAppointmentsRaw.sort((a, b) => {
    const timeDiff =
      parseDashboardTimeSlotMinutes(a.timeSlot) -
      parseDashboardTimeSlotMinutes(b.timeSlot);
    if (timeDiff !== 0) return timeDiff;
    return String(a.id).localeCompare(String(b.id));
  });

  const upcomingFutureAppointments = upcomingFutureRaw.sort((a, b) => {
    const dateDiff = normalizeDashboardJalaliDate(a.dateJalali).localeCompare(
      normalizeDashboardJalaliDate(b.dateJalali)
    );
    if (dateDiff !== 0) return dateDiff;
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
    const full11 = extractCustomerMobile11(c.phone, c.phoneMasked);
    const hasFull11 = /^09\d{9}$/.test(full11);
    const key = hasFull11 ? `phone:${full11}` : `manual:${c.id}`;
    manualKeys.add(key);
    const prevVisits = visitsByKey.get(key) || 0;
    visitsByKey.set(key, Math.max(prevVisits, Math.max(0, Number(c.totalVisits) || 0)));
  }

  for (const apt of bizAppointments) {
    const full11 = extractCustomerMobile11(
      apt.customerPhone,
      apt.customerPhoneMasked
    );
    const hasFull11 = /^09\d{9}$/.test(full11);
    const key = hasFull11 ? `phone:${full11}` : `apt:${apt.id}`;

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
    cancelledAppointments,
    upcomingFutureDaysCount,
    upcomingFutureAppointments,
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

export type AdminBusinessDirectoryFilter =
  | 'ALL'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'VIP'
  | 'MISSING_BANK'
  | 'REJECTED';

export interface AdminBusinessDirectoryRowLike {
  business: {
    id: string;
    slug?: string;
    name: string;
    city?: string;
    neighborhood?: string;
    ownerName?: string;
    ownerPhone?: string;
    phoneDisplay?: string;
    approvalStatus?: string;
    isSampleShowcase?: boolean;
    isVipPartner?: boolean;
    isSponsored?: boolean;
    sponsoredDaysRemaining?: number;
    bankShebaNumber?: string;
    bankCardNumber?: string;
    subscriptionPlan?: string;
  };
  bookingsCount: number;
  netPayableToman: number;
  isQuotaExhausted: boolean;
}

export interface AdminBusinessesOverviewMetrics {
  totalRealCount: number;
  activeDirectoryCount: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  vipCount: number;
  missingBankCount: number;
  quotaExhaustedCount: number;
  sponsoredActiveCount: number;
}

/**
 * شمارش دقیق و یکپارچه وضعیت کسب‌وکارهای واقعی در صفحه «بررسی کسب‌وکارها و پیام‌ها»
 * هم‌تراز با داشبورد مدیریت کلان (بدون شمارش نمونه‌های نمایشی و با تفکیک دقیق تاییدشده، در انتظار بررسی و زباله‌دان)
 */
export function buildAdminBusinessesOverview<
  TRow extends AdminBusinessDirectoryRowLike,
>(rows: TRow[]): AdminBusinessesOverviewMetrics {
  const realRows = (rows || []).filter((r) => !r.business.isSampleShowcase);
  const nonRejected = realRows.filter(
    (r) => r.business.approvalStatus !== 'REJECTED'
  );
  const approvedCount = realRows.filter(
    (r) => r.business.approvalStatus === 'APPROVED'
  ).length;
  const pendingCount = realRows.filter(
    (r) => r.business.approvalStatus === 'PENDING_REVIEW'
  ).length;
  const rejectedCount = realRows.filter(
    (r) => r.business.approvalStatus === 'REJECTED'
  ).length;
  const vipCount = nonRejected.filter((r) =>
    Boolean(r.business.isVipPartner)
  ).length;
  const missingBankCount = nonRejected.filter(
    (r) =>
      !String(r.business.bankShebaNumber || '').trim() &&
      !String(r.business.bankCardNumber || '').trim()
  ).length;
  const quotaExhaustedCount = nonRejected.filter((r) =>
    Boolean(r.isQuotaExhausted)
  ).length;
  const sponsoredActiveCount = nonRejected.filter(
    (r) =>
      Boolean(r.business.isSponsored) &&
      Number(r.business.sponsoredDaysRemaining || 0) > 0
  ).length;

  return {
    totalRealCount: realRows.length,
    activeDirectoryCount: nonRejected.length,
    approvedCount,
    pendingCount,
    rejectedCount,
    vipCount,
    missingBankCount,
    quotaExhaustedCount,
    sponsoredActiveCount,
  };
}

/**
 * فیلتر و مرتب‌سازی هوشمند فهرست کسب‌وکارهای واقعی برای مدیر کل:
 * - جست‌وجوی نرمال‌شده روی ارقام فارسی/عربی/انگلیسی، نام سالن، مالک، موبایل، شهر، محله، شبا و اشتراک
 * - اولویت نمایش: ابتدا «در انتظار بررسی»، سپس سفیران VIP، سپس بیشترین نوبت فعال، سپس الفبای فارسی
 */
export function filterAndSortAdminBusinesses<
  TRow extends AdminBusinessDirectoryRowLike,
>(
  rows: TRow[],
  params: {
    statusFilter?: AdminBusinessDirectoryFilter;
    query?: string;
  }
): TRow[] {
  const filter = params.statusFilter || 'ALL';
  const normQuery = normalizeAdminSearchText(params.query);

  const filtered = (rows || []).filter((row) => {
    const b = row.business;
    if (b.isSampleShowcase) return false;

    const hasBank =
      Boolean(String(b.bankShebaNumber || '').trim()) ||
      Boolean(String(b.bankCardNumber || '').trim());

    let matchesStatus = true;
    if (filter === 'ALL') {
      matchesStatus = b.approvalStatus !== 'REJECTED';
    } else if (filter === 'VIP') {
      matchesStatus =
        b.approvalStatus !== 'REJECTED' && Boolean(b.isVipPartner);
    } else if (filter === 'MISSING_BANK') {
      matchesStatus = b.approvalStatus !== 'REJECTED' && !hasBank;
    } else {
      matchesStatus = b.approvalStatus === filter;
    }

    if (!matchesStatus) return false;
    if (!normQuery) return true;

    const haystack = normalizeAdminSearchText(
      [
        b.name,
        b.slug,
        b.city,
        b.neighborhood,
        b.ownerName,
        b.ownerPhone,
        b.phoneDisplay,
        b.bankShebaNumber,
        b.subscriptionPlan,
      ].join(' ')
    );
    return haystack.includes(normQuery);
  });

  const statusRank = (status?: string): number => {
    if (status === 'PENDING_REVIEW') return 0;
    if (status === 'APPROVED') return 1;
    return 2;
  };

  return [...filtered].sort((a, b) => {
    const rankDiff =
      statusRank(a.business.approvalStatus) -
      statusRank(b.business.approvalStatus);
    if (rankDiff !== 0) return rankDiff;

    const vipDiff =
      Number(Boolean(b.business.isVipPartner)) -
      Number(Boolean(a.business.isVipPartner));
    if (vipDiff !== 0) return vipDiff;

    const bookingDiff = (b.bookingsCount || 0) - (a.bookingsCount || 0);
    if (bookingDiff !== 0) return bookingDiff;

    return String(a.business.name || '').localeCompare(
      String(b.business.name || ''),
      'fa'
    );
  });
}

export interface AdminBusinessGrantDecisionInput {
  grantType: 'PLAN' | 'SPONSORED_AD' | 'BOTH' | 'VIP_AMBASSADOR';
  planId?: string;
  isVipPartner?: boolean;
  sendNotice?: boolean;
  durationDays?: number;
}

export interface AdminBusinessGrantDecision {
  isVipGrant: boolean;
  applyPlan: boolean;
  applySponsoredAd: boolean;
  resolvedPlanId: 'plan-independent' | 'plan-professional' | 'plan-vip-brand';
  shouldSendNotice: boolean;
  sanitizedDurationDays: number;
}

/**
 * تصمیم‌گیری دقیق برای فعال‌سازی اشتراک / تبلیغ / سفیر VIP توسط مدیر کل:
 * - از VIP شدن ناخواسته کسب‌وکارها هنگام فعال‌سازی پکیج عادی یا بنر تبلیغاتی جلوگیری می‌کند.
 * - تیک ارسال اعلان به پیشخوان سالن‌دار را به شکل واقعی اعمال می‌کند.
 */
export function resolveAdminBusinessGrantDecision(
  input: AdminBusinessGrantDecisionInput
): AdminBusinessGrantDecision {
  const applyPlan =
    input.grantType === 'PLAN' ||
    input.grantType === 'BOTH' ||
    input.grantType === 'VIP_AMBASSADOR';
  const applySponsoredAd =
    input.grantType === 'SPONSORED_AD' ||
    input.grantType === 'BOTH' ||
    input.grantType === 'VIP_AMBASSADOR';

  const normalizedPlanId:
    | 'plan-independent'
    | 'plan-professional'
    | 'plan-vip-brand' =
    input.grantType === 'VIP_AMBASSADOR'
      ? 'plan-vip-brand'
      : input.planId === 'plan-independent' ||
          input.planId === 'plan-professional' ||
          input.planId === 'plan-vip-brand'
        ? input.planId
        : 'plan-professional';

  const isVipGrant =
    input.grantType === 'VIP_AMBASSADOR' ||
    input.isVipPartner === true ||
    (applyPlan && normalizedPlanId === 'plan-vip-brand');

  const sanitizedDurationDays = Math.max(
    1,
    Math.min(365, Math.round(Number(input.durationDays) || (input.grantType === 'SPONSORED_AD' ? 14 : 30)))
  );

  return {
    isVipGrant,
    applyPlan,
    applySponsoredAd,
    resolvedPlanId: normalizedPlanId,
    shouldSendNotice: input.sendNotice !== false,
    sanitizedDurationDays,
  };
}

export interface AdminNavBadgesResult {
  unreadNotificationsCount: number;
  pendingBusinessesCount: number;
  openSupportTicketsCount: number;
  reportedReviewsCount: number;
  pendingFinanceCount: number;
  moreDrawerAlertCount: number;
  totalUrgentCount: number;
}

/**
 * شمارش یکپارچه نشانگرهای زنده سایدبار دسکتاپ، نوار پایین موبایل و منوی همبرگری مدیریت کلان
 * (با حذف کامل سالن‌ها و سفارش‌های نمایشی نمونه برای تطابق ۱۰۰٪ با داشبورد)
 */
export function buildAdminNavBadges(params: {
  businesses: Array<{
    id: string;
    slug?: string;
    isSampleShowcase?: boolean;
    approvalStatus?: string;
  }>;
  adminNotifications: Array<{ isRead?: boolean; type?: string }>;
  supportTickets: Array<{ status?: string }>;
  reviews?: Array<{ isReportedBySalon?: boolean }>;
  paymentOrders?: Array<{
    businessId?: string;
    businessName?: string;
    status?: string;
  }>;
  settlementRequests?: Array<{ status?: string }>;
}): AdminNavBadgesResult {
  const isRealBiz = (b: {
    id: string;
    slug?: string;
    isSampleShowcase?: boolean;
  }) =>
    !b.isSampleShowcase &&
    !/^biz-[1-8]$/.test(String(b.id || '')) &&
    b.slug !== 'royal-golzar';

  const pendingBusinessesCount = (params.businesses || []).filter(
    (b) => isRealBiz(b) && b.approvalStatus === 'PENDING_REVIEW'
  ).length;

  const unreadNotificationsCount = (params.adminNotifications || []).filter(
    (n) =>
      !n.isRead &&
      (!n.type || n.type === 'NEW_BUSINESS' || n.type === 'NEW_BOOKING')
  ).length;

  const openSupportTicketsCount = (params.supportTickets || []).filter(
    (t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS'
  ).length;

  const reportedReviewsCount = (params.reviews || []).filter((r) =>
    Boolean(r.isReportedBySalon)
  ).length;

  const pendingOrdersCount = (params.paymentOrders || []).filter((o) => {
    if (o.status !== 'PENDING') return false;
    if (/^biz-[1-8]$/.test(String(o.businessId || ''))) return false;
    if (String(o.businessName || '').includes('مهتاب')) return false;
    return true;
  }).length;

  const pendingSettlementsCount = (params.settlementRequests || []).filter(
    (s) => s.status === 'PENDING'
  ).length;

  const pendingFinanceCount = pendingOrdersCount + pendingSettlementsCount;
  const moreDrawerAlertCount = reportedReviewsCount;
  const totalUrgentCount =
    pendingBusinessesCount +
    openSupportTicketsCount +
    pendingFinanceCount +
    reportedReviewsCount;

  return {
    unreadNotificationsCount,
    pendingBusinessesCount,
    openSupportTicketsCount,
    reportedReviewsCount,
    pendingFinanceCount,
    moreDrawerAlertCount,
    totalUrgentCount,
  };
}

export type AdminMobileNavKey =
  | 'dashboard'
  | 'businesses'
  | 'payments'
  | 'support'
  | 'more';

/**
 * تشخیص تب فعال نوار پایین موبایل پنل مدیریت کلان
 */
export function resolveAdminMobileActiveNav(
  pathname: string
): AdminMobileNavKey {
  const clean = String(pathname || '/admin').replace(/\/+$/, '') || '/admin';
  if (clean === '/admin') return 'dashboard';
  if (clean === '/admin/businesses') return 'businesses';
  if (clean === '/admin/payments') return 'payments';
  if (clean === '/admin/support') return 'support';
  return 'more';
}

export interface AdminUserRowLike {
  name: string;
  phone: string;
  city?: string;
  neighborhood?: string;
  roleType: 'CUSTOMER' | 'BUSINESS_OWNER';
  matchedBusiness?: { name?: string } | null;
}

/**
 * فیلتر کاربران سامانه با جست‌وجوی نرمال‌شده (ارقام فارسی/انگلیسی و ی/ک)
 */
export function filterAdminUsers<TUser extends AdminUserRowLike>(
  users: TUser[],
  params: {
    tab: 'CUSTOMERS' | 'BUSINESS_OWNERS' | 'ALL';
    query?: string;
  }
): TUser[] {
  const normQuery = normalizeAdminSearchText(params.query);
  return (users || []).filter((u) => {
    if (params.tab === 'CUSTOMERS' && u.roleType !== 'CUSTOMER') return false;
    if (params.tab === 'BUSINESS_OWNERS' && u.roleType !== 'BUSINESS_OWNER') {
      return false;
    }
    if (!normQuery) return true;
    const hay = normalizeAdminSearchText(
      [
        u.name,
        u.phone,
        u.city,
        u.neighborhood,
        u.matchedBusiness?.name,
      ].join(' ')
    );
    return hay.includes(normQuery);
  });
}

export interface AdminSupportTicketLike {
  id: string;
  status: string;
  senderRole: string;
  senderName?: string;
  senderPhone?: string;
  businessName?: string;
  subject?: string;
  message?: string;
}

/**
 * فیلتر و مرتب‌سازی تیکت‌های پشتیبانی (تیکت‌های باز / در حال بررسی همیشه بالاتر نمایش داده می‌شوند)
 */
export function filterAndSortAdminSupportTickets<
  TTicket extends AdminSupportTicketLike,
>(
  tickets: TTicket[],
  params: {
    statusFilter: 'ALL' | 'OPEN' | 'ANSWERED';
    roleFilter: 'ALL' | 'CUSTOMER' | 'BUSINESS_OWNER';
    query?: string;
  }
): TTicket[] {
  const normQuery = normalizeAdminSearchText(params.query);
  const filtered = (tickets || []).filter((t) => {
    const isOpen = t.status === 'OPEN' || t.status === 'IN_PROGRESS';
    if (params.statusFilter === 'OPEN' && !isOpen) return false;
    if (params.statusFilter === 'ANSWERED' && isOpen) return false;
    if (params.roleFilter !== 'ALL' && t.senderRole !== params.roleFilter) {
      return false;
    }
    if (!normQuery) return true;
    const hay = normalizeAdminSearchText(
      [
        t.subject,
        t.message,
        t.senderName,
        t.senderPhone,
        t.businessName,
      ].join(' ')
    );
    return hay.includes(normQuery);
  });

  return [...filtered].sort((a, b) => {
    const aOpen = a.status === 'OPEN' || a.status === 'IN_PROGRESS' ? 0 : 1;
    const bOpen = b.status === 'OPEN' || b.status === 'IN_PROGRESS' ? 0 : 1;
    return aOpen - bOpen;
  });
}

export interface AdminReportsBreakdownResult {
  cityBreakdown: Array<{
    label: string;
    count: number;
    pct: number;
  }>;
  salonsCount: number;
  independentSpecialistsCount: number;
  statusCounts: {
    pending: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    noShow: number;
    total: number;
  };
  completionRatePercent: number;
  cancellationRatePercent: number;
  averageBookingValueToman: number;
}

/**
 * محاسبه دقیق توزیع جغرافیایی، نرخ تکمیل و آمار وضعیت نوبت‌ها برای صفحه گزارش‌های تحلیلی کلان
 */
export function buildAdminReportsBreakdown(params: {
  businesses: Array<{
    city?: string;
    neighborhood?: string;
    type?: string;
  }>;
  dossiers: Array<{
    bookings: Array<{ status?: string; priceToman?: number }>;
    cancelledBookings: Array<{ status?: string; priceToman?: number }>;
    totalServiceToman: number;
    bookingsCount: number;
  }>;
}): AdminReportsBreakdownResult {
  const businesses = params.businesses || [];
  const locationMap = new Map<string, number>();
  let salonsCount = 0;
  let independentSpecialistsCount = 0;

  for (const b of businesses) {
    const city = String(b.city || 'نامشخص').trim();
    const hood = String(b.neighborhood || 'مرکز شهر').trim();
    const key = `${city} — ${hood}`;
    locationMap.set(key, (locationMap.get(key) || 0) + 1);
    if (b.type === 'INDEPENDENT_SPECIALIST') {
      independentSpecialistsCount += 1;
    } else {
      salonsCount += 1;
    }
  }

  const totalBiz = businesses.length;
  const cityBreakdown = Array.from(locationMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fa'))
    .map(([label, count]) => ({
      label,
      count,
      pct: totalBiz > 0 ? Math.round((count / totalBiz) * 100) : 0,
    }));

  let pending = 0;
  let confirmed = 0;
  let completed = 0;
  let cancelled = 0;
  let noShow = 0;
  let totalServiceToman = 0;
  let activeBookingsCount = 0;

  for (const d of params.dossiers || []) {
    totalServiceToman += Math.max(0, Number(d.totalServiceToman) || 0);
    activeBookingsCount += Math.max(0, Number(d.bookingsCount) || 0);
    for (const apt of [...(d.bookings || []), ...(d.cancelledBookings || [])]) {
      const st = String(apt.status || '');
      if (st === 'PENDING') pending += 1;
      else if (st === 'CONFIRMED') confirmed += 1;
      else if (st === 'COMPLETED') completed += 1;
      else if (st === 'CANCELLED') cancelled += 1;
      else if (st === 'NO_SHOW') noShow += 1;
    }
  }

  const totalAll = pending + confirmed + completed + cancelled + noShow;
  const completionRatePercent =
    totalAll > 0 ? Math.round(((completed + confirmed) / totalAll) * 100) : 0;
  const cancellationRatePercent =
    totalAll > 0 ? Math.round((cancelled / totalAll) * 100) : 0;
  const averageBookingValueToman =
    activeBookingsCount > 0
      ? Math.round(totalServiceToman / activeBookingsCount)
      : 0;

  return {
    cityBreakdown,
    salonsCount,
    independentSpecialistsCount,
    statusCounts: {
      pending,
      confirmed,
      completed,
      cancelled,
      noShow,
      total: totalAll,
    },
    completionRatePercent,
    cancellationRatePercent,
    averageBookingValueToman,
  };
}

/**
 * تولید خروجی CSV امن (با BOM فارسی برای اکسل) از عملکرد مالی کسب‌وکارها
 */
export function serializeAdminReportsCsv(
  rows: Array<{
    businessName: string;
    city: string;
    bookingsCount: number;
    cancelledCount: number;
    totalServiceToman: number;
    totalDepositToman: number;
    alreadySettledToman: number;
    netPayableToman: number;
  }>
): string {
  const escapeCell = (raw: string | number) => {
    const str = String(raw ?? '');
    const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const header = [
    'BusinessName',
    'City',
    'ActiveBookings',
    'CancelledBookings',
    'ServiceVolumeToman',
    'DepositsCollectedToman',
    'AlreadySettledToman',
    'NetPayableToman',
  ].join(',');
  const lines = (rows || []).map((r) =>
    [
      escapeCell(r.businessName),
      escapeCell(r.city),
      r.bookingsCount,
      r.cancelledCount,
      r.totalServiceToman,
      r.totalDepositToman,
      r.alreadySettledToman,
      r.netPayableToman,
    ].join(',')
  );
  return `\uFEFF${header}\n${lines.join('\n')}`;
}






