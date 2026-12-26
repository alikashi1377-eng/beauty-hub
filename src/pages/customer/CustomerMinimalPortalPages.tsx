import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  GraduationCap,
  Heart,
  LocateFixed,
  Lock,
  MapPin,
  PlayCircle,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { TimetoIconMark, TimetoLogo } from '../../components/ui/TimetoLogo';
import { CustomerMinimalBottomNav } from '../../components/customer/CustomerMinimalBottomNav';
import { CustomerHeroSlider } from '../../components/customer/CustomerHeroSlider';
import { WorkshopClassroomModal } from '../../components/customer/WorkshopClassroomModal';
import {
  buildGuestLoginRedirectUrl,
  GuestRegistrationGateModal,
  isRegisteredCustomerUser,
} from '../../components/customer/GuestRegistrationGateModal';
import {
  DEFAULT_STORY_COVER_URL,
  InstagramStoryCircle,
  InstagramStoryViewerModal,
} from '../../components/business/StorySystem';
import { CustomerCategory3DIcon } from '../../components/common/TimetoDashboard3DIcons';
import {
  buildMinimalStoryBookingUrl,
  classifyCustomerAppointmentTab,
  classifyWorkshopRegistrationStatus,
  countBusinessActiveServices,
  CUSTOMER_ALL_BUSINESSES_CATEGORY_META,
  CUSTOMER_DASHBOARD_CATEGORIES,
  CustomerBookingsSectionMode,
  CustomerBookingsTab,
  CustomerDashboardCategoryId,
  CustomerWorkshopsFilterTab,
  filterBusinessesByCustomerCategory,
  filterCustomerWorkshopRegistrations,
  getWorkshopPaymentStatusLabel,
  groupActiveBusinessStories,
  mapLegacyCategorySlugToMinimalCat,
  normalizeIranianCustomerPhone,
  resolveBusinessRatingDisplay,
} from '../../utils/customerPortalLogic';
import {
  formatAppointmentCancellationPolicySummary,
  resolveAppointmentCancellationRefund,
} from '../../utils/panelBusinessLogic';
import { jalaliDateTimeToTimestampMs } from '../../utils/manualBookingEngine';
import { normalizeDepositPercent } from '../../utils/financialEngine';
import {
  computeWorkshopCapacityStats,
  formatRemainingSeatsPersian,
  getPublicVisibleWorkshopsForBusiness,
  getWorkshopModeLabel,
  getWorkshopPricingSummary,
  resolveWorkshopClassroomAccess,
} from '../../utils/workshopLogic';
import {
  dismissCustomerNotifPrompt,
  getCustomerNotificationUiStatus,
  requestCustomerBrowserNotifications,
  shouldShowCustomerNotifPromptCard,
} from '../../utils/customerNotifications';
import { CUSTOMER_TOUR_PENDING_KEY } from './CustomerAuthFlowPage';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import { AppointmentItem, AppointmentStatus } from '../../types';
import { matchAppointmentOwnedByCustomer } from '../../utils/appointmentSync';
import { isAutoPreviewDemoUser } from '../../utils/landingRedirectLogic';
import { useUserLocation } from '../../hooks/useUserLocation';
import {
  CityPickerModal,
  CitySelectorPill,
} from '../../components/common/CityPickerModal';
import {
  extractActiveCitiesWithCounts,
  formatDistancePersian,
  isBusinessOpenToday,
  isWorkshopVisibleForCity,
  matchesSelectedCity,
  matchesSelectedNeighborhood,
  resolveBusinessDistanceKm,
  sortBusinessesByDistance,
  WorkshopDeliveryFilter,
} from '../../utils/locationGeoLogic';
import { useCustomerTheme } from '../../utils/customerTheme';
import { getSavedSessionToken } from '../../services/apiClient';

const TOUR_SEEN_PREFIX = 'timeto_customer_tour_seen_v1_';
const NOTIF_DISMISSED_KEY = 'timeto_customer_notif_dismissed_v1';

interface WelcomeTourSlide {
  stepNumber: string;
  title: string;
  body: string;
}

const WELCOME_TOUR_SLIDES: WelcomeTourSlide[] = [
  {
    stepNumber: '۱',
    title: 'به تایم تو خوش آمدید',
    body: 'از سالن زیبایی، آرایشگاه یا متخصص دلخواهتان بدون تماس و انتظار، آنلاین نوبت بگیرید.',
  },
  {
    stepNumber: '۲',
    title: 'از کجا شروع کنم؟',
    body: 'دسته‌بندی مورد نظرتان را از داشبورد انتخاب کنید یا نام سالن را جستجو کنید؛ خدمت و ساعت خالی را ببینید و رزرو کنید.',
  },
  {
    stepNumber: '۳',
    title: 'نوبت‌هایتان همین‌جاست',
    body: 'هر نوبتی بگیرید — یا کسب‌وکار برایتان ثبت کند — در «رزروهای قبلی» نمایش داده می‌شود تا همیشه به آن دسترسی داشته باشید.',
  },
  {
    stepNumber: '۴',
    title: 'جای همیشگیتان را بیاورید',
    body: 'اگر سالن یا متخصص همیشگی شما هنوز در تایم تو نیست، از داخل داشبورد لینک دعوت را برایشان بفرستید.',
  },
];

/**
 * ۱. داشبورد مینیمال مشتری (/me)
 * شامل تور خوش‌آمدگویی ۴ مرحله‌ای + بنر تایم تو + دسته‌بندی‌های خدمات با آیکون‌های ۳بعدی + لیست کسب‌وکارهای هر دسته برای رزرو مستقیم
 */
