import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID,
  resolveSmsConfig,
  type SmsConfig,
} from './smsGateway';
import {
  buildReminderPatternArgs,
  normalizeIranMobileForReminder,
  resetReminderTableEnsuredForTests,
  resolveDueReminderStage,
  runDueAppointmentRemindersCycle,
} from './appointmentReminderScheduler';

test('resolveSmsConfig defaults Melipayamak reminderTemplate to approved pattern 579348', () => {
  const cfg = resolveSmsConfig({
    NODE_ENV: 'production',
    SMS_PROVIDER: 'melipayamak',
    SMS_API_KEY: 'test-token-123',
    SMS_OTP_TEMPLATE: '330111',
  });
  assert.equal(cfg.reminderTemplate, DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID);
  assert.equal(cfg.reminderTemplate, '579348');

  const overrideCfg = resolveSmsConfig({
    NODE_ENV: 'production',
    SMS_PROVIDER: 'melipayamak',
    SMS_API_KEY: 'test-token-123',
    SMS_REMINDER_TEMPLATE: '۵۷۹۳۴۹',
  });
  assert.equal(overrideCfg.reminderTemplate, '579349');
});

test('resolveDueReminderStage accurately selects 24H, 3H, or null windows', () => {
  const nowMs = Date.parse('2026-06-10T10:00:00.000Z');
  const hour = 3_600_000;

  // 20 hours ahead -> 24H
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 20 * hour,
      nowMs,
      sent24h: false,
      sent3h: false,
      smsReminder24h: true,
    }),
    '24H'
  );

  // Already sent 24H, still 20h ahead -> null
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 20 * hour,
      nowMs,
      sent24h: true,
      sent3h: false,
      smsReminder24h: true,
    }),
    null
  );

  // 2 hours ahead -> 3H even if 24H was already sent
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 2 * hour,
      nowMs,
      sent24h: true,
      sent3h: false,
      smsReminder24h: true,
    }),
    '3H'
  );

  // Already sent 3H -> null
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 2 * hour,
      nowMs,
      sent24h: true,
      sent3h: true,
      smsReminder24h: true,
    }),
    null
  );

  // Too far in future (30 hours) -> null
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 30 * hour,
      nowMs,
      sent24h: false,
      sent3h: false,
      smsReminder24h: true,
    }),
    null
  );

  // Already passed or starting in 2 mins -> null
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 2 * 60_000,
      nowMs,
      sent24h: false,
      sent3h: false,
      smsReminder24h: true,
    }),
    null
  );

  // Disabled for business -> null
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 10 * hour,
      nowMs,
      sent24h: false,
      sent3h: false,
      smsReminder24h: false,
    }),
    null
  );
});

