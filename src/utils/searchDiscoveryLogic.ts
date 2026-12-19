import {
  BusinessItem,
  BusinessType,
  CategoryItem,
  ServiceItem,
  SpecialistItem,
} from '../types';
import {
  doesBusinessMatchCategorySlug,
  getBusinessAllCategorySlugs,
  getServiceLineLabel,
  isCustomServiceLineSlug,
} from './clinicAffiliationLogic';
import { filterBusinesses, SortOption } from './formatters';
import { containsPersianKeywordToken } from './customerPortalLogic';
import {
  businessRequiresNoDeposit,
  isBusinessOpenToday,
  matchesSelectedCity,
  smartPersianTextMatches,
  sortBusinessesByDistance,
  UserCoords,
} from './locationGeoLogic';

export interface SmartSearchCategoryItem {
  slug: string;
  title: string;
  iconName?: string;
  count: number;
  isCustom?: boolean;
}

export interface SearchNeighborhoodOption {
  name: string;
  count: number;
}

export interface SearchQuickSuggestion {
  id: string;
  label: string;
  sublabel: string;
  kind: 'service' | 'neighborhood' | 'business' | 'specialist';
  queryValue: string;
  neighborhoodValue?: string;
  profilePath?: string;
}

export interface SearchDiscoveryFilters {
  query: string;
  city?: string | 'ALL';
  categorySlug: string | 'ALL';
  type: BusinessType | 'ALL';
  neighborhood: string | 'ALL';
  minServices: number;
  verifiedOnly: boolean;
  topRatedOnly: boolean;
  openTodayOnly?: boolean;
  hasDiscountOnly?: boolean;
  noDepositOnly?: boolean;
  userCoords?: UserCoords | null;
  sortBy: SortOption;
}

/**
 * شمارش تعداد خدمات فعال هر کسب‌وکار (همسان با عددی که روی BusinessCard نمایش داده می‌شود)
 */
export function computeBusinessActiveServiceCountMap(
  businesses: BusinessItem[],
  services: ServiceItem[]
): Map<string, number> {
  const counts = new Map<string, number>();
  businesses.forEach((biz) => {
    const count = services.filter(
      (s) =>
        s.isActive !== false &&
        (s.businessId === biz.id || s.businessId === biz.slug)
    ).length;
    counts.set(biz.id, count);
  });
  return counts;
}

const SEARCH_CATEGORY_ALIAS_MAP: Record<
  string,
  { slugs: string[]; keywords: string[]; matchBarbershopType?: boolean }
> = {
  'skincare-facial': {
    slugs: ['skincare-facial', 'skin-facial', 'rejuvenation-hifu'],
    keywords: ['پوست', 'فیشیال', 'پاکسازی', 'اسکین'],
  },
  'skin-facial': {
    slugs: ['skin-facial', 'skincare-facial'],
    keywords: ['پوست', 'فیشیال', 'پاکسازی', 'اسکین'],
  },
  'laser-hair-removal': {
    slugs: ['laser-hair-removal'],
    keywords: ['لیزر'],
  },
  'injectables-filler': {
    slugs: ['injectables-filler'],
    keywords: ['ژل', 'فیلر', 'بوتاکس', 'تزریق'],
  },
  'rejuvenation-hifu': {
    slugs: ['rejuvenation-hifu'],
    keywords: ['هایفو', 'مزوتراپی', 'جوانسازی'],
  },
  'hair-transplant': {
    slugs: ['hair-transplant'],
    keywords: ['کاشت مو', 'کاشت ابرو'],
  },
  'hair-color': {
    slugs: ['hair-color', 'hair-keratin', 'haircut-blowdry'],
    keywords: ['رنگ مو', 'بالیاژ', 'کراتین', 'احیای مو'],
  },
  nails: {
    slugs: ['nails', 'nail-services', 'nail-design'],
    keywords: ['ناخن', 'مانیکور', 'پدیکور'],
  },
  'brows-lashes': {
    slugs: ['brows-lashes', 'lash-brow', 'eyelash-brow'],
    keywords: ['ابرو', 'مژه', 'لیفت'],
  },
  makeup: {
    slugs: ['makeup', 'bridal-makeup', 'makeup-bridal', 'makeup-chignon'],
    keywords: ['میکاپ', 'آرایش', 'گریم'],
  },
  bridal: {
    slugs: ['bridal', 'bridal-makeup', 'makeup-bridal'],
    keywords: ['عروس'],
  },
  'men-barbershop': {
    slugs: ['men-barbershop', 'men-barber', 'men-grooming'],
    keywords: ['آرایشگاه مردانه', 'پیرایش آقایان', 'پیرایش و استایل'],
    matchBarbershopType: true,
  },
  grooming: {
    slugs: ['grooming', 'men-grooming', 'men-barber', 'haircut-blowdry'],
    keywords: ['اصلاح', 'پیرایش', 'کوتاهی مو', 'فید'],
    matchBarbershopType: true,
  },
  groom: {
    slugs: ['groom', 'groom-services'],
    keywords: ['داماد', 'گریم داماد'],
  },
  'massage-spa': {
    slugs: ['massage-spa'],
    keywords: ['ماساژ', 'اسپا'],
  },
};

