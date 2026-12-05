import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBusinessProfileCompletion,
  resolveNextOnboardingStepHref,
} from './BusinessProfileCompletionWidget';
import {
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessType,
  SubscriptionStatus,
} from '../../types';

const VALID_TEST_SHEBA = 'IR120170000000123456789012';

const baseBusiness: BusinessItem = {
  id: 'biz-test-1',
  slug: 'test-salon',
  name: 'سالن تست',
  type: BusinessType.WomenSalon,
  typeLabel: 'سالن زیبایی زنانه',
  categorySlug: 'hair-color',
  city: 'اصفهان',
  neighborhood: 'درچه',
  address: 'اصفهان، درچه، خیابان اصلی',
  phoneDisplay: '09131234567',
  rating: 4.9,
  reviewCount: 10,
  startingPriceToman: 350000,
  shortDescription: 'توضیح کوتاه سالن زیبایی',
  aboutText: 'توضیحات کامل درباره سالن زیبایی تست با بیش از بیست و پنج کاراکتر',
  verifiedBadge: true,
  approvalStatus: 'APPROVED',
  subscriptionPlan: 'شروع رایگان',
  subscriptionStatus: SubscriptionStatus.Trial,
  workingHours: [
    { dayName: 'شنبه', isOpen: true, openTime: '09:00', closeTime: '18:00' },
  ],
  visualTheme: 'rose',
  mapLat: 32.6,
  mapLng: 51.6,
  avatarUrl: 'https://example.com/photo.jpg',
  instagramHandle: '@test.salon',
};

test('computeBusinessProfileCompletion returns only incomplete steps including financial_info and 100% when all completed', () => {
  const partial = computeBusinessProfileCompletion({
    business: { ...baseBusiness, workingHoursConfigured: false },
    services: [],
    specialists: [],
    gallery: [],
    plans: [],
  });

  // Only basic_location (20%) is complete; services (25%), working_hours (20%), specialists (15%), financial_info (20%) are incomplete
  assert.equal(partial.totalPercent, 20);
  assert.equal(partial.incompleteSteps.length, 4);
  assert.equal(
    partial.incompleteSteps.some((s) => s.id === 'basic_location'),
    false
  );
  assert.equal(
    partial.incompleteSteps.some((s) => s.id === 'financial_info'),
    true
  );

  const complete = computeBusinessProfileCompletion({
    business: {
      ...baseBusiness,
      workingHoursConfigured: true,
      bankShebaNumber: VALID_TEST_SHEBA,
      bankCardNumber: '6037997112345678',
      bankAccountHolder: 'سارا محمدی',
      contractAccepted: true,
    },
    services: [
      {
        id: 's1',
        businessId: 'biz-test-1',
        categorySlug: 'hair-color',
        title: 'کوتاهی مو',
        category: 'مو و رنگ',
        durationMinutes: 45,
        priceToman: 350000,
        description: '',
        isActive: true,
      },
    ],
    specialists: [
      {
        id: 'sp1',
        businessId: 'biz-test-1',
        slug: 'sp-1',
        fullName: 'مریم رضایی',
        roleTitle: 'متخصص مو',
        experienceYears: 5,
        rating: 5,
        reviewCount: 4,
        specialties: ['کوتاهی'],
        bio: '',
        isIndependent: false,
        isActive: true,
      },
    ],
    gallery: [
      {
        id: 'g1',
        businessId: 'biz-test-1',
        title: 'نمونه ۱',
        categoryLabel: 'مو',
        theme: 'rose',
      },
    ],
    plans: [],
  });

  assert.equal(complete.totalPercent, 100);
  assert.equal(complete.incompleteSteps.length, 0);
  assert.equal(complete.nextIncompleteStep, null);
});

