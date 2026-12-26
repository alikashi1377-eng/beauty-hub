import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as panelLogic from './panelBusinessLogic';
import {
  computeNextBusinessMetaForOrder,
  normalizeIranPhone11,
  mergeBusinessCustomersList,
  filterActiveBusinessNotices,
  resolveOnboardingGateState,
  calculateCancellationRefundForAppointment,
  formatAppointmentCancellationPolicySummary,
  shouldAllowAuthModalOpen,
  canCustomerUpgradeToBusiness,
  buildSalonBookingTargetUrl,
  resolveInitialBookingStep,
  computeBusinessDashboardOverview,
  sortPendingQueueForOwner,
  sortTodayAppointmentsForOwner,
  resolveMergedBusinessApprovalStatus,
  isBusinessPubliclyVisible,
  normalizeAdminSearchText,
  buildAdminExecutiveMetrics,
  rankAdminDossiersByMetric,
  filterAndSortAdminBookings,
  buildAdminBusinessesOverview,
  filterAndSortAdminBusinesses,
  resolveAdminBusinessGrantDecision,
  buildAdminNavBadges,
  resolveAdminMobileActiveNav,
  filterAdminUsers,
  filterAndSortAdminSupportTickets,
  buildAdminReportsBreakdown,
  serializeAdminReportsCsv,
  buildUnifiedSalonCustomers,
  upsertCustomerOnManualBooking,
} from './panelBusinessLogic.ts';

describe('Zibal Business Order Fulfillment (computeNextBusinessMetaForOrder)', () => {
  it('credits extraSmsBalance and emits confirmation notice for sms_pack', () => {
    const res = computeNextBusinessMetaForOrder(
      { extraSmsBalance: 15 },
      {
        orderId: 'ORD-SMS-100',
        businessId: 'biz-1',
        businessName: 'سالن ارکیده',
        purpose: 'sms_pack',
        amountToman: 95000,
        smsCount: 100,
        refNumber: '987654',
      },
      '2026-05-01T10:00:00Z'
    );

    assert.equal(res.alreadyFulfilled, false);
    assert.equal(res.nextExtraJson.extraSmsBalance, 115);
    assert.ok(res.notice);
    assert.equal(res.notice?.targetBusinessId, 'biz-1');
    assert.ok(res.notice?.title.includes('پیامک'));
    assert.deepEqual(res.nextExtraJson.fulfilledOrderIds, ['ORD-SMS-100']);
  });

  it('is idempotent on repeated verification and does NOT double-credit SMS', () => {
    const first = computeNextBusinessMetaForOrder(
      { extraSmsBalance: 0 },
      {
        orderId: 'ORD-SMS-200',
        businessId: 'biz-1',
        businessName: 'سالن ارکیده',
        purpose: 'sms_pack',
        amountToman: 95000,
        smsCount: 100,
      }
    );

    const second = computeNextBusinessMetaForOrder(first.nextExtraJson, {
      orderId: 'ORD-SMS-200',
      businessId: 'biz-1',
      businessName: 'سالن ارکیده',
      purpose: 'sms_pack',
      amountToman: 95000,
      smsCount: 100,
    });

    assert.equal(second.alreadyFulfilled, true);
    assert.equal(second.nextExtraJson.extraSmsBalance, 100);
    assert.equal(second.notice, null);
  });

  it('activates subscription_plan (Pro/VIP), unlocks included SMS, and emits notice', () => {
    const res = computeNextBusinessMetaForOrder(
      { extraSmsBalance: 10, subscriptionPlan: 'basic' },
      {
        orderId: 'ORD-PLAN-VIP',
        businessId: 'biz-2',
        businessName: 'کلینیک روژا',
        purpose: 'subscription_plan',
        amountToman: 990000,
        targetPlanId: 'vip',
        planIncludedSms: 200,
        packageTitle: 'پلن VIP طلایی',
      }
    );

    assert.equal(res.alreadyFulfilled, false);
    assert.equal(res.nextExtraJson.subscriptionPlan, 'vip');
    assert.equal(res.nextExtraJson.subscriptionStatus, 'ACTIVE');
    // اعتبار شارژ خریداری‌شده بدون انقضا حفظ می‌شود و سهمیه هدیه ماهانه جداگانه بازنشانی می‌گردد
    assert.equal(res.nextExtraJson.extraSmsBalance, 10);
    assert.equal(res.nextExtraJson.planSmsUsedInCycle, 0);
    assert.equal(typeof res.nextExtraJson.planCycleStartedAtMs, 'number');
    assert.ok(res.notice?.title.includes('VIP'));
  });

  it('activates ad_package with isSponsored and durationDays', () => {
    const res = computeNextBusinessMetaForOrder(
      {},
      {
        orderId: 'ORD-AD-7',
        businessId: 'biz-3',
        businessName: 'اسپا آرامش',
        purpose: 'ad_package',
        amountToman: 450000,
        adPlacement: 'HERO_SPOTLIGHT',
        durationDays: 14,
      }
    );

    assert.equal(res.alreadyFulfilled, false);
    assert.equal(res.nextExtraJson.isSponsored, true);
    assert.equal(res.nextExtraJson.adPlacement, 'HERO_SPOTLIGHT');
    assert.equal(res.nextExtraJson.adDurationDays, 14);
    assert.ok(res.notice);
  });
});

describe('Customer Directory Merging & Phone Normalization', () => {
  it('normalizes Persian/Arabic digits and +98 formats into 11-digit 09xxxxxxxxx', () => {
    assert.equal(normalizeIranPhone11('۰۹۱۳۱۲۳۴۵۶۷'), '09131234567');
    assert.equal(normalizeIranPhone11('+98 912 345 6789'), '09123456789');
    assert.equal(normalizeIranPhone11('9139998877'), '09139998877');
  });

  it('prefers full 11-digit customerPhone over masked phone and accumulates repeat visits/spend', () => {
    const merged = mergeBusinessCustomersList(
      [
        {
          id: 'cust-manual-1',
          businessId: 'biz-1',
          fullName: 'مریم رضایی',
          phone: '09131112233',
          tags: ['VIP'],
          totalVisits: 1,
          totalSpentToman: 300000,
          createdAtJalali: '۱۴۰۵/۰۱/۱۰',
        },
      ],
      [
        {
          id: 'apt-1',
          businessId: 'biz-1',
          customerName: 'مریم رضایی',
          customerPhone: '09131112233',
          customerPhoneMasked: '0913***2233',
          specialistName: 'سارا',
          dateJalali: '۱۴۰۵/۰۱/۱۵',
          priceToman: 400000,
          status: 'CONFIRMED',
        },
        {
          id: 'apt-2',
          businessId: 'biz-1',
          customerName: 'مریم رضایی',
          customerPhone: '09131112233',
          customerPhoneMasked: '0913***2233',
          specialistName: 'سارا',
          dateJalali: '۱۴۰۵/۰۱/۲۰',
          priceToman: 500000,
          status: 'COMPLETED',
        },
        {
          id: 'apt-3',
          businessId: 'biz-1',
          customerName: 'نگار کریمی',
          customerPhone: '09128887766',
          customerPhoneMasked: '0912***7766',
          dateJalali: '۱۴۰۵/۰۱/۲۱',
          priceToman: 250000,
          status: 'CONFIRMED',
        },
        {
          id: 'apt-4',
          businessId: 'biz-1',
          customerName: 'نگار کریمی',
          customerPhone: '09128887766',
          customerPhoneMasked: '0912***7766',
          dateJalali: '۱۴۰۵/۰۱/۲۲',
          priceToman: 250000,
          status: 'CANCELLED',
        },
      ],
      'biz-1'
    );

    assert.equal(merged.length, 2);
    const maryam = merged.find((c) => c.fullName === 'مریم رضایی');
    assert.ok(maryam);
    assert.equal(maryam?.phone, '09131112233');
    assert.equal(maryam?.totalVisits, 2);
    assert.equal(maryam?.totalSpentToman, 900000);

    const negar = merged.find((c) => c.fullName === 'نگار کریمی');
    assert.ok(negar);
    assert.equal(negar?.phone, '09128887766');
    assert.equal(negar?.totalVisits, 1); // CANCELLED visit not counted
    assert.equal(negar?.totalSpentToman, 250000);
  });
});

