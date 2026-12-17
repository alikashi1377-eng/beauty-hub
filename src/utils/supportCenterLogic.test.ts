import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterVisibleSupportTickets,
  normalizeMobileDigits,
  validateSupportTicketInput,
} from './supportCenterLogic';
import type { SupportTicketItem } from '../types';

test('normalizeMobileDigits converts Persian and Arabic digits and trims spaces', () => {
  assert.equal(normalizeMobileDigits(' ۰۹۱۳ ۸۲۰ ۱۰۴۲ '), '09138201042');
  assert.equal(normalizeMobileDigits('٠٩١٣٨٢٠١٠٤٢'), '09138201042');
  assert.equal(normalizeMobileDigits('0913-820-1042'), '09138201042');
});

test('validateSupportTicketInput rejects invalid phone and empty fields', () => {
  const badPhone = validateSupportTicketInput({
    senderRole: 'CUSTOMER',
    senderName: 'سارا',
    senderPhone: '091234',
    businessName: '',
    ticketTitle: 'پیگیری نوبت',
    ticketMessage: 'نوبت من تایید نشده',
  });
  assert.equal(badPhone.valid, false);
  assert.ok(badPhone.error);
  assert.ok(badPhone.fieldErrors?.senderPhone);
  assert.equal(badPhone.fieldErrors?.ticketTitle, undefined);
  assert.equal(badPhone.fieldErrors?.senderName, undefined);

  const missingNameAndMsg = validateSupportTicketInput({
    senderRole: 'CUSTOMER',
    senderName: ' ',
    senderPhone: '۰۹۱۳۱۲۳۴۵۶۷',
    businessName: '',
    ticketTitle: 'پیگیری نوبت',
    ticketMessage: '   ',
  });
  assert.equal(missingNameAndMsg.valid, false);
  assert.equal(missingNameAndMsg.normalizedPhone, '09131234567');
  assert.ok(missingNameAndMsg.fieldErrors?.senderName);
  assert.ok(missingNameAndMsg.fieldErrors?.ticketMessage);
  assert.equal(missingNameAndMsg.fieldErrors?.senderPhone, undefined);
});

test('validateSupportTicketInput accepts valid Persian-digit mobile and complete message', () => {
  const ok = validateSupportTicketInput({
    senderRole: 'BUSINESS_OWNER',
    senderName: 'امیرحسین',
    senderPhone: '۰۹۱۳۸۲۰۱۰۴۲',
    businessName: 'سالن ارکیده',
    ticketTitle: 'سوال درباره پلن',
    ticketMessage: 'می‌خواهم پلن سالانه فعال کنم.',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedPhone, '09138201042');
  assert.equal(ok.error, undefined);
});

test('filterVisibleSupportTickets isolates regular user tickets and shows all for admin', () => {
  const sampleTickets: SupportTicketItem[] = [
    {
      id: 'TCK-101',
      senderRole: 'CUSTOMER',
      senderName: 'سارا',
      senderPhone: '09131112233',
      categoryLabel: 'پیگیری نوبت',
      subject: 'سوال ۱',
      message: 'متن ۱',
      status: 'OPEN',
      createdAtJalali: '۱۴۰۵/۰۹/۱۰',
    },
    {
      id: 'TCK-102',
      senderRole: 'BUSINESS_OWNER',
      senderName: 'رضا',
      senderPhone: '09139998877',
      businessName: 'پیرایش رضا',
      categoryLabel: 'مالی',
      subject: 'سوال ۲',
      message: 'متن ۲',
      status: 'ANSWERED',
      adminReply: 'بررسی شد.',
      createdAtJalali: '۱۴۰۵/۰۹/۱۰',
    },
  ];

  assert.equal(
    filterVisibleSupportTickets(sampleTickets, {
      isPlatformAdmin: true,
      activeUserPhone: '',
    }).length,
    2
  );

  const filtered = filterVisibleSupportTickets(sampleTickets, {
    isPlatformAdmin: false,
    activeUserPhone: '۰۹۱۳۱۱۱۲۲۳۳',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'TCK-101');
});
