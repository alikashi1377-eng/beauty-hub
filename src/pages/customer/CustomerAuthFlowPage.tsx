import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronRight, Eye, EyeOff, Info, KeyRound, Lock, RefreshCw } from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { TimetoLogo } from '../../components/ui/TimetoLogo';
import {
  getAvatarsForGender,
  preloadCustomerAvatars,
  TIMETO_CUSTOMER_AVATARS,
} from '../../data/timetoAvatars';
import {
  clearCustomerAuthDraftStorage,
  CustomerAuthProgressStep,
  CustomerGenderChoice,
  JALALI_MONTH_NAMES,
  normalizeIranianCustomerPhone,
  normalizeOtpCodeDigits,
  readCustomerAuthDraftFromStorage,
  saveCustomerAuthDraftToStorage,
  validateCustomerProfileStep,
  validateIranianCustomerPhone,
} from '../../utils/customerPortalLogic';
import {
  isAutoPreviewDemoUser,
  resolvePostAuthDestination,
  shouldDelegateToUnifiedAuthCard,
} from '../../utils/landingRedirectLogic';
import { toPersianDigits } from '../../utils/formatters';
import { useCustomerTheme } from '../../utils/customerTheme';
import { realApiClient } from '../../services/apiClient';
import {
  doesBusinessBelongToUser,
  isBusinessOnboardingComplete,
  isSampleBusiness,
} from '../../utils/businessResolution';
import {
  readPendingInviteHostSlug,
  savePendingInviteHostSlug,
} from '../../utils/staffScheduleLogic';

type CustomerAuthStep = CustomerAuthProgressStep;

const OTP_LENGTH = 6;
const OTP_RESEND_SECONDS = 60;
const AUTH_BIRTH_YEARS = Array.from({ length: 65 }, (_, i) => String(1390 - i));
const AUTH_BIRTH_DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));

export const CUSTOMER_TOUR_PENDING_KEY = 'timeto_customer_tour_pending_v1';
export const CUSTOMER_EXTRA_PROFILE_PREFIX = 'timeto_customer_extra_profile_v1_';

