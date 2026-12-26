import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBusinessFinancialDossier,
  computePlatformAdminSummary,
  computeSmsDeduction,
  FREE_TRIAL_BOOKING_QUOTA,
  FREE_TRIAL_DAYS_QUOTA,
  FREE_TRIAL_MARKETING_SMS_QUOTA,
  FREE_TRIAL_POLICY_ROLLOUT_AT_MS,
  FREE_TRIAL_STAFF_LIMIT,
  getRecommendedUpgradePackage,
  resolveAppointmentFinancialBreakdown,
  resolveBusinessSmsQuotaStatus,
  resolveBusinessSubscriptionQuotaStatus,
  resolveCanonicalSmsPackage,
  resolveInitialFreeTrialStartMs,
  TIMETO_SMS_PACKAGES,
} from './financialEngine';
import { getWorkshopsAccessSource, isWorkshopsAddonActive } from './workshopLogic';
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

function makeBusiness(overrides: Partial<BusinessItem> = {}): BusinessItem {
  return {
    id: 'biz-real-1',
    slug: 'ayra-salon',
    name: 'سالن زیبایی آیرا',
    type: BusinessType.WomenSalon,
    typeLabel: 'سالن زیبایی',
    categorySlug: 'hair-color',
    city: 'تهران',
    neighborhood: 'سعادت‌آباد',
    address: 'تهران، سعادت‌آباد',
    phoneDisplay: '09121111111',
    ownerName: 'سارا احمدی',
    ownerPhone: '09121111111',
    rating: 4.9,
    reviewCount: 12,
    startingPriceToman: 500_000,
    shortDescription: 'سالن تخصصی',
    aboutText: 'سالن تخصصی زیبایی',
    verifiedBadge: true,
    approvalStatus: 'APPROVED',
    subscriptionPlan: 'هدیه شروع فعالیت (۱۰ نوبت رایگان)',
    subscriptionStatus: SubscriptionStatus.Trial,
    workingHours: [],
    visualTheme: 'violet',
    depositEnabled: true,
    depositPercent: 30,
    ...overrides,
  };
}

function makeAppointment(overrides: Partial<AppointmentItem> = {}): AppointmentItem {
  return {
    id: 'apt-real-1',
    referenceCode: 'TT-9001',
    businessId: 'biz-real-1',
    businessSlug: 'ayra-salon',
    businessName: 'سالن زیبایی آیرا',
    serviceId: 'srv-1',
    serviceTitle: 'رنگ مو تخصصی',
    specialistId: 'sp-1',
    specialistName: 'سارا احمدی',
    customerName: 'مریم رضایی',
    customerPhone: '09129999999',
    customerPhoneMasked: '0912***9999',
    dateJalali: '1405/09/05',
    timeSlot: '11:00',
    durationMinutes: 60,
    priceToman: 1_000_000,
    depositPaidToman: 300_000,
    status: AppointmentStatus.Confirmed,
    ...overrides,
  };
}

test('resolveAppointmentFinancialBreakdown respects depositEnabled=false and never fabricates 350,000', () => {
  const noDepositBiz = makeBusiness({ depositEnabled: false, depositPercent: 30 });
  const apt = makeAppointment({ priceToman: 800_000, depositPaidToman: 0 });
  const bd = resolveAppointmentFinancialBreakdown({
    appointment: apt,
    business: noDepositBiz,
  });

  assert.equal(bd.totalServicePriceToman, 800_000);
  assert.equal(bd.baseDepositToman, 0);
  assert.equal(bd.remainingInSalonToman, 800_000);
  assert.equal(bd.zibalGatewayFeeToman, 0);
  assert.equal(bd.valueAddedTaxFeeToman, 0);

  const zeroPriceApt = makeAppointment({ priceToman: 0, depositPaidToman: 0 });
  const zeroBd = resolveAppointmentFinancialBreakdown({
    appointment: zeroPriceApt,
    business: makeBusiness(),
    service: null,
  });
  assert.equal(zeroBd.totalServicePriceToman, 0);
  assert.equal(zeroBd.baseDepositToman, 0);

  const matchedService: Pick<ServiceItem, 'priceToman'> = { priceToman: 500_000 };
  const resolvedFromService = resolveAppointmentFinancialBreakdown({
    appointment: zeroPriceApt,
    business: makeBusiness({ depositPercent: 20 }),
    service: matchedService,
  });
  assert.equal(resolvedFromService.totalServicePriceToman, 500_000);
  assert.equal(resolvedFromService.baseDepositToman, 100_000);
  assert.equal(resolvedFromService.remainingInSalonToman, 400_000);
});

