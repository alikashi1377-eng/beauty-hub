import {
  BusinessItem,
  BusinessType,
  CategoryItem,
  ServiceItem,
} from '../types';
import {
  getLocalSeoGuideBySlug,
  LOCAL_SEO_GUIDES,
} from '../data/seoGuides';
import {
  BLOG_ARTICLES,
  getBlogArticleBySlug,
} from '../data/blogArticles';

export const SEO_DEFAULT_ORIGIN = 'https://timeto24.ir';
export const SEO_BRAND_TITLE = 'تایم تو (Timeto)';
export const SEO_DEFAULT_OG_IMAGE = '/pwa-512x512.png?v=6';

export interface SeoFaqEntry {
  q: string;
  a: string;
}

export interface SeoCityConfig {
  slug: string;
  nameFa: string;
  isPrimary: boolean;
  active: boolean;
  neighborhoods: string[];
}

export interface SeoServiceDiscoveryLink {
  categorySlug: string;
  label: string;
  shortLabel: string;
  href: string;
}

export const SEO_CITY_DIRECTORY: SeoCityConfig[] = [
  {
    slug: 'isfahan',
    nameFa: 'اصفهان',
    isPrimary: true,
    active: true,
    neighborhoods: [
      'مرداویج',
      'نظر',
      'چهارباغ بالا',
      'شیخ‌صدوق',
      'جلفا',
      'حکیم‌نظامی',
      'مشتاق',
      'سعادت‌آباد',
      'دروازه شیراز',
      'ملک‌شهر',
      'سپاهان‌شهر',
      'کاوه',
    ],
  },
  {
    slug: 'tehran',
    nameFa: 'تهران',
    isPrimary: false,
    active: true,
    neighborhoods: ['سعادت‌آباد', 'نیاوران', 'زعفرانیه', 'ونک', 'پاسداران'],
  },
  {
    slug: 'shiraz',
    nameFa: 'شیراز',
    isPrimary: false,
    active: true,
    neighborhoods: ['معالی‌آباد', 'قدوسی', 'عفیف‌آباد', 'ستارخان'],
  },
  {
    slug: 'mashhad',
    nameFa: 'مشهد',
    isPrimary: false,
    active: true,
    neighborhoods: ['احمدآباد', 'سجاد', 'وکیل‌آباد', 'هاشمیه'],
  },
];

export const SEO_SERVICE_DISCOVERY_LINKS: SeoServiceDiscoveryLink[] = [
  {
    categorySlug: 'laser-hair-removal',
    label: 'رزرو آنلاین لیزر موهای زائد در اصفهان',
    shortLabel: 'لیزر موهای زائد اصفهان',
    href: '/search?category=laser-hair-removal',
  },
  {
    categorySlug: 'hair-color',
    label: 'بهترین سالن مو، رنگ و بالیاژ اصفهان',
    shortLabel: 'مو و رنگ در اصفهان',
    href: '/search?category=hair-color',
  },
  {
    categorySlug: 'nails',
    label: 'کاشت، لمینت و ژلیش ناخن در اصفهان',
    shortLabel: 'کاشت و طراحی ناخن',
    href: '/search?category=nails',
  },
  {
    categorySlug: 'bridal',
    label: 'سالن تخصصی عروس و میکاپ VIP اصفهان',
    shortLabel: 'میکاپ و شینیون عروس',
    href: '/search?category=bridal',
  },
  {
    categorySlug: 'skincare-facial',
    label: 'فیشیال و پاکسازی تخصصی پوست در اصفهان',
    shortLabel: 'پوست و فیشیال اصفهان',
    href: '/search?category=skincare-facial',
  },
  {
    categorySlug: 'brows-lashes',
    label: 'لیفت، لمینت و اکستنشن مژه و ابرو اصفهان',
    shortLabel: 'ابرو و مژه اصفهان',
    href: '/search?category=brows-lashes',
  },
  {
    categorySlug: 'men-barbershop',
    label: 'رزرو آرایشگاه مردانه و گریم داماد اصفهان',
    shortLabel: 'آرایشگاه مردانه اصفهان',
    href: '/search?category=men-barbershop',
  },
  {
    categorySlug: 'makeup',
    label: 'آرایش و میکاپ محفلی در اصفهان',
    shortLabel: 'آرایش و میکاپ اصفهان',
    href: '/search?category=makeup',
  },
  {
    categorySlug: 'massage-spa',
    label: 'ماساژ و اسپا تخصصی در اصفهان',
    shortLabel: 'ماساژ و مراقبت بدن',
    href: '/search?category=massage-spa',
  },
];

