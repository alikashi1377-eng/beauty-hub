export type SmsPatternKey =
  | 'otp'
  | 'bookingOwner'
  | 'bookingCustomer'
  | 'reminder'
  | 'bookingCancel'
  | 'bookingReschedule'
  | 'ownerCancelNotice'
  | 'affiliationInvite'
  | 'workshopWelcome'
  | 'workshopInstallmentPaid'
  | 'workshopInstallmentReminder'
  | 'settlementPaid'
  | 'subscriptionExpiry'
  | 'newBusinessAdmin'
  | 'businessApproval';

export type SmsPatternCategory =
  | 'AUTH'
  | 'BOOKING'
  | 'WORKSHOP'
  | 'FINANCE'
  | 'SYSTEM';

export type SmsPatternRecipient = 'CUSTOMER' | 'BUSINESS_OWNER' | 'STAFF' | 'ADMIN';

export interface SmsPatternDefinition {
  key: SmsPatternKey;
  title: string;
  description: string;
  category: SmsPatternCategory;
  recipient: SmsPatternRecipient;
  envVar: string;
  defaultBodyId: string;
  defaultText: string;
  placeholders: string[];
  sampleArgs: string[];
  status: 'APPROVED' | 'OPTIONAL_MISSING';
  serverWired: boolean;
  requiredForCore?: boolean;
  note?: string;
}

export interface SmsPatternRuntimeState {
  bodyId: string;
  enabled: boolean;
  text: string;
}

export type SmsPatternOverrideMap = Partial<
  Record<SmsPatternKey, Partial<SmsPatternRuntimeState>>
>;

export interface DeprecatedSmsPatternInfo {
  bodyId: string;
  reason: string;
  replacedBy: SmsPatternKey;
  replacedByBodyId: string;
  text: string;
}

export const DEPRECATED_MELIPAYAMAK_PATTERNS: DeprecatedSmsPatternInfo[] = [
  {
    bodyId: '579339',
    reason:
      'با پترن ۵۷۹۳۴۶ هم‌پوشانی دارد و فقط ۲ متغیر می‌پذیرد (تاریخ و ساعت جداگانه نمایش داده نمی‌شود). می‌توانید این پترن را از پنل ملی‌پیامک حذف کنید.',
    replacedBy: 'bookingOwner',
    replacedByBodyId: '579346',
    text: 'مدیریت محترم سالن، نوبت جدید توسط {0} در زمان {1} ثبت شد. لطفا در پنل تایم‌تو بررسی فرمایید. timeto24',
  },
];

