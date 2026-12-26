import test from 'node:test';
import assert from 'node:assert/strict';
import { AppointmentItem, AppointmentStatus, WorkingHourItem } from '../types';
import { getUpcomingJalaliDays } from './formatters';
import { resolveAppointmentFinancialBreakdown } from './financialEngine';
import {
  buildManualBookingSlots,
  computeAppointmentReminderSchedule,
  findDueAppointmentReminders,
  findSlotConflict,
  jalaliDateTimeToTimestampMs,
} from './manualBookingEngine';

function makeApt(overrides: Partial<AppointmentItem> = {}): AppointmentItem {
  return {
    id: 'apt-test-1',
    referenceCode: 'TM-100001',
    businessId: 'biz-1',
    businessSlug: 'salon-one',
    businessName: 'سالن نمونه',
    customerName: 'سارا محمدی',
    customerPhone: '09131112233',
    customerPhoneMasked: '09131112233',
    serviceId: 'srv-1',
    serviceTitle: 'کراتین و احیا مو',
    specialistId: 'sp-1',
    specialistName: 'مهسا کریمی',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeSlot: '۱۰:۰۰',
    durationMinutes: 60,
    priceToman: 900000,
    depositPaidToman: 0,
    status: AppointmentStatus.Confirmed,
    bookingSource: 'MANUAL',
    autoReminderEnabled: true,
    reminderOffsetsHours: [24, 3],
    ...overrides,
  };
}

const sampleWorkingHour: WorkingHourItem = {
  dayName: 'شنبه',
  isOpen: true,
  openTime: '۰۹:۰۰',
  closeTime: '۱۴:۰۰',
  hasBreak: false,
};

test('findSlotConflict blocks exact and partial overlapping durations but allows adjacent slots', () => {
  const existing = [
    makeApt({
      id: 'apt-10',
      timeSlot: '۱۰:۰۰',
      durationMinutes: 60, // 10:00 -> 11:00
    }),
  ];

  // Exact same time -> conflict
  const exact = findSlotConflict({
    appointments: existing,
    businessId: 'biz-1',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeSlot: '۱۰:۰۰',
    durationMinutes: 30,
    specialistId: 'sp-1',
    totalSpecialistsCount: 1,
  });
  assert.equal(exact.hasConflict, true);
  assert.equal(exact.conflictingAppointment?.id, 'apt-10');

  // Starts inside existing appointment (10:30) -> conflict
  const inside = findSlotConflict({
    appointments: existing,
    businessId: 'biz-1',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeSlot: '۱۰:۳۰',
    durationMinutes: 30,
    specialistId: 'sp-1',
    totalSpecialistsCount: 1,
  });
  assert.equal(inside.hasConflict, true);

  // Starts before (09:30) with 60-min duration -> overlaps 10:00 -> conflict
  const leadingOverlap = findSlotConflict({
    appointments: existing,
    businessId: 'biz-1',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeSlot: '۰۹:۳۰',
    durationMinutes: 60,
    specialistId: 'sp-1',
    totalSpecialistsCount: 1,
  });
  assert.equal(leadingOverlap.hasConflict, true);

  // Adjacent after (11:00) -> allowed
  const adjacentAfter = findSlotConflict({
    appointments: existing,
    businessId: 'biz-1',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeSlot: '۱۱:۰۰',
    durationMinutes: 60,
    specialistId: 'sp-1',
    totalSpecialistsCount: 1,
  });
  assert.equal(adjacentAfter.hasConflict, false);

  // Adjacent before (09:00 for 60 mins -> ends 10:00) -> allowed
  const adjacentBefore = findSlotConflict({
    appointments: existing,
    businessId: 'biz-1',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeSlot: '۰۹:۰۰',
    durationMinutes: 60,
    specialistId: 'sp-1',
    totalSpecialistsCount: 1,
  });
  assert.equal(adjacentBefore.hasConflict, false);
});