export const HOME_SEO_FAQS: SeoFaqEntry[] = [
  {
    q: 'آیا تعرفه‌های درج‌شده در پروفایل سالن‌های زیبایی تایم تو واقعی و شفاف است؟',
    a: 'بله؛ تمامی سالن‌های زیبایی، مراکز لیزر و متخصصان مستقل در تایم تو (Timeto) قیمت پایه هر خدمت به تومان، مدت زمان انجام کار و درصد بیعانه را پیش از رزرو به‌صورت شفاف نمایش می‌دهند.',
  },
  {
    q: 'رزرو آنلاین نوبت در سالن‌های زیبایی از طریق تایم تو چگونه انجام می‌شود؟',
    a: 'کافی است شهر، خدمت یا محله دلخواه خود را انتخاب و جست‌وجو کنید، نظرات واقعی مراجعان و نمونه‌کارها را مقایسه نمایید و با انتخاب متخصص، روز و ساعت خالی، نوبت خود را در کمتر از یک دقیقه ثبت کنید.',
  },
  {
    q: 'بیعانه آنلاین چقدر امن است و در صورت لغو نوبت چه اتفاقی می‌افتد؟',
    a: 'پرداخت بیعانه از طریق درگاه بانکی امن انجام می‌شود و مبلغ نزد سامانه امانت می‌ماند. قوانین لغو و مهلت تغییر زمان در صفحه هر سالن مشخص است و در صورت لغو در بازه مجاز، مبلغ مطابق قانون بازگشت داده می‌شود.',
  },
  {
    q: 'چگونه نوبت رزروشده خود را پیگیری یا لغو کنم؟',
    a: 'در بخش «نوبت‌ها» پس از ورود با شماره موبایل می‌توانید وضعیت تایید نوبت، آدرس دقیق سالن روی نقشه، کد رهگیری و گزینه لغو یا هماهنگی نوبت را مشاهده کنید.',
  },
  {
    q: 'چطور می‌توانم سالن زیبایی یا پروفایل متخصص مستقل خود را در تایم تو ثبت کنم؟',
    a: 'از طریق دکمه «ثبت کسب‌وکار» تنها با شماره موبایل ثبت‌نام کنید و بلافاصله وارد پیشخوان مدیریت شوید؛ پروفایل شما به‌صورت خودکار برای جست‌وجوی گوگل بهینه می‌شود و لینک اختصاصی رزرو آنلاین دریافت می‌کنید.',
  },
];

export interface PageSeoMetadata {
  title: string;
  description: string;
  canonicalPath: string;
  robots: 'index, follow' | 'noindex, nofollow';
  ogType: 'website' | 'profile' | 'article';
  ogImage: string;
  jsonLd: Record<string, unknown>[];
}

export interface ResolveSeoInput {
  pathname: string;
  search?: string;
  baseUrl?: string;
  businesses?: BusinessItem[];
  services?: ServiceItem[];
  categories?: CategoryItem[];
}

const PRIVATE_ROUTE_PREFIXES = [
  '/app',
  '/admin',
  '/me',
  '/booking',
  '/login',
  '/business',
];

const RESERVED_PUBLIC_ROOTS = new Set([
  '',
  'intro',
  'blog',
  'search',
  'categories',
  'pricing',
  'about',
  'help',
  'guides',
  'salon',
  'pro',
  't',
  'app',
  'admin',
  'me',
  'booking',
  'login',
  'business',
]);

const PERSIAN_DAY_TO_SCHEMA: Record<string, string> = {
  شنبه: 'Saturday',
  یکشنبه: 'Sunday',
  دوشنبه: 'Monday',
  'سه‌شنبه': 'Tuesday',
  'سه شنبه': 'Tuesday',
  چهارشنبه: 'Wednesday',
  'پنج‌شنبه': 'Thursday',
  پنجشنبه: 'Thursday',
  'پنج شنبه': 'Thursday',
  جمعه: 'Friday',
};

const SCHEMA_DAY_NAMES = [
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
] as const;

export function normalizeBaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return SEO_DEFAULT_ORIGIN;
  return trimmed.replace(/\/+$/, '');
}

export function resolveAbsoluteUrl(baseUrl: string, pathOrUrl: string): string {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const target = (pathOrUrl || '/').trim();
  if (/^https?:\/\//i.test(target)) {
    return target;
  }
  const normalizedPath = target.startsWith('/') ? target : `/${target}`;
  return `${cleanBase}${normalizedPath}`;
}

export function resolvePublicBusinessCanonicalPath(
  business: Pick<BusinessItem, 'slug' | 'type'>
): string {
  const cleanSlug = encodeURIComponent(business.slug.trim());
  if (business.type === BusinessType.IndependentSpecialist) {
    return `/pro/${cleanSlug}`;
  }
  return `/salon/${cleanSlug}`;
}

export function isIndexablePublicBusiness(
  business: Partial<BusinessItem> | null | undefined
): business is BusinessItem {
  if (!business || !business.slug?.trim()) return false;
  if (business.isSampleShowcase) return false;
  if (business.approvalStatus && business.approvalStatus !== 'APPROVED') {
    return false;
  }
  return true;
}

export function getActiveSeoCities(businesses: BusinessItem[] = []): SeoCityConfig[] {
  const liveCityNames = new Set(
    businesses
      .filter((b) => isIndexablePublicBusiness(b))
      .map((b) => (b.city || '').trim())
      .filter(Boolean)
  );
  return SEO_CITY_DIRECTORY.filter(
    (c) => c.active || c.isPrimary || liveCityNames.has(c.nameFa)
  );
}

function buildOrganizationSchema(baseUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SEO_BRAND_TITLE,
    alternateName: ['Timeto', 'تایم تو'],
    url: normalizeBaseUrl(baseUrl),
    logo: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
    sameAs: ['https://www.instagram.com/timeto24_app'],
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+98-913-820-1042',
      contactType: 'customer support',
      areaServed: 'IR',
      availableLanguage: ['fa'],
    },
  };
}

