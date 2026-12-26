import test from 'node:test';
import assert from 'node:assert/strict';
import { AppointmentStatus, type AppointmentItem } from '../types';
import * as bizNotif from './businessNotifications';

function makeApt(overrides: Partial<AppointmentItem> = {}): AppointmentItem {
  return {
    id: 'apt-1',
    referenceCode: 'BH-100001',
    businessId: 'biz-1',
    businessSlug: 'salon-1',
    businessName: 'سالن رز',
    serviceId: 'srv-1',
    serviceTitle: 'رنگ مو',
    specialistId: 'spc-1',
    specialistName: 'سارا',
    customerName: 'مریم رضایی',
    customerPhone: '09123334455',
    customerPhoneMasked: '0912***455',
    dateJalali: '۱۴۰۵/۱۰/۰۹',
    timeSlot: '۱۵:۰۰',
    durationMinutes: 60,
    priceToman: 900_000,
    status: AppointmentStatus.Pending,
    ...overrides,
  };
}

test('detectBusinessAppointmentTransitions detects new incoming bookings and customer cancellations for owner live sync', () => {
  const detector = (
    bizNotif as unknown as {
      detectBusinessAppointmentTransitions?: (params: {
        previousMap: Record<
          string,
          { status: AppointmentStatus; dateJalali: string; timeSlot: string }
        >;
        currentAppointments: AppointmentItem[];
      }) => Array<{ event: string; title: string; body: string; tag: string }>;
    }
  ).detectBusinessAppointmentTransitions;

  assert.equal(typeof detector, 'function', 'detectBusinessAppointmentTransitions must exist');

  const existingConfirmed = makeApt({
    id: 'apt-existing',
    status: AppointmentStatus.Confirmed,
  });
  const brandNewBooking = makeApt({
    id: 'apt-new',
    customerName: 'نگار کریمی',
    status: AppointmentStatus.Pending,
  });
  const cancelledByCustomer = makeApt({
    id: 'apt-cancelled',
    customerName: 'زهرا حسینی',
    status: AppointmentStatus.Cancelled,
    cancelledByRole: 'CUSTOMER',
  });

  const alerts = detector!({
    previousMap: {
      'apt-existing': {
        status: AppointmentStatus.Confirmed,
        dateJalali: existingConfirmed.dateJalali,
        timeSlot: existingConfirmed.timeSlot,
      },
      'apt-cancelled': {
        status: AppointmentStatus.Confirmed,
        dateJalali: cancelledByCustomer.dateJalali,
        timeSlot: cancelledByCustomer.timeSlot,
      },
    },
    currentAppointments: [existingConfirmed, brandNewBooking, cancelledByCustomer],
  });

  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].event, 'NEW_BOOKING');
  assert.ok(alerts[0].body.includes('نگار کریمی'));
  assert.equal(alerts[1].event, 'CANCELLED');
  assert.ok(alerts[1].title.includes('زهرا حسینی'));
});

test('shouldWaitBeforeInitializingNotificationSnapshot blocks snapshot initialization while initial data is loading', () => {
  const guard = (
    bizNotif as unknown as {
      shouldWaitBeforeInitializingNotificationSnapshot?: (params: {
        isLoadingInitialData: boolean;
        isBusinessWorkspaceLoading?: boolean;
      }) => boolean;
    }
  ).shouldWaitBeforeInitializingNotificationSnapshot;

  assert.equal(typeof guard, 'function', 'shouldWaitBeforeInitializingNotificationSnapshot must exist');
  assert.equal(guard!({ isLoadingInitialData: true, isBusinessWorkspaceLoading: false }), true);
  assert.equal(guard!({ isLoadingInitialData: false, isBusinessWorkspaceLoading: true }), true);
  assert.equal(guard!({ isLoadingInitialData: false, isBusinessWorkspaceLoading: false }), false);
});

