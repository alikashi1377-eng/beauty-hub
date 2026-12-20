export type CustomerGenderChoice = 'FEMALE' | 'MALE';

export type CustomerBookingsTab = 'active' | 'completed' | 'cancelled';

export type CustomerDashboardCategoryId =
  | 'hair-beauty'
  | 'laser-skin'
  | 'nails'
  | 'barber'
  | 'brows-lashes'
  | 'makeup'
  | 'massage-spa'
  | 'bridal'
  | 'injectables'
  | 'packages'
  | 'workshops'
  | 'all';

export interface CustomerDashboardCategoryMeta {
  id: CustomerDashboardCategoryId;
  title: string;
  subtitle: string;
  iconKey:
    | 'hairBeauty'
    | 'laserSkincare'
    | 'nailsGlam'
    | 'barberGrooming'
    | 'browsLashes'
    | 'makeupBeauty'
    | 'massageSpa'
    | 'bridalVip'
    | 'aestheticClinic'
    | 'walletPayment'
    | 'workshopsAcademy';
  matchSlugs: string[];
  matchKeywords: string[];
}

export const CUSTOMER_DASHBOARD_CATEGORIES: CustomerDashboardCategoryMeta[] = [
  {
    id: 'hair-beauty',
    title: 'زیبایی و مو',
    subtitle: 'سالن‌های زیبایی، رنگ، بالیاژ، کراتین و کوتاهی',
    iconKey: 'hairBeauty',
    matchSlugs: [
      'hair-color',
      'haircut-blowdry',
      'hair-keratin',
      'makeup-beauty',
    ],
    matchKeywords: ['مو', 'رنگ', 'بالیاژ', 'کراتین', 'پروتئین', 'کوتاهی', 'شینیون'],
  },
  {
    id: 'laser-skin',
    title: 'لیزر و پوست',
    subtitle: 'لیزر موهای زائد، فیشیال، کلینیک پوست و پاکسازی',
    iconKey: 'laserSkincare',
    matchSlugs: [
      'laser-hair-removal',
      'skin-facial',
      'skincare-facial',
      'aesthetic-clinic',
    ],
    matchKeywords: ['لیزر', 'پوست', 'فیشیال', 'پاکسازی', 'آبرسانی', 'هیدرافیشیال'],
  },
  {
    id: 'nails',
    title: 'ناخن و مانیکور',
    subtitle: 'کاشت ناخن، لمینت، ژلیش و پدیکور تخصصی',
    iconKey: 'nailsGlam',
    matchSlugs: ['nails', 'nail-services', 'nail-design', 'nail-art', 'nail-care'],
    matchKeywords: ['ناخن', 'مانیکور', 'پدیکور', 'ژلیش', 'لمینت'],
  },
  {
    id: 'barber',
    title: 'آرایشگاه مردانه',
    subtitle: 'پیرایش تخصصی، فید، اصلاح ریش و استایل آقایان',
    iconKey: 'barberGrooming',
    matchSlugs: ['men-barbershop', 'men-barber', 'men-grooming', 'grooming'],
    matchKeywords: ['مردانه', 'پیرایش', 'آرایشگاه', 'باربر', 'ریش', 'فید', 'داماد'],
  },
  {
    id: 'brows-lashes',
    title: 'ابرو و مژه',
    subtitle: 'لیفت و لمینت، اکستنشن مژه، فیبروز و طراحی ابرو',
    iconKey: 'browsLashes',
    matchSlugs: [
      'brows-lashes',
      'lash-brow',
      'eyelash-brow',
      'eyelash-eyebrow',
      'eyebrow-lash',
    ],
    matchKeywords: ['ابرو', 'مژه', 'لیفت', 'لمینت مژه', 'اکستنشن', 'فیبروز'],
  },
  {
    id: 'makeup',
    title: 'آرایش و میکاپ',
    subtitle: 'میکاپ تخصصی، گریم محفلی، شینیون و استایل صورت',
    iconKey: 'makeupBeauty',
    matchSlugs: [
      'makeup',
      'makeup-beauty',
      'makeup-bridal',
      'bridal-makeup',
      'makeup-chignon',
    ],
    matchKeywords: ['میکاپ', 'آرایش', 'گریم', 'شینیون', 'محفلی'],
  },
  {
    id: 'massage-spa',
    title: 'ماساژ و اسپا',
    subtitle: 'ماساژ ریلکسیشن، اسپا، بادی‌اسکراب و مراقبت بدن',
    iconKey: 'massageSpa',
    matchSlugs: ['massage-spa', 'body-care', 'spa'],
    matchKeywords: ['ماساژ', 'اسپا', 'ریلکسیشن', 'مراقبت بدن', 'لاغری'],
  },
  {
    id: 'bridal',
    title: 'عروس و داماد',
    subtitle: 'پکیج VIP عروس، گریم داماد و تشریفات روز مراسم',
    iconKey: 'bridalVip',
    matchSlugs: [
      'bridal',
      'bridal-vip',
      'bridal-makeup',
      'makeup-bridal',
      'groom',
      'groom-services',
    ],
    matchKeywords: ['عروس', 'داماد', 'VIP', 'تشریفات'],
  },
  {
    id: 'injectables',
    title: 'تزریقات و جوانسازی',
    subtitle: 'ژل و فیلر، بوتاکس، مزوتراپی، هایفو و کاشت مو',
    iconKey: 'aestheticClinic',
    matchSlugs: [
      'injectables-filler',
      'rejuvenation-hifu',
      'hair-transplant',
      'aesthetic-clinic',
    ],
    matchKeywords: ['تزریق', 'ژل', 'فیلر', 'بوتاکس', 'هایفو', 'مزوتراپی', 'جوانسازی', 'کاشت'],
  },
  {
    id: 'packages',
    title: 'پکیج‌ها و تخفیف',
    subtitle: 'پکیج‌های اقتصادی، خدمات VIP و پیشنهادهای ویژه',
    iconKey: 'walletPayment',
    matchSlugs: ['massage-spa', 'bridal', 'laser-hair-removal'],
    matchKeywords: ['پکیج', 'تخفیف', 'اسپا', 'ماساژ', 'VIP', 'فول‌بادی'],
  },
  {
    id: 'workshops',
    title: 'دوره و ورکشاپ',
    subtitle: 'ورکشاپ‌های حضوری، مسترکلاس‌های آنلاین و دوره‌های آموزشی با مدرک',
    iconKey: 'workshopsAcademy',
    matchSlugs: ['workshops', 'academy', 'courses', 'training', 'masterclass'],
    matchKeywords: [
      'دوره',
      'ورکشاپ',
      'آموزش',
      'آموزشی',
      'آکادمی',
      'مسترکلاس',
      'مدرس',
    ],
  },
];

