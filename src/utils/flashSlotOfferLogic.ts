import {
  FlashSlotDiscountType,
  FlashSlotOfferItem,
  FlashSlotOfferStatus,
} from '../types';
import {
  formatPriceToman,
  parseTimeToMinutes,
  toEnglishDigitsClient,
  toPersianDigits,
} from './formatters';

export const FLASH_OFFER_DURATION_PRESETS_MINUTES = [
  { minutes: 30, label: '۳۰ دقیقه' },
  { minutes: 60, label: '۱ ساعت' },
  { minutes: 120, label: '۲ ساعت' },
  { minutes: 180, label: '۳ ساعت' },
  { minutes: 360, label: '۶ ساعت' },
] as const;

export function normalizeFlashDateKey(raw?: string | null): string {
  const cleaned = toEnglishDigitsClient(String(raw || ''))
    .trim()
    .replace(/-/g, '/');
  const m = cleaned.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!m) return cleaned;
  return `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}`;
}

export function resolveEffectiveFlashOfferStatus(
  offer: Pick<FlashSlotOfferItem, 'status' | 'expiresAtMs'>,
  nowMs = Date.now()
): FlashSlotOfferStatus {
  if (offer.status === 'CLAIMED') return 'CLAIMED';
  if (offer.status === 'CANCELLED') return 'CANCELLED';
  if (offer.status === 'EXPIRED' || offer.expiresAtMs <= nowMs) return 'EXPIRED';
  return 'ACTIVE';
}

export function computeFlashOfferPricing(params: {
  servicePriceToman: number;
  discountType: FlashSlotDiscountType;
  discountValue: number;
}): {
  originalPriceToman: number;
  discountAmountToman: number;
  finalPriceToman: number;
  discountBadgeText: string | null;
} {
  const originalPriceToman = Math.max(
    0,
    Math.round(Number(params.servicePriceToman) || 0)
  );
  const rawValue = Math.max(0, Math.round(Number(params.discountValue) || 0));

  if (params.discountType === 'PERCENT' && rawValue > 0 && originalPriceToman > 0) {
    const pct = Math.min(80, rawValue);
    const discountAmountToman = Math.min(
      originalPriceToman,
      Math.round((originalPriceToman * pct) / 100)
    );
    return {
      originalPriceToman,
      discountAmountToman,
      finalPriceToman: Math.max(0, originalPriceToman - discountAmountToman),
      discountBadgeText: `${toPersianDigits(pct)}٪ تخفیف ویژه`,
    };
  }

  if (params.discountType === 'FIXED' && rawValue > 0 && originalPriceToman > 0) {
    const maxAllowedDiscount = Math.round(originalPriceToman * 0.8);
    const discountAmountToman = Math.min(maxAllowedDiscount, rawValue);
    return {
      originalPriceToman,
      discountAmountToman,
      finalPriceToman: Math.max(0, originalPriceToman - discountAmountToman),
      discountBadgeText: `${formatPriceToman(discountAmountToman)} تخفیف ویژه`,
    };
  }

  return {
    originalPriceToman,
    discountAmountToman: 0,
    finalPriceToman: originalPriceToman,
    discountBadgeText: null,
  };
}

export function formatFlashCountdownPersian(
  expiresAtMs: number,
  nowMs = Date.now()
): {
  expired: boolean;
  totalSecondsLeft: number;
  compactClock: string;
  humanLabel: string;
} {
  const diffMs = expiresAtMs - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return {
      expired: true,
      totalSecondsLeft: 0,
      compactClock: '۰۰:۰۰',
      humanLabel: 'مهلت به پایان رسید',
    };
  }
  const totalSecondsLeft = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSecondsLeft / 3600);
  const minutes = Math.floor((totalSecondsLeft % 3600) / 60);
  const seconds = totalSecondsLeft % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  const compactClock =
    hours > 0
      ? toPersianDigits(`${hh}:${mm}:${ss}`)
      : toPersianDigits(`${mm}:${ss}`);

  const humanLabel =
    hours > 0
      ? `${toPersianDigits(hours)} ساعت و ${toPersianDigits(minutes)} دقیقه مانده`
      : minutes > 0
        ? `${toPersianDigits(minutes)} دقیقه و ${toPersianDigits(seconds)} ثانیه مانده`
        : `${toPersianDigits(seconds)} ثانیه مانده`;

  return {
    expired: false,
    totalSecondsLeft,
    compactClock,
    humanLabel,
  };
}