describe('Business Notices Read-State Filtering', () => {
  it('hides notices read on server OR dismissed locally and filters by targetBusinessId', () => {
    const notices = [
      { id: 'n-1', targetBusinessId: 'ALL', readByBusinessIds: [] },
      { id: 'n-2', targetBusinessId: 'biz-1', readByBusinessIds: ['biz-1'] },
      { id: 'n-3', targetBusinessId: 'biz-1', readByBusinessIds: [] },
      { id: 'n-4', targetBusinessId: 'biz-2', readByBusinessIds: [] },
    ];

    const active = filterActiveBusinessNotices(
      notices,
      'biz-1',
      new Set(['n-3'])
    );

    assert.deepEqual(
      active.map((n) => n.id),
      ['n-1']
    );
  });
});

describe('Onboarding Refresh Flash Guard (resolveOnboardingGateState)', () => {
  it('never flashes onboarding while initial data is loading', () => {
    assert.equal(
      resolveOnboardingGateState({
        isLoadingInitialData: true,
        isReadyForPublicShowcase: false,
        wasCachedReady: false,
        hasServicesLoaded: false,
      }),
      'loading'
    );
    assert.equal(
      resolveOnboardingGateState({
        isLoadingInitialData: true,
        isReadyForPublicShowcase: false,
        wasCachedReady: true,
        hasServicesLoaded: false,
      }),
      'dashboard'
    );
  });

  it('shows onboarding only after initial load completes for truly incomplete businesses', () => {
    assert.equal(
      resolveOnboardingGateState({
        isLoadingInitialData: false,
        isReadyForPublicShowcase: false,
        wasCachedReady: false,
        hasServicesLoaded: false,
      }),
      'onboarding'
    );
    assert.equal(
      resolveOnboardingGateState({
        isLoadingInitialData: false,
        isReadyForPublicShowcase: true,
        wasCachedReady: false,
        hasServicesLoaded: true,
      }),
      'dashboard'
    );
  });
});

describe('Cancellation Deposit Refund Computation', () => {
  it('refunds 100% of deposit to customer wallet when owner cancels', () => {
    const res = calculateCancellationRefundForAppointment({
      depositPaidToman: 120000,
      cancelledByRole: 'BUSINESS_OWNER',
      isLateCustomerCancel: true,
      lateCancellationPenaltyPercent: 50,
    });
    assert.equal(res.refundToCustomerWalletToman, 120000);
    assert.equal(res.salonPenaltyCreditToman, 0);
  });

  it('refunds 100% of deposit when customer cancels within free window', () => {
    const res = calculateCancellationRefundForAppointment({
      depositPaidToman: 150000,
      cancelledByRole: 'CUSTOMER',
      isLateCustomerCancel: false,
      lateCancellationPenaltyPercent: 50,
    });
    assert.equal(res.refundToCustomerWalletToman, 150000);
    assert.equal(res.salonPenaltyCreditToman, 0);
  });

  it('applies salon late-cancellation penalty % and refunds remaining balance to customer wallet', () => {
    const res = calculateCancellationRefundForAppointment({
      depositPaidToman: 200000,
      cancelledByRole: 'CUSTOMER',
      isLateCustomerCancel: true,
      lateCancellationPenaltyPercent: 30,
    });
    assert.equal(res.salonPenaltyCreditToman, 60000);
    assert.equal(res.refundToCustomerWalletToman, 140000);
  });

  it('respects explicit customRefundAmountToman clamped to deposit', () => {
    const res = calculateCancellationRefundForAppointment({
      depositPaidToman: 120000,
      cancelledByRole: 'BUSINESS_OWNER',
      customRefundAmountToman: 100000,
    });
    assert.equal(res.refundToCustomerWalletToman, 100000);
    assert.equal(res.salonPenaltyCreditToman, 20000);
  });

  it('resolveAppointmentCancellationRefund returns 0 for unpaid manual bookings and computes real late penalty from appointment timestamp', () => {
    const resolver = (
      panelLogic as unknown as {
        resolveAppointmentCancellationRefund?: (params: {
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
        }) => {
          actualPaidDepositToman: number;
          isLateCustomerCancel: boolean;
          refundToCustomerWalletToman: number;
          salonPenaltyCreditToman: number;
        };
      }
    ).resolveAppointmentCancellationRefund;

    assert.equal(typeof resolver, 'function', 'resolveAppointmentCancellationRefund must exist');

    // 1. Manual appointment with 0 deposit MUST refund 0 (never fabricate price * depositPercent)
    const manualZero = resolver!({
      bookingSource: 'MANUAL',
      depositPaidToman: 0,
      priceToman: 1_000_000,
      depositPercent: 30,
      cancelledByRole: 'BUSINESS_OWNER',
    });
    assert.equal(manualZero.actualPaidDepositToman, 0);
    assert.equal(manualZero.refundToCustomerWalletToman, 0);

    // 2. Online 0-deposit / 100%-discount booking MUST refund 0
    const onlineZero = resolver!({
      bookingSource: 'ONLINE',
      depositPaidToman: 0,
      priceToman: 800_000,
      depositPercent: 25,
      cancelledByRole: 'CUSTOMER',
    });
    assert.equal(onlineZero.refundToCustomerWalletToman, 0);

    // 3. Customer cancelling 2h before appointment when deadline is 24h & penalty 50% -> late penalty enforced (ignores forged customRefundAmountToman!)
    const nowMs = Date.parse('2026-12-26T10:00:00.000Z');
    const lateCancel = resolver!({
      bookingSource: 'ONLINE',
      depositPaidToman: 200_000,
      priceToman: 1_000_000,
      depositPercent: 20,
      cancelledByRole: 'CUSTOMER',
      appointmentAtMs: nowMs + 2 * 3_600_000,
      nowMs,
      cancellationDeadlineHours: 24,
      lateCancellationPenaltyPercent: 50,
      customRefundAmountToman: 200_000,
    });
    assert.equal(lateCancel.isLateCustomerCancel, true);
    assert.equal(lateCancel.refundToCustomerWalletToman, 100_000);
    assert.equal(lateCancel.salonPenaltyCreditToman, 100_000);

    // 4. Customer cancelling 30h before appointment when deadline is 24h -> 100% refund
    const timelyCancel = resolver!({
      bookingSource: 'ONLINE',
      depositPaidToman: 200_000,
      cancelledByRole: 'CUSTOMER',
      appointmentAtMs: nowMs + 30 * 3_600_000,
      nowMs,
      cancellationDeadlineHours: 24,
      lateCancellationPenaltyPercent: 50,
    });
    assert.equal(timelyCancel.isLateCustomerCancel, false);
    assert.equal(timelyCancel.refundToCustomerWalletToman, 200_000);
    assert.equal(timelyCancel.salonPenaltyCreditToman, 0);
  });
});