test('computePlatformAdminSummary matches sum of per-business dossiers with zero double-counting', () => {
  const bizA = makeBusiness({
    id: 'biz-real-a',
    slug: 'salon-a',
    name: 'سالن آیرا',
    depositPercent: 30,
  });
  const bizB = makeBusiness({
    id: 'biz-real-b',
    slug: 'barber-b',
    name: 'پیرایش امیرحسین',
    type: BusinessType.MenBarbershop,
    depositPercent: 20,
    approvalStatus: 'PENDING_REVIEW',
  });
  const sampleBiz = makeBusiness({ id: 'biz-1', slug: 'sample-1', name: 'نمونه' });
  const hiddenMahtab = makeBusiness({ id: 'biz-real-m', slug: 'mahtab', name: 'سالن مهتاب' });
  const rejectedBiz = makeBusiness({
    id: 'biz-real-rej',
    slug: 'rej-salon',
    name: 'سالن رد شده',
    approvalStatus: 'REJECTED',
  });

  const appointments: AppointmentItem[] = [
    makeAppointment({
      id: 'apt-r1',
      referenceCode: 'TT-101',
      businessId: 'biz-real-a',
      businessSlug: 'salon-a',
      businessName: 'سالن آیرا',
      priceToman: 1_000_000,
      depositPaidToman: 300_000,
      status: AppointmentStatus.Confirmed,
    }),
    // Duplicate by referenceCode — must be deduplicated!
    makeAppointment({
      id: 'apt-r1-dup',
      referenceCode: 'TT-101',
      businessId: 'biz-real-a',
      businessSlug: 'salon-a',
      businessName: 'سالن آیرا',
      priceToman: 1_000_000,
      depositPaidToman: 300_000,
      status: AppointmentStatus.Pending,
    }),
    // Cancelled booking — excluded from active booking totals & deposits
    makeAppointment({
      id: 'apt-r2-cancelled',
      referenceCode: 'TT-102',
      businessId: 'biz-real-a',
      businessSlug: 'salon-a',
      businessName: 'سالن آیرا',
      priceToman: 900_000,
      depositPaidToman: 270_000,
      status: AppointmentStatus.Cancelled,
    }),
    makeAppointment({
      id: 'apt-r3',
      referenceCode: 'TT-103',
      businessId: 'biz-real-b',
      businessSlug: 'barber-b',
      businessName: 'پیرایش امیرحسین',
      priceToman: 500_000,
      depositPaidToman: 100_000,
      status: AppointmentStatus.Completed,
    }),
    // Sample appointment — must be ignored
    makeAppointment({
      id: 'apt-1',
      referenceCode: 'TT-SAMPLE',
      businessId: 'biz-1',
      businessSlug: 'sample-1',
      businessName: 'نمونه',
      priceToman: 2_000_000,
      depositPaidToman: 600_000,
    }),
  ];

  const settlements: SettlementRequestItem[] = [
    {
      id: 'set-1',
      businessId: 'biz-real-a',
      businessName: 'سالن آیرا',
      ownerName: 'سارا احمدی',
      ownerPhone: '09121111111',
      amountToman: 200_000,
      commissionToman: 0,
      netPayoutToman: 200_000,
      shebaNumber: 'IR120170000000123456789012',
      status: 'PAID',
      createdAtJalali: '1405/09/04',
      paidTrackingCode: 'PAYA-111',
    },
  ];

  const orders: PaymentOrderItem[] = [
    {
      id: 'ord-1',
      businessId: 'biz-real-a',
      businessName: 'سالن آیرا',
      itemType: 'PLAN',
      itemId: 'plan-professional',
      itemTitle: 'پکیج حرفه‌ای',
      amountToman: 1_090_000,
      paymentMethod: 'ZIBAL',
      trackingCode: 'ZBL-1001',
      status: 'APPROVED',
      createdAtJalali: '1405/09/01',
    },
    {
      id: 'ord-2',
      businessId: 'biz-real-b',
      businessName: 'پیرایش امیرحسین',
      itemType: 'AD_PACKAGE',
      itemId: 'ad-home-1',
      itemTitle: 'بنر ویژه',
      amountToman: 450_000,
      paymentMethod: 'ZIBAL',
      trackingCode: 'ZBL-1002',
      status: 'PENDING',
      createdAtJalali: '1405/09/03',
    },
  ];

  const summary = computePlatformAdminSummary({
    businesses: [bizA, bizB, sampleBiz, hiddenMahtab, rejectedBiz],
    appointments,
    settlementRequests: settlements,
    paymentOrders: orders,
  });

  // Only the 2 real businesses remain
  assert.equal(summary.totalBusinesses, 2);
  assert.equal(summary.activeBusinesses, 1);
  assert.equal(summary.pendingBusinesses, 1);
  assert.equal(summary.businessDossiers.length, 2);

  // Exact balance: sum of rows === platform KPI totals
  const sumBookings = summary.businessDossiers.reduce((s, d) => s + d.bookingsCount, 0);
  const sumService = summary.businessDossiers.reduce((s, d) => s + d.totalServiceToman, 0);
  const sumDeposits = summary.businessDossiers.reduce((s, d) => s + d.totalDepositCollectedToman, 0);
  const sumPaid = summary.businessDossiers.reduce((s, d) => s + d.totalAlreadySettledToman, 0);
  const sumPending = summary.businessDossiers.reduce((s, d) => s + d.netPayableToman, 0);

  assert.equal(summary.totalBookings, 2);
  assert.equal(summary.totalBookings, sumBookings);
  assert.equal(summary.totalServiceVolumeToman, 1_500_000);
  assert.equal(summary.totalServiceVolumeToman, sumService);
  assert.equal(summary.totalOnlineDepositsToman, 400_000);
  assert.equal(summary.totalOnlineDepositsToman, sumDeposits);
  assert.equal(summary.totalPaidSettlementsToman, 200_000);
  assert.equal(summary.totalPaidSettlementsToman, sumPaid);
  assert.equal(summary.totalPendingPayableToman, 200_000);
  assert.equal(summary.totalPendingPayableToman, sumPending);

  // Zero double-counting check: paid Sheba settlements MUST NOT inflate platform revenue or turnover
  assert.equal(summary.platformNetRevenueToman, 1_090_000);
  // Gross online turnover includes active deposits (400k) + cancelled gateway deposit (270k) + approved orders (1,090k)
  assert.equal(summary.grossOnlineTurnoverToman, 400_000 + 270_000 + 1_090_000);
  assert.equal(summary.pendingOrdersToman, 450_000);
  assert.equal(summary.pendingOrdersCount, 1);

  // Individual dossier consistency check
  const dossierA = computeBusinessFinancialDossier({
    business: bizA,
    appointments,
    settlementRequests: settlements,
    paymentOrders: orders,
  });
  assert.equal(dossierA.bookingsCount, 1);
  assert.equal(dossierA.cancelledBookingsCount, 1);
  assert.equal(dossierA.totalDepositCollectedToman, 300_000);
  assert.equal(dossierA.totalAlreadySettledToman, 200_000);
  assert.equal(dossierA.netPayableToman, 100_000);
  assert.equal(dossierA.approvedSubscriptionToman, 1_090_000);
});

