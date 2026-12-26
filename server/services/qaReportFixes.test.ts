import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import type { AuthenticatedUser } from '../auth/session';
import {
  acquireAppointmentSlotHoldInDb,
  createAppointmentInDb,
  createDiscountCodeInDb,
  createServiceInDb,
  deleteSpecialistInDb,
  updateBusinessProfileInDb,
  updateServiceInDb,
} from '../repositories/beautyhubRepository';
import { getUpcomingJalaliDays } from '../../src/utils/formatters';

const OWNER_USER: AuthenticatedUser = {
  sessionId: 'sess-owner-qa-1',
  userId: 'user-owner-qa-1',
  phone: '09123456789',
  fullName: 'مدیر سالن QA',
  defaultCity: 'تهران',
  roles: ['BUSINESS_OWNER'],
  isPlatformAdmin: false,
  businessMemberships: [],
};

const CUSTOMER_USER: AuthenticatedUser = {
  sessionId: 'sess-cust-qa-1',
  userId: 'user-cust-qa-1',
  phone: '09129998877',
  fullName: 'مشتری تست',
  defaultCity: 'تهران',
  roles: ['CUSTOMER'],
  isPlatformAdmin: false,
  businessMemberships: [],
};

function createMockPool(
  handler: (
    sql: string,
    params?: unknown[]
  ) => { rows: Record<string, unknown>[]; rowCount?: number } | Promise<{ rows: Record<string, unknown>[]; rowCount?: number }>
): { pool: Pool; executedSql: Array<{ sql: string; params?: unknown[] }> } {
  const executedSql: Array<{ sql: string; params?: unknown[] }> = [];
  const client = {
    query: async (sql: string, params?: unknown[]) => {
      executedSql.push({ sql, params });
      const res = await handler(sql, params);
      return {
        rows: res.rows,
        rowCount: res.rowCount ?? res.rows.length,
      };
    },
    release: () => {},
  };
  const pool = {
    connect: async () => client,
    query: client.query,
  } as unknown as Pool;
  return { pool, executedSql };
}

test('#14 Part 3: acquireAppointmentSlotHoldInDb auto-resolves owner specialist for spec-ind-<bizId> (direct salon manager mode) instead of throwing 404', async () => {
  const futureDate = getUpcomingJalaliDays(5)[2]?.dateJalali || '۱۴۰۵/۱۰/۲۰';
  const { pool, executedSql } = createMockPool((sql) => {
    const norm = sql.replace(/\s+/g, ' ').trim().toLowerCase();
    if (norm === 'begin' || norm === 'commit' || norm === 'rollback') {
      return { rows: [] };
    }
    if (norm.startsWith('create table if not exists appointment_slot_holds') || norm.startsWith('create index if not exists')) {
      return { rows: [] };
    }
    if (norm.includes('from businesses') && norm.includes('where id::text = $1')) {
      return {
        rows: [
          {
            id: '11111111-1111-1111-1111-111111111111',
            external_id: 'biz-qa-1',
            slug: 'qa-salon',
            name: 'سالن مدیریت مستقیم',
            city: 'تهران',
            approval_status: 'APPROVED',
          },
        ],
      };
    }
    if (norm.includes('from specialists') && norm.includes('legacy_demo_id = $2')) {
      // No specialist matches spec-ind-biz-qa-1 directly
      return { rows: [] };
    }
    if (norm.includes('from specialists') && norm.includes('order by created_at asc')) {
      // No specialist exists yet in salon -> should auto-create owner specialist
      return { rows: [] };
    }
    if (norm.startsWith('insert into specialists')) {
      return {
        rows: [
          {
            id: '22222222-2222-2222-2222-222222222222',
            external_id: '22222222-2222-2222-2222-222222222222',
          },
        ],
      };
    }
    if (norm.includes('pg_advisory_xact_lock') || norm.startsWith('delete from appointment_slot_holds')) {
      return { rows: [] };
    }
    if (norm.includes('from services') && norm.includes('duration_minutes')) {
      return { rows: [{ duration_minutes: 45 }] };
    }
    if (norm.includes('from business_meta_ext')) {
      return { rows: [] };
    }
    if (norm.includes('from appointments') && norm.includes('status in')) {
      return { rows: [] };
    }
    if (norm.includes('from appointment_slot_holds') && norm.includes('expires_at > now()')) {
      return { rows: [] };
    }
    if (norm.startsWith('insert into appointment_slot_holds')) {
      return {
        rows: [
          {
            hold_token: 'hold-qa-1',
            expires_at: new Date(Date.now() + 180_000).toISOString(),
          },
        ],
      };
    }
    return { rows: [] };
  });

  const hold = await acquireAppointmentSlotHoldInDb(pool, {
    businessSlugOrId: 'biz-qa-1',
    specialistId: 'spec-ind-biz-qa-1',
    serviceId: 'srv-1',
    dateJalali: futureDate,
    timeSlot: '۱۵:۰۰',
    customerUserId: CUSTOMER_USER.userId,
  });

  assert.ok(hold.holdToken);
  assert.ok(
    executedSql.some((q) => q.sql.toLowerCase().includes('insert into specialists')),
    'Should auto-create owner specialist when salon has none'
  );
});

