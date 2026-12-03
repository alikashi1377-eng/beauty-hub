import {
  isValidIranMobile,
  normalizeIranMobileInput,
  toEnglishDigitsClient,
} from '../../utils/formatters';
import { BusinessType } from '../../types';

/**
 * استخراج دقیق کد تایید ۶ رقمی از ورودی کاربر، کلیپ‌بورد یا Autofill پیامک کیبورد موبایل:
 * - تبدیل ارقام فارسی و عربی به انگلیسی و حذف کاراکترهای مخفی جهت‌نما (LTR/RTL/ZWNJ)
 * - پشتیبانی از کدهای فاصله‌دار یا خط‌تیره‌دار (مثل «۱۲۳ ۴۵۶» یا «123-456»)
 * - استخراج خودکار کد ۶ رقمی از متن کامل پیامک (بدون قاطی شدن با اعداد دیگر مثل «۲ دقیقه»)
 */
export function extractOtpDigitsFromInput(
  rawValue: string,
  expectedLength = 6
): string {
  const normalized = toEnglishDigitsClient(String(rawValue || '')).replace(
    /[\u200c\u200d\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,
    ''
  );
  // اگر متن کامل پیامک جای‌گذاری شده (دارای حروف غیرعددی)، ابتدا دقیقاً دنبال بلوک ۶ رقمی جداگانه بگرد
  const spacedCodeMatch = normalized.match(/(?:^|[^\d])(\d{3})[\s\-–](\d{3})(?:[^\d]|$)/);
  if (spacedCodeMatch && expectedLength === 6) {
    return `${spacedCodeMatch[1]}${spacedCodeMatch[2]}`;
  }
  const exactTokenRegex = new RegExp(`(?:^|[^\\d])(\\d{${expectedLength}})(?:[^\\d]|$)`);
  const exactTokenMatch = normalized.match(exactTokenRegex);
  if (exactTokenMatch?.[1]) {
    return exactTokenMatch[1];
  }
  return normalized.replace(/\D/g, '').slice(0, expectedLength);
}

export type AccountRoleChoice = 'CUSTOMER' | 'BUSINESS_OWNER';

export type AuthFlowScreen =
  | 'LOGIN'
  | 'LOGIN_PASSWORD_PROMPT'
  | 'LOGIN_OTP_VERIFY'
  | 'ROLE_PICKER'
  | 'REGISTER_STEP_1_PHONE'
  | 'REGISTER_STEP_2_OTP'
  | 'REGISTER_STEP_3_PROFILE'
  | 'REGISTER_STEP_4_SALON'
  | 'RESET_PASSWORD'
  | 'WELCOME';

/**
 * صاحب سالن یا متخصص مستقل در مراحل اولیه ثبت‌نام نیازی به انتخاب عکس پروفایل ندارد
 * و عکس پروفایل خود را پس از ورود در گام اول پیشخوان (/app/profile) انتخاب می‌کند.
 */
export function shouldShowAvatarUploadInRegistration(
  roleChoice: AccountRoleChoice
): boolean {
  return roleChoice === 'CUSTOMER';
}

/**
 * تعیین گام قبلی در روند ثبت‌نام/ورود برای جلوگیری از خروج ناگهانی هنگام زدن دکمه بازگشت (Back).
 */
export function getFallbackPreviousAuthScreen(
  screen: AuthFlowScreen,
  options?: { isAlreadyLoggedInUpgrade?: boolean }
): AuthFlowScreen | null {
  switch (screen) {
    case 'REGISTER_STEP_4_SALON':
      return options?.isAlreadyLoggedInUpgrade
        ? null
        : 'REGISTER_STEP_3_PROFILE';
    case 'REGISTER_STEP_3_PROFILE':
      return 'REGISTER_STEP_1_PHONE';
    case 'REGISTER_STEP_2_OTP':
      return 'REGISTER_STEP_1_PHONE';
    case 'REGISTER_STEP_1_PHONE':
      return 'ROLE_PICKER';
    case 'ROLE_PICKER':
    case 'LOGIN_OTP_VERIFY':
    case 'RESET_PASSWORD':
    case 'LOGIN_PASSWORD_PROMPT':
      return 'LOGIN';
    case 'LOGIN':
    case 'WELCOME':
    default:
      return null;
  }
}

export function pushAuthScreenHistory(
  stack: AuthFlowScreen[],
  current: AuthFlowScreen,
  next: AuthFlowScreen
): AuthFlowScreen[] {
  if (current === next || next === 'WELCOME') return stack;
  if (next === 'LOGIN') return [];
  return [...stack, current];
}

export function popAuthScreenHistory(
  stack: AuthFlowScreen[],
  current: AuthFlowScreen,
  options?: { isAlreadyLoggedInUpgrade?: boolean }
): { prevScreen: AuthFlowScreen | null; nextStack: AuthFlowScreen[] } {
  if (current === 'WELCOME') {
    return { prevScreen: null, nextStack: [] };
  }
  if (stack.length > 0) {
    const nextStack = stack.slice(0, -1);
    const prevScreen = stack[stack.length - 1];
    return { prevScreen, nextStack };
  }
  const fallback = getFallbackPreviousAuthScreen(current, options);
  return { prevScreen: fallback, nextStack: [] };
}

export interface SavedMemoryAccount {
  phone: string;
  password?: string;
  firstName: string;
  lastName: string;
  fullName: string;
  gender?: 'FEMALE' | 'MALE';
  role: AccountRoleChoice;
  avatarUrl?: string;
  businessId?: string;
  businessName?: string;
  businessType?: BusinessType;
  categorySlug?: string;
  typeLabel?: string;
  slug?: string;
  approvalStatus?: string;
  city?: string;
  neighborhood?: string;
  joinedJalali?: string;
  updatedAt: number;
}

export const SAVED_ACCOUNTS_STORAGE_KEY = 'timeto_registered_accounts_v2';
export const LAST_SAVED_CREDENTIAL_KEY = 'timeto_last_credential_memory_v2';
export const PERSISTED_SESSION_USER_KEY = 'timeto_persisted_auth_user_v2';

/** تولید رمز عبور پیشنهادی ۸ کاراکتری کاملاً تصادفی و ایمن (شامل حروف بزرگ، کوچک، عدد و کاراکتر ویژه در جایگاه‌های تصادفی) */
export function generateSuggestedPassword(_phone?: string): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!?';

  const getRandomInt = (max: number): number => {
    if (typeof globalThis.crypto?.getRandomValues === 'function') {
      const arr = new Uint32Array(1);
      globalThis.crypto.getRandomValues(arr);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  };

  const chars: string[] = [
    upper[getRandomInt(upper.length)],
    upper[getRandomInt(upper.length)],
    lower[getRandomInt(lower.length)],
    lower[getRandomInt(lower.length)],
    lower[getRandomInt(lower.length)],
    digits[getRandomInt(digits.length)],
    digits[getRandomInt(digits.length)],
    symbols[getRandomInt(symbols.length)],
  ];

  // بُر زدن (Shuffle) تمام کاراکترها به روش Fisher-Yates تا هیچ الگوی ثابتی وجود نداشته باشد
  for (let i = chars.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    const temp = chars[i];
    chars[i] = chars[j];
    chars[j] = temp;
  }

  return chars.join('');
}

/** خواندن حساب‌های ثبت‌شده در حافظه مرورگر با یکتاسازی بر اساس شماره ۱۱ رقمی نرمال‌شده */
export function getSavedMemoryAccounts(): Record<string, SavedMemoryAccount> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SAVED_ACCOUNTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};

    const normalizedMap: Record<string, SavedMemoryAccount> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const acc = val as SavedMemoryAccount;
      const cleanPhone = normalizeIranMobileInput(acc.phone || key);
      if (!cleanPhone) continue;
      const existing = normalizedMap[cleanPhone];
      if (!existing || (acc.updatedAt || 0) >= (existing.updatedAt || 0)) {
        normalizedMap[cleanPhone] = {
          ...acc,
          phone: cleanPhone,
        };
      }
    }
    return normalizedMap;
  } catch {
    return {};
  }
}