test('resolveBusinessSubscriptionQuotaStatus enforces 7-day countdown from profile completion AND 10-booking cap', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const startMs = 1_700_000_000_000;

  // Before profile completion (freeTrialStartedAtMs unset): full 7 days & 10 bookings remain
  const unstartedBiz = makeBusiness({
    freeTrialStartedAtMs: undefined,
    trialDaysRemaining: undefined,
  });
  const unstartedStatus = resolveBusinessSubscriptionQuotaStatus({
    business: unstartedBiz,
    appointments: [],
    nowMs: startMs + 20 * dayMs,
  });
  assert.equal(unstartedStatus.isFreeTrial, true);
  assert.equal(unstartedStatus.isTrialStarted, false);
  assert.equal(unstartedStatus.trialDaysRemaining, FREE_TRIAL_DAYS_QUOTA);
  assert.equal(unstartedStatus.remainingBookingsCount, FREE_TRIAL_BOOKING_QUOTA);
  assert.equal(unstartedStatus.isQuotaExhausted, false);

  // Day 5 after completion with 3 bookings: 2 days left & 7 bookings left (still active)
  const midTrialBiz = makeBusiness({
    freeTrialStartedAtMs: startMs,
    freeTrialDurationDays: 7,
  });
  const threeApts = [1, 2, 3].map((i) =>
    makeAppointment({ id: `apt-${i}`, referenceCode: `TT-${i}` })
  );
  const midStatus = resolveBusinessSubscriptionQuotaStatus({
    business: midTrialBiz,
    appointments: threeApts,
    nowMs: startMs + 5 * dayMs + 1000,
  });
  assert.equal(midStatus.isTrialStarted, true);
  assert.equal(midStatus.trialDaysRemaining, 2);
  assert.equal(midStatus.remainingBookingsCount, 7);
  assert.equal(midStatus.isTrialTimeExpired, false);
  assert.equal(midStatus.isQuotaExhausted, false);
  assert.equal(midStatus.isBookingPaused, false);

  // Day 8 after completion with only 2 bookings: time expired -> paused
  const expiredTimeStatus = resolveBusinessSubscriptionQuotaStatus({
    business: midTrialBiz,
    appointments: threeApts.slice(0, 2),
    nowMs: startMs + 7 * dayMs + 5000,
  });
  assert.equal(expiredTimeStatus.trialDaysRemaining, 0);
  assert.equal(expiredTimeStatus.remainingBookingsCount, 8);
  assert.equal(expiredTimeStatus.isTrialTimeExpired, true);
  assert.equal(expiredTimeStatus.trialEndReason, 'TIME_EXPIRED');
  assert.equal(expiredTimeStatus.isQuotaExhausted, true);
  assert.equal(expiredTimeStatus.isBookingPaused, true);

  // Day 2 after completion with 10 bookings: quota reached -> paused
  const tenApts = Array.from({ length: 10 }, (_, idx) =>
    makeAppointment({ id: `apt-q-${idx}`, referenceCode: `TQ-${idx}` })
  );
  const quotaReachedStatus = resolveBusinessSubscriptionQuotaStatus({
    business: midTrialBiz,
    appointments: tenApts,
    nowMs: startMs + 1 * dayMs,
  });
  assert.equal(quotaReachedStatus.trialDaysRemaining, 6);
  assert.equal(quotaReachedStatus.remainingBookingsCount, 0);
  assert.equal(quotaReachedStatus.isTrialTimeExpired, false);
  assert.equal(quotaReachedStatus.trialEndReason, 'QUOTA_REACHED');
  assert.equal(quotaReachedStatus.isQuotaExhausted, true);
  assert.equal(quotaReachedStatus.isBookingPaused, true);
});