describe('Appointment Summary Card Cancellation Policy Formatting', () => {
  it('shows full deposit to salon when lateCancellationPenaltyPercent is 100%', () => {
    const policy = formatAppointmentCancellationPolicySummary(24, 100);
    assert.equal(policy.deadlineHours, 24);
    assert.equal(policy.latePenaltyPercent, 100);
    assert.equal(policy.refundPercentOnLateCancel, 0);
    assert.ok(policy.summaryText.includes('کل بیعانه (۱۰۰٪)'));
    assert.ok(!policy.summaryText.includes('۵۰٪'));
    assert.ok(policy.lateCancelShortLabel.includes('کل بیعانه (۱۰۰٪)'));
  });

  it('preserves explicit 0% penalty without falling back to default', () => {
    const policy = formatAppointmentCancellationPolicySummary(12, 0);
    assert.equal(policy.deadlineHours, 12);
    assert.equal(policy.latePenaltyPercent, 0);
    assert.equal(policy.refundPercentOnLateCancel, 100);
    assert.ok(policy.summaryText.includes('بدون جریمه'));
  });

  it('formats partial penalty accurately (e.g. 30% salon / 70% wallet refund)', () => {
    const policy = formatAppointmentCancellationPolicySummary(6, 30);
    assert.equal(policy.deadlineHours, 6);
    assert.equal(policy.latePenaltyPercent, 30);
    assert.equal(policy.refundPercentOnLateCancel, 70);
    assert.ok(policy.summaryText.includes('۳۰٪'));
    assert.ok(policy.summaryText.includes('۷۰٪'));
  });

  it('uses salon-settings-aligned defaults (24h, 30%) when undefined', () => {
    const policy = formatAppointmentCancellationPolicySummary(undefined, undefined);
    assert.equal(policy.deadlineHours, 24);
    assert.equal(policy.latePenaltyPercent, 30);
  });
});

describe('Logged-in Auth Modal Guard (shouldAllowAuthModalOpen)', () => {
  it('allows opening login/register modal for guest users', () => {
    assert.equal(
      shouldAllowAuthModalOpen({ authUser: null, initialScreen: 'LOGIN' }),
      true
    );
    assert.equal(
      shouldAllowAuthModalOpen({
        authUser: null,
        initialScreen: 'REGISTER_STEP_1_PHONE',
      }),
      true
    );
  });

  it('blocks login and registration popups for already logged-in customers', () => {
    const customer = { roles: ['CUSTOMER'] };
    assert.equal(
      shouldAllowAuthModalOpen({ authUser: customer, initialScreen: 'LOGIN' }),
      false
    );
    assert.equal(
      shouldAllowAuthModalOpen({
        authUser: customer,
        initialScreen: 'REGISTER_STEP_1_PHONE',
      }),
      false
    );
    assert.equal(
      shouldAllowAuthModalOpen({
        authUser: customer,
        initialScreen: 'ROLE_PICKER',
      }),
      false
    );
  });

  it('allows logged-in customer WITHOUT a salon to upgrade via REGISTER_STEP_4_SALON only', () => {
    const customer = { roles: ['CUSTOMER'] };
    assert.equal(
      shouldAllowAuthModalOpen({
        authUser: customer,
        currentBusiness: null,
        initialScreen: 'REGISTER_STEP_4_SALON',
      }),
      true
    );
  });

  it('blocks ALL auth popups including REGISTER_STEP_4_SALON for existing business owners', () => {
    const owner = { roles: ['CUSTOMER', 'BUSINESS_OWNER'] };
    assert.equal(
      shouldAllowAuthModalOpen({
        authUser: owner,
        currentBusiness: { isSampleShowcase: false },
        initialScreen: 'REGISTER_STEP_4_SALON',
      }),
      false
    );
    assert.equal(
      shouldAllowAuthModalOpen({
        authUser: owner,
        currentBusiness: { isSampleShowcase: false },
        initialScreen: 'LOGIN',
      }),
      false
    );
  });

  it('keeps an already-open auth/registration modal alive mid-flow when authUser updates during OTP or upgrade', () => {
    const newlyVerifiedUser = { roles: ['CUSTOMER'] };
    assert.equal(
      shouldAllowAuthModalOpen({
        authUser: newlyVerifiedUser,
        currentBusiness: null,
        initialScreen: 'REGISTER_STEP_1_PHONE',
        isActiveSessionInProgress: true,
      }),
      true
    );
    const newlyUpgradedOwner = { roles: ['CUSTOMER', 'BUSINESS_OWNER'] };
    assert.equal(
      shouldAllowAuthModalOpen({
        authUser: newlyUpgradedOwner,
        currentBusiness: { isSampleShowcase: false },
        initialScreen: 'REGISTER_STEP_4_SALON',
        isActiveSessionInProgress: true,
      }),
      true
    );
  });

  it('identifies regular customers eligible to register a salon or independent specialist profile', () => {
    assert.equal(
      canCustomerUpgradeToBusiness({
        authUser: { phone: '09135556677', roles: ['CUSTOMER'] },
        ownedBusinessId: null,
        businesses: [
          { id: 'biz-real-1', isSampleShowcase: false, ownerPhone: '09131112233' },
        ],
      }),
      true
    );
    assert.equal(
      canCustomerUpgradeToBusiness({
        authUser: { phone: '09131112233', roles: ['CUSTOMER', 'BUSINESS_OWNER'] },
        ownedBusinessId: 'biz-real-1',
        businesses: [],
      }),
      false
    );
    assert.equal(
      canCustomerUpgradeToBusiness({
        authUser: { phone: '09131112233', roles: ['CUSTOMER'] },
        ownedBusinessId: null,
        businesses: [
          { id: 'biz-real-1', isSampleShowcase: false, ownerPhone: '۰۹۱۳۱۱۱۲۲۳۳' },
        ],
      }),
      false
    );
    assert.equal(
      canCustomerUpgradeToBusiness({
        authUser: {
          phone: '09138201042',
          roles: ['CUSTOMER', 'PLATFORM_ADMIN'],
          isPlatformAdmin: true,
        },
        ownedBusinessId: null,
        businesses: [],
      }),
      false
    );
    assert.equal(
      canCustomerUpgradeToBusiness({
        authUser: null,
        ownedBusinessId: null,
        businesses: [],
      }),
      false
    );
  });
});

describe('Salon Profile to Booking Step-Skip Handoff', () => {
  it('links to base booking URL when no services are preselected', () => {
    assert.equal(
      buildSalonBookingTargetUrl({
        businessSlug: 'ayra-laser',
        selectedServiceIds: [],
        specialistsCount: 2,
      }),
      '/me/book/ayra-laser'
    );
  });

  it('skips Step 1 and targets Specialist (step=2) when services are selected and salon has multiple specialists', () => {
    const url = buildSalonBookingTargetUrl({
      businessSlug: 'ayra-laser',
      selectedServiceIds: ['srv-1', 'srv-2'],
      selectedAddonKeys: ['srv-1::addon-1'],
      specialistsCount: 3,
    });
    const parsed = new URL(url, 'http://localhost');
    assert.equal(parsed.pathname, '/me/book/ayra-laser');
    assert.equal(parsed.searchParams.get('service'), 'srv-1');
    assert.equal(parsed.searchParams.get('services'), 'srv-1,srv-2');
    assert.equal(parsed.searchParams.get('addons'), 'srv-1::addon-1');
    assert.equal(parsed.searchParams.get('step'), '2');
  });

  it('skips straight to Time (step=3) when services are selected and salon has 0 or 1 specialist', () => {
    const url = buildSalonBookingTargetUrl({
      businessSlug: 'barber-solo',
      selectedServiceIds: ['srv-cut'],
      specialistsCount: 1,
    });
    const parsed = new URL(url, 'http://localhost');
    assert.equal(parsed.searchParams.get('step'), '3');
  });

  it('resolves initial booking step automatically past Step 1 when preselected services exist even without explicit step param', () => {
    assert.equal(
      resolveInitialBookingStep({
        stepParam: null,
        hasPreselectedServices: true,
        specialistsCount: 2,
      }),
      2
    );
    assert.equal(
      resolveInitialBookingStep({
        stepParam: null,
        hasPreselectedServices: true,
        specialistsCount: 1,
      }),
      3
    );
    assert.equal(
      resolveInitialBookingStep({
        stepParam: '1',
        hasPreselectedServices: true,
        specialistsCount: 2,
      }),
      1
    );
    assert.equal(
      resolveInitialBookingStep({
        stepParam: null,
        hasPreselectedServices: false,
        specialistsCount: 2,
      }),
      1
    );
  });
});

