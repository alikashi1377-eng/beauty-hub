import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyCustomerAppointmentTab,
  clearCustomerAuthDraftStorage,
  countBusinessActiveServices,
  CUSTOMER_DASHBOARD_CATEGORIES,
  filterBusinessesByCustomerCategory,
  generateCustomerReferralCode,
  hasResumableCustomerAuthDraft,
  normalizeIranianCustomerPhone,
  normalizeOtpCodeDigits,
  readCustomerAuthDraftFromStorage,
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

test('validates customer profile names and mandatory empty-default birth date', () => {
  const ok = validateCustomerProfileStep({
    firstName: 'علی',
    lastName: 'علوی',
    gender: 'MALE',
    birthDay: '4',
    birthMonth: 'بهمن',
    birthYear: '1377',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.fullName, 'علی علوی');

  const missingBirthDate = validateCustomerProfileStep({
    firstName: 'علی',
    lastName: 'علوی',
    gender: 'MALE',
    birthDay: '',
    birthMonth: 'بهمن',
    birthYear: '1377',
  });
  assert.equal(missingBirthDate.valid, false);

  const missingLast = validateCustomerProfileStep({
    firstName: 'علی',
    lastName: ' ',
    gender: 'MALE',
    birthDay: '4',
    birthMonth: 'بهمن',
    birthYear: '1377',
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

