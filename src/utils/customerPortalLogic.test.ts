import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBookingStepSearchParams,
  buildMinimalStoryBookingUrl,
  classifyCustomerAppointmentTab,
  classifyWorkshopRegistrationStatus,
  clearCustomerAuthDraftStorage,
  computeBookingHistoryBackDelta,
  containsPersianKeywordToken,
  countBusinessActiveServices,
  CUSTOMER_DASHBOARD_CATEGORIES,
  filterBusinessGalleryItems,
  filterBusinessesByCustomerCategory,
  filterCustomerRewardsDiscountCodes,
  filterCustomerWorkshopRegistrations,
  generateCustomerReferralCode,
  getWorkshopPaymentStatusLabel,
  groupActiveBusinessStories,
  hasResumableCustomerAuthDraft,
  normalizeIranianCustomerPhone,
  normalizeOtpCodeDigits,
  parseMinimalBookingStepParam,
  readCustomerAuthDraftFromStorage,
  reconcileBookingStepHistoryStack,
  resolveBusinessRatingDisplay,
  resolveValidMinimalBookingStep,
  saveCustomerAuthDraftToStorage,
  validateCustomerProfileStep,
  validateIranianCustomerPhone,
} from './customerPortalLogic.ts';

test('normalizes Persian and +98 phone formats cleanly', () => {
  assert.equal(normalizeIranianCustomerPhone('۰۹۳۶۷۹۷۴۳۰۸'), '09367974308');
  assert.equal(normalizeIranianCustomerPhone('+989123456789'), '09123456789');
  assert.equal(normalizeIranianCustomerPhone('9123456789'), '09123456789');
  assert.equal(validateIranianCustomerPhone('۰۹۱۲۳۴۵۶۷۸۹').valid, true);
  assert.equal(validateIranianCustomerPhone('0912').valid, false);
});

test('validates customer profile names with optional birth date during registration', () => {
  const okWithoutBirthDate = validateCustomerProfileStep({
    firstName: 'علی',
    lastName: 'علوی',
    gender: 'MALE',
  });
  assert.equal(okWithoutBirthDate.valid, true);
  assert.equal(okWithoutBirthDate.fullName, 'علی علوی');

  const okWithEmptyBirthDate = validateCustomerProfileStep({
    firstName: 'سارا',
    lastName: 'محمدی',
    gender: 'FEMALE',
    birthDay: '',
    birthMonth: '',
    birthYear: '',
  });
  assert.equal(okWithEmptyBirthDate.valid, true);
  assert.equal(okWithEmptyBirthDate.fullName, 'سارا محمدی');

  const missingLast = validateCustomerProfileStep({
    firstName: 'علی',
    lastName: ' ',
    gender: 'MALE',
  });
  assert.equal(missingLast.valid, false);
});

test('counts active services and generates deterministic 6-digit referral codes', () => {
  const count = countBusinessActiveServices('b1', 'ayra-laser', [
    { businessId: 'b1', title: 'لیزر', isActive: true },
    { businessId: 'b1', title: 'پاکسازی', isActive: false },
    { businessId: 'ayra-laser', title: 'فیشیال' },
  ]);
  assert.equal(count, 2);

  const codeA = generateCustomerReferralCode('09123456789');
  const codeB = generateCustomerReferralCode('۰۹۱۲۳۴۵۶۷۸۹');
  assert.equal(codeA.length, 6);
  assert.equal(codeA, codeB);
});

test('normalizes 6-digit OTP code from Persian/Latin input', () => {
  assert.equal(normalizeOtpCodeDigits('۱۲۳۴۵۶۷۸'), '123456');
  assert.equal(normalizeOtpCodeDigits('a1b2-3 4'), '1234');
});

