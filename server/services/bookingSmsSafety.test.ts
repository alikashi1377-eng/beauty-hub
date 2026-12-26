import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import type { Pool } from 'pg';
import { createApiApp } from '../app';
import type { ServerEnvConfig } from '../config/env';
import { hashSessionSecretPart, signSessionToken } from '../auth/session';

const TEST_SESSION_SECRET = 's'.repeat(40);
const TEST_OTP_SECRET = 'o'.repeat(40);

async function startTestServer(pool: Pool, envOverrides?: Partial<ServerEnvConfig>) {
  const config: ServerEnvConfig = {
    nodeEnv: 'test',
    port: 0,
    dataMode: 'real',
    databaseUrl: 'postgresql://user:pass@localhost:5432/beautyhub',
    isDatabaseUrlValid: true,
    databaseSslMode: 'disable',
    poolMax: 2,
    connectionTimeoutMs: 5000,
    otpHmacSecret: TEST_OTP_SECRET,
    sessionSecret: TEST_SESSION_SECRET,
    sms: {
      provider: 'melipayamak',
      apiKey: 'test-token',
      sender: null,
      template: '568061',
      bookingOwnerTemplate: '579346',
      bookingCustomerTemplate: '579347',
      bookingCancelTemplate: '626460',
      reminderTemplate: '579348',
      patterns: {
        ownerCancelNotice: { bodyId: '626470', enabled: true },
        bookingCancel: { bodyId: '626460', enabled: true },
        bookingOwner: { bodyId: '579346', enabled: true },
        bookingCustomer: { bodyId: '579347', enabled: true },
        reminder: { bodyId: '579348', enabled: true },
      },
      apiUrl: null,
    },
    paymentGatewayProvider: 'zibal',
    paymentMerchantIdConfigured: true,
    initialAdminBootstrapToken: null,
    initialAdminPhone: null,
    ...envOverrides,
  };
  const app = createApiApp(config, pool);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function makeAuthBundle(sessionUuid: string) {
  const rawSecret = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionSecretPart(rawSecret);
  const authToken = signSessionToken(sessionUuid, rawSecret, TEST_SESSION_SECRET);
  return { sessionUuid, tokenHash, authToken };
}

test('PATCH /api/v1/appointments/:id/status uses a.time_slot_label (not a.time_slot) and sends ownerCancelNotice (626470) when customer cancels', async () => {
  const originalFetch = globalThis.fetch;
  const capturedSms: Array<{ bodyId: number; to: string; args: string[] }> = [];
  const { sessionUuid, authToken } = makeAuthBundle('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1');
  const custUserId = '11111111-1111-4111-8111-111111111111';
  const bizId = '22222222-2222-4222-8222-222222222222';
  const aptId = '33333333-3333-4333-8333-333333333333';

  const mockClient = {
    async query(sql: string) {
      const norm = sql.replace(/\s+/g, ' ').trim();
      if (norm === 'BEGIN' || norm === 'COMMIT' || norm === 'ROLLBACK') {
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('FROM user_sessions us')) {
        return {
          rows: [
            {
              session_id: sessionUuid,
              user_id: custUserId,
              expires_at: new Date(Date.now() + 3_600_000).toISOString(),
              revoked_at: null,
              user_is_active: true,
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM users u') && norm.includes('platform_admins')) {
        return {
          rows: [
            {
              id: custUserId,
              phone: '09123334455',
              full_name: 'سارا محمدی',
              default_city: 'اصفهان',
              user_is_active: true,
              admin_is_active: false,
              admin_revoked_at: null,
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM business_members')) {
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('FROM appointments') && norm.includes('FOR UPDATE')) {
        return {
          rows: [
            {
              id: aptId,
              business_id: bizId,
              customer_user_id: custUserId,
              customer_phone: '09123334455',
              status: 'CONFIRMED',
            },
          ],
          rowCount: 1,
        };
      }
      // Strict schema check: appointments table has time_slot_label, NOT time_slot!
      if (/\ba\.time_slot\b/.test(norm)) {
        throw new Error('column a.time_slot does not exist');
      }
      if (norm.includes('FROM appointments a') && norm.includes('JOIN businesses b')) {
        return {
          rows: [
            {
              business_name: 'سالن زیبایی رز',
              owner_phone: '09131112233',
              owner_user_phone: '09131112233',
              extra_owner_phone: '09131112233',
              customer_name: 'سارا محمدی',
              customer_phone: '09123334455',
              date_jalali: '۱۴۰۵/۱۰/۰۸',
              time_slot_label: '۱۶:۳۰',
            },
          ],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    },
    release() {},
  };

  const mockPool = {
    query: (sql: string) => mockClient.query(sql),
    connect: async () => mockClient,
  } as unknown as Pool;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr.includes('console.melipayamak.com')) {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      capturedSms.push({
        bodyId: Number(body.bodyId),
        to: String(body.to),
        args: Array.isArray(body.args) ? body.args : [],
      });
      return new Response(JSON.stringify({ recId: '555666777' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  const srv = await startTestServer(mockPool);
  try {
    const res = await fetch(`${srv.baseUrl}/api/v1/appointments/${aptId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        status: 'CANCELLED',
        cancelledByRole: 'CUSTOMER',
      }),
    });
    assert.equal(res.status, 200);
    await new Promise((r) => setTimeout(r, 80));

    const ownerCancelSms = capturedSms.find((s) => s.bodyId === 626470);
    assert.ok(ownerCancelSms, 'Expected ownerCancelNotice (626470) SMS to be sent to salon owner');
    assert.equal(ownerCancelSms.to, '09131112233');
    assert.deepEqual(ownerCancelSms.args, ['سالن زیبایی رز', 'سارا محمدی', '۱۴۰۵/۱۰/۰۸', '۱۶:۳۰']);
  } finally {
    globalThis.fetch = originalFetch;
    await srv.close();
  }
});

test('POST /api/v1/appointments/send-reminders blocks past and PENDING appointments even when stage is omitted', async () => {
  const originalFetch = globalThis.fetch;
  const capturedSms: Array<{ bodyId: number; to: string }> = [];
  const { sessionUuid, authToken } = makeAuthBundle('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2');
  const adminUserId = '11111111-1111-4111-8111-111111111119';

  const pastAptId = '44444444-4444-4444-8444-444444444441';
  const pendingAptId = '44444444-4444-4444-8444-444444444442';
  const confirmedUpcomingId = '44444444-4444-4444-8444-444444444443';
  const deliveredKeys = new Set<string>();

  const mockClient = {
    async query(sql: string, params?: unknown[]) {
      const norm = sql.replace(/\s+/g, ' ').trim();
      if (norm.includes('FROM user_sessions us')) {
        return {
          rows: [
            {
              session_id: sessionUuid,
              user_id: adminUserId,
              expires_at: new Date(Date.now() + 3_600_000).toISOString(),
              revoked_at: null,
              user_is_active: true,
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM users u') && norm.includes('platform_admins')) {
        return {
          rows: [
            {
              id: adminUserId,
              phone: '09138201042',
              full_name: 'مدیر کل',
              default_city: 'اصفهان',
              user_is_active: true,
              admin_is_active: true,
              admin_revoked_at: null,
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM business_members')) {
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('FROM appointments a') && norm.includes('WHERE a.id::text')) {
        const id = String(params?.[0] || '');
        if (id === pastAptId) {
          return {
            rows: [
              {
                id: pastAptId,
                status: 'CONFIRMED',
                service_starts_at: new Date(Date.now() - 48 * 3_600_000).toISOString(),
                customer_name: 'گذشته',
                customer_phone: '09120000001',
                business_name: 'سالن تست',
                date_jalali: '۱۴۰۵/۰۹/۰۱',
                time_slot_label: '۱۰:۰۰',
              },
            ],
            rowCount: 1,
          };
        }
        if (id === pendingAptId) {
          return {
            rows: [
              {
                id: pendingAptId,
                status: 'PENDING',
                service_starts_at: new Date(Date.now() + 5 * 3_600_000).toISOString(),
                customer_name: 'تاییدنشده',
                customer_phone: '09120000002',
                business_name: 'سالن تست',
                date_jalali: '۱۴۰۵/۱۰/۰۶',
                time_slot_label: '۱۵:۰۰',
              },
            ],
            rowCount: 1,
          };
        }
        if (id === confirmedUpcomingId) {
          return {
            rows: [
              {
                id: confirmedUpcomingId,
                status: 'CONFIRMED',
                service_starts_at: new Date(Date.now() + 10 * 3_600_000).toISOString(),
                customer_name: 'آینده تاییدشده',
                customer_phone: '09120000003',
                business_name: 'سالن تست',
                date_jalali: '۱۴۰۵/۱۰/۰۶',
                time_slot_label: '۲۰:۰۰',
              },
            ],
            rowCount: 1,
          };
        }
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('INSERT INTO appointment_reminder_deliveries')) {
        const key = `${String(params?.[0])}:${String(params?.[1])}`;
        if (deliveredKeys.has(key)) return { rows: [], rowCount: 0 };
        deliveredKeys.add(key);
        return { rows: [{ appointment_id: params?.[0] }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
    release() {},
  };

  const mockPool = {
    query: (sql: string, params?: unknown[]) => mockClient.query(sql, params),
    connect: async () => mockClient,
  } as unknown as Pool;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr.includes('console.melipayamak.com')) {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      capturedSms.push({ bodyId: Number(body.bodyId), to: String(body.to) });
      return new Response(JSON.stringify({ recId: '888999000' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  const srv = await startTestServer(mockPool);
  try {
    const payload = {
      items: [
        {
          appointmentId: pastAptId,
          phone: '09120000001',
          customerName: 'گذشته',
          businessName: 'سالن تست',
          dateJalali: '۱۴۰۵/۰۹/۰۱',
          timeSlot: '۱۰:۰۰',
        },
        {
          appointmentId: pendingAptId,
          phone: '09120000002',
          customerName: 'تاییدنشده',
          businessName: 'سالن تست',
          dateJalali: '۱۴۰۵/۱۰/۰۶',
          timeSlot: '۱۵:۰۰',
        },
        {
          appointmentId: confirmedUpcomingId,
          phone: '09120000003',
          customerName: 'آینده تاییدشده',
          businessName: 'سالن تست',
          dateJalali: '۱۴۰۵/۱۰/۰۶',
          timeSlot: '۲۰:۰۰',
        },
      ],
    };

    const res1 = await fetch(`${srv.baseUrl}/api/v1/appointments/send-reminders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    assert.equal(res1.status, 200);
    const body1 = (await res1.json()) as { sentCount: number };
    assert.equal(body1.sentCount, 1);
    assert.equal(capturedSms.length, 1);
    assert.equal(capturedSms[0].to, '09120000003');

    // Calling again immediately with same payload (even without stage!) must be deduplicated -> 0 sent
    const res2 = await fetch(`${srv.baseUrl}/api/v1/appointments/send-reminders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    assert.equal(res2.status, 200);
    const body2 = (await res2.json()) as { sentCount: number };
    assert.equal(body2.sentCount, 0);
    assert.equal(capturedSms.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
    await srv.close();
  }
});

test('POST /api/v1/appointments/notify-booking rejects unauthenticated callers with 401', async () => {
  const mockPool = {
    query: async () => ({ rows: [], rowCount: 0 }),
    connect: async () => ({
      query: async () => ({ rows: [], rowCount: 0 }),
      release() {},
    }),
  } as unknown as Pool;

  const srv = await startTestServer(mockPool);
  try {
    const res = await fetch(`${srv.baseUrl}/api/v1/appointments/notify-booking`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessSlug: 'royal-golzar',
        ownerPhone: '09131112233',
        customerName: 'هکر',
        customerPhone: '09123334455',
        dateJalali: '۱۴۰۵/۱۰/۰۸',
        timeSlot: '۱۶:۳۰',
      }),
    });
    assert.equal(res.status, 401);
  } finally {
    await srv.close();
  }
});

test('POST /api/v1/me/wallet/transactions blocks unverified self-TOPUP and unverified REFUND_CANCEL by regular customers', async () => {
  const { sessionUuid, authToken } = makeAuthBundle('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3');
  const custUserId = '11111111-1111-4111-8111-111111111118';

  const mockClient = {
    async query(sql: string) {
      const norm = sql.replace(/\s+/g, ' ').trim();
      if (norm === 'BEGIN' || norm === 'COMMIT' || norm === 'ROLLBACK') {
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('FROM user_sessions us')) {
        return {
          rows: [
            {
              session_id: sessionUuid,
              user_id: custUserId,
              expires_at: new Date(Date.now() + 3_600_000).toISOString(),
              revoked_at: null,
              user_is_active: true,
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM users u') && norm.includes('platform_admins')) {
        return {
          rows: [
            {
              id: custUserId,
              phone: '09125556677',
              full_name: 'کاربر عادی',
              default_city: 'اصفهان',
              user_is_active: true,
              admin_is_active: false,
              admin_revoked_at: null,
            },
          ],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    },
    release() {},
  };

  const mockPool = {
    query: (sql: string) => mockClient.query(sql),
    connect: async () => mockClient,
  } as unknown as Pool;

  const srv = await startTestServer(mockPool);
  try {
    // 1. Forged TOPUP without verified Zibal wallet_topup order -> must be rejected (403)
    const forgedTopup = await fetch(`${srv.baseUrl}/api/v1/me/wallet/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        type: 'TOPUP',
        amountToman: 5_000_000,
        title: 'شارژ جعلی',
        trackingCode: 'FAKE-TRACK-999',
      }),
    });
    assert.equal(forgedTopup.status, 403);

    // 2. Forged REFUND_CANCEL without a real cancelled appointment -> must be rejected (403)
    const forgedRefund = await fetch(`${srv.baseUrl}/api/v1/me/wallet/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        type: 'REFUND_CANCEL',
        amountToman: 1_000_000,
        title: 'استرداد جعلی',
        trackingCode: 'RF-FAKE-1',
        appointmentReferenceCode: 'NON-EXISTENT-REF',
      }),
    });
    assert.equal(forgedRefund.status, 403);
  } finally {
    await srv.close();
  }
});

test('updateAppointmentStatusInDb allows PLATFORM_ADMIN even when not listed in business_members', async () => {
  const { updateAppointmentStatusInDb } = await import('../repositories/beautyhubRepository');
  const aptId = '55555555-5555-4555-8555-555555555555';
  const bizId = '66666666-6666-4666-8666-666666666666';
  let updated = false;

  const mockClient = {
    async query(sql: string) {
      const norm = sql.replace(/\s+/g, ' ').trim();
      if (norm === 'BEGIN' || norm === 'COMMIT' || norm === 'ROLLBACK') {
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('FROM appointments') && norm.includes('FOR UPDATE')) {
        return {
          rows: [
            {
              id: aptId,
              business_id: bizId,
              customer_user_id: 'other-user-id',
              customer_phone: '09120001122',
              status: 'PENDING',
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM business_members')) {
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('UPDATE appointments')) {
        updated = true;
        return { rows: [], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
    release() {},
  };

  const mockPool = {
    connect: async () => mockClient,
  } as unknown as Pool;

  await updateAppointmentStatusInDb(
    mockPool,
    {
      sessionId: 'sess-admin',
      userId: 'admin-uuid',
      phone: '09138201042',
      fullName: 'ادمین کل',
      defaultCity: 'اصفهان',
      roles: ['CUSTOMER', 'PLATFORM_ADMIN'],
      isPlatformAdmin: true,
      businessMemberships: [],
    },
    aptId,
    'CONFIRMED' as never
  );
  assert.equal(updated, true);
});

test('POST /api/v1/app/sms/send refuses to deduct business SMS quota when marketing sender line is unconfigured, and actually dispatches via Melipayamak simple API when sender is configured', async () => {
  const originalFetch = globalThis.fetch;
  const { sessionUuid, authToken } = makeAuthBundle('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4');
  const ownerUserId = '11111111-1111-4111-8111-111111111120';
  const bizUuid = '77777777-7777-4777-8777-777777777777';
  let metaUpdateCount = 0;
  const sentSimpleCalls: Array<{ to: string; from: string; text: string }> = [];

  const mockClient = {
    async query(sql: string) {
      const norm = sql.replace(/\s+/g, ' ').trim();
      if (norm.includes('FROM user_sessions us')) {
        return {
          rows: [
            {
              session_id: sessionUuid,
              user_id: ownerUserId,
              expires_at: new Date(Date.now() + 3_600_000).toISOString(),
              revoked_at: null,
              user_is_active: true,
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM users u') && norm.includes('platform_admins')) {
        return {
          rows: [
            {
              id: ownerUserId,
              phone: '09131112233',
              full_name: 'صاحب سالن',
              default_city: 'اصفهان',
              user_is_active: true,
              admin_is_active: false,
              admin_revoked_at: null,
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM business_members bm')) {
        return {
          rows: [
            {
              business_id: bizUuid,
              business_external_id: 'biz-sms-1',
              business_slug: 'salon-sms',
              member_role: 'OWNER',
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM businesses b') && norm.includes('business_meta_ext')) {
        return {
          rows: [
            {
              id: bizUuid,
              slug: 'salon-sms',
              name: 'سالن تست پیامک',
              subscription_plan: 'پکیج حرفه‌ای',
              subscription_status: 'ACTIVE',
              created_at: new Date().toISOString(),
              extra_json: { extraSmsBalance: 50, smsSentCount: 0 },
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('INSERT INTO business_meta_ext')) {
        metaUpdateCount += 1;
        return { rows: [], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
    release() {},
  };

  const mockPool = {
    query: (sql: string) => mockClient.query(sql),
    connect: async () => mockClient,
  } as unknown as Pool;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr.includes('console.melipayamak.com/api/send/simple/')) {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      sentSimpleCalls.push({
        to: String(body.to || ''),
        from: String(body.from || ''),
        text: String(body.text || ''),
      });
      return new Response(JSON.stringify({ recId: '777888999' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  // 1) Without sender line configured -> MUST reject (400) and MUST NOT deduct quota in DB!
  const srvNoSender = await startTestServer(mockPool);
  try {
    const res1 = await fetch(`${srvNoSender.baseUrl}/api/v1/app/sms/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        businessId: 'biz-sms-1',
        recipientPhones: ['09123334455'],
        messageText: 'تخفیف ویژه هفته',
      }),
    });
    assert.equal(res1.status, 400);
    assert.equal(metaUpdateCount, 0, 'Must NOT deduct SMS balance when no SMS was actually sent');
  } finally {
    await srvNoSender.close();
  }

  // 2) With sender line configured -> MUST actually call Melipayamak simple API AND deduct quota!
  const srvWithSender = await startTestServer(mockPool, {
    sms: {
      provider: 'melipayamak',
      apiKey: 'test-token',
      sender: '50004001',
      template: '568061',
      apiUrl: null,
    },
  });
  try {
    const res2 = await fetch(`${srvWithSender.baseUrl}/api/v1/app/sms/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        businessId: 'biz-sms-1',
        recipientPhones: ['09123334455', '09126667788'],
        messageText: 'تخفیف ویژه هفته',
      }),
    });
    assert.equal(res2.status, 200);
    assert.equal(sentSimpleCalls.length, 2);
    assert.equal(metaUpdateCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
    await srvWithSender.close();
  }
});
