import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isInvalidOrPlaceholderJalaliDate,
  resolveAccurateJoinedJalali,
} from './adminDateUtils';
import { resolveValidJoinedJalaliServer } from '../../server/repositories/beautyhubRepository';
import {
  computePlatformAdminSummary,
  filterRealAdminBusinesses,
  resolveCancelledAppointmentDepositSplit,
} from './financialEngine';
import {
  AppointmentItem,
  AppointmentStatus,
  BusinessItem,
  BusinessType,
  SubscriptionStatus,
} from '../types';

function makeBusiness(overrides: Partial<BusinessItem>): BusinessItem {
  return {
    id: 'biz-real-100',
    slug: 'salon-noor-kerman',
    name: 'سالن زیبایی نور کرمان',
    ownerName: 'سارا احمدی',
    ownerPhone: '09131234567',
    type: BusinessType.WomenSalon,
    typeLabel: 'سالن زیبایی بانوان',
    categorySlug: 'women-salon',
    city: 'کرمان',
    neighborhood: 'هزارویک‌شب',
    address: 'بلوار هزارویک‌شب',
    phoneDisplay: '09131234567',
    instagramHandle: 'noor_salon',
    shortDescription: 'سالن زیبایی',
    aboutText: 'سالن زیبایی تخصصی',
    avatarUrl: '',
    coverUrl: '',
    rating: 4.8,
    reviewCount: 0,
    startingPriceToman: 300000,
    depositEnabled: true,
    depositPercent: 30,
    verifiedBadge: true,
    featured: false,
    visualTheme: 'rose',
    approvalStatus: 'APPROVED',
    subscriptionPlan: 'هدیه شروع فعالیت',
    subscriptionStatus: SubscriptionStatus.Active,
    workingHours: [],
    createdAtJalali: '۱۴۰۵/۰۸/۰۵',
    ...overrides,
  };
}

function makeAppointment(overrides: Partial<AppointmentItem>): AppointmentItem {
  return {
    id: 'apt-real-5001',
    referenceCode: 'TT-5001',
    businessId: 'biz-real-100',
    businessSlug: 'salon-noor-kerman',
    businessName: 'سالن زیبایی نور کرمان',
    serviceId: 'srv-1',
    serviceTitle: 'رنگ و لایت حرفه‌ای',
    specialistId: 'sp-1',
    specialistName: 'سارا احمدی',
    customerName: 'مریم کریمی',
    customerPhone: '09139876543',
    customerPhoneMasked: '0913***6543',
    dateJalali: '۱۴۰۵/۰۹/۰۵',
    timeSlot: '16:00',
    durationMinutes: 60,
    priceToman: 400000,
    depositPaidToman: 120000,
    status: AppointmentStatus.Confirmed,
    createdAtMs: Date.now(),
    ...overrides,
  };
}

test('Bug 1 (Client): valid 1405 Jalali dates are never flagged invalid or overwritten with today', () => {
  assert.equal(isInvalidOrPlaceholderJalaliDate('۱۴۰۵/۰۸/۰۳'), false);
  assert.equal(isInvalidOrPlaceholderJalaliDate('1405/08/05'), false);
  assert.equal(isInvalidOrPlaceholderJalaliDate('1405/07/12'), false);
  assert.equal(isInvalidOrPlaceholderJalaliDate('۱۴۰۴/۱۱/۲۰'), false);

  assert.equal(isInvalidOrPlaceholderJalaliDate('امروز'), true);
  assert.equal(isInvalidOrPlaceholderJalaliDate(''), true);
  assert.equal(isInvalidOrPlaceholderJalaliDate('2026-11-29'), true);

  // Server real date overrides poisoned today cache
  const resolved = resolveAccurateJoinedJalali({
    serverOrPrimaryCandidate: '۱۴۰۵/۰۸/۰۳',
    cachedCandidate: '۱۴۰۵/۰۹/۰۸',
  });
  assert.equal(resolved.resolvedJalali, '۱۴۰۵/۰۸/۰۳');
  assert.equal(resolved.shouldUpdateCache, true);
});