export const SMS_PATTERN_DEFINITIONS: SmsPatternDefinition[] = [
  {
    key: 'otp',
    title: 'کد تایید ورود (OTP)',
    description: 'ارسال رمز یک‌بارمصرف هنگام ورود یا ثبت‌نام کاربران و مدیران',
    category: 'AUTH',
    recipient: 'CUSTOMER',
    envVar: 'SMS_OTP_TEMPLATE',
    defaultBodyId: '568061',
    defaultText: 'کد ورود شما به تایم تو: {0}',
    placeholders: ['کد تایید ورود'],
    sampleArgs: ['482913'],
    status: 'APPROVED',
    serverWired: true,
    requiredForCore: true,
  },
  {
    key: 'bookingOwner',
    title: 'اطلاع نوبت جدید به مدیر سالن',
    description: 'بلافاصله پس از ثبت نوبت آنلاین یا تایید پرداخت بیعانه ارسال می‌شود',
    category: 'BOOKING',
    recipient: 'BUSINESS_OWNER',
    envVar: 'SMS_BOOKING_OWNER_TEMPLATE',
    defaultBodyId: '579346',
    defaultText:
      'مدیریت محترم سالن، نوبت جدید برای مشتری {0} در تاریخ {1} ساعت {2} ثبت شد. لطفا در پنل تایم‌تو بررسی فرمایید. timeto24',
    placeholders: ['نام مشتری', 'تاریخ شمسی', 'ساعت نوبت'],
    sampleArgs: ['سارا محمدی', '1405/10/02', '16:30'],
    status: 'APPROVED',
    serverWired: true,
    requiredForCore: true,
    note: 'باگ قبلی پرش {1} رفع شد؛ سرور دقیقاً ۳ پارامتر [مشتری، تاریخ، ساعت] می‌فرستد.',
  },
  {
    key: 'bookingCustomer',
    title: 'تایید و رسید نوبت مشتری',
    description: 'پس از ثبت نوبت یا تایید نهایی توسط سالن برای مشتری ارسال می‌شود',
    category: 'BOOKING',
    recipient: 'CUSTOMER',
    envVar: 'SMS_BOOKING_CUSTOMER_TEMPLATE',
    defaultBodyId: '579347',
    defaultText:
      '{0} عزیز، نوبت شما در {1} برای تاریخ {2} ساعت {3} تایید شد. تایم تو',
    placeholders: ['نام مشتری', 'نام سالن / مجموعه', 'تاریخ شمسی', 'ساعت نوبت'],
    sampleArgs: ['سارا محمدی', 'سالن زیبایی نیلا', '1405/10/02', '16:30'],
    status: 'APPROVED',
    serverWired: true,
    requiredForCore: true,
  },
  {
    key: 'reminder',
    title: 'یادآور نوبت (۲۴ و ۳ ساعت قبل)',
    description: 'ارسال خودکار پیش از موعد نوبت‌های تاییدشده برای کاهش عدم حضور',
    category: 'BOOKING',
    recipient: 'CUSTOMER',
    envVar: 'SMS_REMINDER_TEMPLATE',
    defaultBodyId: '579348',
    defaultText:
      '{0} عزیز، یادآوری نوبت شما در {1} به تاریخ {2} ساعت {3}. منتظر دیدارتان هستیم. تایم تو',
    placeholders: ['نام مشتری', 'نام سالن / مجموعه', 'تاریخ شمسی', 'ساعت نوبت'],
    sampleArgs: ['سارا محمدی', 'سالن زیبایی نیلا', '1405/10/02', '16:30'],
    status: 'APPROVED',
    serverWired: true,
    requiredForCore: true,
  },
  {
    key: 'bookingCancel',
    title: 'لغو نوبت و بازگشت بیعانه (مشتری)',
    description: 'هنگام لغو نوبت توسط سالن یا مشتری ارسال می‌شود (هرگز از پترن تایید استفاده نمی‌شود)',
    category: 'BOOKING',
    recipient: 'CUSTOMER',
    envVar: 'SMS_BOOKING_CANCEL_TEMPLATE',
    defaultBodyId: '626460',
    defaultText:
      '{0} عزیز، نوبت شما در سالن {1} برای تاریخ {2} ساعت {3} لغو شد. در صورت پرداخت بیعانه، مبلغ به کیف پول شما در تایم‌تو بازگشت داده شد.',
    placeholders: ['نام مشتری', 'نام سالن / مجموعه', 'تاریخ شمسی', 'ساعت نوبت'],
    sampleArgs: ['سارا محمدی', 'نیلا', '1405/10/02', '16:30'],
    status: 'APPROVED',
    serverWired: true,
    requiredForCore: true,
  },
  {
    key: 'bookingReschedule',
    title: 'تغییر زمان / جابه‌جایی نوبت',
    description: 'اطلاع‌رسانی تاریخ و ساعت جدید پس از جابه‌جایی نوبت مشتری',
    category: 'BOOKING',
    recipient: 'CUSTOMER',
    envVar: 'SMS_BOOKING_RESCHEDULE_TEMPLATE',
    defaultBodyId: '626467',
    defaultText:
      '{0} عزیز، زمان نوبت شما در سالن {1} به تاریخ {2} ساعت {3} تغییر یافت. تایم‌تو',
    placeholders: ['نام مشتری', 'نام سالن / مجموعه', 'تاریخ جدید', 'ساعت جدید'],
    sampleArgs: ['سارا محمدی', 'نیلا', '1405/10/05', '18:00'],
    status: 'APPROVED',
    serverWired: true,
    note: 'در حال حاضر از پنل مدیریت و همچنین هنگام ارسال دستی جابه‌جایی در سرور قابل ارسال است.',
  },
  {
    key: 'ownerCancelNotice',
    title: 'اطلاع لغو نوبت توسط مشتری (مدیر سالن)',
    description: 'وقتی مشتری نوبت خود را لغو می‌کند، به مدیر سالن اطلاع داده می‌شود',
    category: 'BOOKING',
    recipient: 'BUSINESS_OWNER',
    envVar: 'SMS_OWNER_CANCEL_TEMPLATE',
    defaultBodyId: '626470',
    defaultText:
      'مدیریت محترم {0} ، نوبت {1} در تاریخ {2} ساعت {3} توسط مشتری لغو شد. تایم‌تو',
    placeholders: ['نام سالن / مجموعه', 'نام مشتری', 'تاریخ شمسی', 'ساعت نوبت'],
    sampleArgs: ['سالن نیلا', 'سارا محمدی', '1405/10/02', '16:30'],
    status: 'APPROVED',
    serverWired: true,
  },
  {
    key: 'affiliationInvite',
    title: 'دعوت متخصص همکار',
    description: 'ارسال پیامک دعوت‌نامه وقتی مجموعه میزبان متخصصی را اضافه می‌کند',
    category: 'SYSTEM',
    recipient: 'STAFF',
    envVar: 'SMS_AFFILIATION_INVITE_TEMPLATE',
    defaultBodyId: '607252',
    defaultText:
      '{0} عزیز، مجموعه {1} شما را به عنوان متخصص همکار در تایم تو دعوت کرده است. برای تایید دعوت وارد تایم تو شوید.',
    placeholders: ['نام متخصص', 'نام مجموعه میزبان'],
    sampleArgs: ['نگار رضایی', 'کلینیک زیبایی آوا'],
    status: 'APPROVED',
    serverWired: true,
  },
  {
    key: 'workshopWelcome',
    title: 'تایید ثبت‌نام دوره / ورکشاپ',
    description: 'جایگزین اختصاصی ۵۷۹۳۴۷ برای ثبت‌نام‌های موفق دوره‌های آموزشی و ورکشاپ',
    category: 'WORKSHOP',
    recipient: 'CUSTOMER',
    envVar: 'SMS_WORKSHOP_WELCOME_TEMPLATE',
    defaultBodyId: '626463',
    defaultText:
      '{0} عزیز، ثبت‌نام شما در دوره {1} تاریخ {2} ساعت {3} تایید شد. دسترسی کلاس در بخش دوره‌های من تایم‌تو فعال است.',
    placeholders: ['نام هنرجو', 'عنوان دوره', 'تاریخ دوره', 'ساعت دوره'],
    sampleArgs: ['مریم کریمی', 'آموزش رنگ و لایت', '1405/10/12', '10:00'],
    status: 'APPROVED',
    serverWired: true,
  },
  {
    key: 'workshopInstallmentPaid',
    title: 'تایید پرداخت قسط دوره',
    description: 'پس از تسویه هر قسط دوره از طریق درگاه پرداخت برای هنرجو ارسال می‌شود',
    category: 'WORKSHOP',
    recipient: 'CUSTOMER',
    envVar: 'SMS_WORKSHOP_INSTALLMENT_PAID_TEMPLATE',
    defaultBodyId: '626464',
    defaultText:
      '{0} عزیز، پرداخت {3} دوره {1} (سررسید {2}) تایید شد و دسترسی کلاس شما در تایم‌تو فعال است.',
    placeholders: ['نام هنرجو', 'عنوان دوره', 'تاریخ سررسید', 'شماره/عنوان قسط'],
    sampleArgs: ['مریم کریمی', 'آموزش رنگ و لایت', '1405/10/15', 'قسط 2'],
    status: 'APPROVED',
    serverWired: true,
    note: 'در متن الگو {3} قبل از {1} و {2} آمده اما چون شماره‌گذاری صریح است با آرگومان‌های سرور کاملاً دقیق می‌نشیند.',
  },
  {
    key: 'workshopInstallmentReminder',
    title: 'یادآور سررسید قسط دوره',
    description: 'یادآوری موعد پرداخت قسط بعدی هنرجو برای جلوگیری از قفل شدن دسترسی کلاس',
    category: 'WORKSHOP',
    recipient: 'CUSTOMER',
    envVar: 'SMS_WORKSHOP_INSTALLMENT_REMINDER_TEMPLATE',
    defaultBodyId: '626466',
    defaultText:
      '{0} عزیز، یادآور سررسید قسط دوره {1} به مبلغ {3} تا تاریخ {2} . لطفا از بخش دوره‌های من در تایم‌تو پرداخت نمایید.',
    placeholders: ['نام هنرجو', 'عنوان دوره', 'تاریخ سررسید', 'مبلغ قسط (تومان)'],
    sampleArgs: ['مریم کریمی', 'آموزش رنگ و لایت', '1405/10/15', '2,500,000 تومان'],
    status: 'APPROVED',
    serverWired: true,
  },
  {
    key: 'settlementPaid',
    title: 'واریز تسویه حساب شبا',
    description: 'اطلاع‌رسانی واریز پایا/شبا به مدیر کسب‌وکار همراه با کد پیگیری بانکی',
    category: 'FINANCE',
    recipient: 'BUSINESS_OWNER',
    envVar: 'SMS_SETTLEMENT_PAID_TEMPLATE',
    defaultBodyId: '626471',
    defaultText:
      '{0} عزیز، درخواست تسویه به مبلغ {1} تومان به شبا ثبت‌شده واریز شد. کد پیگیری: {2} . تایم‌تو',
    placeholders: ['نام مدیر / سالن', 'مبلغ تسویه (تومان)', 'کد پیگیری بانکی'],
    sampleArgs: ['سالن نیلا', '4,850,000', 'PY-984512'],
    status: 'APPROVED',
    serverWired: true,
  },
  {
    key: 'subscriptionExpiry',
    title: 'یادآور پایان اشتراک / بسته فعلی',
    description: 'هشدار پیش از پایان مهلت اشتراک یا بسته فعلی سالن برای جلوگیری از توقف نوبت‌دهی',
    category: 'FINANCE',
    recipient: 'BUSINESS_OWNER',
    envVar: 'SMS_SUBSCRIPTION_EXPIRY_TEMPLATE',
    defaultBodyId: '626473',
    defaultText:
      '{0} عزیز، مهلت بسته فعلی {1} در تاریخ {2} به پایان می‌رسد. برای ادامه نوبت‌دهی تمدید فرمایید. تایم‌تو',
    placeholders: ['نام مدیر / کاربر', 'نام سالن / بسته', 'تاریخ پایان'],
    sampleArgs: ['زهرا احمدی', 'سالن زیبایی نیلا', '1405/10/20'],
    status: 'APPROVED',
    serverWired: true,
  },
  {
    key: 'newBusinessAdmin',
    title: 'ثبت کسب‌وکار جدید (اطلاع به ادمین)',
    description: 'اختیاری — ارسال پیامک به موبایل مدیر کل هنگام ثبت‌نام سالن جدید (وب‌پوش پنل همین الان فعال است)',
    category: 'SYSTEM',
    recipient: 'ADMIN',
    envVar: 'SMS_NEW_BUSINESS_TEMPLATE',
    defaultBodyId: '',
    defaultText:
      'مدیریت تایم‌تو، کسب‌وکار جدید با نام {0} ثبت‌نام کرد. لطفا جهت بررسی در پنل مدیریت اقدام فرمایید.',
    placeholders: ['نام کسب‌وکار جدید'],
    sampleArgs: ['کلینیک زیبایی رز'],
    status: 'OPTIONAL_MISSING',
    serverWired: true,
    note: 'هنوز در ملی‌پیامک ثبت نشده؛ تا زمان دریافت کد، خالی بماند تا اعلان داخل پنل و وب‌پوش ارسال شود.',
  },
  {
    key: 'businessApproval',
    title: 'تایید یا رد پروفایل کسب‌وکار',
    description: 'اختیاری — اطلاع‌رسانی نتیجه بررسی ادمین به صاحب سالن',
    category: 'SYSTEM',
    recipient: 'BUSINESS_OWNER',
    envVar: 'SMS_BUSINESS_APPROVAL_TEMPLATE',
    defaultBodyId: '',
    defaultText:
      '{0} عزیز، وضعیت پروفایل کسب‌وکار شما در تایم‌تو به {1} تغییر یافت. برای جزئیات وارد پنل شوید.',
    placeholders: ['نام سالن / مدیر', 'وضعیت جدید'],
    sampleArgs: ['سالن زیبایی رز', 'تایید شده'],
    status: 'OPTIONAL_MISSING',
    serverWired: true,
    note: 'در صورت نیاز، این متن را در ملی‌پیامک ثبت کنید و کد تاییدشده را همین‌جا وارد نمایید.',
  },
];

