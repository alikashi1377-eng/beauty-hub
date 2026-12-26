import {
  AffiliationSettlementMode,
  AffiliationSettlementProposal,
  AffiliationStatus,
  AppointmentItem,
  AppointmentStatus,
  BusinessItem,
  BusinessSpecialistAffiliation,
  BusinessType,
  ServiceItem,
  SpecialistItem,
} from '../types';

export interface ServiceLineOption {
  categorySlug: string;
  label: string;
  title: string;
  forClinic?: boolean;
  forSalon?: boolean;
  forSpecialist?: boolean;
}

export const ALL_SERVICE_LINE_OPTIONS: ServiceLineOption[] = [
  {
    categorySlug: 'laser-hair-removal',
    label: 'لیزر موهای زائد',
    title: 'مرکز و کلینیک لیزر موهای زائد',
    forClinic: true,
    forSalon: true,
    forSpecialist: true,
  },
  {
    categorySlug: 'skin-facial',
    label: 'پوست، فیشیال و پاکسازی',
    title: 'تخصص پوست و فیشیال بالینی',
    forClinic: true,
    forSalon: true,
    forSpecialist: true,
  },
  {
    categorySlug: 'injectables-filler',
    label: 'تزریق ژل، فیلر و بوتاکس',
    title: 'خدمات تزریقی و زیبایی پزشک',
    forClinic: true,
    forSalon: false,
    forSpecialist: true,
  },
  {
    categorySlug: 'rejuvenation-hifu',
    label: 'جوانسازی، هایفو و مزوتراپی',
    title: 'جوانسازی و لیفت غیرجراحی',
    forClinic: true,
    forSalon: false,
    forSpecialist: true,
  },
  {
    categorySlug: 'hair-transplant',
    label: 'کاشت مو و ابرو',
    title: 'کاشت تخصصی مو و ابرو',
    forClinic: true,
    forSalon: false,
    forSpecialist: false,
  },
  {
    categorySlug: 'hair-color',
    label: 'مو، رنگ و کراتین',
    title: 'تخصص رنگ، بالیاژ و احیای مو',
    forClinic: false,
    forSalon: true,
    forSpecialist: true,
  },
  {
    categorySlug: 'nail-services',
    label: 'کاشت و طراحی ناخن',
    title: 'متخصص کاشت و طراحی ناخن',
    forClinic: false,
    forSalon: true,
    forSpecialist: true,
  },
  {
    categorySlug: 'lash-brow',
    label: 'مژه، ابرو و لیفت',
    title: 'متخصص اکستنشن مژه و ابرو',
    forClinic: true,
    forSalon: true,
    forSpecialist: true,
  },
  {
    categorySlug: 'bridal-makeup',
    label: 'میکاپ و گریم عروس',
    title: 'میکاپ آرتیست و عمارت عروس',
    forClinic: false,
    forSalon: true,
    forSpecialist: true,
  },
  {
    categorySlug: 'massage-spa',
    label: 'ماساژ، اسپا و لاغری',
    title: 'مراقبت بدن، لاغری و اسپا',
    forClinic: true,
    forSalon: true,
    forSpecialist: true,
  },
  {
    categorySlug: 'men-grooming',
    label: 'پیرایش و استایل مردانه',
    title: 'استایلیست و پیرایشگر مردانه',
    forClinic: false,
    forSalon: false,
    forSpecialist: true,
  },
];

export const CLINIC_SERVICE_LINE_OPTIONS = ALL_SERVICE_LINE_OPTIONS.filter(
  (o) => o.forClinic
);

export const WOMEN_SALON_SERVICE_LINE_OPTIONS = ALL_SERVICE_LINE_OPTIONS.filter(
  (o) => o.forSalon
);

export const SPECIALIST_SERVICE_LINE_OPTIONS = ALL_SERVICE_LINE_OPTIONS.filter(
  (o) => o.forSpecialist
);

const SERVICE_LINE_LABEL_MAP = new Map<string, string>([
  ...ALL_SERVICE_LINE_OPTIONS.map((o): [string, string] => [
    o.categorySlug,
    o.label,
  ]),
  ['haircut-blowdry', 'کوتاهی و استایل مو'],
  ['hair-keratin', 'کراتین و احیای مو'],
  ['skincare-facial', 'پوست، فیشیال و پاکسازی'],
  ['men-barber', 'پیرایش و استایل مردانه'],
  ['men-barbershop', 'پیرایش و استایل مردانه'],
  ['grooming', 'پیرایش و استایل مردانه'],
  ['eyebrow-lash', 'مژه، ابرو و لیفت'],
  ['eyelash-eyebrow', 'مژه، ابرو و لیفت'],
  ['eyelash-brow', 'مژه، ابرو و لیفت'],
  ['brows-lashes', 'مژه، ابرو و لیفت'],
  ['makeup-bridal', 'میکاپ و گریم عروس'],
  ['makeup', 'میکاپ و گریم عروس'],
  ['bridal', 'میکاپ و گریم عروس'],
  ['makeup-chignon', 'میکاپ و گریم عروس'],
  ['nail-art', 'کاشت و طراحی ناخن'],
  ['nail-care', 'کاشت و طراحی ناخن'],
  ['nail-design', 'کاشت و طراحی ناخن'],
  ['nails', 'کاشت و طراحی ناخن'],
  ['haircut', 'کوتاهی مو'],
  ['hair-style', 'استایل مو'],
  ['hair-care', 'احیا و مراقبت مو'],
  ['hair-extension', 'اکستنشن مو'],
  ['face-wax', 'اصلاح و وکس صورت'],
  ['brows', 'ابرو'],
  ['eyelash', 'مژه'],
  ['permanent-makeup', 'آرایش دائم و پیگمنتیشن'],
  ['bridal-vip', 'پکیج عروس'],
  ['body-care', 'مراقبت بدن و اسپا'],
  ['beard-styling', 'آنکادر و استایل تخصصی ریش'],
  ['groom-package', 'گریم و پکیج ویژه داماد'],
]);

const CANONICAL_SERVICE_LINE_ALIAS_MAP: Record<string, string> = {
  'skincare-facial': 'skin-facial',
  nails: 'nail-services',
  'nail-art': 'nail-services',
  'nail-care': 'nail-services',
  'nail-design': 'nail-services',
  'brows-lashes': 'lash-brow',
  'eyebrow-lash': 'lash-brow',
  'eyelash-eyebrow': 'lash-brow',
  'eyelash-brow': 'lash-brow',
  makeup: 'bridal-makeup',
  'makeup-bridal': 'bridal-makeup',
  bridal: 'bridal-makeup',
  'bridal-vip': 'bridal-makeup',
  'makeup-chignon': 'bridal-makeup',
  'men-barber': 'men-grooming',
  'men-barbershop': 'men-grooming',
  grooming: 'men-grooming',
  'body-care': 'massage-spa',
};

/**
 * تبدیل اسلاگ‌های هم‌ارز یک لاین خدماتی به اسلاگ استاندارد واحد
 * (مثلاً skincare-facial -> skin-facial، nails -> nail-services، brows-lashes -> lash-brow)
 */
export function canonicalizeServiceLineSlug(slug: string): string {
  const raw = String(slug || '').trim();
  if (!raw) return '';
  if (isCustomServiceLineSlug(raw)) {
    const label = getServiceLineLabel(raw);
    return label ? `${CUSTOM_SERVICE_LINE_PREFIX}${label}` : raw;
  }
  const lower = raw.toLowerCase();
  return CANONICAL_SERVICE_LINE_ALIAS_MAP[lower] || lower;
}

/**
 * مقایسه دو اسلاگ یا برچسب لاین خدماتی با لحاظ هم‌ارزهای استاندارد
 */
export function areServiceLineSlugsEquivalent(a: string, b: string): boolean {
  const cleanA = String(a || '').trim();
  const cleanB = String(b || '').trim();
  if (!cleanA || !cleanB) return false;
  if (cleanA.toLowerCase() === cleanB.toLowerCase()) return true;
  const canonA = canonicalizeServiceLineSlug(cleanA);
  const canonB = canonicalizeServiceLineSlug(cleanB);
  if (canonA && canonB && canonA === canonB) return true;
  const labelA = getServiceLineLabel(cleanA).trim();
  const labelB = getServiceLineLabel(cleanB).trim();
  return Boolean(labelA && labelB && labelA === labelB);
}

/**
 * حذف لاین‌های تکراری یا هم‌ارز (مثلاً جلوگیری از نمایش دو دکمه مجزا برای skin-facial و skincare-facial)
 */
export function deduplicateCanonicalServiceLineSlugs(slugs: string[]): string[] {
  const seenCanon = new Set<string>();
  const seenLabels = new Set<string>();
  const result: string[] = [];
  for (const raw of slugs || []) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const canon = canonicalizeServiceLineSlug(clean);
    const label = getServiceLineLabel(canon || clean).trim();
    if (!canon || !label) continue;
    if (seenCanon.has(canon) || seenLabels.has(label)) continue;
    seenCanon.add(canon);
    seenLabels.add(label);
    result.push(canon);
  }
  return result;
}