describe('Business Dashboard Overview Aggregation (computeBusinessDashboardOverview)', () => {
  it('filters strictly today non-cancelled appointments chronologically and separates future bookings', () => {
    const nowMs = Date.now();
    const res = computeBusinessDashboardOverview({
      business: { id: 'biz-1', slug: 'salon-one', name: 'سالن یک' },
      todayJalali: '۱۴۰۵/۰۹/۱۱',
      nowMs,
      customers: [],
      dailyIncomeLogs: [],
      appointments: [
        {
          id: 'apt-late',
          businessId: 'biz-1',
          customerName: 'سارا',
          customerPhone: '09131110001',
          serviceTitle: 'رنگ مو',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۶:۳۰',
          priceToman: 500000,
          depositPaidToman: 100000,
          status: 'CONFIRMED',
        },
        {
          id: 'apt-early',
          businessId: 'biz-1',
          customerName: 'مریم',
          customerPhone: '09131110002',
          serviceTitle: 'کوتاهی',
          dateJalali: '1405/9/11',
          timeSlot: '09:30',
          priceToman: 300000,
          depositPaidToman: 60000,
          status: 'COMPLETED',
          inPersonSettled: true,
          inPersonSettledAmountToman: 240000,
        },
        {
          id: 'apt-cancel-today',
          businessId: 'biz-1',
          customerName: 'نگار',
          customerPhone: '09131110003',
          serviceTitle: 'مانیکور',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۲:۰۰',
          priceToman: 200000,
          status: 'CANCELLED',
        },
        {
          id: 'apt-tomorrow',
          businessId: 'biz-1',
          customerName: 'زهرا',
          customerPhone: '09131110004',
          serviceTitle: 'فیشال',
          dateJalali: '۱۴۰۵/۰۹/۱۲',
          timeSlot: '۱۱:۰۰',
          priceToman: 400000,
          depositPaidToman: 80000,
          status: 'CONFIRMED',
        },
        {
          id: 'apt-other-salon',
          businessId: 'biz-other',
          customerName: 'مشتری سالن دیگر',
          customerPhone: '09139999999',
          serviceTitle: 'کوتاهی',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۰:۰۰',
          priceToman: 200000,
          status: 'CONFIRMED',
        },
      ],
    });

    assert.equal(res.todayTotalCount, 2);
    assert.deepEqual(
      res.todayAppointments.map((a) => a.id),
      ['apt-early', 'apt-late']
    );
    assert.equal(res.todayCancelledCount, 1);
    assert.equal(res.todayConfirmedCount, 1);
    assert.equal(res.todayCompletedCount, 1);
    assert.equal(res.upcomingFutureDaysCount, 1);
    // Today revenue = 100k deposit + 60k deposit + 240k unlogged in-person = 400k
    assert.equal(res.todayRevenueToman, 400000);
    // Total revenue adds tomorrow's 80k deposit = 480k
    assert.equal(res.totalRevenueToman, 480000);
  });

  it('sorts pending approvals with overdue SLA (+30m) first, then earliest slot, and handles >10 volume accurately', () => {
    const nowMs = 1_760_000_000_000;
    const appointments = Array.from({ length: 14 }, (_, idx) => ({
      id: `apt-bulk-${idx + 1}`,
      businessId: 'biz-1',
      customerName: `مراجع ${idx + 1}`,
      customerPhone: `091300000${String(idx + 10).slice(-2)}`,
      serviceTitle: 'اصلاح و استایل',
      dateJalali: '۱۴۰۵/۰۹/۱۱',
      timeSlot: `${String(9 + Math.floor(idx / 2)).padStart(2, '0')}:${idx % 2 === 0 ? '00' : '30'}`,
      priceToman: 250000,
      status: idx < 11 ? 'PENDING' : 'CONFIRMED',
      createdAtMs:
        idx === 5 || idx === 9
          ? nowMs - 45 * 60 * 1000 // overdue SLA
          : nowMs - 10 * 60 * 1000,
    }));

    const res = computeBusinessDashboardOverview({
      business: { id: 'biz-1', slug: 'salon-one', name: 'سالن یک' },
      todayJalali: '۱۴۰۵/۰۹/۱۱',
      nowMs,
      customers: [],
      dailyIncomeLogs: [],
      appointments,
    });

    assert.equal(res.todayTotalCount, 14);
    assert.equal(res.pendingCount, 11);
    assert.equal(res.overduePendingCount, 2);
    // The 2 overdue SLA items must bubble to top of pending queue
    assert.deepEqual(
      res.pendingAppointments.slice(0, 2).map((a) => a.id),
      ['apt-bulk-6', 'apt-bulk-10']
    );
  });

  it('sorts today appointments with upcoming slots on top and passed/completed slots below', () => {
    // Current time: 14:30 (870 minutes)
    const nowMinutes = 14 * 60 + 30;
    const sorted = sortTodayAppointmentsForOwner(
      [
        {
          id: 'passed-done',
          businessId: 'biz-1',
          customerName: 'مشتری ۱',
          serviceTitle: 'ناخن',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۰۹:۰۰',
          priceToman: 300000,
          status: 'COMPLETED',
          inPersonSettled: true,
        },
        {
          id: 'passed-unsettled',
          businessId: 'biz-1',
          customerName: 'مشتری ۲',
          serviceTitle: 'رنگ مو',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۳:۰۰',
          priceToman: 500000,
          status: 'CONFIRMED',
        },
        {
          id: 'upcoming-late',
          businessId: 'biz-1',
          customerName: 'مشتری ۳',
          serviceTitle: 'فیشال',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۸:۰۰',
          priceToman: 400000,
          status: 'CONFIRMED',
        },
        {
          id: 'upcoming-next',
          businessId: 'biz-1',
          customerName: 'مشتری ۴',
          serviceTitle: 'لیزر',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۵:۰۰',
          priceToman: 450000,
          status: 'CONFIRMED',
        },
        {
          id: 'upcoming-pending',
          businessId: 'biz-1',
          customerName: 'مشتری ۵',
          serviceTitle: 'اصلاح',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۶:۳۰',
          priceToman: 250000,
          status: 'PENDING',
        },
      ],
      nowMinutes
    );

    assert.deepEqual(
      sorted.upcoming.map((a) => a.id),
      ['upcoming-next', 'upcoming-pending', 'upcoming-late']
    );
    assert.deepEqual(
      sorted.passed.map((a) => a.id),
      ['passed-unsettled', 'passed-done']
    );
    assert.equal(sorted.nextUpId, 'upcoming-next');
  });

  it('pushes expired pending appointments below actionable pending requests', () => {
    const nowMs = 1_760_000_000_000;
    const sorted = sortPendingQueueForOwner(
      [
        {
          id: 'pending-expired-today',
          businessId: 'biz-1',
          customerName: 'گذشته امروز',
          serviceTitle: 'ناخن',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۰:۰۰',
          priceToman: 300000,
          status: 'PENDING',
          createdAtMs: nowMs - 60 * 60 * 1000,
        },
        {
          id: 'pending-future',
          businessId: 'biz-1',
          customerName: 'فردا',
          serviceTitle: 'لیزر',
          dateJalali: '۱۴۰۵/۰۹/۱۲',
          timeSlot: '۱۱:۰۰',
          priceToman: 500000,
          status: 'PENDING',
          createdAtMs: nowMs - 10 * 60 * 1000,
        },
        {
          id: 'pending-upcoming-today',
          businessId: 'biz-1',
          customerName: 'امروز عصر',
          serviceTitle: 'فیشال',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۷:۰۰',
          priceToman: 400000,
          status: 'PENDING',
          createdAtMs: nowMs - 5 * 60 * 1000,
        },
      ],
      '1405/09/11',
      14 * 60,
      nowMs
    );

    assert.deepEqual(
      sorted.actionable.map((a) => a.id),
      ['pending-upcoming-today', 'pending-future']
    );
    assert.deepEqual(
      sorted.expired.map((a) => a.id),
      ['pending-expired-today']
    );
  });

  it('deduplicates manual + online customers accurately and ignores foreign/unowned customer rows', () => {
    const res = computeBusinessDashboardOverview({
      business: { id: 'biz-1', slug: 'salon-one', name: 'سالن یک' },
      todayJalali: '۱۴۰۵/۰۹/۱۱',
      dailyIncomeLogs: [
        {
          id: 'log-1',
          businessId: 'biz-1',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          amountToman: 240000,
          appointmentId: 'apt-logged',
        },
      ],
      customers: [
        // Valid manual customer (5 visits -> gold)
        {
          id: 'c-1',
          businessId: 'biz-1',
          fullName: 'نیلوفر احمدی',
          phone: '۰۹۱۳۱۲۳۴۵۶۷',
          totalVisits: 5,
        },
        // Valid manual customer (3 visits -> silver)
        {
          id: 'c-2',
          businessId: 'biz-1',
          fullName: 'الهام نوری',
          phone: '09137654321',
          totalVisits: 3,
        },
        // Unowned / leaked sample customer without businessId (MUST be excluded)
        {
          id: 'c-leak-1',
          fullName: 'مشتری بدون سالن',
          phone: '09120000000',
          totalVisits: 2,
        },
        // Foreign salon customer (MUST be excluded)
        {
          id: 'c-leak-2',
          businessId: 'biz-other',
          fullName: 'مشتری سالن دیگر',
          phone: '09121111111',
          totalVisits: 1,
        },
      ],
      appointments: [
        // Same phone as نیلوفر احمدی -> must deduplicate, NOT double count!
        {
          id: 'apt-logged',
          businessId: 'biz-1',
          customerName: 'نیلوفر احمدی',
          customerPhone: '09131234567',
          serviceTitle: 'رنگ مو',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۰:۰۰',
          priceToman: 300000,
          depositPaidToman: 60000,
          status: 'COMPLETED',
          inPersonSettled: true,
          inPersonSettledAmountToman: 240000,
        },
        // Brand-new online customer (1 visit -> bronze)
        {
          id: 'apt-new',
          businessId: 'biz-1',
          customerName: 'مهسا شریفی',
          customerPhone: '09138889900',
          serviceTitle: 'کوتاهی',
          dateJalali: '۱۴۰۵/۰۹/۱۱',
          timeSlot: '۱۱:۰۰',
          priceToman: 200000,
          status: 'CONFIRMED',
        },
      ],
    });

    assert.equal(res.customersCount, 3);
    assert.deepEqual(res.loyaltyCounts, { bronze: 1, silver: 1, gold: 1 });
    // Ensure apt-logged's 240k inPersonSettledAmountToman is NOT double-counted with log-1
    assert.equal(res.todayRevenueToman, 300000);
  });
});

