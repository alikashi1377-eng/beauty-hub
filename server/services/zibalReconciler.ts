import fs from 'node:fs';
import path from 'node:path';
import type { Pool } from 'pg';
import type { ServerEnvConfig } from '../config/env';
import { getOrCreatePool } from '../db/pool';
import {
  ensureAppointmentFromNotifyBookingInDb,
  ensureWorkshopRegistrationInDb,
  fulfillVerifiedZibalBusinessOrderInDb,
  getZibalOrdersFromDb,
  recordWorkshopInstallmentPaymentInDb,
  upsertZibalOrderInDb,
} from '../repositories/beautyhubRepository';
import {
  resolveEffectiveSmsConfig,
  resolvePatternDispatchTarget,
  sendPatternSmsViaGateway,
} from './smsGateway';

export interface ReconcileZibalOrderRecord {
  orderId: string;
  trackId: string;
  purpose:
    | 'booking'
    | 'wallet_topup'
    | 'sms_pack'
    | 'subscription_plan'
    | 'ad_package'
    | 'workshops_addon'
    | 'workshop_registration'
    | 'workshop_installment';
  businessId?: string;
  businessSlug?: string;
  businessName?: string;
  amountToman: number;
  customerPhone?: string;
  customerName?: string;
  bookingDraft?: Record<string, unknown>;
  orderPayload?: Record<string, unknown>;
  createdAt: string;
  verifiedAt?: string;
  refNumber?: string;
  bookingPersisted?: boolean;
  persistedAppointmentId?: string;
  lastPersistError?: string;
  ownerSmsSent?: boolean;
  customerSmsSent?: boolean;
  lastReconcileAttemptAt?: string;
}

export interface ZibalReconcileCycleResult {
  checkedCount: number;
  recoveredCount: number;
  persistedBookingsCount: number;
  recoveredOrderIds: string[];
}

function normalizeIranMobileLocal(raw?: unknown): string {
  const digits = String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (/^09\d{9}$/.test(digits)) return digits;
  if (/^989\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  if (/^9\d{9}$/.test(digits)) return `0${digits}`;
  return '';
}

function resolveLiveZibalMerchantForScheduler(): string | null {
  let fileMerchant = '';
  try {
    const cfgPath = path.resolve(process.cwd(), 'zibal-gateway-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
        merchantId?: string;
      };
      if (parsed?.merchantId) {
        fileMerchant = String(parsed.merchantId).trim();
      }
    }
  } catch {
    // ignore
  }
  const candidate = (
    fileMerchant ||
    process.env.ZIBAL_MERCHANT_ID ||
    process.env.PAYMENT_MERCHANT_ID ||
    ''
  ).trim();
  if (!candidate || candidate.toLowerCase() === 'zibal') {
    return null;
  }
  return candidate;
}

/**
 * اجرای یک چرخه تطبیق خودکار سفارش‌های زیبال:
 * - سفارش‌های پرداخت‌شده‌ای که کاربر بعد از پرداخت صفحه بانک را بسته (verifiedAt خالی) را استعلام و تایید می‌کند.
 * - سفارش‌های تاییدشده‌ای که به هر دلیل نوبت آن‌ها در DB ذخیره نشده (bookingPersisted !== true) را مجدداً در DB ثبت، اعلان سالن‌دار را ایجاد و پیامک می‌فرستد.
 */
