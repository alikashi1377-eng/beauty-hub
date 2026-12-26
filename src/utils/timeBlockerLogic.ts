import { BlockedTimeMode, BlockedTimeSlotItem } from '../types';
import {
  formatMinutesToPersianTime,
  normalizeJalaliDateKey,
  parseTimeToMinutes,
} from './formatters';

export interface BlockedTimeInterval {
  start: number;
  end: number;
  title: string;
  id: string;
}

export interface TimeBlockerPreset {
  id: string;
  label: string;
  title: string;
  startTime: string;
  endTime: string;
  description: string;
}

export const PERSIAN_WEEKDAYS_ORDERED = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
] as const;

export const TIME_BLOCKER_PRESETS: TimeBlockerPreset[] = [
  {
    id: 'lunch',
    label: 'تایم ناهار (۱۴ تا ۱۶)',
    title: 'تایم ناهار و استراحت',
    startTime: '۱۴:۰۰',
    endTime: '۱۶:۰۰',
    description: '۲ ساعت استراحت ظهر بدون دریافت نوبت',
  },
  {
    id: 'morning-off',
    label: 'مرخصی صبح (۰۹ تا ۱۳)',
    title: 'مرخصی نیم‌روز صبح',
    startTime: '۰۹:۰۰',
    endTime: '۱۳:۰۰',
    description: 'بستن پذیرش در شیفت صبح',
  },
  {
    id: 'afternoon-off',
    label: 'مرخصی عصر (۱۶ تا ۲۱)',
    title: 'مرخصی نیم‌روز عصر',
    startTime: '۱۶:۰۰',
    endTime: '۲۱:۰۰',
    description: 'بستن پذیرش در شیفت عصر',
  },
  {
    id: 'late-close',
    label: 'بستن ۲ ساعت آخر (۱۹ تا ۲۱)',
    title: 'پایان زودتر کار امروز',
    startTime: '۱۹:۰۰',
    endTime: '۲۱:۰۰',
    description: 'عدم پذیرش در ساعات پایانی روز',
  },
];

export function normalizePersianWeekdayName(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک');
}

export function sanitizeBlockedTimeSlots(raw: unknown): BlockedTimeSlotItem[] {
  if (!Array.isArray(raw)) return [];
  const results: BlockedTimeSlotItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = String(obj.id || '').trim();
    const mode: BlockedTimeMode =
      obj.mode === 'WEEKLY' ? 'WEEKLY' : 'SINGLE_DAY';
    const startMin = parseTimeToMinutes(String(obj.startTime || ''));
    const endMin = parseTimeToMinutes(String(obj.endTime || ''));
    if (!id || startMin < 0 || endMin <= startMin) continue;
    const scope =
      obj.scope === 'SPECIFIC_SERVICES' ? 'SPECIFIC_SERVICES' : 'ALL';
    const serviceIds =
      scope === 'SPECIFIC_SERVICES' && Array.isArray(obj.serviceIds)
        ? Array.from(
            new Set(
              obj.serviceIds
                .map((sid) => String(sid || '').trim())
                .filter(Boolean)
            )
          )
        : undefined;
    const weekdays =
      mode === 'WEEKLY' && Array.isArray(obj.weekdays)
        ? Array.from(
            new Set(
              obj.weekdays.map((wd) => String(wd || '').trim()).filter(Boolean)
            )
          )
        : undefined;
    const dateJalali =
      mode === 'SINGLE_DAY' && typeof obj.dateJalali === 'string'
        ? obj.dateJalali.trim()
        : undefined;
    if (mode === 'SINGLE_DAY' && !dateJalali) continue;
    if (mode === 'WEEKLY' && (!weekdays || weekdays.length === 0)) continue;
    results.push({
      id,
      title: String(obj.title || 'ساعت بسته‌شده').trim() || 'ساعت بسته‌شده',
      mode,
      dateJalali,
      weekdays,
      startTime: formatMinutesToPersianTime(startMin),
      endTime: formatMinutesToPersianTime(endMin),
      scope,
      serviceIds,
      isActive: obj.isActive !== undefined ? Boolean(obj.isActive) : true,
      createdAtMs:
        typeof obj.createdAtMs === 'number' && Number.isFinite(obj.createdAtMs)
          ? obj.createdAtMs
          : Date.now(),
    });
  }
  return results;
}

