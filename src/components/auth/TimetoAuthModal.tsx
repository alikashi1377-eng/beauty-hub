import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Scissors,
  Sparkles,
  Store,
  User,
  Users,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { saveOnboardingProgressToStorage } from '../../utils/businessOnboardingCatalog';
import { BusinessType } from '../../types';
import {
  isValidIranMobile,
  normalizeIranMobileInput,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import {
  AccountRoleChoice,
  applyOtpDigitChange,
  AuthFlowScreen,
  createOtpSubmissionGuard,
  extractOtpDigitsFromInput,
  generateSuggestedPassword,
  getSavedMemoryAccounts,
  OtpSubmissionGuardState,
  popAuthScreenHistory,
  pushAuthScreenHistory,
  releaseOtpSubmission,
  shouldShowAvatarUploadInRegistration,
  tryAcquireOtpSubmission,
  validateRegistrationStep1,
  validateRegistrationStep3Profile,
} from './timetoAuthFlow';

import { TIMETO_LOGO_IMAGE_PATH } from '../ui/TimetoLogo';
import { shouldAllowAuthModalOpen } from '../../utils/panelBusinessLogic';
import { resolvePostAuthDestination } from '../../utils/landingRedirectLogic';
import { realApiClient } from '../../services/apiClient';
import {
  CLINIC_SERVICE_LINE_OPTIONS,
  createCustomServiceLineSlug,
  getServiceLineLabel,
  isCustomServiceLineSlug,
  isHostCenterBusiness,
  SPECIALIST_SERVICE_LINE_OPTIONS,
  WOMEN_SALON_SERVICE_LINE_OPTIONS,
} from '../../utils/clinicAffiliationLogic';

const TIMETO_LOGO_URL = TIMETO_LOGO_IMAGE_PATH;

export interface TimetoUnifiedAuthCardProps {
  initialScreen?: AuthFlowScreen;
  defaultRole?: AccountRoleChoice;
  defaultProviderSubType?: 'SALON' | 'SPECIALIST';
  redirectTo?: string;
  promptReason?: string;
  isModal?: boolean;
  onClose?: () => void;
  onSuccess?: () => void;
  stepBackHandlerRef?: React.MutableRefObject<(() => boolean) | null>;
}

export const TimetoUnifiedAuthCard: React.FC<TimetoUnifiedAuthCardProps> = ({
  initialScreen = 'LOGIN',
  defaultRole = 'CUSTOMER',
  defaultProviderSubType = 'SALON',
  redirectTo,
  promptReason,
  isModal = false,
  onClose,
  onSuccess,
  stepBackHandlerRef,
}) => {
  const navigate = useNavigate();
  const {
    dataMode,
    authUser,
    adminUsers,
    businesses,
    customers,
    requestOtpLogin,
    verifyOtpLogin,
    loginWithPassword,
    resetPasswordWithOtp,
    completeUnifiedAuthSession,
    updateOnboardingDraft,
    showToast,
  } = usePrototypeData();

  const isAlreadyLoggedInUpgrade = Boolean(
    authUser &&
      defaultRole === 'BUSINESS_OWNER' &&
      (initialScreen === 'REGISTER_STEP_1_PHONE' ||
        initialScreen === 'ROLE_PICKER' ||
        initialScreen === 'REGISTER_STEP_4_SALON')
  );

  const resolvedInitialScreen: AuthFlowScreen = isAlreadyLoggedInUpgrade
    ? 'REGISTER_STEP_4_SALON'
    : initialScreen;

  const [screen, setScreen] = useState<AuthFlowScreen>(resolvedInitialScreen);
  const screenRef = useRef<AuthFlowScreen>(resolvedInitialScreen);
  screenRef.current = screen;
  const screenHistoryRef = useRef<AuthFlowScreen[]>([]);
  const [roleChoice, setRoleChoice] = useState<AccountRoleChoice>(defaultRole);

  // هرگز اطلاعات کاربر قبلی را به عنوان مقدار پیش‌فرض در فرم‌های ثبت‌نام/ورود پر نکن
  const [phone, setPhone] = useState<string>(
    isAlreadyLoggedInUpgrade && authUser?.phone ? authUser.phone : ''
  );
  // هرگز رمز عبور قدیمی/موقت را از localStorage داخل فیلد ورود پر نکن تا باعث خطای رمز اشتباه نشود
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showPasswordInputInLogin, setShowPasswordInputInLogin] =
    useState<boolean>(true);
  const [regPassword, setRegPassword] = useState<string>('');
  const [regConfirmPassword, setRegConfirmPassword] = useState<string>('');
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);
  const [passwordSavedInMemoryBadge, setPasswordSavedInMemoryBadge] =
    useState<boolean>(false);

  const loginPhoneInputRef = useRef<HTMLInputElement | null>(null);
  const loginPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const regPhoneInputRef = useRef<HTMLInputElement | null>(null);
  const regPasswordInputRef = useRef<HTMLInputElement | null>(null);

  // فیلدهای ۶ خانه کد تایید (OTP) + قفل همزمان برای جلوگیری از ارسال دوباره کد یک‌بارمصرف
  const [otpDigits, setOtpDigits] = useState<string[]>([
    '',
    '',
    '',
    '',
    '',
    '',
  ]);
  const otpDigitsRef = useRef<string>('');
  const otpGuardRef = useRef<OtpSubmissionGuardState>(createOtpSubmissionGuard());
  const [otpTimerSeconds, setOtpTimerSeconds] = useState<number>(110);
  const [resetOtpSending, setResetOtpSending] = useState<boolean>(false);
  const otpInputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    otpDigitsRef.current = otpDigits.join('');
  }, [otpDigits]);

  const isLegacyPlaceholderName = (raw?: string | null): boolean => {
    const s = String(raw || '').trim();
    if (!s) return true;
    const lower = s.toLowerCase().replace(/\s+/g, '');
    return (
      lower.includes('beautyhub') ||
      lower.includes('beutyhub') ||
      s.includes('بیوتی') ||
      s === 'کاربر تایم تو' ||
      s === 'کاربر تایم‌تو'
    );
  };

  // فیلدهای گام ۳ (پروفایل: عکس اختیاری فقط برای مشتری عادی + نام + نام خانوادگی)
  const prefilledNameParts =
    isAlreadyLoggedInUpgrade &&
    authUser?.fullName &&
    !isLegacyPlaceholderName(authUser.fullName)
      ? authUser.fullName.trim().split(/\s+/)
      : [];
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [firstName, setFirstName] = useState<string>(
    prefilledNameParts[0] || ''
  );
  const [lastName, setLastName] = useState<string>(
    prefilledNameParts.slice(1).join(' ')
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // فیلدهای گام ۴ ویژه سالن‌دار یا متخصص مستقل زیبایی
  const [providerSubType, setProviderSubType] = useState<'SALON' | 'SPECIALIST'>(
    defaultProviderSubType
  );
  const [specialistSpecialty, setSpecialistSpecialty] = useState<{
    title: string;
    categorySlug: string;
  }>({
    title: 'متخصص کاشت و طراحی ناخن',
    categorySlug: 'nail-services',
  });
  const [salonName, setSalonName] = useState<string>('');
  const [salonType, setSalonType] = useState<BusinessType>(
    defaultProviderSubType === 'SPECIALIST'
      ? BusinessType.IndependentSpecialist
      : BusinessType.WomenSalon
  );
  const [isLaserCenterSelected, setIsLaserCenterSelected] =
    useState<boolean>(false);
  const [selectedCategorySlugs, setSelectedCategorySlugs] = useState<string[]>(
    defaultProviderSubType === 'SPECIALIST' ? ['nail-services'] : ['hair-color']
  );
  const [customServiceLineInput, setCustomServiceLineInput] =
    useState<string>('');
  const [medicalLicenseNumber, setMedicalLicenseNumber] = useState<string>('');
  const [requestedHostBusinessId, setRequestedHostBusinessId] =
    useState<string>('');
  const [salonCity, setSalonCity] = useState<string>(
    authUser?.defaultCity || 'اصفهان'
  );
  const [salonNeighborhood, setSalonNeighborhood] = useState<string>('');

  const toggleServiceLineSlug = (slug: string) => {
    setSelectedCategorySlugs((prev) => {
      if (prev.includes(slug)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== slug);
      }
      return [...prev, slug];
    });
  };

  const handleAddCustomServiceLine = () => {
    const slug = createCustomServiceLineSlug(customServiceLineInput);
    if (!slug) {
      setError('نام لاین دلخواه باید حداقل ۲ حرف باشد.');
      return;
    }
    setError('');
    setSelectedCategorySlugs((prev) =>
      prev.includes(slug) ? prev : [...prev, slug]
    );
    if (providerSubType === 'SPECIALIST') {
      setSpecialistSpecialty({
        title: `متخصص ${getServiceLineLabel(slug)}`,
        categorySlug: slug,
      });
    }
    setCustomServiceLineInput('');
  };

  const customSelectedLineSlugs = selectedCategorySlugs.filter((s) =>
    isCustomServiceLineSlug(s)
  );

  const approvedHostCenters = businesses.filter(
    (b) =>
      !b.isSampleShowcase &&
      b.approvalStatus === 'APPROVED' &&
      isHostCenterBusiness(b)
  );

  // وضعیت خطا و بارگذاری
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const resetRegistrationFields = () => {
    setPhone('');
    setLoginPassword('');
    setRegPassword('');
    setRegConfirmPassword('');
    setPasswordSavedInMemoryBadge(false);
    setOtpDigits(['', '', '', '', '', '']);
    otpDigitsRef.current = '';
    otpGuardRef.current = createOtpSubmissionGuard();
    setAvatarUrl('');
    setFirstName('');
    setLastName('');
    setSalonName('');
    setSalonNeighborhood('');
    setError('');
  };

  const navigateToScreen = (nextScreen: AuthFlowScreen) => {
    const currentScreen = screenRef.current;
    if (currentScreen === nextScreen) return;
    screenHistoryRef.current = pushAuthScreenHistory(
      screenHistoryRef.current,
      currentScreen,
      nextScreen
    );
    screenRef.current = nextScreen;
    setError('');
    setScreen(nextScreen);
    if (
      typeof window !== 'undefined' &&
      !isModal &&
      nextScreen !== 'LOGIN' &&
      nextScreen !== 'WELCOME'
    ) {
      try {
        window.history.pushState({ timetoAuthStep: nextScreen }, '');
      } catch {
        // ignore
      }
    }
  };

  const handleGoBackStep = (): boolean => {
    const { prevScreen, nextStack } = popAuthScreenHistory(
      screenHistoryRef.current,
      screenRef.current,
      { isAlreadyLoggedInUpgrade }
    );
    if (!prevScreen) {
      return false;
    }
    screenHistoryRef.current = nextStack;
    screenRef.current = prevScreen;
    setError('');
    setScreen(prevScreen);
    return true;
  };

  useEffect(() => {
    if (!stepBackHandlerRef) return;
    stepBackHandlerRef.current = handleGoBackStep;
    return () => {
      stepBackHandlerRef.current = null;
    };
  });

  // جلوگیری از خروج ناگهانی هنگام زدن دکمه Back مرورگر/موبایل در حالت صفحه مستقل ثبت‌نام
  useEffect(() => {
    if (isModal || typeof window === 'undefined') return;
    const handleStandalonePopState = () => {
      if (
        screenRef.current !== 'LOGIN' &&
        screenRef.current !== 'WELCOME' &&
        !(isAlreadyLoggedInUpgrade && screenRef.current === 'REGISTER_STEP_4_SALON')
      ) {
        const steppedBack = handleGoBackStep();
        if (steppedBack) {
          try {
            window.history.pushState(
              { timetoAuthStep: screenRef.current },
              ''
            );
          } catch {
            // ignore
          }
        }
      }
    };
    window.addEventListener('popstate', handleStandalonePopState);
    return () =>
      window.removeEventListener('popstate', handleStandalonePopState);
  }, [isModal, isAlreadyLoggedInUpgrade]);

  useEffect(() => {
    // هرگز هنگام پیشرفت کاربر در مراحل میانی ثبت‌نام یا صفحه خوش‌آمدگویی، مرحله را ریست نکن
    if (
      screenRef.current === 'REGISTER_STEP_2_OTP' ||
      screenRef.current === 'REGISTER_STEP_3_PROFILE' ||
      screenRef.current === 'WELCOME'
    ) {
      return;
    }
    if (isAlreadyLoggedInUpgrade && authUser) {
      setPhone(authUser.phone || '');
      if (authUser.fullName && !isLegacyPlaceholderName(authUser.fullName)) {
        const parts = authUser.fullName.trim().split(/\s+/);
        setFirstName(parts[0] || '');
        setLastName(parts.slice(1).join(' '));
      }
      screenHistoryRef.current = [];
      screenRef.current = 'REGISTER_STEP_4_SALON';
      setScreen('REGISTER_STEP_4_SALON');
      return;
    }
    screenHistoryRef.current = [];
    screenRef.current = initialScreen;
    setScreen(initialScreen);
  }, [initialScreen, defaultRole, isAlreadyLoggedInUpgrade]);

  useEffect(() => {
    setRoleChoice(defaultRole);
  }, [defaultRole]);

  // تایمر شمارش معکوس ارسال مجدد کد تایید (۱۱۰ ثانیه مانند تصویر مرجع)
  useEffect(() => {
    if (
      screen !== 'REGISTER_STEP_2_OTP' &&
      screen !== 'LOGIN_OTP_VERIFY' &&
      screen !== 'RESET_PASSWORD'
    ) {
      return;
    }
    if (otpTimerSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setOtpTimerSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, otpTimerSeconds]);

  const handleUnifiedOtpChangeRef = useRef<(rawValue: string) => void>(() => {});
  const handleVerifyOtpBoxesRef = useRef<
    (explicitCode?: string, options?: { isAutoSubmit?: boolean }) => Promise<void>
  >(async () => {});

  // فوکوس خودکار روی فیلد کد ۶ رقمی + گوش‌دادن بومی به Autofill کیبورد موبایل (iOS/Android) و WebOTP API
  useEffect(() => {
    if (
      screen !== 'REGISTER_STEP_2_OTP' &&
      screen !== 'LOGIN_OTP_VERIFY' &&
      screen !== 'RESET_PASSWORD'
    ) {
      return;
    }
    // ریست قفل ارسال هنگام ورود به صفحه تایید کد
    otpGuardRef.current = createOtpSubmissionGuard();

    const t = window.setTimeout(() => {
      otpInputsRef.current[0]?.focus();
    }, 80);

    // گوش‌دادن مستقیم به رویدادهای بومی DOM (بسیاری از کیبوردهای iOS/Samsung/Gboard هنگام Autofill رویداد بومی input یا change می‌فرستند)
    const otpEl = otpInputsRef.current[0];
    const handleNativeDomInput = (ev: Event) => {
      if (otpGuardRef.current.inFlight) return;
      const target = ev.target as HTMLInputElement | null;
      if (!target) return;
      const cleanDomOtp = extractOtpDigitsFromInput(target.value, 6);
      if (cleanDomOtp !== otpDigitsRef.current) {
        handleUnifiedOtpChangeRef.current(target.value);
      }
    };
    if (otpEl) {
      otpEl.addEventListener('input', handleNativeDomInput);
      otpEl.addEventListener('change', handleNativeDomInput);
    }

    let abortController: AbortController | null = null;
    if (
      typeof window !== 'undefined' &&
      'OTPCredential' in window &&
      navigator.credentials &&
      typeof navigator.credentials.get === 'function'
    ) {
      abortController = new AbortController();
      navigator.credentials
        .get({
          otp: { transport: ['sms'] },
          signal: abortController.signal,
        } as CredentialRequestOptions)
        .then((credential) => {
          const otpCred = credential as { code?: string } | null;
          const cleanCode = extractOtpDigitsFromInput(otpCred?.code || '', 6);
          if (cleanCode.length === 6) {
            otpDigitsRef.current = cleanCode;
            setOtpDigits(cleanCode.split(''));
            if (
              screen === 'REGISTER_STEP_2_OTP' ||
              screen === 'LOGIN_OTP_VERIFY'
            ) {
              void handleVerifyOtpBoxesRef.current(cleanCode, {
                isAutoSubmit: true,
              });
            }
          }
        })
        .catch(() => {
          // نادیده گرفتن لغو یا عدم پشتیبانی مرورگر از WebOTP
        });
    }

    // پایش مقدار DOM برای Autofill کیبورد موبایل در حالتی که سیستم‌عامل مقدار را بدون رویداد تزریق کند
    const autofillSyncInterval = window.setInterval(() => {
      if (otpGuardRef.current.inFlight) return;
      const el = otpInputsRef.current[0];
      if (el && el.value) {
        const cleanDomOtp = extractOtpDigitsFromInput(el.value, 6);
        if (cleanDomOtp && cleanDomOtp !== otpDigitsRef.current) {
          handleUnifiedOtpChangeRef.current(el.value);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(t);
      window.clearInterval(autofillSyncInterval);
      if (otpEl) {
        otpEl.removeEventListener('input', handleNativeDomInput);
        otpEl.removeEventListener('change', handleNativeDomInput);
      }
      if (abortController) {
        abortController.abort();
      }
    };
  }, [screen]);

  // همگام‌سازی خودکار Autofill مرورگر موبایل برای شماره موبایل و رمز عبور در صفحه ورود و ثبت‌نام
  useEffect(() => {
    if (screen !== 'LOGIN' && screen !== 'REGISTER_STEP_1_PHONE') return;
    const syncTimer = window.setInterval(() => {
      if (screen === 'LOGIN') {
        const domPhone = loginPhoneInputRef.current?.value;
        if (domPhone) {
          const norm = normalizeIranMobileInput(domPhone);
          if (norm && norm !== phone) {
            setPhone(norm);
          }
        }
        const domPass = loginPasswordInputRef.current?.value;
        if (domPass && domPass !== loginPassword) {
          setLoginPassword(domPass);
        }
      } else if (screen === 'REGISTER_STEP_1_PHONE') {
        const domRegPhone = regPhoneInputRef.current?.value;
        if (domRegPhone) {
          const norm = normalizeIranMobileInput(domRegPhone);
          if (norm && norm !== phone) {
            setPhone(norm);
          }
        }
        const domRegPass = regPasswordInputRef.current?.value;
        if (domRegPass && domRegPass !== regPassword) {
          setRegPassword(domRegPass);
          setRegConfirmPassword(domRegPass);
        }
      }
    }, 250);
    return () => window.clearInterval(syncTimer);
  }, [screen, phone, loginPassword, regPassword]);

  const [suggestedPassword, setSuggestedPassword] = useState<string>(() =>
    generateSuggestedPassword()
  );
  const [userGender, setUserGender] = useState<'FEMALE' | 'MALE'>('FEMALE');

  const handleApplySuggestedPassword = () => {
    const freshPass =
      regPassword === suggestedPassword
        ? generateSuggestedPassword()
        : suggestedPassword;
    setSuggestedPassword(freshPass);
    setRegPassword(freshPass);
    setRegConfirmPassword(freshPass);
    setShowRegPassword(true);
    setPasswordSavedInMemoryBadge(true);
    setError('');
    try {
      const normalized = normalizeIranMobileInput(phone);
      window.localStorage.setItem(
        'timeto_last_credential_memory_v2',
        JSON.stringify({
          phone: normalized || phone,
          password: freshPass,
          role: roleChoice,
        })
      );
    } catch {
      // ignore
    }
    showToast(
      'رمز تصادفی امن انتخاب و در حافظه مرورگر ذخیره شد تا در مراجعات بعدی نیازی به تایپ مجدد نداشته باشید.',
      'info'
    );
  };

  const finishWithWelcomeRedirect = (targetPath?: string) => {
    onSuccess?.();
    setScreen('WELCOME');
    window.setTimeout(() => {
      onClose?.();
      if (targetPath) {
        navigate(targetPath, { replace: true });
      }
    }, 950);
  };

  // ۱. ورود با رمز عبور از صفحه اول ورود
  const handleLoginWithPasswordClick = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const effectiveRawPhone =
      loginPhoneInputRef.current?.value || phone || '';
    const effectivePassword =
      loginPasswordInputRef.current?.value || loginPassword || '';

    const rawIdentifier = toEnglishDigitsClient(effectiveRawPhone).trim();
    const isPhoneCandidate = /^0?9\d+$/.test(rawIdentifier.replace(/\D/g, ''));
    const normalizedPhone = isPhoneCandidate
      ? normalizeIranMobileInput(rawIdentifier)
      : rawIdentifier;

    if (normalizedPhone && normalizedPhone !== phone) {
      setPhone(normalizedPhone);
    }
    if (effectivePassword && effectivePassword !== loginPassword) {
      setLoginPassword(effectivePassword);
    }

    if (
      !normalizedPhone ||
      (isPhoneCandidate && !isValidIranMobile(normalizedPhone))
    ) {
      setError('لطفاً شماره موبایل ۱۱ رقمی معتبر وارد کنید (مثال: 09131234567).');
      return;
    }

    if (!showPasswordInputInLogin) {
      setShowPasswordInputInLogin(true);
      setError('');
      return;
    }

    if (effectivePassword.trim().length < 4) {
      setError('لطفاً رمز عبور خود را وارد کنید.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const user = await loginWithPassword(normalizedPhone, effectivePassword);
      const isSuperAdmin =
        (user.isPlatformAdmin && user.roles.includes('PLATFORM_ADMIN')) ||
        normalizedPhone === '09138201042';
      const isBizOwner = user.roles.includes('BUSINESS_OWNER');
      const dest = resolvePostAuthDestination({
        redirectTo,
        isPlatformAdmin: isSuperAdmin,
        isBusinessOwner: isBizOwner,
      });
      finishWithWelcomeRedirect(dest);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'شماره موبایل یا رمز عبور اشتباه است.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // ۲. ورود سریع با کد پیامکی از صفحه اول ورود
  const handleLoginWithCodeClick = async () => {
    const normalizedPhone = normalizeIranMobileInput(phone);
    if (!isValidIranMobile(normalizedPhone)) {
      setError('لطفاً ابتدا شماره موبایل ۱۱ رقمی خود را وارد کنید.');
      return;
    }
    setPhone(normalizedPhone);
    setError('');
    setIsSubmitting(true);
    try {
      await requestOtpLogin(normalizedPhone);
      otpGuardRef.current = createOtpSubmissionGuard();
      otpDigitsRef.current = '';
      setOtpDigits(['', '', '', '', '', '']);
      setOtpTimerSeconds(110);
      navigateToScreen('LOGIN_OTP_VERIFY');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در ارسال کد تأیید پیامکی.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // ۳. ادامه از گام ۱ ثبت‌نام (شماره + رمز عبور + تکرار رمز) به گام ۲ (کد ۶ رقمی)
  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedCandidate = normalizeIranMobileInput(
      regPhoneInputRef.current?.value || phone
    );
    const existingSalonForPhone = businesses.find((b) => {
      if (b.isSampleShowcase || /^biz-[1-8]$/.test(b.id)) return false;
      const bPhone = normalizeIranMobileInput(
        b.ownerPhone || b.phoneDisplay || ''
      );
      return Boolean(normalizedCandidate && bPhone === normalizedCandidate);
    });
    if (existingSalonForPhone) {
      setPhone(normalizedCandidate);
      setError(
        `این شماره موبایل قبلاً ثبت‌نام شده و به کسب‌وکار «${existingSalonForPhone.name}» متصل است. هر شماره فقط یک حساب کاربری دارد؛ لطفاً با کد پیامکی یا رمز عبور وارد شوید.`
      );
      return;
    }

    const knownPhones = [
      ...adminUsers.map((u) => u.phone || ''),
      ...customers.map((c) => c.phone || ''),
      ...businesses
        .filter((b) => !b.isSampleShowcase && !/^biz-[1-8]$/.test(b.id))
        .map((b) => b.ownerPhone || b.phoneDisplay || ''),
    ].filter(Boolean);

    const check = validateRegistrationStep1({
      phone: normalizedCandidate || phone,
      password: regPassword,
      confirmPassword: regConfirmPassword,
      existingPhones: knownPhones,
    });
    if (!check.valid) {
      if (normalizedCandidate) setPhone(normalizedCandidate);
      setError(check.error || 'اطلاعات واردشده معتبر نیست.');
      return;
    }

    setPhone(check.normalizedPhone);
    setError('');
    setIsSubmitting(true);
    try {
      if (dataMode === 'real') {
        try {
          const remoteStatus = await realApiClient.checkPhoneStatus(
            check.normalizedPhone
          );
          if (
            remoteStatus.exists &&
            (remoteStatus.hasCompletedProfile || remoteStatus.hasBusiness)
          ) {
            setError(
              'این شماره موبایل قبلاً ثبت‌نام شده است. هر شماره فقط یک بار می‌تواند ثبت‌نام کند؛ لطفاً با کد پیامکی یا رمز عبور وارد حساب خود شوید.'
            );
            setIsSubmitting(false);
            return;
          }
        } catch {
          // اگر بررسی سرور در دسترس نبود، ادامه با اعتبارسنجی محلی
        }
      }
      await requestOtpLogin(check.normalizedPhone);
      // ذخیره رمز در حافظه مرورگر تا کاربر نیازی به تایپ مجدد نداشته باشد
      try {
        window.localStorage.setItem(
          'timeto_last_credential_memory_v2',
          JSON.stringify({
            phone: check.normalizedPhone,
            password: regPassword.trim(),
            role: roleChoice,
          })
        );
      } catch {
        // ignore
      }
      otpGuardRef.current = createOtpSubmissionGuard();
      otpDigitsRef.current = '';
      setOtpDigits(['', '', '', '', '', '']);
      setOtpTimerSeconds(110);
      navigateToScreen('REGISTER_STEP_2_OTP');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در ارسال کد تأیید.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // ۴. مدیریت ورود یکپارچه کد ۶ رقمی OTP (پشتیبانی کامل از Auto-fill پیامک کیبورد موبایل، پیست متن کامل پیامک و تایپ دستی)
  const handleUnifiedOtpChange = (rawValue: string) => {
    setError('');
    const clean = extractOtpDigitsFromInput(rawValue, 6);
    otpDigitsRef.current = clean;
    const nextDigits = Array.from({ length: 6 }, (_, i) => clean[i] || '');
    setOtpDigits(nextDigits);
    if (clean.length < 6 && !otpGuardRef.current.inFlight) {
      otpGuardRef.current = {
        ...otpGuardRef.current,
        lastAttemptedCode: null,
      };
    }
    if (
      clean.length === 6 &&
      (screen === 'REGISTER_STEP_2_OTP' || screen === 'LOGIN_OTP_VERIFY')
    ) {
      void handleVerifyOtpBoxes(clean, { isAutoSubmit: true });
    }
  };
  handleUnifiedOtpChangeRef.current = handleUnifiedOtpChange;

  const handleOtpBoxChange = (index: number, rawValue: string) => {
    setError('');
    const result = applyOtpDigitChange(otpDigits, index, rawValue);
    otpDigitsRef.current = result.digits.join('');
    setOtpDigits(result.digits);
    if (rawValue && result.nextFocusIndex !== index) {
      otpInputsRef.current[result.nextFocusIndex]?.focus();
    }
    if (result.completedCode) {
      void handleVerifyOtpBoxes(result.completedCode, { isAutoSubmit: true });
    }
  };

  const handleOtpBoxKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtpBoxes = async (
    explicitCode?: string,
    options?: { isAutoSubmit?: boolean }
  ) => {
    const rawCandidate = explicitCode ?? otpDigitsRef.current ?? otpDigits.join('');
    const cleanCandidate = toEnglishDigitsClient(rawCandidate)
      .replace(/\D/g, '')
      .slice(0, 6);
    if (!/^\d{6}$/.test(cleanCandidate)) {
      if (!options?.isAutoSubmit) {
        setError('لطفاً کد ۶ رقمی پیامک‌شده را کامل وارد کنید.');
      }
      return;
    }

    const acquired = tryAcquireOtpSubmission(otpGuardRef.current, cleanCandidate, {
      isAutoSubmit: options?.isAutoSubmit,
    });
    if (!acquired.acquired) {
      return;
    }
    otpGuardRef.current = acquired.nextGuard;
    const code = acquired.cleanCode;

    setError('');
    setIsSubmitting(true);
    let succeeded = false;

    try {
      const normalizedPhone = normalizeIranMobileInput(phone);
      // تایید واقعی کد پیامک‌شده در سرور برای هر دو حالت ثبت‌نام و ورود
      const user = await verifyOtpLogin(normalizedPhone, code);
      succeeded = true;

      if (screen === 'LOGIN_OTP_VERIFY') {
        const accounts = getSavedMemoryAccounts();
        const existingAcc = accounts[normalizedPhone];
        const isSuperAdmin =
          Boolean(user.isPlatformAdmin && user.roles.includes('PLATFORM_ADMIN')) ||
          normalizedPhone === '09138201042';
        const hasRealProfileName =
          Boolean(existingAcc?.fullName && !isLegacyPlaceholderName(existingAcc.fullName)) ||
          Boolean(user.fullName && !isLegacyPlaceholderName(user.fullName));

        if (!hasRealProfileName && !isSuperAdmin) {
          navigateToScreen('REGISTER_STEP_3_PROFILE');
          return;
        }

        // اگر کاربر از صفحه ثبت کسب‌وکار آمده ولی هنوز کسب‌وکاری ثبت نکرده، مستقیم به گام ۴ ثبت سالن/متخصص هدایت شود
        const isBiz = user.roles.includes('BUSINESS_OWNER');
        if (roleChoice === 'BUSINESS_OWNER' && !isBiz && !isSuperAdmin) {
          if (user.fullName && !isLegacyPlaceholderName(user.fullName)) {
            setFirstName(user.fullName);
          }
          navigateToScreen('REGISTER_STEP_4_SALON');
          return;
        }

        const dest = resolvePostAuthDestination({
          redirectTo,
          isPlatformAdmin: roleChoice === 'CUSTOMER' ? false : isSuperAdmin,
          isBusinessOwner: roleChoice === 'CUSTOMER' ? false : isBiz,
        });
        finishWithWelcomeRedirect(dest);
        return;
      }

      // در حالت ثبت‌نام جدید پس از تایید واقعی کد پیامک‌شده، رفتن به گام ۳ (پروفایل: نام و نام خانوادگی)
      navigateToScreen('REGISTER_STEP_3_PROFILE');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'کد واردشده صحیح نیست.'
      );
    } finally {
      otpGuardRef.current = releaseOtpSubmission(
        otpGuardRef.current,
        code,
        succeeded
      );
      setIsSubmitting(false);
    }
  };
  handleVerifyOtpBoxesRef.current = handleVerifyOtpBoxes;

  const handleSendResetOtp = async (phoneOverride?: string) => {
    const cleanPhone = normalizeIranMobileInput(phoneOverride ?? phone);
    if (!isValidIranMobile(cleanPhone)) {
      setError('لطفاً شماره موبایل ۱۱ رقمی معتبر وارد کنید (مثال: 09131234567).');
      return;
    }
    setPhone(cleanPhone);
    setError('');
    setResetOtpSending(true);
    try {
      await requestOtpLogin(cleanPhone);
      otpGuardRef.current = createOtpSubmissionGuard();
      otpDigitsRef.current = '';
      setOtpDigits(['', '', '', '', '', '']);
      setOtpTimerSeconds(110);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در ارسال کد تأیید پیامکی.'
      );
    } finally {
      setResetOtpSending(false);
    }
  };

  // ۵. آپلود عکس پروفایل اختیاری در گام ۳
  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // ۶. ثبت گام ۳ (پروفایل)
  const handleStep3ProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateRegistrationStep3Profile({ firstName, lastName });
    if (!check.valid) {
      setError(check.error || 'لطفاً نام خود را وارد کنید.');
      return;
    }
    setError('');

    // اگر نقش «سالن‌دار» یا «متخصص مستقل زیبایی» است، برود به گام ۴
    if (roleChoice === 'BUSINESS_OWNER') {
      if (providerSubType === 'SPECIALIST') {
        setSalonType(BusinessType.IndependentSpecialist);
        setIsLaserCenterSelected(false);
      } else if (userGender === 'MALE') {
        setSalonType(BusinessType.MenBarbershop);
      }
      navigateToScreen('REGISTER_STEP_4_SALON');
      return;
    }

    // اگر نقش «مشتری» است، ثبت‌نام تمام است -> خوش آمدید 🎉
    setIsSubmitting(true);
    try {
      const normalizedPhone = normalizeIranMobileInput(phone);
      await completeUnifiedAuthSession({
        phone: normalizedPhone,
        password: regPassword || loginPassword || suggestedPassword,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fullName: check.fullName,
        gender: userGender,
        role: 'CUSTOMER',
        avatarUrl: avatarUrl || undefined,
      });
      finishWithWelcomeRedirect(redirectTo);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ۷. ثبت گام ۴ ویژه سالن‌دار یا متخصص مستقل (ورود مستقیم به پنل مدیریت /app)
  const handleStep4SalonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (salonName.trim().length < 2) {
      setError(
        providerSubType === 'SPECIALIST'
          ? 'لطفاً نام و نام خانوادگی یا نام برند تخصصی خود را وارد کنید.'
          : 'لطفاً نام سالن زیبایی یا آرایشگاه خود را وارد کنید.'
      );
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const normalizedPhone = normalizeIranMobileInput(phone);
      const profileCheck = validateRegistrationStep3Profile({
        firstName,
        lastName,
      });
      const isIndependentSpec =
        providerSubType === 'SPECIALIST' ||
        salonType === BusinessType.IndependentSpecialist;

      const resolvedSlugs =
        selectedCategorySlugs.length > 0
          ? selectedCategorySlugs
          : isIndependentSpec
            ? [specialistSpecialty.categorySlug]
            : isLaserCenterSelected
              ? ['laser-hair-removal']
              : salonType === BusinessType.MenBarbershop
                ? ['men-barber']
                : salonType === BusinessType.BeautyClinic
                  ? ['skin-facial']
                  : [specialistSpecialty.categorySlug || 'hair-color'];
      const primarySlug = resolvedSlugs[0] || 'hair-color';

      const resolvedBusinessType = isIndependentSpec
        ? BusinessType.IndependentSpecialist
        : salonType;
      const resolvedOwnerFullName =
        profileCheck.fullName ||
        salonName.trim() ||
        (isIndependentSpec ? 'متخصص زیبایی' : 'مدیر مجموعه');

      await completeUnifiedAuthSession({
        phone: normalizedPhone,
        password: regPassword || loginPassword || suggestedPassword,
        firstName: firstName.trim() || salonName.trim(),
        lastName: lastName.trim(),
        fullName: resolvedOwnerFullName,
        gender: userGender,
        role: 'BUSINESS_OWNER',
        // عکس پروفایل کسب‌وکار نباید از آواتار مشتری به ارث برسد و باید در مراحل تکمیل بارگذاری شود
        avatarUrl: undefined,
        salonInfo: {
          businessName: salonName.trim(),
          businessType: resolvedBusinessType,
          categorySlug: primarySlug,
          categorySlugs: resolvedSlugs,
          medicalLicenseNumber:
            !isIndependentSpec && salonType === BusinessType.BeautyClinic
              ? medicalLicenseNumber.trim() || undefined
              : undefined,
          requestedHostBusinessId:
            isIndependentSpec && requestedHostBusinessId
              ? requestedHostBusinessId
              : undefined,
          typeLabel: isIndependentSpec
            ? specialistSpecialty.title
            : salonType === BusinessType.BeautyClinic
              ? 'کلینیک زیبایی'
              : isLaserCenterSelected
                ? 'مرکز لیزر موهای زائد'
                : undefined,
          city: salonCity,
          neighborhood: salonNeighborhood.trim(),
        },
      });
      updateOnboardingDraft({
        ownerName: resolvedOwnerFullName,
        phone: normalizedPhone,
        businessName: salonName.trim(),
        businessType: resolvedBusinessType,
        categorySlug: primarySlug,
        categorySlugs: resolvedSlugs,
        city: salonCity,
        neighborhood: salonNeighborhood.trim(),
        address: '',
        avatarUrl: '',
        coverUrl: '',
        services: [],
        staff: [],
        workingHoursConfigured: false,
        staffStepSkipped: false,
        bankShebaNumber: '',
        bankCardNumber: '',
        bankAccountHolder: '',
        teamEnvironment: isIndependentSpec ? 'SOLO' : 'TEAM',
      });
      saveOnboardingProgressToStorage({
        phase: 'ONBOARDING',
        wizardStage: 'WELCOME',
        phone: normalizedPhone,
      });
      finishWithWelcomeRedirect('/business/onboarding');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ۸. بازیابی رمز عبور
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedPhone = normalizeIranMobileInput(phone);
    const code = otpDigits.join('');
    if (!isValidIranMobile(normalizedPhone)) {
      setError('شماره موبایل معتبر نیست.');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError('کد تأیید ۶ رقمی را وارد کنید.');
      return;
    }
    if (regPassword.trim().length < 6) {
      setError('رمز عبور جدید باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await resetPasswordWithOtp(normalizedPhone, code, regPassword.trim());
      finishWithWelcomeRedirect(redirectTo);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در بازنشانی رمز عبور.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // استپر بالای کارت ثبت‌نام (دقیقاً مشابه تصاویر ۳، ۴، ۵ و ۶ با هویت رنگی تایم تو)
  const renderRegistrationStepper = (currentStepIndex: 1 | 2 | 3 | 4) => {
    const steps =
      roleChoice === 'BUSINESS_OWNER'
        ? [
            { idx: 1, label: 'شماره', icon: Phone },
            { idx: 2, label: 'تأیید', icon: Check },
            { idx: 3, label: 'پروفایل', icon: User },
            {
              idx: 4,
              label: providerSubType === 'SPECIALIST' ? 'تخصص' : 'سالن',
              icon: providerSubType === 'SPECIALIST' ? Sparkles : Store,
            },
          ]
        : [
            { idx: 1, label: 'شماره', icon: Phone },
            { idx: 2, label: 'تأیید', icon: Check },
            { idx: 3, label: 'پروفایل', icon: User },
          ];

    return (
      <div className="mb-6 px-2">
        <div className="flex items-center justify-between">
          {steps.map((step, i) => {
            const IconComp = step.icon;
            const isCompleted = step.idx < currentStepIndex;
            const isActive = step.idx === currentStepIndex;
            return (
              <React.Fragment key={step.idx}>
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all ${
                      isCompleted
                        ? 'border-[#0057FF] bg-[#0057FF] text-white shadow-[0_6px_16px_-4px_rgba(0,87,255,0.45)]'
                        : isActive
                          ? 'border-[#0057FF] bg-[#E8F1FF] text-[#0057FF] ring-4 ring-[#0057FF]/12'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-4.5 w-4.5 stroke-[2.5]" />
                    ) : (
                      <IconComp className="h-4 w-4" />
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-extrabold ${
                      isCompleted || isActive
                        ? 'text-[#061138]'
                        : 'text-slate-400'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>

                {i < steps.length - 1 ? (
                  <div
                    className={`mb-5 h-0.5 flex-1 mx-2 rounded-full transition-colors ${
                      step.idx < currentStepIndex
                        ? 'bg-[#0057FF]'
                        : 'bg-slate-200'
                    }`}
                  />
                ) : null}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="relative mx-auto w-full max-w-[430px]">
      {/* پس‌زمینه هاله‌ای ظریف هویت بصری تایم تو */}
      <div className="relative overflow-hidden rounded-[32px] border border-[#CBD5E1] bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-white p-5 sm:p-7 shadow-[0_24px_60px_-18px_rgba(6,17,56,0.28)]">
        {isModal && onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره ورود"
            className="absolute top-4 left-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-600 shadow-2xs transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}

        {/* لوگو و عنوان برند تایم تو در بالای مودال/صفحه (مشابه ساختار رقیب با برند Timeto) */}
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="relative mb-2.5 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#00E5FF]/50 bg-[#010514] overflow-hidden shadow-[0_10px_25px_-8px_rgba(0,87,255,0.45)]">
            <img
              src={TIMETO_LOGO_URL}
              alt="لوگوی تایم تو"
              className="h-full w-full object-cover"
            />
          </div>
          <span
            dir="ltr"
            className="text-sm font-black tracking-[0.28em] text-[#061138] uppercase"
          >
            T i m e t o
          </span>

          <h2 className="mt-2 text-xl sm:text-2xl font-black text-[#061138]">
            {screen === 'LOGIN' || screen === 'LOGIN_OTP_VERIFY'
              ? 'ورود به حساب'
              : screen === 'RESET_PASSWORD'
                ? 'بازیابی رمز عبور'
                : 'ثبت نام در تایم تو'}
          </h2>
          {screen === 'LOGIN' ? (
            <p className="mt-1 text-xs font-bold text-slate-500">
              {promptReason || 'به تایم تو خوش آمدید'}
            </p>
          ) : null}
        </div>

        {/* کارت سفید میانی فرم */}
        <div className="rounded-[26px] border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(6,17,56,0.08)]">
          {/* ۱. صفحه اول ورود (LOGIN — مطابق عکس ۱) */}
          {screen === 'LOGIN' ? (
            <form
              onSubmit={handleLoginWithPasswordClick}
              className="space-y-4"
              autoComplete="on"
              noValidate
            >
              <div className="relative">
                <input
                  ref={loginPhoneInputRef}
                  id="timeto-login-username"
                  name="username"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  maxLength={11}
                  autoComplete="username tel"
                  value={phone}
                  onChange={(e) => {
                    const norm = normalizeIranMobileInput(e.target.value);
                    setPhone(norm);
                    setError('');
                  }}
                  placeholder="09xxxxxxxxx"
                  aria-label="شماره موبایل"
                  className="w-full rounded-2xl border-2 border-[#0057FF]/30 bg-[#F8FAFC] py-3.5 pr-11 pl-4 text-center font-mono text-base font-bold tracking-wider text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0057FF]/10"
                />
                <Phone className="pointer-events-none absolute top-1/2 right-4 h-5 w-5 -translate-y-1/2 text-[#0057FF]" />
              </div>

              {showPasswordInputInLogin ? (
                <div className="space-y-1.5">
                  <div className="relative">
                    <input
                      ref={loginPasswordInputRef}
                      id="timeto-login-password"
                      name="password"
                      type={showRegPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setError('');
                      }}
                      placeholder="رمز عبور حساب شما (یا ورود با کد پیامک)"
                      aria-label="رمز عبور"
                      className="w-full rounded-2xl border border-slate-300 bg-[#F8FAFC] py-3 pr-10 pl-10 text-center font-mono text-sm font-bold text-[#061138] placeholder:font-sans placeholder:text-xs placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                    />
                    <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((v) => !v)}
                      aria-label="نمایش یا مخفی کردن رمز عبور"
                      className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showRegPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              ) : null}

              {error ? (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-600 border border-rose-200">
                  {error}
                </p>
              ) : null}

              {/* دو دکمه کنار هم: «ورود با رمز» و «ورود با کد» (دقیقاً مطابق عکس ۱) */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#0057FF] py-3.5 px-4 text-sm font-black text-white shadow-[0_10px_24px_-8px_rgba(0,87,255,0.55)] transition hover:bg-[#0046CC] disabled:opacity-60 cursor-pointer"
                >
                  <span>ورود با رمز</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleLoginWithCodeClick()}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white py-3.5 px-4 text-sm font-black text-[#061138] transition hover:border-[#0057FF] hover:text-[#0057FF] disabled:opacity-60 cursor-pointer"
                >
                  <span>ورود با کد</span>
                </button>
              </div>

              <div className="space-y-2.5 pt-2 text-center text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    const clean = normalizeIranMobileInput(
                      loginPhoneInputRef.current?.value || phone
                    );
                    setOtpTimerSeconds(0);
                    otpGuardRef.current = createOtpSubmissionGuard();
                    otpDigitsRef.current = '';
                    setOtpDigits(['', '', '', '', '', '']);
                    navigateToScreen('RESET_PASSWORD');
                    if (isValidIranMobile(clean)) {
                      void handleSendResetOtp(clean);
                    }
                  }}
                  className="block w-full font-bold text-slate-500 transition hover:text-[#061138] cursor-pointer"
                >
                  رمز عبور را فراموش کردم
                </button>

                <div className="pt-1 text-slate-600 font-semibold">
                  <span>حساب ندارید؟ </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetRegistrationFields();
                      navigateToScreen('ROLE_PICKER');
                    }}
                    className="font-black text-[#0057FF] hover:underline cursor-pointer"
                  >
                    ثبت نام
                  </button>
                </div>
              </div>
            </form>
          ) : null}

          {/* ۲. انتخاب نوع حساب: مشتری، سالن‌دار یا متخصص زیبایی (ROLE_PICKER) */}
          {screen === 'ROLE_PICKER' ? (
            <div className="space-y-4">
              <p className="text-center text-sm font-extrabold text-[#061138]">
                نوع حساب را انتخاب کنید
              </p>

              <div className="grid grid-cols-3 gap-2.5">
                {/* کارت مشتری */}
                <button
                  type="button"
                  onClick={() => setRoleChoice('CUSTOMER')}
                  className={`flex flex-col items-center justify-between rounded-2xl border-2 p-3 text-center transition-all cursor-pointer ${
                    roleChoice === 'CUSTOMER'
                      ? 'border-[#0057FF] bg-[#EFF6FF] shadow-[0_10px_25px_-10px_rgba(0,87,255,0.3)]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl ${
                      roleChoice === 'CUSTOMER'
                        ? 'bg-[#0057FF]/15 text-[#0057FF]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Users className="h-6 w-6" />
                  </div>
                  <span className="text-xs sm:text-sm font-black text-[#061138]">
                    مشتری
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-slate-500">
                    رزرو نوبت
                  </span>
                  <div className="mt-2 h-4">
                    {roleChoice === 'CUSTOMER' ? (
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#0057FF] text-[#0057FF]">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    ) : null}
                  </div>
                </button>

                {/* کارت سالن‌دار */}
                <button
                  type="button"
                  onClick={() => {
                    setRoleChoice('BUSINESS_OWNER');
                    setProviderSubType('SALON');
                    setSalonType(BusinessType.WomenSalon);
                  }}
                  className={`flex flex-col items-center justify-between rounded-2xl border-2 p-3 text-center transition-all cursor-pointer ${
                    roleChoice === 'BUSINESS_OWNER' &&
                    providerSubType === 'SALON'
                      ? 'border-[#0057FF] bg-[#EFF6FF] shadow-[0_10px_25px_-10px_rgba(0,87,255,0.3)]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl ${
                      roleChoice === 'BUSINESS_OWNER' &&
                      providerSubType === 'SALON'
                        ? 'bg-[#0057FF]/15 text-[#0057FF]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Store className="h-6 w-6" />
                  </div>
                  <span className="text-xs sm:text-sm font-black text-[#061138]">
                    سالن‌دار
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-slate-500">
                    ثبت سالن زیبایی
                  </span>
                  <div className="mt-2 h-4">
                    {roleChoice === 'BUSINESS_OWNER' &&
                    providerSubType === 'SALON' ? (
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#0057FF] text-[#0057FF]">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    ) : null}
                  </div>
                </button>

                {/* کارت متخصص مستقل زیبایی (ناخن‌کار، مژه‌کار، میکاپ و...) */}
                <button
                  type="button"
                  onClick={() => {
                    setRoleChoice('BUSINESS_OWNER');
                    setProviderSubType('SPECIALIST');
                    setSalonType(BusinessType.IndependentSpecialist);
                    setIsLaserCenterSelected(false);
                  }}
                  className={`flex flex-col items-center justify-between rounded-2xl border-2 p-3 text-center transition-all cursor-pointer ${
                    roleChoice === 'BUSINESS_OWNER' &&
                    providerSubType === 'SPECIALIST'
                      ? 'border-[#0057FF] bg-[#EFF6FF] shadow-[0_10px_25px_-10px_rgba(0,87,255,0.3)]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl ${
                      roleChoice === 'BUSINESS_OWNER' &&
                      providerSubType === 'SPECIALIST'
                        ? 'bg-[#0057FF]/15 text-[#0057FF]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <span className="text-xs sm:text-sm font-black text-[#061138]">
                    متخصص زیبایی
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-slate-500">
                    ناخن، مژه، میکاپ
                  </span>
                  <div className="mt-2 h-4">
                    {roleChoice === 'BUSINESS_OWNER' &&
                    providerSubType === 'SPECIALIST' ? (
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#0057FF] text-[#0057FF]">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    ) : null}
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  navigateToScreen('REGISTER_STEP_1_PHONE');
                }}
                className="w-full rounded-2xl bg-[#0057FF] py-3.5 px-5 text-sm font-black text-white shadow-[0_12px_26px_-8px_rgba(0,87,255,0.55)] transition hover:bg-[#0046CC] cursor-pointer"
              >
                ادامه ←
              </button>

              <div className="flex items-center justify-between pt-1 text-xs font-semibold text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    handleGoBackStep();
                  }}
                  className="inline-flex items-center gap-1 font-bold text-slate-500 hover:text-[#061138] cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>بازگشت</span>
                </button>
                <div>
                  <span>قبلاً ثبت‌نام کرده‌اید؟ </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigateToScreen('LOGIN');
                    }}
                    className="font-black text-[#0057FF] hover:underline cursor-pointer"
                  >
                    ورود
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* ۳. گام ۱ ثبت‌نام: شماره موبایل + رمز عبور + پیشنهاد هوشمند رمز + تکرار رمز (مطابق عکس ۳) */}
          {screen === 'REGISTER_STEP_1_PHONE' ? (
            <form onSubmit={handleStep1Submit} className="space-y-4" noValidate>
              {renderRegistrationStepper(1)}

              <div className="space-y-1.5">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  شماره موبایل
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    maxLength={11}
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(normalizeIranMobileInput(e.target.value));
                      setError('');
                    }}
                    placeholder="09xxxxxxxxx"
                    className="w-full rounded-2xl border-2 border-[#0057FF]/30 bg-[#F8FAFC] py-3 pr-10 pl-4 text-center font-mono text-base font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                  />
                  <Phone className="pointer-events-none absolute top-1/2 right-3.5 h-4.5 w-4.5 -translate-y-1/2 text-[#0057FF]" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-[#061138]">
                    رمز عبور
                  </label>
                  <button
                    type="button"
                    onClick={handleApplySuggestedPassword}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] border border-[#0057FF]/30 px-2.5 py-0.5 text-[10px] font-black text-[#0057FF] transition hover:bg-[#0057FF] hover:text-white cursor-pointer"
                  >
                    <KeyRound className="h-3 w-3" />
                    <span dir="ltr">پیشنهاد رمز ۶ رقمی: {suggestedPassword}</span>
                    <RefreshCw className="h-2.5 w-2.5 mr-0.5 opacity-80" />
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="حداقل ۶ کاراکتر"
                    className="w-full rounded-2xl border border-slate-300 bg-[#F8FAFC] py-3 pr-10 pl-10 text-center font-mono text-sm font-bold text-[#061138] placeholder:font-sans placeholder:text-xs placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                  />
                  <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((v) => !v)}
                    aria-label="نمایش رمز عبور"
                    className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showRegPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {passwordSavedInMemoryBadge ? (
                  <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      رمز پیشنهادی در حافظه ذخیره شد (عدم نیاز به تایپ مجدد در
                      ورود بعدی)
                    </span>
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  تکرار رمز عبور
                </label>
                <div className="relative">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={regConfirmPassword}
                    onChange={(e) => {
                      setRegConfirmPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="تکرار رمز عبور"
                    className="w-full rounded-2xl border border-slate-300 bg-[#F8FAFC] py-3 pr-10 pl-4 text-center font-mono text-sm font-bold text-[#061138] placeholder:font-sans placeholder:text-xs placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                  />
                  <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              {error ? (
                <div className="rounded-xl bg-rose-50 px-3 py-2.5 text-center text-xs font-bold text-rose-600 border border-rose-200 space-y-2.5">
                  <p>{error}</p>
                  {error.includes('قبلاً ثبت') ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleLoginWithCodeClick()}
                        className="inline-flex items-center justify-center rounded-xl bg-[#0057FF] hover:bg-[#0046CC] px-3 py-2 text-[11px] font-extrabold text-white cursor-pointer"
                      >
                        ورود با کد پیامکی
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setShowPasswordInputInLogin(true);
                          setScreen('LOGIN');
                        }}
                        className="inline-flex items-center justify-center rounded-xl bg-white border border-[#0057FF]/30 px-3 py-2 text-[11px] font-extrabold text-[#061138] cursor-pointer"
                      >
                        ورود با رمز عبور
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-2xl bg-[#0057FF] py-3.5 px-5 text-sm font-black text-white shadow-[0_12px_26px_-8px_rgba(0,87,255,0.55)] transition hover:bg-[#0046CC] disabled:opacity-60 cursor-pointer"
              >
                دریافت کد تأیید
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    if (!handleGoBackStep()) {
                      navigateToScreen('ROLE_PICKER');
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#061138] cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>
                    بازگشت به مرحله قبل / تغییر نوع حساب (
                    {roleChoice === 'BUSINESS_OWNER'
                      ? providerSubType === 'SPECIALIST'
                        ? 'متخصص زیبایی'
                        : 'سالن‌دار'
                      : 'مشتری'}
                    )
                  </span>
                </button>
              </div>
            </form>
          ) : null}

          {/* ۴. گام ۲ ثبت‌نام یا ورود با کد: ۶ باکس مجزای کد تایید (مطابق عکس ۴ و ۵) */}
          {screen === 'REGISTER_STEP_2_OTP' || screen === 'LOGIN_OTP_VERIFY' ? (
            <div className="space-y-4">
              {screen === 'REGISTER_STEP_2_OTP'
                ? renderRegistrationStepper(2)
                : null}

              {/* کادر نمایش شماره موبایل و دکمه «تغییر» (مطابق عکس ۴) */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3">
                <div className="flex items-center gap-2 font-mono text-sm font-black text-[#061138]">
                  <Phone className="h-4 w-4 text-[#0057FF]" />
                  <span dir="ltr">{phone}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleGoBackStep();
                  }}
                  className="text-xs font-extrabold text-[#0057FF] hover:underline cursor-pointer"
                >
                  تغییر شماره
                </button>
              </div>

              <div className="space-y-1 text-center">
                <p className="text-xs font-bold text-slate-600">
                  کد ۶ رقمی پیامک‌شده به شماره همراه خود را وارد کنید
                </p>
                <p className="text-[11px] font-medium text-slate-400">
                  کد ۶ رقمی را تایپ کنید یا از پیشنهاد بالای کیبورد گوشی انتخاب نمایید
                </p>
              </div>

              {/* ورودی مستقیم و استاندارد کد ۶ رقمی بدون maxLength محدودکننده تا Autofill کیبورد iOS/اندروید و پیست کامل پیامک بی‌نقص کار کند */}
              <form
                autoComplete="on"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleVerifyOtpBoxes();
                }}
                className="space-y-3"
              >
                <input
                  key="unified-otp-input"
                  ref={(el) => {
                    otpInputsRef.current[0] = el;
                  }}
                  id="timeto-otp-code-input"
                  name="one-time-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  dir="ltr"
                  value={otpDigits.join('')}
                  placeholder="• • • • • •"
                  aria-label="کد تایید ۶ رقمی پیامک"
                  onChange={(e) => handleUnifiedOtpChange(e.target.value)}
                  onInput={(e) =>
                    handleUnifiedOtpChange((e.target as HTMLInputElement).value)
                  }
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (pasted) {
                      e.preventDefault();
                      handleUnifiedOtpChange(pasted);
                    }
                  }}
                  className="w-full rounded-2xl border-2 border-[#0057FF] bg-[#EFF6FF]/60 py-3.5 px-4 text-center font-mono text-2xl font-black tracking-[0.55em] text-[#061138] placeholder:tracking-[0.35em] placeholder:text-slate-300 focus:border-[#0057FF] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0057FF]/15"
                />

                {error ? (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-600 border border-rose-200">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0057FF] py-3.5 px-5 text-sm font-black text-white shadow-[0_12px_26px_-8px_rgba(0,87,255,0.55)] transition hover:bg-[#0046CC] disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? (
                    <RefreshCw className="h-5 w-5 animate-spin" />
                  ) : (
                    <span>تأیید و ادامه</span>
                  )}
                </button>
              </form>

              <div className="text-center text-xs font-bold text-slate-500">
                {otpTimerSeconds > 0 ? (
                  <span>
                    ارسال مجدد تا {toPersianDigits(otpTimerSeconds)} ثانیه دیگر
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      const clean = normalizeIranMobileInput(phone);
                      setError('');
                      otpGuardRef.current = createOtpSubmissionGuard();
                      otpDigitsRef.current = '';
                      setOtpDigits(['', '', '', '', '', '']);
                      try {
                        await requestOtpLogin(clean);
                        setOtpTimerSeconds(110);
                      } catch (err) {
                        setError(
                          err instanceof Error
                            ? err.message
                            : 'خطا در ارسال مجدد کد تأیید.'
                        );
                      }
                    }}
                    className="font-black text-[#0057FF] hover:underline cursor-pointer"
                  >
                    ارسال مجدد کد تأیید
                  </button>
                )}
              </div>
            </div>
          ) : null}

          {/* ۵. گام ۳ ثبت‌نام: پروفایل (تصویر پروفایل اختیاری + نام شما + نام خانوادگی شما — مطابق عکس ۶) */}
          {screen === 'REGISTER_STEP_3_PROFILE' ? (
            <form
              onSubmit={handleStep3ProfileSubmit}
              className="space-y-4"
              noValidate
            >
              {renderRegistrationStepper(3)}

              {/* دایره انتخاب تصویر پروفایل فقط برای مشتری عادی؛ صاحب سالن/متخصص در گام اول پیشخوان عکس خود را می‌گذارد */}
              {shouldShowAvatarUploadInRegistration(roleChoice) ? (
                <div className="flex flex-col items-center gap-2 py-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="انتخاب تصویر پروفایل (اختیاری)"
                    className="group relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-slate-300 bg-slate-50 text-slate-500 transition hover:border-[#0057FF] hover:bg-[#EFF6FF] hover:text-[#0057FF] cursor-pointer"
                  >
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt="تصویر پروفایل"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Camera className="h-7 w-7 transition-transform group-hover:scale-110" />
                    )}
                  </button>
                  <span className="text-xs font-bold text-slate-500">
                    تصویر پروفایل (اختیاری — بعداً از پروفایل هم قابل تغییر است)
                  </span>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  نام شما
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      setError('');
                    }}
                    placeholder="مثلاً سارا"
                    className="w-full rounded-2xl border-2 border-[#0057FF]/30 bg-[#F8FAFC] py-3 pr-10 pl-4 text-right text-sm font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                  />
                  <User className="pointer-events-none absolute top-1/2 right-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  نام خانوادگی شما
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      setError('');
                    }}
                    placeholder="مثلاً احمدی"
                    className="w-full rounded-2xl border border-slate-300 bg-[#F8FAFC] py-3 pr-10 pl-4 text-right text-sm font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                  />
                  <User className="pointer-events-none absolute top-1/2 right-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  جنسیت شما (جهت نمایش پیش‌فرض سالن‌ها)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setUserGender('FEMALE')}
                    className={`py-2.5 px-3 rounded-2xl border-2 text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      userGender === 'FEMALE'
                        ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF] shadow-2xs'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span>خانم</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserGender('MALE')}
                    className={`py-2.5 px-3 rounded-2xl border-2 text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      userGender === 'MALE'
                        ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF] shadow-2xs'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span>آقا</span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 font-semibold leading-relaxed">
                  نمایش پیش‌فرض سالن‌ها بر اساس جنسیت شما تنظیم می‌شود و هر زمان بخواهید برای شخص دیگری نوبت بگیرید، با یک کلیک می‌توانید سالن‌های خانم یا آقا را مشاهده کنید.
                </p>
              </div>

              {/* انتخاب مستقیم نوع حساب در همان فرم تکمیل پروفایل تا سالن‌دار یا متخصص هرگز به اشتباه به عنوان مشتری عادی ثبت‌نام نشود */}
              <div className="space-y-1.5 pt-1">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  نوع فعالیت شما در تایم‌تو چیست؟
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setRoleChoice('CUSTOMER')}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2.5 text-center transition-all cursor-pointer ${
                      roleChoice === 'CUSTOMER'
                        ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF] shadow-2xs'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Users className="h-4.5 w-4.5" />
                    <span className="text-[11px] font-black">مشتری</span>
                    <span className="text-[9px] font-semibold opacity-80">
                      رزرو نوبت
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRoleChoice('BUSINESS_OWNER');
                      setProviderSubType('SALON');
                      setSalonType(
                        userGender === 'MALE'
                          ? BusinessType.MenBarbershop
                          : BusinessType.WomenSalon
                      );
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2.5 text-center transition-all cursor-pointer ${
                      roleChoice === 'BUSINESS_OWNER' &&
                      providerSubType === 'SALON'
                        ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF] shadow-2xs'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Store className="h-4.5 w-4.5" />
                    <span className="text-[11px] font-black">سالن / کلینیک</span>
                    <span className="text-[9px] font-semibold opacity-80">
                      سالن زیبایی یا کلینیک
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRoleChoice('BUSINESS_OWNER');
                      setProviderSubType('SPECIALIST');
                      setSalonType(BusinessType.IndependentSpecialist);
                      setIsLaserCenterSelected(false);
                      setSelectedCategorySlugs([specialistSpecialty.categorySlug]);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2.5 text-center transition-all cursor-pointer ${
                      roleChoice === 'BUSINESS_OWNER' &&
                      providerSubType === 'SPECIALIST'
                        ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF] shadow-2xs'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Sparkles className="h-4.5 w-4.5" />
                    <span className="text-[11px] font-black">متخصص زیبایی</span>
                    <span className="text-[9px] font-semibold opacity-80">
                      مستقل یا در سالن
                    </span>
                  </button>
                </div>
              </div>

              {error ? (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-600 border border-rose-200">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-2xl bg-[#0057FF] py-3.5 px-5 text-sm font-black text-white shadow-[0_12px_26px_-8px_rgba(0,87,255,0.55)] transition hover:bg-[#0046CC] disabled:opacity-60 cursor-pointer"
              >
                {roleChoice === 'BUSINESS_OWNER'
                  ? providerSubType === 'SPECIALIST'
                    ? 'ادامه به ثبت مشخصات متخصص ←'
                    : 'ادامه به ثبت سالن یا کلینیک ←'
                  : 'تکمیل ثبت‌نام و ورود'}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    handleGoBackStep();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#061138] cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>بازگشت به مرحله قبل</span>
                </button>
              </div>
            </form>
          ) : null}

          {/* ۶. گام ۴ ویژه سالن‌دار یا متخصص مستقل زیبایی: ثبت سریع مشخصات و ورود مستقیم به پنل مدیریت (/app) */}
          {screen === 'REGISTER_STEP_4_SALON' ? (
            <form
              onSubmit={handleStep4SalonSubmit}
              className="space-y-4"
              noValidate
            >
              {renderRegistrationStepper(4)}

              {/* تب انتخاب سریع بین «سالن / کلینیک زیبایی» و «متخصص زیبایی» */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F1F5F9] p-1.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setProviderSubType('SALON');
                    const nextType =
                      userGender === 'MALE'
                        ? BusinessType.MenBarbershop
                        : BusinessType.WomenSalon;
                    setSalonType(nextType);
                    setIsLaserCenterSelected(false);
                    setSelectedCategorySlugs(
                      nextType === BusinessType.MenBarbershop
                        ? ['men-barber']
                        : ['hair-color']
                    );
                  }}
                  className={`rounded-xl py-2 px-2.5 text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    providerSubType === 'SALON'
                      ? 'bg-[#0057FF] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-[#061138]'
                  }`}
                >
                  <Store className="h-3.5 w-3.5 shrink-0" />
                  <span>سالن یا کلینیک</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProviderSubType('SPECIALIST');
                    setSalonType(BusinessType.IndependentSpecialist);
                    setIsLaserCenterSelected(false);
                    setSelectedCategorySlugs([specialistSpecialty.categorySlug]);
                  }}
                  className={`rounded-xl py-2 px-2.5 text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    providerSubType === 'SPECIALIST'
                      ? 'bg-[#0057FF] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-[#061138]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>متخصص زیبایی</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  {providerSubType === 'SPECIALIST'
                    ? 'نام و نام خانوادگی یا نام برند شخصی شما'
                    : salonType === BusinessType.BeautyClinic
                      ? 'نام کلینیک زیبایی'
                      : 'نام سالن زیبایی یا آرایشگاه'}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={salonName}
                    onChange={(e) => {
                      setSalonName(e.target.value);
                      setError('');
                    }}
                    placeholder={
                      providerSubType === 'SPECIALIST'
                        ? 'مثلاً سارا احمدی (متخصص ناخن)'
                        : salonType === BusinessType.BeautyClinic
                          ? 'مثلاً کلینیک زیبایی و لیزر روژان'
                          : 'مثلاً سالن زیبایی ارکیده'
                    }
                    className="w-full rounded-2xl border-2 border-[#0057FF]/30 bg-[#F8FAFC] py-3 pr-10 pl-4 text-right text-sm font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                  />
                  {providerSubType === 'SPECIALIST' ? (
                    <Sparkles className="pointer-events-none absolute top-1/2 right-3.5 h-4.5 w-4.5 -translate-y-1/2 text-[#0057FF]" />
                  ) : (
                    <Store className="pointer-events-none absolute top-1/2 right-3.5 h-4.5 w-4.5 -translate-y-1/2 text-[#0057FF]" />
                  )}
                </div>
              </div>

              {providerSubType === 'SPECIALIST' ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-right text-xs font-extrabold text-[#061138]">
                        لاین‌های تخصصی شما (امکان انتخاب چندگانه)
                      </label>
                      <span className="text-[11px] font-bold text-[#0057FF] tabular-nums">
                        {toPersianDigits(selectedCategorySlugs.length)} لاین
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {SPECIALIST_SERVICE_LINE_OPTIONS.map((specItem) => {
                        const isSelected = selectedCategorySlugs.includes(
                          specItem.categorySlug
                        );
                        return (
                          <button
                            key={specItem.categorySlug}
                            type="button"
                            onClick={() => {
                              toggleServiceLineSlug(specItem.categorySlug);
                              setSpecialistSpecialty({
                                title: `متخصص ${specItem.label}`,
                                categorySlug: specItem.categorySlug,
                              });
                            }}
                            className={`flex items-center justify-between gap-1.5 rounded-xl border py-2.5 px-2.5 text-[11px] font-extrabold transition cursor-pointer text-right ${
                              isSelected
                                ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            <span className="truncate">{specItem.label}</span>
                            {isSelected ? (
                              <Check className="h-3.5 w-3.5 shrink-0 text-[#0057FF]" />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>

                    {/* افزودن دستی لاین تخصصی دلخواه در صورت نبود در لیست */}
                    <div className="pt-1 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={customServiceLineInput}
                          onChange={(e) =>
                            setCustomServiceLineInput(e.target.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomServiceLine();
                            }
                          }}
                          placeholder="لاین شما در لیست نیست؟ دستی بنویسید (مثلاً بافت مو، حجامت...)"
                          className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 px-3 text-right text-[11px] font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomServiceLine}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white py-2 px-3 text-[11px] font-extrabold transition cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>افزودن</span>
                        </button>
                      </div>
                      {customSelectedLineSlugs.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {customSelectedLineSlugs.map((cSlug) => (
                            <span
                              key={cSlug}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#0057FF]/40 bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#0057FF]"
                            >
                              <span>{getServiceLineLabel(cSlug)}</span>
                              <button
                                type="button"
                                onClick={() => toggleServiceLineSlug(cSlug)}
                                aria-label={`حذف لاین ${getServiceLineLabel(cSlug)}`}
                                className="hover:text-rose-600 cursor-pointer"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {approvedHostCenters.length > 0 ? (
                    <details
                      open={Boolean(requestedHostBusinessId)}
                      className="group rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5"
                    >
                      <summary className="flex items-center justify-between gap-2 cursor-pointer list-none text-right text-xs font-bold text-slate-600 hover:text-[#061138] select-none">
                        <span>
                          در سالن یا کلینیک خاصی فعالیت می‌کنید؟{' '}
                          <span className="font-normal text-slate-400">
                            (اختیاری)
                          </span>
                        </span>
                        <span className="text-[10px] font-extrabold text-[#0057FF] shrink-0">
                          {requestedHostBusinessId
                            ? 'انتخاب شده ✓'
                            : 'انتخاب سالن'}
                        </span>
                      </summary>
                      <div className="pt-2.5 mt-2 border-t border-slate-200/80 space-y-1.5">
                        <p className="text-[11px] text-slate-500 leading-5">
                          فقط اگر در یکی از سالن‌ها یا کلینیک‌های تایم‌تو کار می‌کنید آن را انتخاب کنید؛ در غیر این صورت این بخش را رها کنید.
                        </p>
                        <select
                          value={requestedHostBusinessId}
                          onChange={(e) =>
                            setRequestedHostBusinessId(e.target.value)
                          }
                          aria-label="انتخاب سالن یا کلینیک همکار"
                          className="w-full rounded-xl border border-slate-200 bg-white py-2 px-3 text-right text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                        >
                          <option value="">
                            خیر، مستقل فعالیت می‌کنم
                          </option>
                          {approvedHostCenters.map((center) => (
                            <option key={center.id} value={center.id}>
                              {center.name} ({center.city})
                            </option>
                          ))}
                        </select>
                      </div>
                    </details>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-right text-xs font-extrabold text-[#061138]">
                      نوع مرکز زیبایی
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        {
                          id: 'WOMEN',
                          val: BusinessType.WomenSalon,
                          isLaser: false,
                          label: 'سالن زیبایی بانوان',
                        },
                        {
                          id: 'CLINIC',
                          val: BusinessType.BeautyClinic,
                          isLaser: false,
                          label: 'کلینیک زیبایی',
                        },
                        {
                          id: 'MEN',
                          val: BusinessType.MenBarbershop,
                          isLaser: false,
                          label: 'پیرایش مردانه',
                        },
                        {
                          id: 'LASER',
                          val: BusinessType.WomenSalon,
                          isLaser: true,
                          label: 'مرکز لیزر',
                        },
                      ].map((item) => {
                        const isSelected = item.isLaser
                          ? isLaserCenterSelected
                          : !isLaserCenterSelected && salonType === item.val;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setSalonType(item.val);
                              setIsLaserCenterSelected(item.isLaser);
                              if (item.id === 'CLINIC') {
                                setSelectedCategorySlugs([
                                  'skin-facial',
                                  'laser-hair-removal',
                                ]);
                              } else if (item.id === 'LASER') {
                                setSelectedCategorySlugs(['laser-hair-removal']);
                              } else if (item.id === 'MEN') {
                                setSelectedCategorySlugs(['men-barber']);
                              } else {
                                setSelectedCategorySlugs(['hair-color']);
                              }
                            }}
                            className={`rounded-xl border py-2.5 px-2.5 text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!isLaserCenterSelected &&
                  (salonType === BusinessType.WomenSalon ||
                    salonType === BusinessType.BeautyClinic) ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-right text-xs font-extrabold text-[#061138]">
                          لاین‌های فعال{' '}
                          {salonType === BusinessType.BeautyClinic
                            ? 'کلینیک'
                            : 'سالن'}{' '}
                          شما (چندانتخابی)
                        </label>
                        <span className="text-[11px] font-bold text-[#0057FF] tabular-nums">
                          {toPersianDigits(selectedCategorySlugs.length)} لاین انتخاب‌شده
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(salonType === BusinessType.BeautyClinic
                          ? CLINIC_SERVICE_LINE_OPTIONS
                          : WOMEN_SALON_SERVICE_LINE_OPTIONS
                        ).map((lineItem) => {
                          const activeLine = selectedCategorySlugs.includes(
                            lineItem.categorySlug
                          );
                          return (
                            <button
                              key={lineItem.categorySlug}
                              type="button"
                              onClick={() =>
                                toggleServiceLineSlug(lineItem.categorySlug)
                              }
                              className={`flex items-center justify-between gap-1.5 rounded-xl border py-2 px-2.5 text-[11px] font-extrabold transition cursor-pointer text-right ${
                                activeLine
                                  ? 'border-[#0057FF] bg-[#EFF6FF] text-[#0057FF]'
                                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              <span className="truncate">{lineItem.label}</span>
                              {activeLine ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-[#0057FF]" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>

                      {/* افزودن دستی لاین خدماتی دلخواه برای سالن یا کلینیک */}
                      <div className="pt-1.5 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={customServiceLineInput}
                            onChange={(e) =>
                              setCustomServiceLineInput(e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCustomServiceLine();
                              }
                            }}
                            placeholder="لاین مورد نظر وجود ندارد؟ دستی وارد کنید (مثلاً تتو، بافت مو...)"
                            className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 px-3 text-right text-[11px] font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomServiceLine}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white py-2 px-3 text-[11px] font-extrabold transition cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>افزودن</span>
                          </button>
                        </div>
                        {customSelectedLineSlugs.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {customSelectedLineSlugs.map((cSlug) => (
                              <span
                                key={cSlug}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#0057FF]/40 bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#0057FF]"
                              >
                                <span>{getServiceLineLabel(cSlug)}</span>
                                <button
                                  type="button"
                                  onClick={() => toggleServiceLineSlug(cSlug)}
                                  aria-label={`حذف لاین ${getServiceLineLabel(cSlug)}`}
                                  className="hover:text-rose-600 cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="pt-1 space-y-1.5">
                      <label className="block text-right text-[11px] font-extrabold text-slate-600">
                        افزودن لاین دلخواه اضافی (اختیاری)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={customServiceLineInput}
                          onChange={(e) =>
                            setCustomServiceLineInput(e.target.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomServiceLine();
                            }
                          }}
                          placeholder="مثلاً: پاکسازی پوست، ماساژ، کاشت مو..."
                          className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 px-3 text-right text-[11px] font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomServiceLine}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white py-2 px-3 text-[11px] font-extrabold transition cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>افزودن</span>
                        </button>
                      </div>
                      {customSelectedLineSlugs.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {customSelectedLineSlugs.map((cSlug) => (
                            <span
                              key={cSlug}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#0057FF]/40 bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#0057FF]"
                            >
                              <span>{getServiceLineLabel(cSlug)}</span>
                              <button
                                type="button"
                                onClick={() => toggleServiceLineSlug(cSlug)}
                                aria-label={`حذف لاین ${getServiceLineLabel(cSlug)}`}
                                className="hover:text-rose-600 cursor-pointer"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {salonType === BusinessType.BeautyClinic ? (
                    <div className="space-y-1">
                      <label className="block text-right text-xs font-extrabold text-[#061138]">
                        شماره پروانه یا کد نظام پزشکی (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={medicalLicenseNumber}
                        onChange={(e) =>
                          setMedicalLicenseNumber(e.target.value)
                        }
                        placeholder="در صورت تمایل وارد کنید"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 px-3 text-right text-xs font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
                      />
                    </div>
                  ) : null}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-right text-xs font-extrabold text-[#061138]">
                    شهر
                  </label>
                  <select
                    value={salonCity}
                    onChange={(e) => setSalonCity(e.target.value)}
                    aria-label="انتخاب شهر"
                    className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                  >
                    <option value="اصفهان">اصفهان</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-right text-xs font-extrabold text-[#061138]">
                    محله یا محدوده فعالیت
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={salonNeighborhood}
                      onChange={(e) => setSalonNeighborhood(e.target.value)}
                      placeholder="مثلاً چهارباغ بالا"
                      className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] py-2.5 pr-8 pl-2.5 text-xs font-bold text-[#061138] focus:border-[#0057FF] focus:outline-none"
                    />
                    <MapPin className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#0057FF]/20 bg-[#EFF6FF] p-3 text-[11px] font-bold text-[#061138] leading-relaxed">
                {providerSubType === 'SPECIALIST' ? (
                  <>
                    پروفایل شما در بخش{' '}
                    <span className="text-[#0057FF] font-black">
                      متخصصان زیبایی
                    </span>{' '}
                    قرار می‌گیرد و پنل مدیریت اختصاصی نوبت‌ها، خدمات و تسویه شبا
                    در اختیار شماست.
                  </>
                ) : (
                  <>
                    پس از ورود به پنل سالن، می‌توانید خدمات، ساعات کاری و{' '}
                    <span className="text-[#0057FF] font-black">
                      شماره کارت و شبا (تسویه مالی)
                    </span>{' '}
                    را ثبت کنید.
                  </>
                )}
              </div>

              {error ? (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-600 border border-rose-200">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-2xl bg-[#0057FF] py-3.5 px-5 text-sm font-black text-white shadow-[0_12px_26px_-8px_rgba(0,87,255,0.55)] transition hover:bg-[#0046CC] disabled:opacity-60 cursor-pointer"
              >
                {providerSubType === 'SPECIALIST'
                  ? 'ثبت پروفایل متخصص و ورود به پنل مدیریت'
                  : 'ثبت سالن و ورود به پنل مدیریت'}
              </button>

              {!isAlreadyLoggedInUpgrade ? (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      handleGoBackStep();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#061138] cursor-pointer"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                    <span>بازگشت به مرحله قبل</span>
                  </button>
                </div>
              ) : null}
            </form>
          ) : null}

          {/* ۷. بازیابی رمز عبور */}
          {screen === 'RESET_PASSWORD' ? (
            <form
              onSubmit={handleResetPasswordSubmit}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  شماره موبایل
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  maxLength={11}
                  value={phone}
                  onChange={(e) =>
                    setPhone(normalizeIranMobileInput(e.target.value))
                  }
                  placeholder="09xxxxxxxxx"
                  className="w-full rounded-2xl border border-slate-300 bg-[#F8FAFC] py-3 px-4 text-center font-mono text-sm font-bold text-[#061138]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-right text-xs font-extrabold text-[#061138]">
                    کد ۶ رقمی پیامک‌شده به شماره همراه شما
                  </label>
                  {otpTimerSeconds > 0 ? (
                    <span className="text-[11px] font-bold text-slate-500">
                      ارسال مجدد ({toPersianDigits(otpTimerSeconds)} ثانیه)
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={resetOtpSending}
                      onClick={() => void handleSendResetOtp()}
                      className="text-[11px] font-black text-[#0057FF] hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      {resetOtpSending ? 'در حال ارسال...' : 'ارسال کد تأیید'}
                    </button>
                  )}
                </div>
                <input
                  ref={(el) => {
                    otpInputsRef.current[0] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  name="one-time-code"
                  dir="ltr"
                  value={otpDigits.join('')}
                  onChange={(e) => handleUnifiedOtpChange(e.target.value)}
                  onInput={(e) =>
                    handleUnifiedOtpChange((e.target as HTMLInputElement).value)
                  }
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (pasted) {
                      e.preventDefault();
                      handleUnifiedOtpChange(pasted);
                    }
                  }}
                  placeholder="کد ۶ رقمی..."
                  className="w-full rounded-2xl border-2 border-[#0057FF]/30 bg-[#F8FAFC] py-3 px-4 text-center font-mono text-lg font-black tracking-[0.35em] text-[#061138] focus:border-[#0057FF] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-right text-xs font-extrabold text-[#061138]">
                  رمز عبور جدید (حداقل ۶ کاراکتر)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="رمز عبور جدید..."
                  className="w-full rounded-2xl border border-slate-300 bg-[#F8FAFC] py-3 px-4 text-center font-mono text-sm font-bold text-[#061138]"
                />
              </div>

              {error ? (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-600 border border-rose-200">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-2xl bg-[#0057FF] py-3.5 px-5 text-sm font-black text-white shadow-md hover:bg-[#0046CC] cursor-pointer"
              >
                ثبت رمز جدید و ورود
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setScreen('LOGIN');
                }}
                className="block w-full text-center text-xs font-bold text-slate-500 hover:text-[#061138] cursor-pointer"
              >
                بازگشت به ورود
              </button>
            </form>
          ) : null}

          {/* ۸. صفحه خوش‌آمدگویی نهایی (WELCOME — دقیقاً مطابق عکس ۷) */}
          {screen === 'WELCOME' ? (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-500/10">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-3 border-emerald-600 text-emerald-600">
                  <Check className="h-6 w-6 stroke-[3]" />
                </div>
              </div>
              <h3 className="text-xl font-black text-[#061138]">
                خوش آمدید 🎉
              </h3>
              <RefreshCw className="h-5 w-5 animate-spin text-[#0057FF]" />
            </div>
          ) : null}
        </div>

        {/* متن قوانین در پایین کارت (مطابق تصاویر مرجع) */}
        <p className="mt-4 text-center text-[11px] font-bold text-slate-500">
          ورود و ثبت‌نام به منزله پذیرش{' '}
          <span className="underline text-[#0057FF]">قوانین تایم تو</span> است
        </p>
      </div>
    </div>
  );
};

export const TimetoAuthModal: React.FC = () => {
  const {
    authUser,
    currentBusiness,
    isAuthModalOpen,
    authModalOptions,
    closeAuthModal,
  } = usePrototypeData();
  const pushedHistoryRef = useRef<boolean>(false);
  const closedByAuthSuccessRef = useRef<boolean>(false);
  const activeSessionRef = useRef<boolean>(false);
  const stepBackHandlerRef = useRef<(() => boolean) | null>(null);
  const closeRef = useRef(closeAuthModal);
  closeRef.current = closeAuthModal;

  if (!isAuthModalOpen) {
    activeSessionRef.current = false;
  }

  const canRenderModal =
    isAuthModalOpen &&
    shouldAllowAuthModalOpen({
      authUser,
      currentBusiness,
      initialScreen: authModalOptions.initialScreen || 'LOGIN',
      isActiveSessionInProgress: activeSessionRef.current,
    });

  if (canRenderModal) {
    activeSessionRef.current = true;
  }

  useEffect(() => {
    if (isAuthModalOpen && !canRenderModal) {
      closeRef.current();
    }
  }, [isAuthModalOpen, canRenderModal]);

  useEffect(() => {
    if (!canRenderModal || typeof window === 'undefined') {
      if (
        !closedByAuthSuccessRef.current &&
        pushedHistoryRef.current &&
        typeof window !== 'undefined' &&
        window.history.state?.timetoOverlay === 'auth-modal'
      ) {
        pushedHistoryRef.current = false;
        try {
          window.history.back();
        } catch {
          // ignore
        }
      } else {
        pushedHistoryRef.current = false;
        closedByAuthSuccessRef.current = false;
      }
      return;
    }

    closedByAuthSuccessRef.current = false;
    try {
      window.history.pushState({ timetoOverlay: 'auth-modal' }, '');
      pushedHistoryRef.current = true;
    } catch {
      // ignore
    }

    const handlePopState = () => {
      // اگر کاربر در یکی از مراحل داخلی ثبت‌نام/ورود است، فقط یک مرحله به عقب برگردد و مودال بسته نشود
      if (stepBackHandlerRef.current && stepBackHandlerRef.current()) {
        try {
          window.history.pushState({ timetoOverlay: 'auth-modal' }, '');
          pushedHistoryRef.current = true;
        } catch {
          // ignore
        }
        return;
      }
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        closeRef.current();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [canRenderModal]);

  if (!canRenderModal) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ورود یا ثبت‌نام در تایم تو"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#061138]/75 p-3.5 backdrop-blur-md animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeAuthModal();
        }
      }}
    >
      <TimetoUnifiedAuthCard
        isModal
        initialScreen={authModalOptions.initialScreen || 'LOGIN'}
        defaultRole={authModalOptions.defaultRole || 'CUSTOMER'}
        defaultProviderSubType={authModalOptions.defaultProviderSubType}
        redirectTo={authModalOptions.redirectTo}
        promptReason={authModalOptions.promptReason}
        onSuccess={() => {
          closedByAuthSuccessRef.current = true;
          pushedHistoryRef.current = false;
        }}
        onClose={closeAuthModal}
        stepBackHandlerRef={stepBackHandlerRef}
      />
    </div>
  );
};