const SERVICE_LINE_FALLBACK_KEYWORDS: Array<{
  canonicalSlug: string;
  keywords: string[];
}> = [
  {
    canonicalSlug: 'laser-hair-removal',
    keywords: ['لیزر', 'کندلا', 'تیتانیوم', 'الکساندرایت', 'دایود'],
  },
  {
    canonicalSlug: 'skin-facial',
    keywords: [
      'فیشیال',
      'اسکین',
      'پاکسازی',
      'اسیدتراپی',
      'پوست و فیشیال',
      'متخصص پوست',
      'درمان پوست',
      'پاکسازی پوست',
      'هیدرودرم',
    ],
  },
  {
    canonicalSlug: 'injectables-filler',
    keywords: ['تزریق ژل', 'ژل لب', 'فیلر', 'بوتاکس', 'تزریقات', 'مزوژل'],
  },
  {
    canonicalSlug: 'rejuvenation-hifu',
    keywords: ['هایفو', 'مزوتراپی', 'جوانسازی', 'میکرونیدلینگ'],
  },
  {
    canonicalSlug: 'hair-transplant',
    keywords: ['کاشت مو', 'کاشت ابرو', 'پی‌آرپی'],
  },
  {
    canonicalSlug: 'hair-color',
    keywords: [
      'رنگ مو',
      'رنگ و لایت',
      'بالیاژ',
      'هایلایت',
      'آمبره',
      'سامبره',
      'مش مو',
      'کراتین',
      'پروتئین‌تراپی',
      'پروتئین تراپی',
      'احیای مو',
      'کوتاهی مو',
      'شینیون',
      'براشینگ',
      'مو و رنگ',
    ],
  },
  {
    canonicalSlug: 'nail-services',
    keywords: ['ناخن', 'مانیکور', 'پدیکور', 'ژلیش', 'لمینت ناخن', 'کاشت پودر'],
  },
  {
    canonicalSlug: 'lash-brow',
    keywords: [
      'مژه',
      'اکستنشن مژه',
      'لیفت مژه',
      'لیفت ابرو',
      'فیبروز',
      'میکروبلیدینگ',
      'ابرو و مژه',
      'مژه و ابرو',
      'طراحی ابرو',
      'اصلاح ابرو',
    ],
  },
  {
    canonicalSlug: 'bridal-makeup',
    keywords: ['میکاپ', 'عروس', 'گریم عروس', 'آرایش عروس', 'آرایش و میکاپ'],
  },
  {
    canonicalSlug: 'massage-spa',
    keywords: ['ماساژ', 'اسپا', 'لاغری', 'مراقبت بدن'],
  },
  {
    canonicalSlug: 'men-grooming',
    keywords: [
      'پیرایش',
      'آقایان',
      'مردانه',
      'فید تخصصی',
      'فید ژورنالی',
      'گریم داماد',
      'اصلاح ریش',
      'اصلاح سر',
    ],
  },
];

function matchExplicitLineSlugFromToken(token: string): string | null {
  const clean = String(token || '').trim();
  if (!clean) return null;
  if (isCustomServiceLineSlug(clean)) {
    return canonicalizeServiceLineSlug(clean);
  }
  const lower = clean.toLowerCase();
  if (
    SERVICE_LINE_LABEL_MAP.has(lower) ||
    Object.prototype.hasOwnProperty.call(CANONICAL_SERVICE_LINE_ALIAS_MAP, lower)
  ) {
    return canonicalizeServiceLineSlug(lower);
  }
  const byPresetLabel = ALL_SERVICE_LINE_OPTIONS.find(
    (opt) => opt.label.trim() === clean || opt.title.trim() === clean
  );
  if (byPresetLabel) return byPresetLabel.categorySlug;

  const byKitCategory = Object.entries(SLUG_TO_KIT_CATEGORY_MAP).find(
    ([, kitLabel]) => kitLabel.trim() === clean
  );
  if (byKitCategory) return canonicalizeServiceLineSlug(byKitCategory[0]);

  const guidedExactAlias: Record<string, string> = {
    ناخن: 'nail-services',
    میکاپ: 'bridal-makeup',
    'رنگ و لایت': 'hair-color',
    'کوتاهی مو': 'haircut',
    'استایل مو': 'hair-style',
    'احیا و مراقبت مو': 'hair-care',
    'اکستنشن مو': 'hair-extension',
    'اصلاح و وکس صورت': 'face-wax',
    ابرو: 'brows',
    مژه: 'eyelash',
    'آرایش دائم و پیگمنتیشن': 'permanent-makeup',
    'پیرایش و استایل مردانه': 'men-grooming',
    'ماساژ و اسپا': 'massage-spa',
  };
  if (guidedExactAlias[clean]) {
    return guidedExactAlias[clean];
  }

  for (const [slugKey, labelVal] of SERVICE_LINE_LABEL_MAP.entries()) {
    if (labelVal.trim() === clean) {
      return canonicalizeServiceLineSlug(slugKey);
    }
  }

  return null;
}

/**
 * استخراج دقیق لاین‌های خدماتی یک پرسنل داخلی:
 * ۱) اگر در specialties اسلاگ یا عنوان دقیق لاین ثبت شده باشد، فقط همان تخصیص‌های صریح ملاک است.
 * ۲) در غیر این صورت (تگ‌های متنی آزاد قدیمی مثل «لیزر فول‌بادی» یا «فیشیال VIP»)، از کلمات کلیدی دقیق حوزه استخراج می‌شود.
 * ۳) اگر هیچ تخصیص یا کلیدواژه‌ای نباشد، آرایه خالی برمی‌گرداند تا به اشتباه در همه لاین‌ها شمارش نشود.
 */
export function resolveInternalSpecialistMatchedLineSlugs(
  sp: Pick<SpecialistItem, 'roleTitle' | 'specialties'>
): string[] {
  const rawSpecs = Array.isArray(sp.specialties) ? sp.specialties : [];
  const explicitSlugs: string[] = [];

  for (const token of rawSpecs) {
    const matched = matchExplicitLineSlugFromToken(token);
    if (matched) explicitSlugs.push(matched);
  }

  if (explicitSlugs.length > 0) {
    return deduplicateCanonicalServiceLineSlugs(explicitSlugs);
  }

  const combinedText = [sp.roleTitle || '', ...rawSpecs]
    .join(' ')
    .toLowerCase()
    .trim();
  if (!combinedText) return [];

  const inferred: string[] = [];
  for (const rule of SERVICE_LINE_FALLBACK_KEYWORDS) {
    if (rule.keywords.some((kw) => combinedText.includes(kw.toLowerCase()))) {
      inferred.push(rule.canonicalSlug);
    }
  }
  return deduplicateCanonicalServiceLineSlugs(inferred);
}

/**
 * محاسبه دقیق آرایه جدید specialties هنگام افزودن یا حذف یک لاین برای پرسنل داخلی:
 * - از چندلاینه بودن هم‌زمان پرسنل و افزوده شدن چند متخصص به یک لاین پشتیبانی می‌کند
 * - هنگام تبدیل از تطبیق کلیدواژه‌ای (legacy) به انتخاب صریح، سایر لاین‌های قبلی را حفظ می‌کند تا ناخواسته پاک نشوند
 */
export function computeNextSpecialtiesForLineToggle(
  sp: Pick<SpecialistItem, 'roleTitle' | 'specialties'>,
  lineSlug: string,
  lineLabel: string
): { hasLineBefore: boolean; nextSpecialties: string[] } {
  const cur = Array.isArray(sp.specialties) ? sp.specialties : [];
  const cleanLabel = lineLabel.trim();
  const matchedFromResolver = resolveInternalSpecialistMatchedLineSlugs(sp);

  const explicitSlugsBefore = deduplicateCanonicalServiceLineSlugs(
    cur
      .map((token) => matchExplicitLineSlugFromToken(token))
      .filter((slug): slug is string => Boolean(slug))
  );

  const hasLineBefore =
    cur.includes(lineSlug) ||
    (Boolean(cleanLabel) && cur.includes(cleanLabel)) ||
    cur.some(
      (item) =>
        (Boolean(cleanLabel) && getServiceLineLabel(item) === cleanLabel) ||
        areServiceLineSlugsEquivalent(item, lineSlug)
    ) ||
    matchedFromResolver.some((ms) =>
      areServiceLineSlugsEquivalent(ms, lineSlug)
    );

  const targetToken = isCustomServiceLineSlug(lineSlug)
    ? lineSlug
    : cleanLabel || getServiceLineLabel(lineSlug) || lineSlug;

  if (hasLineBefore) {
    const filtered = cur.filter(
      (item) =>
        item !== lineSlug &&
        (!cleanLabel || item !== cleanLabel) &&
        (!cleanLabel || getServiceLineLabel(item) !== cleanLabel) &&
        !areServiceLineSlugsEquivalent(item, lineSlug)
    );

    if (explicitSlugsBefore.length === 0 && matchedFromResolver.length > 1) {
      const preservedOtherLabels = matchedFromResolver
        .filter((ms) => !areServiceLineSlugsEquivalent(ms, lineSlug))
        .map((ms) => (isCustomServiceLineSlug(ms) ? ms : getServiceLineLabel(ms)))
        .filter(Boolean);
      return {
        hasLineBefore: true,
        nextSpecialties: Array.from(new Set([...filtered, ...preservedOtherLabels])),
      };
    }

    return {
      hasLineBefore: true,
      nextSpecialties: filtered,
    };
  }

  const preservedImplicitLabels =
    explicitSlugsBefore.length === 0 && matchedFromResolver.length > 0
      ? matchedFromResolver
          .map((ms) => (isCustomServiceLineSlug(ms) ? ms : getServiceLineLabel(ms)))
          .filter(Boolean)
      : [];

  return {
    hasLineBefore: false,
    nextSpecialties: Array.from(
      new Set([...cur, ...preservedImplicitLabels, targetToken])
    ),
  };
}

