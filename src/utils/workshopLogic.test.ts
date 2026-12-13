import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkshopDirectSharePath,
  computeWorkshopCapacityStats,
  getPublicVisibleWorkshopsForBusiness,
  getWorkshopPricingSummary,
  getWorkshopsAccessSource,
  isWorkshopsAddonActive,
} from './workshopLogic';
import {
  BusinessWorkshopItem,
  SubscriptionStatus,
  WorkshopRegistrationItem,
} from '../types';

const sampleWorkshop: BusinessWorkshopItem = {
  id: 'ws-1',
  businessId: 'biz-10',
  title: 'ورکشاپ تخصصی بالیاژ و آمبره برزیلی',
  categoryLabel: 'مو و رنگ',
  instructorName: 'سارا رضایی',
  dateJalali: '۱۴۰۵/۰۹/۱۵',
  timeLabel: '۱۰:۰۰ تا ۱۶:۰۰',
  durationLabel: '۶ ساعت فشرده',
  mode: 'IN_PERSON',
  locationText: 'اصفهان، مرداویج، آکادمی زیبایی سارا',
  capacity: 10,
  pricingType: 'PAID_DEPOSIT',
  priceToman: 4500000,
  depositToman: 1000000,
  syllabus: 'ترکیب رنگ، دکلره بدون آسیب، اجرای زنده روی مدل',
  certificateIncluded: true,
  isPublished: true,
  createdAtJalali: '۱۴۰۵/۰۸/۲۵',
  createdAtMs: 1700000000000,
};

test('isWorkshopsAddonActive respects unlock flag, expiration timestamp, and active VIP plan', () => {
  const now = 2000000;
  assert.equal(isWorkshopsAddonActive(null, now), false);
  assert.equal(
    isWorkshopsAddonActive({ workshopsAddonUnlocked: false }, now),
    false
  );
  assert.equal(
    isWorkshopsAddonActive(
      { workshopsAddonUnlocked: true, workshopsAddonExpiresAtMs: now - 1 },
      now
    ),
    false
  );
  assert.equal(
    isWorkshopsAddonActive(
      { workshopsAddonUnlocked: true, workshopsAddonExpiresAtMs: now + 50000 },
      now
    ),
    true
  );
  assert.equal(
    isWorkshopsAddonActive({ workshopsAddonUnlocked: true }, now),
    true
  );

  // Active VIP unlocks workshops automatically even without paid add-on
  assert.equal(
    isWorkshopsAddonActive(
      {
        workshopsAddonUnlocked: false,
        subscriptionPlan: 'پکیج سالن و کلینیک VIP 👑',
        subscriptionStatus: SubscriptionStatus.Active,
        planExpiresAtMs: now + 86400000,
      },
      now
    ),
    true
  );
  assert.equal(
    getWorkshopsAccessSource(
      {
        workshopsAddonUnlocked: false,
        subscriptionPlan: 'plan-vip-brand',
        subscriptionStatus: SubscriptionStatus.Active,
      },
      now
    ),
    'VIP_PLAN'
  );

  // Expired VIP or non-VIP (Pro/Basic) does NOT unlock workshops without approved add-on
  assert.equal(
    isWorkshopsAddonActive(
      {
        workshopsAddonUnlocked: false,
        subscriptionPlan: 'پکیج سالن و کلینیک VIP 👑',
        subscriptionStatus: SubscriptionStatus.Expired,
      },
      now
    ),
    false
  );
  assert.equal(
    isWorkshopsAddonActive(
      {
        workshopsAddonUnlocked: false,
        subscriptionPlan: 'پکیج سالن و کلینیک VIP 👑',
        subscriptionStatus: SubscriptionStatus.Active,
        planExpiresAtMs: now - 10,
      },
      now
    ),
    false
  );
  assert.equal(
    getWorkshopsAccessSource(
      {
        workshopsAddonUnlocked: false,
        subscriptionPlan: 'پکیج حرفه‌ای ⭐ (پرفروش)',
        subscriptionStatus: SubscriptionStatus.Active,
      },
      now
    ),
    'LOCKED'
  );
});