/** بررسی اینکه آیا یک شماره موبایل قبلاً در سامانه ثبت‌نام شده است یا خیر */
export function isPhoneAlreadyRegistered(
  phone: string,
  extraRegisteredPhones: string[] = []
): boolean {
  const clean = normalizeIranMobileInput(phone);
  if (!isValidIranMobile(clean)) return false;
  const accounts = getSavedMemoryAccounts();
  if (accounts[clean]) return true;
  return extraRegisteredPhones.some(
    (p) => normalizeIranMobileInput(p) === clean
  );
}

/** اعتبارسنجی گام ۱ ثبت‌نام (شماره موبایل یکتا + رمز عبور حداقل ۶ کاراکتر + تکرار رمز) */
export function validateRegistrationStep1(params: {
  phone: string;
  password: string;
  confirmPassword: string;
  existingPhones?: string[];
}): {
  valid: boolean;
  normalizedPhone: string;
  alreadyRegistered?: boolean;
  error?: string;
} {
  const normalizedPhone = normalizeIranMobileInput(params.phone);
  if (!isValidIranMobile(normalizedPhone)) {
    return {
      valid: false,
      normalizedPhone,
      error: 'لطفاً شماره موبایل ۱۱ رقمی معتبر با شروع 09 وارد کنید.',
    };
  }
  if (isPhoneAlreadyRegistered(normalizedPhone, params.existingPhones)) {
    return {
      valid: false,
      normalizedPhone,
      alreadyRegistered: true,
      error:
        'این شماره موبایل قبلاً ثبت‌نام شده است. لطفاً از بخش «ورود به حساب» وارد شوید.',
    };
  }
  const pass = params.password.trim();
  if (pass.length < 6) {
    return {
      valid: false,
      normalizedPhone,
      error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.',
    };
  }
  if (pass !== params.confirmPassword.trim()) {
    return {
      valid: false,
      normalizedPhone,
      error: 'رمز عبور و تکرار رمز عبور با هم مطابقت ندارند.',
    };
  }
  return {
    valid: true,
    normalizedPhone,
  };
}