describe('Super Admin Business Approval Persistence & Public Visibility', () => {
  it('applies local APPROVED override over base PENDING_REVIEW without reverting', () => {
    const resolved = resolveMergedBusinessApprovalStatus({
      baseStatus: 'PENDING_REVIEW',
      overrideStatus: 'APPROVED',
      authoritativeFromServer: false,
    });
    assert.equal(resolved, 'APPROVED');
  });

  it('applies local REJECTED override over base PENDING_REVIEW without reverting', () => {
    const resolved = resolveMergedBusinessApprovalStatus({
      baseStatus: 'PENDING_REVIEW',
      overrideStatus: 'REJECTED',
      authoritativeFromServer: false,
    });
    assert.equal(resolved, 'REJECTED');
  });

  it('allows restoring a REJECTED business to APPROVED via override', () => {
    const resolved = resolveMergedBusinessApprovalStatus({
      baseStatus: 'REJECTED',
      overrideStatus: 'APPROVED',
      authoritativeFromServer: false,
    });
    assert.equal(resolved, 'APPROVED');
  });

  it('protects in-flight admin decision against stale PENDING_REVIEW server polls', () => {
    assert.equal(
      resolveMergedBusinessApprovalStatus({
        baseStatus: 'PENDING_REVIEW',
        pendingApprovalStatus: 'APPROVED',
        authoritativeFromServer: true,
      }),
      'APPROVED'
    );
    assert.equal(
      resolveMergedBusinessApprovalStatus({
        baseStatus: 'PENDING_REVIEW',
        pendingApprovalStatus: 'REJECTED',
        authoritativeFromServer: true,
      }),
      'REJECTED'
    );
  });

  it('trusts authoritative server status once no in-flight pending override exists', () => {
    assert.equal(
      resolveMergedBusinessApprovalStatus({
        baseStatus: 'APPROVED',
        overrideStatus: 'PENDING_REVIEW',
        authoritativeFromServer: true,
      }),
      'APPROVED'
    );
    assert.equal(
      resolveMergedBusinessApprovalStatus({
        baseStatus: 'REJECTED',
        overrideStatus: 'APPROVED',
        authoritativeFromServer: true,
      }),
      'REJECTED'
    );
  });

  it('shows admin-approved businesses in public showcase and hides pending/rejected/sample ones', () => {
    // Admin explicitly approved newly registered salon -> MUST be visible on platform
    assert.equal(
      isBusinessPubliclyVisible({
        id: 'biz-owner-09139990001',
        approvalStatus: 'APPROVED',
        verifiedBadge: true,
        isSampleShowcase: false,
        contractAccepted: false,
        isProfileComplete: false,
        activeServicesCount: 0,
        hasAddress: false,
      }),
      true
    );

    // Pending review salon -> MUST stay hidden
    assert.equal(
      isBusinessPubliclyVisible({
        id: 'biz-owner-09139990002',
        approvalStatus: 'PENDING_REVIEW',
        verifiedBadge: false,
        isSampleShowcase: false,
        contractAccepted: true,
        isProfileComplete: true,
        activeServicesCount: 3,
        hasAddress: true,
      }),
      false
    );

    // Rejected salon -> MUST stay hidden
    assert.equal(
      isBusinessPubliclyVisible({
        id: 'biz-owner-09139990003',
        approvalStatus: 'REJECTED',
        verifiedBadge: false,
        isSampleShowcase: false,
        contractAccepted: true,
        isProfileComplete: true,
        activeServicesCount: 3,
        hasAddress: true,
      }),
      false
    );

    // Sample showcase biz-1 -> MUST stay hidden even if APPROVED
    assert.equal(
      isBusinessPubliclyVisible({
        id: 'biz-1',
        approvalStatus: 'APPROVED',
        verifiedBadge: true,
        isSampleShowcase: false,
        contractAccepted: true,
        isProfileComplete: true,
        activeServicesCount: 5,
        hasAddress: true,
      }),
      false
    );
  });
});

