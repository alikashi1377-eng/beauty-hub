import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BusinessItem,
  BusinessType,
  CategoryItem,
  ServiceItem,
  SpecialistItem,
  SubscriptionStatus,
} from '../types';
import {
  buildSearchQuickSuggestions,
  buildSmartSearchCategories,
  computeCenterTypeCounts,
  extractSearchNeighborhoods,
  filterAndSortSearchBusinesses,
} from './searchDiscoveryLogic';

const makeBiz = (overrides: Partial<BusinessItem> = {}): BusinessItem => ({
  id: 'biz-1',
  slug: 'salon-one',
  name: 'سالن یک',
  type: BusinessType.WomenSalon,
  typeLabel: 'سالن زیبایی بانوان',
  categorySlug: 'skin-facial',
  categorySlugs: ['skin-facial'],
  city: 'اصفهان',
  neighborhood: 'نظر شرقی',
  address: 'اصفهان، نظر شرقی',
  phoneDisplay: '03136260000',
  rating: 4.9,
  reviewCount: 40,
  startingPriceToman: 500000,
  shortDescription: 'فیشیال تخصصی',
  aboutText: '',
  verifiedBadge: true,
  approvalStatus: 'APPROVED',
  subscriptionPlan: 'pro',
  subscriptionStatus: SubscriptionStatus.Active,
  workingHours: [],
  visualTheme: 'slate',
  ...overrides,
});

const makeService = (overrides: Partial<ServiceItem> = {}): ServiceItem => ({
  id: 'srv-1',
  businessId: 'biz-1',
  title: 'فیشیال VIP',
  category: 'پوست و فیشیال',
  categorySlug: 'skin-facial',
  durationMinutes: 60,
  priceToman: 900000,
  description: 'پاکسازی تخصصی پوست',
  isActive: true,
  ...overrides,
});

const sampleCategories: CategoryItem[] = [
  { id: 'c1', slug: 'makeup', title: 'آرایش و میکاپ', subtitle: '', serviceCount: 0, targetAudience: 'بانوان', iconName: 'Sparkles' },
  { id: 'c2', slug: 'nails', title: 'ناخن', subtitle: '', serviceCount: 0, targetAudience: 'بانوان', iconName: 'Gem' },
  { id: 'c3', slug: 'skincare-facial', title: 'پوست و فیشیال', subtitle: '', serviceCount: 0, targetAudience: 'همه', iconName: 'Droplets' },
  { id: 'c4', slug: 'laser-hair-removal', title: 'لیزر موهای زائد', subtitle: '', serviceCount: 0, targetAudience: 'همه', iconName: 'Zap' },
  { id: 'c5', slug: 'men-barbershop', title: 'آرایشگاه مردانه', subtitle: '', serviceCount: 0, targetAudience: 'آقایان', iconName: 'UserCheck' },
];

test('buildSmartSearchCategories prioritizes categories with real active centers first, resolves slug aliases, and includes custom/clinic lines', () => {
  const businesses: BusinessItem[] = [
    makeBiz({ id: 'b1', categorySlug: 'skin-facial', categorySlugs: ['skin-facial', 'laser-hair-removal'] }),
    makeBiz({ id: 'b2', categorySlug: 'skin-facial', categorySlugs: ['skin-facial', 'injectables-filler', 'custom:مزوتراپی مو'] }),
    makeBiz({ id: 'b3', name: 'پیرایش جزینی', type: BusinessType.MenBarbershop, typeLabel: 'پیرایش آقایان', categorySlug: 'haircut-blowdry', categorySlugs: ['haircut-blowdry'], shortDescription: 'اصلاح و پیرایش' }),
  ];
  const services: ServiceItem[] = [
    makeService({ id: 's1', businessId: 'b1', categorySlug: 'skin-facial' }),
    makeService({ id: 's2', businessId: 'b1', categorySlug: 'laser-hair-removal', title: 'لیزر کندلا' }),
    makeService({ id: 's3', businessId: 'b2', categorySlug: 'skin-facial' }),
  ];

  const ordered = buildSmartSearchCategories(sampleCategories, businesses, services, []);
  assert.equal(ordered[0].slug, 'skincare-facial');
  assert.equal(ordered[0].count, 2);
  assert.ok(ordered.some((c) => c.slug === 'men-barbershop' && c.count === 1));
  assert.ok(ordered.some((c) => c.slug === 'injectables-filler' && c.count === 1));
  assert.ok(ordered.some((c) => c.slug === 'custom:مزوتراپی مو' && c.isCustom && c.count === 1));
  // Empty categories pushed to end
  const emptyItems = ordered.filter((c) => c.count === 0);
  assert.equal(emptyItems.length, 2);
  assert.equal(ordered[ordered.length - 1].count, 0);
});

