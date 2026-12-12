import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SERVICE_CATEGORY_SLUG_LEN,
  buildSafeServiceCategorySlug,
  createBoundedAsyncQueue,
  doesServiceBelongToBusiness,
  normalizeServerServiceSlug,
  reconcilePersistedServiceInList,
} from './serviceIntegrity';
import { ServiceItem } from '../types';

function makeService(index: number, overrides?: Partial<ServiceItem>): ServiceItem {
  return {
    id: `srv-item-${index}`,
    businessId: 'biz-45-test',
    title: `خدمت شماره ${index}`,
    categorySlug: 'laser-hair-removal',
    category: 'لیزر موهای زائد',
    durationMinutes: 30,
    priceToman: 250000 + index * 10000,
    description: '',
    isActive: true,
    ...overrides,
  };
}

test('buildSafeServiceCategorySlug keeps long Persian custom categories <= 80 chars and readable', () => {
  const longPersianCategory =
    'خدمات تخصصی لیزر موهای زائد، جوانسازی پوست و مراقبت‌های درمانی کلینیک زیبایی بسیار حرفه‌ای و پیشرفته';
  const slug = buildSafeServiceCategorySlug(longPersianCategory);
  assert.ok(slug.length <= MAX_SERVICE_CATEGORY_SLUG_LEN);
  assert.ok(slug.startsWith('custom:'));
  assert.equal(slug.includes('%'), false);
  // Deterministic for same label
  assert.equal(slug, buildSafeServiceCategorySlug(longPersianCategory));
  // Distinct for different labels
  assert.notEqual(
    slug,
    buildSafeServiceCategorySlug('پکیج‌های تخصصی رنگ، لایت و احیای مو')
  );
});

test('normalizeServerServiceSlug converts legacy percent-encoded slugs exceeding 80 chars into safe readable slugs', () => {
  const legacyEncoded = `custom-${encodeURIComponent(
    'خدمات تخصصی پوست و لیزر کلینیک زیبایی'
  )}`;
  assert.ok(legacyEncoded.length > 80);
  const safe = normalizeServerServiceSlug(
    legacyEncoded,
    'خدمات تخصصی پوست و لیزر کلینیک زیبایی'
  );
  assert.ok(safe.length <= MAX_SERVICE_CATEGORY_SLUG_LEN);
  assert.equal(safe.includes('%'), false);
  assert.equal(safe, 'custom:خدمات تخصصی پوست و لیزر کلینیک زیبایی');
  const otherSafe = normalizeServerServiceSlug(
    `custom-${encodeURIComponent('خدمات تخصصی رنگ، مش و کراتین موهای آسیب‌دیده')}`,
    'خدمات تخصصی رنگ، مش و کراتین موهای آسیب‌دیده'
  );
  assert.notEqual(safe, otherSafe);
});

test('doesServiceBelongToBusiness matches >40 services by business id or slug and respects isActive', () => {
  const biz = { id: 'biz-45-test', slug: 'clinic-55-services' };
  const allServices: ServiceItem[] = Array.from({ length: 55 }, (_, idx) =>
    makeService(idx + 1, {
      businessId: idx >= 40 ? biz.slug : biz.id,
      isActive: idx !== 54, // 54 active, 1 inactive
    })
  );
  allServices.push(makeService(999, { businessId: 'other-biz' }));

  const publicActive = allServices.filter((s) =>
    doesServiceBelongToBusiness(s, biz)
  );
  assert.equal(publicActive.length, 54);

  const panelAll = allServices.filter((s) =>
    doesServiceBelongToBusiness(s, biz, { includeInactive: true })
  );
  assert.equal(panelAll.length, 55);
});

test('reconcilePersistedServiceInList preserves all 50+ services without dropping or duplicating', () => {
  let list: ServiceItem[] = [];
  for (let i = 1; i <= 55; i += 1) {
    const optimistic = makeService(i, { id: `srv-opt-${i}` });
    list = [optimistic, ...list];
    const persisted = makeService(i, { id: `uuid-db-${i}` });
    list = reconcilePersistedServiceInList(list, optimistic.id, persisted);
  }
  assert.equal(list.length, 55);
  assert.equal(
    list.every((s) => s.id.startsWith('uuid-db-')),
    true
  );
  assert.equal(new Set(list.map((s) => s.id)).size, 55);
});

test('createBoundedAsyncQueue persists 55 burst-added services with max concurrency 2 and zero loss', async () => {
  const queue = createBoundedAsyncQueue(2);
  let active = 0;
  let peakActive = 0;
  const completed: number[] = [];

  await Promise.all(
    Array.from({ length: 55 }, (_, i) =>
      queue.enqueue(async () => {
        active += 1;
        peakActive = Math.max(peakActive, active);
        await new Promise((r) => setTimeout(r, 1));
        completed.push(i + 1);
        active -= 1;
        return i + 1;
      })
    )
  );

  assert.equal(completed.length, 55);
  assert.ok(peakActive <= 2, `Expected peak concurrency <= 2, got ${peakActive}`);
});