test('getPublicVisibleWorkshopsForBusiness returns empty when locked and published items when unlocked via addon or VIP', () => {
  const draftWorkshop: BusinessWorkshopItem = {
    ...sampleWorkshop,
    id: 'ws-2',
    isPublished: false,
  };
  const otherBizWorkshop: BusinessWorkshopItem = {
    ...sampleWorkshop,
    id: 'ws-3',
    businessId: 'biz-99',
  };

  const lockedResult = getPublicVisibleWorkshopsForBusiness({
    business: { id: 'biz-10', workshopsAddonUnlocked: false },
    workshops: [sampleWorkshop, draftWorkshop, otherBizWorkshop],
  });
  assert.equal(lockedResult.length, 0);

  const unlockedResult = getPublicVisibleWorkshopsForBusiness({
    business: { id: 'biz-10', workshopsAddonUnlocked: true },
    workshops: [sampleWorkshop, draftWorkshop, otherBizWorkshop],
  });
  assert.equal(unlockedResult.length, 1);
  assert.equal(unlockedResult[0].id, 'ws-1');

  const vipUnlockedResult = getPublicVisibleWorkshopsForBusiness({
    business: {
      id: 'biz-10',
      workshopsAddonUnlocked: false,
      subscriptionPlan: 'پکیج سالن و کلینیک VIP 👑',
      subscriptionStatus: SubscriptionStatus.Active,
    },
    workshops: [sampleWorkshop, draftWorkshop, otherBizWorkshop],
  });
  assert.equal(vipUnlockedResult.length, 1);
  assert.equal(vipUnlockedResult[0].id, 'ws-1');
});

test('getWorkshopPricingSummary computes free, full paid, and deposit modes accurately', () => {
  const free = getWorkshopPricingSummary({
    pricingType: 'FREE',
    priceToman: 0,
    depositToman: 0,
  });
  assert.equal(free.payableNowToman, 0);
  assert.equal(free.paymentStatusOnSuccess, 'FREE');

  const deposit = getWorkshopPricingSummary({
    pricingType: 'PAID_DEPOSIT',
    priceToman: 4500000,
    depositToman: 1000000,
  });
  assert.equal(deposit.payableNowToman, 1000000);
  assert.equal(deposit.paymentStatusOnSuccess, 'DEPOSIT_PAID');

  const full = getWorkshopPricingSummary({
    pricingType: 'PAID_FULL',
    priceToman: 2500000,
    depositToman: 0,
  });
  assert.equal(full.payableNowToman, 2500000);
  assert.equal(full.paymentStatusOnSuccess, 'PAID');
});

test('computeWorkshopCapacityStats calculates seats, attendance, and full state', () => {
  const regs: WorkshopRegistrationItem[] = [
    {
      id: 'r1',
      workshopId: 'ws-1',
      businessId: 'biz-10',
      attendeeName: 'نگار احمدی',
      attendeePhone: '09131112233',
      paymentStatus: 'DEPOSIT_PAID',
      amountPaidToman: 1000000,
      attended: true,
      registeredAtJalali: '۱۴۰۵/۰۸/۲۶',
      registeredAtMs: 1700000100000,
    },
    {
      id: 'r2',
      workshopId: 'ws-1',
      businessId: 'biz-10',
      attendeeName: 'مریم شریفی',
      attendeePhone: '09132223344',
      paymentStatus: 'DEPOSIT_PAID',
      amountPaidToman: 1000000,
      attended: false,
      registeredAtJalali: '۱۴۰۵/۰۸/۲۶',
      registeredAtMs: 1700000200000,
    },
  ];
  const stats = computeWorkshopCapacityStats(
    { id: 'ws-1', capacity: 2 },
    regs
  );
  assert.equal(stats.registeredCount, 2);
  assert.equal(stats.remainingSeats, 0);
  assert.equal(stats.isFull, true);
  assert.equal(stats.attendedCount, 1);
  assert.equal(stats.fillPercent, 100);
});

test('buildWorkshopDirectSharePath formats salon and pro links cleanly', () => {
  assert.equal(
    buildWorkshopDirectSharePath({
      businessSlug: 'royal-golzar',
      businessType: 'WOMEN_SALON',
      workshopId: 'ws-1',
    }),
    '/me/book/royal-golzar?tab=workshops&workshop=ws-1'
  );
  assert.equal(
    buildWorkshopDirectSharePath({
      businessSlug: 'sara-master',
      businessType: 'INDEPENDENT_SPECIALIST',
      workshopId: 'ws-7',
    }),
    '/me/book/sara-master?tab=workshops&workshop=ws-7'
  );
});