export async function runZibalAutoReconcileCycle(params: {
  pool: Pool;
  config: ServerEnvConfig;
  merchantId?: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
  maxAgeMs?: number;
}): Promise<ZibalReconcileCycleResult> {
  const merchant = params.merchantId || resolveLiveZibalMerchantForScheduler();
  if (!merchant) {
    return {
      checkedCount: 0,
      recoveredCount: 0,
      persistedBookingsCount: 0,
      recoveredOrderIds: [],
    };
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const nowMs = params.nowMs ?? Date.now();
  const maxAgeMs = params.maxAgeMs ?? 60 * 60 * 1000; // 60 minutes window for unverified orders

  const rawOrders = await getZibalOrdersFromDb(params.pool);
  const candidates: ReconcileZibalOrderRecord[] = [];

  for (const raw of rawOrders) {
    const ord = raw as unknown as ReconcileZibalOrderRecord;
    if (!ord?.trackId) continue;

    // حالت ۱: تایید شده ولی نوبت ثبت نشده است (بازیابی صرفاً تا ۲۴ ساعت با تاریخ ساخت معتبر)
    if (ord.verifiedAt && ord.purpose === 'booking' && ord.bookingPersisted !== true) {
      const createdMs = Date.parse(ord.createdAt || '');
      if (
        Number.isFinite(createdMs) &&
        nowMs - createdMs >= 0 &&
        nowMs - createdMs <= 24 * 60 * 60 * 1000
      ) {
        candidates.push({ ...ord });
      }
      continue;
    }

    // حالت ۲: هنوز تایید نشده اما از ۶۰ ثانیه تا ۶۰ دقیقه پیش ایجاد شده است
    if (!ord.verifiedAt) {
      const createdMs = Date.parse(ord.createdAt || '');
      if (
        Number.isFinite(createdMs) &&
        nowMs - createdMs >= 45_000 &&
        nowMs - createdMs <= maxAgeMs
      ) {
        candidates.push({ ...ord });
      }
    }
  }

  let recoveredCount = 0;
  let persistedBookingsCount = 0;
  const recoveredOrderIds: string[] = [];
  const effectiveSms = resolveEffectiveSmsConfig(params.config.sms);

  for (const ord of candidates.slice(0, 20)) {
    ord.lastReconcileAttemptAt = new Date(nowMs).toISOString();
    let isVerified = Boolean(ord.verifiedAt);
    let refNumStr = ord.refNumber || ord.trackId;

    if (!isVerified) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const zibalRes = await fetchFn('https://gateway.zibal.ir/v1/verify', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              merchant,
              trackId: Number(ord.trackId) || ord.trackId,
            }),
            signal: controller.signal,
          });
          const data = (await zibalRes.json()) as {
            result?: number;
            refNumber?: number | string;
          };
          if (data?.result === 100 || data?.result === 201) {
            isVerified = true;
            refNumStr = data.refNumber ? String(data.refNumber) : ord.trackId;
            ord.verifiedAt = new Date(nowMs).toISOString();
            ord.refNumber = refNumStr;
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        continue;
      }
    }

    if (!isVerified) {
      continue;
    }

    if (ord.purpose === 'booking') {
      const draftObj =
        ord.bookingDraft && typeof ord.bookingDraft === 'object'
          ? ord.bookingDraft
          : {};
      const draftDeposit =
        typeof draftObj.depositAmountToman === 'number' &&
        draftObj.depositAmountToman >= 0
          ? draftObj.depositAmountToman
          : ord.amountToman;
      const draftPrice =
        typeof draftObj.servicePriceToman === 'number'
          ? draftObj.servicePriceToman
          : typeof draftObj.priceToman === 'number'
            ? draftObj.priceToman
            : undefined;

      const ensureRes = await ensureAppointmentFromNotifyBookingInDb(params.pool, {
        businessId:
          ord.businessId ||
          (typeof draftObj.businessId === 'string' ? draftObj.businessId : undefined),
        businessSlug:
          ord.businessSlug ||
          (typeof draftObj.businessSlug === 'string' ? draftObj.businessSlug : undefined),
        businessName:
          ord.businessName ||
          (typeof draftObj.businessName === 'string' ? draftObj.businessName : undefined),
        ownerPhone:
          typeof draftObj.ownerPhone === 'string' ? draftObj.ownerPhone : undefined,
        customerName:
          ord.customerName ||
          (typeof draftObj.customerName === 'string' ? draftObj.customerName : undefined),
        customerPhone:
          ord.customerPhone ||
          (typeof draftObj.customerPhone === 'string' ? draftObj.customerPhone : undefined),
        serviceId:
          typeof draftObj.serviceId === 'string' ? draftObj.serviceId : undefined,
        serviceTitle:
          typeof draftObj.serviceTitle === 'string' ? draftObj.serviceTitle : undefined,
        specialistId:
          typeof draftObj.specialistId === 'string' ? draftObj.specialistId : undefined,
        priceToman: draftPrice,
        durationMinutes:
          typeof draftObj.durationMinutes === 'number'
            ? draftObj.durationMinutes
            : undefined,
        dateJalali:
          typeof draftObj.dateJalali === 'string' ? draftObj.dateJalali : undefined,
        timeSlot:
          typeof draftObj.timeSlot === 'string' ? draftObj.timeSlot : undefined,
        referenceCode: `ZB-${refNumStr}`,
        depositPaidToman: draftDeposit,
        paymentMethod: 'GATEWAY',
        paymentTrackingCode: refNumStr,
        zibalTrackId: ord.trackId,
      });

      if (ensureRes.persisted) {
        ord.bookingPersisted = true;
        ord.persistedAppointmentId = ensureRes.appointment?.id;
        ord.lastPersistError = undefined;
        persistedBookingsCount += 1;
        recoveredCount += 1;
        recoveredOrderIds.push(ord.orderId);

        // اگر نوبت از قبل در پایگاه داده ثبت شده بود، هرگز پیامک تکراری ارسال نکن
        if (ensureRes.alreadyExisted) {
          ord.ownerSmsSent = ord.ownerSmsSent ?? true;
        } else if (effectiveSms.provider !== 'disabled' && effectiveSms.apiKey) {
          const ownerPhone = normalizeIranMobileLocal(
            ensureRes.ownerPhone || draftObj.ownerPhone
          );
          const customerPhone = normalizeIranMobileLocal(
            ord.customerPhone || draftObj.customerPhone
          );
          const custLabel = String(
            ensureRes.appointment?.customerName || ord.customerName || 'مشتری'
          ).trim();
          const srvLabel = String(
            ensureRes.appointment?.serviceTitle || draftObj.serviceTitle || 'خدمات زیبایی'
          ).trim();
          const bizLabel = String(
            ensureRes.appointment?.businessName || ord.businessName || 'سالن زیبایی'
          ).trim();
          const dateStr = String(
            ensureRes.appointment?.dateJalali || draftObj.dateJalali || ''
          ).trim();
          const timeStr = String(
            ensureRes.appointment?.timeSlot || draftObj.timeSlot || ''
          ).trim();

          const ownerTarget = resolvePatternDispatchTarget(
            effectiveSms,
            'bookingOwner',
            params.config.nodeEnv
          );
          if (
            !ord.ownerSmsSent &&
            ownerTarget.enabled &&
            /^09\d{9}$/.test(ownerPhone)
          ) {
            const ownerDel = await sendPatternSmsViaGateway({
              phone: ownerPhone,
              args: [custLabel, dateStr, timeStr],
              fallbackSingleArg: `نوبت جدید ${custLabel} (${srvLabel}) در تاریخ ${dateStr} ساعت ${timeStr} با پرداخت بیعانه ثبت شد`,
              customTemplateId: ownerTarget.bodyId || undefined,
              config: effectiveSms,
              nodeEnv: params.config.nodeEnv,
            }).catch(() => ({ sent: false }));
            ord.ownerSmsSent = Boolean(ownerDel.sent);
          }

          // پیامک تایید مشتری (پترن ۵۷۹۳۴۷) فقط در صورتی ارسال می‌شود که وضعیت نوبت واقعاً CONFIRMED باشد
          const isConfirmedApt = ensureRes.appointment?.status === 'CONFIRMED';
          const customerTarget = resolvePatternDispatchTarget(
            effectiveSms,
            'bookingCustomer',
            params.config.nodeEnv
          );
          if (
            isConfirmedApt &&
            !ord.customerSmsSent &&
            customerTarget.enabled &&
            /^09\d{9}$/.test(customerPhone)
          ) {
            const custDel = await sendPatternSmsViaGateway({
              phone: customerPhone,
              args: [custLabel, bizLabel, dateStr, timeStr],
              fallbackSingleArg: `نوبت شما در ${bizLabel} مورخ ${dateStr} ساعت ${timeStr} تایید شد`,
              customTemplateId: customerTarget.bodyId || undefined,
              config: effectiveSms,
              nodeEnv: params.config.nodeEnv,
            }).catch(() => ({ sent: false }));
            ord.customerSmsSent = Boolean(custDel.sent);
          }
        }
      } else {
        ord.bookingPersisted = false;
        ord.lastPersistError = ensureRes.error || 'RECONCILE_PERSIST_FAILED';
      }
    } else if (
      ord.purpose === 'sms_pack' ||
      ord.purpose === 'subscription_plan' ||
      ord.purpose === 'ad_package' ||
      ord.purpose === 'workshops_addon'
    ) {
      const bizRes = await fulfillVerifiedZibalBusinessOrderInDb(params.pool, {
        orderId: ord.orderId,
        trackId: ord.trackId,
        refNumber: refNumStr,
        purpose: ord.purpose,
        businessId: ord.businessId || '',
        businessSlug: ord.businessSlug,
        businessName: ord.businessName,
        amountToman: ord.amountToman,
        orderPayload: ord.orderPayload,
      }).catch(() => ({ fulfilled: false, alreadyFulfilled: false }));
      if (bizRes.fulfilled) {
        recoveredCount += 1;
        recoveredOrderIds.push(ord.orderId);
      }
    } else if (ord.purpose === 'workshop_registration') {
      const payload = (ord.orderPayload || {}) as Record<string, unknown>;
      const workshopId = String(payload.workshopId || '').trim();
      if (workshopId) {
        const regRes = await ensureWorkshopRegistrationInDb(params.pool, {
          workshopId,
          businessId: ord.businessId || undefined,
          attendeeName: ord.customerName || String(payload.attendeeName || 'هنرجو'),
          attendeePhone: ord.customerPhone || String(payload.attendeePhone || ''),
          paymentStatus:
            payload.paymentStatus === 'DEPOSIT_PAID' ? 'DEPOSIT_PAID' : 'PAID',
          amountPaidToman: ord.amountToman,
          trackingCode: `ZB-${refNumStr}`,
          note: typeof payload.note === 'string' ? payload.note : undefined,
        }).catch(() => ({ persisted: false }));
        if (regRes.persisted) {
          recoveredCount += 1;
          recoveredOrderIds.push(ord.orderId);
        }
      }
    } else if (ord.purpose === 'workshop_installment') {
      const payload = (ord.orderPayload || {}) as Record<string, unknown>;
      const registrationId = String(payload.registrationId || '').trim();
      if (registrationId) {
        const instRes = await recordWorkshopInstallmentPaymentInDb(params.pool, {
          registrationId,
          installmentNumber:
            typeof payload.installmentNumber === 'number'
              ? payload.installmentNumber
              : undefined,
          trackingCode: `ZB-${refNumStr}`,
          paidAmountToman: ord.amountToman,
        }).catch(() => ({ persisted: false }));
        if (instRes.persisted) {
          recoveredCount += 1;
          recoveredOrderIds.push(ord.orderId);
        }
      }
    }

    await upsertZibalOrderInDb(
      params.pool,
      ord as unknown as Record<string, unknown>
    ).catch(() => undefined);
  }

  return {
    checkedCount: candidates.length,
    recoveredCount,
    persistedBookingsCount,
    recoveredOrderIds,
  };
}

let zibalReconcilerTimer: ReturnType<typeof setInterval> | null = null;

/**
 * زمان‌بند پس‌زمینه بازیابی خودکار پرداخت‌های زیبال (هر ۲ دقیقه یک‌بار در حالت real)
 */
export function startZibalAutoReconciler(config: ServerEnvConfig): void {
  if (config.dataMode !== 'real' || config.nodeEnv === 'test') {
    return;
  }
  if (zibalReconcilerTimer) {
    return;
  }

  const runTick = async () => {
    try {
      const pool = getOrCreatePool(config);
      if (!pool) return;
      const summary = await runZibalAutoReconcileCycle({ pool, config });
      if (summary.recoveredCount > 0) {
        console.log(
          `[ZibalReconciler] Auto-recovered ${summary.recoveredCount} order(s), persisted ${summary.persistedBookingsCount} booking(s).`
        );
      }
    } catch (err) {
      console.error(
        '[ZibalReconciler] tick error:',
        err instanceof Error ? err.message : 'unknown'
      );
    }
  };

  setTimeout(() => {
    void runTick();
  }, 20_000);

  zibalReconcilerTimer = setInterval(() => {
    void runTick();
  }, 120_000);
}
