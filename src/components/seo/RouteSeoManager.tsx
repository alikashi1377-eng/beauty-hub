import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import {
  buildPageSeoMetadata,
  normalizeBaseUrl,
  resolveAbsoluteUrl,
  SEO_DEFAULT_ORIGIN,
} from '../../utils/seoEngine';

function upsertMetaTag(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function resolveClientSeoBaseUrl(): string {
  if (typeof window === 'undefined') return SEO_DEFAULT_ORIGIN;
  const origin = window.location.origin;
  if (/timeto24\.ir$/i.test(window.location.hostname)) {
    return normalizeBaseUrl(origin);
  }
  return SEO_DEFAULT_ORIGIN;
}

/**
 * مدیریت خودکار تگ‌های سئو (title، meta، canonical، OpenGraph و JSON-LD)
 * در تمام مسیرهای SPA بدون افزودن هیچ بار بصری به رابط کاربری یا پنل کسب‌وکار.
 */
export const RouteSeoManager: React.FC = () => {
  const location = useLocation();
  const { businesses, services, categories } = usePrototypeData();

  useEffect(() => {
    const baseUrl = resolveClientSeoBaseUrl();
    const meta = buildPageSeoMetadata({
      pathname: location.pathname,
      search: location.search,
      baseUrl,
      businesses,
      services,
      categories,
    });

    const canonicalUrl = resolveAbsoluteUrl(baseUrl, meta.canonicalPath);
    const ogImageUrl = resolveAbsoluteUrl(baseUrl, meta.ogImage);

    document.title = meta.title;
    upsertMetaTag('meta[name="description"]', 'name', 'description', meta.description);
    upsertMetaTag('meta[name="robots"]', 'name', 'robots', meta.robots);
    upsertCanonicalLink(canonicalUrl);

    upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', meta.title);
    upsertMetaTag(
      'meta[property="og:description"]',
      'property',
      'og:description',
      meta.description
    );
    upsertMetaTag('meta[property="og:type"]', 'property', 'og:type', meta.ogType);
    upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    upsertMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImageUrl);
    upsertMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', meta.title);

    upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
    upsertMetaTag(
      'meta[name="twitter:description"]',
      'name',
      'twitter:description',
      meta.description
    );
    upsertMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImageUrl);
    upsertMetaTag('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', meta.title);

    // پاکسازی اسکریپت‌های JSON-LD قبلی (سرور یا مسیر قبلی) و تزریق اسکیمای دقیق مسیر فعلی
    const oldScripts = document.head.querySelectorAll(
      'script[type="application/ld+json"][data-timeto-seo="true"], script#timeto-server-jsonld'
    );
    oldScripts.forEach((node) => node.remove());

    if (meta.jsonLd.length > 0) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-timeto-seo', 'true');
      script.textContent = JSON.stringify(
        meta.jsonLd.length === 1 ? meta.jsonLd[0] : meta.jsonLd
      );
      document.head.appendChild(script);
    }
  }, [location.pathname, location.search, businesses, services, categories]);

  return null;
};
