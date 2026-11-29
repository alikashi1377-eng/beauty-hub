import { toEnglishDigitsClient, toPersianDigits } from './formatters';

const PLACEHOLDER_DATE_TOKENS = new Set([
  '',
  'امروز',
  'جدید',
  'ثبت جدید',
  'ثبت‌شده',
  'ثبت شده',
  'ثبت‌شده در سامانه',
  'فعال',
]);

/**
 * تشخیص اینکه آیا یک رشته تاریخ شمسی معتبر (مثل ۱۴۰۵/۰۸/۰۳) است یا یک مقدار نامعتبر/جایگزین
 * توجه: هرگز سال ۱۴۰۵ را فیک در نظر نگیر؛ سال جاری شمسی ۱۴۰۵ است و تاریخ‌های واقعی دیتابیس در این سال ثبت می‌شوند.
 */
export function isInvalidOrPlaceholderJalaliDate(raw?: string | null): boolean {
  if (!raw) return true;
  const trimmed = String(raw).trim();
  const eng = toEnglishDigitsClient(trimmed);
  if (PLACEHOLDER_DATE_TOKENS.has(trimmed) || PLACEHOLDER_DATE_TOKENS.has(eng)) {
    return true;
  }
  if (eng.startsWith('202') || eng.startsWith('19')) {
    return true;
  }
  return !/^(13|14)\d{2}\/\d{1,2}\/\d{1,2}$/.test(eng);
}

/**
 * نرمال‌سازی رشته تاریخ شمسی معتبر به فرمت استاندارد YYYY/MM/DD با ارقام انگلیسی برای مقایسه دقیق زمانی
 */
export function toCanonicalEnglishJalali(raw?: string | null): string | null {
  if (isInvalidOrPlaceholderJalaliDate(raw)) return null;
  const eng = toEnglishDigitsClient(String(raw || '').trim());
  const [y, m, d] = eng.split('/');
  if (!y || !m || !d) return null;
  return `${y}/${m.padStart(2, '0')}/${d.padStart(2, '0')}`;
}

/**
 * تبدیل timestamp میلادی (ms) به تاریخ شمسی استاندارد با ارقام فارسی (Asia/Tehran)
 */
export function formatMsToJalaliPersian(ms: number): string {
  try {
    const validMs = Number.isFinite(ms) ? ms : Date.now();
    const fmt = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = Object.fromEntries(
      fmt.formatToParts(new Date(validMs)).map((p) => [p.type, p.value])
    );
    if (parts.year && parts.month && parts.day) {
      return toPersianDigits(
        `${parts.year}/${parts.month.padStart(2, '0')}/${parts.day.padStart(2, '0')}`
      );
    }
  } catch {
    // fallback below
  }
  return toPersianDigits('1405/01/01');
}

/**
 * انتخاب قطعی تاریخ واقعی ثبت‌نام کاربر:
 * ۱. تاریخ واقعی دریافتی از سرور/دیتابیس همواره اولویت اول دارد (و کش قدیمی/آلوده مرورگر را اصلاح می‌کند).
 * ۲. اگر دو تاریخ معتبر وجود داشته باشد (مثلاً تاریخ سرور و کش قبلی)، تاریخ معتبر سرور یا قدیمی‌تر انتخاب می‌شود تا تاریخ کاربران هیچ‌گاه به «امروز» بازنویسی نشود.
 */
export function resolveAccurateJoinedJalali(params: {
  serverOrPrimaryCandidate?: string | null;
  cachedCandidate?: string | null;
  fallbackTimestampMs?: number | null;
  nowMs?: number;
}): {
  resolvedJalali: string;
  shouldUpdateCache: boolean;
} {
  const {
    serverOrPrimaryCandidate,
    cachedCandidate,
    fallbackTimestampMs,
    nowMs = Date.now(),
  } = params;

  const primaryEng = toCanonicalEnglishJalali(serverOrPrimaryCandidate);
  const cachedEng = toCanonicalEnglishJalali(cachedCandidate);

  if (primaryEng) {
    const normalizedPrimary = toPersianDigits(primaryEng);
    return {
      resolvedJalali: normalizedPrimary,
      shouldUpdateCache: cachedEng !== primaryEng,
    };
  }

  if (cachedEng) {
    return {
      resolvedJalali: toPersianDigits(cachedEng),
      shouldUpdateCache: false,
    };
  }

  if (
    typeof fallbackTimestampMs === 'number' &&
    Number.isFinite(fallbackTimestampMs) &&
    fallbackTimestampMs > 1700000000000
  ) {
    return {
      resolvedJalali: formatMsToJalaliPersian(fallbackTimestampMs),
      shouldUpdateCache: true,
    };
  }

  return {
    resolvedJalali: formatMsToJalaliPersian(nowMs),
    shouldUpdateCache: true,
  };
}