const CLINIC_EXTRA_SEARCH_LINES: Array<{ slug: string; title: string }> = [
  { slug: 'injectables-filler', title: 'تزریق ژل و بوتاکس' },
  { slug: 'rejuvenation-hifu', title: 'جوانسازی و هایفو' },
  { slug: 'hair-transplant', title: 'کاشت مو و ابرو' },
];

/**
 * بررسی انطباق یک کسب‌وکار با اسلاگ دسته‌بندی یا لاین خدماتی سفارشی
 */
export function doesBusinessMatchSearchCategory(
  business: BusinessItem,
  categorySlug: string,
  services: ServiceItem[],
  specialists: SpecialistItem[]
): boolean {
  if (!categorySlug || categorySlug === 'ALL') return true;

  const aliasRule = SEARCH_CATEGORY_ALIAS_MAP[categorySlug];
  const candidateSlugs = aliasRule
    ? aliasRule.slugs
    : [categorySlug];

  if (
    aliasRule?.matchBarbershopType &&
    business.type === BusinessType.MenBarbershop
  ) {
    return true;
  }

  for (const slug of candidateSlugs) {
    if (doesBusinessMatchCategorySlug(business, slug)) {
      return true;
    }
  }

  const customLabel = isCustomServiceLineSlug(categorySlug)
    ? getServiceLineLabel(categorySlug).toLowerCase()
    : '';
  const keywords = [
    ...(aliasRule?.keywords ?? []),
    ...(customLabel ? [customLabel] : []),
  ];

  const bizText = `${business.name || ''} ${business.typeLabel || ''} ${
    business.shortDescription || ''
  }`;
  if (keywords.some((kw) => containsPersianKeywordToken(bizText, kw))) {
    return true;
  }

  const bizServices = services.filter(
    (s) =>
      s.isActive !== false &&
      (s.businessId === business.id || s.businessId === business.slug)
  );
  for (const s of bizServices) {
    if (candidateSlugs.includes(s.categorySlug)) return true;
    if (
      categorySlug === 'massage-spa' &&
      s.categorySlug &&
      !candidateSlugs.includes(s.categorySlug) &&
      s.categorySlug !== 'body-care' &&
      s.categorySlug !== 'spa'
    ) {
      continue;
    }
    const srvText = `${s.title || ''} ${s.category || ''}`;
    if (keywords.some((kw) => containsPersianKeywordToken(srvText, kw))) {
      return true;
    }
  }

  const bizSpecialists = specialists.filter(
    (sp) =>
      sp.isActive !== false &&
      (sp.businessId === business.id || sp.businessId === business.slug)
  );
  for (const sp of bizSpecialists) {
    const spText = `${sp.fullName || ''} ${sp.roleTitle || ''} ${sp.specialties.join(' ')}`;
    if (keywords.some((kw) => containsPersianKeywordToken(spText, kw))) {
      return true;
    }
  }

  return false;
}

/**
 * مرتب‌سازی هوشمند نوار دسته‌بندی‌ها:
 * دسته‌بندی‌هایی که واقعاً مرکز فعال دارند ابتدا (بر اساس بیشترین تعداد مرکز) نمایش داده می‌شوند
 * و لاین‌های کلینیکی/سفارشی فعال کسب‌وکارها هم اضافه می‌شوند تا کاربر روی دسته‌های خالی معطل نشود.
 */
