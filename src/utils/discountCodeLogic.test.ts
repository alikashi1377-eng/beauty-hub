import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AppointmentItem,
  AppointmentStatus,
  DiscountCodeItem,
} from '../types';
import {
  computeDiscountFinancialSummary,
  formatHappyHoursSummaryPersian,
  getDiscountCodeRuntimeStatus,
  getJalaliWeekdayIndex,
  normalizeDiscountCode,
  validateAndCalculateDiscount,
} from './discountCodeLogic';
import { calculateBookingFinancialBreakdown } from './financialEngine';

const NOW = 1_800_000_000_000;

const makeCode = (
  overrides: Partial<DiscountCodeItem> = {}
): DiscountCodeItem => ({
  id: 'dc-1',
  businessId: 'biz-1',
  code: 'VIP20',
  title: 'تخفیف ویژه بهاره',
  discountType: 'PERCENT',
  discountValue: 20,
  applyToAllServices: true,
  applicableServiceIds: [],
  isTimeLimited: false,
  usedCount: 0,
  isActive: true,
  createdAtJalali: '۱۴۰۵/۰۹/۱۲',
  createdAtMs: NOW - 10_000,
  ...overrides,
});

test('normalizeDiscountCode converts Persian digits, trims spaces, and uppercases Latin letters', () => {
  assert.equal(normalizeDiscountCode('  vip۲۰  '), 'VIP20');
  assert.equal(normalizeDiscountCode('off-۵۰'), 'OFF-50');
});

test('getDiscountCodeRuntimeStatus automatically expires time-limited codes once expiresAtMs passes', () => {
  const activeTimed = makeCode({
    isTimeLimited: true,
    expiresAtMs: NOW + 3 * 3600 * 1000,
  });
  assert.equal(getDiscountCodeRuntimeStatus(activeTimed, NOW).status, 'ACTIVE');
  assert.equal(
    getDiscountCodeRuntimeStatus(activeTimed, NOW).isUsableNow,
    true
  );

  // One millisecond past expiration -> EXPIRED automatically!
  const expiredStatus = getDiscountCodeRuntimeStatus(
    activeTimed,
    NOW + 3 * 3600 * 1000 + 1
  );
  assert.equal(expiredStatus.status, 'EXPIRED');
  assert.equal(expiredStatus.isUsableNow, false);
});

test('validateAndCalculateDiscount rejects expired, wrong-business, exhausted, and non-matching service codes', () => {
  const expiredCode = makeCode({
    code: 'OLD10',
    isTimeLimited: true,
    expiresAtMs: NOW - 1000,
  });
  const serviceScopedCode = makeCode({
    id: 'dc-2',
    code: 'LASER30',
    discountType: 'PERCENT',
    discountValue: 30,
    applyToAllServices: false,
    applicableServiceIds: ['srv-laser'],
  });
  const exhaustedCode = makeCode({
    id: 'dc-3',
    code: 'LIMIT5',
    maxTotalUses: 5,
    usedCount: 5,
  });

  const expiredRes = validateAndCalculateDiscount({
    codeInput: 'old10',
    businessId: 'biz-1',
    selectedServices: [{ id: 'srv-laser', title: 'لیزر', priceToman: 1000000 }],
    discountCodes: [expiredCode],
    nowMs: NOW,
  });
  assert.equal(expiredRes.valid, false);
  assert.match(expiredRes.error || '', /پایان رسیده/);

  const wrongBizRes = validateAndCalculateDiscount({
    codeInput: 'LASER30',
    businessId: 'biz-other',
    selectedServices: [{ id: 'srv-laser', title: 'لیزر', priceToman: 1000000 }],
    discountCodes: [serviceScopedCode],
    nowMs: NOW,
  });
  assert.equal(wrongBizRes.valid, false);

  const wrongServiceRes = validateAndCalculateDiscount({
    codeInput: 'LASER30',
    businessId: 'biz-1',
    selectedServices: [{ id: 'srv-facial', title: 'فیشیال', priceToman: 800000 }],
    discountCodes: [serviceScopedCode],
    nowMs: NOW,
  });
  assert.equal(wrongServiceRes.valid, false);

  const exhaustedRes = validateAndCalculateDiscount({
    codeInput: 'LIMIT5',
    businessId: 'biz-1',
    selectedServices: [{ id: 'srv-laser', title: 'لیزر', priceToman: 1000000 }],
    discountCodes: [exhaustedCode],
    nowMs: NOW,
  });
  assert.equal(exhaustedRes.valid, false);
});