test('pre-existing businesses count 7-day trial from rollout day (2026-12-12) while new registrations count from registration time', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const oldCreatedAtMs = FREE_TRIAL_POLICY_ROLLOUT_AT_MS - 15 * dayMs;
  const rolloutCheckNowMs = FREE_TRIAL_POLICY_ROLLOUT_AT_MS + 10 * 60 * 60 * 1000; // today 2026-12-12 midday

  // 1) Pre-existing business with old createdAtMs & previously expired/early freeTrialStartedAtMs gets 7 full days starting today
  const preExistingBiz = makeBusiness({
    createdAtMs: oldCreatedAtMs,
    freeTrialStartedAtMs: oldCreatedAtMs + 2 * dayMs,
  });
  const preExistingToday = resolveBusinessSubscriptionQuotaStatus({
    business: preExistingBiz,
    appointments: [],
    nowMs: rolloutCheckNowMs,
  });
  assert.equal(preExistingToday.isTrialStarted, true);
  assert.equal(preExistingToday.trialStartedAtMs, FREE_TRIAL_POLICY_ROLLOUT_AT_MS);
  assert.equal(preExistingToday.trialDaysRemaining, 7);
  assert.equal(preExistingToday.isTrialTimeExpired, false);
  assert.equal(preExistingToday.isBookingPaused, false);

  // Even without prior freeTrialStartedAtMs, createdAtMs < rollout starts the 7-day clock from today
  const preExistingWithoutStamp = makeBusiness({
    createdAtMs: oldCreatedAtMs,
    freeTrialStartedAtMs: undefined,
  });
  const preExistingNoStampStatus = resolveBusinessSubscriptionQuotaStatus({
    business: preExistingWithoutStamp,
    appointments: [],
    nowMs: FREE_TRIAL_POLICY_ROLLOUT_AT_MS + 6 * dayMs + 1000,
  });
  assert.equal(preExistingNoStampStatus.trialStartedAtMs, FREE_TRIAL_POLICY_ROLLOUT_AT_MS);
  assert.equal(preExistingNoStampStatus.trialDaysRemaining, 1);
  assert.equal(preExistingNoStampStatus.isTrialTimeExpired, false);

  const preExistingExpiredAfter7Days = resolveBusinessSubscriptionQuotaStatus({
    business: preExistingWithoutStamp,
    appointments: [],
    nowMs: FREE_TRIAL_POLICY_ROLLOUT_AT_MS + 7 * dayMs + 1000,
  });
  assert.equal(preExistingExpiredAfter7Days.trialDaysRemaining, 0);
  assert.equal(preExistingExpiredAfter7Days.isTrialTimeExpired, true);
  assert.equal(preExistingExpiredAfter7Days.isBookingPaused, true);

  // Also resolveInitialFreeTrialStartMs floors old createdAtMs to rollout date
  assert.equal(
    resolveInitialFreeTrialStartMs(oldCreatedAtMs, rolloutCheckNowMs),
    FREE_TRIAL_POLICY_ROLLOUT_AT_MS
  );

  // 2) Newly registered business on/after rollout day counts 7 days strictly from its own registration timestamp
  const newRegAtMs = FREE_TRIAL_POLICY_ROLLOUT_AT_MS + 2 * dayMs + 3_600_000;
  const newBiz = makeBusiness({
    createdAtMs: newRegAtMs,
    freeTrialStartedAtMs: newRegAtMs,
  });
  const newBizAtDay8FromRollout = resolveBusinessSubscriptionQuotaStatus({
    business: newBiz,
    appointments: [],
    nowMs: FREE_TRIAL_POLICY_ROLLOUT_AT_MS + 8 * dayMs, // day 6 of its own 7-day window
  });
  assert.equal(newBizAtDay8FromRollout.trialStartedAtMs, newRegAtMs);
  assert.equal(newBizAtDay8FromRollout.trialDaysRemaining, 2);
  assert.equal(newBizAtDay8FromRollout.isTrialTimeExpired, false);

  const newBizExpired = resolveBusinessSubscriptionQuotaStatus({
    business: newBiz,
    appointments: [],
    nowMs: newRegAtMs + 7 * dayMs + 1,
  });
  assert.equal(newBizExpired.trialDaysRemaining, 0);
  assert.equal(newBizExpired.isTrialTimeExpired, true);
});

