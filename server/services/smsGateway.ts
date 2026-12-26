import fs from 'node:fs';
import path from 'node:path';
import {
  SMS_PATTERN_DEFINITIONS,
  SMS_PATTERN_MAP,
  type SmsPatternKey,
  type SmsPatternOverrideMap,
  type SmsPatternRuntimeState,
  normalizeSmsBodyId,
  resolveFullSmsPatternStateMap,
  sanitizeSmsPatternOverrideMap,
} from '../../src/utils/smsPatterns';

export type SmsProviderType =
  | 'disabled'
  | 'console'
  | 'kavenegar'
  | 'smsir'
  | 'melipayamak'
  | 'webhook';

export type SmsErrorCode =
  | 'SMS_GATEWAY_NOT_CONFIGURED'
  | 'SMS_INVALID_API_KEY'
  | 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED'
  | 'SMS_ARGS_MISMATCH'
  | 'SMS_INSUFFICIENT_CREDIT'
  | 'SMS_INVALID_RECIPIENT'
  | 'SMS_NETWORK_OR_TIMEOUT_ERROR'
  | 'SMS_PROVIDER_REJECTED'
  | 'SMS_DELIVERY_FAILED';

export const DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID = '579348';

export interface SmsConfig {
  provider: SmsProviderType;
  apiKey: string | null;
  sender: string | null;
  template: string | null;
  bookingOwnerTemplate?: string | null;
  bookingCustomerTemplate?: string | null;
  bookingCancelTemplate?: string | null;
  reminderTemplate?: string | null;
  patterns?: SmsPatternOverrideMap;
  apiUrl: string | null;
}

export interface SmsDeliveryResult {
  sent: boolean;
  provider: SmsProviderType;
  providerMessageId?: string;
  errorCode?: SmsErrorCode;
  providerStatusText?: string;
  httpStatus?: number;
}

export type SmsSenderFn = (
  phone: string,
  otpCode: string,
  config: SmsConfig,
  nodeEnv: 'development' | 'production' | 'test'
) => Promise<SmsDeliveryResult>;

/**
 * حذف کوتیشن‌های اضافی اطراف متغیرهای محیطی (مثلاً در صورت کپی شدن "..." در پنل Liara)
 */
