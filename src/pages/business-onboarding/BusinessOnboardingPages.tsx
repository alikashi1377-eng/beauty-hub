import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  Copy,
  CreditCard,
  Crop,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Image as ImageIcon,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { findIranCityEntry, IRAN_PROVINCES_GROUPED } from '../../data/iranGeo';
import { BusinessType, ServiceAddonItem, SubscriptionPlanItem } from '../../types';
import {
  formatDurationMinutes,
  formatNumericInputWithCommas,
  formatPriceToman,
  formatWorkingHourDisplay,
  isValidIranMobile,
  normalizeIranMobileInput,
  parseNumericInput,
  parseTimeToMinutes,
  STANDARD_WORKING_TIME_OPTIONS,
  suggestSlugFromName,
  toEnglishDigitsClient,
  toPersianDigits,
} from '../../utils/formatters';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EasyCheckoutModal } from '../../components/ui/EasyCheckoutModal';
import { CelebrationPhoneShowcase } from '../../components/onboarding/CelebrationPhoneShowcase';
import { OnboardingProgressBar } from '../../components/onboarding/OnboardingProgressBar';
import { TimetoIconMark, TimetoLogo } from '../../components/ui/TimetoLogo';
import {
  InstagramCropModal,
  renderPositionedPhotoDataUrl,
  resizeImageFileToDataUrl,
} from '../../components/ui/ProfilePhotoUploader';
import { TIMETO_3D_CATEGORY_ICONS } from '../../data/timetoAvatars';
import {
  findRegisteredSpecialistByPhone,
  readPendingInviteHostSlug,
  savePendingInviteHostSlug,
  searchRegisteredSpecialists,
  type SpecialistLookupCandidate,
} from '../../utils/staffScheduleLogic';
import { realApiClient } from '../../services/apiClient';
import { hasValidIranianSheba } from '../../utils/clinicAffiliationLogic';
import {
  clearPendingReferralCodeFromStorage,
  getPendingReferralCodeFromStorage,
  normalizeReferralCodeInput,
  resolveReferralCodeOwner,
  savePendingReferralCodeToStorage,
} from '../../utils/referralEngine';
import {
  CANCELLATION_DEADLINE_HOURS_OPTIONS,
  checkBusinessSlugAvailability,
  clearOnboardingProgressStorage,
  computeOnboardingHistoryBackDelta,
  DEPOSIT_PERCENT_OPTIONS,
  IRAN_CITY_NEIGHBORHOODS,
  isValidFullName,
  LATE_CANCEL_PENALTY_OPTIONS,
  MAX_FUTURE_BOOKING_DAYS_OPTIONS,
  MIN_ADVANCE_NOTICE_OPTIONS,
  normalizeFullName,
  ONBOARDING_BUSINESS_TYPE_PILLS,
  ONBOARDING_COVER_PRESETS,
  ONBOARDING_SERVICE_CATEGORIES,
  OnboardingServiceCategoryGroup,
  OnboardingSubServiceTemplate,
  queryParamToRegisterStep,
  queryParamToWizardStage,
  readOnboardingProgressFromStorage,
  reconcileOnboardingHistoryStack,
  RegisterStepId,
  registerStepToQueryParam,
  sanitizeBusinessSlugInput,
  saveOnboardingProgressToStorage,
  WizardStageId,
  wizardStageToQueryParam,
} from '../../utils/businessOnboardingCatalog';
import {
  isAutoPreviewDemoUser,
  isBusinessAccountUser,
} from '../../utils/landingRedirectLogic';
import {
  doesBusinessBelongToUser,
  hasPassedBusinessOnboarding,
  isBusinessOnboardingComplete,
  isSampleBusiness,
  markBusinessOnboardingPassed,
  sanitizeBusinessAvatarUrlPure,
} from '../../utils/businessResolution';

/**
 * ۱. ثبت‌نام ۳ مرحله‌ای کسب‌وکار و متخصص با کد پیامکی (/business/register)
 * الهام‌گرفته از جریان مینیمال تک‌ستونه با حفظ هویت بصری تایم‌تو (#061138، #0057FF، #00E5FF)
 */