test('active 7-day / 10-booking free trial unlocks stories, 3 specialists, 20 SMS, and workshops; expiry locks them', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const startMs = FREE_TRIAL_POLICY_ROLLOUT_AT_MS + dayMs;
  const trialBiz = makeBusiness({
    createdAtMs: startMs,
    freeTrialStartedAtMs: startMs,
    freeTrialDurationDays: 7,
    subscriptionPlan: 'شروع رایگان (۱۰ نوبت هدیه)',
    subscriptionStatus: SubscriptionStatus.Trial,
  });

  const activeStatus = resolveBusinessSubscriptionQuotaStatus({
    business: trialBiz,
    appointments: [],
    nowMs: startMs + 2 * dayMs,
  });
  assert.equal(activeStatus.isFreeTrial, true);
  assert.equal(activeStatus.isQuotaExhausted, false);
  assert.equal(activeStatus.canPublishStories, true);
  assert.equal(activeStatus.canUseWorkshops, true);
  assert.equal(activeStatus.staffLimitCount, FREE_TRIAL_STAFF_LIMIT);
  assert.equal(activeStatus.freeMarketingSmsMonthly, FREE_TRIAL_MARKETING_SMS_QUOTA);
  assert.equal(isWorkshopsAddonActive(trialBiz, startMs + 2 * dayMs), true);
  assert.equal(getWorkshopsAccessSource(trialBiz, startMs + 2 * dayMs), 'FREE_TRIAL');

  const expiredStatus = resolveBusinessSubscriptionQuotaStatus({
    business: trialBiz,
    appointments: [],
    nowMs: startMs + 8 * dayMs,
  });
  assert.equal(expiredStatus.isQuotaExhausted, true);
  assert.equal(expiredStatus.canPublishStories, false);
  assert.equal(expiredStatus.canUseWorkshops, false);
  assert.equal(expiredStatus.staffLimitCount, 1);
  assert.equal(expiredStatus.freeMarketingSmsMonthly, 0);
  assert.equal(isWorkshopsAddonActive(trialBiz, startMs + 8 * dayMs), false);
});