test('Bug 1 (Server): resolveValidJoinedJalaliServer preserves real 1405 dates and prefers older DB created_at over poisoned registry', () => {
  // Explicitly check previously-blocked dates in 1405 are now accepted
  assert.equal(resolveValidJoinedJalaliServer('1405/08/05', null), '۱۴۰۵/۰۸/۰۵');
  assert.equal(resolveValidJoinedJalaliServer('1405/08/01', null), '۱۴۰۵/۰۸/۰۱');
  assert.equal(resolveValidJoinedJalaliServer('1405/07/15', null), '۱۴۰۵/۰۷/۱۵');

  // If registry was previously poisoned with a newer date (e.g., today), older DB created_at wins
  const olderDbDate = new Date('2026-10-20T08:00:00Z'); // 1405/07/28 in Asia/Tehran
  const fixed = resolveValidJoinedJalaliServer('۱۴۰۵/۰۹/۰۸', olderDbDate);
  assert.equal(fixed, '۱۴۰۵/۰۷/۲۸');

  // Placeholder "امروز" falls back to real DB created_at instead of today
  const fromPlaceholder = resolveValidJoinedJalaliServer('امروز', olderDbDate);
  assert.equal(fromPlaceholder, '۱۴۰۵/۰۷/۲۸');
});

test('Bug 2: newly registered PENDING_REVIEW salon and INDEPENDENT_SPECIALIST both appear in admin businesses', () => {
  const pendingSalon = makeBusiness({
    id: 'biz-new-yesterday',
    slug: 'salon-yas-yesterday',
    name: 'سالن زیبایی یاس دیروز',
    approvalStatus: 'PENDING_REVIEW',
  });
  const specialistBiz = makeBusiness({
    id: 'biz-new-spec',
    slug: 'nail-mina-specialist',
    name: 'ناخن‌کار مینا',
    type: BusinessType.IndependentSpecialist,
    approvalStatus: 'PENDING_REVIEW',
  });
  const legacyDummy = makeBusiness({
    id: 'biz-1',
    slug: 'dummy-1',
    name: 'تستی',
  });
  const rejectedBiz = makeBusiness({
    id: 'biz-rejected-99',
    slug: 'rejected-salon',
    name: 'ردشده',
    approvalStatus: 'REJECTED',
  });

  const filtered = filterRealAdminBusinesses([
    pendingSalon,
    specialistBiz,
    legacyDummy,
    rejectedBiz,
  ]);

  assert.equal(filtered.length, 2);
  assert.deepEqual(
    filtered.map((b) => b.id).sort(),
    ['biz-new-spec', 'biz-new-yesterday']
  );
});

test('Bug 3 (Full refund): 120,000 Toman paid deposit then cancelled is visible in admin financial summary & ledger', () => {
  const salonWithCancel = makeBusiness({
    id: 'biz-cancel-test',
    slug: 'salon-cancel-test',
    name: 'سالن تست لغو',
  });
  const idleSalon = makeBusiness({
    id: 'biz-idle',
    slug: 'salon-idle',
    name: 'سالن بدون نوبت',
  });

  const cancelledApt = makeAppointment({
    id: 'apt-cancel-120k',
    businessId: salonWithCancel.id,
    businessSlug: salonWithCancel.slug,
    businessName: salonWithCancel.name,
    priceToman: 400000,
    depositPaidToman: 120000,
    refundedToWalletToman: 120000,
    cancellationPenaltyToman: 0,
    status: AppointmentStatus.Cancelled,
  });

  const summary = computePlatformAdminSummary({
    businesses: [idleSalon, salonWithCancel],
    appointments: [cancelledApt],
    settlementRequests: [],
    paymentOrders: [],
  });

  assert.equal(summary.cancelledBookings, 1);
  assert.equal(summary.totalOnlineDepositsToman, 0);
  assert.equal(summary.cancelledDepositsCollectedToman, 120000);
  assert.equal(summary.cancelledRefundedToWalletToman, 120000);
  assert.equal(summary.cancelledPenaltyForSalonToman, 0);
  assert.equal(summary.totalGatewayDepositsReceivedToman, 120000);
  assert.equal(summary.grossOnlineTurnoverToman, 120000);
  assert.equal(summary.totalPendingPayableToman, 0);

  // Unified deposit ledger includes the cancelled 120k entry
  assert.equal(summary.allDepositLedgerEntries.length, 1);
  assert.equal(summary.allDepositLedgerEntries[0].isCancelled, true);
  assert.equal(summary.allDepositLedgerEntries[0].depositPaidToman, 120000);
  assert.equal(summary.allDepositLedgerEntries[0].refundedToWalletToman, 120000);
  assert.equal(summary.allDepositLedgerEntries[0].salonCreditToman, 0);

  // Salon with the 120k cancelled deposit floats to top above idle salon
  assert.equal(summary.businessDossiers[0].business.id, salonWithCancel.id);
});

