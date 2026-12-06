import {
  BusinessItem,
  CategoryItem,
  GalleryItem,
  ReviewItem,
  ServiceItem,
  SpecialistItem,
  SubscriptionPlanItem,
} from '../types';

export const REAL_BOOTSTRAP_SNAPSHOT_KEY = 'timeto_real_bootstrap_snapshot_v1';
export const REAL_BOOTSTRAP_SNAPSHOT_VERSION = 1;

export interface RealBootstrapSnapshot {
  version: number;
  mode: 'real';
  savedAtMs: number;
  businesses: BusinessItem[];
  services: ServiceItem[];
  specialists: SpecialistItem[];
  categories: CategoryItem[];
  reviews: ReviewItem[];
  gallery: GalleryItem[];
  plans: SubscriptionPlanItem[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const SAMPLE_LEGACY_BIZ_ID_RE = /^biz-[1-8]$/;
const SAMPLE_LEGACY_SRV_ID_RE = /^srv-[1-8]\d\d$/;
const SAMPLE_LEGACY_SPC_ID_RE = /^spc-[1-8]$/;

export function isSamplePreviewBusiness(
  business: Partial<BusinessItem> | null | undefined
): boolean {
  if (!business || !business.id) return true;
  if (business.isSampleShowcase) return true;
  if (SAMPLE_LEGACY_BIZ_ID_RE.test(business.id)) return true;
  if (
    business.slug === 'royal-golzar' ||
    business.slug === 'royal-golzar-isfahan'
  ) {
    return true;
  }
  return false;
}

export function isSamplePreviewService(
  service: Partial<ServiceItem> | null | undefined
): boolean {
  if (!service || !service.id || !service.businessId) return true;
  if (SAMPLE_LEGACY_BIZ_ID_RE.test(service.businessId)) return true;
  if (SAMPLE_LEGACY_SRV_ID_RE.test(service.id)) return true;
  return false;
}

export function isSamplePreviewSpecialist(
  specialist: Partial<SpecialistItem> | null | undefined
): boolean {
  if (!specialist || !specialist.id || !specialist.businessId) return true;
  if (SAMPLE_LEGACY_BIZ_ID_RE.test(specialist.businessId)) return true;
  if (SAMPLE_LEGACY_SPC_ID_RE.test(specialist.id)) return true;
  return false;
}

export function readRealBootstrapSnapshot(
  storage?: Pick<StorageLike, 'getItem'> | null
): RealBootstrapSnapshot | null {
  const target =
    storage ??
    (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return null;

  try {
    const raw = target.getItem(REAL_BOOTSTRAP_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RealBootstrapSnapshot>;
    if (
      !parsed ||
      parsed.mode !== 'real' ||
      parsed.version !== REAL_BOOTSTRAP_SNAPSHOT_VERSION ||
      !Array.isArray(parsed.businesses) ||
      !Array.isArray(parsed.services)
    ) {
      return null;
    }

    const businesses = parsed.businesses.filter(
      (b): b is BusinessItem => !isSamplePreviewBusiness(b)
    );
    if (businesses.length === 0) return null;

    const services = parsed.services.filter(
      (s): s is ServiceItem => !isSamplePreviewService(s)
    );
    const specialists = Array.isArray(parsed.specialists)
      ? parsed.specialists.filter(
          (sp): sp is SpecialistItem => !isSamplePreviewSpecialist(sp)
        )
      : [];
    const categories = Array.isArray(parsed.categories)
      ? parsed.categories
      : [];
    const reviews = Array.isArray(parsed.reviews)
      ? parsed.reviews.filter(
          (r): r is ReviewItem =>
            Boolean(r && r.id && !SAMPLE_LEGACY_BIZ_ID_RE.test(r.businessId))
        )
      : [];
    const gallery = Array.isArray(parsed.gallery)
      ? parsed.gallery.filter(
          (g): g is GalleryItem =>
            Boolean(g && g.id && !SAMPLE_LEGACY_BIZ_ID_RE.test(g.businessId))
        )
      : [];
    const plans = Array.isArray(parsed.plans) ? parsed.plans : [];

    return {
      version: REAL_BOOTSTRAP_SNAPSHOT_VERSION,
      mode: 'real',
      savedAtMs:
        typeof parsed.savedAtMs === 'number' ? parsed.savedAtMs : Date.now(),
      businesses,
      services,
      specialists,
      categories,
      reviews,
      gallery,
      plans,
    };
  } catch {
    return null;
  }
}

export function writeRealBootstrapSnapshot(
  payload: {
    businesses: BusinessItem[];
    services: ServiceItem[];
    specialists: SpecialistItem[];
    categories: CategoryItem[];
    reviews?: ReviewItem[];
    gallery?: GalleryItem[];
    plans?: SubscriptionPlanItem[];
  },
  storage?: Pick<StorageLike, 'setItem'> | null,
  nowMs: number = Date.now()
): boolean {
  const target =
    storage ??
    (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return false;

  const businesses = (payload.businesses || []).filter(
    (b) => !isSamplePreviewBusiness(b)
  );
  if (businesses.length === 0) return false;

  const services = (payload.services || []).filter(
    (s) => !isSamplePreviewService(s)
  );
  const specialists = (payload.specialists || []).filter(
    (sp) => !isSamplePreviewSpecialist(sp)
  );
  const categories = Array.isArray(payload.categories)
    ? payload.categories
    : [];
  const reviews = Array.isArray(payload.reviews)
    ? payload.reviews.filter(
        (r) => Boolean(r && r.id && !SAMPLE_LEGACY_BIZ_ID_RE.test(r.businessId))
      )
    : [];
  const gallery = Array.isArray(payload.gallery)
    ? payload.gallery.filter(
        (g) => Boolean(g && g.id && !SAMPLE_LEGACY_BIZ_ID_RE.test(g.businessId))
      )
    : [];
  const plans = Array.isArray(payload.plans) ? payload.plans : [];

  const fullSnapshot: RealBootstrapSnapshot = {
    version: REAL_BOOTSTRAP_SNAPSHOT_VERSION,
    mode: 'real',
    savedAtMs: nowMs,
    businesses,
    services,
    specialists,
    categories,
    reviews,
    gallery,
    plans,
  };

  try {
    target.setItem(REAL_BOOTSTRAP_SNAPSHOT_KEY, JSON.stringify(fullSnapshot));
    return true;
  } catch {
    // اگر حجم گالری یا نظرات باعث پر شدن حافظه محلی شد، حداقل کسب‌وکارها و خدمات واقعی ذخیره شوند
    try {
      const compactSnapshot: RealBootstrapSnapshot = {
        ...fullSnapshot,
        reviews: [],
        gallery: [],
      };
      target.setItem(
        REAL_BOOTSTRAP_SNAPSHOT_KEY,
        JSON.stringify(compactSnapshot)
      );
      return true;
    } catch {
      return false;
    }
  }
}

export function clearRealBootstrapSnapshot(
  storage?: Pick<StorageLike, 'removeItem'> | null
): void {
  const target =
    storage ??
    (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.removeItem(REAL_BOOTSTRAP_SNAPSHOT_KEY);
  } catch {
    // ignore
  }
}

/**
 * ادغام امن خدمات فضای کاری یک کسب‌وکار (از /api/v1/business/workspace)
 * بدون پاک کردن خدمات سایر سالن‌های موجود در استیت کلی بازارچه.
 */
export function mergeWorkspaceServicesPreservingOthers(params: {
  previousServices: ServiceItem[];
  workspaceServices: ServiceItem[];
  workspaceBusinessId?: string | null;
  workspaceBusinessSlug?: string | null;
}): ServiceItem[] {
  const {
    previousServices,
    workspaceServices,
    workspaceBusinessId,
    workspaceBusinessSlug,
  } = params;

  const cleanBizId = (workspaceBusinessId || '').trim();
  const cleanBizSlug = (workspaceBusinessSlug || '').trim();
  const matchesTargetBusiness = (srv: ServiceItem): boolean => {
    if (!srv || !srv.businessId) return false;
    return (
      (Boolean(cleanBizId) && srv.businessId === cleanBizId) ||
      (Boolean(cleanBizSlug) && srv.businessId === cleanBizSlug)
    );
  };

  const map = new Map<string, ServiceItem>();

  if (cleanBizId || cleanBizSlug) {
    // ۱. خدمات تمام کسب‌وکارهای دیگر را دست‌نخورده نگه دار
    for (const prevSrv of previousServices) {
      if (!prevSrv || !prevSrv.id) continue;
      if (!matchesTargetBusiness(prevSrv)) {
        map.set(prevSrv.id, prevSrv);
      }
    }
    // ۲. خدمات قطعی و به‌روز همین کسب‌وکار از فضای کاری را جایگزین کن
    for (const wsSrv of workspaceServices) {
      if (!wsSrv || !wsSrv.id) continue;
      map.set(wsSrv.id, wsSrv);
    }
  } else {
    for (const prevSrv of previousServices) {
      if (prevSrv && prevSrv.id) {
        map.set(prevSrv.id, prevSrv);
      }
    }
    for (const wsSrv of workspaceServices) {
      if (wsSrv && wsSrv.id) {
        map.set(wsSrv.id, wsSrv);
      }
    }
  }

  return Array.from(map.values());
}

/**
 * تعیین اینکه آیا در حال بارگذاری اولیه باید اسکلتون نمایش داده شود
 * تا از نمایش کاذب «۰ خدمت» یا «موردی یافت نشد» جلوگیری گردد.
 */
export function shouldShowInitialLoadingSkeleton(params: {
  isLoadingInitialData: boolean;
  hasData: boolean;
}): boolean {
  return params.isLoadingInitialData && !params.hasData;
}