function buildWebSiteSchema(baseUrl: string): Record<string, unknown> {
  const cleanBase = normalizeBaseUrl(baseUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SEO_BRAND_TITLE,
    url: cleanBase,
    inLanguage: 'fa-IR',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${cleanBase}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

function buildWebApplicationSchema(baseUrl: string): Record<string, unknown> {
  const cleanBase = normalizeBaseUrl(baseUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: SEO_BRAND_TITLE,
    url: cleanBase,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Any',
    inLanguage: 'fa-IR',
    description:
      'سامانه هوشمند رزرو آنلاین سالن‌های زیبایی، مراکز لیزر، آرایشگاه‌های مردانه و متخصصان مستقل با تعرفه شفاف و پیامک یادآوری خودکار.',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'IRR',
    },
  };
}

function buildFaqSchema(faqs: SeoFaqEntry[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

function buildBreadcrumbSchema(
  baseUrl: string,
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: resolveAbsoluteUrl(baseUrl, item.path),
    })),
  };
}

function buildBusinessJsonLd(
  business: BusinessItem,
  bizServices: ServiceItem[],
  baseUrl: string
): Record<string, unknown>[] {
  const canonicalPath = resolvePublicBusinessCanonicalPath(business);
  const fullUrl = resolveAbsoluteUrl(baseUrl, canonicalPath);
  const activeServices = bizServices.filter((s) => s.isActive !== false);

  const normalizeSchemaTime = (raw: string) =>
    raw
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .trim();

  const openingHoursSpecification = (business.workingHours || [])
    .filter((h) => h.isOpen && h.openTime && h.closeTime)
    .map((h, idx) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek:
        PERSIAN_DAY_TO_SCHEMA[(h.dayName || '').trim()] ||
        SCHEMA_DAY_NAMES[idx] ||
        'Saturday',
      opens: normalizeSchemaTime(h.openTime),
      closes: normalizeSchemaTime(h.closeTime),
    }));

  const businessNode: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    name: business.name,
    url: fullUrl,
    image: resolveAbsoluteUrl(
      baseUrl,
      business.coverUrl || business.avatarUrl || SEO_DEFAULT_OG_IMAGE
    ),
    description:
      business.shortDescription?.trim() ||
      business.aboutText?.trim() ||
      `رزرو آنلاین نوبت در ${business.name} (${business.city || 'اصفهان'}) از طریق تایم تو`,
    address: {
      '@type': 'PostalAddress',
      streetAddress:
        business.address?.trim() ||
        [business.city || 'اصفهان', business.neighborhood].filter(Boolean).join('، '),
      addressLocality: business.city || 'اصفهان',
      addressCountry: 'IR',
    },
    priceRange: '$$',
  };

  if (business.phoneDisplay?.trim()) {
    businessNode.telephone = business.phoneDisplay.trim();
  }

  if (
    typeof business.mapLat === 'number' &&
    typeof business.mapLng === 'number' &&
    Number.isFinite(business.mapLat) &&
    Number.isFinite(business.mapLng)
  ) {
    businessNode.geo = {
      '@type': 'GeoCoordinates',
      latitude: business.mapLat,
      longitude: business.mapLng,
    };
  }

  if ((business.reviewCount || 0) > 0 && (business.rating || 0) > 0) {
    businessNode.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(business.rating.toFixed(1)),
      reviewCount: business.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (openingHoursSpecification.length > 0) {
    businessNode.openingHoursSpecification = openingHoursSpecification;
  }

  if (activeServices.length > 0) {
    businessNode.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: `خدمات و تعرفه‌های ${business.name}`,
      itemListElement: activeServices.slice(0, 20).map((srv) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: srv.title,
          description: srv.description || undefined,
        },
        price: String(Math.round((srv.priceToman || 0) * 10)),
        priceCurrency: 'IRR',
      })),
    };
  }

  const breadcrumbs = buildBreadcrumbSchema(baseUrl, [
    { name: 'صفحه اصلی تایم تو', path: '/' },
    { name: `سالن‌های زیبایی ${business.city || 'اصفهان'}`, path: '/search' },
    { name: business.name, path: canonicalPath },
  ]);

  return [businessNode, breadcrumbs];
}

function isPrivatePathname(pathname: string): boolean {
  return PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function extractBusinessSlugFromPathname(pathname: string): string | null {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length === 2 && (parts[0] === 'salon' || parts[0] === 'pro' || parts[0] === 't')) {
    try {
      return decodeURIComponent(parts[1]);
    } catch {
      return parts[1];
    }
  }
  if (parts.length === 1 && !RESERVED_PUBLIC_ROOTS.has(parts[0].toLowerCase())) {
    try {
      return decodeURIComponent(parts[0]);
    } catch {
      return parts[0];
    }
  }
  return null;
}