test('missing mapLat/mapLng does not cause Step 1 loop when name and address are valid', () => {
  const withoutCoords: BusinessItem = {
    ...baseBusiness,
    mapLat: undefined,
    mapLng: undefined,
    workingHoursConfigured: true,
    bankShebaNumber: VALID_TEST_SHEBA,
    contractAccepted: true,
  };
  const next = resolveNextOnboardingStepHref({
    business: withoutCoords,
    services: [
      {
        id: 's1',
        businessId: 'biz-test-1',
        categorySlug: 'hair-color',
        title: 'رنگ مو',
        category: 'مو',
        durationMinutes: 60,
        priceToman: 500000,
        description: '',
        isActive: true,
      },
    ],
    specialists: [
      {
        id: 'sp1',
        businessId: 'biz-test-1',
        slug: 'sp-1',
        fullName: 'مریم',
        roleTitle: 'متخصص',
        experienceYears: 3,
        rating: 5,
        reviewCount: 1,
        specialties: ['مو'],
        bio: '',
        isIndependent: false,
        isActive: true,
      },
    ],
    currentStepId: 'financial_info',
  });
  assert.equal(next.isAllCompleted, true);
  assert.equal(next.nextHref, '/app');
});

test('active affiliated specialist satisfies step 4 in resolveNextOnboardingStepHref without looping', () => {
  const activeAff: BusinessSpecialistAffiliation = {
    id: 'aff-1',
    hostBusinessId: 'biz-test-1',
    specialistBusinessId: 'biz-spec-9',
    specialistName: 'سارا کاظمی',
    specialistPhone: '09131112233',
    status: 'ACTIVE',
    initiatedBy: 'HOST',
    settlementMode: 'INDEPENDENT_PAYOUT',
    commissionPercent: 0,
    allowedCategorySlugs: ['nail-services'],
    showAffiliationPublicly: true,
    createdAtJalali: '۱۴۰۵/۰۸/۱۰',
  };
  const next = resolveNextOnboardingStepHref({
    business: {
      ...baseBusiness,
      workingHoursConfigured: true,
      bankShebaNumber: VALID_TEST_SHEBA,
      contractAccepted: true,
    },
    services: [
      {
        id: 's1',
        businessId: 'biz-test-1',
        categorySlug: 'nail-services',
        title: 'کاشت ناخن',
        category: 'ناخن',
        durationMinutes: 60,
        priceToman: 450000,
        description: '',
        isActive: true,
      },
    ],
    specialists: [],
    affiliations: [activeAff],
    currentStepId: 'financial_info',
  });
  assert.equal(next.isAllCompleted, true);
  assert.equal(next.nextHref, '/app');
});

test('independent specialist completing step 5 (financial_info) after working_hours routes to /app with no loop', () => {
  const specialistBusiness: BusinessItem = {
    ...baseBusiness,
    id: 'biz-spec-1',
    type: BusinessType.IndependentSpecialist,
    workingHoursConfigured: true,
    bankShebaNumber: VALID_TEST_SHEBA,
    bankCardNumber: '6037997112345678',
    bankAccountHolder: 'زهرا کریمی',
    contractAccepted: true,
  };

  const next = resolveNextOnboardingStepHref({
    business: specialistBusiness,
    services: [
      {
        id: 'srv-spec-1',
        businessId: 'biz-spec-1',
        categorySlug: 'nail-services',
        title: 'کاشت ناخن ژل',
        category: 'ناخن',
        durationMinutes: 60,
        priceToman: 450000,
        description: '',
        isActive: true,
      },
    ],
    specialists: [
      {
        id: 'sp-spec-1',
        businessId: 'biz-spec-1',
        slug: 'sp-spec-1',
        fullName: 'زهرا کریمی',
        roleTitle: 'متخصص ناخن',
        experienceYears: 4,
        rating: 5,
        reviewCount: 0,
        specialties: ['کاشت ناخن'],
        bio: '',
        isIndependent: true,
        isActive: true,
      },
    ],
    currentStepId: 'financial_info',
  });

  assert.equal(next.isAllCompleted, true);
  assert.equal(next.nextHref, '/app');
});
