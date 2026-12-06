import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  ExternalLink,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { computeBusinessProfileCompletion } from '../business/BusinessProfileCompletionWidget';
import { toPersianDigits } from '../../utils/formatters';
import {
  FREE_TRIAL_BOOKING_QUOTA,
  resolveBusinessSubscriptionQuotaStatus,
} from '../../utils/financialEngine';
import { AppointmentStatus } from '../../types';

export interface BusinessSubTabItem {
  to: string;
  label: string;
  shortDesc?: string;
  end?: boolean;
  icon: React.ReactNode;
}

export interface BusinessPrimaryNavGroup {
  id: 'dashboard' | 'bookings' | 'customers' | 'more';
  label: string;
  defaultPath: string;
  matchPaths: string[];
  icon: React.ReactNode;
  subTabs: BusinessSubTabItem[];
}

export const SETTINGS_HUB_SUBPAGE_META: Record<
  string,
  { category: string; title: string }
> = {
  '/app/analytics': {
    category: 'مالی و درآمد',
    title: 'گزارش درآمد و دخل روزانه',
  },
  '/app/subscription': {
    category: 'مالی و درآمد',
    title: 'شبا، بیعانه و تسویه',
  },
  '/app/services': {
    category: 'ویترین و خدمات',
    title: 'خدمات و تعرفه‌ها',
  },
  '/app/staff': {
    category: 'ویترین و خدمات',
    title: 'متخصصان و تخصیص لاین',
  },
  '/app/working-hours': {
    category: 'ویترین و خدمات',
    title: 'روزها و ساعات کاری',
  },
  '/app/gallery': {
    category: 'ویترین و خدمات',
    title: 'گالری نمونه‌کار',
  },
  '/app/profile': {
    category: 'ویترین و خدمات',
    title: 'مشخصات و اطلاعات سالن',
  },
  '/app/marketing': {
    category: 'بازاریابی و مشتریان',
    title: 'تخفیف‌ها و پیامک مشتریان',
  },
  '/app/workshops': {
    category: 'افزونه‌های تخصصی',
    title: 'دوره‌ها و ورکشاپ‌های آموزشی',
  },
  '/app/settings': {
    category: 'تنظیمات و پشتیبانی',
    title: 'تنظیمات، قوانین و تیکت',
  },
};

export const BUSINESS_PRIMARY_NAV_GROUPS: BusinessPrimaryNavGroup[] = [
  {
    id: 'dashboard',
    label: 'پیشخوان',
    defaultPath: '/app',
    matchPaths: ['/app'],
    icon: <LayoutDashboard className="w-5 h-5" />,
    subTabs: [],
  },
  {
    id: 'bookings',
    label: 'نوبت‌ها',
    defaultPath: '/app/appointments',
    matchPaths: ['/app/appointments', '/app/calendar'],
    icon: <CalendarDays className="w-5 h-5" />,
    subTabs: [
      {
        to: '/app/appointments',
        label: 'لیست رزروها و تایید نوبت',
        icon: <ClipboardList className="w-4 h-4" />,
      },
      {
        to: '/app/calendar',
        label: 'تقویم روزانه و هفتگی',
        icon: <CalendarDays className="w-4 h-4" />,
      },
    ],
  },
  {
    id: 'customers',
    label: 'مشتریان',
    defaultPath: '/app/customers',
    matchPaths: ['/app/customers'],
    icon: <Users className="w-5 h-5" />,
    subTabs: [],
  },
  {
    id: 'more',
    label: 'تنظیمات',
    defaultPath: '/app/more',
    matchPaths: [
      '/app/more',
      '/app/analytics',
      '/app/subscription',
      '/app/services',
      '/app/staff',
      '/app/working-hours',
      '/app/gallery',
      '/app/profile',
      '/app/marketing',
      '/app/workshops',
      '/app/settings',
    ],
    icon: <Settings className="w-5 h-5" />,
    subTabs: [],
  },
];

