import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AppointmentStatus,
  BusinessItem,
  BusinessType,
  ServiceItem,
  SpecialistItem,
  SubscriptionStatus,
} from '../types';
import { ONBOARDING_SERVICE_CATEGORIES } from './businessOnboardingCatalog';
import {
  buildUnifiedSalonCustomers,
  canCreateManualBookingForCustomer,
  doesServiceBelongToGuidedGroup,
  resolveGuidedWizardReadiness,
  upsertCustomerOnManualBooking,
  validateBookingRulesConsistency,
  validateManualBookingPhoneInput,
} from './panelBusinessLogic';
import { validateServiceForm } from './formatters';
import {
  countActiveInternalSpecialistsForQuota,
  filterHostInternalSpecialistsForAssignment,
  hasValidIranianBankCard,
  hasValidIranianSheba,
} from './clinicAffiliationLogic';
import { findAppointmentsConflictingWithTimeBlock } from './timeBlockerLogic';
import { extractAvailableStorySlotsForBusiness } from './storyMakerLogic';
import {
  hasNonEnglishDiscountCodeChars,
  normalizeDiscountCode,
} from './discountCodeLogic';

function makeBiz(overrides: Partial<BusinessItem> = {}): BusinessItem {
  return {
    id: 'biz-qa-1',
    slug: 'qa-salon',
    name: 'سالن تست QA',
    type: BusinessType.WomenSalon,
    typeLabel: 'سالن زیبایی زنانه',
    categorySlug: 'hair-color',
    categorySlugs: ['haircut'],
    city: 'تهران',
    neighborhood: 'ونک',
    address: 'تهران، ونک',
    phoneDisplay: '۰۹۱۲۳۴۵۶۷۸۹',
    shortDescription: 'سالن زیبایی تست',
    aboutText: 'توضیحات تست',
    rating: 4.9,
    reviewCount: 10,
    startingPriceToman: 400000,
    verifiedBadge: true,
    visualTheme: 'violet',
    approvalStatus: 'APPROVED',
    subscriptionPlan: 'حرفه‌ای',
    subscriptionStatus: SubscriptionStatus.Active,
    workingHours: [
      { dayName: 'شنبه', isOpen: true, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'یکشنبه', isOpen: true, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'دوشنبه', isOpen: true, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'سه‌شنبه', isOpen: true, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'چهارشنبه', isOpen: true, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'پنج‌شنبه', isOpen: true, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
      { dayName: 'جمعه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
    ],
    ...overrides,
  };
}

function makeService(overrides: Partial<ServiceItem> = {}): ServiceItem {
  return {
    id: 'srv-1',
    businessId: 'biz-qa-1',
    categorySlug: 'hair-color',
    category: 'کوتاهی مو',
    title: 'کوتاهی ژورنالی و لیرینگ',
    durationMinutes: 45,
    priceToman: 420000,
    description: '',
    isActive: true,
    ...overrides,
  };
}

function makeSpecialist(overrides: Partial<SpecialistItem> = {}): SpecialistItem {
  return {
    id: 'sp-1',
    businessId: 'biz-qa-1',
    slug: 'sp-1',
    fullName: 'سارا احمدی',
    roleTitle: 'متخصص مو',
    experienceYears: 5,
    rating: 4.9,
    reviewCount: 12,
    specialties: ['کوتاهی مو'],
    bio: '',
    isIndependent: false,
    isActive: true,
    ...overrides,
  };
}

describe('QA Report #14-#29 Frontend & Shared Logic Fixes', () => {
  it('#14 Part 1: service in کوتاهی مو does NOT bleed into sibling رنگ و لایت or استایل مو even with legacy categorySlug=hair-color', () => {
    const haircutGroup = ONBOARDING_SERVICE_CATEGORIES.find((g) => g.id === 'haircut')!;
    const hairColorGroup = ONBOARDING_SERVICE_CATEGORIES.find((g) => g.id === 'hair-color')!;
    const hairStyleGroup = ONBOARDING_SERVICE_CATEGORIES.find((g) => g.id === 'hair-style')!;

    const legacyHaircutService = makeService({
      category: 'کوتاهی مو',
      categorySlug: 'hair-color',
      title: 'کوتاهی ژورنالی و لیرینگ',
    });

    assert.equal(
      doesServiceBelongToGuidedGroup(
        legacyHaircutService,
        haircutGroup,
        ONBOARDING_SERVICE_CATEGORIES
      ),
      true
    );
    assert.equal(
      doesServiceBelongToGuidedGroup(
        legacyHaircutService,
        hairColorGroup,
        ONBOARDING_SERVICE_CATEGORIES
      ),
      false
    );
    assert.equal(
      doesServiceBelongToGuidedGroup(
        legacyHaircutService,
        hairStyleGroup,
        ONBOARDING_SERVICE_CATEGORIES
      ),
      false
    );
  });

  it('#14 Part 2: synthetic spec-ind-<bizId> is excluded from host salon specialist assignment count (0 internal + 0 affiliated => 0 active)', () => {
    const salon = makeBiz({ id: 'biz-qa-1', type: BusinessType.WomenSalon });
    const syntheticOwner = makeSpecialist({
      id: 'spec-ind-biz-qa-1',
      businessId: 'biz-qa-1',
      isActive: true,
    });

    const filtered = filterHostInternalSpecialistsForAssignment({
      business: salon,
      internalSpecialists: [syntheticOwner],
      seenAffiliatedBusinessIds: new Set(),
    });
    assert.equal(filtered.length, 0);
  });

  it('#15: manual booking phone validator rejects non-empty invalid phone like "123" even when SMS is disabled, but allows empty walk-in', () => {
    const invalidNoSms = validateManualBookingPhoneInput({
      rawPhone: '123',
      smsEnabled: false,
    });
    assert.equal(invalidNoSms.valid, false);

    const emptyNoSms = validateManualBookingPhoneInput({
      rawPhone: '',
      smsEnabled: false,
    });
    assert.equal(emptyNoSms.valid, true);

    const emptyWithSms = validateManualBookingPhoneInput({
      rawPhone: '',
      smsEnabled: true,
    });
    assert.equal(emptyWithSms.valid, false);

    const validPhone = validateManualBookingPhoneInput({
      rawPhone: '۰۹۱۳۱۲۳۴۵۶۷',
      smsEnabled: false,
    });
    assert.equal(validPhone.valid, true);
    assert.equal(validPhone.cleanPhone, '09131234567');
  });

  it('#16: deleting an appointment-derived customer suppresses them from buildUnifiedSalonCustomers (shared by /app/customers and /app/sms)', () => {
    const biz = makeBiz();
    const appointments = [
      {
        id: 'apt-online-1',
        businessId: biz.id,
        businessSlug: biz.slug,
        businessName: biz.name,
        customerName: 'نرگس رضایی',
        customerPhone: '09121112233',
        serviceTitle: 'کوتاهی مو',
        dateJalali: '۱۴۰۵/۱۰/۰۱',
        timeSlot: '۱۲:۰۰',
        priceToman: 420000,
        status: AppointmentStatus.Confirmed,
      },
    ];

    const beforeDelete = buildUnifiedSalonCustomers({
      business: biz,
      customers: [],
      appointments,
      deletedCustomerKeys: [],
    });
    assert.equal(beforeDelete.length, 1);
    assert.equal(beforeDelete[0].id, 'cust-apt-apt-online-1');

    const afterDeleteById = buildUnifiedSalonCustomers({
      business: biz,
      customers: [],
      appointments,
      deletedCustomerKeys: ['cust-apt-apt-online-1'],
    });
    assert.equal(afterDeleteById.length, 0);

    const afterDeleteByPhone = buildUnifiedSalonCustomers({
      business: biz,
      customers: [],
      appointments,
      deletedCustomerKeys: ['phone:09121112233'],
    });
    assert.equal(afterDeleteByPhone.length, 0);
  });

  it('#17: upsertCustomerOnManualBooking preserves existing customer name by default and only overwrites when explicitly confirmed', () => {
    const prev = [
      {
        id: 'cust-1',
        businessId: 'biz-qa-1',
        fullName: 'زهرا کریمی',
        phone: '09123334455',
        phoneMasked: '۰۹۱۲۳۳۳۴۴۵۵',
        city: 'تهران',
        totalVisits: 3,
        lastVisitJalali: '۱۴۰۵/۰۹/۱۰',
        totalSpentToman: 1200000,
        favoriteService: 'رنگ مو',
        notes: '',
      },
    ];

    const keptDefault = upsertCustomerOnManualBooking({
      prevCustomers: prev,
      businessId: 'biz-qa-1',
      customerName: 'نام جدید اشتباهی',
      cleanPhone: '09123334455',
      serviceTitle: 'کوتاهی مو',
      priceToman: 400000,
      dateJalali: '۱۴۰۵/۱۰/۰۱',
      nowMs: 1700000000000,
    });
    assert.equal(keptDefault[0].fullName, 'زهرا کریمی');
    assert.equal(keptDefault[0].totalVisits, 4);

    const explicitOverwrite = upsertCustomerOnManualBooking({
      prevCustomers: prev,
      businessId: 'biz-qa-1',
      customerName: 'زهرا کریمی (ویرایش‌شده)',
      cleanPhone: '09123334455',
      serviceTitle: 'کوتاهی مو',
      priceToman: 400000,
      dateJalali: '۱۴۰۵/۱۰/۰۱',
      nowMs: 1700000000000,
      overwriteExistingName: true,
    });
    assert.equal(explicitOverwrite[0].fullName, 'زهرا کریمی (ویرایش‌شده)');
  });

  it('#18: validateServiceForm rejects durationMinutes = 0 or < 5', () => {
    const zeroDur = validateServiceForm({
      title: 'کوتاهی مو',
      category: 'کوتاهی مو',
      durationMinutes: 0,
      priceToman: 350000,
    });
    assert.equal(zeroDur.isValid, false);
    assert.ok(zeroDur.errors.durationMinutes);

    const tinyDur = validateServiceForm({
      title: 'کوتاهی مو',
      category: 'کوتاهی مو',
      durationMinutes: 3,
      priceToman: 350000,
    });
    assert.equal(tinyDur.isValid, false);
  });

  it('#20: guided service wizard blocks activation and step-2 green check when 0 services are priced', () => {
    const unpriced = resolveGuidedWizardReadiness({
      wizardStep: 4,
      selectedCount: 1,
      configuredCount: 0,
    });
    assert.equal(unpriced.canActivate, false);
    assert.equal(unpriced.step2Done, false);
    assert.equal(unpriced.step2NeedsAttention, true);

    const priced = resolveGuidedWizardReadiness({
      wizardStep: 4,
      selectedCount: 1,
      configuredCount: 1,
    });
    assert.equal(priced.canActivate, true);
    assert.equal(priced.step2Done, true);
    assert.equal(priced.step2NeedsAttention, false);
  });

  it('#23: Iranian Sheba ISO-7064 Mod-97 & Bank Card Luhn+BIN reject fake repeated numbers and accept valid ones', () => {
    assert.equal(hasValidIranianSheba('IR111111111111111111111111'), false);
    assert.equal(hasValidIranianSheba('IR123456789012345678901234'), false);
    assert.equal(hasValidIranianSheba('IR050170000000123456789012'), true);
    assert.equal(hasValidIranianSheba('IR۰۵۰۱۷۰۰۰۰۰۰۰۱۲۳۴۵۶۷۸۹۰۱۲'), true);
    assert.equal(hasValidIranianSheba('IR820540102680020817909002'), true);

    assert.equal(hasValidIranianBankCard('1111222233334444'), false);
    assert.equal(hasValidIranianBankCard('1111111111111111'), false);
    assert.equal(hasValidIranianBankCard('6037991812345679'), false); // bad Luhn
    assert.equal(hasValidIranianBankCard('6037991812345670'), true);
    assert.equal(hasValidIranianBankCard('۶۱۰۴۳۳۷۸۱۲۳۴۵۶۷۴'), true);
  });

  it('#24: booking rules validator rejects contradictory minAdvanceNoticeMinutes >= maxFutureBookingDays * 1440', () => {
    const contradictory = validateBookingRulesConsistency({
      minAdvanceNoticeMinutes: 4320, // 3 days
      maxFutureBookingDays: 2, // 2 days = 2880 min
    });
    assert.equal(contradictory.valid, false);
    assert.ok(contradictory.error);

    const boundaryEqual = validateBookingRulesConsistency({
      minAdvanceNoticeMinutes: 2880, // 2 days
      maxFutureBookingDays: 2,
    });
    assert.equal(boundaryEqual.valid, false);

    const validRules = validateBookingRulesConsistency({
      minAdvanceNoticeMinutes: 120,
      maxFutureBookingDays: 14,
    });
    assert.equal(validRules.valid, true);
  });

  it('#25: findAppointmentsConflictingWithTimeBlock detects overlapping CONFIRMED/PENDING appointments and ignores CANCELLED', () => {
    const appointments = [
      {
        id: 'apt-1',
        businessId: 'biz-qa-1',
        businessSlug: 'qa-salon',
        customerName: 'مریم کاظمی',
        serviceId: 'srv-1',
        serviceTitle: 'کوتاهی مو',
        dateJalali: '۱۴۰۵/۱۰/۰۵',
        timeSlot: '۱۴:۳۰',
        durationMinutes: 60,
        status: AppointmentStatus.Confirmed,
      },
      {
        id: 'apt-cancelled',
        businessId: 'biz-qa-1',
        businessSlug: 'qa-salon',
        customerName: 'سارا لغوشده',
        serviceId: 'srv-1',
        serviceTitle: 'کوتاهی مو',
        dateJalali: '۱۴۰۵/۱۰/۰۵',
        timeSlot: '۱۴:۳۰',
        durationMinutes: 60,
        status: AppointmentStatus.Cancelled,
      },
      {
        id: 'apt-other-time',
        businessId: 'biz-qa-1',
        businessSlug: 'qa-salon',
        customerName: 'نگار صبحی',
        serviceId: 'srv-1',
        serviceTitle: 'کوتاهی مو',
        dateJalali: '۱۴۰۵/۱۰/۰۵',
        timeSlot: '۱۰:۰۰',
        durationMinutes: 60,
        status: AppointmentStatus.Pending,
      },
    ];

    const conflicts = findAppointmentsConflictingWithTimeBlock({
      businessId: 'biz-qa-1',
      businessSlug: 'qa-salon',
      appointments,
      candidateBlock: {
        mode: 'SINGLE_DAY',
        dateJalali: '۱۴۰۵/۱۰/۰۵',
        startTime: '۱۴:۰۰',
        endTime: '۱۶:۰۰',
        scope: 'ALL',
      },
    });

    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].id, 'apt-1');

    const scopedNoConflict = findAppointmentsConflictingWithTimeBlock({
      businessId: 'biz-qa-1',
      businessSlug: 'qa-salon',
      appointments,
      candidateBlock: {
        mode: 'SINGLE_DAY',
        dateJalali: '۱۴۰۵/۱۰/۰۵',
        startTime: '۱۴:۰۰',
        endTime: '۱۶:۰۰',
        scope: 'SPECIFIC_SERVICES',
        serviceIds: ['srv-other'],
      },
    });
    assert.equal(scopedNoConflict.length, 0);
  });

  it('#26: inactive staff does NOT consume plan specialist quota', () => {
    const biz = makeBiz();
    const list = [
      makeSpecialist({ id: 'sp-active', isActive: true }),
      makeSpecialist({ id: 'sp-inactive', isActive: false }),
      makeSpecialist({ id: 'spec-ind-biz-qa-1', isActive: true }),
    ];

    assert.equal(countActiveInternalSpecialistsForQuota(biz, list), 1);
  });

  it('#27: Story Maker extractAvailableStorySlotsForBusiness returns 0 slots and isClosedDay=true on closed days (e.g. Friday)', () => {
    const allClosedBiz = makeBiz({
      workingHours: [
        { dayName: 'شنبه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
        { dayName: 'یکشنبه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
        { dayName: 'دوشنبه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
        { dayName: 'سه‌شنبه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
        { dayName: 'چهارشنبه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
        { dayName: 'پنج‌شنبه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
        { dayName: 'جمعه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۲۰:۰۰' },
      ],
    });

    const result = extractAvailableStorySlotsForBusiness({
      business: allClosedBiz,
      appointments: [],
      dayOffset: 0,
    });
    assert.deepEqual(result.slots, []);
    assert.equal(result.isClosedDay, true);
  });

  it('#28: blocked customer cannot receive manual booking until unblocked', () => {
    const blockedCheck = canCreateManualBookingForCustomer({
      isBlocked: true,
      fullName: 'مشتری مسدود',
    });
    assert.equal(blockedCheck.allowed, false);
    assert.ok(blockedCheck.reason);

    const activeCheck = canCreateManualBookingForCustomer({
      isBlocked: false,
      fullName: 'مشتری عادی',
    });
    assert.equal(activeCheck.allowed, true);
  });

  it('#29: discount code rejects Persian letters and strips them cleanly', () => {
    assert.equal(hasNonEnglishDiscountCodeChars('ABتست10'), true);
    assert.equal(hasNonEnglishDiscountCodeChars('LASER20'), false);
    assert.equal(hasNonEnglishDiscountCodeChars('off-۲۰'), false); // Persian digits normalize to 20
    assert.equal(normalizeDiscountCode('ABتست10'), 'AB10');
    assert.equal(normalizeDiscountCode('  laser_۲۰  '), 'LASER_20');
  });
});