test('validateAndCalculateDiscount applies discount ONLY to eligible services and syncs cleanly with deposit breakdown', () => {
  const scopedCode = makeCode({
    code: 'LASER25',
    discountType: 'PERCENT',
    discountValue: 25,
    maxDiscountToman: 200000,
    applyToAllServices: false,
    applicableServiceIds: ['srv-laser'],
  });

  // 2 services selected: srv-laser (1,000,000 -> 25% = 250k, capped at 200k) + srv-facial (600,000 -> ineligible)
  const res = validateAndCalculateDiscount({
    codeInput: 'laser۲۵',
    businessId: 'biz-1',
    selectedServices: [
      { id: 'srv-laser', title: 'لیزر فول‌بادی', priceToman: 1_000_000 },
      { id: 'srv-facial', title: 'فیشیال', priceToman: 600_000 },
    ],
    discountCodes: [scopedCode],
    nowMs: NOW,
  });

  assert.equal(res.valid, true);
  assert.equal(res.originalTotalToman, 1_600_000);
  assert.equal(res.eligibleSubtotalToman, 1_000_000);
  assert.equal(res.discountAmountToman, 200_000);
  assert.equal(res.finalTotalToman, 1_400_000);
  assert.deepEqual(res.appliedServiceTitles, ['لیزر فول‌بادی']);

  // Verify deposit & remaining balance use exact net discounted price
  const fin = calculateBookingFinancialBreakdown({
    totalServicePriceToman: res.finalTotalToman,
    depositPercent: 30,
  });
  assert.equal(fin.baseDepositToman, 420_000);
  assert.equal(fin.remainingInSalonToman, 980_000);
  assert.equal(fin.baseDepositToman + fin.remainingInSalonToman, 1_400_000);
});

test('validateAndCalculateDiscount enforces firstVisitOnly and fixed-amount discount clamping', () => {
  const firstVisitCode = makeCode({
    code: 'WELCOME',
    discountType: 'FIXED',
    discountValue: 300_000,
    firstVisitOnly: true,
  });
  const prevApt: AppointmentItem = {
    id: 'apt-1',
    referenceCode: 'TM-1',
    businessId: 'biz-1',
    businessSlug: 's1',
    businessName: 'سالن یک',
    customerName: 'سارا',
    customerPhone: '09131112233',
    customerPhoneMasked: '0913***2233',
    serviceId: 'srv-1',
    serviceTitle: 'فیشیال',
    specialistId: 'sp-1',
    specialistName: 'نگین',
    dateJalali: '۱۴۰۵/۰۹/۰۱',
    timeSlot: '10:00',
    durationMinutes: 60,
    priceToman: 500_000,
    status: AppointmentStatus.Completed,
  };

  // Returning customer blocked
  const blocked = validateAndCalculateDiscount({
    codeInput: 'WELCOME',
    businessId: 'biz-1',
    selectedServices: [{ id: 'srv-1', title: 'فیشیال', priceToman: 500_000 }],
    discountCodes: [firstVisitCode],
    customerPhone: '09131112233',
    existingAppointments: [prevApt],
    nowMs: NOW,
  });
  assert.equal(blocked.valid, false);

  // New customer allowed + fixed amount clamped if order is smaller
  const allowed = validateAndCalculateDiscount({
    codeInput: 'WELCOME',
    businessId: 'biz-1',
    selectedServices: [{ id: 'srv-1', title: 'اصلاح', priceToman: 250_000 }],
    discountCodes: [firstVisitCode],
    customerPhone: '09139998877',
    existingAppointments: [prevApt],
    nowMs: NOW,
  });
  assert.equal(allowed.valid, true);
  assert.equal(allowed.discountAmountToman, 250_000);
  assert.equal(allowed.finalTotalToman, 0);
});

