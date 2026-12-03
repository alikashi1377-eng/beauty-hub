import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AppointmentItem, AppointmentStatus } from '../../types';
import {
  buildAppointmentDedupeSignature,
  matchAppointmentOwnedByCustomer,
  shouldKeepLocalSavedAppointmentOnSync,
} from '../appointmentSync';
import { computeBusinessDashboardOverview } from '../panelBusinessLogic';

const makeManualApt = (overrides?: Partial<AppointmentItem>): AppointmentItem => ({
  id: 'apt-manual-1700000000000',
  referenceCode: 'MN-512345',
  businessId: 'biz-salon-1',
  businessSlug: 'niloofar-salon',
  businessName: 'سالن نیلوفر',
  customerName: 'سارا محمدی',
  customerPhone: '09131234567',
  customerPhoneMasked: '09131234567',
  serviceId: 'srv-1',
  serviceTitle: 'رنگ و لایت تخصصی',
  specialistId: 'spc-1',
  specialistName: 'نیلوفر رضایی',
  dateJalali: '۱۴۰۵/۰۹/۱۵',
  timeSlot: '۱۱:۰۰',
  durationMinutes: 60,
  priceToman: 1_200_000,
  depositPaidToman: 0,
  createdAtMs: Date.now() - 30 * 60 * 1000, // 30 minutes ago
  status: AppointmentStatus.Confirmed,
  bookingSource: 'MANUAL',
  ...overrides,
});

describe('Manual Appointment Sync, Persistence & Customer Visibility', () => {
  it('retains locally created manual appointments across authoritative background server syncs', () => {
    const oldManualApt = makeManualApt();
    assert.equal(
      shouldKeepLocalSavedAppointmentOnSync({
        item: oldManualApt,
        authoritativeFromServer: true,
        nowMs: Date.now(),
      }),
      true
    );

    const oldOnlineGhost = makeManualApt({
      id: 'apt-live-1700000000000',
      referenceCode: 'TM-404111',
      bookingSource: 'ONLINE',
    });
    assert.equal(
      shouldKeepLocalSavedAppointmentOnSync({
        item: oldOnlineGhost,
        authoritativeFromServer: true,
        nowMs: Date.now(),
      }),
      false
    );
  });

  it('deduplicates manual and server-synced appointments across Persian/English digits', () => {
    const localManual = makeManualApt({
      dateJalali: '۱۴۰۵/۰۹/۰۵',
      timeSlot: '۰۹:۳۰',
      customerPhone: '۰۹۱۳۱۲۳۴۵۶۷',
    });
    const serverSynced = makeManualApt({
      id: 'uuid-server-999',
      referenceCode: 'MN-512345',
      dateJalali: '1405/9/5',
      timeSlot: '9:30',
      customerPhone: '+989131234567',
    });

    assert.equal(
      buildAppointmentDedupeSignature(localManual),
      buildAppointmentDedupeSignature(serverSynced)
    );
  });

  it('shows manual appointment in the target customer upcoming list and isolates other users', () => {
    const manualApt = makeManualApt({
      customerPhone: '۰۹۱۳۱۲۳۴۵۶۷',
      customerPhoneMasked: '۰۹۱۳***۴۵۶۷',
    });

    // Real customer with matching phone (English or Persian digits) sees it
    assert.equal(
      matchAppointmentOwnedByCustomer(manualApt, {
        fullName: 'سارا محمدی',
        phone: '09131234567',
      }),
      true
    );

    // Different customer or salon owner with different phone MUST NOT see it
    assert.equal(
      matchAppointmentOwnedByCustomer(manualApt, {
        fullName: 'مدیر سالن',
        phone: '09139990000',
      }),
      false
    );
  });

  it('includes future manual appointments sorted chronologically in dashboard upcomingFutureAppointments', () => {
    const todayJalali = '۱۴۰۵/۰۹/۱۱';
    const aptLater = makeManualApt({
      id: 'apt-manual-later',
      dateJalali: '۱۴۰۵/۰۹/۱۴',
      timeSlot: '۱۶:۰۰',
    });
    const aptTomorrowEarly = makeManualApt({
      id: 'apt-manual-tomorrow',
      dateJalali: '۱۴۰۵/۰۹/۱۲',
      timeSlot: '۱۰:۰۰',
    });
    const aptToday = makeManualApt({
      id: 'apt-manual-today',
      dateJalali: '۱۴۰۵/۰۹/۱۱',
      timeSlot: '۱۱:۳۰',
    });

    const overview = computeBusinessDashboardOverview({
      business: {
        id: 'biz-salon-1',
        slug: 'niloofar-salon',
        name: 'سالن نیلوفر',
      },
      appointments: [aptLater, aptToday, aptTomorrowEarly],
      customers: [],
      dailyIncomeLogs: [],
      todayJalali,
    });

    assert.equal(overview.todayTotalCount, 1);
    assert.equal(overview.todayAppointments[0].id, 'apt-manual-today');
    assert.equal(overview.upcomingFutureDaysCount, 2);
    assert.deepEqual(
      overview.upcomingFutureAppointments.map((a) => a.id),
      ['apt-manual-tomorrow', 'apt-manual-later']
    );
  });
});