test('findSlotConflict ignores cancelled appointments and isolates different specialists', () => {
  const cancelledApt = makeApt({
    id: 'apt-cancelled',
    timeSlot: '۱۰:۰۰',
    durationMinutes: 60,
    status: AppointmentStatus.Cancelled,
  });
  const otherSpecialistApt = makeApt({
    id: 'apt-sp2',
    specialistId: 'sp-2',
    specialistName: 'نگار احمدی',
    timeSlot: '۱۱:۰۰',
    durationMinutes: 60,
  });

  const c1 = findSlotConflict({
    appointments: [cancelledApt],
    businessId: 'biz-1',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeSlot: '۱۰:۰۰',
    durationMinutes: 60,
    specialistId: 'sp-1',
    totalSpecialistsCount: 2,
  });
  assert.equal(c1.hasConflict, false);

  const c2 = findSlotConflict({
    appointments: [otherSpecialistApt],
    businessId: 'biz-1',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    timeSlot: '۱۱:۰۰',
    durationMinutes: 60,
    specialistId: 'sp-1',
    specialistName: 'مهسا کریمی',
    totalSpecialistsCount: 2,
  });
  assert.equal(c2.hasConflict, false);
});

test('buildManualBookingSlots blocks booked intervals and shift overflows', () => {
  const existing = [
    makeApt({
      id: 'apt-11',
      timeSlot: '۱۱:۰۰',
      durationMinutes: 60, // blocks 11:00 and 11:30 for a 30-min service
    }),
  ];

  const slots = buildManualBookingSlots({
    dayWorkingHour: sampleWorkingHour,
    appointments: existing,
    businessId: 'biz-1',
    dateJalali: '۱۴۰۵/۰۹/۱۰',
    durationMinutes: 60,
    specialistId: 'sp-1',
    totalSpecialistsCount: 1,
  });

  const byTime = new Map(slots.map((s) => [s.time, s]));
  assert.equal(byTime.get('۰۹:۰۰')?.available, true);
  assert.equal(byTime.get('۱۰:۰۰')?.available, true);
  // 10:30 + 60m = 11:30 overlaps 11:00-12:00
  assert.equal(byTime.get('۱۰:۳۰')?.available, false);
  assert.equal(byTime.get('۱۰:۳۰')?.reason, 'BOOKED');
  assert.equal(byTime.get('۱۱:۰۰')?.available, false);
  assert.equal(byTime.get('۱۱:۳۰')?.available, false);
  assert.equal(byTime.get('۱۲:۰۰')?.available, true);
  // 13:30 + 60m = 14:30 > 14:00 closeTime
  assert.equal(byTime.get('۱۳:۳۰')?.available, false);
  assert.equal(byTime.get('۱۳:۳۰')?.reason, 'OUTSIDE_HOURS');
});

