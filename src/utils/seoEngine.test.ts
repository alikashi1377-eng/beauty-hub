import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPageSeoMetadata,
  buildSitemapXml,
  HOME_SEO_FAQS,
  injectSeoIntoHtml,
  SEO_SERVICE_DISCOVERY_LINKS,
} from './seoEngine';
import { BusinessItem, BusinessType, ServiceItem, SubscriptionStatus } from '../types';

const approvedSalon: BusinessItem = {
  id: 'biz-approved-1',
  slug: 'ayra-laser-isfahan',
  name: 'مرکز لیزر و زیبایی آیرا',
  type: BusinessType.BeautyClinic,
  typeLabel: 'کلینیک زیبایی و لیزر',
  categorySlug: 'laser-hair-removal',
  city: 'اصفهان',
  neighborhood: 'مرداویج',
  address: 'اصفهان، مرداویج، خیابان فارابی شمالی، پلاک ۱۲',
  shortDescription: 'لیزر موهای زائد با دستگاه کندلا ۲۰۲۴ و فیشیال تخصصی در مرداویج اصفهان',
  aboutText: 'مرکز تخصصی لیزر و فیشیال در اصفهان',
  phoneDisplay: '03136681122',
  rating: 4.9,
  reviewCount: 42,
  startingPriceToman: 450000,
  verifiedBadge: true,
  approvalStatus: 'APPROVED',
  subscriptionPlan: 'plan-pro',
  subscriptionStatus: SubscriptionStatus.Active,
  visualTheme: 'violet',
  workingHours: [
    { dayName: 'شنبه', isOpen: true, openTime: '09:00', closeTime: '20:00' },
    { dayName: 'جمعه', isOpen: false, openTime: '10:00', closeTime: '18:00' },
  ],
  mapLat: 32.62,
  mapLng: 51.66,
  coverUrl: '/assets/beauty/ayra-cover.webp',
};

const independentPro: BusinessItem = {
  ...approvedSalon,
  id: 'biz-pro-1',
  slug: 'sara-nail-isfahan',
  name: 'سارا محمدی — ناخن‌کار تخصصی',
  type: BusinessType.IndependentSpecialist,
  typeLabel: 'متخصص مستقل',
};

const pendingSalon: BusinessItem = {
  ...approvedSalon,
  id: 'biz-pending-1',
  slug: 'pending-salon',
  name: 'سالن در انتظار تایید',
  approvalStatus: 'PENDING_REVIEW',
};

const sampleShowcaseSalon: BusinessItem = {
  ...approvedSalon,
  id: 'biz-sample-1',
  slug: 'sample-showcase',
  name: 'سالن نمونه',
  isSampleShowcase: true,
};

const sampleServices: ServiceItem[] = [
  {
    id: 'srv-1',
    businessId: 'biz-approved-1',
    categorySlug: 'laser-hair-removal',
    title: 'لیزر فول‌بادی بانوان',
    category: 'لیزر',
    durationMinutes: 45,
    priceToman: 650000,
    description: 'با سری شخصی و کولینگ باد سرد',
    isActive: true,
  },
];

test('home page emits indexable metadata with Organization, WebSite SearchAction, and FAQPage JSON-LD', () => {
  const meta = buildPageSeoMetadata({
    pathname: '/',
    baseUrl: 'https://timeto24.ir',
  });
  assert.equal(meta.robots, 'index, follow');
  assert.equal(meta.canonicalPath, '/');
  assert.ok(meta.title.includes('اصفهان'));
  assert.equal(meta.jsonLd.length, 4);
  const types = meta.jsonLd.map((n) => n['@type']);
  assert.deepEqual(types, ['Organization', 'WebSite', 'WebApplication', 'FAQPage']);
  const faqNode = meta.jsonLd[3] as { mainEntity: unknown[] };
  assert.equal(faqNode.mainEntity.length, HOME_SEO_FAQS.length);
});

test('private routes (/app, /admin, /me, /booking, /login) always emit noindex, nofollow', () => {
  for (const path of [
    '/app',
    '/app/services',
    '/admin/businesses',
    '/me/appointments',
    '/booking/ayra-laser-isfahan',
    '/login',
  ]) {
    const meta = buildPageSeoMetadata({ pathname: path });
    assert.equal(meta.robots, 'noindex, nofollow', `Expected noindex for ${path}`);
    assert.equal(meta.jsonLd.length, 0);
  }
});

test('short bio routes (/t/:slug and /:slug) canonicalize strictly to /salon/:slug or /pro/:slug', () => {
  const shortSalon = buildPageSeoMetadata({
    pathname: '/t/ayra-laser-isfahan',
    businesses: [approvedSalon, independentPro],
    services: sampleServices,
  });
  assert.equal(shortSalon.robots, 'index, follow');
  assert.equal(shortSalon.canonicalPath, '/salon/ayra-laser-isfahan');
  assert.equal(shortSalon.ogType, 'profile');
  assert.equal(shortSalon.jsonLd[0]['@type'], 'BeautySalon');
  const agg = shortSalon.jsonLd[0].aggregateRating as {
    ratingValue: number;
    reviewCount: number;
  };
  assert.equal(agg.ratingValue, 4.9);
  assert.equal(agg.reviewCount, 42);

  const rootPro = buildPageSeoMetadata({
    pathname: '/sara-nail-isfahan',
    businesses: [approvedSalon, independentPro],
  });
  assert.equal(rootPro.canonicalPath, '/pro/sara-nail-isfahan');
  assert.equal(rootPro.robots, 'index, follow');
});

