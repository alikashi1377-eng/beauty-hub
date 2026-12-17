import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  Gift,
  GraduationCap,
  Heart,
  HelpCircle,
  Home,
  Instagram,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  MessageSquarePlus,
  Phone,
  Plus,
  ReceiptText,
  Send,
  Share2,
  Sparkles,
  Star,
  Store,
  Ticket,
  User,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { ThemeToggleIconButton } from '../../components/ui/ThemeToggleIconButton';
import { PWAProfileInstallRow } from '../../components/ui/PWAInstallPrompt';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { CustomerMinimalBottomNav } from '../../components/customer/CustomerMinimalBottomNav';
import {
  findCustomerAvatarByUrlOrId,
  getAvatarsForGender,
  resolveCustomerAvatarSrc,
  TIMETO_CUSTOMER_AVATARS,
} from '../../data/timetoAvatars';
import {
  CustomerGenderChoice,
  filterCustomerRewardsDiscountCodes,
  filterCustomerWorkshopRegistrations,
  JALALI_MONTH_NAMES,
  generateCustomerReferralCode,
  resolveBusinessRatingDisplay,
} from '../../utils/customerPortalLogic';
import {
  formatHappyHoursSummaryPersian,
  formatRemainingTimePersian,
} from '../../utils/discountCodeLogic';
import {
  formatPriceToman,
  normalizeIranMobileInput,
  toPersianDigits,
} from '../../utils/formatters';
import {
  normalizeReferralCodeInput,
  REFERRER_REWARD_TOMAN,
} from '../../utils/referralEngine';
import {
  disableCustomerBrowserNotifications,
  getCustomerNotificationUiStatus,
  requestCustomerBrowserNotifications,
} from '../../utils/customerNotifications';
import { matchAppointmentOwnedByCustomer } from '../../utils/appointmentSync';
import { canCustomerUpgradeToBusiness } from '../../utils/panelBusinessLogic';
import { resolveCustomerProfileBusinessAction } from '../../utils/businessResolution';
import { readOnboardingProgressFromStorage } from '../../utils/businessOnboardingCatalog';
import { isAutoPreviewDemoUser } from '../../utils/landingRedirectLogic';
import { useCustomerTheme } from '../../utils/customerTheme';
import {
  filterVisibleSupportTickets,
  SupportTicketFieldErrors,
  validateSupportTicketInput,
} from '../../utils/supportCenterLogic';
import { AppointmentStatus, BusinessType } from '../../types';
import {
  CUSTOMER_EXTRA_PROFILE_PREFIX,
} from './CustomerAuthFlowPage';

const BIRTH_YEARS = Array.from({ length: 65 }, (_, i) => String(1390 - i));
const BIRTH_DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));

interface CustomerExtraProfileData {
  firstName?: string;
  lastName?: string;
  gender?: CustomerGenderChoice;
  birthDay?: string;
  birthMonth?: string;
  birthYear?: string;
  birthDateJalali?: string;
  avatarId?: string;
  avatarUrl?: string;
  smsReminder?: boolean;
}

function readExtraProfile(phone?: string | null): CustomerExtraProfileData {
  if (!phone) return {};
  try {
    const raw = window.localStorage.getItem(
      `${CUSTOMER_EXTRA_PROFILE_PREFIX}${phone}`
    );
    if (!raw) return {};
    return JSON.parse(raw) as CustomerExtraProfileData;
  } catch {
    return {};
  }
}

function saveExtraProfile(
  phone: string | undefined,
  patch: CustomerExtraProfileData
): void {
  if (!phone) return;
  try {
    const prev = readExtraProfile(phone);
    window.localStorage.setItem(
      `${CUSTOMER_EXTRA_PROFILE_PREFIX}${phone}`,
      JSON.stringify({ ...prev, ...patch })
    );
  } catch {
    // ignore
  }
}

function parseSplitName(fullName?: string): { first: string; last: string } {
  const clean = String(fullName || '').trim();
  if (!clean) return { first: '', last: '' };
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { first: parts[0], last: '' };
  return {
    first: parts[0],
    last: parts.slice(1).join(' '),
  };
}

/** نوار سرصفحه مشترک مینیمال در زیرصفحه‌های حساب کاربری */
export const CustomerMinimalSubHeader: React.FC<{
  title: string;
  backTo?: string;
  onBack?: () => void;
  showThemeToggle?: boolean;
}> = ({ title, backTo = '/me', onBack, showThemeToggle = false }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    navigate(backTo);
  };

  return (
    <header className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 px-3.5 py-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 shadow-[0_6px_20px_-14px_rgba(6,17,56,0.08)]">
      <div className="justify-self-start">
        <button
          type="button"
          onClick={handleBack}
          aria-label="بازگشت"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#475569] dark:text-slate-300 hover:bg-[#F3F6FC] dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <h1 className="text-sm sm:text-base font-black text-[#061138] dark:text-white truncate text-center">
        {title}
      </h1>

      <div className="justify-self-end flex items-center gap-1.5">
        {showThemeToggle ? (
          <ThemeToggleIconButton testId="customer-account-theme-toggle" />
        ) : null}
        <Link
          to="/intro"
          aria-label="صفحه معرفی تایم تو"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#94A3B8] dark:text-slate-400 hover:bg-[#F3F6FC] dark:hover:bg-slate-800 hover:text-[#061138] dark:hover:text-white transition-colors shrink-0"
        >
          <Home className="w-4 h-4" />
        </Link>
      </div>
    </header>
  );
};

/**
 * ۱. هاب اصلی حساب کاربری مشتری (/me/profile)
 * مطابق با ساختار دسته‌بندی‌شده جدید + انتقال کامل امکانات قبلی (کیف پول، منتخب‌ها، تراکنش‌ها، کد معرف، باشگاه مشتریان، تم روشن/تیره و ارتقا به خدمت‌دهنده)
 */
