import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMinimalDiscoveryUrl,
  mapLegacyCategorySlugToMinimalCat,
} from './customerPortalLogic.ts';
import {
  isBusinessOnboardingComplete,
  resolveCustomerProfileBusinessAction,
} from './businessResolution.ts';
import { resolveHomeLandingRedirect } from './landingRedirectLogic.ts';
import {
  buildCustomerBookingTimeSlots,
  formatMinAdvanceNoticePersian,
} from './formatters.ts';
import type { BusinessItem } from '../types/index.ts';

describe('Minimal Route Migration Helpers', () => {
  it('maps legacy category slugs to minimal dashboard category IDs', () => {
    assert.equal(mapLegacyCategorySlugToMinimalCat('laser-hair-removal'), 'laser-skin');
    assert.equal(mapLegacyCategorySlugToMinimalCat('men-barbershop'), 'barber');
    assert.equal(mapLegacyCategorySlugToMinimalCat('nails'), 'nails');
    assert.equal(mapLegacyCategorySlugToMinimalCat('unknown-slug'), null);
  });

  it('builds /me discovery URLs preserving query and mapped category', () => {
    assert.equal(buildMinimalDiscoveryUrl(), '/me');
    const url = buildMinimalDiscoveryUrl({
      category: 'laser-hair-removal',
      query: 'آیرا',
    });
    const parsed = new URL(url, 'http://localhost');
    assert.equal(parsed.pathname, '/me');
    assert.equal(parsed.searchParams.get('cat'), 'laser-skin');
    assert.equal(parsed.searchParams.get('q'), 'آیرا');
  });
});

describe('Business Panel Isolation & Onboarding Completion Guard', () => {
  const realCompletedBiz = {
    id: 'biz-real-owner-1',
    slug: 'salon-sara',
    name: 'سالن سارا',
    ownerPhone: '09131112233',
    isSampleShowcase: false,
    contractAccepted: true,
    workingHoursConfigured: true,
    address: 'اصفهان، مرداویج',
  } as BusinessItem;

  const realIncompleteBiz = {
    id: 'biz-real-incomplete-2',
    slug: 'salon-new',
    name: 'سالن جدید',
    ownerPhone: '09132223344',
    isSampleShowcase: false,
    contractAccepted: false,
    workingHoursConfigured: false,
    address: '',
  } as BusinessItem;

  it('detects whether a business has finished onboarding', () => {
    assert.equal(isBusinessOnboardingComplete(realCompletedBiz), true);
    assert.equal(isBusinessOnboardingComplete(realIncompleteBiz), false);
    assert.equal(isBusinessOnboardingComplete(null), false);
  });

  it('never leaks another owner panel to a regular customer even with stale ownedBusinessId', () => {
    const action = resolveCustomerProfileBusinessAction({
      authUser: {
        sessionId: 'sess-cust-1',
        userId: 'usr-cust-1',
        phone: '09139998877',
        fullName: 'مشتری عادی',
        defaultCity: 'اصفهان',
        roles: ['CUSTOMER'],
        businessMemberships: [],
        isPlatformAdmin: false,
      },
      ownedBusinessId: realCompletedBiz.id,
      businesses: [realCompletedBiz],
    });
    assert.equal(action, 'UPGRADE');
  });

  it('routes incomplete business owners to RESUME_ONBOARDING instead of ENTER_PANEL', () => {
    const action = resolveCustomerProfileBusinessAction({
      authUser: {
        sessionId: 'sess-owner-2',
        userId: 'usr-owner-2',
        phone: '09132223344',
        fullName: 'صاحب سالن جدید',
        defaultCity: 'اصفهان',
        roles: ['CUSTOMER', 'BUSINESS_OWNER'],
        businessMemberships: [],
        isPlatformAdmin: false,
      },
      ownedBusinessId: realIncompleteBiz.id,
      businesses: [realIncompleteBiz],
    });
    assert.equal(action, 'RESUME_ONBOARDING');
  });

  it('routes verified completed owners to ENTER_PANEL', () => {
    const action = resolveCustomerProfileBusinessAction({
      authUser: {
        sessionId: 'sess-owner-1',
        userId: 'usr-owner-1',
        phone: '09131112233',
        fullName: 'سارا',
        defaultCity: 'اصفهان',
        roles: ['CUSTOMER', 'BUSINESS_OWNER'],
        businessMemberships: [],
        isPlatformAdmin: false,
      },
      ownedBusinessId: realCompletedBiz.id,
      businesses: [realCompletedBiz],
    });
    assert.equal(action, 'ENTER_PANEL');
  });

  it('redirects incomplete business owner away from / to /business/onboarding even without draft', () => {
    const dest = resolveHomeLandingRedirect({
      pathname: '/',
      search: '',
      authUser: {
        sessionId: 'sess-inc-1',
        userId: 'usr-owner-2',
        phone: '09132223344',
        roles: ['CUSTOMER', 'BUSINESS_OWNER'],
      },
      ownedBusinessId: realIncompleteBiz.id,
      ownedBusinessIsCompleted: false,
      isLoadingInitialData: false,
    });
    assert.equal(dest, '/business/onboarding');
  });
});

