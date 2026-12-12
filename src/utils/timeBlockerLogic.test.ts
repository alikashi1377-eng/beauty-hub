import test from 'node:test';
import assert from 'node:assert/strict';
import {
  doesBlockedSlotApplyToDay,
  findBlockingReasonForSlot,
  getBlockedIntervalsForDay,
  validateBlockedTimeSlotInput,
} from './timeBlockerLogic';
import { buildCustomerBookingTimeSlots } from './formatters';
import { BlockedTimeSlotItem } from '../types';

test('single-day blocked slot applies only to matching Jalali date when active', () => {
  const block: BlockedTimeSlotItem = {
    id: 'blk-1',
    title: 'تایم ناهار',
    mode: 'SINGLE_DAY',
    dateJalali: '۱۴۰۵/۰۹/۱۶',
    startTime: '۱۴:۰۰',
    endTime: '۱۶:۰۰',
    scope: 'ALL',
    isActive: true,
    createdAtMs: 1,
  };

  assert.equal(
    doesBlockedSlotApplyToDay(block, { dateJalali: '1405/09/16', dayName: 'دوشنبه' }),
    true
  );
  assert.equal(
    doesBlockedSlotApplyToDay(block, { dateJalali: '۱۴۰۵/۰۹/۱۷', dayName: 'سه‌شنبه' }),
    false
  );
  assert.equal(
    doesBlockedSlotApplyToDay({ ...block, isActive: false }, { dateJalali: '۱۴۰۵/۰۹/۱۶' }),
    false
  );
});

test('weekly recurring blocked slot matches normalized Persian weekdays and service scopes', () => {
  const block: BlockedTimeSlotItem = {
    id: 'blk-2',
    title: 'کلاس آموزشی',
    mode: 'WEEKLY',
    weekdays: ['سه‌شنبه', 'پنج‌شنبه'],
    startTime: '۱۰:۰۰',
    endTime: '۱۲:۰۰',
    scope: 'SPECIFIC_SERVICES',
    serviceIds: ['srv-nail'],
    isActive: true,
    createdAtMs: 2,
  };

  assert.equal(
    doesBlockedSlotApplyToDay(block, { dayName: 'سه شنبه', serviceId: 'srv-nail' }),
    true
  );
  assert.equal(
    doesBlockedSlotApplyToDay(block, { dayName: 'سه‌شنبه', serviceId: 'srv-hair' }),
    false
  );
  assert.equal(
    doesBlockedSlotApplyToDay(block, { dayName: 'شنبه', serviceId: 'srv-nail' }),
    false
  );
});

test('buildCustomerBookingTimeSlots marks slots overlapping blocked intervals as unavailable', () => {
  const blocks: BlockedTimeSlotItem[] = [
    {
      id: 'blk-lunch',
      title: 'ناهار',
      mode: 'WEEKLY',
      weekdays: ['شنبه'],
      startTime: '۱۴:۰۰',
      endTime: '۱۶:۰۰',
      scope: 'ALL',
      isActive: true,
      createdAtMs: 10,
    },
  ];

  const intervals = getBlockedIntervalsForDay(blocks, { dayName: 'شنبه' });
  assert.equal(intervals.length, 1);
  assert.equal(
    findBlockingReasonForSlot(14 * 60, 60, intervals),
    'بسته‌شده (ناهار)'
  );

  const built = buildCustomerBookingTimeSlots({
    dayWorkingHour: {
      dayName: 'شنبه',
      isOpen: true,
      openTime: '۱۰:۰۰',
      closeTime: '۱۸:۰۰',
    },
    durationMinutes: 60,
    blockedIntervals: intervals,
  });

  const slot14 = built.allSlots.find((s) => s.time === '۱۴:۰۰');
  const slot16 = built.allSlots.find((s) => s.time === '۱۶:۰۰');
  assert.equal(slot14?.available, false);
  assert.match(slot14?.reason || '', /ناهار/);
  assert.equal(slot16?.available, true);
});

test('validateBlockedTimeSlotInput rejects inverted times and missing schedule', () => {
  const inverted = validateBlockedTimeSlotInput({
    title: 'تست',
    mode: 'SINGLE_DAY',
    dateJalali: '۱۴۰۵/۰۹/۱۶',
    startTime: '۱۶:۰۰',
    endTime: '۱۴:۰۰',
    scope: 'ALL',
  });
  assert.equal(inverted.valid, false);

  const missingDays = validateBlockedTimeSlotInput({
    title: 'تست',
    mode: 'WEEKLY',
    weekdays: [],
    startTime: '۱۴:۰۰',
    endTime: '۱۶:۰۰',
    scope: 'ALL',
  });
  assert.equal(missingDays.valid, false);

  const ok = validateBlockedTimeSlotInput({
    title: 'ناهار',
    mode: 'WEEKLY',
    weekdays: ['شنبه'],
    startTime: '14:00',
    endTime: '16:00',
    scope: 'ALL',
  });
  assert.equal(ok.valid, true);
});