/** مدیریت ورود کاراکتر یا Paste در ۶ خانه مجزای کد تایید (OTP) */
export function applyOtpDigitChange(
  currentDigits: string[],
  index: number,
  rawInput: string
): {
  digits: string[];
  nextFocusIndex: number;
  completedCode: string | null;
} {
  const next = Array.from({ length: 6 }, (_, i) => currentDigits[i] || '');
  const clean = toEnglishDigitsClient(rawInput).replace(/\D/g, '');

  if (!clean) {
    next[index] = '';
    return {
      digits: next,
      nextFocusIndex: Math.max(0, index),
      completedCode: null,
    };
  }

  if (clean.length > 1) {
    for (let i = 0; i < 6; i++) {
      if (clean[i]) {
        next[i] = clean[i];
      }
    }
    const code = next.join('');
    return {
      digits: next,
      nextFocusIndex: Math.min(5, clean.length - 1),
      completedCode: code.length === 6 ? code : null,
    };
  }

  next[index] = clean[0];
  const code = next.join('');
  return {
    digits: next,
    nextFocusIndex: Math.min(5, index + 1),
    completedCode: code.length === 6 && !next.includes('') ? code : null,
  };
}

export interface OtpSubmissionGuardState {
  inFlight: boolean;
  lastAttemptedCode: string | null;
  verifiedCode: string | null;
}

export function createOtpSubmissionGuard(): OtpSubmissionGuardState {
  return {
    inFlight: false,
    lastAttemptedCode: null,
    verifiedCode: null,
  };
}