function stripSurroundingQuotes(raw: string | undefined): string {
  if (!raw) return '';
  let trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * تبدیل ارقام فارسی و عربی به انگلیسی (برای مواردی که SMS_OTP_TEMPLATE با ارقام فارسی وارد شده باشد)
 */
function normalizeDigitsToEnglish(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

/**
 * اگر کاربر کل آدرس وب‌سرویس اشتراکی کنسول ملی‌پیامک
 * (https://console.melipayamak.com/api/send/shared/<TOKEN>) را در SMS_API_KEY کپی کرده باشد،
 * توکن انتهایی را به صورت امن استخراج می‌کند تا URL دو بار تکرار نشود.
 */
function normalizeMelipayamakApiKey(rawKey: string): {
  extractedKey: string;
  extractedEndpoint: string | null;
} {
  const cleaned = stripSurroundingQuotes(rawKey);
  if (!cleaned) {
    return { extractedKey: '', extractedEndpoint: null };
  }

  const sharedPrefixMatch = cleaned.match(
    /^https?:\/\/console\.melipayamak\.com\/api\/send\/shared\/([^/?#\s]+)\/?$/i
  );
  if (sharedPrefixMatch && sharedPrefixMatch[1]) {
    const tokenPart = decodeURIComponent(sharedPrefixMatch[1].trim());
    return {
      extractedKey: tokenPart,
      extractedEndpoint: `https://console.melipayamak.com/api/send/shared/${encodeURIComponent(
        tokenPart
      )}`,
    };
  }

  return { extractedKey: cleaned, extractedEndpoint: null };
}

/**
 * ماسک کردن شماره موبایل و حذف هرگونه کلید API یا کد OTP پیش از ثبت در لاگ سرور
 */
function maskPhoneForLog(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  if (clean.length < 6) return '***';
  return `${clean.slice(0, 4)}***${clean.slice(-2)}`;
}

function redactSecretsFromText(
  text: string,
  apiKey: string | null,
  otpCode: string
): string {
  let safe = text || '';
  if (apiKey && apiKey.length >= 4) {
    safe = safe.split(apiKey).join('[REDACTED_API_KEY]');
    safe = safe
      .split(encodeURIComponent(apiKey))
      .join('[REDACTED_API_KEY]');
  }
  if (otpCode && otpCode.length >= 4) {
    safe = safe.split(otpCode).join('[REDACTED_OTP]');
  }
  return safe.slice(0, 300);
}

function logSmsGatewayFailure(params: {
  provider: SmsProviderType;
  errorCode: SmsErrorCode;
  phone: string;
  bodyId?: number | string | null;
  httpStatus?: number;
  providerStatus?: string;
  detail?: string;
  apiKey: string | null;
  otpCode: string;
}): void {
  const safeStatus = params.providerStatus
    ? redactSecretsFromText(params.providerStatus, params.apiKey, params.otpCode)
    : undefined;
  const safeDetail = params.detail
    ? redactSecretsFromText(params.detail, params.apiKey, params.otpCode)
    : undefined;

  console.error(
    '[Timeto SMS Gateway] خطا در ارسال پیامک:',
    JSON.stringify({
      provider: params.provider,
      errorCode: params.errorCode,
      httpStatus: params.httpStatus ?? null,
      bodyId: params.bodyId ?? null,
      recipient: maskPhoneForLog(params.phone),
      ...(safeStatus ? { providerStatus: safeStatus } : {}),
      ...(safeDetail ? { detail: safeDetail } : {}),
      timestamp: new Date().toISOString(),
    })
  );
}

/**
 * دسته‌بندی دقیق پاسخ خطای ملی‌پیامک بر اساس HTTP Status و فیلد status برگشتی از وب‌سرویس
 */
export function classifyMelipayamakFailure(
  httpStatus: number,
  providerStatusText: string,
  recId?: number | string | null
): SmsErrorCode {
  const normalizedStatus = (providerStatusText || '').trim().toLowerCase();

  if (httpStatus === 401 || httpStatus === 403 || httpStatus === 404) {
    return 'SMS_INVALID_API_KEY';
  }

  if (
    normalizedStatus.includes('توکن') ||
    normalizedStatus.includes('کلید') ||
    normalizedStatus.includes('نام کاربری') ||
    normalizedStatus.includes('رمز عبور') ||
    normalizedStatus.includes('دسترسی') ||
    normalizedStatus.includes('token') ||
    normalizedStatus.includes('unauthorized') ||
    normalizedStatus.includes('invalid key')
  ) {
    return 'SMS_INVALID_API_KEY';
  }

  if (
    normalizedStatus.includes('پارامتر') ||
    normalizedStatus.includes('آرگومان') ||
    normalizedStatus.includes('متغیر') ||
    normalizedStatus.includes('همخوانی ندارد') ||
    normalizedStatus.includes('مطابقت ندارد') ||
    normalizedStatus.includes('args')
  ) {
    return 'SMS_ARGS_MISMATCH';
  }

  if (
    normalizedStatus.includes('الگو') ||
    normalizedStatus.includes('کد متن') ||
    normalizedStatus.includes('تایید نشده') ||
    normalizedStatus.includes('تأیید نشده') ||
    normalizedStatus.includes('پترن') ||
    normalizedStatus.includes('bodyid') ||
    normalizedStatus.includes('pattern')
  ) {
    return 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED';
  }

  if (
    normalizedStatus.includes('اعتبار') ||
    normalizedStatus.includes('شارژ') ||
    normalizedStatus.includes('موجودی') ||
    normalizedStatus.includes('credit')
  ) {
    return 'SMS_INSUFFICIENT_CREDIT';
  }

  if (
    normalizedStatus.includes('شماره') ||
    normalizedStatus.includes('گیرنده') ||
    normalizedStatus.includes('مسدود') ||
    normalizedStatus.includes('لیست سیاه')
  ) {
    return 'SMS_INVALID_RECIPIENT';
  }

  // در برخی نسخه‌های وب‌سرویس ملی‌پیامک، کدهای عددی کوچک در recId (مثلاً -1 تا 35) نشان‌دهنده کد خطا هستند
  if (recId !== undefined && recId !== null && String(recId).trim() !== '') {
    const numericRecId = Number(String(recId).trim());
    if (!Number.isNaN(numericRecId)) {
      if (numericRecId === 0 || numericRecId === -1 || numericRecId === 3) {
        return 'SMS_INVALID_API_KEY';
      }
      if (numericRecId === 2) {
        return 'SMS_INSUFFICIENT_CREDIT';
      }
      if (numericRecId === -2 || numericRecId === -3 || numericRecId === -4 || numericRecId === 16 || numericRecId === 17) {
        return 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED';
      }
      if (numericRecId === -5 || numericRecId === 6 || numericRecId === 11) {
        return 'SMS_INVALID_RECIPIENT';
      }
    }
  }

  return 'SMS_PROVIDER_REJECTED';
}

export function resolveSmsConfig(
  envSource: Record<string, string | undefined> = process.env
): SmsConfig {
  const rawProvider = stripSurroundingQuotes(envSource.SMS_PROVIDER).toLowerCase();
  const validProviders: SmsProviderType[] = [
    'disabled',
    'console',
    'kavenegar',
    'smsir',
    'melipayamak',
    'webhook',
  ];

  const nodeEnv = stripSurroundingQuotes(
    envSource.NODE_ENV ?? 'development'
  ).toLowerCase();
  const defaultProvider: SmsProviderType =
    nodeEnv === 'production' ? 'disabled' : 'console';

  const provider: SmsProviderType = validProviders.includes(
    rawProvider as SmsProviderType
  )
    ? (rawProvider as SmsProviderType)
    : defaultProvider;

  const rawApiKey = stripSurroundingQuotes(envSource.SMS_API_KEY);
  const rawSender = stripSurroundingQuotes(envSource.SMS_SENDER);
  const rawTemplate = normalizeDigitsToEnglish(
    stripSurroundingQuotes(envSource.SMS_OTP_TEMPLATE)
  );
  const rawBookingOwnerTemplate = normalizeDigitsToEnglish(
    stripSurroundingQuotes(envSource.SMS_BOOKING_OWNER_TEMPLATE)
  );
  const rawBookingCustomerTemplate = normalizeDigitsToEnglish(
    stripSurroundingQuotes(envSource.SMS_BOOKING_CUSTOMER_TEMPLATE)
  );
  const rawBookingCancelTemplate = normalizeDigitsToEnglish(
    stripSurroundingQuotes(envSource.SMS_BOOKING_CANCEL_TEMPLATE)
  );
  const rawReminderTemplate = normalizeDigitsToEnglish(
    stripSurroundingQuotes(envSource.SMS_REMINDER_TEMPLATE)
  );
  const rawApiUrl = stripSurroundingQuotes(envSource.SMS_API_URL);

  const envPatternOverrides: SmsPatternOverrideMap = {};
  for (const def of SMS_PATTERN_DEFINITIONS) {
    const val = normalizeSmsBodyId(stripSurroundingQuotes(envSource[def.envVar]));
    if (val) {
      envPatternOverrides[def.key] = { bodyId: val };
    }
  }

  if (provider === 'melipayamak') {
    const { extractedKey, extractedEndpoint } =
      normalizeMelipayamakApiKey(rawApiKey);
    const isTestEnv = nodeEnv === 'test';
    const defaultFor = (key: SmsPatternKey): string | null =>
      isTestEnv ? null : SMS_PATTERN_MAP[key].defaultBodyId || null;
    return {
      provider,
      apiKey: extractedKey || null,
      sender: rawSender || null,
      template: rawTemplate || defaultFor('otp'),
      bookingOwnerTemplate:
        rawBookingOwnerTemplate || defaultFor('bookingOwner'),
      bookingCustomerTemplate:
        rawBookingCustomerTemplate || defaultFor('bookingCustomer'),
      bookingCancelTemplate:
        rawBookingCancelTemplate || defaultFor('bookingCancel'),
      reminderTemplate:
        rawReminderTemplate || DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID,
      patterns: envPatternOverrides,
      apiUrl: rawApiUrl || extractedEndpoint || null,
    };
  }

  return {
    provider,
    apiKey: rawApiKey || null,
    sender: rawSender || null,
    template: rawTemplate || null,
    bookingOwnerTemplate: rawBookingOwnerTemplate || null,
    bookingCustomerTemplate: rawBookingCustomerTemplate || null,
    bookingCancelTemplate: rawBookingCancelTemplate || null,
    reminderTemplate: rawReminderTemplate || null,
    patterns: envPatternOverrides,
    apiUrl: rawApiUrl || null,
  };
}

const smsGatewayConfigFilePath = path.resolve(
  process.cwd(),
  'sms-gateway-config.json'
);

function readPersistedSmsConfig(): SmsConfig | null {
  if (process.env.NODE_ENV === 'test') return null;
  try {
    if (fs.existsSync(smsGatewayConfigFilePath)) {
      const raw = fs.readFileSync(smsGatewayConfigFilePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<SmsConfig>;
      if (parsed && parsed.provider && (parsed.apiKey || parsed.patterns)) {
        return {
          provider: parsed.provider,
          apiKey: parsed.apiKey || null,
          sender: parsed.sender || null,
          template: parsed.template || null,
          bookingOwnerTemplate: parsed.bookingOwnerTemplate || null,
          bookingCustomerTemplate: parsed.bookingCustomerTemplate || null,
          bookingCancelTemplate: parsed.bookingCancelTemplate || null,
          reminderTemplate:
            parsed.reminderTemplate ||
            (parsed.provider === 'melipayamak'
              ? DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID
              : null),
          patterns: sanitizeSmsPatternOverrideMap(parsed.patterns),
          apiUrl: parsed.apiUrl || null,
        };
      }
    }
  } catch {
    // ignore read error
  }
  return null;
}

function writePersistedSmsConfig(cfg: SmsConfig | null): void {
  if (process.env.NODE_ENV === 'test') return;
  try {
    if (!cfg) {
      if (fs.existsSync(smsGatewayConfigFilePath)) {
        fs.unlinkSync(smsGatewayConfigFilePath);
      }
      return;
    }
    fs.writeFileSync(
      smsGatewayConfigFilePath,
      JSON.stringify(cfg, null, 2),
      'utf-8'
    );
  } catch {
    // ignore write error
  }
}

let runtimeSmsOverride: SmsConfig | null = readPersistedSmsConfig();
let runtimePatternOverrides: SmsPatternOverrideMap =
  runtimeSmsOverride?.patterns
    ? sanitizeSmsPatternOverrideMap(runtimeSmsOverride.patterns)
    : {};

export function hydrateRuntimeSmsPatterns(
  patterns: SmsPatternOverrideMap | null | undefined
): void {
  const clean = sanitizeSmsPatternOverrideMap(patterns);
  runtimePatternOverrides = {
    ...runtimePatternOverrides,
    ...clean,
  };
  if (runtimeSmsOverride) {
    runtimeSmsOverride = {
      ...runtimeSmsOverride,
      patterns: runtimePatternOverrides,
    };
  }
}

export function setRuntimeSmsPatterns(
  patterns: SmsPatternOverrideMap
): SmsPatternOverrideMap {
  const clean = sanitizeSmsPatternOverrideMap(patterns);
  runtimePatternOverrides = {
    ...runtimePatternOverrides,
    ...clean,
  };
  if (runtimeSmsOverride) {
    const pick = (key: SmsPatternKey, fallback: string | null | undefined) => {
      const ov = runtimePatternOverrides[key];
      if (ov && ov.bodyId !== undefined) return ov.bodyId || null;
      return fallback ?? null;
    };
    runtimeSmsOverride = {
      ...runtimeSmsOverride,
      template: pick('otp', runtimeSmsOverride.template),
      bookingOwnerTemplate: pick(
        'bookingOwner',
        runtimeSmsOverride.bookingOwnerTemplate
      ),
      bookingCustomerTemplate: pick(
        'bookingCustomer',
        runtimeSmsOverride.bookingCustomerTemplate
      ),
      bookingCancelTemplate: pick(
        'bookingCancel',
        runtimeSmsOverride.bookingCancelTemplate
      ),
      reminderTemplate: pick('reminder', runtimeSmsOverride.reminderTemplate),
      patterns: runtimePatternOverrides,
    };
    writePersistedSmsConfig(runtimeSmsOverride);
  }
  return runtimePatternOverrides;
}

export function getRuntimeSmsPatterns(): SmsPatternOverrideMap {
  return runtimePatternOverrides;
}

export function setRuntimeSmsOverride(input: {
  provider?: SmsProviderType;
  apiKey?: string | null;
  sender?: string | null;
  template?: string | null;
  bookingOwnerTemplate?: string | null;
  bookingCustomerTemplate?: string | null;
  bookingCancelTemplate?: string | null;
  reminderTemplate?: string | null;
  patterns?: SmsPatternOverrideMap;
  apiUrl?: string | null;
} | null): SmsConfig | null {
  if (!input) {
    runtimeSmsOverride = null;
    runtimePatternOverrides = {};
    writePersistedSmsConfig(null);
    return null;
  }

  const provider: SmsProviderType = input.provider ?? 'melipayamak';
  const rawKey = stripSurroundingQuotes(input.apiKey ?? '');
  const rawSender = stripSurroundingQuotes(input.sender ?? '');
  const rawTemplate = normalizeDigitsToEnglish(
    stripSurroundingQuotes(input.template ?? '')
  );
  const rawBookingOwner = normalizeDigitsToEnglish(
    stripSurroundingQuotes(
      input.bookingOwnerTemplate ?? runtimeSmsOverride?.bookingOwnerTemplate ?? ''
    )
  );
  const rawBookingCustomer = normalizeDigitsToEnglish(
    stripSurroundingQuotes(
      input.bookingCustomerTemplate ??
        runtimeSmsOverride?.bookingCustomerTemplate ??
        ''
    )
  );
  const rawBookingCancel = normalizeDigitsToEnglish(
    stripSurroundingQuotes(
      input.bookingCancelTemplate ??
        runtimeSmsOverride?.bookingCancelTemplate ??
        ''
    )
  );
  const rawReminderTemplate = normalizeDigitsToEnglish(
    stripSurroundingQuotes(
      input.reminderTemplate ?? runtimeSmsOverride?.reminderTemplate ?? ''
    )
  );
  const mergedPatterns: SmsPatternOverrideMap = {
    ...runtimePatternOverrides,
    ...sanitizeSmsPatternOverrideMap(input.patterns),
  };
  if (input.template !== undefined && rawTemplate) {
    mergedPatterns.otp = { ...mergedPatterns.otp, bodyId: rawTemplate };
  }
  if (input.bookingOwnerTemplate !== undefined) {
    mergedPatterns.bookingOwner = {
      ...mergedPatterns.bookingOwner,
      bodyId: rawBookingOwner,
    };
  }
  if (input.bookingCustomerTemplate !== undefined) {
    mergedPatterns.bookingCustomer = {
      ...mergedPatterns.bookingCustomer,
      bodyId: rawBookingCustomer,
    };
  }
  if (input.bookingCancelTemplate !== undefined) {
    mergedPatterns.bookingCancel = {
      ...mergedPatterns.bookingCancel,
      bodyId: rawBookingCancel,
    };
  }
  if (input.reminderTemplate !== undefined) {
    mergedPatterns.reminder = {
      ...mergedPatterns.reminder,
      bodyId: rawReminderTemplate,
    };
  }
  runtimePatternOverrides = mergedPatterns;
  const rawUrl = stripSurroundingQuotes(input.apiUrl ?? '');

  if (provider === 'melipayamak') {
    const { extractedKey, extractedEndpoint } =
      normalizeMelipayamakApiKey(rawKey);
    runtimeSmsOverride = {
      provider: 'melipayamak',
      apiKey: extractedKey || null,
      sender: rawSender || null,
      template: rawTemplate || null,
      bookingOwnerTemplate: rawBookingOwner || null,
      bookingCustomerTemplate: rawBookingCustomer || null,
      bookingCancelTemplate: rawBookingCancel || null,
      reminderTemplate:
        rawReminderTemplate || DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID,
      patterns: mergedPatterns,
      apiUrl: rawUrl || extractedEndpoint || null,
    };
    writePersistedSmsConfig(runtimeSmsOverride);
    return runtimeSmsOverride;
  }

  runtimeSmsOverride = {
    provider,
    apiKey: rawKey || null,
    sender: rawSender || null,
    template: rawTemplate || null,
    bookingOwnerTemplate: rawBookingOwner || null,
    bookingCustomerTemplate: rawBookingCustomer || null,
    bookingCancelTemplate: rawBookingCancel || null,
    reminderTemplate: rawReminderTemplate || null,
    patterns: mergedPatterns,
    apiUrl: rawUrl || null,
  };
  writePersistedSmsConfig(runtimeSmsOverride);
  return runtimeSmsOverride;
}

export function getRuntimeSmsOverride(): SmsConfig | null {
  return runtimeSmsOverride;
}

export function resolveEffectiveSmsConfig(baseConfig: SmsConfig): SmsConfig {
  if (!runtimeSmsOverride && process.env.NODE_ENV !== 'test') {
    runtimeSmsOverride = readPersistedSmsConfig();
    if (runtimeSmsOverride?.patterns) {
      runtimePatternOverrides = {
        ...sanitizeSmsPatternOverrideMap(runtimeSmsOverride.patterns),
        ...runtimePatternOverrides,
      };
    }
  }
  const mergedPatterns: SmsPatternOverrideMap = {
    ...sanitizeSmsPatternOverrideMap(baseConfig.patterns),
    ...sanitizeSmsPatternOverrideMap(runtimeSmsOverride?.patterns),
    ...runtimePatternOverrides,
  };

  if (!runtimeSmsOverride) {
    const reminderId =
      mergedPatterns.reminder?.bodyId !== undefined
        ? mergedPatterns.reminder.bodyId || null
        : baseConfig.reminderTemplate ||
          (baseConfig.provider === 'melipayamak'
            ? DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID
            : null);
    return {
      ...baseConfig,
      template: mergedPatterns.otp?.bodyId || baseConfig.template,
      bookingOwnerTemplate:
        mergedPatterns.bookingOwner?.bodyId !== undefined
          ? mergedPatterns.bookingOwner.bodyId || null
          : baseConfig.bookingOwnerTemplate,
      bookingCustomerTemplate:
        mergedPatterns.bookingCustomer?.bodyId !== undefined
          ? mergedPatterns.bookingCustomer.bodyId || null
          : baseConfig.bookingCustomerTemplate,
      bookingCancelTemplate:
        mergedPatterns.bookingCancel?.bodyId !== undefined
          ? mergedPatterns.bookingCancel.bodyId || null
          : baseConfig.bookingCancelTemplate,
      reminderTemplate: reminderId,
      patterns: mergedPatterns,
    };
  }
  const effectiveProvider =
    runtimeSmsOverride.provider !== 'disabled'
      ? runtimeSmsOverride.provider
      : baseConfig.provider;
  const pickId = (
    key: SmsPatternKey,
    overrideVal: string | null | undefined,
    baseVal: string | null | undefined,
    fallbackDefault: string | null = null
  ) => {
    if (mergedPatterns[key]?.bodyId !== undefined) {
      return mergedPatterns[key]!.bodyId || null;
    }
    return overrideVal || baseVal || fallbackDefault;
  };
  return {
    provider: effectiveProvider,
    apiKey: runtimeSmsOverride.apiKey || baseConfig.apiKey,
    sender: runtimeSmsOverride.sender || baseConfig.sender,
    template: pickId('otp', runtimeSmsOverride.template, baseConfig.template),
    bookingOwnerTemplate: pickId(
      'bookingOwner',
      runtimeSmsOverride.bookingOwnerTemplate,
      baseConfig.bookingOwnerTemplate
    ),
    bookingCustomerTemplate: pickId(
      'bookingCustomer',
      runtimeSmsOverride.bookingCustomerTemplate,
      baseConfig.bookingCustomerTemplate
    ),
    bookingCancelTemplate: pickId(
      'bookingCancel',
      runtimeSmsOverride.bookingCancelTemplate,
      baseConfig.bookingCancelTemplate
    ),
    reminderTemplate: pickId(
      'reminder',
      runtimeSmsOverride.reminderTemplate,
      baseConfig.reminderTemplate,
      effectiveProvider === 'melipayamak'
        ? DEFAULT_MELIPAYAMAK_REMINDER_TEMPLATE_ID
        : null
    ),
    patterns: mergedPatterns,
    apiUrl: runtimeSmsOverride.apiUrl || baseConfig.apiUrl,
  };
}

export function getEffectiveSmsPatternStateMap(
  config: SmsConfig,
  nodeEnv: 'development' | 'production' | 'test' = process.env.NODE_ENV ===
    'test'
    ? 'test'
    : 'production'
): Record<SmsPatternKey, SmsPatternRuntimeState> {
  const envFallbacks: Partial<Record<SmsPatternKey, string | null | undefined>> = {
    otp: config.template ?? process.env.SMS_OTP_TEMPLATE,
    bookingOwner:
      config.bookingOwnerTemplate ?? process.env.SMS_BOOKING_OWNER_TEMPLATE,
    bookingCustomer:
      config.bookingCustomerTemplate ??
      process.env.SMS_BOOKING_CUSTOMER_TEMPLATE,
    bookingCancel:
      config.bookingCancelTemplate ?? process.env.SMS_BOOKING_CANCEL_TEMPLATE,
    reminder: config.reminderTemplate ?? process.env.SMS_REMINDER_TEMPLATE,
    bookingReschedule: process.env.SMS_BOOKING_RESCHEDULE_TEMPLATE,
    ownerCancelNotice: process.env.SMS_OWNER_CANCEL_TEMPLATE,
    affiliationInvite: process.env.SMS_AFFILIATION_INVITE_TEMPLATE,
    workshopWelcome: process.env.SMS_WORKSHOP_WELCOME_TEMPLATE,
    workshopInstallmentPaid: process.env.SMS_WORKSHOP_INSTALLMENT_PAID_TEMPLATE,
    workshopInstallmentReminder:
      process.env.SMS_WORKSHOP_INSTALLMENT_REMINDER_TEMPLATE,
    settlementPaid: process.env.SMS_SETTLEMENT_PAID_TEMPLATE,
    subscriptionExpiry: process.env.SMS_SUBSCRIPTION_EXPIRY_TEMPLATE,
    newBusinessAdmin: process.env.SMS_NEW_BUSINESS_TEMPLATE,
    businessApproval: process.env.SMS_BUSINESS_APPROVAL_TEMPLATE,
  };
  return resolveFullSmsPatternStateMap(
    config.patterns,
    envFallbacks,
    config.provider === 'melipayamak' && nodeEnv !== 'test'
  );
}

export function resolvePatternDispatchTarget(
  config: SmsConfig,
  key: SmsPatternKey,
  nodeEnv: 'development' | 'production' | 'test' = process.env.NODE_ENV ===
    'test'
    ? 'test'
    : 'production'
): { enabled: boolean; bodyId: string | null; text: string } {
  const stateMap = getEffectiveSmsPatternStateMap(config, nodeEnv);
  const state = stateMap[key];
  return {
    enabled: state.enabled,
    bodyId: state.bodyId || null,
    text: state.text,
  };
}

export function maskApiKeyForDisplay(apiKey: string | null): string | null {
  if (!apiKey) return null;
  const trimmed = apiKey.trim();
  if (trimmed.length <= 8) return '****';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

/**
 * ارسال واقعی پیامک کد یک‌بارمصرف (OTP) از طریق درگاه پیامکی تنظیم‌شده
 * - در محیط Production:
 *   ۱. حالت‌های آزمایشی ('console' یا 'disabled') غیرمجاز هستند و خطای SMS_GATEWAY_NOT_CONFIGURED برمی‌گردانند.
 *   ۲. هیچ کد ثابتی وجود ندارد و کد OTP یا کلید API هرگز در خروجی یا لاگ Production چاپ نمی‌شود.
 *   ۳. موفقیت ارسال تنها پس از دریافت تاییدیه HTTP 200 معتبر و شناسه پیگیری واقعی (recId) از سرویس‌دهنده گزارش می‌شود.
 */
export async function sendOtpSmsViaGateway(
  phone: string,
  otpCode: string,
  config: SmsConfig,
  nodeEnv: 'development' | 'production' | 'test'
): Promise<SmsDeliveryResult> {
  if (nodeEnv === 'production') {
    if (
      config.provider === 'disabled' ||
      config.provider === 'console' ||
      !config.apiKey
    ) {
      logSmsGatewayFailure({
        provider: config.provider,
        errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
        phone,
        detail:
          'SMS_PROVIDER is disabled/console or SMS_API_KEY is empty in production.',
        apiKey: config.apiKey,
        otpCode,
      });
      return {
        sent: false,
        provider: config.provider,
        errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
      };
    }
  } else {
    if (config.provider === 'disabled') {
      return {
        sent: false,
        provider: 'disabled',
        errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
      };
    }
    if (config.provider === 'console') {
      if (nodeEnv === 'development') {
        console.info(
          `[Timeto Dev SMS] OTP generated for ${maskPhoneForLog(phone)} (dev console mode)`
        );
      }
      return {
        sent: true,
        provider: 'console',
        providerMessageId: `dev-console-${Date.now()}`,
      };
    }
    if (!config.apiKey) {
      return {
        sent: false,
        provider: config.provider,
        errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
      };
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    if (config.provider === 'kavenegar') {
      const template = config.template || 'timeto-verify';
      const url = new URL(
        `https://api.kavenegar.com/v1/${encodeURIComponent(
          config.apiKey!
        )}/verify/lookup.json`
      );
      url.searchParams.set('receptor', phone);
      url.searchParams.set('token', otpCode);
      url.searchParams.set('template', template);

      const res = await fetch(url.toString(), {
        method: 'POST',
        signal: controller.signal,
      });

      if (!res.ok) {
        logSmsGatewayFailure({
          provider: 'kavenegar',
          errorCode: 'SMS_PROVIDER_REJECTED',
          phone,
          httpStatus: res.status,
          apiKey: config.apiKey,
          otpCode,
        });
        return {
          sent: false,
          provider: 'kavenegar',
          errorCode: 'SMS_PROVIDER_REJECTED',
          httpStatus: res.status,
        };
      }

      const data = (await res.json()) as {
        return?: { status?: number; message?: string };
        entries?: Array<{ messageid?: number | string }>;
      };
      if (data?.return?.status !== 200) {
        logSmsGatewayFailure({
          provider: 'kavenegar',
          errorCode: 'SMS_PROVIDER_REJECTED',
          phone,
          httpStatus: res.status,
          providerStatus: data?.return?.message,
          apiKey: config.apiKey,
          otpCode,
        });
        return {
          sent: false,
          provider: 'kavenegar',
          errorCode: 'SMS_PROVIDER_REJECTED',
          httpStatus: res.status,
        };
      }

      return {
        sent: true,
        provider: 'kavenegar',
        providerMessageId: String(data.entries?.[0]?.messageid ?? 'kavenegar-ok'),
      };
    }

    if (config.provider === 'smsir') {
      const templateId = Number(config.template);
      if (!Number.isInteger(templateId) || templateId <= 0) {
        logSmsGatewayFailure({
          provider: 'smsir',
          errorCode: 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED',
          phone,
          bodyId: config.template,
          detail: 'SMS_OTP_TEMPLATE must be a positive integer TemplateId.',
          apiKey: config.apiKey,
          otpCode,
        });
        return {
          sent: false,
          provider: 'smsir',
          errorCode: 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED',
        };
      }

      const res = await fetch('https://api.sms.ir/v1/send/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-api-key': config.apiKey!,
        },
        body: JSON.stringify({
          mobile: phone,
          templateId,
          parameters: [{ name: 'CODE', value: otpCode }],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        logSmsGatewayFailure({
          provider: 'smsir',
          errorCode: 'SMS_PROVIDER_REJECTED',
          phone,
          bodyId: templateId,
          httpStatus: res.status,
          apiKey: config.apiKey,
          otpCode,
        });
        return {
          sent: false,
          provider: 'smsir',
          errorCode: 'SMS_PROVIDER_REJECTED',
          httpStatus: res.status,
        };
      }

      const data = (await res.json()) as {
        status?: number;
        message?: string;
        data?: { messageId?: number | string };
      };
      if (data?.status !== 1) {
        logSmsGatewayFailure({
          provider: 'smsir',
          errorCode: 'SMS_PROVIDER_REJECTED',
          phone,
          bodyId: templateId,
          httpStatus: res.status,
          providerStatus: data?.message,
          apiKey: config.apiKey,
          otpCode,
        });
        return {
          sent: false,
          provider: 'smsir',
          errorCode: 'SMS_PROVIDER_REJECTED',
          httpStatus: res.status,
        };
      }

      return {
        sent: true,
        provider: 'smsir',
        providerMessageId: String(data.data?.messageId ?? 'smsir-ok'),
      };
    }

    if (config.provider === 'melipayamak') {
      const normalizedTemplate = normalizeDigitsToEnglish(
        stripSurroundingQuotes(config.template ?? '')
      );
      const bodyId = Number(normalizedTemplate);
      if (!Number.isInteger(bodyId) || bodyId <= 0) {
        logSmsGatewayFailure({
          provider: 'melipayamak',
          errorCode: 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED',
          phone,
          bodyId: config.template,
          detail:
            'SMS_OTP_TEMPLATE برای ملی‌پیامک باید کد عددی مثبت الگو (bodyId) باشد.',
          apiKey: config.apiKey,
          otpCode,
        });
        return {
          sent: false,
          provider: 'melipayamak',
          errorCode: 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED',
        };
      }

      const { extractedKey, extractedEndpoint } = normalizeMelipayamakApiKey(
        config.apiKey!
      );
      const endpoint =
        config.apiUrl ||
        extractedEndpoint ||
        `https://console.melipayamak.com/api/send/shared/${encodeURIComponent(
          extractedKey
        )}`;

      const cleanRecipient = normalizeDigitsToEnglish(phone).replace(/\D/g, '');
      const cleanOtpArg = String(normalizeDigitsToEnglish(otpCode).trim());
      const requestBody = JSON.stringify({
        bodyId,
        to: cleanRecipient,
        args: [cleanOtpArg],
      });

      let res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: requestBody,
        signal: controller.signal,
      });

      // در کنسول ملی‌پیامک گاهی توکن ۳۲ کاراکتری بدون خط تیره (UUID بدون -) در URL قرار می‌گیرد
      if (
        res.status === 404 &&
        !config.apiUrl &&
        !extractedEndpoint &&
        extractedKey.includes('-')
      ) {
        const dashlessKey = extractedKey.replace(/-/g, '');
        const fallbackEndpoint = `https://console.melipayamak.com/api/send/shared/${encodeURIComponent(
          dashlessKey
        )}`;
        res = await fetch(fallbackEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: requestBody,
          signal: controller.signal,
        });
      }

      const rawResponseText = await res.text();
      let data: { recId?: number | string; status?: string } | null = null;
      try {
        data = rawResponseText
          ? (JSON.parse(rawResponseText) as {
              recId?: number | string;
              status?: string;
            })
          : null;
      } catch {
        data = null;
      }

      const providerStatusText =
        typeof data?.status === 'string'
          ? data.status.trim()
          : rawResponseText.slice(0, 160).trim();

      if (!res.ok) {
        const errorCode = classifyMelipayamakFailure(
          res.status,
          providerStatusText,
          data?.recId
        );
        logSmsGatewayFailure({
          provider: 'melipayamak',
          errorCode,
          phone: cleanRecipient,
          bodyId,
          httpStatus: res.status,
          providerStatus: providerStatusText,
          apiKey: extractedKey,
          otpCode: cleanOtpArg,
        });
        return {
          sent: false,
          provider: 'melipayamak',
          errorCode,
          providerStatusText,
          httpStatus: res.status,
        };
      }

      const recIdStr =
        data?.recId !== undefined && data?.recId !== null
          ? String(data.recId).trim()
          : '';
      const numericRecId = recIdStr ? Number(recIdStr) : Number.NaN;
      // در کنسول ملی‌پیامک، ارسال موفق دارای recId بزرگ‌تر از 100 (شناسه یکتای پیامک) است؛
      // نبود recId یا اعداد کوچک/منفی یا وجود پیام خطا در status به معنای رد شدن ارسال است.
      const hasValidTrackingRecId =
        Boolean(recIdStr) &&
        (Number.isNaN(numericRecId) || numericRecId > 100);

      if (!hasValidTrackingRecId) {
        const errorCode = classifyMelipayamakFailure(
          res.status,
          providerStatusText,
          data?.recId
        );
        logSmsGatewayFailure({
          provider: 'melipayamak',
          errorCode,
          phone: cleanRecipient,
          bodyId,
          httpStatus: res.status,
          providerStatus: providerStatusText || `recId=${recIdStr || 'empty'}`,
          apiKey: extractedKey,
          otpCode: cleanOtpArg,
        });
        return {
          sent: false,
          provider: 'melipayamak',
          errorCode,
          providerStatusText,
          httpStatus: res.status,
        };
      }

      return {
        sent: true,
        provider: 'melipayamak',
        providerMessageId: recIdStr,
        httpStatus: res.status,
      };
    }

    if (config.provider === 'webhook') {
      if (!config.apiUrl) {
        return {
          sent: false,
          provider: 'webhook',
          errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
        };
      }

      const res = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey!}`,
        },
        body: JSON.stringify({
          phone,
          code: otpCode,
          sender: config.sender,
          template: config.template,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        logSmsGatewayFailure({
          provider: 'webhook',
          errorCode: 'SMS_PROVIDER_REJECTED',
          phone,
          httpStatus: res.status,
          apiKey: config.apiKey,
          otpCode,
        });
        return {
          sent: false,
          provider: 'webhook',
          errorCode: 'SMS_PROVIDER_REJECTED',
          httpStatus: res.status,
        };
      }

      return {
        sent: true,
        provider: 'webhook',
        providerMessageId: `webhook-${Date.now()}`,
      };
    }

    return {
      sent: false,
      provider: config.provider,
      errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logSmsGatewayFailure({
      provider: config.provider,
      errorCode: 'SMS_NETWORK_OR_TIMEOUT_ERROR',
      phone,
      bodyId: config.template,
      detail: errMsg,
      apiKey: config.apiKey,
      otpCode,
    });
    return {
      sent: false,
      provider: config.provider,
      errorCode: 'SMS_NETWORK_OR_TIMEOUT_ERROR',
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * ارسال پیامک خدماتی چندپارامتری (پترن ثبت نوبت، تایید نوبت و یادآور قبل از نوبت در ملی‌پیامک)
 * اگر متغیر محیطی پترن اختصاصی (مثلاً SMS_BOOKING_OWNER_TEMPLATE یا SMS_REMINDER_TEMPLATE) تنظیم شده باشد،
 * آرایه کامل args به آن bodyId ارسال می‌شود؛ و اگر هنوز تنظیم نشده باشد، به صورت هوشمند به پترن تک‌پارامتری SMS_OTP_TEMPLATE سوییچ می‌کند تا ارسال پیامک با خطای عدم تطابق پارامتر مواجه نشود.
 */
export async function sendPatternSmsViaGateway(params: {
  phone: string;
  args: string[];
  fallbackSingleArg: string;
  customTemplateId?: string | null;
  strictDedicatedPattern?: boolean;
  config: SmsConfig;
  nodeEnv: 'development' | 'production' | 'test';
}): Promise<SmsDeliveryResult> {
  const {
    phone,
    args,
    fallbackSingleArg,
    customTemplateId,
    strictDedicatedPattern = false,
    config,
    nodeEnv,
  } = params;

  const trimmedCustomTemplate = stripSurroundingQuotes(
    customTemplateId ?? undefined
  );
  const hasDedicatedPattern =
    Boolean(trimmedCustomTemplate) &&
    /^\d+$/.test(normalizeDigitsToEnglish(trimmedCustomTemplate));

  const sendWithSingleArgFallback = async (): Promise<SmsDeliveryResult> => {
    const firstAttempt = await sendOtpSmsViaGateway(
      phone,
      fallbackSingleArg,
      config,
      nodeEnv
    );
    if (firstAttempt.sent || config.provider !== 'melipayamak') {
      return firstAttempt;
    }
    // اگر پترن تک‌متغیره ملی‌پیامک به دلیل فاصله (Space) خطا داد، نسخه بدون فاصله یا کد عددی ارسال شود
    const compactArg = fallbackSingleArg.trim().replace(/\s+/g, '-');
    if (compactArg && compactArg !== fallbackSingleArg) {
      const secondAttempt = await sendOtpSmsViaGateway(
        phone,
        compactArg,
        config,
        nodeEnv
      );
      if (secondAttempt.sent) {
        return secondAttempt;
      }
    }
    const digitsOnly = normalizeDigitsToEnglish(fallbackSingleArg).replace(
      /\D/g,
      ''
    );
    const numericFallback =
      digitsOnly.length >= 4 ? digitsOnly.slice(-6) : '140524';
    return sendOtpSmsViaGateway(phone, numericFallback, config, nodeEnv);
  };

  // اگر پترن چندپارامتری اختصاصی تعریف نشده و درگاه غیر از ملی‌پیامک است
  if (config.provider !== 'melipayamak') {
    return sendWithSingleArgFallback();
  }

  const { extractedKey, extractedEndpoint } = normalizeMelipayamakApiKey(
    config.apiKey || ''
  );
  if (!extractedKey) {
    return {
      sent: false,
      provider: 'melipayamak',
      errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
    };
  }

  const endpoint =
    config.apiUrl ||
    extractedEndpoint ||
    `https://console.melipayamak.com/api/send/shared/${encodeURIComponent(
      extractedKey
    )}`;
  const cleanRecipient = normalizeDigitsToEnglish(phone).replace(/\D/g, '');
  const cleanArgs = args.map((a) => String(a ?? '').trim());

  // جمع‌آوری شناسه‌های الگوی کاندید: ابتدا الگوی اختصاصی نوبت (در صورت وجود)، سپس الگوی اصلی (SMS_OTP_TEMPLATE)
  const candidateBodyIds: number[] = [];
  if (hasDedicatedPattern) {
    const customIdNum = Number.parseInt(
      normalizeDigitsToEnglish(trimmedCustomTemplate),
      10
    );
    if (!Number.isNaN(customIdNum) && customIdNum > 0) {
      candidateBodyIds.push(customIdNum);
    }
  }
  if (!strictDedicatedPattern || !hasDedicatedPattern) {
    const mainTemplateClean = normalizeDigitsToEnglish(
      stripSurroundingQuotes(config.template ?? undefined)
    );
    if (/^\d+$/.test(mainTemplateClean)) {
      const mainIdNum = Number.parseInt(mainTemplateClean, 10);
      if (
        !Number.isNaN(mainIdNum) &&
        mainIdNum > 0 &&
        !candidateBodyIds.includes(mainIdNum)
      ) {
        candidateBodyIds.push(mainIdNum);
      }
    }
  }

  if (candidateBodyIds.length === 0) {
    return sendWithSingleArgFallback();
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    // لیست کاندیدهای آرایه args برای تطبیق خودکار با پترن‌های ۴، ۳، ۲ و ۱ متغیره در ملی‌پیامک:
    const candidateArgsList: string[][] =
      strictDedicatedPattern && hasDedicatedPattern ? [cleanArgs] : [cleanArgs];
    if (!strictDedicatedPattern || !hasDedicatedPattern) {
      if (cleanArgs.length === 4) {
        candidateArgsList.push([cleanArgs[0], cleanArgs[2], cleanArgs[3]]);
        candidateArgsList.push([cleanArgs[0], cleanArgs[1], cleanArgs[2]]);
        candidateArgsList.push([
          cleanArgs[0],
          `${cleanArgs[2]} ساعت ${cleanArgs[3]}`,
        ]);
        candidateArgsList.push([cleanArgs[0], cleanArgs[1]]);
      }
      candidateArgsList.push([fallbackSingleArg]);
      const compactSingle = fallbackSingleArg.trim().replace(/\s+/g, '-');
      if (compactSingle && compactSingle !== fallbackSingleArg) {
        candidateArgsList.push([compactSingle]);
      }
    }

    let lastHttpStatus: number | undefined;
    let lastProviderStatus: string | undefined;
    let lastRecId: string | undefined;

    for (const targetBodyId of candidateBodyIds) {
      for (const candidateArgs of candidateArgsList) {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            bodyId: targetBodyId,
            to: cleanRecipient,
            args: candidateArgs,
          }),
          signal: controller.signal,
        });
        const rawText = await res.text();
        let parsed: { recId?: number | string; status?: string } | null = null;
        try {
          parsed = rawText ? JSON.parse(rawText) : null;
        } catch {
          parsed = null;
        }
        const recIdStr = parsed?.recId ? String(parsed.recId).trim() : '';
        const numericRecId = recIdStr ? Number(recIdStr) : Number.NaN;
        if (
          res.ok &&
          recIdStr &&
          (Number.isNaN(numericRecId) || numericRecId > 100)
        ) {
          return {
            sent: true,
            provider: 'melipayamak',
            providerMessageId: recIdStr,
            httpStatus: res.status,
          };
        }
        lastHttpStatus = res.status;
        lastProviderStatus = parsed?.status;
        lastRecId = recIdStr || undefined;
      }
    }

    if (strictDedicatedPattern && hasDedicatedPattern) {
      const errorCode = classifyMelipayamakFailure(
        lastHttpStatus ?? 500,
        lastProviderStatus ?? '',
        lastRecId
      );
      logSmsGatewayFailure({
        provider: 'melipayamak',
        errorCode,
        phone: cleanRecipient,
        bodyId: candidateBodyIds[0],
        httpStatus: lastHttpStatus,
        providerStatus: lastProviderStatus,
        apiKey: config.apiKey,
        otpCode: '',
      });
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode,
        providerStatusText: lastProviderStatus,
        httpStatus: lastHttpStatus,
      };
    }

    const cleanSender = stripSurroundingQuotes(config.sender ?? undefined);
    if (cleanSender) {
      const simpleEndpoint = `https://console.melipayamak.com/api/send/simple/${encodeURIComponent(
        extractedKey
      )}`;
      const simpleRes = await fetch(simpleEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          from: cleanSender,
          to: cleanRecipient,
          text: fallbackSingleArg,
        }),
        signal: controller.signal,
      }).catch(() => null);
      if (simpleRes && simpleRes.ok) {
        const simpleRaw = await simpleRes.text();
        let simpleParsed: { recId?: number | string } | null = null;
        try {
          simpleParsed = simpleRaw ? JSON.parse(simpleRaw) : null;
        } catch {
          simpleParsed = null;
        }
        const simpleRecId = simpleParsed?.recId
          ? String(simpleParsed.recId).trim()
          : '';
        if (simpleRecId) {
          return {
            sent: true,
            provider: 'melipayamak',
            providerMessageId: simpleRecId,
            httpStatus: simpleRes.status,
          };
        }
      }
    }

    return sendWithSingleArgFallback();
  } catch (err) {
    if (strictDedicatedPattern && hasDedicatedPattern) {
      logSmsGatewayFailure({
        provider: 'melipayamak',
        errorCode: 'SMS_NETWORK_OR_TIMEOUT_ERROR',
        phone: cleanRecipient,
        bodyId: candidateBodyIds[0],
        detail: err instanceof Error ? err.message : 'Network error',
        apiKey: config.apiKey,
        otpCode: '',
      });
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode: 'SMS_NETWORK_OR_TIMEOUT_ERROR',
      };
    }
    return sendWithSingleArgFallback();
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * ارسال پیامک لغو نوبت به مشتری:
 * ۱) هرگز از الگوی تایید نوبت (SMS_BOOKING_CUSTOMER_TEMPLATE که حاوی عبارت «تایید شد» است) استفاده نمی‌کند.
 * ۲) در صورت تعریف الگوی اختصاصی لغو نوبت (SMS_BOOKING_CANCEL_TEMPLATE)، فقط با همان الگو ارسال می‌کند.
 * ۳) در غیر این صورت، اگر شماره خط ارسال‌کننده در ملی‌پیامک تنظیم شده باشد (یا درگاه webhook/console باشد)، متن دقیق و شفاف لغو نوبت را می‌فرستد.
 */
export async function sendCancellationNoticeSmsViaGateway(params: {
  phone: string;
  args: string[];
  messageText: string;
  cancelTemplateId?: string | null;
  config: SmsConfig;
  nodeEnv: 'development' | 'production' | 'test';
}): Promise<SmsDeliveryResult> {
  const { phone, args, messageText, cancelTemplateId, config, nodeEnv } = params;

  const trimmedCancelTemplate = stripSurroundingQuotes(
    cancelTemplateId ?? config.bookingCancelTemplate ?? undefined
  );
  const hasDedicatedCancelPattern =
    Boolean(trimmedCancelTemplate) &&
    /^\d+$/.test(normalizeDigitsToEnglish(trimmedCancelTemplate));

  if (config.provider === 'disabled') {
    return {
      sent: false,
      provider: 'disabled',
      errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
    };
  }

  if (config.provider === 'console') {
    if (nodeEnv === 'development') {
      console.info(
        `[Timeto Dev SMS] Cancellation notice for ${maskPhoneForLog(phone)}: ${messageText}`
      );
    }
    return {
      sent: true,
      provider: 'console',
      providerMessageId: `dev-cancel-${Date.now()}`,
    };
  }

  if (hasDedicatedCancelPattern && config.provider === 'melipayamak') {
    const { extractedKey, extractedEndpoint } = normalizeMelipayamakApiKey(
      config.apiKey || ''
    );
    if (!extractedKey) {
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
      };
    }
    const endpoint =
      config.apiUrl ||
      extractedEndpoint ||
      `https://console.melipayamak.com/api/send/shared/${encodeURIComponent(
        extractedKey
      )}`;
    const bodyId = Number.parseInt(
      normalizeDigitsToEnglish(trimmedCancelTemplate),
      10
    );
    const cleanRecipient = normalizeDigitsToEnglish(phone).replace(/\D/g, '');
    const cleanArgs = args.map((a) => String(a ?? '').trim());
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          bodyId,
          to: cleanRecipient,
          args: cleanArgs,
        }),
        signal: controller.signal,
      });
      const rawText = await res.text();
      let parsed: { recId?: number | string } | null = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }
      const recIdStr = parsed?.recId ? String(parsed.recId).trim() : '';
      const numericRecId = recIdStr ? Number(recIdStr) : Number.NaN;
      if (
        res.ok &&
        recIdStr &&
        (Number.isNaN(numericRecId) || numericRecId > 100)
      ) {
        return {
          sent: true,
          provider: 'melipayamak',
          providerMessageId: recIdStr,
          httpStatus: res.status,
        };
      }
    } catch {
      // ادامه به ارسال متن مستقیم در صورت نبود خطا یا داشتن شماره خط
    } finally {
      clearTimeout(timeout);
    }
  }

  if (config.provider === 'melipayamak') {
    const { extractedKey } = normalizeMelipayamakApiKey(config.apiKey || '');
    const senderNum = normalizeDigitsToEnglish(config.sender || '').trim();
    if (!extractedKey || !senderNum) {
      // هرگز به پترن تایید نوبت یا OTP برنگردد تا متن اشتباه «تایید شد» ارسال نشود
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode: 'SMS_TEMPLATE_INVALID_OR_UNAPPROVED',
      };
    }
    const cleanRecipient = normalizeDigitsToEnglish(phone).replace(/\D/g, '');
    const simpleEndpoint = `https://console.melipayamak.com/api/send/simple/${encodeURIComponent(
      extractedKey
    )}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(simpleEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          from: senderNum,
          to: cleanRecipient,
          text: messageText,
        }),
        signal: controller.signal,
      });
      const rawText = await res.text();
      let parsed: { recId?: number | string } | null = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }
      const recIdStr = parsed?.recId ? String(parsed.recId).trim() : '';
      const numericRecId = recIdStr ? Number(recIdStr) : Number.NaN;
      if (
        res.ok &&
        recIdStr &&
        (Number.isNaN(numericRecId) || numericRecId > 100)
      ) {
        return {
          sent: true,
          provider: 'melipayamak',
          providerMessageId: recIdStr,
          httpStatus: res.status,
        };
      }
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode: 'SMS_PROVIDER_REJECTED',
        httpStatus: res.status,
      };
    } catch {
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode: 'SMS_NETWORK_OR_TIMEOUT_ERROR',
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  if (config.provider === 'webhook' && config.apiUrl && config.apiKey) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          phone,
          text: messageText,
          sender: config.sender,
          type: 'APPOINTMENT_CANCELLED',
        }),
        signal: controller.signal,
      });
      return {
        sent: res.ok,
        provider: 'webhook',
        httpStatus: res.status,
      };
    } catch {
      return {
        sent: false,
        provider: 'webhook',
        errorCode: 'SMS_NETWORK_OR_TIMEOUT_ERROR',
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    sent: false,
    provider: config.provider,
    errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
  };
}

