import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearRealBootstrapSnapshot,
  mergeWorkspaceServicesPreservingOthers,
  readRealBootstrapSnapshot,
  REAL_BOOTSTRAP_SNAPSHOT_KEY,
  shouldShowInitialLoadingSkeleton,
  StorageLike,
  writeRealBootstrapSnapshot,
} from './bootstrapHydration';
import {
  BusinessItem,
  BusinessType,
  ServiceItem,
  SpecialistItem,
  SubscriptionStatus,
} from '../types';

function createMemoryStorage(
  initial: Record<string, string> = {},
  options?: { maxBytes?: number }
): StorageLike & { store: Record<string, string> } {
  const store: Record<string, string> = { ...initial };
  return {
    store,
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key)
        ? store[key]
        : null;
    },
    setItem(key: string, value: string) {
      if (options?.maxBytes && value.length > options.maxBytes) {
        throw new Error('QuotaExceededError');
      }
      store[key] = value;
    },
    removeItem(key: string) {
      delete store[key];
    },
  };
}

const makeBiz = (
  id: string,
  slug: string,
  extra?: Partial<BusinessItem>
): BusinessItem => ({
  id,
  slug,
  name: `سالن ${id}`,
  type: BusinessType.WomenSalon,
  typeLabel: 'سالن زیبایی',
  categorySlug: 'hair-color',
  city: 'اصفهان',
  neighborhood: 'مرداویج',
  address: 'اصفهان، مرداویج',
  phoneDisplay: '09131112233',
  shortDescription: 'توضیح کوتاه',
  aboutText: 'درباره سالن',
  rating: 4.9,
  reviewCount: 12,
  startingPriceToman: 500000,
  verifiedBadge: true,
  approvalStatus: 'APPROVED',
  subscriptionPlan: 'PRO',
  subscriptionStatus: SubscriptionStatus.Active,
  visualTheme: 'rose',
  workingHours: [],
  ...extra,
});

const makeService = (
  id: string,
  businessId: string,
  title: string
): ServiceItem => ({
  id,
  businessId,
  categorySlug: 'hair-color',
  title,
  category: 'مو و رنگ',
  durationMinutes: 60,
  priceToman: 650000,
  description: 'توضیح خدمت',
  isActive: true,
});

const makeSpecialist = (id: string, businessId: string): SpecialistItem => ({
  id,
  businessId,
  slug: `sp-${id}`,
  fullName: `متخصص ${id}`,
  roleTitle: 'متخصص ارشد',
  experienceYears: 5,
  rating: 4.9,
  reviewCount: 4,
  specialties: ['مو و رنگ'],
  bio: '',
  isIndependent: false,
  isActive: true,
});

test('real bootstrap snapshot persists real businesses/services and strips any sample preview rows', () => {
  const storage = createMemoryStorage();

  const saved = writeRealBootstrapSnapshot(
    {
      businesses: [
        makeBiz('uuid-biz-1', 'niloofar-salon'),
        makeBiz('biz-1', 'sample-1'),
        makeBiz('uuid-sample-2', 'demo-salon', { isSampleShowcase: true }),
        makeBiz('uuid-royal', 'royal-golzar'),
      ],
      services: [
        makeService('uuid-srv-1', 'uuid-biz-1', 'کراتین تخصصی مو'),
        makeService('srv-101', 'biz-1', 'خدمت دمو'),
      ],
      specialists: [
        makeSpecialist('uuid-spc-1', 'uuid-biz-1'),
        makeSpecialist('spc-1', 'biz-1'),
      ],
      categories: [],
    },
    storage,
    1700000000000
  );

  assert.equal(saved, true);

  const loaded = readRealBootstrapSnapshot(storage);
  assert.ok(loaded);
  assert.equal(loaded.mode, 'real');
  assert.equal(loaded.businesses.length, 1);
  assert.equal(loaded.businesses[0].id, 'uuid-biz-1');
  assert.equal(loaded.services.length, 1);
  assert.equal(loaded.services[0].id, 'uuid-srv-1');
  assert.equal(loaded.specialists.length, 1);
  assert.equal(loaded.specialists[0].id, 'uuid-spc-1');

  clearRealBootstrapSnapshot(storage);
  assert.equal(readRealBootstrapSnapshot(storage), null);
});

