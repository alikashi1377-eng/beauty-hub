import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBusinessProfileCompletion,
  isBusinessOnboardingRouteAllowed,
  resolveNextOnboardingStepHref,
} from './BusinessProfileCompletionWidget';
import {
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessType,
  SpecialistItem,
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

test('newly registered business starts at 0% with all 5 remaining steps and all routes unlocked', () => {
  const brandNew: BusinessItem = {
    ...baseBusiness,
    address: '',
    workingHoursConfigured: false,
    bankShebaNumber: undefined,
    contractAccepted: false,
  };

  const summary = computeBusinessProfileCompletion({
    business: brandNew,
    services: [],
    specialists: [],
    gallery: [],
    plans: [],
  });

  assert.equal(summary.totalPercent, 0);
  assert.equal(summary.completedSteps.length, 0);
  assert.equal(summary.incompleteSteps.length, 5);
  assert.equal(isBusinessOnboardingRouteAllowed('/app/calendar'), true);
  assert.equal(isBusinessOnboardingRouteAllowed('/app/customers'), true);
  assert.equal(isBusinessOnboardingRouteAllowed('/app/analytics'), true);
});

test('progressive step completion increments percentage cleanly and removes completed items from incompleteSteps', () => {
  // Step 1 complete (20%)
  const afterStep1 = computeBusinessProfileCompletion({
    business: { ...baseBusiness, workingHoursConfigured: false },
    services: [],
    specialists: [],
  });
  assert.equal(afterStep1.totalPercent, 20);
  assert.equal(afterStep1.completedSteps.length, 1);
  assert.equal(afterStep1.incompleteSteps.length, 4);
  assert.equal(
    afterStep1.incompleteSteps.some((s) => s.id === 'basic_location'),
    false
  );

  // Step 1 + Step 2 complete (45%)
  const oneService = [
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
  ];
  const afterStep2 = computeBusinessProfileCompletion({
    business: { ...baseBusiness, workingHoursConfigured: false },
    services: oneService,
    specialists: [],
  });
  assert.equal(afterStep2.totalPercent, 45);
  assert.equal(afterStep2.completedSteps.length, 2);
  assert.equal(afterStep2.incompleteSteps.length, 3);
  assert.equal(
    afterStep2.incompleteSteps.some((s) => s.id === 'services'),
    false
  );

  // Step 1 + 2 + 3 complete (65%)
  const afterStep3 = computeBusinessProfileCompletion({
    business: { ...baseBusiness, workingHoursConfigured: true },
    services: oneService,
    specialists: [],
  });
  assert.equal(afterStep3.totalPercent, 65);
  assert.equal(afterStep3.completedSteps.length, 3);
  assert.equal(afterStep3.incompleteSteps.length, 2);

  // Step 1 + 2 + 3 + 4 complete (80%)
  const oneSpec = [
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
  ];
  const afterStep4 = computeBusinessProfileCompletion({
    business: { ...baseBusiness, workingHoursConfigured: true },
    services: oneService,
    specialists: oneSpec,
  });
  assert.equal(afterStep4.totalPercent, 80);
  assert.equal(afterStep4.completedSteps.length, 4);
  assert.equal(afterStep4.incompleteSteps.length, 1);
  assert.equal(afterStep4.incompleteSteps[0].id, 'financial_info');

  // All 5 steps complete (100%)
  const complete = computeBusinessProfileCompletion({
    business: {
      ...baseBusiness,
      workingHoursConfigured: true,
      bankShebaNumber: VALID_TEST_SHEBA,
      bankCardNumber: '6037997112345678',
      bankAccountHolder: 'سارا محمدی',
      contractAccepted: true,
    },
    services: oneService,
    specialists: oneSpec,
  });

  assert.equal(complete.totalPercent, 100);
  assert.equal(complete.completedSteps.length, 5);
  assert.equal(complete.incompleteSteps.length, 0);
  assert.equal(complete.nextIncompleteStep, null);
  assert.equal(complete.isReadyForPublicShowcase, true);
});

test('missing mapLat/mapLng does not cause Step 1 regression when name and address are valid', () => {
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

test('active affiliated specialist satisfies step 4 cleanly', () => {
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

test('synthetic fallback specialist spec-ind-<id> does not falsely complete step 4 for salons', () => {
  const freshSalon: BusinessItem = {
    ...baseBusiness,
    id: 'biz-fresh-salon',
    slug: 'fresh-salon',
    type: BusinessType.WomenSalon,
    address: '',
    workingHoursConfigured: false,
    bankShebaNumber: '',
    contractAccepted: false,
  };
  const syntheticSpec: SpecialistItem = {
    id: 'spec-ind-biz-fresh-salon',
    businessId: 'biz-fresh-salon',
    slug: 'fresh-salon',
    fullName: 'مدیر سالن',
    roleTitle: 'متخصص و مدیر مرکز',
    experienceYears: 5,
    rating: 5,
    reviewCount: 0,
    specialties: ['مو'],
    bio: '',
    isIndependent: false,
    isActive: true,
  };

  const salonSummary = computeBusinessProfileCompletion({
    business: freshSalon,
    services: [],
    specialists: [syntheticSpec],
  });
  assert.equal(salonSummary.totalPercent, 0);
  assert.equal(
    salonSummary.steps.find((s) => s.id === 'specialists')?.completed,
    false
  );
  assert.equal(salonSummary.incompleteSteps.length, 5);

  const indSummary = computeBusinessProfileCompletion({
    business: {
      ...freshSalon,
      type: BusinessType.IndependentSpecialist,
    },
    services: [],
    specialists: [syntheticSpec],
  });
  assert.equal(
    indSummary.steps.find((s) => s.id === 'specialists')?.completed,
    true
  );
  assert.equal(indSummary.totalPercent, 15);
});

test('active affiliation matched by hostBusinessSlug satisfies step 4', () => {
  const slugAff: BusinessSpecialistAffiliation = {
    id: 'aff-slug-1',
    hostBusinessId: 'some-other-internal-uuid',
    hostBusinessSlug: 'test-salon',
    specialistBusinessId: 'biz-spec-2',
    specialistName: 'زهرا کریمی',
    specialistPhone: '09131112244',
    status: 'ACTIVE',
    initiatedBy: 'HOST',
    settlementMode: 'INDEPENDENT_PAYOUT',
    commissionPercent: 0,
    allowedCategorySlugs: ['nail-services'],
    showAffiliationPublicly: true,
    createdAtJalali: '۱۴۰۵/۰۸/۱۲',
  };
  const summary = computeBusinessProfileCompletion({
    business: { ...baseBusiness, workingHoursConfigured: true },
    services: [],
    specialists: [],
    affiliations: [slugAff],
  });
  assert.equal(summary.activeAffiliatedCount, 1);
  assert.equal(summary.steps.find((s) => s.id === 'specialists')?.completed, true);
});

test('pending invited affiliation and inactive specialist keep step 4 incomplete with clear status notes', () => {
  const pendingInvite: BusinessSpecialistAffiliation = {
    id: 'aff-inv-1',
    hostBusinessId: 'biz-test-1',
    specialistName: 'نرگس موسوی',
    specialistPhone: '09132223344',
    status: 'INVITED_BY_HOST',
    initiatedBy: 'HOST',
    settlementMode: 'INDEPENDENT_PAYOUT',
    commissionPercent: 0,
    allowedCategorySlugs: ['hair-color'],
    showAffiliationPublicly: true,
    createdAtJalali: '۱۴۰۵/۰۸/۱۲',
  };
  const invitedSummary = computeBusinessProfileCompletion({
    business: { ...baseBusiness, workingHoursConfigured: true },
    services: [],
    specialists: [],
    affiliations: [pendingInvite],
  });
  const invitedStep = invitedSummary.steps.find((s) => s.id === 'specialists');
  assert.equal(invitedSummary.pendingInvitedAffiliatedCount, 1);
  assert.equal(invitedStep?.completed, false);
  assert.match(invitedStep?.shortStatusNote || '', /دعوت/);

  const inactiveSpec: SpecialistItem = {
    id: 'sp-inactive-1',
    businessId: 'biz-test-1',
    slug: 'sp-inactive-1',
    fullName: 'مینا راد',
    roleTitle: 'رنگ کار',
    experienceYears: 3,
    rating: 5,
    reviewCount: 0,
    specialties: ['hair-color'],
    bio: '',
    isIndependent: false,
    isActive: false,
  };
  const inactiveSummary = computeBusinessProfileCompletion({
    business: { ...baseBusiness, workingHoursConfigured: true },
    services: [],
    specialists: [inactiveSpec],
  });
  const inactiveStep = inactiveSummary.steps.find((s) => s.id === 'specialists');
  assert.equal(inactiveSummary.inactiveSpecialistsCount, 1);
  assert.equal(inactiveStep?.completed, false);
  assert.match(inactiveStep?.shortStatusNote || '', /غیرفعال/);
});

test('missing business photo or inherited customer preset avatar keeps step 1 incomplete until real business photo is set', () => {
  const withoutPhoto = computeBusinessProfileCompletion({
    business: {
      ...baseBusiness,
      avatarUrl: '',
      workingHoursConfigured: true,
    },
    services: [],
    specialists: [],
  });
  const stepNoPhoto = withoutPhoto.steps.find((s) => s.id === 'basic_location');
  assert.equal(stepNoPhoto?.completed, false);
  assert.match(stepNoPhoto?.shortStatusNote || '', /عکس پروفایل/);

  const withCustomerPresetAvatar = computeBusinessProfileCompletion({
    business: {
      ...baseBusiness,
      avatarUrl: '/assets/timeto_avatar_f1_1796738948788.webp',
      workingHoursConfigured: true,
    },
    services: [],
    specialists: [],
  });
  const stepCustomerAvatar = withCustomerPresetAvatar.steps.find(
    (s) => s.id === 'basic_location'
  );
  assert.equal(stepCustomerAvatar?.completed, false);
  assert.match(stepCustomerAvatar?.shortStatusNote || '', /عکس پروفایل/);

  const withRealPhoto = computeBusinessProfileCompletion({
    business: {
      ...baseBusiness,
      avatarUrl: 'data:image/jpeg;base64,/9j/real-salon-logo',
      workingHoursConfigured: true,
    },
    services: [],
    specialists: [],
  });
  const stepRealPhoto = withRealPhoto.steps.find((s) => s.id === 'basic_location');
  assert.equal(stepRealPhoto?.completed, true);
  assert.equal(stepRealPhoto?.shortStatusNote, undefined);
});