export const BusinessRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    dataMode,
    authUser,
    isLoadingInitialData,
    isBusinessWorkspaceLoading,
    businesses,
    customers,
    adminUsers,
    currentBusiness,
    onboardingDraft,
    updateOnboardingDraft,
    requestOtpLogin,
    verifyOtpLogin,
    loginWithPassword,
    completeUnifiedAuthSession,
    openAuthModal,
    showToast,
  } = usePrototypeData();

  const refQueryParam = normalizeReferralCodeInput(searchParams.get('ref'));
  const inviteHostParam = (searchParams.get('inviteHost') || '').trim();
  const inviteHostSlug = inviteHostParam || readPendingInviteHostSlug();

  useEffect(() => {
    if (inviteHostParam) {
      savePendingInviteHostSlug(inviteHostParam);
    }
  }, [inviteHostParam]);

  useEffect(() => {
    if (
      inviteHostSlug &&
      onboardingDraft.businessType !== BusinessType.IndependentSpecialist
    ) {
      updateOnboardingDraft({
        businessType: BusinessType.IndependentSpecialist,
        categorySlug: 'skin-facial',
      });
    }
  }, [inviteHostSlug, onboardingDraft.businessType, updateOnboardingDraft]);

  const invitedHostBusiness = useMemo(
    () =>
      inviteHostSlug
        ? businesses.find(
            (b) => b.slug === inviteHostSlug || b.id === inviteHostSlug
          ) || null
        : null,
    [businesses, inviteHostSlug]
  );

  const savedProgress = useMemo(() => {
    if (searchParams.get('restart') === '1') {
      clearOnboardingProgressStorage();
      return null;
    }
    return readOnboardingProgressFromStorage();
  }, [searchParams]);

  const ownedBusinessIsCompleted = useMemo(
    () =>
      hasPassedBusinessOnboarding(currentBusiness) ||
      (Boolean(authUser) &&
        businesses.some(
          (b) =>
            doesBusinessBelongToUser(b, authUser!) &&
            hasPassedBusinessOnboarding(b)
        )),
    [currentBusiness, businesses, authUser]
  );

  const [step, setStep] = useState<RegisterStepId>(() => {
    const fromQuery = queryParamToRegisterStep(searchParams.get('regStep'));
    if (fromQuery) return fromQuery;
    return savedProgress?.phase === 'REGISTER' ? savedProgress.registerStep : 'PHONE';
  });
  const isMidRegisterFlowRef = useRef(false);
  const hasAutoAdvancedCustomerRef = useRef(false);
  const pushedRegisterHistoryRef = useRef<RegisterStepId[]>([step]);
  const hasSyncedInitialRegUrlRef = useRef(false);

  const goToRegisterStep = (
    nextStep: RegisterStepId,
    options?: { replaceHistory?: boolean }
  ) => {
    if (nextStep === step) return;
    const isBackward =
      (step === 'OTP' && nextStep === 'PHONE') ||
      (step === 'INTRO' && (nextStep === 'OTP' || nextStep === 'PHONE'));

    if (isBackward && !options?.replaceHistory) {
      const backDelta = computeOnboardingHistoryBackDelta(
        pushedRegisterHistoryRef.current,
        nextStep
      );
      if (backDelta !== null) {
        pushedRegisterHistoryRef.current =
          pushedRegisterHistoryRef.current.slice(
            0,
            pushedRegisterHistoryRef.current.length + backDelta
          );
        setStep(nextStep);
        navigate(backDelta);
        return;
      }
    }

    setStep(nextStep);
    const shouldReplace = Boolean(options?.replaceHistory) || isBackward;
    if (shouldReplace) {
      const stack = pushedRegisterHistoryRef.current;
      pushedRegisterHistoryRef.current =
        stack.length > 0 ? [...stack.slice(0, -1), nextStep] : [nextStep];
    } else {
      pushedRegisterHistoryRef.current = [
        ...pushedRegisterHistoryRef.current,
        nextStep,
      ];
    }
    const nextParams = new URLSearchParams(searchParams);
    const qVal = registerStepToQueryParam(nextStep);
    if (qVal) {
      nextParams.set('regStep', qVal);
    } else {
      nextParams.delete('regStep');
    }
    setSearchParams(nextParams, { replace: shouldReplace });
  };

  // همگام‌سازی مراحل ثبت‌نام با دکمه بک/جلو مرورگر گوشی
  const rawRegStepParam = searchParams.get('regStep');
  useEffect(() => {
    if (!hasSyncedInitialRegUrlRef.current) {
      hasSyncedInitialRegUrlRef.current = true;
      if (!rawRegStepParam && step !== 'PHONE') {
        const nextParams = new URLSearchParams(searchParams);
        const qVal = registerStepToQueryParam(step);
        if (qVal) {
          nextParams.set('regStep', qVal);
          setSearchParams(nextParams, { replace: true });
        }
        return;
      }
    }
    const fromQuery = queryParamToRegisterStep(rawRegStepParam) ?? 'PHONE';
    if (fromQuery === 'INTRO' && !phoneInput && !onboardingDraft.phone && !authUser?.phone) {
      return;
    }
    if (fromQuery !== step) {
      setStep(fromQuery);
      pushedRegisterHistoryRef.current = reconcileOnboardingHistoryStack(
        pushedRegisterHistoryRef.current,
        fromQuery
      );
    }
  }, [rawRegStepParam]);

  // اگر کاربر در میانه مسیر ویزارد ۶ مرحله‌ای بوده یا ثبت‌نام را کامل کرده است،
  // صاحب کسب‌وکار تکمیل‌شده مستقیماً به /app هدایت می‌شود و در بازگشت با دکمه بک گوشی از مرحله خوش‌آمدگویی، به صفحه اینترو برمی‌گردد
  useEffect(() => {
    if (isMidRegisterFlowRef.current || step === 'INTRO' || step === 'OTP') {
      return;
    }
    if (isLoadingInitialData || isBusinessWorkspaceLoading) {
      return;
    }
    if (
      isBusinessAccountUser(authUser, currentBusiness?.id) &&
      ownedBusinessIsCompleted &&
      !inviteHostSlug &&
      searchParams.get('restart') !== '1'
    ) {
      clearOnboardingProgressStorage();
      navigate('/app', { replace: true });
      return;
    }
    if (
      savedProgress?.phase === 'ONBOARDING' &&
      isBusinessAccountUser(authUser, currentBusiness?.id)
    ) {
      clearOnboardingProgressStorage();
      if (navigationType === 'POP') {
        navigate('/intro', { replace: true });
        return;
      }
      navigate('/app', { replace: true });
      return;
    }
    if (
      isBusinessAccountUser(authUser, currentBusiness?.id) &&
      savedProgress?.phase !== 'REGISTER' &&
      !inviteHostSlug &&
      searchParams.get('restart') !== '1'
    ) {
      if (navigationType === 'POP' && !ownedBusinessIsCompleted) {
        navigate('/intro', { replace: true });
        return;
      }
      navigate('/app', { replace: true });
      return;
    }

    // مشتری فعلی احرازهویت‌شده که هنوز کسب‌وکاری ثبت نکرده، بدون نیاز به وارد کردن مجدد شماره و کد پیامکی،
    // مستقیم وارد مرحله انتخاب مدل کسب‌وکار و معرفی سالن/تخصص می‌شود
    if (
      !hasAutoAdvancedCustomerRef.current &&
      step === 'PHONE' &&
      !searchParams.get('regStep') &&
      searchParams.get('restart') !== '1' &&
      authUser &&
      !isAutoPreviewDemoUser(authUser) &&
      !isBusinessAccountUser(authUser, currentBusiness?.id) &&
      !authUser.isPlatformAdmin
    ) {
      const cleanPhone = normalizeIranMobileInput(authUser.phone || '');
      if (isValidIranMobile(cleanPhone)) {
        hasAutoAdvancedCustomerRef.current = true;
        isMidRegisterFlowRef.current = true;
        const cleanName = (authUser.fullName || '').trim();
        setPhoneInput(cleanPhone);
        if (cleanName && !ownerName.trim()) {
          setOwnerName(cleanName);
        }
        updateOnboardingDraft({
          phone: cleanPhone,
          ...(cleanName ? { ownerName: cleanName } : {}),
        });
        saveOnboardingProgressToStorage({
          phase: 'REGISTER',
          registerStep: 'INTRO',
          phone: cleanPhone,
          selectedPillId,
        });
        goToRegisterStep('INTRO', { replaceHistory: true });
      }
    }
  }, [
    authUser,
    isLoadingInitialData,
    isBusinessWorkspaceLoading,
    currentBusiness?.id,
    ownedBusinessIsCompleted,
    inviteHostSlug,
    navigate,
    navigationType,
    savedProgress,
    searchParams,
    step,
  ]);
  const [phoneInput, setPhoneInput] = useState<string>(
    () =>
      (savedProgress?.phase === 'REGISTER' ? savedProgress.phone : '') ||
      onboardingDraft.phone ||
      ''
  );
  const [phoneError, setPhoneError] = useState<string>('');

  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState<string>('');
  const [otpVerified, setOtpVerified] = useState<boolean>(false);
  const [returningBizStatus, setReturningBizStatus] = useState<{
    exists: boolean;
    hasBusiness: boolean;
    hasCompletedOnboarding: boolean;
    hasPassword?: boolean;
  } | null>(null);
  const [existingAccountNotice, setExistingAccountNotice] = useState<{
    phone: string;
    hasBusiness: boolean;
    hasCompletedOnboarding: boolean;
    hasPassword?: boolean;
  } | null>(null);
  const [existingLoginMode, setExistingLoginMode] = useState<'CHOICE' | 'PASSWORD'>('CHOICE');
  const [existingPasswordInput, setExistingPasswordInput] = useState<string>('');
  const [showExistingPassword, setShowExistingPassword] = useState<boolean>(false);
  const [existingPasswordError, setExistingPasswordError] = useState<string>('');
  const [isCheckingPhoneOrLoggingIn, setIsCheckingPhoneOrLoggingIn] = useState<boolean>(false);
  const [otpCountdown, setOtpCountdown] = useState<number>(() =>
    savedProgress?.phase === 'REGISTER' && savedProgress.registerStep === 'OTP'
      ? 0
      : 115
  );
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const otpAdvanceTimerRef = useRef<number | null>(null);

  const [ownerName, setOwnerName] = useState<string>(
    () => onboardingDraft.ownerName || authUser?.fullName || ''
  );
  const [selectedPillId, setSelectedPillId] = useState<string>(() => {
    if (inviteHostSlug || onboardingDraft.businessType === BusinessType.IndependentSpecialist) {
      return 'INDEPENDENT_SPECIALIST';
    }
    if (savedProgress?.phase === 'REGISTER' && savedProgress.selectedPillId) {
      return savedProgress.selectedPillId;
    }
    if (onboardingDraft.businessType === BusinessType.BeautyClinic) {
      return onboardingDraft.categorySlug === 'laser-hair-removal'
        ? 'LASER_CENTER'
        : 'BEAUTY_CLINIC';
    }
    if (onboardingDraft.businessType === BusinessType.MenBarbershop) {
      return 'MEN_BARBERSHOP';
    }
    return 'WOMEN_SALON';
  });
  const [businessName, setBusinessName] = useState<string>(
    () => onboardingDraft.businessName || ''
  );
  const [slugInput, setSlugInput] = useState<string>(
    () => onboardingDraft.slug || ''
  );
  const [slugTouched, setSlugTouched] = useState<boolean>(() =>
    Boolean(onboardingDraft.slug)
  );
  const [referralOpen, setReferralOpen] = useState<boolean>(() =>
    Boolean(
      refQueryParam ||
        onboardingDraft.referralCode ||
        getPendingReferralCodeFromStorage()
    )
  );
  const [referralCode, setReferralCode] = useState<string>(
    () =>
      refQueryParam ||
      normalizeReferralCodeInput(onboardingDraft.referralCode) ||
      getPendingReferralCodeFromStorage() ||
      ''
  );
  const [ownerNameError, setOwnerNameError] = useState<string>('');
  const ownerInputRef = useRef<HTMLInputElement | null>(null);
  const [introError, setIntroError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (refQueryParam) {
      savePendingReferralCodeToStorage(refQueryParam);
      setReferralOpen(true);
      setReferralCode(refQueryParam);
      updateOnboardingDraft({ referralCode: refQueryParam });
    }
  }, [refQueryParam, updateOnboardingDraft]);

  const referralCheck = useMemo(() => {
    const cleaned = normalizeReferralCodeInput(referralCode);
    if (!cleaned) return null;
    return resolveReferralCodeOwner({
      code: cleaned,
      businesses,
      customers,
      adminUsers,
      currentUserPhone:
        normalizeIranMobileInput(phoneInput) || onboardingDraft.phone || authUser?.phone,
      currentUserName: ownerName || authUser?.fullName,
    });
  }, [
    referralCode,
    businesses,
    customers,
    adminUsers,
    phoneInput,
    onboardingDraft.phone,
    authUser?.phone,
    authUser?.fullName,
    ownerName,
  ]);

  // تایمر شمارش معکوس مرحله کد پیامکی
  useEffect(() => {
    if (step !== 'OTP') return;
    if (otpCountdown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, otpCountdown]);

  useEffect(() => {
    return () => {
      if (otpAdvanceTimerRef.current !== null) {
        window.clearTimeout(otpAdvanceTimerRef.current);
      }
    };
  }, []);

  // پیشنهاد خودکار اسلاگ از روی نام کسب‌وکار تا زمانی که کاربر دستی اسلاگ را تغییر نداده باشد
  useEffect(() => {
    if (!slugTouched && businessName.trim()) {
      const suggested = sanitizeBusinessSlugInput(
        suggestSlugFromName(businessName.trim())
      );
      if (suggested) {
        setSlugInput(suggested);
      }
    }
  }, [businessName, slugTouched]);

  const existingSlugs = useMemo(
    () => businesses.map((b) => b.slug).filter(Boolean),
    [businesses]
  );

  const slugCheck = useMemo(
    () =>
      checkBusinessSlugAvailability(
        slugInput || suggestSlugFromName(businessName || 'my-salon'),
        existingSlugs,
        currentBusiness?.slug
      ),
    [slugInput, businessName, existingSlugs, currentBusiness?.slug]
  );

  const routeLoggedInReturningUser = (
    user: {
      phone?: string;
      fullName?: string;
      isPlatformAdmin?: boolean;
      roles?: string[];
      businessMemberships?: ReadonlyArray<unknown>;
    },
    meta: { hasBusiness: boolean; hasCompletedOnboarding: boolean } | null
  ) => {
    const roles = Array.isArray(user.roles) ? user.roles : [];
    if (user.isPlatformAdmin && roles.includes('PLATFORM_ADMIN')) {
      clearOnboardingProgressStorage();
      navigate('/admin', { replace: true });
      return;
    }
    const isBiz =
      Boolean(meta?.hasBusiness) ||
      roles.includes('BUSINESS_OWNER') ||
      (user.businessMemberships || []).length > 0;
    if (isBiz) {
      clearOnboardingProgressStorage();
      navigate('/app', { replace: true });
      return;
    }

    // مشتری فعلی که قصد راه‌اندازی کسب‌وکار با همان شماره خود را دارد، مستقیم وارد مرحله معرفی کسب‌وکار می‌شود
    const cleanPhone =
      normalizeIranMobileInput(user.phone || phoneInput || onboardingDraft.phone || '') || '';
    const cleanName = (user.fullName || '').trim();
    if (cleanName && !ownerName.trim()) {
      setOwnerName(cleanName);
    }
    isMidRegisterFlowRef.current = true;
    setExistingAccountNotice(null);
    setReturningBizStatus(null);
    updateOnboardingDraft({
      phone: cleanPhone,
      ...(cleanName ? { ownerName: cleanName } : {}),
    });
    saveOnboardingProgressToStorage({
      phase: 'REGISTER',
      registerStep: 'INTRO',
      phone: cleanPhone,
      selectedPillId,
    });
    setOtpVerified(false);
    goToRegisterStep('INTRO', { replaceHistory: true });
  };

  const checkLocalRegisteredAccountStatus = (normalized: string) => {
    let memExists = false;
    let memBizId: string | undefined;
    try {
      const raw = window.localStorage.getItem('timeto_memory_accounts_v1');
      if (raw) {
        const accounts = JSON.parse(raw) as Record<
          string,
          { fullName?: string; role?: string; businessId?: string }
        >;
        if (accounts && accounts[normalized]) {
          memExists = true;
          memBizId = accounts[normalized].businessId;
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
        hasLocalPassword = Boolean(parsed && parsed[normalized]);
      }
    } catch {
      // ignore
    }

    const matchingBusinesses = businesses.filter((b) => {
      if (isSampleBusiness(b)) return false;
      const bPhone = normalizeIranMobileInput(
        b.ownerPhone || b.phoneDisplay || ''
      );
      return (memBizId && b.id === memBizId) || bPhone === normalized;
    });
    const matchedBiz =
      matchingBusinesses.find((b) => isBusinessOnboardingComplete(b)) ||
      matchingBusinesses[0] ||
      null;
    const matchedCust = customers.find(
      (c) => normalizeIranMobileInput(c.phone || '') === normalized
    );
    const matchedAdmin = adminUsers.find(
      (u) => normalizeIranMobileInput(u.phone || '') === normalized
    );

    const exists = Boolean(
      memExists || matchedBiz || matchedCust || matchedAdmin
    );
    return {
      exists,
      hasCompletedProfile: Boolean(
        memExists ||
          matchedBiz ||
          matchedAdmin ||
          (matchedCust && matchedCust.fullName && matchedCust.fullName.trim().length >= 2)
      ),
      hasBusiness: Boolean(matchedBiz),
      hasCompletedOnboarding: Boolean(
        matchedBiz && isBusinessOnboardingComplete(matchedBiz)
      ),
      hasPassword: hasLocalPassword || Boolean(matchedAdmin),
    };
  };

  const proceedToOtpStepForPhone = async (
    normalized: string,
    returningStatus: {
      exists: boolean;
      hasBusiness: boolean;
      hasCompletedOnboarding: boolean;
      hasPassword?: boolean;
    } | null
  ) => {
    setReturningBizStatus(returningStatus);
    setExistingAccountNotice(null);
    setExistingLoginMode('CHOICE');
    setExistingPasswordError('');

    saveOnboardingProgressToStorage({
      phase: 'REGISTER',
      registerStep: 'OTP',
      phone: normalized,
      selectedPillId,
    });
    try {
      await requestOtpLogin(normalized);
    } catch {
      // در محیط آزمایشی کد ۶ رقمی شبیه‌سازی می‌شود
    }
    setOtpDigits(['', '', '', '', '', '']);
    setOtpVerified(false);
    setOtpError('');
    if (otpAdvanceTimerRef.current !== null) {
      window.clearTimeout(otpAdvanceTimerRef.current);
      otpAdvanceTimerRef.current = null;
    }
    setOtpCountdown(115);
    goToRegisterStep('OTP');
    window.setTimeout(() => {
      otpRefs.current[0]?.focus();
    }, 60);
  };

  const handleExistingAccountPasswordLogin = async () => {
    if (!existingAccountNotice) return;
    if (existingPasswordInput.trim().length < 4) {
      setExistingPasswordError('لطفاً رمز عبور حساب خود را وارد کنید.');
      return;
    }
    setExistingPasswordError('');
    setIsCheckingPhoneOrLoggingIn(true);
    try {
      const loggedInUser = await loginWithPassword(
        existingAccountNotice.phone,
        existingPasswordInput.trim()
      );
      routeLoggedInReturningUser(loggedInUser, existingAccountNotice);
    } catch (err) {
      setExistingPasswordError(
        err instanceof Error
          ? err.message
          : 'رمز عبور اشتباه است یا هنوز رمزی برای این شماره ثبت نشده؛ می‌توانید با کد پیامکی وارد شوید.'
      );
    } finally {
      setIsCheckingPhoneOrLoggingIn(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCheckingPhoneOrLoggingIn) return;
    const normalized = normalizeIranMobileInput(phoneInput);
    if (!isValidIranMobile(normalized)) {
      setPhoneError('لطفاً شماره موبایل معتبر ۱۱ رقمی (با شروع ۰۹) وارد کنید.');
      return;
    }
    if (existingAccountNotice && existingAccountNotice.phone === normalized) {
      if (existingLoginMode === 'PASSWORD') {
        await handleExistingAccountPasswordLogin();
      } else {
        setIsCheckingPhoneOrLoggingIn(true);
        try {
          await proceedToOtpStepForPhone(normalized, {
            exists: true,
            hasBusiness: existingAccountNotice.hasBusiness,
            hasCompletedOnboarding: existingAccountNotice.hasCompletedOnboarding,
            hasPassword: existingAccountNotice.hasPassword,
          });
        } finally {
          setIsCheckingPhoneOrLoggingIn(false);
        }
      }
      return;
    }

    setPhoneError('');
    setPhoneInput(normalized);
    updateOnboardingDraft({ phone: normalized });
    setIsCheckingPhoneOrLoggingIn(true);

    try {
      // بررسی اینکه آیا این شماره قبلاً در تایم‌تو ثبت‌نام کرده است (هر شماره فقط یک حساب کاربری دارد)
      let status = checkLocalRegisteredAccountStatus(normalized);
      if (dataMode === 'real') {
        try {
          const remoteStatus = await realApiClient.checkPhoneStatus(normalized);
          status = {
            exists: remoteStatus.exists,
            hasCompletedProfile: remoteStatus.hasCompletedProfile,
            hasBusiness: remoteStatus.hasBusiness,
            hasCompletedOnboarding: remoteStatus.hasCompletedOnboarding,
            hasPassword: Boolean(remoteStatus.hasPassword),
          };
        } catch {
          // fallback به بررسی محلی
        }
      }

      if (status.exists && (status.hasBusiness || status.hasCompletedProfile)) {
        setReturningBizStatus(status);
        setExistingAccountNotice({
          phone: normalized,
          hasBusiness: status.hasBusiness,
          hasCompletedOnboarding: status.hasCompletedOnboarding,
          hasPassword: status.hasPassword,
        });
        setExistingLoginMode('CHOICE');
        setExistingPasswordInput('');
        setExistingPasswordError('');
        return;
      }

      await proceedToOtpStepForPhone(normalized, null);
    } finally {
      setIsCheckingPhoneOrLoggingIn(false);
    }
  };

  const triggerOtpSuccessTransition = (overrideCode?: string) => {
    if (otpVerified) return;
    const codeToVerify = overrideCode || otpDigits.join('');
    const effectivePhone =
      normalizeIranMobileInput(phoneInput) || onboardingDraft.phone || '';

    // اگر این شماره قبلاً در تایم‌تو ثبت‌نام کرده باشد، پس از تایید OTP مستقیماً وارد حساب موجود خود می‌شود
    if (returningBizStatus?.exists && effectivePhone) {
      setOtpError('');
      setOtpVerified(true);
      otpRefs.current.forEach((el) => el?.blur());
      void (async () => {
        try {
          const loggedInUser = await verifyOtpLogin(effectivePhone, codeToVerify);
          routeLoggedInReturningUser(loggedInUser, returningBizStatus);
        } catch (err) {
          setOtpVerified(false);
          setOtpError(
            err instanceof Error
              ? err.message
              : 'کد تایید واردشده صحیح نیست. لطفاً دوباره بررسی کنید.'
          );
        }
      })();
      return;
    }

    setOtpError('');
    setOtpVerified(true);
    isMidRegisterFlowRef.current = true;
    otpRefs.current.forEach((el) => el?.blur());
    if (otpAdvanceTimerRef.current !== null) {
      window.clearTimeout(otpAdvanceTimerRef.current);
    }

    // ثبت و تایید واقعی OTP روی سرور برای صاحب کسب‌وکار جدید جهت صدور نشست ماندگار پیش از معرفی سالن
    void (async () => {
      try {
        if (effectivePhone) {
          await verifyOtpLogin(effectivePhone, codeToVerify);
        }
        otpAdvanceTimerRef.current = window.setTimeout(() => {
          saveOnboardingProgressToStorage({
            phase: 'REGISTER',
            registerStep: 'INTRO',
            phone: effectivePhone,
            selectedPillId,
          });
          setOtpVerified(false);
          goToRegisterStep('INTRO', { replaceHistory: true });
          otpAdvanceTimerRef.current = null;
        }, 450);
      } catch (err) {
        isMidRegisterFlowRef.current = false;
        setOtpVerified(false);
        setOtpError(
          err instanceof Error
            ? err.message
            : 'کد تایید واردشده صحیح نیست. لطفاً دوباره بررسی کنید.'
        );
      }
    })();
  };

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    if (otpVerified) return;
    const clean = toEnglishDigitsClient(rawValue).replace(/\D/g, '');
    if (!clean) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    // پشتیبانی از Paste کردن کل کد ۶ رقمی
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''].map((_, i) => chars[i] || '');
      setOtpDigits(next);
      setOtpError('');
      if (next.every((d) => /^\d$/.test(d))) {
        triggerOtpSuccessTransition(next.join(''));
      } else {
        const focusIdx = Math.min(5, chars.length - 1);
        otpRefs.current[focusIdx]?.focus();
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    setOtpError('');
    if (next.every((d) => /^\d$/.test(d))) {
      triggerOtpSuccessTransition(next.join(''));
      return;
    }
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (otpVerified) return;
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpVerified) return;
    const code = otpDigits.join('');
    if (code.length < 6) {
      setOtpError('لطفاً کد ۶ رقمی پیامک‌شده را کامل وارد کنید.');
      return;
    }
    triggerOtpSuccessTransition(code);
  };

  const handleCreatePanel = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOwnerName = normalizeFullName(ownerName);
    if (!isValidFullName(cleanedOwnerName)) {
      const msg =
        'لطفاً نام و نام خانوادگی خود را کامل وارد کنید (مثلاً سارا احمدی).';
      setOwnerNameError(msg);
      setIntroError(msg);
      ownerInputRef.current?.focus();
      return;
    }
    setOwnerNameError('');
    setOwnerName(cleanedOwnerName);
    if (!businessName.trim() || businessName.trim().length < 2) {
      setIntroError('لطفاً نام کسب‌وکار یا برند تخصصی خود را وارد کنید.');
      return;
    }

    const activePill =
      ONBOARDING_BUSINESS_TYPE_PILLS.find((p) => p.id === selectedPillId) ||
      ONBOARDING_BUSINESS_TYPE_PILLS[0];

    const finalSlug = slugCheck.isAvailable
      ? slugCheck.normalizedSlug
      : slugCheck.suggestion ||
        sanitizeBusinessSlugInput(suggestSlugFromName(businessName));

    if (!finalSlug || finalSlug.length < 3) {
      setIntroError('لطفاً یک آدرس انگلیسی حداقل ۳ حرفی برای لینک اختصاصی خود بنویسید.');
      return;
    }

    setIntroError('');
    setIsSubmitting(true);

    const effectivePhone =
      normalizeIranMobileInput(phoneInput) ||
      authUser?.phone ||
      onboardingDraft.phone ||
      '09131234567';

    const normalizedRefCode = normalizeReferralCodeInput(referralCode);
    if (normalizedRefCode) {
      savePendingReferralCodeToStorage(normalizedRefCode);
    } else {
      clearPendingReferralCodeFromStorage();
    }

    updateOnboardingDraft({
      ownerName: cleanedOwnerName,
      phone: effectivePhone,
      businessName: businessName.trim(),
      businessType: activePill.businessType,
      categorySlug: activePill.defaultCategorySlug,
      slug: finalSlug,
      referralCode: normalizedRefCode || undefined,
      avatarUrl: '',
      coverUrl: '',
      address: '',
      services: [],
      staff: [],
      workingHoursConfigured: false,
      staffStepSkipped: false,
      bankShebaNumber: '',
      bankCardNumber: '',
      bankAccountHolder: '',
      teamEnvironment:
        activePill.businessType === BusinessType.IndependentSpecialist
          ? 'SOLO'
          : 'TEAM',
    });

    try {
      await completeUnifiedAuthSession({
        phone: effectivePhone,
        fullName: cleanedOwnerName,
        role: 'BUSINESS_OWNER',
        avatarUrl: undefined,
        salonInfo: {
          businessName: businessName.trim(),
          businessType: activePill.businessType,
          slug: finalSlug,
          categorySlug: activePill.defaultCategorySlug,
          typeLabel: activePill.typeLabel,
          requestedHostBusinessId: invitedHostBusiness?.id,
          city: onboardingDraft.city || 'اصفهان',
          neighborhood: onboardingDraft.neighborhood || '',
        },
      });
    } catch {
      // ادامه به ویزارد مراحل تکمیل کسب‌وکار
    } finally {
      setIsSubmitting(false);
    }

    saveOnboardingProgressToStorage({
      phase: 'ONBOARDING',
      wizardStage: 'WELCOME',
      phone: effectivePhone,
    });
    navigate('/business/onboarding', { replace: true });
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${toPersianDigits(String(m).padStart(2, '0'))}:${toPersianDigits(
      String(s).padStart(2, '0')
    )}`;
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-white text-[#061138] flex flex-col justify-between py-6 px-4 sm:px-6"
    >
      {/* بخش بالایی: نوار پیشرفت ۲ تکه و بنر دعوت‌نامه احتمالی */}
      <div className="w-full max-w-[430px] mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/intro"
            onClick={() => {
              if (step === 'PHONE') {
                clearOnboardingProgressStorage();
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#061138] transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به تایم‌تو</span>
          </Link>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F6FC] border border-[#E2E8F0]">
            <TimetoLogo variant="light" size="sm" />
          </div>
        </div>

        {/* نوار پیشرفت ۲ بخشی الهام‌گرفته از تصاویر مرجع */}
        <div className="grid grid-cols-2 gap-2" aria-label="پیشرفت ثبت‌نام">
          <div
            className={`h-1.5 rounded-full transition-all duration-300 ${
              step === 'INTRO' ? 'bg-[#061138]' : 'bg-[#E2E8F0]'
            }`}
          />
          <div className="h-1.5 rounded-full bg-[#061138] transition-all duration-300" />
        </div>

        {inviteHostSlug ? (
          <div
            data-testid="register-invite-host-banner"
            className="rounded-2xl border border-[#0057FF]/30 bg-[#EFF6FF] p-3.5 space-y-1 text-right"
          >
            <p className="text-xs font-black text-[#061138]">
              دعوت‌نامه همکاری از طرف{' '}
              <span className="text-[#0057FF]">
                «{invitedHostBusiness?.name || 'مجموعه زیبایی میزبان'}»
              </span>
            </p>
            <p className="text-[11px] font-semibold text-[#334155] leading-relaxed">
              نوع فعالیت شما به‌صورت خودکار روی <strong>متخصص مستقل زیبایی</strong> تنظیم شد تا پس از ساخت پنل به تیم مجموعه متصل شوید.
            </p>
          </div>
        ) : null}
      </div>

      {/* بخش میانی: کارت اصلی گام ۱، ۲ یا ۳ */}
      <div className="w-full max-w-[430px] mx-auto my-auto py-6">
        {step === 'PHONE' ? (
          <form
            onSubmit={handleRequestOtp}
            className="space-y-6"
            noValidate
            data-testid="biz-reg-step-phone"
          >
            <div className="text-center space-y-2">
              <h1 className="text-xl sm:text-2xl font-black text-[#061138] leading-snug">
                کسب‌وکارتان را در ۲ دقیقه به تایم‌تو بیاورید
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-[#64748B]">
                برای شروع، شماره موبایل خود را وارد کنید
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="biz-reg-phone-input"
                className="block text-xs font-extrabold text-[#334155] text-right"
              >
                شماره موبایل
              </label>
              <input
                id="biz-reg-phone-input"
                type="tel"
                inputMode="tel"
                dir="ltr"
                maxLength={11}
                placeholder="09123456789"
                value={phoneInput}
                onChange={(e) => {
                  const normalized = normalizeIranMobileInput(e.target.value);
                  setPhoneInput(normalized);
                  updateOnboardingDraft({ phone: normalized });
                  saveOnboardingProgressToStorage({
                    phase: 'REGISTER',
                    registerStep: 'PHONE',
                    phone: normalized,
                    selectedPillId,
                  });
                  if (phoneError) setPhoneError('');
                  if (existingAccountNotice) {
                    setExistingAccountNotice(null);
                    setExistingLoginMode('CHOICE');
                    setExistingPasswordInput('');
                    setExistingPasswordError('');
                    setReturningBizStatus(null);
                  }
                }}
                className={`w-full rounded-2xl border px-4 py-3.5 text-base font-extrabold text-left tracking-wider tabular-nums outline-none transition-all ${
                  phoneError
                    ? 'border-[#EF4444] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#061138] focus:bg-white focus:border-[#0057FF] focus:ring-4 focus:ring-[#0057FF]/10'
                }`}
              />
              {phoneError ? (
                <p className="text-xs font-bold text-[#EF4444] text-right">
                  {phoneError}
                </p>
              ) : null}
            </div>

            {existingAccountNotice ? (
              <div
                data-testid="biz-reg-existing-phone-notice"
                className="rounded-2xl border border-[#0057FF]/25 bg-[#EFF6FF] p-4 space-y-3 text-right"
              >
                <div className="flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#0057FF] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-black text-[#061138]">
                      {existingAccountNotice.hasBusiness
                        ? 'این شماره موبایل قبلاً در تایم‌تو ثبت‌نام شده است'
                        : 'این شماره قبلاً به‌عنوان مشتری ثبت شده است'}
                    </p>
                    <p className="text-[11px] font-semibold text-[#334155] leading-relaxed">
                      {existingAccountNotice.hasBusiness
                        ? 'هر کاربر تنها با یک شماره می‌تواند ثبت‌نام کند. برای ورود به حساب قبلی خود از کد پیامکی یا رمز عبور استفاده کنید، یا یک شماره موبایل جدید وارد نمایید.'
                        : 'با تایید کد پیامکی یا رمز عبور می‌توانید با همین شماره کسب‌وکار خود را راه‌اندازی کنید و هم‌زمان به بخش مشتری و پنل کسب‌وکار دسترسی داشته باشید.'}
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
                          if (existingPasswordError) setExistingPasswordError('');
                        }}
                        placeholder="رمز عبور حساب کاربری"
                        data-testid="biz-reg-existing-password-input"
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white py-3 pr-10 pl-10 text-left text-sm font-bold text-[#061138] outline-none focus:border-[#0057FF] focus:ring-4 focus:ring-[#0057FF]/10"
                      />
                      <Lock className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                      <button
                        type="button"
                        onClick={() => setShowExistingPassword((v) => !v)}
                        aria-label="نمایش رمز عبور"
                        className="absolute top-1/2 left-3 -translate-y-1/2 text-[#64748B] hover:text-[#061138] cursor-pointer"
                      >
                        {showExistingPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {existingPasswordError ? (
                      <p className="text-[11px] font-bold text-[#DC2626]">
                        {existingPasswordError}
                      </p>
                    ) : null}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="submit"
                        disabled={isCheckingPhoneOrLoggingIn}
                        data-testid="biz-reg-existing-password-submit"
                        className="rounded-xl bg-[#061138] hover:bg-[#0B1E5B] disabled:opacity-60 text-white py-2.5 px-3 text-xs font-black transition-colors cursor-pointer"
                      >
                        {isCheckingPhoneOrLoggingIn ? 'در حال ورود...' : 'ورود با رمز عبور'}
                      </button>
                      <button
                        type="button"
                        disabled={isCheckingPhoneOrLoggingIn}
                        onClick={async () => {
                          setIsCheckingPhoneOrLoggingIn(true);
                          try {
                            await proceedToOtpStepForPhone(
                              existingAccountNotice.phone,
                              {
                                exists: true,
                                hasBusiness: existingAccountNotice.hasBusiness,
                                hasCompletedOnboarding:
                                  existingAccountNotice.hasCompletedOnboarding,
                                hasPassword: existingAccountNotice.hasPassword,
                              }
                            );
                          } finally {
                            setIsCheckingPhoneOrLoggingIn(false);
                          }
                        }}
                        data-testid="biz-reg-existing-otp-btn"
                        className="rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0057FF] py-2.5 px-3 text-xs font-extrabold transition-colors cursor-pointer"
                      >
                        ورود با کد پیامکی
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isCheckingPhoneOrLoggingIn}
                      onClick={async () => {
                        setIsCheckingPhoneOrLoggingIn(true);
                        try {
                          await proceedToOtpStepForPhone(
                            existingAccountNotice.phone,
                            {
                              exists: true,
                              hasBusiness: existingAccountNotice.hasBusiness,
                              hasCompletedOnboarding:
                                existingAccountNotice.hasCompletedOnboarding,
                              hasPassword: existingAccountNotice.hasPassword,
                            }
                          );
                        } finally {
                          setIsCheckingPhoneOrLoggingIn(false);
                        }
                      }}
                      data-testid="biz-reg-existing-otp-btn"
                      className="rounded-xl bg-[#0057FF] hover:bg-[#0046CC] disabled:opacity-60 text-white py-2.5 px-3 text-xs font-black transition-colors cursor-pointer"
                    >
                      ورود با کد پیامکی
                    </button>
                    <button
                      type="button"
                      disabled={isCheckingPhoneOrLoggingIn}
                      onClick={() => {
                        setExistingLoginMode('PASSWORD');
                        setExistingPasswordError('');
                      }}
                      data-testid="biz-reg-existing-password-toggle"
                      className="rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#0057FF]/30 text-[#061138] py-2.5 px-3 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#0057FF]" />
                      <span>ورود با رمز عبور</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="submit"
                disabled={isCheckingPhoneOrLoggingIn}
                data-testid="biz-reg-send-otp-btn"
                className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] disabled:opacity-60 text-white py-3.5 px-5 text-sm font-black shadow-sm transition-all cursor-pointer"
              >
                {isCheckingPhoneOrLoggingIn ? 'در حال بررسی شماره...' : 'دریافت کد'}
              </button>
            )}
          </form>
        ) : null}

        {step === 'OTP' ? (
          <form
            onSubmit={handleVerifyOtp}
            className="space-y-6"
            noValidate
            data-testid="biz-reg-step-otp"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (otpAdvanceTimerRef.current !== null) {
                    window.clearTimeout(otpAdvanceTimerRef.current);
                    otpAdvanceTimerRef.current = null;
                  }
                  setOtpVerified(false);
                  saveOnboardingProgressToStorage({
                    phase: 'REGISTER',
                    registerStep: 'PHONE',
                    phone: phoneInput,
                    selectedPillId,
                  });
                  goToRegisterStep('PHONE');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:underline cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>تغییر شماره</span>
              </button>
              <span
                dir="ltr"
                className="text-xs font-mono font-bold text-[#64748B]"
              >
                {phoneInput}
              </span>
            </div>

            <div className="text-center space-y-2">
              <h1 className="text-xl sm:text-2xl font-black text-[#061138]">
                کد پیامک‌شده را بنویسید
              </h1>
              <p className="text-xs font-semibold text-[#64748B]">
                کد ۶ رقمی ارسال‌شده به شماره{' '}
                <span dir="ltr" className="font-mono font-extrabold text-[#061138]">
                  {phoneInput}
                </span>{' '}
                را وارد کنید
              </p>
            </div>

            {/* ۶ خانه ورود کد پیامکی */}
            <div
              dir="ltr"
              className="grid grid-cols-6 gap-2 sm:gap-2.5 max-w-[340px] mx-auto"
            >
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  readOnly={otpVerified}
                  aria-label={`رقم ${idx + 1} کد تایید`}
                  value={digit}
                  onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  style={
                    otpVerified
                      ? { animationDelay: `${idx * 45}ms` }
                      : undefined
                  }
                  className={`h-13 sm:h-14 rounded-2xl border text-center text-lg font-black tabular-nums outline-none transition-all duration-300 ${
                    otpVerified
                      ? 'border-[#10B981] bg-[#ECFDF5] text-[#047857] ring-4 ring-[#10B981]/20 shadow-[0_6px_18px_-4px_rgba(16,185,129,0.28)] animate-timeto-otp-pop'
                      : otpError
                        ? 'border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C] ring-4 ring-[#EF4444]/15'
                        : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#061138] focus:bg-white focus:border-[#0057FF] focus:ring-4 focus:ring-[#0057FF]/15'
                  }`}
                />
              ))}
            </div>

            {otpVerified ? (
              <p className="text-xs font-extrabold text-[#059669] text-center inline-flex items-center justify-center gap-1.5 w-full">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>کد تایید شد، در حال انتقال به مرحله بعد...</span>
              </p>
            ) : otpError ? (
              <p className="text-xs font-bold text-[#EF4444] text-center">
                {otpError}
              </p>
            ) : null}

            <div className="flex items-center justify-center text-xs px-1">
              {otpCountdown > 0 ? (
                <span className="text-[#64748B] font-semibold tabular-nums">
                  {formatCountdown(otpCountdown)} تا ارسال مجدد کد
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const effectivePhone =
                      normalizeIranMobileInput(phoneInput) || onboardingDraft.phone || '';
                    setOtpCountdown(115);
                    if (effectivePhone) {
                      void requestOtpLogin(effectivePhone).catch(() => undefined);
                    }
                  }}
                  className="font-extrabold text-[#0057FF] hover:underline cursor-pointer"
                >
                  ارسال مجدد کد پیامکی
                </button>
              )}
            </div>

            <button
              type="submit"
              data-testid="biz-reg-verify-otp-btn"
              disabled={otpVerified}
              className={`w-full rounded-2xl text-white py-3.5 px-5 text-sm font-black shadow-sm transition-all cursor-pointer ${
                otpVerified
                  ? 'bg-[#10B981]'
                  : 'bg-[#061138] hover:bg-[#0B1E5B]'
              }`}
            >
              {otpVerified ? 'تأیید شد...' : 'تأیید کد'}
            </button>
          </form>
        ) : null}

        {step === 'INTRO' ? (
          <form
            onSubmit={handleCreatePanel}
            className="space-y-5"
            noValidate
            data-testid="biz-reg-step-intro"
          >
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  clearOnboardingProgressStorage();
                  setOtpVerified(false);
                  setOtpDigits(['', '', '', '', '', '']);
                  goToRegisterStep('PHONE');
                }}
                className="inline-flex items-center gap-1 font-extrabold text-[#0057FF] hover:underline cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>تغییر شماره یا شروع مجدد</span>
              </button>
              {phoneInput ? (
                <span dir="ltr" className="font-mono font-bold text-[#64748B]">
                  {phoneInput}
                </span>
              ) : null}
            </div>
            <div className="text-center space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-black text-[#061138]">
                کسب‌وکارتان را معرفی کنید
              </h1>
              <p className="text-xs font-semibold text-[#64748B]">
                اطلاعات پایه برای ساخت صفحه آنلاین و پنل مدیریت شما
              </p>
            </div>

            {introError ? (
              <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]">
                {introError}
              </div>
            ) : null}

            {/* نام و نام خانوادگی */}
            <div className="space-y-1.5">
              <label
                htmlFor="biz-intro-owner"
                className="block text-xs font-extrabold text-[#334155]"
              >
                نام و نام خانوادگی شما
              </label>
              <input
                ref={ownerInputRef}
                id="biz-intro-owner"
                type="text"
                required
                autoComplete="name"
                aria-invalid={Boolean(ownerNameError)}
                placeholder="مثلاً سارا احمدی"
                value={ownerName}
                onChange={(e) => {
                  const val = e.target.value;
                  setOwnerName(val);
                  updateOnboardingDraft({ ownerName: val });
                  if (ownerNameError && isValidFullName(val)) {
                    setOwnerNameError('');
                  }
                  if (introError) setIntroError('');
                }}
                onBlur={() => {
                  if (ownerName.trim() && !isValidFullName(ownerName)) {
                    setOwnerNameError(
                      'لطفاً هر دو بخش نام و نام خانوادگی را با فاصله وارد کنید.'
                    );
                  } else {
                    setOwnerNameError('');
                  }
                }}
                className={`w-full rounded-2xl border px-4 py-3 text-sm font-bold outline-none transition-all ${
                  ownerNameError
                    ? 'border-[#EF4444] bg-[#FEF2F2] text-[#991B1B] focus:bg-white focus:border-[#EF4444] focus:ring-4 focus:ring-[#EF4444]/10'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#061138] focus:bg-white focus:border-[#0057FF] focus:ring-4 focus:ring-[#0057FF]/10'
                }`}
              />
              {ownerNameError ? (
                <p className="text-[11px] font-bold text-[#EF4444]">
                  {ownerNameError}
                </p>
              ) : null}
            </div>

            {/* نوع کسب‌وکار (انتخابگر کپسولی) */}
            <div className="space-y-2">
              <span className="block text-xs font-extrabold text-[#334155]">
                نوع کسب‌وکار
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ONBOARDING_BUSINESS_TYPE_PILLS.map((pill) => {
                  const active = selectedPillId === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => {
                        setSelectedPillId(pill.id);
                        updateOnboardingDraft({
                          businessType: pill.businessType,
                          categorySlug: pill.defaultCategorySlug,
                          teamEnvironment:
                            pill.businessType === BusinessType.IndependentSpecialist
                              ? 'SOLO'
                              : 'TEAM',
                        });
                        saveOnboardingProgressToStorage({
                          phase: 'REGISTER',
                          registerStep: 'INTRO',
                          selectedPillId: pill.id,
                        });
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border ${
                        active
                          ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
                          : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#0057FF] hover:bg-white'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* نام کسب‌وکار */}
            <div className="space-y-1.5">
              <label
                htmlFor="biz-intro-name"
                className="block text-xs font-extrabold text-[#334155]"
              >
                نام کسب‌وکار
              </label>
              <input
                id="biz-intro-name"
                type="text"
                placeholder={
                  selectedPillId === 'INDEPENDENT_SPECIALIST'
                    ? 'مثلاً کلینیک پوست سارا احمدی'
                    : 'مثلاً سالن زیبایی ارکیده'
                }
                value={businessName}
                onChange={(e) => {
                  const val = e.target.value;
                  setBusinessName(val);
                  updateOnboardingDraft({ businessName: val });
                  if (introError) setIntroError('');
                }}
                className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF] focus:ring-4 focus:ring-[#0057FF]/10 transition-all"
              />
            </div>

            {/* آدرس اختصاصی در تایم‌تو */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="biz-intro-slug"
                  className="block text-xs font-extrabold text-[#334155]"
                >
                  آدرس شما در تایم‌تو (پیشنهاد: آیدی اینستاگرام)
                </label>
              </div>
              <div
                dir="ltr"
                className="flex items-center rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] focus-within:bg-white focus-within:border-[#0057FF] focus-within:ring-4 focus-within:ring-[#0057FF]/10 overflow-hidden transition-all"
              >
                <span className="pl-3.5 pr-1.5 py-3 text-xs font-mono font-bold text-[#64748B] select-none shrink-0">
                  timeto24.ir/
                </span>
                <input
                  id="biz-intro-slug"
                  type="text"
                  dir="ltr"
                  placeholder="salonsara"
                  value={slugInput}
                  onChange={(e) => {
                    const cleaned = sanitizeBusinessSlugInput(e.target.value);
                    setSlugTouched(true);
                    setSlugInput(cleaned);
                    updateOnboardingDraft({ slug: cleaned });
                  }}
                  className="w-full py-3 pr-3.5 text-sm font-mono font-extrabold text-[#0057FF] bg-transparent outline-none"
                />
              </div>

              {slugInput.trim().length >= 3 ? (
                slugCheck.isAvailable ? (
                  <p className="text-[11px] font-bold text-[#059669] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      آدرس <strong dir="ltr">timeto24.ir/{slugCheck.normalizedSlug}</strong> آزاد است
                    </span>
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#B45309] bg-[#FFFBEB] px-3 py-1.5 rounded-xl border border-[#FDE68A]">
                    <span>این آدرس قبلاً ثبت شده؛ پیشنهاد آزاد:</span>
                    {slugCheck.suggestion ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSlugTouched(true);
                          setSlugInput(slugCheck.suggestion!);
                          updateOnboardingDraft({ slug: slugCheck.suggestion! });
                        }}
                        className="font-mono font-black text-[#0057FF] underline cursor-pointer"
                      >
                        {slugCheck.suggestion}
                      </button>
                    ) : null}
                  </div>
                )
              ) : null}
            </div>

            {/* آکاردئون کد معرف */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setReferralOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#061138] cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>کد معرف دارید؟ (۵۰٪ تخفیف اولین پلن)</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    referralOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {referralOpen ? (
                <div className="mt-2 space-y-2">
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="TM-482190 یا کد ۶ رقمی"
                    value={referralCode}
                    onChange={(e) => {
                      const val = normalizeReferralCodeInput(e.target.value);
                      setReferralCode(val);
                      updateOnboardingDraft({ referralCode: val || undefined });
                      if (val) {
                        savePendingReferralCodeToStorage(val);
                      } else {
                        clearPendingReferralCodeFromStorage();
                      }
                    }}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-mono font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF]"
                  />
                  {referralCheck ? (
                    referralCheck.valid && referralCheck.owner ? (
                      <p
                        data-testid="register-referral-valid"
                        className="text-[11px] font-bold text-[#059669] bg-[#ECFDF5] border border-[#BBF7D0] rounded-xl px-3 py-2 flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          کد معتبر · معرف: <strong>{referralCheck.owner.referrerName}</strong> · اولین پکیج ماهانه شما نیم‌بها (۵۰٪ تخفیف) محاسبه می‌شود.
                        </span>
                      </p>
                    ) : (
                      <p className="text-[11px] font-bold text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
                        {referralCheck.error}
                      </p>
                    )
                  ) : null}
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              data-testid="biz-reg-create-panel-btn"
              className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] disabled:opacity-60 text-white py-3.5 px-5 text-sm font-black shadow-sm transition-all cursor-pointer"
            >
              {isSubmitting ? 'در حال ساخت پنل...' : 'ساخت پنل من'}
            </button>
          </form>
        ) : null}
      </div>

      {/* بخش پایینی: لینک‌های کمکی ورود مشتری و ورود به پنل */}
      <div className="w-full max-w-[430px] mx-auto pt-4 border-t border-[#F1F5F9] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
        <div className="flex items-center gap-1.5">
          <span>می‌خوای نوبت بگیری؟</span>
          <Link
            to="/login"
            className="font-extrabold text-[#0057FF] hover:underline"
          >
            ورود مشتری
          </Link>
        </div>
        <div className="flex items-center gap-1.5">
          <span>قبلاً ثبت‌نام کرده‌اید؟</span>
          <button
            type="button"
            onClick={() => navigate('/login?mode=login&redirect=%2Fapp')}
            className="font-extrabold text-[#061138] hover:text-[#0057FF] cursor-pointer underline"
          >
            ورود به پنل
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * ۲. ویزارد تک‌ستونه ۶ مرحله‌ای راه‌اندازی پنل + صفحه خوش‌آمدگویی و جشن آنلاین شدن (/business/onboarding)
 */
type OnboardingWizardStage = WizardStageId;

const WIZARD_STEP_META: Record<
  Exclude<OnboardingWizardStage, 'WELCOME' | 'CELEBRATION'>,
  { headerTitle: string }
> = {
  STEP_1_ENVIRONMENT: { headerTitle: 'چه محیطی میخوای؟' },
  STEP_2_SERVICES: { headerTitle: 'چه خدماتی؟' },
  STEP_TEAM_STAFF: { headerTitle: 'تیم و متخصصان' },
  STEP_4_HOURS: { headerTitle: 'ساعت کاری' },
  STEP_5_RULES: { headerTitle: 'قواعد رزرو' },
  STEP_6_PROFILE: { headerTitle: 'تکمیل پروفایل' },
};

const getWizardStepNum = (
  currentStage: Exclude<OnboardingWizardStage, 'WELCOME' | 'CELEBRATION'>,
  isTeamMode: boolean
): number => {
  switch (currentStage) {
    case 'STEP_1_ENVIRONMENT':
      return 1;
    case 'STEP_2_SERVICES':
      return 2;
    case 'STEP_TEAM_STAFF':
      return 3;
    case 'STEP_4_HOURS':
      return isTeamMode ? 4 : 3;
    case 'STEP_5_RULES':
      return isTeamMode ? 5 : 4;
    case 'STEP_6_PROFILE':
      return isTeamMode ? 6 : 5;
  }
};

export const BusinessOnboardingStepPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    dataMode,
    authUser,
    isLoadingInitialData,
    businesses,
    currentBusiness,
    onboardingDraft,
    updateOnboardingDraft,
    submitBusinessOnboarding,
    showToast,
  } = usePrototypeData();

  const completedInThisSessionRef = useRef(false);
  const isFinishingWizardRef = useRef(false);
  const [isFinishingWizard, setIsFinishingWizard] = useState(false);
  const isBusinessAlreadyCompleted = useMemo(
    () =>
      hasPassedBusinessOnboarding(currentBusiness) ||
      (Boolean(authUser) &&
        businesses.some(
          (b) =>
            doesBusinessBelongToUser(b, authUser!) &&
            hasPassedBusinessOnboarding(b)
        )),
    [currentBusiness, businesses, authUser]
  );

  const [stage, setStage] = useState<OnboardingWizardStage>(() => {
    const stageFromQuery = queryParamToWizardStage(searchParams.get('stage'));
    if (stageFromQuery) return stageFromQuery;
    const saved = readOnboardingProgressFromStorage();
    if (saved?.phase === 'ONBOARDING' && saved.wizardStage) {
      return saved.wizardStage;
    }
    return 'WELCOME';
  });

  const pushedStageHistoryRef = useRef<OnboardingWizardStage[]>([stage]);
  const hasSyncedInitialWizardUrlRef = useRef(false);
  const isTeamMode = (onboardingDraft.teamEnvironment || 'SOLO') === 'TEAM';
  const totalWizardSteps = isTeamMode ? 6 : 5;

  const getWizardStageOrder = (s: OnboardingWizardStage): number => {
    switch (s) {
      case 'WELCOME':
        return 0;
      case 'STEP_1_ENVIRONMENT':
        return 1;
      case 'STEP_2_SERVICES':
        return 2;
      case 'STEP_TEAM_STAFF':
        return 3;
      case 'STEP_4_HOURS':
        return 4;
      case 'STEP_5_RULES':
        return 5;
      case 'STEP_6_PROFILE':
        return 6;
      case 'CELEBRATION':
        return 7;
    }
  };

  const goToWizardStage = (
    nextStage: OnboardingWizardStage,
    options?: { replaceHistory?: boolean }
  ) => {
    if (nextStage === stage) return;
    const isBackward =
      getWizardStageOrder(nextStage) < getWizardStageOrder(stage);

    if (isBackward && !options?.replaceHistory) {
      const backDelta = computeOnboardingHistoryBackDelta(
        pushedStageHistoryRef.current,
        nextStage
      );
      if (backDelta !== null) {
        pushedStageHistoryRef.current = pushedStageHistoryRef.current.slice(
          0,
          pushedStageHistoryRef.current.length + backDelta
        );
        setStage(nextStage);
        navigate(backDelta);
        try {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
          // ignore
        }
        return;
      }
    }

    setStage(nextStage);
    const shouldReplace =
      Boolean(options?.replaceHistory) ||
      nextStage === 'CELEBRATION' ||
      isBackward;
    if (shouldReplace) {
      const stack = pushedStageHistoryRef.current;
      pushedStageHistoryRef.current =
        stack.length > 0 ? [...stack.slice(0, -1), nextStage] : [nextStage];
    } else {
      pushedStageHistoryRef.current = [
        ...pushedStageHistoryRef.current,
        nextStage,
      ];
    }
    const nextParams = new URLSearchParams(searchParams);
    const qVal = wizardStageToQueryParam(nextStage);
    if (qVal) {
      nextParams.set('stage', qVal);
    } else {
      nextParams.delete('stage');
    }
    setSearchParams(nextParams, { replace: shouldReplace });
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore
    }
  };

  // اگر صاحب کسب‌وکار قبلاً مراحل را کامل کرده باشد (مثلاً پس از کلیک روی مشاهده صفحه یا زدن دکمه بک)،
  // هرگز دوباره به ویزارد راه‌اندازی برنمی‌گردد و مستقیم وارد پیشخوان (/app) می‌شود.
  // نکته حیاتی: شرط ریدایرکت باید دقیقاً با گارد RequireBusinessOwner (isBusinessOnboardingComplete) هم‌خوان باشد
  // تا هیچ‌گاه لوپ رفت‌وبرگشتی بین /app و /business/onboarding ایجاد نشود.
  const shouldRedirectCompletedOwnerToApp =
    !isLoadingInitialData &&
    !completedInThisSessionRef.current &&
    !isFinishingWizard &&
    isBusinessAlreadyCompleted;

  useEffect(() => {
    if (shouldRedirectCompletedOwnerToApp) {
      clearOnboardingProgressStorage();
      navigate('/app', { replace: true });
    }
  }, [shouldRedirectCompletedOwnerToApp, navigate]);

  // پیش‌بارگذاری بی‌صدا چانک پیشخوان کسب‌وکار روی صفحه جشن تا کلیک روی «متوجه شدم» آنی و بدون چشمک باشد
  useEffect(() => {
    if (stage === 'CELEBRATION') {
      void import('../business-panel/BusinessPanelPages').catch(() => {});
    }
  }, [stage]);

  // همگام‌سازی مراحل ویزارد با دکمه بک/جلو مرورگر گوشی
  const rawWizardStageParam = searchParams.get('stage');
  useEffect(() => {
    if (shouldRedirectCompletedOwnerToApp) return;

    if (!hasSyncedInitialWizardUrlRef.current) {
      hasSyncedInitialWizardUrlRef.current = true;
      if (!rawWizardStageParam && stage !== 'WELCOME') {
        const nextParams = new URLSearchParams(searchParams);
        const qVal = wizardStageToQueryParam(stage);
        if (qVal) {
          nextParams.set('stage', qVal);
          setSearchParams(nextParams, { replace: true });
        }
        return;
      }
    }

    const fromQuery = queryParamToWizardStage(rawWizardStageParam) ?? 'WELCOME';

    // اگر کسب‌وکار در همین نشست تکمیل شده و روی صفحه جشن هستیم و کاربر دکمه بک گوشی را زد، مستقیم وارد پیشخوان شود
    if (
      completedInThisSessionRef.current &&
      stage === 'CELEBRATION' &&
      fromQuery !== 'CELEBRATION'
    ) {
      saveOnboardingProgressToStorage({
        phase: 'COMPLETED',
        wizardStage: 'CELEBRATION',
        phone:
          authUser?.phone ||
          onboardingDraft.phone ||
          currentBusiness?.ownerPhone ||
          undefined,
      });
      navigate('/app', { replace: true });
      return;
    }

    if (fromQuery !== stage) {
      if (fromQuery === 'STEP_TEAM_STAFF' && !isTeamMode) {
        setStage('STEP_2_SERVICES');
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('stage', 'step2');
        setSearchParams(nextParams, { replace: true });
        return;
      }
      if (
        fromQuery === 'CELEBRATION' &&
        !completedInThisSessionRef.current &&
        !isBusinessAlreadyCompleted
      ) {
        setStage('STEP_6_PROFILE');
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('stage', 'step6');
        setSearchParams(nextParams, { replace: true });
        return;
      }
      setStage(fromQuery);
      pushedStageHistoryRef.current = reconcileOnboardingHistoryStack(
        pushedStageHistoryRef.current,
        fromQuery
      );
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // ignore
      }
    }
  }, [rawWizardStageParam, shouldRedirectCompletedOwnerToApp]);

  // اگر کاربر در حالت تک‌نفره قرار گرفت، به مرحله مجاز هدایت شود
  useEffect(() => {
    if (shouldRedirectCompletedOwnerToApp || stage === 'CELEBRATION') {
      return;
    }
    if (stage === 'STEP_TEAM_STAFF' && !isTeamMode) {
      goToWizardStage('STEP_2_SERVICES', { replaceHistory: true });
    }
  }, [
    stage,
    isTeamMode,
    shouldRedirectCompletedOwnerToApp,
  ]);

  // ذخیره خودکار مرحله فعلی ویزارد برای ادامه مسیر در مراجعات بعدی (بدون بازنویسی وضعیت COMPLETED)
  useEffect(() => {
    if (shouldRedirectCompletedOwnerToApp) return;
    if (stage === 'CELEBRATION' || completedInThisSessionRef.current) {
      saveOnboardingProgressToStorage({
        phase: 'COMPLETED',
        wizardStage: 'CELEBRATION',
        phone: onboardingDraft.phone || currentBusiness?.ownerPhone || undefined,
      });
      return;
    }
    saveOnboardingProgressToStorage({
      phase: 'ONBOARDING',
      wizardStage: stage,
      phone: onboardingDraft.phone || currentBusiness?.ownerPhone || undefined,
    });
  }, [
    stage,
    shouldRedirectCompletedOwnerToApp,
    onboardingDraft.phone,
    currentBusiness?.ownerPhone,
  ]);

  // همگام‌سازی اولیه پیش‌نویس با کسب‌وکار فعلی در صورت وجود
  useEffect(() => {
    if (currentBusiness && !currentBusiness.isSampleShowcase) {
      const patch: Partial<typeof onboardingDraft> = {};
      if (!onboardingDraft.businessName && currentBusiness.name) {
        patch.businessName = currentBusiness.name;
      }
      if (!onboardingDraft.slug && currentBusiness.slug) {
        patch.slug = currentBusiness.slug;
      }
      if (!onboardingDraft.ownerName && currentBusiness.ownerName) {
        patch.ownerName = currentBusiness.ownerName;
      }
      if (!onboardingDraft.phone && currentBusiness.ownerPhone) {
        patch.phone = currentBusiness.ownerPhone;
      }
      if (
        !onboardingDraft.bankShebaNumber &&
        currentBusiness.bankShebaNumber
      ) {
        patch.bankShebaNumber = currentBusiness.bankShebaNumber;
      }
      if (
        !onboardingDraft.bankCardNumber &&
        currentBusiness.bankCardNumber
      ) {
        patch.bankCardNumber = currentBusiness.bankCardNumber;
      }
      if (
        !onboardingDraft.bankAccountHolder &&
        currentBusiness.bankAccountHolder
      ) {
        patch.bankAccountHolder = currentBusiness.bankAccountHolder;
      }
      if (Object.keys(patch).length > 0) {
        updateOnboardingDraft(patch);
      }
    }
  }, [
    currentBusiness,
    onboardingDraft.bankAccountHolder,
    onboardingDraft.bankCardNumber,
    onboardingDraft.bankShebaNumber,
    onboardingDraft.businessName,
    onboardingDraft.ownerName,
    onboardingDraft.phone,
    onboardingDraft.slug,
    updateOnboardingDraft,
  ]);

  // استیت مرحله ۲ (پنل باز و بسته شونده خدمات انتخاب‌شده، دراور زیردسته‌ها و ویرایشگر خدمت)
  const [selectedServicesPanelOpen, setSelectedServicesPanelOpen] = useState(true);
  const [servicesValidationError, setServicesValidationError] = useState(false);
  const [activeCategoryDrawer, setActiveCategoryDrawer] =
    useState<OnboardingServiceCategoryGroup | null>(null);

  useEffect(() => {
    if (onboardingDraft.services.length > 0 && servicesValidationError) {
      setServicesValidationError(false);
    }
  }, [onboardingDraft.services.length, servicesValidationError]);
  const [serviceEditorState, setServiceEditorState] = useState<
    | {
        mode: 'ADD' | 'EDIT';
        serviceId?: string;
        categoryTitle: string;
        categorySlug: string;
      }
    | null
  >(null);
  const [editorTitle, setEditorTitle] = useState('');
  const [editorPricingType, setEditorPricingType] = useState<
    'FIXED' | 'RANGE' | 'STARTING_FROM'
  >('FIXED');
  const [editorPrice, setEditorPrice] = useState('450,000');
  const [editorMaxPrice, setEditorMaxPrice] = useState('');
  const [editorDuration, setEditorDuration] = useState('45');
  const [editorAddons, setEditorAddons] = useState<ServiceAddonItem[]>([]);
  const [editorAddonTitle, setEditorAddonTitle] = useState('');
  const [editorAddonPrice, setEditorAddonPrice] = useState('');
  const [editorAddonDuration, setEditorAddonDuration] = useState('');
  const [editorDescription, setEditorDescription] = useState('');
  const [editorExtraOpen, setEditorExtraOpen] = useState(false);
  const [editorError, setEditorError] = useState('');

  // استیت مرحله تیم و متخصصان (فقط برای کسب‌وکارهای تیمی)
  const [teamEditorState, setTeamEditorState] = useState<{
    mode: 'ADD' | 'EDIT';
    staffId?: string;
  } | null>(null);
  const [teamMemberKind, setTeamMemberKind] = useState<
    'INTERNAL' | 'AFFILIATED_INVITE'
  >('INTERNAL');
  const [teamMemberName, setTeamMemberName] = useState('');
  const [teamMemberRole, setTeamMemberRole] = useState('');
  const [teamMemberPhone, setTeamMemberPhone] = useState('');
  const [teamMemberSpecialties, setTeamMemberSpecialties] = useState<string[]>(
    []
  );
  const [teamMemberSettlement, setTeamMemberSettlement] = useState<
    'INDEPENDENT_PAYOUT' | 'HOST_SALON_PAYOUT'
  >('INDEPENDENT_PAYOUT');
  const [teamMemberCommission, setTeamMemberCommission] = useState<number>(20);
  const [teamEditorError, setTeamEditorError] = useState('');
  const [teamGuideOpen, setTeamGuideOpen] = useState(false);
  const [selectedTeamCandidate, setSelectedTeamCandidate] =
    useState<SpecialistLookupCandidate | null>(null);
  const [remoteTeamSuggestions, setRemoteTeamSuggestions] = useState<
    SpecialistLookupCandidate[]
  >([]);
  const [isSearchingTeamCandidate, setIsSearchingTeamCandidate] =
    useState(false);
  const lastAutoMatchedTeamPhoneRef = useRef<string>('');

  // استیت مرحله ۵ (ورودی دلخواه قواعد رزرو و اعتبارسنجی حساب بانکی)
  const [customNoticeInputOpen, setCustomNoticeInputOpen] = useState(false);
  const [customFutureDaysOpen, setCustomFutureDaysOpen] = useState(false);
  const [customCancelHoursOpen, setCustomCancelHoursOpen] = useState(false);
  const [bankValidationAttempted, setBankValidationAttempted] = useState(false);

  // استیت مرحله ۶ (شیت انتخاب کاور و پروفایل + ویرایشگر کادر)
  const [mediaSheetMode, setMediaSheetMode] = useState<'COVER' | 'AVATAR' | null>(
    null
  );
  const [rawCoverSourceUrl, setRawCoverSourceUrl] = useState<string>('');
  const [rawAvatarSourceUrl, setRawAvatarSourceUrl] = useState<string>('');
  const [coverZoom, setCoverZoom] = useState<number>(1);
  const [coverPan, setCoverPan] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [avatarZoom, setAvatarZoom] = useState<number>(1);
  const [avatarPan, setAvatarPan] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [cropEditorState, setCropEditorState] = useState<{
    target: 'COVER' | 'AVATAR';
    imageSrc: string;
  } | null>(null);
  const [profileMediaValidationAttempted, setProfileMediaValidationAttempted] =
    useState(false);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedProvince, setSelectedProvince] = useState<string>(
    () => findIranCityEntry(onboardingDraft.city || 'اصفهان')?.province || 'اصفهان'
  );
  const [customCityMode, setCustomCityMode] = useState<boolean>(() => {
    const cityVal = (onboardingDraft.city || '').trim();
    if (!cityVal) return false;
    return !findIranCityEntry(cityVal);
  });

  useEffect(() => {
    if (customCityMode) return;
    const cityVal = (onboardingDraft.city || '').trim();
    if (!cityVal) return;
    const entry = findIranCityEntry(cityVal);
    if (entry) {
      setSelectedProvince(entry.province);
    }
  }, [onboardingDraft.city, customCityMode]);

  const activeProvinceCities = useMemo(() => {
    return (
      IRAN_PROVINCES_GROUPED.find((g) => g.province === selectedProvince)
        ?.cities || IRAN_PROVINCES_GROUPED[0].cities
    );
  }, [selectedProvince]);

  const selectedServiceTitlesSet = useMemo(
    () => new Set(onboardingDraft.services.map((s) => s.title.trim())),
    [onboardingDraft.services]
  );

  const formatDraftServicePrice = (srv: {
    priceToman: number;
    pricingType?: 'FIXED' | 'RANGE' | 'STARTING_FROM';
    maxPriceToman?: number;
  }) => {
    if (srv.pricingType === 'RANGE' && srv.maxPriceToman) {
      return `${formatPriceToman(srv.priceToman)} تا ${formatPriceToman(srv.maxPriceToman)}`;
    }
    if (srv.pricingType === 'STARTING_FROM') {
      return `از ${formatPriceToman(srv.priceToman)}`;
    }
    return formatPriceToman(srv.priceToman);
  };

  const handleToggleSubService = (item: OnboardingSubServiceTemplate) => {
    const exists = selectedServiceTitlesSet.has(item.title.trim());
    if (exists) {
      updateOnboardingDraft({
        services: onboardingDraft.services.filter(
          (s) => s.title.trim() !== item.title.trim()
        ),
      });
    } else {
      updateOnboardingDraft({
        services: [
          ...onboardingDraft.services,
          {
            id: `onb-srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: item.title,
            category: item.categoryTitle,
            categorySlug: item.categorySlug,
            durationMinutes: item.durationMinutes,
            priceToman: item.priceToman,
            pricingType: 'FIXED',
            addons: item.addons,
          },
        ],
      });
      setSelectedServicesPanelOpen(true);
    }
  };

  const handleRemoveDraftService = (serviceId: string) => {
    updateOnboardingDraft({
      services: onboardingDraft.services.filter((s) => s.id !== serviceId),
    });
    showToast('خدمت از لیست انتخاب‌شده حذف شد.', 'info');
  };

  const openAddServiceEditor = (categoryTitle: string, categorySlug: string) => {
    setEditorTitle('');
    setEditorPricingType('FIXED');
    setEditorPrice('450,000');
    setEditorMaxPrice('');
    setEditorDuration('45');
    setEditorAddons([]);
    setEditorAddonTitle('');
    setEditorAddonPrice('');
    setEditorAddonDuration('');
    setEditorDescription('');
    setEditorExtraOpen(false);
    setEditorError('');
    setServiceEditorState({
      mode: 'ADD',
      categoryTitle,
      categorySlug,
    });
  };

  const openEditServiceEditor = (
    service: (typeof onboardingDraft.services)[number]
  ) => {
    setEditorTitle(service.title);
    setEditorPricingType(service.pricingType || 'FIXED');
    setEditorPrice(formatNumericInputWithCommas(String(service.priceToman || 0)));
    setEditorMaxPrice(
      service.maxPriceToman
        ? formatNumericInputWithCommas(String(service.maxPriceToman))
        : ''
    );
    setEditorDuration(String(service.durationMinutes || 45));
    setEditorAddons(service.addons ? [...service.addons] : []);
    setEditorAddonTitle('');
    setEditorAddonPrice('');
    setEditorAddonDuration('');
    setEditorDescription(service.description || '');
    setEditorExtraOpen(
      Boolean(
        (service.addons && service.addons.length > 0) ||
          (service.description && service.description.trim())
      )
    );
    setEditorError('');
    setServiceEditorState({
      mode: 'EDIT',
      serviceId: service.id,
      categoryTitle: service.category,
      categorySlug: service.categorySlug || onboardingDraft.categorySlug,
    });
  };

  const handleAddEditorAddon = () => {
    const cleanTitle = editorAddonTitle.trim();
    const addonPrice = parseNumericInput(editorAddonPrice);
    const addonDur = parseNumericInput(editorAddonDuration);
    if (!cleanTitle) {
      setEditorError('عنوان خدمت جانبی را بنویسید.');
      return;
    }
    setEditorError('');
    setEditorAddons((prev) => [
      ...prev,
      {
        id: `onb-ad-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: cleanTitle,
        priceToman: addonPrice > 0 ? addonPrice : 0,
        durationMinutes: addonDur > 0 ? addonDur : undefined,
      },
    ]);
    setEditorAddonTitle('');
    setEditorAddonPrice('');
    setEditorAddonDuration('');
  };

  const handleSaveServiceEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceEditorState) return;
    const cleanTitle = editorTitle.trim();
    if (!cleanTitle) {
      setEditorError('لطفاً عنوان خدمت را وارد کنید.');
      return;
    }
    const basePrice = parseNumericInput(editorPrice);
    if (!basePrice || basePrice < 1000) {
      setEditorError('لطفاً مبلغ تعرفه معتبر (به تومان) وارد کنید.');
      return;
    }
    const durationMins = parseNumericInput(editorDuration);
    if (!durationMins || durationMins < 5) {
      setEditorError('لطفاً مدت زمان خدمت (حداقل ۵ دقیقه) را وارد کنید.');
      return;
    }
    const maxPrice =
      editorPricingType === 'RANGE'
        ? parseNumericInput(editorMaxPrice) || basePrice + 200000
        : undefined;

    if (
      serviceEditorState.mode === 'EDIT' &&
      serviceEditorState.serviceId
    ) {
      updateOnboardingDraft({
        services: onboardingDraft.services.map((s) =>
          s.id === serviceEditorState.serviceId
            ? {
                ...s,
                title: cleanTitle,
                priceToman: basePrice,
                pricingType: editorPricingType,
                maxPriceToman: maxPrice,
                durationMinutes: durationMins,
                addons: editorAddons.length > 0 ? editorAddons : undefined,
                description: editorDescription.trim() || undefined,
              }
            : s
        ),
      });
      showToast('تغییرات خدمت ذخیره شد.');
    } else {
      updateOnboardingDraft({
        services: [
          ...onboardingDraft.services,
          {
            id: `onb-custom-${Date.now()}`,
            title: cleanTitle,
            category: serviceEditorState.categoryTitle,
            categorySlug: serviceEditorState.categorySlug,
            durationMinutes: durationMins,
            priceToman: basePrice,
            pricingType: editorPricingType,
            maxPriceToman: maxPrice,
            addons: editorAddons.length > 0 ? editorAddons : undefined,
            description: editorDescription.trim() || undefined,
          },
        ],
      });
      setSelectedServicesPanelOpen(true);
      showToast('خدمت جدید به لیست خدمات فعال اضافه شد.');
    }
    setServiceEditorState(null);
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'COVER' | 'AVATAR'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimizedSource = await resizeImageFileToDataUrl(file, 1600, 0.9);
      if (target === 'COVER') {
        setRawCoverSourceUrl(optimizedSource);
        setCoverZoom(1);
        setCoverPan({ x: 0, y: 0 });
      } else {
        setRawAvatarSourceUrl(optimizedSource);
        setAvatarZoom(1);
        setAvatarPan({ x: 0, y: 0 });
      }
      setMediaSheetMode(null);
      setCropEditorState({ target, imageSrc: optimizedSource });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'خطا در بارگذاری تصویر انتخابی.',
        'warning'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleOpenMediaCropEditor = (target: 'COVER' | 'AVATAR') => {
    const src =
      target === 'COVER'
        ? rawCoverSourceUrl || onboardingDraft.coverUrl || ''
        : rawAvatarSourceUrl || onboardingDraft.avatarUrl || '';
    if (!src) return;
    setMediaSheetMode(null);
    setCropEditorState({ target, imageSrc: src });
  };

  const teamSpecialtyOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const srv of onboardingDraft.services) {
      const slug = (srv.categorySlug || '').trim();
      const title = (srv.category || '').trim();
      if (slug && title && !map.has(slug)) {
        map.set(slug, title);
      }
    }
    for (const cat of ONBOARDING_SERVICE_CATEGORIES) {
      if (!map.has(cat.categorySlug)) {
        map.set(cat.categorySlug, cat.title);
      }
      if (map.size >= 8) break;
    }
    return Array.from(map.entries()).map(([slug, title]) => ({ slug, title }));
  }, [onboardingDraft.services]);

  const normalizedTeamLookupPhone = useMemo(() => {
    if (!teamMemberPhone.trim()) return '';
    return normalizeIranMobileInput(teamMemberPhone);
  }, [teamMemberPhone]);

  const effectiveTeamLookupQuery = useMemo(() => {
    const cleanDigits = toEnglishDigitsClient(teamMemberPhone).replace(
      /\D/g,
      ''
    );
    if (teamMemberKind === 'AFFILIATED_INVITE' && cleanDigits.length >= 4) {
      return /^09\d{9}$/.test(normalizedTeamLookupPhone)
        ? normalizedTeamLookupPhone
        : cleanDigits;
    }
    const cleanName = teamMemberName.trim();
    if (cleanName.length >= 2) return cleanName;
    return '';
  }, [
    teamMemberPhone,
    teamMemberKind,
    normalizedTeamLookupPhone,
    teamMemberName,
  ]);

  const localTeamLookupResults = useMemo(() => {
    if (!teamEditorState || effectiveTeamLookupQuery.length < 2) return [];
    return searchRegisteredSpecialists(businesses, effectiveTeamLookupQuery, {
      excludeBusinessId: currentBusiness?.id,
    });
  }, [
    teamEditorState,
    businesses,
    effectiveTeamLookupQuery,
    currentBusiness?.id,
  ]);

  useEffect(() => {
    if (
      !teamEditorState ||
      dataMode !== 'real' ||
      effectiveTeamLookupQuery.length < 2
    ) {
      setRemoteTeamSuggestions([]);
      setIsSearchingTeamCandidate(false);
      return;
    }
    let cancelled = false;
    setIsSearchingTeamCandidate(true);
    const timer = window.setTimeout(() => {
      void realApiClient
        .lookupSpecialists(effectiveTeamLookupQuery, currentBusiness?.id)
        .then((res) => {
          if (cancelled) return;
          setRemoteTeamSuggestions(Array.isArray(res.items) ? res.items : []);
        })
        .catch(() => {
          if (!cancelled) setRemoteTeamSuggestions([]);
        })
        .finally(() => {
          if (!cancelled) setIsSearchingTeamCandidate(false);
        });
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    teamEditorState,
    dataMode,
    effectiveTeamLookupQuery,
    currentBusiness?.id,
  ]);

  const teamLookupSuggestions = useMemo(() => {
    const map = new Map<string, SpecialistLookupCandidate>();
    for (const item of remoteTeamSuggestions) {
      map.set(item.businessId, item);
    }
    for (const item of localTeamLookupResults) {
      if (!map.has(item.businessId)) {
        map.set(item.businessId, item);
      }
    }
    return Array.from(map.values()).slice(0, 4);
  }, [remoteTeamSuggestions, localTeamLookupResults]);

  const applyTeamLookupCandidate = (candidate: SpecialistLookupCandidate) => {
    setSelectedTeamCandidate(candidate);
    setTeamMemberKind('AFFILIATED_INVITE');
    setTeamMemberName(candidate.displayName);
    if (candidate.roleTitle) {
      setTeamMemberRole(candidate.roleTitle);
    }
    if (candidate.matchedPhone && /^09\d{9}$/.test(candidate.matchedPhone)) {
      setTeamMemberPhone(candidate.matchedPhone);
      lastAutoMatchedTeamPhoneRef.current = candidate.matchedPhone;
    }
    const availableSlugs = new Set(teamSpecialtyOptions.map((opt) => opt.slug));
    const overlapping = candidate.categorySlugs.filter((slug) =>
      availableSlugs.has(slug)
    );
    if (overlapping.length > 0) {
      setTeamMemberSpecialties(overlapping);
    }
    setTeamEditorError('');
  };

  useEffect(() => {
    if (!teamEditorState || teamMemberKind !== 'AFFILIATED_INVITE') return;
    if (!/^09\d{9}$/.test(normalizedTeamLookupPhone)) {
      lastAutoMatchedTeamPhoneRef.current = '';
      return;
    }
    if (lastAutoMatchedTeamPhoneRef.current === normalizedTeamLookupPhone) {
      return;
    }
    const exactRemote = teamLookupSuggestions.find(
      (c) => c.matchedPhone === normalizedTeamLookupPhone
    );
    if (exactRemote) {
      lastAutoMatchedTeamPhoneRef.current = normalizedTeamLookupPhone;
      applyTeamLookupCandidate(exactRemote);
      return;
    }
    const exactLocal = findRegisteredSpecialistByPhone(
      businesses,
      normalizedTeamLookupPhone,
      currentBusiness?.id
    );
    if (exactLocal) {
      lastAutoMatchedTeamPhoneRef.current = normalizedTeamLookupPhone;
      applyTeamLookupCandidate({
        businessId: exactLocal.id,
        slug: exactLocal.slug,
        displayName: (exactLocal.ownerName || exactLocal.name || '').trim(),
        businessName: exactLocal.name,
        roleTitle: exactLocal.typeLabel || 'متخصص زیبایی',
        city: exactLocal.city,
        avatarUrl: exactLocal.avatarUrl,
        maskedPhone: toPersianDigits(
          `${normalizedTeamLookupPhone.slice(0, 4)}***${normalizedTeamLookupPhone.slice(7)}`
        ),
        matchedPhone: normalizedTeamLookupPhone,
        isIndependentProfile: exactLocal.type === 'INDEPENDENT_SPECIALIST',
        categorySlugs: exactLocal.categorySlugs || [],
        servicesCount: 0,
      });
    }
  }, [
    teamEditorState,
    teamMemberKind,
    normalizedTeamLookupPhone,
    teamLookupSuggestions,
    businesses,
    currentBusiness?.id,
  ]);

  const openAddTeamMemberModal = (kind: 'INTERNAL' | 'AFFILIATED_INVITE') => {
    setTeamMemberKind(kind);
    setTeamMemberName('');
    setTeamMemberRole('');
    setTeamMemberPhone('');
    setTeamMemberSpecialties(
      teamSpecialtyOptions[0] ? [teamSpecialtyOptions[0].slug] : []
    );
    setTeamMemberSettlement('INDEPENDENT_PAYOUT');
    setTeamMemberCommission(20);
    setTeamEditorError('');
    setSelectedTeamCandidate(null);
    setRemoteTeamSuggestions([]);
    lastAutoMatchedTeamPhoneRef.current = '';
    setTeamEditorState({ mode: 'ADD' });
  };

  const openEditTeamMemberModal = (
    member: (typeof onboardingDraft.staff)[number]
  ) => {
    setTeamMemberKind(member.staffKind || 'INTERNAL');
    setTeamMemberName(member.fullName);
    setTeamMemberRole(member.roleTitle);
    setTeamMemberPhone(member.phone || '');
    setTeamMemberSpecialties(member.specialtySlugs || []);
    setTeamMemberSettlement(
      member.settlementMode || 'INDEPENDENT_PAYOUT'
    );
    setTeamMemberCommission(member.commissionPercent || 20);
    setTeamEditorError('');
    setSelectedTeamCandidate(null);
    setRemoteTeamSuggestions([]);
    lastAutoMatchedTeamPhoneRef.current = '';
    setTeamEditorState({ mode: 'EDIT', staffId: member.id });
  };

  const handleToggleTeamSpecialty = (slug: string, title: string) => {
    setTeamMemberSpecialties((prev) => {
      const exists = prev.includes(slug);
      const next = exists ? prev.filter((item) => item !== slug) : [...prev, slug];
      if (!exists && !teamMemberRole.trim()) {
        setTeamMemberRole(`متخصص ${title}`);
      }
      return next;
    });
  };

  const handleRemoveTeamMember = (staffId: string) => {
    updateOnboardingDraft({
      staff: onboardingDraft.staff.filter((item) => item.id !== staffId),
    });
    showToast('عضو تیم از لیست حذف شد.', 'info');
  };

  const handleSaveTeamMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamEditorState) return;
    const cleanName = normalizeFullName(teamMemberName);
    if (!isValidFullName(cleanName)) {
      setTeamEditorError('لطفاً نام و نام خانوادگی معتبر همکار را وارد کنید.');
      return;
    }

    const firstSpecialtyTitle = teamSpecialtyOptions.find((opt) =>
      teamMemberSpecialties.includes(opt.slug)
    )?.title;
    const resolvedRole =
      teamMemberRole.trim() ||
      (firstSpecialtyTitle ? `متخصص ${firstSpecialtyTitle}` : 'متخصص مجموعه');

    let normalizedPhone: string | undefined;
    if (teamMemberKind === 'AFFILIATED_INVITE') {
      normalizedPhone = normalizeIranMobileInput(teamMemberPhone);
      if (!isValidIranMobile(normalizedPhone)) {
        setTeamEditorError(
          'برای ارسال دعوت‌نامه، شماره موبایل معتبر متخصص (با ۰۹) را وارد کنید.'
        );
        return;
      }
      const duplicateInvite = onboardingDraft.staff.some(
        (item) =>
          item.id !== teamEditorState.staffId &&
          item.phone &&
          normalizeIranMobileInput(item.phone) === normalizedPhone
      );
      if (duplicateInvite) {
        setTeamEditorError('این شماره موبایل قبلاً در لیست تیم ثبت شده است.');
        return;
      }
    }

    const nextMember: (typeof onboardingDraft.staff)[number] = {
      id:
        teamEditorState.mode === 'EDIT' && teamEditorState.staffId
          ? teamEditorState.staffId
          : `onb-staff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fullName: cleanName,
      roleTitle: resolvedRole,
      staffKind: teamMemberKind,
      phone: normalizedPhone,
      specialtySlugs:
        teamMemberSpecialties.length > 0 ? teamMemberSpecialties : undefined,
      settlementMode:
        teamMemberKind === 'AFFILIATED_INVITE'
          ? teamMemberSettlement
          : undefined,
      commissionPercent:
        teamMemberKind === 'AFFILIATED_INVITE' &&
        teamMemberSettlement === 'HOST_SALON_PAYOUT'
          ? teamMemberCommission
          : undefined,
    };

    if (teamEditorState.mode === 'EDIT' && teamEditorState.staffId) {
      updateOnboardingDraft({
        staff: onboardingDraft.staff.map((item) =>
          item.id === teamEditorState.staffId ? nextMember : item
        ),
      });
      showToast('اطلاعات همکار به‌روزرسانی شد.');
    } else {
      updateOnboardingDraft({
        staff: [...onboardingDraft.staff, nextMember],
      });
      showToast(
        teamMemberKind === 'AFFILIATED_INVITE'
          ? 'دعوت متخصص در لیست تیم ثبت شد.'
          : 'پرسنل داخلی به تیم اضافه شد.'
      );
    }
    setTeamEditorState(null);
  };

  const handleBackStep = () => {
    switch (stage) {
      case 'STEP_1_ENVIRONMENT':
        goToWizardStage('WELCOME');
        break;
      case 'STEP_2_SERVICES':
        goToWizardStage('STEP_1_ENVIRONMENT');
        break;
      case 'STEP_TEAM_STAFF':
        goToWizardStage('STEP_2_SERVICES');
        break;
      case 'STEP_4_HOURS':
        goToWizardStage(isTeamMode ? 'STEP_TEAM_STAFF' : 'STEP_2_SERVICES');
        break;
      case 'STEP_5_RULES':
        goToWizardStage('STEP_4_HOURS');
        break;
      case 'STEP_6_PROFILE':
        goToWizardStage('STEP_5_RULES');
        break;
      default:
        navigate('/intro');
    }
  };

  const handleFinishWizard = async (options?: {
    allowIncomplete?: boolean;
    goDirectlyToDashboard?: boolean;
    draftOverride?: Partial<typeof onboardingDraft>;
  }) => {
    if (isFinishingWizardRef.current) return;

    const allowIncomplete = Boolean(options?.allowIncomplete);
    const goDirectlyToDashboard = Boolean(options?.goDirectlyToDashboard);
    const sanitizedDraftAvatar = sanitizeBusinessAvatarUrlPure(
      options?.draftOverride?.avatarUrl ?? onboardingDraft.avatarUrl
    );
    const hasCover = Boolean(
      (options?.draftOverride?.coverUrl ?? onboardingDraft.coverUrl)?.trim()
    );
    const hasAvatar = Boolean(sanitizedDraftAvatar);
    const trimmedAddress = String(
      options?.draftOverride?.address ?? onboardingDraft.address ?? ''
    ).trim();
    const addressWords = trimmedAddress.split(/\s+/).filter(Boolean);
    const hasExactAddress =
      trimmedAddress.length >= 10 && addressWords.length >= 2;

    if (!allowIncomplete && (!hasCover || !hasAvatar || !hasExactAddress)) {
      setProfileMediaValidationAttempted(true);
      if (!hasCover && !hasAvatar) {
        showToast(
          'برای تکمیل این مرحله، انتخاب تصویر کاور و عکس پروفایل کسب‌وکار لازم است (یا می‌توانید با گزینه «ورود به پیشخوان و تکمیل بعدی» ادامه دهید).',
          'warning'
        );
      } else if (!hasCover) {
        showToast('لطفاً تصویر کاور کسب‌وکار را انتخاب کنید یا بعداً در پیشخوان تکمیل نمایید.', 'warning');
      } else if (!hasAvatar) {
        showToast('لطفاً عکس پروفایل واقعی کسب‌وکار را انتخاب کنید یا بعداً در پیشخوان تکمیل نمایید.', 'warning');
      } else if (!trimmedAddress) {
        showToast('لطفاً آدرس دقیق کسب‌وکار را وارد کنید یا بعداً در پیشخوان تکمیل نمایید.', 'warning');
        document.getElementById('wiz-address')?.focus();
      } else {
        showToast(
          'لطفاً آدرس کامل و دقیق (شامل خیابان، کوچه یا مجتمع و پلاک/واحد) را وارد کنید.',
          'warning'
        );
        document.getElementById('wiz-address')?.focus();
      }
      return;
    }

    // علامت‌گذاری پیش از شروع ثبت تا تغییر state کسب‌وکار وسط ذخیره باعث ریدایرکت زودهنگام به /app قبل از صفحه جشن نشود
    isFinishingWizardRef.current = true;
    setIsFinishingWizard(true);
    completedInThisSessionRef.current = true;

    try {
      const ok = await submitBusinessOnboarding({
        ...(options?.draftOverride || {}),
        avatarUrl: sanitizedDraftAvatar || '',
      });
      if (!ok) {
        completedInThisSessionRef.current = false;
        showToast(
          'ثبت نهایی با خطا مواجه شد. لطفاً یک‌بار دیگر تلاش کنید.',
          'danger'
        );
        return;
      }
      markBusinessOnboardingPassed({
        businessId: currentBusiness?.id,
        slug: currentBusiness?.slug || onboardingDraft.slug,
        phone:
          authUser?.phone ||
          onboardingDraft.phone ||
          currentBusiness?.ownerPhone,
      });
      if (goDirectlyToDashboard) {
        clearOnboardingProgressStorage();
        showToast(
          'اطلاعات ثبت‌شده ذخیره شد؛ موارد باقی‌مانده در بالای پیشخوان با هشدار مشخص شده‌اند.'
        );
        navigate('/app', { replace: true });
        return;
      }
      saveOnboardingProgressToStorage({
        phase: 'COMPLETED',
        wizardStage: 'CELEBRATION',
        phone:
          onboardingDraft.phone || currentBusiness?.ownerPhone || undefined,
      });
      goToWizardStage('CELEBRATION', { replaceHistory: true });
    } catch {
      completedInThisSessionRef.current = false;
      showToast(
        'خطایی در ذخیره اطلاعات رخ داد. لطفاً مجدداً تلاش کنید.',
        'danger'
      );
    } finally {
      isFinishingWizardRef.current = false;
      setIsFinishingWizard(false);
    }
  };

  const effectiveSlug =
    (currentBusiness && !currentBusiness.isSampleShowcase && currentBusiness.slug
      ? currentBusiness.slug
      : '') ||
    onboardingDraft.slug ||
    sanitizeBusinessSlugInput(
      suggestSlugFromName(onboardingDraft.businessName || 'my-salon')
    ) ||
    'my-salon';

  const effectiveBizName =
    onboardingDraft.businessName ||
    currentBusiness?.name ||
    'سالن زیبایی شما';

  const safeDraftAvatarUrl =
    sanitizeBusinessAvatarUrlPure(onboardingDraft.avatarUrl) || '';
  const hasSelectedCover = Boolean(
    onboardingDraft.coverUrl && onboardingDraft.coverUrl.trim()
  );
  const hasSelectedAvatar = Boolean(safeDraftAvatarUrl);
  const canEditUploadedCover = Boolean(
    rawCoverSourceUrl || onboardingDraft.coverUrl?.startsWith('data:')
  );
  const canEditUploadedAvatar = Boolean(
    rawAvatarSourceUrl || safeDraftAvatarUrl.startsWith('data:')
  );

  const effectiveCoverUrl =
    onboardingDraft.coverUrl ||
    currentBusiness?.coverUrl ||
    ONBOARDING_COVER_PRESETS[0].url;

  const effectiveAvatarUrl =
    safeDraftAvatarUrl ||
    sanitizeBusinessAvatarUrlPure(currentBusiness?.avatarUrl) ||
    TIMETO_3D_CATEGORY_ICONS.hairBeauty;

  if (shouldRedirectCompletedOwnerToApp) {
    return null;
  }

  // ==========================================
  // صفحه خوش‌آمدگویی (WELCOME SPLASH — Screenshot 201)
  // ==========================================
  if (stage === 'WELCOME') {
    return (
      <div
        dir="rtl"
        data-testid="onboarding-welcome-splash"
        className="min-h-screen bg-white text-[#061138] flex flex-col justify-between py-8 px-4 sm:px-6"
      >
        <div className="w-full max-w-[440px] mx-auto flex items-center justify-center">
          <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#0057FF] text-xs font-extrabold">
            راه‌اندازی سریع در {toPersianDigits(totalWizardSteps)} گام
          </span>
        </div>

        <div className="w-full max-w-[440px] mx-auto my-auto py-6 text-center space-y-7">
          {/* کلاژ مداری ۳بعدی تایم‌تو با ۶ آیکون شیشه‌ای و موج نورانی مرکزی */}
          <div className="relative w-72 h-72 sm:w-76 sm:h-76 mx-auto flex items-center justify-center select-none">
            {/* هاله پس‌زمینه و امواج راداری مرکزی */}
            <div className="absolute inset-5 rounded-full bg-gradient-to-tr from-[#EFF6FF] via-[#E0F2FE]/85 to-[#F0F9FF] shadow-[inset_0_1px_16px_rgba(0,87,255,0.08)] border border-[#BFDBFE]/60" />
            <div className="absolute w-36 h-36 rounded-full border border-[#0057FF]/30 bg-[#0057FF]/5 animate-timeto-aura-ripple pointer-events-none" />
            <div className="absolute w-36 h-36 rounded-full border border-[#00E5FF]/40 bg-[#00E5FF]/5 animate-timeto-aura-ripple-delayed pointer-events-none" />

            {/* مدار بیرونی و مدار داخلی چرخان */}
            <div className="absolute inset-3 rounded-full border border-dashed border-[#0057FF]/25 animate-timeto-orbit-cw pointer-events-none">
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#0057FF]/50 shadow-[0_0_8px_#0057FF]" />
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#00E5FF]/70 shadow-[0_0_8px_#00E5FF]" />
            </div>
            <div className="absolute inset-11 rounded-full border border-[#0057FF]/15 animate-timeto-orbit-ccw pointer-events-none">
              <span className="absolute top-1/2 -right-1 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
              <span className="absolute top-1/2 -left-1 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#0057FF]" />
            </div>

            {/* ۱. بالا-راست: سالن و مو */}
            <img
              src={TIMETO_3D_CATEGORY_ICONS.hairBeauty}
              alt="سالن زیبایی و مو"
              referrerPolicy="no-referrer"
              style={{ animationDelay: '0s' }}
              className="w-14 h-14 rounded-2xl object-cover p-1 bg-white/85 backdrop-blur-md border border-white shadow-[0_12px_28px_-6px_rgba(0,87,255,0.25)] absolute top-1 right-7 animate-timeto-satellite-a hover:scale-110 transition-transform duration-300"
            />

            {/* ۲. بالا-چپ: ناخن و مانیکور */}
            <img
              src={TIMETO_3D_CATEGORY_ICONS.nailsGlam}
              alt="خدمات تخصصی ناخن"
              referrerPolicy="no-referrer"
              style={{ animationDelay: '0.7s' }}
              className="w-13 h-13 rounded-2xl object-cover p-1 bg-white/85 backdrop-blur-md border border-white shadow-[0_12px_28px_-6px_rgba(6,17,56,0.2)] absolute top-2 left-7 animate-timeto-satellite-b hover:scale-110 transition-transform duration-300"
            />

            {/* ۳. میانه-راست: کلینیک زیبایی */}
            <img
              src={TIMETO_3D_CATEGORY_ICONS.aestheticClinic}
              alt="کلینیک زیبایی"
              referrerPolicy="no-referrer"
              style={{ animationDelay: '1.4s' }}
              className="w-13 h-13 rounded-2xl object-cover p-1 bg-white/85 backdrop-blur-md border border-white shadow-[0_12px_28px_-6px_rgba(0,87,255,0.22)] absolute top-1/2 -translate-y-1/2 -right-1 animate-timeto-satellite-b hover:scale-110 transition-transform duration-300"
            />

            {/* ۴. پایین-چپ: پیرایش مردانه */}
            <img
              src={TIMETO_3D_CATEGORY_ICONS.barberGrooming}
              alt="آرایشگاه و پیرایش مردانه"
              referrerPolicy="no-referrer"
              style={{ animationDelay: '2.1s' }}
              className="w-13 h-13 rounded-2xl object-cover p-1 bg-white/85 backdrop-blur-md border border-white shadow-[0_12px_28px_-6px_rgba(6,17,56,0.22)] absolute bottom-2 left-7 animate-timeto-satellite-a hover:scale-110 transition-transform duration-300"
            />

            {/* ۵. میانه-چپ: لیزر و فیشیال پوست */}
            <img
              src={TIMETO_3D_CATEGORY_ICONS.laserSkincare}
              alt="مرکز لیزر و فیشیال پوست"
              referrerPolicy="no-referrer"
              style={{ animationDelay: '1.1s' }}
              className="w-13 h-13 rounded-2xl object-cover p-1 bg-white/85 backdrop-blur-md border border-white shadow-[0_12px_28px_-6px_rgba(0,229,255,0.28)] absolute top-1/2 -translate-y-1/2 -left-1 animate-timeto-satellite-a hover:scale-110 transition-transform duration-300"
            />

            {/* ۶. پایین-راست: میکاپ و عروس */}
            <img
              src={TIMETO_3D_CATEGORY_ICONS.makeupBeauty}
              alt="میکاپ و استایل"
              referrerPolicy="no-referrer"
              style={{ animationDelay: '2.6s' }}
              className="w-14 h-14 rounded-2xl object-cover p-1 bg-white/85 backdrop-blur-md border border-white shadow-[0_12px_28px_-6px_rgba(0,87,255,0.24)] absolute bottom-1 right-7 animate-timeto-satellite-b hover:scale-110 transition-transform duration-300"
            />

            {/* هسته مرکزی لوگوی تایم‌تو با هاله درخشان و افکت عبور نور */}
            <div className="relative z-10 w-26 h-26 rounded-[28px] bg-gradient-to-b from-[#0B1E5B] to-[#061138] text-white shadow-[0_22px_44px_-10px_rgba(0,87,255,0.5)] border-2 border-[#00E5FF]/70 flex flex-col items-center justify-center gap-1 overflow-hidden animate-timeto-core-breathe">
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-transparent w-1/2 h-full animate-timeto-core-shimmer pointer-events-none" />
              <div className="relative z-10 flex flex-col items-center justify-center gap-1">
                <TimetoIconMark size="md" />
                <span className="text-[11px] font-black tracking-tight text-[#00E5FF]">
                  TimeTo
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3 px-2">
            <h1 className="text-2xl sm:text-3xl font-black text-[#061138]">
              به تایم‌تو خوش اومدی!
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[#475569] leading-relaxed">
              از امروز، ۱۰ نوبت اولت کاملاً رایگانه تا با خیال راحت همه امکانات پنل، رزرو آنلاین ۲۴ ساعته و پیامک یادآور خودکار رو تست کنی.
            </p>
          </div>
        </div>

        <div className="w-full max-w-[440px] mx-auto space-y-2.5">
          <button
            type="button"
            data-testid="onboarding-start-btn"
            onClick={() => goToWizardStage('STEP_1_ENVIRONMENT')}
            className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3.5 px-6 text-sm font-black shadow-sm transition-all cursor-pointer"
          >
            شروع
          </button>
          <button
            type="button"
            data-testid="onboarding-skip-to-dashboard-btn"
            disabled={isFinishingWizard}
            onClick={() =>
              void handleFinishWizard({
                allowIncomplete: true,
                goDirectlyToDashboard: true,
                draftOverride: {
                  workingHoursConfigured: false,
                  staffStepSkipped: true,
                },
              })
            }
            className="w-full rounded-2xl border border-[#E2E8F0] hover:border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#475569] py-2.5 px-4 text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
          >
            بعداً در پیشخوان تکمیل می‌کنم
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // صفحه پایانی جشن آنلاین شدن (CELEBRATION — Screenshot 216)
  // ==========================================
  if (stage === 'CELEBRATION') {
    const publicPath = `/me/book/${effectiveSlug}`;
    const shareUrl = `https://timeto24.ir/${effectiveSlug}`;

    const handleCopyLink = () => {
      if (navigator.clipboard) {
        void navigator.clipboard.writeText(shareUrl);
      }
      showToast('لینک اختصاصی کسب‌وکار شما کپی شد!');
    };

    const handleShareLink = async () => {
      if (navigator.share) {
        try {
          await navigator.share({
            title: effectiveBizName,
            text: `رزرو نوبت آنلاین در «${effectiveBizName}» از طریق تایم‌تو:`,
            url: shareUrl,
          });
          return;
        } catch {
          // fallback to copy
        }
      }
      handleCopyLink();
    };

    return (
      <div
        dir="rtl"
        data-testid="onboarding-celebration-screen"
        className="min-h-screen bg-white text-[#061138] flex flex-col justify-between py-6 px-4 sm:px-6 overflow-x-hidden"
      >
        {/* قاب موبایل پیش‌نمایش زنده کسب‌وکار */}
        <div className="w-full max-w-[430px] mx-auto my-auto space-y-6">
          <CelebrationPhoneShowcase
            businessName={effectiveBizName}
            coverUrl={effectiveCoverUrl}
            avatarUrl={effectiveAvatarUrl}
            city={onboardingDraft.city || 'اصفهان'}
            neighborhood={onboardingDraft.neighborhood}
            services={onboardingDraft.services.map((srv) => ({
              id: srv.id,
              title: srv.title,
              priceToman: srv.priceToman,
            }))}
          />

          {/* پیام تبریک و لینک اختصاصی */}
          {(() => {
            const hasSkippedAnyCoreItem =
              onboardingDraft.services.length === 0 ||
              onboardingDraft.workingHoursConfigured === false ||
              onboardingDraft.staffStepSkipped === true ||
              !hasValidIranianSheba(onboardingDraft.bankShebaNumber) ||
              !hasSelectedAvatar ||
              String(onboardingDraft.address || '').trim().length < 4;
            return (
              <div className="text-center space-y-2.5 px-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#061138]">
                  {hasSkippedAnyCoreItem
                    ? 'پنل کسب‌وکار شما آماده شد!'
                    : 'کسب و کارت آنلاین شد!'}
                </h1>
                <p className="text-xs sm:text-sm font-semibold text-[#64748B] leading-relaxed">
                  {hasSkippedAnyCoreItem
                    ? 'مواردی که هنوز ثبت نشده‌اند در بالای پیشخوان با اعلان مشخص شده‌اند تا هر زمان خواستید تکمیل کنید و پروفایل شما برای مشتریان نمایش داده شود.'
                    : 'لینک اختصاصی برندتو کپی کن، بذار تو بیو اینستاگرامت و به دست مشتریات برسون!'}
                </p>
              </div>
            );
          })()}

          {/* کادر کپی ۱-کلیکی لینک */}
          <div
            dir="ltr"
            className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-2.5 flex items-center justify-between gap-2"
          >
            <span className="text-xs sm:text-sm font-mono font-black text-[#0057FF] truncate px-2">
              timeto24.ir/{effectiveSlug}
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-xs font-extrabold text-[#061138] cursor-pointer shrink-0 transition-colors"
            >
              <Copy className="w-3.5 h-3.5 text-[#0057FF]" />
              <span>کپی لینک</span>
            </button>
          </div>

          {/* دکمه‌های پایانی دقیقاً مشابه تصویر مرجع ۲۱۶ */}
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleShareLink}
              className="rounded-2xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#061138] py-3.5 px-4 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>اشتراک‌گذاری</span>
            </button>
            <button
              type="button"
              data-testid="onboarding-enter-dashboard-btn"
              onClick={() => {
                markBusinessOnboardingPassed({
                  businessId: currentBusiness?.id,
                  slug: currentBusiness?.slug || onboardingDraft.slug,
                  phone:
                    authUser?.phone ||
                    onboardingDraft.phone ||
                    currentBusiness?.ownerPhone,
                });
                clearOnboardingProgressStorage();
                navigate('/app', { replace: true });
              }}
              className="rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3.5 px-4 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm"
            >
              <span>ورود به پیشخوان</span>
            </button>
          </div>

          <div className="text-center">
            <Link
              to={publicPath}
              onClick={() => {
                markBusinessOnboardingPassed({
                  businessId: currentBusiness?.id,
                  slug: currentBusiness?.slug || onboardingDraft.slug,
                  phone:
                    authUser?.phone ||
                    onboardingDraft.phone ||
                    currentBusiness?.ownerPhone,
                });
                clearOnboardingProgressStorage();
              }}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0057FF] hover:underline"
            >
              <span>مشاهده صفحه آنلاین کسب‌وکار من</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // مراحل ویزارد تک‌ستونه (۶ مرحله تک‌نفره / ۷ مرحله تیمی)
  // ==========================================
  const currentMeta = WIZARD_STEP_META[stage];
  const currentStepNum = getWizardStepNum(stage, isTeamMode);

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-white text-[#061138] flex flex-col justify-between py-5 px-4 sm:px-6"
    >
      {/* هدر ثابت مراحل ویزارد */}
      <div className="w-full max-w-[460px] mx-auto space-y-3 pb-4 border-b border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleBackStep}
            aria-label="مرحله قبل"
            className="w-10 h-10 rounded-full border border-[#E2E8F0] hover:border-[#061138] inline-flex items-center justify-center text-[#061138] cursor-pointer transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
          </button>

          <span className="text-xs sm:text-sm font-extrabold text-[#061138]">
            {currentMeta.headerTitle}
          </span>

          <span className="px-3 py-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-extrabold text-[#334155] tabular-nums">
            {toPersianDigits(currentStepNum)} از {toPersianDigits(totalWizardSteps)}
          </span>
        </div>

        {/* نوار پیشرفت تعاملی با آیکون سه‌بعدی متغیر در هر مرحله */}
        <OnboardingProgressBar
          currentStep={currentStepNum}
          totalSteps={totalWizardSteps}
          stageId={stage}
          businessType={onboardingDraft.businessType}
        />
      </div>

      {/* محتوای مرحله جاری */}
      <div className="w-full max-w-[460px] mx-auto flex-1 py-5 flex flex-col justify-between">
        {/* مرحله ۱ از ۶: چه محیطی میخوای؟ (Screenshot 202) */}
        {stage === 'STEP_1_ENVIRONMENT' ? (
          <div
            className="flex-1 flex flex-col justify-between space-y-6"
            data-testid="wizard-step-1"
          >
            <div className="space-y-6 my-auto">
              <h1 className="text-lg sm:text-xl font-black text-[#061138] text-center leading-snug">
                چطور میخوای از تایم‌تو استفاده کنی؟
              </h1>

              <div className="space-y-3">
                {[
                  {
                    id: 'SOLO' as const,
                    title: 'کسب‌وکار کوچک (فقط خودم)',
                    subtitle: 'مناسب متخصصان مستقل یا کسانی که به تنهایی کار می‌کنند',
                    icon: UserCheck,
                  },
                  {
                    id: 'TEAM' as const,
                    title: 'کسب‌وکار تیمی (سالن و کلینیک)',
                    subtitle: 'برای مجموعه‌های ۲ نفر یا بیشتر با قابلیت تعریف پرسنل و نوبت‌دهی همزمان',
                    icon: Users,
                  },
                ].map((opt) => {
                  const currentEnv = onboardingDraft.teamEnvironment || 'SOLO';
                  const isSelected = currentEnv === opt.id;
                  const IconComp = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updateOnboardingDraft({
                          teamEnvironment: opt.id,
                          includeOwnerAsSpecialist:
                            opt.id === 'SOLO'
                              ? true
                              : (onboardingDraft.includeOwnerAsSpecialist ??
                                true),
                          selectedPlanId:
                            opt.id === 'TEAM'
                              ? 'plan-professional'
                              : 'plan-free-start',
                        })
                      }
                      className={`w-full rounded-2xl p-4 text-right transition-all cursor-pointer border flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-2 border-[#0057FF] bg-[#EFF6FF]/40 shadow-2xs'
                          : 'border-[#E2E8F0] bg-[#F8FAFC]/60 hover:bg-white hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-[#0057FF] text-white'
                              : 'bg-white border border-[#E2E8F0] text-[#64748B]'
                          }`}
                        >
                          <IconComp className="w-4 h-4" />
                        </span>
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-black text-[#061138]">
                            {opt.title}
                          </p>
                          <p className="text-xs font-medium text-[#64748B] leading-relaxed">
                            {opt.subtitle}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-[#0057FF] border-[#0057FF] text-white'
                            : 'border-[#CBD5E1] bg-white'
                        }`}
                      >
                        {isSelected ? <Check className="w-3 h-3" /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                data-testid="wizard-step-1-next"
                onClick={() => goToWizardStage('STEP_2_SERVICES')}
                className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3.5 px-6 text-sm font-black transition-all cursor-pointer"
              >
                ادامه
              </button>
            </div>
          </div>
        ) : null}

        {/* مرحله ۲ از ۶: چه خدماتی؟ (مینیمال + بخش خدمات انتخاب‌شده و ویرایش کامل) */}
        {stage === 'STEP_2_SERVICES' ? (
          <div
            className="flex-1 flex flex-col justify-between space-y-5"
            data-testid="wizard-step-2"
          >
            <div className="space-y-4">
              <div className="text-center space-y-1.5">
                <h1 className="text-lg sm:text-xl font-black text-[#061138]">
                  چه خدماتی رو میخوای تو تایم‌تو داشته باشی؟
                </h1>
                <p className="text-xs font-semibold text-[#64748B]">
                  روی هر دسته بزن تا زیرمجموعه‌هاش رو انتخاب کنی یا با نام و قیمت دلخواه بسازی
                </p>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0057FF] bg-[#EFF6FF]/80 border border-[#BFDBFE]/70 rounded-xl px-3 py-1.5 mt-1">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    بعد از ورود به پیشخوان هم همیشه می‌تونی از بخش «خدمات» موارد رو ویرایش یا اضافه کنی.
                  </span>
                </div>
              </div>

              {/* بخش باز و بسته شونده «خدمات انتخاب‌شده» در بالای صفحه */}
              {onboardingDraft.services.length > 0 ? (
                <div className="pt-4 border-t border-[#E2E8F0] space-y-4">
                  <div
                    data-testid="selected-services-accordion"
                    className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedServicesPanelOpen((prev) => !prev)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-white/70 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs sm:text-sm font-black text-[#061138]">
                          خدمات انتخاب‌شده
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#061138] text-white text-[10px] font-extrabold tabular-nums">
                          {toPersianDigits(onboardingDraft.services.length)} خدمت
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                          selectedServicesPanelOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {selectedServicesPanelOpen ? (
                      <div className="px-3 pb-3 pt-2 space-y-2 border-t border-[#E2E8F0] max-h-[240px] overflow-y-auto">
                        {onboardingDraft.services.map((srv) => (
                          <div
                            key={srv.id}
                            data-testid={`selected-service-row-${srv.id}`}
                            className="rounded-xl bg-white border border-[#E2E8F0] px-3 py-2.5 flex items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <p className="text-xs font-black text-[#061138] truncate">
                                  {srv.title}
                                </p>
                                <span className="text-[10px] font-semibold text-[#64748B] shrink-0">
                                  · {srv.category}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#64748B] tabular-nums truncate">
                                {formatDurationMinutes(srv.durationMinutes)} ·{' '}
                                <span className="font-extrabold text-[#0057FF]">
                                  {formatDraftServicePrice(srv)}
                                </span>
                                {srv.addons && srv.addons.length > 0
                                  ? ` · +${toPersianDigits(srv.addons.length)} خدمت جانبی`
                                  : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label={`ویرایش ${srv.title}`}
                                data-testid={`edit-selected-service-${srv.id}`}
                                onClick={() => openEditServiceEditor(srv)}
                                className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0057FF] hover:text-[#0057FF] text-[#334155] inline-flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`حذف ${srv.title}`}
                                data-testid={`remove-selected-service-${srv.id}`}
                                onClick={() => handleRemoveDraftService(srv.id)}
                                className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#EF4444] hover:text-[#EF4444] text-[#64748B] inline-flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-extrabold text-[#64748B] shrink-0">
                      انتخاب از دسته‌بندی خدمات
                    </span>
                    <span className="flex-1 h-px bg-[#E2E8F0]" />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 pt-3 border-t border-[#E2E8F0]">
                  <span className="text-[11px] font-extrabold text-[#64748B] shrink-0">
                    دسته‌بندی خدمات
                  </span>
                  <span className="flex-1 h-px bg-[#E2E8F0]" />
                </div>
              )}

              {/* لیست دسته‌بندی‌های خدمات دقیقاً به سبک مینیمال */}
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
                {ONBOARDING_SERVICE_CATEGORIES.map((cat) => {
                  const selectedInCat = onboardingDraft.services.filter(
                    (s) =>
                      s.category === cat.title ||
                      cat.items.some((it) => it.title === s.title)
                  ).length;

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`service-cat-row-${cat.id}`}
                      onClick={() => setActiveCategoryDrawer(cat)}
                      className={`w-full rounded-2xl px-4 py-3.5 border text-right transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        selectedInCat > 0
                          ? 'bg-[#EFF6FF]/60 border-[#0057FF]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-white hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-extrabold text-[#061138]">
                          {cat.title}
                        </span>
                        {selectedInCat > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#0057FF] text-white text-[10px] font-extrabold tabular-nums">
                            {toPersianDigits(selectedInCat)} انتخاب‌شده
                          </span>
                        ) : null}
                      </div>
                      <ChevronLeft className="w-4 h-4 text-[#64748B]" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0]">
              {servicesValidationError && onboardingDraft.services.length === 0 ? (
                <div
                  role="alert"
                  data-testid="wizard-step-2-error"
                  className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-center text-xs font-extrabold text-[#B91C1C]"
                >
                  برای رفتن به مرحله بعد، انتخاب یا ثبت حداقل یک خدمت الزامی است.
                </div>
              ) : null}

              <button
                type="button"
                data-testid="wizard-step-2-next"
                onClick={() => {
                  if (onboardingDraft.services.length === 0) {
                    setServicesValidationError(true);
                    showToast(
                      'حداقل یک خدمت انتخاب کنید یا از دکمه «رد کردن این مرحله» برای ثبت بعدی در پیشخوان استفاده کنید.',
                      'warning'
                    );
                    return;
                  }
                  setServicesValidationError(false);
                  goToWizardStage(
                    isTeamMode ? 'STEP_TEAM_STAFF' : 'STEP_4_HOURS'
                  );
                }}
                className={`w-full rounded-2xl py-3.5 px-6 text-sm font-black transition-all cursor-pointer ${
                  onboardingDraft.services.length === 0
                    ? 'bg-[#94A3B8] hover:bg-[#64748B] text-white'
                    : 'bg-[#061138] hover:bg-[#0B1E5B] text-white'
                }`}
              >
                ذخیره انتخاب
                {onboardingDraft.services.length > 0
                  ? ` (${toPersianDigits(onboardingDraft.services.length)} خدمت)`
                  : ' (حداقل ۱ خدمت)'}
              </button>

              {onboardingDraft.services.length === 0 ? (
                <button
                  type="button"
                  data-testid="wizard-step-2-skip"
                  onClick={() => {
                    setServicesValidationError(false);
                    goToWizardStage(
                      isTeamMode ? 'STEP_TEAM_STAFF' : 'STEP_4_HOURS'
                    );
                  }}
                  className="w-full rounded-2xl border border-[#E2E8F0] hover:border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#475569] py-2.5 px-4 text-xs font-extrabold transition-colors cursor-pointer"
                >
                  رد کردن این مرحله (افزودن بعدی در پیشخوان)
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* مرحله ۳ از ۶ (فقط حالت تیمی): معرفی تیم و متخصصان */}
        {stage === 'STEP_TEAM_STAFF' ? (
          <div
            className="flex-1 flex flex-col justify-between space-y-5"
            data-testid="wizard-step-team"
          >
            <div className="space-y-4">
              <div className="text-center space-y-1.5">
                <h1 className="text-lg sm:text-xl font-black text-[#061138] leading-snug">
                  اعضای تیم و متخصصانت رو معرفی کن
                </h1>
                <p className="text-xs font-semibold text-[#64748B]">
                  پرسنل داخلی تعریف کن یا متخصصان پروفایل‌دار رو دعوت کن
                </p>
              </div>

              {/* سوییچ ارائه خدمات توسط خود مالک/مدیر */}
              <button
                type="button"
                role="switch"
                aria-checked={onboardingDraft.includeOwnerAsSpecialist ?? true}
                data-testid="team-include-owner-toggle"
                onClick={() =>
                  updateOnboardingDraft({
                    includeOwnerAsSpecialist: !(
                      onboardingDraft.includeOwnerAsSpecialist ?? true
                    ),
                  })
                }
                className={`w-full rounded-2xl p-4 text-right transition-all cursor-pointer border flex items-center justify-between gap-3 ${
                  onboardingDraft.includeOwnerAsSpecialist ?? true
                    ? 'border-2 border-[#0057FF] bg-[#EFF6FF]/40 shadow-2xs'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]/60 hover:bg-white'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-black text-[#061138]">
                    خودم هم خدمات ارائه می‌دهم
                  </p>
                  <p className="text-[11px] font-medium text-[#64748B]">
                    پروفایل شما هم به‌عنوان متخصص قابل رزرو در مجموعه فعال می‌شود
                  </p>
                </div>
                <div
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                    onboardingDraft.includeOwnerAsSpecialist ?? true
                      ? 'bg-[#0057FF] justify-end'
                      : 'bg-[#CBD5E1] justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                </div>
              </button>

              {/* دکمه یکپارچه افزودن پرسنل (داخلی یا متخصص پروفایل‌دار) */}
              <button
                type="button"
                data-testid="team-add-member-btn"
                onClick={() => openAddTeamMemberModal('INTERNAL')}
                className="w-full rounded-2xl border-2 border-dashed border-[#0057FF]/45 bg-[#EFF6FF]/50 hover:bg-[#EFF6FF] hover:border-[#0057FF] p-4 transition-all cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#0057FF] text-white inline-flex items-center justify-center shrink-0">
                    <UserPlus className="w-5 h-5" />
                  </span>
                  <div className="text-right space-y-0.5 min-w-0">
                    <p className="text-sm font-black text-[#061138]">
                      افزودن پرسنل
                    </p>
                    <p className="text-[11px] font-semibold text-[#64748B]">
                      تعریف پرسنل داخلی یا دعوت متخصص پروفایل‌دار
                    </p>
                  </div>
                </div>
                <Plus className="w-5 h-5 text-[#0057FF] shrink-0" />
              </button>

              {/* لیست پرسنل اضافه‌شده بلافاصله زیر کانتینر افزودن */}
              {onboardingDraft.staff.length > 0 ? (
                <div
                  data-testid="team-members-list"
                  className="pt-4 border-t border-[#E2E8F0] space-y-2 max-h-[260px] overflow-y-auto pr-0.5"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-extrabold text-[#334155]">
                      پرسنل و متخصصان ثبت‌شده
                    </span>
                    <span className="text-[11px] font-extrabold text-[#0057FF] tabular-nums">
                      {toPersianDigits(onboardingDraft.staff.length)} نفر
                    </span>
                  </div>
                  {onboardingDraft.staff.map((member) => {
                    const isInvite = member.staffKind === 'AFFILIATED_INVITE';
                    return (
                      <div
                        key={member.id}
                        data-testid={`team-member-row-${member.id}`}
                        className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-9 h-9 rounded-full inline-flex items-center justify-center text-xs font-black shrink-0 ${
                              isInvite
                                ? 'bg-[#EFF6FF] text-[#0057FF] border border-[#BFDBFE]'
                                : 'bg-[#061138] text-[#00E5FF]'
                            }`}
                          >
                            {member.fullName.trim().slice(0, 1) || 'م'}
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="text-xs sm:text-sm font-black text-[#061138] truncate">
                                {member.fullName}
                              </p>
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                                  isInvite
                                    ? 'bg-[#EFF6FF] text-[#0057FF]'
                                    : 'bg-[#E2E8F0]/70 text-[#334155]'
                                }`}
                              >
                                {isInvite
                                  ? 'متخصص پروفایل‌دار'
                                  : 'پرسنل داخلی'}
                              </span>
                            </div>
                            <p className="text-[11px] font-semibold text-[#64748B] truncate">
                              {member.roleTitle} ·{' '}
                              {isInvite
                                ? `${member.phone ? `${toPersianDigits(member.phone)} · ` : ''}زمان‌بندی با متخصص (در انتظار تایید)`
                                : 'ساعت کاری: مطابق مجموعه'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`ویرایش ${member.fullName}`}
                            data-testid={`edit-team-member-${member.id}`}
                            onClick={() => openEditTeamMemberModal(member)}
                            className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#0057FF] hover:text-[#0057FF] text-[#334155] inline-flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`حذف ${member.fullName}`}
                            data-testid={`remove-team-member-${member.id}`}
                            onClick={() => handleRemoveTeamMember(member.id)}
                            className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#EF4444] hover:text-[#EF4444] text-[#64748B] inline-flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/70 px-4 py-3.5 text-center">
                    <p className="text-[11px] font-semibold text-[#64748B] leading-relaxed">
                      {onboardingDraft.includeOwnerAsSpecialist ?? true
                        ? 'فعلاً خودتان به‌عنوان متخصص ثبت می‌شوید؛ هر زمان بخواهید می‌توانید از همینجا یا پیشخوان پرسنل اضافه کنید.'
                        : 'برای ادامه، خودتان را فعال کنید یا حداقل یک پرسنل اضافه نمایید.'}
                    </p>
                  </div>
                </div>
              )}

              {/* راهنمای شفاف تفاوت پرسنل داخلی و متخصص پروفایل‌دار + ساعت کاری */}
              <div className="pt-4 border-t border-[#E2E8F0]">
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setTeamGuideOpen((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-white/70 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Info className="w-4 h-4 text-[#0057FF] shrink-0" />
                      <span className="text-[11px] font-extrabold text-[#061138]">
                        فرق پرسنل داخلی و متخصص پروفایل‌دار + ساعت کاری‌شون چطوریه؟
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-200 ${
                        teamGuideOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {teamGuideOpen ? (
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#E2E8F0] space-y-2 text-[11px] leading-relaxed text-[#334155]">
                      <p>
                        <span className="font-black text-[#061138]">
                          • پرسنل داخلی:
                        </span>{' '}
                        پروفایل جداگانه ندارد و مدیریت نوبت‌ها و خدماتش با شماست.{' '}
                        <span className="font-bold text-[#0057FF]">
                          ساعت کاری او طبق ساعت کاری مجموعه
                        </span>{' '}
                        (که در مرحله بعد ثبت می‌کنید) تنظیم می‌شود و در پیشخوان قابل تغییر به شیفت اختصاصی است.
                      </p>
                      <p>
                        <span className="font-black text-[#061138]">
                          • متخصص پروفایل‌دار:
                        </span>{' '}
                        حساب مستقل دارد؛{' '}
                        <span className="font-bold text-[#0057FF]">
                          ساعت کاری، مرخصی و تقویم شخصی کاملاً دست خودش است
                        </span>{' '}
                        و مدیر سالن فقط نوبت‌های ثبت‌شده در مجموعه، لاین‌های مجاز و تسویه مالی آن را می‌بیند.
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
              <button
                type="button"
                data-testid="wizard-step-team-next"
                onClick={() => {
                  const includeOwner =
                    onboardingDraft.includeOwnerAsSpecialist ?? true;
                  if (!includeOwner && onboardingDraft.staff.length === 0) {
                    showToast(
                      'حداقل یک متخصص انتخاب کنید یا از دکمه «رد کردن این مرحله» استفاده کنید.',
                      'warning'
                    );
                    return;
                  }
                  updateOnboardingDraft({ staffStepSkipped: false });
                  goToWizardStage('STEP_4_HOURS');
                }}
                className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3.5 px-6 text-sm font-black transition-all cursor-pointer"
              >
                ادامه
                {onboardingDraft.staff.length > 0
                  ? ` (${toPersianDigits(
                      onboardingDraft.staff.length +
                        (onboardingDraft.includeOwnerAsSpecialist ?? true ? 1 : 0)
                    )} متخصص)`
                  : ''}
              </button>
              <button
                type="button"
                data-testid="wizard-step-team-skip"
                onClick={() => {
                  updateOnboardingDraft({
                    staffStepSkipped: true,
                    includeOwnerAsSpecialist: false,
                  });
                  goToWizardStage('STEP_4_HOURS');
                }}
                className="w-full rounded-2xl border border-[#E2E8F0] hover:border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#475569] py-2.5 px-4 text-xs font-extrabold transition-colors cursor-pointer"
              >
                رد کردن این مرحله (معرفی بعدی در پیشخوان)
              </button>
            </div>
          </div>
        ) : null}

        {/* مرحله بعدی: ساعت کاری */}
        {stage === 'STEP_4_HOURS' ? (
          <div
            className="flex-1 flex flex-col justify-between space-y-5"
            data-testid="wizard-step-4"
          >
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <h1 className="text-lg sm:text-xl font-black text-[#061138]">
                  ساعت کاری کسب‌وکارت چطوریه؟
                </h1>
                <p className="text-xs font-semibold text-[#64748B]">
                  روزها و ساعت‌هایی که مشتری‌ها می‌تونن نوبت بگیرن رو مشخص کن
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 py-3 border-y border-[#E2E8F0]">
                <span className="text-[11px] font-bold text-[#64748B]">
                  الگوی شنبه روی همه روزها
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const first = onboardingDraft.workingHours[0];
                    if (!first) return;
                    updateOnboardingDraft({
                      workingHours: onboardingDraft.workingHours.map((w) => ({
                        ...w,
                        openTime: first.openTime,
                        closeTime: first.closeTime,
                        hasBreak: Boolean(first.hasBreak),
                        secondOpenTime: first.hasBreak
                          ? first.secondOpenTime || '۱۶:۰۰'
                          : undefined,
                        secondCloseTime: first.hasBreak
                          ? first.secondCloseTime || '۲۰:۰۰'
                          : undefined,
                      })),
                    });
                    showToast(
                      `برنامه کاری (${formatWorkingHourDisplay(first)}) به کل هفته اعمال شد.`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#0057FF] text-[#0057FF] hover:text-white border border-[#DBEAFE] text-[11px] font-extrabold transition-colors cursor-pointer shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>اعمال به کل هفته</span>
                </button>
              </div>

              <div className="space-y-2.5 max-h-[390px] overflow-y-auto pr-0.5">
                {onboardingDraft.workingHours.map((wh, idx) => (
                  <div
                    key={wh.dayName}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-[#061138]">
                        {wh.dayName}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          const updated = onboardingDraft.workingHours.map(
                            (item, i) =>
                              i === idx
                                ? { ...item, isOpen: !item.isOpen }
                                : item
                          );
                          updateOnboardingDraft({ workingHours: updated });
                        }}
                        className="inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span
                          className={`text-xs font-extrabold ${
                            wh.isOpen ? 'text-[#0057FF]' : 'text-[#94A3B8]'
                          }`}
                        >
                          {wh.isOpen ? 'باز است' : 'بسته'}
                        </span>
                        <span
                          className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center ${
                            wh.isOpen
                              ? 'bg-[#0057FF] justify-start'
                              : 'bg-[#CBD5E1] justify-end'
                          }`}
                        >
                          <span className="w-4.5 h-4.5 rounded-full bg-white shadow-2xs block" />
                        </span>
                      </button>
                    </div>

                    {wh.isOpen ? (
                      <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0 w-full">
                            {wh.hasBreak ? (
                              <span className="text-[11px] font-extrabold text-[#0057FF] shrink-0">
                                شیفت ۱:
                              </span>
                            ) : null}
                            <select
                              value={wh.openTime}
                              aria-label={`ساعت شروع ${wh.dayName}`}
                              onChange={(e) => {
                                const updated =
                                  onboardingDraft.workingHours.map((item, i) =>
                                    i === idx
                                      ? { ...item, openTime: e.target.value }
                                      : item
                                  );
                                updateOnboardingDraft({ workingHours: updated });
                              }}
                              className="flex-1 min-w-0 rounded-xl border border-[#CBD5E1] bg-white px-1.5 sm:px-2.5 py-1.5 text-[11px]! sm:text-xs! font-extrabold text-[#061138] text-center tabular-nums cursor-pointer"
                            >
                              {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                                <option key={`open-${idx}-${t}`} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                            <span className="text-[11px] sm:text-xs font-bold text-[#64748B] shrink-0">
                              تا
                            </span>
                            <select
                              value={wh.closeTime}
                              aria-label={`ساعت پایان ${wh.dayName}`}
                              onChange={(e) => {
                                const updated =
                                  onboardingDraft.workingHours.map((item, i) =>
                                    i === idx
                                      ? { ...item, closeTime: e.target.value }
                                      : item
                                  );
                                updateOnboardingDraft({ workingHours: updated });
                              }}
                              className="flex-1 min-w-0 rounded-xl border border-[#CBD5E1] bg-white px-1.5 sm:px-2.5 py-1.5 text-[11px]! sm:text-xs! font-extrabold text-[#061138] text-center tabular-nums cursor-pointer"
                            >
                              {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                                <option key={`close-${idx}-${t}`} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>

                          {!wh.hasBreak ? (
                            <button
                              type="button"
                              onClick={() => {
                                const updated =
                                  onboardingDraft.workingHours.map((item, i) => {
                                    if (i !== idx) return item;
                                    const s2Open = item.secondOpenTime || '۱۶:۰۰';
                                    const s2Close = item.secondCloseTime || '۲۰:۰۰';
                                    const currentCloseMin = parseTimeToMinutes(
                                      item.closeTime
                                    );
                                    const nextS2OpenMin = parseTimeToMinutes(s2Open);
                                    const safeFirstClose =
                                      currentCloseMin >= nextS2OpenMin ||
                                      currentCloseMin < 0
                                        ? '۱۳:۳۰'
                                        : item.closeTime;
                                    return {
                                      ...item,
                                      hasBreak: true,
                                      closeTime: safeFirstClose,
                                      secondOpenTime: s2Open,
                                      secondCloseTime: s2Close,
                                    };
                                  });
                                updateOnboardingDraft({ workingHours: updated });
                              }}
                              className="w-full sm:w-auto px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-[11px] font-bold text-[#334155] text-center whitespace-nowrap sm:shrink-0 cursor-pointer"
                            >
                              + افزودن بازه دوم
                            </button>
                          ) : null}
                        </div>

                        {wh.hasBreak ? (
                          <div className="space-y-2 pt-0.5">
                            <div className="flex items-center gap-1.5 rounded-xl bg-white border border-[#E2E8F0] px-2.5 py-1.5 text-[11px] font-bold text-[#475569]">
                              <Clock className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
                              <span className="truncate tabular-nums">
                                استراحت بین روز: {wh.closeTime} تا{' '}
                                {wh.secondOpenTime || '۱۶:۰۰'} (غیرقابل رزرو)
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
                              <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
                                <span className="text-[11px] font-extrabold text-[#061138] shrink-0">
                                  شیفت ۲:
                                </span>
                                <select
                                  value={wh.secondOpenTime || '۱۶:۰۰'}
                                  aria-label={`شروع شیفت دوم ${wh.dayName}`}
                                  onChange={(e) => {
                                    const updated =
                                      onboardingDraft.workingHours.map(
                                        (item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                secondOpenTime: e.target.value,
                                              }
                                            : item
                                      );
                                    updateOnboardingDraft({
                                      workingHours: updated,
                                    });
                                  }}
                                  className="flex-1 min-w-0 rounded-xl border border-[#CBD5E1] bg-white px-1.5 sm:px-2.5 py-1.5 text-[11px]! sm:text-xs! font-extrabold text-[#061138] text-center tabular-nums cursor-pointer"
                                >
                                  {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                                    <option key={`sopen-${idx}-${t}`} value={t}>
                                      {t}
                                    </option>
                                  ))}
                                </select>
                                <span className="text-[11px] sm:text-xs font-bold text-[#64748B] shrink-0">
                                  تا
                                </span>
                                <select
                                  value={wh.secondCloseTime || '۲۰:۰۰'}
                                  aria-label={`پایان شیفت دوم ${wh.dayName}`}
                                  onChange={(e) => {
                                    const updated =
                                      onboardingDraft.workingHours.map(
                                        (item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                secondCloseTime: e.target.value,
                                              }
                                            : item
                                      );
                                    updateOnboardingDraft({
                                      workingHours: updated,
                                    });
                                  }}
                                  className="flex-1 min-w-0 rounded-xl border border-[#CBD5E1] bg-white px-1.5 sm:px-2.5 py-1.5 text-[11px]! sm:text-xs! font-extrabold text-[#061138] text-center tabular-nums cursor-pointer"
                                >
                                  {STANDARD_WORKING_TIME_OPTIONS.map((t) => (
                                    <option key={`sclose-${idx}-${t}`} value={t}>
                                      {t}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated =
                                    onboardingDraft.workingHours.map(
                                      (item, i) => {
                                        if (i !== idx) return item;
                                        return {
                                          ...item,
                                          hasBreak: false,
                                          closeTime:
                                            item.closeTime === '۱۳:۳۰'
                                              ? item.secondCloseTime || '۱۹:۳۰'
                                              : item.closeTime,
                                          secondOpenTime: undefined,
                                          secondCloseTime: undefined,
                                        };
                                      }
                                    );
                                  updateOnboardingDraft({
                                    workingHours: updated,
                                  });
                                }}
                                className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#FEF2F2] shrink-0 cursor-pointer"
                                aria-label="حذف بازه دوم"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                data-testid="wizard-step-4-next"
                onClick={() => {
                  const openDays = onboardingDraft.workingHours.filter(
                    (d) => d.isOpen
                  );
                  if (openDays.length === 0) {
                    showToast(
                      'همه روزهای هفته بسته است. لطفاً حداقل یک روز کاری فعال انتخاب کنید.',
                      'warning'
                    );
                    return;
                  }
                  for (const d of openDays) {
                    const openMin = parseTimeToMinutes(d.openTime);
                    const closeMin = parseTimeToMinutes(d.closeTime);
                    if (closeMin <= openMin) {
                      showToast(
                        `در روز «${d.dayName}»، ساعت پایان (${d.closeTime}) باید بعد از ساعت شروع (${d.openTime}) باشد.`,
                        'warning'
                      );
                      return;
                    }
                    if (d.hasBreak) {
                      const s2Open = d.secondOpenTime || '۱۶:۰۰';
                      const s2Close = d.secondCloseTime || '۲۰:۰۰';
                      if (parseTimeToMinutes(s2Open) < closeMin) {
                        showToast(
                          `در روز «${d.dayName}»، شروع شیفت دوم (${s2Open}) نباید قبل از پایان شیفت اول (${d.closeTime}) باشد.`,
                          'warning'
                        );
                        return;
                      }
                      if (
                        parseTimeToMinutes(s2Close) <=
                        parseTimeToMinutes(s2Open)
                      ) {
                        showToast(
                          `در روز «${d.dayName}»، پایان شیفت دوم (${s2Close}) باید بعد از شروع شیفت دوم (${s2Open}) باشد.`,
                          'warning'
                        );
                        return;
                      }
                    }
                  }
                  updateOnboardingDraft({ workingHoursConfigured: true });
                  goToWizardStage('STEP_5_RULES');
                }}
                className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3.5 px-6 text-sm font-black transition-all cursor-pointer"
              >
                ادامه
              </button>
              <button
                type="button"
                data-testid="wizard-step-4-skip"
                onClick={() => {
                  updateOnboardingDraft({ workingHoursConfigured: false });
                  goToWizardStage('STEP_5_RULES');
                }}
                className="w-full mt-2.5 rounded-2xl border border-[#E2E8F0] hover:border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#475569] py-2.5 px-4 text-xs font-extrabold transition-colors cursor-pointer"
              >
                رد کردن این مرحله (تنظیم بعدی در پیشخوان)
              </button>
            </div>
          </div>
        ) : null}

        {/* مرحله ۵ از ۶: قواعد رزرو و بیعانه (Screenshot 209) */}
        {stage === 'STEP_5_RULES' ? (() => {
          const effectiveDepositPercent = onboardingDraft.depositPercent ?? 20;
          const cleanShebaDigits = toEnglishDigitsClient(
            onboardingDraft.bankShebaNumber || ''
          ).replace(/\D/g, '');
          const cleanCardDigits = toEnglishDigitsClient(
            onboardingDraft.bankCardNumber || ''
          ).replace(/\D/g, '');
          const isShebaValid = hasValidIranianSheba(
            onboardingDraft.bankShebaNumber
          );
          const hasBankHolder =
            (onboardingDraft.bankAccountHolder || '').trim().length >= 2;
          const isCardInvalidIfEntered =
            cleanCardDigits.length > 0 && cleanCardDigits.length !== 16;

          const handleContinueStep5Rules = () => {
            if (effectiveDepositPercent > 0) {
              if (!isShebaValid) {
                setBankValidationAttempted(true);
                showToast(
                  cleanShebaDigits.length === 0
                    ? 'لطفاً شماره شبا ۲۴ رقمی را برای واریز بیعانه‌ها وارد کنید.'
                    : `شماره شبا باید دقیقاً ۲۴ رقم عددی بعد از IR باشد (الان ${toPersianDigits(cleanShebaDigits.length)} رقم است).`,
                  'warning'
                );
                document.getElementById('wiz-bank-sheba')?.focus();
                return;
              }
              if (!hasBankHolder) {
                setBankValidationAttempted(true);
                showToast(
                  'لطفاً نام و نام خانوادگی صاحب حساب بانکی را وارد کنید.',
                  'warning'
                );
                document.getElementById('wiz-bank-holder')?.focus();
                return;
              }
            } else if (cleanShebaDigits.length > 0 && !isShebaValid) {
              setBankValidationAttempted(true);
              showToast(
                `شماره شبا باید دقیقاً ۲۴ رقم عددی بعد از IR باشد (الان ${toPersianDigits(cleanShebaDigits.length)} رقم است).`,
                'warning'
              );
              document.getElementById('wiz-bank-sheba')?.focus();
              return;
            }

            if (isCardInvalidIfEntered) {
              setBankValidationAttempted(true);
              showToast(
                `شماره کارت بانکی باید ۱۶ رقم باشد (الان ${toPersianDigits(cleanCardDigits.length)} رقم وارد شده است).`,
                'warning'
              );
              document.getElementById('wiz-bank-card')?.focus();
              return;
            }

            setBankValidationAttempted(false);
            goToWizardStage('STEP_6_PROFILE');
          };

          return (
          <div
            className="flex-1 flex flex-col justify-between space-y-6"
            data-testid="wizard-step-5"
          >
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <h1 className="text-lg sm:text-xl font-black text-[#061138]">
                  قواعد رزرو نوبتت چیه؟
                </h1>
                <p className="text-xs font-semibold text-[#64748B]">
                  قوانین زمانی و بیعانه آنلاین خودت رو با یک لمس مشخص کن
                </p>
              </div>

              {/* ۱. کمترین فاصله تا نوبت */}
              <div className="space-y-2 pt-4 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#061138]">
                    کمترین فاصله تا نوبت
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomNoticeInputOpen((p) => !p)}
                    className="text-[11px] font-bold text-[#64748B] hover:text-[#0057FF] cursor-pointer"
                  >
                    + افزودن دلخواه
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {MIN_ADVANCE_NOTICE_OPTIONS.map((opt) => {
                    const active =
                      (onboardingDraft.minAdvanceNoticeMinutes ?? 60) ===
                      opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateOnboardingDraft({
                            minAdvanceNoticeMinutes: opt.value,
                          })
                        }
                        className={`py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border ${
                          active
                            ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {customNoticeInputOpen ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      dir="ltr"
                      placeholder="مثلاً 180 (دقیقه)"
                      value={onboardingDraft.minAdvanceNoticeMinutes ?? 60}
                      onChange={(e) =>
                        updateOnboardingDraft({
                          minAdvanceNoticeMinutes:
                            Number(e.target.value) || 60,
                        })
                      }
                      className="w-36 rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-xs font-extrabold text-center"
                    />
                    <span className="text-xs text-[#64748B]">دقیقه قبل از نوبت</span>
                  </div>
                ) : null}
              </div>

              {/* ۲. رزرو تا چند روز جلوتر */}
              <div className="space-y-2 pt-4 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#061138]">
                    رزرو تا چند روز جلوتر
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomFutureDaysOpen((p) => !p)}
                    className="text-[11px] font-bold text-[#64748B] hover:text-[#0057FF] cursor-pointer"
                  >
                    + افزودن دلخواه
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {MAX_FUTURE_BOOKING_DAYS_OPTIONS.map((opt) => {
                    const active =
                      (onboardingDraft.maxFutureBookingDays ?? 30) ===
                      opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateOnboardingDraft({
                            maxFutureBookingDays: opt.value,
                          })
                        }
                        className={`py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border ${
                          active
                            ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {customFutureDaysOpen ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      dir="ltr"
                      placeholder="مثلاً 45"
                      value={onboardingDraft.maxFutureBookingDays ?? 30}
                      onChange={(e) =>
                        updateOnboardingDraft({
                          maxFutureBookingDays: Number(e.target.value) || 30,
                        })
                      }
                      className="w-36 rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-xs font-extrabold text-center"
                    />
                    <span className="text-xs text-[#64748B]">روز آینده</span>
                  </div>
                ) : null}
              </div>

              {/* ۳. لغو تا چند ساعت قبل */}
              <div className="space-y-2 pt-4 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#061138]">
                    لغو تا چند ساعت قبل
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomCancelHoursOpen((p) => !p)}
                    className="text-[11px] font-bold text-[#64748B] hover:text-[#0057FF] cursor-pointer"
                  >
                    + افزودن دلخواه
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CANCELLATION_DEADLINE_HOURS_OPTIONS.map((opt) => {
                    const active =
                      (onboardingDraft.cancellationDeadlineHours ?? 24) ===
                      opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateOnboardingDraft({
                            cancellationDeadlineHours: opt.value,
                          })
                        }
                        className={`py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border ${
                          active
                            ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {customCancelHoursOpen ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      dir="ltr"
                      placeholder="مثلاً 6"
                      value={onboardingDraft.cancellationDeadlineHours ?? 24}
                      onChange={(e) =>
                        updateOnboardingDraft({
                          cancellationDeadlineHours:
                            Number(e.target.value) || 24,
                        })
                      }
                      className="w-36 rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-xs font-extrabold text-center"
                    />
                    <span className="text-xs text-[#64748B]">ساعت قبل از نوبت</span>
                  </div>
                ) : null}
              </div>

              {/* ۴. خسارت لغو دیرهنگام نوبت (دقیقاً زیر لغو تا چند ساعت قبل) */}
              <div className="space-y-2 pt-4 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#061138]">
                    خسارت لغو دیرهنگام نوبت
                  </span>
                  <span className="text-[10px] font-bold text-[#64748B]">
                    کمتر از مهلت بالا
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {LATE_CANCEL_PENALTY_OPTIONS.map((opt) => {
                    const currentPenalty =
                      onboardingDraft.lateCancellationPenaltyPercent ?? 30;
                    const active = currentPenalty === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateOnboardingDraft({
                            lateCancellationPenaltyPercent: opt.value,
                          })
                        }
                        className={`py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border ${
                          active
                            ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] font-semibold text-[#0057FF] bg-[#EFF6FF] border border-[#DBEAFE] rounded-xl px-3 py-2">
                  {effectiveDepositPercent === 0
                    ? 'در صورت فعال بودن بیعانه آنلاین، این خسارت در لغو دیرهنگام اعمال می‌شود.'
                    : LATE_CANCEL_PENALTY_OPTIONS.find(
                        (o) =>
                          o.value ===
                          (onboardingDraft.lateCancellationPenaltyPercent ?? 30)
                      )?.summary ||
                      'کسر ۳۰٪ خسارت برای شما و بازگشت ۷۰٪ بیعانه به کیف پول مشتری'}
                </p>
              </div>

              {/* ۵. درصد بیعانه آنلاین (مزیت اختصاصی تایم‌تو) */}
              <div className="space-y-2 pt-4 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#061138]">
                    دریافت بیعانه آنلاین هنگام رزرو
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#0057FF] text-[10px] font-extrabold">
                    ضد کنسلی تایم‌تو
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {DEPOSIT_PERCENT_OPTIONS.map((opt) => {
                    const active = effectiveDepositPercent === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateOnboardingDraft({ depositPercent: opt.value })
                        }
                        className={`py-2.5 px-1.5 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer border ${
                          active
                            ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ۶. اطلاعات حساب بانکی جهت تسویه بیعانه‌ها */}
              <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#061138]">
                    اطلاعات حساب بانکی
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      effectiveDepositPercent > 0
                        ? 'bg-[#EFF6FF] text-[#0057FF]'
                        : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    {effectiveDepositPercent > 0
                      ? 'برای واریز بیعانه‌ها'
                      : 'اختیاری (بدون بیعانه)'}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="wiz-bank-sheba"
                      className="text-[11px] font-bold text-[#334155]"
                    >
                      شماره شبا (۲۴ رقم)
                      {effectiveDepositPercent > 0 ? (
                        <span className="text-[#EF4444] mr-0.5">*</span>
                      ) : null}
                    </label>
                    <span
                      className={`text-[10px] font-extrabold tabular-nums ${
                        isShebaValid
                          ? 'text-[#0057FF]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {toPersianDigits(cleanShebaDigits.length)}/۲۴ رقم
                    </span>
                  </div>
                  <div
                    dir="ltr"
                    className={`flex items-center rounded-xl border bg-[#F8FAFC] focus-within:bg-white transition-colors overflow-hidden ${
                      bankValidationAttempted &&
                      ((effectiveDepositPercent > 0 && !isShebaValid) ||
                        (cleanShebaDigits.length > 0 && !isShebaValid))
                        ? 'border-[#EF4444] focus-within:border-[#EF4444]'
                        : 'border-[#CBD5E1] focus-within:border-[#0057FF]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="px-3 py-2.5 bg-[#EFF6FF] border-r border-[#E2E8F0] text-xs font-mono font-black text-[#0057FF] select-none shrink-0"
                    >
                      IR
                    </span>
                    <input
                      id="wiz-bank-sheba"
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      maxLength={24}
                      placeholder="120170000000123456789012"
                      value={cleanShebaDigits}
                      onChange={(e) => {
                        if (bankValidationAttempted) {
                          setBankValidationAttempted(false);
                        }
                        const digitsOnly = toEnglishDigitsClient(e.target.value)
                          .replace(/\D/g, '')
                          .slice(0, 24);
                        updateOnboardingDraft({
                          bankShebaNumber: digitsOnly ? `IR${digitsOnly}` : '',
                        });
                      }}
                      className="w-full min-w-0 bg-transparent px-3 py-2.5 text-xs font-mono font-bold text-left text-[#061138] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="wiz-bank-holder"
                      className="block text-[11px] font-bold text-[#334155]"
                    >
                      نام صاحب حساب
                      {effectiveDepositPercent > 0 ? (
                        <span className="text-[#EF4444] mr-0.5">*</span>
                      ) : null}
                    </label>
                    <input
                      id="wiz-bank-holder"
                      type="text"
                      placeholder={
                        onboardingDraft.ownerName?.trim() ||
                        'نام و نام خانوادگی صاحب حساب'
                      }
                      value={onboardingDraft.bankAccountHolder ?? ''}
                      onChange={(e) => {
                        if (bankValidationAttempted) {
                          setBankValidationAttempted(false);
                        }
                        updateOnboardingDraft({
                          bankAccountHolder: e.target.value,
                        });
                      }}
                      className={`w-full rounded-xl border bg-[#F8FAFC] focus:bg-white px-3 py-2.5 text-xs font-bold focus:outline-none transition-colors ${
                        bankValidationAttempted &&
                        effectiveDepositPercent > 0 &&
                        !hasBankHolder
                          ? 'border-[#EF4444] focus:border-[#EF4444]'
                          : 'border-[#CBD5E1] focus:border-[#0057FF]'
                      }`}
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="wiz-bank-card"
                      className="block text-[11px] font-bold text-[#334155]"
                    >
                      شماره کارت بانکی (اختیاری)
                    </label>
                    <input
                      id="wiz-bank-card"
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      maxLength={19}
                      placeholder="6037997512345678"
                      value={onboardingDraft.bankCardNumber ?? ''}
                      onChange={(e) => {
                        if (bankValidationAttempted) {
                          setBankValidationAttempted(false);
                        }
                        const cleaned = toEnglishDigitsClient(e.target.value)
                          .replace(/[^\d-]/g, '')
                          .slice(0, 19);
                        updateOnboardingDraft({ bankCardNumber: cleaned });
                      }}
                      className={`w-full rounded-xl border bg-[#F8FAFC] focus:bg-white px-3 py-2.5 text-xs font-mono font-bold text-left focus:outline-none transition-colors ${
                        bankValidationAttempted && isCardInvalidIfEntered
                          ? 'border-[#EF4444] focus:border-[#EF4444]'
                          : 'border-[#CBD5E1] focus:border-[#0057FF]'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
              <button
                type="button"
                data-testid="wizard-step-5-next"
                onClick={handleContinueStep5Rules}
                className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3.5 px-6 text-sm font-black transition-all cursor-pointer"
              >
                ادامه
              </button>
              <button
                type="button"
                data-testid="wizard-step-5-skip"
                onClick={() => {
                  setBankValidationAttempted(false);
                  goToWizardStage('STEP_6_PROFILE');
                }}
                className="w-full rounded-2xl border border-[#E2E8F0] hover:border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#475569] py-2.5 px-4 text-xs font-extrabold transition-colors cursor-pointer"
              >
                رد کردن این مرحله (ثبت شبا در پیشخوان)
              </button>
            </div>
          </div>
          );
        })() : null}

        {/* مرحله ۶ از ۶: تکمیل پروفایل (Screenshots 210 to 215) */}
        {stage === 'STEP_6_PROFILE' ? (
          <div
            className="flex-1 flex flex-col justify-between space-y-5"
            data-testid="wizard-step-6"
          >
            <div className="space-y-5">
              {/* کارت کاور (نسبت استاندارد ۱۶:۹) و تصویر پروفایل دایره‌ای (هر دو الزامی) */}
              <div className="relative pb-7">
                <div
                  onClick={() => setMediaSheetMode('COVER')}
                  data-testid="step6-cover-card"
                  className={`relative aspect-[16/9] w-full rounded-3xl overflow-hidden cursor-pointer group transition-colors ${
                    hasSelectedCover
                      ? 'bg-[#F1F5F9] border border-[#CBD5E1]'
                      : profileMediaValidationAttempted
                        ? 'bg-[#FEF2F2] border-2 border-dashed border-[#EF4444]'
                        : 'bg-[#F8FAFC] border-2 border-dashed border-[#CBD5E1] hover:border-[#0057FF]'
                  }`}
                >
                  {hasSelectedCover ? (
                    <>
                      <img
                        src={onboardingDraft.coverUrl}
                        alt="کاور کسب‌وکار"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMediaSheetMode('COVER');
                        }}
                        className="absolute top-3 left-3 px-3 py-1.5 rounded-full bg-white/95 text-[#061138] text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-white"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#0057FF]" />
                        <span>تغییر کاور</span>
                      </button>
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-4 pb-5 text-center">
                      <span className="w-10 h-10 rounded-full bg-[#EFF6FF] text-[#0057FF] inline-flex items-center justify-center">
                        <ImageIcon className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-black text-[#061138]">
                        انتخاب تصویر کاور کسب‌وکار (الزامی)
                      </span>
                      <span className="text-[11px] font-semibold text-[#64748B]">
                        نسبت استاندارد ۱۶:۹ · آپلود و برش یا انتخاب از گالری
                      </span>
                    </div>
                  )}
                </div>

                {/* آواتار دایره‌ای و آیدی اسلاگ */}
                <div className="absolute -bottom-1 right-4 left-4 flex items-end justify-between gap-2">
                  <button
                    type="button"
                    data-testid="step6-avatar-btn"
                    onClick={() => setMediaSheetMode('AVATAR')}
                    className={`relative w-20 h-20 rounded-full border-4 border-white shadow-md overflow-hidden cursor-pointer group shrink-0 flex flex-col items-center justify-center transition-colors ${
                      hasSelectedAvatar
                        ? 'bg-[#F8FAFC]'
                        : profileMediaValidationAttempted
                          ? 'bg-[#FEF2F2] ring-2 ring-[#EF4444]'
                          : 'bg-[#EFF6FF] ring-2 ring-dashed ring-[#0057FF]/60 hover:ring-[#0057FF]'
                    }`}
                  >
                    {hasSelectedAvatar ? (
                      <>
                        <img
                          src={safeDraftAvatarUrl}
                          alt="عکس پروفایل کسب‌وکار"
                          className="w-full h-full object-cover rounded-full"
                        />
                        <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <Camera className="w-5 h-5" />
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-0.5 text-[#0057FF]">
                        <Camera className="w-5 h-5" />
                        <span className="text-[10px] font-black leading-tight">
                          پروفایل*
                        </span>
                      </div>
                    )}
                  </button>

                  <span
                    dir="ltr"
                    className="px-3 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-mono font-bold text-[#64748B]"
                  >
                    @{effectiveSlug}
                  </span>
                </div>

                <input
                  ref={coverFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleFileUpload(e, 'COVER')}
                />
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleFileUpload(e, 'AVATAR')}
                />
              </div>

              {/* استان و شهر — دو فیلد مجزا و آبشاری + پشتیبانی از شهر دلخواه */}
              <div className="space-y-3 pt-4 border-t border-[#E2E8F0]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wiz-province"
                      className="block text-xs font-extrabold text-[#334155]"
                    >
                      استان
                    </label>
                    <select
                      id="wiz-province"
                      value={selectedProvince}
                      onChange={(e) => {
                        const nextProvince = e.target.value;
                        setSelectedProvince(nextProvince);
                        const provinceCities =
                          IRAN_PROVINCES_GROUPED.find(
                            (g) => g.province === nextProvince
                          )?.cities || [];
                        const firstCity = provinceCities[0] || '';
                        setCustomCityMode(false);
                        updateOnboardingDraft({
                          city: firstCity,
                          neighborhood: '',
                        });
                      }}
                      className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm font-extrabold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF]"
                    >
                      {IRAN_PROVINCES_GROUPED.map((group) => (
                        <option key={group.province} value={group.province}>
                          {group.province}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="wiz-city"
                      className="block text-xs font-extrabold text-[#334155]"
                    >
                      شهر
                    </label>
                    <select
                      id="wiz-city"
                      value={
                        customCityMode
                          ? '__CUSTOM__'
                          : activeProvinceCities.includes(
                                onboardingDraft.city || 'اصفهان'
                              )
                            ? onboardingDraft.city || 'اصفهان'
                            : '__CUSTOM__'
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__CUSTOM__') {
                          setCustomCityMode(true);
                          const currentInList = activeProvinceCities.includes(
                            onboardingDraft.city || ''
                          );
                          updateOnboardingDraft({
                            city: currentInList ? '' : onboardingDraft.city || '',
                            neighborhood: '',
                          });
                          return;
                        }
                        setCustomCityMode(false);
                        updateOnboardingDraft({
                          city: val,
                          neighborhood: '',
                        });
                      }}
                      className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm font-extrabold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF]"
                    >
                      {activeProvinceCities.map((city) => (
                        <option key={`${selectedProvince}-${city}`} value={city}>
                          {city}
                        </option>
                      ))}
                      <option value="__CUSTOM__">
                        سایر شهرها (وارد کردن دستی)
                      </option>
                    </select>
                  </div>
                </div>

                {customCityMode ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wiz-custom-city"
                      className="block text-xs font-bold text-[#475569]"
                    >
                      نام شهر شما در استان {selectedProvince}
                    </label>
                    <input
                      id="wiz-custom-city"
                      type="text"
                      placeholder="مثلاً درچه، قهدریجان یا نام شهر خودتان..."
                      value={onboardingDraft.city || ''}
                      onChange={(e) =>
                        updateOnboardingDraft({
                          city: e.target.value,
                          neighborhood: '',
                        })
                      }
                      className="w-full rounded-2xl border border-[#93C5FD] bg-[#F8FAFF] px-4 py-3 text-sm font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF]"
                    />
                  </div>
                ) : null}
              </div>

              {/* محله / منطقه */}
              <div className="space-y-2 pt-4 border-t border-[#E2E8F0]">
                <label
                  htmlFor="wiz-neighborhood"
                  className="block text-xs font-extrabold text-[#334155]"
                >
                  محله یا محدوده
                </label>
                <input
                  id="wiz-neighborhood"
                  type="text"
                  placeholder="مثلاً چهارباغ بالا، سعادت‌آباد..."
                  value={onboardingDraft.neighborhood}
                  onChange={(e) =>
                    updateOnboardingDraft({ neighborhood: e.target.value })
                  }
                  className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF]"
                />
                {IRAN_CITY_NEIGHBORHOODS[onboardingDraft.city || 'اصفهان'] ? (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {IRAN_CITY_NEIGHBORHOODS[
                      onboardingDraft.city || 'اصفهان'
                    ].map((nb) => {
                      const active = onboardingDraft.neighborhood === nb;
                      return (
                        <button
                          key={nb}
                          type="button"
                          onClick={() =>
                            updateOnboardingDraft({ neighborhood: nb })
                          }
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer border transition-all ${
                            active
                              ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-xs'
                              : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#0057FF]'
                          }`}
                        >
                          {nb}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {/* آدرس دقیق (الزامی) */}
              <div className="space-y-1.5 pt-4 border-t border-[#E2E8F0]">
                <label
                  htmlFor="wiz-address"
                  className="block text-xs font-extrabold text-[#334155]"
                >
                  آدرس دقیق *
                </label>
                <textarea
                  id="wiz-address"
                  rows={2}
                  placeholder="خیابان، کوچه، مجتمع، پلاک و واحد..."
                  value={onboardingDraft.address}
                  onChange={(e) =>
                    updateOnboardingDraft({ address: e.target.value })
                  }
                  className={`w-full rounded-2xl border bg-[#F8FAFC] px-4 py-3 text-sm font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF] resize-none ${
                    profileMediaValidationAttempted &&
                    (String(onboardingDraft.address || '').trim().length < 10 ||
                      String(onboardingDraft.address || '')
                        .trim()
                        .split(/\s+/)
                        .filter(Boolean).length < 2)
                      ? 'border-[#EF4444] bg-[#FEF2F2]/40'
                      : 'border-[#CBD5E1]'
                  }`}
                />
                {profileMediaValidationAttempted &&
                (String(onboardingDraft.address || '').trim().length < 10 ||
                  String(onboardingDraft.address || '')
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean).length < 2) ? (
                  <p className="text-[11px] font-bold text-[#DC2626]">
                    لطفاً آدرس دقیق را کامل (حداقل شامل خیابان، کوچه یا مجتمع و پلاک) وارد کنید.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
              <button
                type="button"
                data-testid="wizard-step-6-finish"
                disabled={isFinishingWizard}
                onClick={() => void handleFinishWizard({ allowIncomplete: false })}
                className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] disabled:opacity-75 disabled:cursor-wait text-white py-3.5 px-6 text-sm font-black transition-all cursor-pointer shadow-sm inline-flex items-center justify-center gap-2"
              >
                {isFinishingWizard ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="w-4 h-4 rounded-full border-2 border-white/35 border-t-white animate-spin shrink-0"
                    />
                    <span>در حال آماده‌سازی و آنلاین کردن کسب‌وکار...</span>
                  </>
                ) : (
                  'ادامه و آنلاین کردن کسب‌وکار'
                )}
              </button>
              <button
                type="button"
                data-testid="wizard-step-6-skip-to-dashboard"
                disabled={isFinishingWizard}
                onClick={() =>
                  void handleFinishWizard({
                    allowIncomplete: true,
                    goDirectlyToDashboard: true,
                  })
                }
                className="w-full rounded-2xl border border-[#E2E8F0] hover:border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#475569] py-2.5 px-4 text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
              >
                ورود به پیشخوان و تکمیل بعدی موارد باقی‌مانده
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* ==========================================
          دراور / مودال انتخاب زیردسته‌های خدمات (Screenshots 204 & 205)
      ========================================== */}
      {activeCategoryDrawer ? (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveCategoryDrawer(null)}
        >
          <div
            dir="rtl"
            data-testid="subservice-drawer-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[88vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col justify-between overflow-hidden"
          >
            {/* هدر دراور */}
            <div className="px-5 py-4 border-b border-[#F1F5F9] flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-black text-[#061138]">
                زیردسته‌های «{activeCategoryDrawer.title}»
              </h2>
              <button
                type="button"
                onClick={() => setActiveCategoryDrawer(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-full border border-[#E2E8F0] inline-flex items-center justify-center text-[#061138] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* لیست خدمات فعال و غیرفعال دسته */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {(() => {
                const activeServicesInCat = onboardingDraft.services.filter(
                  (s) =>
                    s.category === activeCategoryDrawer.title ||
                    activeCategoryDrawer.items.some(
                      (it) => it.title.trim() === s.title.trim()
                    )
                );
                const inactiveItems = activeCategoryDrawer.items.filter(
                  (it) => !selectedServiceTitlesSet.has(it.title.trim())
                );

                return (
                  <>
                    {activeServicesInCat.length > 0 ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-extrabold text-[#0057FF]">
                            دسته خدمات فعال
                          </span>
                          <span className="flex-1 h-px bg-[#E2E8F0]" />
                        </div>
                        {activeServicesInCat.map((srv) => (
                          <div
                            key={srv.id}
                            className="w-full rounded-2xl border-2 border-[#061138] bg-[#F8FAFC] px-3.5 py-3 text-right flex items-center justify-between gap-2.5 transition-all"
                          >
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftService(srv.id)}
                              className="flex-1 min-w-0 text-right flex items-center gap-2.5 cursor-pointer"
                            >
                              <span className="w-5 h-5 rounded-full bg-[#061138] text-white inline-flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3" />
                              </span>
                              <div className="space-y-0.5 min-w-0">
                                <p className="text-xs sm:text-sm font-black text-[#061138] truncate">
                                  {srv.title}
                                </p>
                                <p className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                                  {formatDurationMinutes(srv.durationMinutes)} ·{' '}
                                  <span className="text-[#0057FF] font-extrabold">
                                    {formatDraftServicePrice(srv)}
                                  </span>
                                  {srv.addons && srv.addons.length > 0
                                    ? ` · +${toPersianDigits(srv.addons.length)} خدمت جانبی`
                                    : ''}
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditServiceEditor(srv)}
                              className="px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white hover:border-[#0057FF] hover:text-[#0057FF] text-[11px] font-extrabold text-[#061138] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>ویرایش</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {inactiveItems.length > 0 ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-extrabold text-[#64748B]">
                            دسته خدمات غیرفعال
                          </span>
                          <span className="flex-1 h-px bg-[#E2E8F0]" />
                        </div>
                        {inactiveItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleToggleSubService(item)}
                            className="w-full rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/80 hover:bg-white hover:border-[#CBD5E1] px-4 py-3 text-right flex items-center justify-between gap-3 cursor-pointer transition-all"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#061138]">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[#64748B] tabular-nums">
                                {formatDurationMinutes(item.durationMinutes)} ·{' '}
                                {formatPriceToman(item.priceToman)}
                                {item.addons && item.addons.length > 0
                                  ? ` · همراه با آپشن زیرمجموعه (${item.addons[0].title})`
                                  : ''}
                              </p>
                            </div>
                            <span className="w-5 h-5 rounded-full border border-[#CBD5E1] bg-white shrink-0" />
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {/* دکمه ایجاد خدمت دلخواه در صورت نبودن خدمت در لیست */}
                    <button
                      type="button"
                      data-testid="drawer-inline-create-service-btn"
                      onClick={() =>
                        openAddServiceEditor(
                          activeCategoryDrawer.title,
                          activeCategoryDrawer.categorySlug
                        )
                      }
                      className="w-full rounded-2xl border-2 border-dashed border-[#0057FF]/45 bg-[#EFF6FF]/45 hover:bg-[#EFF6FF] hover:border-[#0057FF] px-4 py-3 text-right flex items-center justify-between gap-3 cursor-pointer transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-[#0057FF] text-white inline-flex items-center justify-center shrink-0">
                          <Plus className="w-4 h-4" />
                        </span>
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-xs sm:text-sm font-black text-[#061138]">
                            خدمت مد نظرتون نبود؟ خودتون ایجاد کنید
                          </p>
                          <p className="text-[11px] font-semibold text-[#64748B]">
                            افزودن خدمت دلخواه در دسته «{activeCategoryDrawer.title}»
                          </p>
                        </div>
                      </div>
                      <Plus className="w-4 h-4 text-[#0057FF] shrink-0" />
                    </button>
                  </>
                );
              })()}
            </div>

            {/* فوتر دراور */}
            <div className="p-4 border-t border-[#F1F5F9] grid grid-cols-2 gap-2.5 bg-white">
              <button
                type="button"
                data-testid="drawer-add-custom-service-btn"
                onClick={() =>
                  openAddServiceEditor(
                    activeCategoryDrawer.title,
                    activeCategoryDrawer.categorySlug
                  )
                }
                className="rounded-2xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#061138] py-3 px-4 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
              >
                افزودن خدمت
              </button>
              <button
                type="button"
                data-testid="subservice-drawer-save-btn"
                onClick={() => setActiveCategoryDrawer(null)}
                className="rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3 px-4 text-xs sm:text-sm font-black cursor-pointer transition-colors"
              >
                ذخیره انتخاب
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ==========================================
          شیت مینیمال ویرایش و افزودن خدمت (تعرفه، زمان، خدمات جانبی و توضیحات اختیاری)
      ========================================== */}
      {serviceEditorState ? (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setServiceEditorState(null)}
        >
          <form
            dir="rtl"
            onSubmit={handleSaveServiceEditor}
            data-testid="onboarding-service-editor-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col justify-between overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#F1F5F9] flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black text-[#061138] truncate">
                  {serviceEditorState.mode === 'EDIT'
                    ? 'ویرایش خدمت'
                    : `افزودن خدمت در «${serviceEditorState.categoryTitle}»`}
                </h3>
                <p className="text-[11px] font-semibold text-[#64748B]">
                  نام، تعرفه و زمان را مشخص کنید (تغییرات در پیشخوان هم باز خواهد بود)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setServiceEditorState(null)}
                aria-label="بستن ویرایشگر"
                className="w-8 h-8 rounded-full border border-[#E2E8F0] inline-flex items-center justify-center text-[#061138] hover:bg-[#F8FAFC] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {editorError ? (
                <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-bold text-[#991B1B]">
                  {editorError}
                </div>
              ) : null}

              {/* عنوان خدمت */}
              <div className="space-y-1.5">
                <label
                  htmlFor="onb-srv-editor-title"
                  className="block text-xs font-extrabold text-[#334155]"
                >
                  نام خدمت
                </label>
                <input
                  id="onb-srv-editor-title"
                  type="text"
                  placeholder="مثلاً کاشت پودر ناخن"
                  value={editorTitle}
                  onChange={(e) => {
                    setEditorTitle(e.target.value);
                    if (editorError) setEditorError('');
                  }}
                  className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF]"
                />
              </div>

              {/* مدل قیمت‌گذاری، تعرفه و زمان */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0]">
                  {[
                    { id: 'FIXED' as const, label: 'مقطوع' },
                    { id: 'RANGE' as const, label: 'بازه‌ای' },
                    { id: 'STARTING_FROM' as const, label: 'از پایه' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setEditorPricingType(mode.id)}
                      className={`py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                        editorPricingType === mode.id
                          ? 'bg-[#061138] text-white'
                          : 'text-[#475569] hover:text-[#061138]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {editorPricingType === 'RANGE' ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569] mb-1">
                          از (تومان)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          value={editorPrice}
                          onChange={(e) =>
                            setEditorPrice(
                              formatNumericInputWithCommas(e.target.value)
                            )
                          }
                          placeholder="450,000"
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-extrabold text-left tabular-nums outline-none focus:border-[#0057FF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569] mb-1">
                          تا (تومان)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          value={editorMaxPrice}
                          onChange={(e) =>
                            setEditorMaxPrice(
                              formatNumericInputWithCommas(e.target.value)
                            )
                          }
                          placeholder="750,000"
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-extrabold text-left tabular-nums outline-none focus:border-[#0057FF]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#475569] mb-1">
                        مدت زمان انجام (دقیقه)
                      </label>
                      <input
                        type="number"
                        dir="ltr"
                        value={editorDuration}
                        onChange={(e) => setEditorDuration(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-extrabold text-center tabular-nums outline-none focus:border-[#0057FF]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-[#475569] mb-1">
                        {editorPricingType === 'STARTING_FROM'
                          ? 'شروع از (تومان)'
                          : 'تعرفه (تومان)'}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        value={editorPrice}
                        onChange={(e) =>
                          setEditorPrice(
                            formatNumericInputWithCommas(e.target.value)
                          )
                        }
                        placeholder="450,000"
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-extrabold text-left tabular-nums outline-none focus:border-[#0057FF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#475569] mb-1">
                        مدت زمان (دقیقه)
                      </label>
                      <input
                        type="number"
                        dir="ltr"
                        value={editorDuration}
                        onChange={(e) => setEditorDuration(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-extrabold text-center tabular-nums outline-none focus:border-[#0057FF]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* بخش بازشونده اختیاری: خدمات جانبی پیشنهادی و توضیحات */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
                <button
                  type="button"
                  data-testid="service-editor-extra-toggle"
                  onClick={() => setEditorExtraOpen((prev) => !prev)}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-right hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-extrabold text-[#061138]">
                      خدمات جانبی و توضیحات اختیاری
                    </span>
                    {editorAddons.length > 0 || editorDescription.trim() ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#0057FF] text-[10px] font-extrabold tabular-nums">
                        {editorAddons.length > 0
                          ? `${toPersianDigits(editorAddons.length)} جانبی`
                          : 'توضیحات ثبت شده'}
                      </span>
                    ) : null}
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#64748B] transition-transform duration-200 ${
                      editorExtraOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {editorExtraOpen ? (
                  <div className="px-3.5 pb-3.5 pt-2 space-y-3.5 border-t border-[#F1F5F9] bg-[#F8FAFC]/60">
                    {/* خدمات جانبی پیشنهادی (افزودنی‌ها) */}
                    <div className="space-y-2">
                      <span className="block text-[11px] font-extrabold text-[#334155]">
                        خدمات جانبی پیشنهادی همراه این خدمت (اختیاری)
                      </span>
                      {editorAddons.length > 0 ? (
                        <div className="space-y-1.5">
                          {editorAddons.map((ad) => (
                            <div
                              key={ad.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs"
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                <span className="font-bold text-[#061138] truncate">
                                  {ad.title}
                                </span>
                                <span className="text-[11px] font-extrabold text-[#0057FF] tabular-nums shrink-0">
                                  +{formatPriceToman(ad.priceToman)}
                                </span>
                                {ad.durationMinutes ? (
                                  <span className="text-[10px] text-[#64748B] tabular-nums shrink-0">
                                    ({toPersianDigits(ad.durationMinutes)} دقیقه)
                                  </span>
                                ) : null}
                              </div>
                              <button
                                type="button"
                                aria-label={`حذف ${ad.title}`}
                                onClick={() =>
                                  setEditorAddons((prev) =>
                                    prev.filter((item) => item.id !== ad.id)
                                  )
                                }
                                className="text-[#EF4444] hover:text-[#B91C1C] font-black cursor-pointer px-1 shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      <div className="grid grid-cols-12 gap-1.5">
                        <input
                          type="text"
                          value={editorAddonTitle}
                          onChange={(e) => setEditorAddonTitle(e.target.value)}
                          placeholder="عنوان خدمت جانبی"
                          className="col-span-5 rounded-xl border border-[#CBD5E1] bg-white px-2 sm:px-2.5 py-1.5 text-xs font-bold placeholder:text-[10px]! sm:placeholder:text-xs! placeholder:font-semibold text-[#061138] outline-none focus:border-[#0057FF]"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          value={editorAddonPrice}
                          onChange={(e) =>
                            setEditorAddonPrice(
                              formatNumericInputWithCommas(e.target.value)
                            )
                          }
                          placeholder="مبلغ (تومان)"
                          className="col-span-4 rounded-xl border border-[#CBD5E1] bg-white px-1.5 sm:px-2 py-1.5 text-xs font-bold placeholder:text-[10px]! sm:placeholder:text-xs! placeholder:font-semibold text-left tabular-nums outline-none focus:border-[#0057FF]"
                        />
                        <input
                          type="number"
                          dir="ltr"
                          value={editorAddonDuration}
                          onChange={(e) => setEditorAddonDuration(e.target.value)}
                          placeholder="دقیقه"
                          className="col-span-3 rounded-xl border border-[#CBD5E1] bg-white px-1.5 sm:px-2 py-1.5 text-xs font-bold placeholder:text-[10px]! sm:placeholder:text-xs! placeholder:font-semibold text-center tabular-nums outline-none focus:border-[#0057FF]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddEditorAddon}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-[11px] font-extrabold text-[#0057FF] cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>افزودن خدمت جانبی</span>
                      </button>
                    </div>

                    {/* توضیحات اختیاری */}
                    <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                      <label
                        htmlFor="onb-srv-editor-desc"
                        className="block text-[11px] font-extrabold text-[#334155]"
                      >
                        توضیحات اختیاری برای مشتری
                      </label>
                      <textarea
                        id="onb-srv-editor-desc"
                        rows={2}
                        placeholder="نکات قبل از مراجعه، نوع مواد مصرفی یا توضیح کوتاه..."
                        value={editorDescription}
                        onChange={(e) => setEditorDescription(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#061138] outline-none focus:border-[#0057FF] resize-none"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="p-4 border-t border-[#F1F5F9] grid grid-cols-2 gap-2.5 bg-white">
              <button
                type="button"
                onClick={() => setServiceEditorState(null)}
                className="rounded-2xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#061138] py-3 px-4 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
              >
                انصراف
              </button>
              <button
                type="submit"
                data-testid="service-editor-save-btn"
                className="rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3 px-4 text-xs sm:text-sm font-black cursor-pointer transition-colors"
              >
                {serviceEditorState.mode === 'EDIT'
                  ? 'ذخیره تغییرات'
                  : '+ ثبت خدمت'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* ==========================================
          شیت مینیمال افزودن و ویرایش عضو تیم (پرسنل داخلی / متخصص پروفایل‌دار)
      ========================================== */}
      {teamEditorState ? (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setTeamEditorState(null)}
        >
          <form
            dir="rtl"
            onSubmit={handleSaveTeamMember}
            data-testid="onboarding-team-editor-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col justify-between overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#F1F5F9] flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black text-[#061138] truncate">
                  {teamEditorState.mode === 'EDIT'
                    ? 'ویرایش پرسنل'
                    : 'افزودن پرسنل'}
                </h3>
                <p className="text-[11px] font-semibold text-[#64748B]">
                  نوع همکاری و مشخصات همکار را انتخاب کنید
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTeamEditorState(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-full border border-[#E2E8F0] inline-flex items-center justify-center text-[#061138] hover:bg-[#F8FAFC] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {teamEditorError ? (
                <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-bold text-[#991B1B]">
                  {teamEditorError}
                </div>
              ) : null}

              {/* سوییچر نوع همکار */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  {[
                    { id: 'INTERNAL' as const, label: 'پرسنل داخلی' },
                    {
                      id: 'AFFILIATED_INVITE' as const,
                      label: 'متخصص پروفایل‌دار',
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setTeamMemberKind(tab.id);
                        if (teamEditorError) setTeamEditorError('');
                      }}
                      className={`py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                        teamMemberKind === tab.id
                          ? 'bg-[#0057FF] text-white shadow-2xs'
                          : 'text-[#475569] hover:text-[#061138]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* توضیح شفاف تفاوت و نحوه تنظیم ساعت کاری */}
                <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 px-3 py-2.5 text-[11px] leading-relaxed text-[#1E3A8A]">
                  {teamMemberKind === 'INTERNAL' ? (
                    <p>
                      <span className="font-black">پرسنل داخلی:</span> حساب
                      جداگانه ندارد و مدیریت نوبت‌ها با شماست. ساعت کاری‌اش به‌طور
                      خودکار طبق{' '}
                      <span className="font-black">
                        ساعت کاری مجموعه (در ادامه همین مسیر)
                      </span>{' '}
                      تنظیم می‌شود و در پیشخوان قابل ویرایش به شیفت اختصاصی است.
                    </p>
                  ) : (
                    <p>
                      <span className="font-black">متخصص پروفایل‌دار:</span>{' '}
                      ساعت کاری، مرخصی و تقویم کاملاً دست{' '}
                      <span className="font-black">خود متخصص</span> است و پس از
                      تایید دعوت پیامکی، فقط نوبت‌های مربوط به مجموعه و گزارش
                      تسویه به مدیر نمایش داده می‌شود.
                    </p>
                  )}
                </div>
              </div>

              {/* نام و نام خانوادگی */}
              <div className="space-y-1.5">
                <label
                  htmlFor="onb-team-member-name"
                  className="block text-xs font-extrabold text-[#334155]"
                >
                  نام و نام خانوادگی
                </label>
                <input
                  id="onb-team-member-name"
                  type="text"
                  placeholder="مثلاً سارا محمدی"
                  value={teamMemberName}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setTeamMemberName(nextVal);
                    if (
                      selectedTeamCandidate &&
                      nextVal.trim() !== selectedTeamCandidate.displayName.trim()
                    ) {
                      setSelectedTeamCandidate(null);
                    }
                    if (teamEditorError) setTeamEditorError('');
                  }}
                  className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF]"
                />

                {selectedTeamCandidate ? (
                  <div className="rounded-xl border border-[#93C5FD] bg-[#EFF6FF] px-3 py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[#0057FF] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-black text-[#061138] truncate">
                          پروفایل ثبت‌شده در تایم‌تو: {selectedTeamCandidate.displayName}
                        </p>
                        <p className="text-[10px] font-semibold text-[#1E40AF] truncate">
                          {selectedTeamCandidate.roleTitle} ·{' '}
                          {selectedTeamCandidate.city}
                          {selectedTeamCandidate.maskedPhone
                            ? ` · ${selectedTeamCandidate.maskedPhone}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="لغو انتخاب متخصص"
                      onClick={() => {
                        setSelectedTeamCandidate(null);
                        lastAutoMatchedTeamPhoneRef.current = '';
                      }}
                      className="text-[#64748B] hover:text-[#061138] p-1 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : isSearchingTeamCandidate ||
                  teamLookupSuggestions.length > 0 ? (
                  <div className="rounded-xl border border-[#BFDBFE] bg-[#F8FAFC] p-2 space-y-1.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-extrabold text-[#0057FF]">
                        {isSearchingTeamCandidate
                          ? 'در حال جست‌وجو در متخصصان تایم‌تو...'
                          : 'متخصصان پیدا شده در تایم‌تو (برای اتصال ضربه بزنید):'}
                      </span>
                      {isSearchingTeamCandidate ? (
                        <Loader2 className="w-3 h-3 text-[#0057FF] animate-spin" />
                      ) : null}
                    </div>
                    {teamLookupSuggestions.map((cand) => (
                      <button
                        key={cand.businessId}
                        type="button"
                        data-testid={`team-suggestion-name-${cand.businessId}`}
                        onClick={() => applyTeamLookupCandidate(cand)}
                        className="w-full rounded-xl bg-white border border-[#E2E8F0] hover:border-[#0057FF] px-2.5 py-2 flex items-center justify-between gap-2 text-right cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-black text-[#061138] truncate">
                            {cand.displayName}
                          </p>
                          <p className="text-[10px] font-semibold text-[#64748B] truncate">
                            {cand.roleTitle} · {cand.city}
                            {cand.maskedPhone ? ` · ${cand.maskedPhone}` : ''}
                          </p>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-[#EFF6FF] text-[#0057FF] text-[10px] font-extrabold shrink-0">
                          متخصص پروفایل‌دار
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* سمت یا تخصص */}
              <div className="space-y-1.5">
                <label
                  htmlFor="onb-team-member-role"
                  className="block text-xs font-extrabold text-[#334155]"
                >
                  عنوان تخصص یا سمت
                </label>
                <input
                  id="onb-team-member-role"
                  type="text"
                  placeholder="مثلاً ناخن‌کار، میکاپ آرتیست، رنگ و لایت"
                  value={teamMemberRole}
                  onChange={(e) => setTeamMemberRole(e.target.value)}
                  className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-bold text-[#061138] outline-none focus:bg-white focus:border-[#0057FF]"
                />
              </div>

              {/* انتخاب سریع دسته‌های تخصصی متناسب با خدمات مجموعه */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-extrabold text-[#334155]">
                    حوزه فعالیت در خدمات مجموعه (اختیاری)
                  </span>
                </div>
                <p className="text-[10px] font-medium text-[#64748B]">
                  در صورت انتخاب نکردن، برای تمام خدمات مجموعه قابل رزرو خواهد بود
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {teamSpecialtyOptions.map((opt) => {
                    const active = teamMemberSpecialties.includes(opt.slug);
                    return (
                      <button
                        key={opt.slug}
                        type="button"
                        onClick={() =>
                          handleToggleTeamSpecialty(opt.slug, opt.title)
                        }
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0057FF] border-[#0057FF] text-white'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {opt.title}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* اطلاعات اختصاصی دعوت متخصص پروفایل‌دار */}
              {teamMemberKind === 'AFFILIATED_INVITE' ? (
                <div className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/45 p-3.5 space-y-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onb-team-member-phone"
                      className="block text-xs font-extrabold text-[#334155]"
                    >
                      شماره موبایل متخصص
                    </label>
                    <input
                      id="onb-team-member-phone"
                      type="tel"
                      dir="ltr"
                      inputMode="tel"
                      placeholder="09123456789"
                      value={teamMemberPhone}
                      onChange={(e) => {
                        const nextPhone = e.target.value;
                        setTeamMemberPhone(nextPhone);
                        if (
                          selectedTeamCandidate?.matchedPhone &&
                          normalizeIranMobileInput(nextPhone) !==
                            selectedTeamCandidate.matchedPhone
                        ) {
                          setSelectedTeamCandidate(null);
                          lastAutoMatchedTeamPhoneRef.current = '';
                        }
                        if (teamEditorError) setTeamEditorError('');
                      }}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm font-extrabold text-left tabular-nums text-[#061138] outline-none focus:border-[#0057FF]"
                    />
                    {!selectedTeamCandidate &&
                    toEnglishDigitsClient(teamMemberPhone).replace(/\D/g, '')
                      .length >= 4 &&
                    teamLookupSuggestions.length > 0 ? (
                      <div className="rounded-xl border border-[#BFDBFE] bg-white p-2 space-y-1">
                        <span className="block text-[10px] font-extrabold text-[#0057FF] px-1">
                          تطابق با متخصص ثبت‌شده:
                        </span>
                        {teamLookupSuggestions.map((cand) => (
                          <button
                            key={cand.businessId}
                            type="button"
                            data-testid={`team-suggestion-phone-${cand.businessId}`}
                            onClick={() => applyTeamLookupCandidate(cand)}
                            className="w-full rounded-lg bg-[#EFF6FF]/60 hover:bg-[#EFF6FF] px-2.5 py-1.5 flex items-center justify-between gap-2 text-right cursor-pointer transition-colors"
                          >
                            <span className="text-xs font-black text-[#061138] truncate">
                              {cand.displayName} ({cand.roleTitle})
                            </span>
                            <span className="text-[10px] font-extrabold text-[#0057FF] shrink-0">
                              تکمیل خودکار
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-extrabold text-[#334155]">
                      نحوه تسویه مالی
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        {
                          id: 'INDEPENDENT_PAYOUT' as const,
                          label: 'مستقیم با متخصص',
                        },
                        {
                          id: 'HOST_SALON_PAYOUT' as const,
                          label: 'با سالن (کمیسیون)',
                        },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setTeamMemberSettlement(mode.id)}
                          className={`py-2 px-2.5 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                            teamMemberSettlement === mode.id
                              ? 'bg-[#0057FF] border-[#0057FF] text-white'
                              : 'bg-white border-[#CBD5E1] text-[#334155]'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] font-medium text-[#475569] leading-relaxed">
                      {teamMemberSettlement === 'INDEPENDENT_PAYOUT'
                        ? 'مبلغ نوبت مستقیم به حساب متخصص واریز می‌شود.'
                        : 'مبلغ ابتدا به حساب مجموعه می‌آید و پس از کسر درصد سالن، مابقی برای متخصص ثبت می‌شود.'}
                    </p>
                  </div>

                  {teamMemberSettlement === 'HOST_SALON_PAYOUT' ? (
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-bold text-[#475569]">
                        درصد سهم مجموعه از نوبت
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[10, 20, 30].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setTeamMemberCommission(pct)}
                            className={`py-1.5 rounded-xl text-xs font-black border tabular-nums transition-all cursor-pointer ${
                              teamMemberCommission === pct
                                ? 'bg-[#0057FF] border-[#0057FF] text-white'
                                : 'bg-white border-[#CBD5E1] text-[#334155]'
                            }`}
                          >
                            {toPersianDigits(pct)}٪
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="p-4 border-t border-[#F1F5F9] grid grid-cols-2 gap-2.5 bg-white">
              <button
                type="button"
                onClick={() => setTeamEditorState(null)}
                className="rounded-2xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#061138] py-3 px-4 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
              >
                انصراف
              </button>
              <button
                type="submit"
                data-testid="team-editor-save-btn"
                className="rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3 px-4 text-xs sm:text-sm font-black cursor-pointer transition-colors"
              >
                {teamEditorState.mode === 'EDIT'
                  ? 'ذخیره تغییرات'
                  : teamMemberKind === 'AFFILIATED_INVITE'
                    ? 'ثبت دعوت'
                    : 'افزودن پرسنل'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* ==========================================
          شیت انتخاب تصویر کاور و پروفایل
      ========================================== */}
      {mediaSheetMode ? (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setMediaSheetMode(null)}
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <div>
                <h3 className="text-sm font-black text-[#061138]">
                  {mediaSheetMode === 'COVER'
                    ? 'تصویر کاور کسب‌وکار (۱۶:۹)'
                    : 'عکس پروفایل کسب‌وکار (دایره‌ای)'}
                </h3>
                <p className="text-[11px] font-semibold text-[#64748B] mt-0.5">
                  {mediaSheetMode === 'COVER'
                    ? 'پس از انتخاب تصویر، می‌توانید کادر ۱۶:۹ آن را تنظیم کنید.'
                    : 'عکس دلخواه خود را انتخاب کنید تا در کادر دایره‌ای برش و تنظیم شود.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMediaSheetMode(null)}
                className="w-8 h-8 rounded-full border border-[#E2E8F0] inline-flex items-center justify-center text-[#061138] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  if (mediaSheetMode === 'COVER') {
                    coverFileInputRef.current?.click();
                  } else {
                    avatarFileInputRef.current?.click();
                  }
                }}
                className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#0057FF] p-3.5 flex items-center gap-3 text-xs font-extrabold text-[#061138] cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 text-[#0057FF]" />
                <span>
                  {mediaSheetMode === 'COVER'
                    ? 'انتخاب تصویر کاور از گالری گوشی یا سیستم'
                    : 'انتخاب عکس پروفایل از گالری گوشی یا سیستم'}
                </span>
              </button>

              {mediaSheetMode === 'COVER' && canEditUploadedCover ? (
                <button
                  type="button"
                  onClick={() => handleOpenMediaCropEditor('COVER')}
                  className="w-full rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 p-3 flex items-center justify-center gap-2 text-xs font-extrabold text-[#0057FF] cursor-pointer transition-colors"
                >
                  <Crop className="w-4 h-4" />
                  <span>ویرایش و تنظیم کادر تصویر فعلی</span>
                </button>
              ) : null}

              {mediaSheetMode === 'AVATAR' && canEditUploadedAvatar ? (
                <button
                  type="button"
                  onClick={() => handleOpenMediaCropEditor('AVATAR')}
                  className="w-full rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 p-3 flex items-center justify-center gap-2 text-xs font-extrabold text-[#0057FF] cursor-pointer transition-colors"
                >
                  <Crop className="w-4 h-4" />
                  <span>ویرایش و تنظیم کادر دایره‌ای فعلی</span>
                </button>
              ) : null}
            </div>

            {mediaSheetMode === 'COVER' ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#64748B]">
                  یا انتخاب سریع کاور از گالری آماده تایم‌تو:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {ONBOARDING_COVER_PRESETS.map((cov) => (
                    <button
                      key={cov.id}
                      type="button"
                      onClick={() => {
                        setRawCoverSourceUrl('');
                        updateOnboardingDraft({ coverUrl: cov.url });
                        setMediaSheetMode(null);
                      }}
                      className="relative aspect-[16/9] rounded-2xl overflow-hidden border-2 border-transparent hover:border-[#0057FF] cursor-pointer group"
                    >
                      <img
                        src={cov.url}
                        alt={cov.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-black/55 text-white text-[10px] font-bold py-1 px-2 truncate">
                        {cov.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ==========================================
          ویرایشگر و برش تصویر کاور (۱۶:۹) و پروفایل (دایره‌ای)
      ========================================== */}
      <InstagramCropModal
        isOpen={Boolean(cropEditorState)}
        imageSrc={cropEditorState?.imageSrc || ''}
        aspectRatio={cropEditorState?.target === 'COVER' ? 16 / 9 : 1}
        isRoundMask={cropEditorState?.target === 'AVATAR'}
        title={
          cropEditorState?.target === 'COVER'
            ? 'تنظیم کادر تصویر کاور (۱۶:۹)'
            : 'تنظیم عکس پروفایل در کادر دایره‌ای'
        }
        initialZoom={cropEditorState?.target === 'COVER' ? coverZoom : avatarZoom}
        initialPan={cropEditorState?.target === 'COVER' ? coverPan : avatarPan}
        initialRotation={0}
        initialFlipH={false}
        onCancel={() => setCropEditorState(null)}
        onApply={async (next) => {
          if (!cropEditorState) return;
          const isCover = cropEditorState.target === 'COVER';
          const outW = isCover ? 1280 : 720;
          const outH = isCover ? 720 : 720;
          try {
            const croppedDataUrl = await renderPositionedPhotoDataUrl(
              cropEditorState.imageSrc,
              next.zoom,
              next.pan.x,
              next.pan.y,
              outW,
              outH,
              next.rotation,
              next.flipH
            );
            if (isCover) {
              setCoverZoom(next.zoom);
              setCoverPan(next.pan);
              updateOnboardingDraft({ coverUrl: croppedDataUrl });
              showToast('تصویر کاور با ابعاد استاندارد ذخیره شد.');
            } else {
              setAvatarZoom(next.zoom);
              setAvatarPan(next.pan);
              updateOnboardingDraft({ avatarUrl: croppedDataUrl });
              showToast('عکس پروفایل در کادر دایره‌ای ذخیره شد.');
            }
          } catch {
            if (isCover) {
              updateOnboardingDraft({ coverUrl: cropEditorState.imageSrc });
            } else {
              updateOnboardingDraft({ avatarUrl: cropEditorState.imageSrc });
            }
          } finally {
            setCropEditorState(null);
          }
        }}
      />
    </div>
  );
};

/** ۳. پیش‌نمایش صفحه اختصاصی (/business/preview) — هدایت هماهنگ با جریان جدید */
export const BusinessPreviewStepPage: React.FC = () => {
  const navigate = useNavigate();
  useEffect(() => {
    navigate('/business/onboarding?stage=celebration', { replace: true });
  }, [navigate]);
  return null;
};

/** ۴. تکمیل پرونده و کد ملی اختیاری (/business/verification) */
export const BusinessVerificationStepPage: React.FC = () => {
  const navigate = useNavigate();
  const { onboardingDraft, updateOnboardingDraft, submitBusinessOnboarding } =
    usePrototypeData();

  return (
    <div dir="rtl" className="min-h-screen bg-white py-8 px-4">
      <div className="max-w-[460px] mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/business/onboarding?stage=step6')}
            className="w-10 h-10 rounded-full border border-[#E2E8F0] inline-flex items-center justify-center text-[#061138] cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <span className="text-sm font-black text-[#061138]">
            دریافت نشان «مرکز تاییدشده» (اختیاری)
          </span>
          <span className="text-xs font-bold text-[#64748B]">اختیاری</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-start gap-3 text-xs text-[#061138]">
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#0057FF]" />
          <div className="space-y-1">
            <p className="font-extrabold">
              تکمیل این بخش کاملاً اختیاری است
            </p>
            <p className="text-[#334155] leading-relaxed">
              درج کد ملی یا شماره پروانه کسب صرفاً برای اعطای نشان سبز «مرکز تاییدشده» در کنار نام سالن شماست.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="ver-nid" className="block text-xs font-extrabold text-[#334155]">
              کد ملی مدیر مسئول (اختیاری)
            </label>
            <input
              id="ver-nid"
              dir="ltr"
              placeholder="1270000000"
              value={onboardingDraft.nationalIdNumber}
              onChange={(e) =>
                updateOnboardingDraft({ nationalIdNumber: e.target.value })
              }
              className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm font-bold"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ver-license" className="block text-xs font-extrabold text-[#334155]">
              شماره پروانه کسب یا مدرک مهارتی (اختیاری)
            </label>
            <input
              id="ver-license"
              dir="ltr"
              placeholder="SNF-1405-88412"
              value={onboardingDraft.licenseCode}
              onChange={(e) =>
                updateOnboardingDraft({ licenseCode: e.target.value })
              }
              className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm font-bold"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            await submitBusinessOnboarding();
            navigate('/business/onboarding?stage=celebration');
          }}
          className="w-full rounded-2xl bg-[#061138] hover:bg-[#0B1E5B] text-white py-3.5 px-6 text-sm font-black cursor-pointer"
        >
          تایید و مشاهده صفحه آنلاین
        </button>
      </div>
    </div>
  );
};

/** ۵. انتخاب پلن اشتراک یا شروع رایگان (/business/ready) */
export const BusinessReadyStepPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    onboardingDraft,
    updateOnboardingDraft,
    plans,
    activePlanId,
    setActivePlanId,
    showToast,
  } = usePrototypeData();

  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlanItem | null>(
    null
  );

  const selectedPlanId =
    onboardingDraft.selectedPlanId || activePlanId || 'plan-free-start';

  const handleChoosePlan = (plan: SubscriptionPlanItem) => {
    if (plan.monthlyPriceToman === 0) {
      setActivePlanId(plan.id);
      updateOnboardingDraft({ selectedPlanId: plan.id });
      saveOnboardingProgressToStorage({
        phase: 'COMPLETED',
        wizardStage: 'CELEBRATION',
        phone: onboardingDraft.phone || undefined,
      });
      showToast(
        'پروفایل شما با «۱۰ نوبت اول رایگان» فعال شد.',
        'success'
      );
      navigate('/app');
      return;
    }
    setCheckoutPlan(plan);
  };

  return (
    <div dir="rtl" className="min-h-screen bg-white py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#ECFDF5] text-[#10B981] inline-flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-[#061138]">
                کسب‌وکار شما آنلاین شد — انتخاب پلن یا شروع رایگان
              </h1>
              <p className="text-xs text-[#64748B]">
                ۱۰ نوبت اول شما طی ۷ روز از تکمیل پروفایل کاملاً رایگان است
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              saveOnboardingProgressToStorage({
                phase: 'COMPLETED',
                wizardStage: 'CELEBRATION',
                phone: onboardingDraft.phone || undefined,
              });
              navigate('/app');
            }}
          >
            <span>ورود مستقیم به پیشخوان</span>
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {plans.map((plan) => {
            const isSelected = selectedPlanId === plan.id;
            const isFree = plan.monthlyPriceToman === 0;
            return (
              <Card
                key={plan.id}
                className={`rounded-3xl flex flex-col justify-between space-y-5 transition-all ${
                  plan.isRecommended
                    ? 'border-2 border-[#0057FF] ring-4 ring-[#0057FF]/10 bg-white'
                    : isSelected
                      ? 'border-2 border-[#061138] bg-white'
                      : 'border border-[#CBD5E1] bg-white'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-[#061138]">
                      {plan.name}
                    </h3>
                    {plan.isRecommended ? (
                      <span className="px-3 py-1 rounded-full bg-[#0057FF] text-white text-[11px] font-extrabold">
                        پرفروش‌ترین
                      </span>
                    ) : isFree ? (
                      <span className="px-2.5 py-1 rounded-full bg-[#F3F6FC] text-[#334155] text-[11px] font-bold border border-[#CBD5E1]">
                        ۱۰ نوبت رایگان · ۷ روز
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-[#061138] text-[#00E5FF] text-[11px] font-extrabold inline-flex items-center gap-1">
                        <Crown className="w-3 h-3" />
                        <span>VIP</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#334155] leading-relaxed">
                    {plan.audience}
                  </p>

                  <div className="py-3 border-y border-[#E2E8F0]">
                    <span className="text-2xl font-extrabold text-[#061138] tabular-nums">
                      {formatPriceToman(plan.monthlyPriceToman)}
                    </span>
                    <span className="text-xs text-[#334155] mr-1.5">
                      {isFree ? ' (شروع رایگان)' : '/ ماهانه'}
                    </span>
                  </div>

                  <ul className="space-y-2 pt-1">
                    {plan.features.map((feat, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-[#061138]"
                      >
                        <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  variant={plan.isRecommended ? 'primary' : 'outline'}
                  size="lg"
                  fullWidth
                  onClick={() => handleChoosePlan(plan)}
                >
                  {isFree ? (
                    <>
                      <span>شروع رایگان و ورود به پنل</span>
                      <ArrowLeft className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>پرداخت و فعال‌سازی {plan.name}</span>
                    </>
                  )}
                </Button>
              </Card>
            );
          })}
        </div>

        <EasyCheckoutModal
          isOpen={Boolean(checkoutPlan)}
          onClose={() => setCheckoutPlan(null)}
          item={
            checkoutPlan
              ? {
                  itemType: 'PLAN',
                  itemId: checkoutPlan.id,
                  itemTitle: `اشتراک ماهانه «${checkoutPlan.name}»`,
                  baseAmountToman: checkoutPlan.monthlyPriceToman,
                }
              : null
          }
          businessId={`biz-onb-${onboardingDraft.slug || 'custom'}`}
          businessName={onboardingDraft.businessName || 'سالن زیبایی شما'}
          onPaymentSuccess={() => {
            if (checkoutPlan) {
              setActivePlanId(checkoutPlan.id);
              updateOnboardingDraft({ selectedPlanId: checkoutPlan.id });
            }
            saveOnboardingProgressToStorage({
              phase: 'COMPLETED',
              wizardStage: 'CELEBRATION',
              phone: onboardingDraft.phone || undefined,
            });
            setCheckoutPlan(null);
            navigate('/app');
          }}
        />
      </div>
    </div>
  );
};
