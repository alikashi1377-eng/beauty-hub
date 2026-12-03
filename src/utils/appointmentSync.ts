import { AppointmentItem, AppointmentStatus, BusinessItem } from '../types';

/**
 * تشخیص دقیق محیط پیش‌نمایش AI Studio یا اجرای محلی توسعه
 * در دامنه‌های اصلی و تولید (timeto24.ir، liara.run و ...) همواره false برمی‌گرداند
 * تا نوار پیش‌نمایش حتی برای ۱ میلی‌ثانیه هم روی سایت واقعی ظاهر نشود.
 */
export function isAiStudioOrLocalPreviewHost(hostname?: string): boolean {
  const host = String(hostname || '').trim().toLowerCase();
  if (!host) return false;
  if (
    host === 'timeto24.ir' ||
    host.endsWith('.timeto24.ir') ||
    host.endsWith('.liara.run')
  ) {
    return false;
  }
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.scf.usercontent.goog') ||
    host.endsWith('.aistudio.google.com') ||
    host.endsWith('.webcontainer.io')
  );
}

/**
 * گارد قطعی نمایش نوار پیش‌نمایش AI Studio:
 * تا زمانی که بارگذاری اولیه از سرور تمام نشده (isLoadingInitialData === true) یا دامنه تولیدی است،
 * نوار هرگز رندر نمی‌شود (جلوگیری از فلش ۱–۲ ثانیه‌ای در سایت زنده).
 */
export function shouldShowAiStudioPreviewBar(params: {
  dataMode: 'mock' | 'real';
  isLoadingInitialData: boolean;
  hostname?: string;
}): boolean {
  if (params.isLoadingInitialData) return false;
  if (params.dataMode !== 'mock') return false;
  return isAiStudioOrLocalPreviewHost(params.hostname);
}

/**
 * متن نمایشی پروفایل عمومی سالن:
 * اولویت با فیلد ویرایش‌شده «توضیحات کوتاه سالن» است تا ذخیره صاحب سالن بلافاصله روی پروفایل دیده شود.
 */
export function resolveDisplayBusinessDescription(
  business?: Pick<BusinessItem, 'shortDescription' | 'aboutText'> | null
): string {
  const shortDesc = String(business?.shortDescription || '').trim();
  const aboutText = String(business?.aboutText || '').trim();
  return shortDesc || aboutText;
}

/**
 * تعیین وضعیت نهایی نوبت هنگام همگام‌سازی:
 * وقتی داده مستقیماً از سرور می‌آید (authoritativeFromServer = true)، وضعیت دیتابیس همواره ارجح است
 * و وضعیت قدیمی CONFIRMED/PENDING داخل localStorage هرگز اجازه بازنویسی آن را ندارد.
 */
export function resolveMergedAppointmentStatus(params: {
  serverStatus: AppointmentStatus;
  localStatus?: AppointmentStatus | null;
  authoritativeFromServer: boolean;
}): AppointmentStatus {
  if (params.authoritativeFromServer) {
    return params.serverStatus;
  }
  return params.localStatus || params.serverStatus;
}

/**
 * گارد جلوگیری از صفر شدن نوبت‌ها در بارگذاری عمومی (/api/v1/bootstrap):
 * مسیر عمومی bootstrap آرایه appointments را ارسال نمی‌کند (undefined است).
 * هرگز نباید عدم ارسال این فیلد را به معنی «لیست خالی [] و پاکسازی کش» تلقی کرد.
 */
export function resolveBootstrapAppointmentsUpdate(params: {
  bootstrapAppointments: AppointmentItem[] | undefined | null;
  previousAppointments: AppointmentItem[];
  mergeAuthoritative: (serverApts: AppointmentItem[]) => AppointmentItem[];
}): { appointments: AppointmentItem[]; shouldPersist: boolean } {
  if (!Array.isArray(params.bootstrapAppointments)) {
    return {
      appointments: params.previousAppointments,
      shouldPersist: false,
    };
  }
  return {
    appointments: params.mergeAuthoritative(params.bootstrapAppointments),
    shouldPersist: true,
  };
}

/**
 * مشخص می‌کند آیا پاسخ /me/bootstrap مجاز به بازنویسی قطعی نوبت‌ها هست یا خیر.
 * برای مدیر کل پلتفرم یا صاحب سالن، /me/bootstrap فقط نوبت‌های شخصی فرد را برمی‌گرداند
 * و هرگز نباید کل نوبت‌های سالن/پلتفرم را بازنویسی کند.
 */
export function shouldCustomerBootstrapOverwriteAppointments(
  roles?: ReadonlyArray<string> | null
): boolean {
  if (!Array.isArray(roles)) return true;
  if (roles.includes('PLATFORM_ADMIN') || roles.includes('BUSINESS_OWNER')) {
    return false;
  }
  return true;
}

/**
 * تشخیص خطای 401 یا ابطال نشست سمت سرور برای جلوگیری از نمایش داده‌های ۰ بدون احراز هویت واقعی.
 */
export function isUnauthorizedSessionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { status?: unknown; errorCode?: unknown };
  if (record.status === 401) return true;
  const code = String(record.errorCode || '').toUpperCase();
  return (
    code === 'AUTHENTICATION_REQUIRED' ||
    code === 'SESSION_EXPIRED' ||
    code === 'SESSION_REVOKED'
  );
}