/**
 * ارسال پیامک مستقیم/تبلیغاتی کسب‌وکار به مشتریان (صرفاً از طریق خط اختصاصی SMS_SENDER، هرگز از پترن خدماتی نوبت استفاده نمی‌شود)
 */
export async function sendSimpleMarketingSmsViaGateway(params: {
  phone: string;
  messageText: string;
  config: SmsConfig;
  nodeEnv: 'development' | 'production' | 'test';
}): Promise<SmsDeliveryResult> {
  const { phone, messageText, config, nodeEnv } = params;
  if (config.provider === 'disabled') {
    return {
      sent: false,
      provider: 'disabled',
      errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
    };
  }
  if (config.provider === 'console') {
    if (nodeEnv === 'production') {
      return {
        sent: false,
        provider: 'console',
        errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
      };
    }
    return {
      sent: true,
      provider: 'console',
      providerMessageId: `dev-marketing-${Date.now()}`,
    };
  }
  if (config.provider === 'melipayamak') {
    const { extractedKey } = normalizeMelipayamakApiKey(config.apiKey || '');
    const senderNum = normalizeDigitsToEnglish(config.sender || '').trim();
    if (!extractedKey || !senderNum) {
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
      };
    }
    const cleanRecipient = normalizeDigitsToEnglish(phone).replace(/\D/g, '');
    const simpleEndpoint = `https://console.melipayamak.com/api/send/simple/${encodeURIComponent(
      extractedKey
    )}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(simpleEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          from: senderNum,
          to: cleanRecipient,
          text: messageText,
        }),
        signal: controller.signal,
      });
      const rawText = await res.text();
      let parsed: { recId?: number | string; status?: string } | null = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }
      const recIdStr = parsed?.recId ? String(parsed.recId).trim() : '';
      const numericRecId = recIdStr ? Number(recIdStr) : Number.NaN;
      if (
        res.ok &&
        recIdStr &&
        (Number.isNaN(numericRecId) || numericRecId > 100)
      ) {
        return {
          sent: true,
          provider: 'melipayamak',
          providerMessageId: recIdStr,
          httpStatus: res.status,
        };
      }
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode: classifyMelipayamakFailure(
          res.status,
          parsed?.status ?? '',
          parsed?.recId
        ),
        providerStatusText: parsed?.status,
        httpStatus: res.status,
      };
    } catch {
      return {
        sent: false,
        provider: 'melipayamak',
        errorCode: 'SMS_NETWORK_OR_TIMEOUT_ERROR',
      };
    } finally {
      clearTimeout(timeout);
    }
  }
  return {
    sent: false,
    provider: config.provider,
    errorCode: 'SMS_GATEWAY_NOT_CONFIGURED',
  };
}