test('readRealBootstrapSnapshot rejects mock-mode or corrupted cache entries', () => {
  const mockStorage = createMemoryStorage({
    [REAL_BOOTSTRAP_SNAPSHOT_KEY]: JSON.stringify({
      version: 1,
      mode: 'mock',
      businesses: [makeBiz('uuid-biz-1', 'niloofar-salon')],
      services: [],
    }),
  });
  assert.equal(readRealBootstrapSnapshot(mockStorage), null);

  const corruptStorage = createMemoryStorage({
    [REAL_BOOTSTRAP_SNAPSHOT_KEY]: '{not-valid-json',
  });
  assert.equal(readRealBootstrapSnapshot(corruptStorage), null);
});

test('writeRealBootstrapSnapshot falls back to compact payload without gallery/reviews on quota error', () => {
  const largeGallery = Array.from({ length: 40 }, (_, i) => ({
    id: `gal-${i}`,
    businessId: 'uuid-biz-1',
    title: `نمونه‌کار ${i}`,
    categoryLabel: 'مو و رنگ',
    theme: 'rose' as const,
    imageUrl: 'x'.repeat(200),
  }));

  const storage = createMemoryStorage({}, { maxBytes: 2500 });
  const ok = writeRealBootstrapSnapshot(
    {
      businesses: [makeBiz('uuid-biz-1', 'niloofar-salon')],
      services: [makeService('uuid-srv-1', 'uuid-biz-1', 'رنگ مو')],
      specialists: [],
      categories: [],
      gallery: largeGallery,
    },
    storage
  );

  assert.equal(ok, true);
  const loaded = readRealBootstrapSnapshot(storage);
  assert.ok(loaded);
  assert.equal(loaded.businesses.length, 1);
  assert.equal(loaded.services.length, 1);
  assert.equal(loaded.gallery.length, 0);
});

test('mergeWorkspaceServicesPreservingOthers replaces only the target business services and never wipes other salons', () => {
  const previousServices = [
    makeService('srv-a-old', 'biz-a', 'خدمت قدیمی سالن الف'),
    makeService('srv-b-1', 'biz-b', 'لیزر فول‌بادی سالن ب'),
    makeService('srv-b-2', 'biz-b', 'فیشیال سالن ب'),
    makeService('srv-c-1', 'biz-c', 'کوتاهی مو سالن ج'),
  ];

  const workspaceServices = [
    makeService('srv-a-new-1', 'biz-a', 'رنگ و لایت جدید سالن الف'),
    makeService('srv-a-new-2', 'biz-a', 'پروتئین‌تراپی سالن الف'),
  ];

  const merged = mergeWorkspaceServicesPreservingOthers({
    previousServices,
    workspaceServices,
    workspaceBusinessId: 'biz-a',
    workspaceBusinessSlug: 'salon-a',
  });

  const bizAServices = merged.filter((s) => s.businessId === 'biz-a');
  const bizBServices = merged.filter((s) => s.businessId === 'biz-b');
  const bizCServices = merged.filter((s) => s.businessId === 'biz-c');

  assert.deepEqual(
    bizAServices.map((s) => s.id),
    ['srv-a-new-1', 'srv-a-new-2']
  );
  assert.equal(bizBServices.length, 2);
  assert.equal(bizCServices.length, 1);
});

test('shouldShowInitialLoadingSkeleton hides false empty/0 states while initial fetch is in flight', () => {
  assert.equal(
    shouldShowInitialLoadingSkeleton({
      isLoadingInitialData: true,
      hasData: false,
    }),
    true
  );
  assert.equal(
    shouldShowInitialLoadingSkeleton({
      isLoadingInitialData: true,
      hasData: true,
    }),
    false
  );
  assert.equal(
    shouldShowInitialLoadingSkeleton({
      isLoadingInitialData: false,
      hasData: false,
    }),
    false
  );
});
