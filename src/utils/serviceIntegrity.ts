import { BusinessItem, ServiceItem } from '../types';

export const MAX_SERVICE_CATEGORY_SLUG_LEN = 80;
export const MAX_SERVICE_CATEGORY_LABEL_LEN = 100;
export const MAX_SERVICE_TITLE_LEN = 160;

const CUSTOM_PREFIX = 'custom:';
const MAX_CUSTOM_LABEL_IN_SLUG =
  MAX_SERVICE_CATEGORY_SLUG_LEN - CUSTOM_PREFIX.length;

function tryDecodePercentSlug(raw: string): string {
  const withoutPrefix = raw.startsWith('custom-')
    ? raw.slice('custom-'.length)
    : raw.startsWith(CUSTOM_PREFIX)
      ? raw.slice(CUSTOM_PREFIX.length)
      : raw;
  try {
    return decodeURIComponent(withoutPrefix).replace(/\s+/g, ' ').trim();
  } catch {
    return withoutPrefix.replace(/\s+/g, ' ').trim();
  }
}

/**
 * Produces a database-safe category_slug guaranteed to be <= 80 characters
 * using the app's native `custom:<label>` format (avoiding encodeURIComponent
 * bloat that previously overflowed PostgreSQL VARCHAR(80) for Persian labels
 * while keeping human-readable labels in `getServiceLineLabel`).
 */
export function buildSafeServiceCategorySlug(
  rawCategoryLabel: string,
  fallbackSlug?: string
): string {
  const cleanFallback = (fallbackSlug || '').trim();
  if (
    cleanFallback &&
    cleanFallback.length <= MAX_SERVICE_CATEGORY_SLUG_LEN &&
    !cleanFallback.includes('%') &&
    (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanFallback) ||
      cleanFallback.startsWith(CUSTOM_PREFIX))
  ) {
    return cleanFallback;
  }

  const label = (rawCategoryLabel || '').replace(/\s+/g, ' ').trim();
  if (!label) return 'custom:خدمات تخصصی';

  return `${CUSTOM_PREFIX}${label.slice(0, MAX_CUSTOM_LABEL_IN_SLUG)}`;
}

/**
 * Normalizes a service category slug coming from client or legacy payloads
 * so server-side INSERT/UPDATE never fails with PostgreSQL 22001.
 */
export function normalizeServerServiceSlug(
  rawSlug?: string | null,
  rawLabel?: string | null,
  fallbackSlug = 'hair-color'
): string {
  const trimmed = String(rawSlug || '').trim();
  if (
    trimmed &&
    trimmed.length <= MAX_SERVICE_CATEGORY_SLUG_LEN &&
    !trimmed.includes('%')
  ) {
    return trimmed;
  }
  if (trimmed) {
    const cleanLabel =
      String(rawLabel || '').replace(/\s+/g, ' ').trim() ||
      tryDecodePercentSlug(trimmed);
    return buildSafeServiceCategorySlug(cleanLabel);
  }
  return buildSafeServiceCategorySlug(String(rawLabel || ''), fallbackSlug);
}

/**
 * Matches a service to a business by either business.id or business.slug,
 * preventing services from disappearing if synced under either identifier.
 */
export function doesServiceBelongToBusiness(
  service:
    | Pick<ServiceItem, 'businessId' | 'isActive' | 'onlineBookingEnabled'>
    | null
    | undefined,
  business: Pick<BusinessItem, 'id' | 'slug'> | null | undefined,
  options?: { includeInactive?: boolean }
): boolean {
  if (!service || !business) return false;
  if (
    !options?.includeInactive &&
    (service.isActive === false || service.onlineBookingEnabled === false)
  ) {
    return false;
  }
  const srvBizId = String(service.businessId || '').trim();
  if (!srvBizId) return false;
  return (
    srvBizId === business.id ||
    (Boolean(business.slug) && srvBizId === business.slug)
  );
}

/**
 * Cleanly replaces an optimistic service entry with its persisted server record
 * without duplicating entries or dropping any existing services (including >40).
 */
export function reconcilePersistedServiceInList(
  list: ServiceItem[],
  optimisticId: string,
  persistedItem: ServiceItem
): ServiceItem[] {
  const idx = list.findIndex(
    (s) => s.id === optimisticId || s.id === persistedItem.id
  );
  const withoutMatches = list.filter(
    (s) => s.id !== optimisticId && s.id !== persistedItem.id
  );
  if (idx < 0) {
    return [persistedItem, ...withoutMatches];
  }
  const insertAt = Math.min(idx, withoutMatches.length);
  return [
    ...withoutMatches.slice(0, insertAt),
    persistedItem,
    ...withoutMatches.slice(insertAt),
  ];
}

/**
 * Bounded concurrency async queue so bulk-adding 40–100+ services does not
 * flood the browser/DB connection pool and silently drop items past ~40.
 */
export function createBoundedAsyncQueue(maxConcurrency = 2) {
  const limit = Math.max(1, Math.floor(maxConcurrency));
  let activeCount = 0;
  const pending: Array<() => void> = [];

  const pump = () => {
    while (activeCount < limit && pending.length > 0) {
      const next = pending.shift();
      if (next) {
        activeCount += 1;
        next();
      }
    }
  };

  return {
    enqueue<T>(task: () => Promise<T>): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        pending.push(() => {
          Promise.resolve()
            .then(task)
            .then(resolve, reject)
            .finally(() => {
              activeCount = Math.max(0, activeCount - 1);
              pump();
            });
        });
        pump();
      });
    },
  };
}

export const sharedServiceCreateQueue = createBoundedAsyncQueue(2);