test('#15: createAppointmentInDb rejects non-empty invalid phone "123" even in manual booking (never stores 09000000000)', async () => {
  const futureDate = getUpcomingJalaliDays(5)[2]?.dateJalali || '۱۴۰۵/۱۰/۲۰';
  const { pool } = createMockPool(() => ({ rows: [] }));

  await assert.rejects(
    () =>
      createAppointmentInDb(pool, OWNER_USER, {
        businessId: 'biz-qa-1',
        serviceId: 'srv-1',
        specialistId: 'sp-1',
        dateJalali: futureDate,
        timeSlot: '۱۵:۰۰',
        customerName: 'مشتری تست',
        customerPhone: '123',
        isManualBooking: true,
      }),
    /INVALID_IRAN_MOBILE_PHONE/
  );
});

test('#17: createAppointmentInDb SQL preserves existing business_customers.full_name by default on phone conflict', async () => {
  const futureDate = getUpcomingJalaliDays(5)[2]?.dateJalali || '۱۴۰۵/۱۰/۲۰';
  const { pool, executedSql } = createMockPool((sql) => {
    const norm = sql.replace(/\s+/g, ' ').trim().toLowerCase();
    if (norm.includes('from businesses') && norm.includes('where id::text = $1')) {
      return {
        rows: [
          {
            id: '11111111-1111-1111-1111-111111111111',
            external_id: 'biz-qa-1',
            slug: 'qa-salon',
            name: 'سالن QA',
            city: 'تهران',
            approval_status: 'APPROVED',
          },
        ],
      };
    }
    if (norm.includes('from business_members') || norm.includes('owner_user_id')) {
      return { rows: [{ member_role: 'OWNER', ok: 1 }] };
    }
    if (norm.includes('from services')) {
      return {
        rows: [
          {
            id: '33333333-3333-3333-3333-333333333333',
            external_id: 'srv-1',
            title: 'کوتاهی مو',
            duration_minutes: 45,
            price_toman: 400000,
          },
        ],
      };
    }
    if (norm.includes('from specialists')) {
      return {
        rows: [
          {
            id: '22222222-2222-2222-2222-222222222222',
            external_id: 'sp-1',
            full_name: 'سارا',
          },
        ],
      };
    }
    if (norm.includes('from users') && norm.includes('phone')) {
      return { rows: [{ id: 'user-existing-1' }] };
    }
    if (norm.startsWith('insert into appointments')) {
      return {
        rows: [
          {
            id: '44444444-4444-4444-4444-444444444444',
            external_id: 'apt-qa-1',
            reference_code: 'TT-QA1',
            status: 'CONFIRMED',
            created_at: new Date().toISOString(),
          },
        ],
      };
    }
    return { rows: [] };
  });

  await createAppointmentInDb(pool, OWNER_USER, {
    businessId: 'biz-qa-1',
    serviceId: 'srv-1',
    specialistId: 'sp-1',
    dateJalali: futureDate,
    timeSlot: '۱۵:۰۰',
    customerName: 'نام جدید متفاوت',
    customerPhone: '09123334455',
    isManualBooking: true,
    allowOutsideWorkingHours: true,
  });

  const customerUpsert = executedSql.find((q) =>
    q.sql.toLowerCase().includes('insert into business_customers')
  );
  assert.ok(customerUpsert, 'Expected business_customers upsert SQL');
  assert.equal(
    /full_name\s*=\s*excluded\.full_name\s*,/i.test(customerUpsert.sql),
    false,
    'Must NOT blindly overwrite existing business_customers.full_name on conflict'
  );
});