test('computeDiscountFinancialSummary aggregates granted discounts and net revenues accurately', () => {
  const apts: AppointmentItem[] = [
    {
      id: 'a1',
      referenceCode: 'TM-1',
      businessId: 'biz-1',
      businessSlug: 's1',
      businessName: 'سالن یک',
      customerName: 'مهسا',
      customerPhoneMasked: '0913***',
      serviceId: 's1',
      serviceTitle: 'فیشیال',
      specialistId: 'sp1',
      specialistName: 'نگین',
      dateJalali: '۱۴۰۵/۰۹/۱۲',
      timeSlot: '10:00',
      durationMinutes: 60,
      originalPriceToman: 1_000_000,
      discountCode: 'VIP20',
      discountAmountToman: 200_000,
      priceToman: 800_000,
      status: AppointmentStatus.Confirmed,
    },
    {
      id: 'a2',
      referenceCode: 'TM-2',
      businessId: 'biz-1',
      businessSlug: 's1',
      businessName: 'سالن یک',
      customerName: 'مینا',
      customerPhoneMasked: '0913***',
      serviceId: 's1',
      serviceTitle: 'لیزر',
      specialistId: 'sp1',
      specialistName: 'نگین',
      dateJalali: '۱۴۰۵/۰۹/۱۲',
      timeSlot: '11:00',
      durationMinutes: 60,
      priceToman: 900_000,
      status: AppointmentStatus.Completed,
    },
  ];
  const summary = computeDiscountFinancialSummary({
    businessId: 'biz-1',
    appointments: apts,
    discountCodes: [
      makeCode({ id: 'c1', code: 'VIP20', isTimeLimited: false }),
      makeCode({
        id: 'c2',
        code: 'OLD',
        isTimeLimited: true,
        expiresAtMs: NOW - 5000,
      }),
    ],
    nowMs: NOW,
  });
  assert.equal(summary.discountedBookingsCount, 1);
  assert.equal(summary.totalDiscountGrantedToman, 200_000);
  assert.equal(summary.grossBeforeDiscountsToman, 1_900_000);
  assert.equal(summary.netAfterDiscountsToman, 1_700_000);
  assert.equal(summary.activeCodesCount, 1);
  assert.equal(summary.expiredCodesCount, 1);
  assert.equal(summary.topUsedCode?.code, 'VIP20');
  assert.equal(summary.perCodeBreakdown.length, 1);
  assert.equal(summary.perCodeBreakdown[0]?.netRevenueToman, 800_000);
});

test('validateAndCalculateDiscount enforces Happy Hours weekdays and appointment hour window accurately', () => {
  const happyCode = makeCode({
    id: 'dc-happy',
    code: 'MORNING15',
    discountValue: 15,
    validWeekdays: [0, 1, 2, 3], // شنبه تا سه‌شنبه
    validStartHour: 9,
    validEndHour: 14,
    campaignSource: 'ساعات خلوت',
  });

  assert.equal(
    formatHappyHoursSummaryPersian(happyCode),
    'شنبه تا سه‌شنبه · ساعت ۹ تا ۱۴'
  );

  // دوشنبه ساعت ۱۰:۳۰ -> مجاز
  const okMonday = validateAndCalculateDiscount({
    codeInput: 'MORNING15',
    businessId: 'biz-1',
    selectedServices: [{ id: 'srv-1', title: 'لیزر', priceToman: 1_000_000 }],
    discountCodes: [happyCode],
    appointmentDateJalali: 'دوشنبه ۱۴۰۵/۰۹/۱۴',
    appointmentTimeSlot: '۱۰:۳۰',
    nowMs: NOW,
  });
  assert.equal(okMonday.valid, true);
  assert.equal(okMonday.discountAmountToman, 150_000);

  // پنجشنبه ساعت ۱۰:۳۰ -> غیرمجاز (روز هفته)
  const wrongDay = validateAndCalculateDiscount({
    codeInput: 'MORNING15',
    businessId: 'biz-1',
    selectedServices: [{ id: 'srv-1', title: 'لیزر', priceToman: 1_000_000 }],
    discountCodes: [happyCode],
    appointmentDateJalali: 'پنجشنبه ۱۴۰۵/۰۹/۱۷',
    appointmentTimeSlot: '۱۰:۳۰',
    nowMs: NOW,
  });
  assert.equal(wrongDay.valid, false);
  assert.match(wrongDay.error || '', /روزهای/);

  // دوشنبه ساعت ۱۸:۰۰ -> غیرمجاز (خارج از ساعت خلوت)
  const wrongHour = validateAndCalculateDiscount({
    codeInput: 'MORNING15',
    businessId: 'biz-1',
    selectedServices: [{ id: 'srv-1', title: 'لیزر', priceToman: 1_000_000 }],
    discountCodes: [happyCode],
    appointmentDateJalali: 'دوشنبه ۱۴۰۵/۰۹/۱۴',
    appointmentTimeSlot: '۱۸:۰۰',
    nowMs: NOW,
  });
  assert.equal(wrongHour.valid, false);
  assert.match(wrongHour.error || '', /ساعت/);

  // Verify numeric Jalali date weekday extraction works without Persian day name
  const weekdayIdx = getJalaliWeekdayIndex('۱۴۰۵/۰۹/۱۴');
  assert.equal(typeof weekdayIdx, 'number');
  assert.ok(weekdayIdx !== null && weekdayIdx >= 0 && weekdayIdx <= 6);
});

