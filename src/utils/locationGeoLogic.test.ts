import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePersianSearchText,
  smartPersianTextMatches,
  calculateHaversineDistanceKm,
  formatDistancePersian,
  resolveNearestIranCity,
  matchesSelectedCity,
  isWorkshopVisibleForCity,
  sortBusinessesByDistance,
  isBusinessOpenToday,
  businessRequiresNoDeposit,
  getTodayPersianWeekdayName,
} from './locationGeoLogic';
import { filterBusinessesByCustomerCategory } from './customerPortalLogic';
import {
  BusinessItem,
  BusinessType,
  SubscriptionStatus,
} from '../types';

function makeBiz(overrides: Partial<BusinessItem>): BusinessItem {
  return {
    id: 'biz-1',
    slug: 'biz-1',
    name: 'سالن تست',
    type: BusinessType.WomenSalon,
    typeLabel: 'سالن زیبایی زنانه',
    categorySlug: 'nails',
    categorySlugs: ['nails'],
    city: 'اصفهان',
    neighborhood: 'مرداویج',
    address: 'آدرس تست',
    shortDescription: '',
    aboutText: '',
    phoneDisplay: '09120000000',
    rating: 4.7,
    reviewCount: 10,
    startingPriceToman: 450000,
    verifiedBadge: true,
    approvalStatus: 'APPROVED',
    subscriptionPlan: 'plan-pro',
    subscriptionStatus: SubscriptionStatus.Active,
    visualTheme: 'violet',
    instagramHandle: '@test',
    coverUrl: '',
    avatarUrl: '',
    workingHours: [],
    ...overrides,
  };
}

test('normalizePersianSearchText unifies Arabic chars, ZWNJ, and digits', () => {
  assert.equal(normalizePersianSearchText('كريم\u200cآباد ۱۲۳'), 'کریم آباد 123');
  assert.equal(normalizePersianSearchText('سعادت‌آباد'), 'سعادت آباد');
});

test('smartPersianTextMatches handles tokens and beauty synonyms', () => {
  assert.equal(
    smartPersianTextMatches('سالن زیبایی مهسا — کاشت ناخن در سعادت‌آباد', 'ناخن سعادت'),
    true
  );
  assert.equal(
    smartPersianTextMatches('مرکز تخصصی فیشیال و پاکسازی پوست', 'فیشال'),
    true
  );
  assert.equal(
    smartPersianTextMatches('آرایشگاه مردانه مدرن', 'فیشال'),
    false
  );
});

test('calculateHaversineDistanceKm and formatDistancePersian return readable Persian outputs', () => {
  const close = calculateHaversineDistanceKm(
    { lat: 32.6546, lng: 51.668 },
    { lat: 32.659, lng: 51.668 }
  );
  assert.ok(close > 0.3 && close < 0.7);
  assert.ok(formatDistancePersian(close).includes('متر'));

  const tehranToIsfahan = calculateHaversineDistanceKm(
    { lat: 35.6892, lng: 51.389 },
    { lat: 32.6546, lng: 51.668 }
  );
  assert.ok(tehranToIsfahan > 330 && tehranToIsfahan < 350);
  assert.ok(formatDistancePersian(2.4).includes('کیلومتر'));
});

test('resolveNearestIranCity identifies Tehran, Isfahan, and rejects outside Iran', () => {
  const tehran = resolveNearestIranCity({ lat: 35.72, lng: 51.41 });
  assert.equal(tehran?.city, 'تهران');

  const isfahan = resolveNearestIranCity({ lat: 32.63, lng: 51.66 });
  assert.equal(isfahan?.city, 'اصفهان');

  const abroad = resolveNearestIranCity({ lat: 48.8566, lng: 2.3522 });
  assert.equal(abroad, null);
});

test('matchesSelectedCity strictly isolates Tehran from Isfahan and allows ALL', () => {
  assert.equal(matchesSelectedCity('اصفهان', 'تهران'), false);
  assert.equal(matchesSelectedCity('تهران', 'تهران'), true);
  assert.equal(matchesSelectedCity('تهران', 'ALL'), true);
  assert.equal(matchesSelectedCity('اصفهان', ''), true);
});