/**
 * جلوگیری از ارسال همزمان یا تکراری یک کد ۶ رقمی OTP (مثلاً هنگام رویداد همزمان Autofill/onChange/کلیک دکمه)
 * که باعث مصرف شدن کد در درخواست اول و خطای «کد اشتباه است» در درخواست دوم می‌شد.
 */
export function tryAcquireOtpSubmission(
  guard: OtpSubmissionGuardState,
  rawCode: string,
  options?: { isAutoSubmit?: boolean }
): { acquired: boolean; cleanCode: string; nextGuard: OtpSubmissionGuardState } {
  const cleanCode = toEnglishDigitsClient(rawCode).replace(/\D/g, '').slice(0, 6);
  if (!/^\d{6}$/.test(cleanCode)) {
    return { acquired: false, cleanCode, nextGuard: guard };
  }
  if (guard.inFlight) {
    return { acquired: false, cleanCode, nextGuard: guard };
  }
  if (guard.verifiedCode === cleanCode) {
    return { acquired: false, cleanCode, nextGuard: guard };
  }
  if (options?.isAutoSubmit && guard.lastAttemptedCode === cleanCode) {
    return { acquired: false, cleanCode, nextGuard: guard };
  }
  return {
    acquired: true,
    cleanCode,
    nextGuard: {
      inFlight: true,
      lastAttemptedCode: cleanCode,
      verifiedCode: guard.verifiedCode,
    },
  };
}

export function releaseOtpSubmission(
  guard: OtpSubmissionGuardState,
  code: string,
  succeeded: boolean
): OtpSubmissionGuardState {
  return {
    inFlight: false,
    lastAttemptedCode: guard.lastAttemptedCode,
    verifiedCode: succeeded ? code : guard.verifiedCode,
  };
}

/** اعتبارسنجی گام ۳ ثبت‌نام (نام و نام خانوادگی در بخش پروفایل) */
export function validateRegistrationStep3Profile(params: {
  firstName: string;
  lastName: string;
}): {
  valid: boolean;
  fullName: string;
  error?: string;
} {
  const first = params.firstName.trim();
  const last = params.lastName.trim();
  if (first.length < 2) {
    return {
      valid: false,
      fullName: '',
      error: 'لطفاً نام خود را وارد کنید (حداقل ۲ حرف).',
    };
  }
  const fullName = last ? `${first} ${last}` : first;
  return {
    valid: true,
    fullName,
  };
}

/** ذخیره حساب و رمز عبور در حافظه مرورگر با تضمین یکتایی شماره موبایل */
export function saveMemoryAccount(account: SavedMemoryAccount): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanPhone = normalizeIranMobileInput(account.phone);
    if (!cleanPhone) return;
    const map = getSavedMemoryAccounts();
    const prev = map[cleanPhone];
    const cleanPassword =
      account.password && account.password.trim() !== 'Timeto@1234'
        ? account.password.trim()
        : undefined;
    const merged: SavedMemoryAccount = {
      ...prev,
      ...account,
      phone: cleanPhone,
      password: cleanPassword ?? prev?.password,
      joinedJalali: account.joinedJalali || prev?.joinedJalali || 'امروز',
      updatedAt: Date.now(),
    };
    map[cleanPhone] = merged;
    window.localStorage.setItem(
      SAVED_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(map)
    );
    window.localStorage.setItem(
      LAST_SAVED_CREDENTIAL_KEY,
      JSON.stringify({
        phone: cleanPhone,
        role: merged.role,
        fullName: merged.fullName,
      })
    );
    if (cleanPassword) {
      const legacyRaw =
        window.localStorage.getItem('timeto_local_passwords_v1') || '{}';
      const legacy = JSON.parse(legacyRaw);
      legacy[cleanPhone] = cleanPassword;
      window.localStorage.setItem(
        'timeto_local_passwords_v1',
        JSON.stringify(legacy)
      );
    }
  } catch {
    // ignore storage errors
  }
}