export const CustomerMinimalDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  useCustomerTheme();
  const {
    authUser,
    businesses,
    services,
    workshops,
    businessStories,
    workshopRegistrations,
    favoriteBusinessIds,
    reviews,
    toggleFavoriteBusiness,
    showToast,
  } = usePrototypeData();

  const isRealLoggedInUser = isRegisteredCustomerUser(authUser);
  const customerNotifKey = authUser?.phone || authUser?.userId || null;
  const guestLoginHref = buildGuestLoginRedirectUrl(
    location.pathname,
    location.search
  );
  const [guestGateAction, setGuestGateAction] = useState<string | null>(null);

  const rawCatParam = searchParams.get('cat') || searchParams.get('category');
  const rawQueryParam = (searchParams.get('q') || '').trim();
  const activeCategoryParam = useMemo<CustomerDashboardCategoryId | null>(() => {
    const mapped = mapLegacyCategorySlugToMinimalCat(rawCatParam);
    if (mapped) return mapped;
    if (rawQueryParam) return 'all';
    return null;
  }, [rawCatParam, rawQueryParam]);

  const activeCategoryMeta = useMemo(() => {
    if (!activeCategoryParam) return null;
    if (activeCategoryParam === 'all') {
      return CUSTOMER_ALL_BUSINESSES_CATEGORY_META;
    }
    return (
      CUSTOMER_DASHBOARD_CATEGORIES.find((c) => c.id === activeCategoryParam) ||
      null
    );
  }, [activeCategoryParam]);

  const [categorySearch, setCategorySearch] = useState(rawQueryParam);
  useEffect(() => {
    setCategorySearch(rawQueryParam);
  }, [rawQueryParam]);

  const {
    selectedCity,
    selectedNeighborhood,
    hasExplicitChoice,
    gpsPromptDismissed,
    userCoords,
    gpsStatus,
    selectCity,
    selectCityAndNeighborhood,
    dismissGpsPrompt,
    requestGpsLocation,
  } = useUserLocation();
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [sortByNearest, setSortByNearest] = useState(false);
  const [sortByTopRated, setSortByTopRated] = useState(false);
  const [openTodayOnly, setOpenTodayOnly] = useState(false);
  const [hasDiscountOnly, setHasDiscountOnly] = useState(false);
  const [categoryFiltersOpen, setCategoryFiltersOpen] = useState(false);
  const [workshopDeliveryFilter, setWorkshopDeliveryFilter] =
    useState<WorkshopDeliveryFilter>('ALL');

  const activeCategoryFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedCity && selectedCity !== 'ALL') count += 1;
    if (selectedNeighborhood && selectedNeighborhood !== 'ALL') count += 1;
    if (sortByTopRated) count += 1;
    if (activeCategoryMeta?.id === 'workshops') {
      if (workshopDeliveryFilter !== 'ALL') count += 1;
    } else {
      if (sortByNearest) count += 1;
      if (openTodayOnly) count += 1;
      if (hasDiscountOnly) count += 1;
    }
    return count;
  }, [
    selectedCity,
    sortByTopRated,
    activeCategoryMeta?.id,
    workshopDeliveryFilter,
    sortByNearest,
    openTodayOnly,
    hasDiscountOnly,
  ]);

  const activeCitiesList = useMemo(
    () => extractActiveCitiesWithCounts(businesses),
    [businesses]
  );

  const selectedCityBusinessCount = useMemo(() => {
    if (!selectedCity || selectedCity === 'ALL') return businesses.length;
    return businesses.filter((b) => matchesSelectedCity(b.city, selectedCity))
      .length;
  }, [businesses, selectedCity]);

  const handleRequestNearestSort = async () => {
    if (sortByNearest) {
      setSortByNearest(false);
      return;
    }
    if (userCoords) {
      setSortByTopRated(false);
      setSortByNearest(true);
      return;
    }
    const res = await requestGpsLocation({
      autoSelectCity: !hasExplicitChoice,
      businesses,
    });
    if (res.status === 'granted') {
      setSortByTopRated(false);
      setSortByNearest(true);
      showToast(
        res.city
          ? `موقعیت شما تشخیص داده شد (${res.city})؛ لیست بر اساس نزدیکی مرتب شد.`
          : 'مراکز بر اساس نزدیکی به شما مرتب شدند.',
        'success'
      );
    } else if (res.message) {
      showToast(res.message, 'warning');
    }
  };

  const handleInitialGpsDetect = async () => {
    if (gpsStatus === 'loading') return;
    try {
      const res = await requestGpsLocation({ autoSelectCity: true, businesses });
      if (res.status === 'granted') {
        if (res.city) {
          showToast(`شهر شما به‌صورت خودکار روی «${res.city}» تنظیم شد.`, 'success');
        } else {
          showToast('موقعیت مکانی شما دریافت و فعال شد.', 'success');
        }
        return;
      }
      if (res.message) {
        showToast(res.message, 'warning');
      } else {
        showToast('تشخیص موقعیت انجام نشد؛ شهر خود را از لیست انتخاب کنید.', 'warning');
      }
      if (
        res.status === 'denied' ||
        res.status === 'unsupported' ||
        res.status === 'outside_iran'
      ) {
        setCityPickerOpen(true);
      }
    } catch {
      showToast('تشخیص موقعیت انجام نشد؛ شهر خود را از لیست انتخاب کنید.', 'warning');
      setCityPickerOpen(true);
    }
  };

  const [tourOpen, setTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [notifCardHidden, setNotifCardHidden] = useState(() => {
    try {
      if (window.localStorage.getItem(NOTIF_DISMISSED_KEY) === '1') {
        return true;
      }
      return !shouldShowCustomerNotifPromptCard(customerNotifKey);
    } catch {
      return false;
    }
  });
  const [notifEnabled, setNotifEnabled] = useState(
    () => getCustomerNotificationUiStatus(customerNotifKey).enabled
  );
  const [notifBusy, setNotifBusy] = useState(false);
  const [notifPermissionDenied, setNotifPermissionDenied] = useState(
    () =>
      getCustomerNotificationUiStatus(customerNotifKey).permission === 'denied'
  );
  const [activeStoryBusinessId, setActiveStoryBusinessId] = useState<
    string | null
  >(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);

  useEffect(() => {
    const status = getCustomerNotificationUiStatus(customerNotifKey);
    setNotifEnabled(status.enabled);
    setNotifPermissionDenied(status.permission === 'denied');
    if (status.enabled || status.permission === 'unsupported') {
      setNotifCardHidden(true);
    }
  }, [customerNotifKey]);

  // نمایش تور خوش‌آمدگویی ۴ مرحله‌ای پس از اولین ثبت‌نام مشتری
  useEffect(() => {
    if (!isRealLoggedInUser) return;
    try {
      const pendingPhone = window.localStorage.getItem(
        CUSTOMER_TOUR_PENDING_KEY
      );
      const userKey = authUser?.phone || 'guest';
      const alreadySeen =
        window.localStorage.getItem(`${TOUR_SEEN_PREFIX}${userKey}`) === '1';
      if (pendingPhone && (!alreadySeen || pendingPhone === authUser?.phone)) {
        setTourIndex(0);
        setTourOpen(true);
      }
    } catch {
      // ignore
    }
  }, [authUser?.phone, isRealLoggedInUser]);

  const closeWelcomeTour = () => {
    setTourOpen(false);
    try {
      const userKey = authUser?.phone || 'guest';
      window.localStorage.setItem(`${TOUR_SEEN_PREFIX}${userKey}`, '1');
      window.localStorage.removeItem(CUSTOMER_TOUR_PENDING_KEY);
    } catch {
      // ignore
    }
  };

  const handleSelectCategory = (catId: CustomerDashboardCategoryId) => {
    setCategorySearch('');
    setSearchParams({ cat: catId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToDashboard = () => {
    setCategorySearch('');
    setSearchParams({});
  };

  const handleEnableNotifications = async () => {
    if (!isRealLoggedInUser) {
      setGuestGateAction('فعال‌سازی اعلان‌های نوبت');
      return;
    }
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      const result = await requestCustomerBrowserNotifications(customerNotifKey);
      if (result.status === 'granted') {
        setNotifEnabled(true);
        setNotifPermissionDenied(false);
        showToast(
          'اعلان‌های گوشی فعال شد! تایید، لغو، جابه‌جایی و یادآوری نوبت‌ها و ورکشاپ‌ها برایتان ارسال می‌شود.',
          'success'
        );
        window.setTimeout(() => {
          setNotifCardHidden(true);
          try {
            window.localStorage.setItem(NOTIF_DISMISSED_KEY, '1');
          } catch {
            // ignore
          }
        }, 900);
      } else if (result.status === 'denied') {
        setNotifPermissionDenied(true);
        showToast(
          'دسترسی اعلان در مرورگر مسدود است. لطفاً از تنظیمات مرورگر یا گوشی اعلان این سایت را فعال کنید.',
          'warning'
        );
      } else if (result.status === 'unsupported') {
        showToast(
          'این مرورگر از اعلان‌های مستقیم دستگاه پشتیبانی نمی‌کند.',
          'warning'
        );
        setNotifCardHidden(true);
      } else {
        showToast(
          'درخواست دسترسی اعلان تایید نشد؛ هر زمان خواستید می‌توانید دوباره فعال کنید.',
          'info'
        );
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const handleDismissNotifCard = () => {
    setNotifCardHidden(true);
    dismissCustomerNotifPrompt(customerNotifKey);
    try {
      window.localStorage.setItem(NOTIF_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  const matchedBusinesses = useMemo(() => {
    if (!activeCategoryMeta) return [];
    const base = filterBusinessesByCustomerCategory(
      businesses,
      services,
      activeCategoryMeta.id,
      categorySearch,
      workshops,
      {
        selectedCity,
        workshopDeliveryFilter,
      }
    );

    const refined = base.filter((biz) => {
      if (activeCategoryMeta.id !== 'workshops') {
        if (
          selectedNeighborhood &&
          selectedNeighborhood !== 'ALL' &&
          !matchesSelectedNeighborhood(biz.neighborhood, selectedNeighborhood)
        ) {
          return false;
        }
        if (openTodayOnly && !isBusinessOpenToday(biz)) return false;
        if (hasDiscountOnly) {
          const hasPromo = services.some(
            (s) =>
              s.businessId === biz.id &&
              s.isActive !== false &&
              ((s.packageIncludes?.length ?? 0) > 0 ||
                s.title.includes('پکیج') ||
                s.title.includes('تخفیف') ||
                s.title.includes('جشنواره') ||
                (s.description || '').includes('تخفیف'))
          );
          if (!hasPromo) return false;
        }
      }
      return true;
    });

    if (sortByNearest && userCoords) {
      return sortBusinessesByDistance(refined, userCoords);
    }
    if (sortByTopRated) {
      return [...refined].sort((a, b) => {
        const ra = (a.reviewCount || 0) > 0 ? Number(a.rating || 0) : -1;
        const rb = (b.reviewCount || 0) > 0 ? Number(b.rating || 0) : -1;
        if (rb !== ra) return rb - ra;
        return (b.reviewCount || 0) - (a.reviewCount || 0);
      });
    }
    return refined;
  }, [
    activeCategoryMeta,
    businesses,
    services,
    categorySearch,
    workshops,
    selectedCity,
    selectedNeighborhood,
    workshopDeliveryFilter,
    openTodayOnly,
    hasDiscountOnly,
    sortByNearest,
    sortByTopRated,
    userCoords,
  ]);

  const groupedStories = useMemo(() => {
    const cityBusinesses = businesses.filter((b) => {
      if (!matchesSelectedCity(b.city, selectedCity)) return false;
      if (!matchesSelectedNeighborhood(b.neighborhood, selectedNeighborhood)) {
        return false;
      }
      return true;
    });
    return groupActiveBusinessStories({
      stories: businessStories || [],
      businesses: cityBusinesses,
    });
  }, [businessStories, businesses, selectedCity, selectedNeighborhood]);

  const selectedStoryGroup = useMemo(
    () =>
      activeStoryBusinessId
        ? groupedStories.find(
            (group) => group.business.id === activeStoryBusinessId
          ) || null
        : null,
    [groupedStories, activeStoryBusinessId]
  );

  const currentSlide = WELCOME_TOUR_SLIDES[tourIndex];

  return (
    <div
      data-testid="customer-minimal-dashboard"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-3 sm:pt-5">
        {!isRealLoggedInUser ? (
          <div
            data-testid="customer-guest-browsing-banner"
            className="mb-4 bg-white dark:bg-slate-900 rounded-[18px] border border-[#DBEAFE] dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_6px_20px_-14px_rgba(0,87,255,0.14)]"
          >
            <div className="min-w-0 text-right">
              <p className="text-[11.5px] font-black text-[#061138] dark:text-white truncate">
                مرور به‌عنوان مهمان
              </p>
              <p className="text-[10.5px] text-[#64748B] dark:text-slate-400 truncate">
                برای رزرو نوبت، ابتدا ثبت‌نام خود را تکمیل کنید.
              </p>
            </div>
            <Link
              to={guestLoginHref}
              data-testid="customer-guest-banner-login-btn"
              className="px-3 py-2 rounded-[10px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors"
            >
              ورود / ثبت‌نام
            </Link>
          </div>
        ) : null}

        {!activeCategoryMeta ? (
          /* نمای اصلی داشبورد مشتری */
          <div className="space-y-5">
            {/* نوار انتخاب سریع شهر/محله و تشخیص موقعیت در بالای داشبورد */}
            <div className="flex items-center justify-between gap-2 px-0.5">
              <CitySelectorPill
                selectedCity={selectedCity}
                selectedNeighborhood={selectedNeighborhood}
                hasCoords={Boolean(userCoords)}
                onClick={() => setCityPickerOpen(true)}
                testId="customer-dashboard-city-pill"
              />
              <button
                type="button"
                data-testid="customer-dashboard-gps-btn"
                onClick={() => void handleInitialGpsDetect()}
                disabled={gpsStatus === 'loading'}
                aria-busy={gpsStatus === 'loading'}
                aria-label="تشخیص خودکار موقعیت مکانی"
                className={`min-h-[42px] px-3.5 rounded-full border text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0 touch-manipulation select-none active:scale-[0.97] disabled:opacity-60 shadow-[0_3px_10px_-5px_rgba(6,17,56,0.12)] ${
                  userCoords
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 hover:border-emerald-300'
                    : 'bg-white dark:bg-slate-900 border-[#DCE5F2] dark:border-slate-700 hover:border-[#0057FF]/50 hover:bg-[#F8FAFF] dark:hover:bg-slate-800/80 text-[#334155] dark:text-slate-200'
                }`}
              >
                <LocateFixed
                  className={`w-3.5 h-3.5 shrink-0 ${
                    gpsStatus === 'loading'
                      ? 'animate-spin text-[#0057FF]'
                      : userCoords
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[#0057FF] dark:text-[#38BDF8]'
                  }`}
                />
                <span className="whitespace-nowrap">
                  {gpsStatus === 'loading'
                    ? 'در حال تشخیص...'
                    : userCoords
                      ? 'موقعیت فعال'
                      : 'تشخیص موقعیت'}
                </span>
              </button>
            </div>

            {/* پیشنهاد غیرمزاحم تشخیص شهر در اولین ورود */}
            {!hasExplicitChoice && !gpsPromptDismissed ? (
              <div
                data-testid="customer-gps-onboarding-prompt"
                className="bg-white dark:bg-slate-900 rounded-[18px] border border-[#DBEAFE] dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-[0_6px_18px_-14px_rgba(0,87,255,0.18)]"
              >
                <div className="min-w-0 text-right">
                  <p className="text-[11.5px] font-black text-[#061138] dark:text-white truncate">
                    سالن‌های نزدیک خودت رو ببین
                  </p>
                  <p className="text-[10.5px] text-[#64748B] dark:text-slate-400 truncate">
                    با اجازه موقعیت مکانی، فقط مراکز شهر خودت نمایش داده می‌شوند
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={gpsStatus === 'loading'}
                    onClick={() => void handleInitialGpsDetect()}
                    className="px-3 py-1.5 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-[11px] font-extrabold cursor-pointer transition-colors disabled:opacity-60"
                  >
                    تشخیص
                  </button>
                  <button
                    type="button"
                    onClick={dismissGpsPrompt}
                    aria-label="بستن پیشنهاد موقعیت"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : null}

            {/* اسلایدر ۳ مرحله‌ای بنر برند تایم تو با لوگو و نام برند در بالا سمت چپ */}
            <CustomerHeroSlider
              onSelectWorkshops={() => handleSelectCategory('workshops')}
            />

            {/* نوار استوری‌های فعال سالن‌ها و مراکز زیبایی */}
            {groupedStories.length > 0 ? (
              <section
                aria-label="استوری و پیشنهادهای امروز"
                data-testid="customer-minimal-stories-strip"
                className="space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <h2 className="text-xs font-extrabold text-[#061138] dark:text-white">
                    استوری و پیشنهادهای امروز
                  </h2>
                  <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 tabular-nums">
                    {toPersianDigits(groupedStories.length)} مجموعه فعال
                  </span>
                </div>

                <div className="flex items-start gap-3.5 overflow-x-auto pb-1 px-0.5 no-scrollbar">
                  {groupedStories.map((group) => (
                    <InstagramStoryCircle
                      key={group.business.id}
                      size="sm"
                      title={group.business.name}
                      imageUrl={group.latestStory.imageUrl}
                      fallbackAvatar={
                        group.business.avatarUrl ||
                        group.business.coverUrl ||
                        DEFAULT_STORY_COVER_URL
                      }
                      testId={`customer-story-circle-${group.business.slug}`}
                      onClick={() => {
                        setActiveStoryBusinessId(group.business.id);
                        setActiveStoryIndex(0);
                      }}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {/* خط جداکننده تیتر دسته‌بندی‌ها */}
            <div className="flex items-center gap-3 px-2">
              <div className="h-px flex-1 bg-[#E2E8F0] dark:bg-slate-800" />
              <span className="text-xs font-extrabold text-[#475569] dark:text-slate-300 whitespace-nowrap">
                همه رزروهای زیبایی اینجاست
              </span>
              <div className="h-px flex-1 bg-[#E2E8F0] dark:bg-slate-800" />
            </div>

            {/* شبکه دسته‌بندی خدمات و دوره‌های آموزشی با آیکون‌های ۳بعدی اختصاصی تایم تو */}
            <div
              data-testid="customer-categories-grid"
              className="grid grid-cols-3 gap-x-3.5 gap-y-5 px-1"
            >
              {CUSTOMER_DASHBOARD_CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => handleSelectCategory(category.id)}
                  data-testid={`customer-cat-tile-${category.id}`}
                  className="group flex flex-col items-center gap-2 text-center cursor-pointer focus:outline-none"
                >
                  <div className="w-[78px] h-[78px] sm:w-[84px] sm:h-[84px] rounded-[22px] bg-white border border-[#E6EEF8] dark:border-slate-700 shadow-[0_6px_14px_-6px_rgba(59,130,246,0.14),0_2px_6px_-2px_rgba(6,17,56,0.06),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] group-hover:border-[#0057FF]/45 group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_22px_-8px_rgba(0,87,255,0.22),0_4px_10px_-3px_rgba(6,17,56,0.08),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_4px_rgba(148,163,184,0.10)] p-2 transition-all overflow-hidden flex items-center justify-center">
                    <CustomerCategory3DIcon
                      categoryId={category.id}
                      alt={category.title}
                      size="tile"
                    />
                  </div>
                  <span className="text-[12px] sm:text-[12.5px] font-bold text-[#061138] dark:text-slate-100 group-hover:text-[#0057FF] dark:group-hover:text-[#38BDF8] transition-colors leading-snug">
                    {category.title}
                  </span>
                </button>
              ))}
            </div>

            {/* کارت فعال‌سازی اعلان‌های واقعی گوشی/مرورگر */}
            {isRealLoggedInUser && !notifCardHidden ? (
              <div
                data-testid="customer-notif-card"
                className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 shadow-[0_8px_28px_-14px_rgba(6,17,56,0.08)] p-4.5 space-y-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#061138] dark:bg-[#0057FF] text-white flex items-center justify-center shrink-0">
                    <Bell className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 text-right">
                    <h2 className="text-sm font-black text-[#061138] dark:text-white">
                      اعلان‌های نوبت و ورکشاپ را روشن کن
                    </h2>
                    <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 mt-0.5 leading-5">
                      {notifPermissionDenied
                        ? 'دسترسی اعلان در مرورگر مسدود شده است؛ برای دریافت یادآوری نوبت‌ها از تنظیمات مرورگر اجازه اعلان را فعال کنید.'
                        : 'با تایید دسترسی گوشی، تایید، لغو، جابه‌جایی و یادآوری نوبت‌ها و ورکشاپ‌ها بلافاصله به شما اطلاع داده می‌شود.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={notifBusy}
                    onClick={handleEnableNotifications}
                    data-testid="customer-notif-enable-btn"
                    className="flex-1 h-11 rounded-[12px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {notifEnabled
                      ? '✓ اعلان‌های گوشی فعال شد'
                      : notifBusy
                        ? 'در حال درخواست دسترسی...'
                        : 'روشن کردن اعلان گوشی'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissNotifCard}
                    className="px-3 py-2 text-xs font-bold text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    بعداً
                  </button>
                </div>
              </div>
            ) : null}

            {selectedStoryGroup ? (
              <InstagramStoryViewerModal
                stories={selectedStoryGroup.stories}
                activeIndex={activeStoryIndex}
                onChangeIndex={(nextIndex) => {
                  setActiveStoryIndex(nextIndex);
                  if (nextIndex === null) {
                    setActiveStoryBusinessId(null);
                  }
                }}
                displayName={selectedStoryGroup.business.name}
                avatarUrl={
                  selectedStoryGroup.business.avatarUrl ||
                  selectedStoryGroup.business.coverUrl ||
                  DEFAULT_STORY_COVER_URL
                }
                businessSlug={selectedStoryGroup.business.slug}
                buildStoryBookingUrl={(story) =>
                  buildMinimalStoryBookingUrl({
                    businessSlug: selectedStoryGroup.business.slug,
                    linkedServiceId: story.linkedServiceId,
                  })
                }
              />
            ) : null}
          </div>
        ) : (
          /* نمای نمایش کسب‌وکارهای دسته انتخاب‌شده با همان حال‌وهوای مینیمال */
          <div
            data-testid="customer-category-businesses-view"
            className="space-y-4"
          >
            {/* هدر مینیمال دسته انتخاب‌شده */}
            <div className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 px-3.5 py-3 flex items-center justify-between gap-3 shadow-[0_6px_20px_-14px_rgba(6,17,56,0.08)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={handleBackToDashboard}
                  data-testid="customer-cat-back-btn"
                  aria-label="بازگشت به داشبورد"
                  className="w-9 h-9 rounded-full bg-[#F3F6FC] dark:bg-slate-800 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 text-[#061138] dark:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="w-9 h-9 rounded-xl bg-white shrink-0 border border-[#E2E8F0] dark:border-slate-700 p-0.5 overflow-hidden flex items-center justify-center">
                  <CustomerCategory3DIcon
                    categoryId={activeCategoryMeta.id}
                    alt={activeCategoryMeta.title}
                    size="header"
                  />
                </div>
                <div className="min-w-0 text-right">
                  <h1 className="text-sm font-black text-[#061138] dark:text-white truncate">
                    {activeCategoryMeta.title}
                  </h1>
                  <p className="text-[10.5px] sm:text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums whitespace-nowrap truncate">
                    {activeCategoryMeta.id === 'workshops'
                      ? `${toPersianDigits(matchedBusinesses.length)} مدرس و مرکز فعال`
                      : `${toPersianDigits(matchedBusinesses.length)} کسب‌وکار فعال`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div
                  aria-label="تایم تو"
                  className="relative w-8 h-8 shrink-0 flex items-center justify-center"
                >
                  <div className="relative w-8 h-8 rounded-xl overflow-hidden">
                    <TimetoIconMark size="sm" />
                  </div>
                </div>
              </div>
            </div>

            {/* جستجوی سریع همراه با آیکون فیلتر منیمال و پنل بازشونده */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder={`جستجو در ${activeCategoryMeta.title} (نام سالن، محله یا خدمت)...`}
                  data-testid="customer-cat-search-input"
                  className="timeto-compact-search-input w-full h-11 pr-9 pl-12 rounded-2xl bg-white dark:bg-slate-900 border border-[#E5ECF6] dark:border-slate-800 focus:border-[#0057FF] text-[11.5px] placeholder:text-[11px] font-medium text-[#061138] dark:text-white placeholder:text-[#94A3B8] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  aria-label="نمایش فیلترها"
                  aria-expanded={categoryFiltersOpen}
                  onClick={() => setCategoryFiltersOpen((v) => !v)}
                  data-testid="customer-cat-filter-toggle-btn"
                  className={`absolute left-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer ${
                    categoryFiltersOpen || activeCategoryFiltersCount > 0
                      ? 'bg-[#0057FF] text-white'
                      : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-700'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {activeCategoryFiltersCount > 0 && !categoryFiltersOpen ? (
                    <span className="absolute -top-1 -left-1 min-w-[16px] h-4 px-1 rounded-full bg-[#061138] dark:bg-white text-white dark:text-[#061138] text-[9.5px] font-black flex items-center justify-center tabular-nums">
                      {toPersianDigits(activeCategoryFiltersCount)}
                    </span>
                  ) : null}
                </button>
              </div>

              {categoryFiltersOpen ? (
                <div
                  data-testid="customer-cat-filters-panel"
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E5ECF6] dark:border-slate-800 p-2.5 shadow-[0_6px_16px_-10px_rgba(6,17,56,0.10)] flex flex-wrap items-center gap-2"
                >
                  <CitySelectorPill
                    selectedCity={selectedCity}
                    selectedNeighborhood={selectedNeighborhood}
                    hasCoords={Boolean(userCoords)}
                    compact
                    onClick={() => setCityPickerOpen(true)}
                    testId="customer-cat-city-pill"
                  />

                  {activeCategoryMeta.id === 'workshops' ? (
                    (
                      [
                        { id: 'ALL', label: 'همه دوره‌ها' },
                        { id: 'ONLINE', label: 'آنلاین (سراسری)' },
                        {
                          id: 'IN_PERSON',
                          label:
                            selectedCity && selectedCity !== 'ALL'
                              ? `حضوری (${selectedCity})`
                              : 'حضوری',
                        },
                        { id: 'HYBRID', label: 'ترکیبی' },
                      ] as const
                    ).map((modeOpt) => {
                      const active = workshopDeliveryFilter === modeOpt.id;
                      return (
                        <button
                          key={modeOpt.id}
                          type="button"
                          onClick={() => setWorkshopDeliveryFilter(modeOpt.id)}
                          data-testid={`customer-workshop-mode-filter-${modeOpt.id}`}
                          className={`h-8 px-3 rounded-full text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                            active
                              ? 'bg-[#0057FF] border-[#0057FF] text-white'
                              : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300'
                          }`}
                        >
                          {modeOpt.label}
                        </button>
                      );
                    })
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={gpsStatus === 'loading'}
                        onClick={() => void handleRequestNearestSort()}
                        data-testid="customer-filter-nearest-btn"
                        className={`h-8 px-3 rounded-full text-[11px] font-extrabold whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 border ${
                          sortByNearest
                            ? 'bg-[#0057FF] border-[#0057FF] text-white'
                            : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300'
                        }`}
                      >
                        <LocateFixed className="w-3.5 h-3.5" />
                        <span>
                          {gpsStatus === 'loading'
                            ? 'در حال یافتن...'
                            : 'نزدیک‌ترین'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenTodayOnly((v) => !v)}
                        data-testid="customer-filter-open-today-btn"
                        className={`h-8 px-3 rounded-full text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                          openTodayOnly
                            ? 'bg-[#061138] dark:bg-[#0057FF] border-[#061138] dark:border-[#0057FF] text-white'
                            : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300'
                        }`}
                      >
                        امروز باز
                      </button>
                      <button
                        type="button"
                        onClick={() => setHasDiscountOnly((v) => !v)}
                        data-testid="customer-filter-discount-btn"
                        className={`h-8 px-3 rounded-full text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                          hasDiscountOnly
                            ? 'bg-[#061138] dark:bg-[#0057FF] border-[#061138] dark:border-[#0057FF] text-white'
                            : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300'
                        }`}
                      >
                        دارای تخفیف و پکیج
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSortByTopRated((v) => {
                        const next = !v;
                        if (next) setSortByNearest(false);
                        return next;
                      });
                    }}
                    data-testid="customer-filter-top-rated-btn"
                    className={`h-8 px-3 rounded-full text-[11px] font-extrabold whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 border ${
                      sortByTopRated
                        ? 'bg-[#061138] dark:bg-[#0057FF] border-[#061138] dark:border-[#0057FF] text-white'
                        : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" />
                    <span>بیشترین امتیاز</span>
                  </button>
                </div>
              ) : null}
            </div>

            {/* سوییچر سریع بین دسته‌بندی‌ها */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {CUSTOMER_DASHBOARD_CATEGORIES.map((cat) => {
                const isSelected = cat.id === activeCategoryMeta.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-[#061138] dark:bg-[#0057FF] text-white'
                        : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border border-[#E5ECF6] dark:border-slate-800 hover:border-[#0057FF]/40'
                    }`}
                  >
                    {cat.title}
                  </button>
                );
              })}
            </div>

            {/* لیست کسب‌وکارهای این حوزه با امکان رزرو مستقیم نوبت */}
            {matchedBusinesses.length > 0 ? (
              <div className="space-y-3.5">
                {matchedBusinesses.map((biz) => {
                  const bizServices = services.filter(
                    (s) =>
                      (s.businessId === biz.id || s.businessId === biz.slug) &&
                      s.isActive !== false
                  );
                  const activeServiceCount = countBusinessActiveServices(
                    biz.id,
                    biz.slug,
                    services
                  );
                  const rawBizPublicWorkshops = getPublicVisibleWorkshopsForBusiness({
                    business: biz,
                    workshops,
                  });
                  const isWorkshopsCategory =
                    activeCategoryMeta.id === 'workshops';
                  const bizPublicWorkshops = isWorkshopsCategory
                    ? rawBizPublicWorkshops.filter((ws) =>
                        isWorkshopVisibleForCity(
                          ws,
                          biz.city,
                          selectedCity,
                          workshopDeliveryFilter
                        )
                      )
                    : rawBizPublicWorkshops;
                  const primaryWorkshop = bizPublicWorkshops[0] || null;
                  const bizDistanceKm = sortByNearest
                    ? resolveBusinessDistanceKm(biz, userCoords)
                    : null;
                  const isFav = favoriteBusinessIds.includes(biz.id);
                  const minimalBookingHref = `/me/book/${biz.slug}`;
                  const minimalWorkshopsHubHref = `/me/book/${biz.slug}?tab=workshops`;
                  const primaryWorkshopMinimalHref = primaryWorkshop
                    ? `/me/book/${biz.slug}?tab=workshops&workshop=${encodeURIComponent(
                        primaryWorkshop.id
                      )}`
                    : minimalWorkshopsHubHref;

                  return (
                    <article
                      key={biz.id}
                      data-testid={`customer-biz-card-${biz.slug}`}
                      className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 shadow-[0_8px_24px_-14px_rgba(6,17,56,0.08)] overflow-hidden"
                    >
                      <div className="p-3.5 flex gap-3">
                        <Link
                          to={
                            isWorkshopsCategory
                              ? minimalWorkshopsHubHref
                              : minimalBookingHref
                          }
                          className="w-20 h-20 rounded-2xl overflow-hidden bg-[#EEF3FA] dark:bg-slate-800 shrink-0 block"
                        >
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
                            className="w-full h-full object-cover"
                          />
                        </Link>

                        <div className="flex-1 min-w-0 text-right flex flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={
                                isWorkshopsCategory
                                  ? minimalWorkshopsHubHref
                                  : minimalBookingHref
                              }
                              className="text-sm font-black text-[#061138] dark:text-white hover:text-[#0057FF] dark:hover:text-[#38BDF8] transition-colors truncate"
                            >
                              {biz.name}
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                if (!isRealLoggedInUser) {
                                  setGuestGateAction('افزودن به علاقه‌مندی‌ها');
                                  return;
                                }
                                toggleFavoriteBusiness(biz.id);
                              }}
                              aria-label="نشان کردن کسب‌وکار"
                              className="w-7 h-7 rounded-full flex items-center justify-center text-[#94A3B8] hover:text-[#EF4444] shrink-0 cursor-pointer"
                            >
                              <Heart
                                className={`w-4 h-4 ${
                                  isFav
                                    ? 'fill-[#EF4444] text-[#EF4444]'
                                    : ''
                                }`}
                              />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="w-3 h-3 text-[#0057FF]" />
                              {biz.city}
                              {biz.neighborhood ? ` · ${biz.neighborhood}` : ''}
                            </span>
                            {bizDistanceKm !== null ? (
                              <span
                                data-testid={`customer-biz-distance-${biz.slug}`}
                                className="inline-flex items-center gap-0.5 font-extrabold text-[#0057FF] dark:text-[#38BDF8] tabular-nums"
                              >
                                {formatDistancePersian(bizDistanceKm)}
                              </span>
                            ) : null}
                            {(() => {
                              const bizReviewCount = reviews.filter(
                                (r) =>
                                  r.businessId === biz.id ||
                                  r.businessId === biz.slug
                              ).length;
                              const ratingInfo = resolveBusinessRatingDisplay({
                                rating: biz.rating,
                                reviewCount: biz.reviewCount,
                                actualReviewsCount: bizReviewCount,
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
                                <span className="inline-flex items-center gap-0.5 font-bold text-[#061138] dark:text-white tabular-nums">
                                  <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                                  {toPersianDigits(ratingInfo.rating.toFixed(1))}
                                  <span className="text-[10px] font-medium text-[#64748B] dark:text-slate-400">
                                    ({toPersianDigits(ratingInfo.reviewCount)})
                                  </span>
                                </span>
                              );
                            })()}
                          </div>

                          {bizPublicWorkshops.length > 0 && isWorkshopsCategory ? (
                            <p className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] truncate mt-1 inline-flex items-center gap-1">
                              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {biz.typeLabel || 'مدرس دوره‌ها و ورکشاپ‌های تخصصی'}
                              </span>
                            </p>
                          ) : bizServices.length > 0 ? (
                            <p className="text-[11px] text-[#475569] dark:text-slate-300 truncate mt-1">
                              {bizServices
                                .slice(0, 2)
                                .map((s) => s.title)
                                .join(' · ')}
                              {bizServices.length > 2
                                ? ` و ${toPersianDigits(bizServices.length - 2)} خدمت دیگر`
                                : ''}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {bizPublicWorkshops.length > 0 && isWorkshopsCategory ? (
                        <div className="px-3.5 pb-3 space-y-2">
                          {bizPublicWorkshops.slice(0, 2).map((ws) => {
                            const wsPricing = getWorkshopPricingSummary(ws);
                            const wsStats = computeWorkshopCapacityStats(
                              ws,
                              workshopRegistrations
                            );
                            const wsHref = `/me/book/${biz.slug}?tab=workshops&workshop=${encodeURIComponent(
                              ws.id
                            )}`;
                            return (
                              <Link
                                key={ws.id}
                                to={wsHref}
                                data-testid={`customer-workshop-card-${ws.id}`}
                                className="block rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-[#F8FAFF] dark:bg-slate-800/70 hover:border-[#0057FF]/50 p-3 space-y-2 transition-colors"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="px-2 py-0.5 rounded-md bg-[#E0ECFF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] text-[10px] font-extrabold">
                                        {getWorkshopModeLabel(ws.mode)}
                                      </span>
                                      {ws.certificateIncluded ? (
                                        <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold inline-flex items-center gap-0.5">
                                          <Award className="w-2.5 h-2.5" />
                                          <span>با مدرک</span>
                                        </span>
                                      ) : null}
                                    </div>
                                    <h3 className="text-xs font-black text-[#061138] dark:text-white leading-snug">
                                      {ws.title}
                                    </h3>
                                  </div>
                                  <span className="text-[11px] font-black text-[#061138] dark:text-white tabular-nums shrink-0">
                                    {wsPricing.primaryLabel}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#64748B] dark:text-slate-300 tabular-nums">
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="w-3 h-3 text-[#0057FF]" />
                                    {ws.dateJalali} · {ws.timeLabel}
                                  </span>
                                  <span
                                    className={`font-bold ${
                                      wsStats.isFull
                                        ? 'text-rose-600'
                                        : 'text-emerald-600 dark:text-emerald-400'
                                    }`}
                                  >
                                    {formatRemainingSeatsPersian(
                                      wsStats.remainingSeats,
                                      ws.capacity
                                    )}
                                  </span>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      ) : null}

                      <div className="px-3.5 py-2.5 bg-[#FAFBFD] dark:bg-slate-800/60 border-t border-[#F1F5F9] dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="text-right">
                          <p
                            data-testid={`customer-biz-service-count-${biz.slug}`}
                            className={`text-[11px] font-extrabold tabular-nums ${
                              (isWorkshopsCategory && bizPublicWorkshops.length > 0) ||
                              activeServiceCount > 0
                                ? 'text-[#0057FF] dark:text-[#38BDF8]'
                                : 'text-[#64748B] dark:text-slate-400'
                            }`}
                          >
                            {isWorkshopsCategory && bizPublicWorkshops.length > 0
                              ? `${toPersianDigits(bizPublicWorkshops.length)} دوره آموزشی فعال`
                              : activeServiceCount > 0
                                ? `${toPersianDigits(activeServiceCount)} خدمت فعال`
                                : 'خدمات در حال تکمیل'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isWorkshopsCategory && primaryWorkshop ? (
                            <>
                              {activeServiceCount > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => navigate(minimalBookingHref)}
                                  className="px-3 py-2 rounded-[10px] border border-[#CBD5E1] dark:border-slate-700 text-[#334155] dark:text-slate-200 hover:border-[#0057FF] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  رزرو نوبت
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => navigate(primaryWorkshopMinimalHref)}
                                data-testid={`customer-workshop-register-cta-${biz.slug}`}
                                className="px-4 py-2 rounded-[10px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
                              >
                                ثبت‌نام در دوره
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigate(minimalBookingHref)}
                              data-testid={`customer-book-now-${biz.slug}`}
                              className={`px-5 py-2 rounded-[10px] text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                activeServiceCount > 0
                                  ? 'bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white'
                                  : 'border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#334155] dark:text-slate-200 hover:border-[#0057FF]'
                              }`}
                            >
                              {activeServiceCount > 0 ? 'رزرو نوبت' : 'مشاهده صفحه'}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div
                data-testid="customer-empty-city-state"
                className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 px-6 py-9 text-center space-y-3.5"
              >
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EEF3FA] dark:bg-slate-800 text-[#0057FF] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-sm font-black text-[#061138] dark:text-white">
                  {selectedCity &&
                  selectedCity !== 'ALL' &&
                  selectedCityBusinessCount === 0 &&
                  activeCategoryMeta.id !== 'workshops'
                    ? `هنوز در شهر ${selectedCity} مرکز فعالی ثبت نشده است`
                    : 'نتیجه‌ای با این فیلترها پیدا نشد'}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 leading-6">
                  {selectedCity &&
                  selectedCity !== 'ALL' &&
                  selectedCityBusinessCount === 0 &&
                  activeCategoryMeta.id !== 'workshops'
                    ? 'می‌توانید دوره‌های آنلاین کل کشور را ببینید یا به یکی از شهرهای فعال بروید.'
                    : 'عبارت جستجو را تغییر دهید یا فیلترهای فعال را پاک کنید.'}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {openTodayOnly ||
                  hasDiscountOnly ||
                  sortByTopRated ||
                  sortByNearest ||
                  categorySearch.trim() ? (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenTodayOnly(false);
                        setHasDiscountOnly(false);
                        setSortByTopRated(false);
                        setSortByNearest(false);
                        setCategorySearch('');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#EEF3FA] dark:bg-slate-800 text-[#061138] dark:text-white text-xs font-extrabold cursor-pointer"
                    >
                      پاک کردن فیلترها
                    </button>
                  ) : null}
                  {activeCategoryMeta.id !== 'workshops' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setWorkshopDeliveryFilter('ONLINE');
                        handleSelectCategory('workshops');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-extrabold cursor-pointer"
                    >
                      دوره‌های آنلاین کل کشور
                    </button>
                  ) : null}
                  {selectedCity && selectedCity !== 'ALL' && selectedCityBusinessCount === 0 ? (
                    <Link
                      to="/business/register"
                      className="px-4 py-2 rounded-xl bg-[#061138] dark:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Store className="w-3.5 h-3.5" />
                      <span>سالن‌دار این شهر هستید؟ ثبت رایگان</span>
                    </Link>
                  ) : null}
                </div>

                {activeCitiesList.length > 0 &&
                selectedCity &&
                selectedCity !== 'ALL' &&
                selectedCityBusinessCount === 0 ? (
                  <div className="pt-2 border-t border-[#F1F5F9] dark:border-slate-800 space-y-2">
                    <p className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
                      شهرهای دارای مرکز فعال:
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {activeCitiesList.slice(0, 5).map((c) => (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => selectCity(c.name)}
                          className="px-3 py-1.5 rounded-full bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[11px] font-bold text-[#061138] dark:text-slate-200 hover:border-[#0057FF] cursor-pointer"
                        >
                          {c.name} ({toPersianDigits(c.count)})
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>

      {/* تور خوش‌آمدگویی ۴ مرحله‌ای پس از اولین ورود مشتری */}
      {tourOpen && currentSlide ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="راهنمای شروع کار با تایم تو"
          data-testid="customer-welcome-tour-modal"
          className="fixed inset-0 z-[80] bg-[#061138]/55 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="w-full max-w-[340px] bg-white dark:bg-slate-900 rounded-[26px] border border-transparent dark:border-slate-800 shadow-[0_24px_60px_rgba(6,17,56,0.28)] px-6 py-7 text-center space-y-4">
            {/* نشان شماره‌دار گرد بالا */}
            <div className="w-11 h-11 mx-auto rounded-full bg-[#EEF3FA] dark:bg-slate-800 text-[#061138] dark:text-white flex items-center justify-center text-base font-black tabular-nums">
              {currentSlide.stepNumber}
            </div>

            <div className="space-y-2">
              <h2 className="text-base font-black text-[#061138] dark:text-white">
                {currentSlide.title}
              </h2>
              <p className="text-xs leading-6 text-[#64748B] dark:text-slate-400">
                {currentSlide.body}
              </p>
            </div>

            {/* نقاط پیشرفت ۴ گام */}
            <div
              className="flex items-center justify-center gap-1.5 pt-1"
              aria-hidden="true"
            >
              {WELCOME_TOUR_SLIDES.map((s, idx) => (
                <span
                  key={s.stepNumber}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === tourIndex
                      ? 'w-5 bg-[#061138] dark:bg-[#38BDF8]'
                      : 'w-1.5 bg-[#CBD5E1] dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>

            {/* دکمه‌های اقدام */}
            {tourIndex < WELCOME_TOUR_SLIDES.length - 1 ? (
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTourIndex((prev) => prev + 1)}
                  data-testid="customer-tour-next-btn"
                  className="flex-1 h-11 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  بعدی
                </button>
                <button
                  type="button"
                  onClick={closeWelcomeTour}
                  data-testid="customer-tour-skip-btn"
                  className="px-4 h-11 text-xs font-bold text-[#94A3B8] hover:text-[#475569] dark:hover:text-white cursor-pointer"
                >
                  رد شدن
                </button>
              </div>
            ) : (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={closeWelcomeTour}
                  data-testid="customer-tour-start-btn"
                  className="w-full h-11 rounded-full bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  شروع
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}

      <GuestRegistrationGateModal
        open={Boolean(guestGateAction)}
        actionLabel={guestGateAction || 'انجام این اقدام'}
        redirectHref={guestLoginHref}
        onClose={() => setGuestGateAction(null)}
        onProceedToAuth={(href) => {
          setGuestGateAction(null);
          navigate(href);
        }}
      />

      <CityPickerModal
        isOpen={cityPickerOpen}
        onClose={() => setCityPickerOpen(false)}
        selectedCity={selectedCity}
        selectedNeighborhood={selectedNeighborhood}
        businesses={businesses}
        onSelectCity={(city) => {
          selectCity(city);
          if (city && city !== 'ALL') {
            showToast(`شهر فعال روی «${city}» تنظیم شد.`, 'info');
          } else {
            showToast('مراکز همه شهرهای فعال نمایش داده می‌شوند.', 'info');
          }
        }}
        onSelectNeighborhood={(city, neighborhood) => {
          selectCityAndNeighborhood(city, neighborhood);
          showToast(`محله «${neighborhood}» در ${city} انتخاب شد.`, 'info');
        }}
        onRequestGps={async () => {
          const res = await requestGpsLocation({
            autoSelectCity: true,
            businesses,
          });
          if (res.status === 'granted' && res.city) {
            showToast(`شهر شما به‌صورت خودکار روی «${res.city}» تنظیم شد.`, 'success');
          }
          return res;
        }}
        gpsLoading={gpsStatus === 'loading'}
      />

      <CustomerMinimalBottomNav />
    </div>
  );
};

/**
 * ۲. صفحه رزروهای قبلی و جاری + دوره‌ها و ورکشاپ‌های شرکت‌شده مشتری (/me/appointments)
 */
export const CustomerMinimalBookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { theme } = useCustomerTheme();
  const {
    dataMode,
    authUser,
    appointments,
    businesses,
    bookingDraft,
    workshops,
    workshopRegistrations,
    updateAppointmentStatus,
    syncAdminLiveNow,
    refreshMyWorkshopsFromServer,
    verifyWorkshopClassroomAccess,
    toggleWorkshopStudentLessonDone,
    toggleWorkshopStudentToolChecked,
    submitWorkshopHomework,
    askWorkshopLessonQuestion,
    payWorkshopInstallment,
    showToast,
  } = usePrototypeData();

  const requestedTabParam = searchParams.get('tab');
  const [sectionMode, setSectionMode] = useState<CustomerBookingsSectionMode>(
    requestedTabParam === 'workshops' ? 'workshops' : 'appointments'
  );
  const [activeTab, setActiveTab] = useState<CustomerBookingsTab>('active');
  const [workshopFilter, setWorkshopFilter] =
    useState<CustomerWorkshopsFilterTab>('all');
  const [activeClassroomRegId, setActiveClassroomRegId] = useState<
    string | null
  >(searchParams.get('openClassroom') || null);
  const [cancelTargetApt, setCancelTargetApt] =
    useState<AppointmentItem | null>(null);

  useEffect(() => {
    setSectionMode(
      requestedTabParam === 'workshops' ? 'workshops' : 'appointments'
    );
  }, [requestedTabParam]);

  useEffect(() => {
    if (dataMode === 'real' && isRegisteredCustomerUser(authUser)) {
      void syncAdminLiveNow();
      void refreshMyWorkshopsFromServer();
    }
  }, [dataMode, authUser?.userId]);

  // تایید بازگشت پرداخت قسط دوره از درگاه زیبال
  useEffect(() => {
    if (searchParams.get('zibal_workshop_installment') !== '1') return;
    const trackId = searchParams.get('trackId') || '';
    const orderId = searchParams.get('orderId') || '';
    const successParam = searchParams.get('success');
    const regId = searchParams.get('regId') || '';
    const instRaw = Number(searchParams.get('inst') || 0);

    const cleanParams = () => {
      const next = new URLSearchParams(searchParams);
      next.delete('zibal_workshop_installment');
      next.delete('trackId');
      next.delete('success');
      next.delete('status');
      next.delete('orderId');
      next.delete('regId');
      next.delete('inst');
      next.set('tab', 'workshops');
      setSearchParams(next, { replace: true });
    };

    if (successParam === '0') {
      cleanParams();
      showToast('پرداخت قسط دوره در درگاه زیبال لغو شد.', 'warning');
      return;
    }
    if (!trackId) {
      cleanParams();
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const sessionToken = getSavedSessionToken();
        const res = await fetch('/api/v1/payments/zibal/verify', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          body: JSON.stringify({ trackId, orderId }),
        });
        const data = (await res.json().catch(() => null)) as {
          verified?: boolean;
          refNumber?: string;
          message?: string;
          orderMeta?: { orderPayload?: Record<string, unknown> } | null;
        } | null;
        if (cancelled) return;
        cleanParams();
        if (!data?.verified) {
          showToast(
            data?.message || 'پرداخت قسط توسط زیبال تایید نشد.',
            'warning'
          );
          return;
        }
        const payload = data.orderMeta?.orderPayload || {};
        const finalRegId = String(payload.registrationId || regId || '');
        const finalInstNum = Number(payload.installmentNumber || instRaw || 0);
        if (finalRegId) {
          await payWorkshopInstallment(
            finalRegId,
            finalInstNum > 0 ? finalInstNum : undefined,
            String(data.refNumber || trackId)
          );
          await refreshMyWorkshopsFromServer();
          setSectionMode('workshops');
          setActiveClassroomRegId(finalRegId);
        }
        showToast('قسط دوره با موفقیت پرداخت شد و دسترسی کلاس باز شد ✓', 'success');
      } catch {
        if (!cancelled) {
          cleanParams();
          showToast('خطا در تایید پرداخت قسط از درگاه زیبال.', 'warning');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const handleSwitchSectionMode = (nextMode: CustomerBookingsSectionMode) => {
    setSectionMode(nextMode);
    if (nextMode === 'workshops') {
      setSearchParams({ tab: 'workshops' });
    } else {
      setSearchParams({});
    }
  };

  const localBookedIds = useMemo(() => {
    try {
      const raw =
        window.localStorage.getItem('timeto_my_booked_apt_ids_v1') || '[]';
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  }, [appointments.length]);

  const myAppointments = useMemo(() => {
    const normalizedUserPhone = normalizeIranianCustomerPhone(
      authUser?.phone || ''
    );
    return appointments.filter((apt) => {
      if (!normalizedUserPhone || isAutoPreviewDemoUser(authUser)) {
        return true;
      }
      return matchAppointmentOwnedByCustomer(
        apt,
        authUser,
        bookingDraft,
        localBookedIds
      );
    });
  }, [appointments, authUser, bookingDraft, localBookedIds]);

  const tabCounts = useMemo(() => {
    const counts: Record<CustomerBookingsTab, number> = {
      active: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const apt of myAppointments) {
      const tab = classifyCustomerAppointmentTab(apt.status, {
        inPersonSettled: apt.inPersonSettled,
        dateJalali: apt.dateJalali,
        timeSlot: apt.timeSlot,
        durationMinutes: apt.durationMinutes,
      });
      counts[tab] += 1;
    }
    return counts;
  }, [myAppointments]);

  const filteredAppointments = useMemo(
    () =>
      myAppointments.filter(
        (apt) =>
          classifyCustomerAppointmentTab(apt.status, {
            inPersonSettled: apt.inPersonSettled,
            dateJalali: apt.dateJalali,
            timeSlot: apt.timeSlot,
            durationMinutes: apt.durationMinutes,
          }) === activeTab
      ),
    [myAppointments, activeTab]
  );

  const myWorkshopRegistrations = useMemo(
    () =>
      filterCustomerWorkshopRegistrations(
        workshopRegistrations,
        authUser?.phone,
        isAutoPreviewDemoUser(authUser)
      ),
    [workshopRegistrations, authUser]
  );

  const filteredWorkshopEntries = useMemo(() => {
    return myWorkshopRegistrations
      .map((reg) => {
        const workshop = workshops.find((w) => w.id === reg.workshopId) || null;
        const business =
          businesses.find(
            (b) => b.id === reg.businessId || b.id === workshop?.businessId
          ) || null;
        const statusKind = classifyWorkshopRegistrationStatus({
          registration: reg,
          workshop,
        });
        return { reg, workshop, business, statusKind };
      })
      .filter((entry) => {
        if (workshopFilter === 'all') return true;
        return entry.statusKind === workshopFilter;
      });
  }, [myWorkshopRegistrations, workshops, businesses, workshopFilter]);

  const handleCopyCertificateCode = async (code: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        showToast('کد گواهی پایان دوره کپی شد.', 'success');
      }
    } catch {
      showToast('کپی کد در حافظه انجام نشد.', 'warning');
    }
  };

  const emptyTextMap: Record<CustomerBookingsTab, string> = {
    active: 'رزرو در جریانی ندارید.',
    completed: 'هنوز رزرو تکمیل‌شده‌ای ندارید.',
    cancelled: 'رزرو کنسل‌شده‌ای ندارید.',
  };

  return (
    <div
      data-testid="customer-minimal-bookings"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-4 space-y-4">
        {/* نوار بالای مینیمال */}
        <div className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 px-4 py-3 flex items-center justify-between shadow-[0_6px_20px_-14px_rgba(6,17,56,0.08)]">
          <h1 className="text-base font-black text-[#061138] dark:text-white">
            {sectionMode === 'workshops'
              ? 'دوره‌ها و ورکشاپ‌های من'
              : 'رزروهای قبلی'}
          </h1>
          <TimetoLogo
            size="sm"
            theme={theme === 'dark' ? 'dark' : 'light'}
            showPersianSubtitle={false}
          />
        </div>

        {/* سوییچر اصلی: نوبت‌های من | دوره‌ها و ورکشاپ‌های من */}
        <div
          role="tablist"
          aria-label="بخش رزروها و دوره‌های آموزشی"
          data-testid="customer-bookings-section-switcher"
          className="bg-[#ECEFF5] dark:bg-slate-800 rounded-[16px] p-1 grid grid-cols-2 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sectionMode === 'appointments'}
            onClick={() => handleSwitchSectionMode('appointments')}
            data-testid="customer-section-tab-appointments"
            className={`min-h-[44px] py-2 px-3 rounded-[12px] text-xs font-extrabold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              sectionMode === 'appointments'
                ? 'bg-white dark:bg-slate-900 text-[#061138] dark:text-white shadow-[0_4px_12px_rgba(6,17,56,0.06)]'
                : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
            }`}
          >
            <span>نوبت‌های زیبایی</span>
            {myAppointments.length > 0 ? (
              <span className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                ({toPersianDigits(myAppointments.length)})
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sectionMode === 'workshops'}
            onClick={() => handleSwitchSectionMode('workshops')}
            data-testid="customer-section-tab-workshops"
            className={`min-h-[44px] py-2 px-3 rounded-[12px] text-xs font-extrabold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              sectionMode === 'workshops'
                ? 'bg-white dark:bg-slate-900 text-[#0057FF] dark:text-[#38BDF8] shadow-[0_4px_12px_rgba(6,17,56,0.06)]'
                : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
            }`}
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span>دوره‌ها و ورکشاپ‌ها</span>
            {myWorkshopRegistrations.length > 0 ? (
              <span className="text-[11px] font-bold text-[#0057FF] dark:text-[#38BDF8] tabular-nums">
                ({toPersianDigits(myWorkshopRegistrations.length)})
              </span>
            ) : null}
          </button>
        </div>

        {!isRegisteredCustomerUser(authUser) ? (
          <div
            data-testid="customer-bookings-guest-gate"
            className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 px-6 py-10 text-center space-y-4 shadow-[0_8px_24px_-14px_rgba(6,17,56,0.08)]"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm font-black text-[#061138] dark:text-white">
                برای مشاهده نوبت‌ها و ثبت رزرو وارد شوید
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 leading-6">
                می‌توانید سالن‌ها و خدمات را آزادانه ببینید؛ اما برای ثبت نوبت و
                مدیریت رزروها ابتدا ثبت‌نام خود را تکمیل کنید.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
              <Link
                to="/login?redirect=%2Fme%2Fappointments"
                className="w-full sm:w-auto px-5 h-11 rounded-[12px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold inline-flex items-center justify-center transition-colors"
              >
                ورود / تکمیل ثبت‌نام
              </Link>
              <Link
                to="/me"
                className="w-full sm:w-auto px-4 h-11 rounded-[12px] bg-[#EEF3FA] dark:bg-slate-800 text-[#061138] dark:text-white text-xs font-extrabold inline-flex items-center justify-center transition-colors"
              >
                مشاهده دسته‌بندی‌ها
              </Link>
            </div>
          </div>
        ) : sectionMode === 'appointments' ? (
          <>
            {/* تب سه‌تایی: در جریان | تکمیل شده | کنسل شده */}
            <div
              role="tablist"
              aria-label="فیلتر وضعیت رزروها"
              className="bg-[#ECEFF5] dark:bg-slate-800 rounded-[16px] p-1 grid grid-cols-3 gap-1"
            >
              {(
                [
                  { id: 'active', label: 'در جریان' },
                  { id: 'completed', label: 'تکمیل شده' },
                  { id: 'cancelled', label: 'کنسل شده' },
                ] as const
              ).map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    data-testid={`customer-bookings-tab-${tab.id}`}
                    className={`min-h-[40px] py-2 rounded-[12px] text-xs font-extrabold transition-all cursor-pointer tabular-nums ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 text-[#0057FF] dark:text-[#38BDF8] shadow-[0_4px_12px_rgba(6,17,56,0.06)]'
                        : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {tabCounts[tab.id] > 0
                      ? ` (${toPersianDigits(tabCounts[tab.id])})`
                      : ''}
                  </button>
                );
              })}
            </div>

            {/* فهرست نوبت‌ها یا کارت خالی تمیز */}
            {filteredAppointments.length === 0 ? (
              <div
                data-testid="customer-bookings-empty"
                className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 px-6 py-11 text-center space-y-3"
              >
                <p className="text-xs font-semibold text-[#94A3B8]">
                  {emptyTextMap[activeTab]}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/me')}
                  className="px-4 py-2.5 rounded-[10px] bg-[#EEF3FA] dark:bg-slate-800 hover:bg-[#061138] hover:text-white text-[#061138] dark:text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  انتخاب خدمت و رزرو آنلاین
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAppointments.map((apt) => {
                  const biz = businesses.find((b) => b.id === apt.businessId);
                  const targetSlug = biz?.slug || apt.businessSlug || '';
                  const statusMeta: Record<
                    AppointmentStatus,
                    { label: string; colorClass: string }
                  > = {
                    [AppointmentStatus.Pending]: {
                      label: 'در انتظار تایید سالن',
                      colorClass: 'text-[#B45309] dark:text-amber-400',
                    },
                    [AppointmentStatus.Confirmed]: {
                      label: 'تایید نهایی سالن',
                      colorClass: 'text-[#059669] dark:text-emerald-400',
                    },
                    [AppointmentStatus.Completed]: {
                      label: 'انجام شده',
                      colorClass: 'text-[#0057FF] dark:text-[#38BDF8]',
                    },
                    [AppointmentStatus.Cancelled]: {
                      label: 'لغو شده',
                      colorClass: 'text-[#E11D48] dark:text-rose-400',
                    },
                    [AppointmentStatus.NoShow]: {
                      label: 'عدم حضور',
                      colorClass: 'text-[#64748B] dark:text-slate-400',
                    },
                  };
                  const resolvedTab = classifyCustomerAppointmentTab(
                    apt.status,
                    {
                      inPersonSettled: apt.inPersonSettled,
                      dateJalali: apt.dateJalali,
                      timeSlot: apt.timeSlot,
                      durationMinutes: apt.durationMinutes,
                    }
                  );
                  const currentStatusMeta =
                    resolvedTab === 'completed'
                      ? statusMeta[AppointmentStatus.Completed]
                      : (statusMeta[apt.status] ?? {
                          label: String(apt.status),
                          colorClass: 'text-[#0057FF] dark:text-[#38BDF8]',
                        });
                  return (
                    <article
                      key={apt.id}
                      data-testid={`customer-appointment-card-${apt.referenceCode}`}
                      className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3 shadow-[0_6px_18px_-14px_rgba(6,17,56,0.08)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-right min-w-0">
                          <h2 className="text-sm font-black text-[#061138] dark:text-white truncate">
                            {apt.serviceTitle}
                          </h2>
                          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 truncate">
                            {biz?.name || apt.businessName || 'کسب‌وکار تایم تو'}
                            {apt.specialistName ? ` · ${apt.specialistName}` : ''}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-extrabold shrink-0 ${currentStatusMeta.colorClass}`}
                        >
                          {currentStatusMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#475569] dark:text-slate-300 tabular-nums pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#0057FF]" />
                          {apt.dateJalali}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#0057FF]" />
                          ساعت {toPersianDigits(apt.timeSlot)}
                        </span>
                        {apt.depositPaidToman && apt.depositPaidToman > 0 ? (
                          <span className="text-[11px] font-bold text-[#059669] dark:text-emerald-400">
                            بیعانه: {formatPriceToman(apt.depositPaidToman)}
                          </span>
                        ) : null}
                        {apt.priceToman > 0 ? (
                          <span className="mr-auto font-extrabold text-[#061138] dark:text-white">
                            {formatPriceToman(apt.priceToman)}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {targetSlug ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/me/book/${targetSlug}`)}
                            className="flex-1 min-h-[42px] py-2 rounded-[10px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
                          >
                            رزرو مجدد
                          </button>
                        ) : null}
                        {activeTab === 'active' ? (
                          <button
                            type="button"
                            onClick={() => setCancelTargetApt(apt)}
                            className="min-h-[42px] px-3.5 py-2 rounded-[10px] bg-[#FEF2F2] dark:bg-red-950/40 hover:bg-[#FEE2E2] text-[#DC2626] dark:text-red-400 text-xs font-bold transition-colors cursor-pointer"
                          >
                            لغو نوبت
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* نمای دوره‌ها و ورکشاپ‌های ثبت‌نام‌شده کاربر */
          <div data-testid="customer-my-workshops-view" className="space-y-3.5">
            {myWorkshopRegistrations.length > 0 ? (
              <div
                role="tablist"
                aria-label="فیلتر وضعیت دوره‌ها"
                className="bg-[#ECEFF5] dark:bg-slate-800 rounded-[16px] p-1 grid grid-cols-3 gap-1"
              >
                {(
                  [
                    { id: 'all', label: 'همه' },
                    { id: 'upcoming', label: 'پیش‌رو' },
                    { id: 'completed', label: 'برگزار شده' },
                  ] as const
                ).map((tab) => {
                  const isSelected = workshopFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setWorkshopFilter(tab.id)}
                      data-testid={`customer-workshops-filter-${tab.id}`}
                      className={`min-h-[40px] py-2 rounded-[12px] text-xs font-extrabold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-white dark:bg-slate-900 text-[#0057FF] dark:text-[#38BDF8] shadow-[0_4px_12px_rgba(6,17,56,0.06)]'
                          : 'text-[#64748B] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {filteredWorkshopEntries.length === 0 ? (
              <div
                data-testid="customer-workshops-empty"
                className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 px-6 py-11 text-center space-y-3.5"
              >
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EEF3FA] dark:bg-slate-800 text-[#0057FF] dark:text-[#38BDF8] flex items-center justify-center">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-sm font-black text-[#061138] dark:text-white">
                    {myWorkshopRegistrations.length === 0
                      ? 'هنوز در دوره یا ورکشاپی شرکت نکرده‌اید'
                      : 'دوره‌ای در این بخش یافت نشد'}
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 leading-6">
                    {myWorkshopRegistrations.length === 0
                      ? 'پس از ثبت‌نام در هر دوره یا ورکشاپ زیبایی، مشخصات کلاس، وضعیت حضور و مدرک شما در اینجا نمایش داده می‌شود.'
                      : 'فیلتر «همه» را انتخاب کنید یا دوره‌های جدید را ببینید.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    myWorkshopRegistrations.length === 0
                      ? navigate('/me?cat=workshops')
                      : setWorkshopFilter('all')
                  }
                  data-testid="customer-workshops-explore-cta"
                  className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  {myWorkshopRegistrations.length === 0
                    ? 'مشاهده دوره‌ها و ورکشاپ‌ها'
                    : 'نمایش همه دوره‌های من'}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredWorkshopEntries.map(
                  ({ reg, workshop, business, statusKind }) => {
                    const paymentLabel = getWorkshopPaymentStatusLabel(
                      reg.paymentStatus
                    );
                    const workshopTitle =
                      workshop?.title || 'دوره و ورکشاپ تخصصی زیبایی';
                    const instructorText =
                      workshop?.instructorName ||
                      business?.name ||
                      'مدرس تایم تو';
                    const workshopHref = business?.slug
                      ? `/me/book/${business.slug}?tab=workshops&workshop=${encodeURIComponent(
                          reg.workshopId
                        )}`
                      : null;
                    const accessSummary = workshop
                      ? resolveWorkshopClassroomAccess({
                          workshop,
                          registration: reg,
                        })
                      : null;

                    return (
                      <article
                        key={reg.id}
                        data-testid={`customer-my-workshop-card-${reg.id}`}
                        className="bg-white dark:bg-slate-900 rounded-[20px] border border-[#E8EEF6] dark:border-slate-800 p-4 space-y-3 shadow-[0_6px_18px_-14px_rgba(6,17,56,0.08)]"
                      >
                        {/* عنوان و متادیتای بدون شلوغی */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-right min-w-0 space-y-1">
                            <h2 className="text-sm font-black text-[#061138] dark:text-white leading-snug">
                              {workshopTitle}
                            </h2>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                              <span>{instructorText}</span>
                              {business?.name &&
                              business.name !== instructorText ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{business.name}</span>
                                </>
                              ) : null}
                              {workshop?.mode ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {getWorkshopModeLabel(workshop.mode)}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-extrabold shrink-0 ${
                              reg.certificateIssued || statusKind === 'completed'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-[#0057FF] dark:text-[#38BDF8]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {reg.certificateIssued
                                ? 'گواهی صادر شد'
                                : reg.attended
                                  ? 'حضور ثبت شد'
                                  : statusKind === 'completed'
                                    ? 'برگزار شده'
                                    : 'ثبت‌نام قطعی'}
                            </span>
                          </span>
                        </div>

                        {/* نوار پیشرفت کلاس آنلاین */}
                        {accessSummary && accessSummary.totalLessonsCount > 0 ? (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between text-[11px] font-bold text-[#475569] dark:text-slate-300 tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <BookOpen className="w-3.5 h-3.5 text-[#0057FF]" />
                                <span>
                                  پیشرفت کلاس: {toPersianDigits(accessSummary.completedLessonsCount)} از{' '}
                                  {toPersianDigits(accessSummary.totalLessonsCount)} جلسه
                                </span>
                              </span>
                              <span className="text-[#0057FF] dark:text-[#38BDF8] font-black">
                                {toPersianDigits(accessSummary.progressPercent)}٪
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#EEF3FA] dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0057FF] transition-all"
                                style={{
                                  width: `${accessSummary.progressPercent}%`,
                                }}
                              />
                            </div>
                          </div>
                        ) : null}

                        {/* زمان و مکان برگزاری */}
                        <div className="pt-2.5 border-t border-[#F1F5F9] dark:border-slate-800 space-y-1.5 text-[11.5px] text-[#475569] dark:text-slate-300 tabular-nums">
                          {workshop ? (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-[#0057FF]" />
                                <span>{workshop.dateJalali}</span>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-[#0057FF]" />
                                <span>
                                  {workshop.timeLabel}
                                  {workshop.durationLabel
                                    ? ` · ${workshop.durationLabel}`
                                    : ''}
                                </span>
                              </span>
                            </div>
                          ) : null}

                          {workshop?.locationText ? (
                            <p className="inline-flex items-start gap-1 text-[11px] text-[#64748B] dark:text-slate-400 leading-5">
                              <MapPin className="w-3.5 h-3.5 text-[#64748B] shrink-0 mt-0.5" />
                              <span>{workshop.locationText}</span>
                            </p>
                          ) : null}
                        </div>

                        {/* وضعیت پرداخت و کد پیگیری */}
                        <div className="pt-2.5 border-t border-[#F1F5F9] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                          <div className="flex items-center gap-2 text-[#475569] dark:text-slate-300 font-semibold">
                            <span>{paymentLabel}</span>
                            {reg.trackingCode ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>کد پیگیری: {toPersianDigits(reg.trackingCode)}</span>
                              </>
                            ) : null}
                          </div>
                          <span className="font-black text-[#061138] dark:text-white">
                            {reg.amountPaidToman > 0
                              ? formatPriceToman(reg.amountPaidToman)
                              : 'رایگان'}
                          </span>
                        </div>

                        {/* هشدار قسط سررسیدشده یا در انتظار */}
                        {accessSummary?.nextPendingInstallment ? (
                          <div
                            className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 text-[11px] tabular-nums ${
                              accessSummary.accessState === 'LOCKED_OVERDUE_INSTALLMENT'
                                ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
                                : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <CreditCard className="w-4 h-4 shrink-0" />
                              <span className="font-bold truncate">
                                {accessSummary.accessState === 'LOCKED_OVERDUE_INSTALLMENT'
                                  ? `قسط معوق (${formatPriceToman(
                                      accessSummary.nextPendingInstallment.amountToman
                                    )}) — کلاس قفل شده`
                                  : `قسط بعدی: ${formatPriceToman(
                                      accessSummary.nextPendingInstallment.amountToman
                                    )} (تا ${accessSummary.nextPendingInstallment.dueDateJalali})`}
                              </span>
                            </div>
                          </div>
                        ) : null}

                        {/* بخش گواهی پایان دوره در صورت صدور یا شمول مدرک */}
                        {reg.certificateIssued ? (
                          <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 px-3 py-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 text-right">
                              <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300">
                                  گواهی پایان دوره شما صادر شد
                                </p>
                                {reg.certificateCode ? (
                                  <p
                                    dir="ltr"
                                    className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums text-right truncate"
                                  >
                                    {reg.certificateCode}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            {reg.certificateCode ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyCertificateCode(
                                    reg.certificateCode || ''
                                  )
                                }
                                aria-label="کپی کد گواهی"
                                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <Copy className="w-3 h-3" />
                                <span>کپی</span>
                              </button>
                            ) : null}
                          </div>
                        ) : workshop?.certificateIncluded ? (
                          <p className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 inline-flex items-center gap-1.5">
                            <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>
                              دارای مدرک پایان دوره پس از حضور در کلاس
                            </span>
                          </p>
                        ) : null}

                        <div className="flex flex-col sm:flex-row gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => setActiveClassroomRegId(reg.id)}
                            data-testid={`customer-my-workshop-classroom-${reg.id}`}
                            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-[12px] bg-[#0057FF] hover:bg-blue-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <PlayCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {accessSummary?.accessState ===
                              'LOCKED_OVERDUE_INSTALLMENT'
                                ? 'پرداخت قسط و ورود به کلاس'
                                : 'ورود به کلاس درس و آموزش'}
                            </span>
                          </button>
                          {workshopHref ? (
                            <button
                              type="button"
                              onClick={() => navigate(workshopHref)}
                              data-testid={`customer-my-workshop-detail-${reg.id}`}
                              className="min-h-[42px] px-4 py-2 rounded-[12px] bg-[#EEF3FA] dark:bg-slate-800 hover:bg-[#061138] dark:hover:bg-[#0057FF] hover:text-white text-[#061138] dark:text-white text-xs font-extrabold transition-colors cursor-pointer"
                            >
                              صفحه معرفی
                            </button>
                          ) : null}
                        </div>
                      </article>
                    );
                  }
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* مودال کلاس درس و آموزش هنرجو */}
      {(() => {
        const activeEntry = activeClassroomRegId
          ? filteredWorkshopEntries.find(
              (entry) => entry.reg.id === activeClassroomRegId
            ) ||
            (() => {
              const r = myWorkshopRegistrations.find(
                (item) => item.id === activeClassroomRegId
              );
              if (!r) return null;
              const w = workshops.find((item) => item.id === r.workshopId) || null;
              const b =
                businesses.find(
                  (item) => item.id === r.businessId || item.id === w?.businessId
                ) || null;
              return { reg: r, workshop: w, business: b };
            })()
          : null;
        return (
          <WorkshopClassroomModal
            isOpen={Boolean(activeEntry?.workshop && activeEntry?.reg)}
            onClose={() => setActiveClassroomRegId(null)}
            workshop={activeEntry?.workshop || null}
            registration={activeEntry?.reg || null}
            businessName={activeEntry?.business?.name}
            businessSlug={activeEntry?.business?.slug}
            dataMode={dataMode}
            onVerifyAccess={verifyWorkshopClassroomAccess}
            onToggleLessonDone={toggleWorkshopStudentLessonDone}
            onToggleToolChecked={toggleWorkshopStudentToolChecked}
            onSubmitHomework={submitWorkshopHomework}
            onAskQuestion={askWorkshopLessonQuestion}
            onPayInstallmentMock={payWorkshopInstallment}
            onNotify={showToast}
          />
        );
      })()}

      {/* دیالوگ تایید لغو نوبت مشتری با نمایش دقیق قانون کنسلی و مبلغ بازگشتی به کیف پول */}
      {cancelTargetApt
        ? (() => {
            const matchedBiz = businesses.find(
              (b) =>
                b.id === cancelTargetApt.businessId ||
                (cancelTargetApt.businessSlug &&
                  b.slug === cancelTargetApt.businessSlug) ||
                b.name === cancelTargetApt.businessName
            );
            const policy = formatAppointmentCancellationPolicySummary(
              matchedBiz?.cancellationDeadlineHours,
              matchedBiz?.lateCancellationPenaltyPercent
            );
            const aptAtMs = jalaliDateTimeToTimestampMs(
              cancelTargetApt.dateJalali,
              cancelTargetApt.timeSlot
            );
            const refundPlan = resolveAppointmentCancellationRefund({
              bookingSource: cancelTargetApt.bookingSource,
              depositPaidToman: cancelTargetApt.depositPaidToman,
              priceToman: cancelTargetApt.priceToman,
              depositPercent: normalizeDepositPercent(matchedBiz?.depositPercent),
              cancelledByRole: 'CUSTOMER',
              appointmentAtMs: aptAtMs,
              cancellationDeadlineHours: matchedBiz?.cancellationDeadlineHours,
              lateCancellationPenaltyPercent:
                matchedBiz?.lateCancellationPenaltyPercent,
            });
            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="minimal-cancel-apt-title"
                className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061138]/55 backdrop-blur-xs p-3 sm:p-4"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setCancelTargetApt(null);
                }}
              >
                <div className="w-full max-w-[410px] rounded-[24px] bg-white dark:bg-slate-900 border border-[#E8EEF6] dark:border-slate-800 p-5 shadow-2xl space-y-4 text-right">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2
                        id="minimal-cancel-apt-title"
                        className="text-sm font-black text-[#061138] dark:text-white"
                      >
                        تایید لغو نوبت
                      </h2>
                      <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 mt-0.5">
                        {cancelTargetApt.businessName} ·{' '}
                        {cancelTargetApt.serviceTitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCancelTargetApt(null)}
                      aria-label="بستن"
                      className="w-9 h-9 rounded-full text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700 p-3.5 space-y-2 text-xs tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-[#64748B] dark:text-slate-400">
                        زمان نوبت
                      </span>
                      <span className="font-extrabold text-[#061138] dark:text-white">
                        {cancelTargetApt.dateJalali} ساعت{' '}
                        {toPersianDigits(cancelTargetApt.timeSlot)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#64748B] dark:text-slate-400">
                        مهلت لغو رایگان سالن
                      </span>
                      <span className="font-bold text-[#061138] dark:text-white">
                        تا {toPersianDigits(policy.deadlineHours)} ساعت قبل
                      </span>
                    </div>
                    {refundPlan.actualPaidDepositToman > 0 ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-[#64748B] dark:text-slate-400">
                            بیعانه پرداخت‌شده
                          </span>
                          <span className="font-bold text-[#061138] dark:text-white">
                            {formatPriceToman(refundPlan.actualPaidDepositToman)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-slate-700">
                          <span className="font-extrabold text-[#059669] dark:text-emerald-400">
                            بازگشت به کیف پول
                          </span>
                          <span className="font-black text-[#059669] dark:text-emerald-400">
                            {formatPriceToman(
                              refundPlan.refundToCustomerWalletToman
                            )}
                          </span>
                        </div>
                      </>
                    ) : null}
                  </div>

                  {refundPlan.isLateCustomerCancel &&
                  refundPlan.salonPenaltyCreditToman > 0 ? (
                    <p className="rounded-xl bg-[#FFFBEB] dark:bg-amber-950/40 border border-[#FDE68A] dark:border-amber-800/60 px-3 py-2 text-[11px] font-bold text-[#B45309] dark:text-amber-300 leading-5">
                      کمتر از {toPersianDigits(policy.deadlineHours)} ساعت تا
                      موعد نوبت باقی مانده است؛ مطابق قانون سالن،{' '}
                      {toPersianDigits(policy.latePenaltyPercent)}٪ از بیعانه (
                      {formatPriceToman(refundPlan.salonPenaltyCreditToman)}) به
                      عنوان جریمه لغو دیرهنگام کسر می‌شود.
                    </p>
                  ) : null}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setCancelTargetApt(null)}
                      className="flex-1 min-h-[42px] rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-xs font-extrabold text-[#334155] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      انصراف
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const aptId = cancelTargetApt.id;
                        setCancelTargetApt(null);
                        updateAppointmentStatus(
                          aptId,
                          AppointmentStatus.Cancelled,
                          'CUSTOMER'
                        );
                      }}
                      className="flex-1 min-h-[42px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold cursor-pointer"
                    >
                      بله، نوبت لغو شود
                    </button>
                  </div>
                </div>
              </div>
            );
          })()
        : null}

      <CustomerMinimalBottomNav />
    </div>
  );
};

export { CustomerMinimalAccountHubPage as CustomerMinimalProfilePage } from './CustomerAccountSubPages';
