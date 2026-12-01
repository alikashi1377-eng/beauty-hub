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

export interface SupportTicketValidationResult {
  valid: boolean;
  normalizedPhone: string;
  error?: string;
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
  if (!normalizedPhone || !/^09\d{9}$/.test(normalizedPhone)) {
    return {
      valid: false,
      normalizedPhone,
      error: 'لطفاً شماره موبایل ۱۱ رقمی معتبر (با شروع ۰۹) وارد کنید.',
    };
  }
  if (!input.ticketTitle.trim() || !input.ticketMessage.trim()) {
    return {
      valid: false,
      normalizedPhone,
      error: 'لطفاً عنوان و شرح کامل پیام خود را وارد کنید.',
    };
  }
  return {
    valid: true,
    normalizedPhone,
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
