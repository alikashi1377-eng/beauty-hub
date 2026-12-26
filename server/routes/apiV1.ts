import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, Request, Response } from 'express';
import {
  createRequireAuthMiddleware,
  requireRole,
} from '../auth/middleware';
import {
  clearSessionCookie,
  extractSessionTokenFromRequest,
  resolveAuthenticatedSessionFromDb,
  revokeAllUserSessionsInDb,
  revokeSessionInDb,
  setSessionCookie,
  verifySignedSessionToken,
} from '../auth/session';
import {
  hashPasswordScrypt,
  isRealPasswordHash,
  verifyPasswordAgainstHash,
} from '../auth/passwordHash';
import {
  loadServerEnv,
  resolveSessionSecret,
  ServerEnvConfig,
} from '../config/env';
import {
  checkDatabaseHealth,
  getOrCreatePool,
  sanitizeDatabaseError,
} from '../db/pool';
import {
  MAX_SERVICE_CATEGORY_LABEL_LEN,
  MAX_SERVICE_TITLE_LEN,
  normalizeServerServiceSlug,
} from '../../src/utils/serviceIntegrity';
import {
  answerWorkshopLessonQuestionInDb,
  acquireAppointmentSlotHoldInDb,
  askWorkshopLessonQuestionInDb,
  assertSlotNotBlockedByTimeBlockerInDb,
  assertUserHasBusinessAccess,
  cancelFlashSlotOfferInDb,
  createAffiliationInDb,
  createAppointmentInDb,
  createCampaignInDb,
  createCategoryInDb,
  createDiscountCodeInDb,
  createFlashSlotOfferInDb,
  createGalleryItemInDb,
  createReviewInDb,
  createServiceInDb,
  createSpecialistInDb,
  deleteAdminUserInDb,
  deleteAffiliationInDb,
  deleteBusinessCustomerInDb,
  deleteBusinessPermanentlyInDb,
  deleteDiscountCodeInDb,
  deleteGalleryItemInDb,
  deleteReviewInDb,
  deleteSpecialistInDb,
  deleteWorkshopInDb,
  ensureAppointmentFromNotifyBookingInDb,
  type EnsureNotifyBookingResult,
  ensureWorkshopRegistrationInDb,
  fulfillVerifiedZibalBusinessOrderInDb,
  getAdminOverviewPayloadInDb,
  getAllWorkshopRegistrationsFromDb,
  getAllWorkshopsFromDb,
  getAppointmentPaymentMetaMapInDb,
  getBootstrapPayload,
  getBusinessAvailabilityInDb,
  getBusinessWorkspacePayloadInDb,
  getCustomerPrivatePayloadInDb,
  getCustomerWalletTransactionsInDb,
  getPublicFlashSlotOfferByTokenInDb,
  getSharedPlatformState,
  getWorkshopRegistrationAndWorkshopByIdInDb,
  getZibalOrdersFromDb,
  listAffiliationsFromDb,
  listBusinessFlashSlotOffersInDb,
  listBusinessWorkshopsManageInDb,
  listDiscountCodesFromDb,
  listMyWorkshopRegistrationsInDb,
  listUserManagedBusinessExternalIds,
  lookupRegisteredSpecialistsInDb,
  markBusinessNoticeReadInDb,
  refundBookingConflictToWalletInDb,
  releaseAppointmentSlotHoldInDb,
  onboardBusinessInDb,
  recordCustomerWalletTransactionInDb,
  recordFlashSlotOfferSmsDeliveryInDb,
  recordWorkshopInstallmentPaymentInDb,
  recordWorkshopSmsDeliveryInDb,
  replyToReviewInDb,
  reportReviewInDb,
  requestOtpInDb,
  resolveReferralCodeInDb,
  resolveSubscriptionCheckoutPricingInDb,
  reviewWorkshopHomeworkInDb,
  deleteOrDeactivateAdminPromoCodeInDb,
  getAdminReferralsOverviewInDb,
  getPublicReferralSettingsInDb,
  saveAppointmentPaymentMetaInDb,
  saveReferralSettingsInDb,
  saveServiceExtendedMetaEntry,
  saveSharedPlatformStateInDb,
  softDeleteServiceInDb,
  submitWorkshopHomeworkInDb,
  upsertAdminPromoCodeInDb,
  updateReferralRedemptionPayoutInDb,
  syncRegisteredAccountsInDb,
  toggleFavoriteBusinessInDb,
  toggleWorkshopStudentProgressInDb,
  updateAdminUserInDb,
  updateDiscountCodeInDb,
  validateDiscountCodeInDb,
  updateAffiliationInDb,
  updateAppointmentStatusInDb,
  updateBusinessApprovalInDb,
  updateBusinessProfileInDb,
  updateBusinessWorkingHoursInDb,
  updateCategoryInDb,
  updateCustomerProfileInDb,
  updateServiceInDb,
  updateSpecialistInDb,
  updateSubscriptionPlanInDb,
  updateWorkshopRegistrationAdminInDb,
  upsertWorkshopInDb,
  upsertZibalOrderInDb,
  verifyOtpInDb,
  verifyWorkshopClassroomAccessInDb,
} from '../repositories/beautyhubRepository';
import {
  WORKSHOPS_ADDON_DURATION_DAYS,
  WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN,
  computeWorkshopCapacityStats,
  getWorkshopPricingSummary,
  redactWorkshopCurriculumForPublic,
  resolveWorkshopClassroomAccess,
} from '../../src/utils/workshopLogic';
import { runZibalAutoReconcileCycle } from '../services/zibalReconciler';
import {
  buildFlashOfferPublicUrl,
  formatFlashCountdownPersian,
} from '../../src/utils/flashSlotOfferLogic';
import { validateCustomerWalletTxInput } from '../services/customerWalletLedger';
import {
  getAdminWebPushPublicKey,
  listAdminPushSubscriptions,
  removeAdminPushSubscription,
  sendAdminWebPushNotification,
  upsertAdminPushSubscription,
} from '../services/webPushService';
import {
  DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID,
  resolveEffectiveSmsConfig,
  resolvePatternDispatchTarget,
  sendCancellationNoticeSmsViaGateway,
  sendPatternSmsViaGateway,
  sendSimpleMarketingSmsViaGateway,
} from '../services/smsGateway';
import {
  buildReminderPatternArgs,
  claimReminderDeliveryStage,
  markReminderDeliveryMessageId,
  normalizeIranMobileForReminder,
  releaseReminderDeliveryClaim,
  runDueAppointmentRemindersCycle,
  type AppointmentReminderStage,
} from '../services/appointmentReminderScheduler';
import {
  type AppointmentItem,
  AppointmentStatus,
  ApprovalStatus,
  SubscriptionStatus,
} from '../../src/types';
import { doesBusinessMatchCategorySlug } from '../../src/utils/clinicAffiliationLogic';
import {
  computeSmsDeduction,
  resolveBusinessSubscriptionQuotaStatus,
  resolveCanonicalSmsPackage,
} from '../../src/utils/financialEngine';
import { computeAdPackagePriceAndTitle } from '../../src/utils/formatters';
import { invalidateSeoSnapshotCache } from '../services/seoServerService';

function handleRealModeRouteError(res: Response, err: unknown): void {
  const pgCode =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const errMsg = err instanceof Error ? err.message : String(err);

  if (pgCode === '23P01') {
    const customCode =
      err && typeof err === 'object' && 'errorCode' in err
        ? String((err as { errorCode?: unknown }).errorCode || '')
        : '';
    const errorCode =
      customCode === 'SLOT_TEMPORARILY_HELD' ||
      customCode === 'HOLD_EXPIRED_OR_NOT_FOUND'
        ? customCode
        : 'APPOINTMENT_OVERLAP_CONFLICT';
    const holdExpiresAtMs =
      err && typeof err === 'object' && 'holdExpiresAtMs' in err
        ? Number((err as { holdExpiresAtMs?: unknown }).holdExpiresAtMs)
        : undefined;
    const suggestedSlots =
      err &&
      typeof err === 'object' &&
      'suggestedSlots' in err &&
      Array.isArray((err as { suggestedSlots?: unknown }).suggestedSlots)
        ? ((err as { suggestedSlots?: unknown[] }).suggestedSlots ?? []).map(String)
        : undefined;
    const fallbackMessage =
      errorCode === 'SLOT_TEMPORARILY_HELD'
        ? 'این ساعت در حال حاضر توسط کاربر دیگری در حال تکمیل و پرداخت است. لطفاً ساعت دیگری را انتخاب کنید.'
        : 'این بازه زمانی (با احتساب فاصله استراحت بین دو نوبت) برای این متخصص قبلاً رزرو شده است. لطفاً ساعت یا متخصص دیگری را انتخاب کنید.';
    res.status(409).json({
      ok: false,
      mode: 'real',
      errorCode,
      message: err instanceof Error && err.message && err.message !== errorCode ? err.message : fallbackMessage,
      ...(Number.isFinite(holdExpiresAtMs) ? { holdExpiresAtMs } : {}),
      ...(suggestedSlots && suggestedSlots.length > 0 ? { suggestedSlots } : {}),
    });
    return;
  }

  if (pgCode === '42P01') {
    res.status(503).json({
      ok: false,
      mode: 'real',
      errorCode: 'DATABASE_SCHEMA_NOT_MIGRATED',
      message:
        'جداول دیتابیس PostgreSQL هنوز ایجاد نشده‌اند. لطفاً ابتدا دستور npm run db:migrate را اجرا کنید.',
    });
    return;
  }

  if (
    errMsg === 'BUSINESS_NOT_FOUND' ||
    errMsg === 'SERVICE_NOT_FOUND' ||
    errMsg === 'SERVICE_NOT_FOUND_FOR_BUSINESS' ||
    errMsg === 'SPECIALIST_NOT_FOUND' ||
    errMsg === 'SPECIALIST_NOT_FOUND_FOR_BUSINESS' ||
    errMsg === 'APPOINTMENT_NOT_FOUND' ||
    errMsg === 'CATEGORY_NOT_FOUND' ||
    errMsg === 'GALLERY_ITEM_NOT_FOUND' ||
    errMsg === 'FLASH_OFFER_NOT_FOUND' ||
    errMsg === 'WORKSHOP_NOT_FOUND' ||
    errMsg === 'WORKSHOP_REGISTRATION_NOT_FOUND'
  ) {
    res.status(404).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message: 'رکورد درخواستی در پایگاه داده یافت نشد.',
    });
    return;
  }

  if (
    errMsg === 'BUSINESS_ACCESS_DENIED' ||
    errMsg === 'APPOINTMENT_ACCESS_DENIED' ||
    errMsg === 'CUSTOMER_CAN_ONLY_CANCEL_OWN_APPOINTMENT' ||
    errMsg === 'ADMIN_ACCESS_DENIED' ||
    errMsg === 'USER_ACCOUNT_DISABLED' ||
    errMsg === 'FORBIDDEN_BUSINESS_ACCESS' ||
    errMsg === 'FORBIDDEN_RESOURCE_ACCESS' ||
    errMsg === 'CLASSROOM_LOCKED_OVERDUE'
  ) {
    res.status(403).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        errMsg === 'CUSTOMER_CAN_ONLY_CANCEL_OWN_APPOINTMENT'
          ? 'مشتری فقط مجاز به لغو نوبت فعال متعلق به خود است.'
          : errMsg === 'CLASSROOM_LOCKED_OVERDUE'
            ? 'دسترسی کلاس درس به دلیل قسط معوق موقتاً بسته است.'
            : 'شما مجوز یا مالکیت لازم برای انجام این عملیات را ندارید.',
    });
    return;
  }

  if (
    errMsg === 'PLAN_STAFF_LIMIT_REACHED' ||
    errMsg === 'BUSINESS_BOOKING_QUOTA_EXHAUSTED'
  ) {
    res.status(403).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        errMsg === 'PLAN_STAFF_LIMIT_REACHED'
          ? 'ظرفیت تعداد متخصص مجاز در پلن فعلی شما تکمیل شده است. برای افزودن متخصص جدید لطفاً پلن اشتراک خود را ارتقا دهید.'
          : 'سهمیه نوبت یا مهلت دوره فعلی این کسب‌وکار به پایان رسیده است. لطفاً پلن اشتراک را تمدید یا ارتقا دهید.',
    });
    return;
  }

  if (errMsg === 'BUSINESS_SLUG_TAKEN') {
    res.status(409).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message: 'این آدرس اختصاصی پروفایل قبلاً برای کسب‌وکار دیگری ثبت شده است.',
    });
    return;
  }

  if (errMsg === 'SPECIALIST_HAS_ACTIVE_APPOINTMENTS') {
    res.status(409).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'این متخصص دارای نوبت فعال است و فعلاً قابل حذف نیست؛ ابتدا نوبت‌های فعال را منتقل یا لغو کنید، یا وضعیت متخصص را غیرفعال نمایید.',
    });
    return;
  }

  if (
    errMsg === 'INVALID_IRAN_MOBILE_PHONE' ||
    errMsg === 'INVALID_OTP_CODE_FORMAT' ||
    errMsg === 'BUSINESS_ID_REQUIRED' ||
    errMsg === 'BUSINESS_SLUG_INVALID' ||
    errMsg === 'INVALID_INPUT_PAYLOAD' ||
    errMsg === 'INVALID_APPOINTMENT_STATUS' ||
    errMsg === 'BUSINESS_NOT_APPROVED' ||
    errMsg === 'OUTSIDE_BUSINESS_WORKING_HOURS' ||
    errMsg === 'TIME_SLOT_BLOCKED_BY_SALON' ||
    errMsg === 'TIME_SLOT_HELD_BY_EXCLUSIVE_OFFER' ||
    errMsg === 'FLASH_OFFER_EXPIRED_OR_CLAIMED' ||
    errMsg === 'INVALID_SERVICE_PRICE_TOO_LOW' ||
    errMsg === 'INVALID_SERVICE_DURATION' ||
    errMsg === 'INVALID_BANK_SHEBA' ||
    errMsg === 'INVALID_BANK_CARD' ||
    errMsg === 'INVALID_BOOKING_RULES' ||
    errMsg === 'INVALID_DISCOUNT_CODE_FORMAT' ||
    errMsg === 'SPECIALIST_NOT_ASSIGNED_TO_SERVICE' ||
    errMsg === 'APPOINTMENT_TIME_IN_PAST' ||
    errMsg === 'BOOKING_ADVANCE_NOTICE_VIOLATION' ||
    errMsg === 'BOOKING_BEYOND_MAX_FUTURE_DAYS' ||
    errMsg === 'PROHIBITED_PROFANITY' ||
    errMsg === 'GIBBERISH' ||
    errMsg === 'TOO_SHORT' ||
    errMsg === 'WORKSHOP_CAPACITY_FULL'
  ) {
    res.status(400).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        errMsg === 'BUSINESS_SLUG_INVALID'
          ? 'آدرس اختصاصی پروفایل باید حداقل ۳ کاراکتر انگلیسی (حروف، عدد یا خط تیره) و غیرتکراری باشد.'
          : errMsg === 'INVALID_IRAN_MOBILE_PHONE'
          ? 'شماره موبایل واردشده معتبر نیست (فرمت صحیح: 09123456789).'
          : errMsg === 'INVALID_OTP_CODE_FORMAT'
            ? 'کد تایید باید یک عدد ۶ رقمی معتبر باشد.'
            : errMsg === 'BUSINESS_ID_REQUIRED'
              ? 'شناسه یا اسلاگ کسب‌وکار (businessId) الزامی است.'
              : errMsg === 'BUSINESS_NOT_APPROVED'
                ? 'این کسب‌وکار هنوز تایید نشده یا غیرفعال است و امکان ثبت نوبت ندارد.'
                : errMsg === 'OUTSIDE_BUSINESS_WORKING_HOURS'
                  ? 'بازه زمانی انتخاب‌شده خارج از ساعات کاری کسب‌وکار است یا سالن در این روز تعطیل است.'
                  : errMsg === 'TIME_SLOT_BLOCKED_BY_SALON'
                    ? 'این بازه زمانی توسط سالن بسته شده است و امکان رزرو در آن وجود ندارد.'
                    : errMsg === 'TIME_SLOT_HELD_BY_EXCLUSIVE_OFFER'
                      ? 'این ساعت به صورت موقت برای یک پیشنهاد اختصاصی با مهلت محدود نگهداری شده است.'
                      : errMsg === 'FLASH_OFFER_EXPIRED_OR_CLAIMED'
                        ? 'مهلت این پیشنهاد ویژه به پایان رسیده یا پیش از شما رزرو شده است.'
                        : errMsg === 'INVALID_SERVICE_PRICE_TOO_LOW'
                          ? 'قیمت خدمت باید عدد معتبر و حداقل ۸۰٬۰۰۰ تومان باشد. ثبت قیمت توافقی یا صفر مجاز نیست.'
                          : errMsg === 'INVALID_SERVICE_DURATION'
                            ? 'مدت زمان خدمت باید عدد معتبر بین ۵ تا ۶۰۰ دقیقه باشد.'
                            : errMsg === 'INVALID_BANK_SHEBA'
                              ? 'شماره شبا واردشده نامعتبر است؛ لطفاً شماره شبای ۲۴ رقمی صحیح ایران (با رقم کنترلی معتبر) وارد کنید.'
                              : errMsg === 'INVALID_BANK_CARD'
                                ? 'شماره کارت بانکی واردشده معتبر نیست؛ لطفاً شماره کارت ۱۶ رقمی صحیح عضو شتاب وارد کنید.'
                                : errMsg === 'INVALID_BOOKING_RULES'
                                  ? 'قوانین رزرو با هم تناقض دارند؛ حداقل فاصله پیش‌ازنوبت باید کمتر از حداکثر بازه رزرو آینده باشد.'
                                  : errMsg === 'INVALID_DISCOUNT_CODE_FORMAT'
                                    ? 'کد تخفیف فقط باید شامل حروف انگلیسی (A-Z) و اعداد باشد؛ استفاده از حروف فارسی مجاز نیست.'
                                    : errMsg === 'SPECIALIST_NOT_ASSIGNED_TO_SERVICE'
                            ? 'متخصص انتخاب‌شده ارائه این خدمت را بر عهده ندارد.'
                            : errMsg === 'APPOINTMENT_TIME_IN_PAST'
                              ? 'امکان ثبت نوبت برای تاریخ یا ساعت گذشته وجود ندارد.'
                              : errMsg === 'BOOKING_ADVANCE_NOTICE_VIOLATION'
                                ? 'این ساعت کمتر از حداقل فاصله زمانی مجاز قبل از نوبت (طبق قانون سالن) است؛ لطفاً ساعت یا روز دیرتری انتخاب کنید.'
                                : errMsg === 'BOOKING_BEYOND_MAX_FUTURE_DAYS'
                                  ? 'تاریخ انتخاب‌شده خارج از حداکثر بازه مجاز رزرو این مجموعه در آینده است.'
                                  : errMsg === 'PROHIBITED_PROFANITY'
                                    ? 'دیدگاه شما حاوی الفاظ توهین‌آمیز یا نامناسب است. ثبت انتقاد منصفانه و امتیاز منفی کاملاً آزاد است، اما لطفاً نظر خود را محترمانه بنویسید.'
                                    : errMsg === 'GIBBERISH'
                                      ? 'متن واردشده نامفهوم یا شامل حروف تکراری و بی‌معنی است. لطفاً تجربه واقعی خود را به صورت خوانا بنویسید.'
                                      : errMsg === 'TOO_SHORT'
                                        ? 'متن دیدگاه بسیار کوتاه است. لطفاً حداقل چند کلمه درباره تجربه خود بنویسید.'
                                        : 'اطلاعات ارسالی نامعتبر یا ناقص است.',
    });
    return;
  }

  if (errMsg === 'PLATFORM_ADMIN_ALREADY_BOOTSTRAPPED') {
    res.status(409).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'اولین مدیر کل پلتفرم قبلاً راه‌اندازی شده است و این مسیر یک‌بارمصرف دیگر غیرفعال است.',
    });
    return;
  }

  if (
    errMsg === 'ADMIN_BOOTSTRAP_DISABLED' ||
    errMsg === 'INVALID_BOOTSTRAP_TOKEN' ||
    errMsg === 'BOOTSTRAP_ADMIN_PHONE_MISMATCH'
  ) {
    res.status(403).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        errMsg === 'ADMIN_BOOTSTRAP_DISABLED'
          ? 'راه‌اندازی اولیه مدیر سامانه در متغیرهای محیطی فعال نشده است.'
          : errMsg === 'BOOTSTRAP_ADMIN_PHONE_MISMATCH'
            ? 'شماره موبایل نشست فعلی با شماره مجاز تعریف‌شده برای مدیر اولیه مطابقت ندارد.'
            : 'توکن راه‌اندازی مدیر اولیه نامعتبر است.',
    });
    return;
  }

  if (errMsg === 'SMS_GATEWAY_NOT_CONFIGURED') {
    res.status(503).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'درگاه ارسال پیامک (SMS Gateway) در محیط Production تنظیم نشده است؛ متغیرهای SMS_PROVIDER، SMS_API_KEY و SMS_OTP_TEMPLATE را بررسی کنید.',
    });
    return;
  }

  if (errMsg === 'SMS_INVALID_API_KEY') {
    res.status(502).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'کلید وب‌سرویس پیامک (SMS_API_KEY) در پنل ملی‌پیامک نامعتبر است یا دسترسی وب‌سرویس خدماتی فعال نیست.',
    });
    return;
  }

  if (errMsg === 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED') {
    res.status(502).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'شناسه الگوی پیامک (SMS_OTP_TEMPLATE / bodyId) نامعتبر است یا الگوی خدماتی در پنل ملی‌پیامک یافت نشد.',
    });
    return;
  }

  if (errMsg === 'SMS_ARGS_MISMATCH') {
    res.status(502).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'تعداد متغیرهای الگوی پیامک در پنل ملی‌پیامک با کد ارسالی همخوانی ندارد (متن الگو باید فقط شامل یک متغیر {0} باشد).',
    });
    return;
  }

  if (errMsg === 'SMS_INSUFFICIENT_CREDIT') {
    res.status(502).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'اعتبار حساب در پنل ملی‌پیامک برای ارسال پیامک کد تایید کافی نیست.',
    });
    return;
  }

  if (errMsg === 'SMS_INVALID_RECIPIENT') {
    res.status(400).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'شماره موبایل گیرنده توسط سرویس‌دهنده پیامک نامعتبر یا مسدود اعلام شد.',
    });
    return;
  }

  if (errMsg === 'SMS_NETWORK_OR_TIMEOUT_ERROR') {
    res.status(502).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'خطای ارتباط شبکه یا Timeout در اتصال سرور به وب‌سرویس ملی‌پیامک (console.melipayamak.com) رخ داد.',
    });
    return;
  }

  if (
    errMsg === 'SMS_PROVIDER_REJECTED' ||
    errMsg === 'SMS_DELIVERY_FAILED'
  ) {
    res.status(502).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'ارسال پیامک از طریق سرویس‌دهنده پیامکی تایید نشد؛ لطفاً لاگ کنسول سرور (Timeto SMS Gateway) و تنظیمات پنل پیامک را بررسی کنید.',
    });
    return;
  }

  if (
    errMsg === 'OTP_HMAC_SECRET_NOT_CONFIGURED' ||
    errMsg === 'SESSION_SECRET_NOT_CONFIGURED'
  ) {
    res.status(500).json({
      ok: false,
      mode: 'real',
      errorCode: errMsg,
      message:
        'کلیدهای امنیتی احراز هویت در متغیرهای محیطی سرور پیکربندی نشده‌اند.',
    });
    return;
  }

  const safe = sanitizeDatabaseError(err);
  const pgConstraint =
    err && typeof err === 'object' && 'constraint' in err
      ? String((err as { constraint?: unknown }).constraint ?? '')
      : '';
  console.error('[Timeto API DB Error]', {
    pgCode: pgCode || 'NONE',
    constraint: pgConstraint || 'NONE',
    message: errMsg.slice(0, 240),
  });
  res.status(500).json({
    ok: false,
    mode: 'real',
    errorCode: safe.errorCode || 'DATABASE_OPERATION_ERROR',
    message:
      safe.safeMessage ||
      'خطا در اجرای عملیات روی پایگاه داده PostgreSQL. به داده‌های آزمایشی بازگشت داده نمی‌شود.',
  });
}