export const CUSTOMER_ALL_BUSINESSES_CATEGORY_META: CustomerDashboardCategoryMeta = {
  id: 'all',
  title: 'همه سالن‌ها و متخصصان',
  subtitle: 'مشاهده و جستجو در میان تمامی سالن‌ها، کلینیک‌ها و متخصصان فعال',
  iconKey: 'hairBeauty',
  matchSlugs: [],
  matchKeywords: [],
};

const LEGACY_CATEGORY_ALIASES: Record<string, CustomerDashboardCategoryId> = {
  all: 'all',
  hair: 'hair-beauty',
  'hair-beauty': 'hair-beauty',
  'hair-color': 'hair-beauty',
  'haircut-blowdry': 'hair-beauty',
  'hair-keratin': 'hair-beauty',
  skin: 'laser-skin',
  'laser-skin': 'laser-skin',
  'laser-hair-removal': 'laser-skin',
  'skin-facial': 'laser-skin',
  'skincare-facial': 'laser-skin',
  'aesthetic-clinic': 'laser-skin',
  nail: 'nails',
  nails: 'nails',
  'nail-services': 'nails',
  'nail-design': 'nails',
  'nail-art': 'nails',
  'nail-care': 'nails',
  barber: 'barber',
  'men-barbershop': 'barber',
  'men-barber': 'barber',
  'men-grooming': 'barber',
  grooming: 'barber',
  'brows-lashes': 'brows-lashes',
  'lash-brow': 'brows-lashes',
  'eyelash-brow': 'brows-lashes',
  'eyelash-eyebrow': 'brows-lashes',
  'eyebrow-lash': 'brows-lashes',
  makeup: 'makeup',
  'makeup-beauty': 'makeup',
  'makeup-chignon': 'makeup',
  'massage-spa': 'massage-spa',
  'body-care': 'massage-spa',
  spa: 'massage-spa',
  bridal: 'bridal',
  'bridal-vip': 'bridal',
  'bridal-makeup': 'bridal',
  'makeup-bridal': 'bridal',
  groom: 'bridal',
  'groom-services': 'bridal',
  injectables: 'injectables',
  'injectables-filler': 'injectables',
  'rejuvenation-hifu': 'injectables',
  'hair-transplant': 'injectables',
  packages: 'packages',
  workshops: 'workshops',
  academy: 'workshops',
  courses: 'workshops',
  training: 'workshops',
  masterclass: 'workshops',
};

export function mapLegacyCategorySlugToMinimalCat(
  raw?: string | null
): CustomerDashboardCategoryId | null {
  const clean = String(raw || '')
    .trim()
    .toLowerCase();
  if (!clean) return null;
  if (LEGACY_CATEGORY_ALIASES[clean]) {
    return LEGACY_CATEGORY_ALIASES[clean];
  }
  const matched = CUSTOMER_DASHBOARD_CATEGORIES.find(
    (c) =>
      c.id === clean ||
      c.matchSlugs.some((slug) => slug.toLowerCase() === clean)
  );
  return matched ? matched.id : null;
}

export function buildMinimalDiscoveryUrl(params?: {
  category?: string | null;
  query?: string | null;
}): string {
  const mappedCat = mapLegacyCategorySlugToMinimalCat(params?.category);
  const cleanQuery = String(params?.query || '').trim();
  const query = new URLSearchParams();
  if (mappedCat) {
    query.set('cat', mappedCat);
  } else if (cleanQuery) {
    query.set('cat', 'all');
  }
  if (cleanQuery) {
    query.set('q', cleanQuery);
  }
  const qs = query.toString();
  return qs ? `/me?${qs}` : '/me';
}

export function buildMinimalBusinessUrl(
  businessSlug: string,
  params?: {
    tab?: 'booking' | 'workshops';
    workshopId?: string | null;
    serviceId?: string | null;
    specialistId?: string | null;
    step?: string | null;
  }
): string {
  const cleanSlug = String(businessSlug || '').trim();
  const base = `/me/book/${encodeURIComponent(cleanSlug)}`;
  const query = new URLSearchParams();
  if (params?.tab === 'workshops' || params?.workshopId) {
    query.set('tab', 'workshops');
  }
  if (params?.workshopId) {
    query.set('workshop', params.workshopId);
  }
  if (params?.serviceId) {
    query.set('service', params.serviceId);
  }
  if (params?.specialistId) {
    query.set('specialist', params.specialistId);
  }
  if (params?.step) {
    query.set('step', params.step);
  }
  const qs = query.toString();
  return qs ? `${base}?${qs}` : base;
}

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export function toLatinDigitsSafe(raw: string): string {
  return String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function normalizeIranianCustomerPhone(raw: string): string {
  const digits = toLatinDigitsSafe(raw).replace(/\D/g, '');
  if (digits.startsWith('98') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith('9') && digits.length === 10) {
    return `0${digits}`;
  }
  return digits.slice(0, 11);
}

export function validateIranianCustomerPhone(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeIranianCustomerPhone(raw);
  if (!/^09\d{9}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'لطفاً شماره موبایل معتبر ۱۱ رقمی (شروع با ۰۹) وارد کنید.',
    };
  }
  return { valid: true, normalized };
}

