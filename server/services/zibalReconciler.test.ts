import test from 'node:test';
import assert from 'node:assert/strict';
import { runZibalAutoReconcileCycle } from './zibalReconciler';
import type { ServerEnvConfig } from '../config/env';

function makeTestConfig(): ServerEnvConfig {
  return {
    nodeEnv: 'test',
    port: 3000,
    dataMode: 'real',
    databaseUrl: 'postgresql://user:pass@localhost:5432/beautyhub',
    isDatabaseUrlValid: true,
    databaseSslMode: 'disable',
    poolMax: 2,
    connectionTimeoutMs: 5000,
    otpHmacSecret: 'a'.repeat(40),
    sessionSecret: 'b'.repeat(40),
    sms: {
      provider: 'melipayamak',
      apiKey: 'test-token',
      sender: null,
      template: '568061',
      bookingOwnerTemplate: '579346',
      bookingCustomerTemplate: '579347',
      bookingCancelTemplate: '626460',
      reminderTemplate: '579348',
      apiUrl: null,
    },
    paymentGatewayProvider: 'zibal',
    paymentMerchantIdConfigured: true,
    initialAdminBootstrapToken: null,
    initialAdminPhone: null,
  };
}

test('runZibalAutoReconcileCycle never resends SMS for existing appointments, never sends premature customer confirmation SMS, and skips orders with missing createdAt', async () => {
  const originalFetch = globalThis.fetch;
  const nowMs = Date.parse('2026-12-26T10:00:00.000Z');
  const sentSms: Array<{ bodyId: number; to: string }> = [];

  const storedOrders = [
    // Order 1: verified recently, bookingPersisted missing/false, appointment ALREADY exists in DB -> MUST NOT send any SMS!
    {
      orderId: 'ZBL-OLD-EXIST',
      trackId: '100001',
      purpose: 'booking',
      businessId: 'biz-1',
      businessSlug: 'salon-test',
      businessName: 'سالن تست',
      amountToman: 150_000,
      customerPhone: '09121112233',
      customerName: 'مریم',
      bookingDraft: {
        serviceTitle: 'رنگ مو',
        dateJalali: '۱۴۰۵/۱۰/۰۵',
        timeSlot: '۱۲:۰۰',
        ownerPhone: '09131112233',
      },
      createdAt: new Date(nowMs - 2 * 3_600_000).toISOString(),
      verifiedAt: new Date(nowMs - 2 * 3_600_000).toISOString(),
      refNumber: 'REF-100001',
      bookingPersisted: false,
    },
    // Order 2: missing createdAt -> MUST be skipped, NOT reconciled
    {
      orderId: 'ZBL-NO-DATE',
      trackId: '100002',
      purpose: 'booking',
      businessId: 'biz-1',
      businessSlug: 'salon-test',
      businessName: 'سالن تست',
      amountToman: 150_000,
      customerPhone: '09121112233',
      customerName: 'سارا',
      bookingDraft: {
        serviceTitle: 'اصلاح',
        dateJalali: '۱۴۰۵/۱۰/۰۶',
        timeSlot: '۱۴:۰۰',
        ownerPhone: '09131112233',
      },
      createdAt: '',
      verifiedAt: new Date(nowMs - 48 * 3_600_000).toISOString(),
      refNumber: 'REF-100002',
      bookingPersisted: false,
    },
    // Order 3: genuinely new booking not yet in DB -> send ONLY owner SMS (579346), NEVER customer confirmation SMS (579347)
    {
      orderId: 'ZBL-NEW-PENDING',
      trackId: '100003',
      purpose: 'booking',
      businessId: 'biz-1',
      businessSlug: 'salon-test',
      businessName: 'سالن تست',
      amountToman: 200_000,
      customerPhone: '09124445566',
      customerName: 'نازنین',
      bookingDraft: {
        serviceTitle: 'فیشیال',
        dateJalali: '۱۴۰۵/۱۰/۰۷',
        timeSlot: '۱۵:۰۰',
        ownerPhone: '09131112233',
      },
      createdAt: new Date(nowMs - 10 * 60_000).toISOString(),
      verifiedAt: new Date(nowMs - 10 * 60_000).toISOString(),
      refNumber: 'REF-100003',
      bookingPersisted: false,
    },
  ];

  const mockClient = {
    async query(sql: string, params?: unknown[]) {
      const norm = sql.replace(/\s+/g, ' ').trim();
      if (norm.includes('FROM platform_kv_store')) {
        return { rows: [{ value_json: storedOrders }], rowCount: 1 };
      }
      if (norm.includes('INSERT INTO platform_kv_store')) {
        return { rows: [], rowCount: 1 };
      }
      if (norm.includes('FROM businesses b')) {
        return {
          rows: [
            {
              id: '44444444-4444-4444-8444-444444444444',
              external_id: 'biz-1',
              slug: 'salon-test',
              name: 'سالن تست',
              city: 'اصفهان',
              primary_category_id: 'cat-1',
              phone_display: '09131112233',
              owner_user_phone: '09131112233',
              extra_json: { ownerPhone: '09131112233' },
            },
          ],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM appointments a') && norm.includes('reference_code = ANY')) {
        const refs = Array.isArray(params?.[4]) ? (params[4] as string[]) : [];
        if (refs.includes('ZB-REF-100001')) {
          return {
            rows: [
              {
                id: 'apt-existing-1',
                external_id: 'apt-existing-1',
                reference_code: 'ZB-REF-100001',
                service_external_id: 'srv-1',
                service_title_snapshot: 'رنگ مو',
                specialist_external_id: 'spc-1',
                specialist_name_snapshot: 'سالن تست',
                customer_name: 'مریم',
                customer_phone: '09121112233',
                customer_phone_masked: '0912***233',
                date_jalali: '۱۴۰۵/۱۰/۰۵',
                time_slot_label: '۱۲:۰۰',
                duration_minutes_snapshot: 60,
                service_price_toman_snapshot: 500_000,
                status: 'PENDING',
                notes: null,
                customer_user_id: null,
              },
            ],
            rowCount: 1,
          };
        }
        return { rows: [], rowCount: 0 };
      }
      if (norm.includes('FROM services')) {
        return {
          rows: [{ id: '55555555-5555-4555-8555-555555555555', external_id: 'srv-1', title: 'فیشیال', duration_minutes: 60, price_toman: 500_000 }],
          rowCount: 1,
        };
      }
      if (norm.includes('FROM specialists')) {
        return {
          rows: [{ id: '66666666-6666-4666-8666-666666666666', external_id: 'spc-1', full_name: 'متخصص تست' }],
          rowCount: 1,
        };
      }
      if (norm.includes('INSERT INTO appointments')) {
        return { rows: [{ id: 'apt-new-3', external_id: 'apt-new-3' }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
    release() {},
  };

  const mockPool = {
    query: (sql: string, params?: unknown[]) => mockClient.query(sql, params),
    connect: async () => mockClient,
  };

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    if (urlStr.includes('console.melipayamak.com')) {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      sentSms.push({ bodyId: Number(body.bodyId), to: String(body.to) });
      return new Response(JSON.stringify({ recId: '987654321' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  try {
    const res = await runZibalAutoReconcileCycle({
      pool: mockPool as never,
      config: makeTestConfig(),
      merchantId: 'live-merchant-123',
      nowMs,
    });

    // Order 2 (missing createdAt) must NOT even be checked
    assert.equal(res.checkedCount, 2);

    // Exactly ONE SMS sent: owner SMS (579346) for Order 3 ONLY!
    // ZERO SMS for Order 1 (alreadyExisted=true), ZERO customer SMS (579347) for PENDING Order 3!
    assert.equal(sentSms.length, 1);
    assert.equal(sentSms[0].bodyId, 579346);
    assert.equal(sentSms[0].to, '09131112233');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