export function createApiV1Router(
  customEnv?: ServerEnvConfig,
  customPool?: import('pg').Pool
): Router {
  const router = Router();

  interface CachedBootstrapEntry {
    bodyJson: string;
    etag: string;
    fetchedAtMs: number;
  }

  const BOOTSTRAP_CACHE_TTL_MS = 15_000;
  let cachedBootstrapEntry: CachedBootstrapEntry | null = null;
  let inflightBootstrapLoad: Promise<CachedBootstrapEntry> | null = null;

  const invalidateBootstrapCache = () => {
    cachedBootstrapEntry = null;
    inflightBootstrapLoad = null;
  };

  // پاکسازی آنی کش عمومی (bootstrap و سئو) پس از هر درخواست نوشتاری موفق
  const READ_ONLY_POST_PATHS = new Set([
    '/auth/phone-status',
    '/auth/otp/request',
    '/auth/otp/verify',
    '/auth/password/login',
    '/auth/logout',
    '/discount-codes/validate',
    '/referrals/resolve',
  ]);
  router.use((req, res, next) => {
    if (
      req.method === 'POST' ||
      req.method === 'PUT' ||
      req.method === 'PATCH' ||
      req.method === 'DELETE'
    ) {
      if (!(req.method === 'POST' && READ_ONLY_POST_PATHS.has(req.path))) {
        res.on('finish', () => {
          if (res.statusCode >= 200 && res.statusCode < 400) {
            invalidateBootstrapCache();
            invalidateSeoSnapshotCache();
          }
        });
      }
    }
    next();
  });

  const resolvePoolOrFail = async (res: Response) => {
    const config = customEnv ?? loadServerEnv();
    if (config.dataMode === 'mock') {
      return { mode: 'mock' as const, pool: null };
    }

    if (customPool) {
      return { mode: 'real' as const, pool: customPool };
    }

    const health = await checkDatabaseHealth(config);
    const pool = getOrCreatePool(config);
    if (!health.connected || !pool) {
      res.status(503).json({
        ok: false,
        mode: 'real',
        errorCode: health.errorCode ?? 'REAL_MODE_DATABASE_UNAVAILABLE',
        message:
          'اتصال به دیتابیس PostgreSQL برقرار نیست؛ سامانه به صورت خاموش به داده‌های آزمایشی (Mock) برنمی‌گردد.',
      });
      return { mode: 'real' as const, pool: null };
    }

    return { mode: 'real' as const, pool };
  };

  const requireAuth = createRequireAuthMiddleware(resolvePoolOrFail, customEnv);

  const getEnvOverrides = (): Record<string, string | undefined> | undefined => {
    if (!customEnv) return undefined;
    return {
      NODE_ENV: customEnv.nodeEnv,
      OTP_HMAC_SECRET: customEnv.otpHmacSecret ?? undefined,
      SESSION_SECRET: customEnv.sessionSecret ?? undefined,
    };
  };

  const isProdMode = (): boolean => {
    const config = customEnv ?? loadServerEnv();
    return config.nodeEnv === 'production';
  };

  const userOwnsBusiness = (
    authUser: Request['authUser'],
    targetIds: Array<string | null | undefined>
  ): boolean => {
    if (!authUser) return false;
    if (authUser.isPlatformAdmin) return true;
    const cleanTargets = targetIds
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    if (cleanTargets.length === 0) return false;
    return authUser.businessMemberships.some(
      (m) =>
        cleanTargets.includes(m.businessUuid) ||
        cleanTargets.includes(m.businessId) ||
        cleanTargets.includes(m.businessSlug)
    );
  };

  const verifyUserOwnsBusinessWithDbFallback = async (
    pool: import('pg').Pool,
    authUser: Request['authUser'],
    businessUuid: string,
    targetIds: Array<string | null | undefined>
  ): Promise<boolean> => {
    if (!authUser) return false;
    if (userOwnsBusiness(authUser, targetIds)) return true;
    const client = await pool.connect();
    try {
      await assertUserHasBusinessAccess(client, authUser, businessUuid, [
        'OWNER',
        'MANAGER',
      ]);
      return true;
    } catch {
      return false;
    } finally {
      client.release();
    }
  };

  /**
   * ۱. دریافت داده‌های عمومی بازارچه (بدون اطلاعات خصوصی مشتریان و نوبت‌ها)
   * GET /api/v1/bootstrap
   */
  router.get('/bootstrap', async (req: Request, res: Response) => {
    const config = customEnv ?? loadServerEnv();
    if (config.dataMode === 'mock') {
      res.setHeader('Cache-Control', 'public, max-age=5, must-revalidate');
      res.status(200).json({
        ok: true,
        mode: 'mock',
        data: null,
        message: 'سرور در حالت نمایشی (mock) فعال است.',
      });
      return;
    }

    const sendCachedBootstrap = (entry: CachedBootstrapEntry) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      res.setHeader('ETag', entry.etag);
      res.setHeader('Vary', 'Accept-Encoding');

      const clientTag = String(req.headers['if-none-match'] || '').trim();
      if (clientTag && clientTag === entry.etag) {
        res.status(304).end();
        return;
      }
      res.status(200).send(entry.bodyJson);
    };

    const now = Date.now();
    if (
      cachedBootstrapEntry &&
      now - cachedBootstrapEntry.fetchedAtMs < BOOTSTRAP_CACHE_TTL_MS
    ) {
      sendCachedBootstrap(cachedBootstrapEntry);
      return;
    }

    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;

    try {
      if (!inflightBootstrapLoad) {
        inflightBootstrapLoad = getBootstrapPayload(pool)
          .then((data) => {
            const bodyJson = JSON.stringify({
              ok: true,
              mode: 'real',
              data,
            });
            const etag = `W/"${crypto
              .createHash('sha1')
              .update(bodyJson)
              .digest('hex')
              .slice(0, 16)}"`;
            const entry: CachedBootstrapEntry = {
              bodyJson,
              etag,
              fetchedAtMs: Date.now(),
            };
            cachedBootstrapEntry = entry;
            return entry;
          })
          .finally(() => {
            inflightBootstrapLoad = null;
          });
      }

      const entry = await inflightBootstrapLoad;
      sendCachedBootstrap(entry);
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۱-الف. دریافت داده‌های خصوصی حساب کاربری مشتری احراز هویت‌شده
   * GET /api/v1/me/bootstrap
   */
  router.get(
    '/me/bootstrap',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const data = await getCustomerPrivatePayloadInDb(pool, req.authUser!);
        res.status(200).json({
          ok: true,
          mode: 'real',
          data,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱-الف-۲. بروزرسانی مشخصات پروفایل مشتری احراز هویت‌شده
   * PATCH /api/v1/me/profile
   */
  router.patch(
    '/me/profile',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const user = await updateCustomerProfileInDb(
          pool,
          req.authUser!,
          req.body
        );
        res.status(200).json({
          ok: true,
          mode: 'real',
          user,
          message: 'اطلاعات پروفایل کاربری در پایگاه داده بروزرسانی شد.',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱-الف-۳. دریافت موجودی و تاریخچه کیف پول مشتری احرازهویت‌شده از دیتابیس PostgreSQL
   * GET /api/v1/me/wallet
   */
  router.get('/me/wallet', requireAuth, async (req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;

    try {
      const data = await getCustomerWalletTransactionsInDb(
        pool,
        req.authUser!.phone
      );
      res.status(200).json({
        ok: true,
        mode: 'real',
        data,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۱-الف-۴. ثبت تراکنش معتبر کیف پول مشتری (شارژ، پرداخت رزرو یا استرداد بیعانه لغو نوبت) در دیتابیس
   * برداشت بانکی مستقیم فعلاً غیرفعال است و درخواست WITHDRAWAL_REQUEST با 400 رد می‌شود.
   * POST /api/v1/me/wallet/transactions
   */
  router.post(
    '/me/wallet/transactions',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      const validated = validateCustomerWalletTxInput(req.body);
      if (!validated.ok) {
        res.status(400).json({
          ok: false,
          mode: 'real',
          errorCode: validated.errorCode,
          message: validated.message,
        });
        return;
      }

      try {
        const result = await recordCustomerWalletTransactionInDb(
          pool,
          req.authUser!,
          validated.value
        );
        res.status(result.alreadyRecorded ? 200 : 201).json({
          ok: true,
          mode: 'real',
          alreadyRecorded: result.alreadyRecorded,
          data: {
            transaction: result.transaction,
            balanceToman: result.balanceToman,
            transactions: result.transactions,
          },
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'INSUFFICIENT_WALLET_BALANCE') {
          res.status(400).json({
            ok: false,
            mode: 'real',
            errorCode: 'INSUFFICIENT_WALLET_BALANCE',
            message: 'موجودی کیف پول برای انجام این پرداخت کافی نیست.',
          });
          return;
        }
        if (err instanceof Error && err.message === 'FORBIDDEN_WALLET_TARGET') {
          res.status(403).json({
            ok: false,
            mode: 'real',
            errorCode: 'FORBIDDEN_WALLET_TARGET',
            message: 'شما مجاز به ثبت تراکنش برای کیف پول این کاربر نیستید.',
          });
          return;
        }
        if (
          err instanceof Error &&
          (err.message === 'WALLET_CREDIT_UNVERIFIED' ||
            err.message === 'WALLET_REFUND_UNVERIFIED')
        ) {
          res.status(403).json({
            ok: false,
            mode: 'real',
            errorCode: err.message,
            message:
              err.message === 'WALLET_CREDIT_UNVERIFIED'
                ? 'تراکنش شارژ کیف پول تاییدشده در درگاه پرداخت یافت نشد.'
                : 'نوبت لغوشده معتبر برای استرداد بیعانه به کیف پول یافت نشد.',
          });
          return;
        }
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱-ب. دریافت داده‌های اختصاصی پنل مدیریت کسب‌وکار (صرفاً برای مالک یا اعضای فعال همان کسب‌وکار)
   * GET /api/v1/app/workspace
   * GET /api/v1/app/businesses/:id/workspace
   */
  router.get(
    '/app/workspace',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const targetBusinessId =
          typeof req.query.businessId === 'string' && req.query.businessId.trim()
            ? req.query.businessId.trim()
            : undefined;
        const data = await getBusinessWorkspacePayloadInDb(
          pool,
          req.authUser!,
          targetBusinessId
        );
        res.status(200).json({
          ok: true,
          mode: 'real',
          data,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.get(
    '/app/businesses/:id/workspace',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const data = await getBusinessWorkspacePayloadInDb(
          pool,
          req.authUser!,
          req.params.id
        );
        res.status(200).json({
          ok: true,
          mode: 'real',
          data,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * گارد متمرکز امنیتی روی تمام مسیرهای مدیریتی (/api/v1/admin/*)
   * هیچ زیرمسیری در /admin بدون نشست معتبر سمت سرور (401) و تایید نقش PLATFORM_ADMIN از دیتابیس (403) قابل دسترس نیست.
   */
  router.use('/admin', requireAuth, requireRole('PLATFORM_ADMIN'));

  /**
   * ۱-ج. دریافت داده‌های کلان پنل مدیریت پلتفرم (صرفاً برای PLATFORM_ADMIN)
   * GET /api/v1/admin/overview
   */
  router.get(
    '/admin/overview',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const data = await getAdminOverviewPayloadInDb(pool, req.authUser!);
        let adminNotifications: unknown[] = [];
        try {
          const kvRes = await pool.query(
            `SELECT value_json FROM platform_kv_store WHERE key = 'admin_notifications' LIMIT 1`
          );
          if (kvRes.rowCount && Array.isArray(kvRes.rows[0]?.value_json)) {
            adminNotifications = kvRes.rows[0].value_json;
          }
        } catch {
          // ignore if table not yet populated
        }
        res.status(200).json({
          ok: true,
          mode: 'real',
          data,
          adminNotifications,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۲. فهرست سالن‌ها و مراکز زیبایی
   * GET /api/v1/businesses
   */
  router.get('/businesses', async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', items: null });
      return;
    }
    if (!pool) return;

    try {
      const payload = await getBootstrapPayload(pool);
      const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
      const category =
        typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const filtered = payload.businesses.filter((b) => {
        if (city && city !== 'ALL' && b.city !== city) return false;
        if (
          category &&
          category !== 'ALL' &&
          !doesBusinessMatchCategorySlug(b, category)
        )
          return false;
        if (
          q &&
          !b.name.includes(q) &&
          !b.neighborhood.includes(q) &&
          !b.shortDescription.includes(q)
        )
          return false;
        return true;
      });

      res.status(200).json({
        ok: true,
        mode: 'real',
        items: filtered,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۳. جزئیات یک سالن بر اساس اسلاگ یا شناسه
   * GET /api/v1/businesses/:slug
   */
  router.get('/businesses/:slug', async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', item: null });
      return;
    }
    if (!pool) return;

    try {
      const payload = await getBootstrapPayload(pool);
      const slug = req.params.slug;
      const business = payload.businesses.find(
        (b) => b.slug === slug || b.id === slug
      );
      if (!business) {
        res.status(404).json({
          ok: false,
          mode: 'real',
          errorCode: 'BUSINESS_NOT_FOUND',
          message: 'مرکز زیبایی مورد نظر یافت نشد.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        mode: 'real',
        item: business,
        services: payload.services.filter((s) => s.businessId === business.id),
        specialists: payload.specialists.filter(
          (sp) => sp.businessId === business.id
        ),
        reviews: payload.reviews.filter((r) => r.businessId === business.id),
        gallery: payload.gallery.filter((g) => g.businessId === business.id),
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۳-الف. دریافت بازه‌های زمانی آزاد و اشغال‌شده یک کسب‌وکار در تاریخ مشخص
   * GET /api/v1/businesses/:slug/availability
   */
  router.get(
    '/businesses/:slug/availability',
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', data: null });
        return;
      }
      if (!pool) return;

      try {
        const dateJalali =
          typeof req.query.dateJalali === 'string'
            ? req.query.dateJalali.trim()
            : '';
        const serviceId =
          typeof req.query.serviceId === 'string' && req.query.serviceId.trim()
            ? req.query.serviceId.trim()
            : undefined;
        const specialistId =
          typeof req.query.specialistId === 'string' &&
          req.query.specialistId.trim()
            ? req.query.specialistId.trim()
            : undefined;
        const serviceIdsRaw = Array.isArray(req.query.serviceIds)
          ? req.query.serviceIds
              .flatMap((v) => String(v || '').split(','))
              .map((v) => v.trim())
              .filter(Boolean)
          : typeof req.query.serviceIds === 'string' &&
              req.query.serviceIds.trim()
            ? req.query.serviceIds
                .split(',')
                .map((v) => v.trim())
                .filter(Boolean)
            : undefined;

        const excludeHoldToken =
          typeof req.query.excludeHoldToken === 'string' &&
          req.query.excludeHoldToken.trim()
            ? req.query.excludeHoldToken.trim()
            : undefined;

        const data = await getBusinessAvailabilityInDb(
          pool,
          req.params.slug,
          dateJalali,
          serviceId,
          specialistId,
          serviceIdsRaw,
          excludeHoldToken
        );
        res.status(200).json({
          ok: true,
          mode: 'real',
          data,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۳-ب. ایجاد/تمدید اتمی قفل موقت ۵ دقیقه‌ای روی بازه زمانی یک متخصص
   * POST /api/v1/appointments/holds
   */
  router.post('/appointments/holds', async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({
        ok: true,
        mode: 'mock',
        data: {
          holdToken: `mock_${Date.now()}`,
          expiresAtMs: Date.now() + 5 * 60_000,
          ttlSeconds: 300,
        },
      });
      return;
    }
    if (!pool) return;

    const businessSlugOrId = String(
      req.body?.businessSlug || req.body?.businessId || ''
    ).trim();
    const specialistId = String(req.body?.specialistId || '').trim();
    const dateJalali = String(req.body?.dateJalali || '').trim();
    const timeSlot = String(req.body?.timeSlot || '').trim();
    const serviceId =
      typeof req.body?.serviceId === 'string' && req.body.serviceId.trim()
        ? req.body.serviceId.trim()
        : undefined;
    const serviceIds = Array.isArray(req.body?.serviceIds)
      ? req.body.serviceIds.map((x: unknown) => String(x || '').trim()).filter(Boolean)
      : undefined;
    const existingHoldToken =
      typeof req.body?.existingHoldToken === 'string' &&
      req.body.existingHoldToken.trim()
        ? req.body.existingHoldToken.trim()
        : undefined;

    try {
      const hold = await acquireAppointmentSlotHoldInDb(pool, {
        businessSlugOrId,
        specialistId,
        dateJalali,
        timeSlot,
        serviceId,
        serviceIds,
        existingHoldToken,
        customerUserId: req.authUser?.userId || null,
      });
      res.status(201).json({
        ok: true,
        mode: 'real',
        data: hold,
      });
    } catch (err) {
      const pgCode =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (pgCode === '23P01' && businessSlugOrId && dateJalali) {
        try {
          const avail = await getBusinessAvailabilityInDb(
            pool,
            businessSlugOrId,
            dateJalali,
            serviceId,
            specialistId,
            serviceIds,
            existingHoldToken
          );
          const freeSlots = avail.slots
            .filter((s) => s.available)
            .map((s) => s.time);
          const reqIdx = avail.slots.findIndex((s) => s.time === timeSlot);
          const suggested =
            reqIdx >= 0
              ? avail.slots
                  .filter((s) => s.available)
                  .map((s) => ({
                    time: s.time,
                    dist: Math.abs(
                      avail.slots.findIndex((x) => x.time === s.time) - reqIdx
                    ),
                  }))
                  .sort((a, b) => a.dist - b.dist)
                  .slice(0, 3)
                  .map((x) => x.time)
              : freeSlots.slice(0, 3);
          if (err && typeof err === 'object') {
            (err as { suggestedSlots?: string[] }).suggestedSlots = suggested;
          }
        } catch {
          // ignore suggestion fetch failure
        }
      }
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۳-ج. آزادسازی فوری قفل موقت توسط مالک همان توکن
   * DELETE /api/v1/appointments/holds/:holdToken
   */
  router.delete(
    '/appointments/holds/:holdToken',
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock' || !pool) {
        res.status(200).json({ ok: true, released: true });
        return;
      }
      try {
        const result = await releaseAppointmentSlotHoldInDb(
          pool,
          req.params.holdToken
        );
        res.status(200).json({ ok: true, ...result });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۴. فهرست متخصصان
   * GET /api/v1/specialists
   */
  router.get('/specialists', async (_req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', items: null });
      return;
    }
    if (!pool) return;

    try {
      const payload = await getBootstrapPayload(pool);
      res.status(200).json({
        ok: true,
        mode: 'real',
        items: payload.specialists,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۵. فهرست دسته‌بندی‌ها و پلن‌ها
   * GET /api/v1/categories
   * GET /api/v1/plans
   */
  router.get('/categories', async (_req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', items: null });
      return;
    }
    if (!pool) return;

    try {
      const payload = await getBootstrapPayload(pool);
      res.status(200).json({
        ok: true,
        mode: 'real',
        items: payload.categories,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.get('/plans', async (_req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', items: null });
      return;
    }
    if (!pool) return;

    try {
      const payload = await getBootstrapPayload(pool);
      res.status(200).json({
        ok: true,
        mode: 'real',
        items: payload.plans,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.patch(
    '/plans/:planId',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock' });
        return;
      }
      if (!pool) return;

      try {
        const planId = String(req.params.planId || '').trim();
        const body = (req.body || {}) as Record<string, unknown>;
        const result = await updateSubscriptionPlanInDb(pool, planId, {
          name: typeof body.name === 'string' ? body.name : undefined,
          audience: typeof body.audience === 'string' ? body.audience : undefined,
          monthlyPriceToman:
            typeof body.monthlyPriceToman === 'number'
              ? body.monthlyPriceToman
              : undefined,
          staffLimit:
            typeof body.staffLimit === 'string' ? body.staffLimit : undefined,
          smsQuotaMonthly:
            typeof body.smsQuotaMonthly === 'number'
              ? body.smsQuotaMonthly
              : undefined,
          features: Array.isArray(body.features)
            ? body.features.map((f) => String(f || ''))
            : undefined,
        });
        if (!result.updated) {
          res.status(404).json({
            ok: false,
            mode: 'real',
            errorCode: 'PLAN_NOT_FOUND',
            message: 'پلن اشتراک مورد نظر یافت نشد.',
          });
          return;
        }
        res.status(200).json({
          ok: true,
          mode: 'real',
          plan: result.plan,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۶. راه‌اندازی و ثبت کسب‌وکار جدید (پشتیبانی از کاربر لاگین‌شده و ثبت‌نام مستقیم سالن جدید با صدور خودکار نشست)
   * POST /api/v1/businesses/onboard
   */
  router.post(
    '/businesses/onboard',
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(201).json({
          ok: true,
          mode: 'mock',
          businessId: `biz-${Date.now()}`,
          slug: req.body?.slug || `salon-${Date.now()}`,
        });
        return;
      }
      if (!pool) return;

      try {
        const ip = String(req.ip || req.socket.remoteAddress || '127.0.0.1');
        const ua = String(req.headers['user-agent'] || 'web');
        const created = await onboardBusinessInDb(
          pool,
          req.authUser ?? null,
          req.body,
          { ipAddress: ip, userAgent: ua }
        );
        if (created.sessionToken) {
          setSessionCookie(res, created.sessionToken, isProdMode());
        }
        // ارسال پیامک اطلاع‌رسانی ثبت سالن جدید فقط در صورت تعریف صریح و فعال بودن الگوی اختصاصی
        const config = customEnv ?? loadServerEnv();
        const effectiveSms = customEnv
          ? config.sms
          : resolveEffectiveSmsConfig(config.sms);
        const newBizTarget = resolvePatternDispatchTarget(
          effectiveSms,
          'newBusinessAdmin',
          config.nodeEnv
        );
        const dedicatedNewBizTemplate = newBizTarget.bodyId || '';
        const ownerPhone = (
          process.env.INITIAL_ADMIN_PHONE || '09138201042'
        ).trim();
        if (
          newBizTarget.enabled &&
          dedicatedNewBizTemplate &&
          /^\d+$/.test(dedicatedNewBizTemplate) &&
          effectiveSms.provider === 'melipayamak' &&
          effectiveSms.apiKey
        ) {
          const salonTitle = String(
            req.body?.businessName || 'سالن جدید'
          ).slice(0, 30);
          void sendPatternSmsViaGateway({
            phone: ownerPhone,
            args: [salonTitle],
            fallbackSingleArg: salonTitle,
            customTemplateId: dedicatedNewBizTemplate,
            strictDedicatedPattern: true,
            config: effectiveSms,
            nodeEnv: config.nodeEnv,
          }).catch(() => {});
        }
        const salonTitleForPush = String(
          req.body?.businessName || created.slug || 'کسب‌وکار جدید'
        ).trim();
        const ownerLabelForPush = String(req.body?.ownerName || '').trim();
        const cityLabelForPush = String(req.body?.city || '').trim();
        void sendAdminWebPushNotification(pool, {
          title: `ثبت‌نام کسب‌وکار جدید: ${salonTitleForPush}`,
          body: `${ownerLabelForPush ? `${ownerLabelForPush} · ` : ''}${salonTitleForPush}${cityLabelForPush ? ` (${cityLabelForPush})` : ''} ثبت‌نام کرد.`,
          url: '/admin/businesses',
          tag: `timeto-admin-biz-${created.businessId}`,
        }).catch(() => {});

        const data = await getBootstrapPayload(pool, { skipOwnerSync: true });
        res.status(201).json({
          ok: true,
          mode: 'real',
          businessId: created.businessId,
          slug: created.slug,
          sessionToken: created.sessionToken,
          expiresAt: created.expiresAt,
          user: created.user,
          data,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۷. بروزرسانی پروفایل و ساعات کاری کسب‌وکار در پنل مدیریت سالن (/app/profile, /app/hours)
   */
  router.put(
    '/businesses/:id/profile',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        await updateBusinessProfileInDb(
          pool,
          req.authUser!,
          req.params.id,
          req.body
        );
        invalidateBootstrapCache();
        res.status(200).json({
          ok: true,
          mode: 'real',
          message: 'مشخصات پروفایل کسب‌وکار در دیتابیس بروزرسانی شد.',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.put(
    '/businesses/:id/working-hours',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const workingHours = Array.isArray(req.body?.workingHours)
          ? req.body.workingHours
          : [];
        const updated = await updateBusinessWorkingHoursInDb(
          pool,
          req.authUser!,
          req.params.id,
          workingHours
        );
        invalidateBootstrapCache();
        res.status(200).json({
          ok: true,
          mode: 'real',
          workingHours: updated,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۸. مدیریت خدمات سالن (/app/services) با سیاست Soft Delete و بررسی مالکیت کسب‌وکار
   */
  router.post(
    '/services',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await createServiceInDb(pool, req.authUser!, req.body);
        invalidateBootstrapCache();
        res.status(201).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.put(
    '/services/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await updateServiceInDb(
          pool,
          req.authUser!,
          req.params.id,
          req.body
        );
        invalidateBootstrapCache();
        res.status(200).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/services/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        await softDeleteServiceInDb(pool, req.authUser!, req.params.id);
        invalidateBootstrapCache();
        res.status(200).json({
          ok: true,
          mode: 'real',
          message: 'خدمت به صورت منطقی (Soft Delete) غیرفعال شد.',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/services/sync-item',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock' || !pool) {
        res.status(200).json({ ok: true, mode: 'mock' });
        return;
      }

      try {
        const action = String(req.body?.action || 'update');
        const srvId = String(req.body?.id || '').trim();
        const bizId = String(req.body?.businessId || '').trim();

        if (action === 'delete' && srvId) {
          const ownerCheck = await pool.query(
            `SELECT s.id, s.business_id, COALESCE(b.legacy_demo_id, b.id::text) AS biz_ext_id, b.slug AS biz_slug
             FROM services s JOIN businesses b ON b.id = s.business_id
             WHERE s.id::text = $1 OR s.legacy_demo_id = $1 LIMIT 1`,
            [srvId]
          );
          const row = ownerCheck.rows[0];
          if (!row) {
            res.status(404).json({ ok: false, errorCode: 'SERVICE_NOT_FOUND', message: 'خدمت یافت نشد.' });
            return;
          }
          if (
            !(await verifyUserOwnsBusinessWithDbFallback(
              pool,
              req.authUser,
              String(row.business_id),
              [row.business_id, row.biz_ext_id, row.biz_slug]
            ))
          ) {
            res.status(403).json({ ok: false, errorCode: 'BUSINESS_ACCESS_DENIED', message: 'دسترسی غیرمجاز به خدمات این کسب‌وکار.' });
            return;
          }
          await pool.query(`UPDATE services SET is_active = FALSE WHERE id = $1`, [row.id]);
          invalidateBootstrapCache();
          res.status(200).json({ ok: true, mode: 'real' });
          return;
        }

        if (srvId) {
          const existingRes = await pool.query(
            `SELECT s.id, COALESCE(s.legacy_demo_id, s.id::text) AS ext_id, s.business_id, COALESCE(b.legacy_demo_id, b.id::text) AS biz_ext_id, b.slug AS biz_slug, s.title, s.description, s.duration_minutes, s.price_toman, s.category_slug, s.category_label, s.is_popular, s.is_active
             FROM services s JOIN businesses b ON b.id = s.business_id
             WHERE s.id::text = $1 OR s.legacy_demo_id = $1 LIMIT 1`,
            [srvId]
          );
          if (existingRes.rowCount && existingRes.rows[0]) {
            const cur = existingRes.rows[0];
            if (
              !(await verifyUserOwnsBusinessWithDbFallback(
                pool,
                req.authUser,
                String(cur.business_id),
                [cur.business_id, cur.biz_ext_id, cur.biz_slug]
              ))
            ) {
              res.status(403).json({ ok: false, errorCode: 'BUSINESS_ACCESS_DENIED', message: 'دسترسی غیرمجاز به خدمات این کسب‌وکار.' });
              return;
            }
            const nextTitle = (
              req.body?.title !== undefined
                ? String(req.body.title).trim() || String(cur.title)
                : String(cur.title)
            ).slice(0, MAX_SERVICE_TITLE_LEN);
            const nextDesc =
              req.body?.description !== undefined
                ? String(req.body.description).trim()
                : String(cur.description || '');
            const nextDur =
              req.body?.durationMinutes !== undefined
                ? Math.max(5, Math.min(600, Number(req.body.durationMinutes) || 45))
                : Number(cur.duration_minutes) || 45;
            const nextPrice =
              req.body?.priceToman !== undefined
                ? Math.max(0, Math.min(100000000000, Number(req.body.priceToman) || 0))
                : Number(cur.price_toman) || 0;
            const nextCatLabel = (
              req.body?.category !== undefined
                ? String(req.body.category)
                : String(cur.category_label)
            )
              .trim()
              .slice(0, MAX_SERVICE_CATEGORY_LABEL_LEN);
            const nextCatSlug = normalizeServerServiceSlug(
              req.body?.categorySlug !== undefined
                ? String(req.body.categorySlug)
                : String(cur.category_slug),
              nextCatLabel
            );
            const nextPopular =
              req.body?.isPopular !== undefined
                ? Boolean(req.body.isPopular)
                : Boolean(cur.is_popular);
            const nextActive =
              req.body?.isActive !== undefined
                ? Boolean(req.body.isActive)
                : Boolean(cur.is_active);

            await pool.query(
              `
              UPDATE services
              SET title = $2,
                  description = $3,
                  duration_minutes = $4,
                  price_toman = $5,
                  category_slug = $6,
                  category_label = $7,
                  is_popular = $8,
                  is_active = $9
              WHERE id = $1
              `,
              [
                cur.id,
                nextTitle,
                nextDesc,
                nextDur,
                nextPrice,
                nextCatSlug,
                nextCatLabel,
                nextPopular,
                nextActive,
              ]
            );

            const extId = String(cur.ext_id);
            const metaPatch: {
              pricingType?: 'FIXED' | 'RANGE' | 'STARTING_FROM';
              maxPriceToman?: number;
              requiresConsultation?: boolean;
              prepBufferMinutes?: number;
              onlineBookingEnabled?: boolean;
              assignedSpecialistIds?: string[];
              packageIncludes?: string[];
              addons?: Array<{
                id: string;
                title: string;
                priceToman: number;
                durationMinutes?: number;
              }>;
            } = {};
            if (req.body?.pricingType !== undefined) {
              metaPatch.pricingType = req.body.pricingType;
            }
            if (req.body?.maxPriceToman !== undefined) {
              metaPatch.maxPriceToman = Number(req.body.maxPriceToman) || undefined;
            }
            if (req.body?.requiresConsultation !== undefined) {
              metaPatch.requiresConsultation = Boolean(req.body.requiresConsultation);
            }
            if (req.body?.prepBufferMinutes !== undefined) {
              metaPatch.prepBufferMinutes = Math.max(0, Number(req.body.prepBufferMinutes) || 0);
            }
            if (req.body?.onlineBookingEnabled !== undefined) {
              metaPatch.onlineBookingEnabled = Boolean(req.body.onlineBookingEnabled);
            }
            if (req.body?.assignedSpecialistIds !== undefined) {
              metaPatch.assignedSpecialistIds = Array.isArray(req.body.assignedSpecialistIds)
                ? req.body.assignedSpecialistIds
                : undefined;
            }
            if (req.body?.packageIncludes !== undefined) {
              metaPatch.packageIncludes = Array.isArray(req.body.packageIncludes)
                ? req.body.packageIncludes
                : undefined;
            }
            if (req.body?.addons !== undefined) {
              metaPatch.addons = Array.isArray(req.body.addons)
                ? req.body.addons
                : undefined;
            }
            if (Object.keys(metaPatch).length > 0) {
              await saveServiceExtendedMetaEntry(pool, extId, metaPatch);
            }

            await pool.query(
              `
              UPDATE businesses
              SET starting_price_toman = COALESCE((
                SELECT MIN(price_toman)
                FROM services
                WHERE business_id = $1 AND is_active = TRUE AND price_toman > 0
              ), starting_price_toman)
              WHERE id = $1
              `,
              [cur.business_id]
            );

            invalidateBootstrapCache();
            res.status(200).json({ ok: true, mode: 'real', id: extId });
            return;
          }
        }

        if (bizId && req.body?.title) {
          const bizRes = await pool.query(
            `SELECT id, COALESCE(legacy_demo_id, id::text) AS biz_ext_id, slug FROM businesses WHERE id::text = $1 OR legacy_demo_id = $1 OR slug = $1 LIMIT 1`,
            [bizId]
          );
          if (bizRes.rowCount && bizRes.rows[0]) {
            const bUuid = bizRes.rows[0].id;
            if (
              !(await verifyUserOwnsBusinessWithDbFallback(
                pool,
                req.authUser,
                String(bUuid),
                [bUuid, bizRes.rows[0].biz_ext_id, bizRes.rows[0].slug]
              ))
            ) {
              res.status(403).json({ ok: false, errorCode: 'BUSINESS_ACCESS_DENIED', message: 'دسترسی غیرمجاز به ثبت خدمت برای این کسب‌وکار.' });
              return;
            }
            const safeInsertLabel = String(req.body?.category || '')
              .trim()
              .slice(0, MAX_SERVICE_CATEGORY_LABEL_LEN);
            const safeInsertSlug = normalizeServerServiceSlug(
              req.body?.categorySlug ? String(req.body.categorySlug) : '',
              safeInsertLabel
            );
            const catRes = await pool.query(
              `SELECT id, slug, title FROM categories WHERE slug = $1 OR title = $2 ORDER BY sort_order ASC LIMIT 1`,
              [safeInsertSlug, safeInsertLabel]
            );
            const fallbackCatRes =
              catRes.rowCount && catRes.rows[0]
                ? catRes
                : await pool.query(`SELECT id, slug, title FROM categories ORDER BY sort_order ASC LIMIT 1`);
            if (fallbackCatRes.rowCount && fallbackCatRes.rows[0]) {
              const cat = fallbackCatRes.rows[0];
              const finalCatLabel = (safeInsertLabel || String(cat.title || 'عمومی'))
                .trim()
                .slice(0, MAX_SERVICE_CATEGORY_LABEL_LEN);
              const finalCatSlug = normalizeServerServiceSlug(
                req.body?.categorySlug ? String(req.body.categorySlug) : String(cat.slug),
                finalCatLabel,
                String(cat.slug)
              );
              const finalTitle = String(req.body.title)
                .trim()
                .slice(0, MAX_SERVICE_TITLE_LEN);
              const insRes = await pool.query(
                `
                INSERT INTO services (
                  business_id, category_id, category_slug, category_label,
                  title, description, duration_minutes, price_toman, is_popular, is_active
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
                RETURNING COALESCE(legacy_demo_id, id::text) AS ext_id
                `,
                [
                  bUuid,
                  cat.id,
                  finalCatSlug,
                  finalCatLabel,
                  finalTitle,
                  String(req.body?.description || '').trim(),
                  Math.max(5, Math.min(600, Number(req.body?.durationMinutes) || 45)),
                  Math.max(0, Math.min(100000000000, Number(req.body?.priceToman) || 0)),
                  Boolean(req.body?.isPopular),
                ]
              );
              const createdExtId = String(insRes.rows[0]?.ext_id || '');
              if (createdExtId) {
                await saveServiceExtendedMetaEntry(pool, createdExtId, {
                  pricingType: req.body?.pricingType || 'FIXED',
                  maxPriceToman:
                    req.body?.pricingType === 'RANGE' && req.body?.maxPriceToman
                      ? Number(req.body.maxPriceToman)
                      : undefined,
                  requiresConsultation:
                    req.body?.requiresConsultation !== undefined
                      ? Boolean(req.body.requiresConsultation)
                      : undefined,
                  prepBufferMinutes:
                    req.body?.prepBufferMinutes !== undefined
                      ? Math.max(0, Number(req.body.prepBufferMinutes) || 0)
                      : undefined,
                  onlineBookingEnabled:
                    req.body?.onlineBookingEnabled !== undefined
                      ? Boolean(req.body.onlineBookingEnabled)
                      : undefined,
                  assignedSpecialistIds: Array.isArray(req.body?.assignedSpecialistIds)
                    ? req.body.assignedSpecialistIds
                    : undefined,
                  packageIncludes: Array.isArray(req.body?.packageIncludes)
                    ? req.body.packageIncludes
                    : undefined,
                  addons: Array.isArray(req.body?.addons)
                    ? req.body.addons
                    : undefined,
                });
              }
              await pool.query(
                `
                UPDATE businesses
                SET starting_price_toman = COALESCE((
                  SELECT MIN(price_toman)
                  FROM services
                  WHERE business_id = $1 AND is_active = TRUE AND price_toman > 0
                ), starting_price_toman)
                WHERE id = $1
                `,
                [bUuid]
              );
              invalidateBootstrapCache();
              res.status(200).json({ ok: true, mode: 'real', id: createdExtId });
              return;
            }
          }
        }

        res.status(200).json({ ok: true });
      } catch (err) {
        console.error('[services/sync-item] database error:', err);
        res.status(500).json({ ok: false, errorCode: 'SERVICE_SYNC_FAILED' });
      }
    }
  );

  /**
   * ۹. مدیریت متخصصان و پرسنل (/app/staff) با بررسی مالکیت کسب‌وکار
   */
  router.post(
    '/specialists',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await createSpecialistInDb(pool, req.authUser!, req.body);
        invalidateBootstrapCache();
        res.status(201).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.patch(
    '/specialists/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await updateSpecialistInDb(
          pool,
          req.authUser!,
          req.params.id,
          req.body
        );
        invalidateBootstrapCache();
        res.status(200).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/specialists/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const result = await deleteSpecialistInDb(
          pool,
          req.authUser!,
          req.params.id
        );
        invalidateBootstrapCache();
        res.status(200).json({
          ok: true,
          mode: 'real',
          ...result,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/customers/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const result = await deleteBusinessCustomerInDb(
          pool,
          req.authUser!,
          req.params.id,
          {
            businessId:
              typeof req.query.businessId === 'string'
                ? req.query.businessId
                : typeof req.body?.businessId === 'string'
                  ? req.body.businessId
                  : undefined,
            phone:
              typeof req.query.phone === 'string'
                ? req.query.phone
                : typeof req.body?.phone === 'string'
                  ? req.body.phone
                  : undefined,
          }
        );
        res.status(200).json({
          ok: true,
          mode: 'real',
          ...result,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  const recentBookingDispatchMap = new Map<string, number>();

  const normalizeIranMobile = (raw: unknown): string => {
    const digits = String(raw || '')
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/\D/g, '');
    if (digits.length === 14 && digits.startsWith('00989')) {
      return `0${digits.slice(4)}`;
    }
    if (digits.length === 12 && digits.startsWith('989')) {
      return `0${digits.slice(2)}`;
    }
    if (digits.length === 10 && digits.startsWith('9')) {
      return `0${digits}`;
    }
    return digits;
  };

  const dispatchBookingSmsAndWalletCredit = async (params: {
    businessSlug?: string;
    businessId?: string;
    businessName?: string;
    ownerPhone?: string;
    customerName?: string;
    customerPhone?: string;
    serviceId?: string;
    serviceTitle?: string;
    specialistId?: string;
    priceToman?: number;
    durationMinutes?: number;
    dateJalali?: string;
    timeSlot?: string;
    depositPaidToman?: number;
    paymentMethod?: 'GATEWAY' | 'WALLET';
    paymentTrackingCode?: string;
    zibalTrackId?: string;
    referenceCode?: string;
    dedupKey?: string;
    skipSmsIfAlreadyExisted?: boolean;
    skipOwnerSms?: boolean;
    sendCustomerConfirmation?: boolean;
  }): Promise<{
    ownerSmsSent: boolean;
    customerSmsSent: boolean;
    ensureResult?: EnsureNotifyBookingResult;
  }> => {
    const cleanCustPhone = normalizeIranMobile(params.customerPhone);
    const slugOrId = String(
      params.businessSlug || params.businessId || ''
    ).trim();
    const dateStr = String(params.dateJalali || '').trim();
    const timeStr = String(params.timeSlot || '').trim();
    const baseDedupKey =
      params.dedupKey ||
      (slugOrId && (cleanCustPhone || params.referenceCode)
        ? `${slugOrId}|${cleanCustPhone || params.referenceCode}|${dateStr}|${timeStr}`
        : '');
    const smsDedupKey = baseDedupKey ? `sms:${baseDedupKey}` : '';

    const now = Date.now();
    for (const [k, ts] of recentBookingDispatchMap.entries()) {
      if (now - ts > 90_000) {
        recentBookingDispatchMap.delete(k);
      }
    }

    let resolvedOwnerPhone = normalizeIranMobile(params.ownerPhone);
    let resolvedBizName = String(params.businessName || 'سالن زیبایی').trim();
    let ensureResult: EnsureNotifyBookingResult | undefined;

    try {
      const config = customEnv ?? loadServerEnv();
      const dbPool =
        customPool ??
        (config.dataMode === 'real' ? getOrCreatePool(config) : null);
      if (dbPool && (slugOrId || params.businessName || params.ownerPhone)) {
        ensureResult = await ensureAppointmentFromNotifyBookingInDb(dbPool, {
          businessSlug: params.businessSlug,
          businessId: params.businessId,
          businessName: params.businessName,
          ownerPhone: params.ownerPhone,
          customerName: params.customerName,
          customerPhone: cleanCustPhone || params.customerPhone,
          serviceId: params.serviceId,
          serviceTitle: params.serviceTitle,
          specialistId: params.specialistId,
          priceToman: params.priceToman,
          durationMinutes: params.durationMinutes,
          dateJalali: dateStr,
          timeSlot: timeStr,
          depositPaidToman: params.depositPaidToman,
          paymentMethod: params.paymentMethod,
          paymentTrackingCode: params.paymentTrackingCode,
          zibalTrackId: params.zibalTrackId,
          referenceCode: params.referenceCode,
        });

        const ensureOwnerCandidate = normalizeIranMobile(
          ensureResult?.ownerPhone
        );
        if (/^09\d{9}$/.test(ensureOwnerCandidate)) {
          resolvedOwnerPhone = ensureOwnerCandidate;
        }
        if (ensureResult?.appointment?.businessName) {
          resolvedBizName = ensureResult.appointment.businessName;
        }

        if (!/^09\d{9}$/.test(resolvedOwnerPhone)) {
          const bizNameParam = String(params.businessName || '').trim();
          const bizRes = await dbPool.query(
            `
            SELECT
              b.id,
              b.name,
              b.slug,
              b.phone_display,
              u.phone AS owner_user_phone,
              bme.extra_json
            FROM businesses b
            LEFT JOIN users u ON u.id = b.owner_user_id
            LEFT JOIN business_meta_ext bme ON bme.business_id = b.id
            WHERE ($1 <> '' AND (b.slug = $1 OR b.id::text = $1 OR b.legacy_demo_id = $1))
               OR ($2 <> '' AND (b.name = $2 OR b.name ILIKE '%' || $2 || '%'))
            ORDER BY
              CASE
                WHEN $1 <> '' AND (b.slug = $1 OR b.id::text = $1 OR b.legacy_demo_id = $1) THEN 0
                WHEN $2 <> '' AND b.name = $2 THEN 1
                ELSE 2
              END ASC
            LIMIT 1
            `,
            [slugOrId, bizNameParam]
          );
          const row = bizRes.rows[0];
          const extra =
            row?.extra_json && typeof row.extra_json === 'object'
              ? { ...(row.extra_json as Record<string, unknown>) }
              : {};

          if (row?.name) {
            resolvedBizName = String(row.name);
          }

          const dbOwnerCandidate =
            normalizeIranMobile(extra.ownerPhone) ||
            normalizeIranMobile(row?.owner_user_phone) ||
            normalizeIranMobile(row?.phone_display);
          if (/^09\d{9}$/.test(dbOwnerCandidate)) {
            resolvedOwnerPhone = dbOwnerCandidate;
          }

          if (!/^09\d{9}$/.test(resolvedOwnerPhone)) {
            const kvRes = await dbPool
              .query(
                `SELECT value_json FROM platform_kv_store WHERE key = 'registered_accounts_registry' LIMIT 1`
              )
              .catch(() => ({ rows: [] as Array<{ value_json?: unknown }> }));
            const accountsArr = Array.isArray(kvRes.rows[0]?.value_json)
              ? (kvRes.rows[0].value_json as Array<Record<string, unknown>>)
              : [];
            const matchedAcc = accountsArr.find((acc) => {
              const accBizId = String(acc.businessId || '').trim();
              const accBizSlug = String(acc.businessSlug || '').trim();
              const accSalonName = String(acc.salonName || '').trim();
              return (
                (slugOrId && (accBizId === slugOrId || accBizSlug === slugOrId)) ||
                (row?.id && accBizId === String(row.id)) ||
                (resolvedBizName &&
                  accSalonName &&
                  (accSalonName === resolvedBizName ||
                    accSalonName.includes(resolvedBizName) ||
                    resolvedBizName.includes(accSalonName)))
              );
            });
            const regPhone = normalizeIranMobile(matchedAcc?.phone);
            if (/^09\d{9}$/.test(regPhone)) {
              resolvedOwnerPhone = regPhone;
            }
          }
        }
      }
    } catch (err) {
      console.error('[booking-dispatch] db sync error:', err);
    }

    const ownerDedupKey = baseDedupKey ? `sms:owner:${baseDedupKey}` : '';
    const custDedupKey = baseDedupKey ? `sms:cust:${baseDedupKey}` : '';

    // اگر این فراخوانی از بازیابی سفارش (زیبال/تطبیق) آمده و نوبت از قبل در دیتابیس موجود بوده، پیامک تکراری ارسال نشود
    if (params.skipSmsIfAlreadyExisted && ensureResult?.alreadyExisted) {
      return {
        ownerSmsSent: Boolean(params.skipOwnerSms),
        customerSmsSent: false,
        ensureResult,
      };
    }

    let ownerSmsSent = Boolean(
      params.skipOwnerSms ||
        (ownerDedupKey && recentBookingDispatchMap.has(ownerDedupKey))
    );
    let customerSmsSent = Boolean(
      custDedupKey && recentBookingDispatchMap.has(custDedupKey)
    );

    const isAppointmentConfirmed =
      ensureResult?.appointment?.status === AppointmentStatus.Confirmed ||
      params.sendCustomerConfirmation === true;

    if (
      ownerSmsSent &&
      (!isAppointmentConfirmed ||
        customerSmsSent ||
        !/^09\d{9}$/.test(cleanCustPhone))
    ) {
      return { ownerSmsSent, customerSmsSent, ensureResult };
    }

    try {
      const config = customEnv ?? loadServerEnv();
      const effectiveSms = customEnv
        ? config.sms
        : resolveEffectiveSmsConfig(config.sms);

      if (effectiveSms.provider !== 'disabled' && effectiveSms.apiKey) {
        const ownerTarget = resolvePatternDispatchTarget(
          effectiveSms,
          'bookingOwner',
          config.nodeEnv
        );
        const customerTarget = resolvePatternDispatchTarget(
          effectiveSms,
          'bookingCustomer',
          config.nodeEnv
        );

        const custLabel = String(params.customerName || 'مشتری').trim();
        const srvLabel = String(params.serviceTitle || 'خدمات زیبایی').trim();
        const safeDateStr =
          dateStr || ensureResult?.appointment?.dateJalali || 'تاریخ ثبت‌شده';
        const safeTimeStr =
          timeStr || ensureResult?.appointment?.timeSlot || 'ساعت ثبت‌شده';

        // ۱. پیامک اطلاع‌رسانی ثبت نوبت جدید برای صاحب کسب‌وکار / سالن‌دار (پترن ۵۷۹۳۴۶: ۳ پارامتر [مشتری، تاریخ، ساعت])
        if (
          !ownerSmsSent &&
          ownerTarget.enabled &&
          /^09\d{9}$/.test(resolvedOwnerPhone)
        ) {
          const ownerDelivery = await sendPatternSmsViaGateway({
            phone: resolvedOwnerPhone,
            args: [custLabel, safeDateStr, safeTimeStr],
            fallbackSingleArg: `نوبت جدید ${custLabel} (${srvLabel}) در تاریخ ${safeDateStr} ساعت ${safeTimeStr}`,
            customTemplateId: ownerTarget.bodyId || undefined,
            config: effectiveSms,
            nodeEnv: config.nodeEnv,
          }).catch(() => ({ sent: false }));
          ownerSmsSent = Boolean(ownerDelivery.sent);
          if (ownerSmsSent && ownerDedupKey) {
            recentBookingDispatchMap.set(ownerDedupKey, Date.now());
          }
        }

        // ۲. پیامک تایید نوبت مشتری (پترن ۵۷۹۳۴۷: «تایید شد») هرگز در وضعیت PENDING ارسال نمی‌شود؛
        // صرفاً پس از تایید واقعی سالن (CONFIRMED) یا نوبت خودکار تاییدشده ارسال می‌گردد.
        if (
          isAppointmentConfirmed &&
          !customerSmsSent &&
          customerTarget.enabled &&
          /^09\d{9}$/.test(cleanCustPhone) &&
          cleanCustPhone !== '09000000000' &&
          cleanCustPhone !== '09130000000'
        ) {
          const refTag =
            params.referenceCode ||
            ensureResult?.appointment?.referenceCode ||
            params.paymentTrackingCode ||
            '';
          const customerDelivery = await sendPatternSmsViaGateway({
            phone: cleanCustPhone,
            args: [custLabel, resolvedBizName, safeDateStr, safeTimeStr],
            fallbackSingleArg: `نوبت شما در ${resolvedBizName} (${srvLabel}) برای ${safeDateStr} ساعت ${safeTimeStr} تایید شد.${refTag ? ` کد پیگیری: ${refTag}` : ''}`,
            customTemplateId: customerTarget.bodyId || undefined,
            config: effectiveSms,
            nodeEnv: config.nodeEnv,
          }).catch(() => ({ sent: false }));
          customerSmsSent = Boolean(customerDelivery.sent);
          if (customerSmsSent && custDedupKey) {
            recentBookingDispatchMap.set(custDedupKey, Date.now());
          }
        }
      }
    } catch {
      // خطای ارسال پیامک جانبی مانع ثبت نوبت نشود
    }

    try {
      const config = customEnv ?? loadServerEnv();
      const dbPool =
        customPool ??
        (config.dataMode === 'real' ? getOrCreatePool(config) : null);
      const pushDedupKey = baseDedupKey ? `push:admin:${baseDedupKey}` : '';
      if (
        dbPool &&
        (!pushDedupKey || !recentBookingDispatchMap.has(pushDedupKey))
      ) {
        if (pushDedupKey) {
          recentBookingDispatchMap.set(pushDedupKey, Date.now());
        }
        const custLabelPush = String(params.customerName || 'مشتری').trim();
        const srvLabelPush = String(params.serviceTitle || 'خدمات زیبایی').trim();
        const safeDatePush =
          dateStr || ensureResult?.appointment?.dateJalali || 'تاریخ ثبت‌شده';
        const safeTimePush =
          timeStr || ensureResult?.appointment?.timeSlot || 'ساعت ثبت‌شده';
        void sendAdminWebPushNotification(dbPool, {
          title: `رزرو جدید برای «${resolvedBizName}»`,
          body: `${custLabelPush} · ${srvLabelPush} (${safeDatePush} ساعت ${safeTimePush})`,
          url: '/admin?tab=bookings',
          tag: `timeto-admin-book-${
            params.referenceCode ||
            ensureResult?.appointment?.referenceCode ||
            Date.now()
          }`,
        }).catch(() => {});
      }
    } catch {
      // خطای ارسال وب‌پوش مانع ثبت نوبت نشود
    }

    return { ownerSmsSent, customerSmsSent, ensureResult };
  };

  const recentStatusSmsDispatchMap = new Map<string, number>();

  /**
   * ارسال پیامک نتیجه بررسی نوبت (تایید یا رد/لغو توسط صاحب سالن) به شماره موبایل مشتری
   */
  const dispatchCustomerAppointmentStatusSms = async (params: {
    appointmentId?: string;
    status: AppointmentStatus | string;
    customerName?: string;
    customerPhone?: string;
    businessName?: string;
    serviceTitle?: string;
    dateJalali?: string;
    timeSlot?: string;
  }): Promise<{ customerSmsSent: boolean }> => {
    const normalizedStatus = String(params.status || '').toUpperCase();
    if (normalizedStatus !== 'CONFIRMED' && normalizedStatus !== 'CANCELLED') {
      return { customerSmsSent: false };
    }

    let custPhone = normalizeIranMobile(params.customerPhone);
    let custName = String(params.customerName || 'مراجع عزیز').trim();
    let bizName = String(params.businessName || 'سالن زیبایی').trim();
    let dateStr = String(params.dateJalali || '').trim();
    let timeStr = String(params.timeSlot || '').trim();

    try {
      const config = customEnv ?? loadServerEnv();
      const dbPool =
        customPool ??
        (config.dataMode === 'real' ? getOrCreatePool(config) : null);
      if (dbPool && params.appointmentId && (!custPhone || !dateStr)) {
        const aptRes = await dbPool.query(
          `
          SELECT a.customer_name, a.customer_phone, a.date_jalali, a.time_slot_label, b.name AS business_name
          FROM appointments a
          LEFT JOIN businesses b ON b.id = a.business_id
          WHERE a.id::text = $1 OR a.legacy_demo_id = $1 OR a.reference_code = $1
          LIMIT 1
          `,
          [params.appointmentId]
        );
        const aptRow = aptRes.rows[0];
        if (aptRow) {
          custPhone = custPhone || normalizeIranMobile(aptRow.customer_phone);
          custName = String(aptRow.customer_name || custName).trim();
          bizName = String(aptRow.business_name || bizName).trim();
          dateStr = String(aptRow.date_jalali || dateStr).trim();
          timeStr = String(aptRow.time_slot_label || timeStr).trim();
        }
      }
    } catch {
      // ignore db lookup failure
    }

    if (!/^09\d{9}$/.test(custPhone)) {
      return { customerSmsSent: false };
    }

    const statusDedupKey = `${custPhone}|${bizName}|${dateStr}|${timeStr}|${normalizedStatus}`;
    const now = Date.now();
    for (const [k, ts] of recentStatusSmsDispatchMap.entries()) {
      if (now - ts > 90_000) {
        recentStatusSmsDispatchMap.delete(k);
      }
    }
    if (recentStatusSmsDispatchMap.has(statusDedupKey)) {
      return { customerSmsSent: true };
    }
    recentStatusSmsDispatchMap.set(statusDedupKey, now);

    try {
      const config = customEnv ?? loadServerEnv();
      const effectiveSms = customEnv
        ? config.sms
        : resolveEffectiveSmsConfig(config.sms);
      if (effectiveSms.provider !== 'disabled' && effectiveSms.apiKey) {
        if (normalizedStatus === 'CANCELLED') {
          const cancelTarget = resolvePatternDispatchTarget(
            effectiveSms,
            'bookingCancel',
            config.nodeEnv
          );
          if (!cancelTarget.enabled) {
            return { customerSmsSent: false };
          }
          const cancelMessageText = `${custName || 'مراجع عزیز'} عزیز، نوبت شما در ${bizName} برای تاریخ ${dateStr} ساعت ${timeStr} لغو شد. در صورت پرداخت بیعانه، مبلغ به کیف پول شما بازگشت داده شد.`;
          const cancelDelivery = await sendCancellationNoticeSmsViaGateway({
            phone: custPhone,
            args: [
              custName || 'مراجع عزیز',
              bizName,
              dateStr,
              timeStr,
            ],
            messageText: cancelMessageText,
            cancelTemplateId: cancelTarget.bodyId || undefined,
            config: effectiveSms,
            nodeEnv: config.nodeEnv,
          }).catch(() => ({ sent: false }));
          return { customerSmsSent: Boolean(cancelDelivery.sent) };
        }

        const customerTarget = resolvePatternDispatchTarget(
          effectiveSms,
          'bookingCustomer',
          config.nodeEnv
        );
        if (!customerTarget.enabled) {
          return { customerSmsSent: false };
        }
        const delivery = await sendPatternSmsViaGateway({
          phone: custPhone,
          args: [
            custName || 'مراجع عزیز',
            `${bizName} (تایید نهایی شد)`,
            dateStr,
            timeStr,
          ],
          fallbackSingleArg: `نوبت شما در ${bizName} مورخ ${dateStr} ساعت ${timeStr} تایید شد`,
          customTemplateId: customerTarget.bodyId || undefined,
          config: effectiveSms,
          nodeEnv: config.nodeEnv,
        }).catch(() => ({ sent: false }));
        return { customerSmsSent: Boolean(delivery.sent) };
      }
    } catch {
      // ignore
    }

    return { customerSmsSent: false };
  };

  /**
   * ۱۰. ثبت نوبت جدید و تغییر وضعیت نوبت (/booking/*, /me/appointments, /app/appointments)
   */
  router.post(
    '/appointments/notify-booking',
    requireAuth,
    async (req: Request, res: Response) => {
      try {
        const result = await dispatchBookingSmsAndWalletCredit({
          businessSlug: req.body?.businessSlug,
          businessId: req.body?.businessId,
          businessName: req.body?.businessName,
          ownerPhone: req.body?.ownerPhone,
          customerName: req.body?.customerName,
          customerPhone: req.body?.customerPhone || req.authUser?.phone,
          serviceId: req.body?.serviceId,
          serviceTitle: req.body?.serviceTitle,
          specialistId: req.body?.specialistId,
          priceToman: Number(req.body?.priceToman) || 0,
          durationMinutes: Number(req.body?.durationMinutes) || 0,
          dateJalali: req.body?.dateJalali,
          timeSlot: req.body?.timeSlot,
          depositPaidToman: Number(req.body?.depositPaidToman) || 0,
          paymentMethod: req.body?.paymentMethod,
          paymentTrackingCode: req.body?.paymentTrackingCode,
          zibalTrackId: req.body?.zibalTrackId,
          referenceCode: req.body?.referenceCode,
        });
        res.status(200).json({
          ok: true,
          ownerSmsSent: result.ownerSmsSent,
          customerSmsSent: result.customerSmsSent,
          persisted: Boolean(result.ensureResult?.persisted),
          ...(result.ensureResult?.appointment
            ? { item: result.ensureResult.appointment }
            : {}),
        });
      } catch {
        res.status(200).json({
          ok: true,
          ownerSmsSent: false,
          customerSmsSent: false,
        });
      }
    }
  );

  router.post(
    '/appointments/notify-status',
    requireAuth,
    async (req: Request, res: Response) => {
      try {
        const aptId = String(req.body?.appointmentId || '').trim();
        const nextStatus = String(req.body?.status || '').trim();
        const authUser = req.authUser!;
        if (
          aptId &&
          (nextStatus === 'PENDING' ||
            nextStatus === 'CONFIRMED' ||
            nextStatus === 'COMPLETED' ||
            nextStatus === 'CANCELLED')
        ) {
          try {
            const config = customEnv ?? loadServerEnv();
            const dbPool =
              customPool ??
              (config.dataMode === 'real' ? getOrCreatePool(config) : null);
            if (dbPool) {
              await updateAppointmentStatusInDb(
                dbPool,
                authUser,
                aptId,
                nextStatus as AppointmentStatus
              );
            }
          } catch (err) {
            const errMsg = err instanceof Error ? err.message : '';
            if (
              errMsg === 'APPOINTMENT_ACCESS_DENIED' ||
              errMsg === 'BUSINESS_ACCESS_DENIED' ||
              errMsg === 'CUSTOMER_CAN_ONLY_CANCEL_OWN_APPOINTMENT'
            ) {
              res.status(403).json({
                ok: false,
                errorCode: errMsg,
                message: 'مجوز تغییر وضعیت این نوبت را ندارید.',
              });
              return;
            }
          }
        } else if (!authUser.isPlatformAdmin && authUser.businessMemberships.length === 0) {
          // اگر بدون appointmentId فقط برای ارسال پیامک وضعیت فراخوانی شده، فقط مدیر کسب‌وکار یا مدیر کل مجاز است
          res.status(403).json({
            ok: false,
            errorCode: 'BUSINESS_ACCESS_DENIED',
            message: 'مجوز ارسال پیامک وضعیت نوبت را ندارید.',
          });
          return;
        }

        const result = await dispatchCustomerAppointmentStatusSms({
          appointmentId: req.body?.appointmentId,
          status: req.body?.status,
          customerName: req.body?.customerName,
          customerPhone: req.body?.customerPhone,
          businessName: req.body?.businessName,
          serviceTitle: req.body?.serviceTitle,
          dateJalali: req.body?.dateJalali,
          timeSlot: req.body?.timeSlot,
        });
        res.status(200).json({
          ok: true,
          ...result,
        });
      } catch {
        res.status(200).json({
          ok: true,
          customerSmsSent: false,
        });
      }
    }
  );

  router.post(
    '/appointments',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await createAppointmentInDb(pool, req.authUser!, req.body);
        const isManualReq = Boolean(req.body?.isManualBooking);

        if (isManualReq) {
          if (req.body?.sendConfirmationSmsNow !== false && req.body?.customerPhone) {
            void dispatchCustomerAppointmentStatusSms({
              appointmentId: item.id,
              status: AppointmentStatus.Confirmed,
              customerName: item.customerName || req.body?.customerName,
              customerPhone: req.body?.customerPhone,
              businessName: item.businessName || req.body?.businessName,
              serviceTitle: item.serviceTitle || req.body?.serviceTitle,
              dateJalali: item.dateJalali,
              timeSlot: item.timeSlot,
            });
          }
        } else {
          void dispatchBookingSmsAndWalletCredit({
            businessSlug: item.businessSlug || req.body?.businessSlug,
            businessId: item.businessId || req.body?.businessId,
            businessName: item.businessName || req.body?.businessName,
            ownerPhone: req.body?.ownerPhone,
            customerName: item.customerName || req.body?.customerName,
            customerPhone: req.body?.customerPhone || req.authUser?.phone,
            serviceId: item.serviceId || req.body?.serviceId,
            serviceTitle: item.serviceTitle || req.body?.serviceTitle,
            specialistId: item.specialistId || req.body?.specialistId,
            priceToman: item.priceToman || Number(req.body?.priceToman) || 0,
            durationMinutes:
              item.durationMinutes || Number(req.body?.durationMinutes) || 0,
            dateJalali: item.dateJalali,
            timeSlot: item.timeSlot,
            depositPaidToman: Number(req.body?.depositPaidToman) || 0,
            paymentMethod: req.body?.paymentMethod,
            paymentTrackingCode: req.body?.paymentTrackingCode,
            referenceCode: item.referenceCode,
          });
        }

        res.status(201).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.patch(
    '/appointments/:id/status',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const status = req.body?.status as AppointmentStatus;
        const cancelledReason =
          typeof req.body?.cancelledReason === 'string'
            ? req.body.cancelledReason
            : undefined;
        await updateAppointmentStatusInDb(
          pool,
          req.authUser!,
          req.params.id,
          status,
          cancelledReason
        );

        // ذخیره دائمی اطلاعات مالی لغو نوبت (بازگشت به کیف پول / جریمه سالن) در متادیتای پرداخت نوبت
        if (status === 'CANCELLED') {
          try {
            const aptLookup = await pool.query(
              `
              SELECT COALESCE(legacy_demo_id, id::text) AS ext_id, reference_code
              FROM appointments
              WHERE id::text = $1 OR legacy_demo_id = $1 OR reference_code = $1
              LIMIT 1
              `,
              [req.params.id]
            );
            const metaKeys = [req.params.id];
            if (aptLookup.rows[0]?.ext_id) metaKeys.push(String(aptLookup.rows[0].ext_id));
            if (aptLookup.rows[0]?.reference_code) {
              metaKeys.push(String(aptLookup.rows[0].reference_code));
            }
            const refundedRaw = Number(req.body?.refundedToWalletToman);
            const penaltyRaw = Number(req.body?.cancellationPenaltyToman);
            const depositRaw = Number(req.body?.depositPaidToman);
            const cancelledByRole =
              req.body?.cancelledByRole === 'BUSINESS_OWNER'
                ? 'BUSINESS_OWNER'
                : req.body?.cancelledByRole === 'CUSTOMER'
                  ? 'CUSTOMER'
                  : undefined;
            const cancelledAtJalali =
              typeof req.body?.cancelledAtJalali === 'string' &&
              req.body.cancelledAtJalali.trim()
                ? req.body.cancelledAtJalali.trim()
                : undefined;
            await saveAppointmentPaymentMetaInDb(pool, metaKeys, {
              ...(Number.isFinite(depositRaw) && depositRaw > 0
                ? { depositPaidToman: Math.round(depositRaw) }
                : {}),
              ...(Number.isFinite(refundedRaw) && refundedRaw >= 0
                ? { refundedToWalletToman: Math.round(refundedRaw) }
                : {}),
              ...(Number.isFinite(penaltyRaw) && penaltyRaw >= 0
                ? { cancellationPenaltyToman: Math.round(penaltyRaw) }
                : {}),
              ...(cancelledByRole ? { cancelledByRole } : {}),
              ...(cancelledAtJalali ? { cancelledAtJalali } : {}),
            });
          } catch {
            // ignore in minimal mock tests
          }
        }

        if (status === 'COMPLETED' && req.body?.inPersonSettled === true) {
          try {
            const aptLookup = await pool.query(
              `
              SELECT COALESCE(legacy_demo_id, id::text) AS ext_id, reference_code
              FROM appointments
              WHERE id::text = $1 OR legacy_demo_id = $1 OR reference_code = $1
              LIMIT 1
              `,
              [req.params.id]
            );
            const metaKeys = [req.params.id];
            if (aptLookup.rows[0]?.ext_id) metaKeys.push(String(aptLookup.rows[0].ext_id));
            if (aptLookup.rows[0]?.reference_code) {
              metaKeys.push(String(aptLookup.rows[0].reference_code));
            }
            const settledAmountRaw = Number(req.body?.inPersonSettledAmountToman);
            const finalPriceRaw = Number(req.body?.priceToman);
            const settledAtJalali =
              typeof req.body?.inPersonSettledAtJalali === 'string' &&
              req.body.inPersonSettledAtJalali.trim()
                ? req.body.inPersonSettledAtJalali.trim()
                : undefined;
            await saveAppointmentPaymentMetaInDb(pool, metaKeys, {
              inPersonSettled: true,
              ...(Number.isFinite(settledAmountRaw) && settledAmountRaw >= 0
                ? { inPersonSettledAmountToman: Math.round(settledAmountRaw) }
                : {}),
              ...(settledAtJalali
                ? { inPersonSettledAtJalali: settledAtJalali }
                : {}),
              ...(Number.isFinite(finalPriceRaw) && finalPriceRaw > 0
                ? { priceToman: Math.round(finalPriceRaw) }
                : {}),
            });
          } catch {
            // ignore in minimal mock tests
          }
        }

        // ارسال پیامک اطلاع‌رسانی تایید یا رد/لغو نوبت به مشتری صرفاً پس از تعیین وضعیت
        if (status === 'CONFIRMED' || status === 'CANCELLED') {
          void dispatchCustomerAppointmentStatusSms({
            appointmentId: req.params.id,
            status,
            customerName: req.body?.customerName,
            customerPhone: req.body?.customerPhone,
            businessName: req.body?.businessName,
            serviceTitle: req.body?.serviceTitle,
            dateJalali: req.body?.dateJalali,
            timeSlot: req.body?.timeSlot,
          });
        }

        // ارسال پیامک اطلاع لغو نوبت توسط مشتری به مدیر سالن (پترن ۶۲۶۴۷۰)
        const isCustomerTriggeredCancel =
          status === 'CANCELLED' &&
          (req.body?.cancelledByRole === 'CUSTOMER' ||
            (!req.authUser!.isPlatformAdmin &&
              req.authUser!.businessMemberships.length === 0));
        if (isCustomerTriggeredCancel) {
          void (async () => {
            try {
              const config = customEnv ?? loadServerEnv();
              const effectiveSms = customEnv
                ? config.sms
                : resolveEffectiveSmsConfig(config.sms);
              const ownerCancelTarget = resolvePatternDispatchTarget(
                effectiveSms,
                'ownerCancelNotice',
                config.nodeEnv
              );
              if (
                !ownerCancelTarget.enabled ||
                !ownerCancelTarget.bodyId ||
                effectiveSms.provider === 'disabled' ||
                !effectiveSms.apiKey
              ) {
                return;
              }
              const rowRes = await pool.query(
                `
                SELECT
                  b.name AS business_name,
                  b.phone_display AS owner_phone,
                  u_owner.phone AS owner_user_phone,
                  COALESCE(bme.extra_json->>'ownerPhone', '') AS extra_owner_phone,
                  COALESCE(NULLIF(TRIM(a.customer_name), ''), u.full_name) AS customer_name,
                  a.date_jalali,
                  a.time_slot_label
                FROM appointments a
                JOIN businesses b ON b.id = a.business_id
                LEFT JOIN users u ON u.id = a.customer_user_id
                LEFT JOIN users u_owner ON u_owner.id = b.owner_user_id
                LEFT JOIN business_meta_ext bme ON bme.business_id = b.id
                WHERE a.id::text = $1 OR a.legacy_demo_id = $1 OR a.reference_code = $1
                LIMIT 1
                `,
                [req.params.id]
              );
              const row = rowRes.rows[0];
              const ownerPhone =
                normalizeIranMobile(req.body?.ownerPhone) ||
                normalizeIranMobile(row?.extra_owner_phone) ||
                normalizeIranMobile(row?.owner_user_phone) ||
                normalizeIranMobile(row?.owner_phone);
              if (!/^09\d{9}$/.test(ownerPhone)) return;
              const bizLabel = String(
                req.body?.businessName || row?.business_name || 'سالن زیبایی'
              ).trim();
              const custLabel = String(
                req.body?.customerName || row?.customer_name || 'مشتری'
              ).trim();
              const dateLabel = String(
                req.body?.dateJalali || row?.date_jalali || ''
              ).trim();
              const timeLabel = String(
                req.body?.timeSlot || row?.time_slot_label || ''
              ).trim();
              await sendPatternSmsViaGateway({
                phone: ownerPhone,
                args: [bizLabel, custLabel, dateLabel, timeLabel],
                fallbackSingleArg: `نوبت ${custLabel} در ${dateLabel} ساعت ${timeLabel} لغو شد.`,
                customTemplateId: ownerCancelTarget.bodyId,
                strictDedicatedPattern: true,
                config: effectiveSms,
                nodeEnv: config.nodeEnv,
              }).catch(() => {});
            } catch {
              // خطای پیامک جانبی مانع لغو نوبت نشود
            }
          })();
        }

        res.status(200).json({
          ok: true,
          mode: 'real',
          status,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۰-الف. ارسال پیامک یادآور خودکار قبل از نوبت (۲۴ ساعت و ۳ ساعت مانده به مراجعه) با پترن SMS_REMINDER_TEMPLATE
   */
  router.post(
    '/appointments/send-reminders',
    requireAuth,
    async (req: Request, res: Response) => {
      if (
        !req.authUser!.isPlatformAdmin &&
        req.authUser!.businessMemberships.length === 0
      ) {
        res.status(403).json({
          ok: false,
          mode: 'real',
          errorCode: 'BUSINESS_ACCESS_DENIED',
          message: 'فقط صاحبان کسب‌وکار یا مدیر سامانه مجاز به ارسال یادآور نوبت هستند.',
        });
        return;
      }
      try {
        const config = customEnv ?? loadServerEnv();
        const effectiveSms = customEnv
          ? config.sms
          : resolveEffectiveSmsConfig(config.sms);
        const pool = customPool ?? getOrCreatePool(config);
        const isManualSingle = Boolean(req.body?.manualSingle);
        const items: Array<{
          appointmentId?: string;
          stage?: AppointmentReminderStage;
          phone: string;
          customerName: string;
          businessName: string;
          dateJalali: string;
          timeSlot: string;
        }> = Array.isArray(req.body?.items) ? req.body.items : [];

        const reminderTarget = resolvePatternDispatchTarget(
          effectiveSms,
          'reminder',
          config.nodeEnv
        );
        const reminderTemplateId = reminderTarget.bodyId;
        if (!reminderTarget.enabled) {
          res.status(200).json({ ok: true, sentCount: 0, disabled: true });
          return;
        }

        // اگر درخواست چرخه خودکار یادآور سررسیدشده بدون لیست دستی ارسال شد، مستقیماً از دیتابیس اجرا کن
        if (req.body?.runAutoDueCycle === true && items.length === 0 && pool) {
          const cycleSummary = await runDueAppointmentRemindersCycle({
            pool,
            smsConfig: effectiveSms,
            nodeEnv: config.nodeEnv,
          });
          res.status(200).json({
            ok: true,
            sentCount: cycleSummary.sentCount,
            checkedCount: cycleSummary.checkedCount,
            skippedCount: cycleSummary.skippedCount,
            failedCount: cycleSummary.failedCount,
            patternId: reminderTemplateId,
          });
          return;
        }

        const nowMs = Date.now();
        let sentCount = 0;
        let skippedCount = 0;

        for (const item of items) {
          let resolvedAptId = String(item.appointmentId || '').trim();
          let resolvedPhone = item.phone;
          let resolvedCustomerName = item.customerName || '';
          let resolvedBusinessName = item.businessName || '';
          let resolvedDateJalali = item.dateJalali || '';
          let resolvedTimeSlot = item.timeSlot || '';
          let derivedStage: AppointmentReminderStage | null =
            item.stage === '3H' || item.stage === '24H' ? item.stage : null;

          // اعتبارسنجی قطعی وضعیت و زمان نوبت در PostgreSQL: هرگز برای نوبت گذشته، لغوشده یا PENDING یادآور نفرست
          if (pool) {
            if (!resolvedAptId) {
              skippedCount += 1;
              continue;
            }
            const dbCheck = await pool.query(
              `
              SELECT
                a.id::text AS id,
                a.status,
                a.service_starts_at,
                a.customer_name,
                a.customer_phone,
                a.date_jalali,
                a.time_slot_label,
                b.name AS business_name
              FROM appointments a
              LEFT JOIN businesses b ON b.id = a.business_id
              WHERE a.id::text = $1 OR a.legacy_demo_id = $1 OR a.reference_code = $1
              LIMIT 1
              `,
              [resolvedAptId]
            );
            const aptRow = dbCheck.rows[0];
            if (!aptRow) {
              skippedCount += 1;
              continue;
            }
            if (String(aptRow.status || '').toUpperCase() !== 'CONFIRMED') {
              skippedCount += 1;
              continue;
            }
            const startsAtMs =
              aptRow.service_starts_at instanceof Date
                ? aptRow.service_starts_at.getTime()
                : new Date(String(aptRow.service_starts_at)).getTime();
            const hoursUntil = (startsAtMs - nowMs) / 3_600_000;
            if (!Number.isFinite(hoursUntil) || hoursUntil <= 0.1) {
              skippedCount += 1;
              continue;
            }
            if (!isManualSingle && hoursUntil > 24.25) {
              skippedCount += 1;
              continue;
            }
            resolvedAptId = String(aptRow.id);
            resolvedPhone = String(aptRow.customer_phone || resolvedPhone || '');
            resolvedCustomerName = String(
              aptRow.customer_name || resolvedCustomerName
            );
            resolvedBusinessName = String(
              aptRow.business_name || resolvedBusinessName
            );
            resolvedDateJalali = String(aptRow.date_jalali || resolvedDateJalali);
            resolvedTimeSlot = String(aptRow.time_slot_label || resolvedTimeSlot);
            derivedStage =
              derivedStage ?? (hoursUntil <= 3.0 ? '3H' : '24H');
          }

          const cleanPhone = normalizeIranMobileForReminder(resolvedPhone);
          if (!/^09\d{9}$/.test(cleanPhone)) {
            skippedCount += 1;
            continue;
          }

          const stage: AppointmentReminderStage = derivedStage ?? '24H';
          const shouldTrackDedup = Boolean(pool && resolvedAptId);

          if (shouldTrackDedup && pool && resolvedAptId) {
            const claimed = await claimReminderDeliveryStage(
              pool,
              resolvedAptId,
              stage
            ).catch(() => false);
            if (!claimed) {
              skippedCount += 1;
              continue;
            }
          }

          if (effectiveSms.provider !== 'disabled' && effectiveSms.apiKey) {
            const args = buildReminderPatternArgs({
              customerName: resolvedCustomerName,
              businessName: resolvedBusinessName,
              dateJalali: resolvedDateJalali,
              timeSlot: resolvedTimeSlot,
            });
            const delivery = await sendPatternSmsViaGateway({
              phone: cleanPhone,
              args,
              fallbackSingleArg: `یادآوری نوبت ${args[2]} ساعت ${args[3]}`,
              customTemplateId: reminderTemplateId,
              strictDedicatedPattern: true,
              config: effectiveSms,
              nodeEnv: config.nodeEnv,
            });
            if (delivery.sent) {
              sentCount += 1;
              if (shouldTrackDedup && pool && resolvedAptId) {
                await markReminderDeliveryMessageId(
                  pool,
                  resolvedAptId,
                  stage,
                  delivery.providerMessageId ?? null
                ).catch(() => undefined);
              }
            } else if (shouldTrackDedup && pool && resolvedAptId) {
              await releaseReminderDeliveryClaim(
                pool,
                resolvedAptId,
                stage
              ).catch(() => undefined);
            }
          } else {
            sentCount += 1;
          }
        }

        res.status(200).json({
          ok: true,
          sentCount,
          skippedCount,
          patternId: reminderTemplateId,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۱. گالری نمونه کارها و کمپین‌های بازاریابی (/app/gallery, /app/marketing)
   */
  router.post(
    '/gallery',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await createGalleryItemInDb(pool, req.authUser!, req.body);
        res.status(201).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/gallery/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        await deleteGalleryItemInDb(pool, req.authUser!, req.params.id);
        res.status(200).json({
          ok: true,
          mode: 'real',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/campaigns',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await createCampaignInDb(pool, req.authUser!, req.body);
        res.status(201).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۲. علاقه‌مندی‌های مشتری (/me/favorites) متصل به کاربر احراز هویت‌شده
   */
  router.post(
    '/customers/favorites/toggle',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const businessId = String(req.body?.businessId || '');
        const result = await toggleFavoriteBusinessInDb(
          pool,
          req.authUser!,
          businessId
        );
        res.status(200).json({
          ok: true,
          mode: 'real',
          ...result,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۲-الف. ثبت دیدگاه و امتیاز واقعی مراجعان (/salon/:slug) + پاسخ سالن + گزارش تخلف + حذف دیدگاه توهین‌آمیز توسط مدیر کل
   * POST /api/v1/reviews
   */
  router.post(
    '/reviews',
    (req: Request, res: Response, next) => {
      if (
        req.headers.authorization ||
        req.headers.cookie ||
        (!req.body?.authorPhone && !req.body?.authorName)
      ) {
        return requireAuth(req, res, next);
      }
      next();
    },
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(201).json({ ok: true, mode: 'mock', item: null });
        return;
      }
      if (!pool) return;

      try {
        const item = await createReviewInDb(
          pool,
          req.authUser ?? null,
          req.body
        );
        res.status(201).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.patch(
    '/reviews/:id/reply',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock' });
        return;
      }
      if (!pool) return;

      try {
        const revLookup = await pool.query(
          `SELECT r.business_id, COALESCE(b.legacy_demo_id, b.id::text) AS biz_ext_id, b.slug AS biz_slug
           FROM reviews r JOIN businesses b ON b.id = r.business_id
           WHERE r.id::text = $1 OR r.legacy_demo_id = $1 LIMIT 1`,
          [req.params.id]
        );
        const revRow = revLookup.rows[0];
        if (
          revRow &&
          !userOwnsBusiness(req.authUser, [
            revRow.business_id,
            revRow.biz_ext_id,
            revRow.biz_slug,
          ])
        ) {
          res.status(403).json({
            ok: false,
            mode: 'real',
            errorCode: 'BUSINESS_ACCESS_DENIED',
            message: 'فقط مدیر همین کسب‌وکار مجاز به ثبت پاسخ دیدگاه است.',
          });
          return;
        }
        const result = await replyToReviewInDb(
          pool,
          req.params.id,
          String(req.body?.salonReply || ''),
          req.body?.salonReplyDateJalali
            ? String(req.body.salonReplyDateJalali)
            : undefined
        );
        res.status(200).json({
          ok: true,
          mode: 'real',
          ...result,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/reviews/:id/report',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock' });
        return;
      }
      if (!pool) return;

      try {
        const revLookup = await pool.query(
          `SELECT r.business_id, COALESCE(b.legacy_demo_id, b.id::text) AS biz_ext_id, b.slug AS biz_slug
           FROM reviews r JOIN businesses b ON b.id = r.business_id
           WHERE r.id::text = $1 OR r.legacy_demo_id = $1 LIMIT 1`,
          [req.params.id]
        );
        const revRow = revLookup.rows[0];
        if (
          revRow &&
          !userOwnsBusiness(req.authUser, [
            revRow.business_id,
            revRow.biz_ext_id,
            revRow.biz_slug,
          ])
        ) {
          res.status(403).json({
            ok: false,
            mode: 'real',
            errorCode: 'BUSINESS_ACCESS_DENIED',
            message: 'فقط مدیر همین کسب‌وکار مجاز به گزارش دیدگاه است.',
          });
          return;
        }
        const result = await reportReviewInDb(
          pool,
          req.params.id,
          String(req.body?.reportReason || 'گزارش توهین یا متن جفنگ')
        );
        res.status(200).json({
          ok: true,
          mode: 'real',
          ...result,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/admin/reviews/:id',
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock' });
        return;
      }
      if (!pool) return;

      try {
        const result = await deleteReviewInDb(pool, req.params.id);
        res.status(200).json({
          ok: true,
          mode: 'real',
          ...result,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۳. عملیات پنل مدیریت کلان پلتفرم (/admin/*) محدود به PLATFORM_ADMIN
   */
  router.patch(
    '/admin/businesses/:id/approval',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      const status = req.body?.status as ApprovalStatus;
      if (!['APPROVED', 'PENDING_REVIEW', 'REJECTED'].includes(status)) {
        res.status(400).json({
          ok: false,
          mode,
          errorCode: 'INVALID_INPUT_PAYLOAD',
          message: 'وضعیت تایید ارسال‌شده نامعتبر است.',
        });
        return;
      }
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', status });
        return;
      }
      if (!pool) return;

      try {
        const snapshot = req.body?.businessSnapshot as
          | Record<string, unknown>
          | undefined;
        await updateBusinessApprovalInDb(pool, req.params.id, status, snapshot);
        let data: Awaited<ReturnType<typeof getBootstrapPayload>> | null = null;
        try {
          data = await getBootstrapPayload(pool);
        } catch {
          data = null;
        }
        res.status(200).json({
          ok: true,
          mode: 'real',
          status,
          data,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/admin/businesses/:id',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock' });
        return;
      }
      if (!pool) return;

      try {
        await deleteBusinessPermanentlyInDb(pool, req.params.id);
        const data = await getBootstrapPayload(pool);
        res.status(200).json({
          ok: true,
          mode: 'real',
          data,
          message: 'کسب‌وکار به طور کامل و دائمی از سامانه حذف شد.',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/admin/categories',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await createCategoryInDb(pool, req.body);
        res.status(201).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.put(
    '/admin/categories/:id',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const item = await updateCategoryInDb(pool, req.params.id, req.body);
        res.status(200).json({
          ok: true,
          mode: 'real',
          item,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.patch(
    '/admin/notifications/read',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const notifId = String(req.body?.id || '').trim();
        const clearAll = Boolean(req.body?.clearAll);
        await pool.query(`
          CREATE TABLE IF NOT EXISTS platform_kv_store (
            key TEXT PRIMARY KEY,
            value_json JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `);
        const currentRes = await pool.query(
          `SELECT value_json FROM platform_kv_store WHERE key = 'admin_notifications'`
        );
        const list = Array.isArray(currentRes.rows[0]?.value_json)
          ? currentRes.rows[0].value_json
          : [];
        const updated = list.map((item: Record<string, unknown>) =>
          clearAll || item?.id === notifId ? { ...item, isRead: true } : item
        );
        await pool.query(
          `
          INSERT INTO platform_kv_store (key, value_json, updated_at)
          VALUES ('admin_notifications', $1::jsonb, NOW())
          ON CONFLICT (key) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = NOW()
          `,
          [JSON.stringify(updated)]
        );
        res.status(200).json({ ok: true, mode: 'real' });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.get(
    '/admin/push/status',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const publicKey = await getAdminWebPushPublicKey(pool);
        const subs = await listAdminPushSubscriptions(pool);
        const queryEndpoint =
          typeof req.query.endpoint === 'string' ? req.query.endpoint.trim() : '';
        res.status(200).json({
          ok: true,
          mode: 'real',
          publicKey,
          subscribedCount: subs.length,
          hasEndpoint: queryEndpoint
            ? subs.some((s) => s.endpoint === queryEndpoint)
            : subs.length > 0,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/admin/push/subscribe',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const sub = (req.body?.subscription ?? req.body) as {
          endpoint?: string;
          keys?: { p256dh?: string; auth?: string };
        };
        const result = await upsertAdminPushSubscription(pool, {
          endpoint: String(sub?.endpoint || ''),
          keys: {
            p256dh: String(sub?.keys?.p256dh || ''),
            auth: String(sub?.keys?.auth || ''),
          },
          userId: req.authUser?.userId,
          userAgent: String(req.headers['user-agent'] || '').slice(0, 240),
        });
        res.status(200).json({
          ok: true,
          mode: 'real',
          subscribedCount: result.count,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/admin/push/unsubscribe',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const endpoint =
          typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
        const result = await removeAdminPushSubscription(pool, endpoint);
        res.status(200).json({
          ok: true,
          mode: 'real',
          subscribedCount: result.count,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/admin/push/test',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (_req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const result = await sendAdminWebPushNotification(pool, {
          title: 'تست اعلان گوشی تایم‌تو',
          body: 'اتصال برقرار است! از این پس اعلان ثبت کسب‌وکارها و رزروهای جدید روی گوشی شما ارسال می‌شود.',
          url: '/admin',
          tag: `timeto-admin-test-${Date.now()}`,
        });
        res.status(200).json({
          ok: true,
          mode: 'real',
          ...result,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۴. احراز هویت اتمیک پیامکی (OTP) و مدیریت نشست‌های امن (user_sessions)
   */
  const phoneStatusRateMap = new Map<string, number[]>();
  router.post('/auth/phone-status', async (req: Request, res: Response) => {
    const ip = String(req.ip || req.socket.remoteAddress || '127.0.0.1');
    const now = Date.now();
    const recent = (phoneStatusRateMap.get(ip) || []).filter(
      (ts) => now - ts < 60_000
    );
    if (recent.length >= 30) {
      res.status(429).json({
        ok: false,
        errorCode: 'RATE_LIMITED',
        message: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید.',
      });
      return;
    }
    recent.push(now);
    phoneStatusRateMap.set(ip, recent);

    const rawPhone = String(req.body?.phone || '');
    const normalizedPhone = rawPhone
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/\D/g, '');
    const cleanPhone =
      normalizedPhone.startsWith('98') && normalizedPhone.length === 12
        ? `0${normalizedPhone.slice(2)}`
        : normalizedPhone.startsWith('9') && normalizedPhone.length === 10
          ? `0${normalizedPhone}`
          : normalizedPhone;

    if (!/^09\d{9}$/.test(cleanPhone)) {
      res.status(400).json({
        ok: false,
        errorCode: 'INVALID_PHONE',
        message: 'شماره موبایل معتبر نیست.',
      });
      return;
    }

    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock' || !pool) {
      res.status(200).json({
        ok: true,
        mode: 'mock',
        exists: false,
        hasCompletedProfile: false,
        hasBusiness: false,
        hasCompletedOnboarding: false,
      });
      return;
    }

    try {
      const userRes = await pool.query(
        `SELECT id, full_name FROM users WHERE phone = $1 LIMIT 1`,
        [cleanPhone]
      );
      const userRow = userRes.rows[0];
      if (!userRow) {
        res.status(200).json({
          ok: true,
          mode: 'real',
          exists: false,
          hasCompletedProfile: false,
          hasBusiness: false,
          hasCompletedOnboarding: false,
        });
        return;
      }

      const fullName = String(userRow.full_name || '').trim();
      const hasCompletedProfile =
        fullName.length >= 2 &&
        fullName !== 'کاربر جدید' &&
        fullName !== cleanPhone;

      const bizRes = await pool.query(
        `
        SELECT b.id, b.name, b.address, b.approval_status,
               COALESCE((bme.extra_json->>'workingHoursConfigured')::boolean, FALSE) AS wh_configured,
               (bme.extra_json->>'workingHoursConfigured') AS wh_configured_raw,
               COALESCE((bme.extra_json->>'contractAccepted')::boolean, FALSE) AS contract_accepted,
               CASE
                 WHEN jsonb_typeof(bme.extra_json->'workingHours') = 'array'
                   THEN jsonb_array_length(bme.extra_json->'workingHours') > 0
                 ELSE FALSE
               END AS has_extra_wh
        FROM businesses b
        LEFT JOIN business_members bm
          ON bm.business_id = b.id AND bm.user_id = $1 AND bm.is_active = TRUE
        LEFT JOIN business_meta_ext bme ON bme.business_id = b.id
        WHERE (bm.user_id = $1 OR b.owner_user_id = $1)
          AND COALESCE(b.legacy_demo_id, '') NOT IN ('biz-1','biz-2','biz-3','biz-4','biz-5','biz-6','biz-7','biz-8')
        ORDER BY
          CASE
            WHEN COALESCE(b.approval_status, '') <> 'PENDING_INCOMPLETE'
              AND btrim(COALESCE(b.name, '')) <> ''
              AND btrim(COALESCE(b.address, '')) <> ''
              AND (
                COALESCE((bme.extra_json->>'workingHoursConfigured')::boolean, FALSE) = TRUE
                OR COALESCE((bme.extra_json->>'contractAccepted')::boolean, FALSE) = TRUE
                OR (
                  jsonb_typeof(bme.extra_json->'workingHours') = 'array'
                  AND jsonb_array_length(bme.extra_json->'workingHours') > 0
                )
                OR (
                  COALESCE(b.approval_status, '') = 'APPROVED'
                  AND (bme.extra_json->>'workingHoursConfigured') IS NULL
                )
              )
            THEN 0
            ELSE 1
          END ASC,
          bm.created_at DESC NULLS LAST,
          b.updated_at DESC
        LIMIT 1
        `,
        [userRow.id]
      );
      const bizRow = bizRes.rows[0];
      const hasBusiness = Boolean(bizRow);
      let hasCompletedOnboarding = false;
      if (bizRow) {
        const hasName = String(bizRow.name || '').trim().length > 0;
        const hasAddr = String(bizRow.address || '').trim().length > 0;
        const approvalStatus = String(bizRow.approval_status || '');
        const hasHoursConfigured =
          Boolean(bizRow.wh_configured) ||
          Boolean(bizRow.contract_accepted) ||
          Boolean(bizRow.has_extra_wh) ||
          (approvalStatus === 'APPROVED' &&
            (bizRow.wh_configured_raw === null ||
              bizRow.wh_configured_raw === undefined));
        hasCompletedOnboarding =
          hasName &&
          hasAddr &&
          hasHoursConfigured &&
          approvalStatus !== 'PENDING_INCOMPLETE';
      }

      let hasPassword = false;
      try {
        const pwdRes = await pool.query(
          `
          SELECT
            EXISTS (
              SELECT 1 FROM user_passwords up
              WHERE up.user_id = $1 AND btrim(COALESCE(up.password_hash, '')) <> ''
            ) AS has_user_pwd,
            EXISTS (
              SELECT 1 FROM platform_admins pa
              WHERE pa.user_id = $1 AND pa.is_active = TRUE AND pa.revoked_at IS NULL
                AND btrim(COALESCE(pa.password_hash, '')) <> ''
            ) AS has_admin_pwd
          `,
          [userRow.id]
        );
        hasPassword = Boolean(
          pwdRes.rows[0]?.has_user_pwd || pwdRes.rows[0]?.has_admin_pwd
        );
      } catch {
        hasPassword = false;
      }

      res.status(200).json({
        ok: true,
        mode: 'real',
        exists: true,
        hasCompletedProfile,
        hasBusiness,
        hasCompletedOnboarding,
        hasPassword,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.post('/auth/otp/request', async (req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;

    try {
      const config = customEnv ?? loadServerEnv();
      const phone = String(req.body?.phone || '');
      const ip = String(req.ip || req.socket.remoteAddress || '127.0.0.1');
      const result = await requestOtpInDb(pool, phone, ip, {
        nodeEnv: config.nodeEnv,
        smsConfig: customEnv
          ? config.sms
          : resolveEffectiveSmsConfig(config.sms),
        otpHmacSecret: config.otpHmacSecret ?? undefined,
      });
      if (!result.allowed) {
        res.status(429).json({
          ok: false,
          mode: 'real',
          errorCode: result.reasonCode,
          retryAfterSec: result.retryAfterSec,
          message: `تعداد درخواست‌های ارسال کد بیش از حد مجاز است. لطفاً ${result.retryAfterSec} ثانیه دیگر تلاش کنید.`,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        mode: 'real',
        challengeId: result.challengeId,
        smsDelivered: Boolean(result.smsDelivered),
        message: 'کد تایید یک‌بارمصرف از طریق پیامک ارسال شد.',
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.post('/auth/otp/verify', async (req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;

    try {
      const config = customEnv ?? loadServerEnv();
      const phone = String(req.body?.phone || '').trim();
      const code = String(req.body?.code || '').trim();
      const ip = String(req.ip || req.socket.remoteAddress || '127.0.0.1');
      const ua = String(req.headers['user-agent'] || 'web');
      const result = await verifyOtpInDb(
        pool,
        phone,
        code,
        ip,
        ua,
        config.sessionSecret ?? undefined,
        config.otpHmacSecret ?? undefined
      );
      if (!result.verified) {
        const isRateLimited =
          result.outcomeCode === 'RATE_LIMIT_BLOCKED' ||
          result.outcomeCode === 'TOO_MANY_VERIFY_ATTEMPTS_FROM_IP';
        res.status(isRateLimited ? 429 : 401).json({
          ok: false,
          mode: 'real',
          errorCode: result.outcomeCode,
          remainingAttempts: result.remainingAttempts,
          retryAfterSec: result.retryAfterSec,
          message:
            result.outcomeCode === 'OTP_LOCKED'
              ? 'کد تایید به دلیل تلاش‌های ناموفق متوالی قفل شد. لطفاً کد جدید درخواست کنید.'
              : result.outcomeCode === 'OTP_EXPIRED'
                ? 'مهلت زمانی کد تایید به پایان رسیده است. لطفاً کد جدید درخواست کنید.'
                : result.outcomeCode === 'NO_ACTIVE_CHALLENGE'
                  ? 'کد تایید فعالی برای این شماره وجود ندارد یا قبلاً مصرف/منقضی شده است. لطفاً کد جدید درخواست کنید.'
                  : isRateLimited
                    ? `تعداد تلاش‌های تایید کد بیش از حد مجاز است.${result.retryAfterSec ? ` لطفاً ${result.retryAfterSec} ثانیه دیگر تلاش کنید.` : ''}`
                    : 'کد واردشده صحیح نیست.',
        });
        return;
      }

      // ارتقای خودکار شماره مدیر اصلی پلتفرم پس از احراز هویت موفق با کد یک‌بارمصرف پیامکی (OTP)
      const ownerPhone = (
        process.env.INITIAL_ADMIN_PHONE || '09138201042'
      ).trim();
      let finalUser = result.user;
      if (
        result.userId &&
        phone === ownerPhone &&
        (!finalUser || !finalUser.isPlatformAdmin)
      ) {
        try {
          const adminPwdHash = crypto
            .createHash('sha256')
            .update(`timeto-otp-admin:${phone}`, 'utf8')
            .digest('hex');
          await pool.query(
            `
            INSERT INTO platform_admins (user_id, password_hash, allowed_scopes, is_active, revoked_at)
            VALUES ($1, $2, ARRAY['ALL']::TEXT[], TRUE, NULL)
            ON CONFLICT (user_id)
            DO UPDATE SET
              is_active = TRUE,
              revoked_at = NULL,
              updated_at = NOW()
            `,
            [result.userId, adminPwdHash]
          );
          if (finalUser) {
            finalUser = {
              ...finalUser,
              isPlatformAdmin: true,
              roles: finalUser.roles.includes('PLATFORM_ADMIN')
                ? finalUser.roles
                : [...finalUser.roles, 'PLATFORM_ADMIN'],
            };
          }
        } catch {
          // نادیده گرفتن در محیط‌های تستی که جدول platform_admins شبیه‌سازی نشده است
        }
      }

      if (result.sessionToken) {
        setSessionCookie(res, result.sessionToken, isProdMode());
      }

      res.status(200).json({
        ok: true,
        mode: 'real',
        userId: result.userId,
        sessionToken: result.sessionToken,
        expiresAt: result.expiresAt,
        user: finalUser,
        message: 'احراز هویت با موفقیت انجام شد.',
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۱۴-الف. ورود با رمز عبور ثابت (برای مدیر کل پلتفرم، مدیران سالن و کاربران دارای رمز عبور)
   * POST /api/v1/auth/password/login
   */
  router.post('/auth/password/login', async (req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;

    try {
      const rawPhone = String(req.body?.phone || '')
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
        .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
        .replace(/\D/g, '');
      const password = String(req.body?.password || '').trim();

      if (!/^09\d{9}$/.test(rawPhone)) {
        res.status(400).json({
          ok: false,
          mode: 'real',
          errorCode: 'INVALID_IRAN_MOBILE_PHONE',
          message: 'شماره موبایل واردشده معتبر نیست (فرمت صحیح: 09123456789).',
        });
        return;
      }

      if (!password || password.length < 4) {
        res.status(400).json({
          ok: false,
          mode: 'real',
          errorCode: 'INVALID_PASSWORD',
          message: 'رمز عبور باید حداقل ۴ کاراکتر باشد.',
        });
        return;
      }

      const safeLoginIp = String(
        req.ip || req.socket.remoteAddress || '127.0.0.1'
      ).slice(0, 45);
      try {
        const pwdRlRes = await pool.query(
          `SELECT * FROM check_and_increment_auth_rate_limit($1, 600, 15, 0)`,
          [`pwd_login:${rawPhone}:${safeLoginIp}`]
        );
        const pwdRl = pwdRlRes.rows[0];
        if (pwdRl && pwdRl.allowed === false) {
          const waitSec = Number(pwdRl.retry_after_sec || 60);
          res.status(429).json({
            ok: false,
            mode: 'real',
            errorCode: 'RATE_LIMIT_BLOCKED',
            retryAfterSec: waitSec,
            message: `تعداد تلاش‌های ورود با رمز بیش از حد مجاز است. لطفاً ${waitSec} ثانیه دیگر تلاش کنید یا با کد پیامکی وارد شوید.`,
          });
          return;
        }
      } catch {
        // در محیط‌های تستی که تابع SQL محدودساز نرخ وجود ندارد ادامه می‌دهیم
      }

      await pool.query(`
        CREATE TABLE IF NOT EXISTS user_passwords (
          user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          password_hash TEXT NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      const userLookup = await pool.query(
        `
        SELECT
          u.id,
          u.phone,
          u.is_active,
          up.password_hash AS user_pwd_hash,
          pa.password_hash AS admin_pwd_hash
        FROM users u
        LEFT JOIN user_passwords up ON up.user_id = u.id
        LEFT JOIN platform_admins pa ON pa.user_id = u.id AND pa.is_active = TRUE
        WHERE u.phone = $1
        LIMIT 1
        `,
        [rawPhone]
      );

      if (!userLookup.rowCount || !userLookup.rows[0]) {
        res.status(401).json({
          ok: false,
          mode: 'real',
          errorCode: 'USER_NOT_FOUND',
          message:
            'حساب کاربری با این شماره ثبت نشده است. لطفاً با «ورود با کد» یا «ثبت نام» اقدام کنید.',
        });
        return;
      }

      const uRow = userLookup.rows[0];
      if (!uRow.is_active) {
        res.status(403).json({
          ok: false,
          mode: 'real',
          errorCode: 'USER_ACCOUNT_DISABLED',
          message: 'حساب کاربری غیرفعال است.',
        });
        return;
      }

      const userHashStr = String(uRow.user_pwd_hash || '').trim();
      const adminHashStr = String(uRow.admin_pwd_hash || '').trim();
      const hasUserHash = isRealPasswordHash(userHashStr);
      const hasAdminHash = isRealPasswordHash(adminHashStr);
      const envAdminDefaultPwd = (process.env.ADMIN_DEFAULT_PASSWORD || '').trim();
      const ownerPhone = (
        process.env.INITIAL_ADMIN_PHONE || '09138201042'
      ).trim();

      const userPwdCheck = hasUserHash
        ? verifyPasswordAgainstHash(password, rawPhone, userHashStr)
        : { matched: false, needsUpgradeToScrypt: false };
      const adminPwdCheck =
        !userPwdCheck.matched && hasAdminHash
          ? verifyPasswordAgainstHash(password, rawPhone, adminHashStr)
          : { matched: false, needsUpgradeToScrypt: false };

      const matchesEnvAdminPwd =
        rawPhone === ownerPhone &&
        envAdminDefaultPwd.length >= 8 &&
        password.length === envAdminDefaultPwd.length &&
        crypto.timingSafeEqual(
          Buffer.from(password, 'utf8'),
          Buffer.from(envAdminDefaultPwd, 'utf8')
        );

      if (!userPwdCheck.matched && !adminPwdCheck.matched && !matchesEnvAdminPwd) {
        const hasAnyRealPassword = hasUserHash || hasAdminHash;
        res.status(401).json({
          ok: false,
          mode: 'real',
          errorCode: hasAnyRealPassword
            ? 'INVALID_CREDENTIALS'
            : 'PASSWORD_NOT_SET',
          message: hasAnyRealPassword
            ? 'رمز عبور واردشده صحیح نیست. در صورت فراموشی، روی «رمز عبور را فراموش کردم» بزنید.'
            : 'هنوز رمز عبور ثابتی برای این شماره ثبت نشده است. روی «ورود با کد» یا «رمز عبور را فراموش کردم» بزنید تا با کد پیامکی رمز تعیین کنید.',
        });
        return;
      }

      const userId = String(uRow.id);
      if (userPwdCheck.needsUpgradeToScrypt || adminPwdCheck.needsUpgradeToScrypt) {
        try {
          const upgradedHash = hashPasswordScrypt(password);
          await pool.query(
            `
            INSERT INTO user_passwords (user_id, password_hash, updated_at)
            VALUES ($1, $2, NOW())
            ON CONFLICT (user_id)
            DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = NOW()
            `,
            [userId, upgradedHash]
          );
        } catch {
          // ارتقای بی‌سروصدا در پس‌زمینه
        }
      }
      const ip = safeLoginIp;
      const ua = String(req.headers['user-agent'] || 'web').slice(0, 500);
      const config = customEnv ?? loadServerEnv();
      const sessionSecret =
        config.sessionSecret ??
        process.env.SESSION_SECRET ??
        'timeto-fallback-session-secret';

      const rawSessionSecretPart = crypto.randomBytes(32).toString('hex');
      const refreshTokenHash = crypto
        .createHash('sha256')
        .update(rawSessionSecretPart, 'utf8')
        .digest('hex');

      const sessionInsertRes = await pool.query(
        `
        INSERT INTO user_sessions (
          user_id,
          refresh_token_hash,
          ip_address,
          user_agent,
          expires_at
        )
        VALUES ($1, $2, $3, $4, NOW() + INTERVAL '30 days')
        RETURNING id, expires_at
        `,
        [userId, refreshTokenHash, ip, ua]
      );

      const sessionId = String(sessionInsertRes.rows[0].id);
      const expiresAt = new Date(
        String(sessionInsertRes.rows[0].expires_at)
      ).toISOString();

      const payload = `v1.${sessionId}.${rawSessionSecretPart}`;
      const sig = crypto
        .createHmac('sha256', sessionSecret)
        .update(payload, 'utf8')
        .digest('hex');
      const signedToken = `${payload}.${sig}`;

      const { loadUserPermissionsByUserId } = await import('../auth/session');
      let authUser = await loadUserPermissionsByUserId(
        pool,
        userId,
        sessionId
      );

      if (rawPhone === ownerPhone && (!authUser || !authUser.isPlatformAdmin)) {
        try {
          const adminScryptHash = hashPasswordScrypt(password);
          await pool.query(
            `
            INSERT INTO platform_admins (user_id, password_hash, allowed_scopes, is_active, revoked_at)
            VALUES ($1, $2, ARRAY['ALL']::TEXT[], TRUE, NULL)
            ON CONFLICT (user_id)
            DO UPDATE SET is_active = TRUE, revoked_at = NULL, updated_at = NOW()
            `,
            [userId, adminScryptHash]
          );
          if (authUser) {
            authUser = {
              ...authUser,
              isPlatformAdmin: true,
              roles: authUser.roles.includes('PLATFORM_ADMIN')
                ? authUser.roles
                : [...authUser.roles, 'PLATFORM_ADMIN'],
            };
          }
        } catch {
          // ignore
        }
      }

      setSessionCookie(res, signedToken, isProdMode());
      res.status(200).json({
        ok: true,
        mode: 'real',
        userId,
        sessionToken: signedToken,
        expiresAt,
        user: authUser,
        message: 'ورود با رمز عبور انجام شد (نشست ۳۰ روزه فعال است).',
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۱۴-ب. تنظیم یا تغییر رمز عبور ثابت برای کاربر احراز هویت‌شده
   * POST /api/v1/auth/password/set
   */
  router.post(
    '/auth/password/set',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const password = String(req.body?.password || '').trim();
        if (!password || password.length < 4) {
          res.status(400).json({
            ok: false,
            mode: 'real',
            errorCode: 'INVALID_PASSWORD',
            message: 'رمز عبور باید حداقل ۴ کاراکتر باشد.',
          });
          return;
        }

        await pool.query(`
          CREATE TABLE IF NOT EXISTS user_passwords (
            user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            password_hash TEXT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `);

        const pwdHash = hashPasswordScrypt(password);

        await pool.query(
          `
          INSERT INTO user_passwords (user_id, password_hash, updated_at)
          VALUES ($1, $2, NOW())
          ON CONFLICT (user_id)
          DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = NOW()
          `,
          [req.authUser!.userId, pwdHash]
        );

        res.status(200).json({
          ok: true,
          mode: 'real',
          message:
            'رمز عبور ثابت شما با موفقیت ذخیره شد. از این پس می‌توانید بدون نیاز به پیامک با همین رمز وارد شوید.',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۴-ج. بازیابی و تنظیم رمز عبور جدید با کد تایید پیامکی (فراموشی رمز عبور)
   * POST /api/v1/auth/password/reset-with-otp
   */
  router.post(
    '/auth/password/reset-with-otp',
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const phone = String(req.body?.phone || '')
          .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
          .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
          .replace(/\D/g, '');
        const code = String(req.body?.code || '').trim();
        const newPassword = String(req.body?.newPassword || '').trim();

        if (!newPassword || newPassword.length < 4) {
          res.status(400).json({
            ok: false,
            mode: 'real',
            errorCode: 'INVALID_PASSWORD',
            message: 'رمز عبور جدید باید حداقل ۴ کاراکتر باشد.',
          });
          return;
        }

        const config = customEnv ?? loadServerEnv();
        const ip = String(req.ip || req.socket.remoteAddress || '127.0.0.1');
        const ua = String(req.headers['user-agent'] || 'web');
        const verifyResult = await verifyOtpInDb(
          pool,
          phone,
          code,
          ip,
          ua,
          config.sessionSecret ?? undefined,
          config.otpHmacSecret ?? undefined
        );

        if (!verifyResult.verified || !verifyResult.userId) {
          const isRateLimited =
            verifyResult.outcomeCode === 'RATE_LIMIT_BLOCKED' ||
            verifyResult.outcomeCode === 'TOO_MANY_VERIFY_ATTEMPTS_FROM_IP';
          res.status(isRateLimited ? 429 : 401).json({
            ok: false,
            mode: 'real',
            errorCode: verifyResult.outcomeCode || 'INVALID_OTP',
            message:
              verifyResult.outcomeCode === 'OTP_LOCKED'
                ? 'کد تایید به دلیل تلاش‌های ناموفق قفل شد. لطفاً کد جدید درخواست کنید.'
                : verifyResult.outcomeCode === 'OTP_EXPIRED'
                  ? 'مهلت زمانی کد تایید به پایان رسیده است. لطفاً کد جدید درخواست کنید.'
                  : verifyResult.outcomeCode === 'NO_ACTIVE_CHALLENGE'
                    ? 'کد تایید فعالی یافت نشد یا منقضی شده است. روی «ارسال مجدد کد» بزنید.'
                    : isRateLimited
                      ? 'تعداد تلاش‌های تایید کد بیش از حد مجاز است. کمی بعد مجدداً تلاش کنید.'
                      : 'کد تایید پیامکی واردشده صحیح نیست.',
          });
          return;
        }

        await pool.query(`
          CREATE TABLE IF NOT EXISTS user_passwords (
            user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            password_hash TEXT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `);

        const pwdHash = hashPasswordScrypt(newPassword);

        await pool.query(
          `
          INSERT INTO user_passwords (user_id, password_hash, updated_at)
          VALUES ($1, $2, NOW())
          ON CONFLICT (user_id)
          DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = NOW()
          `,
          [verifyResult.userId, pwdHash]
        );

        const ownerPhone = (
          process.env.INITIAL_ADMIN_PHONE || '09138201042'
        ).trim();
        let finalUser = verifyResult.user;
        if (
          verifyResult.userId &&
          phone === ownerPhone &&
          (!finalUser || !finalUser.isPlatformAdmin)
        ) {
          try {
            await pool.query(
              `
              INSERT INTO platform_admins (user_id, password_hash, allowed_scopes, is_active, revoked_at)
              VALUES ($1, $2, ARRAY['ALL']::TEXT[], TRUE, NULL)
              ON CONFLICT (user_id)
              DO UPDATE SET is_active = TRUE, revoked_at = NULL, updated_at = NOW()
              `,
              [verifyResult.userId, pwdHash]
            );
            if (finalUser) {
              finalUser = {
                ...finalUser,
                isPlatformAdmin: true,
                roles: finalUser.roles.includes('PLATFORM_ADMIN')
                  ? finalUser.roles
                  : [...finalUser.roles, 'PLATFORM_ADMIN'],
              };
            }
          } catch {
            // ignore
          }
        }

        if (verifyResult.sessionToken) {
          setSessionCookie(res, verifyResult.sessionToken, isProdMode());
        }

        res.status(200).json({
          ok: true,
          mode: 'real',
          userId: verifyResult.userId,
          sessionToken: verifyResult.sessionToken,
          expiresAt: verifyResult.expiresAt,
          user: finalUser,
          message:
            'رمز عبور جدید شما با موفقیت ثبت شد و وارد حساب کاربری شدید.',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۵. ارسال پیامک از پنل کسب‌وکار به مشتریان سالن و ثبت گزارش مصرف پیامک
   * POST /api/v1/app/sms/send
   */
  router.post(
    '/app/sms/send',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const businessId = String(req.body?.businessId || '').trim();
        if (!userOwnsBusiness(req.authUser, [businessId])) {
          res.status(403).json({
            ok: false,
            mode: 'real',
            errorCode: 'BUSINESS_ACCESS_DENIED',
            message: 'مجوز ارسال پیامک از طرف این کسب‌وکار را ندارید.',
          });
          return;
        }
        const messageText = String(req.body?.messageText || '').trim();
        const templateTitle = String(req.body?.templateTitle || 'پیامک سالن').trim();
        const rawPhones: string[] = Array.isArray(req.body?.recipientPhones)
          ? req.body.recipientPhones.map(String)
          : [];

        const cleanPhones = Array.from(
          new Set(
            rawPhones
              .map((p) =>
                p
                  .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
                  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                  .replace(/\D/g, '')
              )
              .filter((p) => /^09\d{9}$/.test(p))
          )
        );

        if (!messageText || cleanPhones.length === 0) {
          res.status(400).json({
            ok: false,
            mode: 'real',
            errorCode: 'INVALID_SMS_PAYLOAD',
            message: 'لطفاً حداقل یک شماره موبایل معتبر و متن پیامک را وارد کنید.',
          });
          return;
        }

        const smsEnvConfig = customEnv ?? loadServerEnv();
        const effectiveMarketingSms = customEnv
          ? smsEnvConfig.sms
          : resolveEffectiveSmsConfig(smsEnvConfig.sms);
        const canSendMarketingSms =
          effectiveMarketingSms.provider === 'console'
            ? smsEnvConfig.nodeEnv !== 'production'
            : effectiveMarketingSms.provider === 'melipayamak' &&
              Boolean(effectiveMarketingSms.apiKey) &&
              Boolean(effectiveMarketingSms.sender);

        // پیش از کسر هرگونه موجودی، از اتصال واقعی خط اختصاصی ارسال پیامک مطمئن شو
        if (!canSendMarketingSms) {
          res.status(400).json({
            ok: false,
            mode: 'real',
            errorCode: 'SMS_MARKETING_LINE_NOT_CONFIGURED',
            message:
              'خط اختصاصی ارسال پیامک مستقیم (SMS_SENDER) هنوز روی سرور تنظیم نشده است؛ هیچ موجودی پیامکی از حساب شما کسر نشد. می‌توانید از کپی شماره‌ها یا ارسال از گوشی/واتساپ استفاده کنید.',
          });
          return;
        }

        let newSentCount = 0;
        let nextPlanSmsUsedInCycle: number | undefined;
        let nextExtraSmsBalance: number | undefined;
        let remainingSmsAfter: number | undefined;
        let deductedFromPlan = 0;
        let deductedFromExtra = 0;
        let actualSentPhones: string[] = [];

        const bizLookup = await pool.query(
          `
          SELECT
            b.id,
            b.slug,
            b.name,
            b.subscription_plan,
            b.subscription_status,
            b.created_at,
            m.extra_json
          FROM businesses b
          LEFT JOIN business_meta_ext m ON m.business_id = b.id
          WHERE b.id::text = $1 OR b.legacy_demo_id = $1 OR b.slug = $1
          LIMIT 1
          `,
          [businessId]
        );
        const bizRow = bizLookup.rowCount ? bizLookup.rows[0] : null;
        const bizExtraObj =
          bizRow?.extra_json &&
          typeof bizRow.extra_json === 'object' &&
          !Array.isArray(bizRow.extra_json)
            ? (bizRow.extra_json as Record<string, unknown>)
            : {};

        const buildSmsBusinessInput = () => {
          const subStatusRaw = String(
            bizExtraObj.subscriptionStatus || bizRow?.subscription_status || 'TRIAL'
          ).toUpperCase();
          const subStatus =
            subStatusRaw === 'ACTIVE'
              ? SubscriptionStatus.Active
              : subStatusRaw === 'EXPIRED'
                ? SubscriptionStatus.Expired
                : SubscriptionStatus.Trial;
          const createdMs = bizRow?.created_at
            ? Date.parse(String(bizRow.created_at))
            : undefined;
          return {
            id: String(bizRow?.id || businessId),
            slug: String(bizRow?.slug || ''),
            name: String(bizRow?.name || ''),
            subscriptionPlan: String(
              (typeof bizExtraObj.subscriptionPlan === 'string' &&
                bizExtraObj.subscriptionPlan) ||
                bizRow?.subscription_plan ||
                'شروع رایگان'
            ),
            subscriptionStatus: subStatus,
            trialDaysRemaining:
              typeof bizExtraObj.trialDaysRemaining === 'number'
                ? bizExtraObj.trialDaysRemaining
                : undefined,
            freeTrialStartedAtMs:
              typeof bizExtraObj.freeTrialStartedAtMs === 'number'
                ? bizExtraObj.freeTrialStartedAtMs
                : undefined,
            freeTrialDurationDays:
              typeof bizExtraObj.freeTrialDurationDays === 'number'
                ? bizExtraObj.freeTrialDurationDays
                : undefined,
            createdAtMs:
              typeof bizExtraObj.createdAtMs === 'number'
                ? bizExtraObj.createdAtMs
                : Number.isFinite(createdMs)
                  ? createdMs
                  : undefined,
            planCycleStartedAtMs:
              typeof bizExtraObj.planCycleStartedAtMs === 'number'
                ? bizExtraObj.planCycleStartedAtMs
                : undefined,
            planExpiresAtMs:
              typeof bizExtraObj.planExpiresAtMs === 'number'
                ? bizExtraObj.planExpiresAtMs
                : undefined,
            extraSmsBalance:
              typeof bizExtraObj.extraSmsBalance === 'number'
                ? bizExtraObj.extraSmsBalance
                : 0,
            planSmsUsedInCycle:
              typeof bizExtraObj.planSmsUsedInCycle === 'number'
                ? bizExtraObj.planSmsUsedInCycle
                : undefined,
            smsSentCount:
              typeof bizExtraObj.smsSentCount === 'number'
                ? bizExtraObj.smsSentCount
                : 0,
          };
        };

        if (bizRow) {
          const preCheck = computeSmsDeduction({
            business: buildSmsBusinessInput(),
            recipientCount: cleanPhones.length,
          });
          if (!preCheck.ok) {
            res.status(400).json({
              ok: false,
              mode: 'real',
              errorCode: 'INSUFFICIENT_SMS_BALANCE',
              remainingSms: preCheck.remainingBefore,
              requestedCount: cleanPhones.length,
              message: `موجودی پیامک قابل ارسال شما (${preCheck.remainingBefore} عدد) کمتر از تعداد گیرندگان (${cleanPhones.length} نفر) است. لطفاً ابتدا بسته پیامک شارژ کنید.`,
            });
            return;
          }
        }

        for (const phone of cleanPhones) {
          const del = await sendSimpleMarketingSmsViaGateway({
            phone,
            messageText,
            config: effectiveMarketingSms,
            nodeEnv: smsEnvConfig.nodeEnv,
          }).catch(() => ({ sent: false }));
          if (del.sent) {
            actualSentPhones.push(phone);
          }
        }

        if (actualSentPhones.length === 0) {
          res.status(502).json({
            ok: false,
            mode: 'real',
            errorCode: 'SMS_DELIVERY_FAILED',
            message:
              'ارسال پیامک از طریق خط اختصاصی با خطا مواجه شد؛ هیچ مبلغ یا سهمیه‌ای از موجودی پیامک شما کسر نشد.',
          });
          return;
        }

        newSentCount = actualSentPhones.length;
        if (bizRow) {
          const bizUuid = String(bizRow.id);
          const deduction = computeSmsDeduction({
            business: buildSmsBusinessInput(),
            recipientCount: actualSentPhones.length,
          });
          newSentCount = deduction.nextSmsSentCount;
          nextPlanSmsUsedInCycle = deduction.nextPlanSmsUsedInCycle;
          nextExtraSmsBalance = deduction.nextExtraSmsBalance;
          remainingSmsAfter = deduction.remainingAfter;
          deductedFromPlan = deduction.deductedFromPlan;
          deductedFromExtra = deduction.deductedFromExtra;

          await pool.query(
            `
            INSERT INTO business_meta_ext (business_id, extra_json, updated_at)
            VALUES ($1, $2::jsonb, NOW())
            ON CONFLICT (business_id) DO UPDATE
            SET extra_json = COALESCE(business_meta_ext.extra_json, '{}'::jsonb) || $2::jsonb,
                updated_at = NOW()
            `,
            [
              bizUuid,
              JSON.stringify({
                smsSentCount: newSentCount,
                planSmsUsedInCycle: nextPlanSmsUsedInCycle,
                extraSmsBalance: nextExtraSmsBalance,
              }),
            ]
          );
        }

        res.status(200).json({
          ok: true,
          mode: 'real',
          recipientsCount: actualSentPhones.length,
          failedCount: cleanPhones.length - actualSentPhones.length,
          smsSentCount: newSentCount,
          planSmsUsedInCycle: nextPlanSmsUsedInCycle,
          extraSmsBalance: nextExtraSmsBalance,
          remainingSms: remainingSmsAfter,
          deductedFromPlan,
          deductedFromExtra,
          message: `پیامک شما برای ${actualSentPhones.length} شماره ارسال شد و دقیقاً ${actualSentPhones.length} پیامک از موجودی شما کسر گردید.`,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * بررسی وضعیت نشست بدون تولید خطای 401 در کنسول مرورگر برای بازدیدکنندگان مهمان
   * GET /api/v1/auth/session
   */
  router.get('/auth/session', async (req: Request, res: Response) => {
    const config = customEnv ?? loadServerEnv();
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, max-age=0'
    );

    if (config.dataMode === 'mock') {
      res.status(200).json({
        ok: true,
        mode: 'mock',
        authenticated: false,
        user: null,
      });
      return;
    }

    const rawToken = extractSessionTokenFromRequest(req);
    if (!rawToken) {
      res.status(200).json({
        ok: true,
        mode: 'real',
        authenticated: false,
        user: null,
      });
      return;
    }

    let sessionSecret: string;
    try {
      sessionSecret = config.sessionSecret ?? resolveSessionSecret(process.env);
    } catch {
      res.status(200).json({
        ok: true,
        mode: 'real',
        authenticated: false,
        user: null,
      });
      return;
    }

    const verifiedToken = verifySignedSessionToken(rawToken, sessionSecret);
    if (!verifiedToken) {
      clearSessionCookie(res, isProdMode());
      res.status(200).json({
        ok: true,
        mode: 'real',
        authenticated: false,
        user: null,
      });
      return;
    }

    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;

    try {
      const lookup = await resolveAuthenticatedSessionFromDb(
        pool,
        verifiedToken.sessionId,
        verifiedToken.tokenHash
      );
      if (lookup.status !== 'ACTIVE') {
        clearSessionCookie(res, isProdMode());
        res.status(200).json({
          ok: true,
          mode: 'real',
          authenticated: false,
          user: null,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        mode: 'real',
        authenticated: true,
        user: lookup.user,
      });
    } catch {
      res.status(200).json({
        ok: true,
        mode: 'real',
        authenticated: false,
        user: null,
      });
    }
  });

  router.get('/auth/me', requireAuth, async (req: Request, res: Response) => {
    res.status(200).json({
      ok: true,
      mode: 'real',
      user: req.authUser,
    });
  });

  router.post(
    '/auth/logout',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        await revokeSessionInDb(
          pool,
          req.authUser!.sessionId,
          req.authUser!.userId
        );
        clearSessionCookie(res, isProdMode());
        res.status(200).json({
          ok: true,
          mode: 'real',
          message: 'نشست کاربری با موفقیت لغو و بسته شد.',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/auth/logout-all',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;

      try {
        const revokedCount = await revokeAllUserSessionsInDb(
          pool,
          req.authUser!.userId
        );
        clearSessionCookie(res, isProdMode());
        res.status(200).json({
          ok: true,
          mode: 'real',
          revokedCount,
          message: 'تمامی نشست‌های فعال حساب کاربری لغو شدند.',
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  /**
   * ۱۶. همگام‌سازی حساب‌های کاربری ثبت‌نام‌شده (مشتریان و صاحبان کسب‌وکار) با PostgreSQL
   * POST /api/v1/auth/register-sync
   */
  router.post(
    '/auth/register-sync',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', registeredUsers: [] });
        return;
      }
      if (!pool) return;

      try {
        const authUser = req.authUser!;
        const rawAccounts = Array.isArray(req.body?.accounts)
          ? req.body.accounts
          : req.body?.phone
            ? [req.body]
            : [];

        // فقط مدیر کل مجاز به همگام‌سازی حساب سایر کاربران است؛ کاربر عادی صرفاً حساب خودش را همگام می‌کند
        const scopedAccounts = authUser.isPlatformAdmin
          ? rawAccounts
          : rawAccounts.filter(
              (acc: Record<string, unknown>) =>
                normalizeIranMobile(acc?.phone) ===
                normalizeIranMobile(authUser.phone)
            );

        const ip = String(req.ip || req.socket.remoteAddress || '127.0.0.1');
        const ua = String(req.headers['user-agent'] || 'web');

        // صدور نشست بدون OTP یا رمز عبور تاییدشده کاملاً ممنوع است، اما خود کاربر احرازهویت‌شده مجاز به ثبت/همگام‌سازی حساب و کسب‌وکار خود است
        const result = await syncRegisteredAccountsInDb(pool, scopedAccounts, {
          issueSessionForPhone: undefined,
          authenticatedActorPhone: authUser.phone,
          requestIp: ip,
          userAgent: ua,
        });

      let syncedBusinesses: unknown[] | undefined;
      let syncedServices: unknown[] | undefined;
      let syncedSpecialists: unknown[] | undefined;
      let syncedAppointments: unknown[] | undefined;
      let syncedSettlementRequests: Array<Record<string, unknown>> | undefined;
      let syncedPaymentConfig: Record<string, unknown> | undefined;
      let syncedNotices: Array<Record<string, unknown>> | undefined;
      let syncedPaymentOrders: Array<Record<string, unknown>> | undefined;
      try {
        // دیتابیس PostgreSQL مرجع واحد نوبت‌هاست؛ از تزریق نوبت‌های کش مرورگر (localStorage) جلوگیری می‌شود تا آمار مالی و رزروها کاملاً واقعی و دقیق بماند
        const [bootstrapPayload, sharedState, rejectedBizRes] = await Promise.all([
          getBootstrapPayload(pool),
          getSharedPlatformState(pool),
          pool.query(`
            SELECT
              b.id,
              b.legacy_demo_id,
              COALESCE(b.legacy_demo_id, b.id::text) AS external_id,
              b.slug,
              b.name,
              b.type,
              b.type_label,
              b.city,
              b.neighborhood,
              b.address,
              b.map_lat,
              b.map_lng,
              b.phone_display,
              b.instagram_handle,
              b.short_description,
              b.about_text,
              b.visual_theme,
              b.rating_avg,
              b.review_count,
              b.starting_price_toman,
              b.verified_badge,
              b.approval_status,
              b.subscription_plan,
              b.subscription_status,
              b.is_featured,
              b.created_at,
              u.created_at AS owner_created_at,
              u.full_name AS owner_full_name,
              u.phone AS owner_phone,
              COALESCE(c.slug, 'hair-color') AS primary_category_slug,
              bme.extra_json
            FROM businesses b
            LEFT JOIN categories c ON c.id = b.primary_category_id
            LEFT JOIN users u ON u.id = b.owner_user_id
            LEFT JOIN business_meta_ext bme ON bme.business_id = b.id
            WHERE b.approval_status = 'REJECTED'
              AND COALESCE(b.legacy_demo_id, '') NOT IN ('biz-1','biz-2','biz-3','biz-4','biz-5','biz-6','biz-7','biz-8')
            ORDER BY b.created_at DESC
          `),
        ]);
        const rejectedBusinesses = (rejectedBizRes.rows || []).map((r: Record<string, unknown>) => {
          const extra =
            r.extra_json && typeof r.extra_json === 'object'
              ? (r.extra_json as Record<string, unknown>)
              : {};
          return {
            id: String(r.external_id),
            slug: String(r.slug),
            name: String(r.name),
            type: String(r.type || 'WOMEN_SALON'),
            typeLabel: String(extra.typeLabel || r.type_label || 'سالن زیبایی'),
            categorySlug: String(extra.categorySlug || r.primary_category_slug || 'hair-color'),
            city: String(r.city || 'اصفهان'),
            neighborhood: String(r.neighborhood || ''),
            address: String(r.address || ''),
            mapLat: r.map_lat !== null && r.map_lat !== undefined ? Number(r.map_lat) : undefined,
            mapLng: r.map_lng !== null && r.map_lng !== undefined ? Number(r.map_lng) : undefined,
            rating: Number(r.review_count) > 0 ? Number(r.rating_avg) || 0 : 0,
            reviewCount: Number(r.review_count) || 0,
            startingPriceToman: Number(r.starting_price_toman) || 0,
            verifiedBadge: false,
            shortDescription: String(r.short_description || ''),
            aboutText: String(r.about_text || ''),
            phoneDisplay: String(r.phone_display || ''),
            ownerName: String(extra.ownerName || r.owner_full_name || ''),
            ownerPhone: String(extra.ownerPhone || r.owner_phone || r.phone_display || ''),
            createdAtJalali:
              typeof extra.createdAtJalali === 'string' && extra.createdAtJalali
                ? extra.createdAtJalali
                : undefined,
            createdAtMs: (() => {
              const rawTs = r.created_at || r.owner_created_at;
              const parsed = rawTs ? new Date(String(rawTs)).getTime() : NaN;
              return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
            })(),
            instagramHandle: r.instagram_handle ? String(r.instagram_handle) : undefined,
            workingHours: [],
            visualTheme: String(r.visual_theme || 'violet'),
            approvalStatus: 'REJECTED',
            subscriptionPlan: String(r.subscription_plan || 'شروع رایگان'),
            subscriptionStatus: String(r.subscription_status || 'TRIAL'),
            featured: false,
          };
        });
        syncedBusinesses = [
          ...(bootstrapPayload.businesses || []),
          ...rejectedBusinesses.filter(
            (rb) => !(bootstrapPayload.businesses || []).some((b) => b.id === rb.id || b.slug === rb.slug)
          ),
        ];
        syncedServices = bootstrapPayload.services;
        syncedSpecialists = bootstrapPayload.specialists;
        syncedSettlementRequests = sharedState.settlementRequests;
        syncedPaymentConfig = sharedState.paymentConfig;
        syncedNotices = sharedState.platformBusinessNotices;
        syncedPaymentOrders = sharedState.paymentOrders;
        const bizByIdMap = new Map(
          (bootstrapPayload.businesses || []).map((b) => [b.id, b])
        );
        const srvByIdMap = new Map(
          (bootstrapPayload.services || []).map((s) => [s.id, s])
        );
        const ownedBizUuids = authUser.businessMemberships.map(
          (m) => m.businessUuid
        );
        const cleanUserPhone = normalizeIranMobile(authUser.phone);
        const aptQuery = authUser.isPlatformAdmin
          ? {
              sql: `
                SELECT
                  COALESCE(a.legacy_demo_id, a.id::text) AS external_id,
                  a.reference_code,
                  COALESCE(b.legacy_demo_id, b.id::text) AS business_external_id,
                  COALESCE(b.slug, '') AS business_slug,
                  COALESCE(b.name, 'سالن زیبایی') AS business_name,
                  COALESCE(s.legacy_demo_id, s.id::text, '') AS service_external_id,
                  a.service_title_snapshot,
                  COALESCE(sp.legacy_demo_id, sp.id::text, '') AS specialist_external_id,
                  a.specialist_name_snapshot,
                  a.customer_name,
                  a.customer_phone,
                  a.customer_phone_masked,
                  a.date_jalali,
                  a.time_slot_label,
                  a.duration_minutes_snapshot,
                  a.service_price_toman_snapshot,
                  a.status,
                  a.notes
                FROM appointments a
                LEFT JOIN businesses b ON b.id = a.business_id
                LEFT JOIN services s ON s.id = a.service_id
                LEFT JOIN specialists sp ON sp.id = a.specialist_id
                WHERE COALESCE(b.legacy_demo_id, '') NOT IN ('biz-1','biz-2','biz-3','biz-4','biz-5','biz-6','biz-7','biz-8')
                  AND COALESCE(a.legacy_demo_id, '') NOT IN ('apt-1','apt-2','apt-3','apt-4','apt-5','apt-6','apt-7','apt-8','apt-9','apt-10','apt-11','apt-12')
                  AND COALESCE(b.approval_status, 'APPROVED') <> 'REJECTED'
                  AND COALESCE(b.name, '') NOT ILIKE '%مهتاب%'
                ORDER BY a.service_starts_at DESC, a.created_at DESC
                LIMIT 1000
              `,
              params: [] as unknown[],
            }
          : {
              sql: `
                SELECT
                  COALESCE(a.legacy_demo_id, a.id::text) AS external_id,
                  a.reference_code,
                  COALESCE(b.legacy_demo_id, b.id::text) AS business_external_id,
                  COALESCE(b.slug, '') AS business_slug,
                  COALESCE(b.name, 'سالن زیبایی') AS business_name,
                  COALESCE(s.legacy_demo_id, s.id::text, '') AS service_external_id,
                  a.service_title_snapshot,
                  COALESCE(sp.legacy_demo_id, sp.id::text, '') AS specialist_external_id,
                  a.specialist_name_snapshot,
                  a.customer_name,
                  a.customer_phone,
                  a.customer_phone_masked,
                  a.date_jalali,
                  a.time_slot_label,
                  a.duration_minutes_snapshot,
                  a.service_price_toman_snapshot,
                  a.status,
                  a.notes
                FROM appointments a
                LEFT JOIN businesses b ON b.id = a.business_id
                LEFT JOIN services s ON s.id = a.service_id
                LEFT JOIN specialists sp ON sp.id = a.specialist_id
                WHERE (
                    a.customer_user_id = $1::uuid
                    OR a.customer_phone = $2
                    OR (
                      $2 <> ''
                      AND regexp_replace(
                        translate(COALESCE(a.customer_phone, ''), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'),
                        '\\D',
                        '',
                        'g'
                      ) = $2
                    )
                    OR ($3::text[] IS NOT NULL AND array_length($3::text[], 1) > 0 AND a.business_id::text = ANY($3::text[]))
                  )
                  AND COALESCE(b.approval_status, 'APPROVED') <> 'REJECTED'
                ORDER BY a.service_starts_at DESC, a.created_at DESC
                LIMIT 500
              `,
              params: [authUser.userId, cleanUserPhone, ownedBizUuids] as unknown[],
            };

        const [aptRes, paymentMetaMap] = await Promise.all([
          pool.query(aptQuery.sql, aptQuery.params),
          getAppointmentPaymentMetaMapInDb(pool),
        ]);
        syncedAppointments = aptRes.rows.map((r: Record<string, unknown>) => {
          const extId = String(r.external_id);
          const refCode = String(r.reference_code);
          const savedMeta = paymentMetaMap[extId] || paymentMetaMap[refCode] || {};
          const rowPrice = Math.max(0, Number(r.service_price_toman_snapshot) || 0);
          const matchedSrv = srvByIdMap.get(String(r.service_external_id));
          const effectivePrice =
            rowPrice > 0 ? rowPrice : Math.max(0, Number(matchedSrv?.priceToman) || 0);
          const matchedBiz = bizByIdMap.get(String(r.business_external_id));
          const rawDepPct = Number(matchedBiz?.depositPercent);
          const depPct =
            Number.isFinite(rawDepPct) && rawDepPct >= 0 && rawDepPct <= 100
              ? Math.round(rawDepPct)
              : 30;
          const exactDeposit =
            typeof savedMeta.depositPaidToman === 'number'
              ? Math.max(0, Math.round(savedMeta.depositPaidToman))
              : matchedBiz?.depositEnabled === false || depPct <= 0 || effectivePrice <= 0
                ? 0
                : Math.max(0, Math.round((effectivePrice * depPct) / 100));
          return {
            id: extId,
            referenceCode: refCode,
            businessId: String(r.business_external_id),
            businessSlug: String(r.business_slug),
            businessName: String(r.business_name),
            serviceId: String(r.service_external_id),
            serviceTitle: String(r.service_title_snapshot),
            specialistId: String(r.specialist_external_id),
            specialistName: String(r.specialist_name_snapshot),
            customerName: String(r.customer_name),
            customerPhone: String(r.customer_phone || ''),
            customerPhoneMasked: String(r.customer_phone_masked || r.customer_phone || ''),
            dateJalali: String(r.date_jalali),
            timeSlot: String(r.time_slot_label),
            durationMinutes: Number(r.duration_minutes_snapshot),
            priceToman: effectivePrice,
            depositPaidToman: exactDeposit,
            paymentMethod: savedMeta.paymentMethod,
            paymentTrackingCode: savedMeta.paymentTrackingCode,
            refundedToWalletToman: savedMeta.refundedToWalletToman,
            cancellationPenaltyToman: savedMeta.cancellationPenaltyToman,
            cancelledByRole: savedMeta.cancelledByRole,
            cancelledAtJalali: savedMeta.cancelledAtJalali,
            ...(savedMeta.inPersonSettled === true
              ? { inPersonSettled: true }
              : {}),
            ...(typeof savedMeta.inPersonSettledAmountToman === 'number'
              ? {
                  inPersonSettledAmountToman:
                    savedMeta.inPersonSettledAmountToman,
                }
              : {}),
            ...(savedMeta.inPersonSettledAtJalali
              ? { inPersonSettledAtJalali: savedMeta.inPersonSettledAtJalali }
              : {}),
            status: String(r.status),
            notes: r.notes ? String(r.notes) : undefined,
          };
        });
      } catch {
        // ignore fallback
      }

      const safePaymentConfig = authUser.isPlatformAdmin
        ? syncedPaymentConfig
        : syncedPaymentConfig
          ? {
              mode: syncedPaymentConfig.mode,
              platformCommissionPercent:
                syncedPaymentConfig.platformCommissionPercent,
              depositPercent: syncedPaymentConfig.depositPercent,
              customerServiceFeeToman:
                syncedPaymentConfig.customerServiceFeeToman,
            }
          : undefined;

      res.status(200).json({
        ok: true,
        mode: 'real',
        registeredUsers: authUser.isPlatformAdmin ? result.registeredUsers : [],
        businesses: syncedBusinesses,
        services: syncedServices,
        specialists: syncedSpecialists,
        appointments: syncedAppointments,
        settlementRequests: authUser.isPlatformAdmin
          ? syncedSettlementRequests
          : (syncedSettlementRequests || []).filter((sr) =>
              userOwnsBusiness(authUser, [String(sr.businessId || '')])
            ),
        paymentConfig: safePaymentConfig,
        platformBusinessNotices: syncedNotices,
        paymentOrders: authUser.isPlatformAdmin
          ? syncedPaymentOrders
          : (syncedPaymentOrders || []).filter((po) =>
              userOwnsBusiness(authUser, [String(po.businessId || '')])
            ),
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۱۶-الف. وضعیت مشترک پلتفرم در پایگاه داده (درخواست‌های تسویه، تنظیمات کارمزد و اطلاعیه‌های کسب‌وکارها)
   * GET /api/v1/platform/shared-state
   * POST /api/v1/platform/shared-state
   */
  router.get('/platform/shared-state', requireAuth, async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock' || !pool) {
      res.status(200).json({ ok: true, mode: 'mock', data: {} });
      return;
    }
    try {
      const data = await getSharedPlatformState(pool);
      const authUser = req.authUser!;
      if (authUser.isPlatformAdmin) {
        res.status(200).json({ ok: true, mode: 'real', data });
        return;
      }
      res.status(200).json({
        ok: true,
        mode: 'real',
        data: {
          settlementRequests: (data.settlementRequests || []).filter((sr) =>
            userOwnsBusiness(authUser, [String(sr.businessId || '')])
          ),
          paymentConfig: data.paymentConfig
            ? {
                mode: data.paymentConfig.mode,
                platformCommissionPercent:
                  data.paymentConfig.platformCommissionPercent,
                depositPercent: data.paymentConfig.depositPercent,
                customerServiceFeeToman:
                  data.paymentConfig.customerServiceFeeToman,
              }
            : undefined,
          platformBusinessNotices: data.platformBusinessNotices,
          paymentOrders: (data.paymentOrders || []).filter((po) =>
            userOwnsBusiness(authUser, [String(po.businessId || '')])
          ),
          referralRedemptions: (data.referralRedemptions || []).filter((rr) =>
            userOwnsBusiness(authUser, [
              String(rr.referredBusinessId || ''),
              String(rr.referrerEntityId || ''),
            ])
          ),
          referralSettings: data.referralSettings,
        },
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.post('/platform/shared-state', requireAuth, async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock' || !pool) {
      res.status(200).json({ ok: true, mode: 'mock', data: req.body || {} });
      return;
    }
    try {
      const authUser = req.authUser!;
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        settlementRequests?: Array<Record<string, unknown>>;
        paymentConfig?: Record<string, unknown>;
        platformBusinessNotices?: Array<Record<string, unknown>>;
        paymentOrders?: Array<Record<string, unknown>>;
        referralRedemptions?: Array<Record<string, unknown>>;
      };

      if (
        !authUser.isPlatformAdmin &&
        (body.paymentConfig !== undefined ||
          body.platformBusinessNotices !== undefined)
      ) {
        res.status(403).json({
          ok: false,
          mode: 'real',
          errorCode: 'ADMIN_ACCESS_DENIED',
          message: 'تغییر تنظیمات مالی پلتفرم و اطلاعیه‌های سراسری فقط توسط مدیر کل مجاز است.',
        });
        return;
      }

      if (
        !authUser.isPlatformAdmin &&
        authUser.businessMemberships.length === 0
      ) {
        res.status(403).json({
          ok: false,
          mode: 'real',
          errorCode: 'BUSINESS_ACCESS_DENIED',
          message: 'شما مجوز ثبت تغییرات در این بخش را ندارید.',
        });
        return;
      }

      await saveSharedPlatformStateInDb(pool, {
        settlementRequests: Array.isArray(body.settlementRequests)
          ? authUser.isPlatformAdmin
            ? body.settlementRequests
            : body.settlementRequests.filter((sr) =>
                userOwnsBusiness(authUser, [String(sr.businessId || '')])
              )
          : undefined,
        paymentConfig:
          authUser.isPlatformAdmin &&
          body.paymentConfig &&
          typeof body.paymentConfig === 'object'
            ? body.paymentConfig
            : undefined,
        platformBusinessNotices:
          authUser.isPlatformAdmin &&
          Array.isArray(body.platformBusinessNotices)
            ? body.platformBusinessNotices
            : undefined,
        paymentOrders: Array.isArray(body.paymentOrders)
          ? authUser.isPlatformAdmin
            ? body.paymentOrders
            : body.paymentOrders.filter((po) =>
                userOwnsBusiness(authUser, [String(po.businessId || '')])
              )
          : undefined,
        referralRedemptions:
          authUser.isPlatformAdmin && Array.isArray(body.referralRedemptions)
            ? body.referralRedemptions
            : undefined,
      });

      // همگام‌سازی خودکار اعلان سفارش معلق یا خرید افزونه دوره‌ها برای مدیر کل در دیتابیس
      if (Array.isArray(body.paymentOrders)) {
        const submittedNotifiableOrders = body.paymentOrders.filter(
          (po) =>
            po &&
            typeof po === 'object' &&
            (String(po.status || '').toUpperCase() === 'PENDING' ||
              String(po.itemType || '') === 'WORKSHOPS_ADDON') &&
            (authUser.isPlatformAdmin ||
              userOwnsBusiness(authUser, [String(po.businessId || '')]))
        );
        for (const po of submittedNotifiableOrders) {
          const orderId = String(po.id || '').trim();
          if (!orderId) continue;
          const isWorkshops = String(po.itemType || '') === 'WORKSHOPS_ADDON';
          const isApproved = String(po.status || '').toUpperCase() === 'APPROVED';
          const bizName = String(po.businessName || 'کسب‌وکار تایم تو');
          const itemTitle = String(po.itemTitle || 'سفارش سرویس تایم تو');
          const amountToman = Math.max(0, Number(po.amountToman) || 0);
          const trackingCode = String(po.trackingCode || orderId);
          const notifItem = {
            id: `notif-ord-${orderId}`,
            type: 'NEW_PAYMENT_ORDER',
            title: isWorkshops
              ? isApproved
                ? `خرید و فعال‌سازی افزونه دوره‌ها: ${bizName}`
                : `پرداخت افزونه دوره‌ها و ورکشاپ‌ها: ${bizName}`
              : `سفارش مالی جدید: ${itemTitle}`,
            message: isWorkshops
              ? isApproved
                ? `کسب‌وکار «${bizName}» افزونه دوره‌ها و ورکشاپ‌ها را به مبلغ ${amountToman.toLocaleString('fa-IR')} تومان خریداری کرد (کد رهگیری: ${trackingCode}) و افزونه به‌صورت آنی فعال شد.`
                : `کسب‌وکار «${bizName}» مبلغ ${amountToman.toLocaleString('fa-IR')} تومان برای فعال‌سازی بخش دوره‌ها و ورکشاپ‌ها پرداخت کرد (رهگیری: ${trackingCode}).`
              : `کسب‌وکار «${bizName}» سفارش «${itemTitle}» به مبلغ ${amountToman.toLocaleString('fa-IR')} تومان ثبت کرد.`,
            businessId: String(po.businessId || ''),
            businessName: bizName,
            ownerName: bizName,
            ownerPhone: authUser.phone || '',
            city: '',
            amountToman,
            orderId,
            createdAtJalali: String(po.createdAtJalali || 'امروز'),
            isRead: false,
          };
          await pool
            .query(
              `
              INSERT INTO platform_kv_store (key, value_json, updated_at)
              VALUES ('admin_notifications', jsonb_build_array($1::jsonb), NOW())
              ON CONFLICT (key) DO UPDATE
              SET value_json = CASE
                WHEN EXISTS (
                  SELECT 1 FROM jsonb_array_elements(COALESCE(platform_kv_store.value_json, '[]'::jsonb)) elem
                  WHERE elem->>'orderId' = $2 OR elem->>'id' = $3
                ) THEN platform_kv_store.value_json
                ELSE jsonb_build_array($1::jsonb) || COALESCE(platform_kv_store.value_json, '[]'::jsonb)
              END,
              updated_at = NOW()
              `,
              [JSON.stringify(notifItem), orderId, notifItem.id]
            )
            .catch(() => {});
        }
      }

      const data = await getSharedPlatformState(pool);
      res.status(200).json({ ok: true, mode: 'real', data });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۱۷. ویرایش یا حذف کاربر در پنل مدیریت کل پلتفرم (/admin/users) با ماندگاری در PostgreSQL
   */
  router.patch(
    '/admin/users/:phone',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', users: [] });
      return;
    }
    if (!pool) return;

    try {
      const users = await updateAdminUserInDb(pool, req.params.phone, req.body ?? {});
      res.status(200).json({
        ok: true,
        mode: 'real',
        users,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.delete(
    '/admin/users/:phone',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', users: [] });
      return;
    }
    if (!pool) return;

    try {
      const users = await deleteAdminUserInDb(pool, req.params.phone);
      res.status(200).json({
        ok: true,
        mode: 'real',
        users,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ۱۸. درگاه پرداخت اینترنتی زیبال (Zibal) — ایجاد تراکنش، ذخیره مرچنت و تایید پرداخت
   * GET  /api/v1/payments/zibal/config
   * POST /api/v1/payments/zibal/config
   * POST /api/v1/payments/zibal/request
   * POST /api/v1/payments/zibal/verify
   */
  const zibalConfigFilePath = path.resolve(
    process.cwd(),
    'zibal-gateway-config.json'
  );
  const readPersistedZibalMerchant = (): string => {
    try {
      if (fs.existsSync(zibalConfigFilePath)) {
        const raw = fs.readFileSync(zibalConfigFilePath, 'utf-8');
        const parsed = JSON.parse(raw) as { merchantId?: string };
        if (parsed?.merchantId && parsed.merchantId.trim()) {
          return parsed.merchantId.trim();
        }
      }
    } catch {
      // ignore file read error
    }
    return '';
  };

  let runtimeZibalMerchantId =
    readPersistedZibalMerchant() ||
    process.env.ZIBAL_MERCHANT_ID?.trim() ||
    process.env.PAYMENT_MERCHANT_ID?.trim() ||
    '';

  const resolveLiveZibalMerchant = (): string => {
    const candidate =
      runtimeZibalMerchantId ||
      process.env.ZIBAL_MERCHANT_ID?.trim() ||
      process.env.PAYMENT_MERCHANT_ID?.trim() ||
      '';
    if (!candidate || candidate.toLowerCase() === 'zibal') {
      return '';
    }
    return candidate;
  };

  router.get('/payments/zibal/config', (_req: Request, res: Response) => {
    const liveMerchant = resolveLiveZibalMerchant();
    const isCustom = Boolean(liveMerchant);
    res.status(200).json({
      ok: true,
      provider: 'zibal',
      merchantId: isCustom
        ? `${liveMerchant.slice(0, 4)}****${liveMerchant.slice(-4)}`
        : '',
      isCustomMerchant: isCustom,
    });
  });

  router.get(
    '/payments/zibal/server-ip',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (_req: Request, res: Response) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          const ipRes = await fetch('https://api.ipify.org?format=json', {
            signal: controller.signal,
          });
          const data = (await ipRes.json()) as { ip?: string };
          res.status(200).json({
            ok: true,
            outgoingIp: data?.ip || '',
            domainIp: '185.208.181.150',
          });
        } finally {
          clearTimeout(timeout);
        }
      } catch {
        res.status(200).json({
          ok: true,
          outgoingIp: '',
          domainIp: '185.208.181.150',
        });
      }
    }
  );

  router.post(
    '/payments/zibal/config',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    (req: Request, res: Response) => {
      const incoming = String(req.body?.merchantId || '').trim();
      runtimeZibalMerchantId = incoming;
      try {
        fs.writeFileSync(
          zibalConfigFilePath,
          JSON.stringify(
            { merchantId: incoming, updatedAt: new Date().toISOString() },
            null,
            2
          ),
          'utf-8'
        );
      } catch {
        // ignore write error
      }
      res.status(200).json({
        ok: true,
        provider: 'zibal',
        merchantId: runtimeZibalMerchantId || 'zibal',
        isCustomMerchant: Boolean(
          runtimeZibalMerchantId && runtimeZibalMerchantId !== 'zibal'
        ),
      });
    }
  );

  interface ZibalStoredOrder {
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
    businessId: string;
    businessSlug: string;
    businessName: string;
    amountToman: number;
    customerPhone: string;
    customerName: string;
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

  const isZibalTestEnv = (customEnv ?? loadServerEnv()).nodeEnv === 'test';
  const zibalOrdersFilePath = path.resolve(
    process.cwd(),
    'zibal-gateway-orders.json'
  );
  const zibalOrdersMap = new Map<string, ZibalStoredOrder>();
  if (!isZibalTestEnv) {
    try {
      if (fs.existsSync(zibalOrdersFilePath)) {
        const parsed = JSON.parse(
          fs.readFileSync(zibalOrdersFilePath, 'utf-8')
        ) as ZibalStoredOrder[];
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && item.trackId) {
              zibalOrdersMap.set(`track:${item.trackId}`, item);
            }
            if (item && item.orderId) {
              zibalOrdersMap.set(`order:${item.orderId}`, item);
            }
          }
        }
      }
    } catch {
      // ignore read error
    }
  }

  const persistZibalOrders = () => {
    if (isZibalTestEnv) return;
    try {
      const uniqueByOrder = new Map<string, ZibalStoredOrder>();
      for (const val of zibalOrdersMap.values()) {
        if (val?.orderId) uniqueByOrder.set(val.orderId, val);
      }
      const list = Array.from(uniqueByOrder.values()).slice(-400);
      fs.writeFileSync(
        zibalOrdersFilePath,
        JSON.stringify(list, null, 2),
        'utf-8'
      );
    } catch {
      // ignore write error
    }
  };

  const resolveActivePoolForZibal = () => {
    const config = customEnv ?? loadServerEnv();
    return customPool ?? (config.dataMode === 'real' ? getOrCreatePool(config) : null);
  };

  const findZibalOrderByTrackOrOrder = async (
    trackId: string,
    orderId?: string
  ): Promise<ZibalStoredOrder | undefined> => {
    const memFound =
      zibalOrdersMap.get(`track:${trackId}`) ||
      (orderId ? zibalOrdersMap.get(`order:${orderId}`) : undefined);
    if (memFound) return memFound;

    const dbPool = resolveActivePoolForZibal();
    if (!dbPool) return undefined;
    const dbOrders = await getZibalOrdersFromDb(dbPool);
    for (const raw of dbOrders) {
      const item = raw as unknown as ZibalStoredOrder;
      if (item?.trackId) zibalOrdersMap.set(`track:${item.trackId}`, item);
      if (item?.orderId) zibalOrdersMap.set(`order:${item.orderId}`, item);
    }
    return (
      zibalOrdersMap.get(`track:${trackId}`) ||
      (orderId ? zibalOrdersMap.get(`order:${orderId}`) : undefined)
    );
  };

  const persistVerifiedZibalBooking = async (
    storedOrder: ZibalStoredOrder,
    refNumStr: string,
    trackId: string
  ): Promise<{
    persisted: boolean;
    appointment?: AppointmentItem;
    ownerSmsSent: boolean;
    customerSmsSent: boolean;
    errorMessage?: string;
  }> => {
    if (storedOrder.purpose !== 'booking') {
      return { persisted: false, ownerSmsSent: false, customerSmsSent: false };
    }
    const draftObj =
      storedOrder.bookingDraft && typeof storedOrder.bookingDraft === 'object'
        ? storedOrder.bookingDraft
        : {};
    const draftDeposit =
      typeof draftObj.depositAmountToman === 'number' &&
      draftObj.depositAmountToman >= 0
        ? draftObj.depositAmountToman
        : undefined;
    const draftPrice =
      typeof draftObj.servicePriceToman === 'number'
        ? draftObj.servicePriceToman
        : typeof draftObj.priceToman === 'number'
          ? draftObj.priceToman
          : undefined;

    try {
      const dispatchRes = await dispatchBookingSmsAndWalletCredit({
        businessId:
          storedOrder.businessId ||
          (typeof draftObj.businessId === 'string'
            ? draftObj.businessId
            : undefined),
        businessSlug:
          storedOrder.businessSlug ||
          (typeof draftObj.businessSlug === 'string'
            ? draftObj.businessSlug
            : undefined),
        businessName:
          storedOrder.businessName ||
          (typeof draftObj.businessName === 'string'
            ? draftObj.businessName
            : undefined),
        ownerPhone:
          typeof draftObj.ownerPhone === 'string'
            ? draftObj.ownerPhone
            : undefined,
        customerName:
          storedOrder.customerName ||
          (typeof draftObj.customerName === 'string'
            ? draftObj.customerName
            : undefined),
        customerPhone:
          storedOrder.customerPhone ||
          (typeof draftObj.customerPhone === 'string'
            ? draftObj.customerPhone
            : undefined),
        serviceId:
          typeof draftObj.serviceId === 'string' ? draftObj.serviceId : undefined,
        serviceTitle:
          typeof draftObj.serviceTitle === 'string'
            ? draftObj.serviceTitle
            : undefined,
        specialistId:
          typeof draftObj.specialistId === 'string'
            ? draftObj.specialistId
            : undefined,
        priceToman: draftPrice,
        durationMinutes:
          typeof draftObj.durationMinutes === 'number'
            ? draftObj.durationMinutes
            : undefined,
        dateJalali:
          typeof draftObj.dateJalali === 'string'
            ? draftObj.dateJalali
            : undefined,
        timeSlot:
          typeof draftObj.timeSlot === 'string' ? draftObj.timeSlot : undefined,
        referenceCode: `ZB-${refNumStr}`,
        depositPaidToman: draftDeposit ?? storedOrder.amountToman,
        paymentMethod: 'GATEWAY',
        paymentTrackingCode: refNumStr,
        zibalTrackId: trackId,
        dedupKey: `zibal:${trackId}`,
        skipSmsIfAlreadyExisted: true,
        skipOwnerSms: Boolean(storedOrder.ownerSmsSent),
      });
      const persisted = Boolean(dispatchRes.ensureResult?.persisted);
      return {
        persisted,
        appointment: dispatchRes.ensureResult?.appointment,
        ownerSmsSent: Boolean(dispatchRes.ownerSmsSent),
        customerSmsSent: Boolean(dispatchRes.customerSmsSent),
        errorMessage: persisted
          ? undefined
          : 'ثبت نوبت در پایگاه داده تکمیل نشد (ممکن است اطلاعات کسب‌وکار یا زمان ناقص باشد).',
      };
    } catch (err) {
      const pgCode =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const rawMsg = err instanceof Error ? err.message : '';
      const isSlotConflict =
        pgCode === '23P01' ||
        rawMsg.includes('APPOINTMENT_OVERLAP_CONFLICT') ||
        rawMsg.includes('SLOT_TEMPORARILY_HELD');
      if (isSlotConflict) {
        const refundPool = resolveActivePoolForZibal();
        const refundPhone =
          storedOrder.customerPhone ||
          (typeof draftObj.customerPhone === 'string'
            ? draftObj.customerPhone
            : '');
        const refundAmount = draftDeposit ?? storedOrder.amountToman ?? 0;
        if (refundPool && refundPhone && refundAmount > 0) {
          try {
            await refundBookingConflictToWalletInDb(refundPool, {
              customerPhone: refundPhone,
              customerName:
                storedOrder.customerName ||
                (typeof draftObj.customerName === 'string'
                  ? draftObj.customerName
                  : undefined),
              amountToman: refundAmount,
              trackingCode: trackId || refNumStr,
              businessName:
                storedOrder.businessName ||
                (typeof draftObj.businessName === 'string'
                  ? draftObj.businessName
                  : undefined),
              dateJalali:
                typeof draftObj.dateJalali === 'string'
                  ? draftObj.dateJalali
                  : undefined,
              timeSlot:
                typeof draftObj.timeSlot === 'string'
                  ? draftObj.timeSlot
                  : undefined,
            });
            return {
              persisted: false,
              ownerSmsSent: false,
              customerSmsSent: false,
              errorMessage:
                'متأسفانه این ساعت لحظه‌ای پیش پر شد؛ مبلغ بیعانه بدون کسر کارمزد به کیف پول شما واریز شد تا ساعت دیگری را انتخاب کنید.',
            };
          } catch {
            // fall through to generic error message
          }
        }
      }
      return {
        persisted: false,
        ownerSmsSent: false,
        customerSmsSent: false,
        errorMessage:
          err instanceof Error ? err.message : 'خطا در ثبت نهایی نوبت پس از تایید زیبال',
      };
    }
  };

  const persistVerifiedZibalBusinessOrder = async (
    storedOrder: ZibalStoredOrder,
    refNumStr: string,
    trackId: string
  ): Promise<{ fulfilled: boolean; alreadyFulfilled: boolean }> => {
    if (
      storedOrder.purpose !== 'sms_pack' &&
      storedOrder.purpose !== 'subscription_plan' &&
      storedOrder.purpose !== 'ad_package' &&
      storedOrder.purpose !== 'workshops_addon'
    ) {
      return { fulfilled: false, alreadyFulfilled: false };
    }
    const dbPool = resolveActivePoolForZibal();
    if (!dbPool) return { fulfilled: false, alreadyFulfilled: false };
    const result = await fulfillVerifiedZibalBusinessOrderInDb(dbPool, {
      orderId: storedOrder.orderId,
      trackId,
      refNumber: refNumStr,
      purpose: storedOrder.purpose,
      businessId: storedOrder.businessId,
      businessSlug: storedOrder.businessSlug,
      businessName: storedOrder.businessName,
      amountToman: storedOrder.amountToman,
      orderPayload: storedOrder.orderPayload,
    });
    return {
      fulfilled: result.fulfilled,
      alreadyFulfilled: result.alreadyFulfilled,
    };
  };

  router.post('/payments/zibal/request', async (req: Request, res: Response) => {
    try {
      // فقط اتصال واقعی به درگاه زیبال با کلید مرچنت ثبت‌شده در سرور؛ در صورت نبود کلید، خطای شفاف برگردانده می‌شود
      const preferredMerchant = resolveLiveZibalMerchant();
      if (!preferredMerchant) {
        res.status(400).json({
          ok: false,
          provider: 'zibal',
          errorCode: 'ZIBAL_MERCHANT_NOT_CONFIGURED',
          trackId: null,
          paymentUrl: null,
          message:
            'کلید مرچنت واقعی درگاه زیبال در تنظیمات سامانه ثبت نشده است. لطفاً ابتدا کلید مرچنت زیبال را در پنل مدیریت کل یا متغیر محیطی ZIBAL_MERCHANT_ID تنظیم کنید.',
        });
        return;
      }

      const requestedPurpose = String(req.body?.purpose || '').trim();
      const resolvedPurpose: ZibalStoredOrder['purpose'] =
        requestedPurpose === 'wallet_topup' ||
        requestedPurpose === 'sms_pack' ||
        requestedPurpose === 'subscription_plan' ||
        requestedPurpose === 'ad_package' ||
        requestedPurpose === 'workshops_addon' ||
        requestedPurpose === 'workshop_registration' ||
        requestedPurpose === 'workshop_installment'
          ? requestedPurpose
          : 'booking';

      let effectiveAmountToman = Math.max(1000, Number(req.body?.amountToman) || 0);
      let effectiveOrderPayload: Record<string, unknown> | undefined =
        req.body?.orderPayload && typeof req.body.orderPayload === 'object'
          ? { ...(req.body.orderPayload as Record<string, unknown>) }
          : undefined;

      const requestedBusinessId = String(req.body?.businessId || '').trim();
      const requestedBusinessSlug = String(req.body?.businessSlug || '').trim();
      const dbPoolForPricing = resolveActivePoolForZibal();

      if (
        resolvedPurpose === 'booking' &&
        dbPoolForPricing &&
        req.body?.bookingDraft &&
        typeof req.body.bookingDraft === 'object'
      ) {
        const draftCheck = req.body.bookingDraft as Record<string, unknown>;
        try {
          await assertSlotNotBlockedByTimeBlockerInDb(dbPoolForPricing, {
            businessId:
              (typeof draftCheck.businessId === 'string'
                ? draftCheck.businessId
                : '') || requestedBusinessId,
            businessSlug:
              (typeof draftCheck.businessSlug === 'string'
                ? draftCheck.businessSlug
                : '') || requestedBusinessSlug,
            dateJalali:
              typeof draftCheck.dateJalali === 'string'
                ? draftCheck.dateJalali
                : undefined,
            timeSlot:
              typeof draftCheck.timeSlot === 'string'
                ? draftCheck.timeSlot
                : undefined,
            durationMinutes:
              typeof draftCheck.durationMinutes === 'number'
                ? draftCheck.durationMinutes
                : Number(draftCheck.durationMinutes) || undefined,
            serviceId:
              typeof draftCheck.serviceId === 'string'
                ? draftCheck.serviceId
                : undefined,
            serviceIds: Array.isArray(draftCheck.serviceIds)
              ? draftCheck.serviceIds
                  .map((s) => String(s || '').trim())
                  .filter(Boolean)
              : undefined,
          });
        } catch (blockErr) {
          if (
            blockErr instanceof Error &&
            blockErr.message === 'TIME_SLOT_BLOCKED_BY_SALON'
          ) {
            res.status(400).json({
              ok: false,
              provider: 'zibal',
              errorCode: 'TIME_SLOT_BLOCKED_BY_SALON',
              trackId: null,
              paymentUrl: null,
              message:
                'این بازه زمانی توسط سالن بسته شده است و امکان رزرو در آن وجود ندارد.',
            });
            return;
          }
        }
      }

      if (resolvedPurpose === 'subscription_plan' && dbPoolForPricing) {
        const verifiedPricing = await resolveSubscriptionCheckoutPricingInDb(
          dbPoolForPricing,
          {
            businessId: requestedBusinessId,
            businessSlug: requestedBusinessSlug,
            targetPlanId:
              typeof effectiveOrderPayload?.targetPlanId === 'string'
                ? effectiveOrderPayload.targetPlanId
                : undefined,
            itemId:
              typeof effectiveOrderPayload?.itemId === 'string'
                ? effectiveOrderPayload.itemId
                : undefined,
            requestedReferralCode:
              typeof effectiveOrderPayload?.referralCode === 'string'
                ? effectiveOrderPayload.referralCode
                : undefined,
            currentUserPhone:
              req.authUser?.phone ||
              (typeof req.body?.mobile === 'string' ? req.body.mobile : undefined),
          }
        );
        effectiveAmountToman = verifiedPricing.canonicalAmountToman;
        effectiveOrderPayload = {
          ...(effectiveOrderPayload || {}),
          itemType: 'PLAN',
          targetPlanId: verifiedPricing.targetPlanId,
          planIncludedSms: verifiedPricing.planIncludedSms,
          packageTitle: verifiedPricing.canonicalPlanTitle,
          originalAmountToman: verifiedPricing.hasDiscount
            ? verifiedPricing.originalAmountToman
            : undefined,
          referralCode: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.code
            : undefined,
          referralDiscountToman: verifiedPricing.hasDiscount
            ? verifiedPricing.discountAmountToman
            : undefined,
          referrerName: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.referrerName
            : undefined,
          referrerType: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.referrerType
            : undefined,
          referrerEntityId: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.referrerEntityId
            : undefined,
          referrerPhone: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.referrerPhone
            : undefined,
          sourceType: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.sourceType
            : undefined,
          promoCodeId: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.promoCodeId
            : undefined,
          promoTitle: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.promoTitle
            : undefined,
          discountType: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.discountType
            : undefined,
          discountValue: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.discountValue
            : undefined,
          commissionType: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.commissionType
            : undefined,
          commissionValue: verifiedPricing.hasDiscount
            ? verifiedPricing.verifiedOwner?.commissionValue
            : undefined,
        };

        // تخفیف ۱۰۰ درصدی معتبر (مبلغ ۰ تومان): فعال‌سازی فوری بدون ارسال به درگاه بانکی فقط برای مالک احرازشده کسب‌وکار یا مدیر کل
        if (effectiveAmountToman <= 0) {
          let activeActor = req.authUser ?? null;
          if (!activeActor && dbPoolForPricing) {
            const rawToken = extractSessionTokenFromRequest(req);
            if (rawToken) {
              try {
                const cfg = customEnv ?? loadServerEnv();
                const sessionSecret =
                  cfg.sessionSecret ?? resolveSessionSecret(process.env);
                const verifiedToken = verifySignedSessionToken(
                  rawToken,
                  sessionSecret
                );
                if (verifiedToken) {
                  const lookup = await resolveAuthenticatedSessionFromDb(
                    dbPoolForPricing,
                    verifiedToken.sessionId,
                    verifiedToken.tokenHash
                  );
                  if (lookup.status === 'ACTIVE') {
                    activeActor = lookup.user;
                  }
                }
              } catch {
                activeActor = null;
              }
            }
          }
          if (!activeActor) {
            res.status(401).json({
              ok: false,
              provider: 'zibal',
              errorCode: 'AUTH_REQUIRED',
              trackId: null,
              paymentUrl: null,
              message: 'برای فعال‌سازی اشتراک رایگان با کد تخفیف ۱۰۰٪ لطفاً ابتدا وارد حساب کاربری خود شوید.',
            });
            return;
          }
          const canActivateFree =
            activeActor.isPlatformAdmin ||
            userOwnsBusiness(activeActor, [
              requestedBusinessId,
              requestedBusinessSlug,
            ]);
          if (!canActivateFree) {
            res.status(403).json({
              ok: false,
              provider: 'zibal',
              errorCode: 'BUSINESS_ACCESS_DENIED',
              trackId: null,
              paymentUrl: null,
              message: 'شما مجوز فعال‌سازی اشتراک برای این کسب‌وکار را ندارید.',
            });
            return;
          }
          const freeOrderId = String(
            req.body?.orderId || `FREE-PL-${Date.now()}`
          ).trim();
          const freeRef = `FREE-${freeOrderId}`;
          const fulfillRes = await fulfillVerifiedZibalBusinessOrderInDb(
            dbPoolForPricing,
            {
              orderId: freeOrderId,
              trackId: freeRef,
              refNumber: freeRef,
              purpose: 'subscription_plan',
              businessId: requestedBusinessId,
              businessSlug: requestedBusinessSlug,
              businessName: String(req.body?.businessName || '').trim(),
              amountToman: 0,
              orderPayload: effectiveOrderPayload,
            }
          );
          if (!fulfillRes.fulfilled) {
            res.status(400).json({
              ok: false,
              provider: 'zibal',
              errorCode: 'FREE_ACTIVATION_FAILED',
              trackId: null,
              paymentUrl: null,
              message: 'فعال‌سازی اشتراک با کد تخفیف ۱۰۰٪ انجام نشد. لطفاً دوباره تلاش کنید.',
            });
            return;
          }
          res.status(200).json({
            ok: true,
            provider: 'promo_free',
            freeActivated: true,
            verified: true,
            businessOrderFulfilled: true,
            trackId: freeRef,
            refNumber: freeRef,
            paymentUrl: null,
            orderId: freeOrderId,
            message: `«${verifiedPricing.canonicalPlanTitle}» با کد تخفیف ۱۰۰ درصدی به‌صورت رایگان فعال شد.`,
          });
          return;
        }
      } else if (resolvedPurpose === 'sms_pack') {
        // قیمت‌گذاری و تعداد رسمی بسته‌های پیامک صرفاً از کاتالوگ سرور خوانده می‌شود تا امکان دستکاری قیمت/تعداد از کلاینت وجود نداشته باشد
        const canonicalSmsPkg = resolveCanonicalSmsPackage({
          itemId:
            typeof effectiveOrderPayload?.itemId === 'string'
              ? effectiveOrderPayload.itemId
              : undefined,
          smsCount:
            typeof effectiveOrderPayload?.smsCount === 'number'
              ? effectiveOrderPayload.smsCount
              : Number(effectiveOrderPayload?.smsCount) || undefined,
        });
        effectiveAmountToman = canonicalSmsPkg.priceToman;
        effectiveOrderPayload = {
          ...(effectiveOrderPayload || {}),
          itemType: 'SMS_PACK',
          itemId: canonicalSmsPkg.id,
          smsCount: canonicalSmsPkg.smsCount,
          packageTitle: canonicalSmsPkg.title,
        };
      } else if (resolvedPurpose === 'ad_package') {
        const rawPlacement = String(
          effectiveOrderPayload?.adPlacement || 'SEARCH_TOP'
        ).toUpperCase();
        const canonicalPlacement:
          | 'SEARCH_TOP'
          | 'HOME_BANNER'
          | 'HERO_SPOTLIGHT' =
          rawPlacement === 'HOME_BANNER' || rawPlacement === 'HERO_SPOTLIGHT'
            ? rawPlacement
            : 'SEARCH_TOP';
        const rawDuration = Number(effectiveOrderPayload?.durationDays) || 7;
        const canonicalDurationDays: 7 | 14 = rawDuration <= 7 ? 7 : 14;
        let serverAdDiscountPercent = 0;
        if (dbPoolForPricing && (requestedBusinessId || requestedBusinessSlug)) {
          try {
            const bizRes = await dbPoolForPricing.query(
              `
              SELECT b.id::text AS id, b.slug, b.name, b.subscription_plan, b.subscription_status, m.extra_json
              FROM businesses b
              LEFT JOIN business_meta_ext m ON m.business_id = b.id
              WHERE ($1 <> '' AND (b.id::text = $1 OR b.legacy_demo_id = $1))
                 OR ($2 <> '' AND b.slug = $2)
              LIMIT 1
              `,
              [requestedBusinessId, requestedBusinessSlug]
            );
            const row = bizRes.rows[0];
            if (row) {
              const extra =
                row.extra_json &&
                typeof row.extra_json === 'object' &&
                !Array.isArray(row.extra_json)
                  ? (row.extra_json as Record<string, unknown>)
                  : {};
              const subStatusRaw = String(
                extra.subscriptionStatus || row.subscription_status || 'TRIAL'
              ).toUpperCase();
              const subStatus =
                subStatusRaw === 'ACTIVE'
                  ? SubscriptionStatus.Active
                  : subStatusRaw === 'EXPIRED'
                    ? SubscriptionStatus.Expired
                    : SubscriptionStatus.Trial;
              const quota = resolveBusinessSubscriptionQuotaStatus({
                business: {
                  id: String(row.id),
                  slug: String(row.slug || ''),
                  name: String(row.name || ''),
                  subscriptionPlan: String(
                    (typeof extra.subscriptionPlan === 'string' && extra.subscriptionPlan) ||
                      row.subscription_plan ||
                      ''
                  ),
                  subscriptionStatus: subStatus,
                  isVipPartner: Boolean(extra.isVipPartner),
                  planExpiresAtMs:
                    typeof extra.planExpiresAtMs === 'number'
                      ? extra.planExpiresAtMs
                      : undefined,
                },
                appointments: [],
              });
              serverAdDiscountPercent = quota.adDiscountPercent;
            }
          } catch {
            serverAdDiscountPercent = 0;
          }
        }
        const canonicalAd = computeAdPackagePriceAndTitle({
          placementSlot: canonicalPlacement,
          durationDays: canonicalDurationDays,
          discountPercent: serverAdDiscountPercent,
        });
        effectiveAmountToman = Math.max(1000, canonicalAd.amountToman);
        effectiveOrderPayload = {
          ...(effectiveOrderPayload || {}),
          itemType: 'AD_PACKAGE',
          adPlacement: canonicalPlacement,
          durationDays: canonicalAd.normalizedDurationDays,
          packageTitle: `${canonicalAd.title} (${canonicalAd.normalizedDurationDays} روزه)`,
          originalAmountToman:
            canonicalAd.discountPercent > 0
              ? canonicalAd.originalAmountToman
              : undefined,
        };
      } else if (resolvedPurpose === 'workshops_addon') {
        effectiveAmountToman = WORKSHOPS_ADDON_MONTHLY_PRICE_TOMAN;
        effectiveOrderPayload = {
          ...(effectiveOrderPayload || {}),
          itemType: 'WORKSHOPS_ADDON',
          itemId: 'workshops-addon-monthly',
          durationDays: WORKSHOPS_ADDON_DURATION_DAYS,
          packageTitle: 'افزونه تخصصی دوره‌ها و ورکشاپ‌های آموزشی (ماهانه)',
        };
      } else if (resolvedPurpose === 'workshop_registration' && dbPoolForPricing) {
        const wsId =
          typeof effectiveOrderPayload?.workshopId === 'string'
            ? effectiveOrderPayload.workshopId.trim()
            : '';
        if (wsId) {
          const allWs = await getAllWorkshopsFromDb(dbPoolForPricing);
          const foundWs = allWs.find((w) => w.id === wsId);
          if (foundWs) {
            const allRegs = await getAllWorkshopRegistrationsFromDb(dbPoolForPricing);
            const cap = computeWorkshopCapacityStats(foundWs, allRegs);
            if (cap.isFull) {
              res.status(400).json({
                ok: false,
                provider: 'zibal',
                errorCode: 'WORKSHOP_CAPACITY_FULL',
                trackId: null,
                paymentUrl: null,
                message: 'ظرفیت این دوره آموزشی تکمیل شده است.',
              });
              return;
            }
            const pricing = getWorkshopPricingSummary(foundWs);
            if (pricing.payableNowToman > 0) {
              effectiveAmountToman = pricing.payableNowToman;
            }
            effectiveOrderPayload = {
              ...(effectiveOrderPayload || {}),
              paymentStatus: pricing.paymentStatusOnSuccess,
            };
          }
        }
      } else if (resolvedPurpose === 'workshop_installment' && dbPoolForPricing) {
        const regId =
          typeof effectiveOrderPayload?.registrationId === 'string'
            ? effectiveOrderPayload.registrationId.trim()
            : '';
        if (regId) {
          const { registration, workshop } =
            await getWorkshopRegistrationAndWorkshopByIdInDb(dbPoolForPricing, regId);
          if (!registration || !workshop) {
            res.status(404).json({
              ok: false,
              provider: 'zibal',
              errorCode: 'WORKSHOP_REGISTRATION_NOT_FOUND',
              trackId: null,
              paymentUrl: null,
              message: 'رکورد ثبت‌نام دوره یافت نشد.',
            });
            return;
          }
          const access = resolveWorkshopClassroomAccess({
            workshop,
            registration,
          });
          const reqInstNum =
            typeof effectiveOrderPayload?.installmentNumber === 'number'
              ? effectiveOrderPayload.installmentNumber
              : undefined;
          const targetInst =
            typeof reqInstNum === 'number'
              ? access.effectiveInstallments?.find(
                  (i) => i.installmentNumber === reqInstNum
                )
              : access.nextPendingInstallment;
          if (!targetInst || targetInst.status === 'PAID' || targetInst.amountToman <= 0) {
            res.status(400).json({
              ok: false,
              provider: 'zibal',
              errorCode: 'INVALID_INPUT_PAYLOAD',
              trackId: null,
              paymentUrl: null,
              message: 'قسط معوق یا در انتظار پرداختی برای این دوره یافت نشد.',
            });
            return;
          }
          effectiveAmountToman = targetInst.amountToman;
          effectiveOrderPayload = {
            ...(effectiveOrderPayload || {}),
            registrationId: registration.id,
            workshopId: workshop.id,
            installmentNumber: targetInst.installmentNumber,
          };
        }
      }

      const amountToman = effectiveAmountToman;
      const amountRial = amountToman * 10; // زیبال مبلغ را به ریال دریافت می‌کند
      const description =
        String(req.body?.description || 'پرداخت در پلتفرم تایم تو').trim();
      const orderId = String(
        req.body?.orderId || `ZBL-${Date.now()}`
      ).trim();
      const fallbackPath = requestedBusinessSlug
        ? `/me/book/${encodeURIComponent(requestedBusinessSlug)}?zibal_booking=1&orderId=${encodeURIComponent(orderId)}`
        : `/booking/confirm?zibal_booking=1&orderId=${encodeURIComponent(orderId)}`;
      const callbackUrl =
        String(req.body?.callbackUrl || '').trim() ||
        `${req.protocol}://${req.get('host')}${fallbackPath}`;
      const mobile = String(req.body?.mobile || '').trim() || undefined;

      const requestZibal = async (
        merchantToUse: string,
        cbUrlToUse: string
      ) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        try {
          const zibalRes = await fetch('https://gateway.zibal.ir/v1/request', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              merchant: merchantToUse,
              amount: amountRial,
              callbackUrl: cbUrlToUse,
              description,
              orderId,
              ...(mobile ? { mobile } : {}),
            }),
            signal: controller.signal,
          });
          return (await zibalRes.json()) as {
            trackId?: number | string;
            result?: number;
            message?: string;
          };
        } finally {
          clearTimeout(timeout);
        }
      };

      let data = await requestZibal(preferredMerchant, callbackUrl);

      // اگر مرچنت واقعی روی آدرس پیش‌نمایش به خاطر دامنه callbackUrl خطای 105/113 داد، با دامنه اصلی timeto24.ir و همان مرچنت واقعی تلاش شود
      if (!data || data.result !== 100 || !data.trackId) {
        try {
          const parsedCb = new URL(callbackUrl);
          if (parsedCb.hostname !== 'timeto24.ir') {
            const prodCallbackUrl = `https://timeto24.ir${parsedCb.pathname}${parsedCb.search}`;
            const retryProdDomain = await requestZibal(
              preferredMerchant,
              prodCallbackUrl
            );
            if (retryProdDomain?.result === 100 && retryProdDomain?.trackId) {
              data = retryProdDomain;
            }
          }
        } catch {
          // ignore URL parse error
        }
      }

      if (data?.result === 100 && data?.trackId) {
        const trackIdStr = String(data.trackId);
        const orderMeta: ZibalStoredOrder = {
          orderId,
          trackId: trackIdStr,
          purpose: resolvedPurpose,
          businessId: requestedBusinessId,
          businessSlug: requestedBusinessSlug,
          businessName: String(req.body?.businessName || '').trim(),
          amountToman,
          customerPhone: String(req.body?.customerPhone || mobile || '').trim(),
          customerName: String(req.body?.customerName || '').trim(),
          bookingDraft:
            req.body?.bookingDraft && typeof req.body.bookingDraft === 'object'
              ? (req.body.bookingDraft as Record<string, unknown>)
              : undefined,
          orderPayload: effectiveOrderPayload,
          createdAt: new Date().toISOString(),
        };
        zibalOrdersMap.set(`track:${trackIdStr}`, orderMeta);
        zibalOrdersMap.set(`order:${orderId}`, orderMeta);
        persistZibalOrders();
        const dbPool = resolveActivePoolForZibal();
        if (dbPool) {
          await upsertZibalOrderInDb(
            dbPool,
            orderMeta as unknown as Record<string, unknown>
          );
        }

        res.status(200).json({
          ok: true,
          provider: 'zibal',
          trackId: trackIdStr,
          paymentUrl: `https://gateway.zibal.ir/start/${trackIdStr}`,
          orderId,
          orderMeta,
          isSandbox: false,
          fallbackNotice: null,
        });
        return;
      }

      res.status(400).json({
        ok: false,
        provider: 'zibal',
        trackId: null,
        paymentUrl: null,
        orderId,
        zibalResult: data?.result ?? -1,
        message:
          data?.message ||
          'خطا در دریافت توکن پرداخت از درگاه زیبال. لطفاً کد مرچنت زیبال و تایید دامنه در پنل زیبال را بررسی کنید.',
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        provider: 'zibal',
        trackId: null,
        paymentUrl: null,
        message:
          err instanceof Error
            ? `خطا در ارتباط با سرور درگاه زیبال: ${err.message}`
            : 'خطا در اتصال به درگاه پرداخت اینترنتی زیبال (gateway.zibal.ir).',
      });
    }
  });

  router.post('/payments/zibal/verify', async (req: Request, res: Response) => {
    try {
      const preferredMerchant = resolveLiveZibalMerchant();
      if (!preferredMerchant) {
        res.status(400).json({
          ok: false,
          verified: false,
          errorCode: 'ZIBAL_MERCHANT_NOT_CONFIGURED',
          message:
            'کلید مرچنت واقعی درگاه زیبال تنظیم نشده است و امکان تایید تراکنش وجود ندارد.',
        });
        return;
      }

      const trackId = String(req.body?.trackId || '').trim();
      const orderId = String(req.body?.orderId || '').trim();
      if (!trackId) {
        res.status(400).json({
          ok: false,
          message: 'کد رهگیری زیبال (trackId) ارسال نشده است.',
        });
        return;
      }

      let storedOrder = await findZibalOrderByTrackOrOrder(trackId, orderId);
      const dbPool = resolveActivePoolForZibal();

      // اگر به هر دلیل سفارش در حافظه/DB یافت نشد اما کلاینت پیش‌نویس نوبت را ارسال کرده، سفارش بازیابی بسازیم
      const clientFallbackDraft =
        req.body?.bookingDraft && typeof req.body.bookingDraft === 'object'
          ? (req.body.bookingDraft as Record<string, unknown>)
          : undefined;
      if (!storedOrder && clientFallbackDraft) {
        storedOrder = {
          orderId: orderId || `RECOVERED-${trackId}`,
          trackId,
          purpose: 'booking',
          businessId: String(
            req.body?.businessId || clientFallbackDraft.businessId || ''
          ).trim(),
          businessSlug: String(
            req.body?.businessSlug || clientFallbackDraft.businessSlug || ''
          ).trim(),
          businessName: String(
            req.body?.businessName || clientFallbackDraft.businessName || 'سالن زیبایی'
          ).trim(),
          amountToman: Math.max(
            0,
            Math.round(
              Number(
                req.body?.amountToman ||
                  clientFallbackDraft.depositAmountToman ||
                  0
              ) || 0
            )
          ),
          customerPhone: String(
            req.body?.customerPhone || clientFallbackDraft.customerPhone || ''
          ).trim(),
          customerName: String(
            req.body?.customerName || clientFallbackDraft.customerName || 'مشتری'
          ).trim(),
          bookingDraft: clientFallbackDraft,
          createdAt: new Date().toISOString(),
        };
      } else if (storedOrder && clientFallbackDraft) {
        storedOrder.bookingDraft = {
          ...(storedOrder.bookingDraft || {}),
          ...clientFallbackDraft,
        };
      }

      const saveOrderSyncState = async (ord: ZibalStoredOrder) => {
        zibalOrdersMap.set(`track:${ord.trackId}`, ord);
        if (ord.orderId) {
          zibalOrdersMap.set(`order:${ord.orderId}`, ord);
        }
        persistZibalOrders();
        if (dbPool) {
          await upsertZibalOrderInDb(
            dbPool,
            ord as unknown as Record<string, unknown>
          ).catch(() => undefined);
        }
      };

      // اگر قبلاً این تراکنش در سرور تایید شده است، از شارژ مجدد جلوگیری شود اما اطمینان حاصل کنیم نوبت یا سرویس کسب‌وکار در DB همگام است
      if (storedOrder?.verifiedAt) {
        const existingRef = storedOrder.refNumber || trackId;
        let syncedBookingInDb = Boolean(storedOrder.bookingPersisted);
        let persistedAppointment: AppointmentItem | null = null;
        let ownerSmsSent = Boolean(storedOrder.ownerSmsSent);
        let customerSmsSent = Boolean(storedOrder.customerSmsSent);
        let lastPersistError = storedOrder.lastPersistError;
        let businessOrderFulfilled = false;
        if (storedOrder.purpose === 'booking' && dbPool) {
          const bookingRes = await persistVerifiedZibalBooking(
            storedOrder,
            existingRef,
            trackId
          );
          syncedBookingInDb = Boolean(bookingRes.persisted);
          persistedAppointment = bookingRes.appointment ?? null;
          ownerSmsSent = ownerSmsSent || bookingRes.ownerSmsSent;
          customerSmsSent = customerSmsSent || bookingRes.customerSmsSent;
          lastPersistError = bookingRes.persisted
            ? undefined
            : bookingRes.errorMessage;
          storedOrder.bookingPersisted = syncedBookingInDb;
          storedOrder.persistedAppointmentId =
            persistedAppointment?.id || storedOrder.persistedAppointmentId;
          storedOrder.ownerSmsSent = ownerSmsSent;
          storedOrder.customerSmsSent = customerSmsSent;
          storedOrder.lastPersistError = lastPersistError;
          storedOrder.lastReconcileAttemptAt = new Date().toISOString();
          await saveOrderSyncState(storedOrder);
        } else if (
          storedOrder.purpose === 'sms_pack' ||
          storedOrder.purpose === 'subscription_plan' ||
          storedOrder.purpose === 'ad_package' ||
          storedOrder.purpose === 'workshops_addon'
        ) {
          const resBiz = await persistVerifiedZibalBusinessOrder(
            storedOrder,
            existingRef,
            trackId
          ).catch(() => ({ fulfilled: false, alreadyFulfilled: false }));
          businessOrderFulfilled = resBiz.fulfilled;
        } else if (storedOrder.purpose === 'workshop_registration' && dbPool) {
          const payload = (storedOrder.orderPayload || {}) as Record<string, unknown>;
          const wsId = String(payload.workshopId || '').trim();
          if (wsId) {
            const wRes = await ensureWorkshopRegistrationInDb(dbPool, {
              workshopId: wsId,
              businessId: storedOrder.businessId || undefined,
              customerUserId: req.authUser?.userId,
              attendeeName: storedOrder.customerName || String(payload.attendeeName || 'هنرجو'),
              attendeePhone: storedOrder.customerPhone || String(payload.attendeePhone || ''),
              paymentStatus:
                payload.paymentStatus === 'DEPOSIT_PAID' ? 'DEPOSIT_PAID' : 'PAID',
              amountPaidToman: storedOrder.amountToman,
              trackingCode: `ZB-${existingRef}`,
              note: typeof payload.note === 'string' ? payload.note : undefined,
            }).catch(() => ({ persisted: false }));
            if (wRes.persisted) {
              syncedBookingInDb = true;
            }
          }
        } else if (storedOrder.purpose === 'workshop_installment' && dbPool) {
          const payload = (storedOrder.orderPayload || {}) as Record<string, unknown>;
          const regId = String(payload.registrationId || '').trim();
          if (regId) {
            await recordWorkshopInstallmentPaymentInDb(dbPool, {
              registrationId: regId,
              installmentNumber:
                typeof payload.installmentNumber === 'number'
                  ? payload.installmentNumber
                  : undefined,
              trackingCode: `ZB-${existingRef}`,
              paidAmountToman: storedOrder.amountToman,
            }).catch(() => undefined);
          }
        }
        res.status(200).json({
          ok: true,
          verified: true,
          alreadyVerified: true,
          bookingSyncedOnServer: syncedBookingInDb,
          persistedAppointment,
          ownerSmsSent,
          customerSmsSent,
          lastPersistError,
          businessOrderFulfilled,
          refNumber: existingRef,
          trackId,
          orderMeta: storedOrder,
          result: 201,
          status: 1,
          message: 'این تراکنش قبلاً با موفقیت تایید و ثبت شده است.',
        });
        return;
      }

      const verifyWithMerchant = async (merchantToUse: string) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        try {
          const zibalRes = await fetch('https://gateway.zibal.ir/v1/verify', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              merchant: merchantToUse,
              trackId: Number(trackId) || trackId,
            }),
            signal: controller.signal,
          });
          return (await zibalRes.json()) as {
            result?: number;
            refNumber?: number | string;
            amount?: number;
            status?: number;
            message?: string;
          };
        } finally {
          clearTimeout(timeout);
        }
      };

      const data = await verifyWithMerchant(preferredMerchant);

      // در درگاه زیبال: result=100 یعنی تایید موفق، result=201 یعنی قبلاً تایید شده
      const verified = data?.result === 100 || data?.result === 201;
      const verifiedAmountToman =
        typeof data?.amount === 'number' && data.amount > 0
          ? Math.round(data.amount / 10)
          : null;
      if (
        verified &&
        storedOrder &&
        storedOrder.amountToman > 0 &&
        verifiedAmountToman !== null &&
        Math.abs(verifiedAmountToman - storedOrder.amountToman) > 1
      ) {
        res.status(400).json({
          ok: false,
          verified: false,
          errorCode: 'AMOUNT_MISMATCH',
          trackId,
          message:
            'مبلغ تاییدشده توسط درگاه زیبال با مبلغ ثبت‌شده سفارش مطابقت ندارد و سفارش فعال نشد.',
        });
        return;
      }
      const refNumStr = data?.refNumber ? String(data.refNumber) : trackId;
      let bookingSyncedOnServer = false;
      let persistedAppointment: AppointmentItem | null = null;
      let ownerSmsSent = false;
      let customerSmsSent = false;
      let lastPersistError: string | undefined;
      let businessOrderFulfilled = false;
      if (verified && storedOrder) {
        storedOrder.verifiedAt = new Date().toISOString();
        storedOrder.refNumber = refNumStr;
        if (!storedOrder.amountToman && verifiedAmountToman !== null) {
          storedOrder.amountToman = verifiedAmountToman;
        }
        await saveOrderSyncState(storedOrder);

        // اگر تراکنش مربوط به بیعانه نوبت (purpose === 'booking') است، بلافاصله در سرور نوبت را ثبت و پیامک سالن‌دار و مشتری را ارسال کن
        if (storedOrder.purpose === 'booking') {
          const bookingRes = await persistVerifiedZibalBooking(
            storedOrder,
            refNumStr,
            trackId
          );
          bookingSyncedOnServer = Boolean(dbPool && bookingRes.persisted);
          persistedAppointment = bookingRes.appointment ?? null;
          ownerSmsSent = bookingRes.ownerSmsSent;
          customerSmsSent = bookingRes.customerSmsSent;
          lastPersistError = bookingRes.persisted
            ? undefined
            : bookingRes.errorMessage;
          storedOrder.bookingPersisted = bookingSyncedOnServer;
          storedOrder.persistedAppointmentId =
            persistedAppointment?.id || storedOrder.persistedAppointmentId;
          storedOrder.ownerSmsSent = ownerSmsSent;
          storedOrder.customerSmsSent = customerSmsSent;
          storedOrder.lastPersistError = lastPersistError;
          storedOrder.lastReconcileAttemptAt = new Date().toISOString();
          await saveOrderSyncState(storedOrder);
        } else if (
          storedOrder.purpose === 'sms_pack' ||
          storedOrder.purpose === 'subscription_plan' ||
          storedOrder.purpose === 'ad_package' ||
          storedOrder.purpose === 'workshops_addon'
        ) {
          const resBiz = await persistVerifiedZibalBusinessOrder(
            storedOrder,
            refNumStr,
            trackId
          ).catch(() => ({ fulfilled: false, alreadyFulfilled: false }));
          businessOrderFulfilled = resBiz.fulfilled;
        } else if (storedOrder.purpose === 'workshop_registration' && dbPool) {
          const payload = (storedOrder.orderPayload || {}) as Record<string, unknown>;
          const wsId = String(payload.workshopId || '').trim();
          if (wsId) {
            const wRes = await ensureWorkshopRegistrationInDb(dbPool, {
              workshopId: wsId,
              businessId: storedOrder.businessId || undefined,
              customerUserId: req.authUser?.userId,
              attendeeName: storedOrder.customerName || String(payload.attendeeName || 'هنرجو'),
              attendeePhone: storedOrder.customerPhone || String(payload.attendeePhone || ''),
              paymentStatus:
                payload.paymentStatus === 'DEPOSIT_PAID' ? 'DEPOSIT_PAID' : 'PAID',
              amountPaidToman: storedOrder.amountToman,
              trackingCode: `ZB-${refNumStr}`,
              note: typeof payload.note === 'string' ? payload.note : undefined,
            }).catch(() => ({
              persisted: false,
              registration: undefined,
              workshop: undefined,
              ownerPhone: undefined,
            }));
            if (wRes.persisted && wRes.registration && wRes.workshop) {
              bookingSyncedOnServer = true;
              const config = customEnv ?? loadServerEnv();
              const effectiveSms = customEnv
                ? config.sms
                : resolveEffectiveSmsConfig(config.sms);
              if (
                wRes.workshop.academyConfig?.autoWelcomeSmsEnabled !== false &&
                effectiveSms.provider !== 'disabled' &&
                effectiveSms.apiKey
              ) {
                const attendeeCleanPhone = normalizeIranMobile(
                  wRes.registration.attendeePhone
                );
                const wsWelcomeTarget = resolvePatternDispatchTarget(
                  effectiveSms,
                  'workshopWelcome',
                  config.nodeEnv
                );
                if (
                  wsWelcomeTarget.enabled &&
                  wsWelcomeTarget.bodyId &&
                  /^09\d{9}$/.test(attendeeCleanPhone)
                ) {
                  const custDel = await sendPatternSmsViaGateway({
                    phone: attendeeCleanPhone,
                    args: [
                      wRes.registration.attendeeName,
                      wRes.workshop.title,
                      wRes.workshop.dateJalali,
                      wRes.workshop.timeLabel,
                    ],
                    fallbackSingleArg: `${wRes.registration.attendeeName} عزیز، ثبت‌نام شما در دوره «${wRes.workshop.title}» (${wRes.workshop.businessName || 'آکادمی'}) تایید شد. ورود به کلاس درس از بخش دوره‌های من در سایت تایم‌تو.`,
                    customTemplateId: wsWelcomeTarget.bodyId,
                    strictDedicatedPattern: true,
                    config: effectiveSms,
                    nodeEnv: config.nodeEnv,
                  }).catch(() => ({ sent: false }));
                  customerSmsSent = Boolean(custDel.sent);
                  if (custDel.sent) {
                    await recordWorkshopSmsDeliveryInDb(
                      dbPool,
                      wRes.registration.id,
                      'WELCOME'
                    ).catch(() => undefined);
                  }
                }
                const ownerCleanPhone = normalizeIranMobile(wRes.ownerPhone);
                const ownerTarget = resolvePatternDispatchTarget(
                  effectiveSms,
                  'bookingOwner',
                  config.nodeEnv
                );
                if (
                  ownerTarget.enabled &&
                  ownerTarget.bodyId &&
                  /^09\d{9}$/.test(ownerCleanPhone)
                ) {
                  const ownerDel = await sendPatternSmsViaGateway({
                    phone: ownerCleanPhone,
                    args: [
                      `${wRes.registration.attendeeName} (دوره ${wRes.workshop.title})`,
                      wRes.workshop.dateJalali,
                      wRes.workshop.timeLabel,
                    ],
                    fallbackSingleArg: `ثبت‌نام هنرجو جدید: ${wRes.registration.attendeeName} (${wRes.registration.attendeePhone}) در دوره «${wRes.workshop.title}»`,
                    customTemplateId: ownerTarget.bodyId,
                    strictDedicatedPattern: true,
                    config: effectiveSms,
                    nodeEnv: config.nodeEnv,
                  }).catch(() => ({ sent: false }));
                  ownerSmsSent = Boolean(ownerDel.sent);
                }
              }
            }
          }
        } else if (storedOrder.purpose === 'workshop_installment' && dbPool) {
          const payload = (storedOrder.orderPayload || {}) as Record<string, unknown>;
          const regId = String(payload.registrationId || '').trim();
          if (regId) {
            const instRes = await recordWorkshopInstallmentPaymentInDb(dbPool, {
              registrationId: regId,
              installmentNumber:
                typeof payload.installmentNumber === 'number'
                  ? payload.installmentNumber
                  : undefined,
              trackingCode: `ZB-${refNumStr}`,
              paidAmountToman: storedOrder.amountToman,
            }).catch(() => ({
              persisted: false,
              registration: undefined,
              workshop: undefined,
              settledInstallmentNumber: undefined,
            }));
            if (instRes.persisted && instRes.registration && instRes.workshop) {
              bookingSyncedOnServer = true;
              const config = customEnv ?? loadServerEnv();
              const effectiveSms = customEnv
                ? config.sms
                : resolveEffectiveSmsConfig(config.sms);
              const attendeeCleanPhone = normalizeIranMobile(
                instRes.registration.attendeePhone
              );
              const instPaidTarget = resolvePatternDispatchTarget(
                effectiveSms,
                'workshopInstallmentPaid',
                config.nodeEnv
              );
              const matchedInstallment = instRes.registration.installments?.find(
                (i) => i.installmentNumber === instRes.settledInstallmentNumber
              );
              const dueDateLabel =
                matchedInstallment?.dueDateJalali || instRes.workshop.dateJalali;
              if (
                instPaidTarget.enabled &&
                instPaidTarget.bodyId &&
                effectiveSms.provider !== 'disabled' &&
                effectiveSms.apiKey &&
                /^09\d{9}$/.test(attendeeCleanPhone)
              ) {
                const del = await sendPatternSmsViaGateway({
                  phone: attendeeCleanPhone,
                  args: [
                    instRes.registration.attendeeName,
                    instRes.workshop.title,
                    dueDateLabel,
                    `قسط ${instRes.settledInstallmentNumber || ''}`,
                  ],
                  fallbackSingleArg: `پرداخت قسط دوره «${instRes.workshop.title}» با کد رهگیری ZB-${refNumStr} تایید شد و دسترسی کلاس شما باز است.`,
                  customTemplateId: instPaidTarget.bodyId,
                  strictDedicatedPattern: true,
                  config: effectiveSms,
                  nodeEnv: config.nodeEnv,
                }).catch(() => ({ sent: false }));
                customerSmsSent = Boolean(del.sent);
              }
            }
          }
        }
      }

      res.status(200).json({
        ok: verified,
        verified,
        alreadyVerified: false,
        bookingSyncedOnServer,
        persistedAppointment,
        ownerSmsSent,
        customerSmsSent,
        lastPersistError,
        businessOrderFulfilled,
        refNumber: refNumStr,
        trackId,
        orderMeta: storedOrder ?? null,
        result: data?.result,
        status: data?.status,
        message:
          data?.message ||
          (verified
            ? 'پرداخت در درگاه زیبال با موفقیت تایید شد.'
            : 'تراکنش در درگاه زیبال تایید نشد یا توسط کاربر لغو گردیده است.'),
      });
    } catch {
      res.status(502).json({
        ok: false,
        verified: false,
        message: 'خطا در استعلام وضعیت تراکنش از درگاه زیبال.',
      });
    }
  });

  router.get(
    '/payments/zibal/orders-audit',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (_req: Request, res: Response) => {
      try {
        const dbPool = resolveActivePoolForZibal();
        const dbOrders = dbPool ? await getZibalOrdersFromDb(dbPool) : [];
        const allOrdersMap = new Map<string, ZibalStoredOrder>();
        for (const item of zibalOrdersMap.values()) {
          if (item?.trackId) allOrdersMap.set(item.trackId, item);
        }
        for (const raw of dbOrders) {
          const item = raw as unknown as ZibalStoredOrder;
          if (item?.trackId) allOrdersMap.set(item.trackId, item);
        }
        const orders = Array.from(allOrdersMap.values())
          .filter((o) => o.purpose === 'booking')
          .sort(
            (a, b) =>
              Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
          )
          .slice(0, 80)
          .map((o) => ({
            orderId: o.orderId,
            trackId: o.trackId,
            purpose: o.purpose,
            businessId: o.businessId,
            businessSlug: o.businessSlug,
            businessName: o.businessName,
            amountToman: o.amountToman,
            customerName: o.customerName,
            customerPhone: o.customerPhone,
            createdAt: o.createdAt,
            verifiedAt: o.verifiedAt,
            refNumber: o.refNumber,
            bookingPersisted: o.bookingPersisted,
            persistedAppointmentId: o.persistedAppointmentId,
            lastPersistError: o.lastPersistError,
            ownerSmsSent: o.ownerSmsSent,
            customerSmsSent: o.customerSmsSent,
            lastReconcileAttemptAt: o.lastReconcileAttemptAt,
          }));
        res.status(200).json({ ok: true, items: orders });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/payments/zibal/reconcile-pending',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      try {
        const config = customEnv ?? loadServerEnv();
        const dbPool = resolveActivePoolForZibal();
        const preferredMerchant = resolveLiveZibalMerchant();
        if (!preferredMerchant) {
          res.status(400).json({
            ok: false,
            errorCode: 'ZIBAL_MERCHANT_NOT_CONFIGURED',
            message:
              'مرچنت‌کد واقعی درگاه زیبال در تنظیمات سرور پیکربندی نشده است.',
          });
          return;
        }

        const dbOrders = dbPool ? await getZibalOrdersFromDb(dbPool) : [];
        const allOrdersMap = new Map<string, ZibalStoredOrder>();
        for (const item of zibalOrdersMap.values()) {
          if (item?.trackId) allOrdersMap.set(item.trackId, item);
        }
        for (const raw of dbOrders) {
          const item = raw as unknown as ZibalStoredOrder;
          if (item?.trackId) allOrdersMap.set(item.trackId, item);
        }

        const requestedTrackIds = Array.isArray(req.body?.trackIds)
          ? new Set(req.body.trackIds.map((t: unknown) => String(t || '').trim()))
          : null;

        const nowReconcileMs = Date.now();
        const maxAutoReconcileAgeMs = 48 * 60 * 60 * 1000;
        const candidates = Array.from(allOrdersMap.values()).filter((ord) => {
          if (!ord?.trackId) return false;
          if (requestedTrackIds && requestedTrackIds.size > 0) {
            return requestedTrackIds.has(ord.trackId);
          }
          // در همگام‌سازی خودکار، فقط سفارش‌های معتبر ۴۸ ساعت اخیر بررسی شوند تا سفارش‌های قدیمی پیامک تکراری ارسال نکنند
          const createdMs = Date.parse(ord.createdAt || '');
          if (
            !Number.isFinite(createdMs) ||
            nowReconcileMs - createdMs > maxAutoReconcileAgeMs
          ) {
            return false;
          }
          return (
            !ord.verifiedAt ||
            (ord.purpose === 'booking' && ord.bookingPersisted !== true)
          );
        });

        const verifyOne = async (trackIdStr: string, merchantToUse: string) => {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 8000);
          try {
            const zibalRes = await fetch('https://gateway.zibal.ir/v1/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
              },
              body: JSON.stringify({
                merchant: merchantToUse,
                trackId: Number(trackIdStr) || trackIdStr,
              }),
              signal: controller.signal,
            });
            return (await zibalRes.json()) as {
              result?: number;
              refNumber?: number | string;
              status?: number;
            };
          } finally {
            clearTimeout(timeout);
          }
        };

        const recoveredOrders: ZibalStoredOrder[] = [];
        for (const order of candidates.slice(0, 30)) {
          let refNumStr = order.refNumber || order.trackId;
          let isVerified = Boolean(order.verifiedAt);

          if (!isVerified) {
            const verifyRes = await verifyOne(order.trackId, preferredMerchant).catch(
              () => null
            );
            if (verifyRes?.result === 100 || verifyRes?.result === 201) {
              isVerified = true;
              refNumStr = verifyRes.refNumber
                ? String(verifyRes.refNumber)
                : order.trackId;
              order.verifiedAt = new Date().toISOString();
              order.refNumber = refNumStr;
            }
          }

          if (isVerified) {
            if (order.purpose === 'booking') {
              const bookingRes = await persistVerifiedZibalBooking(
                order,
                refNumStr,
                order.trackId
              );
              order.bookingPersisted = Boolean(bookingRes.persisted);
              order.persistedAppointmentId =
                bookingRes.appointment?.id || order.persistedAppointmentId;
              order.ownerSmsSent =
                Boolean(order.ownerSmsSent) || bookingRes.ownerSmsSent;
              order.customerSmsSent =
                Boolean(order.customerSmsSent) || bookingRes.customerSmsSent;
              order.lastPersistError = bookingRes.persisted
                ? undefined
                : bookingRes.errorMessage;
              order.lastReconcileAttemptAt = new Date().toISOString();
            } else if (
              order.purpose === 'sms_pack' ||
              order.purpose === 'subscription_plan' ||
              order.purpose === 'ad_package' ||
              order.purpose === 'workshops_addon'
            ) {
              await persistVerifiedZibalBusinessOrder(
                order,
                refNumStr,
                order.trackId
              ).catch(() => ({ fulfilled: false, alreadyFulfilled: false }));
            }
            zibalOrdersMap.set(`track:${order.trackId}`, order);
            if (order.orderId) zibalOrdersMap.set(`order:${order.orderId}`, order);
            if (dbPool) {
              await upsertZibalOrderInDb(
                dbPool,
                order as unknown as Record<string, unknown>
              );
            }
            recoveredOrders.push(order);
          }
        }
        if (recoveredOrders.length > 0) {
          persistZibalOrders();
        } else if (dbPool) {
          await runZibalAutoReconcileCycle({
            pool: dbPool,
            config,
            merchantId: preferredMerchant,
          }).catch(() => undefined);
        }

        res.status(200).json({
          ok: true,
          checkedCount: candidates.length,
          recoveredCount: recoveredOrders.length,
          recoveredOrders,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/business/notices/read',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const noticeId = String(req.body?.noticeId || '').trim();
        const businessId =
          typeof req.body?.businessId === 'string'
            ? req.body.businessId.trim()
            : undefined;
        if (!noticeId) {
          res.status(400).json({ ok: false, message: 'شناسه اعلان الزامی است.' });
          return;
        }
        const result = await markBusinessNoticeReadInDb(
          pool,
          req.authUser!,
          noticeId,
          businessId
        );
        res.status(200).json({ ok: true, updated: result.updated });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  // =========================================================================
  // مدیریت همکاری دوطرفه متخصصان با سالن‌ها و کلینیک‌ها (Affiliations)
  // =========================================================================
  router.get('/affiliations', async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', items: [] });
      return;
    }
    if (!pool) return;
    try {
      const items = await listAffiliationsFromDb(pool);
      const authUser = req.authUser;
      const isAdmin = Boolean(authUser?.isPlatformAdmin);
      const actorPhone = String(authUser?.phone || '').replace(/\D/g, '');
      const managedBizIds =
        authUser && !isAdmin
          ? await listUserManagedBusinessExternalIds(pool, authUser)
          : new Set<string>();

      const sanitized = isAdmin
        ? items
        : items
            .filter((item) => {
              if (item.status === 'ACTIVE') return true;
              if (!authUser) return false;
              const itemPhone = String(item.specialistPhone || '').replace(
                /\D/g,
                ''
              );
              const isSelfSpecialist = Boolean(
                (actorPhone && itemPhone === actorPhone) ||
                  (item.specialistBusinessId &&
                    managedBizIds.has(item.specialistBusinessId))
              );
              const isHostOwner = managedBizIds.has(item.hostBusinessId);
              return isSelfSpecialist || isHostOwner;
            })
            .map((item) => {
              const itemPhone = String(item.specialistPhone || '').replace(
                /\D/g,
                ''
              );
              const isParticipant = Boolean(
                authUser &&
                  ((actorPhone && itemPhone === actorPhone) ||
                    (item.specialistBusinessId &&
                      managedBizIds.has(item.specialistBusinessId)) ||
                    managedBizIds.has(item.hostBusinessId))
              );
              if (isParticipant) return item;
              return {
                ...item,
                specialistPhone: '',
                commissionPercent: 0,
                pendingSettlementProposal: null,
              };
            });
      res.status(200).json({ ok: true, mode: 'real', items: sanitized });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.post(
    '/affiliations',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', item: null });
        return;
      }
      if (!pool) return;
      try {
        const direction =
          req.body?.direction === 'REQUESTED_BY_SPECIALIST'
            ? 'REQUESTED_BY_SPECIALIST'
            : 'INVITED_BY_HOST';
        const item = await createAffiliationInDb(pool, req.authUser!, {
          hostBusinessId: String(req.body?.hostBusinessId || ''),
          specialistBusinessId:
            typeof req.body?.specialistBusinessId === 'string'
              ? req.body.specialistBusinessId
              : undefined,
          specialistPhone: String(req.body?.specialistPhone || ''),
          specialistName: String(req.body?.specialistName || ''),
          specialistRoleTitle:
            typeof req.body?.specialistRoleTitle === 'string'
              ? req.body.specialistRoleTitle
              : undefined,
          direction,
          settlementMode:
            req.body?.settlementMode === 'HOST_SALON_PAYOUT'
              ? 'HOST_SALON_PAYOUT'
              : 'INDEPENDENT_PAYOUT',
          commissionPercent: Number(req.body?.commissionPercent) || 0,
          allowedCategorySlugs: Array.isArray(req.body?.allowedCategorySlugs)
            ? req.body.allowedCategorySlugs.map(String)
            : [],
          showAffiliationPublicly:
            req.body?.showAffiliationPublicly !== undefined
              ? Boolean(req.body.showAffiliationPublicly)
              : true,
          createdAtJalali:
            typeof req.body?.createdAtJalali === 'string'
              ? req.body.createdAtJalali
              : undefined,
        });

        let smsDispatched = false;
        const configForInvite = customEnv ?? loadServerEnv();
        const effectiveSmsForInvite = customEnv
          ? configForInvite.sms
          : resolveEffectiveSmsConfig(configForInvite.sms);
        const inviteTarget = resolvePatternDispatchTarget(
          effectiveSmsForInvite,
          'affiliationInvite',
          configForInvite.nodeEnv
        );
        const inviteTemplateId = inviteTarget.bodyId || '';
        if (
          inviteTarget.enabled &&
          direction === 'INVITED_BY_HOST' &&
          /^09\d{9}$/.test(item.specialistPhone) &&
          inviteTemplateId
        ) {
          try {
            const hostRow = await pool.query(
              `SELECT name FROM businesses WHERE id::text = $1 OR COALESCE(legacy_demo_id, '') = $1 OR slug = $1 LIMIT 1`,
              [item.hostBusinessId]
            );
            const hostName = String(hostRow.rows[0]?.name || 'سالن / کلینیک زیبایی').trim();
            const delivery = await sendPatternSmsViaGateway({
              phone: item.specialistPhone,
              args: [item.specialistName || 'همکار گرامی', hostName],
              fallbackSingleArg: `دعوت همکاری از طرف ${hostName} در تایم‌تو`,
              customTemplateId: inviteTemplateId,
              strictDedicatedPattern: true,
              config: effectiveSmsForInvite,
              nodeEnv: configForInvite.nodeEnv,
            }).catch(() => ({ sent: false }));
            smsDispatched = Boolean(delivery.sent);
          } catch {
            // ارسال پیامک دعوت به صورت best-effort است
          }
        }

        invalidateBootstrapCache();
        res.status(201).json({
          ok: true,
          mode: 'real',
          item: { ...item, inviteSmsDispatched: smsDispatched },
          smsDispatched,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.get(
    '/app/specialists/lookup',
    requireAuth,
    async (req: Request, res: Response) => {
      const q = String(req.query?.q || '').trim().slice(0, 80);
      const excludeBusinessId = String(req.query?.excludeBusinessId || '').trim();
      if (q.length < 2) {
        res.status(200).json({ ok: true, mode: 'real', items: [] });
        return;
      }
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', items: [] });
        return;
      }
      if (!pool) return;
      try {
        const items = await lookupRegisteredSpecialistsInDb(
          pool,
          q,
          excludeBusinessId || undefined
        );
        res.status(200).json({ ok: true, mode: 'real', items });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.patch(
    '/affiliations/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', item: null });
        return;
      }
      if (!pool) return;
      try {
        const item = await updateAffiliationInDb(
          pool,
          req.authUser!,
          String(req.params.id || ''),
          {
            action: req.body?.action,
            actorBusinessId:
              typeof req.body?.actorBusinessId === 'string'
                ? req.body.actorBusinessId
                : undefined,
            specialistBusinessId:
              typeof req.body?.specialistBusinessId === 'string'
                ? req.body.specialistBusinessId
                : undefined,
            settlementMode: req.body?.settlementMode,
            commissionPercent:
              req.body?.commissionPercent !== undefined
                ? Number(req.body.commissionPercent)
                : undefined,
            allowedCategorySlugs: Array.isArray(req.body?.allowedCategorySlugs)
              ? req.body.allowedCategorySlugs.map(String)
              : undefined,
            showAffiliationPublicly:
              req.body?.showAffiliationPublicly !== undefined
                ? Boolean(req.body.showAffiliationPublicly)
                : undefined,
          }
        );
        invalidateBootstrapCache();
        res.status(200).json({ ok: true, mode: 'real', item });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/affiliations/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', deleted: true });
        return;
      }
      if (!pool) return;
      try {
        const deleted = await deleteAffiliationInDb(
          pool,
          req.authUser!,
          String(req.params.id || '')
        );
        invalidateBootstrapCache();
        res.status(200).json({ ok: true, mode: 'real', deleted });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  // =========================================================================
  // مدیریت کدهای تخفیف خدمات برای صاحب کسب‌وکار و اعتبارسنجی سمت سرور در پرداخت
  // =========================================================================
  router.get(
    '/discount-codes',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', items: [] });
        return;
      }
      if (!pool) return;
      try {
        const requestedBizId =
          typeof req.query?.businessId === 'string'
            ? req.query.businessId.trim()
            : '';
        const authUser = req.authUser!;
        const isAdmin = Boolean(authUser.isPlatformAdmin);
        const managedBizIds = isAdmin
          ? new Set<string>()
          : await listUserManagedBusinessExternalIds(pool, authUser);

        const allItems = await listDiscountCodesFromDb(
          pool,
          requestedBizId || undefined
        );
        const items = isAdmin
          ? allItems
          : allItems.filter((c) => managedBizIds.has(c.businessId));

        res.status(200).json({ ok: true, mode: 'real', items });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/discount-codes',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', item: null });
        return;
      }
      if (!pool) return;
      try {
        const item = await createDiscountCodeInDb(pool, req.authUser!, {
          businessId: String(req.body?.businessId || ''),
          code: String(req.body?.code || ''),
          title: String(req.body?.title || ''),
          discountType: req.body?.discountType === 'FIXED' ? 'FIXED' : 'PERCENT',
          discountValue: Number(req.body?.discountValue) || 0,
          maxDiscountToman:
            req.body?.maxDiscountToman !== undefined &&
            req.body?.maxDiscountToman !== null
              ? Number(req.body.maxDiscountToman)
              : undefined,
          minOrderToman:
            req.body?.minOrderToman !== undefined &&
            req.body?.minOrderToman !== null
              ? Number(req.body.minOrderToman)
              : undefined,
          applyToAllServices:
            req.body?.applyToAllServices !== undefined
              ? Boolean(req.body.applyToAllServices)
              : true,
          applicableServiceIds: Array.isArray(req.body?.applicableServiceIds)
            ? req.body.applicableServiceIds.map(String)
            : [],
          isTimeLimited: Boolean(req.body?.isTimeLimited),
          startsAtMs:
            req.body?.startsAtMs !== undefined && req.body?.startsAtMs !== null
              ? Number(req.body.startsAtMs)
              : undefined,
          expiresAtMs:
            req.body?.expiresAtMs !== undefined && req.body?.expiresAtMs !== null
              ? Number(req.body.expiresAtMs)
              : undefined,
          maxTotalUses:
            req.body?.maxTotalUses !== undefined && req.body?.maxTotalUses !== null
              ? Number(req.body.maxTotalUses)
              : undefined,
          firstVisitOnly: Boolean(req.body?.firstVisitOnly),
          validWeekdays: Array.isArray(req.body?.validWeekdays)
            ? req.body.validWeekdays.map(Number)
            : undefined,
          validStartHour:
            req.body?.validStartHour !== undefined &&
            req.body?.validStartHour !== null
              ? Number(req.body.validStartHour)
              : undefined,
          validEndHour:
            req.body?.validEndHour !== undefined && req.body?.validEndHour !== null
              ? Number(req.body.validEndHour)
              : undefined,
          campaignSource:
            typeof req.body?.campaignSource === 'string'
              ? req.body.campaignSource
              : undefined,
          isActive:
            req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true,
          createdAtJalali: String(req.body?.createdAtJalali || ''),
        });
        res.status(201).json({ ok: true, mode: 'real', item });
      } catch (err) {
        if (
          err instanceof Error &&
          err.message === 'DISCOUNT_CODE_ALREADY_EXISTS'
        ) {
          res.status(409).json({
            ok: false,
            errorCode: 'DISCOUNT_CODE_ALREADY_EXISTS',
            message: 'این کد تخفیف قبلاً برای مجموعه شما ثبت شده است.',
          });
          return;
        }
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.patch(
    '/discount-codes/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', item: null });
        return;
      }
      if (!pool) return;
      try {
        const item = await updateDiscountCodeInDb(
          pool,
          req.authUser!,
          String(req.params.id || ''),
          req.body || {}
        );
        res.status(200).json({ ok: true, mode: 'real', item });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/discount-codes/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock') {
        res.status(200).json({ ok: true, mode: 'mock', deleted: true });
        return;
      }
      if (!pool) return;
      try {
        const deleted = await deleteDiscountCodeInDb(
          pool,
          req.authUser!,
          String(req.params.id || '')
        );
        res.status(200).json({ ok: true, mode: 'real', deleted });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post('/discount-codes/validate', async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', result: null });
      return;
    }
    if (!pool) return;
    try {
      const businessId = String(req.body?.businessId || '').trim();
      const code = String(req.body?.code || '').trim();
      const selectedServices = Array.isArray(req.body?.selectedServices)
        ? req.body.selectedServices
        : [];
      const customerPhone =
        req.authUser?.phone ||
        (typeof req.body?.customerPhone === 'string'
          ? req.body.customerPhone
          : undefined);
      if (!businessId || !code) {
        res.status(400).json({
          ok: false,
          errorCode: 'INVALID_INPUT_PAYLOAD',
          message: 'لطفاً کد تخفیف معتبر وارد کنید.',
        });
        return;
      }
      const result = await validateDiscountCodeInDb(pool, {
        businessId,
        code,
        selectedServices,
        addonsTotalToman:
          req.body?.addonsTotalToman !== undefined
            ? Number(req.body.addonsTotalToman) || 0
            : 0,
        customerPhone,
        appointmentDateJalali:
          typeof req.body?.appointmentDateJalali === 'string'
            ? req.body.appointmentDateJalali
            : undefined,
        appointmentTimeSlot:
          typeof req.body?.appointmentTimeSlot === 'string'
            ? req.body.appointmentTimeSlot
            : undefined,
      });
      res.status(200).json({ ok: true, mode: 'real', result });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.post('/referrals/resolve', async (req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock') {
      res.status(200).json({ ok: true, mode: 'mock', result: null });
      return;
    }
    if (!pool) return;
    try {
      const code = String(req.body?.code || '').trim();
      if (!code || code.length > 32) {
        res.status(400).json({
          ok: false,
          errorCode: 'INVALID_INPUT_PAYLOAD',
          message: 'لطفاً کد معرف معتبر وارد کنید.',
        });
        return;
      }
      const currentBusinessId =
        typeof req.body?.currentBusinessId === 'string'
          ? req.body.currentBusinessId.trim()
          : undefined;
      const currentUserPhone =
        req.authUser?.phone ||
        (typeof req.body?.currentUserPhone === 'string'
          ? req.body.currentUserPhone.trim()
          : undefined);
      const currentUserName =
        req.authUser?.fullName ||
        (typeof req.body?.currentUserName === 'string'
          ? req.body.currentUserName.trim()
          : undefined);

      const planId =
        typeof req.body?.planId === 'string'
          ? req.body.planId.trim()
          : undefined;

      const result = await resolveReferralCodeInDb(pool, {
        code,
        currentBusinessId,
        currentUserPhone,
        currentUserName,
        planId,
        includePhone: false,
      });
      res.status(200).json({ ok: true, mode: 'real', result });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * دریافت عمومی تنظیمات فعال برنامه معرفی (بدون اطلاعات حساس)
   */
  router.get('/referrals/settings', async (_req: Request, res: Response) => {
    const { mode, pool } = await resolvePoolOrFail(res);
    if (mode === 'mock' || !pool) {
      res.status(200).json({ ok: true, mode: 'mock', settings: null });
      return;
    }
    try {
      const settings = await getPublicReferralSettingsInDb(pool);
      res.status(200).json({ ok: true, mode: 'real', settings });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * پنل مدیریت کلان: مدیریت قوانین معرفی سراسری، کدهای تخفیف اختصاصی و گزارش پورسانت‌ها
   */
  router.get(
    '/admin/referrals/overview',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (_req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock' || !pool) {
        res.status(200).json({ ok: true, mode: 'mock', settings: null, promoCodes: [], redemptions: [] });
        return;
      }
      try {
        const overview = await getAdminReferralsOverviewInDb(pool);
        res.status(200).json({ ok: true, mode: 'real', ...overview });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.put(
    '/admin/referrals/settings',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock' || !pool) {
        res.status(200).json({ ok: true, mode: 'mock', settings: req.body });
        return;
      }
      try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const settings = await saveReferralSettingsInDb(
          pool,
          {
            enabled: typeof body.enabled === 'boolean' ? body.enabled : true,
            firstPlanDiscountPercent: Number(body.firstPlanDiscountPercent),
            referrerRewardToman: Number(body.referrerRewardToman),
            maxDiscountToman:
              body.maxDiscountToman === null || body.maxDiscountToman === ''
                ? null
                : Number(body.maxDiscountToman),
            helperNote:
              typeof body.helperNote === 'string' ? body.helperNote : '',
          },
          req.authUser?.fullName || 'مدیر کل سامانه'
        );
        res.status(200).json({ ok: true, mode: 'real', settings });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/admin/referrals/promo-codes',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock' || !pool) {
        res.status(201).json({ ok: true, mode: 'mock', item: req.body });
        return;
      }
      try {
        const item = await upsertAdminPromoCodeInDb(pool, req.body || {});
        res.status(201).json({ ok: true, mode: 'real', item });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'PROMO_CODE_ALREADY_EXISTS') {
          res.status(409).json({
            ok: false,
            errorCode: msg,
            message: 'این کد تخفیف قبلاً ثبت شده است؛ لطفاً کد یکتای دیگری وارد کنید.',
          });
          return;
        }
        if (
          msg === 'INVALID_PROMO_CODE' ||
          msg === 'INVALID_PROMO_TITLE' ||
          msg === 'INVALID_PROMO_DISCOUNT'
        ) {
          res.status(400).json({
            ok: false,
            errorCode: msg,
            message: 'اطلاعات کد تخفیف کامل یا معتبر نیست (کد ۳ تا ۲۴ کاراکتر، عنوان و مقدار تخفیف مثبت الزامی است).',
          });
          return;
        }
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.patch(
    '/admin/referrals/promo-codes/:id',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock' || !pool) {
        res.status(200).json({ ok: true, mode: 'mock', item: { ...(req.body || {}), id: req.params.id } });
        return;
      }
      try {
        const item = await upsertAdminPromoCodeInDb(pool, {
          ...(req.body || {}),
          id: req.params.id,
        });
        res.status(200).json({ ok: true, mode: 'real', item });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'PROMO_CODE_ALREADY_EXISTS') {
          res.status(409).json({
            ok: false,
            errorCode: msg,
            message: 'این کد تخفیف قبلاً ثبت شده است.',
          });
          return;
        }
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/admin/referrals/promo-codes/:id',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock' || !pool) {
        res.status(200).json({ ok: true, mode: 'mock', softDisabled: false, promoCodes: [] });
        return;
      }
      try {
        const out = await deleteOrDeactivateAdminPromoCodeInDb(pool, req.params.id);
        res.status(200).json({ ok: true, mode: 'real', ...out });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.patch(
    '/admin/referrals/redemptions/:id/payout',
    requireAuth,
    requireRole('PLATFORM_ADMIN'),
    async (req: Request, res: Response) => {
      const { mode, pool } = await resolvePoolOrFail(res);
      if (mode === 'mock' || !pool) {
        res.status(200).json({ ok: true, mode: 'mock', item: null });
        return;
      }
      try {
        const item = await updateReferralRedemptionPayoutInDb(pool, req.params.id, {
          payoutStatus: req.body?.payoutStatus === 'PAID' ? 'PAID' : 'PENDING',
          payoutNote:
            typeof req.body?.payoutNote === 'string'
              ? req.body.payoutNote
              : undefined,
        });
        res.status(200).json({ ok: true, mode: 'real', item });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  // ============================================================================
  // پیشنهاد ساعت‌های خالی با مهلت انقضا (Flash Slot Offers)
  // ============================================================================
  router.get(
    '/businesses/:idOrSlug/flash-offers',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const items = await listBusinessFlashSlotOffersInDb(
          pool,
          req.authUser!,
          String(req.params.idOrSlug || '').trim()
        );
        res.status(200).json({ ok: true, mode: 'real', items });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/businesses/:idOrSlug/flash-offers',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const body = req.body ?? {};
        const item = await createFlashSlotOfferInDb(pool, req.authUser!, {
          businessIdOrSlug: String(req.params.idOrSlug || '').trim(),
          serviceId:
            typeof body.serviceId === 'string' ? body.serviceId : undefined,
          serviceTitle:
            typeof body.serviceTitle === 'string'
              ? body.serviceTitle
              : undefined,
          servicePriceToman:
            Number(body.servicePriceToman ?? body.originalPriceToman) ||
            undefined,
          durationMinutes: Number(body.durationMinutes) || undefined,
          specialistId:
            typeof body.specialistId === 'string'
              ? body.specialistId
              : undefined,
          specialistName:
            typeof body.specialistName === 'string'
              ? body.specialistName
              : undefined,
          dateJalali: String(body.dateJalali || ''),
          timeSlot: String(body.timeSlot || ''),
          expiresInMinutes: Number(body.expiresInMinutes) || 60,
          holdMode: body.holdMode === 'EXCLUSIVE' ? 'EXCLUSIVE' : 'COMPETITIVE',
          discountType:
            body.discountType === 'PERCENT' || body.discountType === 'FIXED'
              ? body.discountType
              : 'NONE',
          discountValue: Number(body.discountValue) || 0,
          discountCode:
            typeof body.discountCode === 'string'
              ? body.discountCode
              : undefined,
          note: typeof body.note === 'string' ? body.note : undefined,
        });
        res.status(201).json({ ok: true, mode: 'real', item });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.delete(
    '/flash-offers/:idOrToken',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const item = await cancelFlashSlotOfferInDb(
          pool,
          req.authUser!,
          String(req.params.idOrToken || '').trim()
        );
        res.status(200).json({ ok: true, mode: 'real', item });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/flash-offers/:idOrToken/send-sms',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const idOrToken = String(req.params.idOrToken || '').trim();
        const found = await getPublicFlashSlotOfferByTokenInDb(pool, idOrToken);
        const offer = found?.offer;
        if (!offer) {
          res.status(404).json({
            ok: false,
            errorCode: 'FLASH_OFFER_NOT_FOUND',
            message: 'پیشنهاد ساعت خالی مورد نظر یافت نشد.',
          });
          return;
        }
        if (offer.status !== 'ACTIVE') {
          res.status(400).json({
            ok: false,
            errorCode: 'FLASH_OFFER_EXPIRED_OR_CLAIMED',
            message: 'این پیشنهاد دیگر فعال نیست و امکان ارسال پیامک برای آن وجود ندارد.',
          });
          return;
        }

        // بررسی مالکیت کسب‌وکار توسط کاربر احراز هویت شده
        await listBusinessFlashSlotOffersInDb(
          pool,
          req.authUser!,
          offer.businessId
        );

        const rawPhones: string[] = Array.isArray(req.body?.phones)
          ? req.body.phones
          : [];
        const uniquePhones = Array.from(
          new Set(
            rawPhones
              .map((p) => normalizeIranMobile(p))
              .filter((p) => /^09\d{9}$/.test(p))
          )
        ).slice(0, 100);

        if (uniquePhones.length === 0) {
          res.status(400).json({
            ok: false,
            errorCode: 'INVALID_IRAN_MOBILE_PHONE',
            message: 'حداقل یک شماره موبایل معتبر برای ارسال پیامک انتخاب کنید.',
          });
          return;
        }

        const config = customEnv ?? loadServerEnv();
        const effectiveSms = customEnv
          ? config.sms
          : resolveEffectiveSmsConfig(config.sms);
        const appOrigin =
          typeof req.body?.origin === 'string' && req.body.origin.startsWith('http')
            ? req.body.origin.trim()
            : process.env.APP_URL || 'https://timesi.ir';
        const offerUrl = buildFlashOfferPublicUrl(offer.token, appOrigin);
        void formatFlashCountdownPersian(offer.expiresAtMs);

        const sentPhones: string[] = [];
        let failedCount = 0;

        // ارسال آفر لحظه‌ای وقت خالی جزو پیامک‌های بازاریابی/صاحب سالن است؛
        // از این پس دیگر به اشتباه از پترن تایید نوبت (579347) برای آن استفاده نمی‌شود.
        if (effectiveSms.provider !== 'disabled' && effectiveSms.apiKey) {
          failedCount = uniquePhones.length;
        } else {
          // اگر درگاه پیامک سرور در حالت توسعه غیرفعال است، به صورت واضح گزارش می‌دهیم
          res.status(200).json({
            ok: true,
            mode: 'real',
            sentCount: 0,
            failedCount: uniquePhones.length,
            smsGatewayDisabled: true,
            offerUrl,
            message:
              'درگاه پیامک سرور پیکربندی نشده است؛ می‌توانید لینک اختصاصی پیشنهاد را کپی یا از واتساپ ارسال کنید.',
          });
          return;
        }

        const updatedOffer =
          sentPhones.length > 0
            ? (await recordFlashSlotOfferSmsDeliveryInDb(
                pool,
                offer.id,
                sentPhones
              )) ?? offer
            : offer;

        res.status(200).json({
          ok: true,
          mode: 'real',
          sentCount: sentPhones.length,
          failedCount,
          offerUrl,
          item: updatedOffer,
          ...(sentPhones.length === 0
            ? {
                message:
                  'ارسال پیامک تبلیغاتی آفر لحظه‌ای از خط خدماتی نوبت‌دهی مجاز نیست؛ لطفاً لینک پیشنهاد را کپی کرده یا از واتساپ/پیامک گوشی ارسال کنید.',
              }
            : {}),
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.get('/public/flash-offers/:token', async (req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;
    try {
      const token = String(req.params.token || '').trim();
      const found = await getPublicFlashSlotOfferByTokenInDb(pool, token);
      if (!found?.offer) {
        res.status(404).json({
          ok: false,
          errorCode: 'FLASH_OFFER_NOT_FOUND',
          message: 'لینک پیشنهاد ساعت خالی معتبر نیست یا حذف شده است.',
        });
        return;
      }
      res.status(200).json({
        ok: true,
        mode: 'real',
        item: found.offer,
        businessSummary: found.businessSummary,
      });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  /**
   * ------------------------------------------------------------------------
   * هاب هوشمند دوره‌ها و آکادمی (Workshops & Classroom Hub)
   * ------------------------------------------------------------------------
   */
  router.get('/workshops/public', async (_req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;
    try {
      const all = await getAllWorkshopsFromDb(pool);
      const items = all
        .filter((w) => w.isPublished)
        .map((w) => redactWorkshopCurriculumForPublic(w));
      res.status(200).json({ ok: true, mode: 'real', items });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.get('/workshops/my', requireAuth, async (req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;
    try {
      const data = await listMyWorkshopRegistrationsInDb(pool, req.authUser!);
      res.status(200).json({ ok: true, mode: 'real', ...data });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.get(
    '/businesses/:idOrSlug/workshops-manage',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const data = await listBusinessWorkshopsManageInDb(
          pool,
          req.authUser!,
          String(req.params.idOrSlug || '').trim()
        );
        res.status(200).json({ ok: true, mode: 'real', ...data });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post('/workshops', requireAuth, async (req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const item = await upsertWorkshopInDb(pool, req.authUser!, {
        ...(body as Record<string, never>),
        businessId: String(body.businessId || '').trim(),
        title: String(body.title || '').trim(),
      });
      invalidateBootstrapCache();
      res.status(201).json({ ok: true, mode: 'real', item });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.put('/workshops/:id', requireAuth, async (req: Request, res: Response) => {
    const { pool } = await resolvePoolOrFail(res);
    if (!pool) return;
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const item = await upsertWorkshopInDb(pool, req.authUser!, {
        ...(body as Record<string, never>),
        id: String(req.params.id || '').trim(),
        businessId: String(body.businessId || '').trim(),
        title: String(body.title || '').trim(),
      });
      invalidateBootstrapCache();
      res.status(200).json({ ok: true, mode: 'real', item });
    } catch (err) {
      handleRealModeRouteError(res, err);
    }
  });

  router.delete(
    '/workshops/:id',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const deleted = await deleteWorkshopInDb(
          pool,
          req.authUser!,
          String(req.params.id || '').trim()
        );
        invalidateBootstrapCache();
        res.status(200).json({ ok: true, mode: 'real', deleted });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/:id/register-free',
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const wsId = String(req.params.id || '').trim();
        const allWs = await getAllWorkshopsFromDb(pool);
        const ws = allWs.find((w) => w.id === wsId);
        if (!ws) {
          res.status(404).json({
            ok: false,
            errorCode: 'WORKSHOP_NOT_FOUND',
            message: 'دوره آموزشی مورد نظر یافت نشد.',
          });
          return;
        }
        if (ws.pricingType !== 'FREE' && ws.priceToman > 0) {
          res.status(400).json({
            ok: false,
            errorCode: 'PAYMENT_REQUIRED_FOR_WORKSHOP',
            message: 'این دوره دارای شهریه است و ثبت‌نام آن از طریق درگاه پرداخت انجام می‌شود.',
          });
          return;
        }

        const body = (req.body || {}) as Record<string, unknown>;
        const wRes = await ensureWorkshopRegistrationInDb(pool, {
          workshopId: ws.id,
          businessId: ws.businessId,
          customerUserId: req.authUser?.userId,
          attendeeName: String(body.attendeeName || 'هنرجو').trim(),
          attendeePhone: String(body.attendeePhone || '').trim(),
          paymentStatus: 'FREE',
          amountPaidToman: 0,
          note: typeof body.note === 'string' ? body.note : undefined,
        });

        if (!wRes.persisted || !wRes.registration) {
          res.status(400).json({
            ok: false,
            errorCode: wRes.error || 'WORKSHOP_REGISTRATION_FAILED',
            message:
              wRes.error === 'WORKSHOP_CAPACITY_FULL'
                ? 'ظرفیت این دوره تکمیل شده است.'
                : 'امکان ثبت‌نام در این دوره وجود ندارد.',
          });
          return;
        }

        if (
          !wRes.alreadyRegistered &&
          ws.academyConfig?.autoWelcomeSmsEnabled !== false
        ) {
          const config = customEnv ?? loadServerEnv();
          const effectiveSms = customEnv
            ? config.sms
            : resolveEffectiveSmsConfig(config.sms);
          const attendeePhone = normalizeIranMobile(
            wRes.registration.attendeePhone
          );
          const wsWelcomeTargetFree = resolvePatternDispatchTarget(
            effectiveSms,
            'workshopWelcome',
            config.nodeEnv
          );
          if (
            wsWelcomeTargetFree.enabled &&
            wsWelcomeTargetFree.bodyId &&
            effectiveSms.provider !== 'disabled' &&
            effectiveSms.apiKey &&
            /^09\d{9}$/.test(attendeePhone)
          ) {
            const del = await sendPatternSmsViaGateway({
              phone: attendeePhone,
              args: [
                wRes.registration.attendeeName,
                ws.title,
                ws.dateJalali,
                ws.timeLabel,
              ],
              fallbackSingleArg: `${wRes.registration.attendeeName} عزیز، ثبت‌نام رایگان شما در دوره «${ws.title}» ثبت شد. دسترسی به کلاس در بخش دوره‌های من فعال است.`,
              customTemplateId: wsWelcomeTargetFree.bodyId,
              strictDedicatedPattern: true,
              config: effectiveSms,
              nodeEnv: config.nodeEnv,
            }).catch(() => ({ sent: false }));
            if (del.sent) {
              await recordWorkshopSmsDeliveryInDb(
                pool,
                wRes.registration.id,
                'WELCOME'
              ).catch(() => undefined);
            }
          }
        }

        res.status(201).json({
          ok: true,
          mode: 'real',
          registration: wRes.registration,
          alreadyRegistered: Boolean(wRes.alreadyRegistered),
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/registrations/:regId/classroom-access',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const regId = String(req.params.regId || '').trim();
        const deviceToken =
          typeof req.body?.deviceToken === 'string' ? req.body.deviceToken : undefined;
        const deviceLabel =
          typeof req.body?.deviceLabel === 'string' ? req.body.deviceLabel : undefined;
        const data = await verifyWorkshopClassroomAccessInDb(
          pool,
          req.authUser!,
          regId,
          deviceToken,
          deviceLabel
        );
        res.status(200).json({ ok: true, mode: 'real', ...data });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/registrations/:regId/progress',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const regId = String(req.params.regId || '').trim();
        const kind = req.body?.kind === 'TOOL' ? 'TOOL' : 'LESSON';
        const targetId = String(req.body?.targetId || '').trim();
        const registration = await toggleWorkshopStudentProgressInDb(
          pool,
          req.authUser!,
          regId,
          kind,
          targetId
        );
        res.status(200).json({ ok: true, mode: 'real', registration });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/registrations/:regId/homework',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const regId = String(req.params.regId || '').trim();
        const body = (req.body || {}) as Record<string, unknown>;
        const registration = await submitWorkshopHomeworkInDb(
          pool,
          req.authUser!,
          regId,
          {
            lessonId:
              typeof body.lessonId === 'string' ? body.lessonId : undefined,
            lessonTitle:
              typeof body.lessonTitle === 'string' ? body.lessonTitle : undefined,
            note: String(body.note || ''),
            imageUrl:
              typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
          }
        );
        res.status(201).json({ ok: true, mode: 'real', registration });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/registrations/:regId/homework/:hwId/review',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const regId = String(req.params.regId || '').trim();
        const hwId = String(req.params.hwId || '').trim();
        const status =
          req.body?.status === 'APPROVED' ? 'APPROVED' : 'NEEDS_REVISION';
        const feedback =
          typeof req.body?.feedback === 'string' ? req.body.feedback : undefined;
        const registration = await reviewWorkshopHomeworkInDb(
          pool,
          req.authUser!,
          regId,
          hwId,
          { status, feedback }
        );
        res.status(200).json({ ok: true, mode: 'real', registration });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/registrations/:regId/admin-update',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const regId = String(req.params.regId || '').trim();
        const body = (req.body || {}) as Record<string, unknown>;
        const registration = await updateWorkshopRegistrationAdminInDb(
          pool,
          req.authUser!,
          regId,
          {
            manualAccessOverride:
              typeof body.manualAccessOverride === 'boolean'
                ? body.manualAccessOverride
                : undefined,
            resetDeviceLock: Boolean(body.resetDeviceLock),
            spotPlayerLicenseKey:
              typeof body.spotPlayerLicenseKey === 'string'
                ? body.spotPlayerLicenseKey
                : undefined,
            attended:
              typeof body.attended === 'boolean' ? body.attended : undefined,
            markInstallmentPaidNumber:
              typeof body.markInstallmentPaidNumber === 'number'
                ? body.markInstallmentPaidNumber
                : undefined,
          }
        );
        res.status(200).json({ ok: true, mode: 'real', registration });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/registrations/:regId/remind-installment',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const regId = String(req.params.regId || '').trim();
        const { registration, workshop } =
          await getWorkshopRegistrationAndWorkshopByIdInDb(pool, regId);
        if (!registration || !workshop) {
          res.status(404).json({
            ok: false,
            errorCode: 'WORKSHOP_REGISTRATION_NOT_FOUND',
            message: 'رکورد هنرجو یا دوره یافت نشد.',
          });
          return;
        }
        await listBusinessWorkshopsManageInDb(
          pool,
          req.authUser!,
          workshop.businessId
        );

        const access = resolveWorkshopClassroomAccess({
          workshop,
          registration,
        });
        const targetInst = access.nextPendingInstallment;
        if (!targetInst) {
          res.status(400).json({
            ok: false,
            errorCode: 'NO_PENDING_INSTALLMENT',
            message: 'همه اقساط این هنرجو تسویه شده است.',
          });
          return;
        }

        const phone = normalizeIranMobile(registration.attendeePhone);
        if (!/^09\d{9}$/.test(phone)) {
          res.status(400).json({
            ok: false,
            errorCode: 'INVALID_IRAN_MOBILE_PHONE',
            message: 'شماره موبایل هنرجو معتبر نیست.',
          });
          return;
        }

        const config = customEnv ?? loadServerEnv();
        const effectiveSms = customEnv
          ? config.sms
          : resolveEffectiveSmsConfig(config.sms);

        if (effectiveSms.provider === 'disabled' || !effectiveSms.apiKey) {
          res.status(200).json({
            ok: true,
            mode: 'real',
            sent: false,
            smsGatewayDisabled: true,
            message: 'درگاه پیامک سرور فعال نیست.',
          });
          return;
        }

        const instReminderTarget = resolvePatternDispatchTarget(
          effectiveSms,
          'workshopInstallmentReminder',
          config.nodeEnv
        );
        if (!instReminderTarget.enabled || !instReminderTarget.bodyId) {
          res.status(200).json({
            ok: true,
            mode: 'real',
            sent: false,
            message:
              'الگوی یادآور سررسید قسط (626466) در تنظیمات پیامک غیرفعال یا خالی است.',
          });
          return;
        }
        const delivery = await sendPatternSmsViaGateway({
          phone,
          args: [
            registration.attendeeName,
            workshop.title,
            targetInst.dueDateJalali,
            `${targetInst.amountToman} تومان`,
          ],
          fallbackSingleArg: `${registration.attendeeName} عزیز، یادآور سررسید ${targetInst.title} دوره «${workshop.title}» (${targetInst.dueDateJalali}). برای جلوگیری از قفل دسترسی کلاس، از بخش دوره‌های من در سایت تایم‌تو اقدام کنید.`,
          customTemplateId: instReminderTarget.bodyId,
          strictDedicatedPattern: true,
          config: effectiveSms,
          nodeEnv: config.nodeEnv,
        });

        let updatedReg = registration;
        if (delivery.sent) {
          updatedReg =
            (await recordWorkshopSmsDeliveryInDb(
              pool,
              registration.id,
              'INSTALLMENT_REMINDER',
              targetInst.installmentNumber
            )) ?? registration;
        }

        res.status(200).json({
          ok: true,
          mode: 'real',
          sent: Boolean(delivery.sent),
          registration: updatedReg,
        });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/registrations/:regId/questions',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const regId = String(req.params.regId || '').trim();
        const body = (req.body || {}) as Record<string, unknown>;
        const result = await askWorkshopLessonQuestionInDb(
          pool,
          req.authUser!,
          regId,
          {
            lessonId: String(body.lessonId || '').trim(),
            lessonTitle:
              typeof body.lessonTitle === 'string'
                ? body.lessonTitle
                : undefined,
            questionText: String(body.questionText || ''),
          }
        );
        invalidateBootstrapCache();
        res.status(201).json({ ok: true, mode: 'real', ...result });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  router.post(
    '/workshops/:id/questions/:qId/answer',
    requireAuth,
    async (req: Request, res: Response) => {
      const { pool } = await resolvePoolOrFail(res);
      if (!pool) return;
      try {
        const workshopId = String(req.params.id || '').trim();
        const questionId = String(req.params.qId || '').trim();
        const body = (req.body || {}) as Record<string, unknown>;
        const result = await answerWorkshopLessonQuestionInDb(
          pool,
          req.authUser!,
          workshopId,
          questionId,
          {
            answerText: String(body.answerText || ''),
          }
        );
        invalidateBootstrapCache();
        res.status(200).json({ ok: true, mode: 'real', ...result });
      } catch (err) {
        handleRealModeRouteError(res, err);
      }
    }
  );

  return router;
}