export const CustomerMinimalAccountHubPage: React.FC = () => {
  const navigate = useNavigate();
  useCustomerTheme();
  const {
    authUser,
    ownedBusinessId,
    businesses,
    appointments,
    workshopRegistrations,
    bookingDraft,
    favoriteBusinessIds,
    favoriteSpecialistIds,
    customerWalletBalanceToman,
    logoutUser,
    openAuthModal,
    showToast,
  } = usePrototypeData();

  const [providerSheetOpen, setProviderSheetOpen] = useState(false);
  const customerNotifKey = authUser?.phone || authUser?.userId || null;
  const [notifStatus, setNotifStatus] = useState(() =>
    getCustomerNotificationUiStatus(customerNotifKey)
  );
  const [notifBusy, setNotifBusy] = useState(false);

  useEffect(() => {
    setNotifStatus(getCustomerNotificationUiStatus(customerNotifKey));
  }, [customerNotifKey]);

  const handleToggleCustomerNotifications = async () => {
    if (notifBusy) return;
    if (notifStatus.enabled) {
      disableCustomerBrowserNotifications(customerNotifKey);
      setNotifStatus(getCustomerNotificationUiStatus(customerNotifKey));
      showToast('اعلان‌های گوشی برای این دستگاه غیرفعال شد.', 'info');
      return;
    }
    setNotifBusy(true);
    try {
      const result = await requestCustomerBrowserNotifications(customerNotifKey);
      setNotifStatus(getCustomerNotificationUiStatus(customerNotifKey));
      if (result.status === 'granted') {
        showToast(
          'اعلان‌های گوشی فعال شد! تایید، لغو، جابه‌جایی و یادآوری نوبت‌ها و ورکشاپ‌ها برایتان ارسال می‌شود.',
          'success'
        );
      } else if (result.status === 'denied') {
        showToast(
          'دسترسی اعلان در مرورگر مسدود است. از تنظیمات مرورگر یا گوشی اعلان این سایت را مجاز کنید.',
          'warning'
        );
      } else if (result.status === 'unsupported') {
        showToast(
          'این مرورگر از اعلان‌های مستقیم دستگاه پشتیبانی نمی‌کند.',
          'warning'
        );
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const extra = useMemo(
    () => readExtraProfile(authUser?.phone),
    [authUser?.phone, authUser?.avatarUrl]
  );

  const defaultAvatarSrc = useMemo(
    () =>
      getAvatarsForGender(extra.gender === 'MALE' ? 'MALE' : 'FEMALE')[0]
        ?.src || TIMETO_CUSTOMER_AVATARS[0].src,
    [extra.gender]
  );

  const resolvedAvatarSrc = useMemo(
    () =>
      resolveCustomerAvatarSrc({
        avatarUrl: authUser?.avatarUrl,
        fallbackAvatarUrl: extra.avatarUrl,
        avatarId: extra.avatarId,
        gender: extra.gender,
      }),
    [authUser?.avatarUrl, extra.avatarUrl, extra.avatarId, extra.gender]
  );

  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const avatarSrc =
    failedAvatarUrl === resolvedAvatarSrc ? defaultAvatarSrc : resolvedAvatarSrc;

  const onboardingProgress = readOnboardingProgressFromStorage();
  const profileBusinessAction = resolveCustomerProfileBusinessAction({
    authUser,
    ownedBusinessId,
    businesses,
    onboardingProgress,
  });
  const canUpgrade =
    profileBusinessAction === 'UPGRADE' ||
    profileBusinessAction === 'LOGIN_TO_UPGRADE' ||
    canCustomerUpgradeToBusiness({
      authUser,
      ownedBusinessId,
      businesses,
    });

  const favoritesCount =
    favoriteBusinessIds.length + favoriteSpecialistIds.length;
  const myAppointments = appointments.filter((a) =>
    matchAppointmentOwnedByCustomer(a, authUser, bookingDraft)
  );
  const myWorkshopsCount = useMemo(
    () =>
      filterCustomerWorkshopRegistrations(
        workshopRegistrations,
        authUser?.phone,
        isAutoPreviewDemoUser(authUser)
      ).length,
    [workshopRegistrations, authUser]
  );
  const loyaltyPoints = myAppointments.length * 150;

  const handleOpenUpgradeModal = (providerSubType: 'SALON' | 'SPECIALIST') => {
    setProviderSheetOpen(false);
    navigate(
      providerSubType === 'SPECIALIST'
        ? '/business/register?type=specialist'
        : '/business/register'
    );
  };

  const handleLogout = () => {
    navigate('/', { replace: true });
    void logoutUser();
  };

  return (
    <div
      data-testid="customer-minimal-profile"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-5">
        <CustomerMinimalSubHeader
          title="حساب کاربری"
          backTo="/me"
          showThemeToggle
        />

        {/* کارت هویت کاربر بالای لیست */}
        <Link
          to="/me/profile/edit"
          data-testid="customer-hub-identity-card"
          className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 px-4 py-3.5 flex items-center justify-between gap-3 shadow-[0_8px_24px_-14px_rgba(6,17,56,0.07)] hover:border-[#0057FF]/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={avatarSrc}
              alt={authUser?.fullName || 'کاربر تایم تو'}
              width={56}
              height={56}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => {
                if (avatarSrc !== defaultAvatarSrc) {
                  setFailedAvatarUrl(resolvedAvatarSrc);
                }
              }}
              className="w-14 h-14 rounded-full object-cover bg-[#EEF3FA] dark:bg-slate-800 border-2 border-[#E6EDF7] dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0 text-right space-y-0.5">
              <p className="text-sm font-black text-[#061138] dark:text-white truncate">
                {authUser?.fullName || 'کاربر تایم تو'}
              </p>
              {authUser?.phone ? (
                <p
                  dir="ltr"
                  className="text-xs font-semibold text-[#64748B] dark:text-slate-400 tabular-nums text-right"
                >
                  {toPersianDigits(authUser.phone)}
                </p>
              ) : null}
              <p className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                ویرایش اطلاعات
              </p>
            </div>
          </div>
          <ChevronLeft className="w-4 h-4 text-[#94A3B8] shrink-0" />
        </Link>

        {/* کارت نصب وب‌اپلیکیشن روی گوشی */}
        <PWAProfileInstallRow variant="card" />

        {/* بخش ۱: عمومی */}
        <section className="space-y-2">
          <h2 className="px-2 text-xs font-bold text-[#64748B] dark:text-slate-400">
            عمومی
          </h2>
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 divide-y divide-[#F1F5F9] dark:divide-slate-800 overflow-hidden shadow-[0_6px_20px_-14px_rgba(6,17,56,0.05)]">
            <Link
              to="/me/profile/edit"
              data-testid="hub-link-profile-edit"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <User className="w-4 h-4 text-[#475569] dark:text-slate-400" />
                <span>اطلاعات کاربری</span>
              </span>
              <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
            </Link>

            <button
              type="button"
              onClick={handleToggleCustomerNotifications}
              disabled={notifBusy}
              data-testid="hub-btn-customer-notifications"
              className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors cursor-pointer disabled:opacity-60"
            >
              <span className="inline-flex items-center gap-3">
                <Bell
                  className={`w-4 h-4 ${
                    notifStatus.enabled
                      ? 'text-[#0057FF] dark:text-[#38BDF8]'
                      : 'text-[#475569] dark:text-slate-400'
                  }`}
                />
                <span>اعلان‌های گوشی و مرورگر</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                <span
                  className={
                    notifStatus.enabled
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : notifStatus.permission === 'denied'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-[#94A3B8]'
                  }
                >
                  {notifStatus.enabled
                    ? 'فعال'
                    : notifStatus.permission === 'denied'
                      ? 'مسدود در مرورگر'
                      : notifStatus.permission === 'unsupported'
                        ? 'پشتیبانی نمی‌شود'
                        : 'غیرفعال'}
                </span>
                <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
              </span>
            </button>

            <Link
              to="/me/referral"
              data-testid="hub-link-referral"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <Gift className="w-4 h-4 text-[#475569] dark:text-slate-400" />
                <span>کد معرف من</span>
              </span>
              <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
            </Link>

            <Link
              to="/me/rewards"
              data-testid="hub-link-rewards"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <Award className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
                <span>امتیازات و باشگاه مشتریان</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                <span>{toPersianDigits(loyaltyPoints)} امتیاز</span>
                <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
              </span>
            </Link>
          </div>
        </section>

        {/* بخش ۲: رزرو */}
        <section className="space-y-2">
          <h2 className="px-2 text-xs font-bold text-[#64748B] dark:text-slate-400">
            رزرو
          </h2>
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 divide-y divide-[#F1F5F9] dark:divide-slate-800 overflow-hidden shadow-[0_6px_20px_-14px_rgba(6,17,56,0.05)]">
            <Link
              to="/me/appointments"
              data-testid="hub-link-appointments"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <Clock className="w-4 h-4 text-[#475569] dark:text-slate-400" />
                <span>رزروهای قبلی</span>
              </span>
              <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
            </Link>

            <Link
              to="/me/appointments?tab=workshops"
              data-testid="hub-link-my-workshops"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <GraduationCap className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
                <span>دوره‌ها و ورکشاپ‌های من</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#94A3B8] tabular-nums">
                {myWorkshopsCount > 0 ? (
                  <span className="font-bold text-[#0057FF] dark:text-[#38BDF8]">
                    {toPersianDigits(myWorkshopsCount)} دوره
                  </span>
                ) : null}
                <ChevronLeft className="w-4 h-4" />
              </span>
            </Link>

            <Link
              to="/me/favorites"
              data-testid="hub-link-favorites"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <Heart className="w-4 h-4 text-[#475569] dark:text-slate-400" />
                <span>سالن‌ها و متخصصان منتخب</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#94A3B8] tabular-nums">
                {favoritesCount > 0 ? (
                  <span>{toPersianDigits(favoritesCount)} مورد</span>
                ) : null}
                <ChevronLeft className="w-4 h-4" />
              </span>
            </Link>
          </div>
        </section>

        {/* بخش ۳: بانک و مالی */}
        <section className="space-y-2">
          <h2 className="px-2 text-xs font-bold text-[#64748B] dark:text-slate-400">
            بانک و مالی
          </h2>
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 divide-y divide-[#F1F5F9] dark:divide-slate-800 overflow-hidden shadow-[0_6px_20px_-14px_rgba(6,17,56,0.05)]">
            <Link
              to="/me/wallet"
              data-testid="hub-link-wallet"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <Wallet className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
                <span>کیف پول من</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                <span>{formatPriceToman(customerWalletBalanceToman)}</span>
                <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
              </span>
            </Link>

            <Link
              to="/me/transactions"
              data-testid="hub-link-transactions"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <ReceiptText className="w-4 h-4 text-[#475569] dark:text-slate-400" />
                <span>سابقه تراکنشات</span>
              </span>
              <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
            </Link>
          </div>
        </section>

        {/* بخش ۴: پشتیبانی و ارتقا به خدمت‌دهنده */}
        <section className="space-y-2">
          <h2 className="px-2 text-xs font-bold text-[#64748B] dark:text-slate-400">
            پشتیبانی
          </h2>
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 divide-y divide-[#F1F5F9] dark:divide-slate-800 overflow-hidden shadow-[0_6px_20px_-14px_rgba(6,17,56,0.05)]">
            <Link
              to="/me/help"
              data-testid="hub-link-help"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <HelpCircle className="w-4 h-4 text-[#475569] dark:text-slate-400" />
                <span>راهنما و ارسال تیکت</span>
              </span>
              <ChevronLeft className="w-4 h-4 text-[#94A3B8]" />
            </Link>

            <a
              href="tel:09138201042"
              data-testid="hub-link-direct-call"
              className="px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-bold text-[#061138] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#475569] dark:text-slate-400" />
                <span>تماس مستقیم</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#94A3B8] tabular-nums">
                <span dir="ltr">{toPersianDigits('09138201042')}</span>
                <ChevronLeft className="w-4 h-4" />
              </span>
            </a>

            {profileBusinessAction === 'ENTER_PANEL' ? (
              <Link
                to="/app"
                className="w-full px-4 py-3.5 min-h-[54px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0B1E5B] text-white flex items-center justify-between text-xs sm:text-[13px] font-black transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <Store className="w-4 h-4 text-white" />
                  <span>ورود به پیشخوان کسب‌وکار من</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-white/80" />
              </Link>
            ) : profileBusinessAction === 'RESUME_ONBOARDING' ? (
              <Link
                to="/business/onboarding"
                className="w-full px-4 py-3.5 min-h-[54px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0B1E5B] text-white flex items-center justify-between text-xs sm:text-[13px] font-black transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <Store className="w-4 h-4 text-white" />
                  <span>ادامه تکمیل ثبت‌نام کسب‌وکار من</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-white/80" />
              </Link>
            ) : profileBusinessAction === 'ENTER_ADMIN' ? (
              <Link
                to="/admin"
                className="w-full px-4 py-3.5 min-h-[54px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0B1E5B] text-white flex items-center justify-between text-xs sm:text-[13px] font-black transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <Store className="w-4 h-4 text-white" />
                  <span>ورود به پنل مدیریت کل سامانه</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-white/80" />
              </Link>
            ) : canUpgrade ? (
              <button
                type="button"
                onClick={() => setProviderSheetOpen(true)}
                data-testid="hub-become-provider-btn"
                className="w-full px-4 py-3.5 min-h-[54px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0B1E5B] text-white flex items-center justify-between text-xs sm:text-[13px] font-black transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-3">
                  <Store className="w-4 h-4 text-white" />
                  <span>خدمت‌دهنده شوید!</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-white/80" />
              </button>
            ) : null}
          </div>
        </section>

        {/* دکمه خروج یا ورود برای کاربر مهمان */}
        <div className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 overflow-hidden shadow-[0_6px_20px_-14px_rgba(6,17,56,0.05)]">
          {authUser && !isAutoPreviewDemoUser(authUser) ? (
            <button
              type="button"
              onClick={handleLogout}
              data-testid="customer-logout-btn"
              className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-extrabold text-[#DC2626] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-950/30 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-3">
                <LogOut className="w-4 h-4" />
                <span>خروج از حساب کاربری</span>
              </span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          ) : (
            <Link
              to="/login?redirect=%2Fme%2Fprofile"
              className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between text-xs sm:text-[13px] font-extrabold text-[#0057FF] hover:bg-[#F3F7FF] dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <User className="w-4 h-4" />
                <span>ورود یا ثبت‌نام با شماره موبایل</span>
              </span>
              <ChevronLeft className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>

      {/* مودال انتخاب نوع خدمت‌دهنده برای ارتقا */}
      {providerSheetOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ثبت سالن یا فعالیت به عنوان متخصص"
          onClick={() => setProviderSheetOpen(false)}
          className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] bg-white dark:bg-slate-900 rounded-[24px] border border-[#E8EEF6] dark:border-slate-800 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#061138] dark:text-white">
                صاحب سالن هستید یا متخصص مستقل؟
              </h3>
              <button
                type="button"
                onClick={() => setProviderSheetOpen(false)}
                aria-label="بستن"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
              با همین شماره موبایل، صفحه اختصاصی نوبت‌دهی خود را بسازید و وارد مراحل تکمیل پیشخوان شوید.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleOpenUpgradeModal('SALON')}
                className="w-full p-3.5 rounded-2xl bg-[#0057FF] hover:bg-[#0044CC] text-white flex items-center justify-between text-right transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Store className="w-5 h-5 shrink-0" />
                  <span>
                    <span className="block text-xs font-black">
                      ثبت سالن زیبایی / مرکز
                    </span>
                    <span className="block text-[11px] text-white/80">
                      مدیریت خدمات، پرسنل و نوبت‌دهی آنلاین
                    </span>
                  </span>
                </span>
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleOpenUpgradeModal('SPECIALIST')}
                className="w-full p-3.5 rounded-2xl bg-[#F3F6FC] dark:bg-slate-800 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 text-[#061138] dark:text-white flex items-center justify-between text-right transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-[#0057FF] dark:text-[#38BDF8] shrink-0" />
                  <span>
                    <span className="block text-xs font-black">
                      ثبت‌نام به عنوان متخصص مستقل
                    </span>
                    <span className="block text-[11px] text-[#64748B] dark:text-slate-400">
                      ویترین تخصصی شخصی و تقویم رزرو مستقیم
                    </span>
                  </span>
                </span>
                <ChevronLeft className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <CustomerMinimalBottomNav />
    </div>
  );
};

/**
 * ۲. صفحه ویرایش اطلاعات کاربری (/me/profile/edit)
 * مطابق تصویر ۲۱۸ + تغییر آواتار فیلترشده بر اساس جنسیت + تغییر شهر، تولد و رمز عبور
 */
export const CustomerMinimalProfileEditPage: React.FC = () => {
  const { authUser, updateCustomerProfile, setAccountPassword, showToast } =
    usePrototypeData();
  useCustomerTheme();

  const extra = useMemo(
    () => readExtraProfile(authUser?.phone),
    [authUser?.phone]
  );

  const initialNames = parseSplitName(authUser?.fullName);
  const [firstName, setFirstName] = useState(
    extra.firstName || initialNames.first
  );
  const [lastName, setLastName] = useState(
    extra.lastName || initialNames.last
  );
  const [gender, setGender] = useState<CustomerGenderChoice>(
    authUser?.gender === 'MALE' || extra.gender === 'MALE' ? 'MALE' : 'FEMALE'
  );
  const [city, setCity] = useState(authUser?.defaultCity || 'اصفهان');
  const [birthDay, setBirthDay] = useState(
    authUser?.birthDay || extra.birthDay || ''
  );
  const [birthMonth, setBirthMonth] = useState(
    authUser?.birthMonth || extra.birthMonth || ''
  );
  const [birthYear, setBirthYear] = useState(
    authUser?.birthYear || extra.birthYear || ''
  );
  const [smsReminder, setSmsReminder] = useState(extra.smsReminder !== false);
  const [avatarUrl, setAvatarUrl] = useState(() =>
    resolveCustomerAvatarSrc({
      avatarUrl: authUser?.avatarUrl,
      fallbackAvatarUrl: extra.avatarUrl,
      avatarId: extra.avatarId,
      gender: authUser?.gender || extra.gender,
    })
  );
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  useEffect(() => {
    if (!authUser) return;
    const split = parseSplitName(authUser.fullName);
    const curExtra = readExtraProfile(authUser.phone);
    setFirstName(curExtra.firstName || split.first);
    setLastName(curExtra.lastName || split.last);
    if (authUser.gender) {
      setGender(authUser.gender);
    } else if (curExtra.gender) {
      setGender(curExtra.gender);
    }
    if (authUser.birthDay !== undefined) {
      setBirthDay(authUser.birthDay || '');
    } else if (curExtra.birthDay) {
      setBirthDay(curExtra.birthDay);
    }
    if (authUser.birthMonth !== undefined) {
      setBirthMonth(authUser.birthMonth || '');
    } else if (curExtra.birthMonth) {
      setBirthMonth(curExtra.birthMonth);
    }
    if (authUser.birthYear !== undefined) {
      setBirthYear(authUser.birthYear || '');
    } else if (curExtra.birthYear) {
      setBirthYear(curExtra.birthYear);
    }
    if (authUser.defaultCity) setCity(authUser.defaultCity);
    setAvatarUrl(
      resolveCustomerAvatarSrc({
        avatarUrl: authUser.avatarUrl,
        fallbackAvatarUrl: curExtra.avatarUrl,
        avatarId: curExtra.avatarId,
        gender: authUser.gender || curExtra.gender,
      })
    );
  }, [authUser]);

  const genderAvatars = useMemo(() => getAvatarsForGender(gender), [gender]);

  // اگر کاربر جنسیت را تغییر داد و آواتار فعلی مربوط به جنسیت دیگر بود، اولین آواتار همان جنسیت انتخاب شود
  useEffect(() => {
    if (
      genderAvatars.length > 0 &&
      !genderAvatars.some((a) => a.src === avatarUrl)
    ) {
      setAvatarUrl(genderAvatars[0].src);
    }
  }, [genderAvatars, avatarUrl]);

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      showToast('لطفاً نام و نام خانوادگی خود را کامل وارد کنید.', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const matchedAvatar = findCustomerAvatarByUrlOrId(avatarUrl);
      const normalizedAvatarUrl = matchedAvatar?.src || avatarUrl;
      const resolvedBirthDateJalali =
        birthDay && birthMonth && birthYear
          ? `${birthDay} ${birthMonth} ${birthYear}`
          : '';
      await updateCustomerProfile({
        fullName,
        defaultCity: city.trim() || 'اصفهان',
        avatarUrl: normalizedAvatarUrl,
        gender,
        birthDay,
        birthMonth,
        birthYear,
        birthDateJalali: resolvedBirthDateJalali,
      });
      saveExtraProfile(authUser?.phone, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
        birthDay,
        birthMonth,
        birthYear,
        birthDateJalali: resolvedBirthDateJalali || undefined,
        avatarId: matchedAvatar?.id || '',
        avatarUrl: normalizedAvatarUrl,
        smsReminder,
      });
      showToast('اطلاعات کاربری شما ذخیره شد.', 'success');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePickAvatar = async (nextSrc: string) => {
    const matchedAvatar = findCustomerAvatarByUrlOrId(nextSrc);
    const normalizedSrc = matchedAvatar?.src || nextSrc;
    setAvatarUrl(normalizedSrc);
    setAvatarPickerOpen(false);
    await updateCustomerProfile({ avatarUrl: normalizedSrc });
    saveExtraProfile(authUser?.phone, {
      gender,
      avatarId: matchedAvatar?.id || '',
      avatarUrl: normalizedSrc,
    });
    showToast('آواتار جدید شما ثبت شد.', 'success');
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      showToast('رمز عبور باید حداقل ۶ کاراکتر باشد.', 'warning');
      return;
    }
    setIsSavingPassword(true);
    try {
      const ok = await setAccountPassword(newPassword);
      if (ok) {
        setNewPassword('');
      }
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div
      data-testid="customer-minimal-profile-edit"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
        <CustomerMinimalSubHeader
          title="اطلاعات کاربری"
          backTo="/me/profile"
        />

        <form
          onSubmit={handleSaveInfo}
          className="bg-white dark:bg-slate-900 rounded-[24px] border border-[#E8EEF6] dark:border-slate-800 p-5 space-y-4 shadow-[0_8px_24px_-14px_rgba(6,17,56,0.07)]"
        >
          {/* آواتار و تغییر آواتار */}
          <div className="text-center space-y-2.5 pb-1">
            <div className="flex justify-center">
              <div className="w-24 h-24 rounded-full p-1 bg-[#EEF3FA] dark:bg-slate-800 ring-3 ring-[#0057FF]/15">
                <img
                  src={avatarUrl}
                  alt={firstName || 'آواتار کاربر'}
                  width={88}
                  height={88}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => {
                    const fallback =
                      genderAvatars[0]?.src || TIMETO_CUSTOMER_AVATARS[0].src;
                    if (avatarUrl !== fallback) {
                      setAvatarUrl(fallback);
                    }
                  }}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAvatarPickerOpen(true)}
              data-testid="customer-change-avatar-btn"
              className="text-xs font-extrabold text-[#0057FF] dark:text-[#38BDF8] hover:underline cursor-pointer"
            >
              تغییر آواتار
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#334155] dark:text-slate-300">
              نام
            </label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              data-testid="edit-first-name-input"
              className="w-full h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 border border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] text-xs font-bold text-[#061138] dark:text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#334155] dark:text-slate-300">
              نام خانوادگی
            </label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              data-testid="edit-last-name-input"
              className="w-full h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 border border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] text-xs font-bold text-[#061138] dark:text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#334155] dark:text-slate-300">
              جنسیت
            </label>
            <select
              value={gender}
              onChange={(e) =>
                setGender(
                  e.target.value === 'MALE' ? 'MALE' : 'FEMALE'
                )
              }
              data-testid="edit-gender-select"
              className="w-full h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 border border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] text-xs font-bold text-[#061138] dark:text-white focus:outline-none cursor-pointer"
            >
              <option value="FEMALE">خانم</option>
              <option value="MALE">آقا</option>
            </select>
          </div>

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
                className="h-10 px-3 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white focus:outline-none tabular-nums"
              >
                <option value="">روز</option>
                {BIRTH_DAYS.map((d) => (
                  <option key={d} value={d}>
                    {toPersianDigits(d)}
                  </option>
                ))}
              </select>
              <select
                value={birthMonth}
                onChange={(e) => setBirthMonth(e.target.value)}
                aria-label="ماه تولد"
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
                className="h-10 px-3 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white focus:outline-none tabular-nums"
              >
                <option value="">سال</option>
                {BIRTH_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {toPersianDigits(y)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#334155] dark:text-slate-300">
              شهر پیش‌فرض
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 border border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-[#0057FF] text-xs font-bold text-[#061138] dark:text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#334155] dark:text-slate-300">
              شماره موبایل
            </label>
            <input
              type="text"
              dir="ltr"
              disabled
              value={authUser?.phone || '—'}
              className="w-full h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800/70 text-xs font-bold text-[#94A3B8] tabular-nums text-left cursor-not-allowed"
            />
            <p className="text-[10.5px] text-[#94A3B8] text-left px-1">
              شماره موبایل همان حساب شماست و از اینجا عوض نمی‌شود.
            </p>
          </div>

          <label className="flex items-center justify-between pt-1 text-xs font-bold text-[#334155] dark:text-slate-300 cursor-pointer">
            <span>دریافت پیامک یادآور نوبت</span>
            <input
              type="checkbox"
              checked={smsReminder}
              onChange={(e) => setSmsReminder(e.target.checked)}
              className="w-4 h-4 accent-[#0057FF]"
            />
          </label>

          <button
            type="submit"
            disabled={isSaving}
            data-testid="save-profile-edit-btn"
            className="w-full h-12 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] disabled:opacity-60 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            {isSaving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
          </button>
        </form>

        {/* بخش تنظیم رمز عبور حساب */}
        <form
          onSubmit={handleSavePassword}
          className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-black text-[#061138] dark:text-white">
            <Lock className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8]" />
            <span>تنظیم یا تغییر رمز عبور حساب</span>
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="حداقل ۶ کاراکتر..."
              className="flex-1 h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-xs font-bold text-[#061138] dark:text-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSavingPassword}
              className="px-4 h-11 rounded-full bg-[#EEF3FA] dark:bg-slate-800 hover:bg-[#061138] hover:text-white text-[#061138] dark:text-white text-xs font-extrabold transition-colors cursor-pointer shrink-0"
            >
              {isSavingPassword ? '...' : 'ثبت رمز'}
            </button>
          </div>
        </form>
      </div>

      {/* مودال تغییر آواتار (فقط آواتارهای متناسب با جنسیت انتخاب‌شده) */}
      {avatarPickerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تغییر آواتار"
          onClick={() => setAvatarPickerOpen(false)}
          className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] bg-white dark:bg-slate-900 rounded-[24px] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#061138] dark:text-white">
                انتخاب آواتار ({gender === 'FEMALE' ? 'بانوان' : 'آقایان'})
              </h3>
              <button
                type="button"
                onClick={() => setAvatarPickerOpen(false)}
                aria-label="بستن"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              data-testid="profile-edit-avatar-grid"
              className="grid grid-cols-4 gap-3"
            >
              {genderAvatars.map((av) => (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => void handlePickAvatar(av.src)}
                  style={{ backgroundColor: av.ringBg }}
                  className={`aspect-square rounded-full p-0.5 cursor-pointer transition-transform hover:scale-105 ${
                    avatarUrl === av.src
                      ? 'ring-3 ring-[#0057FF]'
                      : 'ring-1 ring-[#E2E8F0]'
                  }`}
                >
                  <img
                    src={av.src}
                    alt={av.label}
                    className="w-full h-full rounded-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <CustomerMinimalBottomNav />
    </div>
  );
};

/**
 * ۳. صفحه کیف پول مشتری (/me/wallet) با قابلیت شارژ آنلاین از درگاه زیبال
 */
export const CustomerMinimalWalletPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  useCustomerTheme();
  const {
    dataMode,
    authUser,
    paymentConfig,
    customerWalletBalanceToman,
    topUpCustomerWallet,
    showToast,
  } = usePrototypeData();

  const [topUpAmount, setTopUpAmount] = useState(200000);
  const [isConnecting, setIsConnecting] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [walletNotice, setWalletNotice] = useState('');

  // بررسی بازگشت از درگاه زیبال
  useEffect(() => {
    const isCb = searchParams.get('zibal_wallet') === '1';
    const trackId = searchParams.get('trackId')?.trim();
    if (!isCb || !trackId) return;

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/v1/payments/zibal/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackId,
            merchantId:
              paymentConfig.zibalMerchantId ||
              paymentConfig.zarinpalMerchantId ||
              '',
          }),
        });
        const data = (await res.json()) as {
          verified?: boolean;
          alreadyVerified?: boolean;
          refNumber?: string;
          orderMeta?: { amountToman?: number } | null;
        };
        if (cancelled) return;
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('zibal_wallet');
        nextParams.delete('trackId');
        setSearchParams(nextParams, { replace: true });

        if (!data?.verified) {
          setWalletError(
            `پرداخت شارژ کیف پول لغو یا ناموفق بود (کد رهگیری: ${trackId}).`
          );
          return;
        }
        if (data?.alreadyVerified) return;

        const amount =
          data?.orderMeta?.amountToman && data.orderMeta.amountToman > 0
            ? data.orderMeta.amountToman
            : topUpAmount;
        const ref = data?.refNumber || `ZBL-${trackId}`;
        topUpCustomerWallet(
          amount,
          ref,
          authUser?.phone || '',
          authUser?.fullName || ''
        );
        setWalletNotice(
          `کیف پول شما به مبلغ ${formatPriceToman(amount)} با موفقیت شارژ شد (کد رهگیری: ${ref}).`
        );
      } catch {
        if (!cancelled) {
          setWalletError('خطا در استعلام تاییدیه پرداخت از درگاه زیبال.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const handleTopUp = async () => {
    setWalletError('');
    setIsConnecting(true);
    if (dataMode === 'mock') {
      const refCode = `ZBL-TOPUP-${Math.floor(100000 + Math.random() * 900000)}`;
      topUpCustomerWallet(
        topUpAmount,
        refCode,
        authUser?.phone || '',
        authUser?.fullName || ''
      );
      setWalletNotice(
        `کیف پول شما به مبلغ ${formatPriceToman(topUpAmount)} با موفقیت شارژ شد (کد رهگیری: ${refCode}).`
      );
      showToast('شارژ کیف پول با موفقیت انجام شد.', 'success');
      setIsConnecting(false);
      return;
    }

    try {
      const orderId = `ZBL-WL-${Date.now()}`;
      const callbackUrl = `${window.location.origin}/me/wallet?zibal_wallet=1&orderId=${encodeURIComponent(orderId)}`;
      const res = await fetch('/api/v1/payments/zibal/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId:
            paymentConfig.zibalMerchantId ||
            paymentConfig.zarinpalMerchantId ||
            '',
          purpose: 'wallet_topup',
          amountToman: topUpAmount,
          description: `شارژ کیف پول مشتری در تایم تو (${formatPriceToman(topUpAmount)})`,
          orderId,
          callbackUrl,
          mobile: authUser?.phone || '',
          customerPhone: authUser?.phone || '',
          customerName: authUser?.fullName || '',
        }),
      });
      const data = (await res.json()) as { paymentUrl?: string; message?: string };
      if (!res.ok || !data?.paymentUrl) {
        setWalletError(
          data?.message || 'خطا در اتصال به درگاه پرداخت اینترنتی زیبال.'
        );
        return;
      }
      window.location.href = data.paymentUrl;
    } catch {
      setWalletError('خطا در برقراری ارتباط با درگاه زیبال.');
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div
      data-testid="customer-minimal-wallet"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
        <CustomerMinimalSubHeader title="کیف پول من" backTo="/me/profile" />

        {/* کارت موجودی فعلی */}
        <div className="rounded-[24px] bg-gradient-to-br from-[#061138] via-[#0B1E5B] to-[#0057FF] text-white p-5 space-y-3 shadow-[0_18px_40px_-16px_rgba(6,17,56,0.4)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00E5FF]">
              <Wallet className="w-4 h-4" />
              <span>موجودی کیف پول و اعتبار رزرو</span>
            </span>
            <Link
              to="/me/transactions"
              className="text-[11px] font-bold text-white/85 hover:text-white underline"
            >
              سابقه تراکنشات
            </Link>
          </div>
          <p
            data-testid="customer-wallet-balance"
            className="text-2xl sm:text-3xl font-black tabular-nums"
          >
            {formatPriceToman(customerWalletBalanceToman)}
          </p>
          <p className="text-[11px] text-white/80 leading-relaxed">
            بدون تاریخ انقضا برای پرداخت آنی بیعانه رزروها · در صورت لغو نوبت مطابق قوانین سالن، بیعانه خودکار به این کیف پول بازمی‌گردد.
          </p>
        </div>

        {/* فرم شارژ آنلاین کیف پول */}
        <div className="bg-white dark:bg-slate-900 rounded-[24px] border border-[#E8EEF6] dark:border-slate-800 p-5 space-y-4">
          <h2 className="text-xs sm:text-sm font-black text-[#061138] dark:text-white">
            افزایش موجودی (درگاه پرداخت زیبال)
          </h2>

          <div className="grid grid-cols-2 gap-2">
            {[100000, 200000, 500000, 1000000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setTopUpAmount(amt)}
                className={`h-11 rounded-[12px] text-xs font-extrabold tabular-nums transition-colors cursor-pointer border ${
                  topUpAmount === amt
                    ? 'bg-[#0057FF] text-white border-[#0057FF]'
                    : 'bg-[#F3F6FC] dark:bg-slate-800 text-[#061138] dark:text-slate-200 border-transparent'
                }`}
              >
                {formatPriceToman(amt)}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#334155] dark:text-slate-300">
              مبلغ دلخواه (تومان)
            </label>
            <input
              type="number"
              dir="ltr"
              min={10000}
              value={String(topUpAmount)}
              onChange={(e) =>
                setTopUpAmount(Math.max(10000, Number(e.target.value) || 0))
              }
              className="w-full h-11 px-4 rounded-full bg-[#F1F5F9] dark:bg-slate-800 text-sm font-black text-center text-[#061138] dark:text-white tabular-nums focus:outline-none"
            />
          </div>

          {walletNotice ? (
            <div className="p-3 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800 text-xs font-bold text-[#065F46] dark:text-emerald-300">
              {walletNotice}
            </div>
          ) : null}

          {walletError ? (
            <div className="p-3 rounded-2xl bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-800 text-xs font-bold text-[#DC2626] dark:text-red-300">
              {walletError}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleTopUp}
            disabled={isConnecting}
            data-testid="wallet-topup-submit"
            className="w-full h-12 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {isConnecting
                ? 'در حال اتصال...'
                : `شارژ کیف پول (${formatPriceToman(topUpAmount)})`}
            </span>
          </button>
        </div>
      </div>

      <CustomerMinimalBottomNav />
    </div>
  );
};

/**
 * ۴. صفحه سابقه تراکنشات (/me/transactions) مطابق تصویر ۲۲۲
 */
export const CustomerMinimalTransactionsPage: React.FC = () => {
  useCustomerTheme();
  const { customerWalletTransactions, customerWalletBalanceToman } =
    usePrototypeData();

  return (
    <div
      data-testid="customer-minimal-transactions"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
        <CustomerMinimalSubHeader
          title="سابقه تراکنشات"
          backTo="/me/profile"
        />

        {customerWalletTransactions.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 px-5 py-8 text-center space-y-1.5 shadow-[0_6px_20px_-14px_rgba(6,17,56,0.06)]">
            <p className="text-xs sm:text-sm font-black text-[#061138] dark:text-white">
              هنوز تراکنشی ثبت نشده است.
            </p>
            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              بیعانه‌هایی که برای رزروهایتان پرداخت می‌کنید یا شارژهای کیف پول اینجا فهرست می‌شوند.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-white dark:bg-slate-900 rounded-[18px] border border-[#E8EEF6] dark:border-slate-800 px-4 py-3 flex items-center justify-between text-xs">
              <span className="font-bold text-[#64748B] dark:text-slate-400">
                موجودی فعلی کیف پول:
              </span>
              <span className="font-black text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                {formatPriceToman(customerWalletBalanceToman)}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 divide-y divide-[#F1F5F9] dark:divide-slate-800 overflow-hidden">
              {customerWalletTransactions.map((tx) => {
                const isCredit =
                  tx.type === 'TOPUP' || tx.type === 'REFUND_CANCEL';
                return (
                  <div
                    key={tx.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5 text-right">
                      <p className="font-extrabold text-[#061138] dark:text-white truncate">
                        {tx.description}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] tabular-nums">
                        {tx.createdAtJalali}
                        {tx.trackingCode ? ` · کد پیگیری: ${tx.trackingCode}` : ''}
                      </p>
                    </div>
                    <span
                      className={`font-black tabular-nums shrink-0 ${
                        isCredit
                          ? 'text-[#10B981]'
                          : 'text-[#EF4444]'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatPriceToman(Math.abs(tx.amountToman))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <CustomerMinimalBottomNav />
    </div>
  );
};

/**
 * ۵. صفحه کد معرف من (/me/referral) مطابق تصویر ۲۲۱ برای برند تایم تو
 */
export const CustomerMinimalReferralPage: React.FC = () => {
  useCustomerTheme();
  const { authUser, referralRedemptions, showToast } = usePrototypeData();
  const [copied, setCopied] = useState(false);

  const referralCode = useMemo(
    () => generateCustomerReferralCode(authUser?.phone),
    [authUser?.phone]
  );

  const myEarnedReferrals = useMemo(() => {
    const cleanPhone = normalizeIranMobileInput(authUser?.phone || '');
    const normalizedCode = normalizeReferralCodeInput(referralCode);
    return referralRedemptions.filter(
      (r) =>
        normalizeReferralCodeInput(r.referralCode) === normalizedCode ||
        (r.referrerType === 'CUSTOMER' &&
          Boolean(cleanPhone) &&
          normalizeIranMobileInput(r.referrerPhone || '') === cleanPhone)
    );
  }, [referralRedemptions, referralCode, authUser?.phone]);

  const totalEarnedToman = myEarnedReferrals.reduce(
    (sum, r) => sum + (Number(r.rewardAmountToman) || 0),
    0
  );

  const shareText = `سلام! برای نوبت‌دهی آنلاین، تایم تو رو امتحان کن. با کد معرف من ${toPersianDigits(referralCode)} ثبت‌نام کن تا ماه اول اشتراک تایم تو نیم‌بها بشه:\ntimeto24.ir/r/${referralCode}`;

  const handleCopyText = () => {
    try {
      void navigator.clipboard?.writeText(shareText);
    } catch {
      // ignore
    }
    setCopied(true);
    showToast('متن و کد معرف شما کپی شد.', 'success');
    window.setTimeout(() => setCopied(false), 2500);
  };

  const handleNativeShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      void navigator
        .share({
          title: 'دعوت به تایم تو (Timeto)',
          text: shareText,
        })
        .catch(() => {
          handleCopyText();
        });
      return;
    }
    handleCopyText();
  };

  return (
    <div
      data-testid="customer-minimal-referral"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
        <CustomerMinimalSubHeader title="کد معرف من" backTo="/me/profile" />

        <div className="bg-white dark:bg-slate-900 rounded-[24px] border border-[#E8EEF6] dark:border-slate-800 p-5 space-y-4 shadow-[0_8px_24px_-14px_rgba(6,17,56,0.07)]">
          <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed text-right">
            آرایشگر یا سالنی که از آن خدمت می‌گیرید هنوز در تایم تو نیست؟ کدتان را برایش بفرستید.
          </p>

          {/* کارت کد معرف */}
          <div className="rounded-[18px] bg-[#EFF4FF] dark:bg-slate-800 px-4 py-5 text-center space-y-1">
            <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 block">
              کد معرف شما
            </span>
            <p
              data-testid="customer-referral-code"
              className="text-2xl sm:text-3xl font-black text-[#061138] dark:text-white tracking-widest tabular-nums"
            >
              {toPersianDigits(referralCode)}
            </p>
          </div>

          <button
            type="button"
            onClick={handleNativeShare}
            className="w-full h-11 rounded-[14px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>ارسال کد</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={`sms:?body=${encodeURIComponent(shareText)}`}
              className="h-10 rounded-[12px] bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#061138] dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#EEF3FA] transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>پیامک</span>
            </a>
            <button
              type="button"
              onClick={handleCopyText}
              data-testid="copy-referral-btn"
              className="h-10 rounded-[12px] bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#061138] dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#EEF3FA] transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? 'کپی شد ✓' : 'کپی متن'}</span>
            </button>
          </div>

          {/* پیش‌نمایش متن ارسال */}
          <div className="space-y-2 pt-1">
            <p className="text-xs font-black text-[#061138] dark:text-white">
              متنی که فرستاده می‌شود
            </p>
            <div className="p-3.5 rounded-[14px] bg-[#F3F6FC] dark:bg-slate-800/80 text-[11px] text-[#475569] dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {shareText}
            </div>
          </div>

          {/* جوایز معرفی */}
          <div className="space-y-2 pt-1 text-[11px] font-bold">
            <div className="px-3.5 py-2.5 rounded-[12px] bg-[#F3F6FC] dark:bg-slate-800 text-[#061138] dark:text-slate-200">
              برای آن‌ها: ماه اول اشتراک تایم تو نیم‌بها (۵۰٪ تخفیف)
            </div>
            <div className="px-3.5 py-2.5 rounded-[12px] bg-[#F3F6FC] dark:bg-slate-800 text-[#061138] dark:text-slate-200 tabular-nums">
              برای شما: {formatPriceToman(REFERRER_REWARD_TOMAN)} اعتبار کیف پول پس از خرید اولین پلن توسط کسب‌وکار معرفی‌شده
            </div>
          </div>

          {myEarnedReferrals.length > 0 ? (
            <div className="space-y-2 pt-1 border-t border-[#E8EEF6] dark:border-slate-800">
              <p className="text-xs font-black text-[#061138] dark:text-white">
                معرفی‌های موفق شما
              </p>
              <div className="space-y-1.5">
                {myEarnedReferrals.map((r) => (
                  <div
                    key={r.id}
                    className="px-3 py-2 rounded-[12px] bg-[#ECFDF5] dark:bg-emerald-950/30 border border-[#BBF7D0] dark:border-emerald-900/40 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="font-bold text-[#065F46] dark:text-emerald-300 truncate">
                      {r.referredBusinessName}
                    </span>
                    <span className="font-black text-[#059669] dark:text-emerald-400 tabular-nums shrink-0">
                      +{formatPriceToman(r.rewardAmountToman)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <p
            data-testid="customer-referral-stats"
            className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 text-left tabular-nums"
          >
            {toPersianDigits(myEarnedReferrals.length)} معرفی ثبت‌شده
            {totalEarnedToman > 0
              ? ` · ${formatPriceToman(totalEarnedToman)} اعتبار پاداش`
              : ''}
          </p>
        </div>
      </div>

      <CustomerMinimalBottomNav />
    </div>
  );
};

/**
 * ۶. صفحه امتیازات و باشگاه مشتریان (/me/rewards) منتقل‌شده از طراحی قبلی
 */
export const CustomerMinimalRewardsPage: React.FC = () => {
  useCustomerTheme();
  const {
    authUser,
    appointments,
    bookingDraft,
    discountCodes,
    businesses,
    favoriteBusinessIds,
    showToast,
  } = usePrototypeData();
  const [couponFilter, setCouponFilter] = useState<'all' | 'favorite' | 'visited'>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());

  const myAppointments = useMemo(
    () =>
      appointments.filter((a) =>
        matchAppointmentOwnedByCustomer(a, authUser, bookingDraft)
      ),
    [appointments, authUser, bookingDraft]
  );
  const completedCount = myAppointments.filter(
    (a) => a.status === AppointmentStatus.Completed
  ).length;
  const loyaltyPoints = myAppointments.length * 150;

  const rewardCoupons = useMemo(
    () =>
      filterCustomerRewardsDiscountCodes({
        discountCodes,
        businesses,
        favoriteBusinessIds,
        customerAppointments: myAppointments,
        nowMs,
      }),
    [discountCodes, businesses, favoriteBusinessIds, myAppointments, nowMs]
  );

  const favoriteCouponCount = useMemo(
    () => rewardCoupons.filter((item) => item.isFavorite).length,
    [rewardCoupons]
  );
  const visitedCouponCount = useMemo(
    () => rewardCoupons.filter((item) => item.isVisited).length,
    [rewardCoupons]
  );

  const visibleCoupons = useMemo(() => {
    if (couponFilter === 'favorite') {
      return rewardCoupons.filter((item) => item.isFavorite);
    }
    if (couponFilter === 'visited') {
      return rewardCoupons.filter((item) => item.isVisited);
    }
    return rewardCoupons;
  }, [rewardCoupons, couponFilter]);

  const handleCopyCouponCode = (code: string) => {
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // ignore clipboard errors
    }
    setCopiedCode(code);
    showToast(`کد تخفیف ${code} کپی شد.`, 'success');
    window.setTimeout(
      () => setCopiedCode((prev) => (prev === code ? null : prev)),
      2500
    );
  };

  return (
    <div
      data-testid="customer-minimal-rewards"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
        <CustomerMinimalSubHeader
          title="امتیازات و باشگاه مشتریان"
          backTo="/me/profile"
        />

        <div className="rounded-[24px] bg-gradient-to-br from-[#061138] to-[#0057FF] text-white p-5 space-y-4 shadow-[0_18px_40px_-16px_rgba(6,17,56,0.4)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#00E5FF]">
              <Award className="w-4 h-4" />
              <span>
                {completedCount > 0 ? 'عضو ویژه باشگاه تایم تو' : 'عضو باشگاه مشتریان'}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-white/10 rounded-2xl p-3.5 text-center">
            <div>
              <span className="text-[11px] text-white/75 block">
                امتیاز وفاداری شما
              </span>
              <p className="text-2xl font-black tabular-nums mt-0.5">
                {toPersianDigits(loyaltyPoints)}
              </p>
            </div>
            <div className="border-r border-white/15">
              <span className="text-[11px] text-white/75 block">
                نوبت‌های تکمیل‌شده
              </span>
              <p className="text-2xl font-black tabular-nums mt-0.5">
                {toPersianDigits(completedCount)}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-white/85 leading-relaxed">
            با هر رزرو آنلاین در تایم تو ۱۵۰ امتیاز وفاداری دریافت می‌کنید. برای کسب امتیاز بیشتر از بخش داشبورد نوبت جدید ثبت کنید.
          </p>
        </div>

        <div
          data-testid="customer-rewards-coupons-card"
          className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-black text-[#061138] dark:text-white">
              کدهای تخفیف سالن‌های منتخب و مراجعه‌شده
            </h2>
            {rewardCoupons.length > 0 && (
              <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 tabular-nums shrink-0">
                {toPersianDigits(visibleCoupons.length)} کد فعال
              </span>
            )}
          </div>

          {favoriteCouponCount > 0 && visitedCouponCount > 0 && (
            <div className="bg-[#EEF2F8] dark:bg-slate-800 rounded-[14px] p-1 grid grid-cols-3 gap-1">
              {[
                { id: 'all' as const, label: `همه (${toPersianDigits(rewardCoupons.length)})` },
                { id: 'favorite' as const, label: `منتخب (${toPersianDigits(favoriteCouponCount)})` },
                { id: 'visited' as const, label: `مراجعه‌شده (${toPersianDigits(visitedCouponCount)})` },
              ].map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setCouponFilter(tabItem.id)}
                  className={`min-h-[36px] px-2 rounded-[10px] text-[11px] font-extrabold transition-colors cursor-pointer ${
                    couponFilter === tabItem.id
                      ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-xs'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          )}

          {visibleCoupons.length === 0 ? (
            <div className="rounded-2xl bg-[#F6F8FC] dark:bg-slate-800/70 p-4 text-center space-y-2.5">
              <Ticket className="w-5 h-5 mx-auto text-[#64748B] dark:text-slate-400" />
              <p className="text-xs font-extrabold text-[#061138] dark:text-white">
                کد تخفیف فعالی برای سالن‌های منتخب یا مراجعه‌شده شما ثبت نشده است.
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed">
                هر کد تخفیفی که سالن‌های نشان‌شده یا سالن‌هایی که قبلاً نوبت داشته‌اید فعال کنند، اینجا نمایش داده می‌شود.
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                <Link
                  to="/me/favorites"
                  className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE5F2] dark:border-slate-700 hover:border-[#0057FF] text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] inline-flex items-center justify-center transition-colors"
                >
                  سالن‌های منتخب
                </Link>
                <Link
                  to="/me"
                  className="min-h-[44px] px-4 rounded-xl bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-[11px] font-extrabold inline-flex items-center justify-center transition-colors"
                >
                  مشاهده سالن‌ها
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleCoupons.map(({ coupon: cp, business, isFavorite, isVisited }) => {
                const sourceLabels = [
                  isFavorite ? 'سالن منتخب' : null,
                  isVisited ? 'سابقه مراجعه' : null,
                ].filter(Boolean) as string[];
                const happyHoursText = formatHappyHoursSummaryPersian(cp);
                const expiryText =
                  cp.isTimeLimited &&
                  typeof cp.expiresAtMs === 'number' &&
                  cp.expiresAtMs > nowMs
                    ? formatRemainingTimePersian(cp.expiresAtMs - nowMs)
                    : null;
                const metaParts = [
                  ...sourceLabels,
                  expiryText,
                  happyHoursText,
                  typeof cp.minOrderToman === 'number' && cp.minOrderToman > 0
                    ? `حداقل سفارش ${formatPriceToman(cp.minOrderToman)}`
                    : null,
                ].filter(Boolean) as string[];

                return (
                  <div
                    key={cp.id}
                    data-testid={`reward-coupon-card-${cp.code}`}
                    className="p-3.5 rounded-2xl bg-[#F3F6FC] dark:bg-slate-800/90 border border-[#E8EEF6] dark:border-slate-700/60 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/me/book/${encodeURIComponent(business.slug)}`}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] hover:underline truncate max-w-full"
                        >
                          <Store className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{business.name}</span>
                        </Link>
                        <p className="text-xs font-black text-[#061138] dark:text-white mt-0.5">
                          {cp.title}
                        </p>
                      </div>
                      <span className="text-xs font-black text-[#061138] dark:text-white tabular-nums whitespace-nowrap shrink-0">
                        {cp.discountType === 'PERCENT'
                          ? `${toPersianDigits(cp.discountValue)}٪ تخفیف`
                          : `${formatPriceToman(cp.discountValue)} تخفیف`}
                      </span>
                    </div>

                    {metaParts.length > 0 && (
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums leading-relaxed">
                        {metaParts.join(' · ')}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleCopyCouponCode(cp.code)}
                        className="flex-1 min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE5F2] dark:border-slate-700 hover:border-[#0057FF] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span
                          dir="ltr"
                          className="font-mono font-black text-xs text-[#0057FF] dark:text-[#38BDF8]"
                        >
                          {cp.code}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#061138] dark:text-slate-200">
                          {copiedCode === cp.code ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              <span>کپی شد</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400" />
                              <span>کپی کد</span>
                            </>
                          )}
                        </span>
                      </button>

                      <Link
                        to={`/me/book/${encodeURIComponent(business.slug)}`}
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shrink-0 transition-colors"
                      >
                        <span>رزرو</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <Link
          to="/me"
          className="w-full h-11 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold flex items-center justify-center transition-colors"
        >
          رزرو نوبت جدید و دریافت امتیاز
        </Link>
      </div>

      <CustomerMinimalBottomNav />
    </div>
  );
};

/**
 * ۷. صفحه سالن‌ها و متخصصان منتخب (/me/favorites) در ظاهر مینیمال جدید با دکمه واحد رزرو
 */
export const CustomerMinimalFavoritesPage: React.FC = () => {
  const navigate = useNavigate();
  useCustomerTheme();
  const {
    businesses,
    specialists,
    services,
    favoriteBusinessIds,
    favoriteSpecialistIds,
    toggleFavoriteBusiness,
    toggleFavoriteSpecialist,
  } = usePrototypeData();

  const [tab, setTab] = useState<'all' | 'salons' | 'specialists'>('all');

  const favBusinesses = businesses.filter((b) =>
    favoriteBusinessIds.includes(b.id)
  );
  const favSpecialists = specialists.filter((sp) =>
    favoriteSpecialistIds.includes(sp.id)
  );
  const totalCount = favBusinesses.length + favSpecialists.length;

  return (
    <div
      data-testid="customer-minimal-favorites"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
        <CustomerMinimalSubHeader
          title="سالن‌ها و متخصصان منتخب"
          backTo="/me/profile"
        />

        {/* تب‌های فیلتر */}
        <div className="bg-[#EEF2F8] dark:bg-slate-800 rounded-[16px] p-1.5 grid grid-cols-3 gap-1">
          {[
            { id: 'all' as const, label: `همه (${toPersianDigits(totalCount)})` },
            {
              id: 'salons' as const,
              label: `سالن‌ها (${toPersianDigits(favBusinesses.length)})`,
            },
            {
              id: 'specialists' as const,
              label: `متخصصان (${toPersianDigits(favSpecialists.length)})`,
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-2 px-2 rounded-[12px] text-[11px] font-extrabold transition-all cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {totalCount === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 px-5 py-9 text-center space-y-3">
            <p className="text-xs font-bold text-[#94A3B8]">
              هنوز سالن یا متخصصی را نشان نکرده‌اید.
            </p>
            <button
              type="button"
              onClick={() => navigate('/me')}
              className="px-5 py-2.5 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              مشاهده خدمات و سالن‌ها
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {(tab === 'all' || tab === 'salons') &&
              favBusinesses.map((biz) => {
                const activeCount = services.filter(
                  (s) =>
                    s.isActive !== false &&
                    (s.businessId === biz.id || s.businessId === biz.slug)
                ).length;

                return (
                  <article
                    key={biz.id}
                    className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-3.5 space-y-3 shadow-[0_8px_24px_-14px_rgba(6,17,56,0.08)]"
                  >
                    <div className="flex gap-3">
                      <img
                        src={
                          biz.coverUrl ||
                          biz.avatarUrl ||
                          '/assets/beauty/salon-women-1.webp'
                        }
                        alt={biz.name}
                        width={80}
                        height={80}
                        loading="lazy"
                        decoding="async"
                        className="w-20 h-20 rounded-2xl object-cover bg-[#EEF3FA] shrink-0"
                      />
                      <div className="flex-1 min-w-0 text-right flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-black text-[#061138] dark:text-white truncate">
                            {biz.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => toggleFavoriteBusiness(biz.id)}
                            aria-label="حذف از منتخب‌ها"
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[#EF4444] shrink-0 cursor-pointer"
                          >
                            <Heart className="w-4 h-4 fill-[#EF4444]" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-slate-400">
                          {(() => {
                            const ratingInfo = resolveBusinessRatingDisplay({
                              rating: biz.rating,
                              reviewCount: biz.reviewCount,
                            });
                            if (!ratingInfo.hasReviews) {
                              return (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-[#64748B] dark:text-slate-400 tabular-nums">
                                  <Star className="w-3 h-3 text-[#CBD5E1] dark:text-slate-600" />
                                  <span>بدون نظر</span>
                                </span>
                              );
                            }
                            return (
                              <span className="inline-flex items-center gap-0.5 font-extrabold text-[#061138] dark:text-white tabular-nums">
                                <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                                {toPersianDigits(ratingInfo.rating.toFixed(1))}
                              </span>
                            );
                          })()}
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {biz.city || 'اصفهان'}
                            {biz.neighborhood ? `، ${biz.neighborhood}` : ''}
                          </span>
                        </div>

                        <p
                          className={`text-[11px] font-bold tabular-nums ${
                            activeCount > 0
                              ? 'text-[#0057FF] dark:text-[#38BDF8]'
                              : 'text-[#64748B] dark:text-slate-400'
                          }`}
                        >
                          {activeCount > 0
                            ? `${toPersianDigits(activeCount)} خدمت فعال`
                            : 'خدمات در حال تکمیل'}
                        </p>
                      </div>
                    </div>

                    <Link
                      to={`/me/book/${biz.slug}`}
                      className="w-full h-10 rounded-[12px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold flex items-center justify-center transition-colors"
                    >
                      رزرو نوبت
                    </Link>
                  </article>
                );
              })}

            {(tab === 'all' || tab === 'specialists') &&
              favSpecialists.map((sp) => {
                const parentBiz = businesses.find(
                  (b) => b.id === sp.businessId || b.slug === sp.businessId
                );
                const bookTarget = parentBiz
                  ? `/me/book/${parentBiz.slug}?specialist=${sp.id}`
                  : '/me';

                return (
                  <article
                    key={sp.id}
                    className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-3.5 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          sp.avatarUrl ||
                          parentBiz?.avatarUrl ||
                          TIMETO_CUSTOMER_AVATARS[0].src
                        }
                        alt={sp.fullName}
                        className="w-16 h-16 rounded-full object-cover bg-[#EEF3FA] shrink-0"
                      />
                      <div className="flex-1 min-w-0 text-right space-y-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-black text-[#061138] dark:text-white truncate">
                            {sp.fullName}
                          </h3>
                          <button
                            type="button"
                            onClick={() => toggleFavoriteSpecialist(sp.id)}
                            aria-label="حذف متخصص از منتخب‌ها"
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[#EF4444] shrink-0 cursor-pointer"
                          >
                            <Heart className="w-4 h-4 fill-[#EF4444]" />
                          </button>
                        </div>
                        <p className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] truncate">
                          {sp.roleTitle}
                        </p>
                        {parentBiz ? (
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                            در {parentBiz.name}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <Link
                      to={bookTarget}
                      className="w-full h-10 rounded-[12px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold flex items-center justify-center transition-colors"
                    >
                      رزرو نوبت
                    </Link>
                  </article>
                );
              })}
          </div>
        )}
      </div>

      <CustomerMinimalBottomNav />
    </div>
  );
};

const CUSTOMER_HELP_FAQS = [
  {
    id: 'faq-book',
    tag: 'رزرو نوبت',
    q: 'چگونه نوبت خود را در سالن یا نزد متخصص رزرو کنم؟',
    a: 'از داشبورد دسته‌بندی مورد نظر را انتخاب کنید، وارد صفحه مجموعه شوید و با انتخاب خدمت، متخصص، روز و ساعت مراجعه، نوبت خود را ثبت کنید.',
  },
  {
    id: 'faq-deposit',
    tag: 'بیعانه و لغو',
    q: 'قوانین پرداخت بیعانه و لغو نوبت به چه صورت است؟',
    a: 'در صورت فعال بودن بیعانه، مبلغ دقیق پیش از پرداخت نمایش داده می‌شود و در صورت لغو نوبت در بازه مجاز، مبلغ بیعانه به کیف پول تایم تو بازگردانده می‌شود.',
  },
  {
    id: 'faq-wallet',
    tag: 'کیف پول و تخفیف',
    q: 'چطور از موجودی کیف پول یا کد تخفیف استفاده کنم؟',
    a: 'در مرحله سوم رزرو (پرداخت و تایید) می‌توانید کد تخفیف را اعمال کرده و روش پرداخت را روی «کیف پول» یا «درگاه بانکی» قرار دهید.',
  },
  {
    id: 'faq-reply',
    tag: 'پیگیری پاسخ',
    q: 'پاسخ تیکت ارسالی را از کجا ببینم؟',
    a: 'پس از ارسال تیکت، وضعیت و پاسخ تیم پشتیبانی در تب «تیکت‌های من» همین صفحه با شماره موبایل شما نمایش داده می‌شود.',
  },
];

const CUSTOMER_TICKET_CATEGORIES = [
  'پیگیری نوبت و رزرو مشتری',
  'پرداخت، بیعانه و کیف پول',
  'گزارش مشکل یا خطای سیستم',
  'سایر موارد و پیشنهادات',
];

/**
 * ۸. صفحه راهنما و ارسال تیکت مشتری (/me/help) در طراحی مینیمال جدید
 */
export const CustomerMinimalHelpPage: React.FC = () => {
  useCustomerTheme();
  const { authUser, supportTickets, submitSupportTicket } = usePrototypeData();

  const [activeTab, setActiveTab] = useState<'ticket' | 'faq' | 'history'>(
    'ticket'
  );
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-book');
  const [senderName, setSenderName] = useState(authUser?.fullName || '');
  const [senderPhone, setSenderPhone] = useState(authUser?.phone || '');
  const [editingContact, setEditingContact] = useState(
    !(authUser?.fullName && authUser?.phone)
  );
  const [ticketCategory, setTicketCategory] = useState(
    CUSTOMER_TICKET_CATEGORIES[0]
  );
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<SupportTicketFieldErrors>({});
  const [justSubmitted, setJustSubmitted] = useState(false);

  const isPlatformAdmin = Boolean(
    authUser?.isPlatformAdmin && authUser?.roles?.includes('PLATFORM_ADMIN')
  );

  const myTickets = useMemo(
    () =>
      filterVisibleSupportTickets(supportTickets, {
        isPlatformAdmin,
        activeUserPhone: authUser?.phone || senderPhone || '',
      }),
    [supportTickets, isPlatformAdmin, authUser?.phone, senderPhone]
  );

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateSupportTicketInput({
      senderRole: 'CUSTOMER',
      senderName,
      senderPhone,
      businessName: '',
      ticketTitle,
      ticketMessage,
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      if (validation.fieldErrors.senderName || validation.fieldErrors.senderPhone) {
        setEditingContact(true);
      }
      setJustSubmitted(false);
      return;
    }

    setFieldErrors({});
    setSenderPhone(validation.normalizedPhone);
    submitSupportTicket({
      senderRole: 'CUSTOMER',
      senderName: senderName.trim() || 'کاربر تایم تو',
      senderPhone: validation.normalizedPhone,
      categoryLabel: ticketCategory,
      subject: ticketTitle.trim(),
      message: ticketMessage.trim(),
    });
    setTicketTitle('');
    setTicketMessage('');
    setJustSubmitted(true);
    setActiveTab('history');
  };

  return (
    <div
      data-testid="customer-minimal-help"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
        <CustomerMinimalSubHeader
          title="راهنما و ارسال تیکت"
          backTo="/me/profile"
        />

        {/* دو کارت ارتباط سریع: تماس مستقیم و اینستاگرام */}
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href="tel:09138201042"
            className="min-h-[58px] rounded-[18px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0B1E5B] text-white px-3.5 py-2.5 flex items-center gap-2.5 transition-colors shadow-[0_8px_20px_-12px_rgba(6,17,56,0.35)]"
          >
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </span>
            <div className="min-w-0 text-right">
              <span className="block text-[10.5px] font-bold text-white/75">
                تماس مستقیم
              </span>
              <span
                dir="ltr"
                className="block text-xs font-black tabular-nums truncate"
              >
                09138201042
              </span>
            </div>
          </a>

          <a
            href="https://www.instagram.com/timeto24_app?srtk=bTUwbmx6NTRnMThk"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[58px] rounded-[18px] bg-white dark:bg-slate-900 border border-[#E8EEF6] dark:border-slate-800 hover:border-[#0057FF]/40 px-3.5 py-2.5 flex items-center gap-2.5 transition-colors shadow-[0_6px_18px_-14px_rgba(6,17,56,0.08)]"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#E1306C] to-[#833AB4] text-white flex items-center justify-center shrink-0">
              <Instagram className="w-4 h-4" />
            </span>
            <div className="min-w-0 text-right">
              <span className="block text-[10.5px] font-bold text-[#64748B] dark:text-slate-400">
                اینستاگرام
              </span>
              <span
                dir="ltr"
                className="block text-xs font-black text-[#061138] dark:text-white truncate"
              >
                @timeto24_app
              </span>
            </div>
          </a>
        </div>

        {/* تب‌های سگمنتی ۳تایی هماهنگ با سایر زیرصفحه‌ها */}
        <div
          role="tablist"
          aria-label="بخش‌های پشتیبانی"
          className="bg-[#EEF2F8] dark:bg-slate-800 rounded-[16px] p-1.5 grid grid-cols-3 gap-1"
        >
          {(
            [
              { id: 'ticket', label: 'ثبت تیکت' },
              { id: 'faq', label: 'سوالات متداول' },
              {
                id: 'history',
                label:
                  myTickets.length > 0
                    ? `تیکت‌ها (${toPersianDigits(myTickets.length)})`
                    : 'تیکت‌های من',
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              data-testid={`minimal-help-tab-${t.id}`}
              onClick={() => setActiveTab(t.id)}
              className={`py-2 px-2 rounded-[12px] text-[11px] font-extrabold transition-all cursor-pointer tabular-nums ${
                activeTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-[#0057FF] dark:text-[#38BDF8] shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* تب ۱: فرم ارسال تیکت جدید */}
        {activeTab === 'ticket' ? (
          <form
            onSubmit={handleSupportSubmit}
            noValidate
            data-testid="minimal-help-ticket-form"
            className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3.5 shadow-[0_8px_24px_-14px_rgba(6,17,56,0.06)]"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[#F1F5F9] dark:border-slate-800">
              <h2 className="text-xs font-black text-[#061138] dark:text-white">
                ثبت تیکت جدید
              </h2>
              <span className="text-[10.5px] font-bold text-[#64748B] dark:text-slate-400">
                پاسخ در همین صفحه
              </span>
            </div>

            {!editingContact && senderName && senderPhone ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E8EEF6] dark:border-slate-700">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 text-right">
                    <p className="text-xs font-extrabold text-[#061138] dark:text-white truncate">
                      {senderName}
                    </p>
                    <p
                      dir="ltr"
                      className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 tabular-nums text-right"
                    >
                      {toPersianDigits(senderPhone)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingContact(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] hover:bg-[#EFF6FF] dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>ویرایش</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="min-help-name"
                    className="block text-[11px] font-bold text-[#475569] dark:text-slate-300"
                  >
                    نام و نام خانوادگی *
                  </label>
                  <input
                    id="min-help-name"
                    type="text"
                    value={senderName}
                    onChange={(e) => {
                      setSenderName(e.target.value);
                      if (fieldErrors.senderName) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          senderName: undefined,
                        }));
                      }
                    }}
                    placeholder="نام شما..."
                    className={`w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border text-xs font-bold text-[#061138] dark:text-white focus:outline-none ${
                      fieldErrors.senderName
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-[#E2E8F0] dark:border-slate-700 focus:border-[#0057FF]'
                    }`}
                  />
                  {fieldErrors.senderName ? (
                    <p role="alert" className="text-[11px] font-bold text-[#DC2626] dark:text-red-400">
                      {fieldErrors.senderName}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="min-help-phone"
                    className="block text-[11px] font-bold text-[#475569] dark:text-slate-300"
                  >
                    شماره موبایل *
                  </label>
                  <input
                    id="min-help-phone"
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={senderPhone}
                    onChange={(e) => {
                      setSenderPhone(e.target.value);
                      if (fieldErrors.senderPhone) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          senderPhone: undefined,
                        }));
                      }
                    }}
                    placeholder="09123456789"
                    className={`w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border text-xs font-bold text-[#061138] dark:text-white focus:outline-none ${
                      fieldErrors.senderPhone
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-[#E2E8F0] dark:border-slate-700 focus:border-[#0057FF]'
                    }`}
                  />
                  {fieldErrors.senderPhone ? (
                    <p role="alert" className="text-[11px] font-bold text-[#DC2626] dark:text-red-400">
                      {fieldErrors.senderPhone}
                    </p>
                  ) : null}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="min-help-cat"
                className="block text-[11px] font-bold text-[#475569] dark:text-slate-300"
              >
                موضوع تیکت
              </label>
              <select
                id="min-help-cat"
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#061138] dark:text-white focus:border-[#0057FF] focus:outline-none"
              >
                {CUSTOMER_TICKET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="min-help-subject"
                className="block text-[11px] font-bold text-[#475569] dark:text-slate-300"
              >
                عنوان سوال یا درخواست *
              </label>
              <input
                id="min-help-subject"
                type="text"
                value={ticketTitle}
                onChange={(e) => {
                  setTicketTitle(e.target.value);
                  if (fieldErrors.ticketTitle) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      ticketTitle: undefined,
                    }));
                  }
                }}
                placeholder="مثلاً پیگیری نوبت یا سوال درباره بیعانه..."
                className={`w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border text-xs font-bold text-[#061138] dark:text-white focus:outline-none ${
                  fieldErrors.ticketTitle
                    ? 'border-[#DC2626] focus:border-[#DC2626]'
                    : 'border-[#E2E8F0] dark:border-slate-700 focus:border-[#0057FF]'
                }`}
              />
              {fieldErrors.ticketTitle ? (
                <p role="alert" className="text-[11px] font-bold text-[#DC2626] dark:text-red-400">
                  {fieldErrors.ticketTitle}
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="min-help-msg"
                className="block text-[11px] font-bold text-[#475569] dark:text-slate-300"
              >
                شرح پیام *
              </label>
              <textarea
                id="min-help-msg"
                rows={3}
                value={ticketMessage}
                onChange={(e) => {
                  setTicketMessage(e.target.value);
                  if (fieldErrors.ticketMessage) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      ticketMessage: undefined,
                    }));
                  }
                }}
                placeholder="جزئیات درخواست خود را کوتاه و شفاف بنویسید..."
                className={`w-full p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border text-xs font-semibold text-[#061138] dark:text-white focus:outline-none resize-none ${
                  fieldErrors.ticketMessage
                    ? 'border-[#DC2626] focus:border-[#DC2626]'
                    : 'border-[#E2E8F0] dark:border-slate-700 focus:border-[#0057FF]'
                }`}
              />
              {fieldErrors.ticketMessage ? (
                <p role="alert" className="text-[11px] font-bold text-[#DC2626] dark:text-red-400">
                  {fieldErrors.ticketMessage}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              data-testid="minimal-help-submit-btn"
              className="w-full h-11 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-[0_10px_22px_-8px_rgba(0,87,255,0.45)]"
            >
              <Send className="w-4 h-4" />
              <span>ارسال تیکت به پشتیبانی</span>
            </button>
          </form>
        ) : null}

        {/* تب ۲: سوالات متداول */}
        {activeTab === 'faq' ? (
          <div
            data-testid="minimal-help-faq-list"
            className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 divide-y divide-[#F1F5F9] dark:divide-slate-800 overflow-hidden shadow-[0_8px_24px_-14px_rgba(6,17,56,0.06)]"
          >
            {CUSTOMER_HELP_FAQS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id} className="p-3.5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenFaqId((prev) => (prev === item.id ? null : item.id))
                    }
                    className="w-full flex items-center justify-between gap-3 text-right cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <span className="block text-[10.5px] font-bold text-[#0057FF] dark:text-[#38BDF8]">
                        {item.tag}
                      </span>
                      <span className="block text-xs font-black text-[#061138] dark:text-white leading-snug">
                        {item.q}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-[#0057FF]' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <p className="mt-2.5 pt-2.5 border-t border-[#F1F5F9] dark:border-slate-800 text-[11.5px] text-[#475569] dark:text-slate-300 leading-relaxed">
                      {item.a}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {/* تب ۳: تیکت‌های من */}
        {activeTab === 'history' ? (
          <div data-testid="minimal-help-history" className="space-y-3">
            {justSubmitted ? (
              <div
                role="status"
                className="flex items-center justify-between gap-2 px-3.5 py-3 rounded-[18px] bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/50 text-[#047857] dark:text-emerald-300 text-xs font-bold"
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>تیکت شما با موفقیت ثبت شد.</span>
                </span>
                <button
                  type="button"
                  onClick={() => setJustSubmitted(false)}
                  aria-label="بستن پیام تایید"
                  className="p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null}

            {myTickets.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 px-5 py-9 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-[#EEF3FA] dark:bg-slate-800 text-[#0057FF] dark:text-[#38BDF8] flex items-center justify-center mx-auto">
                  <Ticket className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-black text-[#061138] dark:text-white">
                    هنوز تیکتی ثبت نشده است
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                    سوال یا درخواست خود را ثبت کنید تا تیم پشتیبانی پاسخ دهد.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('ticket')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0057FF] text-white text-xs font-extrabold cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>ثبت اولین تیکت</span>
                </button>
              </div>
            ) : (
              myTickets.map((tck) => (
                <article
                  key={tck.id}
                  className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-2.5 shadow-[0_6px_18px_-14px_rgba(6,17,56,0.06)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5 text-right">
                      <div className="flex items-center gap-1.5 text-[10.5px] text-[#64748B] dark:text-slate-400">
                        <span
                          dir="ltr"
                          className="font-mono font-bold text-[#0057FF] dark:text-[#38BDF8]"
                        >
                          {tck.id}
                        </span>
                        <span>·</span>
                        <span className="truncate">{tck.categoryLabel}</span>
                      </div>
                      <h3 className="text-xs font-black text-[#061138] dark:text-white">
                        {tck.subject}
                      </h3>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 ${
                        tck.status === 'ANSWERED'
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-400'
                          : tck.status === 'CLOSED'
                            ? 'bg-[#F1F5F9] dark:bg-slate-800 text-[#64748B] dark:text-slate-400'
                            : 'bg-[#FFFBEB] dark:bg-amber-950/40 text-[#B45309] dark:text-amber-300'
                      }`}
                    >
                      {tck.status === 'ANSWERED'
                        ? 'پاسخ داده شده'
                        : tck.status === 'CLOSED'
                          ? 'بسته شده'
                          : 'در انتظار پاسخ'}
                    </span>
                  </div>

                  <p className="text-[11.5px] text-[#475569] dark:text-slate-300 leading-relaxed">
                    {tck.message}
                  </p>

                  {tck.adminReply ? (
                    <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/50 space-y-1 text-[11.5px]">
                      <div className="flex items-center justify-between gap-2 text-[#047857] dark:text-emerald-300 font-extrabold text-[10.5px]">
                        <span>پاسخ پشتیبانی تایم‌تو</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{tck.repliedAtJalali || 'امروز'}</span>
                        </span>
                      </div>
                      <p className="text-[#065F46] dark:text-emerald-200 leading-relaxed font-medium">
                        {tck.adminReply}
                      </p>
                    </div>
                  ) : null}
                </article>
              ))
            )}
          </div>
        ) : null}
      </div>

      <CustomerMinimalBottomNav />
    </div>
  );
};
