/**
 * موتور استاندارد اتصال به مخاطبین گوشی (Contact Picker API) + پارسر امن فایل مخاطبین vCard (.vcf)
 * - در مرورگرهای پشتیبان (Chrome / Edge / Samsung Internet روی اندروید): باز شدن مستقیم دفترچه تلفن گوشی (تکی یا چندتایی)
 * - در آیفون (Safari / iOS) و دسکتاپ: پشتیبانی کامل از وارد کردن فایل .vcf (خروجی مخاطبین آیفون و گوگل) با دیکود UTF-8 و QUOTED-PRINTABLE برای اسامی فارسی
 */

export interface ImportedPhoneContact {
  fullName: string;
  phone: string;
  isDuplicate?: boolean;
}

export interface ContactsPickerResult {
  ok: boolean;
  contacts: ImportedPhoneContact[];
  skippedInvalidCount: number;
  cancelled?: boolean;
  error?: string;
}

interface BrowserContactEntry {
  name?: string[];
  tel?: string[];
}

interface NavigatorContactsApi {
  select: (
    properties: Array<'name' | 'tel' | 'email' | 'address' | 'icon'>,
    options?: { multiple?: boolean }
  ) => Promise<BrowserContactEntry[]>;
  getProperties?: () => Promise<string[]>;
}

function toEnglishDigitsContact(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/**
 * نرمال‌سازی هر فرمت شماره موبایل ایران (+989..., 00989..., 989..., 9..., 09...) به فرمت دقیق ۱۱ رقمی 09xxxxxxxxx
 */
export function normalizeContactIranMobile(raw?: string | null): string {
  if (!raw) return '';
  const digits = toEnglishDigitsContact(String(raw)).replace(/\D/g, '');
  if (!digits) return '';
  if (/^00989\d{9}$/.test(digits)) {
    return `0${digits.slice(4)}`;
  }
  if (/^989\d{9}$/.test(digits)) {
    return `0${digits.slice(2)}`;
  }
  if (/^09\d{9}$/.test(digits)) {
    return digits;
  }
  if (/^9\d{9}$/.test(digits)) {
    return `0${digits}`;
  }
  return '';
}

export function isNativeContactPickerSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { contacts?: NavigatorContactsApi };
  return Boolean(
    nav.contacts &&
      typeof nav.contacts.select === 'function' &&
      (typeof window === 'undefined' || window.isSecureContext !== false)
  );
}

/**
 * باز کردن دفترچه مخاطبین گوشی در مرورگرهای پشتیبان (تکی یا چندتایی)
 */
export async function pickContactsFromDevice(options: {
  multiple: boolean;
  existingPhones?: ReadonlySet<string>;
}): Promise<ContactsPickerResult> {
  if (!isNativeContactPickerSupported()) {
    return {
      ok: false,
      contacts: [],
      skippedInvalidCount: 0,
      error:
        'مرورگر این دستگاه دسترسی مستقیم به دفترچه تلفن را پشتیبانی نمی‌کند. می‌توانید فایل مخاطبین (.vcf) را انتخاب کنید.',
    };
  }

  try {
    const nav = navigator as Navigator & { contacts: NavigatorContactsApi };
    const picked = await nav.contacts.select(['name', 'tel'], {
      multiple: options.multiple,
    });
    if (!Array.isArray(picked) || picked.length === 0) {
      return {
        ok: true,
        contacts: [],
        skippedInvalidCount: 0,
        cancelled: true,
      };
    }

    const seenPhones = new Set<string>();
    const contacts: ImportedPhoneContact[] = [];
    let skippedInvalidCount = 0;

    for (const entry of picked) {
      const rawName = Array.isArray(entry?.name)
        ? String(entry.name.find((n) => String(n || '').trim()) || '').trim()
        : '';
      const rawTels = Array.isArray(entry?.tel) ? entry.tel : [];

      let foundValidForEntry = false;
      for (const tel of rawTels) {
        const normalized = normalizeContactIranMobile(tel);
        if (!normalized) continue;
        foundValidForEntry = true;
        if (seenPhones.has(normalized)) continue;
        seenPhones.add(normalized);
        contacts.push({
          fullName: rawName || `مشتری ${normalized.slice(-4)}`,
          phone: normalized,
          isDuplicate: options.existingPhones?.has(normalized) ?? false,
        });
        if (!options.multiple) {
          break;
        }
      }

      if (!foundValidForEntry) {
        skippedInvalidCount += 1;
      }

      if (!options.multiple && contacts.length >= 1) {
        break;
      }
    }

    return {
      ok: true,
      contacts,
      skippedInvalidCount,
    };
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'AbortError' || errName === 'InvalidStateError') {
      return {
        ok: true,
        contacts: [],
        skippedInvalidCount: 0,
        cancelled: true,
      };
    }
    return {
      ok: false,
      contacts: [],
      skippedInvalidCount: 0,
      error:
        'دسترسی به مخاطبین گوشی توسط مرورگر یا دستگاه مسدود شد. می‌توانید از فایل مخاطبین (.vcf) استفاده کنید.',
    };
  }
}