export const SMS_PATTERN_MAP: Record<SmsPatternKey, SmsPatternDefinition> =
  Object.fromEntries(SMS_PATTERN_DEFINITIONS.map((def) => [def.key, def])) as Record<
    SmsPatternKey,
    SmsPatternDefinition
  >;

export const SMS_PATTERN_CATEGORY_LABELS: Record<SmsPatternCategory, string> = {
  AUTH: 'ورود و امنیت',
  BOOKING: 'نوبت‌دهی',
  WORKSHOP: 'دوره و ورکشاپ',
  FINANCE: 'مالی و اشتراک',
  SYSTEM: 'سیستمی و همکاری',
};

export const SMS_PATTERN_RECIPIENT_LABELS: Record<SmsPatternRecipient, string> = {
  CUSTOMER: 'مشتری / هنرجو',
  BUSINESS_OWNER: 'مدیر سالن',
  STAFF: 'متخصص همکار',
  ADMIN: 'مدیر کل',
};

export const OWNER_RESPONSIBILITY_SMS_NOTES: string[] = [
  'پیامک‌های تبلیغاتی، کد تخفیف سالن و معرفی خدمات جدید',
  'آفر لحظه‌ای وقت خالی فوری (از این پس دیگر به اشتباه از ۵۷۹۳۴۷ ارسال نمی‌شود)',
  'تشکر بعد از مراجعه و درخواست ثبت نظر / امتیاز',
  'دعوت به مراجعه مجدد (ترمیم، تمدید خدمات و...)',
  'پیامک‌های یادآوری یا اطلاع‌رسانی دستی و دلخواه صاحب سالن',
];

