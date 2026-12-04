import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultStaffWorkingHours,
  computeAutoFilledInviteFields,
  findPendingHostInvitesForSpecialist,
  findRegisteredSpecialistByPhone,
  getStaffScheduleSummaryLabel,
  resolveEffectiveSpecialistWorkingHours,
} from './staffScheduleLogic';
import {
  BusinessType,
  type BusinessItem,
  type BusinessSpecialistAffiliation,
  type WorkingHourItem,
} from '../types';

const SALON_HOURS: WorkingHourItem[] = [
  { dayName: 'شنبه', isOpen: true, openTime: '10:00', closeTime: '20:00' },
  { dayName: 'یکشنبه', isOpen: true, openTime: '10:00', closeTime: '20:00' },
  { dayName: 'دوشنبه', isOpen: true, openTime: '10:00', closeTime: '20:00' },
  { dayName: 'سه‌شنبه', isOpen: true, openTime: '10:00', closeTime: '20:00' },
  { dayName: 'چهارشنبه', isOpen: true, openTime: '10:00', closeTime: '20:00' },
  { dayName: 'پنجشنبه', isOpen: true, openTime: '10:00', closeTime: '18:00' },
  { dayName: 'جمعه', isOpen: false, openTime: '10:00', closeTime: '14:00' },
];

test('buildDefaultStaffWorkingHours mirrors parent salon schedule cleanly for all 7 days', () => {
  const built = buildDefaultStaffWorkingHours(SALON_HOURS);
  assert.equal(built.length, 7);
  assert.equal(built[0].dayName, 'شنبه');
  assert.equal(built[0].openTime, '۱۰:۰۰');
  assert.equal(built[5].closeTime, '۱۸:۰۰');
  assert.equal(built[6].isOpen, false);
});

test('resolveEffectiveSpecialistWorkingHours uses customWorkingHours when set and falls back to salon hours', () => {
  assert.deepEqual(
    resolveEffectiveSpecialistWorkingHours(SALON_HOURS, {
      customWorkingHours: undefined,
    }),
    SALON_HOURS
  );

  const evenDaysOnly = buildDefaultStaffWorkingHours(SALON_HOURS).map((d) => ({
    ...d,
    isOpen: ['شنبه', 'دوشنبه', 'چهارشنبه'].includes(d.dayName),
    openTime: '14:00',
    closeTime: '20:00',
  }));

  const resolved = resolveEffectiveSpecialistWorkingHours(SALON_HOURS, {
    customWorkingHours: evenDaysOnly,
  });
  assert.equal(resolved[1].isOpen, false); // یکشنبه closed for this specialist
  assert.equal(resolved[0].openTime, '14:00'); // شنبه starts at 14:00
});

test('getStaffScheduleSummaryLabel returns crisp Persian summary for default vs custom schedules', () => {
  const defaultSummary = getStaffScheduleSummaryLabel({});
  assert.equal(defaultSummary.isCustom, false);
  assert.equal(defaultSummary.label, 'هم‌زمان با ساعات کل سالن');

  const customSchedule = buildDefaultStaffWorkingHours(SALON_HOURS).map((d) => ({
    ...d,
    isOpen: ['شنبه', 'دوشنبه', 'چهارشنبه'].includes(d.dayName),
  }));
  const customSummary = getStaffScheduleSummaryLabel({
    customWorkingHours: customSchedule,
  });
  assert.equal(customSummary.isCustom, true);
  assert.equal(customSummary.openDaysCount, 3);
  assert.equal(customSummary.label, 'برنامه اختصاصی · ۳ روز در هفته');
});

test('findPendingHostInvitesForSpecialist matches INVITED_BY_HOST by business ID or normalized phone', () => {
  const affiliations: BusinessSpecialistAffiliation[] = [
    {
      id: 'aff-1',
      hostBusinessId: 'biz-clinic-1',
      hostBusinessName: 'کلینیک زیبایی رزا',
      specialistPhone: '09123334455',
      specialistName: 'دکتر سارا',
      status: 'INVITED_BY_HOST',
      initiatedBy: 'HOST',
      settlementMode: 'INDEPENDENT_PAYOUT',
      commissionPercent: 0,
      allowedCategorySlugs: ['skin-care'],
      showAffiliationPublicly: true,
      createdAtJalali: '۱۴۰۵/۰۳/۱۵',
    },
    {
      id: 'aff-2',
      hostBusinessId: 'biz-clinic-2',
      hostBusinessName: 'سالن رز',
      specialistBusinessId: 'biz-spec-sara',
      specialistPhone: '09129990000',
      specialistName: 'دکتر سارا',
      status: 'ACTIVE',
      initiatedBy: 'HOST',
      settlementMode: 'HOST_SALON_PAYOUT',
      commissionPercent: 30,
      allowedCategorySlugs: ['skin-care'],
      showAffiliationPublicly: true,
      createdAtJalali: '۱۴۰۵/۰۳/۱۰',
    },
  ];

  const pending = findPendingHostInvitesForSpecialist({
    affiliations,
    specialistBusiness: {
      id: 'biz-spec-sara',
      ownerPhone: '۰۹۱۲۳۳۳۴۴۵۵',
      phoneDisplay: '09123334455',
    },
  });

  assert.equal(pending.length, 1);
  assert.equal(pending[0].id, 'aff-1');
});

test('findRegisteredSpecialistByPhone matches Persian/English phone and computeAutoFilledInviteFields extracts overlapping lines', () => {
  const mockBusinesses = [
    {
      id: 'biz-salon-1',
      slug: 'salon-1',
      name: 'سالن رز',
      type: BusinessType.WomenSalon,
      typeLabel: 'سالن زیبایی',
      categorySlug: 'hair',
      ownerName: 'مریم',
      ownerPhone: '09131112233',
      phoneDisplay: '09131112233',
    },
    {
      id: 'biz-spec-sara',
      slug: 'dr-sara',
      name: 'دکتر سارا راد',
      type: BusinessType.IndependentSpecialist,
      typeLabel: 'متخصص پوست و تزریقات',
      categorySlug: 'skin-care',
      categorySlugs: ['skin-care', 'injectables'],
      ownerName: 'دکتر سارا راد',
      ownerPhone: '۰۹۱۳-۱۱۱-۲۲۳۳',
      phoneDisplay: '09131112233',
    },
  ] as unknown as BusinessItem[];

  const matched = findRegisteredSpecialistByPhone(mockBusinesses, '09131112233');
  assert.ok(matched);
  assert.equal(matched?.id, 'biz-spec-sara');

  assert.equal(findRegisteredSpecialistByPhone(mockBusinesses, '09120001122'), null);

  const autoFilled = computeAutoFilledInviteFields(matched!, [
    'hair',
    'skin-care',
    'nail',
  ]);
  assert.equal(autoFilled.name, 'دکتر سارا راد');
  assert.equal(autoFilled.roleTitle, 'متخصص پوست و تزریقات');
  assert.deepEqual(autoFilled.allowedCategorySlugs, ['skin-care']);
});