describe('Super Admin Executive Overview (buildAdminExecutiveMetrics, ranking & search)', () => {
  it('reconciles approval queue strictly to PENDING_REVIEW and counts open tickets, payable & missing-bank salons accurately', () => {
    const metrics = buildAdminExecutiveMetrics({
      dossiers: [
        {
          business: {
            id: 'biz-a',
            approvalStatus: 'APPROVED',
            bankShebaNumber: 'IR050170000000123456789012',
          },
          bookingsCount: 12,
          cancelledBookingsCount: 1,
          totalServiceToman: 4_800_000,
          totalDepositCollectedToman: 1_200_000,
          netPayableToman: 900_000,
          isQuotaExhausted: true,
        },
        {
          business: {
            id: 'biz-b',
            approvalStatus: 'APPROVED',
            bankShebaNumber: '',
            bankCardNumber: '',
          },
          bookingsCount: 4,
          cancelledBookingsCount: 0,
          totalServiceToman: 1_500_000,
          totalDepositCollectedToman: 450_000,
          netPayableToman: 450_000,
          isQuotaExhausted: false,
        },
        {
          business: {
            id: 'biz-c',
            approvalStatus: 'PENDING_REVIEW',
          },
          bookingsCount: 0,
          cancelledBookingsCount: 0,
          totalServiceToman: 0,
          totalDepositCollectedToman: 0,
          netPayableToman: 0,
          isQuotaExhausted: false,
        },
      ],
      supportTickets: [
        { id: 't1', status: 'OPEN' },
        { id: 't2', status: 'IN_PROGRESS' },
        { id: 't3', status: 'CLOSED' },
      ],
      pendingOrdersCount: 2,
      unreadNotificationsCount: 3,
    });

    assert.equal(metrics.totalBusinessesCount, 3);
    assert.equal(metrics.approvedBusinessesCount, 2);
    assert.equal(metrics.pendingBusinessesCount, 1);
    assert.deepEqual(
      metrics.pendingApprovalBusinesses.map((b) => b.id),
      ['biz-c']
    );
    assert.equal(metrics.payableBusinessesCount, 2);
    assert.equal(metrics.missingBankPayableCount, 1);
    assert.equal(metrics.quotaExhaustedBusinessesCount, 1);
    assert.equal(metrics.openSupportTicketsCount, 2);
    assert.equal(metrics.urgentActionCount, 1 + 2 + 2 + 2);
    assert.equal(metrics.recommendedTab, 'approval');
  });

  it('defaults recommendedTab to financial when no businesses are pending review', () => {
    const metrics = buildAdminExecutiveMetrics({
      dossiers: [
        {
          business: { id: 'biz-ok', approvalStatus: 'APPROVED' },
          bookingsCount: 3,
          cancelledBookingsCount: 0,
          totalServiceToman: 900_000,
          totalDepositCollectedToman: 270_000,
          netPayableToman: 270_000,
          isQuotaExhausted: false,
        },
      ],
    });
    assert.equal(metrics.pendingBusinessesCount, 0);
    assert.equal(metrics.recommendedTab, 'financial');
  });

  it('re-ranks chart dossiers dynamically per selected metric (bookings vs volume vs deposits vs payable)', () => {
    const dossiers = [
      {
        business: { id: 'b1', name: 'سالن الف' },
        bookingsCount: 20,
        totalServiceToman: 2_000_000,
        totalDepositCollectedToman: 400_000,
        netPayableToman: 100_000,
      },
      {
        business: { id: 'b2', name: 'سالن ب' },
        bookingsCount: 5,
        totalServiceToman: 10_000_000,
        totalDepositCollectedToman: 3_000_000,
        netPayableToman: 2_500_000,
      },
    ];

    const byBookings = rankAdminDossiersByMetric(dossiers, 'bookings');
    assert.equal(byBookings[0].dossier.business.id, 'b1');
    assert.equal(byBookings[0].barPercent, 100);
    assert.equal(byBookings[1].barPercent, 25);

    const byVolume = rankAdminDossiersByMetric(dossiers, 'volume');
    assert.equal(byVolume[0].dossier.business.id, 'b2');

    const byPayable = rankAdminDossiersByMetric(dossiers, 'payable');
    assert.equal(byPayable[0].dossier.business.id, 'b2');
    assert.equal(byPayable[1].barPercent, 4);
  });

  it('filters live bookings using normalized Persian/English digits and sorts newest first', () => {
    assert.equal(normalizeAdminSearchText('۰۹۱۳۱۱۱۲۲۳۳'), '09131112233');

    const rows = [
      {
        apt: {
          id: 'a-old',
          status: 'CONFIRMED',
          customerName: 'سارا احمدی',
          customerPhone: '09131112233',
          referenceCode: 'TT-1001',
          serviceTitle: 'رنگ مو',
          dateJalali: '1405/09/01',
          timeSlot: '10:00',
          createdAtMs: 1000,
        },
        biz: { name: 'سالن نیلوفر', city: 'اصفهان' },
      },
      {
        apt: {
          id: 'a-new',
          status: 'PENDING',
          customerName: 'مریم رضایی',
          customerPhone: '۰۹۱۳۹۹۹۸۸۷۷',
          referenceCode: 'TT-1002',
          serviceTitle: 'فیشیال تخصصی',
          dateJalali: '1405/09/05',
          timeSlot: '16:30',
          createdAtMs: 5000,
        },
        biz: { name: 'کلینیک رویا', city: 'اصفهان' },
      },
    ];

    const allSorted = filterAndSortAdminBookings(rows, { status: 'ALL', query: '' });
    assert.deepEqual(
      allSorted.map((r) => r.apt.id),
      ['a-new', 'a-old']
    );

    const persianQueryMatch = filterAndSortAdminBookings(rows, {
      status: 'ALL',
      query: '۰۹۱۳۱۱۱۲۲۳۳',
    });
    assert.equal(persianQueryMatch.length, 1);
    assert.equal(persianQueryMatch[0].apt.id, 'a-old');

    const englishQueryMatch = filterAndSortAdminBookings(rows, {
      status: 'PENDING',
      query: '09139998877',
    });
    assert.equal(englishQueryMatch.length, 1);
    assert.equal(englishQueryMatch[0].apt.id, 'a-new');
  });
});