/**
 * بررسی اینکه آیا یک بازه زمانی در تقویم عمومی به دلیل وجود پیشنهاد ساعت خالی با «قفل اختصاصی موقت» مسدود است یا خیر
 */
export function findExclusiveFlashOfferHoldConflict(params: {
  offers: ReadonlyArray<FlashSlotOfferItem>;
  businessId: string;
  businessSlug?: string;
  dateJalali: string;
  timeSlot: string;
  durationMinutes: number;
  specialistId?: string;
  bypassOfferToken?: string;
  nowMs?: number;
}): FlashSlotOfferItem | null {
  const nowMs = params.nowMs ?? Date.now();
  const targetDateKey = normalizeFlashDateKey(params.dateJalali);
  const slotStart = parseTimeToMinutes(params.timeSlot);
  if (slotStart < 0) return null;
  const slotEnd = slotStart + Math.max(15, params.durationMinutes || 30);
  const bypassToken = String(params.bypassOfferToken || '').trim();

  for (const offer of params.offers) {
    if (offer.holdMode !== 'EXCLUSIVE') continue;
    if (resolveEffectiveFlashOfferStatus(offer, nowMs) !== 'ACTIVE') continue;
    if (bypassToken && offer.token === bypassToken) continue;

    const sameBiz =
      offer.businessId === params.businessId ||
      (params.businessSlug && offer.businessSlug === params.businessSlug);
    if (!sameBiz) continue;

    if (normalizeFlashDateKey(offer.dateJalali) !== targetDateKey) continue;

    if (
      offer.specialistId &&
      params.specialistId &&
      offer.specialistId !== params.specialistId
    ) {
      continue;
    }

    const offerStart = parseTimeToMinutes(offer.timeSlot);
    if (offerStart < 0) continue;
    const offerEnd = offerStart + Math.max(15, offer.durationMinutes || 30);

    if (slotStart < offerEnd && slotEnd > offerStart) {
      return offer;
    }
  }

  return null;
}

export function buildFlashOfferPublicUrl(
  token: string,
  origin?: string
): string {
  const cleanOrigin =
    (origin && origin.trim()) ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://timeto24.ir');
  return `${cleanOrigin.replace(/\/+$/, '')}/offer/${encodeURIComponent(token)}`;
}

export function buildFlashOfferShareMessage(
  offer: FlashSlotOfferItem,
  origin?: string
): string {
  const url = buildFlashOfferPublicUrl(offer.token, origin);
  const pricing = computeFlashOfferPricing({
    servicePriceToman: offer.servicePriceToman,
    discountType: offer.discountType,
    discountValue: offer.discountValue,
  });
  const minsRemaining = Math.max(
    1,
    Math.ceil((offer.expiresAtMs - Date.now()) / 60_000)
  );
  const expiryText =
    minsRemaining >= 60
      ? `${toPersianDigits(Math.round((minsRemaining / 60) * 10) / 10)} ساعت`
      : `${toPersianDigits(minsRemaining)} دقیقه`;

  const discountPart = pricing.discountBadgeText
    ? ` با ${pricing.discountBadgeText}`
    : '';
  const holdPart =
    offer.holdMode === 'EXCLUSIVE'
      ? 'این ساعت به‌صورت اختصاصی تا پایان مهلت برای شما نگه داشته شده است.'
      : 'ظرفیت فوری است و پس از اولین رزرو یا پایان مهلت منقضی می‌شود.';

  return `✨ وقت خالی فوری در ${offer.businessName}\nخدمت: ${offer.serviceTitle}${discountPart}\nتاریخ: ${toPersianDigits(offer.dateJalali)} ساعت ${toPersianDigits(offer.timeSlot)}\n⏳ مهلت رزرو: فقط تا ${expiryText} دیگر\n${holdPart}\nرزرو آنی:\n${url}`;
}