/**
 * دیکود رشته‌های QUOTED-PRINTABLE در فایل‌های vCard (به‌ویژه اسامی فارسی خروجی گوشی‌های اندروید و سامسونگ)
 */
export function decodeQuotedPrintableUtf8(raw: string): string {
  const cleaned = raw.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i += 1) {
    if (
      cleaned[i] === '=' &&
      i + 2 < cleaned.length &&
      /^[0-9A-Fa-f]{2}$/.test(cleaned.slice(i + 1, i + 3))
    ) {
      bytes.push(parseInt(cleaned.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const code = cleaned.charCodeAt(i);
      if (code < 128) {
        bytes.push(code);
      } else {
        const encoded = new TextEncoder().encode(cleaned[i]);
        for (const b of encoded) bytes.push(b);
      }
    }
  }
  try {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  } catch {
    return cleaned;
  }
}

function unescapeVcardText(raw: string): string {
  return raw
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ' ')
    .replace(/\\\\/g, '\\')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * تجزیه ایمن محتوای فایل vCard (.vcf — نسخه 2.1 / 3.0 / 4.0) به لیست مخاطبین دارای موبایل معتبر ایران
 */
export function parseVcardContactsText(
  rawText: string,
  existingPhones?: ReadonlySet<string>
): { contacts: ImportedPhoneContact[]; skippedInvalidCount: number } {
  if (!rawText || typeof rawText !== 'string') {
    return { contacts: [], skippedInvalidCount: 0 };
  }

  // ادغام خطوط ادامه‌دار طبق استاندارد RFC 6350 و QUOTED-PRINTABLE
  const unfolded = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/=\n/g, '')
    .replace(/\n[ \t]/g, '');

  const blocks = unfolded.split(/BEGIN:VCARD/i).slice(1);
  const seenPhones = new Set<string>();
  const contacts: ImportedPhoneContact[] = [];
  let skippedInvalidCount = 0;

  for (const block of blocks) {
    const endIdx = block.search(/END:VCARD/i);
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const lines = body.split('\n');

    let fnName = '';
    let structuredName = '';
    const phones: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0) continue;

      const metaPart = line.slice(0, colonIdx).toUpperCase();
      const valuePart = line.slice(colonIdx + 1).trim();
      if (!valuePart) continue;

      // حذف پیشوند گروه مثل item1.TEL
      const propName = metaPart.split(';')[0].replace(/^[^.]+\./, '');
      const isQuotedPrintable = metaPart.includes('QUOTED-PRINTABLE');

      const decodeVal = (v: string) =>
        unescapeVcardText(isQuotedPrintable ? decodeQuotedPrintableUtf8(v) : v);

      if (propName === 'FN') {
        const decoded = decodeVal(valuePart);
        if (decoded) fnName = decoded;
      } else if (propName === 'N' && !structuredName) {
        const parts = valuePart
          .split(';')
          .map((p) => decodeVal(p))
          .filter(Boolean);
        // ترتیب استاندارد N: نام‌خانوادگی;نام;نام‌میانی
        if (parts.length >= 2) {
          structuredName = `${parts[1]} ${parts[0]}`.trim();
        } else if (parts.length === 1) {
          structuredName = parts[0];
        }
      } else if (propName === 'TEL') {
        const normalized = normalizeContactIranMobile(valuePart);
        if (normalized) {
          phones.push(normalized);
        }
      }
    }

    if (phones.length === 0) {
      skippedInvalidCount += 1;
      continue;
    }

    const resolvedName = (fnName || structuredName).trim();
    for (const phone of phones) {
      if (seenPhones.has(phone)) continue;
      seenPhones.add(phone);
      contacts.push({
        fullName: resolvedName || `مشتری ${phone.slice(-4)}`,
        phone,
        isDuplicate: existingPhones?.has(phone) ?? false,
      });
    }
  }

  return { contacts, skippedInvalidCount };
}