describe('Super Admin Businesses Directory & Grant Actions', () => {
  const sampleRows = [
    {
      business: {
        id: 'biz-sample',
        name: 'سالن نمونه',
        city: 'اصفهان',
        approvalStatus: 'APPROVED',
        isSampleShowcase: true,
      },
      bookingsCount: 20,
      netPayableToman: 0,
      isQuotaExhausted: false,
    },
    {
      business: {
        id: 'biz-approved-std',
        slug: 'niloufar',
        name: 'سالن نیلوفر',
        city: 'اصفهان',
        neighborhood: 'مرداویج',
        ownerName: 'نیلوفر رضایی',
        ownerPhone: '09131112233',
        approvalStatus: 'APPROVED',
        isVipPartner: false,
        isSponsored: true,
        sponsoredDaysRemaining: 10,
        bankShebaNumber: 'IR820540102680020817909002',
      },
      bookingsCount: 4,
      netPayableToman: 320000,
      isQuotaExhausted: false,
    },
    {
      business: {
        id: 'biz-approved-vip',
        slug: 'ayra',
        name: 'مرکز لیزر آیرا',
        city: 'اصفهان',
        neighborhood: 'چهارباغ بالا',
        ownerName: 'سارا محمدی',
        ownerPhone: '09138201042',
        approvalStatus: 'APPROVED',
        isVipPartner: true,
        isSponsored: false,
        sponsoredDaysRemaining: 0,
        bankShebaNumber: '',
        bankCardNumber: '',
      },
      bookingsCount: 2,
      netPayableToman: 624000,
      isQuotaExhausted: true,
    },
    {
      business: {
        id: 'biz-pending',
        slug: 'roya',
        name: 'کلینیک پوست رویا',
        city: 'شیراز',
        neighborhood: 'معالی‌آباد',
        ownerName: 'رویا کریمی',
        ownerPhone: '09171234567',
        approvalStatus: 'PENDING_REVIEW',
        isVipPartner: false,
        bankShebaNumber: '',
      },
      bookingsCount: 0,
      netPayableToman: 0,
      isQuotaExhausted: false,
    },
    {
      business: {
        id: 'biz-rejected',
        slug: 'trash-salon',
        name: 'سالن ردشده',
        city: 'تهران',
        approvalStatus: 'REJECTED',
        isVipPartner: true,
      },
      bookingsCount: 1,
      netPayableToman: 0,
      isQuotaExhausted: false,
    },
  ];

  it('computes exact directory KPI counts excluding sample showcases and separating trash from active', () => {
    const overview = buildAdminBusinessesOverview(sampleRows);
    assert.equal(overview.totalRealCount, 4);
    assert.equal(overview.activeDirectoryCount, 3);
    assert.equal(overview.approvedCount, 2);
    assert.equal(overview.pendingCount, 1);
    assert.equal(overview.rejectedCount, 1);
    assert.equal(overview.vipCount, 1);
    assert.equal(overview.missingBankCount, 2);
    assert.equal(overview.quotaExhaustedCount, 1);
    assert.equal(overview.sponsoredActiveCount, 1);
  });

  it('filters by status/missing-bank/trash, normalizes Persian digits in search, and sorts PENDING first then VIP', () => {
    const allActive = filterAndSortAdminBusinesses(sampleRows, {
      statusFilter: 'ALL',
      query: '',
    });
    assert.deepEqual(
      allActive.map((r) => r.business.id),
      ['biz-pending', 'biz-approved-vip', 'biz-approved-std']
    );

    const persianPhone = filterAndSortAdminBusinesses(sampleRows, {
      statusFilter: 'ALL',
      query: '۰۹۱۳۸۲۰۱۰۴۲',
    });
    assert.deepEqual(
      persianPhone.map((r) => r.business.id),
      ['biz-approved-vip']
    );

    const missingBank = filterAndSortAdminBusinesses(sampleRows, {
      statusFilter: 'MISSING_BANK',
    });
    assert.deepEqual(
      missingBank.map((r) => r.business.id),
      ['biz-pending', 'biz-approved-vip']
    );

    const trashOnly = filterAndSortAdminBusinesses(sampleRows, {
      statusFilter: 'REJECTED',
    });
    assert.deepEqual(
      trashOnly.map((r) => r.business.id),
      ['biz-rejected']
    );
  });

  it('never marks a normal PLAN or SPONSORED_AD grant as VIP and strictly honors sendNotice toggle', () => {
    const basicPlan = resolveAdminBusinessGrantDecision({
      grantType: 'PLAN',
      planId: 'plan-independent',
      durationDays: 30,
      sendNotice: false,
    });
    assert.equal(basicPlan.isVipGrant, false);
    assert.equal(basicPlan.applyPlan, true);
    assert.equal(basicPlan.applySponsoredAd, false);
    assert.equal(basicPlan.resolvedPlanId, 'plan-independent');
    assert.equal(basicPlan.shouldSendNotice, false);

    const bannerOnly = resolveAdminBusinessGrantDecision({
      grantType: 'SPONSORED_AD',
      durationDays: 14,
      sendNotice: true,
    });
    assert.equal(bannerOnly.isVipGrant, false);
    assert.equal(bannerOnly.applyPlan, false);
    assert.equal(bannerOnly.applySponsoredAd, true);
    assert.equal(bannerOnly.shouldSendNotice, true);

    const vipGrant = resolveAdminBusinessGrantDecision({
      grantType: 'VIP_AMBASSADOR',
      durationDays: 30,
    });
    assert.equal(vipGrant.isVipGrant, true);
    assert.equal(vipGrant.resolvedPlanId, 'plan-vip-brand');
    assert.equal(vipGrant.applyPlan, true);
    assert.equal(vipGrant.applySponsoredAd, true);
  });
});

