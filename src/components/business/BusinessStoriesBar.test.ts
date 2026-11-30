import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveActiveBusinessGroup } from '../navigation/BusinessMobileNavigation';

test('resolveActiveBusinessGroup maps routes to primary sticky bottom nav groups and sub-tabs', () => {
  const dashGroup = resolveActiveBusinessGroup('/app');
  assert.equal(dashGroup.id, 'dashboard');
  assert.equal(dashGroup.subTabs.length, 0);

  const salonGroup = resolveActiveBusinessGroup('/app/working-hours');
  assert.equal(salonGroup.id, 'salon');
  assert.equal(salonGroup.subTabs.length, 6);

  const bookingsGroup = resolveActiveBusinessGroup('/app/calendar');
  assert.equal(bookingsGroup.id, 'bookings');
  assert.equal(bookingsGroup.subTabs.length, 2);

  const customersGroup = resolveActiveBusinessGroup('/app/marketing');
  assert.equal(customersGroup.id, 'customers');
  assert.equal(customersGroup.subTabs.length, 2);

  const financeGroup = resolveActiveBusinessGroup('/app/subscription');
  assert.equal(financeGroup.id, 'finance');
  assert.equal(financeGroup.subTabs.length, 2);
});