test('filters businesses accurately across Timeto customer categories', () => {
  const sampleBusinesses = [
    {
      id: 'b1',
      name: 'مرکز لیزر آیرا',
      slug: 'ayra-laser',
      city: 'اصفهان',
      categorySlug: 'skin-facial',
      categorySlugs: ['laser-hair-removal', 'skin-facial'],
    },
    {
      id: 'b2',
      name: 'پیرایش مردانه امیرحسین جزینی',
      slug: 'jazini-barber',
      city: 'اصفهان',
      categorySlug: 'haircut-blowdry',
      targetGender: 'MEN',
    },
    {
      id: 'b3',
      name: 'استودیو ناخن مریم',
      slug: 'maryam-nail',
      city: 'تهران',
      categorySlug: 'nails',
    },
  ];
  const sampleServices = [
    {
      businessId: 'b1',
      title: 'پکیج فول‌بادی لیزر الکساندرایت',
      categorySlug: 'laser-hair-removal',
      discountPercent: 15,
    },
    {
      businessId: 'b2',
      title: 'اصلاح مو و فید تخصصی',
      categorySlug: 'men-barbershop',
    },
    {
      businessId: 'b3',
      title: 'کاشت ناخن و ژلیش',
      categorySlug: 'nails',
    },
  ];

  const laserList = filterBusinessesByCustomerCategory(
    sampleBusinesses,
    sampleServices,
    'laser-skin'
  );
  assert.deepEqual(
    laserList.map((b) => b.id),
    ['b1']
  );

  const barberList = filterBusinessesByCustomerCategory(
    sampleBusinesses,
    sampleServices,
    'barber'
  );
  assert.deepEqual(
    barberList.map((b) => b.id),
    ['b2']
  );

  const nailList = filterBusinessesByCustomerCategory(
    sampleBusinesses,
    sampleServices,
    'nails'
  );
  assert.deepEqual(
    nailList.map((b) => b.id),
    ['b3']
  );

  const allSearch = filterBusinessesByCustomerCategory(
    sampleBusinesses,
    sampleServices,
    'all',
    'آیرا'
  );
  assert.deepEqual(
    allSearch.map((b) => b.id),
    ['b1']
  );
});

test('includes workshops category and filters educators with active published workshops', () => {
  const workshopsCat = CUSTOMER_DASHBOARD_CATEGORIES.find(
    (c) => c.id === 'workshops'
  );
  assert.ok(workshopsCat);
  assert.equal(workshopsCat.iconKey, 'workshopsAcademy');

  const educators = [
    {
      id: 'edu-1',
      name: 'نیلوفر نیکو',
      slug: 'nikoo-beauty-academy',
      workshopsAddonUnlocked: true,
      workshopsAddonExpiresAtMs: Date.now() + 86400000,
      categorySlug: 'makeup',
    },
    {
      id: 'edu-2',
      name: 'سالن معمولی بدون دوره',
      slug: 'normal-salon',
      workshopsAddonUnlocked: false,
      categorySlug: 'nails',
    },
    {
      id: 'edu-3',
      name: 'سالن با افزونه منقضی',
      slug: 'expired-academy',
      workshopsAddonUnlocked: true,
      workshopsAddonExpiresAtMs: Date.now() - 1000,
      categorySlug: 'makeup',
    },
  ];

  const sampleWorkshops = [
    {
      id: 'ws-1',
      businessId: 'edu-1',
      title: 'ورکشاپ تخصصی میکاپ عروس',
      categoryLabel: 'میکاپ',
      instructorName: 'نیلوفر نیکو',
      isPublished: true,
    },
    {
      id: 'ws-3',
      businessId: 'edu-3',
      title: 'دوره قدیمی',
      isPublished: true,
    },
  ];

  const matched = filterBusinessesByCustomerCategory(
    educators,
    [],
    'workshops',
    '',
    sampleWorkshops
  );
  assert.deepEqual(
    matched.map((b) => b.id),
    ['edu-1']
  );

  const matchedBySearch = filterBusinessesByCustomerCategory(
    educators,
    [],
    'workshops',
    'میکاپ عروس',
    sampleWorkshops
  );
  assert.deepEqual(
    matchedBySearch.map((b) => b.id),
    ['edu-1']
  );
});