test('filterAndSortSearchBusinesses filters by minServices, neighborhood, verifiedOnly, and sorts by services_desc', () => {
  const businesses: BusinessItem[] = [
    makeBiz({ id: 'b1', name: 'مرکز یک', neighborhood: 'جلفا', verifiedBadge: true, rating: 4.7, reviewCount: 10 }),
    makeBiz({ id: 'b2', name: 'مرکز دو', neighborhood: 'نظر شرقی', verifiedBadge: true, rating: 4.9, reviewCount: 85 }),
    makeBiz({ id: 'b3', name: 'مرکز سه', neighborhood: 'نظر شرقی', verifiedBadge: false, rating: 5.0, reviewCount: 5 }),
  ];
  const services: ServiceItem[] = [
    makeService({ id: 's1', businessId: 'b1' }),
    makeService({ id: 's2', businessId: 'b2' }),
    makeService({ id: 's3', businessId: 'b2' }),
    makeService({ id: 's4', businessId: 'b2' }),
    makeService({ id: 's5', businessId: 'b2' }),
    makeService({ id: 's6', businessId: 'b3' }),
    makeService({ id: 's7', businessId: 'b3' }),
  ];

  // Sort by services_desc puts b2 (4 services) -> b3 (2 services) -> b1 (1 service)
  const byServices = filterAndSortSearchBusinesses({
    businesses,
    services,
    specialists: [],
    filters: {
      query: '',
      categorySlug: 'ALL',
      type: 'ALL',
      neighborhood: 'ALL',
      minServices: 0,
      verifiedOnly: false,
      topRatedOnly: false,
      sortBy: 'services_desc',
    },
  });
  assert.deepEqual(
    byServices.map((b) => b.id),
    ['b2', 'b3', 'b1']
  );

  // Filter neighborhood + verifiedOnly + minServices >= 3
  const strict = filterAndSortSearchBusinesses({
    businesses,
    services,
    specialists: [],
    filters: {
      query: '',
      categorySlug: 'ALL',
      type: 'ALL',
      neighborhood: 'نظر شرقی',
      minServices: 3,
      verifiedOnly: true,
      topRatedOnly: true,
      sortBy: 'reviews_desc',
    },
  });
  assert.deepEqual(
    strict.map((b) => b.id),
    ['b2']
  );
});

test('extractSearchNeighborhoods, computeCenterTypeCounts, and buildSearchQuickSuggestions reflect live directory data', () => {
  const businesses: BusinessItem[] = [
    makeBiz({ id: 'b1', name: 'کلینیک رزا', type: BusinessType.BeautyClinic, neighborhood: 'نظر شرقی' }),
    makeBiz({ id: 'b2', name: 'پیرایش جزینی', type: BusinessType.MenBarbershop, neighborhood: 'مرداویج' }),
    makeBiz({ id: 'b3', name: 'دکتر سارا راد', type: BusinessType.IndependentSpecialist, neighborhood: 'نظر شرقی' }),
  ];
  const services: ServiceItem[] = [
    makeService({ id: 's1', businessId: 'b1', title: 'لیزر فول‌بادی', category: 'لیزر موهای زائد' }),
    makeService({ id: 's2', businessId: 'b2', title: 'اصلاح کلاسیک', category: 'اصلاح و پیرایش' }),
  ];
  const specialists: SpecialistItem[] = [
    {
      id: 'sp1',
      businessId: 'b1',
      slug: 'sara',
      fullName: 'دکتر سارا راد',
      roleTitle: 'متخصص پوست و لیزر',
      experienceYears: 6,
      rating: 5,
      reviewCount: 20,
      specialties: ['لیزر'],
      bio: '',
      isIndependent: false,
      isActive: true,
    },
  ];

  const neighborhoods = extractSearchNeighborhoods(businesses);
  assert.equal(neighborhoods[0].name, 'نظر شرقی');
  assert.equal(neighborhoods[0].count, 2);

  const typeCounts = computeCenterTypeCounts(businesses, services, specialists, {
    query: '',
    categorySlug: 'ALL',
    neighborhood: 'ALL',
    minServices: 0,
    verifiedOnly: false,
    topRatedOnly: false,
  });
  assert.equal(typeCounts.ALL, 3);
  assert.equal(typeCounts[BusinessType.BeautyClinic], 1);
  assert.equal(typeCounts[BusinessType.MenBarbershop], 1);
  assert.equal(typeCounts[BusinessType.IndependentSpecialist], 1);

  const emptySuggestions = buildSearchQuickSuggestions({
    query: '',
    businesses,
    services,
    specialists,
    neighborhoods,
  });
  assert.ok(emptySuggestions.length >= 2);
  assert.ok(emptySuggestions.some((s) => s.kind === 'neighborhood' && s.neighborhoodValue === 'نظر شرقی'));

  const typedSuggestions = buildSearchQuickSuggestions({
    query: 'لیزر',
    businesses,
    services,
    specialists,
    neighborhoods,
  });
  assert.ok(typedSuggestions.some((s) => s.kind === 'service' && s.label.includes('لیزر')));
});