export const CUSTOM_SERVICE_LINE_PREFIX = 'custom:';

export function isCustomServiceLineSlug(slug: string): boolean {
  const clean = String(slug || '').trim();
  return clean.startsWith(CUSTOM_SERVICE_LINE_PREFIX) || clean.startsWith('custom-');
}

export function createCustomServiceLineSlug(rawLabel: string): string {
  const normalized = String(rawLabel || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized || normalized.length < 2) return '';
  const lower = normalized.toLowerCase();
  const matchedPreset = ALL_SERVICE_LINE_OPTIONS.find(
    (opt) =>
      opt.categorySlug.toLowerCase() === lower ||
      opt.label.trim() === normalized ||
      opt.title.trim() === normalized
  );
  if (matchedPreset) return matchedPreset.categorySlug;
  return `${CUSTOM_SERVICE_LINE_PREFIX}${normalized}`;
}

export function getServiceLineLabel(slug: string): string {
  const raw = String(slug || '').trim();
  if (!raw) return '';
  if (raw.startsWith(CUSTOM_SERVICE_LINE_PREFIX)) {
    return raw.slice(CUSTOM_SERVICE_LINE_PREFIX.length).trim();
  }
  if (raw.startsWith('custom-')) {
    try {
      return decodeURIComponent(raw.slice('custom-'.length)).trim();
    } catch {
      return raw.slice('custom-'.length).trim();
    }
  }
  const clean = raw.toLowerCase();
  return SERVICE_LINE_LABEL_MAP.get(clean) || SERVICE_LINE_LABEL_MAP.get(raw) || raw;
}

export interface BusinessActiveServiceLineOption {
  categorySlug: string;
  label: string;
  isCustom: boolean;
}

export function buildBusinessServiceLineOptions(
  business: Pick<BusinessItem, 'id' | 'categorySlug' | 'categorySlugs'> | null | undefined,
  businessServices?: Array<Pick<ServiceItem, 'businessId' | 'categorySlug' | 'isActive'>>
): BusinessActiveServiceLineOption[] {
  if (!business) return [];
  const slugs = getBusinessAllCategorySlugs(business, businessServices);
  const seenLabels = new Set<string>();
  const result: BusinessActiveServiceLineOption[] = [];
  for (const slug of slugs) {
    const label = getServiceLineLabel(slug).trim();
    if (!label || seenLabels.has(label)) continue;
    seenLabels.add(label);
    result.push({
      categorySlug: slug,
      label,
      isCustom: isCustomServiceLineSlug(slug),
    });
  }
  return result;
}

const SLUG_TO_KIT_CATEGORY_MAP: Record<string, string> = {
  'laser-hair-removal': 'لیزر موهای زائد',
  'skin-facial': 'پوست و فیشیال',
  'skincare-facial': 'پوست و فیشیال',
  'nail-services': 'کاشت و طراحی ناخن',
  'nail-care': 'کاشت و طراحی ناخن',
  'nail-art': 'کاشت و طراحی ناخن',
  'lash-brow': 'مژه و ابرو',
  'eyelash-eyebrow': 'مژه و ابرو',
  'eyebrow-lash': 'مژه و ابرو',
  'bridal-makeup': 'میکاپ و عروس',
  'makeup-bridal': 'میکاپ و عروس',
  'bridal-vip': 'میکاپ و عروس',
  'massage-spa': 'ماساژ و مراقبت بدن',
  'body-care': 'ماساژ و مراقبت بدن',
  'men-barber': 'پیرایش و استایل مردانه',
  'men-barbershop': 'پیرایش و استایل مردانه',
  'men-grooming': 'پیرایش و استایل مردانه',
  'injectables-filler': 'تزریقات زیبایی و فیلر',
  'rejuvenation-hifu': 'جوانسازی و هایفو',
  'hair-transplant': 'کاشت و تقویت مو',
  'hair-color': 'مو و رنگ',
  haircut: 'کوتاهی مو',
  'haircut-blowdry': 'مو و رنگ',
  'hair-style': 'استایل مو',
  'hair-care': 'احیا و مراقبت مو',
  'hair-keratin': 'مو و رنگ',
  'hair-extension': 'اکستنشن مو',
  'face-wax': 'اصلاح و وکس صورت',
  brows: 'ابرو',
  eyelash: 'مژه',
  'permanent-makeup': 'آرایش دائم و پیگمنتیشن',
  'beard-styling': 'پیرایش و استایل مردانه',
  'groom-package': 'پیرایش و استایل مردانه',
};

const BROAD_LINE_FAMILY_MAP: Record<string, string> = {
  haircut: 'hair-color',
  'haircut-blowdry': 'hair-color',
  'hair-style': 'hair-color',
  'hair-care': 'hair-color',
  'hair-keratin': 'hair-color',
  'hair-extension': 'hair-color',
  brows: 'lash-brow',
  eyelash: 'lash-brow',
  'face-wax': 'lash-brow',
  'permanent-makeup': 'bridal-makeup',
  'beard-styling': 'men-grooming',
  'groom-package': 'men-grooming',
};

export interface ProfileServiceLineChoice {
  categorySlug: string;
  label: string;
  groupLabel: string;
}

export const PROFILE_SERVICE_LINE_CHOICES: ProfileServiceLineChoice[] = [
  { categorySlug: 'haircut', label: 'کوتاهی و اصلاح مو', groupLabel: 'مو و زیبایی' },
  { categorySlug: 'hair-color', label: 'رنگ، لایت و بالیاژ', groupLabel: 'مو و زیبایی' },
  { categorySlug: 'hair-care', label: 'کراتین، پروتئین و احیای مو', groupLabel: 'مو و زیبایی' },
  { categorySlug: 'hair-style', label: 'شینیون، براشینگ و بافت مو', groupLabel: 'مو و زیبایی' },
  { categorySlug: 'hair-extension', label: 'اکستنشن مو', groupLabel: 'مو و زیبایی' },
  { categorySlug: 'nail-services', label: 'کاشت، ترمیم و طراحی ناخن', groupLabel: 'ناخن، مژه و آرایش' },
  { categorySlug: 'lash-brow', label: 'مژه، ابرو و لیفت', groupLabel: 'ناخن، مژه و آرایش' },
  { categorySlug: 'bridal-makeup', label: 'میکاپ و گریم عروس', groupLabel: 'ناخن، مژه و آرایش' },
  { categorySlug: 'permanent-makeup', label: 'آرایش دائم، فیبروز و شیدینگ', groupLabel: 'ناخن، مژه و آرایش' },
  { categorySlug: 'face-wax', label: 'اصلاح صورت و وکس', groupLabel: 'ناخن، مژه و آرایش' },
  { categorySlug: 'skin-facial', label: 'پوست، فیشیال و پاکسازی', groupLabel: 'پوست، کلینیک و بدن' },
  { categorySlug: 'laser-hair-removal', label: 'لیزر موهای زائد', groupLabel: 'پوست، کلینیک و بدن' },
  { categorySlug: 'injectables-filler', label: 'تزریق ژل، فیلر و بوتاکس', groupLabel: 'پوست، کلینیک و بدن' },
  { categorySlug: 'rejuvenation-hifu', label: 'جوانسازی، هایفو و مزوتراپی', groupLabel: 'پوست، کلینیک و بدن' },
  { categorySlug: 'hair-transplant', label: 'کاشت مو و ابرو', groupLabel: 'پوست، کلینیک و بدن' },
  { categorySlug: 'massage-spa', label: 'ماساژ، اسپا و مراقبت بدن', groupLabel: 'پوست، کلینیک و بدن' },
  { categorySlug: 'men-grooming', label: 'اصلاح سر، فید و استایل مردانه', groupLabel: 'پیرایش آقایان' },
  { categorySlug: 'beard-styling', label: 'آنکادر و استایل تخصصی ریش', groupLabel: 'پیرایش آقایان' },
  { categorySlug: 'groom-package', label: 'گریم و پکیج ویژه داماد', groupLabel: 'پیرایش آقایان' },
];

const PROFILE_LINE_SLUGS_BY_TYPE: Record<BusinessType, string[]> = {
  WOMEN_SALON: [
    'haircut',
    'hair-color',
    'hair-care',
    'hair-style',
    'hair-extension',
    'nail-services',
    'lash-brow',
    'bridal-makeup',
    'permanent-makeup',
    'face-wax',
    'skin-facial',
    'laser-hair-removal',
    'massage-spa',
  ],
  BEAUTY_CLINIC: [
    'laser-hair-removal',
    'skin-facial',
    'injectables-filler',
    'rejuvenation-hifu',
    'hair-transplant',
    'lash-brow',
    'permanent-makeup',
    'massage-spa',
  ],
  MEN_BARBERSHOP: [
    'men-grooming',
    'beard-styling',
    'groom-package',
    'skin-facial',
    'hair-care',
    'laser-hair-removal',
    'hair-transplant',
    'massage-spa',
  ],
  INDEPENDENT_SPECIALIST: [
    'hair-color',
    'haircut',
    'hair-care',
    'hair-style',
    'hair-extension',
    'nail-services',
    'lash-brow',
    'bridal-makeup',
    'permanent-makeup',
    'face-wax',
    'skin-facial',
    'injectables-filler',
    'rejuvenation-hifu',
    'laser-hair-removal',
    'massage-spa',
    'men-grooming',
    'beard-styling',
  ],
};