test('classifies Persian and English appointment statuses into 3 tabs', () => {
  assert.equal(classifyCustomerAppointmentTab('در انتظار تایید'), 'active');
  assert.equal(classifyCustomerAppointmentTab('تایید شده'), 'active');
  assert.equal(classifyCustomerAppointmentTab('انجام شده'), 'completed');
  assert.equal(classifyCustomerAppointmentTab('لغو شده'), 'cancelled');
  assert.equal(classifyCustomerAppointmentTab('عدم حضور'), 'cancelled');
  // settled in person should always be completed even if status lagged behind
  assert.equal(
    classifyCustomerAppointmentTab('CONFIRMED', { inPersonSettled: true }),
    'completed'
  );
  // confirmed appointment in the past moves automatically to completed
  assert.equal(
    classifyCustomerAppointmentTab('CONFIRMED', {
      dateJalali: '۱۴۰۰/۰۱/۰۱',
      timeSlot: '10:00',
      durationMinutes: 60,
    }),
    'completed'
  );
  // confirmed appointment in the future stays active
  assert.equal(
    classifyCustomerAppointmentTab('CONFIRMED', {
      dateJalali: '۱۴۲۰/۰۱/۰۱',
      timeSlot: '10:00',
      durationMinutes: 60,
    }),
    'active'
  );
  // pending appointment in the past stays active (never silently marked completed)
  assert.equal(
    classifyCustomerAppointmentTab('PENDING', {
      dateJalali: '۱۴۰۰/۰۱/۰۱',
      timeSlot: '10:00',
      durationMinutes: 60,
    }),
    'active'
  );
});

test('persists, resumes, validates, and clears half-completed customer auth drafts', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };

  assert.equal(readCustomerAuthDraftFromStorage(mockStorage), null);
  assert.equal(hasResumableCustomerAuthDraft(null), false);

  saveCustomerAuthDraftToStorage(
    {
      step: 'PROFILE',
      phoneInput: '09123456789',
      normalizedPhone: '09123456789',
      firstName: 'سارا',
    },
    mockStorage
  );
  const loaded1 = readCustomerAuthDraftFromStorage(mockStorage);
  assert.equal(loaded1?.step, 'PROFILE');
  assert.equal(loaded1?.firstName, 'سارا');
  assert.equal(hasResumableCustomerAuthDraft(loaded1), true);

  saveCustomerAuthDraftToStorage(
    {
      step: 'AVATAR',
      lastName: 'محمدی',
      selectedAvatarId: 'cust-f-2',
    },
    mockStorage
  );
  const loaded2 = readCustomerAuthDraftFromStorage(mockStorage);
  assert.equal(loaded2?.step, 'AVATAR');
  assert.equal(loaded2?.firstName, 'سارا');
  assert.equal(loaded2?.lastName, 'محمدی');
  assert.equal(loaded2?.selectedAvatarId, 'cust-f-2');

  clearCustomerAuthDraftStorage(mockStorage);
  assert.equal(readCustomerAuthDraftFromStorage(mockStorage), null);
});