function toEnglishDigitsSync(raw?: string | null): string {
  return String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function normalizePhone11Sync(raw?: string | null): string {
  const digits = toEnglishDigitsSync(raw).replace(/\D/g, '');
  if (/^09\d{9}$/.test(digits)) return digits;
  if (/^989\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  if (/^9\d{9}$/.test(digits)) return `0${digits}`;
  return digits;
}

function normalizeDateKeySync(raw?: string | null): string {
  const cleaned = toEnglishDigitsSync(raw).trim().replace(/-/g, '/');
  const m = cleaned.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!m) return cleaned;
  return `${m[1]}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}`;
}

function normalizeTimeKeySync(raw?: string | null): string {
  const cleaned = toEnglishDigitsSync(raw).trim();
  const m = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return cleaned;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

/**
 * کلید یکتاسازی نوبت (جلوگیری از دوگانگی بین نوبت دستی محلی و رکورد همگام‌شده سرور)
 */
export function buildAppointmentDedupeSignature(
  apt: Pick<
    AppointmentItem,
    'businessId' | 'businessSlug' | 'dateJalali' | 'timeSlot' | 'customerPhone' | 'customerName'
  >
): string {
  const bizKey = String(apt.businessSlug || apt.businessId || '').trim().toLowerCase();
  const dateKey = normalizeDateKeySync(apt.dateJalali);
  const timeKey = normalizeTimeKeySync(apt.timeSlot);
  const phoneKey = normalizePhone11Sync(apt.customerPhone);
  const customerKey = phoneKey.length === 11
    ? phoneKey
    : String(apt.customerName || '').trim().toLowerCase();
  return `${bizKey}|${dateKey}|${timeKey}|${customerKey}`;
}

/**
 * تضمین ماندگاری نوبت‌های دستی ثبت‌شده توسط مدیر سالن در همگام‌سازی‌های پس‌زمینه:
 * نوبت‌های دستی که هنوز روی دیتابیس سرور همگام نشده‌اند (apt-manual-*) هرگز با پولینگ پس‌زمینه پاک نمی‌شوند.
 */
export function shouldKeepLocalSavedAppointmentOnSync(params: {
  item: AppointmentItem;
  authoritativeFromServer: boolean;
  nowMs?: number;
}): boolean {
  const { item, authoritativeFromServer } = params;
  if (!authoritativeFromServer) return true;
  if (
    item.id.startsWith('apt-manual-') ||
    (item.bookingSource === 'MANUAL' && item.referenceCode?.startsWith('MN-'))
  ) {
    return true;
  }
  const now = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  return (
    typeof item.createdAtMs === 'number' &&
    now - item.createdAtMs < 2 * 60 * 1000
  );
}

/**
 * تشخیص دقیق تعلق نوبت (آنلاین یا ثبت دستی توسط سالن) به مشتری فعلی با حفظ ایزولاسیون کامل بین حساب‌ها
 */
export function matchAppointmentOwnedByCustomer(
  a: Pick<
    AppointmentItem,
    'id' | 'referenceCode' | 'customerPhone' | 'customerPhoneMasked' | 'customerName'
  >,
  authUser: { fullName?: string; phone?: string } | null | undefined,
  bookingDraft?: { customerName?: string; customerPhone?: string } | null,
  localBookedIds?: ReadonlyArray<string>
): boolean {
  const authPhone = normalizePhone11Sync(authUser?.phone);
  const aptFullPhone = normalizePhone11Sync(a.customerPhone);
  const aptRawMasked = toEnglishDigitsSync(
    a.customerPhoneMasked || a.customerPhone || ''
  ).trim();

  // ایزولاسیون کامل: اگر کاربر با شماره ۱۱ رقمی وارد شده و شماره نوبت هم ۱۱ رقمی است ولی متعلق به شخص دیگری است، نمایش نده
  if (authPhone.length === 11 && aptFullPhone.length === 11 && aptFullPhone !== authPhone) {
    return false;
  }

  const userPhones = [authUser?.phone, bookingDraft?.customerPhone]
    .map((p) => normalizePhone11Sync(p))
    .filter((p) => p.length === 11);

  for (const up of userPhones) {
    if (aptFullPhone.length === 11 && aptFullPhone === up) {
      return true;
    }
    if (
      aptRawMasked.includes('*') &&
      aptRawMasked.length >= 8 &&
      up.startsWith(aptRawMasked.slice(0, 4)) &&
      up.endsWith(aptRawMasked.slice(-3))
    ) {
      return true;
    }
  }

  if (
    Array.isArray(localBookedIds) &&
    (localBookedIds.includes(a.id) ||
      (a.referenceCode && localBookedIds.includes(a.referenceCode)))
  ) {
    return true;
  }

  if (a.id.startsWith('apt-live-') && !authPhone) return true;

  const aptName = (a.customerName || '').trim();
  if (aptName && aptFullPhone.length !== 11) {
    const candidateNames = [authUser?.fullName, bookingDraft?.customerName]
      .map((n) => (n || '').trim())
      .filter((n) => n.length >= 2 && n !== 'کاربر تایم تو');
    if (candidateNames.some((n) => n === aptName)) {
      return true;
    }
  }

  return false;
}