export function normalizeSmsDigitsToEnglish(input: string): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

export function normalizeSmsBodyId(raw: unknown): string {
  const normalized = normalizeSmsDigitsToEnglish(String(raw ?? ''))
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
  return /^\d+$/.test(normalized) && Number(normalized) > 0 ? normalized : '';
}

export function renderSmsPatternPreview(text: string, args: string[]): string {
  return String(text || '').replace(/\{(\d+)\}/g, (_match, rawIdx: string) => {
    const idx = Number.parseInt(rawIdx, 10);
    if (Number.isNaN(idx) || idx < 0 || idx >= args.length) return `{${rawIdx}}`;
    return String(args[idx] ?? '');
  });
}

export function sanitizeSmsPatternOverrideMap(
  raw: unknown
): SmsPatternOverrideMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const input = raw as Record<string, unknown>;
  const out: SmsPatternOverrideMap = {};
  for (const def of SMS_PATTERN_DEFINITIONS) {
    const entry = input[def.key];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const sanitized: Partial<SmsPatternRuntimeState> = {};
    if (obj.bodyId !== undefined) {
      sanitized.bodyId = normalizeSmsBodyId(obj.bodyId);
    }
    if (typeof obj.enabled === 'boolean') {
      sanitized.enabled = obj.enabled;
    }
    if (typeof obj.text === 'string' && obj.text.trim()) {
      sanitized.text = obj.text.trim().slice(0, 600);
    }
    if (Object.keys(sanitized).length > 0) {
      out[def.key] = sanitized;
    }
  }
  return out;
}