describe('Salon Booking Advance Notice Enforcement (buildCustomerBookingTimeSlots)', () => {
  const workingDay = {
    dayName: 'شنبه',
    isOpen: true,
    openTime: '09:00',
    closeTime: '18:00',
  };

  it('disables past slots and slots inside minAdvanceNoticeMinutes on today with salon policy reason', () => {
    // Current time: 11:00 (660 mins), advance notice: 180 mins (3 hours -> cutoff 14:00)
    const { allSlots } = buildCustomerBookingTimeSlots({
      dayWorkingHour: workingDay,
      durationMinutes: 60,
      minAdvanceNoticeMinutes: 180,
      dayOffsetFromToday: 0,
      nowMinutesInDay: 11 * 60,
    });

    const slot1000 = allSlots.find((s) => s.time === '۱۰:۰۰');
    const slot1300 = allSlots.find((s) => s.time === '۱۳:۰۰');
    const slot1400 = allSlots.find((s) => s.time === '۱۴:۰۰');
    const slot1500 = allSlots.find((s) => s.time === '۱۵:۰۰');

    assert.equal(slot1000?.available, false);
    assert.ok(slot1000?.reason?.includes('گذشته'));

    assert.equal(slot1300?.available, false);
    assert.ok(slot1300?.reason?.includes('حداقل فاصله زمانی'));
    assert.ok(slot1300?.reason?.includes('۳ ساعت'));

    assert.equal(slot1400?.available, true);
    assert.equal(slot1500?.available, true);
  });

  it('enforces 24-hour advance notice across to tomorrow morning slots', () => {
    // Current time: 14:00 (840 mins), advance notice: 1440 mins (24 hours -> tomorrow 14:00+)
    const { allSlots } = buildCustomerBookingTimeSlots({
      dayWorkingHour: workingDay,
      durationMinutes: 60,
      minAdvanceNoticeMinutes: 1440,
      dayOffsetFromToday: 1,
      nowMinutesInDay: 14 * 60,
    });

    const tomorrow1000 = allSlots.find((s) => s.time === '۱۰:۰۰');
    const tomorrow1330 = allSlots.find((s) => s.time === '۱۳:۳۰');
    const tomorrow1400 = allSlots.find((s) => s.time === '۱۴:۰۰');

    assert.equal(tomorrow1000?.available, false);
    assert.equal(tomorrow1330?.available, false);
    assert.equal(tomorrow1400?.available, true);
  });

  it('formats Persian advance notice labels cleanly', () => {
    assert.equal(formatMinAdvanceNoticePersian(0), 'رزرو آنی (بدون محدودیت)');
    assert.equal(formatMinAdvanceNoticePersian(30), '۳۰ دقیقه');
    assert.equal(formatMinAdvanceNoticePersian(120), '۲ ساعت');
    assert.equal(formatMinAdvanceNoticePersian(1440), '۲۴ ساعت (۱ روز)');
  });
});