test('buildReminderPatternArgs matches exact 4 placeholders for pattern 579348', () => {
  const args = buildReminderPatternArgs({
    customerName: 'سارا محمدی',
    businessName: 'سالن زیبایی رز',
    dateJalali: '۱۴۰۵/۰۳/۲۰',
    timeSlot: '۱۶:۳۰',
  });
  assert.deepEqual(args, ['سارا محمدی', 'سالن زیبایی رز', '۱۴۰۵/۰۳/۲۰', '۱۶:۳۰']);
  assert.equal(normalizeIranMobileForReminder('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(normalizeIranMobileForReminder('+989123456789'), '09123456789');
});

test('runDueAppointmentRemindersCycle sends pattern 579348 once per stage and releases claim on failure', async () => {
  resetReminderTableEnsuredForTests();
  const nowMs = Date.parse('2026-06-10T10:00:00.000Z');
  const aptIdOk = '11111111-1111-4111-8111-111111111111';
  const aptIdFail = '22222222-2222-4222-8222-222222222222';

  const deliveries = new Map<string, { messageId: string | null }>();

  const fakePool = {
    query: async (sql: string, params?: unknown[]) => {
      if (sql.includes('CREATE TABLE IF NOT EXISTS appointment_reminder_deliveries')) {
        return { rows: [], rowCount: 0 };
      }
      if (sql.includes('FROM appointments a')) {
        assert.equal(
          sql.includes('b.sms_reminder_24h'),
          false,
          'Query must not select non-existent b.sms_reminder_24h from businesses'
        );
        assert.equal(
          sql.includes('LEFT JOIN business_settings bs ON bs.business_id = b.id'),
          true,
          'Query must LEFT JOIN business_settings'
        );
        assert.equal(
          sql.includes('COALESCE(bs.sms_reminder_24h, TRUE)'),
          true,
          'Query must read bs.sms_reminder_24h from business_settings'
        );
        return {
          rows: [
            {
              appointment_id: aptIdOk,
              customer_name: 'نازنین کریمی',
              customer_phone: '۰۹۱۲۱۱۱۲۲۳۳',
              business_name: 'کلینیک زیبایی رزا',
              date_jalali: '۱۴۰۵/۰۳/۲۱',
              time_slot_label: '۱۱:۰۰',
              service_starts_at: new Date(nowMs + 12 * 3_600_000),
              sms_reminder_24h: true,
              sent_24h: deliveries.has(`${aptIdOk}:24H`),
              sent_3h: deliveries.has(`${aptIdOk}:3H`),
            },
            {
              appointment_id: aptIdFail,
              customer_name: 'نگار رضایی',
              customer_phone: '09129998877',
              business_name: 'کلینیک زیبایی رزا',
              date_jalali: '۱۴۰۵/۰۳/۲۰',
              time_slot_label: '۱۲:۰۰',
              service_starts_at: new Date(nowMs + 2 * 3_600_000),
              sms_reminder_24h: true,
              sent_24h: true,
              sent_3h: deliveries.has(`${aptIdFail}:3H`),
            },
          ],
          rowCount: 2,
        };
      }
      if (sql.includes('INSERT INTO appointment_reminder_deliveries')) {
        const key = `${String(params?.[0])}:${String(params?.[1])}`;
        if (deliveries.has(key)) {
          return { rows: [], rowCount: 0 };
        }
        deliveries.set(key, { messageId: null });
        return { rows: [{ appointment_id: params?.[0] }], rowCount: 1 };
      }
      if (sql.includes('UPDATE appointment_reminder_deliveries')) {
        const key = `${String(params?.[0])}:${String(params?.[1])}`;
        deliveries.set(key, { messageId: String(params?.[2] ?? '') });
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('DELETE FROM appointment_reminder_deliveries')) {
        const key = `${String(params?.[0])}:${String(params?.[1])}`;
        deliveries.delete(key);
        return { rows: [], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  const sentPayloads: Array<{
    phone: string;
    args: string[];
    customTemplateId?: string | null;
    strictDedicatedPattern?: boolean;
  }> = [];

  const smsConfig: SmsConfig = {
    provider: 'melipayamak',
    apiKey: 'secret-token',
    sender: null,
    template: '330111',
    reminderTemplate: '579348',
    apiUrl: null,
  };

  const firstRun = await runDueAppointmentRemindersCycle({
    pool: fakePool as never,
    smsConfig,
    nodeEnv: 'production',
    nowMs,
    smsSender: async (params) => {
      sentPayloads.push({
        phone: params.phone,
        args: params.args,
        customTemplateId: params.customTemplateId,
        strictDedicatedPattern: params.strictDedicatedPattern,
      });
      if (params.phone === '09129998877') {
        return {
          sent: false,
          provider: 'melipayamak',
          errorCode: 'SMS_NETWORK_OR_TIMEOUT_ERROR',
        };
      }
      return {
        sent: true,
        provider: 'melipayamak',
        providerMessageId: '9876543210',
      };
    },
  });

  assert.equal(firstRun.checkedCount, 2);
  assert.equal(firstRun.sentCount, 1);
  assert.equal(firstRun.failedCount, 1);
  assert.equal(sentPayloads[0]?.customTemplateId, '579348');
  assert.equal(sentPayloads[0]?.strictDedicatedPattern, true);
  assert.deepEqual(sentPayloads[0]?.args, [
    'نازنین کریمی',
    'کلینیک زیبایی رزا',
    '۱۴۰۵/۰۳/۲۱',
    '۱۱:۰۰',
  ]);
  assert.equal(deliveries.get(`${aptIdOk}:24H`)?.messageId, '9876543210');
  assert.equal(deliveries.has(`${aptIdFail}:3H`), false);

  // Second run: aptIdOk is NOT resent (deduped), aptIdFail retries and succeeds!
  const secondRun = await runDueAppointmentRemindersCycle({
    pool: fakePool as never,
    smsConfig,
    nodeEnv: 'production',
    nowMs,
    smsSender: async (params) => {
      sentPayloads.push({
        phone: params.phone,
        args: params.args,
        customTemplateId: params.customTemplateId,
        strictDedicatedPattern: params.strictDedicatedPattern,
      });
      return {
        sent: true,
        provider: 'melipayamak',
        providerMessageId: '999888777',
      };
    },
  });

  assert.equal(secondRun.sentCount, 1);
  assert.equal(secondRun.skippedCount, 1);
  assert.equal(secondRun.failedCount, 0);
  assert.equal(sentPayloads.length, 3);
  assert.equal(sentPayloads[2]?.phone, '09129998877');
  assert.equal(deliveries.get(`${aptIdFail}:3H`)?.messageId, '999888777');
});

test('runDueAppointmentRemindersCycle queries CONFIRMED appointments only (never PENDING) and respects patterns.reminder.enabled=false', async () => {
  resetReminderTableEnsuredForTests();
  const nowMs = Date.parse('2026-06-10T10:00:00.000Z');
  let capturedSql = '';

  const fakePool = {
    query: async (sql: string) => {
      if (sql.includes('FROM appointments a')) {
        capturedSql = sql;
        return {
          rows: [
            {
              appointment_id: '33333333-3333-4333-8333-333333333333',
              customer_name: 'سارا',
              customer_phone: '09121112233',
              business_name: 'سالن رز',
              date_jalali: '۱۴۰۵/۰۳/۲۱',
              time_slot_label: '۱۱:۰۰',
              service_starts_at: new Date(nowMs + 12 * 3_600_000),
              created_at: new Date(nowMs - 5 * 3_600_000),
              sms_reminder_24h: true,
              sent_24h: false,
              sent_3h: false,
            },
          ],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  // 1) Disabled pattern must skip without sending or querying
  let sendCount = 0;
  const disabledSummary = await runDueAppointmentRemindersCycle({
    pool: fakePool as never,
    smsConfig: {
      provider: 'melipayamak',
      apiKey: 'secret-token',
      sender: null,
      template: '330111',
      reminderTemplate: '579348',
      patterns: { reminder: { enabled: false, bodyId: '579348' } },
      apiUrl: null,
    },
    nodeEnv: 'production',
    nowMs,
    smsSender: async () => {
      sendCount += 1;
      return { sent: true, provider: 'melipayamak', providerMessageId: '111222' };
    },
  });
  assert.equal(disabledSummary.sentCount, 0);
  assert.equal(sendCount, 0);

  // 2) Enabled pattern must query ONLY CONFIRMED appointments (never PENDING)
  await runDueAppointmentRemindersCycle({
    pool: fakePool as never,
    smsConfig: {
      provider: 'melipayamak',
      apiKey: 'secret-token',
      sender: null,
      template: '330111',
      reminderTemplate: '579348',
      patterns: { reminder: { enabled: true, bodyId: '579348' } },
      apiUrl: null,
    },
    nodeEnv: 'production',
    nowMs,
    smsSender: async () => ({
      sent: true,
      provider: 'melipayamak',
      providerMessageId: '111222',
    }),
  });
  assert.equal(
    capturedSql.includes("'PENDING'"),
    false,
    'Reminder scheduler must NOT include PENDING appointments'
  );
  assert.equal(
    capturedSql.includes("a.status = 'CONFIRMED'"),
    true,
    'Reminder scheduler must strictly filter a.status = CONFIRMED'
  );
});

test('resolveDueReminderStage skips immediate 24H reminder when appointment was just booked (<2h ago) while still allowing 3H', () => {
  const nowMs = Date.parse('2026-06-10T10:00:00.000Z');
  const hour = 3_600_000;

  // Booked 10 minutes ago for 20 hours from now -> do NOT spam 24H reminder right after booking
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 20 * hour,
      nowMs,
      sent24h: false,
      sent3h: false,
      smsReminder24h: true,
      createdAtMs: nowMs - 10 * 60_000,
    }),
    null
  );

  // Booked 3 hours ago for 20 hours from now -> DO send 24H reminder
  assert.equal(
    resolveDueReminderStage({
      serviceStartsAtMs: nowMs + 20 * hour,
      nowMs,
      sent24h: false,
      sent3h: false,
      smsReminder24h: true,
      createdAtMs: nowMs - 3 * hour,
    }),
    '24H'
  );
});