/** تشخیص گروه اصلی فعال بر اساس مسیر فعلی پنل کسب‌وکار */
export function resolveActiveBusinessGroup(
  pathname: string
): BusinessPrimaryNavGroup {
  const normalized = pathname.replace(/\/+$/, '') || '/app';
  if (normalized === '/app') {
    return BUSINESS_PRIMARY_NAV_GROUPS[0];
  }
  const found = BUSINESS_PRIMARY_NAV_GROUPS.find(
    (g) =>
      g.id !== 'dashboard' &&
      g.matchPaths.some(
        (mp) => normalized === mp || normalized.startsWith(`${mp}/`)
      )
  );
  return found ?? BUSINESS_PRIMARY_NAV_GROUPS[0];
}

/**
 * ۱. منوی پروفایل و آواتار سالن‌دار در هدر بالای پیشخوان
 * جایگزین دکمه‌های تکراری «خروج از پیشخوان» و «خروج به سایت»
 */
export const BusinessAvatarProfileMenu: React.FC = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [animPhase, setAnimPhase] = useState<'entering' | 'open' | 'closing'>(
    'entering'
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const {
    authUser,
    currentBusiness,
    appointments,
    activePlanId,
    logoutUser,
    showToast,
  } = usePrototypeData();

  const biz = currentBusiness;
  const salonName = biz?.name || 'کسب‌وکار شما';
  const ownerName = authUser?.fullName || biz?.ownerName || 'مدیر کسب‌وکار';
  const avatarUrl = biz?.avatarUrl;
  const businessSlug = biz?.slug || '';
  const quotaStatus = resolveBusinessSubscriptionQuotaStatus({
    business: biz,
    appointments,
    activePlanId,
  });
  const remainingPercent = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        (quotaStatus.remainingBookingsCount /
          Math.max(1, quotaStatus.quotaLimit)) *
          100
      )
    )
  );

  const openMenu = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpen(true);
    setIsRendered(true);
    setAnimPhase('entering');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setAnimPhase('open');
      });
    });
  };

  const closeMenu = () => {
    if (!open && !isRendered) return;
    setOpen(false);
    setAnimPhase('closing');
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setIsRendered(false);
      closeTimerRef.current = null;
    }, 190);
  };

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const handleCopyBookingLink = async () => {
    if (!businessSlug || typeof window === 'undefined') return;
    const url = `${window.location.origin}/salon/${businessSlug}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedLink(true);
    showToast('لینک صفحه رزرو سالن کپی شد؛ می‌توانید در بیو اینستاگرام یا واتساپ بگذارید ✓');
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleLogoutAccount = () => {
    closeMenu();
    logoutUser();
    navigate('/');
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => (open ? closeMenu() : openMenu())}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="منوی حساب و پروفایل سالن"
        className="inline-flex items-center gap-2 p-1.5 pl-3 rounded-full bg-[#F3F6FC] hover:bg-[#E0ECFF] border border-[#CBD5E1] transition-colors cursor-pointer"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={salonName}
            className="w-8 h-8 rounded-full object-cover border border-[#0057FF]/30 shrink-0"
          />
        ) : (
          <span className="w-8 h-8 rounded-full bg-[#061138] text-[#00E5FF] text-xs font-black flex items-center justify-center shrink-0">
            {salonName.slice(0, 1)}
          </span>
        )}
        <span className="text-xs font-extrabold text-[#061138] truncate max-w-[130px] sm:max-w-[160px]">
          {ownerName}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#334155] transition-transform shrink-0 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isRendered && typeof document !== 'undefined'
        ? createPortal(
            <div
              data-testid="business-profile-backdrop"
              className={`fixed inset-0 z-50 flex items-start justify-start pt-[60px] sm:pt-[64px] px-3 sm:px-5 pb-4 bg-[#1E1B2E]/55 backdrop-blur-xs overflow-y-auto transition-opacity duration-200 ${
                animPhase === 'open' ? 'opacity-100' : 'opacity-0'
              }`}
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  closeMenu();
                }
              }}
            >
              <div
                role="menu"
                aria-label="گزینه‌های پروفایل سالن‌دار"
                data-testid="business-profile-drawer"
                className={`w-full max-w-[332px] max-h-[calc(100dvh-76px)] overflow-y-auto rounded-3xl bg-white border border-[#E6E0F5] shadow-[0_24px_60px_-15px_rgba(30,27,46,0.34)] p-3.5 space-y-2.5 text-right origin-top-right transition-all duration-200 ease-out ${
                  animPhase === 'open'
                    ? 'translate-x-0 translate-y-0 opacity-100 scale-100'
                    : animPhase === 'closing'
                      ? '-translate-x-8 translate-y-0 opacity-0 scale-98'
                      : 'translate-x-4 -translate-y-2 opacity-0 scale-95'
                }`}
              >
                {/* هدر نام سالن (راست) و دکمه بستن (چپ) */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#FAF8FF] border border-[#E6E0F5]">
                  <p className="text-xs sm:text-sm font-black text-[#061138] truncate">
                    {salonName}
                  </p>
                  <button
                    type="button"
                    onClick={closeMenu}
                    aria-label="بستن منوی پروفایل"
                    className="w-7 h-7 rounded-full hover:bg-[#EDE9FE] text-[#475569] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* بخش اطلاعات پلن فعلی شما */}
                <div
                  className={`p-3 rounded-2xl border space-y-2 ${
                    quotaStatus.isQuotaExhausted
                      ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                      : quotaStatus.isFreeTrial
                        ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                        : 'bg-[#EFF6FF] border-[#BFDBFE]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold text-[#475569]">
                      پلن فعلی شما
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                        quotaStatus.isQuotaExhausted
                          ? 'bg-[#EF4444] text-white'
                          : quotaStatus.isFreeTrial
                            ? 'bg-[#10B981] text-white'
                            : 'bg-[#0057FF] text-white'
                      }`}
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>
                        {quotaStatus.isFreeTrial
                          ? `هدیه شروع (${toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت)`
                          : quotaStatus.planTitle}
                      </span>
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#061138] tabular-nums">
                      <span>نوبت‌های باقی‌مانده</span>
                      <span
                        className={
                          quotaStatus.isQuotaExhausted
                            ? 'text-[#DC2626] font-black'
                            : 'font-black'
                        }
                      >
                        {toPersianDigits(quotaStatus.remainingBookingsCount)} از{' '}
                        {toPersianDigits(quotaStatus.quotaLimit)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/80 border border-slate-200/70 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          quotaStatus.isQuotaExhausted
                            ? 'bg-[#EF4444]'
                            : quotaStatus.isFreeTrial
                              ? 'bg-[#10B981]'
                              : 'bg-[#0057FF]'
                        }`}
                        style={{ width: `${remainingPercent}%` }}
                      />
                    </div>
                  </div>

                  {quotaStatus.adDiscountPercent > 0 ? (
                    <p className="text-[10px] font-bold text-amber-700">
                      ★ {toPersianDigits(quotaStatus.adDiscountPercent)}٪ تخفیف خرید بنر و صدر جست‌وجو
                    </p>
                  ) : null}

                  <Link
                    to="/app/subscription?tab=plans"
                    onClick={closeMenu}
                    className={`w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-colors ${
                      quotaStatus.isQuotaExhausted
                        ? 'bg-[#EF4444] hover:bg-[#DC2626] text-white'
                        : 'bg-[#061138] hover:bg-[#0B1E5B] text-[#00E5FF]'
                    }`}
                  >
                    <span>
                      {quotaStatus.isFreeTrial || quotaStatus.isQuotaExhausted
                        ? 'مشاهده و خرید پکیج ماهانه ←'
                        : 'مدیریت یا ارتقا پکیج ماهانه ←'}
                    </span>
                  </Link>
                </div>

                {/* لینک‌های کاربردی ویترین، تنظیمات و پشتیبانی (بدون تکرار تب‌های پایین صفحه) */}
                <div className="py-0.5 space-y-1">
                  {businessSlug ? (
                    <button
                      type="button"
                      onClick={handleCopyBookingLink}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold text-[#061138] hover:bg-[#F3F6FC] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        {copiedLink ? (
                          <Check className="w-4 h-4 text-[#059669]" />
                        ) : (
                          <Copy className="w-4 h-4 text-[#0057FF]" />
                        )}
                        <span>
                          {copiedLink
                            ? 'لینک رزرو سالن کپی شد ✓'
                            : 'کپی لینک رزرو سالن'}
                        </span>
                      </span>
                    </button>
                  ) : null}

                  <Link
                    to={`/salon/${businessSlug}`}
                    onClick={closeMenu}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold text-[#061138] hover:bg-[#F3F6FC] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 text-[#0057FF]" />
                    <span>مشاهده ویترین آنلاین سالن</span>
                  </Link>

                  <Link
                    to="/app/profile"
                    onClick={closeMenu}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold text-[#061138] hover:bg-[#F3F6FC] transition-colors"
                  >
                    <Store className="w-4 h-4 text-[#0057FF]" />
                    <span>ویرایش اطلاعات سالن</span>
                  </Link>

                  <Link
                    to="/app/settings"
                    onClick={closeMenu}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold text-[#061138] hover:bg-[#F3F6FC] transition-colors"
                  >
                    <Settings className="w-4 h-4 text-[#475569]" />
                    <span>تنظیمات و قوانین رزرو</span>
                  </Link>

                  <Link
                    to="/help"
                    onClick={closeMenu}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold text-[#061138] hover:bg-[#F3F6FC] transition-colors"
                  >
                    <HelpCircle className="w-4 h-4 text-[#475569]" />
                    <span>راهنما و پشتیبانی</span>
                  </Link>
                </div>

                <div className="pt-1.5 border-t border-[#E2E8F0] space-y-1">
                  <Link
                    to="/"
                    onClick={closeMenu}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-extrabold text-[#0057FF] bg-[#F3F6FC] hover:bg-[#E0ECFF] transition-colors"
                  >
                    <Home className="w-4 h-4" />
                    <span>بازگشت به صفحه اصلی سایت</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogoutAccount}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-extrabold text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>خروج از حساب کاربری</span>
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
};

/**
 * ۲. نوار تب‌های زیرمجموعه (Sub-Category Tabs)
 * وقتی کاربر وارد یکی از دسته‌های اصلی پایین صفحه (نوبت‌ها، سالن من، مشتریان، مالی و پلن) می‌شود،
 * تب‌های زیرمجموعه آن بخش در بالای صفحه نمایش داده می‌شوند تا با یک لمس جابه‌جا شود.
 */
export const BusinessCategorySubTabs: React.FC = () => {
  const location = useLocation();
  const { currentBusiness, services, specialists, affiliations, gallery, plans } =
    usePrototypeData();

  const completionSummary = computeBusinessProfileCompletion({
    business: currentBusiness,
    services,
    specialists,
    affiliations,
    gallery,
    plans,
  });

  // در حالت ویزارد ۵ مرحله‌ای راه‌اندازی، تب‌های اضافی مخفی می‌شوند تا تمرکز فقط روی تکمیل گام‌به‌گام پروفایل باشد
  if (!completionSummary.isReadyForPublicShowcase) {
    return null;
  }

  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/app';
  const activeGroup = resolveActiveBusinessGroup(normalizedPath);

  // نوار بازگشت تمیز برای زیرصفحه‌های داخل بخش «تنظیمات و مدیریت» در موبایل
  if (activeGroup.id === 'more' && normalizedPath !== '/app/more') {
    const meta = SETTINGS_HUB_SUBPAGE_META[normalizedPath];
    return (
      <div
        data-testid="mobile-settings-subpage-backbar"
        aria-label="بازگشت به تنظیمات و مدیریت"
        className="bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-3.5 sm:px-6 py-2 relative md:sticky md:top-[61px] z-10 lg:hidden"
      >
        <div className="max-w-[1140px] mx-auto flex items-center justify-between gap-2">
          <Link
            to="/app/more"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 -mr-1 rounded-xl text-xs font-extrabold text-[#0057FF] hover:bg-[#EFF6FF] active:bg-[#DBEAFE] transition-colors shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
            <span>بازگشت به تنظیمات</span>
          </Link>
          {meta ? (
            <span className="text-[11px] font-bold text-[#475569] truncate">
              {meta.title}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  if (activeGroup.subTabs.length === 0) {
    return null;
  }

  return (
    <div
      aria-label={`زیرمجموعه‌های بخش ${activeGroup.label}`}
      className="bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-3.5 sm:px-6 py-2 relative md:sticky md:top-[61px] z-10 lg:hidden"
    >
      <div className="max-w-[1140px] mx-auto grid grid-cols-2 gap-1.5">
        {activeGroup.subTabs.map((sub) => (
          <NavLink
            key={sub.to}
            to={sub.to}
            end={sub.end}
            className={({ isActive }) =>
              `inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-[#0057FF] text-white shadow-[0_4px_12px_-3px_rgba(0,87,255,0.45)]'
                  : 'bg-[#F3F6FC] text-[#334155] border border-[#CBD5E1] hover:bg-[#E0ECFF] hover:text-[#0057FF]'
              }`
            }
          >
            {sub.icon}
            <span className="truncate">{sub.label}</span>
          </NavLink>
        ))}
      </div>
    </div>
  );
};

/**
 * ۳. منوی نواری چسبان پایین صفحه (Sticky Bottom Navigation Bar)
 * ۴ تب پرکاربرد روزانه در موبایل: پیشخوان، نوبت‌ها، مشتریان و تنظیمات (هاب دسته‌بندی‌شده)
 */
export const BusinessStickyBottomNav: React.FC = () => {
  const location = useLocation();
  const {
    appointments,
    currentBusiness,
    services,
    specialists,
    affiliations,
    gallery,
    plans,
  } = usePrototypeData();

  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/app';
  const activeGroup = resolveActiveBusinessGroup(normalizedPath);

  const pendingCount = appointments.filter(
    (a) => a.status === AppointmentStatus.Pending
  ).length;

  const completionSummary = computeBusinessProfileCompletion({
    business: currentBusiness,
    services,
    specialists,
    affiliations,
    gallery,
    plans,
  });

  if (!completionSummary.isReadyForPublicShowcase) {
    return null;
  }

  const incompleteSalonStepsCount = completionSummary.steps.filter(
    (s) => !s.completed
  ).length;

  return (
    <nav
      data-testid="business-sticky-bottom-nav"
      aria-label="منوی چسبان پایین پنل کسب‌وکار"
      className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-[#061138]/96 backdrop-blur-xl border-t-2 border-[#0057FF]/60 shadow-[0_-10px_32px_rgba(6,17,56,0.28)] px-2.5 sm:px-6 py-1.5"
    >
      <div className="max-w-[680px] mx-auto grid grid-cols-4 gap-1.5">
        {BUSINESS_PRIMARY_NAV_GROUPS.map((group) => {
          const isCurrentGroup = activeGroup.id === group.id;
          const targetHref =
            group.id === 'more' && normalizedPath !== '/app/more'
              ? '/app/more'
              : isCurrentGroup
                ? normalizedPath
                : group.defaultPath;

          return (
            <Link
              key={group.id}
              to={targetHref}
              data-testid={`mobile-nav-tab-${group.id}`}
              aria-current={isCurrentGroup ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-2xl transition-all ${
                isCurrentGroup
                  ? 'bg-[#0057FF] text-white shadow-[0_6px_18px_-4px_rgba(0,229,255,0.45)] ring-1 ring-[#00E5FF]/50'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <div className="relative">
                {group.icon}
                {group.id === 'bookings' && pendingCount > 0 ? (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center tabular-nums ${
                      isCurrentGroup
                        ? 'bg-[#00E5FF] text-[#061138]'
                        : 'bg-[#EF4444] text-white'
                    }`}
                  >
                    {toPersianDigits(pendingCount)}
                  </span>
                ) : null}
                {group.id === 'more' && incompleteSalonStepsCount > 0 ? (
                  <span
                    className={`absolute -top-1 -right-2 w-2.5 h-2.5 rounded-full border-2 ${
                      isCurrentGroup
                        ? 'bg-[#F59E0B] border-[#0057FF]'
                        : 'bg-[#F59E0B] border-[#061138]'
                    }`}
                  />
                ) : null}
              </div>
              <span className="text-[11px] sm:text-xs font-extrabold truncate max-w-full">
                {group.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

/** نگه داشتن خروجی سازگار برای ایمپورت‌های قبلی */
export const BusinessMobileNavigation: React.FC = () => {
  return <BusinessCategorySubTabs />;
};