export function resolveFullSmsPatternStateMap(
  overrides?: SmsPatternOverrideMap | null,
  envFallbacks?: Partial<Record<SmsPatternKey, string | null | undefined>>,
  useMelipayamakDefaults = true
): Record<SmsPatternKey, SmsPatternRuntimeState> {
  const out = {} as Record<SmsPatternKey, SmsPatternRuntimeState>;
  for (const def of SMS_PATTERN_DEFINITIONS) {
    const ov = overrides?.[def.key];
    const envVal = normalizeSmsBodyId(envFallbacks?.[def.key] ?? '');
    const hasExplicitBodyId = ov?.bodyId !== undefined;
    const bodyId = hasExplicitBodyId
      ? normalizeSmsBodyId(ov!.bodyId)
      : envVal || (useMelipayamakDefaults ? def.defaultBodyId : '');
    const enabled =
      def.key === 'otp'
        ? true
        : typeof ov?.enabled === 'boolean'
          ? ov.enabled
          : true;
    const text =
      typeof ov?.text === 'string' && ov.text.trim()
        ? ov.text.trim()
        : def.defaultText;
    out[def.key] = { bodyId, enabled, text };
  }
  return out;
}

export function buildSmsPatternEnvSnippet(params: {
  apiKey?: string;
  sender?: string;
  patterns: Record<SmsPatternKey, SmsPatternRuntimeState>;
}): string {
  const lines = [
    'SMS_PROVIDER=melipayamak',
    `SMS_API_KEY=${params.apiKey?.trim() || 'YOUR_MELIPAYAMAK_SHARED_TOKEN'}`,
  ];
  if (params.sender?.trim()) {
    lines.push(`SMS_SENDER=${params.sender.trim()}`);
  }
  for (const def of SMS_PATTERN_DEFINITIONS) {
    const state = params.patterns[def.key];
    if (state?.bodyId) {
      lines.push(`${def.envVar}=${state.bodyId}`);
    }
  }
  return lines.join('\n');
}