test('filters customer workshop registrations by normalized phone and classifies status cleanly', () => {
  const sampleRegs = [
    {
      id: 'reg-1',
      workshopId: 'ws-1',
      businessId: 'b1',
      attendeeName: 'سارا محمدی',
      attendeePhone: '۰۹۱۲۳۴۵۶۷۸۹',
      paymentStatus: 'DEPOSIT_PAID' as const,
      amountPaidToman: 900000,
      trackingCode: 'TT-101',
      attended: false,
      registeredAtJalali: '۱۴۰۵/۰۲/۱۰',
      registeredAtMs: 1000,
    },
    {
      id: 'reg-2',
      workshopId: 'ws-2',
      businessId: 'b2',
      attendeeName: 'مریم رضایی',
      attendeePhone: '09351112233',
      paymentStatus: 'PAID' as const,
      amountPaidToman: 2500000,
      attended: true,
      certificateIssued: true,
      certificateCode: 'CERT-77',
      registeredAtJalali: '۱۴۰۵/۰۲/۱۲',
      registeredAtMs: 2000,
    },
    {
      id: 'reg-3',
      workshopId: 'ws-3',
      businessId: 'b1',
      attendeeName: 'سارا محمدی',
      attendeePhone: '+989123456789',
      paymentStatus: 'FREE' as const,
      amountPaidToman: 0,
      attended: true,
      registeredAtJalali: '۱۴۰۵/۰۲/۱۵',
      registeredAtMs: 3000,
    },
  ];

  const saraRegs = filterCustomerWorkshopRegistrations(
    sampleRegs,
    '09123456789',
    false
  );
  assert.deepEqual(
    saraRegs.map((r) => r.id),
    ['reg-3', 'reg-1']
  );

  const demoRegs = filterCustomerWorkshopRegistrations(sampleRegs, '', true);
  assert.equal(demoRegs.length, 3);

  const guestNoDemoRegs = filterCustomerWorkshopRegistrations(
    sampleRegs,
    '',
    false
  );
  assert.equal(guestNoDemoRegs.length, 0);

  assert.equal(
    classifyWorkshopRegistrationStatus({
      registration: saraRegs[1],
      workshop: { isCompleted: false },
    }),
    'upcoming'
  );
  assert.equal(
    classifyWorkshopRegistrationStatus({
      registration: saraRegs[0],
      workshop: { isCompleted: false },
    }),
    'completed'
  );
  assert.equal(
    classifyWorkshopRegistrationStatus({
      registration: saraRegs[1],
      workshop: { isCompleted: true },
    }),
    'completed'
  );

  assert.equal(getWorkshopPaymentStatusLabel('FREE'), 'ثبت‌نام رایگان');
  assert.equal(getWorkshopPaymentStatusLabel('PAID'), 'پرداخت کامل');
  assert.equal(
    getWorkshopPaymentStatusLabel('DEPOSIT_PAID'),
    'بیعانه پرداخت‌شده'
  );
});