export const CustomerAuthFlowPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    dataMode,
    authUser,
    currentBusiness,
    businesses,
    customers,
    adminUsers,
    requestOtpLogin,
    verifyOtpLogin,
    loginWithPassword,
    logoutUser,
    completeUnifiedAuthSession,
    updateOnboardingDraft,
    showToast,
  } = usePrototypeData();
  const { theme } = useCustomerTheme();

  // تشخیص مسیر ورود پنل/مدیریت یا دعوت‌نامه روی همین رابط جدید (بدون بازگشت به ظاهر قدیمی)
  const isBusinessAuthRoute = useMemo(
    () => shouldDelegateToUnifiedAuthCard(searchParams.toString()),
    [searchParams]
  );

  const inviteHostParam = (searchParams.get('inviteHost') || '').trim();
  const inviteHostSlug = inviteHostParam || readPendingInviteHostSlug();

  useEffect(() => {
    preloadCustomerAvatars();
  }, []);

  useEffect(() => {
    if (inviteHostParam) {
      savePendingInviteHostSlug(inviteHostParam);
    }
  }, [inviteHostParam]);

  const invitedHostBusiness = useMemo(
    () =>
      inviteHostSlug
        ? businesses.find(
            (b) => b.slug === inviteHostSlug || b.id === inviteHostSlug
          ) || null
        : null,
    [businesses, inviteHostSlug]
  );

  const rawRedirect = searchParams.get('redirect') || '';
  const safeRedirectPath =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/me';

  const isBusinessEntryIntent = useMemo(
    () =>
      isBusinessAuthRoute ||
      searchParams.get('role') === 'BUSINESS_OWNER' ||
      Boolean(inviteHostSlug) ||
      safeRedirectPath.startsWith('/app') ||
      safeRedirectPath.startsWith('/business') ||
      safeRedirectPath.startsWith('/admin'),
    [isBusinessAuthRoute, searchParams, inviteHostSlug, safeRedirectPath]
  );

  const initialSavedDraft = useMemo(() => {
    if (isBusinessAuthRoute) return null;
    if (searchParams.get('restart') === '1') {
      clearCustomerAuthDraftStorage();
      return null;
    }
    return readCustomerAuthDraftFromStorage();
  }, [isBusinessAuthRoute, searchParams]);

  const [step, setStep] = useState<CustomerAuthStep>(() => {
    const savedStep = initialSavedDraft?.step;
    const savedPhone = normalizeIranianCustomerPhone(
      initialSavedDraft?.normalizedPhone || initialSavedDraft?.phoneInput || ''
    );
    if (
      savedStep &&
      savedStep !== 'PHONE' &&
      /^09\d{9}$/.test(savedPhone)
    ) {
      return savedStep;
    }
    return 'PHONE';
  });
  const [phoneInput, setPhoneInput] = useState(
    () => initialSavedDraft?.phoneInput || initialSavedDraft?.normalizedPhone || ''
  );
  const [normalizedPhone, setNormalizedPhone] = useState(() =>
    normalizeIranianCustomerPhone(
      initialSavedDraft?.normalizedPhone || initialSavedDraft?.phoneInput || ''
    )
  );
  const [firstName, setFirstName] = useState(
    () => initialSavedDraft?.firstName || ''
  );
  const [lastName, setLastName] = useState(
    () => initialSavedDraft?.lastName || ''
  );
  const [gender, setGender] = useState<CustomerGenderChoice>(
    () => initialSavedDraft?.gender || 'FEMALE'
  );
  const [birthDay, setBirthDay] = useState(
    () => initialSavedDraft?.birthDay || ''
  );
  const [birthMonth, setBirthMonth] = useState(
    () => initialSavedDraft?.birthMonth || ''
  );
  const [birthYear, setBirthYear] = useState(
    () => initialSavedDraft?.birthYear || ''
  );

  const [otpDigits, setOtpDigits] = useState<string[]>(
    Array(OTP_LENGTH).fill('')
  );
  const [resendTimer, setResendTimer] = useState(() =>
    initialSavedDraft?.step === 'OTP' ? 0 : OTP_RESEND_SECONDS
  );
  const [selectedAvatarId, setSelectedAvatarId] = useState(
    () => initialSavedDraft?.selectedAvatarId || TIMETO_CUSTOMER_AVATARS[0].id
  );
  const [errorText, setErrorText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [isReturningUser, setIsReturningUser] = useState(false);
  const [returningUserMeta, setReturningUserMeta] = useState<{
    hasBusiness: boolean;
    hasCompletedOnboarding: boolean;
    hasPassword?: boolean;
  }>({ hasBusiness: false, hasCompletedOnboarding: false });
  const [existingAccountNotice, setExistingAccountNotice] = useState<{
    phone: string;
    hasBusiness: boolean;
    hasCompletedOnboarding: boolean;
    hasPassword?: boolean;
  } | null>(null);
  const [existingLoginMode, setExistingLoginMode] = useState<'CHOICE' | 'PASSWORD'>('CHOICE');
  const [existingPasswordInput, setExistingPasswordInput] = useState('');
  const [showExistingPassword, setShowExistingPassword] = useState(false);
  const [directPasswordMode, setDirectPasswordMode] = useState(false);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const isMidNewRegistrationRef = useRef(false);
  const isRestartingAuthRef = useRef(false);
  const otpAdvanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (otpAdvanceTimerRef.current !== null) {
        window.clearTimeout(otpAdvanceTimerRef.current);
      }
    };
  }, []);

  // اگر کاربر واقعی قبلاً وارد شده، بدون نمایش فرم ورود مستقیماً به مقصد متناسب با درگاه ورود هدایت شود
  useEffect(() => {
    if (
      isMidNewRegistrationRef.current ||
      isRestartingAuthRef.current ||
      otpVerified ||
      step !== 'PHONE'
    ) {
      return;
    }
    if (!authUser || isAutoPreviewDemoUser(authUser)) return;
    const isSuperAdmin = Boolean(
      authUser.isPlatformAdmin && authUser.roles.includes('PLATFORM_ADMIN')
    );
    const isBizOwner =
      authUser.roles.includes('BUSINESS_OWNER') ||
      (authUser.businessMemberships || []).length > 0;

    if (!isBusinessEntryIntent) {
      navigate(safeRedirectPath, { replace: true });
      return;
    }

    const ownsCompletedBusiness =
      isBusinessOnboardingComplete(currentBusiness) ||
      businesses.some(
        (b) =>
          doesBusinessBelongToUser(b, authUser) &&
          isBusinessOnboardingComplete(b)
      );

    if (isBizOwner && !isSuperAdmin && !ownsCompletedBusiness) {
      navigate('/business/onboarding', { replace: true });
      return;
    }
    if (!isBizOwner && !isSuperAdmin) {
      navigate(
        inviteHostSlug
          ? `/business/register?inviteHost=${encodeURIComponent(inviteHostSlug)}`
          : '/business/register',
        { replace: true }
      );
      return;
    }
    const dest =
      resolvePostAuthDestination({
        redirectTo: safeRedirectPath !== '/me' ? safeRedirectPath : undefined,
        isPlatformAdmin: isSuperAdmin,
        isBusinessOwner: isBizOwner,
        defaultFallback: '/app',
      }) || '/app';
    navigate(dest, { replace: true });
  }, [
    authUser,
    businesses,
    currentBusiness,
    isBusinessEntryIntent,
    safeRedirectPath,
    inviteHostSlug,
    navigate,
    step,
    otpVerified,
  ]);

  // ذخیره خودکار مراحل و اطلاعات ثبت‌نام مشتری برای ادامه مسیر در مراجعات بعدی
  useEffect(() => {
    if (isBusinessAuthRoute) return;
    if (authUser && !isAutoPreviewDemoUser(authUser)) return;
    if (
      step === 'PHONE' &&
      !phoneInput &&
      !normalizedPhone &&
      !firstName &&
      !lastName
    ) {
      return;
    }
    saveCustomerAuthDraftToStorage({
      step,
      phoneInput,
      normalizedPhone,
      firstName,
      lastName,
      gender,
      birthDay,
      birthMonth,
      birthYear,
      selectedAvatarId,
    });
  }, [
    isBusinessAuthRoute,
    authUser,
    step,
    phoneInput,
    normalizedPhone,
    firstName,
    lastName,
    gender,
    birthDay,
    birthMonth,
    birthYear,
    selectedAvatarId,
  ]);

  // تایمر شمارش معکوس ارسال مجدد کد تایید
  useEffect(() => {
    if (step !== 'OTP' || resendTimer <= 0) return;
    const timer = window.setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, resendTimer]);

  // فیلتر قطعی آواتارها فقط برای جنسیت انتخاب‌شده و تنظیم اولین آواتار همان جنسیت
  const genderAvatars = useMemo(() => getAvatarsForGender(gender), [gender]);

  useEffect(() => {
    if (
      genderAvatars.length > 0 &&
      !genderAvatars.some((a) => a.id === selectedAvatarId)
    ) {
      setSelectedAvatarId(genderAvatars[0].id);
    }
  }, [genderAvatars, selectedAvatarId]);

  const selectedAvatar = useMemo(
    () =>
      genderAvatars.find((a) => a.id === selectedAvatarId) || genderAvatars[0],
    [genderAvatars, selectedAvatarId]
  );

  const handleRestartRegistration = async () => {
    isRestartingAuthRef.current = true;
    try {
      if (otpAdvanceTimerRef.current !== null) {
        window.clearTimeout(otpAdvanceTimerRef.current);
        otpAdvanceTimerRef.current = null;
      }
      clearCustomerAuthDraftStorage();
      setOtpVerified(false);
      isMidNewRegistrationRef.current = false;
      setExistingAccountNotice(null);
      setIsReturningUser(false);
      setErrorText('');
      setPhoneInput('');
      setNormalizedPhone('');
      setFirstName('');
      setLastName('');
      setGender('FEMALE');
      setBirthDay('');
      setBirthMonth('');
      setBirthYear('');
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setStep('PHONE');
      if (authUser && !isAutoPreviewDemoUser(authUser)) {
        await logoutUser({ silent: true });
      }
    } finally {
      isRestartingAuthRef.current = false;
    }
  };

  const handleBack = () => {
    if (otpAdvanceTimerRef.current !== null) {
      window.clearTimeout(otpAdvanceTimerRef.current);
      otpAdvanceTimerRef.current = null;
    }
    setOtpVerified(false);
    setErrorText('');
    if (step === 'AVATAR') {
      saveCustomerAuthDraftToStorage({ step: 'OTP' });
      setStep('OTP');
      return;
    }
    if (step === 'OTP') {
      if (isReturningUser) {
        setIsReturningUser(false);
        saveCustomerAuthDraftToStorage({ step: 'PHONE' });
        setStep('PHONE');
        return;
      }
      saveCustomerAuthDraftToStorage({ step: 'PROFILE' });
      setStep('PROFILE');
      return;
    }
    if (step === 'PROFILE') {
      saveCustomerAuthDraftToStorage({ step: 'PHONE' });
      setStep('PHONE');
      return;
    }
    clearCustomerAuthDraftStorage();
    navigate('/intro');
  };

  const routeReturningLoggedInUser = (
    loggedInUser: {
      isPlatformAdmin?: boolean;
      roles?: string[];
      businessMemberships?: ReadonlyArray<unknown>;
    },
    meta: { hasBusiness: boolean; hasCompletedOnboarding: boolean }
  ) => {
    clearCustomerAuthDraftStorage();
    isMidNewRegistrationRef.current = false;
    const roles = Array.isArray(loggedInUser.roles) ? loggedInUser.roles : [];
    const isSuperAdmin = Boolean(
      loggedInUser.isPlatformAdmin && roles.includes('PLATFORM_ADMIN')
    );
    const isBizAccount =
      meta.hasBusiness ||
      roles.includes('BUSINESS_OWNER') ||
      (loggedInUser.businessMemberships || []).length > 0;

    // اگر کاربر از درگاه ورود مشتری (/login) وارد شده، حتی اگر صاحب کسب‌وکار هم باشد
    // مستقیم وارد بخش مشتری (/me یا مسیر درخواستی) می‌شود و از حساب کاربری می‌تواند به پنل سالن جابه‌جا شود.
    if (!isBusinessEntryIntent) {
      if (isSuperAdmin && safeRedirectPath.startsWith('/admin')) {
        navigate(safeRedirectPath, { replace: true });
        return;
      }
      navigate(safeRedirectPath, { replace: true });
      return;
    }

    if (isSuperAdmin) {
      navigate(
        safeRedirectPath.startsWith('/admin') ? safeRedirectPath : '/admin',
        { replace: true }
      );
      return;
    }

    if (isBizAccount) {
      if (!meta.hasCompletedOnboarding) {
        navigate('/business/onboarding', { replace: true });
        return;
      }
      const dest =
        resolvePostAuthDestination({
          redirectTo: safeRedirectPath !== '/me' ? safeRedirectPath : undefined,
          isPlatformAdmin: false,
          isBusinessOwner: true,
          defaultFallback: '/app',
        }) || '/app';
      navigate(dest, { replace: true });
      return;
    }

    navigate(
      inviteHostSlug
        ? `/business/register?inviteHost=${encodeURIComponent(inviteHostSlug)}`
        : '/business/register',
      { replace: true }
    );
  };

  const checkLocalRegisteredPhoneStatus = (phone: string) => {
    let memExists = false;
    let memBizId: string | undefined;
    try {
      const raw = window.localStorage.getItem('timeto_memory_accounts_v1');
      if (raw) {
        const accounts = JSON.parse(raw) as Record<
          string,
          { fullName?: string; role?: string; businessId?: string }
        >;
        if (accounts && accounts[phone]) {
          memExists = true;
          memBizId = accounts[phone].businessId;
        }
      }
    } catch {
      // ignore
    }
    let hasLocalPassword = false;
    try {
      const rawPwd = window.localStorage.getItem('timeto_local_passwords_v1');
      if (rawPwd) {
        const parsed = JSON.parse(rawPwd) as Record<string, string>;
        hasLocalPassword = Boolean(parsed && parsed[phone]);
      }
    } catch {
      // ignore
    }
    const matchingBusinesses = businesses.filter((b) => {
      if (isSampleBusiness(b)) return false;
      const bPhone = normalizeIranianCustomerPhone(
        b.ownerPhone || b.phoneDisplay || ''
      );
      return (memBizId && b.id === memBizId) || bPhone === phone;
    });
    const matchedBiz =
      matchingBusinesses.find((b) => isBusinessOnboardingComplete(b)) ||
      matchingBusinesses[0] ||
      null;
    const matchedCust = customers.find(
      (c) => normalizeIranianCustomerPhone(c.phone || '') === phone
    );
    const matchedAdmin = adminUsers.find(
      (u) => normalizeIranianCustomerPhone(u.phone || '') === phone
    );
    const exists = Boolean(memExists || matchedBiz || matchedCust || matchedAdmin);
    const hasCompletedProfile = Boolean(
      memExists ||
        matchedBiz ||
        matchedAdmin ||
        (matchedCust && matchedCust.fullName && matchedCust.fullName.trim().length >= 2)
    );
    return {
      exists,
      hasCompletedProfile,
      hasBusiness: Boolean(matchedBiz),
      hasCompletedOnboarding: Boolean(
        matchedBiz && isBusinessOnboardingComplete(matchedBiz)
      ),
      hasPassword: hasLocalPassword || Boolean(matchedAdmin),
    };
  };

  const handleExistingUserOtpLogin = async (notice: {
    phone: string;
    hasBusiness: boolean;
    hasCompletedOnboarding: boolean;
    hasPassword?: boolean;
  }) => {
    setErrorText('');
    setIsSubmitting(true);
    try {
      setIsReturningUser(true);
      setReturningUserMeta({
        hasBusiness: notice.hasBusiness,
        hasCompletedOnboarding: notice.hasCompletedOnboarding,
        hasPassword: notice.hasPassword,
      });
      await requestOtpLogin(notice.phone);
      setExistingAccountNotice(null);
      setExistingLoginMode('CHOICE');
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setResendTimer(OTP_RESEND_SECONDS);
      saveCustomerAuthDraftToStorage({
        step: 'OTP',
        phoneInput: notice.phone,
        normalizedPhone: notice.phone,
      });
      setStep('OTP');
      window.setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 60);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'ارسال کد تایید با خطا مواجه شد. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExistingUserPasswordLogin = async () => {
    if (!existingAccountNotice) return;
    if (existingPasswordInput.trim().length < 4) {
      setErrorText('لطفاً رمز عبور حساب خود را وارد کنید.');
      return;
    }
    setErrorText('');
    setIsSubmitting(true);
    try {
      const loggedInUser = await loginWithPassword(
        existingAccountNotice.phone,
        existingPasswordInput.trim()
      );
      routeReturningLoggedInUser(loggedInUser, existingAccountNotice);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'رمز عبور اشتباه است یا هنوز رمزی ثبت نشده؛ می‌توانید با کد پیامکی وارد شوید.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhoneSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    const check = validateIranianCustomerPhone(phoneInput);
    if (!check.valid) {
      setErrorText(check.error || 'شماره موبایل معتبر نیست.');
      return;
    }

    if (directPasswordMode) {
      if (existingPasswordInput.trim().length < 4) {
        setErrorText('لطفاً رمز عبور حساب خود را وارد کنید.');
        return;
      }
      setErrorText('');
      setNormalizedPhone(check.normalized);
      setIsSubmitting(true);
      try {
        let localMeta = checkLocalRegisteredPhoneStatus(check.normalized);
        if (dataMode === 'real') {
          try {
            const remoteStatus = await realApiClient.checkPhoneStatus(
              check.normalized
            );
            localMeta = {
              exists: remoteStatus.exists,
              hasCompletedProfile: remoteStatus.hasCompletedProfile,
              hasBusiness: remoteStatus.hasBusiness,
              hasCompletedOnboarding: remoteStatus.hasCompletedOnboarding,
              hasPassword: Boolean(remoteStatus.hasPassword),
            };
          } catch {
            // fallback
          }
        }
        const loggedInUser = await loginWithPassword(
          check.normalized,
          existingPasswordInput.trim()
        );
        routeReturningLoggedInUser(loggedInUser, localMeta);
      } catch (err) {
        setErrorText(
          err instanceof Error
            ? err.message
            : 'شماره موبایل یا رمز عبور اشتباه است. می‌توانید با کد پیامکی وارد شوید.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (existingAccountNotice && existingAccountNotice.phone === check.normalized) {
      if (existingLoginMode === 'PASSWORD') {
        await handleExistingUserPasswordLogin();
      } else {
        await handleExistingUserOtpLogin(existingAccountNotice);
      }
      return;
    }

    setErrorText('');
    setNormalizedPhone(check.normalized);
    setIsSubmitting(true);

    try {
      let status = checkLocalRegisteredPhoneStatus(check.normalized);
      if (dataMode === 'real') {
        try {
          const remoteStatus = await realApiClient.checkPhoneStatus(
            check.normalized
          );
          status = {
            exists: remoteStatus.exists,
            hasCompletedProfile: remoteStatus.hasCompletedProfile,
            hasBusiness: remoteStatus.hasBusiness,
            hasCompletedOnboarding: remoteStatus.hasCompletedOnboarding,
            hasPassword: Boolean(remoteStatus.hasPassword),
          };
        } catch {
          // اگر بررسی وضعیت با خطای شبکه مواجه شد، وضعیت محلی استفاده می‌شود
        }
      }

      if (status.exists && (status.hasCompletedProfile || status.hasBusiness)) {
        setIsReturningUser(true);
        setReturningUserMeta({
          hasBusiness: status.hasBusiness,
          hasCompletedOnboarding: status.hasCompletedOnboarding,
          hasPassword: status.hasPassword,
        });
        setExistingAccountNotice({
          phone: check.normalized,
          hasBusiness: status.hasBusiness,
          hasCompletedOnboarding: status.hasCompletedOnboarding,
          hasPassword: status.hasPassword,
        });
        setExistingLoginMode('CHOICE');
        setExistingPasswordInput('');
        return;
      }

      if (searchParams.get('role') === 'BUSINESS_OWNER' || inviteHostSlug) {
        updateOnboardingDraft({ phone: check.normalized });
        navigate(
          inviteHostSlug
            ? `/business/register?inviteHost=${encodeURIComponent(inviteHostSlug)}`
            : '/business/register',
          { replace: true }
        );
        return;
      }

      setExistingAccountNotice(null);
      setIsReturningUser(false);
      setReturningUserMeta({ hasBusiness: false, hasCompletedOnboarding: false });
      saveCustomerAuthDraftToStorage({
        step: 'PROFILE',
        phoneInput: check.normalized,
        normalizedPhone: check.normalized,
      });
      setStep('PROFILE');
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'بررسی شماره موبایل با خطا مواجه شد. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProfileSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const check = validateCustomerProfileStep({
      firstName,
      lastName,
      gender,
    });
    if (!check.valid) {
      setErrorText(check.error || 'لطفاً مشخصات خود را کامل وارد کنید.');
      return;
    }
    setErrorText('');
    setIsSubmitting(true);
    try {
      await requestOtpLogin(normalizedPhone);
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setResendTimer(OTP_RESEND_SECONDS);
      saveCustomerAuthDraftToStorage({
        step: 'OTP',
        phoneInput,
        normalizedPhone,
        firstName,
        lastName,
        gender,
        birthDay,
        birthMonth,
        birthYear,
      });
      setStep('OTP');
      window.setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 60);
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'ارسال کد تایید با خطا مواجه شد. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0 || isSubmitting) return;
    setErrorText('');
    setIsSubmitting(true);
    try {
      await requestOtpLogin(normalizedPhone);
      setResendTimer(OTP_RESEND_SECONDS);
      showToast('کد تایید جدید ارسال شد.', 'success');
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'ارسال مجدد کد انجام نشد.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyAndAdvanceOtp = async (overrideCode?: string) => {
    if (otpVerified || isSubmitting) return;
    const code = overrideCode ?? otpDigits.join('');
    if (code.length < OTP_LENGTH) {
      setErrorText('لطفاً هر ۶ رقم کد تایید را وارد کنید.');
      return;
    }
    setErrorText('');
    setIsSubmitting(true);
    isMidNewRegistrationRef.current = true;

    try {
      const loggedInUser = await verifyOtpLogin(normalizedPhone, code);
      setOtpVerified(true);
      otpRefs.current.forEach((el) => el?.blur());

      if (otpAdvanceTimerRef.current !== null) {
        window.clearTimeout(otpAdvanceTimerRef.current);
      }

      otpAdvanceTimerRef.current = window.setTimeout(() => {
        otpAdvanceTimerRef.current = null;
        if (isReturningUser) {
          setOtpVerified(false);
          routeReturningLoggedInUser(loggedInUser, returningUserMeta);
          return;
        }

        saveCustomerAuthDraftToStorage({ step: 'AVATAR' });
        setOtpVerified(false);
        setStep('AVATAR');
      }, 360);
    } catch (err) {
      isMidNewRegistrationRef.current = false;
      setOtpVerified(false);
      setErrorText(
        err instanceof Error
          ? err.message
          : 'کد تایید واردشده صحیح نیست. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpInput = (index: number, rawVal: string) => {
    if (otpVerified) return;
    const clean = normalizeOtpCodeDigits(rawVal, OTP_LENGTH);
    setErrorText('');
    if (clean.length > 1) {
      const next = Array(OTP_LENGTH).fill('');
      for (let i = 0; i < Math.min(clean.length, OTP_LENGTH); i += 1) {
        next[i] = clean[i];
      }
      setOtpDigits(next);
      if (next.every((d) => /^\d$/.test(d))) {
        void verifyAndAdvanceOtp(next.join(''));
      } else {
        const focusIdx = Math.min(clean.length, OTP_LENGTH - 1);
        otpRefs.current[focusIdx]?.focus();
      }
      return;
    }
    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    if (next.every((d) => /^\d$/.test(d))) {
      void verifyAndAdvanceOtp(next.join(''));
      return;
    }
    if (clean && index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (otpVerified) return;
    if (event.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await verifyAndAdvanceOtp();
  };

  const handleConfirmAvatar = async () => {
    setErrorText('');
    setIsSubmitting(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const birthDateJalali =
        birthDay && birthMonth && birthYear
          ? `${birthDay} ${birthMonth} ${birthYear}`
          : '';
      await completeUnifiedAuthSession({
        phone: normalizedPhone,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fullName,
        gender,
        birthDay,
        birthMonth,
        birthYear,
        birthDateJalali,
        role: 'CUSTOMER',
        avatarUrl: selectedAvatar.src,
      });

      clearCustomerAuthDraftStorage();
      try {
        const extraKey = `${CUSTOMER_EXTRA_PROFILE_PREFIX}${normalizedPhone}`;
        let prevExtra: Record<string, unknown> = {};
        try {
          const existingRaw = window.localStorage.getItem(extraKey);
          if (existingRaw) {
            prevExtra = JSON.parse(existingRaw) as Record<string, unknown>;
          }
        } catch {
          // ignore
        }
        window.localStorage.setItem(
          extraKey,
          JSON.stringify({
            ...prevExtra,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            gender,
            birthDay,
            birthMonth,
            birthYear,
            ...(birthDateJalali ? { birthDateJalali } : {}),
            avatarId: selectedAvatar.id,
            avatarUrl: selectedAvatar.src,
          })
        );
        window.localStorage.setItem(CUSTOMER_TOUR_PENDING_KEY, normalizedPhone);
      } catch {
        // ignore storage quota errors
      }

      isMidNewRegistrationRef.current = false;
      navigate(safeRedirectPath, { replace: true });
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'تکمیل ثبت‌نام انجام نشد. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedCountdown = `${toPersianDigits(
    Math.floor(resendTimer / 60)
  )}:${toPersianDigits(String(resendTimer % 60).padStart(2, '0'))}`;

  return (
    <div
      data-testid="customer-auth-flow-page"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] flex flex-col justify-between px-4 py-6 sm:py-10 transition-colors"
    >
      {/* بخش مرکزی کارت ثبت‌نام / ورود */}
      <div className="w-full max-w-[420px] mx-auto">
        {/* نوار بالای مینیمال: دکمه بازگشت سمت راست + لوگوی تایم تو سمت چپ */}
        <div className="flex items-center justify-between mb-6 px-1">
          <button
            type="button"
            onClick={handleBack}
            data-testid="customer-auth-back-btn"
            aria-label="بازگشت به مرحله قبل"
            className="w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-[#E6EDF7] dark:border-slate-800 text-[#061138] dark:text-white hover:border-[#0057FF] hover:text-[#0057FF] flex items-center justify-center shadow-[0_4px_14px_rgba(6,17,56,0.05)] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <Link to="/intro" aria-label="صفحه اصلی تایم تو">
            <TimetoLogo
              size="sm"
              theme={theme === 'dark' ? 'dark' : 'light'}
              showPersianSubtitle={false}
            />
          </Link>
        </div>

        {inviteHostSlug ? (
          <div
            data-testid="login-invite-host-banner"
            className="mb-4 rounded-2xl border border-[#0057FF]/25 bg-[#EFF6FF] dark:bg-slate-900 p-4 space-y-1 text-right"
          >
            <p className="text-xs font-black text-[#061138] dark:text-white">
              دعوت‌نامه همکاری از طرف{' '}
              <span className="text-[#0057FF]">
                «{invitedHostBusiness?.name || 'مجموعه زیبایی میزبان'}»
              </span>
            </p>
            <p className="text-[11px] font-semibold text-[#334155] dark:text-slate-300 leading-relaxed">
              با شماره موبایل خود وارد شوید یا ثبت‌نام کنید تا به‌عنوان متخصص به تیم مجموعه متصل شوید.
            </p>
          </div>
        ) : null}

        {/* کارت اصلی مراحل */}
        <div className="bg-white dark:bg-slate-900 rounded-[24px] border border-[#E8EEF6] dark:border-slate-800 shadow-[0_14px_40px_-18px_rgba(6,17,56,0.09)] px-6 py-7 sm:px-7 sm:py-8">
          {/* گام ۱: شماره موبایل */}
          {step === 'PHONE' ? (
            <form
              onSubmit={handlePhoneSubmit}
              data-testid="customer-step-phone"
              className="space-y-5"
            >
              <div className="text-center space-y-1.5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  {safeRedirectPath.startsWith('/admin')
                    ? 'پنل مدیریت تایم تو'
                    : isBusinessAuthRoute
                      ? 'ورود به پیشخوان تایم تو'
                      : 'به تایم تو خوش آمدید'}
                </p>
                <h1 className="text-xl sm:text-[22px] font-black text-[#061138] dark:text-white leading-snug">
                  شماره موبایل خود را وارد نمایید
                </h1>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {safeRedirectPath.startsWith('/admin')
                    ? 'برای ورود به پنل مدیریت با کد پیامکی یا رمز عبور اقدام کنید'
                    : isBusinessAuthRoute
                      ? 'برای ورود به پیشخوان کسب‌وکار یا حساب خود شماره موبایل را وارد کنید'
                      : 'برای رزرو آنلاین نوبت و مشاهده نوبت‌های خود وارد شوید'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="customer-phone-input"
                  className="block text-xs font-bold text-[#334155] dark:text-slate-300"
                >
                  شماره موبایل
                </label>
                <input
                  id="customer-phone-input"
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  autoFocus
                  value={phoneInput}
                  onChange={(e) => {
                    setPhoneInput(normalizeIranianCustomerPhone(e.target.value));
                    if (errorText) setErrorText('');
                    if (existingAccountNotice) {
                      setExistingAccountNotice(null);
                      setExistingLoginMode('CHOICE');
                      setExistingPasswordInput('');
                      setIsReturningUser(false);
                    }
                  }}
                  placeholder="09123456789"
                  data-testid="customer-phone-input"
                  className="w-full h-12 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 border border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] text-center text-sm font-bold text-[#061138] dark:text-white tabular-nums tracking-wider focus:outline-none transition-colors"
                />
              </div>

              {directPasswordMode && !existingAccountNotice ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="customer-direct-password-input"
                    className="block text-xs font-bold text-[#334155] dark:text-slate-300"
                  >
                    رمز عبور
                  </label>
                  <div className="relative">
                    <input
                      id="customer-direct-password-input"
                      type={showExistingPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="current-password"
                      value={existingPasswordInput}
                      onChange={(e) => {
                        setExistingPasswordInput(e.target.value);
                        if (errorText) setErrorText('');
                      }}
                      placeholder="رمز عبور حساب کاربری"
                      data-testid="customer-direct-password-input"
                      className="w-full h-12 pr-10 pl-10 rounded-full bg-[#F1F5F9] dark:bg-slate-800 border border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] text-center text-sm font-bold text-[#061138] dark:text-white focus:outline-none transition-colors"
                    />
                    <Lock className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <button
                      type="button"
                      onClick={() => setShowExistingPassword((v) => !v)}
                      aria-label="نمایش رمز عبور"
                      className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[#64748B] hover:text-[#061138] dark:hover:text-white cursor-pointer"
                    >
                      {showExistingPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              ) : null}

              {existingAccountNotice ? (
                <div
                  data-testid="customer-existing-phone-notice"
                  className="rounded-2xl border border-[#0057FF]/25 bg-[#EFF6FF] dark:bg-slate-800/80 p-4 space-y-3 text-right"
                >
                  <div className="flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-[#0057FF] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-black text-[#061138] dark:text-white">
                        {existingAccountNotice.hasBusiness && !isBusinessEntryIntent
                          ? 'این شماره قبلاً در تایم‌تو ثبت شده است'
                          : 'این شماره موبایل قبلاً ثبت‌نام شده است'}
                      </p>
                      <p className="text-[11px] font-semibold text-[#334155] dark:text-slate-300 leading-relaxed">
                        {existingAccountNotice.hasBusiness && !isBusinessEntryIntent
                          ? 'با همین شماره می‌توانید مستقیم وارد بخش مشتری شوید و هر زمان خواستید از حساب کاربری بین بخش مشتری و پنل کسب‌وکار جابه‌جا شوید.'
                          : 'هر شماره فقط یک حساب کاربری دارد. برای ورود به حسابتان از کد پیامکی یا رمز عبور استفاده کنید، یا با شماره جدید ثبت‌نام نمایید.'}
                      </p>
                    </div>
                  </div>

                  {existingLoginMode === 'PASSWORD' ? (
                    <div className="space-y-2.5 pt-1">
                      <div className="relative">
                        <input
                          type={showExistingPassword ? 'text' : 'password'}
                          dir="ltr"
                          autoComplete="current-password"
                          value={existingPasswordInput}
                          onChange={(e) => {
                            setExistingPasswordInput(e.target.value);
                            if (errorText) setErrorText('');
                          }}
                          placeholder="رمز عبور حساب کاربری"
                          data-testid="customer-existing-password-input"
                          className="w-full h-11 pr-10 pl-10 rounded-full bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 focus:border-[#0057FF] text-center text-sm font-bold text-[#061138] dark:text-white focus:outline-none transition-colors"
                        />
                        <Lock className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                        <button
                          type="button"
                          onClick={() => setShowExistingPassword((v) => !v)}
                          aria-label="نمایش رمز عبور"
                          className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[#64748B] hover:text-[#061138] dark:hover:text-white cursor-pointer"
                        >
                          {showExistingPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      {errorText ? (
                        <p
                          role="alert"
                          className="text-xs font-bold text-[#DC2626] dark:text-red-400 text-center"
                        >
                          {errorText}
                        </p>
                      ) : null}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          data-testid="customer-existing-password-submit"
                          className="h-11 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] disabled:opacity-60 text-white text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          {isSubmitting ? 'در حال ورود...' : 'ورود با رمز عبور'}
                        </button>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void handleExistingUserOtpLogin(existingAccountNotice)}
                          data-testid="customer-existing-otp-btn"
                          className="h-11 rounded-full bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 text-[#0057FF] text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          ورود با کد پیامکی
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      {errorText ? (
                        <p
                          role="alert"
                          className="text-xs font-bold text-[#DC2626] dark:text-red-400 text-center"
                        >
                          {errorText}
                        </p>
                      ) : null}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void handleExistingUserOtpLogin(existingAccountNotice)}
                          data-testid="customer-existing-otp-btn"
                          className="h-11 rounded-full bg-[#0057FF] hover:bg-[#0046CC] disabled:opacity-60 text-white text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          ورود با کد پیامکی
                        </button>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => {
                            setExistingLoginMode('PASSWORD');
                            setErrorText('');
                          }}
                          data-testid="customer-existing-password-toggle"
                          className="h-11 rounded-full bg-white dark:bg-slate-900 border border-[#0057FF]/30 text-[#061138] dark:text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[#0057FF]" />
                          <span>ورود با رمز عبور</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {errorText ? (
                    <p
                      role="alert"
                      className="text-xs font-bold text-[#DC2626] dark:text-red-400 text-center"
                    >
                      {errorText}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    data-testid="customer-phone-submit"
                    className="w-full h-12 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] disabled:opacity-60 text-white text-sm font-extrabold transition-colors cursor-pointer shadow-[0_10px_24px_-8px_rgba(6,17,56,0.35)]"
                  >
                    {isSubmitting
                      ? directPasswordMode
                        ? 'در حال ورود...'
                        : 'در حال بررسی...'
                      : directPasswordMode
                        ? 'ورود با رمز عبور'
                        : 'ادامه'}
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setDirectPasswordMode((prev) => !prev);
                        setErrorText('');
                      }}
                      data-testid="customer-toggle-direct-password"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0057FF] hover:underline cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>
                        {directPasswordMode
                          ? 'ورود یا ثبت‌نام با کد پیامکی'
                          : 'ورود مستقیم با رمز عبور'}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </form>
          ) : null}

          {/* گام ۲: نام و نام خانوادگی، جنسیت و تاریخ تولد */}
          {step === 'PROFILE' ? (
            <form
              onSubmit={handleProfileSubmit}
              data-testid="customer-step-profile"
              className="space-y-4"
            >
              <div className="text-center space-y-1">
                <p className="text-xs font-medium text-[#94A3B8]">
                  به تایم تو خوش آمدید
                </p>
                <h1 className="text-lg sm:text-xl font-black text-[#061138] dark:text-white leading-snug">
                  لطفاً نام و نام خانوادگی خود را وارد نمایید
                </h1>
                <p
                  className="text-xs font-semibold text-[#64748B] dark:text-slate-400 tabular-nums pt-0.5"
                  dir="ltr"
                >
                  شماره شما: {toPersianDigits(normalizedPhone)}
                </p>
              </div>

              <div className="space-y-1.5 pt-1">
                <label
                  htmlFor="customer-first-name"
                  className="block text-xs font-bold text-[#334155] dark:text-slate-300"
                >
                  نام
                </label>
                <input
                  id="customer-first-name"
                  type="text"
                  autoFocus
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    if (errorText) setErrorText('');
                  }}
                  placeholder="مثلاً سارا"
                  data-testid="customer-first-name-input"
                  className="w-full h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 border border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] text-sm font-semibold text-[#061138] dark:text-white focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="customer-last-name"
                  className="block text-xs font-bold text-[#334155] dark:text-slate-300"
                >
                  نام خانوادگی
                </label>
                <input
                  id="customer-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    if (errorText) setErrorText('');
                  }}
                  placeholder="مثلاً محمدی"
                  data-testid="customer-last-name-input"
                  className="w-full h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 border border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] text-sm font-semibold text-[#061138] dark:text-white focus:outline-none transition-colors"
                />
              </div>

              {/* انتخاب جنسیت */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#334155] dark:text-slate-300">
                  جنسیت
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setGender('FEMALE')}
                    data-testid="customer-gender-female"
                    className={`h-11 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                      gender === 'FEMALE'
                        ? 'bg-[#061138] dark:bg-[#0057FF] text-white shadow-[0_6px_16px_rgba(6,17,56,0.22)]'
                        : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700'
                    }`}
                  >
                    خانم
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('MALE')}
                    data-testid="customer-gender-male"
                    className={`h-11 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                      gender === 'MALE'
                        ? 'bg-[#061138] dark:bg-[#0057FF] text-white shadow-[0_6px_16px_rgba(6,17,56,0.22)]'
                        : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700'
                    }`}
                  >
                    آقا
                  </button>
                </div>
              </div>

              {/* تاریخ تولد (اختیاری) — هماهنگ با صفحه ویرایش پروفایل */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#334155] dark:text-slate-300">
                  تاریخ تولد{' '}
                  <span className="font-semibold text-[#94A3B8]">(اختیاری)</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)}
                    aria-label="روز تولد"
                    data-testid="customer-birth-day-select"
                    className="h-10 px-3 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white focus:outline-none tabular-nums"
                  >
                    <option value="">روز</option>
                    {AUTH_BIRTH_DAYS.map((d) => (
                      <option key={d} value={d}>
                        {toPersianDigits(d)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={birthMonth}
                    onChange={(e) => setBirthMonth(e.target.value)}
                    aria-label="ماه تولد"
                    data-testid="customer-birth-month-select"
                    className="h-10 px-3 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white focus:outline-none"
                  >
                    <option value="">ماه</option>
                    {JALALI_MONTH_NAMES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    aria-label="سال تولد"
                    data-testid="customer-birth-year-select"
                    className="h-10 px-3 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white focus:outline-none tabular-nums"
                  >
                    <option value="">سال</option>
                    {AUTH_BIRTH_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {toPersianDigits(y)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {errorText ? (
                <p
                  role="alert"
                  className="text-xs font-bold text-[#DC2626] dark:text-red-400 text-center"
                >
                  {errorText}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                data-testid="customer-profile-submit"
                className="w-full h-12 mt-2 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] disabled:opacity-60 text-white text-sm font-extrabold transition-colors cursor-pointer shadow-[0_10px_24px_-8px_rgba(6,17,56,0.35)]"
              >
                {isSubmitting ? 'در حال ارسال کد...' : 'ارسال کد تایید'}
              </button>
            </form>
          ) : null}

          {/* گام ۳: ورود کد تایید ۶ رقمی */}
          {step === 'OTP' ? (
            <form
              onSubmit={handleOtpSubmit}
              data-testid="customer-step-otp"
              className="space-y-5"
            >
              <div className="text-center space-y-1.5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  به تایم تو خوش آمدید
                </p>
                <h1 className="text-xl font-black text-[#061138] dark:text-white">
                  کد تایید را وارد نمایید
                </h1>
                <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                  کد تایید به شماره{' '}
                  <span className="font-bold text-[#061138] dark:text-white" dir="ltr">
                    {toPersianDigits(normalizedPhone)}
                  </span>{' '}
                  ارسال شد.
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-[#334155] dark:text-slate-300">
                  کد تایید
                </span>
                <div dir="ltr" className="grid grid-cols-6 gap-2">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={OTP_LENGTH}
                      readOnly={otpVerified}
                      value={digit}
                      onChange={(e) => handleOtpInput(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      aria-label={`رقم ${index + 1} کد تایید`}
                      data-testid={`customer-otp-box-${index}`}
                      style={
                        otpVerified
                          ? { animationDelay: `${index * 45}ms` }
                          : undefined
                      }
                      className={`w-full h-12 rounded-[12px] border text-center text-base font-black tabular-nums focus:outline-none transition-all duration-300 ${
                        otpVerified
                          ? 'border-[#10B981] bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#047857] dark:text-emerald-300 ring-4 ring-[#10B981]/20 shadow-[0_6px_18px_-4px_rgba(16,185,129,0.28)] animate-timeto-otp-pop'
                          : errorText
                            ? 'border-[#EF4444] bg-[#FEF2F2] dark:bg-red-950/30 text-[#B91C1C] dark:text-red-300 ring-2 ring-[#EF4444]/15'
                            : 'bg-[#F1F5F9] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] focus:ring-2 focus:ring-[#0057FF]/15 text-[#061138] dark:text-white'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <span className="text-[#94A3B8] tabular-nums">
                    {resendTimer > 0
                      ? `انتظار تا ${formattedCountdown}`
                      : 'کد دریافت نشد؟'}
                  </span>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendTimer > 0 || isSubmitting || otpVerified}
                    className={`inline-flex items-center gap-1 font-bold transition-colors ${
                      resendTimer > 0 || otpVerified
                        ? 'text-[#94A3B8] cursor-not-allowed'
                        : 'text-[#0057FF] dark:text-[#38BDF8] hover:text-[#061138] cursor-pointer'
                    }`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>درخواست مجدد کد</span>
                  </button>
                </div>
              </div>

              {errorText ? (
                <p
                  role="alert"
                  className="text-xs font-bold text-[#DC2626] dark:text-red-400 text-center"
                >
                  {errorText}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={otpVerified || isSubmitting}
                data-testid="customer-otp-submit"
                className={`w-full h-12 rounded-full text-white text-sm font-extrabold transition-all cursor-pointer shadow-[0_10px_24px_-8px_rgba(6,17,56,0.35)] ${
                  otpVerified
                    ? 'bg-[#10B981]'
                    : 'bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] disabled:opacity-60'
                }`}
              >
                {otpVerified
                  ? '✓ کد تایید شد...'
                  : isSubmitting
                    ? 'در حال بررسی...'
                    : 'ثبت کد تایید'}
              </button>
            </form>
          ) : null}

          {/* گام ۴: انتخاب آواتار اختصاصی تایم تو */}
          {step === 'AVATAR' ? (
            <div
              data-testid="customer-step-avatar"
              className="space-y-6 text-center"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#94A3B8]">
                  برای تکمیل ثبت‌نام
                </p>
                <h1 className="text-lg sm:text-xl font-black text-[#061138] dark:text-white">
                  {firstName.trim() || 'دوست'} عزیز، آواتار خود را انتخاب کن
                </h1>
              </div>

              {/* پیش‌نمایش بزرگ آواتار انتخاب‌شده */}
              <div className="flex justify-center">
                <div
                  style={{ backgroundColor: selectedAvatar.ringBg }}
                  className="relative w-28 h-28 rounded-full p-1 ring-4 ring-[#0057FF]/20 shadow-[0_14px_30px_-10px_rgba(0,87,255,0.28)]"
                >
                  <img
                    src={selectedAvatar.src}
                    alt={selectedAvatar.label}
                    width={104}
                    height={104}
                    loading="eager"
                    decoding="sync"
                    fetchPriority="high"
                    className="w-full h-full rounded-full object-cover select-none"
                  />
                  <span className="absolute bottom-0.5 right-0.5 w-7 h-7 rounded-full bg-[#0057FF] text-white border-2 border-white flex items-center justify-center shadow-sm">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                </div>
              </div>

              {/* شبکه آواتارهای اختصاصی برند تایم تو (مختص جنسیت انتخاب‌شده) */}
              <div
                data-testid="customer-avatar-grid"
                className="grid grid-cols-4 gap-3 pt-1"
              >
                {genderAvatars.map((avatar) => {
                  const isActive = avatar.id === selectedAvatar.id;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => setSelectedAvatarId(avatar.id)}
                      aria-label={avatar.label}
                      data-testid={`customer-avatar-option-${avatar.id}`}
                      style={{ backgroundColor: avatar.ringBg }}
                      className={`relative aspect-square rounded-full p-0.5 overflow-hidden transition-all cursor-pointer ${
                        isActive
                          ? 'ring-3 ring-[#0057FF] scale-105 shadow-[0_8px_18px_rgba(0,87,255,0.28)]'
                          : 'ring-1 ring-[#E2E8F0] hover:scale-105 opacity-95 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={avatar.src}
                        alt={avatar.label}
                        width={72}
                        height={72}
                        loading="eager"
                        decoding="sync"
                        fetchPriority="high"
                        className="w-full h-full rounded-full object-cover select-none"
                      />
                    </button>
                  );
                })}
              </div>

              {errorText ? (
                <p role="alert" className="text-xs font-bold text-[#DC2626]">
                  {errorText}
                </p>
              ) : null}

              <button
                type="button"
                onClick={handleConfirmAvatar}
                disabled={isSubmitting}
                data-testid="customer-avatar-confirm"
                className="w-full h-12 rounded-full bg-[#061138] hover:bg-[#0057FF] disabled:opacity-60 text-white text-sm font-extrabold transition-colors cursor-pointer shadow-[0_10px_24px_-8px_rgba(6,17,56,0.35)]"
              >
                {isSubmitting ? 'در حال ورود به داشبورد...' : 'تایید آواتار'}
              </button>
            </div>
          ) : null}
        </div>

        {/* کارت پشتیبانی مینیمال زیر کارت اصلی */}
        {step !== 'AVATAR' ? (
          <div className="mt-4 bg-white dark:bg-slate-900 rounded-2xl border border-[#E8EEF6] dark:border-slate-800 px-5 py-4 text-center space-y-2 shadow-[0_6px_20px_-14px_rgba(6,17,56,0.08)]">
            {step !== 'PHONE' ? (
              <div className="pb-2 border-b border-[#F1F5F9] dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleRestartRegistration}
                  data-testid="customer-auth-restart-btn"
                  className="text-[11px] font-bold text-[#0057FF] hover:underline cursor-pointer"
                >
                  شروع مجدد با شماره موبایل دیگر
                </button>
              </div>
            ) : null}
            <div>
              <p className="text-[11px] font-medium text-[#94A3B8]">
                سوالی دارید؟
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-300 mt-0.5">
                همین حالا با{' '}
                <Link
                  to="/me/help"
                  className="font-extrabold text-[#0057FF] hover:underline"
                >
                  پشتیبانی
                </Link>{' '}
                در ارتباط باشید
              </p>
            </div>
            <div className="pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
              <div>
                <Link
                  to="/business/register"
                  className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 hover:text-[#0057FF] transition-colors"
                >
                  صاحب سالن یا متخصص هستید؟ ثبت‌نام و ورود به پنل کسب‌وکار
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={handleRestartRegistration}
              data-testid="customer-auth-restart-btn"
              className="text-[11px] font-bold text-[#64748B] hover:text-[#0057FF] cursor-pointer"
            >
              تغییر شماره موبایل یا شروع مجدد
            </button>
          </div>
        )}
      </div>

      {/* امضای مینیمال پایین صفحه */}
      <footer className="pt-8 text-center">
        <p
          dir="ltr"
          className="text-[11px] font-semibold text-[#94A3B8] tracking-wide"
        >
          POWERED BY <span className="font-extrabold text-[#475569]">timeto24.ir</span>
        </p>
      </footer>
    </div>
  );
};
