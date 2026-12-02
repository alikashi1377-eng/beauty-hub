import {
  AffiliationSettlementMode,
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
  ['eyebrow-lash', 'مژه، ابرو و لیفت'],
  ['makeup-bridal', 'میکاپ و گریم عروس'],
  ['nail-art', 'کاشت و طراحی ناخن'],
  ['bridal-vip', 'پکیج عروس'],
  ['body-care', 'مراقبت بدن و اسپا'],
]);

export function getServiceLineLabel(slug: string): string {
  const clean = String(slug || '').trim().toLowerCase();
  return SERVICE_LINE_LABEL_MAP.get(clean) || SERVICE_LINE_LABEL_MAP.get(slug) || slug;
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

    const allowedSlugs =
      aff.allowedCategorySlugs && aff.allowedCategorySlugs.length > 0
        ? aff.allowedCategorySlugs
        : getBusinessAllCategorySlugs(specBiz, specOwnServices);

    const effectiveServices =
      specOwnServices.length > 0
        ? aff.allowedCategorySlugs && aff.allowedCategorySlugs.length > 0
          ? specOwnServices.filter((s) =>
              aff.allowedCategorySlugs.includes(s.categorySlug)
            )
          : specOwnServices
        : hostServices.filter(
            (s) => allowedSlugs.length === 0 || allowedSlugs.includes(s.categorySlug)
          );

    if (filterCategorySlug !== 'ALL') {
      const matchesLine =
        allowedSlugs.includes(filterCategorySlug) ||
        effectiveServices.some((s) => s.categorySlug === filterCategorySlug);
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
      rating: Number(specBiz.rating) || 4.9,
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
    if (filterCategorySlug !== 'ALL') {
      const lineLabel = getServiceLineLabel(filterCategorySlug);
      const specText = [sp.roleTitle, ...(sp.specialties || [])].join(' ');
      const matches =
        specText.includes(lineLabel) ||
        (sp.specialties || []).includes(filterCategorySlug);
      if (!matches && (sp.specialties || []).length > 0) {
        continue;
      }
    }

    cards.push({
      id: sp.id,
      slug: sp.slug,
      fullName: sp.fullName,
      roleTitle: sp.roleTitle,
      experienceYears: sp.experienceYears || 2,
      rating: Number(sp.rating) || 4.8,
      reviewCount: Number(sp.reviewCount) || 0,
      specialties: sp.specialties || [],
      bio: sp.bio || '',
      avatarUrl: sp.avatarUrl,
      startingPriceToman:
        Number(sp.startingPriceToman) ||
        (hostServices.length > 0
          ? Math.min(...hostServices.map((s) => Number(s.priceToman) || 0))
          : 0),
      isLinkedIndependent: false,
      settlementMode: 'HOST_SALON_PAYOUT',
      allowedCategorySlugs: [],
      services: hostServices,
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
