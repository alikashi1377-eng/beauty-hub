import test from 'node:test';
import assert from 'node:assert/strict';
import { AppointmentItem, AppointmentStatus } from '../types';
import {
  buildAppointmentIcsContent,
  buildAppointmentReminderText,
  buildOwnerShareMessageLinks,
  extractUniqueValidPhonesForCopy,
  findOverdueOpenAppointments,
  jalaliToGregorian,
  normalizeIranPhoneForMessaging,
} from './customerAppointmentExtras';

test('normalizeIranPhoneForMessaging handles Persian digits and +98 prefixes', () => {
  assert.equal(normalizeIranPhoneForMessaging('۰۹۱۲۱۲۳۴۵۶۷'), '09121234567');
  assert.equal(normalizeIranPhoneForMessaging('+98 913 111 2233'), '09131112233');
  assert.equal(normalizeIranPhoneForMessaging('00989120001122'), '09120001122');
  assert.equal(normalizeIranPhoneForMessaging('9123456789'), '09123456789');
});

test('buildOwnerShareMessageLinks creates sms: and WhatsApp URLs for valid mobile', () => {
  const res = buildOwnerShareMessageLinks('۰۹۱۲۱۲۳۴۵۶۷', 'سلام، یادآوری نوبت شما');
  assert.equal(res.isValidMobile, true);
  assert.equal(res.normalizedPhone, '09121234567');
  assert.ok(res.smsHref.startsWith('sms:09121234567?body='));
  assert.ok(res.whatsappHref.startsWith('https://wa.me/989121234567?text='));

  const invalid = buildOwnerShareMessageLinks('0912***4567', 'سلام');
  assert.equal(invalid.isValidMobile, false);
  assert.equal(invalid.smsHref, '');
  assert.equal(invalid.whatsappHref, '');
});

test('extractUniqueValidPhonesForCopy deduplicates and filters invalid numbers', () => {
  const phones = extractUniqueValidPhonesForCopy([
    '۰۹۱۲۱۱۱۲۲۳۳',
    '+989121112233',
    '0913***9988',
    '09134445566',
    '',
    null,
  ]);
  assert.deepEqual(phones, ['09121112233', '09134445566']);
});

test('buildAppointmentReminderText formats readable Persian reminder message', () => {
  const text = buildAppointmentReminderText({
    customerName: 'سارا',
    businessName: 'سالن رز',
    serviceTitle: 'کوتاهی',
    dateJalali: '۱۴۰۵/۱۰/۰۱',
    timeSlot: '۱۵:۳۰',
  });
  assert.ok(text.includes('سارا'));
  assert.ok(text.includes('سالن رز'));
  assert.ok(text.includes('کوتاهی'));
  assert.ok(text.includes('۱۴۰۵/۱۰/۰۱'));
  assert.ok(text.includes('۱۵:۳۰'));
});

test('jalaliToGregorian accurately converts known Nowruz dates', () => {
  assert.deepEqual(jalaliToGregorian(1403, 1, 1), { gy: 2024, gm: 3, gd: 20 });
  assert.deepEqual(jalaliToGregorian(1404, 1, 1), { gy: 2025, gm: 3, gd: 21 });
  assert.deepEqual(jalaliToGregorian(1405, 1, 1), { gy: 2026, gm: 3, gd: 21 });
});

test('buildAppointmentIcsContent builds valid UTC VCALENDAR payload', () => {
  const ics = buildAppointmentIcsContent({
    referenceCode: 'TMT-1001',
    businessName: 'سالن رز',
    serviceTitle: 'براشینگ',
    dateJalali: '۱۴۰۵/۱۰/۰۱',
    timeSlot: '۱۴:۳۰',
    durationMinutes: 60,
    location: 'اصفهان، خیابان نظر',
  });
  assert.ok(ics);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('UID:TMT-1001@timeto.ir'));
  assert.ok(ics.includes('DTSTART:20261222T110000Z')); // 14:30 Tehran (+03:30) == 11:00 UTC
  assert.ok(ics.includes('DTEND:20261222T120000Z'));
  assert.ok(ics.includes('END:VCALENDAR'));
});

test('findOverdueOpenAppointments flags only past confirmed or pending appointments', () => {
  // 2026-12-21T13:00:00Z = 1405/09/30 16:30 Tehran
  const nowMs = Date.parse('2026-12-21T13:00:00Z');
  const base: AppointmentItem = {
    id: 'apt-1',
    referenceCode: 'R-1',
    businessId: 'b-1',
    businessSlug: 's-1',
    businessName: 'سالن',
    serviceId: 'srv-1',
    serviceTitle: 'خدمت',
    specialistId: 'sp-1',
    specialistName: 'متخصص',
    customerName: 'مشتری',
    customerPhoneMasked: '0912***0000',
    dateJalali: '1405/09/29',
    timeSlot: '10:00',
    durationMinutes: 60,
    priceToman: 500000,
    depositPaidToman: 100000,
    status: AppointmentStatus.Confirmed,
  };

  const list: AppointmentItem[] = [
    { ...base, id: 'past-confirmed', dateJalali: '1405/09/29', status: AppointmentStatus.Confirmed },
    { ...base, id: 'past-completed', dateJalali: '1405/09/29', status: AppointmentStatus.Completed },
    { ...base, id: 'past-noshow', dateJalali: '1405/09/29', status: AppointmentStatus.NoShow },
    { ...base, id: 'today-past', dateJalali: '1405/09/30', timeSlot: '14:00', durationMinutes: 60, status: AppointmentStatus.Pending },
    { ...base, id: 'today-upcoming', dateJalali: '1405/09/30', timeSlot: '18:00', durationMinutes: 60, status: AppointmentStatus.Confirmed },
    { ...base, id: 'future', dateJalali: '1405/10/02', timeSlot: '10:00', status: AppointmentStatus.Confirmed },
  ];

  const overdue = findOverdueOpenAppointments(list, nowMs, 30);
  assert.deepEqual(
    overdue.map((a) => a.id),
    ['past-confirmed', 'today-past']
  );
});
