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
    .replace('ي', 'ی')
    .replace('ك', 'ک');
}

export function doesBlockedSlotApplyToDay(
  block: BlockedTimeSlotItem,
  context: {
    dateJalali?: string;
    dayName?: string;
    serviceId?: string;
  }
): boolean {
  if (!block || !block.isActive) return false;

  if (
    block.scope === 'SPECIFIC_SERVICES' &&
    context.serviceId &&
    Array.isArray(block.serviceIds) &&
    block.serviceIds.length > 0 &&
    !block.serviceIds.includes(context.serviceId)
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
    if (!context.dayName || !Array.isArray(block.weekdays) || block.weekdays.length === 0) {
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
