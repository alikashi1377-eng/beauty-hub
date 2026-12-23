import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { PublicHeader } from '../components/navigation/PublicHeader';
import { LandingHeader } from '../components/navigation/LandingHeader';
import { LandingFooter } from '../components/navigation/LandingFooter';
import { PublicFooter } from '../components/navigation/PublicFooter';
import { PublicMobileBottomNav } from '../components/navigation/PublicMobileBottomNav';
import {
  BUSINESS_PRIMARY_NAV_GROUPS,
  BusinessCategorySubTabs,
  BusinessStickyBottomNav,
  shouldShowBusinessShellChrome,
} from '../components/navigation/BusinessMobileNavigation';
import { ARCHITECTURE_ROUTES } from '../config/designTokens';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { AnimatePresence } from 'motion/react';
import { ToastBanner } from '../components/ui/MarketplaceComponents';
import {
  RouteTransitionShell,
  useScrollElevated,
} from '../components/ui/MotionPrimitives';
import { PWAMobileInstallBanner } from '../components/ui/PWAInstallPrompt';
import { usePrototypeData } from '../context/PrototypeDataContext';
import { useScrollToTop } from '../hooks/useScrollToTop';
import {
  resolveAdjacentTabBySwipe,
  toPersianDigits,
} from '../utils/formatters';
import { shouldShowAiStudioPreviewBar } from '../utils/appointmentSync';
import { AppointmentStatus } from '../types';
import { computeBusinessProfileCompletion } from '../components/business/BusinessProfileCompletionWidget';
import { isStaffOnlyForBusiness } from '../utils/businessResolution';
import { sanitizeBusinessAvatarUrl } from '../data/timetoAvatars';

import { BusinessSidebar } from '../components/navigation/BusinessSidebar';
import { AdminSidebar } from '../components/navigation/AdminSidebar';
import {
  BusinessNotificationPrefsPanel,
  BusinessPushNotificationModal,
} from '../components/business/BusinessPushNotificationModal';
import { shouldAutoShowBusinessNotifPrompt } from '../utils/businessNotifications';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import {
  applyCustomerThemeClass,
  clearCustomerThemeClass,
  readStoredCustomerTheme,
} from '../utils/customerTheme';

const TimetoAuthModal = lazyWithRetry(() =>
  import('../components/auth/TimetoAuthModal').then((m) => ({
    default: m.TimetoAuthModal,
  }))
);

export interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname;
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [pushPromptOpen, setPushPromptOpen] = useState(false);
  const [touchStartCoords, setTouchStartCoords] = useState<{
    x: number;
    y: number;
  } | null>(null);
  // فراخوانی هوک مدیریت اسکرول برای بازگشت فوری به بالای صفحه در تمام مسیرها
  useScrollToTop();
  const isHeaderScrolled = useScrollElevated(10);

  const [previewBarCollapsed, setPreviewBarCollapsed] = useState(false);

  const {
    dataMode,
    authUser,
    isLoadingInitialData,
    currentBusiness,
    selectPreviewBusiness,
    services,
    specialists,
    affiliations,
    gallery,
    plans,
    appointments,
    updateAppointmentStatus,
    platformBusinessNotices,
    markPlatformBusinessNoticeRead,
    toast,
    dismissToast,
    showToast,
    databaseError,
    refreshRealData,
    openAuthModal,
    isAuthModalOpen,
    isBusinessServicesOverview,
  } = usePrototypeData();

  const [pendingNotifAction, setPendingNotifAction] = useState<{
    appointmentId: string;
    customerName: string;
    nextStatus: AppointmentStatus;
  } | null>(null);

  const businessProfileCompletion = React.useMemo(
    () =>
      computeBusinessProfileCompletion({
        business: currentBusiness,
        services,
        specialists,
        affiliations,
        gallery,
        plans,
      }),
    [currentBusiness, services, specialists, affiliations, gallery, plans]
  );

  // کش وضعیت تکمیل پروفایل هر کسب‌وکار برای حفظ پایداری UI هنگام رفرش صفحه
  const readinessCacheKey = currentBusiness?.id
    ? `timeto_biz_ready_v1_${currentBusiness.id}`
    : '';
  React.useEffect(() => {
    if (!readinessCacheKey || typeof window === 'undefined') return;
    if (businessProfileCompletion.isReadyForPublicShowcase) {
      try {
        window.localStorage.setItem(readinessCacheKey, '1');
      } catch {
        // ignore
      }
    }
  }, [readinessCacheKey, businessProfileCompletion.isReadyForPublicShowcase]);

  const isBusinessPanel = pathname === '/app' || pathname.startsWith('/app/');
  const isAdminPanel = pathname === '/admin' || pathname.startsWith('/admin/');
  const isLandingPage =
    pathname === '/' ||
    pathname === '/intro' ||
    pathname === '/blog' ||
    pathname.startsWith('/blog/') ||
    pathname === '/guides' ||
    pathname.startsWith('/guides/') ||
    pathname === '/help' ||
    pathname === '/about' ||
    pathname === '/pricing' ||
    pathname === '/for-business' ||
    pathname === '/why-timeto';
  const isCustomerMinimalShell =
    pathname === '/login' ||
    pathname === '/me' ||
    pathname.startsWith('/me/');
  const isBusinessOnboardingShell = pathname.startsWith('/business/');
  const isKnownLegacyPublicShell = [
    '/3d-icons',
    '/booking',
    '/search',
    '/categories',
    '/salon',
    '/pro',
    '/t',
    '/r',
  ].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  const isStandaloneMinimalShell =
    isCustomerMinimalShell ||
    (!isBusinessPanel &&
      !isAdminPanel &&
      !isLandingPage &&
      !isBusinessOnboardingShell &&
      !isKnownLegacyPublicShell);

  React.useEffect(() => {
    if (isStandaloneMinimalShell || isBusinessPanel) {
      applyCustomerThemeClass(readStoredCustomerTheme());
    } else {
      clearCustomerThemeClass();
    }
  }, [isStandaloneMinimalShell, isBusinessPanel]);

  const normalizedPathname = pathname.replace(/\/+$/, '') || '/';
  const showBusinessShellNav = shouldShowBusinessShellChrome(
    normalizedPathname,
    isBusinessServicesOverview
  );

  const headerAvatarUrl =
    sanitizeBusinessAvatarUrl(currentBusiness?.avatarUrl) || '';
  const headerDisplayName =
    authUser?.fullName || currentBusiness?.name || 'پروفایل کاربر';
  const headerAvatarInitial = headerDisplayName.trim().slice(0, 1) || 'ت';

  React.useEffect(() => {
    if (
      !isBusinessPanel ||
      normalizedPathname !== '/app' ||
      isLoadingInitialData ||
      !currentBusiness?.id
    ) {
      return;
    }
    if (!shouldAutoShowBusinessNotifPrompt(currentBusiness.id)) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (shouldAutoShowBusinessNotifPrompt(currentBusiness.id)) {
        setPushPromptOpen(true);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [isBusinessPanel, normalizedPathname, isLoadingInitialData, currentBusiness?.id]);

  const isAuthorizedPlatformAdmin =
    dataMode === 'mock' ||
    (!isLoadingInitialData &&
      Boolean(
        authUser?.isPlatformAdmin && authUser?.roles.includes('PLATFORM_ADMIN')
      ));
  const isCustomerAccountArea =
    pathname === '/me' || pathname.startsWith('/me/');

  const currentRouteMeta = ARCHITECTURE_ROUTES.find(
    (r) => r.path === pathname || r.samplePath === pathname
  );

  const customerTabs = [
    { to: '/me', label: 'پیشخوان حساب', end: true },
    { to: '/me/appointments', label: 'نوبت‌های من' },
    { to: '/me/favorites', label: 'سالن‌های منتخب' },
    { to: '/me/profile', label: 'اطلاعات کاربری' },
  ];

  // لیست صفحه‌های قابل جابه‌جایی با سوایپ چپ و راست در پنل کسب‌وکار (/app/*)
  const activeBusinessGroup = BUSINESS_PRIMARY_NAV_GROUPS.find((grp) =>
    grp.matchPaths.includes(pathname)
  );
  const isNestedSettingsSubPage =
    activeBusinessGroup?.id === 'more' && pathname !== '/app/more';
  const businessSwipeRouteIds =
    activeBusinessGroup && activeBusinessGroup.subTabs.length > 1
      ? activeBusinessGroup.subTabs.map((t) => t.to)
      : BUSINESS_PRIMARY_NAV_GROUPS.map((g) => g.defaultPath);
  const activeBusinessSwipeId =
    activeBusinessGroup && activeBusinessGroup.subTabs.length > 1
      ? pathname
      : (activeBusinessGroup?.defaultPath ?? '/app');

  // غیرفعال‌سازی سوایپ روی صفحه پروفایل/گالری، صفحات گام‌های راه‌اندازی و زیرصفحه‌های تنظیمات
  const isSwipeDisabledRoute =
    isNestedSettingsSubPage ||
    pathname === '/app/profile' ||
    pathname === '/app/gallery' ||
    location.search.includes('setup=1') ||
    location.search.includes('from=setup');

  const handleMainTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (isSwipeDisabledRoute) {
      setTouchStartCoords(null);
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl?.closest(
        'input, select, textarea, button, label, img, canvas, [data-no-swipe="true"], .no-scrollbar'
      )
    ) {
      setTouchStartCoords(null);
      return;
    }
    const t = e.touches[0];
    if (t) {
      setTouchStartCoords({ x: t.clientX, y: t.clientY });
    }
  };

  const handleMainTouchEnd = (
    e: React.TouchEvent<HTMLElement>,
    routeList: string[],
    currentRoute: string
  ) => {
    if (isSwipeDisabledRoute) {
      setTouchStartCoords(null);
      return;
    }
    const t = e.changedTouches[0];
    if (!touchStartCoords || !t) return;
    const nextRoute = resolveAdjacentTabBySwipe(
      routeList,
      currentRoute,
      t.clientX - touchStartCoords.x,
      t.clientY - touchStartCoords.y,
      50
    );
    setTouchStartCoords(null);
    if (nextRoute && nextRoute !== pathname) {
      if (
        !authUser &&
        (nextRoute === '/me' || nextRoute.startsWith('/me/'))
      ) {
        navigate(`/login?redirect=${encodeURIComponent(nextRoute)}`);
        return;
      }
      navigate(nextRoute);
    }
  };

  const publicSwipeRouteList = isCustomerAccountArea
    ? customerTabs.map((t) => t.to)
    : [];
  const activePublicSwipeRoute = isCustomerAccountArea ? pathname : '';

  const businessAppointments = currentBusiness
    ? appointments.filter(
        (a) =>
          a.businessId === currentBusiness.id ||
          a.businessSlug === currentBusiness.slug ||
          a.businessName === currentBusiness.name
      )
    : appointments;
  const pendingBusinessAppointments = businessAppointments.filter(
    (a) => a.status === AppointmentStatus.Pending
  );
  const currentBizId = currentBusiness?.id || 'biz-owner-zero';
  const relevantAdminNotices = platformBusinessNotices.filter(
    (n) => n.targetBusinessId === 'ALL' || n.targetBusinessId === currentBizId
  );
  const unreadAdminNotices = relevantAdminNotices.filter(
    (n) => !n.readByBusinessIds.includes(currentBizId)
  );
  const isStaffOnlyBusinessMember = isStaffOnlyForBusiness(
    authUser,
    currentBusiness
  );
  const incompleteSetupSteps =
    isBusinessPanel && !isStaffOnlyBusinessMember && currentBusiness
      ? businessProfileCompletion.incompleteSteps
      : [];
  const pendingCount =
    pendingBusinessAppointments.length +
    unreadAdminNotices.length +
    incompleteSetupSteps.length;

  const shouldShowPublicFooter =
    pathname === '/' ||
    pathname === '/about' ||
    pathname === '/contact' ||
    pathname === '/support';

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#F3F6FC] dark:bg-[#070D1F] text-[#061138] dark:text-slate-100 transition-colors">
      {/* نوار پیش‌نمایش سریع بخش‌های مختلف سامانه ویژه محیط AI Studio (هرگز روی دامنه اصلی نمایش داده یا فلش نمی‌شود) */}
      {shouldShowAiStudioPreviewBar({
        dataMode,
        isLoadingInitialData,
        hostname: typeof window !== 'undefined' ? window.location.hostname : '',
      }) ? (
        <div className="bg-[#061138] text-white border-b border-[#0057FF]/50 px-3 sm:px-5 py-2 text-xs z-40">
          <div className="max-w-[1360px] mx-auto flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-[#00E5FF] text-[#061138] text-[10px] font-black">
                  پیش‌نمایش زنده AI Studio
                </span>
                <span className="text-[11px] font-bold text-slate-200">
                  جابه‌جایی ۱-کلیکی بین بخش‌های مختلف سامانه:
                </span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5">
                <span className="text-[10px] text-slate-300 hidden sm:inline whitespace-nowrap">
                  سالن فعال در پنل کسب‌وکار:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    selectPreviewBusiness('biz-preview-roza-clinic');
                    navigate('/app/staff');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    currentBusiness?.id === 'biz-preview-roza-clinic'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  کلینیک رزا (تست تیم)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    selectPreviewBusiness('biz-preview-dr-sara');
                    navigate('/app/profile');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    currentBusiness?.id === 'biz-preview-dr-sara'
                      ? 'bg-rose-500 text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  پنل دکتر سارا (همکار)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    selectPreviewBusiness('biz-real-ayra');
                    if (!pathname.startsWith('/app')) navigate('/app');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    currentBusiness?.id === 'biz-real-ayra'
                      ? 'bg-[#8B5CF6] text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  مرکز لیزر آیرا
                </button>
                <button
                  type="button"
                  onClick={() => {
                    selectPreviewBusiness('biz-real-jazini');
                    if (!pathname.startsWith('/app')) navigate('/app');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    currentBusiness?.id === 'biz-real-jazini'
                      ? 'bg-[#0057FF] text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  امیرحسین جزینی
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewBarCollapsed((prev) => !prev)}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {previewBarCollapsed ? 'نمایش دکمه‌ها ▾' : 'جمع کردن ▴'}
                </button>
              </div>
            </div>

            {!previewBarCollapsed ? (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {[
                  { to: '/3d-icons', label: '🧊 گالری آیکون‌های ۳بعدی' },
                  { to: '/intro', label: '🏠 صفحه اصلی سایت' },
                  { to: '/business/register', label: '🚀 ثبت‌نام کسب‌وکار (جدید)' },
                  { to: '/login', label: '✨ ورود/ثبت‌نام مشتری' },
                  { to: '/me', label: '📱 داشبورد مشتری' },
                  {
                    to: '/me/book/roza-beauty-clinic',
                    label: '🏥 ویترین کلینیک رزا (رزرو ۲ مسیره)',
                  },
                  {
                    to: '/me/book/dr-sara-rad',
                    label: '👩‍⚕️ پروفایل مستقل دکتر سارا',
                  },
                  {
                    to: '/me/book/ayra-laser-isfahan',
                    label: '✨ پروفایل و خدمات آیرا',
                  },
                  {
                    to: '/me/book/amirhossein-jazini-barber',
                    label: '💈 پروفایل امیرحسین جزینی',
                  },
                  { to: '/app', label: '📊 پیشخوان کسب‌وکار' },
                  { to: '/app/staff', label: '👥 تیم متخصصان و دعوت‌نامه' },
                  { to: '/app/calendar', label: '🕒 تقویم هوشمند نوبت‌ها' },
                  { to: '/me/appointments', label: '👤 نوبت‌های من (مشتری)' },
                  { to: '/admin', label: '🛡️ پنل مدیریت کلان' },
                ].map((item) => {
                  const isActive = pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-[#00E5FF] text-[#061138] shadow-2xs'
                          : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {databaseError ? (
        <div
          role="alert"
          className="bg-[#EF4444] text-white px-4 py-3 text-xs sm:text-sm font-semibold flex flex-wrap items-center justify-between gap-3 border-b border-[#DC2626]"
        >
          <span>خطا در ارتباط با پایگاه داده: {databaseError}</span>
          <button
            type="button"
            onClick={() => void refreshRealData()}
            className="px-3.5 py-1 rounded-full bg-white text-[#EF4444] font-semibold text-xs cursor-pointer hover:bg-red-50"
          >
            تلاش مجدد
          </button>
        </div>
      ) : null}

      {isBusinessPanel ? (
        <div
          data-timeto-business-panel="true"
          className="flex-1 flex flex-col w-full min-h-screen bg-[#F3F6FC] dark:bg-[#070D1F] text-[#061138] dark:text-slate-100 transition-colors"
        >
          {/* سربرگ مینیمال پنل کسب‌وکار فقط در تب‌های پیشخوان، رزروها، صفحه اول خدمات و تنظیمات */}
          {showBusinessShellNav ? (
            <header
              className={`bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b px-4 sm:px-6 lg:px-10 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top,0px))] relative md:sticky md:top-0 z-20 transition-[border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isHeaderScrolled
                  ? 'border-[#CBD5E1]/90 dark:border-slate-700 shadow-[0_6px_20px_-10px_rgba(6,17,56,0.16)]'
                  : 'border-[#E2E8F0] dark:border-slate-800 shadow-none'
              }`}
            >
              <div className="max-w-[1360px] mx-auto grid grid-cols-3 items-center gap-2">
                {/* تصویر پروفایل کاربر / سالن در سمت راست برای دسترسی مستقیم به پروفایل */}
                <div className="justify-self-start">
                  <Link
                    to="/app/profile"
                    data-testid="business-header-user-avatar-link"
                    aria-label="پروفایل و اطلاعات کسب‌وکار"
                    title={headerDisplayName}
                    className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#BFDBFE] dark:border-slate-700 hover:border-[#0057FF] bg-gradient-to-br from-[#061138] to-[#0057FF] text-white inline-flex items-center justify-center shadow-2xs transition-colors shrink-0"
                  >
                    {headerAvatarUrl ? (
                      <img
                        src={headerAvatarUrl}
                        alt={headerDisplayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-black leading-none">
                        {headerAvatarInitial}
                      </span>
                    )}
                  </Link>
                </div>

                {/* نام برند timeto در مرکز سربرگ */}
                <div className="justify-self-center">
                  <Link
                    to="/app"
                    aria-label="صفحه پیشخوان timeto"
                    className="inline-flex items-center justify-center px-3 py-1 rounded-full hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors"
                  >
                    <span
                      dir="ltr"
                      style={{
                        fontFamily: "'Plus Jakarta Sans', 'Estedad', sans-serif",
                      }}
                      className="text-[19px] sm:text-[21px] font-black tracking-tight text-[#061138] dark:text-white lowercase leading-none"
                    >
                      timeto
                    </span>
                  </Link>
                </div>

                {/* دکمه اعلان‌ها در سمت چپ */}
                <div className="justify-self-end">
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(true)}
                    aria-label="اعلان‌های پنل کسب‌وکار"
                    className="relative w-10 h-10 rounded-full border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-[#F1F5F9] dark:hover:bg-slate-700 text-[#334155] dark:text-slate-200 cursor-pointer inline-flex items-center justify-center transition-colors"
                  >
                    <Bell className="w-4 h-4" />
                    {pendingCount > 0 ? (
                      <span
                        className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-black flex items-center justify-center tabular-nums border-2 border-white dark:border-slate-900 ${
                          incompleteSetupSteps.length > 0 ? 'animate-pulse' : ''
                        }`}
                      >
                        {toPersianDigits(pendingCount)}
                      </span>
                    ) : null}
                  </button>
                </div>
              </div>
            </header>
          ) : null}

          {/* نوار هشدار فوری نوبت جدید برای صاحب کسب‌وکار — تا هیچ نوبتی فراموش نشود */}
          {pendingBusinessAppointments.length > 0 ? (
            <div className="bg-gradient-to-l from-[#061138] via-[#0B1E5B] to-[#0057FF] text-white px-4 sm:px-6 lg:px-10 py-2.5 border-b border-[#00E5FF]/35 shadow-sm">
              <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00E5FF] animate-ping shrink-0" />
                  <p className="font-extrabold truncate">
                    نوبت جدید در انتظار تایید شما:{' '}
                    <span className="text-[#00E5FF]">
                      {pendingBusinessAppointments[0].customerName}
                    </span>{' '}
                    ({pendingBusinessAppointments[0].serviceTitle} ·{' '}
                    {pendingBusinessAppointments[0].dateJalali} ساعت{' '}
                    {pendingBusinessAppointments[0].timeSlot})
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateAppointmentStatus(
                        pendingBusinessAppointments[0].id,
                        AppointmentStatus.Confirmed
                      )
                    }
                    className="px-3.5 py-1 rounded-full bg-[#10B981] hover:bg-[#059669] text-white font-extrabold text-xs cursor-pointer transition-colors shadow-xs"
                  >
                    ✓ تایید فوری نوبت
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(true)}
                    className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-[11px] cursor-pointer transition-colors"
                  >
                    مشاهده همه ({toPersianDigits(pendingCount)})
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* نوار تب‌های زیرمجموعه در موبایل و تبلت */}
          <BusinessCategorySubTabs />

          {/* چیدمان دسکتاپ با منوی کامل سمت راست + محتوای دارای حاشیه متوازن از چپ و راست، و در موبایل با نوار چسبان پایین */}
          <div className="flex-1 flex flex-col lg:flex-row max-w-[1360px] w-full mx-auto lg:px-6">
            <BusinessSidebar />

            <main
              onTouchStart={handleMainTouchStart}
              onTouchEnd={(e) =>
                handleMainTouchEnd(
                  e,
                  businessSwipeRouteIds,
                  activeBusinessSwipeId
                )
              }
              className={`flex-1 w-full px-3.5 pt-2.5 sm:px-6 sm:pt-5 lg:px-8 lg:pt-7 lg:pb-12 min-w-0 ${
                showBusinessShellNav ? 'pb-32 sm:pb-36' : 'pb-10 sm:pb-12'
              }`}
            >
              <RouteTransitionShell routeKey={pathname}>
                {children}
              </RouteTransitionShell>
              {showBusinessShellNav ? (
                <div className="h-20 shrink-0 lg:hidden" aria-hidden="true" />
              ) : null}
            </main>
          </div>

          {/* نوار چسبان پایین صفحه فقط در موبایل و تبلت و در تب‌های مجاز */}
          <BusinessStickyBottomNav />
        </div>
      ) : isAdminPanel && isAuthorizedPlatformAdmin ? (
        <div className="flex-1 flex flex-col lg:flex-row w-full min-h-screen bg-[#F4F7FB]">
          <AdminSidebar />
          <div className="flex-1 flex flex-col min-w-0">
            <main className="flex-1 w-full max-w-[1220px] mx-auto px-3.5 pt-4 pb-24 sm:px-6 sm:pt-5 lg:px-8 lg:py-7 min-w-0">
              <RouteTransitionShell routeKey={pathname}>
                {children}
              </RouteTransitionShell>
            </main>
          </div>
        </div>
      ) : isLandingPage ? (
        <div className="flex-1 flex flex-col w-full min-h-screen bg-white">
          <LandingHeader />
          <main className="flex-1 w-full bg-white min-w-0">{children}</main>
          <LandingFooter />
        </div>
      ) : isStandaloneMinimalShell ? (
        <div className="flex-1 flex flex-col w-full min-h-screen bg-[#F6F8FC] dark:bg-[#070D1F] transition-colors">
          <main className="flex-1 w-full bg-[#F6F8FC] dark:bg-[#070D1F] min-w-0 transition-colors">
            <RouteTransitionShell routeKey={pathname}>
              {children}
            </RouteTransitionShell>
          </main>
        </div>
      ) : isBusinessOnboardingShell ? (
        <div className="flex-1 flex flex-col w-full min-h-screen bg-white">
          <main className="flex-1 w-full bg-white min-w-0">
            <RouteTransitionShell routeKey={pathname}>
              {children}
            </RouteTransitionShell>
          </main>
        </div>
      ) : (
        <>
          <PublicHeader />

          {isCustomerAccountArea ? (
            <div className="bg-white border-b border-[#CBD5E1] shadow-2xs">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 xl:px-16 py-2.5 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
                <nav
                  aria-label="ناوبری حساب مشتری"
                  className="flex items-center gap-1.5"
                >
                  {customerTabs.map((tab) => (
                    <NavLink
                      key={tab.to}
                      to={tab.to}
                      end={tab.end}
                      className={({ isActive }) =>
                        `px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                          isActive
                            ? 'bg-[#0057FF] text-white shadow-[0_4px_12px_rgba(0,87,255,0.35)]'
                            : 'bg-[#F3F6FC] text-[#334155] border border-[#CBD5E1] hover:bg-[#E0ECFF] hover:text-[#0057FF]'
                        }`
                      }
                    >
                      {tab.label}
                    </NavLink>
                  ))}
                </nav>
              </div>
            </div>
          ) : null}

          <main
            onTouchStart={
              activePublicSwipeRoute ? handleMainTouchStart : undefined
            }
            onTouchEnd={
              activePublicSwipeRoute
                ? (e) =>
                    handleMainTouchEnd(
                      e,
                      publicSwipeRouteList,
                      activePublicSwipeRoute
                    )
                : undefined
            }
            className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-12 xl:px-16 py-4 sm:py-7 min-w-0"
          >
            <RouteTransitionShell routeKey={pathname}>
              {children}
            </RouteTransitionShell>
          </main>

          {shouldShowPublicFooter ? (
            <PublicFooter />
          ) : (
            <div
              className={
                pathname.startsWith('/booking')
                  ? 'pb-4 lg:pb-6'
                  : 'pb-24 lg:pb-6'
              }
              aria-hidden="true"
            />
          )}
          <PublicMobileBottomNav />
        </>
      )}

      {!isAdminPanel &&
      !isBusinessOnboardingShell &&
      pathname !== '/login' &&
      !pathname.startsWith('/booking') &&
      !pathname.startsWith('/me/book') ? (
        <PWAMobileInstallBanner hasBottomNav={!isLandingPage} />
      ) : null}
      {isAuthModalOpen ? (
        <React.Suspense fallback={null}>
          <TimetoAuthModal />
        </React.Suspense>
      ) : null}

      <AnimatePresence>
        {toast ? (
          <ToastBanner
            key={`${toast.tone}:${toast.message}`}
            message={toast.message}
            tone={toast.tone}
            onDismiss={dismissToast}
          />
        ) : null}
      </AnimatePresence>

      <BusinessPushNotificationModal
        isOpen={pushPromptOpen}
        businessId={currentBusiness?.id}
        businessName={currentBusiness?.name}
        onClose={() => setPushPromptOpen(false)}
        onStatusChange={(_prefs, msg) => {
          if (msg) showToast(msg);
        }}
      />

      <Modal
        isOpen={notificationsOpen}
        onClose={() => {
          setPendingNotifAction(null);
          setNotificationsOpen(false);
        }}
        title="اعلان‌ها و درخواست‌های جدید"
        footer={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setPendingNotifAction(null);
              setNotificationsOpen(false);
            }}
          >
            بستن
          </Button>
        }
      >
        <div className="space-y-4 text-xs">
          <BusinessNotificationPrefsPanel
            businessId={currentBusiness?.id}
            onShowToast={showToast}
            compact
          />
          {/* بخش ۰: موارد باقی‌مانده از تکمیل پروفایل کسب‌وکار */}
          {incompleteSetupSteps.length > 0 ? (
            <div
              data-testid="notif-incomplete-setup-section"
              className="space-y-2 pb-3 border-b border-[#E2E8F0] dark:border-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-extrabold text-[#B45309] dark:text-amber-300 flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F59E0B] opacity-80" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#D97706]" />
                  </span>
                  <span>
                    موارد باقی‌مانده برای نمایش پروفایل ({toPersianDigits(incompleteSetupSteps.length)})
                  </span>
                </p>
                <span className="text-[11px] font-black text-[#92400E] dark:text-amber-400 tabular-nums">
                  {toPersianDigits(businessProfileCompletion.totalPercent)}٪
                </span>
              </div>
              <p className="text-[11px] leading-5 text-[#64748B] dark:text-slate-400">
                تا تکمیل این موارد، پروفایل کسب‌وکار شما در لیست عمومی مشتریان نمایش داده نمی‌شود.
              </p>
              <div className="space-y-1.5">
                {incompleteSetupSteps.map((step) => (
                  <Link
                    key={step.id}
                    to={step.routePath}
                    onClick={() => {
                      setPendingNotifAction(null);
                      setNotificationsOpen(false);
                    }}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#FCD34D] dark:border-amber-700/60 bg-[#FFFBEB] dark:bg-amber-950/35 hover:bg-[#FEF3C7] px-3.5 py-2.5 transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#DC2626]" />
                      </span>
                      <span className="font-extrabold text-[#061138] dark:text-white truncate">
                        {step.cleanTitle}
                      </span>
                    </span>
                    <span className="font-black text-[#B45309] dark:text-amber-300 shrink-0 whitespace-nowrap">
                      تکمیل ←
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {/* بخش ۱: پیام‌های خوانده‌نشده مدیریت و سیستم (بلافاصله پس از کلیک روی «خواندم» حذف می‌شوند) */}
          {unreadAdminNotices.length > 0 ? (
            <div className="space-y-2.5 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <p className="font-extrabold text-[#0057FF] dark:text-[#38BDF8]">
                  پیام‌های جدید ({toPersianDigits(unreadAdminNotices.length)})
                </p>
                {unreadAdminNotices.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      unreadAdminNotices.forEach((n) =>
                        markPlatformBusinessNoticeRead(n.id, currentBizId)
                      );
                    }}
                    className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 hover:text-[#0057FF] dark:hover:text-[#38BDF8] cursor-pointer"
                  >
                    علامت‌گذاری همه به‌عنوان خوانده‌شده
                  </button>
                ) : null}
              </div>
              {unreadAdminNotices.map((notice) => (
                <div
                  key={notice.id}
                  className="p-3.5 rounded-2xl border bg-[#EFF6FF] dark:bg-blue-950/35 border-[#93C5FD] dark:border-blue-800/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#061138] dark:text-white">
                      {notice.title}
                    </span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 shrink-0">
                      {notice.createdAtJalali}
                    </span>
                  </div>
                  <p className="text-[#334155] dark:text-slate-300 leading-relaxed">
                    {notice.message}
                  </p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        markPlatformBusinessNoticeRead(notice.id, currentBizId)
                      }
                      className="px-3.5 py-1.5 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white font-extrabold text-[11px] cursor-pointer transition-colors"
                    >
                      ✓ خواندم
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* بخش ۲: نوبت‌های در انتظار تایید و اخیر */}
          {pendingNotifAction ? (
            <div className="p-3.5 rounded-2xl bg-[#FEF2F2] dark:bg-red-950/40 border border-[#FCA5A5] dark:border-red-800/60 space-y-2.5">
              <p className="font-extrabold text-[#991B1B] dark:text-red-300">
                {pendingNotifAction.nextStatus === AppointmentStatus.Cancelled
                  ? `آیا از لغو نوبت «${pendingNotifAction.customerName}» و عودت کامل بیعانه به کیف پول مشتری مطمئن هستید؟`
                  : `آیا از تایید نهایی نوبت «${pendingNotifAction.customerName}» مطمئن هستید؟`}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateAppointmentStatus(
                      pendingNotifAction.appointmentId,
                      pendingNotifAction.nextStatus,
                      pendingNotifAction.nextStatus === AppointmentStatus.Cancelled
                        ? 'BUSINESS_OWNER'
                        : undefined
                    );
                    setPendingNotifAction(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-white font-extrabold text-[11px] cursor-pointer ${
                    pendingNotifAction.nextStatus === AppointmentStatus.Cancelled
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                      : 'bg-[#10B981] hover:bg-[#059669]'
                  }`}
                >
                  بله، اعمال شود
                </button>
                <button
                  type="button"
                  onClick={() => setPendingNotifAction(null)}
                  className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[#334155] dark:text-slate-200 font-bold text-[11px] cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </div>
          ) : null}

          {pendingBusinessAppointments.length === 0 &&
          unreadAdminNotices.length === 0 &&
          incompleteSetupSteps.length === 0 ? (
            <div className="py-6 text-center space-y-1">
              <p className="font-extrabold text-[#061138] dark:text-white">
                همه اعلان‌ها بررسی شده‌اند ✓
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                در حال حاضر پیام خوانده‌نشده یا نوبت در انتظار تاییدی ندارید.
              </p>
            </div>
          ) : pendingBusinessAppointments.length > 0 ? (
            <div className="space-y-2">
              <p className="font-extrabold text-[#061138] dark:text-white">
                نوبت‌های در انتظار تایید ({toPersianDigits(pendingBusinessAppointments.length)})
              </p>
              {pendingBusinessAppointments.slice(0, 6).map((apt) => (
                <div
                  key={apt.id}
                  className="p-3.5 rounded-2xl border bg-[#FFFBEB] dark:bg-amber-950/35 border-[#F59E0B] dark:border-amber-700/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-extrabold text-[#061138] dark:text-white">
                      {apt.customerName} — {apt.serviceTitle}
                    </p>
                    <span
                      dir="ltr"
                      className="text-[11px] font-mono font-bold text-[#0057FF] dark:text-[#38BDF8]"
                    >
                      {apt.customerPhone || apt.customerPhoneMasked}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[#334155] dark:text-slate-300 leading-relaxed">
                      تاریخ {apt.dateJalali} ساعت {apt.timeSlot} · متخصص:{' '}
                      {apt.specialistName}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPendingNotifAction({
                            appointmentId: apt.id,
                            customerName: apt.customerName,
                            nextStatus: AppointmentStatus.Confirmed,
                          })
                        }
                        className="px-3 py-1 rounded-full bg-[#10B981] hover:bg-[#059669] text-white font-extrabold text-[11px] cursor-pointer"
                      >
                        ✓ تایید نوبت
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingNotifAction({
                            appointmentId: apt.id,
                            customerName: apt.customerName,
                            nextStatus: AppointmentStatus.Cancelled,
                          })
                        }
                        className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold text-[11px] cursor-pointer"
                      >
                        لغو
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
};