export function buildSmartSearchCategories(
  categories: CategoryItem[],
  businesses: BusinessItem[],
  services: ServiceItem[],
  specialists: SpecialistItem[]
): SmartSearchCategoryItem[] {
  const result: SmartSearchCategoryItem[] = categories.map((cat) => {
    const count = businesses.filter((biz) =>
      doesBusinessMatchSearchCategory(biz, cat.slug, services, specialists)
    ).length;
    return {
      slug: cat.slug,
      title: cat.title,
      iconName: cat.iconName,
      count,
      isCustom: false,
    };
  });

  const existingSlugs = new Set(result.map((c) => c.slug));

  // افزودن لاین‌های تخصصی کلینیک در صورت وجود مرکز فعال (مثلاً تزریق ژل و بوتاکس)
  CLINIC_EXTRA_SEARCH_LINES.forEach((line) => {
    if (existingSlugs.has(line.slug)) return;
    const count = businesses.filter((biz) =>
      doesBusinessMatchSearchCategory(biz, line.slug, services, specialists)
    ).length;
    if (count > 0) {
      existingSlugs.add(line.slug);
      result.push({
        slug: line.slug,
        title: line.title,
        count,
        isCustom: false,
      });
    }
  });

  // جمع‌آوری لاین‌های سفارشی ثبت‌شده توسط کسب‌وکارهای فعال
  const customSlugs = new Set<string>();
  businesses.forEach((biz) => {
    getBusinessAllCategorySlugs(biz, services).forEach((slug) => {
      if (isCustomServiceLineSlug(slug) && !existingSlugs.has(slug)) {
        customSlugs.add(slug);
      }
    });
  });

  customSlugs.forEach((slug) => {
    const count = businesses.filter((biz) =>
      doesBusinessMatchSearchCategory(biz, slug, services, specialists)
    ).length;
    if (count > 0) {
      result.push({
        slug,
        title: getServiceLineLabel(slug),
        count,
        isCustom: true,
      });
    }
  });

  // اولویت اول: دسته‌هایی که مرکز فعال دارند (نزولی بر اساس تعداد)، سپس دسته‌های بدون مرکز
  return result.sort((a, b) => {
    const aHas = a.count > 0 ? 1 : 0;
    const bHas = b.count > 0 ? 1 : 0;
    if (bHas !== aHas) return bHas - aHas;
    if (b.count !== a.count) return b.count - a.count;
    return 0;
  });
}

/**
 * استخراج محله‌های واقعی مراکز فعال برای فیلتر ۱-کلیکی محدوده
 */
export function extractSearchNeighborhoods(
  businesses: BusinessItem[]
): SearchNeighborhoodOption[] {
  const map = new Map<string, number>();
  businesses.forEach((biz) => {
    const n = (biz.neighborhood || '').trim();
    if (!n) return;
    map.set(n, (map.get(n) ?? 0) + 1);
  });
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fa'));
}

/**
 * شمارش مراکز بر اساس نوع مرکز با لحاظ فیلترهای فعلی (به جز فیلتر نوع مرکز)
 */
export function computeCenterTypeCounts(
  businesses: BusinessItem[],
  services: ServiceItem[],
  specialists: SpecialistItem[],
  filters: Omit<SearchDiscoveryFilters, 'type' | 'sortBy'>
): Record<BusinessType | 'ALL', number> {
  const subset = filterAndSortSearchBusinesses({
    businesses,
    services,
    specialists,
    filters: {
      ...filters,
      type: 'ALL',
      sortBy: 'recommended',
    },
  });

  const counts: Record<BusinessType | 'ALL', number> = {
    ALL: subset.length,
    [BusinessType.WomenSalon]: 0,
    [BusinessType.BeautyClinic]: 0,
    [BusinessType.MenBarbershop]: 0,
    [BusinessType.IndependentSpecialist]: 0,
  };

  subset.forEach((biz) => {
    if (counts[biz.type] !== undefined) {
      counts[biz.type] += 1;
    }
  });

  return counts;
}

/**
 * فیلتر و مرتب‌سازی جامع و خدمت‌محور مراکز در تب جست‌وجو (بدون وابستگی به فیلتر قیمت)
 */
