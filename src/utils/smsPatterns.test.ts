import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEPRECATED_MELIPAYAMAK_PATTERNS,
  SMS_PATTERN_DEFINITIONS,
  SMS_PATTERN_MAP,
  buildSmsPatternEnvSnippet,
  normalizeSmsBodyId,
  renderSmsPatternPreview,
  resolveFullSmsPatternStateMap,
  sanitizeSmsPatternOverrideMap,
} from './smsPatterns';

test('SMS pattern registry maps all 13 approved Melipayamak IDs and flags 579339 as deprecated', () => {
  const approved = SMS_PATTERN_DEFINITIONS.filter((d) => d.status === 'APPROVED');
  assert.equal(approved.length, 13);

  assert.equal(SMS_PATTERN_MAP.otp.defaultBodyId, '568061');
  assert.equal(SMS_PATTERN_MAP.bookingOwner.defaultBodyId, '579346');
  assert.equal(SMS_PATTERN_MAP.bookingOwner.placeholders.length, 3);
  assert.equal(SMS_PATTERN_MAP.bookingCustomer.defaultBodyId, '579347');
  assert.equal(SMS_PATTERN_MAP.reminder.defaultBodyId, '579348');
  assert.equal(SMS_PATTERN_MAP.affiliationInvite.defaultBodyId, '607252');
  assert.equal(SMS_PATTERN_MAP.bookingCancel.defaultBodyId, '626460');
  assert.equal(SMS_PATTERN_MAP.workshopWelcome.defaultBodyId, '626463');
  assert.equal(SMS_PATTERN_MAP.workshopInstallmentPaid.defaultBodyId, '626464');
  assert.equal(SMS_PATTERN_MAP.workshopInstallmentReminder.defaultBodyId, '626466');
  assert.equal(SMS_PATTERN_MAP.bookingReschedule.defaultBodyId, '626467');
  assert.equal(SMS_PATTERN_MAP.ownerCancelNotice.defaultBodyId, '626470');
  assert.equal(SMS_PATTERN_MAP.settlementPaid.defaultBodyId, '626471');
  assert.equal(SMS_PATTERN_MAP.subscriptionExpiry.defaultBodyId, '626473');

  assert.equal(DEPRECATED_MELIPAYAMAK_PATTERNS[0]?.bodyId, '579339');
  assert.equal(DEPRECATED_MELIPAYAMAK_PATTERNS[0]?.replacedByBodyId, '579346');
});

test('renderSmsPatternPreview renders out-of-order placeholders accurately for 626464 and 626466', () => {
  const paidPreview = renderSmsPatternPreview(
    SMS_PATTERN_MAP.workshopInstallmentPaid.defaultText,
    ['مریم', 'رنگ و لایت', '1405/10/15', 'قسط 2']
  );
  assert.ok(paidPreview.includes('پرداخت قسط 2 دوره رنگ و لایت (سررسید 1405/10/15)'));

  const reminderPreview = renderSmsPatternPreview(
    SMS_PATTERN_MAP.workshopInstallmentReminder.defaultText,
    ['مریم', 'رنگ و لایت', '1405/10/15', '2,500,000 تومان']
  );
  assert.ok(reminderPreview.includes('به مبلغ 2,500,000 تومان تا تاریخ 1405/10/15'));
});

test('normalizeSmsBodyId, sanitizeSmsPatternOverrideMap, and resolveFullSmsPatternStateMap behave safely', () => {
  assert.equal(normalizeSmsBodyId('۶۲۶۴۶۰'), '626460');
  assert.equal(normalizeSmsBodyId('"579346"'), '579346');
  assert.equal(normalizeSmsBodyId('abc'), '');
  assert.equal(normalizeSmsBodyId('0'), '');

  const cleaned = sanitizeSmsPatternOverrideMap({
    otp: { bodyId: '۵۶۸۰۶۱', enabled: false },
    bookingCancel: { bodyId: '626460', enabled: false },
    newBusinessAdmin: { bodyId: '' },
    unknownKey: { bodyId: '999999' },
  });
  assert.equal((cleaned as Record<string, unknown>).unknownKey, undefined);

  const resolved = resolveFullSmsPatternStateMap(cleaned, undefined, true);
  assert.equal(resolved.otp.enabled, true);
  assert.equal(resolved.otp.bodyId, '568061');
  assert.equal(resolved.bookingCancel.enabled, false);
  assert.equal(resolved.newBusinessAdmin.bodyId, '');

  const snippet = buildSmsPatternEnvSnippet({
    sender: '50004001',
    patterns: resolved,
  });
  assert.ok(snippet.includes('SMS_BOOKING_OWNER_TEMPLATE=579346'));
  assert.ok(snippet.includes('SMS_BOOKING_CANCEL_TEMPLATE=626460'));
  assert.ok(snippet.includes('SMS_SETTLEMENT_PAID_TEMPLATE=626471'));
  assert.ok(!snippet.includes('SMS_NEW_BUSINESS_TEMPLATE='));
});