describe('Super Admin Navigation Badges, Tab Filters & Reports Serialization', () => {
  it('computes accurate sidebar & mobile nav badges excluding sample showcases and sample orders', () => {
    const badges = buildAdminNavBadges({
      businesses: [
        { id: 'biz-1', isSampleShowcase: false, approvalStatus: 'PENDING_REVIEW' },
        { id: 'biz-real-1', isSampleShowcase: false, approvalStatus: 'PENDING_REVIEW' },
        { id: 'biz-real-2', isSampleShowcase: false, approvalStatus: 'APPROVED' },
      ],
      adminNotifications: [{ isRead: false }, { isRead: true }],
      supportTickets: [
        { status: 'OPEN' },
        { status: 'IN_PROGRESS' },
        { status: 'ANSWERED' },
      ],
      reviews: [{ isReportedBySalon: true }, { isReportedBySalon: false }],
      paymentOrders: [
        { businessId: 'biz-2', status: 'PENDING' },
        { businessId: 'biz-real-1', businessName: 'سالن آیرا', status: 'PENDING' },
        { businessId: 'biz-real-2', businessName: 'سالن جزینی', status: 'APPROVED' },
      ],
      settlementRequests: [{ status: 'PENDING' }, { status: 'PAID' }],
    });

    assert.equal(badges.pendingBusinessesCount, 1);
    assert.equal(badges.unreadNotificationsCount, 1);
    assert.equal(badges.openSupportTicketsCount, 2);
    assert.equal(badges.reportedReviewsCount, 1);
    assert.equal(badges.pendingFinanceCount, 2);
    assert.equal(badges.totalUrgentCount, 1 + 2 + 2 + 1);
  });

  it('resolves mobile bottom nav active item across all admin routes', () => {
    assert.equal(resolveAdminMobileActiveNav('/admin'), 'dashboard');
    assert.equal(resolveAdminMobileActiveNav('/admin/businesses'), 'businesses');
    assert.equal(resolveAdminMobileActiveNav('/admin/payments'), 'payments');
    assert.equal(resolveAdminMobileActiveNav('/admin/support'), 'support');
    assert.equal(resolveAdminMobileActiveNav('/admin/users'), 'more');
    assert.equal(resolveAdminMobileActiveNav('/admin/subscriptions'), 'more');
    assert.equal(resolveAdminMobileActiveNav('/admin/reports'), 'more');
    assert.equal(resolveAdminMobileActiveNav('/admin/settings'), 'more');
  });

  it('filters users and support tickets using normalized Persian/English digits and prioritizes open tickets', () => {
    const users = filterAdminUsers(
      [
        {
          name: 'علی کاشی',
          phone: '09138201042',
          city: 'اصفهان',
          roleType: 'BUSINESS_OWNER',
          matchedBusiness: { name: 'مرکز لیزر آیرا' },
        },
        {
          name: 'مریم رضایی',
          phone: '09121112233',
          city: 'تهران',
          roleType: 'CUSTOMER',
        },
      ],
      { tab: 'BUSINESS_OWNERS', query: '۰۹۱۳۸۲۰۱۰۴۲' }
    );
    assert.equal(users.length, 1);
    assert.equal(users[0].name, 'علی کاشی');

    const tickets = filterAndSortAdminSupportTickets(
      [
        {
          id: 't-ans',
          status: 'ANSWERED',
          senderRole: 'CUSTOMER',
          senderName: 'سارا',
          senderPhone: '09131110000',
          subject: 'سوال نوبت',
        },
        {
          id: 't-open',
          status: 'OPEN',
          senderRole: 'BUSINESS_OWNER',
          senderName: 'امیرحسین',
          senderPhone: '09138201042',
          businessName: 'آرایشگاه جزینی',
          subject: 'تسویه شبا',
        },
      ],
      { statusFilter: 'ALL', roleFilter: 'ALL', query: '۰۹۱۳' }
    );
    assert.deepEqual(
      tickets.map((t) => t.id),
      ['t-open', 't-ans']
    );
  });

  it('aggregates analytical reports breakdown and escapes CSV cells safely', () => {
    const report = buildAdminReportsBreakdown({
      businesses: [
        { city: 'اصفهان', neighborhood: 'مرداویج', type: 'BEAUTY_SALON' },
        { city: 'اصفهان', neighborhood: 'مرداویج', type: 'INDEPENDENT_SPECIALIST' },
        { city: 'تهران', neighborhood: 'جردن', type: 'BEAUTY_SALON' },
      ],
      dossiers: [
        {
          bookings: [
            { status: 'COMPLETED', priceToman: 500_000 },
            { status: 'CONFIRMED', priceToman: 300_000 },
          ],
          cancelledBookings: [{ status: 'CANCELLED', priceToman: 200_000 }],
          totalServiceToman: 800_000,
          bookingsCount: 2,
        },
      ],
    });

    assert.equal(report.salonsCount, 2);
    assert.equal(report.independentSpecialistsCount, 1);
    assert.equal(report.cityBreakdown[0].label, 'اصفهان — مرداویج');
    assert.equal(report.cityBreakdown[0].pct, 67);
    assert.equal(report.statusCounts.total, 3);
    assert.equal(report.completionRatePercent, 67);
    assert.equal(report.cancellationRatePercent, 33);
    assert.equal(report.averageBookingValueToman, 400_000);

    const csv = serializeAdminReportsCsv([
      {
        businessName: '=سالن "آیرا"',
        city: 'اصفهان',
        bookingsCount: 2,
        cancelledCount: 1,
        totalServiceToman: 800_000,
        totalDepositToman: 240_000,
        alreadySettledToman: 0,
        netPayableToman: 240_000,
      },
    ]);
    assert.ok(csv.startsWith('\uFEFFBusinessName,City,'));
    assert.ok(csv.includes(`"'=سالن ""آیرا"""`));
  });
});

describe('Manual Booking Customer Merge & Strict Mobile-Only Deduplication', () => {
  it('merges returning customer ONLY by identical normalized 11-digit mobile and collapses legacy duplicates', () => {
    const initial = [
      {
        id: 'cust-1',
        businessId: 'biz-1',
        fullName: 'نیلوفر کاظمی',
        phone: '۰۹۱۳۱۲۳۴۵۶۷',
        phoneMasked: '۰۹۱۳***۴۵۶۷',
        city: 'اصفهان',
        totalVisits: 2,
        lastVisitJalali: '۱۴۰۵/۰۸/۱۰',
        totalSpentToman: 900_000,
        favoriteService: 'رنگ مو',
        notes: 'مشتری قدیمی',
      },
      {
        id: 'cust-legacy-dup',
        businessId: 'biz-1',
        fullName: 'نیلوفر کاظمی',
        phoneMasked: '09131234567',
        city: 'اصفهان',
        totalVisits: 1,
        lastVisitJalali: '۱۴۰۵/۰۸/۰۱',
        totalSpentToman: 300_000,
        favoriteService: 'براشینگ',
        notes: '',
      },
    ];

    const afterRepeat = upsertCustomerOnManualBooking({
      prevCustomers: initial,
      businessId: 'biz-1',
      city: 'اصفهان',
      customerName: 'نیلوفر کاظمی',
      cleanPhone: '09131234567',
      serviceTitle: 'فیشیال تخصصی',
      priceToman: 650_000,
      dateJalali: '۱۴۰۵/۰۹/۲۰',
      nowMs: 1700000001,
    });

    assert.equal(afterRepeat.length, 1);
    assert.equal(afterRepeat[0].id, 'cust-1');
    assert.equal(afterRepeat[0].phone, '09131234567');
    assert.equal(afterRepeat[0].totalVisits, 3);
    assert.equal(afterRepeat[0].totalSpentToman, 1_550_000);

    // Same full name but DIFFERENT mobile must NOT merge
    const afterSameNameDiffPhone = upsertCustomerOnManualBooking({
      prevCustomers: afterRepeat,
      businessId: 'biz-1',
      city: 'اصفهان',
      customerName: 'نیلوفر کاظمی',
      cleanPhone: '09120001122',
      serviceTitle: 'کوتاهی',
      priceToman: 400_000,
      dateJalali: '۱۴۰۵/۰۹/۲۱',
      nowMs: 1700000002,
    });

    assert.equal(afterSameNameDiffPhone.length, 2);
  });

  it('unifies online appointments and manual customers strictly by 11-digit mobile without merging same-name walk-ins', () => {
    const unified = buildUnifiedSalonCustomers({
      business: { id: 'biz-1', slug: 'salon-1', name: 'سالن تست', city: 'اصفهان' },
      customers: [
        {
          id: 'c-manual-1',
          businessId: 'biz-1',
          fullName: 'سارا محمدی',
          phoneMasked: '09135554433',
          totalVisits: 1,
          totalSpentToman: 500_000,
        },
        {
          id: 'c-walkin-no-phone',
          businessId: 'biz-1',
          fullName: 'سارا محمدی',
          phoneMasked: 'ثبت حضوری',
          totalVisits: 1,
          totalSpentToman: 200_000,
        },
      ],
      appointments: [
        {
          id: 'apt-online-1',
          businessId: 'biz-1',
          customerName: 'سارا محمدی',
          customerPhone: '۰۹۱۳۵۵۵۴۴۳۳',
          serviceTitle: 'ژلیش ناخن',
          dateJalali: '۱۴۰۵/۰۹/۲۲',
          timeSlot: '۱۲:۰۰',
          priceToman: 350_000,
          status: 'CONFIRMED',
        },
        {
          id: 'apt-walkin-2',
          businessId: 'biz-1',
          customerName: 'سارا محمدی',
          serviceTitle: 'اصلاح ابرو',
          dateJalali: '۱۴۰۵/۰۹/۲۲',
          timeSlot: '۱۳:۰۰',
          priceToman: 150_000,
          status: 'CONFIRMED',
        },
      ],
    });

    // 1 merged phone customer (09135554433) + 1 manual walk-in without phone + 1 appointment without phone = 3 distinct entries
    assert.equal(unified.length, 3);
    const phoneCustomer = unified.find((c) => c.phone === '09135554433');
    assert.ok(phoneCustomer);
    assert.equal(phoneCustomer?.totalVisits, 1);
  });
});








