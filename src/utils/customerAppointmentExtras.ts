import { AppointmentItem, AppointmentStatus } from '../types';

/** تبدیل ارقام فارسی و عربی به انگلیسی */
function toAsciiDigits(value: string): string {
  return String(value || '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/** نرمال‌سازی شماره موبایل ایران به فرمت 09XXXXXXXXX */
export function normalizeIranPhoneForMessaging(raw?: string | null): string {
  const digits = toAsciiDigits(raw || '').replace(/\D+/g, '');
  if (/^989\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  if (/^00989\d{9}$/.test(digits)) return `0${digits.slice(4)}`;
  if (/^9\d{9}$/.test(digits)) return `0${digits}`;
  if (/^09\d{9}$/.test(digits)) return digits;
  return digits;
}

/**
 * ساخت لینک‌های ارسال دستی پیام از طریق گوشی یا واتساپ صاحب کسب‌وکار
 * تا زمان فعال‌سازی پترن پیامک رسمی، هیچ ادعای ارسال خودکاری نمایش داده نمی‌شود.
 */
export function buildOwnerShareMessageLinks(
  phone?: string | null,
  messageText?: string | null
): {
  normalizedPhone: string;
  isValidMobile: boolean;
  smsHref: string;
  whatsappHref: string;
} {
  const normalizedPhone = normalizeIranPhoneForMessaging(phone);
  const isValidMobile = /^09\d{9}$/.test(normalizedPhone);
  const cleanBody = String(messageText || '').trim();
  const encodedBody = encodeURIComponent(cleanBody);
  const waPhone = isValidMobile ? `98${normalizedPhone.slice(1)}` : '';

  return {
    normalizedPhone,
    isValidMobile,
    smsHref: isValidMobile
      ? cleanBody
        ? `sms:${normalizedPhone}?body=${encodedBody}`
        : `sms:${normalizedPhone}`
      : '',
    whatsappHref: isValidMobile
      ? cleanBody
        ? `https://wa.me/${waPhone}?text=${encodedBody}`
        : `https://wa.me/${waPhone}`
      : '',
  };
}

/** آماده‌سازی لیست یکتای شماره‌های موبایل معتبر برای کپی گروهی */
export function extractUniqueValidPhonesForCopy(
  phones: ReadonlyArray<string | undefined | null>
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of phones) {
    const norm = normalizeIranPhoneForMessaging(raw);
    if (/^09\d{9}$/.test(norm) && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }
  return out;
}

/** ساخت متن آماده یادآوری نوبت برای ارسال دستی توسط صاحب سالن */
export function buildAppointmentReminderText(input: {
  customerName?: string | null;
  businessName?: string | null;
  serviceTitle?: string | null;
  dateJalali?: string | null;
  timeSlot?: string | null;
}): string {
  const customer = String(input.customerName || 'مشتری عزیز').trim();
  const salon = String(input.businessName || 'مجموعه زیبایی ما').trim();
  const service = String(input.serviceTitle || 'خدمات رزروشده').trim();
  const date = String(input.dateJalali || '').trim();
  const time = String(input.timeSlot || '').trim();
  const whenPart = [date ? `تاریخ ${date}` : '', time ? `ساعت ${time}` : '']
    .filter(Boolean)
    .join(' ');

  return `${customer} عزیز، یادآوری نوبت شما در ${salon} برای «${service}»${whenPart ? ` در ${whenPart}` : ''}. در صورت نیاز به تغییر زمان، لطفاً با ما هماهنگ کنید.`;
}

function parseJalaliDateParts(raw?: string | null): {
  year: number;
  month: number;
  day: number;
} | null {
  const clean = toAsciiDigits(raw || '').trim();
  const m = clean.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1390 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function parseTimeSlotMinutes(raw?: string | null): number | null {
  const clean = toAsciiDigits(raw || '').trim();
  const m = clean.match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * تبدیل دقیق تاریخ شمسی (جلالی) به میلادی (الگوریتم استاندارد Jalaali-JS)
 */
export function jalaliToGregorian(
  jy: number,
  jm: number,
  jd: number
): { gy: number; gm: number; gd: number } {
  const jy1 = jy - 979;
  const jm1 = jm - 1;
  const jd1 = jd - 1;

  let jDayNo =
    365 * jy1 + Math.floor(jy1 / 33) * 8 + Math.floor(((jy1 % 33) + 3) / 4);
  for (let i = 0; i < jm1; i += 1) {
    jDayNo += i < 6 ? 31 : 30;
  }
  jDayNo += jd1;

  let gDayNo = jDayNo + 79;
  let gy = 1600 + 400 * Math.floor(gDayNo / 146097);
  gDayNo %= 146097;

  let leap = true;
  if (gDayNo >= 36525) {
    gDayNo -= 1;
    gy += 100 * Math.floor(gDayNo / 36524);
    gDayNo %= 36524;
    if (gDayNo >= 365) {
      gDayNo += 1;
    } else {
      leap = false;
    }
  }

  gy += 4 * Math.floor(gDayNo / 1461);
  gDayNo %= 1461;

  if (gDayNo >= 366) {
    leap = false;
    gDayNo -= 1;
    gy += Math.floor(gDayNo / 365);
    gDayNo %= 365;
  }

  const gDaysInMonth = [
    31,
    leap ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  let gmIdx = 0;
  while (gmIdx < 12 && gDayNo >= gDaysInMonth[gmIdx]) {
    gDayNo -= gDaysInMonth[gmIdx];
    gmIdx += 1;
  }

  return { gy, gm: gmIdx + 1, gd: gDayNo + 1 };
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

function escapeIcsText(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export interface AppointmentIcsInput {
  referenceCode: string;
  businessName: string;
  serviceTitle: string;
  dateJalali: string;
  timeSlot: string;
  durationMinutes?: number;
  location?: string;
}

/** ساخت محتوای استاندارد فایل تقویم (.ics) با زمان تهران (+03:30) */
export function buildAppointmentIcsContent(
  input: AppointmentIcsInput
): string | null {
  const jDate = parseJalaliDateParts(input.dateJalali);
  const startMinutes = parseTimeSlotMinutes(input.timeSlot);
  if (!jDate || startMinutes === null) return null;

  const { gy, gm, gd } = jalaliToGregorian(jDate.year, jDate.month, jDate.day);
  const durationMin = Math.max(15, Number(input.durationMinutes) || 60);

  // ساعت رسمی ایران (Asia/Tehran) در کل سال UTC+03:30 است
  const startUtcMs =
    Date.UTC(gy, gm - 1, gd, Math.floor(startMinutes / 60), startMinutes % 60) -
    210 * 60 * 1000;
  const endUtcMs = startUtcMs + durationMin * 60 * 1000;

  const formatUtcIcs = (ms: number): string => {
    const dt = new Date(ms);
    return `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(
      dt.getUTCDate()
    )}T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}00Z`;
  };

  const dtStamp = formatUtcIcs(Date.now());
  const summary = escapeIcsText(
    `نوبت ${input.serviceTitle} · ${input.businessName}`
  );
  const desc = escapeIcsText(
    `کد پیگیری: ${input.referenceCode}\nخدمت: ${input.serviceTitle}\nمجموعه: ${input.businessName}`
  );
  const loc = escapeIcsText(input.location || input.businessName);
  const uid = `${toAsciiDigits(input.referenceCode).replace(/[^A-Za-z0-9_-]/g, '') || Date.now()}@timeto.ir`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Timeto//Appointment Calendar//FA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${formatUtcIcs(startUtcMs)}`,
    `DTEND:${formatUtcIcs(endUtcMs)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    `LOCATION:${loc}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

/** دانلود مستقیم فایل .ics برای افزودن نوبت به تقویم گوشی یا سیستم */
export function downloadAppointmentIcs(input: AppointmentIcsInput): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  const content = buildAppointmentIcsContent(input);
  if (!content) return false;

  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeRef =
    toAsciiDigits(input.referenceCode).replace(/[^A-Za-z0-9_-]/g, '') || 'booking';
  link.download = `timeto-${safeRef}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

function getTehranNowParts(nowMs: number): {
  dateKey: number;
  minutes: number;
} | null {
  try {
    const dt = new Date(nowMs);
    const jalaliParts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dt);
    const y = Number(
      toAsciiDigits(jalaliParts.find((p) => p.type === 'year')?.value || '')
    );
    const m = Number(
      toAsciiDigits(jalaliParts.find((p) => p.type === 'month')?.value || '')
    );
    const d = Number(
      toAsciiDigits(jalaliParts.find((p) => p.type === 'day')?.value || '')
    );
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
      return null;
    }
    const timeParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(dt);
    const hh = Number(
      toAsciiDigits(timeParts.find((p) => p.type === 'hour')?.value || '0')
    );
    const mm = Number(
      toAsciiDigits(timeParts.find((p) => p.type === 'minute')?.value || '0')
    );
    return {
      dateKey: y * 10000 + m * 100 + d,
      minutes: (hh === 24 ? 0 : hh) * 60 + mm,
    };
  } catch {
    return null;
  }
}

/**
 * شناسایی نوبت‌های گذشته که هنوز در وضعیت باز («تاییدشده» یا «در انتظار») مانده‌اند
 * تا سالن‌دار با یک کلیک تکمیل یا عدم حضور (NoShow) / لغو آن‌ها را ثبت کند.
 */
export function findOverdueOpenAppointments(
  appointments: ReadonlyArray<AppointmentItem>,
  nowMs: number = Date.now(),
  graceMinutes: number = 30
): AppointmentItem[] {
  const nowParts = getTehranNowParts(nowMs);
  if (!nowParts) return [];

  return appointments.filter((apt) => {
    if (
      apt.status !== AppointmentStatus.Confirmed &&
      apt.status !== AppointmentStatus.Pending
    ) {
      return false;
    }
    const jDate = parseJalaliDateParts(apt.dateJalali);
    if (!jDate) return false;
    const aptDateKey = jDate.year * 10000 + jDate.month * 100 + jDate.day;
    if (aptDateKey < nowParts.dateKey) return true;
    if (aptDateKey > nowParts.dateKey) return false;

    const startMin = parseTimeSlotMinutes(apt.timeSlot);
    if (startMin === null) return false;
    const endMin = startMin + Math.max(15, Number(apt.durationMinutes) || 45);
    return endMin + graceMinutes <= nowParts.minutes;
  });
}