export function getProfileServiceLineOptions(
  businessType: BusinessType
): ProfileServiceLineChoice[] {
  const allowedSlugs =
    PROFILE_LINE_SLUGS_BY_TYPE[businessType] ||
    PROFILE_LINE_SLUGS_BY_TYPE.WOMEN_SALON;
  const bySlug = new Map(
    PROFILE_SERVICE_LINE_CHOICES.map((c) => [c.categorySlug, c])
  );
  return allowedSlugs
    .map((slug) => bySlug.get(slug))
    .filter((item): item is ProfileServiceLineChoice => Boolean(item));
}

export function areServiceLinesCompatibleForAffiliation(
  a: string,
  b: string
): boolean {
  if (areServiceLineSlugsEquivalent(a, b)) return true;
  const canonA = canonicalizeServiceLineSlug(a);
  const canonB = canonicalizeServiceLineSlug(b);
  if (!canonA || !canonB) return false;
  const famA = BROAD_LINE_FAMILY_MAP[canonA] || canonA;
  const famB = BROAD_LINE_FAMILY_MAP[canonB] || canonB;
  return famA === famB;
}

export function doesInternalSpecialistOfferService(
  sp: Pick<SpecialistItem, 'id' | 'roleTitle' | 'specialties'>,
  srv: Pick<ServiceItem, 'category' | 'categorySlug' | 'assignedSpecialistIds'>,
  matchedLineSlugs?: string[]
): boolean {
  if (Array.isArray(srv.assignedSpecialistIds)) {
    return srv.assignedSpecialistIds.includes(sp.id);
  }
  const slugs = matchedLineSlugs ?? resolveInternalSpecialistMatchedLineSlugs(sp);
  if (slugs.length === 0) return false;
  const sLabel = getServiceLineLabel(srv.categorySlug);
  return slugs.some(
    (ms) =>
      areServiceLineSlugsEquivalent(ms, srv.categorySlug) ||
      getServiceLineLabel(ms) === srv.category ||
      (Boolean(sLabel) && getServiceLineLabel(ms) === sLabel)
  );
}

export function mapServiceLineSlugToKitCategory(slug: string): string {
  const raw = String(slug || '').trim();
  if (!raw) return '';
  if (isCustomServiceLineSlug(raw)) {
    return getServiceLineLabel(raw);
  }
  const lower = raw.toLowerCase();
  if (SLUG_TO_KIT_CATEGORY_MAP[lower]) {
    return SLUG_TO_KIT_CATEGORY_MAP[lower];
  }
  const fallbackLabel = getServiceLineLabel(raw);
  return fallbackLabel || 'مو و رنگ';
}

/**
 * استخراج دقیق دسته‌بندی‌های مجاز خدمات بر اساس حوزه‌ها و لاین‌های انتخاب‌شده خود کسب‌وکار
 * (بدون تزریق اشتباه لاین لیزر یا مو و رنگ وقتی کاربر حوزه دیگری انتخاب کرده است)
 */
export function resolveBusinessDomainKitCategories(
  business: Pick<
    BusinessItem,
    'id' | 'type' | 'categorySlug' | 'categorySlugs' | 'typeLabel'
  > | null | undefined
): {
  primaryCategory: string;
  allowedCategories: string[];
  customLineLabels: string[];
} {
  if (!business) {
    return {
      primaryCategory: 'مو و رنگ',
      allowedCategories: ['مو و رنگ'],
      customLineLabels: [],
    };
  }

  const rawSlugs = getBusinessAllCategorySlugs(business);
  const allowedCategories: string[] = [];
  const customLineLabels: string[] = [];

  for (const slug of rawSlugs) {
    const mapped = mapServiceLineSlugToKitCategory(slug);
    if (!mapped) continue;
    if (!allowedCategories.includes(mapped)) {
      allowedCategories.push(mapped);
    }
    if (isCustomServiceLineSlug(slug) && !customLineLabels.includes(mapped)) {
      customLineLabels.push(mapped);
    }
  }

  if (allowedCategories.length === 0) {
    const fallback =
      business.type === BusinessType.MenBarbershop
        ? 'پیرایش و استایل مردانه'
        : business.type === BusinessType.BeautyClinic
          ? 'پوست و فیشیال'
          : 'مو و رنگ';
    allowedCategories.push(fallback);
  }

  return {
    primaryCategory: allowedCategories[0],
    allowedCategories,
    customLineLabels,
  };
}

const IRAN_SHETAB_BANK_BINS = new Set<string>([
  '603799', // ملی
  '589210', // سپه
  '627648', // توسعه صادرات
  '207177', // توسعه صادرات
  '627961', // صنعت و معدن
  '603770', // کشاورزی
  '639217', // کشاورزی
  '628023', // مسکن
  '627760', // پست بانک
  '502908', // توسعه تعاون
  '627412', // اقتصاد نوین
  '622106', // پارسیان
  '639194', // پارسیان
  '627884', // پارسیان
  '502229', // پاسارگاد
  '639347', // پاسارگاد
  '627488', // کارآفرین
  '502910', // کارآفرین
  '621986', // سامان / بلوبانک
  '639346', // سینا
  '639607', // سرمایه
  '636214', // آینده
  '502806', // شهر
  '504706', // شهر
  '502938', // دی
  '603769', // صادرات
  '610433', // ملت
  '991975', // ملت
  '627353', // تجارت
  '585983', // تجارت
  '589463', // رفاه کارگران
  '627381', // انصار
  '639370', // مهر اقتصاد
  '639599', // قوامین
  '505801', // کوثر
  '636949', // حکمت ایرانیان
  '505416', // گردشگری
  '505785', // ایران‌زمین
  '606373', // قرض‌الحسنه مهر ایران
  '504172', // قرض‌الحسنه رسالت
  '585947', // خاورمیانه
  '606256', // ملل
  '507677', // نور
  '636795', // مرکزی
  '628157', // اعتباری توسعه
  '505809', // خاورمیانه
  '581672', // شاپرک
]);

function computeIso7064Mod97(numericString: string): number {
  let remainder = 0;
  for (let i = 0; i < numericString.length; i += 1) {
    const digit = numericString.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) return -1;
    remainder = (remainder * 10 + digit) % 97;
  }
  return remainder;
}

/**
 * اعتبارسنجی دقیق شماره شبا ۲۴ رقمی ایران (استاندارد ISO 7064 Mod-97 + رد ارقام تکراری)
 */
export function hasValidIranianSheba(sheba?: string | null): boolean {
  const normalized = String(sheba || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\s+/g, '')
    .replace(/-/g, '')
    .toUpperCase()
    .replace(/^IR/, '');
  if (!/^\d{24}$/.test(normalized)) return false;
  if (/^(\d)\1{23}$/.test(normalized)) return false;
  // ISO 7064 Mod-97: move "IR" (I=18, R=27) + 2 check digits to end => remainder must equal 1
  const rearranged = `${normalized.slice(2)}1827${normalized.slice(0, 2)}`;
  return computeIso7064Mod97(rearranged) === 1;
}

/**
 * اعتبارسنجی شماره کارت ۱۶ رقمی شتاب ایران (الگوریتم Luhn + پیش‌شماره معتبر بانک‌های ایران + رد الگوهای جعلی)
 */
