import crypto from 'node:crypto';

export const SLOT_HOLD_TTL_MINUTES = 5;
export const SLOT_HOLD_TTL_MS = SLOT_HOLD_TTL_MINUTES * 60 * 1000;
export const SLOT_HOLD_PAYMENT_GRACE_MS = 3 * 60 * 1000;

export type SlotHoldErrorCode =
  | 'SLOT_TEMPORARILY_HELD'
  | 'APPOINTMENT_OVERLAP_CONFLICT'
  | 'HOLD_EXPIRED_OR_NOT_FOUND';

export interface ActiveSlotWindow {
  startMs: number;
  endMs: number;
  source: 'APPOINTMENT' | 'HOLD';
  holdToken?: string;
  expiresAtMs?: number;
}

export interface SlotHoldConflictError extends Error {
  code?: string;
  errorCode: SlotHoldErrorCode;
  statusCode: 409;
  holdExpiresAtMs?: number;
  suggestedSlots?: string[];
}

export function generateSlotHoldToken(): string {
  return `hld_${crypto.randomBytes(18).toString('base64url')}`;
}

/**
 * بررسی تداخل ریاضی دو بازه نیمه‌باز زمانی [start, end)
 * برای جلوگیری از تداخل حتی وقتی ساعت شروع متفاوت است اما مدت + استراحت هم‌پوشانی دارد.
 */
export function doTimeWindowsOverlap(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  if (
    !Number.isFinite(aStartMs) ||
    !Number.isFinite(aEndMs) ||
    !Number.isFinite(bStartMs) ||
    !Number.isFinite(bEndMs)
  ) {
    return false;
  }
  return aStartMs < bEndMs && aEndMs > bStartMs;
}

/**
 * پیدا کردن اولین تداخل زمانی (ابتدا نوبت قطعی، سپس قفل موقت غیر از توکن همین کاربر)
 */
export function findSlotWindowConflict(params: {
  slotStartMs: number;
  slotOccupiedEndMs: number;
  activeWindows: ActiveSlotWindow[];
  excludeHoldToken?: string | null;
  nowMs?: number;
}): ActiveSlotWindow | null {
  const {
    slotStartMs,
    slotOccupiedEndMs,
    activeWindows,
    excludeHoldToken,
    nowMs = Date.now(),
  } = params;

  const cleanExclude = (excludeHoldToken || '').trim();
  let matchedHold: ActiveSlotWindow | null = null;

  for (const w of activeWindows) {
    if (w.source === 'HOLD') {
      if (typeof w.expiresAtMs === 'number' && w.expiresAtMs <= nowMs) {
        continue;
      }
      if (cleanExclude && w.holdToken === cleanExclude) {
        continue;
      }
    }
    if (doTimeWindowsOverlap(slotStartMs, slotOccupiedEndMs, w.startMs, w.endMs)) {
      if (w.source === 'APPOINTMENT') {
        return w;
      }
      if (!matchedHold) {
        matchedHold = w;
      }
    }
  }
  return matchedHold;
}

/**
 * ساخت خطای استاندارد ۴۰۹ با کد مشخص و پیشنهاد نزدیک‌ترین ساعت‌های آزاد
 */
export function createSlotConflictError(params: {
  errorCode: SlotHoldErrorCode;
  message?: string;
  holdExpiresAtMs?: number;
  suggestedSlots?: string[];
}): SlotHoldConflictError {
  const defaultMsg =
    params.errorCode === 'SLOT_TEMPORARILY_HELD'
      ? 'این ساعت در حال حاضر توسط کاربر دیگری در حال تکمیل و پرداخت است. لطفاً ساعت دیگری را انتخاب کنید.'
      : params.errorCode === 'HOLD_EXPIRED_OR_NOT_FOUND'
        ? 'زمان نگه‌داشت موقت این ساعت به پایان رسیده است. لطفاً ساعت را دوباره بررسی کنید.'
        : 'این بازه زمانی (با احتساب مدت خدمت و فاصله استراحت) برای این متخصص پر شده است. لطفاً ساعت دیگری را انتخاب کنید.';
  const err = new Error(params.message || defaultMsg) as SlotHoldConflictError;
  err.code = '23P01';
  err.errorCode = params.errorCode;
  err.statusCode = 409;
  err.holdExpiresAtMs = params.holdExpiresAtMs;
  err.suggestedSlots = params.suggestedSlots || [];
  return err;
}

/**
 * انتخاب نزدیک‌ترین ساعت‌های آزاد به عنوان پیشنهاد جایگزین هنگام برخورد دو کاربر
 */
export function pickNearestAvailableSlots(
  allSlots: Array<{ time: string; available: boolean }>,
  requestedTime: string,
  limit = 3
): string[] {
  const free = allSlots.filter((s) => s.available);
  if (free.length === 0) return [];
  const requestedIdx = allSlots.findIndex((s) => s.time === requestedTime);
  if (requestedIdx < 0) {
    return free.slice(0, limit).map((s) => s.time);
  }
  return free
    .map((s) => ({
      time: s.time,
      dist: Math.abs(allSlots.findIndex((x) => x.time === s.time) - requestedIdx),
    }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, limit)
    .map((x) => x.time);
}

/**
 * هماهنگ‌کننده قفل درون‌حافظه‌ای بر پایه کلید یکتا (برای تست‌های هم‌زمانی و جلوگیری از Race روی درخواست‌های موازی یک پروسه)
 */
export class InMemorySpecialistSlotLock {
  private queues = new Map<string, Promise<unknown>>();

  async runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.queues.get(key) || Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => gate);
    this.queues.set(key, chained);

    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (this.queues.get(key) === chained) {
        this.queues.delete(key);
      }
    }
  }
}