test('paid plan monthly booking quota counts ONLY appointments inside the current billing cycle and enforces plan features', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const trialStart = FREE_TRIAL_POLICY_ROLLOUT_AT_MS + dayMs;
  const planActivatedAt = trialStart + 5 * dayMs;

  // 10 appointments completed during the free trial before plan activation
  const oldTrialApts = Array.from({ length: 10 }, (_, idx) => ({
    ...makeAppointment({ id: `old-${idx}`, referenceCode: `OLD-${idx}` }),
    createdAtMs: trialStart + idx * 3600_000,
  }));
  // 2 new appointments created after buying BASIC plan
  const newCycleApts = [1, 2].map((idx) => ({
    ...makeAppointment({ id: `new-${idx}`, referenceCode: `NEW-${idx}` }),
    createdAtMs: planActivatedAt + idx * 3600_000,
  }));

  const basicBiz = makeBusiness({
    subscriptionPlan: 'plan-independent',
    subscriptionStatus: SubscriptionStatus.Active,
    planCycleStartedAtMs: planActivatedAt,
    planExpiresAtMs: planActivatedAt + 30 * dayMs,
  });

  const basicQuota = resolveBusinessSubscriptionQuotaStatus({
    business: basicBiz,
    appointments: [...oldTrialApts, ...newCycleApts],
    nowMs: planActivatedAt + 2 * dayMs,
  });
  assert.equal(basicQuota.isFreeTrial, false);
  assert.equal(basicQuota.quotaLimit, 50);
  // Only the 2 bookings in the current cycle count — NOT the 10 old trial bookings!
  assert.equal(basicQuota.usedBookingsCount, 2);
  assert.equal(basicQuota.remainingBookingsCount, 48);
  assert.equal(basicQuota.staffLimitCount, 1);
  assert.equal(basicQuota.canPublishStories, false);
  assert.equal(basicQuota.canUseWorkshops, false);
  assert.equal(basicQuota.freeMarketingSmsMonthly, 0);
  assert.equal(getRecommendedUpgradePackage(basicQuota, 'STAFF').id, 'plan-professional');
  assert.equal(getRecommendedUpgradePackage(basicQuota, 'WORKSHOPS').id, 'plan-vip-brand');

  const proBiz = makeBusiness({
    subscriptionPlan: 'plan-professional',
    subscriptionStatus: SubscriptionStatus.Active,
    planCycleStartedAtMs: planActivatedAt,
    planExpiresAtMs: planActivatedAt + 30 * dayMs,
  });
  const proQuota = resolveBusinessSubscriptionQuotaStatus({
    business: proBiz,
    appointments: [...oldTrialApts, ...newCycleApts],
    nowMs: planActivatedAt + 2 * dayMs,
  });
  assert.equal(proQuota.quotaLimit, 130);
  assert.equal(proQuota.usedBookingsCount, 2);
  assert.equal(proQuota.staffLimitCount, 3);
  assert.equal(proQuota.canPublishStories, true);
  assert.equal(proQuota.freeMarketingSmsMonthly, 100);
  assert.equal(proQuota.adDiscountPercent, 15);
  assert.equal(getRecommendedUpgradePackage(proQuota, 'STAFF').id, 'plan-vip-brand');
});

