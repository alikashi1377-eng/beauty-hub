import type { Request } from 'express';
import type { ServerEnvConfig } from '../config/env';
import { getOrCreatePool } from '../db/pool';
import { getBootstrapPayload } from '../repositories/beautyhubRepository';
import {
  SAMPLE_BUSINESSES,
  SAMPLE_CATEGORIES,
  SAMPLE_SERVICES,
} from '../../src/mocks/sampleData';
import type { BusinessItem, CategoryItem, ServiceItem } from '../../src/types';
import {
  buildPageSeoMetadata,
  buildSitemapXml,
  injectSeoIntoHtml,
  isIndexablePublicBusiness,
  normalizeBaseUrl,
  resolvePublicBusinessCanonicalPath,
  SEO_DEFAULT_ORIGIN,
} from '../../src/utils/seoEngine';

interface CachedSeoSnapshot {
  businesses: BusinessItem[];
  services: ServiceItem[];
  categories: CategoryItem[];
  fetchedAtMs: number;
}

const SEO_CACHE_TTL_MS = 60_000;
let cachedSnapshot: CachedSeoSnapshot | null = null;

export function invalidateSeoSnapshotCache(): void {
  cachedSnapshot = null;
}

export function resolveServerSiteBaseUrl(req?: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && /^https?:\/\//i.test(envUrl) && !/localhost|127\.0\.0\.1/i.test(envUrl)) {
    return normalizeBaseUrl(envUrl);
  }
  const host = String(req?.headers['x-forwarded-host'] || req?.headers.host || '').trim();
  if (host && /timeto24\.ir$/i.test(host.split(':')[0])) {
    return `https://${host.split(':')[0]}`;
  }
  return SEO_DEFAULT_ORIGIN;
}

export async function getCachedPublicSeoSnapshot(
  config: ServerEnvConfig
): Promise<{
  businesses: BusinessItem[];
  services: ServiceItem[];
  categories: CategoryItem[];
}> {
  const now = Date.now();
  if (cachedSnapshot && now - cachedSnapshot.fetchedAtMs < SEO_CACHE_TTL_MS) {
    return {
      businesses: cachedSnapshot.businesses,
      services: cachedSnapshot.services,
      categories: cachedSnapshot.categories,
    };
  }

  if (config.dataMode === 'real' && config.isDatabaseUrlValid) {
    try {
      const pool = getOrCreatePool(config);
      if (pool) {
        const payload = await getBootstrapPayload(pool);
        cachedSnapshot = {
          businesses: payload.businesses || [],
          services: payload.services || [],
          categories:
            payload.categories && payload.categories.length > 0
              ? payload.categories
              : SAMPLE_CATEGORIES,
          fetchedAtMs: now,
        };
        return {
          businesses: cachedSnapshot.businesses,
          services: cachedSnapshot.services,
          categories: cachedSnapshot.categories,
        };
      }
    } catch {
      // بازگشت ایمن به کش قبلی یا داده پایه در صورت خطای موقت دیتابیس
      if (cachedSnapshot) {
        return {
          businesses: cachedSnapshot.businesses,
          services: cachedSnapshot.services,
          categories: cachedSnapshot.categories,
        };
      }
    }
  }

  cachedSnapshot = {
    businesses: SAMPLE_BUSINESSES,
    services: SAMPLE_SERVICES,
    categories: SAMPLE_CATEGORIES,
    fetchedAtMs: now,
  };

  return {
    businesses: cachedSnapshot.businesses,
    services: cachedSnapshot.services,
    categories: cachedSnapshot.categories,
  };
}

export async function generateDynamicSitemapXml(
  config: ServerEnvConfig,
  req?: Request
): Promise<string> {
  const baseUrl = resolveServerSiteBaseUrl(req);
  const snapshot = await getCachedPublicSeoSnapshot(config);
  return buildSitemapXml({
    baseUrl,
    businesses: snapshot.businesses,
    categories: snapshot.categories,
  });
}

export async function renderSeoInjectedHtml(
  rawHtml: string,
  req: Request,
  config: ServerEnvConfig
): Promise<string> {
  const baseUrl = resolveServerSiteBaseUrl(req);
  let pathname = '/';
  let search = '';
  try {
    const parsed = new URL(req.originalUrl || req.url || '/', baseUrl);
    pathname = parsed.pathname || '/';
    search = parsed.search || '';
  } catch {
    pathname = req.path || '/';
  }

  const snapshot = await getCachedPublicSeoSnapshot(config);
  const meta = buildPageSeoMetadata({
    pathname,
    search,
    baseUrl,
    businesses: snapshot.businesses,
    services: snapshot.services,
    categories: snapshot.categories,
  });

  const extraNoscriptLinks =
    meta.robots === 'index, follow'
      ? snapshot.businesses
          .filter((b) => isIndexablePublicBusiness(b))
          .slice(0, 8)
          .map((b) => ({
            label: b.name,
            href: resolvePublicBusinessCanonicalPath(b),
          }))
      : [];

  return injectSeoIntoHtml(rawHtml, meta, baseUrl, extraNoscriptLinks);
}
