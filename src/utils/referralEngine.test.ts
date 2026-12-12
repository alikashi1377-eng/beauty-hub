import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReferralFirstPlanPricing,
  generateBusinessReferralCode,
  REFERRAL_FIRST_PLAN_DISCOUNT_PERCENT,
  REFERRER_REWARD_TOMAN,
  resolveReferralCodeOwner,
} from './referralEngine';
import { generateCustomerReferralCode } from './customerPortalLogic';
import {
  BusinessItem,
  BusinessType,
  CustomerRecord,
  SubscriptionStatus,
} from '../types';

function makeBiz(overrides: Partial<BusinessItem> = {}): BusinessItem {
  return {
    id: 'biz-a',
    slug: 'salon-a',
    name: 'سالن زیبایی آیرا',
    type: BusinessType.WomenSalon,
    typeLabel: 'سالن زیبایی',
    categorySlug: 'hair-color',
    city: 'تهران',
    neighborhood: 'ونک',
    address: 'تهران',
    phoneDisplay: '09121112233',
    ownerName: 'نیلوفر رضایی',
    ownerPhone: '09121112233',
    rating: 5,
    reviewCount: 0,
    startingPriceToman: 500_000,
    shortDescription: '',
    aboutText: '',
    verifiedBadge: false,
    approvalStatus: 'APPROVED',
    subscriptionPlan: 'شروع رایگان (پایه)',
    subscriptionStatus: SubscriptionStatus.Trial,
    workingHours: [],
    visualTheme: 'violet',
    ...overrides,
  };
}

function makeCustomer(overrides: Partial<CustomerRecord> = {}): CustomerRecord {
  return {
    id: 'cust-1',
    fullName: 'زهرا کریمی',
    phone: '09134445566',
    phoneMasked: '0913***5566',
    city: 'اصفهان',
    totalVisits: 2,
    lastVisitJalali: '1405/09/01',
    totalSpentToman: 900_000,
    favoriteService: 'رنگ مو',
    notes: '',
    ...overrides,
  };
}

test('resolveReferralCodeOwner resolves customer codes and business codes accurately and blocks self-referral', () => {
  const referrerBiz = makeBiz({
    id: 'biz-referrer',
    name: 'کلینیک نورا',
    ownerName: 'مریم امینی',
    ownerPhone: '09127778899',
  });
  const referrerCust = makeCustomer({
    id: 'cust-99',
    fullName: 'سارا محمدی',
    phone: '09135556677',
  });
  const currentBiz = makeBiz({
    id: 'biz-new',
    name: 'سالن جدید من',
    ownerName: 'حدیث حسینی',
    ownerPhone: '09129990011',
  });

  const custCode = generateCustomerReferralCode('09135556677');
  const bizCode = generateBusinessReferralCode('09127778899');
  const ownCustCode = generateCustomerReferralCode('09129990011');
  const ownBizCode = generateBusinessReferralCode('09129990011');

  const custMatch = resolveReferralCodeOwner({
    code: custCode,
    businesses: [referrerBiz, currentBiz],
    customers: [referrerCust],
    currentBusiness: currentBiz,
  });
  assert.equal(custMatch.valid, true);
  assert.equal(custMatch.owner?.referrerType, 'CUSTOMER');
  assert.equal(custMatch.owner?.referrerName, 'سارا محمدی');
  assert.equal(custMatch.owner?.code, custCode);

  const bizMatch = resolveReferralCodeOwner({
    code: bizCode.toLowerCase(),
    businesses: [referrerBiz, currentBiz],
    customers: [referrerCust],
    currentBusiness: currentBiz,
  });
  assert.equal(bizMatch.valid, true);
  assert.equal(bizMatch.owner?.referrerType, 'BUSINESS');
  assert.equal(bizMatch.owner?.referrerEntityId, 'biz-referrer');
  assert.ok(bizMatch.owner?.referrerName.includes('کلینیک نورا'));

  const selfCustomerRes = resolveReferralCodeOwner({
    code: ownCustCode,
    businesses: [referrerBiz, currentBiz],
    customers: [referrerCust],
    currentBusiness: currentBiz,
  });
  assert.equal(selfCustomerRes.valid, false);

  const selfBizRes = resolveReferralCodeOwner({
    code: ownBizCode,
    businesses: [referrerBiz, currentBiz],
    customers: [referrerCust],
    currentBusiness: currentBiz,
  });
  assert.equal(selfBizRes.valid, false);

  const invalidRes = resolveReferralCodeOwner({
    code: 'INVALID-000',
    businesses: [referrerBiz, currentBiz],
    customers: [referrerCust],
    currentBusiness: currentBiz,
  });
  assert.equal(invalidRes.valid, false);
});

test('computeReferralFirstPlanPricing applies exact 50% discount only before first paid plan redemption', () => {
  const newTrialBiz = makeBiz({
    id: 'biz-trial',
    subscriptionPlan: 'شروع رایگان (پایه)',
    subscriptionStatus: SubscriptionStatus.Trial,
    referralDiscountRedeemed: false,
  });
  const redeemedBiz = makeBiz({
    id: 'biz-redeemed',
    subscriptionPlan: 'پکیج حرفه‌ای ⭐ (پرفروش)',
    subscriptionStatus: SubscriptionStatus.Active,
    referralDiscountRedeemed: true,
  });

  const owner = {
    code: 'TM-123456',
    referrerType: 'BUSINESS' as const,
    referrerEntityId: 'biz-referrer',
    referrerName: 'کلینیک نورا',
  };

  const firstPurchase = computeReferralFirstPlanPricing({
    planPriceToman: 1_090_000,
    business: newTrialBiz,
    activeReferralOwner: owner,
  });
  assert.equal(firstPurchase.hasDiscount, true);
  assert.equal(firstPurchase.discountPercent, REFERRAL_FIRST_PLAN_DISCOUNT_PERCENT);
  assert.equal(firstPurchase.discountAmountToman, 545_000);
  assert.equal(firstPurchase.finalPayableToman, 545_000);
  assert.equal(REFERRER_REWARD_TOMAN, 100_000);

  const secondPurchase = computeReferralFirstPlanPricing({
    planPriceToman: 1_090_000,
    business: redeemedBiz,
    activeReferralOwner: owner,
  });
  assert.equal(secondPurchase.hasDiscount, false);
  assert.equal(secondPurchase.discountAmountToman, 0);
  assert.equal(secondPurchase.finalPayableToman, 1_090_000);
});