test('unapproved or sample showcase businesses return noindex and are excluded from sitemap', () => {
  const pendingMeta = buildPageSeoMetadata({
    pathname: '/salon/pending-salon',
    businesses: [approvedSalon, pendingSalon, sampleShowcaseSalon],
  });
  assert.equal(pendingMeta.robots, 'noindex, nofollow');

  const xml = buildSitemapXml({
    baseUrl: 'https://timeto24.ir',
    businesses: [approvedSalon, independentPro, pendingSalon, sampleShowcaseSalon],
    lastmodIso: '2026-12-06T00:00:00.000Z',
  });
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<loc>https://timeto24.ir/</loc>'));
  assert.ok(xml.includes('<loc>https://timeto24.ir/salon/ayra-laser-isfahan</loc>'));
  assert.ok(xml.includes('<loc>https://timeto24.ir/pro/sara-nail-isfahan</loc>'));
  assert.ok(
    xml.includes(
      `<loc>https://timeto24.ir/search?category=${SEO_SERVICE_DISCOVERY_LINKS[0].categorySlug}</loc>`
    )
  );
  assert.equal(xml.includes('pending-salon'), false);
  assert.equal(xml.includes('sample-showcase'), false);
  assert.equal(xml.includes('/app'), false);
  assert.equal(xml.includes('/admin'), false);
});

test('injectSeoIntoHtml updates title, canonical, robots, OpenGraph, and JSON-LD safely', () => {
  const baseHtml = `<!doctype html><html><head>
    <title>Old Title</title>
    <meta name="description" content="Old desc" />
    <meta property="og:title" content="Old OG" />
  </head><body><div id="root"></div></body></html>`;

  const meta = buildPageSeoMetadata({
    pathname: '/salon/ayra-laser-isfahan',
    baseUrl: 'https://timeto24.ir',
    businesses: [approvedSalon],
    services: sampleServices,
  });

  const rendered = injectSeoIntoHtml(baseHtml, meta, 'https://timeto24.ir', [
    { label: 'مرکز لیزر و زیبایی آیرا', href: '/salon/ayra-laser-isfahan' },
  ]);
  assert.ok(rendered.includes('<title>مرکز لیزر و زیبایی آیرا (اصفهان)'));
  assert.ok(
    rendered.includes(
      '<link rel="canonical" href="https://timeto24.ir/salon/ayra-laser-isfahan" />'
    )
  );
  assert.ok(rendered.includes('<meta name="robots" content="index, follow" />'));
  assert.ok(rendered.includes('<meta property="og:image:width" content="512" />'));
  assert.ok(rendered.includes('<meta property="og:image:height" content="512" />'));
  assert.ok(rendered.includes('property="og:image:alt"'));
  assert.ok(rendered.includes('id="timeto-server-jsonld"'));
  assert.ok(rendered.includes('"@type":"BeautySalon"'));
  assert.ok(rendered.includes('id="timeto-seo-noscript"'));
  assert.ok(rendered.includes('href="/salon/ayra-laser-isfahan"'));
});

test('local booking guide routes emit Article JSON-LD and appear in sitemap.xml', () => {
  const guideMeta = buildPageSeoMetadata({
    pathname: '/guides/hazineh-laser-isfahan-1405',
    baseUrl: 'https://timeto24.ir',
  });
  assert.equal(guideMeta.robots, 'index, follow');
  assert.equal(guideMeta.canonicalPath, '/guides/hazineh-laser-isfahan-1405');
  assert.equal(guideMeta.jsonLd[0]['@type'], 'Article');
  assert.equal(guideMeta.jsonLd[1]['@type'], 'BreadcrumbList');

  const xml = buildSitemapXml({ baseUrl: 'https://timeto24.ir' });
  assert.ok(xml.includes('<loc>https://timeto24.ir/guides</loc>'));
  assert.ok(
    xml.includes('<loc>https://timeto24.ir/guides/hazineh-laser-isfahan-1405</loc>')
  );
});

test('blog archive and article routes emit Blog/BlogPosting JSON-LD and appear in sitemap.xml', () => {
  const indexMeta = buildPageSeoMetadata({
    pathname: '/blog',
    baseUrl: 'https://timeto24.ir',
  });
  assert.equal(indexMeta.robots, 'index, follow');
  assert.equal(indexMeta.canonicalPath, '/blog');
  assert.equal(indexMeta.jsonLd[0]['@type'], 'Blog');
  assert.equal(indexMeta.jsonLd[1]['@type'], 'BreadcrumbList');

  const articleMeta = buildPageSeoMetadata({
    pathname: '/blog/kahesh-cancel-nobat-salon-ba-beyaneh',
    baseUrl: 'https://timeto24.ir',
  });
  assert.equal(articleMeta.robots, 'index, follow');
  assert.equal(articleMeta.ogType, 'article');
  assert.equal(
    articleMeta.canonicalPath,
    '/blog/kahesh-cancel-nobat-salon-ba-beyaneh'
  );
  assert.equal(articleMeta.jsonLd[0]['@type'], 'BlogPosting');
  assert.equal(articleMeta.jsonLd[1]['@type'], 'BreadcrumbList');
  assert.equal(articleMeta.jsonLd[2]['@type'], 'FAQPage');

  const xml = buildSitemapXml({ baseUrl: 'https://timeto24.ir' });
  assert.ok(xml.includes('<loc>https://timeto24.ir/blog</loc>'));
  assert.ok(
    xml.includes(
      '<loc>https://timeto24.ir/blog/kahesh-cancel-nobat-salon-ba-beyaneh</loc>'
    )
  );
});


