import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCampaignAndDiscountPayloads,
  buildStoryShareCaption,
  computeStoryDiscountPreview,
  extractAvailableStorySlotsForBusiness,
  generateCampaignDiscountCode,
  resolveCanonicalStoryTemplate,
  resolveCanonicalStoryTheme,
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

test('resolveCanonicalStoryTemplate and resolveCanonicalStoryTheme map canonical and legacy keys', () => {
  assert.equal(resolveCanonicalStoryTemplate('DISCOUNT_CAMPAIGN'), 'OCCASION_PASS');
  assert.equal(resolveCanonicalStoryTemplate('SALON_SHOWCASE'), 'GLASS_ANNOUNCEMENT');
  assert.equal(resolveCanonicalStoryTemplate('EMPTY_SLOTS'), 'EMPTY_SLOTS');
  assert.equal(resolveCanonicalStoryTemplate('SERVICE_MENU'), 'SERVICE_MENU');
  assert.equal(resolveCanonicalStoryTemplate('QUICK_OFFER'), 'QUICK_OFFER');

  assert.equal(resolveCanonicalStoryTheme('YALDA_POMEGRANATE'), 'YALDA_POMEGRANATE');
  assert.equal(resolveCanonicalStoryTheme('TIMETO_ICE'), 'TIMETO_ICE');
  assert.equal(resolveCanonicalStoryTheme('ROSE_LUXE'), 'ROSE_CHAMPAIGN');
  assert.equal(resolveCanonicalStoryTheme('EMERALD_FRESH'), 'EMERALD_SILK');
  assert.equal(resolveCanonicalStoryTheme('ROYAL_BLUE'), 'TIMETO_NAVY');
});

test('generateCampaignDiscountCode produces Yalda codes and avoids duplicates', () => {
  const yaldaCode = generateCampaignDiscountCode({
    occasionId: 'YALDA',
    title: 'جشنواره شب یلدا',
    discountType: 'PERCENT',
    discountValue: 20,
    existingCodes: [],
  });
  assert.equal(yaldaCode, 'YALDA20');

  const deduped = generateCampaignDiscountCode({
    occasionId: 'YALDA',
    title: 'شب یلدا',
    discountType: 'PERCENT',
    discountValue: 20,
    existingCodes: ['yalda20', 'YALDA202'],
  });
  assert.equal(deduped, 'YALDA203');
});

test('buildCampaignAndDiscountPayloads builds valid campaign + active discount code payloads', () => {
  const now = Date.now();
  const result = buildCampaignAndDiscountPayloads({
    businessId: 'biz-1',
    title: 'جشنواره شب یلدا',
    occasionId: 'YALDA',
    discountType: 'PERCENT',
    discountValue: 25,
    applyToAllServices: false,
    applicableServiceIds: ['srv-1', 'srv-2', 'srv-1'],
    usesPerCustomer: 2,
    startEpochMs: now,
    endEpochMs: now + 3 * 86_400_000,
    startLabelFa: '۲۸ آذر ۱۴۰۵',
    endLabelFa: '۳۰ آذر ۱۴۰۵',
    customPromoCode: ' yalda25 ',
    existingCodes: [],
  });

  assert.equal(result.promoCode, 'YALDA25');
  assert.equal(result.dateRangeLabel, '۲۸ آذر ۱۴۰۵ تا ۳۰ آذر ۱۴۰۵');
  assert.equal(result.campaignPayload.discountPercent, 25);
  assert.match(result.campaignPayload.targetSegment, /YALDA25/);
  assert.equal(result.discountCodePayload.code, 'YALDA25');
  assert.equal(result.discountCodePayload.isActive, true);
  assert.equal(result.discountCodePayload.applyToAllServices, false);
  assert.deepEqual(result.discountCodePayload.applicableServiceIds, ['srv-1', 'srv-2']);
  assert.ok((result.discountCodePayload.expiresAtMs || 0) > Date.now());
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

test('buildStoryShareCaption formats campaign, promo code, and showcase captions cleanly', () => {
  const caption = buildStoryShareCaption({
    template: 'DISCOUNT_CAMPAIGN',
    businessName: 'سالن ماه‌چهره',
    headline: 'جشنواره شب یلدا',
    badgeText: '۲۰٪ تخفیف',
    promoCode: 'YALDA20',
    dateRangeText: '۲۸ تا ۳۰ آذر',
    bookingUrl: 'https://timeto.ir/salon/mahchehreh',
  });
  assert.match(caption, /سالن ماه‌چهره/);
  assert.match(caption, /۲۰٪ تخفیف/);
  assert.match(caption, /YALDA20/);
  assert.match(caption, /timeto\.ir\/salon\/mahchehreh/);

  const glassCaption = buildStoryShareCaption({
    template: 'GLASS_ANNOUNCEMENT',
    businessName: 'آرایشگاه سارا',
    headline: 'رزرو آنلاین',
    bookingUrl: 'https://timeto.ir/salon/sara',
  });
  assert.match(glassCaption, /آرایشگاه سارا/);
  assert.match(glassCaption, /timeto\.ir\/salon\/sara/);
});