export function filterAndSortSearchBusinesses(params: {
  businesses: BusinessItem[];
  services: ServiceItem[];
  specialists: SpecialistItem[];
  filters: SearchDiscoveryFilters;
}): BusinessItem[] {
  const { businesses, services, specialists, filters } = params;
  const rawQ = filters.query.trim();
  const serviceCountMap = computeBusinessActiveServiceCountMap(
    businesses,
    services
  );

  // مجموعه مراکز منطبق با عبارت جست‌وجو در خدمات یا متخصصان (با نرمال‌سازی و مترادف‌ها)
  const idsMatchingServicesOrStaff = new Set<string>();
  const businessIdsWithDiscount = new Set<string>();
  services.forEach((s) => {
    if (s.isActive === false) return;
    if (
      (s.packageIncludes?.length ?? 0) > 0 ||
      (s.title || '').includes('پکیج') ||
      (s.title || '').includes('تخفیف') ||
      (s.title || '').includes('جشنواره') ||
      (s.description || '').includes('تخفیف')
    ) {
      businessIdsWithDiscount.add(s.businessId);
    }
    if (rawQ && smartPersianTextMatches(`${s.title || ''} ${s.category || ''}`, rawQ)) {
      idsMatchingServicesOrStaff.add(s.businessId);
    }
  });
  if (rawQ) {
    specialists.forEach((sp) => {
      if (sp.isActive === false) return;
      if (
        smartPersianTextMatches(
          `${sp.fullName || ''} ${sp.roleTitle || ''} ${sp.specialties.join(' ')}`,
          rawQ
        )
      ) {
        idsMatchingServicesOrStaff.add(sp.businessId);
      }
    });
  }

  // پایه مرتب‌سازی پیشنهادی (حفظ عدالت چرخش و جایگاه ویژه)
  const baseList = filterBusinesses(businesses, {
    query: '',
    type: filters.type,
    city: 'ALL',
    neighborhood: filters.neighborhood,
    categorySlug: 'ALL',
    maxPriceToman: Infinity,
    minRating: filters.topRatedOnly ? 4.8 : 0,
    sortBy: 'recommended',
  });

  const filtered = baseList.filter((biz) => {
    if (filters.city && filters.city !== 'ALL') {
      if (!matchesSelectedCity(biz.city, filters.city)) return false;
    }

    if (filters.verifiedOnly && !biz.verifiedBadge) return false;
    if (filters.openTodayOnly && !isBusinessOpenToday(biz)) return false;
    if (filters.noDepositOnly && !businessRequiresNoDeposit(biz)) return false;
    if (
      filters.hasDiscountOnly &&
      !businessIdsWithDiscount.has(biz.id) &&
      !businessIdsWithDiscount.has(biz.slug)
    ) {
      return false;
    }

    const activeServiceCount = serviceCountMap.get(biz.id) ?? 0;
    if (filters.minServices > 0 && activeServiceCount < filters.minServices) {
      return false;
    }

    if (
      filters.categorySlug !== 'ALL' &&
      !doesBusinessMatchSearchCategory(
        biz,
        filters.categorySlug,
        services,
        specialists
      )
    ) {
      return false;
    }

    if (rawQ) {
      const directHaystack = [
        biz.name || '',
        biz.neighborhood || '',
        biz.city || '',
        biz.shortDescription || '',
        biz.typeLabel || '',
      ].join(' ');
      const matchesDirect =
        smartPersianTextMatches(directHaystack, rawQ) ||
        idsMatchingServicesOrStaff.has(biz.id) ||
        idsMatchingServicesOrStaff.has(biz.slug);
      if (!matchesDirect) return false;
    }

    return true;
  });

  if (filters.sortBy === 'distance_asc' && filters.userCoords) {
    return sortBusinessesByDistance(filtered, filters.userCoords);
  }

  if (filters.sortBy === 'price_asc') {
    return [...filtered].sort(
      (a, b) =>
        (a.startingPriceToman || Number.MAX_SAFE_INTEGER) -
        (b.startingPriceToman || Number.MAX_SAFE_INTEGER)
    );
  }

  if (filters.sortBy === 'services_desc') {
    return [...filtered].sort((a, b) => {
      const aCount = serviceCountMap.get(a.id) ?? 0;
      const bCount = serviceCountMap.get(b.id) ?? 0;
      if (bCount !== aCount) return bCount - aCount;
      if (b.rating !== a.rating) return b.rating - a.rating;
      return b.reviewCount - a.reviewCount;
    });
  }

  if (filters.sortBy === 'rating_desc') {
    return [...filtered].sort((a, b) => {
      if (b.rating !== a.rating) return b.rating - a.rating;
      if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
      return (serviceCountMap.get(b.id) ?? 0) - (serviceCountMap.get(a.id) ?? 0);
    });
  }

  if (filters.sortBy === 'reviews_desc') {
    return [...filtered].sort((a, b) => {
      if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
      return b.rating - a.rating;
    });
  }

  return filtered;
}

