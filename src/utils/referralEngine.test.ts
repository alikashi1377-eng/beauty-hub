import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCommissionAmountToman,
  computeReferralFirstPlanPricing,
  evaluateAdminPromoCode,
  generateBusinessReferralCode,
  isBusinessEligibleForReferralDiscount,
  REFERRAL_FIRST_PLAN_DISCOUNT_PERCENT,
  REFERRER_REWARD_TOMAN,
  resolveReferralCodeOwner,
  sanitizeReferralSettings,
} from './referralEngine';
import { generateCustomerReferralCode } from './customerPortalLogic';
import { resolveBusinessSubscriptionQuotaStatus } from './financialEngine';
import { computeNextBusinessMetaForOrder } from './panelBusinessLogic';
import {
  AdminPromoCodeItem,
  BusinessItem,
  BusinessType,
  CustomerRecord,
  ReferralRedemptionItem,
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

test('فعال‌سازی پلن‌های pro و basic به درستی سهمیه، تاریخ انقضای ۳۰ روزه و عدم شمول مجدد تخفیف معرف را اعمال می‌کند', () => {
  const nowIso = '2026-12-14T10:00:00.000Z';
  const nowMs = Date.parse(nowIso);
  const metaResult = computeNextBusinessMetaForOrder(
    {},
    {
      orderId: 'ZBL-PLAN-PRO-1',
      businessId: 'biz-pro',
      businessName: 'سالن تست پرو',
      purpose: 'subscription_plan',
      amountToman: 545_000,
      targetPlanId: 'pro',
      planIncludedSms: 100,
    },
    nowIso
  );

  assert.equal(metaResult.alreadyFulfilled, false);
  assert.equal(metaResult.nextExtraJson.subscriptionPlan, 'pro');
  assert.equal(metaResult.nextExtraJson.subscriptionStatus, 'ACTIVE');
  assert.equal(metaResult.nextExtraJson.trialDaysRemaining, 30);
  assert.equal(
    metaResult.nextExtraJson.planExpiresAtMs,
    nowMs + 30 * 24 * 60 * 60 * 1000
  );
  assert.equal(metaResult.nextExtraJson.planCycleStartedAtMs, nowMs);
  assert.equal(metaResult.nextExtraJson.planSmsUsedInCycle, 0);

  const proBiz = makeBiz({
    id: 'biz-pro',
    subscriptionPlan: 'pro',
    subscriptionStatus: SubscriptionStatus.Active,
    planCycleStartedAtMs: Number(metaResult.nextExtraJson.planCycleStartedAtMs),
    planExpiresAtMs: Number(metaResult.nextExtraJson.planExpiresAtMs),
  });
  const proQuota = resolveBusinessSubscriptionQuotaStatus({
    business: proBiz,
    appointments: [],
    nowMs,
  });
  assert.equal(proQuota.isFreeTrial, false);
  assert.equal(proQuota.activePackage?.id, 'plan-professional');
  assert.equal(proQuota.quotaLimit, 130);
  assert.equal(isBusinessEligibleForReferralDiscount(proBiz), false);

  const basicBiz = makeBiz({
    id: 'biz-basic',
    subscriptionPlan: 'basic',
    subscriptionStatus: SubscriptionStatus.Active,
  });
  const basicQuota = resolveBusinessSubscriptionQuotaStatus({
    business: basicBiz,
    appointments: [],
    nowMs,
  });
  assert.equal(basicQuota.isFreeTrial, false);
  assert.equal(basicQuota.activePackage?.id, 'plan-independent');
  assert.equal(basicQuota.quotaLimit, 50);
  assert.equal(isBusinessEligibleForReferralDiscount(basicBiz), false);
});

test('sanitizeReferralSettings clamps bounds and preserves defaults', () => {
  const high = sanitizeReferralSettings({
    enabled: true,
    firstPlanDiscountPercent: 120,
    referrerRewardToman: -5000,
    maxDiscountToman: 0,
    helperNote: '  تست  ',
  });
  assert.equal(high.firstPlanDiscountPercent, 90);
  assert.equal(high.referrerRewardToman, 0);
  assert.equal(high.maxDiscountToman, null);
  assert.equal(high.helperNote, 'تست');

  const defaults = sanitizeReferralSettings(null);
  assert.equal(defaults.enabled, true);
  assert.equal(defaults.firstPlanDiscountPercent, 50);
  assert.equal(defaults.referrerRewardToman, 100_000);
});

test('evaluateAdminPromoCode enforces percent cap, fixed discount, plan restriction, usage cap, oncePerBusiness, expiry, and inactive state', () => {
  const basePromo: AdminPromoCodeItem = {
    id: 'promo-1',
    code: 'SARA30',
    title: 'کمپین سارا',
    discountType: 'PERCENT',
    discountValue: 40,
    maxDiscountToman: 300_000,
    allowedPlanIds: ['pro', 'vip'],
    maxTotalUses: 2,
    oncePerBusiness: true,
    expiresAtJalali: '1410/01/01',
    isActive: true,
    assignedOwnerName: 'سارا رضایی',
    assignedEntityType: 'MARKETER',
    commissionType: 'PERCENT',
    commissionValue: 10,
    usedCount: 0,
    totalDiscountGivenToman: 0,
    totalCommissionAccruedToman: 0,
    createdAtJalali: '1405/09/01',
    createdAtMs: 0,
    updatedAtMs: 0,
  };

  // درصد با سقف ریالی روی پلن پرو
  const proOk = evaluateAdminPromoCode({
    promo: basePromo,
    planId: 'plan-professional',
    planPriceToman: 1_090_000,
    businessId: 'biz-new',
    redemptions: [],
  });
  assert.equal(proOk.eligible, true);
  assert.equal(proOk.discountAmountToman, 300_000);
  assert.equal(proOk.finalPayableToman, 790_000);
  assert.equal(proOk.commissionAmountToman, 79_000);

  // پلن غیرمجاز
  const basicDenied = evaluateAdminPromoCode({
    promo: basePromo,
    planId: 'plan-independent',
    planPriceToman: 690_000,
    businessId: 'biz-new',
    redemptions: [],
  });
  assert.equal(basicDenied.eligible, false);

  // استفاده قبلی توسط همین کسب‌وکار
  const existingRedemption: ReferralRedemptionItem = {
    id: 'red-1',
    referralCode: 'SARA30',
    sourceType: 'ADMIN_PROMO',
    promoCodeId: 'promo-1',
    referrerType: 'MARKETER',
    referrerEntityId: 'm-1',
    referrerName: 'سارا رضایی',
    referredBusinessId: 'biz-new',
    referredBusinessName: 'سالن آ',
    paymentOrderId: 'ord-1',
    planId: 'pro',
    planTitle: 'حرفه‌ای',
    originalAmountToman: 1_090_000,
    discountAmountToman: 300_000,
    finalAmountToman: 790_000,
    rewardAmountToman: 79_000,
    redeemedAtJalali: '1405/09/01',
    redeemedAtMs: Date.now(),
  };
  const repeatDenied = evaluateAdminPromoCode({
    promo: basePromo,
    planId: 'pro',
    planPriceToman: 1_090_000,
    businessId: 'biz-new',
    redemptions: [existingRedemption],
  });
  assert.equal(repeatDenied.eligible, false);

  // تکمیل ظرفیت کل
  const exhausted = evaluateAdminPromoCode({
    promo: { ...basePromo, usedCount: 2 },
    planId: 'pro',
    planPriceToman: 1_090_000,
    businessId: 'biz-other',
    redemptions: [],
  });
  assert.equal(exhausted.eligible, false);

  // غیرفعال
  const inactive = evaluateAdminPromoCode({
    promo: { ...basePromo, isActive: false },
    planId: 'pro',
    planPriceToman: 1_090_000,
    businessId: 'biz-other',
    redemptions: [],
  });
  assert.equal(inactive.eligible, false);

  // تاریخ منقضی
  const expired = evaluateAdminPromoCode({
    promo: { ...basePromo, expiresAtJalali: '1399/01/01' },
    planId: 'pro',
    planPriceToman: 1_090_000,
    businessId: 'biz-other',
    redemptions: [],
  });
  assert.equal(expired.eligible, false);

  // تخفیف مبلغ ثابت و پورسانت ثابت
  const fixedRes = evaluateAdminPromoCode({
    promo: {
      ...basePromo,
      discountType: 'FIXED',
      discountValue: 250_000,
      commissionType: 'FIXED',
      commissionValue: 80_000,
      allowedPlanIds: [],
    },
    planId: 'basic',
    planPriceToman: 690_000,
    businessId: 'biz-other',
    redemptions: [],
  });
  assert.equal(fixedRes.eligible, true);
  assert.equal(fixedRes.discountAmountToman, 250_000);
  assert.equal(fixedRes.finalPayableToman, 440_000);
  assert.equal(fixedRes.commissionAmountToman, 80_000);
  assert.equal(computeCommissionAmountToman('NONE', 50_000, 500_000), 0);
});

test('computeReferralFirstPlanPricing reflects live referralSettings and allows ADMIN_PROMO even on redeemed businesses', () => {
  const newTrialBiz = makeBiz({
    id: 'biz-trial-live',
    subscriptionPlan: 'شروع رایگان (پایه)',
    subscriptionStatus: SubscriptionStatus.Trial,
    referralDiscountRedeemed: false,
  });
  const globalOwner = {
    code: 'TM-555555',
    referrerType: 'BUSINESS' as const,
    referrerEntityId: 'biz-ref',
    referrerName: 'سالن مرجع',
    sourceType: 'GLOBAL_REFERRAL' as const,
  };
  const customSettingsPricing = computeReferralFirstPlanPricing({
    planPriceToman: 1_000_000,
    business: newTrialBiz,
    activeReferralOwner: globalOwner,
    referralSettings: {
      enabled: true,
      firstPlanDiscountPercent: 30,
      referrerRewardToman: 150_000,
      maxDiscountToman: null,
    },
  });
  assert.equal(customSettingsPricing.hasDiscount, true);
  assert.equal(customSettingsPricing.discountPercent, 30);
  assert.equal(customSettingsPricing.discountAmountToman, 300_000);
  assert.equal(customSettingsPricing.finalPayableToman, 700_000);
  assert.equal(customSettingsPricing.rewardAmountToman, 150_000);

  // توقف برنامه سراسری جلوی تخفیف معرفی عادی را می‌گیرد
  const pausedPricing = computeReferralFirstPlanPricing({
    planPriceToman: 1_000_000,
    business: newTrialBiz,
    activeReferralOwner: globalOwner,
    referralSettings: {
      enabled: false,
      firstPlanDiscountPercent: 30,
      referrerRewardToman: 150_000,
    },
  });
  assert.equal(pausedPricing.hasDiscount, false);

  // کد اختصاصی مدیر حتی برای کسب‌وکاری که قبلاً از معرفی عادی استفاده کرده اعمال می‌شود
  const promo: AdminPromoCodeItem = {
    id: 'promo-vip',
    code: 'VIP20',
    title: 'تخفیف تمدید VIP',
    discountType: 'PERCENT',
    discountValue: 20,
    maxDiscountToman: null,
    allowedPlanIds: ['vip'],
    maxTotalUses: 10,
    oncePerBusiness: true,
    expiresAtJalali: null,
    isActive: true,
    commissionType: 'FIXED',
    commissionValue: 120_000,
    usedCount: 0,
    totalDiscountGivenToman: 0,
    totalCommissionAccruedToman: 0,
    createdAtJalali: '1405/09/01',
    createdAtMs: 0,
    updatedAtMs: 0,
  };
  const redeemedBiz = makeBiz({
    id: 'biz-already-paid',
    subscriptionPlan: 'vip',
    subscriptionStatus: SubscriptionStatus.Active,
    referralDiscountRedeemed: true,
  });
  const resolved = resolveReferralCodeOwner({
    code: 'vip20',
    promoCodes: [promo],
    referralSettings: { enabled: false },
    planId: 'plan-vip-brand',
    currentBusiness: redeemedBiz,
  });
  assert.equal(resolved.valid, true);
  assert.equal(resolved.owner?.sourceType, 'ADMIN_PROMO');

  const promoPricing = computeReferralFirstPlanPricing({
    planPriceToman: 1_690_000,
    planId: 'plan-vip-brand',
    business: redeemedBiz,
    activeReferralOwner: resolved.owner,
    promoCodes: [promo],
    redemptions: [],
  });
  assert.equal(promoPricing.hasDiscount, true);
  assert.equal(promoPricing.discountAmountToman, 338_000);
  assert.equal(promoPricing.finalPayableToman, 1_352_000);
  assert.equal(promoPricing.rewardAmountToman, 120_000);
});
