import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerBookingTimeSlots,
  findWorkingHourForDay,
  formatCustomerWorkingHourMinimal,
  formatServicePriceDisplay,
  formatServicePriceShort,
  formatWorkingHourBreakLabel,
  formatWorkingHourDisplay,
  isTimeSlotWithinWorkingHours,
  resolveEffectiveWorkingHour,
} from '../formatters';

describe('Timeto Pricing & Split-Shift Working Hours Formatters', () => {
  it('formats FIXED service price accurately', () => {
    const label = formatServicePriceDisplay({
      priceToman: 980_000,
      pricingType: 'FIXED',
    });
    assert.equal(label, '۹۸۰ هزار تومان');
  });

  it('formats RANGE service price accurately with min and max', () => {
    const label = formatServicePriceDisplay({
      priceToman: 850_000,
      maxPriceToman: 1_250_000,
      pricingType: 'RANGE',
    });
    assert.equal(label, 'از ۸۵۰ هزار تا ۱.۲۵ میلیون تومان');

    const shortLabel = formatServicePriceShort({
      priceToman: 850_000,
      maxPriceToman: 1_250_000,
      pricingType: 'RANGE',
    });
    assert.equal(shortLabel, 'از ۸۵۰ هزار تا ۱.۲۵ میلیون تومان');
  });

  it('formats STARTING_FROM service price with consultation note', () => {
    const label = formatServicePriceDisplay({
      priceToman: 700_000,
      pricingType: 'STARTING_FROM',
    });
    assert.equal(label, 'شروع از ۷۰۰ هزار تومان');
  });

  it('formats split-shift working hours with midday break', () => {
    const continuous = formatWorkingHourDisplay({
      dayName: 'شنبه',
      isOpen: true,
      openTime: '۱۰:۰۰',
      closeTime: '۲۱:۰۰',
      hasBreak: false,
    });
    assert.equal(continuous, '۱۰:۰۰ تا ۲۱:۰۰');

    const split = formatWorkingHourDisplay({
      dayName: 'شنبه',
      isOpen: true,
      openTime: '۱۰:۰۰',
      closeTime: '۱۳:۰۰',
      hasBreak: true,
      secondOpenTime: '۱۶:۰۰',
      secondCloseTime: '۲۱:۰۰',
    });
    assert.equal(split, 'شیفت ۱: ۱۰:۰۰ تا ۱۳:۰۰ | شیفت ۲: ۱۶:۰۰ تا ۲۱:۰۰');
    assert.equal(
      formatWorkingHourBreakLabel({
        dayName: 'شنبه',
        isOpen: true,
        openTime: '۱۰:۰۰',
        closeTime: '۱۳:۰۰',
        hasBreak: true,
        secondOpenTime: '۱۶:۰۰',
        secondCloseTime: '۲۱:۰۰',
      }),
      '۱۳:۰۰ تا ۱۶:۰۰'
    );
  });

  it('excludes midday break slots and prevents long services from spilling into break', () => {
    const wh = {
      dayName: 'شنبه',
      isOpen: true,
      openTime: '۱۰:۰۰',
      closeTime: '۱۳:۰۰',
      hasBreak: true,
      secondOpenTime: '۱۶:۰۰',
      secondCloseTime: '۲۱:۰۰',
    };

    // Morning shift (10:00 to 13:00)
    assert.equal(isTimeSlotWithinWorkingHours('۱۰:۳۰', wh, 30), true);
    assert.equal(isTimeSlotWithinWorkingHours('۱۲:۳۰', wh, 30), true);
    // 60-min service at 12:30 spills into break (13:00..13:30) -> blocked!
    assert.equal(isTimeSlotWithinWorkingHours('۱۲:۳۰', wh, 60), false);
    assert.equal(isTimeSlotWithinWorkingHours('۱۲:۰۰', wh, 60), true);

    // Midday break (13:00 to 16:00) -> excluded
    assert.equal(isTimeSlotWithinWorkingHours('۱۳:۰۰', wh, 30), false);
    assert.equal(isTimeSlotWithinWorkingHours('۱۳:۳۰', wh, 30), false);
    assert.equal(isTimeSlotWithinWorkingHours('۱۴:۳۰', wh, 30), false);
    assert.equal(isTimeSlotWithinWorkingHours('۱۵:۳۰', wh, 30), false);

    // Afternoon/evening shift (16:00 to 21:00)
    assert.equal(isTimeSlotWithinWorkingHours('۱۶:۰۰', wh, 60), true);
    assert.equal(isTimeSlotWithinWorkingHours('۲۰:۰۰', wh, 60), true);
    assert.equal(isTimeSlotWithinWorkingHours('۲۰:۳۰', wh, 60), false);
  });

  it('blocks all booking slots on closed/rest days and displays closed label', () => {
    const closedDay = {
      dayName: 'جمعه',
      isOpen: false,
      openTime: '۱۰:۰۰',
      closeTime: '۲۰:۰۰',
      hasBreak: false,
    };
    assert.equal(formatCustomerWorkingHourMinimal(closedDay), 'تعطیل (استراحت)');
    assert.equal(isTimeSlotWithinWorkingHours('۱۱:۰۰', closedDay, 30), false);
    const sched = buildCustomerBookingTimeSlots({
      dayWorkingHour: closedDay,
      durationMinutes: 30,
    });
    assert.equal(sched.allSlots.length, 0);
  });

  it('does not fabricate a fake afternoon shift when morning-only hasBreak is false or omitted', () => {
    const morningOnly = {
      dayName: 'پنج‌شنبه',
      isOpen: true,
      openTime: '۰۹:۰۰',
      closeTime: '۱۳:۳۰',
      hasBreak: false,
    };
    const effective = resolveEffectiveWorkingHour(morningOnly);
    assert.equal(effective?.hasBreak, false);
    assert.equal(isTimeSlotWithinWorkingHours('۱۶:۳۰', morningOnly, 30), false);
    const sched = buildCustomerBookingTimeSlots({
      dayWorkingHour: morningOnly,
      durationMinutes: 30,
    });
    assert.equal(
      sched.allSlots.some((s) => s.time === '۱۶:۰۰' || s.time === '۱۷:۰۰'),
      false
    );
  });

  it('matches Persian day names regardless of ZWNJ or spacing', () => {
    const hours = [
      { dayName: 'پنجشنبه', isOpen: true, openTime: '۰۹:۰۰', closeTime: '۱۴:۰۰' },
      { dayName: 'سه شنبه', isOpen: false, openTime: '۰۹:۰۰', closeTime: '۱۸:۰۰' },
    ];
    assert.equal(findWorkingHourForDay(hours, 'پنج‌شنبه')?.dayName, 'پنجشنبه');
    assert.equal(findWorkingHourForDay(hours, 'سه‌شنبه')?.isOpen, false);
  });
});

