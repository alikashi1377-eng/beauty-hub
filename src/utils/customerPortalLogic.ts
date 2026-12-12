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
  birthDay: string;
  birthMonth: string;
  birthYear: string;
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
  if (
    !input.birthDay.trim() ||
    !input.birthMonth.trim() ||
    !input.birthYear.trim()
  ) {
    return {
      valid: false,
      fullName: '',
      error: 'لطفاً روز، ماه و سال تولد خود را انتخاب کنید.',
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
  isPublished?: boolean;
}

export function filterBusinessesByCustomerCategory<
  T extends FilterableBusinessLike,
>(
  businesses: ReadonlyArray<T>,
  services: ReadonlyArray<FilterableServiceLike>,
  categoryId: CustomerDashboardCategoryId,
  searchQuery = '',
  workshops: ReadonlyArray<FilterableWorkshopLike> = []
): T[] {
  const query = searchQuery.trim().toLowerCase();
  const categoryMeta = CUSTOMER_DASHBOARD_CATEGORIES.find(
    (c) => c.id === categoryId
  );

  const visibleBusinesses = businesses.filter((b) => {
    const statusUpper = String(b.status || 'PUBLISHED').toUpperCase();
    return statusUpper !== 'SUSPENDED' && statusUpper !== 'REJECTED';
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
      const addonUnlocked =
        biz.workshopsAddonUnlocked === true &&
        (!biz.workshopsAddonExpiresAtMs ||
          biz.workshopsAddonExpiresAtMs > nowMs);
      return addonUnlocked && bizPublishedWorkshops.length > 0;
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

    const searchableText = [
      biz.name,
      biz.tagline || '',
      ...bizServices.map((s) => s.title),
      ...bizPublishedWorkshops.map((w) => `${w.title} ${w.categoryLabel || ''}`),
    ]
      .join(' ')
      .toLowerCase();

    return categoryMeta.matchKeywords.some((kw) =>
      searchableText.includes(kw.toLowerCase())
    );
  });

  if (!query) {
    return byCategory;
  }

  return byCategory.filter((biz) => {
    const bizServices = services.filter((s) => s.businessId === biz.id);
    const bizWorkshops = workshops.filter(
      (w) => w.businessId === biz.id && w.isPublished !== false
    );
    const haystack = [
      biz.name,
      biz.city || '',
      biz.neighborhood || '',
      biz.tagline || '',
      ...bizServices.map((s) => s.title),
      ...bizWorkshops.map(
        (w) => `${w.title} ${w.categoryLabel || ''} ${w.instructorName || ''}`
      ),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function classifyCustomerAppointmentTab(
  status: string
): CustomerBookingsTab {
  const normalized = String(status || '').trim();
  if (
    normalized === 'انجام شده' ||
    normalized.toUpperCase() === 'COMPLETED'
  ) {
    return 'completed';
  }
  if (
    normalized === 'لغو شده' ||
    normalized === 'عدم حضور' ||
    normalized.toUpperCase() === 'CANCELLED' ||
    normalized.toUpperCase() === 'NO_SHOW'
  ) {
    return 'cancelled';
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