test('groups active business stories by visible business, filters gallery, and builds minimal story booking URLs', () => {
  const businesses = [
    {
      id: 'b1',
      slug: 'ayra-laser',
      name: 'کلینیک آیرا',
      approvalStatus: 'APPROVED',
      status: 'PUBLISHED',
    },
    {
      id: 'b2',
      slug: 'rejected-salon',
      name: 'سالن رد شده',
      approvalStatus: 'REJECTED',
    },
    {
      id: 'b3',
      slug: 'jazini-barber',
      name: 'پیرایش جزینی',
      approvalStatus: 'APPROVED',
    },
  ];

  const stories = [
    {
      id: 'st-1',
      businessId: 'b1',
      title: 'نوبت خالی امروز',
      badgeLabel: 'تخفیف ویژه',
      caption: 'ظرفیت محدود',
      imageUrl: '/assets/beauty/skin-facial-1.jpg',
      linkedServiceId: 'srv-1',
      createdAtJalali: '۱۴۰۵/۰۹/۲۰',
      createdAtMs: 1000,
    },
    {
      id: 'st-2',
      businessId: 'b2',
      title: 'استوری سالن رد شده',
      badgeLabel: 'تست',
      caption: 'نباید نمایش داده شود',
      createdAtJalali: '۱۴۰۵/۰۹/۲۰',
      createdAtMs: 5000,
    },
    {
      id: 'st-3',
      businessId: 'jazini-barber',
      title: 'فید ژورنالی',
      badgeLabel: 'نمونه‌کار جدید',
      caption: 'استایل جدید',
      createdAtJalali: '۱۴۰۵/۰۹/۲۱',
      createdAtMs: 3000,
    },
    {
      id: 'st-4',
      businessId: 'b1',
      title: 'پکیج فیشیال',
      badgeLabel: 'پکیج ویژه',
      caption: 'جدیدترین استوری آیرا',
      createdAtJalali: '۱۴۰۵/۰۹/۲۲',
      createdAtMs: 4000,
    },
  ];

  const grouped = groupActiveBusinessStories({ stories, businesses });
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].business.id, 'b1');
  assert.equal(grouped[0].latestStory.id, 'st-4');
  assert.deepEqual(
    grouped[0].stories.map((s) => s.id),
    ['st-4', 'st-1']
  );
  assert.equal(grouped[1].business.id, 'b3');

  assert.equal(
    buildMinimalStoryBookingUrl({
      businessSlug: 'ayra-laser',
      linkedServiceId: 'srv-1',
    }),
    '/me/book/ayra-laser?service=srv-1'
  );
  assert.equal(
    buildMinimalStoryBookingUrl({ businessSlug: 'jazini-barber' }),
    '/me/book/jazini-barber'
  );

  const gallery = [
    {
      id: 'g1',
      businessId: 'b1',
      title: 'فیشیال VIP',
      categoryLabel: 'پوست و فیشیال',
      imageUrl: '/assets/beauty/skin-facial-1.jpg',
    },
    {
      id: 'g2',
      businessId: 'ayra-laser',
      title: 'بدون عکس',
      categoryLabel: 'پوست',
      imageUrl: '',
    },
    {
      id: 'g3',
      businessId: 'b3',
      title: 'فید مدرن',
      categoryLabel: 'آرایشگاه مردانه',
      imageUrl: '/assets/beauty/barber-men-1.jpg',
    },
  ];

  const b1Gallery = filterBusinessGalleryItems({
    gallery,
    business: { id: 'b1', slug: 'ayra-laser' },
  });
  assert.deepEqual(
    b1Gallery.map((g) => g.id),
    ['g1']
  );
});