/** ویرایش نام، شماره موبایل یا نقش یک حساب ثبت‌شده بدون ایجاد رکورد تکراری */
export function updateMemoryAccountPhoneOrProfile(
  oldPhone: string,
  patch: {
    newPhone?: string;
    fullName?: string;
    city?: string;
    role?: AccountRoleChoice;
    avatarUrl?: string;
  }
): { ok: boolean; error?: string; updatedAccount?: SavedMemoryAccount } {
  if (typeof window === 'undefined') return { ok: true };
  try {
    const cleanOld = normalizeIranMobileInput(oldPhone);
    const cleanNew = patch.newPhone
      ? normalizeIranMobileInput(patch.newPhone)
      : cleanOld;

    if (!isValidIranMobile(cleanNew)) {
      return {
        ok: false,
        error: 'شماره موبایل باید ۱۱ رقم معتبر با شروع 09 باشد.',
      };
    }

    const map = getSavedMemoryAccounts();
    if (cleanNew !== cleanOld && map[cleanNew]) {
      return {
        ok: false,
        error: 'این شماره موبایل قبلاً برای حساب دیگری ثبت شده است.',
      };
    }

    const existing = map[cleanOld] || {
      phone: cleanOld,
      password: generateSuggestedPassword(cleanNew),
      firstName: patch.fullName?.split(' ')[0] || 'کاربر',
      lastName: patch.fullName?.split(' ').slice(1).join(' ') || '',
      fullName: patch.fullName || 'کاربر تایم تو',
      role: patch.role || 'CUSTOMER',
      city: patch.city || 'اصفهان',
      joinedJalali: 'امروز',
      updatedAt: Date.now(),
    };

    const nextFullName = patch.fullName?.trim() || existing.fullName;
    const updated: SavedMemoryAccount = {
      ...existing,
      phone: cleanNew,
      fullName: nextFullName,
      firstName: nextFullName.split(' ')[0] || existing.firstName,
      lastName: nextFullName.split(' ').slice(1).join(' ') || existing.lastName,
      city: patch.city?.trim() || existing.city,
      role: patch.role || existing.role,
      avatarUrl: patch.avatarUrl ?? existing.avatarUrl,
      updatedAt: Date.now(),
    };

    if (cleanNew !== cleanOld) {
      delete map[cleanOld];
    }
    map[cleanNew] = updated;
    window.localStorage.setItem(
      SAVED_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(map)
    );

    const legacyRaw =
      window.localStorage.getItem('timeto_local_passwords_v1') || '{}';
    const legacy = JSON.parse(legacyRaw);
    if (cleanNew !== cleanOld && legacy[cleanOld]) {
      legacy[cleanNew] = legacy[cleanOld];
      delete legacy[cleanOld];
    } else if (updated.password) {
      legacy[cleanNew] = updated.password;
    }
    window.localStorage.setItem(
      'timeto_local_passwords_v1',
      JSON.stringify(legacy)
    );

    return { ok: true, updatedAccount: updated };
  } catch {
    return { ok: false, error: 'خطا در بروزرسانی اطلاعات حساب.' };
  }
}

/** حذف حساب کاربری از حافظه مرورگر (توسط مدیر کل یا هنگام اصلاح حساب اشتباه) */
export function removeMemoryAccount(phone: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = normalizeIranMobileInput(phone);
    const map = getSavedMemoryAccounts();
    if (map[clean]) {
      delete map[clean];
      window.localStorage.setItem(
        SAVED_ACCOUNTS_STORAGE_KEY,
        JSON.stringify(map)
      );
    }
  } catch {
    // ignore
  }
}

/** دریافت آخرین شماره و رمز ذخیره‌شده در حافظه برای پر کردن خودکار فرم ورود */
export function getLastSavedCredential(): {
  phone: string;
  password: string;
  role?: AccountRoleChoice;
  fullName?: string;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_SAVED_CREDENTIAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.phone === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