test('isWorkshopVisibleForCity shows ONLINE and HYBRID nationwide and scopes IN_PERSON to city', () => {
  assert.equal(
    isWorkshopVisibleForCity({ mode: 'ONLINE' }, 'اصفهان', 'تهران'),
    true
  );
  assert.equal(
    isWorkshopVisibleForCity({ mode: 'HYBRID' }, 'اصفهان', 'تهران'),
    true
  );
  assert.equal(
    isWorkshopVisibleForCity({ mode: 'IN_PERSON' }, 'اصفهان', 'تهران'),
    false
  );
  assert.equal(
    isWorkshopVisibleForCity({ mode: 'IN_PERSON' }, 'تهران', 'تهران'),
    true
  );
  assert.equal(
    isWorkshopVisibleForCity({ mode: 'ONLINE' }, 'اصفهان', 'تهران', 'IN_PERSON'),
    false
  );
});

test('sortBusinessesByDistance sorts ascending and keeps businesses without coordinates at the end', () => {
  const userCoords = { lat: 35.75, lng: 51.37 }; // Tehran
  const near = makeBiz({ id: 'near', city: 'تهران', mapLat: 35.76, mapLng: 51.38 });
  const far = makeBiz({ id: 'far', city: 'تهران', mapLat: 35.65, mapLng: 51.45 });
  const noCoords = makeBiz({ id: 'none', city: 'تهران', mapLat: undefined, mapLng: undefined, rating: 5 });

  const sorted = sortBusinessesByDistance([noCoords, far, near], userCoords);
  assert.deepEqual(
    sorted.map((b) => b.id),
    ['near', 'far', 'none']
  );
});

test('isBusinessOpenToday and businessRequiresNoDeposit evaluate accurately', () => {
  const today = getTodayPersianWeekdayName();
  const openBiz = makeBiz({
    workingHours: [{ dayName: today, isOpen: true, openTime: '09:00', closeTime: '20:00' }],
    depositEnabled: false,
    depositPercent: 0,
  });
  const closedBiz = makeBiz({
    workingHours: [{ dayName: today, isOpen: false, openTime: '09:00', closeTime: '20:00' }],
    depositEnabled: true,
    depositPercent: 30,
  });
  assert.equal(isBusinessOpenToday(openBiz), true);
  assert.equal(isBusinessOpenToday(closedBiz), false);
  assert.equal(businessRequiresNoDeposit(openBiz), true);
  assert.equal(businessRequiresNoDeposit(closedBiz), false);
});

test('filterBusinessesByCustomerCategory isolates service salons by city but keeps online workshops nationwide', () => {
  const isfahanSalon = makeBiz({
    id: 'isf-salon',
    name: 'سالن ناخن اصفهان',
    city: 'اصفهان',
    categorySlugs: ['nails'],
  });
  const tehranSalon = makeBiz({
    id: 'teh-salon',
    name: 'سالن ناخن تهران',
    city: 'تهران',
    categorySlugs: ['nails'],
  });
  const isfahanOnlineAcademy = makeBiz({
    id: 'isf-academy',
    name: 'آکادمی آنلاین اصفهان',
    city: 'اصفهان',
    categorySlugs: ['workshops'],
    workshopsAddonUnlocked: true,
  });
  const isfahanInPersonAcademy = makeBiz({
    id: 'isf-inperson',
    name: 'آکادمی حضوری اصفهان',
    city: 'اصفهان',
    categorySlugs: ['workshops'],
    workshopsAddonUnlocked: true,
  });
  const workshops = [
    {
      id: 'ws-online',
      businessId: 'isf-academy',
      title: 'دوره آنلاین رنگ و لایت',
      categoryLabel: 'مراقبت مو',
      mode: 'ONLINE' as const,
      isPublished: true,
    },
    {
      id: 'ws-in',
      businessId: 'isf-inperson',
      title: 'ورکشاپ حضوری میکاپ',
      categoryLabel: 'میکاپ',
      mode: 'IN_PERSON' as const,
      isPublished: true,
    },
  ];

  const nailResultsForTehran = filterBusinessesByCustomerCategory(
    [isfahanSalon, tehranSalon, isfahanOnlineAcademy, isfahanInPersonAcademy],
    [],
    'nails',
    '',
    workshops,
    { selectedCity: 'تهران' }
  );
  assert.deepEqual(
    nailResultsForTehran.map((b) => b.id),
    ['teh-salon']
  );

  const workshopResultsForTehran = filterBusinessesByCustomerCategory(
    [isfahanSalon, tehranSalon, isfahanOnlineAcademy, isfahanInPersonAcademy],
    [],
    'workshops',
    '',
    workshops,
    { selectedCity: 'تهران' }
  );
  assert.deepEqual(
    workshopResultsForTehran.map((b) => b.id),
    ['isf-academy']
  );
});