test('#18: createServiceInDb and updateServiceInDb reject durationMinutes = 0 instead of silently replacing with 45/60', async () => {
  const { pool } = createMockPool((sql) => {
    const norm = sql.replace(/\s+/g, ' ').trim().toLowerCase();
    if (norm.includes('from businesses')) {
      return {
        rows: [
          {
            id: '11111111-1111-1111-1111-111111111111',
            external_id: 'biz-qa-1',
            slug: 'qa-salon',
            name: 'سالن QA',
            city: 'تهران',
            approval_status: 'APPROVED',
          },
        ],
      };
    }
    if (norm.includes('from services s')) {
      return {
        rows: [
          {
            id: '33333333-3333-3333-3333-333333333333',
            business_id: '11111111-1111-1111-1111-111111111111',
            business_external_id: 'biz-qa-1',
            category_slug: 'haircut',
            category_label: 'کوتاهی مو',
            title: 'کوتاهی مو',
            description: '',
            duration_minutes: 45,
            price_toman: 350000,
            is_popular: false,
            is_active: true,
          },
        ],
      };
    }
    if (norm.includes('from business_members') || norm.includes('owner_user_id')) {
      return { rows: [{ member_role: 'OWNER', ok: 1 }] };
    }
    if (norm.includes('from categories')) {
      return { rows: [{ id: 'cat-1', slug: 'haircut', title: 'کوتاهی مو' }] };
    }
    return { rows: [] };
  });

  await assert.rejects(
    () =>
      createServiceInDb(pool, OWNER_USER, {
        businessId: 'biz-qa-1',
        categorySlug: 'haircut',
        category: 'کوتاهی مو',
        title: 'کوتاهی تست',
        durationMinutes: 0,
        priceToman: 350000,
        description: '',
      }),
    /INVALID_SERVICE_DURATION/
  );

  await assert.rejects(
    () =>
      updateServiceInDb(pool, OWNER_USER, 'srv-1', {
        durationMinutes: 0,
      }),
    /INVALID_SERVICE_DURATION/
  );
});

test('#23 & #24: updateBusinessProfileInDb rejects fake Sheba/Card and contradictory booking rules', async () => {
  const { pool } = createMockPool((sql) => {
    const norm = sql.replace(/\s+/g, ' ').trim().toLowerCase();
    if (norm.includes('from businesses') && norm.includes('where id::text = $1')) {
      return {
        rows: [
          {
            id: '11111111-1111-1111-1111-111111111111',
            external_id: 'biz-qa-1',
            slug: 'qa-salon',
            name: 'سالن QA',
            city: 'تهران',
            approval_status: 'APPROVED',
          },
        ],
      };
    }
    if (norm.includes('from business_members') || norm.includes('owner_user_id')) {
      return { rows: [{ member_role: 'OWNER', ok: 1 }] };
    }
    if (norm.includes('select * from businesses where id = $1')) {
      return {
        rows: [
          {
            id: '11111111-1111-1111-1111-111111111111',
            slug: 'qa-salon',
            name: 'سالن QA',
            city: 'تهران',
            neighborhood: 'ونک',
            address: 'ونک',
            phone_display: '۰۹۱۲۳۴۵۶۷۸۹',
            instagram_handle: null,
            short_description: 'توضیح',
            about_text: 'توضیح',
            map_lat: 35.7,
            map_lng: 51.4,
            subscription_plan: 'شروع رایگان',
            subscription_status: 'TRIAL',
            is_featured: false,
            primary_category_id: 'cat-1',
            type_label: 'سالن زیبایی زنانه',
          },
        ],
      };
    }
    if (norm.includes('from business_meta_ext')) {
      return { rows: [{ extra_json: {} }] };
    }
    return { rows: [] };
  });

  await assert.rejects(
    () =>
      updateBusinessProfileInDb(pool, OWNER_USER, 'biz-qa-1', {
        bankShebaNumber: 'IR111111111111111111111111',
      }),
    /INVALID_BANK_SHEBA/
  );

  await assert.rejects(
    () =>
      updateBusinessProfileInDb(pool, OWNER_USER, 'biz-qa-1', {
        bankCardNumber: '1111222233334444',
      }),
    /INVALID_BANK_CARD/
  );

  await assert.rejects(
    () =>
      updateBusinessProfileInDb(pool, OWNER_USER, 'biz-qa-1', {
        minAdvanceNoticeMinutes: 4320,
        maxFutureBookingDays: 2,
      }),
    /INVALID_BOOKING_RULES/
  );
});

