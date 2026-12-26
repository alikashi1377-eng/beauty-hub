import type { Pool } from 'pg';
import type { ServerEnvConfig } from '../config/env';
import { getOrCreatePool } from '../db/pool';
import {
  DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID,
  resolveEffectiveSmsConfig,
  resolvePatternDispatchTarget,
  sendPatternSmsViaGateway,
  type SmsConfig,
  type SmsDeliveryResult,
} from './smsGateway';

export type AppointmentReminderStage = '24H' | '3H';

export interface DueReminderCandidate {
  appointmentId: string;
  customerName: string;
  customerPhone: string;
  businessName: string;
  dateJalali: string;
  timeSlot: string;
  serviceStartsAtMs: number;
  smsReminder24h: boolean;
  sent24h: boolean;
  sent3h: boolean;
}

export interface ReminderCycleSummary {
  checkedCount: number;
  sentCount: number;
  skippedCount: number;
  failedCount: number;
}

export type PatternReminderSender = (params: {
  phone: string;
  args: string[];
  fallbackSingleArg: string;
  customTemplateId?: string | null;
  strictDedicatedPattern?: boolean;
  config: SmsConfig;
  nodeEnv: 'development' | 'production' | 'test';
}) => Promise<SmsDeliveryResult>;

const REMINDER_24H_MAX_HOURS = 24.25;
const REMINDER_3H_MAX_HOURS = 3.0;
const REMINDER_MIN_LEAD_HOURS = 0.1; // skip appointments starting in less than 6 minutes
const REMINDER_24H_MIN_AGE_MS = 2 * 3_600_000; // avoid sending 24H reminder immediately right after booking

export function normalizeIranMobileForReminder(raw: string | null | undefined): string {
  if (!raw) return '';
  const digits = String(raw)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/\D/g, '');
  if (/^989\d{9}$/.test(digits)) {
    return `0${digits.slice(2)}`;
  }
  if (/^9\d{9}$/.test(digits)) {
    return `0${digits}`;
  }
  return digits;
}

/**
 * Pure, deterministic reminder window resolver:
 * - Returns '3H' when appointment is 6 minutes .. 3 hours away and 3H reminder wasn't sent yet.
 * - Returns '24H' when appointment is 3 hours .. 24h15m away and 24H reminder wasn't sent yet.
 * - Returns null when disabled, already sent, too early (>24h15m), or already started/passed.
 */
export function resolveDueReminderStage(input: {
  serviceStartsAtMs: number;
  nowMs: number;
  sent24h: boolean;
  sent3h: boolean;
  smsReminder24h: boolean;
  createdAtMs?: number | null;
}): AppointmentReminderStage | null {
  if (!input.smsReminder24h) return null;
  if (!Number.isFinite(input.serviceStartsAtMs) || !Number.isFinite(input.nowMs)) {
    return null;
  }
  const hoursUntil = (input.serviceStartsAtMs - input.nowMs) / 3_600_000;
  if (hoursUntil <= REMINDER_MIN_LEAD_HOURS || hoursUntil > REMINDER_24H_MAX_HOURS) {
    return null;
  }
  if (hoursUntil <= REMINDER_3H_MAX_HOURS) {
    return input.sent3h ? null : '3H';
  }
  if (
    typeof input.createdAtMs === 'number' &&
    Number.isFinite(input.createdAtMs) &&
    input.nowMs - input.createdAtMs < REMINDER_24H_MIN_AGE_MS
  ) {
    return null;
  }
  return input.sent24h ? null : '24H';
}

/**
 * Build the exact 4-argument payload for Melipayamak approved pattern 579348:
 * "{0} عزیز، یادآوری نوبت شما در {1} به تاریخ {2} ساعت {3}. منتظر دیدارتان هستیم. تایم تو"
 */
export function buildReminderPatternArgs(input: {
  customerName: string;
  businessName: string;
  dateJalali: string;
  timeSlot: string;
}): [string, string, string, string] {
  const safeCustomer = (input.customerName || '').trim() || 'مراجع';
  const safeBusiness = (input.businessName || '').trim() || 'سالن زیبایی';
  const safeDate = (input.dateJalali || '').trim() || 'فردا';
  const safeTime = (input.timeSlot || '').trim() || '۱۰:۰۰';
  return [safeCustomer, safeBusiness, safeDate, safeTime];
}

let tableEnsured = false;

