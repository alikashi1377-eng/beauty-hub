import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoryShareCaption,
  computeStoryDiscountPreview,
  extractAvailableStorySlotsForBusiness,
} from './storyMakerLogic';
import { BusinessItem, BusinessType, SubscriptionStatus } from '../types';

test('computeStoryDiscountPreview calculates percent and fixed discounts accurately', () => {
  const pct = computeStoryDiscountPreview({
    sampleBasePriceToman: 1_000_000,
    discountType: 'PERCENT',
    discountValue: 20,
  });
  assert.equal(pct.discountedPriceToman, 800_000);
  assert.equal(pct.savedAmountToman, 200_000);
  assert.equal(pct.badgeText, '۲۰٪ تخفیف');

  const fixed = computeStoryDiscountPreview({
    sampleBasePriceToman: 500_000,
    discountType: 'FIXED',
    discountValue: 150_000,
  });
  assert.equal(fixed.discountedPriceToman, 350_000);
  assert.equal(fixed.savedAmountToman, 150_000);
});

test('extractAvailableStorySlotsForBusiness excludes blocked time ranges', () => {
  const biz: BusinessItem = {
    id: 'biz-test',
    slug: 'test-salon',
    name: 'سالن تست',
    type: BusinessType.WomenSalon,
    typeLabel: 'سالن زیبایی',
    categorySlug: 'nail',
    city: 'اصفهان',
    neighborhood: 'جلفا',
    address: 'خیابان نظر',
    phoneDisplay: '۰۳۱۳۶۲۰۰۰',
    rating: 4.9,
    reviewCount: 12,
    startingPriceToman: 400_000,
    shortDescription: 'تست',
    aboutText: 'تست',
    verifiedBadge: true,
    approvalStatus: 'APPROVED',
    subscriptionPlan: 'رایگان',
    subscriptionStatus: SubscriptionStatus.Active,
    visualTheme: 'slate',
    workingHours: [
      { dayName: 'شنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۱۶:۰۰' },
      { dayName: 'یکشنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۱۶:۰۰' },
      { dayName: 'دوشنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۱۶:۰۰' },
      { dayName: 'سه‌شنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۱۶:۰۰' },
      { dayName: 'چهارشنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۱۶:۰۰' },
      { dayName: 'پنج‌شنبه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۱۶:۰۰' },
      { dayName: 'جمعه', isOpen: true, openTime: '۱۰:۰۰', closeTime: '۱۶:۰۰' },
    ],
    blockedTimeSlots: [
      {
        id: 'blk-all-morning',
        title: 'کار شخصی',
        mode: 'WEEKLY',
        weekdays: [
          'شنبه',
          'یکشنبه',
          'دوشنبه',
          'سه‌شنبه',
          'چهارشنبه',
          'پنج‌شنبه',
          'جمعه',
        ],
        startTime: '۱۰:۰۰',
        endTime: '۱۳:۰۰',
        scope: 'ALL',
        isActive: true,
        createdAtMs: 1,
      },
    ],
  };

  const res = extractAvailableStorySlotsForBusiness({
    business: biz,
    appointments: [],
    dayOffset: 0,
    maxSlots: 8,
  });

  assert.equal(res.slots.includes('۱۰:۰۰'), false);
  assert.equal(res.slots.includes('۱۱:۰۰'), false);
  assert.equal(res.slots.includes('۱۳:۰۰'), true);
});

test('buildStoryShareCaption formats discount and empty-slot captions cleanly', () => {
  const caption = buildStoryShareCaption({
    template: 'DISCOUNT_CAMPAIGN',
    businessName: 'سالن ماه‌چهره',
    headline: 'جشنواره پاییزه',
    badgeText: '۲۰٪ تخفیف',
    dateRangeText: '۱۶ تا ۱۹ آذر',
    bookingUrl: 'https://timeto.ir/salon/mahchehreh',
  });
  assert.match(caption, /سالن ماه‌چهره/);
  assert.match(caption, /۲۰٪ تخفیف/);
  assert.match(caption, /timeto\.ir\/salon\/mahchehreh/);
});