/**
 * پیشنهادهای هوشمند جست‌وجو (چه هنگام فوکوس خالی و چه هنگام تایپ)
 * مبتنی بر داده‌های واقعی مراکز، خدمات، متخصصان و محله‌های فعال
 */
export function buildSearchQuickSuggestions(params: {
  query: string;
  businesses: BusinessItem[];
  services: ServiceItem[];
  specialists: SpecialistItem[];
  neighborhoods: SearchNeighborhoodOption[];
}): SearchQuickSuggestion[] {
  const { query, businesses, services, specialists, neighborhoods } = params;
  const normalizedQ = query.trim().toLowerCase();
  const readyBizIds = new Set(businesses.flatMap((b) => [b.id, b.slug]));
  const suggestions: SearchQuickSuggestion[] = [];
  const seenLabels = new Set<string>();

  const pushUnique = (item: SearchQuickSuggestion) => {
    const key = `${item.kind}:${item.label.toLowerCase()}`;
    if (seenLabels.has(key)) return;
    seenLabels.add(key);
    suggestions.push(item);
  };

  if (!normalizedQ) {
    // ۱. محبوب‌ترین عنوان‌های خدمت فعال واقعی
    const serviceCategoryFreq = new Map<string, number>();
    services.forEach((s) => {
      if (s.isActive === false || !readyBizIds.has(s.businessId)) return;
      const label = (s.category || '').trim();
      if (!label) return;
      serviceCategoryFreq.set(label, (serviceCategoryFreq.get(label) ?? 0) + 1);
    });
    Array.from(serviceCategoryFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .forEach(([label, count]) => {
        pushUnique({
          id: `popular-srv-${label}`,
          label,
          sublabel: `${count} خدمت فعال`,
          kind: 'service',
          queryValue: label,
        });
      });

    // ۲. پرتکرارترین محله‌های فعال
    neighborhoods.slice(0, 3).forEach((n) => {
      pushUnique({
        id: `popular-nb-${n.name}`,
        label: n.name,
        sublabel: `${n.count} مرکز فعال`,
        kind: 'neighborhood',
        queryValue: '',
        neighborhoodValue: n.name,
      });
    });

    return suggestions.slice(0, 6);
  }

  // حالت تایپ: تطابق زنده با مراکز، خدمات، متخصصان و محله‌ها
  businesses.forEach((biz) => {
    if (
      (biz.name || '').toLowerCase().includes(normalizedQ) ||
      (biz.typeLabel || '').toLowerCase().includes(normalizedQ)
    ) {
      pushUnique({
        id: `biz-${biz.id}`,
        label: biz.name,
        sublabel: `${biz.neighborhood} · ${biz.typeLabel}`,
        kind: 'business',
        queryValue: biz.name,
        profilePath: `/me/book/${biz.slug}`,
      });
    }
  });

  services.forEach((s) => {
    if (s.isActive === false || !readyBizIds.has(s.businessId)) return;
    if (
      (s.title || '').toLowerCase().includes(normalizedQ) ||
      (s.category || '').toLowerCase().includes(normalizedQ)
    ) {
      pushUnique({
        id: `srv-${s.id}`,
        label: s.title,
        sublabel: `خدمت · ${s.category}`,
        kind: 'service',
        queryValue: s.title,
      });
    }
  });

  specialists.forEach((sp) => {
    if (sp.isActive === false || !readyBizIds.has(sp.businessId)) return;
    if (
      (sp.fullName || '').toLowerCase().includes(normalizedQ) ||
      (sp.roleTitle || '').toLowerCase().includes(normalizedQ)
    ) {
      pushUnique({
        id: `sp-${sp.id}`,
        label: sp.fullName,
        sublabel: sp.roleTitle,
        kind: 'specialist',
        queryValue: sp.fullName,
      });
    }
  });

  neighborhoods.forEach((n) => {
    if (n.name.toLowerCase().includes(normalizedQ)) {
      pushUnique({
        id: `nb-${n.name}`,
        label: n.name,
        sublabel: `محله · ${n.count} مرکز`,
        kind: 'neighborhood',
        queryValue: '',
        neighborhoodValue: n.name,
      });
    }
  });

  return suggestions.slice(0, 6);
}