export function hasValidIranianBankCard(card?: string | null): boolean {
  const digits = String(card || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (!/^\d{16}$/.test(digits)) return false;
  if (/^(\d)\1{15}$/.test(digits)) return false;
  // رد الگوهای چهاررقمی تکراری مثل 1111222233334444
  if (/^(\d)\1{3}(\d)\2{3}(\d)\3{3}(\d)\4{3}$/.test(digits)) return false;
  if (!IRAN_SHETAB_BANK_BINS.has(digits.slice(0, 6))) return false;

  let sum = 0;
  for (let i = 0; i < 16; i += 1) {
    let val = digits.charCodeAt(i) - 48;
    if (i % 2 === 0) {
      val *= 2;
      if (val > 9) val -= 9;
    }
    sum += val;
  }
  return sum % 10 === 0;
}

/**
 * فیلتر یکپارچه پرسنل داخلی فعال یک کسب‌وکار میزبان (حذف رکورد مجازی spec-ind-<bizId> در سالن/کلینیک)
 */
export function filterHostInternalSpecialistsForAssignment(params: {
  business: Pick<BusinessItem, 'id' | 'slug' | 'type'>;
  internalSpecialists: SpecialistItem[];
  seenAffiliatedBusinessIds?: Set<string>;
}): SpecialistItem[] {
  const { business, internalSpecialists, seenAffiliatedBusinessIds } = params;
  return (internalSpecialists || []).filter(
    (sp) =>
      (sp.businessId === business.id ||
        (Boolean(business.slug) && sp.businessId === business.slug)) &&
      sp.isActive !== false &&
      !(
        sp.id === `spec-ind-${business.id}` &&
        business.type !== BusinessType.IndependentSpecialist
      ) &&
      (!sp.linkedSpecialistBusinessId ||
        !seenAffiliatedBusinessIds?.has(sp.linkedSpecialistBusinessId))
  );
}

/**
 * شمارش دقیق متخصصان فعالِ مشمول سهمیه پلن اشتراک (متخصصان غیرفعال و رکورد مجازی spec-ind شمارش نمی‌شوند)
 */
export function countActiveInternalSpecialistsForQuota(
  business: Pick<BusinessItem, 'id' | 'slug' | 'type'> | null | undefined,
  specialists: SpecialistItem[]
): number {
  if (!business) return 0;
  return filterHostInternalSpecialistsForAssignment({
    business,
    internalSpecialists: specialists,
  }).length;
}

export function getBusinessTypeDisplayLabel(
  type: BusinessType,
  fallback?: string
): string {
  if (type === BusinessType.BeautyClinic) return 'کلینیک زیبایی';
  if (type === BusinessType.MenBarbershop) return 'پیرایش مردانه';
  if (type === BusinessType.IndependentSpecialist) return 'متخصص زیبایی';
  return fallback?.trim() || 'سالن زیبایی بانوان';
}

export function isHostCenterBusiness(
  business: Pick<BusinessItem, 'type'> | null | undefined
): boolean {
  if (!business) return false;
  return (
    business.type === BusinessType.WomenSalon ||
    business.type === BusinessType.MenBarbershop ||
    business.type === BusinessType.BeautyClinic
  );
}

/**
 * نرمال‌سازی آرایه لاین‌های خدماتی یک کسب‌وکار:
 * - حداقل یک لاین معتبر برمی‌گرداند
 * - موارد تکراری و خالی را حذف می‌کند
 * - لاین اصلی (primary) را همواره در ابتدای لیست قرار می‌دهد
 */
export function normalizeBusinessCategorySlugs(
  primarySlug?: string | null,
  selectedSlugs?: string[] | null,
  fallbackSlug = 'hair-color'
): { primaryCategorySlug: string; categorySlugs: string[] } {
  const cleaned: string[] = [];
  const pushUnique = (raw?: string | null) => {
    const s = String(raw || '').trim();
    if (!s) return;
    if (!cleaned.includes(s)) cleaned.push(s);
  };

  if (Array.isArray(selectedSlugs)) {
    for (const s of selectedSlugs) pushUnique(s);
  }
  const cleanPrimary = String(primarySlug || '').trim();
  if (cleanPrimary) {
    const idx = cleaned.indexOf(cleanPrimary);
    if (idx > 0) {
      cleaned.splice(idx, 1);
      cleaned.unshift(cleanPrimary);
    } else if (idx === -1) {
      cleaned.unshift(cleanPrimary);
    }
  }

  if (cleaned.length === 0) {
    cleaned.push(fallbackSlug);
  }

  return {
    primaryCategorySlug: cleaned[0],
    categorySlugs: cleaned,
  };
}

/**
 * استخراج تمام لاین‌های فعال یک کسب‌وکار (از categorySlug، categorySlugs و خدمات ثبت‌شده)
 */
export function getBusinessAllCategorySlugs(
  business: Pick<BusinessItem, 'id' | 'categorySlug' | 'categorySlugs'>,
  businessServices?: Array<Pick<ServiceItem, 'businessId' | 'categorySlug' | 'isActive'>>
): string[] {
  const set = new Set<string>();
  if (business.categorySlug) set.add(business.categorySlug);
  if (Array.isArray(business.categorySlugs)) {
    for (const s of business.categorySlugs) {
      if (s && s.trim()) set.add(s.trim());
    }
  }
  if (Array.isArray(businessServices)) {
    for (const srv of businessServices) {
      if (
        srv.businessId === business.id &&
        srv.isActive !== false &&
        srv.categorySlug
      ) {
        set.add(srv.categorySlug);
      }
    }
  }
  return Array.from(set);
}

/**
 * بررسی تطابق کسب‌وکار با فیلتر دسته‌بندی (پشتیبانی کامل از چندلاین هم‌زمان)
 */
export function doesBusinessMatchCategorySlug(
  business: Pick<BusinessItem, 'id' | 'categorySlug' | 'categorySlugs'>,
  selectedCategory: string | 'ALL',
  businessServices?: Array<Pick<ServiceItem, 'businessId' | 'categorySlug' | 'isActive'>>
): boolean {
  if (!selectedCategory || selectedCategory === 'ALL') return true;
  const allSlugs = getBusinessAllCategorySlugs(business, businessServices);
  return allSlugs.includes(selectedCategory);
}

export interface HostVisibleSpecialistCard {
  id: string;
  slug: string;
  fullName: string;
  roleTitle: string;
  experienceYears: number;
  rating: number;
  reviewCount: number;
  specialties: string[];
  bio: string;
  avatarUrl?: string;
  startingPriceToman: number;
  /** آیا متخصص دارای پنل مستقل متصل است یا پرسنل داخلی سالن؟ */
  isLinkedIndependent: boolean;
  linkedSpecialistBusinessId?: string;
  affiliationId?: string;
  settlementMode: AffiliationSettlementMode;
  allowedCategorySlugs: string[];
  /** خدمات قابل ارائه توسط این متخصص درون جریان رزرو */
  services: ServiceItem[];
}

/**
 * تجمیع لیست متخصصان قابل نمایش در پروفایل یک سالن یا کلینیک:
 * شامل هم پرسنل داخلی بدون پنل جدا و هم متخصصان مستقل دارای همکاری ACTIVE
 */
export function resolveHostVisibleSpecialists(params: {
  hostBusinessId: string;
  internalSpecialists: SpecialistItem[];
  affiliations: BusinessSpecialistAffiliation[];
  allBusinesses: BusinessItem[];
  allServices: ServiceItem[];
  filterCategorySlug?: string | 'ALL';
}): HostVisibleSpecialistCard[] {
  const {
    hostBusinessId,
    internalSpecialists,
    affiliations,
    allBusinesses,
    allServices,
    filterCategorySlug = 'ALL',
  } = params;

  const hostServices = allServices.filter(
    (s) => s.businessId === hostBusinessId && s.isActive !== false
  );

  const cards: HostVisibleSpecialistCard[] = [];
  const seenBusinessIds = new Set<string>();

  // ۱. متخصصان مستقل با همکاری ACTIVE
  const activeAffiliations = (affiliations || []).filter(
    (a) => a.hostBusinessId === hostBusinessId && a.status === 'ACTIVE'
  );

  for (const aff of activeAffiliations) {
    const specBiz = aff.specialistBusinessId
      ? allBusinesses.find(
          (b) =>
            b.id === aff.specialistBusinessId && b.approvalStatus !== 'REJECTED'
        )
      : undefined;

    if (!specBiz) continue;
    seenBusinessIds.add(specBiz.id);

    const specOwnServices = allServices.filter(
      (s) => s.businessId === specBiz.id && s.isActive !== false
    );

    const allowedSlugs = deduplicateCanonicalServiceLineSlugs(
      aff.allowedCategorySlugs && aff.allowedCategorySlugs.length > 0
        ? aff.allowedCategorySlugs
        : getBusinessAllCategorySlugs(specBiz, specOwnServices)
    );

    const effectiveServices =
      specOwnServices.length > 0
        ? aff.allowedCategorySlugs && aff.allowedCategorySlugs.length > 0
          ? specOwnServices.filter((s) =>
              allowedSlugs.some((slug) =>
                areServiceLinesCompatibleForAffiliation(slug, s.categorySlug)
              )
            )
          : specOwnServices
        : hostServices.filter(
            (s) =>
              allowedSlugs.length === 0 ||
              allowedSlugs.some((slug) =>
                areServiceLinesCompatibleForAffiliation(slug, s.categorySlug)
              )
          );

    if (filterCategorySlug !== 'ALL') {
      const matchesLine =
        allowedSlugs.some((slug) =>
          areServiceLineSlugsEquivalent(slug, filterCategorySlug)
        ) ||
        effectiveServices.some((s) =>
          areServiceLineSlugsEquivalent(s.categorySlug, filterCategorySlug)
        );
      if (!matchesLine) continue;
    }

    const minPrice =
      effectiveServices.length > 0
        ? Math.min(...effectiveServices.map((s) => Number(s.priceToman) || 0))
        : Number(specBiz.startingPriceToman) || 0;

    cards.push({
      id: `aff-spec-${specBiz.id}`,
      slug: specBiz.slug,
      fullName: specBiz.ownerName || specBiz.name || aff.specialistName,
      roleTitle:
        aff.roleTitle ||
        specBiz.shortDescription ||
        getServiceLineLabel(specBiz.categorySlug),
      experienceYears: 3,
      rating:
        Number(specBiz.reviewCount) > 0 ? Number(specBiz.rating) || 0 : 0,
      reviewCount: Number(specBiz.reviewCount) || 0,
      specialties: allowedSlugs.map(getServiceLineLabel),
      bio: specBiz.aboutText || specBiz.shortDescription || '',
      avatarUrl: specBiz.avatarUrl,
      startingPriceToman: minPrice,
      isLinkedIndependent: true,
      linkedSpecialistBusinessId: specBiz.id,
      affiliationId: aff.id,
      settlementMode: aff.settlementMode,
      allowedCategorySlugs: allowedSlugs,
      services: effectiveServices,
    });
  }

  // ۲. پرسنل داخلی تعریف‌شده در سالن/کلینیک
  const hostInternal = (internalSpecialists || []).filter(
    (sp) =>
      sp.businessId === hostBusinessId &&
      sp.isActive !== false &&
      (!sp.linkedSpecialistBusinessId ||
        !seenBusinessIds.has(sp.linkedSpecialistBusinessId))
  );

  for (const sp of hostInternal) {
    const matchedLineSlugs = resolveInternalSpecialistMatchedLineSlugs(sp);

    if (filterCategorySlug !== 'ALL') {
      const filterLabel = getServiceLineLabel(filterCategorySlug);
      const matches =
        matchedLineSlugs.some((ms) =>
          areServiceLineSlugsEquivalent(ms, filterCategorySlug)
        ) ||
        (sp.specialties || []).some(
          (item) =>
            areServiceLineSlugsEquivalent(item, filterCategorySlug) ||
            (Boolean(filterLabel) && item.trim() === filterLabel.trim())
        );
      if (!matches) {
        continue;
      }
    }

    const lineCategoryServices =
      matchedLineSlugs.length > 0
        ? hostServices.filter((s) => {
            const sLabel = getServiceLineLabel(s.categorySlug);
            return matchedLineSlugs.some(
              (ms) =>
                areServiceLineSlugsEquivalent(ms, s.categorySlug) ||
                getServiceLineLabel(ms) === s.category ||
                (Boolean(sLabel) && getServiceLineLabel(ms) === sLabel)
            );
          })
        : hostServices;

    const lineScopedServices = lineCategoryServices.filter((s) =>
      doesInternalSpecialistOfferService(sp, s, matchedLineSlugs)
    );
    const effectiveInternalServices =
      lineCategoryServices.length > 0 ? lineScopedServices : hostServices;

    cards.push({
      id: sp.id,
      slug: sp.slug,
      fullName: sp.fullName,
      roleTitle: sp.roleTitle,
      experienceYears: sp.experienceYears || 2,
      rating: Number(sp.reviewCount) > 0 ? Number(sp.rating) || 0 : 0,
      reviewCount: Number(sp.reviewCount) || 0,
      specialties: sp.specialties || [],
      bio: sp.bio || '',
      avatarUrl: sp.avatarUrl,
      startingPriceToman:
        Number(sp.startingPriceToman) ||
        (effectiveInternalServices.length > 0
          ? Math.min(
              ...effectiveInternalServices.map((s) => Number(s.priceToman) || 0)
            )
          : 0),
      isLinkedIndependent: false,
      settlementMode: 'HOST_SALON_PAYOUT',
      allowedCategorySlugs: matchedLineSlugs,
      services: effectiveInternalServices,
    });
  }

  return cards;
}

/**
 * مسیریابی اسنپ‌شات تسویه و مقصد مالکیت نوبت برای متخصص متصل به سالن/کلینیک:
 * - نوبت همواره در پنل و تقویم خود متخصص ثبت می‌شود (مدیر درگیر پیام و تایید نوبت متخصص نمی‌شود)
 * - در حالت INDEPENDENT_PAYOUT بیعانه مستقیم به حساب خود متخصص می‌رود
 * - در حالت HOST_SALON_PAYOUT بیعانه به حساب سالن/کلینیک میزبان ثبت می‌شود و سهم درصدی ثبت می‌گردد
 */
export function resolveAppointmentSettlementRouting(params: {
  bookingBusinessId: string;
  selectedLinkedSpecialistBusinessId?: string;
  affiliations: BusinessSpecialistAffiliation[];
  hostBusinessName?: string;
}): {
  ownerBusinessId: string;
  hostBusinessId?: string;
  hostBusinessName?: string;
  affiliationId?: string;
  settlementMode: AffiliationSettlementMode;
  settlementRecipientBusinessId: string;
  commissionPercentSnapshot: number;
} {
  const {
    bookingBusinessId,
    selectedLinkedSpecialistBusinessId,
    affiliations,
    hostBusinessName,
  } = params;

  // حالت ۱: رزرو از پروفایل سالن/کلینیک برای یک متخصص متصل با پنل مستقل
  if (
    selectedLinkedSpecialistBusinessId &&
    selectedLinkedSpecialistBusinessId !== bookingBusinessId
  ) {
    const activeAff = (affiliations || []).find(
      (a) =>
        a.hostBusinessId === bookingBusinessId &&
        a.specialistBusinessId === selectedLinkedSpecialistBusinessId &&
        a.status === 'ACTIVE'
    );
    if (activeAff) {
      const recipientId =
        activeAff.settlementMode === 'HOST_SALON_PAYOUT'
          ? activeAff.hostBusinessId
          : selectedLinkedSpecialistBusinessId;
      return {
        ownerBusinessId: selectedLinkedSpecialistBusinessId,
        hostBusinessId: activeAff.hostBusinessId,
        hostBusinessName: activeAff.hostBusinessName || hostBusinessName,
        affiliationId: activeAff.id,
        settlementMode: activeAff.settlementMode,
        settlementRecipientBusinessId: recipientId,
        commissionPercentSnapshot:
          activeAff.settlementMode === 'HOST_SALON_PAYOUT'
            ? Math.max(0, Math.min(100, Number(activeAff.commissionPercent) || 0))
            : 0,
      };
    }
  }

  // حالت ۲: رزرو مستقیم از پروفایل خود متخصص مستقل — بررسی اینکه آیا همکاری فعال با تسویه حساب سالن دارد
  const directActiveAff = (affiliations || []).find(
    (a) =>
      a.specialistBusinessId === bookingBusinessId && a.status === 'ACTIVE'
  );
  if (directActiveAff) {
    const recipientId =
      directActiveAff.settlementMode === 'HOST_SALON_PAYOUT'
        ? directActiveAff.hostBusinessId
        : bookingBusinessId;
    return {
      ownerBusinessId: bookingBusinessId,
      hostBusinessId: directActiveAff.hostBusinessId,
      hostBusinessName: directActiveAff.hostBusinessName,
      affiliationId: directActiveAff.id,
      settlementMode: directActiveAff.settlementMode,
      settlementRecipientBusinessId: recipientId,
      commissionPercentSnapshot:
        directActiveAff.settlementMode === 'HOST_SALON_PAYOUT'
          ? Math.max(
              0,
              Math.min(100, Number(directActiveAff.commissionPercent) || 0)
            )
          : 0,
    };
  }

  // حالت ۳: رزرو عادی مستقیم سالن یا متخصص بدون همکاری فعال
  return {
    ownerBusinessId: bookingBusinessId,
    settlementMode: 'INDEPENDENT_PAYOUT',
    settlementRecipientBusinessId: bookingBusinessId,
    commissionPercentSnapshot: 0,
  };
}

/**
 * کنترل مجوز تغییر وضعیت همکاری (ماشین وضعیت امن مشترک سمت کلاینت و سرور)
 */
export function validateAffiliationTransition(params: {
  actorBusinessId: string;
  affiliation: Pick<
    BusinessSpecialistAffiliation,
    'hostBusinessId' | 'specialistBusinessId' | 'status' | 'initiatedBy'
  >;
  action: 'ACCEPT' | 'DECLINE' | 'PAUSE' | 'RESUME' | 'REMOVE' | 'TOGGLE_PUBLIC_VISIBILITY';
}): { allowed: boolean; nextStatus?: AffiliationStatus; reason?: string } {
  const { actorBusinessId, affiliation, action } = params;
  const isHost = actorBusinessId === affiliation.hostBusinessId;
  const isSpecialist =
    Boolean(affiliation.specialistBusinessId) &&
    actorBusinessId === affiliation.specialistBusinessId;

  if (!isHost && !isSpecialist) {
    return { allowed: false, reason: 'دسترسی به این پرونده همکاری مجاز نیست.' };
  }

  if (action === 'TOGGLE_PUBLIC_VISIBILITY') {
    if (!isSpecialist) {
      return {
        allowed: false,
        reason: 'تنها خود متخصص می‌تواند نمایش نام سالن در پروفایل عمومی‌اش را تغییر دهد.',
      };
    }
    return { allowed: true, nextStatus: affiliation.status };
  }

  if (action === 'ACCEPT') {
    if (affiliation.status === 'INVITED_BY_HOST' && isSpecialist) {
      return { allowed: true, nextStatus: 'ACTIVE' };
    }
    if (affiliation.status === 'REQUESTED_BY_SPECIALIST' && isHost) {
      return { allowed: true, nextStatus: 'ACTIVE' };
    }
    return {
      allowed: false,
      reason: 'تایید دعوت یا درخواست تنها توسط طرف مقابل مجاز است.',
    };
  }

  if (action === 'DECLINE') {
    if (
      (affiliation.status === 'INVITED_BY_HOST' && isSpecialist) ||
      (affiliation.status === 'REQUESTED_BY_SPECIALIST' && isHost)
    ) {
      return { allowed: true, nextStatus: 'DECLINED' };
    }
    return { allowed: false, reason: 'امکان رد این درخواست در وضعیت فعلی وجود ندارد.' };
  }

  if (action === 'PAUSE') {
    if (affiliation.status !== 'ACTIVE') {
      return { allowed: false, reason: 'فقط همکاری فعال قابل توقف موقت است.' };
    }
    return { allowed: true, nextStatus: 'PAUSED' };
  }

  if (action === 'RESUME') {
    if (affiliation.status !== 'PAUSED' || !isHost) {
      return {
        allowed: false,
        reason: 'فعال‌سازی مجدد همکاری متوقف‌شده توسط مدیر مرکز انجام می‌شود.',
      };
    }
    return { allowed: true, nextStatus: 'ACTIVE' };
  }

  // REMOVE: هم مدیر و هم متخصص می‌توانند همکاری را قطع کنند (بدون حذف اکانت متخصص)
  return { allowed: true, nextStatus: 'DECLINED' };
}

export interface HostTeamSpecialistMetric {
  affiliation: BusinessSpecialistAffiliation;
  specialistBusiness?: BusinessItem;
  activeBookingsCount: number;
  completedBookingsCount: number;
  totalServiceVolumeToman: number;
  hostSettledDepositToman: number;
  estimatedHostCommissionToman: number;
}

/**
 * گزارش خلاصه فقط‌خواندنی عملکرد تیم متخصصان متصل برای مدیر سالن/کلینیک
 * (مدیر بدون درگیری با پیام‌ها یا تایید نوبت‌های متخصصان، آمار دقیق عملکرد و سهم مالی را می‌بیند)
 */
export function computeHostAffiliatedTeamMetrics(params: {
  hostBusinessId: string;
  affiliations: BusinessSpecialistAffiliation[];
  allBusinesses: BusinessItem[];
  appointments: AppointmentItem[];
}): {
  rows: HostTeamSpecialistMetric[];
  activeSpecialistsCount: number;
  pendingIncomingRequestsCount: number;
  pendingOutgoingInvitesCount: number;
  totalTeamBookingsCount: number;
  totalTeamServiceVolumeToman: number;
  totalHostSettledDepositsToman: number;
} {
  const hostAffs = (params.affiliations || []).filter(
    (a) => a.hostBusinessId === params.hostBusinessId && a.status !== 'DECLINED'
  );

  const activeAffs = hostAffs.filter((a) => a.status === 'ACTIVE');
  const pendingIncomingRequestsCount = hostAffs.filter(
    (a) => a.status === 'REQUESTED_BY_SPECIALIST'
  ).length;
  const pendingOutgoingInvitesCount = hostAffs.filter(
    (a) => a.status === 'INVITED_BY_HOST'
  ).length;

  let totalTeamBookingsCount = 0;
  let totalTeamServiceVolumeToman = 0;
  let totalHostSettledDepositsToman = 0;

  const rows: HostTeamSpecialistMetric[] = hostAffs.map((aff) => {
    const specBiz = aff.specialistBusinessId
      ? params.allBusinesses.find((b) => b.id === aff.specialistBusinessId)
      : undefined;

    const specApts = (params.appointments || []).filter((apt) => {
      if (apt.status === AppointmentStatus.Cancelled) return false;
      const matchesSpec =
        (aff.specialistBusinessId &&
          apt.businessId === aff.specialistBusinessId) ||
        apt.affiliationId === aff.id;
      if (!matchesSpec) return false;
      // اگر نوبت متعلق به همان همکاری یا سالن میزبان است
      return (
        apt.hostBusinessId === params.hostBusinessId ||
        aff.status === 'ACTIVE'
      );
    });

    const activeBookingsCount = specApts.length;
    const completedBookingsCount = specApts.filter(
      (a) => a.status === AppointmentStatus.Completed
    ).length;
    const totalServiceVolumeToman = specApts.reduce(
      (sum, a) => sum + Math.max(0, Number(a.priceToman) || 0),
      0
    );
    const hostSettledDepositToman = specApts.reduce((sum, a) => {
      const isHostPayout =
        a.settlementRecipientBusinessId === params.hostBusinessId ||
        (!a.settlementRecipientBusinessId &&
          aff.settlementMode === 'HOST_SALON_PAYOUT');
      return (
        sum + (isHostPayout ? Math.max(0, Number(a.depositPaidToman) || 0) : 0)
      );
    }, 0);

    const estimatedHostCommissionToman = specApts.reduce((sum, a) => {
      const pct =
        a.commissionPercentSnapshot !== undefined
          ? a.commissionPercentSnapshot
          : aff.settlementMode === 'HOST_SALON_PAYOUT'
            ? aff.commissionPercent
            : 0;
      if (pct <= 0) return sum;
      return sum + Math.round((Math.max(0, Number(a.priceToman) || 0) * pct) / 100);
    }, 0);

    if (aff.status === 'ACTIVE') {
      totalTeamBookingsCount += activeBookingsCount;
      totalTeamServiceVolumeToman += totalServiceVolumeToman;
      totalHostSettledDepositsToman += hostSettledDepositToman;
    }

    return {
      affiliation: aff,
      specialistBusiness: specBiz,
      activeBookingsCount,
      completedBookingsCount,
      totalServiceVolumeToman,
      hostSettledDepositToman,
      estimatedHostCommissionToman,
    };
  });

  return {
    rows,
    activeSpecialistsCount: activeAffs.length,
    pendingIncomingRequestsCount,
    pendingOutgoingInvitesCount,
    totalTeamBookingsCount,
    totalTeamServiceVolumeToman,
    totalHostSettledDepositsToman,
  };
}

/**
 * ساخت لینک و متن پیام دعوت‌نامه همکاری برای ارسال پیامک / واتساپ / کپی مستقیم
 */
export function buildAffiliationInviteShareMessage(params: {
  hostBusinessName: string;
  hostBusinessSlug: string;
  specialistName: string;
  settlementMode: AffiliationSettlementMode;
  commissionPercent: number;
  origin?: string;
}): { inviteUrl: string; messageText: string } {
  const cleanOrigin = (params.origin || 'https://timeto.ir').replace(/\/+$/, '');
  const slugPart = encodeURIComponent(params.hostBusinessSlug || '');
  const inviteUrl = `${cleanOrigin}/login?role=BUSINESS_OWNER${
    slugPart ? `&inviteHost=${slugPart}` : ''
  }`;
  const settlementText =
    params.settlementMode === 'HOST_SALON_PAYOUT'
      ? `تسویه درصدی از طریق حساب مجموعه (${Math.max(0, Math.min(100, Math.round(params.commissionPercent || 0)))}٪ سهم مجموعه)`
      : 'تسویه مستقل به حساب شخصی شما';
  const greetingName = params.specialistName.trim() || 'همکار گرامی';
  const messageText = `سلام ${greetingName} عزیز،\n«${params.hostBusinessName}» شما را به عنوان متخصص همکار (با پنل و تقویم مستقل) در تایم‌تو دعوت کرده است.\nمدل تسویه پیشنهادی: ${settlementText}\nبرای تایید دعوت و اتصال پروفایل وارد لینک زیر شوید:\n${inviteUrl}`;
  return { inviteUrl, messageText };
}

/**
 * اعمال قاعده «رضایت متخصص» برای تغییرات مالی روی همکاری فعال:
 * - اگر همکاری ACTIVE است و مدیر بخواهد تسویه را به حساب مجموعه تغییر دهد یا درصد سهم مجموعه را افزایش دهد،
 *   تغییر به صورت یک‌طرفه اعمال نمی‌شود و به عنوان pendingSettlementProposal برای تایید خود متخصص ثبت می‌گردد.
 * - کاهش درصد یا تغییر به تسویه مستقل (به نفع متخصص) یا ویرایش قبل از تایید دعوت، فوراً اعمال می‌شود.
 */
export function resolveAffiliationFinancialUpdate(params: {
  current: Pick<
    BusinessSpecialistAffiliation,
    'status' | 'settlementMode' | 'commissionPercent' | 'pendingSettlementProposal'
  >;
  nextSettlementMode: AffiliationSettlementMode;
  nextCommissionPercent: number;
  nowIso?: string;
}): {
  requiresSpecialistConsent: boolean;
  settlementMode: AffiliationSettlementMode;
  commissionPercent: number;
  pendingSettlementProposal: AffiliationSettlementProposal | null;
} {
  const normalizedNextMode: AffiliationSettlementMode =
    params.nextSettlementMode === 'HOST_SALON_PAYOUT'
      ? 'HOST_SALON_PAYOUT'
      : 'INDEPENDENT_PAYOUT';
  const normalizedNextPct =
    normalizedNextMode === 'HOST_SALON_PAYOUT'
      ? Math.max(0, Math.min(100, Math.round(Number(params.nextCommissionPercent) || 0)))
      : 0;
  const curMode = params.current.settlementMode;
  const curPct =
    curMode === 'HOST_SALON_PAYOUT'
      ? Math.max(0, Math.min(100, Math.round(Number(params.current.commissionPercent) || 0)))
      : 0;

  // بدون تغییر واقعی
  if (normalizedNextMode === curMode && normalizedNextPct === curPct) {
    return {
      requiresSpecialistConsent: false,
      settlementMode: curMode,
      commissionPercent: curPct,
      pendingSettlementProposal: null,
    };
  }

  const increasesHostShare =
    (curMode === 'INDEPENDENT_PAYOUT' &&
      normalizedNextMode === 'HOST_SALON_PAYOUT') ||
    (curMode === 'HOST_SALON_PAYOUT' &&
      normalizedNextMode === 'HOST_SALON_PAYOUT' &&
      normalizedNextPct > curPct);

  if (params.current.status === 'ACTIVE' && increasesHostShare) {
    return {
      requiresSpecialistConsent: true,
      settlementMode: curMode,
      commissionPercent: curPct,
      pendingSettlementProposal: {
        settlementMode: normalizedNextMode,
        commissionPercent: normalizedNextPct,
        requestedAtIso: params.nowIso || new Date().toISOString(),
      },
    };
  }

  return {
    requiresSpecialistConsent: false,
    settlementMode: normalizedNextMode,
    commissionPercent: normalizedNextPct,
    pendingSettlementProposal: null,
  };
}

/**
 * تصمیم متخصص درباره پیشنهاد تغییر شرایط تسویه
 */
export function resolveSettlementProposalDecision(params: {
  current: Pick<
    BusinessSpecialistAffiliation,
    'settlementMode' | 'commissionPercent' | 'pendingSettlementProposal'
  >;
  decision: 'APPROVE_SETTLEMENT' | 'REJECT_SETTLEMENT';
}): {
  settlementMode: AffiliationSettlementMode;
  commissionPercent: number;
  pendingSettlementProposal: null;
} {
  const proposal = params.current.pendingSettlementProposal;
  if (params.decision === 'APPROVE_SETTLEMENT' && proposal) {
    const mode =
      proposal.settlementMode === 'HOST_SALON_PAYOUT'
        ? 'HOST_SALON_PAYOUT'
        : 'INDEPENDENT_PAYOUT';
    const pct =
      mode === 'HOST_SALON_PAYOUT'
        ? Math.max(0, Math.min(100, Math.round(Number(proposal.commissionPercent) || 0)))
        : 0;
    return {
      settlementMode: mode,
      commissionPercent: pct,
      pendingSettlementProposal: null,
    };
  }
  return {
    settlementMode: params.current.settlementMode,
    commissionPercent: params.current.commissionPercent,
    pendingSettlementProposal: null,
  };
}

export interface SpecialistSyncFinancialRow {
  specialistKey: string;
  specialistId: string;
  displayName: string;
  roleTitle: string;
  kind: 'INTERNAL' | 'AFFILIATED';
  settlementMode: AffiliationSettlementMode;
  commissionPercent: number;
  assignedLineSlugs: string[];
  totalAppointmentsCount: number;
  completedCount: number;
  upcomingCount: number;
  totalServiceVolumeToman: number;
  onlineDepositToman: number;
  inPersonCollectedToman: number;
  remainingInSalonToman: number;
  hostAccountDepositToman: number;
  specialistOwnDepositToman: number;
  estimatedHostCommissionToman: number;
}

/**
 * همگام‌سازی دقیق نوبت‌ها و اطلاعات مالی به تفکیک هر متخصص (پرسنل داخلی و متخصص مستقل متصل)
 * - تضمین می‌کند نوبت و مبلغ هر متخصص دقیقاً روی همان متخصص ثبت شود
 * - بیعانه‌های مستقل (INDEPENDENT_PAYOUT) از کیف پول سالن جدا می‌شوند تا تداخل حسابداری ایجاد نشود
 */
export function computeSpecialistFinancialSync(params: {
  hostBusinessId: string;
  hostBusinessSlug?: string;
  hostBusinessName?: string;
  appointments: AppointmentItem[];
  internalSpecialists: SpecialistItem[];
  affiliations: BusinessSpecialistAffiliation[];
  allBusinesses: BusinessItem[];
}): {
  rows: SpecialistSyncFinancialRow[];
  syncedAppointments: AppointmentItem[];
} {
  const {
    hostBusinessId,
    hostBusinessSlug,
    hostBusinessName,
    appointments,
    internalSpecialists,
    affiliations,
    allBusinesses,
  } = params;

  const activeAffs = (affiliations || []).filter(
    (a) => a.hostBusinessId === hostBusinessId && a.status === 'ACTIVE'
  );
  const affiliatedBizIds = new Set(
    activeAffs
      .map((a) => a.specialistBusinessId)
      .filter((id): id is string => Boolean(id))
  );

  const hostInternal = (internalSpecialists || []).filter(
    (sp) =>
      sp.businessId === hostBusinessId &&
      sp.isActive !== false &&
      (!sp.linkedSpecialistBusinessId ||
        !affiliatedBizIds.has(sp.linkedSpecialistBusinessId))
  );

  // نوبت‌های مرتبط با این مرکز: مستقیم سالن + نوبت‌های متصل به این سالن میزبان
  const syncedAppointments = (appointments || []).filter((apt) => {
    if (apt.status === AppointmentStatus.Cancelled) return false;
    const isDirectHost =
      apt.businessId === hostBusinessId ||
      (hostBusinessSlug && apt.businessSlug === hostBusinessSlug) ||
      (hostBusinessName && apt.businessName === hostBusinessName);
    const isAffiliatedAtHost =
      apt.hostBusinessId === hostBusinessId ||
      (apt.affiliationId && activeAffs.some((a) => a.id === apt.affiliationId));
    return Boolean(isDirectHost || isAffiliatedAtHost);
  });

  const rows: SpecialistSyncFinancialRow[] = [];

  const buildRowStats = (
    specApts: AppointmentItem[],
    kind: 'INTERNAL' | 'AFFILIATED',
    settlementMode: AffiliationSettlementMode,
    commissionPercent: number
  ) => {
    let completedCount = 0;
    let upcomingCount = 0;
    let totalServiceVolumeToman = 0;
    let onlineDepositToman = 0;
    let inPersonCollectedToman = 0;
    let remainingInSalonToman = 0;
    let hostAccountDepositToman = 0;
    let specialistOwnDepositToman = 0;
    let estimatedHostCommissionToman = 0;

    for (const apt of specApts) {
      if (apt.status === AppointmentStatus.Completed) {
        completedCount += 1;
      } else if (
        apt.status === AppointmentStatus.Confirmed ||
        apt.status === AppointmentStatus.Pending
      ) {
        upcomingCount += 1;
      }
      const price = Math.max(0, Number(apt.priceToman) || 0);
      const deposit = Math.max(0, Number(apt.depositPaidToman) || 0);
      const settledInPerson = apt.inPersonSettled
        ? Math.max(0, Number(apt.inPersonSettledAmountToman) || Math.max(0, price - deposit))
        : 0;
      const remaining = apt.inPersonSettled ? 0 : Math.max(0, price - deposit);

      totalServiceVolumeToman += price;
      onlineDepositToman += deposit;
      inPersonCollectedToman += settledInPerson;
      remainingInSalonToman += remaining;

      const isHostPayout =
        kind === 'INTERNAL' ||
        apt.settlementRecipientBusinessId === hostBusinessId ||
        (!apt.settlementRecipientBusinessId && settlementMode === 'HOST_SALON_PAYOUT');

      if (isHostPayout) {
        hostAccountDepositToman += deposit;
      } else {
        specialistOwnDepositToman += deposit;
      }

      if (kind === 'AFFILIATED') {
        const pct =
          apt.commissionPercentSnapshot !== undefined
            ? apt.commissionPercentSnapshot
            : settlementMode === 'HOST_SALON_PAYOUT'
              ? commissionPercent
              : 0;
        if (pct > 0) {
          estimatedHostCommissionToman += Math.round((price * pct) / 100);
        }
      }
    }

    return {
      totalAppointmentsCount: specApts.length,
      completedCount,
      upcomingCount,
      totalServiceVolumeToman,
      onlineDepositToman,
      inPersonCollectedToman,
      remainingInSalonToman,
      hostAccountDepositToman,
      specialistOwnDepositToman,
      estimatedHostCommissionToman,
    };
  };

  // ۱. متخصصان مستقل با همکاری فعال
  for (const aff of activeAffs) {
    const specBiz = aff.specialistBusinessId
      ? allBusinesses.find((b) => b.id === aff.specialistBusinessId)
      : undefined;
    const displayName = specBiz?.ownerName || specBiz?.name || aff.specialistName;
    const specApts = syncedAppointments.filter(
      (apt) =>
        (aff.specialistBusinessId && apt.businessId === aff.specialistBusinessId) ||
        apt.affiliationId === aff.id ||
        (apt.specialistId && apt.specialistId === `aff-spec-${aff.specialistBusinessId}`) ||
        (apt.specialistName &&
          displayName &&
          apt.specialistName.trim() === displayName.trim())
    );
    rows.push({
      specialistKey: `affiliated:${aff.specialistBusinessId || aff.id}`,
      specialistId: aff.specialistBusinessId || aff.id,
      displayName,
      roleTitle: aff.roleTitle || specBiz?.typeLabel || 'متخصص همکار مستقل',
      kind: 'AFFILIATED',
      settlementMode: aff.settlementMode,
      commissionPercent: aff.commissionPercent || 0,
      assignedLineSlugs: aff.allowedCategorySlugs || [],
      ...buildRowStats(
        specApts,
        'AFFILIATED',
        aff.settlementMode,
        aff.commissionPercent || 0
      ),
    });
  }

  // ۲. پرسنل داخلی سالن/کلینیک
  for (const sp of hostInternal) {
    const specApts = syncedAppointments.filter(
      (apt) =>
        apt.businessId === hostBusinessId &&
        (apt.specialistId === sp.id ||
          (apt.specialistName &&
            sp.fullName &&
            apt.specialistName.trim() === sp.fullName.trim()))
    );
    const assignedLineSlugs = (sp.specialties || []).map((item) => {
      if (isCustomServiceLineSlug(item)) return item;
      const preset = ALL_SERVICE_LINE_OPTIONS.find(
        (o) => o.categorySlug === item || o.label === item
      );
      return preset ? preset.categorySlug : item;
    });
    rows.push({
      specialistKey: `internal:${sp.id}`,
      specialistId: sp.id,
      displayName: sp.fullName,
      roleTitle: sp.roleTitle || 'متخصص داخلی مجموعه',
      kind: 'INTERNAL',
      settlementMode: 'HOST_SALON_PAYOUT',
      commissionPercent: 0,
      assignedLineSlugs,
      ...buildRowStats(specApts, 'INTERNAL', 'HOST_SALON_PAYOUT', 0),
    });
  }

  return { rows, syncedAppointments };
}