export function buildPageSeoMetadata(input: ResolveSeoInput): PageSeoMetadata {
  const baseUrl = normalizeBaseUrl(input.baseUrl);
  const rawPath = (input.pathname || '/').trim();
  const pathname = rawPath === '/' ? '/' : rawPath.replace(/\/+$/, '');
  const searchParams = new URLSearchParams(input.search || '');
  const businesses = input.businesses || [];
  const services = input.services || [];
  const categories = input.categories || [];

  // ۱. مسیرهای خصوصی و پنل‌ها — همیشه noindex تا بودجه خزش گوگل هدر نرود
  if (isPrivatePathname(pathname)) {
    let privateTitle = 'پنل کاربری | تایم تو (Timeto)';
    if (pathname.startsWith('/app')) {
      privateTitle = 'پیشخوان مدیریت کسب‌وکار | تایم تو (Timeto)';
    } else if (pathname.startsWith('/admin')) {
      privateTitle = 'کنسول مدیریت پلتفرم | تایم تو';
    } else if (pathname.startsWith('/booking')) {
      privateTitle = 'رزرو آنلاین نوبت | تایم تو (Timeto)';
    } else if (pathname.startsWith('/me')) {
      privateTitle = 'حساب کاربری و نوبت‌های من | تایم تو';
    } else if (pathname.startsWith('/login')) {
      privateTitle = 'ورود و ثبت‌نام | تایم تو (Timeto)';
    } else if (pathname.startsWith('/business')) {
      privateTitle = 'ثبت سالن زیبایی و متخصص مستقل | تایم تو';
    }
    return {
      title: privateTitle,
      description:
        'مدیریت آنلاین نوبت‌ها، تقویم و حساب کاربری در پلتفرم رزرو زیبایی تایم تو (Timeto).',
      canonicalPath: pathname,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [],
    };
  }

  // ۲. صفحه اصلی
  if (pathname === '/' || pathname === '/intro') {
    return {
      title: 'تایم تو (Timeto) | رزرو آنلاین سالن زیبایی، لیزر و متخصصان در ایران',
      description:
        'مقایسه بهترین سالن‌های زیبایی، مراکز لیزر، آرایشگاه‌های مردانه و متخصصان مستقل در اصفهان، تهران، شیراز، مشهد و سراسر ایران با تعرفه شفاف، نظرات واقعی مشتریان و رزرو آنلاین آنی.',
      canonicalPath: '/',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [
        buildOrganizationSchema(baseUrl),
        buildWebSiteSchema(baseUrl),
        buildWebApplicationSchema(baseUrl),
        buildFaqSchema(HOME_SEO_FAQS),
      ],
    };
  }

  // ۲.۵. صفحه آشنایی با تایم تو (ویژه مشتریان و صاحبان کسب‌وکار)
  if (pathname === '/for-business' || pathname === '/why-timeto') {
    return {
      title: 'چرا تایم تو؟ راهنمای سریع برای مشتریان و صاحبان کسب‌وکار',
      description:
        'ببینید تایم تو چطور برای مشتریان رزرو ۲۴ ساعته نزدیک‌ترین و بهترین سالن‌ها را ساده می‌کند و برای صاحبان کسب‌وکار با بیعانه آنلاین، پیامک یادآوری، کد تخفیف هوشمند، باشگاه مشتریان و مدیریت ورکشاپ نظم و آرامش می‌سازد.',
      canonicalPath: '/for-business',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [buildOrganizationSchema(baseUrl)],
    };
  }

  // ۳. صفحه جست‌وجو (پویا بر اساس دسته‌بندی و محله/عبارت)
  if (pathname === '/search') {
    const catSlug = (searchParams.get('category') || '').trim();
    const q = (searchParams.get('q') || '').trim();
    const neighborhood = (searchParams.get('neighborhood') || '').trim();
    const matchedCat =
      catSlug && catSlug !== 'ALL'
        ? categories.find((c) => c.slug === catSlug) ||
          SEO_SERVICE_DISCOVERY_LINKS.find((l) => l.categorySlug === catSlug)
        : null;

    const catTitle =
      matchedCat && 'title' in matchedCat
        ? matchedCat.title
        : matchedCat && 'shortLabel' in matchedCat
          ? matchedCat.shortLabel
          : '';

    const cityParam = (searchParams.get('city') || '').trim();
    const cityLabel = cityParam && cityParam !== 'ALL' ? cityParam : '';
    const areaLabel = neighborhood || q;
    let title = cityLabel
      ? `جست‌وجوی سالن‌های زیبایی و متخصصان ${cityLabel} | تایم تو`
      : 'جست‌وجوی سالن‌های زیبایی و متخصصان در سراسر ایران | تایم تو';
    let description = cityLabel
      ? `فهرست بهترین سالن‌های زیبایی، مراکز لیزر و متخصصان ${cityLabel} با امکان فیلتر بر اساس محله، امتیاز کاربران، تعرفه خدمات و رزرو آنلاین نوبت.`
      : 'فهرست بهترین سالن‌های زیبایی، مراکز لیزر و متخصصان در اصفهان، تهران، شیراز، مشهد و سراسر ایران با فیلتر شهر، محله، امتیاز و رزرو آنلاین نوبت.';
    let canonicalPath = '/search';
    const canonicalParams = new URLSearchParams();
    if (catSlug && catSlug !== 'ALL') canonicalParams.set('category', catSlug);
    if (cityLabel) canonicalParams.set('city', cityLabel);
    if (canonicalParams.toString()) {
      canonicalPath = `/search?${canonicalParams.toString()}`;
    }

    const locationSuffix = cityLabel ? ` ${cityLabel}` : '';
    if (catTitle && areaLabel) {
      title = `${catTitle} در ${areaLabel}${locationSuffix} | رزرو آنلاین — تایم تو`;
      description = `مشاهده و رزرو آنلاین بهترین مراکز ${catTitle} در محدوده ${areaLabel}${locationSuffix} با مقایسه قیمت‌ها، نمونه‌کارها و نظرات واقعی مشتریان.`;
    } else if (catTitle) {
      title = cityLabel
        ? `${catTitle} در ${cityLabel} | مقایسه تعرفه و رزرو آنلاین — تایم تو`
        : `${catTitle} | مقایسه تعرفه و رزرو آنلاین — تایم تو`;
      description = `بهترین سالن‌ها و متخصصان ${catTitle}${cityLabel ? ` در ${cityLabel}` : ' در سراسر ایران'} را بر اساس امتیاز، محله و قیمت مقایسه کنید و نوبت آنلاین بگیرید.`;
    } else if (areaLabel) {
      title = `سالن‌های زیبایی و متخصصان ${areaLabel}${locationSuffix} | تایم تو`;
      description = `لیست برترین سالن‌های زیبایی، آرایشگاه‌ها و مراکز تخصصی در ${areaLabel}${locationSuffix} با رزرو اینترنتی سریع و شفاف.`;
    }

    return {
      title,
      description,
      canonicalPath,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [
        buildBreadcrumbSchema(baseUrl, [
          { name: 'صفحه اصلی تایم تو', path: '/' },
          { name: catTitle || 'جست‌وجوی سالن‌ها و متخصصان', path: canonicalPath },
        ]),
      ],
    };
  }

  // ۴. صفحه دسته‌بندی خدمات
  if (pathname === '/categories') {
    return {
      title: 'دسته‌بندی خدمات زیبایی و مراقبت فردی | تایم تو',
      description:
        'انتخاب از بین تمامی خدمات زیبایی در سراسر ایران: لیزر موهای زائد، مو و رنگ، کاشت ناخن، پوست و فیشیال، ابرو و مژه، میکاپ عروس و پیرایش مردانه با رزرو آنلاین.',
      canonicalPath: '/categories',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [
        buildBreadcrumbSchema(baseUrl, [
          { name: 'صفحه اصلی تایم تو', path: '/' },
          { name: 'دسته‌بندی خدمات زیبایی', path: '/categories' },
        ]),
      ],
    };
  }

  // ۵. تعرفه‌ها و ثبت سالن
  if (pathname === '/pricing') {
    return {
      title: 'ثبت سالن زیبایی و تعرفه پلن‌های مدیریت نوبت | تایم تو',
      description:
        'ثبت‌نام رایگان سالن زیبایی، کلینیک و متخصص مستقل در تایم تو با تقویم هوشمند، پیامک یادآوری خودکار، دریافت بیعانه آنلاین و تسویه هفتگی شبا.',
      canonicalPath: '/pricing',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'پنل مدیریت سالن زیبایی تایم تو (Timeto)',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web, Android, iOS',
          description:
            'نرم‌افزار نوبت‌دهی آنلاین، باشگاه مشتریان و مدیریت مالی سالن‌های زیبایی و متخصصان مستقل.',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'IRR',
          },
        },
        buildBreadcrumbSchema(baseUrl, [
          { name: 'صفحه اصلی تایم تو', path: '/' },
          { name: 'تعرفه‌ها و ثبت کسب‌وکار', path: '/pricing' },
        ]),
      ],
    };
  }

  // ۶. درباره ما
  if (pathname === '/about') {
    return {
      title: 'درباره تایم تو (Timeto) | سامانه هوشمند رزرو زیبایی',
      description:
        'آشنایی با ماموریت تایم تو در شفاف‌سازی تعرفه‌ها، رزرو آنلاین سریع و هوشمندسازی مدیریت سالن‌های زیبایی و متخصصان اصفهان و ایران.',
      canonicalPath: '/about',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [
        buildOrganizationSchema(baseUrl),
        buildBreadcrumbSchema(baseUrl, [
          { name: 'صفحه اصلی تایم تو', path: '/' },
          { name: 'درباره ما', path: '/about' },
        ]),
      ],
    };
  }

  // ۷. راهنما و پشتیبانی
  if (pathname === '/help') {
    return {
      title: 'راهنمای رزرو آنلاین، قوانین بیعانه و پشتیبانی | تایم تو',
      description:
        'پاسخ به سوالات متداول درباره رزرو آنلاین نوبت، پرداخت و استرداد بیعانه، لغو نوبت و نحوه ثبت‌نام و فعال‌سازی پنل سالن در تایم تو.',
      canonicalPath: '/help',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [
        buildFaqSchema(HOME_SEO_FAQS),
        buildBreadcrumbSchema(baseUrl, [
          { name: 'صفحه اصلی تایم تو', path: '/' },
          { name: 'راهنما و پشتیبانی', path: '/help' },
        ]),
      ],
    };
  }

  // ۷.۴ وبلاگ سئوشده تایم تو (/blog و /blog/:slug)
  if (pathname === '/blog') {
    return {
      title: 'وبلاگ و مجله تخصصی تایم تو | رشد سالن زیبایی و راهنمای مشتریان',
      description:
        'مقالات کاربردی و سئوشده برای مدیران سالن‌های زیبایی، متخصصان مستقل و مشتریان: کاهش کنسلی نوبت، جذب مشتری از اینستاگرام و راهنمای انتخاب مراکز استاندارد.',
      canonicalPath: '/blog',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, '/assets/beauty/salon-women-1.webp'),
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: 'وبلاگ و مجله تخصصی تایم تو',
          description:
            'مقالات تخصصی مدیریت و رشد سالن‌های زیبایی، رزرو آنلاین نوبت و راهنمای مراقبت و انتخاب مراکز استاندارد.',
          url: resolveAbsoluteUrl(baseUrl, '/blog'),
          inLanguage: 'fa-IR',
          publisher: {
            '@type': 'Organization',
            name: SEO_BRAND_TITLE,
            logo: {
              '@type': 'ImageObject',
              url: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
            },
          },
          blogPost: BLOG_ARTICLES.map((article) => ({
            '@type': 'BlogPosting',
            headline: article.title,
            url: resolveAbsoluteUrl(
              baseUrl,
              `/blog/${encodeURIComponent(article.slug)}`
            ),
            datePublished: article.publishedIso,
            dateModified: article.updatedIso,
            image: resolveAbsoluteUrl(baseUrl, article.coverImage),
          })),
        },
        buildBreadcrumbSchema(baseUrl, [
          { name: 'صفحه اصلی تایم تو', path: '/' },
          { name: 'وبلاگ تایم تو', path: '/blog' },
        ]),
      ],
    };
  }

  if (pathname.startsWith('/blog/')) {
    const blogSlug = pathname.slice('/blog/'.length);
    const article = getBlogArticleBySlug(blogSlug);
    if (article) {
      const canonicalPath = `/blog/${encodeURIComponent(article.slug)}`;
      const jsonLd: Record<string, unknown>[] = [
        {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: article.title,
          description: article.metaDescription,
          image: [resolveAbsoluteUrl(baseUrl, article.coverImage)],
          keywords: article.keywords.join(', '),
          articleSection: article.categoryLabel,
          inLanguage: 'fa-IR',
          datePublished: article.publishedIso,
          dateModified: article.updatedIso,
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': resolveAbsoluteUrl(baseUrl, canonicalPath),
          },
          author: {
            '@type': 'Person',
            name: article.authorName,
          },
          publisher: {
            '@type': 'Organization',
            name: SEO_BRAND_TITLE,
            logo: {
              '@type': 'ImageObject',
              url: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
            },
          },
        },
        buildBreadcrumbSchema(baseUrl, [
          { name: 'صفحه اصلی تایم تو', path: '/' },
          { name: 'وبلاگ تایم تو', path: '/blog' },
          { name: article.shortTitle, path: canonicalPath },
        ]),
      ];

      if (article.faqs.length > 0) {
        jsonLd.push(
          buildFaqSchema(
            article.faqs.map((faq) => ({ q: faq.question, a: faq.answer }))
          )
        );
      }

      return {
        title: article.metaTitle,
        description: article.metaDescription,
        canonicalPath,
        robots: 'index, follow',
        ogType: 'article',
        ogImage: resolveAbsoluteUrl(baseUrl, article.coverImage),
        jsonLd,
      };
    }

    return {
      title: 'مقاله مورد نظر یافت نشد | وبلاگ تایم تو',
      description:
        'فهرست مقالات تخصصی رشد سالن‌های زیبایی و راهنمای انتخاب خدمات در وبلاگ تایم تو.',
      canonicalPath: '/blog',
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [],
    };
  }

  // ۷.۵ راهنمای هزینه‌ها و انتخاب سالن (/guides و /guides/:slug)
  if (pathname === '/guides') {
    return {
      title: 'راهنمای هزینه خدمات زیبایی و انتخاب سالن در اصفهان (۱۴۰۵) | تایم تو',
      description:
        'برآورد واقعی هزینه لیزر موهای زائد، کراتین و بالیاژ، کاشت ناخن و میکاپ عروس در اصفهان (۱۴۰۵) به‌همراه چک‌لیست مراقبت قبل و بعد و لینک رزرو مستقیم.',
      canonicalPath: '/guides',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'راهنمای هزینه و انتخاب خدمات زیبایی در اصفهان',
          url: resolveAbsoluteUrl(baseUrl, '/guides'),
          inLanguage: 'fa-IR',
        },
        buildBreadcrumbSchema(baseUrl, [
          { name: 'صفحه اصلی تایم تو', path: '/' },
          { name: 'راهنمای هزینه‌ها و انتخاب سالن', path: '/guides' },
        ]),
      ],
    };
  }

  if (pathname.startsWith('/guides/')) {
    const guideSlug = pathname.slice('/guides/'.length);
    const guide = getLocalSeoGuideBySlug(guideSlug);
    if (guide) {
      const canonicalPath = `/guides/${encodeURIComponent(guide.slug)}`;
      return {
        title: guide.metaTitle,
        description: guide.metaDescription,
        canonicalPath,
        robots: 'index, follow',
        ogType: 'website',
        ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: guide.title,
            description: guide.metaDescription,
            inLanguage: 'fa-IR',
            datePublished: guide.updatedIso,
            dateModified: guide.updatedIso,
            mainEntityOfPage: resolveAbsoluteUrl(baseUrl, canonicalPath),
            author: {
              '@type': 'Organization',
              name: SEO_BRAND_TITLE,
              url: normalizeBaseUrl(baseUrl),
            },
            publisher: {
              '@type': 'Organization',
              name: SEO_BRAND_TITLE,
              logo: {
                '@type': 'ImageObject',
                url: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
              },
            },
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: 'صفحه اصلی تایم تو', path: '/' },
            { name: 'راهنمای هزینه‌ها و انتخاب سالن', path: '/guides' },
            { name: guide.shortTitle, path: canonicalPath },
          ]),
        ],
      };
    }
    return {
      title: 'راهنمای مورد نظر یافت نشد | تایم تو',
      description: 'فهرست راهنماهای هزینه و انتخاب سالن در اصفهان را در تایم تو مشاهده کنید.',
      canonicalPath: '/guides',
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [],
    };
  }

  // ۸. پروفایل عمومی سالن یا متخصص (/salon/:slug, /pro/:slug, /t/:slug, /:slug)
  const slugCandidate = extractBusinessSlugFromPathname(pathname);
  if (slugCandidate) {
    const matchedBiz = businesses.find(
      (b) => b.slug?.toLowerCase() === slugCandidate.toLowerCase()
    );
    if (matchedBiz && isIndexablePublicBusiness(matchedBiz)) {
      const canonicalPath = resolvePublicBusinessCanonicalPath(matchedBiz);
      const bizServices = services.filter(
        (s) =>
          (s.businessId === matchedBiz.id || s.businessId === matchedBiz.slug) &&
          s.isActive !== false
      );
      const cityArea = [matchedBiz.city || 'اصفهان', matchedBiz.neighborhood]
        .filter(Boolean)
        .join('، ');
      const topServiceNames = bizServices
        .slice(0, 3)
        .map((s) => s.title)
        .join('، ');
      const descBase =
        matchedBiz.shortDescription?.trim() ||
        `رزرو آنلاین نوبت در ${matchedBiz.name} (${cityArea})${
          topServiceNames ? ` — خدمات: ${topServiceNames}` : ''
        } با تعرفه شفاف و تایید سریع در تایم تو.`;

      return {
        title: `${matchedBiz.name} (${matchedBiz.city || 'اصفهان'}) | رزرو آنلاین نوبت — تایم تو`,
        description: descBase.slice(0, 160),
        canonicalPath,
        robots: 'index, follow',
        ogType: 'profile',
        ogImage: resolveAbsoluteUrl(
          baseUrl,
          matchedBiz.coverUrl || matchedBiz.avatarUrl || SEO_DEFAULT_OG_IMAGE
        ),
        jsonLd: buildBusinessJsonLd(matchedBiz, bizServices, baseUrl),
      };
    }

    // اگر سالن هنوز تایید نشده یا پیدا نشد، ایندکس نشود تا Soft-404 نسازد
    return {
      title: 'پروفایل کسب‌وکار | تایم تو (Timeto)',
      description:
        'مشاهده خدمات، نمونه‌کارها و رزرو آنلاین نوبت در تایم تو (Timeto).',
      canonicalPath: pathname,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
      jsonLd: [],
    };
  }

  // سایر مسیرهای ناشناخته (404)
  return {
    title: 'صفحه مورد نظر یافت نشد | تایم تو (Timeto)',
    description:
      'صفحه درخواستی در تایم تو پیدا نشد. می‌توانید سالن‌ها و متخصصان را در بخش جست‌وجو مشاهده کنید.',
    canonicalPath: pathname,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: resolveAbsoluteUrl(baseUrl, SEO_DEFAULT_OG_IMAGE),
    jsonLd: [],
  };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export interface BuildSitemapInput {
  baseUrl?: string;
  businesses?: BusinessItem[];
  categories?: Array<Pick<CategoryItem, 'slug'>>;
  lastmodIso?: string;
}