export function validateCustomerProfileStep(input: {
  firstName: string;
  lastName: string;
  gender: CustomerGenderChoice;
  birthDay?: string;
  birthMonth?: string;
  birthYear?: string;
}): { valid: boolean; fullName: string; error?: string } {
  const first = input.firstName.trim();
  const last = input.lastName.trim();
  if (first.length < 2) {
    return { valid: false, fullName: '', error: 'لطفاً نام خود را وارد کنید.' };
  }
  if (last.length < 2) {
    return {
      valid: false,
      fullName: '',
      error: 'لطفاً نام خانوادگی خود را وارد کنید.',
    };
  }
  return {
    valid: true,
    fullName: `${first} ${last}`.trim(),
  };
}

export function normalizeOtpCodeDigits(raw: string, length = 6): string {
  return toLatinDigitsSafe(raw).replace(/\D/g, '').slice(0, length);
}

export function countBusinessActiveServices(
  businessId: string,
  businessSlug: string | undefined,
  services: ReadonlyArray<FilterableServiceLike>
): number {
  return services.filter(
    (s) =>
      s.isActive !== false &&
      (s.businessId === businessId ||
        (Boolean(businessSlug) && s.businessId === businessSlug))
  ).length;
}

export function generateCustomerReferralCode(phone?: string): string {
  const cleanDigits = normalizeIranianCustomerPhone(phone || '').replace(
    /\D/g,
    ''
  );
  if (cleanDigits.length < 6) {
    return '874830';
  }
  let hash = 2166136261;
  for (let i = 0; i < cleanDigits.length; i += 1) {
    hash ^= cleanDigits.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const sixDigits = String(Math.abs(hash) % 900000 + 100000);
  return sixDigits;
}

export interface FilterableBusinessLike {
  id: string;
  name: string;
  slug: string;
  city?: string;
  neighborhood?: string;
  tagline?: string;
  categorySlug?: string;
  categorySlugs?: string[];
  targetGender?: string;
  status?: string;
  workshopsAddonUnlocked?: boolean;
  workshopsAddonExpiresAtMs?: number;
  subscriptionPlan?: string;
  subscriptionStatus?: string;
  planExpiresAtMs?: number;
}

export interface FilterableServiceLike {
  businessId: string;
  title: string;
  categorySlug?: string;
  priceToman?: number;
  discountPercent?: number;
  isActive?: boolean;
}

export interface FilterableWorkshopLike {
  id?: string;
  businessId: string;
  title: string;
  categoryLabel?: string;
  instructorName?: string;
  mode?: 'IN_PERSON' | 'ONLINE' | 'HYBRID' | string;
  deliveryMode?: 'IN_PERSON' | 'ONLINE' | 'HYBRID' | string;
  isPublished?: boolean;
}

const PERSIAN_WORD_BOUNDARY_CHAR_RE = /[\u0600-\u06FFa-zA-Z0-9]/;

export function normalizePersianSearchText(raw: string): string {
  return String(raw || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}

export function containsPersianKeywordToken(
  text: string,
  keyword: string
): boolean {
  const hay = normalizePersianSearchText(text);
  const needle = normalizePersianSearchText(keyword);
  if (!hay || !needle) return false;
  let idx = hay.indexOf(needle);
  while (idx !== -1) {
    const beforeChar = idx > 0 ? hay[idx - 1] : '';
    const afterIdx = idx + needle.length;
    const afterChar = afterIdx < hay.length ? hay[afterIdx] : '';
    const beforeOk = !beforeChar || !PERSIAN_WORD_BOUNDARY_CHAR_RE.test(beforeChar);
    const afterOk = !afterChar || !PERSIAN_WORD_BOUNDARY_CHAR_RE.test(afterChar);
    if (beforeOk && afterOk) {
      return true;
    }
    idx = hay.indexOf(needle, idx + 1);
  }
  return false;
}

const MASSAGE_SPA_SLUGS = new Set(['massage-spa', 'body-care', 'spa']);

export interface BusinessRatingDisplayInfo {
  hasReviews: boolean;
  reviewCount: number;
  rating: number;
  formattedRating: string;
}

export function resolveBusinessRatingDisplay(params: {
  rating?: number | null;
  reviewCount?: number | null;
  actualReviewsCount?: number | null;
}): BusinessRatingDisplayInfo {
  const countFromBiz = Math.max(0, Math.round(Number(params.reviewCount) || 0));
  const countFromList = Math.max(
    0,
    Math.round(Number(params.actualReviewsCount) || 0)
  );
  const reviewCount = Math.max(countFromBiz, countFromList);
  const hasReviews = reviewCount > 0;
  const rawRating = Number(params.rating) || 0;
  const rating =
    hasReviews && rawRating > 0
      ? Math.min(5, Math.max(1, Math.round(rawRating * 10) / 10))
      : 0;
  return {
    hasReviews,
    reviewCount,
    rating,
    formattedRating: hasReviews && rating > 0 ? rating.toFixed(1) : '0.0',
  };
}

export function filterBusinessesByCustomerCategory<
  T extends FilterableBusinessLike,
>(
  businesses: ReadonlyArray<T>,
  services: ReadonlyArray<FilterableServiceLike>,
  categoryId: CustomerDashboardCategoryId,
  searchQuery = '',
  workshops: ReadonlyArray<FilterableWorkshopLike> = [],
  options?: {
    selectedCity?: string;
    neighborhood?: string;
    workshopDeliveryFilter?: 'ALL' | 'ONLINE' | 'IN_PERSON' | 'HYBRID';
  }
): T[] {
  const rawQuery = String(searchQuery || '').trim();
  const selectedCity = options?.selectedCity || 'ALL';
  const normalizedSelectedCity = normalizePersianSearchText(selectedCity);
  const filterByCity =
    Boolean(normalizedSelectedCity) &&
    normalizedSelectedCity !== 'all' &&
    normalizedSelectedCity !== 'همه';
  const neighborhoodFilter = normalizePersianSearchText(
    options?.neighborhood && options.neighborhood !== 'ALL'
      ? options.neighborhood
      : ''
  );
  const deliveryFilter = options?.workshopDeliveryFilter || 'ALL';

  const categoryMeta = CUSTOMER_DASHBOARD_CATEGORIES.find(
    (c) => c.id === categoryId
  );

  const visibleBusinesses = businesses.filter((b) => {
    const statusUpper = String(b.status || 'PUBLISHED').toUpperCase();
    if (statusUpper === 'SUSPENDED' || statusUpper === 'REJECTED') return false;
    // در بخش دوره‌ها و ورکشاپ‌ها جداسازی شهر روی نوع برگزاری (حضوری/آنلاین/ترکیبی) انجام می‌شود
    if (categoryId !== 'workshops' && filterByCity) {
      const bizCity = normalizePersianSearchText(b.city || 'اصفهان');
      if (bizCity !== normalizedSelectedCity) return false;
    }
    if (categoryId !== 'workshops' && neighborhoodFilter) {
      const bizHood = normalizePersianSearchText(b.neighborhood || '');
      if (!bizHood.includes(neighborhoodFilter)) return false;
    }
    return true;
  });

  const nowMs = Date.now();
  const byCategory = visibleBusinesses.filter((biz) => {
    if (!categoryMeta || categoryId === 'all') {
      return true;
    }

    const bizServices = services.filter(
      (s) => s.businessId === biz.id && s.isActive !== false
    );
    const bizPublishedWorkshops = workshops.filter(
      (w) => w.businessId === biz.id && w.isPublished !== false
    );

    if (categoryId === 'workshops') {
      const paidAddonUnlocked =
        biz.workshopsAddonUnlocked === true &&
        (!biz.workshopsAddonExpiresAtMs ||
          biz.workshopsAddonExpiresAtMs > nowMs);
      const rawPlan = String(biz.subscriptionPlan || '').trim();
      const normPlan = rawPlan.toLowerCase();
      const isVipPlan =
        (normPlan.includes('plan-vip-brand') ||
          normPlan.includes('vip') ||
          rawPlan.includes('کلینیک') ||
          rawPlan.includes('پیشرفته') ||
          rawPlan.includes('سفیر')) &&
        String(biz.subscriptionStatus || '').toUpperCase() !== 'EXPIRED' &&
        (!biz.planExpiresAtMs || biz.planExpiresAtMs > nowMs);
      if (!paidAddonUnlocked && !isVipPlan) return false;

      const eligibleWorkshops = bizPublishedWorkshops.filter((w) => {
        const mode = String(w.mode || w.deliveryMode || 'IN_PERSON').toUpperCase();
        if (deliveryFilter !== 'ALL' && mode !== deliveryFilter) return false;
        if (mode === 'ONLINE' || mode === 'HYBRID') return true;
        if (!filterByCity) return true;
        const hostCity = normalizePersianSearchText(biz.city || 'اصفهان');
        return hostCity === normalizedSelectedCity;
      });
      return eligibleWorkshops.length > 0;
    }

    if (categoryId === 'packages') {
      const hasPackageOrDiscount = bizServices.some(
        (s) =>
          (s.discountPercent ?? 0) > 0 ||
          s.title.includes('پکیج') ||
          s.title.includes('فول') ||
          s.title.includes('VIP')
      );
      if (hasPackageOrDiscount) return true;
    }

    if (categoryId === 'barber') {
      const genderUpper = String(biz.targetGender || '').toUpperCase();
      if (genderUpper === 'MEN' || genderUpper === 'MALE') return true;
    }

    const allSlugs = new Set<string>(
      [
        biz.categorySlug || '',
        ...(Array.isArray(biz.categorySlugs) ? biz.categorySlugs : []),
        ...bizServices.map((s) => s.categorySlug || ''),
      ]
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );

    const slugMatched = categoryMeta.matchSlugs.some((slug) =>
      allSlugs.has(slug.toLowerCase())
    );
    if (slugMatched) return true;

    if (categoryId === 'massage-spa') {
      const bizIdentityText = `${biz.name} ${biz.tagline || ''}`;
      if (
        categoryMeta.matchKeywords.some((kw) =>
          containsPersianKeywordToken(bizIdentityText, kw)
        )
      ) {
        return true;
      }
      const hasMassageServiceMatch = bizServices.some((s) => {
        const sSlug = String(s.categorySlug || '').trim().toLowerCase();
        if (sSlug && !MASSAGE_SPA_SLUGS.has(sSlug)) {
          return false;
        }
        return categoryMeta.matchKeywords.some((kw) =>
          containsPersianKeywordToken(s.title, kw)
        );
      });
      if (hasMassageServiceMatch) return true;
      return bizPublishedWorkshops.some((w) =>
        categoryMeta.matchKeywords.some((kw) =>
          containsPersianKeywordToken(`${w.title} ${w.categoryLabel || ''}`, kw)
        )
      );
    }

    const searchableText = [
      biz.name,
      biz.tagline || '',
      ...bizServices.map((s) => s.title),
      ...bizPublishedWorkshops.map((w) => `${w.title} ${w.categoryLabel || ''}`),
    ].join(' ');

    return categoryMeta.matchKeywords.some((kw) =>
      containsPersianKeywordToken(searchableText, kw)
    );
  });

  const query = normalizePersianSearchText(rawQuery);
  if (!query) {
    return byCategory;
  }

  return byCategory.filter((biz) => {
    const bizServices = services.filter((s) => s.businessId === biz.id);
    const bizWorkshops = workshops.filter(
      (w) => w.businessId === biz.id && w.isPublished !== false
    );
    const haystack = normalizePersianSearchText(
      [
        biz.name,
        biz.city || '',
        biz.neighborhood || '',
        biz.tagline || '',
        ...bizServices.map((s) => s.title),
        ...bizWorkshops.map(
          (w) => `${w.title} ${w.categoryLabel || ''} ${w.instructorName || ''}`
        ),
      ].join(' ')
    );
    if (haystack.includes(query)) return true;
    const tokens = query.split(' ').filter((t) => t.length >= 2);
    return tokens.length > 1 && tokens.every((t) => haystack.includes(t));
  });
}

export interface CustomerAppointmentTabOptions {
  inPersonSettled?: boolean;
  dateJalali?: string;
  timeSlot?: string;
  durationMinutes?: number;
  nowMs?: number;
}

function toAsciiDigitsLocal(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function parseJalaliDateKeyInt(raw?: string | null): number | null {
  const clean = toAsciiDigitsLocal(String(raw || '')).trim();
  const match = clean.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1390 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return y * 10000 + m * 100 + d;
}

function getTehranNowJalaliParts(nowMs: number): {
  dateKey: number;
  minutes: number;
} | null {
  try {
    const dt = new Date(nowMs);
    const jalaliParts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dt);
    const y = Number(
      toAsciiDigitsLocal(jalaliParts.find((p) => p.type === 'year')?.value || '')
    );
    const m = Number(
      toAsciiDigitsLocal(
        jalaliParts.find((p) => p.type === 'month')?.value || ''
      )
    );
    const d = Number(
      toAsciiDigitsLocal(jalaliParts.find((p) => p.type === 'day')?.value || '')
    );
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
      return null;
    }
    const timeParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(dt);
    const rawHour = Number(
      toAsciiDigitsLocal(timeParts.find((p) => p.type === 'hour')?.value || '0')
    );
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = Number(
      toAsciiDigitsLocal(
        timeParts.find((p) => p.type === 'minute')?.value || '0'
      )
    );
    return {
      dateKey: y * 10000 + m * 100 + d,
      minutes: (Number.isFinite(hour) ? hour : 0) * 60 + (Number.isFinite(minute) ? minute : 0),
    };
  } catch {
    return null;
  }
}

function hasConfirmedAppointmentTimePassed(
  opts?: CustomerAppointmentTabOptions
): boolean {
  if (!opts?.dateJalali) return false;
  const rawDate = toAsciiDigitsLocal(opts.dateJalali).trim();
  if (rawDate.includes('دیروز') || rawDate.includes('گذشته')) return true;
  if (rawDate.includes('فردا')) return false;

  const aptDateKey = parseJalaliDateKeyInt(rawDate);
  const nowParts = getTehranNowJalaliParts(opts.nowMs ?? Date.now());
  if (!aptDateKey || !nowParts) return false;
  if (aptDateKey < nowParts.dateKey) return true;
  if (aptDateKey > nowParts.dateKey) return false;

  const timeRaw = toAsciiDigitsLocal(String(opts.timeSlot || '')).trim();
  const timeMatch = timeRaw.match(/(\d{1,2}):(\d{2})/);
  if (!timeMatch) return false;
  const startMinutes = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  const durationMinutes =
    typeof opts.durationMinutes === 'number' && opts.durationMinutes > 0
      ? opts.durationMinutes
      : 60;
  return nowParts.minutes >= startMinutes + durationMinutes;
}

export function classifyCustomerAppointmentTab(
  status: string,
  opts?: CustomerAppointmentTabOptions
): CustomerBookingsTab {
  const normalized = String(status || '').trim();
  const upper = normalized.toUpperCase();
  if (
    normalized === 'لغو شده' ||
    normalized === 'عدم حضور' ||
    upper === 'CANCELLED' ||
    upper === 'NO_SHOW'
  ) {
    return 'cancelled';
  }
  if (
    normalized === 'انجام شده' ||
    upper === 'COMPLETED' ||
    opts?.inPersonSettled === true
  ) {
    return 'completed';
  }
  const isConfirmed =
    upper === 'CONFIRMED' ||
    normalized === 'تایید شده' ||
    normalized === 'تایید نهایی' ||
    normalized === 'تایید نهایی سالن';
  if (isConfirmed && hasConfirmedAppointmentTimePassed(opts)) {
    return 'completed';
  }
  return 'active';
}

export type CustomerAuthProgressStep = 'PHONE' | 'PROFILE' | 'OTP' | 'AVATAR';

export interface CustomerAuthProgressDraft {
  step: CustomerAuthProgressStep;
  phoneInput: string;
  normalizedPhone: string;
  firstName: string;
  lastName: string;
  gender: CustomerGenderChoice;
  birthDay: string;
  birthMonth: string;
  birthYear: string;
  selectedAvatarId?: string;
  updatedAtMs: number;
}

export const CUSTOMER_AUTH_DRAFT_STORAGE_KEY = 'timeto_customer_auth_draft_v1';

const VALID_CUSTOMER_AUTH_STEPS = new Set<CustomerAuthProgressStep>([
  'PHONE',
  'PROFILE',
  'OTP',
  'AVATAR',
]);

export function readCustomerAuthDraftFromStorage(
  storage?: Pick<Storage, 'getItem'> | null
): CustomerAuthProgressDraft | null {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return null;
    const raw = store.getItem(CUSTOMER_AUTH_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomerAuthProgressDraft>;
    if (!parsed || typeof parsed !== 'object') return null;

    const step: CustomerAuthProgressStep =
      parsed.step && VALID_CUSTOMER_AUTH_STEPS.has(parsed.step)
        ? parsed.step
        : 'PHONE';

    const gender: CustomerGenderChoice =
      parsed.gender === 'MALE' ? 'MALE' : 'FEMALE';

    return {
      step,
      phoneInput: typeof parsed.phoneInput === 'string' ? parsed.phoneInput : '',
      normalizedPhone:
        typeof parsed.normalizedPhone === 'string'
          ? normalizeIranianCustomerPhone(parsed.normalizedPhone)
          : '',
      firstName: typeof parsed.firstName === 'string' ? parsed.firstName : '',
      lastName: typeof parsed.lastName === 'string' ? parsed.lastName : '',
      gender,
      birthDay: typeof parsed.birthDay === 'string' ? parsed.birthDay : '',
      birthMonth: typeof parsed.birthMonth === 'string' ? parsed.birthMonth : '',
      birthYear: typeof parsed.birthYear === 'string' ? parsed.birthYear : '',
      selectedAvatarId:
        typeof parsed.selectedAvatarId === 'string'
          ? parsed.selectedAvatarId
          : undefined,
      updatedAtMs:
        typeof parsed.updatedAtMs === 'number'
          ? parsed.updatedAtMs
          : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveCustomerAuthDraftToStorage(
  patch: Partial<CustomerAuthProgressDraft>,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null
): CustomerAuthProgressDraft {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  const existing = readCustomerAuthDraftFromStorage(store);
  const next: CustomerAuthProgressDraft = {
    step: existing?.step ?? 'PHONE',
    phoneInput: existing?.phoneInput ?? '',
    normalizedPhone: existing?.normalizedPhone ?? '',
    firstName: existing?.firstName ?? '',
    lastName: existing?.lastName ?? '',
    gender: existing?.gender ?? 'FEMALE',
    birthDay: existing?.birthDay ?? '',
    birthMonth: existing?.birthMonth ?? '',
    birthYear: existing?.birthYear ?? '',
    selectedAvatarId: existing?.selectedAvatarId,
    ...patch,
    updatedAtMs: Date.now(),
  };
  try {
    store?.setItem(CUSTOMER_AUTH_DRAFT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function clearCustomerAuthDraftStorage(
  storage?: Pick<Storage, 'removeItem'> | null
): void {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.removeItem(CUSTOMER_AUTH_DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function hasResumableCustomerAuthDraft(
  draft: Partial<CustomerAuthProgressDraft> | null | undefined
): boolean {
  if (!draft || typeof draft !== 'object') {
    return false;
  }
  if (
    draft.step !== 'PROFILE' &&
    draft.step !== 'OTP' &&
    draft.step !== 'AVATAR'
  ) {
    return false;
  }
  const phone = normalizeIranianCustomerPhone(
    draft.normalizedPhone || draft.phoneInput || ''
  );
  return /^09\d{9}$/.test(phone);
}

export type CustomerBookingsSectionMode = 'appointments' | 'workshops';
export type CustomerWorkshopsFilterTab = 'all' | 'upcoming' | 'completed';

export interface FilterableWorkshopRegistrationLike {
  id: string;
  workshopId: string;
  businessId: string;
  attendeeName: string;
  attendeePhone: string;
  paymentStatus: 'FREE' | 'PAID' | 'DEPOSIT_PAID';
  amountPaidToman: number;
  trackingCode?: string;
  attended: boolean;
  registeredAtJalali: string;
  registeredAtMs: number;
  certificateIssued?: boolean;
  certificateCode?: string;
}

export function filterCustomerWorkshopRegistrations<
  T extends FilterableWorkshopRegistrationLike,
>(
  registrations: ReadonlyArray<T>,
  customerPhone?: string | null,
  isDemoPreview = false
): T[] {
  const normalizedUserPhone = normalizeIranianCustomerPhone(customerPhone || '');
  const filtered = registrations.filter((reg) => {
    if (isDemoPreview || !normalizedUserPhone) {
      return isDemoPreview;
    }
    return (
      normalizeIranianCustomerPhone(reg.attendeePhone || '') ===
      normalizedUserPhone
    );
  });
  return [...filtered].sort((a, b) => b.registeredAtMs - a.registeredAtMs);
}

export function classifyWorkshopRegistrationStatus(params: {
  registration: Pick<
    FilterableWorkshopRegistrationLike,
    'attended' | 'certificateIssued'
  >;
  workshop?: { isCompleted?: boolean } | null;
}): 'upcoming' | 'completed' {
  if (
    params.workshop?.isCompleted ||
    params.registration.certificateIssued ||
    params.registration.attended
  ) {
    return 'completed';
  }
  return 'upcoming';
}

export function getWorkshopPaymentStatusLabel(
  status: FilterableWorkshopRegistrationLike['paymentStatus']
): string {
  switch (status) {
    case 'FREE':
      return 'ثبت‌نام رایگان';
    case 'DEPOSIT_PAID':
      return 'بیعانه پرداخت‌شده';
    case 'PAID':
    default:
      return 'پرداخت کامل';
  }
}

export interface StoryGroupBusinessLike {
  id: string;
  slug: string;
  name: string;
  avatarUrl?: string;
  coverUrl?: string;
  status?: string;
  approvalStatus?: string;
}

export interface StoryItemLike {
  id: string;
  businessId: string;
  title: string;
  badgeLabel: string;
  caption: string;
  imageUrl?: string;
  ctaLabel?: string;
  linkedServiceId?: string;
  createdAtJalali: string;
  createdAtMs?: number;
}

export interface GroupedBusinessStories<
  TBiz extends StoryGroupBusinessLike,
  TStory extends StoryItemLike,
> {
  business: TBiz;
  stories: TStory[];
  latestStory: TStory;
}

export function groupActiveBusinessStories<
  TBiz extends StoryGroupBusinessLike,
  TStory extends StoryItemLike,
>(params: {
  stories: ReadonlyArray<TStory>;
  businesses: ReadonlyArray<TBiz>;
}): Array<GroupedBusinessStories<TBiz, TStory>> {
  const { stories, businesses } = params;
  if (!stories.length || !businesses.length) return [];

  const visibleBizByKey = new Map<string, TBiz>();
  for (const biz of businesses) {
    if (!biz || !biz.id) continue;
    const statusUpper = String(biz.status || 'PUBLISHED').toUpperCase();
    const approvalUpper = String(biz.approvalStatus || 'APPROVED').toUpperCase();
    if (
      statusUpper === 'SUSPENDED' ||
      statusUpper === 'REJECTED' ||
      approvalUpper === 'REJECTED'
    ) {
      continue;
    }
    visibleBizByKey.set(biz.id, biz);
    if (biz.slug) {
      visibleBizByKey.set(biz.slug, biz);
    }
  }

  const sortedStories = [...stories]
    .filter((st) => Boolean(st && st.id && st.businessId && st.title?.trim()))
    .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));

  const groupedByBizId = new Map<string, GroupedBusinessStories<TBiz, TStory>>();
  for (const story of sortedStories) {
    const matchedBiz = visibleBizByKey.get(story.businessId);
    if (!matchedBiz) continue;
    const existing = groupedByBizId.get(matchedBiz.id);
    if (existing) {
      existing.stories.push(story);
    } else {
      groupedByBizId.set(matchedBiz.id, {
        business: matchedBiz,
        stories: [story],
        latestStory: story,
      });
    }
  }

  return Array.from(groupedByBizId.values());
}

export function buildMinimalStoryBookingUrl(params: {
  businessSlug: string;
  linkedServiceId?: string;
}): string {
  const cleanSlug = encodeURIComponent(String(params.businessSlug || '').trim());
  const cleanService = String(params.linkedServiceId || '').trim();
  if (!cleanService) {
    return `/me/book/${cleanSlug}`;
  }
  return `/me/book/${cleanSlug}?service=${encodeURIComponent(cleanService)}`;
}

export interface GalleryItemLike {
  id: string;
  businessId: string;
  title: string;
  categoryLabel: string;
  imageUrl?: string;
}

export function filterBusinessGalleryItems<TGallery extends GalleryItemLike>(params: {
  gallery: ReadonlyArray<TGallery>;
  business: { id: string; slug?: string } | null | undefined;
}): TGallery[] {
  const { gallery, business } = params;
  if (!business || !gallery.length) return [];
  return gallery.filter(
    (item) =>
      Boolean(item && item.id && item.imageUrl && item.imageUrl.trim()) &&
      (item.businessId === business.id ||
        (Boolean(business.slug) && item.businessId === business.slug))
  );
}

export interface RewardBusinessLike {
  id: string;
  slug: string;
  name: string;
  status?: string;
  approvalStatus?: string;
}

export interface RewardAppointmentLike {
  businessId?: string;
  businessSlug?: string;
  hostBusinessId?: string;
  status: string;
}

export interface RewardDiscountCodeLike {
  id: string;
  businessId: string;
  code: string;
  title: string;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  maxDiscountToman?: number;
  minOrderToman?: number;
  isTimeLimited?: boolean;
  startsAtMs?: number;
  expiresAtMs?: number;
  maxTotalUses?: number;
  usedCount: number;
  firstVisitOnly?: boolean;
  isActive: boolean;
  createdAtMs?: number;
}

export interface CustomerRewardDiscountItem<
  TCoupon extends RewardDiscountCodeLike,
  TBiz extends RewardBusinessLike,
> {
  coupon: TCoupon;
  business: TBiz;
  isFavorite: boolean;
  isVisited: boolean;
}

export function filterCustomerRewardsDiscountCodes<
  TCoupon extends RewardDiscountCodeLike,
  TBiz extends RewardBusinessLike,
>(params: {
  discountCodes: ReadonlyArray<TCoupon>;
  businesses: ReadonlyArray<TBiz>;
  favoriteBusinessIds: ReadonlyArray<string>;
  customerAppointments: ReadonlyArray<RewardAppointmentLike>;
  nowMs?: number;
}): Array<CustomerRewardDiscountItem<TCoupon, TBiz>> {
  const {
    discountCodes,
    businesses,
    favoriteBusinessIds,
    customerAppointments,
    nowMs = Date.now(),
  } = params;

  if (!discountCodes.length || !businesses.length) {
    return [];
  }

  const visibleBizByKey = new Map<string, TBiz>();
  for (const biz of businesses) {
    if (!biz || !biz.id) continue;
    const statusUpper = String(biz.status || 'PUBLISHED').toUpperCase();
    const approvalUpper = String(biz.approvalStatus || 'APPROVED').toUpperCase();
    if (
      statusUpper === 'SUSPENDED' ||
      statusUpper === 'REJECTED' ||
      approvalUpper === 'REJECTED'
    ) {
      continue;
    }
    visibleBizByKey.set(biz.id, biz);
    if (biz.slug) {
      visibleBizByKey.set(biz.slug, biz);
    }
  }

  const favoriteBizIds = new Set<string>();
  for (const rawId of favoriteBusinessIds) {
    const matched = visibleBizByKey.get(String(rawId || '').trim());
    if (matched) {
      favoriteBizIds.add(matched.id);
    }
  }

  const visitedBizIds = new Set<string>();
  for (const apt of customerAppointments) {
    if (!apt) continue;
    if (classifyCustomerAppointmentTab(apt.status) === 'cancelled') {
      continue;
    }
    const candidateKeys = [apt.businessId, apt.businessSlug, apt.hostBusinessId];
    for (const key of candidateKeys) {
      if (!key) continue;
      const matched = visibleBizByKey.get(String(key).trim());
      if (matched) {
        visitedBizIds.add(matched.id);
      }
    }
  }

  if (favoriteBizIds.size === 0 && visitedBizIds.size === 0) {
    return [];
  }

  const seenCouponIds = new Set<string>();
  const matchedList: Array<CustomerRewardDiscountItem<TCoupon, TBiz>> = [];

  for (const coupon of discountCodes) {
    if (!coupon || !coupon.id || !coupon.isActive) continue;
    if (seenCouponIds.has(coupon.id)) continue;

    if (coupon.isTimeLimited) {
      if (
        typeof coupon.startsAtMs === 'number' &&
        coupon.startsAtMs > 0 &&
        nowMs < coupon.startsAtMs
      ) {
        continue;
      }
      if (
        typeof coupon.expiresAtMs === 'number' &&
        coupon.expiresAtMs > 0 &&
        nowMs >= coupon.expiresAtMs
      ) {
        continue;
      }
    }

    if (
      typeof coupon.maxTotalUses === 'number' &&
      coupon.maxTotalUses > 0 &&
      coupon.usedCount >= coupon.maxTotalUses
    ) {
      continue;
    }

    const matchedBiz = visibleBizByKey.get(String(coupon.businessId || '').trim());
    if (!matchedBiz) continue;

    const isFavorite = favoriteBizIds.has(matchedBiz.id);
    const isVisited = visitedBizIds.has(matchedBiz.id);
    if (!isFavorite && !isVisited) continue;

    if (coupon.firstVisitOnly && isVisited) {
      continue;
    }

    seenCouponIds.add(coupon.id);
    matchedList.push({
      coupon,
      business: matchedBiz,
      isFavorite,
      isVisited,
    });
  }

  return matchedList.sort((a, b) => {
    const scoreA = Number(a.isFavorite) + Number(a.isVisited);
    const scoreB = Number(b.isFavorite) + Number(b.isVisited);
    if (scoreB !== scoreA) return scoreB - scoreA;
    if (a.isFavorite !== b.isFavorite) return Number(b.isFavorite) - Number(a.isFavorite);
    return (b.coupon.createdAtMs ?? 0) - (a.coupon.createdAtMs ?? 0);
  });
}

export type MinimalBookingFlowStep = 1 | 2 | 3 | 4;

/**
 * استخراج شماره مرحله رزرو مینیمال از پارامتر URL (`?step=...`).
 */
export function parseMinimalBookingStepParam(
  rawStep: string | null | undefined
): MinimalBookingFlowStep {
  const num = Number(rawStep);
  if (num === 2) return 2;
  if (num === 3) return 3;
  if (num === 4) return 4;
  return 1;
}

/**
 * ساخت SearchParams جدید برای مرحله رزرو (برای مرحله ۱ پارامتر step حذف می‌شود تا URL تمیز بماند).
 */
export function buildBookingStepSearchParams(
  currentParams: URLSearchParams,
  nextStep: MinimalBookingFlowStep
): URLSearchParams {
  const next = new URLSearchParams(currentParams);
  if (nextStep <= 1) {
    next.delete('step');
  } else {
    next.set('step', String(nextStep));
  }
  return next;
}

/**
 * اعتبارسنجی مرحله درخواستی از تاریخچه مرورگر (دکمه بک/جلو گوشی) بر اساس وضعیت فعلی رزرو.
 */
export function resolveValidMinimalBookingStep(params: {
  requestedStep: MinimalBookingFlowStep;
  hasSelectedServices: boolean;
  isRealLoggedInUser: boolean;
  hasReceipt: boolean;
  isZibalReturn?: boolean;
}): MinimalBookingFlowStep {
  const {
    requestedStep,
    hasSelectedServices,
    isRealLoggedInUser,
    hasReceipt,
    isZibalReturn = false,
  } = params;

  if (requestedStep === 4) {
    if (hasReceipt) return 4;
    if (isZibalReturn) return 3;
    return hasSelectedServices && isRealLoggedInUser ? 2 : 1;
  }

  if (requestedStep >= 2) {
    if (isZibalReturn) return requestedStep;
    if (!isRealLoggedInUser || !hasSelectedServices) return 1;
    return requestedStep;
  }

  return 1;
}

/**
 * محاسبه تعداد گام‌های navigate(-n) هنگام بازگشت درون‌برنامه‌ای به مرحله قبلی،
 * تا تاریخچه مرورگر گوشی بدون ورودی تکراری و بدون خروج ناگهانی به لیست سالن‌ها باقی بماند.
 */
export function computeBookingHistoryBackDelta(
  pushedStepStack: MinimalBookingFlowStep[],
  targetStep: MinimalBookingFlowStep
): number | null {
  if (pushedStepStack.length <= 1) return null;
  for (let i = pushedStepStack.length - 2; i >= 0; i -= 1) {
    if (pushedStepStack[i] === targetStep) {
      return i - (pushedStepStack.length - 1);
    }
  }
  return null;
}

/**
 * به‌روزرسانی پشته مراحل ثبت‌شده در تاریخچه پس از تغییر مرحله از طریق دکمه بک/جلو مرورگر گوشی.
 */
export function reconcileBookingStepHistoryStack(
  currentStack: MinimalBookingFlowStep[],
  resolvedStep: MinimalBookingFlowStep
): MinimalBookingFlowStep[] {
  const existingIdx = currentStack.lastIndexOf(resolvedStep);
  if (existingIdx >= 0) {
    return currentStack.slice(0, existingIdx + 1);
  }
  if (
    currentStack.length > 0 &&
    resolvedStep > currentStack[currentStack.length - 1]
  ) {
    return [...currentStack, resolvedStep];
  }
  return [resolvedStep];
}