test('jalaliDateTimeToTimestampMs and reminder scheduler handle next-week and due windows accurately', () => {
  const days = getUpcomingJalaliDays(15);
  const nextWeek = days[7]; // +7 days from today
  const nextWeekMs = jalaliDateTimeToTimestampMs(nextWeek.dateJalali, '۱۴:۰۰');
  assert.ok(nextWeekMs !== null, 'next week Jalali timestamp should resolve');

  const nowMs = Date.now();
  const diffDays = (nextWeekMs! - nowMs) / (24 * 60 * 60 * 1000);
  assert.ok(diffDays > 5.5 && diffDays < 8.5, `expected ~7 days ahead, got ${diffDays}`);

  const nextWeekApt = makeApt({
    id: 'apt-next-week',
    dateJalali: nextWeek.dateJalali,
    timeSlot: '۱۴:۰۰',
    autoReminderEnabled: true,
    reminderOffsetsHours: [24, 3],
  });

  // Right now (7 days before), reminder is SCHEDULED and must NOT fire early
  const scheduleNow = computeAppointmentReminderSchedule({
    dateJalali: nextWeekApt.dateJalali,
    timeSlot: nextWeekApt.timeSlot,
    autoReminderEnabled: true,
    reminderOffsetsHours: [24, 3],
    nowMs,
  });
  assert.equal(scheduleNow.status, 'SCHEDULED');
  assert.ok(scheduleNow.nextReminderAtMs !== null);
  assert.equal(findDueAppointmentReminders([nextWeekApt], nowMs).length, 0);

  // Simulate time advancing to 20 hours before next week's appointment -> 24H reminder fires!
  const twentyHoursBefore = nextWeekMs! - 20 * 60 * 60 * 1000;
  const due24 = findDueAppointmentReminders([nextWeekApt], twentyHoursBefore);
  assert.equal(due24.length, 1);
  assert.equal(due24[0].stage, '24H');
  assert.equal(due24[0].phone, '09131112233');

  // Once 24H reminder is marked sent, it must NOT duplicate
  const after24Sent = { ...nextWeekApt, reminder24hSentAtMs: twentyHoursBefore };
  assert.equal(findDueAppointmentReminders([after24Sent], twentyHoursBefore + 60_000).length, 0);

  // Simulate time advancing to 2 hours before appointment -> 3H reminder fires!
  const twoHoursBefore = nextWeekMs! - 2 * 60 * 60 * 1000;
  const due3 = findDueAppointmentReminders([after24Sent], twoHoursBefore);
  assert.equal(due3.length, 1);
  assert.equal(due3[0].stage, '3H');

  // Once 3H reminder is also sent, status becomes SENT_ALL and nothing else fires
  const afterAllSent = { ...after24Sent, reminder3hSentAtMs: twoHoursBefore };
  assert.equal(findDueAppointmentReminders([afterAllSent], twoHoursBefore + 60_000).length, 0);
  const finalSchedule = computeAppointmentReminderSchedule({
    dateJalali: afterAllSent.dateJalali,
    timeSlot: afterAllSent.timeSlot,
    autoReminderEnabled: true,
    reminderOffsetsHours: [24, 3],
    reminder24hSentAtMs: afterAllSent.reminder24hSentAtMs,
    reminder3hSentAtMs: afterAllSent.reminder3hSentAtMs,
    nowMs: twoHoursBefore + 60_000,
  });
  assert.equal(finalSchedule.status, 'SENT_ALL');
});

test('resolveAppointmentFinancialBreakdown keeps 0 online deposit for manual appointments without deposit', () => {
  const manualApt = makeApt({
    priceToman: 800000,
    depositPaidToman: 0,
    bookingSource: 'MANUAL',
  });
  const fin = resolveAppointmentFinancialBreakdown({
    appointment: manualApt,
    business: {
      depositEnabled: true,
      depositPercent: 25,
    } as never,
  });
  assert.equal(fin.baseDepositToman, 0);
  assert.equal(fin.salonNetDepositCreditedToman, 0);
  assert.equal(fin.remainingInSalonToman, 800000);
});

test('findDueAppointmentReminders only fires for CONFIRMED appointments (never PENDING) and ignores past appointments', () => {
  const days = getUpcomingJalaliDays(3);
  const tomorrow = days[1];
  const tomorrowMs = jalaliDateTimeToTimestampMs(tomorrow.dateJalali, '۱۴:۰۰')!;
  const checkNowMs = tomorrowMs - 10 * 60 * 60 * 1000;

  const pendingApt = makeApt({
    id: 'apt-pending-tomorrow',
    status: AppointmentStatus.Pending,
    dateJalali: tomorrow.dateJalali,
    timeSlot: '۱۴:۰۰',
    autoReminderEnabled: true,
  });
  const confirmedApt = makeApt({
    id: 'apt-confirmed-tomorrow',
    status: AppointmentStatus.Confirmed,
    dateJalali: tomorrow.dateJalali,
    timeSlot: '۱۴:۰۰',
    autoReminderEnabled: true,
  });

  const due = findDueAppointmentReminders([pendingApt, confirmedApt], checkNowMs);
  assert.equal(due.length, 1);
  assert.equal(due[0].appointment.id, 'apt-confirmed-tomorrow');
});