test('dual-wallet SMS deduction consumes cycle gift SMS first, then purchased extraSmsBalance, and preserves extra balance on renewal', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const nowMs = FREE_TRIAL_POLICY_ROLLOUT_AT_MS + 10 * dayMs;
  const proBiz = makeBusiness({
    subscriptionPlan: 'plan-professional',
    subscriptionStatus: SubscriptionStatus.Active,
    planCycleStartedAtMs: nowMs - dayMs,
    planExpiresAtMs: nowMs + 29 * dayMs,
    planSmsUsedInCycle: 85,
    extraSmsBalance: 200,
    smsSentCount: 85,
  });

  const initial = resolveBusinessSmsQuotaStatus({ business: proBiz, nowMs });
  assert.equal(initial.planSmsQuota, 100);
  assert.equal(initial.planSmsRemaining, 15);
  assert.equal(initial.extraSmsBalance, 200);
  assert.equal(initial.remainingSms, 215);

  // Send 25 SMS: should deduct 15 from monthly gift and 10 from purchased pack
  const res = computeSmsDeduction({ business: proBiz, recipientCount: 25, nowMs });
  assert.equal(res.ok, true);
  assert.equal(res.deductedFromPlan, 15);
  assert.equal(res.deductedFromExtra, 10);
  assert.equal(res.nextPlanSmsUsedInCycle, 100);
  assert.equal(res.nextExtraSmsBalance, 190);
  assert.equal(res.nextSmsSentCount, 110);
  assert.equal(res.remainingAfter, 190);

  // Attempting to send more than remaining balance (195 > 190) fails cleanly
  const overLimit = computeSmsDeduction({
    business: {
      ...proBiz,
      planSmsUsedInCycle: res.nextPlanSmsUsedInCycle,
      extraSmsBalance: res.nextExtraSmsBalance,
      smsSentCount: res.nextSmsSentCount,
    },
    recipientCount: 195,
    nowMs,
  });
  assert.equal(overLimit.ok, false);
  assert.equal(overLimit.remainingBefore, 190);

  // Canonical SMS pack lookup returns authoritative 100 / 200 / 500 packages
  assert.equal(TIMETO_SMS_PACKAGES.length, 3);
  assert.equal(resolveCanonicalSmsPackage({ itemId: 'sms-pack-100' }).priceToman, 99_000);
  assert.equal(resolveCanonicalSmsPackage({ itemId: 'sms-pack-200' }).smsCount, 200);
  assert.equal(resolveCanonicalSmsPackage({ itemId: 'sms-pack-500' }).priceToman, 390_000);
});



