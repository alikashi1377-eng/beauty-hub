import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeContactIranMobile,
  parseVcardContactsText,
} from './phoneContactsImport';
import {
  computeFlashOfferPricing,
  findExclusiveFlashOfferHoldConflict,
  formatFlashCountdownPersian,
  resolveEffectiveFlashOfferStatus,
} from './flashSlotOfferLogic';
import type { FlashSlotOfferItem } from '../types';

test('normalizeContactIranMobile converts Iran international and Persian-digit formats to 09xxxxxxxxx', () => {
  assert.equal(normalizeContactIranMobile('+98 913 123 4567'), '09131234567');
  assert.equal(normalizeContactIranMobile('00989121112233'), '09121112233');
  assert.equal(normalizeContactIranMobile('۹۸۹۳۵۴۴۴۵۵۶۶'), '09354445566');
  assert.equal(normalizeContactIranMobile('913-999-8877'), '09139998877');
  assert.equal(normalizeContactIranMobile('02188776655'), '');
  assert.equal(normalizeContactIranMobile('12345'), '');
});

test('parseVcardContactsText parses UTF-8 & QUOTED-PRINTABLE Persian names and flags duplicates', () => {
  const vcf = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:سارا محمدی',
    'TEL;TYPE=CELL:+98 913 111 2233',
    'END:VCARD',
    'BEGIN:VCARD',
    'VERSION:2.1',
    'FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=D9=85=D8=B1=DB=8C=D9=85 =D8=B1=D8=B6=D8=A7=DB=8C=DB=8C',
    'TEL;CELL:0912-222-3344',
    'END:VCARD',
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:شماره ثابت',
    'TEL;TYPE=HOME:03136665544',
    'END:VCARD',
  ].join('\r\n');

  const existing = new Set(['09131112233']);
  const res = parseVcardContactsText(vcf, existing);
  assert.equal(res.contacts.length, 2);
  assert.equal(res.skippedInvalidCount, 1);
  assert.equal(res.contacts[0].fullName, 'سارا محمدی');
  assert.equal(res.contacts[0].phone, '09131112233');
  assert.equal(res.contacts[0].isDuplicate, true);
  assert.equal(res.contacts[1].fullName, 'مریم رضایی');
  assert.equal(res.contacts[1].phone, '09122223344');
  assert.equal(res.contacts[1].isDuplicate, false);
});

test('flashSlotOfferLogic calculates discounts, expiration status, countdown, and exclusive hold conflicts', () => {
  const pct = computeFlashOfferPricing({
    servicePriceToman: 500_000,
    discountType: 'PERCENT',
    discountValue: 20,
  });
  assert.equal(pct.discountAmountToman, 100_000);
  assert.equal(pct.finalPriceToman, 400_000);

  const fixed = computeFlashOfferPricing({
    servicePriceToman: 500_000,
    discountType: 'FIXED',
    discountValue: 120_000,
  });
  assert.equal(fixed.discountAmountToman, 120_000);
  assert.equal(fixed.finalPriceToman, 380_000);

  const now = Date.parse('2026-05-01T10:00:00Z');
  const offer: FlashSlotOfferItem = {
    id: 'fso-1',
    token: 'tok-1',
    businessId: 'biz-1',
    businessSlug: 'salon-1',
    businessName: 'سالن تست',
    serviceId: 'srv-1',
    serviceTitle: 'فیشیال تخصصی',
    servicePriceToman: 500_000,
    specialistId: 'sp-1',
    dateJalali: '۱۴۰۵/۰۲/۱۱',
    timeSlot: '۱۴:۰۰',
    durationMinutes: 60,
    discountType: 'PERCENT',
    discountValue: 15,
    holdMode: 'EXCLUSIVE',
    expiresAtMs: now + 60 * 60_000,
    createdAtMs: now - 30 * 60_000,
    status: 'ACTIVE',
  };

  assert.equal(resolveEffectiveFlashOfferStatus(offer, now), 'ACTIVE');
  assert.equal(
    resolveEffectiveFlashOfferStatus(offer, now + 61 * 60_000),
    'EXPIRED'
  );

  // Exclusive hold blocks overlapping slot for regular users
  const conflict = findExclusiveFlashOfferHoldConflict({
    offers: [offer],
    businessId: 'biz-1',
    dateJalali: '1405/02/11',
    timeSlot: '14:30',
    durationMinutes: 45,
    specialistId: 'sp-1',
    nowMs: now,
  });
  assert.ok(conflict);
  assert.equal(conflict.id, 'fso-1');

  // Matching flashOfferToken bypasses the exclusive lock so the invitee can book it
  const allowedWithToken = findExclusiveFlashOfferHoldConflict({
    offers: [offer],
    businessId: 'biz-1',
    dateJalali: '1405/02/11',
    timeSlot: '14:00',
    durationMinutes: 60,
    specialistId: 'sp-1',
    bypassOfferToken: 'tok-1',
    nowMs: now,
  });
  assert.equal(allowedWithToken, null);

  // Countdown formatting uses Persian digits
  assert.equal(
    formatFlashCountdownPersian(now + 3665_000, now).compactClock,
    '۰۱:۰۱:۰۵'
  );
  assert.equal(formatFlashCountdownPersian(now, now).compactClock, '۰۰:۰۰');
});