test('#26: deleteSpecialistInDb deletes idle specialist and blocks deletion when active appointments exist', async () => {
  const { pool: idlePool, executedSql: idleSql } = createMockPool((sql) => {
    const norm = sql.replace(/\s+/g, ' ').trim().toLowerCase();
    if (norm.includes('from specialists sp')) {
      return {
        rows: [
          {
            id: '22222222-2222-2222-2222-222222222222',
            business_id: '11111111-1111-1111-1111-111111111111',
            business_external_id: 'biz-qa-1',
            external_id: 'sp-idle-1',
          },
        ],
      };
    }
    if (norm.includes('from business_members') || norm.includes('owner_user_id')) {
      return { rows: [{ member_role: 'OWNER', ok: 1 }] };
    }
    if (norm.includes('from appointments') && norm.includes('active_count')) {
      return { rows: [{ active_count: 0, total_count: 0 }] };
    }
    return { rows: [] };
  });

  const delRes = await deleteSpecialistInDb(idlePool, OWNER_USER, 'sp-idle-1');
  assert.equal(delRes.deleted, true);
  assert.ok(
    idleSql.some((q) => q.sql.toLowerCase().includes('delete from specialists'))
  );

  const { pool: busyPool } = createMockPool((sql) => {
    const norm = sql.replace(/\s+/g, ' ').trim().toLowerCase();
    if (norm.includes('from specialists sp')) {
      return {
        rows: [
          {
            id: '22222222-2222-2222-2222-222222222222',
            business_id: '11111111-1111-1111-1111-111111111111',
            business_external_id: 'biz-qa-1',
            external_id: 'sp-busy-1',
          },
        ],
      };
    }
    if (norm.includes('from business_members') || norm.includes('owner_user_id')) {
      return { rows: [{ member_role: 'OWNER', ok: 1 }] };
    }
    if (norm.includes('from appointments') && norm.includes('active_count')) {
      return { rows: [{ active_count: 2, total_count: 2 }] };
    }
    return { rows: [] };
  });

  await assert.rejects(
    () => deleteSpecialistInDb(busyPool, OWNER_USER, 'sp-busy-1'),
    /SPECIALIST_HAS_ACTIVE_APPOINTMENTS/
  );
});

test('#29: createDiscountCodeInDb rejects Persian characters in discount code (ABتست10)', async () => {
  const { pool } = createMockPool(() => ({ rows: [] }));

  await assert.rejects(
    () =>
      createDiscountCodeInDb(pool, OWNER_USER, {
        businessId: 'biz-qa-1',
        code: 'ABتست10',
        title: 'تخفیف تست',
        discountType: 'PERCENT',
        discountValue: 10,
        applyToAllServices: true,
        applicableServiceIds: [],
        isTimeLimited: false,
        firstVisitOnly: false,
        isActive: true,
        createdAtJalali: '۱۴۰۵/۱۰/۰۱',
      }),
    /INVALID_DISCOUNT_CODE_FORMAT/
  );
});
