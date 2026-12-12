import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Bell,
  Calendar,
  ChevronRight,
  Clock,
  GraduationCap,
  Heart,
  MapPin,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { TimetoLogo } from '../../components/ui/TimetoLogo';
import { CustomerMinimalBottomNav } from '../../components/customer/CustomerMinimalBottomNav';
import {
  TIMETO_3D_CATEGORY_ICONS,
  TIMETO_CUSTOMER_HERO_BANNER,
} from '../../data/timetoAvatars';
import {
  classifyCustomerAppointmentTab,
  countBusinessActiveServices,
  CUSTOMER_DASHBOARD_CATEGORIES,
  CustomerBookingsTab,
  CustomerDashboardCategoryId,
  filterBusinessesByCustomerCategory,
  normalizeIranianCustomerPhone,
} from '../../utils/customerPortalLogic';
import {
  computeWorkshopCapacityStats,
  formatRemainingSeatsPersian,
  getPublicVisibleWorkshopsForBusiness,
  getWorkshopModeLabel,
  getWorkshopPricingSummary,
} from '../../utils/workshopLogic';
import { CUSTOMER_TOUR_PENDING_KEY } from './CustomerAuthFlowPage';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import { AppointmentStatus } from '../../types';
import { isAutoPreviewDemoUser } from '../../utils/landingRedirectLogic';
import { useCustomerTheme } from '../../utils/customerTheme';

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
  const [searchParams, setSearchParams] = useSearchParams();
  const { theme } = useCustomerTheme();
  const {
    authUser,
    businesses,
    services,
    workshops,
    workshopRegistrations,
    favoriteBusinessIds,
    toggleFavoriteBusiness,
    showToast,
  } = usePrototypeData();

  const activeCategoryParam = searchParams.get(
    'cat'
  ) as CustomerDashboardCategoryId | null;
  const activeCategoryMeta = useMemo(
    () =>
      CUSTOMER_DASHBOARD_CATEGORIES.find((c) => c.id === activeCategoryParam) ||
      null,
    [activeCategoryParam]
  );

  const [categorySearch, setCategorySearch] = useState('');
  const [tourOpen, setTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [notifCardHidden, setNotifCardHidden] = useState(() => {
    try {
      return window.localStorage.getItem(NOTIF_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [notifEnabled, setNotifEnabled] = useState(false);

  // نمایش تور خوش‌آمدگویی ۴ مرحله‌ای پس از اولین ثبت‌نام مشتری
  useEffect(() => {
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
  }, [authUser?.phone]);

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

  const handleEnableNotifications = () => {
    setNotifEnabled(true);
    showToast('اعلان‌های یادآوری نوبت و پیشنهادهای تایم تو فعال شد.', 'success');
    window.setTimeout(() => {
      setNotifCardHidden(true);
      try {
        window.localStorage.setItem(NOTIF_DISMISSED_KEY, '1');
      } catch {
        // ignore
      }
    }, 900);
  };

  const handleDismissNotifCard = () => {
    setNotifCardHidden(true);
    try {
      window.localStorage.setItem(NOTIF_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  const matchedBusinesses = useMemo(() => {
    if (!activeCategoryMeta) return [];
    return filterBusinessesByCustomerCategory(
      businesses,
      services,
      activeCategoryMeta.id,
      categorySearch,
      workshops
    );
  }, [activeCategoryMeta, businesses, services, categorySearch, workshops]);

  const currentSlide = WELCOME_TOUR_SLIDES[tourIndex];

  return (
    <div
      data-testid="customer-minimal-dashboard"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] pb-28 transition-colors"
    >
      <div className="w-full max-w-[480px] mx-auto px-4 pt-3 sm:pt-5">
        {!activeCategoryMeta ? (
          /* نمای اصلی داشبورد مشتری */
          <div className="space-y-6">
            {/* بنر بالای برند تایم تو */}
            <div className="relative rounded-[26px] overflow-hidden bg-[#061138] shadow-[0_18px_42px_-16px_rgba(6,17,56,0.34)]">
              <div className="relative aspect-[16/9] w-full">
                <img
                  src={TIMETO_CUSTOMER_HERO_BANNER}
                  alt="تایم تو — همه رزروهای زیبایی اینجاست"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#061138]/60 via-transparent to-[#061138]/40" />

                {/* لوگوی تایم تو وسط بالا */}
                <div className="absolute top-3.5 inset-x-0 flex items-center justify-center">
                  <div className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#061138]/45 backdrop-blur-sm border border-white/15">
                    <TimetoLogo
                      size="sm"
                      theme="dark"
                      showPersianSubtitle={false}
                    />
                  </div>
                </div>

              </div>
            </div>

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
              {CUSTOMER_DASHBOARD_CATEGORIES.map((category) => {
                const iconSrc = TIMETO_3D_CATEGORY_ICONS[category.iconKey];
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => handleSelectCategory(category.id)}
                    data-testid={`customer-cat-tile-${category.id}`}
                    className="group flex flex-col items-center gap-2 text-center cursor-pointer focus:outline-none"
                  >
                    <div className="w-[78px] h-[78px] sm:w-[84px] sm:h-[84px] rounded-[22px] bg-[#EEF3FA] dark:bg-slate-800 border border-[#E3EBF6] dark:border-slate-700 group-hover:border-[#0057FF]/40 group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_24px_-10px_rgba(0,87,255,0.22)] p-1.5 transition-all overflow-hidden">
                      <img
                        src={iconSrc}
                        alt={category.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-[16px] object-cover"
                      />
                    </div>
                    <span className="text-[12px] sm:text-[12.5px] font-bold text-[#061138] dark:text-slate-100 group-hover:text-[#0057FF] dark:group-hover:text-[#38BDF8] transition-colors leading-snug">
                      {category.title}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* کارت فعال‌سازی اعلان‌ها */}
            {!notifCardHidden ? (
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
                      از خبرهای تایم تو جا نمون
                    </h2>
                    <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 mt-0.5 leading-5">
                      اعلان را روشن کنید تا یادآوری نوبت و تخفیف‌های ویژه را
                      زودتر ببینید.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    data-testid="customer-notif-enable-btn"
                    className="flex-1 h-11 rounded-[12px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    {notifEnabled ? '✓ اعلان‌ها فعال شد' : 'روشن کردن اعلان'}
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
                <img
                  src={TIMETO_3D_CATEGORY_ICONS[activeCategoryMeta.iconKey]}
                  alt={activeCategoryMeta.title}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-xl object-cover shrink-0 border border-[#E2E8F0] dark:border-slate-700"
                />
                <div className="min-w-0 text-right">
                  <h1 className="text-sm font-black text-[#061138] dark:text-white truncate">
                    {activeCategoryMeta.title}
                  </h1>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                    {activeCategoryMeta.id === 'workshops'
                      ? `${toPersianDigits(matchedBusinesses.length)} مدرس و مرکز دارای دوره فعال`
                      : `${toPersianDigits(matchedBusinesses.length)} کسب‌وکار فعال برای رزرو`}
                  </p>
                </div>
              </div>
              <TimetoLogo
                size="sm"
                theme={theme === 'dark' ? 'dark' : 'light'}
                showPersianSubtitle={false}
              />
            </div>

            {/* جستجوی سریع در همین دسته‌بندی */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                placeholder={`جستجو در ${activeCategoryMeta.title} (نام سالن، محله یا خدمت)...`}
                data-testid="customer-cat-search-input"
                className="w-full h-11 pr-10 pl-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E5ECF6] dark:border-slate-800 focus:border-[#0057FF] text-xs font-semibold text-[#061138] dark:text-white placeholder:text-[#94A3B8] focus:outline-none transition-colors"
              />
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
                  const bizPublicWorkshops = getPublicVisibleWorkshopsForBusiness({
                    business: biz,
                    workshops,
                  });
                  const primaryWorkshop = bizPublicWorkshops[0] || null;
                  const isWorkshopsCategory =
                    activeCategoryMeta.id === 'workshops';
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
                              '/assets/beauty/salon-women-1.jpg'
                            }
                            alt={biz.name}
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
                              onClick={() => toggleFavoriteBusiness(biz.id)}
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
                            <span className="inline-flex items-center gap-0.5 font-bold text-[#061138] dark:text-white tabular-nums">
                              <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                              {toPersianDigits((biz.rating || 4.8).toFixed(1))}
                            </span>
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
                            className="text-[11px] font-extrabold text-[#0057FF] dark:text-[#38BDF8] tabular-nums"
                          >
                            {isWorkshopsCategory && bizPublicWorkshops.length > 0
                              ? `${toPersianDigits(bizPublicWorkshops.length)} دوره آموزشی فعال`
                              : activeServiceCount > 0
                                ? `${toPersianDigits(activeServiceCount)} خدمت فعال`
                                : 'رزرو آنلاین فعال'}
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
                              className="px-5 py-2 rounded-[10px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              رزرو نوبت
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-[#E8EEF6] dark:border-slate-800 px-6 py-10 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EEF3FA] dark:bg-slate-800 text-[#0057FF] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-sm font-black text-[#061138] dark:text-white">
                  هنوز کسب‌وکاری در این دسته پیدا نشد
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 leading-6">
                  {categorySearch.trim()
                    ? 'عبارت جستجو را تغییر دهید یا فیلتر را پاک کنید.'
                    : 'می‌توانید سایر دسته‌بندی‌های خدمات را در داشبورد بررسی کنید.'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    categorySearch.trim()
                      ? setCategorySearch('')
                      : handleBackToDashboard()
                  }
                  className="px-5 py-2.5 rounded-[10px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  {categorySearch.trim()
                    ? 'پاک کردن جستجو'
                    : 'بازگشت به دسته‌بندی‌ها'}
                </button>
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

      <CustomerMinimalBottomNav />
    </div>
  );
};

/**
 * ۲. صفحه رزروهای قبلی و جاری مشتری (/me/appointments)
 */
export const CustomerMinimalBookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useCustomerTheme();
  const { authUser, appointments, businesses, updateAppointmentStatus } =
    usePrototypeData();

  const [activeTab, setActiveTab] = useState<CustomerBookingsTab>('active');

  const myAppointments = useMemo(() => {
    const normalizedUserPhone = normalizeIranianCustomerPhone(
      authUser?.phone || ''
    );
    const list = appointments.filter((apt) => {
      if (!normalizedUserPhone || isAutoPreviewDemoUser(authUser)) {
        return true;
      }
      return (
        normalizeIranianCustomerPhone(apt.customerPhone || '') ===
        normalizedUserPhone
      );
    });
    return list;
  }, [appointments, authUser]);

  const filteredAppointments = useMemo(
    () =>
      myAppointments.filter(
        (apt) => classifyCustomerAppointmentTab(apt.status) === activeTab
      ),
    [myAppointments, activeTab]
  );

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
            رزروهای قبلی
          </h1>
          <TimetoLogo
            size="sm"
            theme={theme === 'dark' ? 'dark' : 'light'}
            showPersianSubtitle={false}
          />
        </div>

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
                className={`py-2.5 rounded-[12px] text-xs font-extrabold transition-all cursor-pointer ${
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
              className="px-4 py-2 rounded-[10px] bg-[#EEF3FA] dark:bg-slate-800 hover:bg-[#061138] hover:text-white text-[#061138] dark:text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              انتخاب خدمت و رزرو آنلاین
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAppointments.map((apt) => {
              const biz = businesses.find((b) => b.id === apt.businessId);
              const targetSlug = biz?.slug || apt.businessSlug || '';
              return (
                <article
                  key={apt.id}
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
                    <span className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0057FF] dark:text-[#38BDF8] text-[10.5px] font-extrabold shrink-0">
                      {apt.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#475569] dark:text-slate-300 tabular-nums pt-1 border-t border-[#F1F5F9] dark:border-slate-800">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#0057FF]" />
                      {apt.dateJalali}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#0057FF]" />
                      ساعت {toPersianDigits(apt.timeSlot)}
                    </span>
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
                        className="flex-1 py-2 rounded-[10px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
                      >
                        رزرو مجدد
                      </button>
                    ) : null}
                    {activeTab === 'active' ? (
                      <button
                        type="button"
                        onClick={() =>
                          updateAppointmentStatus(
                            apt.id,
                            AppointmentStatus.Cancelled
                          )
                        }
                        className="px-3.5 py-2 rounded-[10px] bg-[#FEF2F2] dark:bg-red-950/40 hover:bg-[#FEE2E2] text-[#DC2626] dark:text-red-400 text-xs font-bold transition-colors cursor-pointer"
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
      </div>

      <CustomerMinimalBottomNav />
    </div>
  );
};

export { CustomerMinimalAccountHubPage as CustomerMinimalProfilePage } from './CustomerAccountSubPages';
