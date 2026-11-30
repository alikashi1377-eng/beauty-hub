import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNextBusinessMetaForOrder,
  normalizeIranPhone11,
  mergeBusinessCustomersList,
  filterActiveBusinessNotices,
  resolveOnboardingGateState,
  calculateCancellationRefundForAppointment,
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
    assert.equal(res.nextExtraJson.extraSmsBalance, 210);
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
});