test('filters active usable discount codes for favorite and visited salons only', () => {
  const nowMs = 1_750_000_000_000;
  const businesses = [
    { id: 'b-fav', slug: 'fav-salon', name: 'سالن منتخب', status: 'PUBLISHED' },
    { id: 'b-vis', slug: 'vis-salon', name: 'سالن مراجعه‌شده', status: 'PUBLISHED' },
    { id: 'b-both', slug: 'both-salon', name: 'سالن منتخب و مراجعه‌شده', status: 'PUBLISHED' },
    { id: 'b-canc', slug: 'canc-salon', name: 'فقط لغوشده', status: 'PUBLISHED' },
    { id: 'b-other', slug: 'other-salon', name: 'سالن نامرتبط', status: 'PUBLISHED' },
    { id: 'b-susp', slug: 'susp-salon', name: 'سالن تعلیق‌شده', status: 'SUSPENDED' },
  ];

  const customerAppointments = [
    { businessId: 'b-vis', status: 'انجام شده' },
    { businessId: '', businessSlug: 'both-salon', status: 'تایید شده' },
    { businessId: 'b-canc', status: 'لغو شده' },
  ];

  const discountCodes = [
    {
      id: 'c-fav-first',
      businessId: 'b-fav',
      code: 'FAVFIRST',
      title: 'خوش‌آمدگویی منتخب',
      discountType: 'PERCENT' as const,
      discountValue: 15,
      usedCount: 1,
      firstVisitOnly: true,
      isActive: true,
      createdAtMs: 1000,
    },
    {
      id: 'c-vis-ok',
      businessId: 'b-vis',
      code: 'VIS20',
      title: 'تخفیف مراجعه‌کنندگان',
      discountType: 'PERCENT' as const,
      discountValue: 20,
      isTimeLimited: true,
      expiresAtMs: nowMs + 86_400_000,
      usedCount: 2,
      maxTotalUses: 10,
      isActive: true,
      createdAtMs: 2000,
    },
    {
      id: 'c-vis-first-hidden',
      businessId: 'b-vis',
      code: 'FIRSTONLY',
      title: 'فقط مراجعه اول',
      discountType: 'PERCENT' as const,
      discountValue: 10,
      usedCount: 0,
      firstVisitOnly: true,
      isActive: true,
      createdAtMs: 3000,
    },
    {
      id: 'c-both',
      businessId: 'b-both',
      code: 'BOTH50',
      title: 'هدیه وفاداری',
      discountType: 'FIXED' as const,
      discountValue: 50000,
      usedCount: 0,
      isActive: true,
      createdAtMs: 500,
    },
    {
      id: 'c-expired',
      businessId: 'b-fav',
      code: 'OLD10',
      title: 'منقضی شده',
      discountType: 'PERCENT' as const,
      discountValue: 10,
      isTimeLimited: true,
      expiresAtMs: nowMs - 1000,
      usedCount: 0,
      isActive: true,
      createdAtMs: 4000,
    },
    {
      id: 'c-exhausted',
      businessId: 'b-fav',
      code: 'FULL10',
      title: 'ظرفیت پر',
      discountType: 'PERCENT' as const,
      discountValue: 10,
      maxTotalUses: 5,
      usedCount: 5,
      isActive: true,
      createdAtMs: 4100,
    },
    {
      id: 'c-cancelled-salon',
      businessId: 'b-canc',
      code: 'CANC15',
      title: 'سالن لغو شده',
      discountType: 'PERCENT' as const,
      discountValue: 15,
      usedCount: 0,
      isActive: true,
      createdAtMs: 4200,
    },
    {
      id: 'c-other',
      businessId: 'b-other',
      code: 'OTHER15',
      title: 'نامرتبط',
      discountType: 'PERCENT' as const,
      discountValue: 15,
      usedCount: 0,
      isActive: true,
      createdAtMs: 4300,
    },
    {
      id: 'c-suspended',
      businessId: 'b-susp',
      code: 'SUSP15',
      title: 'تعلیق‌شده',
      discountType: 'PERCENT' as const,
      discountValue: 15,
      usedCount: 0,
      isActive: true,
      createdAtMs: 4400,
    },
  ];

  const results = filterCustomerRewardsDiscountCodes({
    discountCodes,
    businesses,
    favoriteBusinessIds: ['fav-salon', 'b-both', 'b-susp'],
    customerAppointments,
    nowMs,
  });

  assert.deepEqual(
    results.map((r) => r.coupon.code),
    ['BOTH50', 'FAVFIRST', 'VIS20']
  );
  assert.equal(results[0].isFavorite, true);
  assert.equal(results[0].isVisited, true);
  assert.equal(results[1].isFavorite, true);
  assert.equal(results[1].isVisited, false);
  assert.equal(results[2].isFavorite, false);
  assert.equal(results[2].isVisited, true);
});