export function buildSitemapXml(input: BuildSitemapInput = {}): string {
  const baseUrl = normalizeBaseUrl(input.baseUrl);
  const lastmod = (input.lastmodIso || new Date().toISOString()).slice(0, 10);
  const seen = new Set<string>();

  const entries: Array<{
    loc: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
    lastmod: string;
  }> = [];

  const pushEntry = (
    path: string,
    changefreq: 'daily' | 'weekly' | 'monthly',
    priority: string,
    customLastmod?: string
  ) => {
    const loc = resolveAbsoluteUrl(baseUrl, path);
    if (seen.has(loc)) return;
    seen.add(loc);
    entries.push({
      loc,
      changefreq,
      priority,
      lastmod: (customLastmod || lastmod).slice(0, 10),
    });
  };

  // صفحات اصلی عمومی
  pushEntry('/', 'daily', '1.0');
  pushEntry('/blog', 'weekly', '0.92');
  pushEntry('/search', 'daily', '0.9');
  pushEntry('/categories', 'weekly', '0.85');
  pushEntry('/guides', 'weekly', '0.85');
  pushEntry('/pricing', 'weekly', '0.8');
  pushEntry('/help', 'monthly', '0.7');
  pushEntry('/about', 'monthly', '0.6');

  // مقالات سئوشده وبلاگ تایم تو
  for (const article of BLOG_ARTICLES) {
    pushEntry(
      `/blog/${encodeURIComponent(article.slug)}`,
      'weekly',
      '0.86',
      article.updatedIso
    );
  }

  // راهنماهای هدفمند هزینه و انتخاب خدمات
  for (const guide of LOCAL_SEO_GUIDES) {
    pushEntry(`/guides/${encodeURIComponent(guide.slug)}`, 'monthly', '0.82', guide.updatedIso);
  }

  // دسته‌بندی‌های خدمات
  const categorySlugs =
    input.categories && input.categories.length > 0
      ? input.categories.map((c) => c.slug)
      : SEO_SERVICE_DISCOVERY_LINKS.map((l) => l.categorySlug);

  for (const slug of categorySlugs) {
    if (!slug?.trim()) continue;
    pushEntry(`/search?category=${encodeURIComponent(slug.trim())}`, 'daily', '0.8');
  }

  // تمام سالن‌ها و متخصصان تاییدشده و عمومی
  for (const biz of input.businesses || []) {
    if (!isIndexablePublicBusiness(biz)) continue;
    const canonicalPath = resolvePublicBusinessCanonicalPath(biz);
    pushEntry(canonicalPath, 'weekly', '0.85', lastmod);
  }

  const urlNodes = entries
    .map(
      (entry) =>
        `  <url>\n` +
        `    <loc>${escapeXml(entry.loc)}</loc>\n` +
        `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n` +
        `    <changefreq>${entry.changefreq}</changefreq>\n` +
        `    <priority>${entry.priority}</priority>\n` +
        `  </url>`
    )
    .join('\n');

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urlNodes}\n` +
    `</urlset>\n`
  );
}

export interface SeoNoscriptLink {
  label: string;
  href: string;
}

const DEFAULT_SEO_NOSCRIPT_LINKS: SeoNoscriptLink[] = [
  { label: 'جست‌وجوی سالن‌ها و متخصصان', href: '/search' },
  { label: 'دسته‌بندی خدمات زیبایی', href: '/categories' },
  { label: 'راهنمای هزینه خدمات', href: '/guides' },
  { label: 'وبلاگ و مجله زیبایی', href: '/blog' },
  { label: 'ثبت سالن و تعرفه‌ها', href: '/pricing' },
  { label: 'راهنما و پشتیبانی', href: '/help' },
  { label: 'درباره تایم تو', href: '/about' },
];

function buildCrawlableNoscriptBlock(
  meta: PageSeoMetadata,
  extraLinks: SeoNoscriptLink[] = []
): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const mergedLinks: SeoNoscriptLink[] = [];
  const seenHrefs = new Set<string>();
  for (const item of [...DEFAULT_SEO_NOSCRIPT_LINKS, ...extraLinks]) {
    const href = (item.href || '').trim();
    const label = (item.label || '').trim();
    if (!href || !label || seenHrefs.has(href)) continue;
    seenHrefs.add(href);
    mergedLinks.push({ label, href });
  }
  const navHtml = mergedLinks
    .map(
      (link) =>
        `<a href="${escapeHtmlAttr(link.href)}">${escapeHtmlAttr(link.label)}</a>`
    )
    .join(' · ');

  return (
    `<noscript id="timeto-seo-noscript">` +
    `<main dir="rtl" style="max-width:720px;margin:24px auto;padding:16px;font-family:Estedad,sans-serif;color:#061138;line-height:1.8;">` +
    `<h1>${safeTitle}</h1>` +
    `<p>${safeDesc}</p>` +
    `<nav aria-label="لینک‌های اصلی تایم تو">${navHtml}</nav>` +
    `</main>` +
    `</noscript>`
  );
}

export function injectSeoIntoHtml(
  html: string,
  meta: PageSeoMetadata,
  baseUrl?: string,
  extraNoscriptLinks: SeoNoscriptLink[] = []
): string {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const canonicalUrl = resolveAbsoluteUrl(cleanBase, meta.canonicalPath);
  const ogImageUrl = resolveAbsoluteUrl(cleanBase, meta.ogImage);
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeCanonical = escapeHtmlAttr(canonicalUrl);
  const safeOgImage = escapeHtmlAttr(ogImageUrl);
  const safeRobots = escapeHtmlAttr(meta.robots);
  const safeOgType = escapeHtmlAttr(meta.ogType);

  let nextHtml = html;

  // جایگزینی <title>
  if (/<title>[\s\S]*?<\/title>/i.test(nextHtml)) {
    nextHtml = nextHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  }

  // جایگزینی یا افزودن تگ‌های اصلی
  const upsertMeta = (pattern: RegExp, replacement: string) => {
    if (pattern.test(nextHtml)) {
      nextHtml = nextHtml.replace(pattern, replacement);
    } else {
      nextHtml = nextHtml.replace(/<\/head>/i, `    ${replacement}\n  </head>`);
    }
  };

  upsertMeta(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  upsertMeta(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${safeRobots}" />`
  );
  upsertMeta(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${safeCanonical}" />`
  );
  upsertMeta(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  upsertMeta(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  upsertMeta(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${safeOgType}" />`
  );
  upsertMeta(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${safeCanonical}" />`
  );
  upsertMeta(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${safeOgImage}" />`
  );
  upsertMeta(
    /<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:width" content="512" />`
  );
  upsertMeta(
    /<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:height" content="512" />`
  );
  upsertMeta(
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:alt" content="${safeTitle}" />`
  );
  upsertMeta(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  upsertMeta(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  upsertMeta(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${safeOgImage}" />`
  );
  upsertMeta(
    /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image:alt" content="${safeTitle}" />`
  );

  // حذف اسکریپت قبلی سرور (در صورت وجود) و تزریق JSON-LD تازه
  nextHtml = nextHtml.replace(
    /\s*<script[^>]*id="timeto-server-jsonld"[^>]*>[\s\S]*?<\/script>/gi,
    ''
  );
  if (meta.jsonLd.length > 0) {
    const serialized = JSON.stringify(
      meta.jsonLd.length === 1 ? meta.jsonLd[0] : meta.jsonLd
    ).replace(/</g, '\\u003c');
    nextHtml = nextHtml.replace(
      /<\/head>/i,
      `    <script type="application/ld+json" id="timeto-server-jsonld">${serialized}</script>\n  </head>`
    );
  }

  // بروزرسانی یا حذف محتوای قابل خزش <noscript> بر اساس مسیر فعلی
  const noscriptPattern =
    /<noscript[^>]*id="timeto-seo-noscript"[^>]*>[\s\S]*?<\/noscript>/i;
  if (meta.robots === 'index, follow') {
    const noscriptBlock = buildCrawlableNoscriptBlock(meta, extraNoscriptLinks);
    if (noscriptPattern.test(nextHtml)) {
      nextHtml = nextHtml.replace(noscriptPattern, noscriptBlock);
    } else if (/<\/body>/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(/<\/body>/i, `    ${noscriptBlock}\n  </body>`);
    }
  } else if (noscriptPattern.test(nextHtml)) {
    nextHtml = nextHtml.replace(noscriptPattern, '');
  }

  return nextHtml;
}