export async function ensureAppointmentReminderDeliveriesTable(
  pool: Pick<Pool, 'query'>
): Promise<void> {
  if (tableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointment_reminder_deliveries (
      appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
      stage VARCHAR(8) NOT NULL CHECK (stage IN ('24H', '3H')),
      sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      provider_message_id TEXT NULL,
      PRIMARY KEY (appointment_id, stage)
    );
  `);
  tableEnsured = true;
}

export function resetReminderTableEnsuredForTests(): void {
  tableEnsured = false;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Atomically claims a reminder stage for an appointment so neither multiple server instances
 * nor concurrent manual + automatic triggers can send duplicate SMS for the same stage.
 */
export async function claimReminderDeliveryStage(
  pool: Pick<Pool, 'query'>,
  appointmentId: string,
  stage: AppointmentReminderStage
): Promise<boolean> {
  if (!UUID_REGEX.test(appointmentId)) return true;
  await ensureAppointmentReminderDeliveriesTable(pool);
  const res = await pool.query(
    `INSERT INTO appointment_reminder_deliveries (appointment_id, stage)
     VALUES ($1::uuid, $2)
     ON CONFLICT (appointment_id, stage) DO NOTHING
     RETURNING appointment_id`,
    [appointmentId, stage]
  );
  return (res.rowCount ?? res.rows.length) > 0;
}

export async function markReminderDeliveryMessageId(
  pool: Pick<Pool, 'query'>,
  appointmentId: string,
  stage: AppointmentReminderStage,
  providerMessageId: string | null
): Promise<void> {
  if (!UUID_REGEX.test(appointmentId) || !providerMessageId) return;
  await pool.query(
    `UPDATE appointment_reminder_deliveries
     SET provider_message_id = $3
     WHERE appointment_id = $1::uuid AND stage = $2`,
    [appointmentId, stage, providerMessageId]
  );
}

export async function releaseReminderDeliveryClaim(
  pool: Pick<Pool, 'query'>,
  appointmentId: string,
  stage: AppointmentReminderStage
): Promise<void> {
  if (!UUID_REGEX.test(appointmentId)) return;
  await pool.query(
    `DELETE FROM appointment_reminder_deliveries
     WHERE appointment_id = $1::uuid AND stage = $2`,
    [appointmentId, stage]
  );
}

interface ReminderDbRow {
  appointment_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  business_name: string | null;
  date_jalali: string | null;
  time_slot_label: string | null;
  service_starts_at: string | Date;
  created_at?: string | Date | null;
  sms_reminder_24h: boolean | null;
  sent_24h: boolean;
  sent_3h: boolean;
}

/**
 * Runs one full background pass checking all upcoming PostgreSQL appointments within 24h15m
 * and dispatching Melipayamak pattern 579348 reminders automatically without requiring any open browser tab.
 */
export async function runDueAppointmentRemindersCycle(params: {
  pool: Pick<Pool, 'query'>;
  smsConfig: SmsConfig;
  nodeEnv: 'development' | 'production' | 'test';
  nowMs?: number;
  smsSender?: PatternReminderSender;
}): Promise<ReminderCycleSummary> {
  const {
    pool,
    smsConfig,
    nodeEnv,
    nowMs = Date.now(),
    smsSender = sendPatternSmsViaGateway,
  } = params;

  const summary: ReminderCycleSummary = {
    checkedCount: 0,
    sentCount: 0,
    skippedCount: 0,
    failedCount: 0,
  };

  if (smsConfig.provider === 'disabled') {
    return summary;
  }
  if (
    smsConfig.provider !== 'console' &&
    !smsConfig.apiKey
  ) {
    return summary;
  }

  const reminderTarget = resolvePatternDispatchTarget(
    smsConfig,
    'reminder',
    nodeEnv
  );
  if (!reminderTarget.enabled) {
    return summary;
  }

  await ensureAppointmentReminderDeliveriesTable(pool);

  const nowIso = new Date(nowMs).toISOString();
  const maxWindowIso = new Date(
    nowMs + REMINDER_24H_MAX_HOURS * 3_600_000
  ).toISOString();

  const queryResult = await pool.query<ReminderDbRow>(
    `SELECT
       a.id::text AS appointment_id,
       a.customer_name,
       a.customer_phone,
       b.name AS business_name,
       a.date_jalali,
       a.time_slot_label,
       a.service_starts_at,
       a.created_at,
       COALESCE(bs.sms_reminder_24h, TRUE) AS sms_reminder_24h,
       EXISTS (
         SELECT 1 FROM appointment_reminder_deliveries d24
         WHERE d24.appointment_id = a.id AND d24.stage = '24H'
       ) AS sent_24h,
       EXISTS (
         SELECT 1 FROM appointment_reminder_deliveries d3
         WHERE d3.appointment_id = a.id AND d3.stage = '3H'
       ) AS sent_3h
     FROM appointments a
     INNER JOIN businesses b ON b.id = a.business_id
     LEFT JOIN business_settings bs ON bs.business_id = b.id
     WHERE a.status = 'CONFIRMED'
       AND a.service_starts_at > $1::timestamptz
       AND a.service_starts_at <= $2::timestamptz
     ORDER BY a.service_starts_at ASC
     LIMIT 100`,
    [nowIso, maxWindowIso]
  );

  const rows = queryResult.rows || [];
  summary.checkedCount = rows.length;

  const reminderTemplateId =
    reminderTarget.bodyId ||
    smsConfig.reminderTemplate ||
    (smsConfig.provider === 'melipayamak'
      ? DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID
      : null);

  for (const row of rows) {
    const startsAtMs =
      row.service_starts_at instanceof Date
        ? row.service_starts_at.getTime()
        : new Date(row.service_starts_at).getTime();
    const createdAtMs =
      row.created_at instanceof Date
        ? row.created_at.getTime()
        : row.created_at
          ? new Date(row.created_at).getTime()
          : null;

    const dueStage = resolveDueReminderStage({
      serviceStartsAtMs: startsAtMs,
      nowMs,
      sent24h: Boolean(row.sent_24h),
      sent3h: Boolean(row.sent_3h),
      smsReminder24h: row.sms_reminder_24h !== false,
      createdAtMs,
    });

    if (!dueStage) {
      summary.skippedCount += 1;
      continue;
    }

    const cleanPhone = normalizeIranMobileForReminder(row.customer_phone);
    if (!/^09\d{9}$/.test(cleanPhone)) {
      summary.skippedCount += 1;
      continue;
    }

    const claimed = await claimReminderDeliveryStage(
      pool,
      row.appointment_id,
      dueStage
    );
    if (!claimed) {
      summary.skippedCount += 1;
      continue;
    }

    const args = buildReminderPatternArgs({
      customerName: row.customer_name || '',
      businessName: row.business_name || '',
      dateJalali: row.date_jalali || '',
      timeSlot: row.time_slot_label || '',
    });

    try {
      const delivery = await smsSender({
        phone: cleanPhone,
        args,
        fallbackSingleArg: `یادآوری نوبت ${args[2]} ساعت ${args[3]}`,
        customTemplateId: reminderTemplateId,
        strictDedicatedPattern: true,
        config: smsConfig,
        nodeEnv,
      });

      if (delivery.sent) {
        summary.sentCount += 1;
        await markReminderDeliveryMessageId(
          pool,
          row.appointment_id,
          dueStage,
          delivery.providerMessageId ?? null
        );
      } else {
        summary.failedCount += 1;
        await releaseReminderDeliveryClaim(pool, row.appointment_id, dueStage);
      }
    } catch {
      summary.failedCount += 1;
      await releaseReminderDeliveryClaim(pool, row.appointment_id, dueStage).catch(
        () => undefined
      );
    }
  }

  return summary;
}

export interface ReminderSchedulerHandle {
  stop: () => void;
  runNow: () => Promise<ReminderCycleSummary | null>;
}

/**
 * Starts the automatic server-side reminder scheduler (every 60 seconds).
 * Runs reliably 24/7 independent of any user browser session.
 */
export function startAppointmentReminderScheduler(
  config: ServerEnvConfig,
  options?: {
    intervalMs?: number;
    initialDelayMs?: number;
  }
): ReminderSchedulerHandle {
  const intervalMs = options?.intervalMs ?? 60_000;
  const initialDelayMs = options?.initialDelayMs ?? 12_000;

  if (config.nodeEnv === 'test' || config.dataMode !== 'real') {
    return {
      stop: () => undefined,
      runNow: async () => null,
    };
  }

  let isRunning = false;
  let stopped = false;

  const runTick = async (): Promise<ReminderCycleSummary | null> => {
    if (stopped || isRunning) return null;
    const pool = getOrCreatePool(config);
    if (!pool) return null;

    const effectiveSms = resolveEffectiveSmsConfig(config.sms);
    if (effectiveSms.provider === 'disabled') return null;

    isRunning = true;
    try {
      const summary = await runDueAppointmentRemindersCycle({
        pool,
        smsConfig: effectiveSms,
        nodeEnv: config.nodeEnv,
      });
      if (summary.sentCount > 0 || summary.failedCount > 0) {
        console.log(
          '[Timeto Reminder Scheduler]',
          JSON.stringify({
            checked: summary.checkedCount,
            sent: summary.sentCount,
            failed: summary.failedCount,
            patternId: effectiveSms.reminderTemplate ?? DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID,
            timestamp: new Date().toISOString(),
          })
        );
      }
      return summary;
    } catch (err) {
      console.error(
        '[Timeto Reminder Scheduler] Cycle error:',
        err instanceof Error ? err.message : 'Unknown error'
      );
      return null;
    } finally {
      isRunning = false;
    }
  };

  const initialTimer = setTimeout(() => {
    void runTick();
  }, initialDelayMs);
  initialTimer.unref?.();

  const intervalTimer = setInterval(() => {
    void runTick();
  }, intervalMs);
  intervalTimer.unref?.();

  console.log(
    `[Timeto Reminder Scheduler] Active (every ${Math.round(intervalMs / 1000)}s, Melipayamak pattern=${
      resolveEffectiveSmsConfig(config.sms).reminderTemplate ||
      DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID
    })`
  );

  return {
    stop: () => {
      stopped = true;
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
    },
    runNow: runTick,
  };
}