test('minimal booking step URL & browser back-button history helpers step back cleanly one stage at a time', () => {
  assert.equal(parseMinimalBookingStepParam(null), 1);
  assert.equal(parseMinimalBookingStepParam('1'), 1);
  assert.equal(parseMinimalBookingStepParam('2'), 2);
  assert.equal(parseMinimalBookingStepParam('3'), 3);
  assert.equal(parseMinimalBookingStepParam('4'), 4);
  assert.equal(parseMinimalBookingStepParam('99'), 1);

  const p1 = new URLSearchParams('service=srv-1');
  const p2 = buildBookingStepSearchParams(p1, 2);
  assert.equal(p2.get('step'), '2');
  assert.equal(p2.get('service'), 'srv-1');
  const pBack1 = buildBookingStepSearchParams(p2, 1);
  assert.equal(pBack1.has('step'), false);
  assert.equal(pBack1.get('service'), 'srv-1');

  // Guard checks when restoring step from browser history
  assert.equal(
    resolveValidMinimalBookingStep({
      requestedStep: 3,
      hasSelectedServices: true,
      isRealLoggedInUser: true,
      hasReceipt: false,
    }),
    3
  );
  assert.equal(
    resolveValidMinimalBookingStep({
      requestedStep: 2,
      hasSelectedServices: false,
      isRealLoggedInUser: true,
      hasReceipt: false,
    }),
    1
  );
  assert.equal(
    resolveValidMinimalBookingStep({
      requestedStep: 4,
      hasSelectedServices: true,
      isRealLoggedInUser: true,
      hasReceipt: false,
    }),
    2
  );
  assert.equal(
    resolveValidMinimalBookingStep({
      requestedStep: 4,
      hasSelectedServices: true,
      isRealLoggedInUser: true,
      hasReceipt: true,
    }),
    4
  );

  // Back delta avoids duplicate history entries when using in-app back/stepper
  assert.equal(computeBookingHistoryBackDelta([1, 2, 3], 2), -1);
  assert.equal(computeBookingHistoryBackDelta([1, 2, 3], 1), -2);
  assert.equal(computeBookingHistoryBackDelta([2], 1), null);

  // Reconciling stack after hardware Back/Forward
  assert.deepEqual(reconcileBookingStepHistoryStack([1, 2, 3], 2), [1, 2]);
  assert.deepEqual(reconcileBookingStepHistoryStack([1, 2], 1), [1]);
  assert.deepEqual(reconcileBookingStepHistoryStack([1, 2], 3), [1, 2, 3]);
});

test('massage-spa category rejects substring false positives like اسپایکی or unrelated nail/lash services (#7)', () => {
  assert.equal(containsPersianKeywordToken('اکستنشن مژه اسپایکی', 'اسپا'), false);
  assert.equal(containsPersianKeywordToken('کراتین اسپانیایی مو', 'اسپا'), false);
  assert.equal(containsPersianKeywordToken('ماساژ و اسپا ریلکسیشن', 'اسپا'), true);

  const businesses = [
    {
      id: 'lash-1',
      name: 'آکادمی مژه رز',
      slug: 'rose-lash',
      categorySlug: 'brows-lashes',
    },
    {
      id: 'nail-1',
      name: 'استودیو ناخن مینا',
      slug: 'mina-nail',
      categorySlug: 'nails',
    },
    {
      id: 'spa-1',
      name: 'مرکز ماساژ آرامش',
      slug: 'aramesh-spa',
      categorySlug: 'massage-spa',
    },
  ];
  const services = [
    {
      businessId: 'lash-1',
      title: 'اکستنشن مژه اسپایکی والیوم',
      categorySlug: 'brows-lashes',
    },
    {
      businessId: 'nail-1',
      title: 'پدیکور VIP و کف‌سابی اسپا',
      categorySlug: 'nails',
    },
    {
      businessId: 'spa-1',
      title: 'ماساژ ریلکسیشن سوئدی',
      categorySlug: 'massage-spa',
    },
  ];

  const matched = filterBusinessesByCustomerCategory(
    businesses,
    services,
    'massage-spa'
  );
  assert.deepEqual(
    matched.map((b) => b.id),
    ['spa-1']
  );
});

test('resolveBusinessRatingDisplay omits fake 4.8 rating when business has 0 reviews (#9)', () => {
  const zeroReviews = resolveBusinessRatingDisplay({
    rating: 4.8,
    reviewCount: 0,
    actualReviewsCount: 0,
  });
  assert.equal(zeroReviews.hasReviews, false);
  assert.equal(zeroReviews.reviewCount, 0);
  assert.equal(zeroReviews.rating, 0);

  const withReviews = resolveBusinessRatingDisplay({
    rating: 4.65,
    reviewCount: 12,
    actualReviewsCount: 0,
  });
  assert.equal(withReviews.hasReviews, true);
  assert.equal(withReviews.reviewCount, 12);
  assert.equal(withReviews.rating, 4.7);
});





