import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractValidRecipientPhones,
  filterCustomersByLoyaltyTier,
  getCustomerLoyaltyTier,
  LOYALTY_TIER_META,
} from './loyaltyTiers';

test('getCustomerLoyaltyTier classifies visit boundaries accurately', () => {
  assert.equal(getCustomerLoyaltyTier(0), 'BRONZE');
  assert.equal(getCustomerLoyaltyTier(1), 'BRONZE');
  assert.equal(getCustomerLoyaltyTier(2), 'BRONZE');
  assert.equal(getCustomerLoyaltyTier(3), 'SILVER');
  assert.equal(getCustomerLoyaltyTier(4), 'SILVER');
  assert.equal(getCustomerLoyaltyTier(5), 'GOLD');
  assert.equal(getCustomerLoyaltyTier(14), 'GOLD');
  assert.equal(getCustomerLoyaltyTier(undefined), 'BRONZE');
});

test('filterCustomersByLoyaltyTier returns matching customers or all when null', () => {
  const sample = [
    { id: 'a', totalVisits: 1 },
    { id: 'b', totalVisits: 2 },
    { id: 'c', totalVisits: 3 },
    { id: 'd', totalVisits: 4 },
    { id: 'e', totalVisits: 5 },
    { id: 'f', totalVisits: 9 },
  ];

  assert.equal(filterCustomersByLoyaltyTier(sample, null).length, 6);
  assert.deepEqual(
    filterCustomersByLoyaltyTier(sample, 'BRONZE').map((c) => c.id),
    ['a', 'b']
  );
  assert.deepEqual(
    filterCustomersByLoyaltyTier(sample, 'SILVER').map((c) => c.id),
    ['c', 'd']
  );
  assert.deepEqual(
    filterCustomersByLoyaltyTier(sample, 'GOLD').map((c) => c.id),
    ['e', 'f']
  );
});

test('extractValidRecipientPhones normalizes Persian digits, deduplicates, and ignores masked numbers', () => {
  const list = [
    { phone: '۰۹۱۳۱۱۱۲۲۳۳' },
    { phone: '09131112233' }, // duplicate
    { phone: '+98 912 345 6789' },
    { phone: undefined, phoneMasked: '۰۹۱۳***۴۵۶۷' }, // masked - invalid
    { phone: undefined, phoneMasked: '۰۹۱۵۹۸۷۶۵۴۳' }, // full Persian phone in phoneMasked
    { phone: '12345' }, // too short
  ];

  assert.deepEqual(extractValidRecipientPhones(list), [
    '09131112233',
    '09123456789',
    '09159876543',
  ]);
});

test('LOYALTY_TIER_META builds non-empty SMS presets with business name', () => {
  for (const tier of ['BRONZE', 'SILVER', 'GOLD'] as const) {
    const meta = LOYALTY_TIER_META[tier];
    assert.ok(meta.presets.length >= 2);
    for (const preset of meta.presets) {
      const msg = preset.buildText('سالن رویال');
      assert.ok(msg.includes('سالن رویال'));
    }
  }
});
