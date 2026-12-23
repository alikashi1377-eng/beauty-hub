import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMinimalDiscoveryUrl,
  mapLegacyCategorySlugToMinimalCat,
} from './customerPortalLogic.ts';
import {
  hasPassedBusinessOnboarding,
  isBusinessOnboardingComplete,
  markBusinessOnboardingPassed,
  registerCustomerPresetAvatarUrls,
  resolveCustomerProfileBusinessAction,
  sanitizeBusinessAvatarUrlPure,
} from './businessResolution.ts';
import { resolveHomeLandingRedirect } from './landingRedirectLogic.ts';
import {
  buildCustomerBookingTimeSlots,
  formatMinAdvanceNoticePersian,
} from './formatters.ts';
import {
  detectCustomerAppointmentTransitions,
  findUpcomingCustomerReminders,
  hasDispatchedCustomerNotifKey,
  markCustomerNotifKeyDispatched,
  readCustomerPushPrefs,
  saveCustomerPushPrefs,
} from './customerNotifications.ts';
import {
  buildGuestLoginRedirectUrl,
  isRegisteredCustomerUser,
} from '../components/customer/GuestRegistrationGateModal.tsx';
import {
  AppointmentStatus,
  type AppointmentItem,
  type BusinessItem,
  type BusinessWorkshopItem,
  type WorkshopRegistrationItem,
} from '../types/index.ts';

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

  it('routes incomplete business owners straight to ENTER_PANEL so they finish setup inside dashboard', () => {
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
    assert.equal(action, 'ENTER_PANEL');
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

  it('routes incomplete business owner directly to /app instead of trapping on /business/onboarding', () => {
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
    assert.equal(dest, '/app');
  });

  it('rejects inherited customer preset avatars and keeps real business photos intact', () => {
    const fakeInlinePreset = 'data:image/webp;base64,CUSTOMER_PRESET_F1_TEST';
    registerCustomerPresetAvatarUrls([fakeInlinePreset]);

    assert.equal(sanitizeBusinessAvatarUrlPure('timeto-f1'), undefined);
    assert.equal(
      sanitizeBusinessAvatarUrlPure('/assets/timeto_avatar_m3_1796739158681.webp'),
      undefined
    );
    assert.equal(sanitizeBusinessAvatarUrlPure(fakeInlinePreset), undefined);
    assert.equal(
      sanitizeBusinessAvatarUrlPure('https://cdn.timeto24.ir/salons/sara-logo.webp'),
      'https://cdn.timeto24.ir/salons/sara-logo.webp'
    );
    assert.equal(
      sanitizeBusinessAvatarUrlPure('data:image/jpeg;base64,/9j/custom-salon-photo'),
      'data:image/jpeg;base64,/9j/custom-salon-photo'
    );
  });

  it('marks onboarding as passed once completed or skipped to dashboard so onboarding never re-triggers', () => {
    const map = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };

    // Brand-new business has NOT passed onboarding yet
    assert.equal(hasPassedBusinessOnboarding(realIncompleteBiz, mockStorage), false);

    // Passing onboarding with some remaining items sets passed marker
    markBusinessOnboardingPassed(
      {
        businessId: realIncompleteBiz.id,
        slug: realIncompleteBiz.slug,
        phone: realIncompleteBiz.ownerPhone,
      },
      mockStorage
    );
    assert.equal(hasPassedBusinessOnboarding(realIncompleteBiz, mockStorage), true);

    // Server-persisted onboardingPassed flag also prevents re-triggering on fresh device/PWA
    assert.equal(
      hasPassedBusinessOnboarding(
        { ...realIncompleteBiz, onboardingPassed: true },
        { getItem: () => null }
      ),
      true
    );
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

describe('Customer Device Notifications Engine', () => {
  const createMemoryStorage = () => {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };
  };

  it('persists customer push preferences and deduplicates dispatched notification keys', () => {
    const store = createMemoryStorage();
    const initial = readCustomerPushPrefs('09131234567', store);
    assert.equal(initial.enabled, false);

    const saved = saveCustomerPushPrefs(
      '۰۹۱۳۱۲۳۴۵۶۷',
      { enabled: true, promptDismissed: true },
      store
    );
    assert.equal(saved.enabled, true);
    assert.equal(readCustomerPushPrefs('09131234567', store).enabled, true);

    assert.equal(
      hasDispatchedCustomerNotifKey('09131234567', 'appt-reminder-1', store),
      false
    );
    markCustomerNotifKeyDispatched('09131234567', 'appt-reminder-1', store);
    assert.equal(
      hasDispatchedCustomerNotifKey('09131234567', 'appt-reminder-1', store),
      true
    );
  });

  it('detects confirmed, cancelled, and rescheduled appointment transitions accurately', () => {
    const baseAppt = {
      id: 'apt-1',
      businessName: 'سالن آیرا',
      serviceTitle: 'رنگ و لایت',
      dateJalali: '۱۴۰۵/۰۲/۱۰',
      timeSlot: '۱۴:۰۰',
      status: AppointmentStatus.Confirmed,
    } as AppointmentItem;

    const cancelledAppt = {
      id: 'apt-2',
      businessName: 'سالن مریم',
      serviceTitle: 'کاشت ناخن',
      dateJalali: '۱۴۰۵/۰۲/۱۱',
      timeSlot: '۱۶:۰۰',
      status: AppointmentStatus.Cancelled,
    } as AppointmentItem;

    const rescheduledAppt = {
      id: 'apt-3',
      businessName: 'کلینیک سارا',
      serviceTitle: 'فیشیال تخصصی',
      dateJalali: '۱۴۰۵/۰۲/۱۲',
      timeSlot: '۱۸:۰۰',
      status: AppointmentStatus.Confirmed,
    } as AppointmentItem;

    const alerts = detectCustomerAppointmentTransitions({
      previousMap: {
        'apt-1': {
          status: AppointmentStatus.Pending,
          dateJalali: '۱۴۰۵/۰۲/۱۰',
          timeSlot: '۱۴:۰۰',
        },
        'apt-2': {
          status: AppointmentStatus.Confirmed,
          dateJalali: '۱۴۰۵/۰۲/۱۱',
          timeSlot: '۱۶:۰۰',
        },
        'apt-3': {
          status: AppointmentStatus.Confirmed,
          dateJalali: '۱۴۰۵/۰۲/۱۲',
          timeSlot: '۱۵:۰۰',
        },
      },
      currentAppointments: [baseAppt, cancelledAppt, rescheduledAppt],
    });

    assert.equal(alerts.length, 3);
    assert.equal(alerts[0].event, 'BOOKING_CONFIRMED');
    assert.equal(alerts[1].event, 'BOOKING_CANCELLED');
    assert.equal(alerts[2].event, 'BOOKING_RESCHEDULED');
  });

  it('finds upcoming booking and workshop reminders for today and tomorrow while skipping cancelled items', () => {
    const reminders = findUpcomingCustomerReminders({
      todayDateJalali: '۱۴۰۵/۰۲/۱۰',
      tomorrowDateJalali: '۱۴۰۵/۰۲/۱۱',
      appointments: [
        {
          id: 'apt-today',
          businessName: 'سالن آیرا',
          serviceTitle: 'کوتاهی مو',
          dateJalali: '۱۴۰۵/۰۲/۱۰',
          timeSlot: '۱۷:۰۰',
          status: AppointmentStatus.Confirmed,
        } as AppointmentItem,
        {
          id: 'apt-cancelled',
          businessName: 'سالن آیرا',
          serviceTitle: 'میکاپ',
          dateJalali: '۱۴۰۵/۰۲/۱۰',
          timeSlot: '۱۹:۰۰',
          status: AppointmentStatus.Cancelled,
        } as AppointmentItem,
      ],
      workshops: [
        {
          id: 'ws-tomorrow',
          title: 'ورکشاپ شینیون مدرن',
          dateJalali: '۱۴۰۵/۰۲/۱۱',
          timeLabel: '۱۰:۰۰ تا ۱۴:۰۰',
        } as BusinessWorkshopItem,
      ],
      workshopRegistrations: [
        {
          id: 'reg-1',
          workshopId: 'ws-tomorrow',
          paymentStatus: 'PAID',
        } as unknown as WorkshopRegistrationItem,
      ],
    });

    assert.equal(reminders.length, 2);
    assert.equal(reminders[0].event, 'BOOKING_REMINDER');
    assert.equal(reminders[1].event, 'WORKSHOP_REMINDER');
  });
});

describe('Guest Browsing & Registration Gate Security', () => {
  it('distinguishes real registered customers from guests and preview demo users', () => {
    assert.equal(isRegisteredCustomerUser(null), false);
    assert.equal(
      isRegisteredCustomerUser({
        sessionId: 'sess-preview-admin',
        userId: 'usr-preview-admin',
        phone: '09120000000',
        roles: ['CUSTOMER'],
        businessMemberships: [],
        isPlatformAdmin: false,
      }),
      false
    );
    assert.equal(
      isRegisteredCustomerUser({
        sessionId: 'sess-real-123',
        userId: 'usr-real-123',
        phone: '09131234567',
        roles: ['CUSTOMER'],
        businessMemberships: [],
        isPlatformAdmin: false,
      }),
      true
    );
  });

  it('builds safe internal login redirect URLs and blocks open redirects', () => {
    assert.equal(
      buildGuestLoginRedirectUrl('/me/book/salon-ayra', '?tab=workshops'),
      '/login?redirect=%2Fme%2Fbook%2Fsalon-ayra%3Ftab%3Dworkshops'
    );
    assert.equal(
      buildGuestLoginRedirectUrl('//evil.com/phish', ''),
      '/login?redirect=%2Fme'
    );
    assert.equal(
      buildGuestLoginRedirectUrl('https://evil.com', ''),
      '/login?redirect=%2Fme'
    );
  });
});

