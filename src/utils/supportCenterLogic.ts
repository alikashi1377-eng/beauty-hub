import type { SupportTicketItem } from '../types';

export type SupportSenderRole = 'CUSTOMER' | 'BUSINESS_OWNER';

export interface SupportTicketFormInput {
  senderRole: SupportSenderRole;
  senderName: string;
  senderPhone: string;
  businessName: string;
  ticketTitle: string;
  ticketMessage: string;
}

export interface SupportTicketFieldErrors {
  senderName?: string;
  senderPhone?: string;
  businessName?: string;
  ticketTitle?: string;
  ticketMessage?: string;
}

export interface SupportTicketValidationResult {
  valid: boolean;
  normalizedPhone: string;
  error?: string;
  fieldErrors: SupportTicketFieldErrors;
}

/**
 * تبدیل ارقام فارسی و عربی شماره موبایل به انگلیسی و حذف فاصله‌ها
 * تا کاربران موبایل با کیبورد فارسی دچار خطای فرمت نشوند.
 */
export function normalizeMobileDigits(raw: string): string {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  return raw
    .trim()
    .replace(/[\s-]/g, '')
    .split('')
    .map((ch) => {
      const faIdx = persianDigits.indexOf(ch);
      if (faIdx >= 0) return String(faIdx);
      const arIdx = arabicDigits.indexOf(ch);
      if (arIdx >= 0) return String(arIdx);
      return ch;
    })
    .join('');
}

export function validateSupportTicketInput(
  input: SupportTicketFormInput
): SupportTicketValidationResult {
  const normalizedPhone = normalizeMobileDigits(input.senderPhone);
  const fieldErrors: SupportTicketFieldErrors = {};

  if (input.senderName.trim().length < 2) {
    fieldErrors.senderName = 'لطفاً نام و نام خانوادگی خود را وارد کنید.';
  }
  if (!normalizedPhone || !/^09\d{9}$/.test(normalizedPhone)) {
    fieldErrors.senderPhone =
      'لطفاً شماره موبایل ۱۱ رقمی معتبر (با شروع ۰۹) وارد کنید.';
  }
  if (input.senderRole === 'BUSINESS_OWNER' && !input.businessName.trim()) {
    fieldErrors.businessName = 'لطفاً نام سالن یا کسب‌وکار خود را وارد کنید.';
  }
  if (!input.ticketTitle.trim()) {
    fieldErrors.ticketTitle = 'لطفاً عنوان سوال یا درخواست خود را وارد کنید.';
  }
  if (!input.ticketMessage.trim()) {
    fieldErrors.ticketMessage = 'لطفاً شرح کامل پیام خود را وارد کنید.';
  }

  const firstError =
    fieldErrors.senderName ||
    fieldErrors.senderPhone ||
    fieldErrors.businessName ||
    fieldErrors.ticketTitle ||
    fieldErrors.ticketMessage;

  return {
    valid: !firstError,
    normalizedPhone,
    ...(firstError ? { error: firstError } : {}),
    fieldErrors,
  };
}

export function filterVisibleSupportTickets(
  tickets: SupportTicketItem[],
  options: {
    isPlatformAdmin: boolean;
    activeUserPhone: string;
  }
): SupportTicketItem[] {
  if (options.isPlatformAdmin) {
    return tickets;
  }
  const normalized = normalizeMobileDigits(options.activeUserPhone);
  if (!normalized) {
    return [];
  }
  return tickets.filter(
    (tck) => normalizeMobileDigits(tck.senderPhone) === normalized
  );
}