export function doesBlockedSlotApplyToDay(
  block: BlockedTimeSlotItem,
  context: {
    dateJalali?: string;
    dayName?: string;
    serviceId?: string;
    serviceIds?: string[];
  }
): boolean {
  if (!block || !block.isActive) return false;

  const candidateServiceIds = Array.from(
    new Set(
      [context.serviceId, ...(context.serviceIds ?? [])]
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );

  if (
    block.scope === 'SPECIFIC_SERVICES' &&
    candidateServiceIds.length > 0 &&
    Array.isArray(block.serviceIds) &&
    block.serviceIds.length > 0 &&
    !candidateServiceIds.some((sid) => block.serviceIds!.includes(sid))
  ) {
    return false;
  }

  if (block.mode === 'SINGLE_DAY') {
    if (!block.dateJalali || !context.dateJalali) return false;
    return (
      normalizeJalaliDateKey(block.dateJalali) ===
      normalizeJalaliDateKey(context.dateJalali)
    );
  }

  if (block.mode === 'WEEKLY') {
    if (
      !context.dayName ||
      !Array.isArray(block.weekdays) ||
      block.weekdays.length === 0
    ) {
      return false;
    }
    const targetDay = normalizePersianWeekdayName(context.dayName);
    return block.weekdays.some(
      (wd) => normalizePersianWeekdayName(wd) === targetDay
    );
  }

  return false;
}

export function getBlockedIntervalsForDay(
  blocks: BlockedTimeSlotItem[] | undefined,
  context: {
    dateJalali?: string;
    dayName?: string;
    serviceId?: string;
    serviceIds?: string[];
  }
): BlockedTimeInterval[] {
  if (!Array.isArray(blocks) || blocks.length === 0) return [];

  const intervals: BlockedTimeInterval[] = [];
  for (const block of blocks) {
    if (!doesBlockedSlotApplyToDay(block, context)) continue;
    const start = parseTimeToMinutes(block.startTime);
    const end = parseTimeToMinutes(block.endTime);
    if (start >= 0 && end > start) {
      intervals.push({
        id: block.id,
        start,
        end,
        title: block.title || 'ساعت بسته‌شده',
      });
    }
  }
  return intervals.sort((a, b) => a.start - b.start);
}

export function findBlockingReasonForSlot(
  slotMinutes: number,
  durationMinutes: number,
  intervals: BlockedTimeInterval[]
): string | null {
  const dur = Math.max(15, Number(durationMinutes) || 30);
  const slotEnd = slotMinutes + dur;
  const match = intervals.find(
    (iv) => slotMinutes < iv.end && slotEnd > iv.start
  );
  if (!match) return null;
  return match.title ? `بسته‌شده (${match.title})` : 'بسته‌شده توسط سالن';
}

export function findBlockedSlotViolation(params: {
  blockedTimeSlots?: BlockedTimeSlotItem[];
  dateJalali?: string;
  dayName?: string;
  timeSlot?: string;
  durationMinutes?: number;
  serviceId?: string;
  serviceIds?: string[];
}): string | null {
  const startMin = parseTimeToMinutes(String(params.timeSlot || ''));
  if (startMin < 0) return null;
  const intervals = getBlockedIntervalsForDay(params.blockedTimeSlots, {
    dateJalali: params.dateJalali,
    dayName: params.dayName,
    serviceId: params.serviceId,
    serviceIds: params.serviceIds,
  });
  return findBlockingReasonForSlot(
    startMin,
    Math.max(15, Number(params.durationMinutes) || 30),
    intervals
  );
}

export interface ValidateBlockedTimeInput {
  title: string;
  mode: BlockedTimeMode;
  dateJalali?: string;
  weekdays?: string[];
  startTime: string;
  endTime: string;
  scope: 'ALL' | 'SPECIFIC_SERVICES';
  serviceIds?: string[];
}

export function validateBlockedTimeSlotInput(
  input: ValidateBlockedTimeInput
): { valid: true; normalizedStart: string; normalizedEnd: string } | { valid: false; error: string } {
  const startMin = parseTimeToMinutes(input.startTime);
  const endMin = parseTimeToMinutes(input.endTime);

  if (startMin < 0 || endMin < 0) {
    return { valid: false, error: 'ساعت شروع و پایان را به‌درستی انتخاب کنید.' };
  }
  if (endMin <= startMin) {
    return {
      valid: false,
      error: 'ساعت پایان باید بعد از ساعت شروع باشد.',
    };
  }
  if (endMin - startMin < 15) {
    return {
      valid: false,
      error: 'حداقل بازه بستن ساعت ۱۵ دقیقه است.',
    };
  }
  if (input.mode === 'SINGLE_DAY' && !String(input.dateJalali || '').trim()) {
    return {
      valid: false,
      error: 'تاریخ روز مورد نظر برای بستن ساعت را انتخاب کنید.',
    };
  }
  if (
    input.mode === 'WEEKLY' &&
    (!Array.isArray(input.weekdays) || input.weekdays.length === 0)
  ) {
    return {
      valid: false,
      error: 'حداقل یک روز هفته را برای تکرار هفتگی انتخاب کنید.',
    };
  }
  if (
    input.scope === 'SPECIFIC_SERVICES' &&
    (!Array.isArray(input.serviceIds) || input.serviceIds.length === 0)
  ) {
    return {
      valid: false,
      error: 'حداقل یک خدمت را انتخاب کنید یا حالت «همه خدمات» را بزنید.',
    };
  }

  return {
    valid: true,
    normalizedStart: formatMinutesToPersianTime(startMin),
    normalizedEnd: formatMinutesToPersianTime(endMin),
  };
}

export interface ConflictingAppointmentCandidate {
  id: string;
  businessId?: string;
  businessSlug?: string;
  customerName: string;
  serviceId?: string;
  serviceTitle: string;
  dateJalali: string;
  timeSlot: string;
  durationMinutes?: number;
  status: string;
}

/**
 * شناسایی نوبت‌های فعال (CONFIRMED / PENDING / IN_PROGRESS) که با بازه پیشنهادی مسدودسازی ساعت تداخل دارند
 */
export function findAppointmentsConflictingWithTimeBlock(params: {
  businessId: string;
  businessSlug?: string;
  appointments: ReadonlyArray<ConflictingAppointmentCandidate>;
  candidateBlock: {
    mode: BlockedTimeMode;
    dateJalali?: string;
    weekdays?: string[];
    startTime: string;
    endTime: string;
    scope: 'ALL' | 'SPECIFIC_SERVICES';
    serviceIds?: string[];
  };
  dateToDayName?: (dateJalali: string) => string | undefined;
}): ConflictingAppointmentCandidate[] {
  const { businessId, businessSlug, appointments, candidateBlock, dateToDayName } = params;
  const blockStart = parseTimeToMinutes(candidateBlock.startTime);
  const blockEnd = parseTimeToMinutes(candidateBlock.endTime);
  if (blockStart < 0 || blockEnd <= blockStart) return [];

  const ACTIVE_STATUSES = new Set(['CONFIRMED', 'PENDING', 'IN_PROGRESS']);
  const tempBlock: BlockedTimeSlotItem = {
    id: 'candidate-preview',
    title: 'preview',
    mode: candidateBlock.mode,
    dateJalali: candidateBlock.dateJalali,
    weekdays: candidateBlock.weekdays,
    startTime: candidateBlock.startTime,
    endTime: candidateBlock.endTime,
    scope: candidateBlock.scope,
    serviceIds: candidateBlock.serviceIds,
    isActive: true,
    createdAtMs: 0,
  };

  return appointments.filter((apt) => {
    const belongs =
      apt.businessId === businessId ||
      (Boolean(businessSlug) && apt.businessSlug === businessSlug);
    if (!belongs) return false;
    if (!ACTIVE_STATUSES.has(String(apt.status || '').toUpperCase())) {
      return false;
    }

    const aptStart = parseTimeToMinutes(apt.timeSlot);
    if (aptStart < 0) return false;
    const aptDur = Math.max(15, Number(apt.durationMinutes) || 45);
    const aptEnd = aptStart + aptDur;

    // بررسی تداخل بازه ساعتی
    if (!(aptStart < blockEnd && aptEnd > blockStart)) return false;

    const resolvedDayName = dateToDayName ? dateToDayName(apt.dateJalali) : undefined;
    return doesBlockedSlotApplyToDay(tempBlock, {
      dateJalali: apt.dateJalali,
      dayName: resolvedDayName,
      serviceId: apt.serviceId,
    });
  });
}