test('Bug 3 (Late cancellation penalty): split between customer wallet refund and salon payable is accurate', () => {
  const salon = makeBusiness({ id: 'biz-penalty', slug: 'salon-penalty' });
  const lateCancelApt = makeAppointment({
    id: 'apt-late-cancel',
    businessId: salon.id,
    businessSlug: salon.slug,
    businessName: salon.name,
    priceToman: 400000,
    depositPaidToman: 120000,
    refundedToWalletToman: 60000,
    cancellationPenaltyToman: 60000,
    status: AppointmentStatus.Cancelled,
  });

  const split = resolveCancelledAppointmentDepositSplit({
    appointment: lateCancelApt,
    business: salon,
  });
  assert.equal(split.depositPaidToman, 120000);
  assert.equal(split.refundedToWalletToman, 60000);
  assert.equal(split.penaltyForSalonToman, 60000);

  const summary = computePlatformAdminSummary({
    businesses: [salon],
    appointments: [lateCancelApt],
    settlementRequests: [],
    paymentOrders: [],
  });

  assert.equal(summary.totalGatewayDepositsReceivedToman, 120000);
  assert.equal(summary.cancelledRefundedToWalletToman, 60000);
  assert.equal(summary.cancelledPenaltyForSalonToman, 60000);
  assert.equal(summary.totalPendingPayableToman, 60000);
  assert.equal(summary.businessDossiers[0].totalSalonGrossNetToman, 60000);
});

test('Bug 3 (Mixed active + cancelled): active deposit and cancelled deposit sum accurately without double-counting', () => {
  const salon = makeBusiness({ id: 'biz-mix', slug: 'salon-mix' });
  const activeApt = makeAppointment({
    id: 'apt-active-200k',
    referenceCode: 'TT-2001',
    businessId: salon.id,
    businessSlug: salon.slug,
    businessName: salon.name,
    priceToman: 600000,
    depositPaidToman: 200000,
    status: AppointmentStatus.Confirmed,
  });
  const cancelledApt = makeAppointment({
    id: 'apt-cancel-120k-mix',
    referenceCode: 'TT-2002',
    businessId: salon.id,
    businessSlug: salon.slug,
    businessName: salon.name,
    priceToman: 400000,
    depositPaidToman: 120000,
    status: AppointmentStatus.Cancelled,
    // Even if refundedToWalletToman wasn't recorded on an older DB row, default split assumes 100% wallet refund
  });

  const summary = computePlatformAdminSummary({
    businesses: [salon],
    appointments: [activeApt, cancelledApt],
    settlementRequests: [],
    paymentOrders: [],
  });

  assert.equal(summary.totalBookings, 1);
  assert.equal(summary.cancelledBookings, 1);
  assert.equal(summary.totalOnlineDepositsToman, 200000);
  assert.equal(summary.cancelledDepositsCollectedToman, 120000);
  assert.equal(summary.cancelledRefundedToWalletToman, 120000);
  assert.equal(summary.totalGatewayDepositsReceivedToman, 320000);
  assert.equal(summary.totalPendingPayableToman, 200000);
  assert.equal(summary.allDepositLedgerEntries.length, 2);
});
