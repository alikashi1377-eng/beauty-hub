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
  GraduationCap,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Scissors,
  Settings,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { toPersianDigits } from '../../utils/formatters';
import {
  FREE_TRIAL_BOOKING_QUOTA,
  resolveBusinessSubscriptionQuotaStatus,
} from '../../utils/financialEngine';
import { AppointmentStatus } from '../../types';
import { ThemeToggleIconButton } from '../ui/ThemeToggleIconButton';
import { isStaffOnlyForBusiness } from '../../utils/businessResolution';

export interface BusinessSubTabItem {
  to: string;
  label: string;
  shortDesc?: string;
  end?: boolean;
  icon: React.ReactNode;
}

export interface BusinessPrimaryNavGroup {
  id: 'dashboard' | 'bookings' | 'services' | 'customers' | 'more';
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
    title: 'ساعات کاری',
  },
  '/app/time-blocker': {
    category: 'ویترین و خدمات',
    title: 'بستن ساعت و مرخصی سریع',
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
    title: 'ارسال پیامک مشتریان',
  },
  '/app/discounts': {
    category: 'بازاریابی و مشتریان',
    title: 'کدهای تخفیف خدمات',
  },
  '/app/sms': {
    category: 'بازاریابی و مشتریان',
    title: 'پیامک‌ها و اعلان‌ها',
  },
  '/app/campaigns': {
    category: 'بازاریابی و مشتریان',
    title: 'کمپین‌های تخفیف',
  },
  '/app/sponsored': {
    category: 'تبلیغات و رشد',
    title: 'تبلیغات و جایگاه ویژه',
  },
  '/app/story-maker': {
    category: 'بازاریابی و مشتریان',
    title: 'استوری‌ساز اینستاگرام',
  },
  '/app/workshops': {
    category: 'افزونه‌های تخصصی',
    title: 'دوره‌ها و ورکشاپ‌های آموزشی',
  },
  '/app/customers': {
    category: 'مشتریان',
    title: 'مدیریت مشتریان',
  },
  '/app/settings': {
    category: 'رزرو و زمان‌بندی',
    title: 'قوانین و تنظیمات رزرو',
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
    label: 'رزروها',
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
    id: 'services',
    label: 'خدمات',
    defaultPath: '/app/services',
    matchPaths: ['/app/services'],
    icon: <Scissors className="w-5 h-5" />,
    subTabs: [],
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
      '/app/staff',
      '/app/working-hours',
      '/app/time-blocker',
      '/app/gallery',
      '/app/profile',
      '/app/marketing',
      '/app/discounts',
      '/app/sms',
      '/app/campaigns',
      '/app/sponsored',
      '/app/story-maker',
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
 * نمایش سربرگ و منوی نواری پایین فقط در تب‌های پیشخوان، رزروها، صفحه اول خدمات و تب تنظیمات
 */
export function shouldShowBusinessShellChrome(
  pathname: string,
  isBusinessServicesOverview: boolean
): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/app';
  if (
    normalized === '/app' ||
    normalized === '/app/appointments' ||
    normalized === '/app/calendar' ||
    normalized === '/app/more'
  ) {
    return true;
  }
  if (normalized === '/app/services') {
    return isBusinessServicesOverview;
  }
  return false;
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
    const url = `${window.location.origin}/me/book/${businessSlug}`;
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
    navigate('/', { replace: true });
    void logoutUser();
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
                className={`w-full max-w-[332px] max-h-[calc(100dvh-76px)] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#E6E0F5] dark:border-slate-800 shadow-[0_24px_60px_-15px_rgba(30,27,46,0.34)] p-3.5 space-y-2.5 text-right origin-top-right transition-all duration-200 ease-out ${
                  animPhase === 'open'
                    ? 'translate-x-0 translate-y-0 opacity-100 scale-100'
                    : animPhase === 'closing'
                      ? '-translate-x-8 translate-y-0 opacity-0 scale-98'
                      : 'translate-x-4 -translate-y-2 opacity-0 scale-95'
                }`}
              >
                {/* هدر نام سالن (راست) و دکمه بستن (چپ) */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#FAF8FF] dark:bg-slate-800 border border-[#E6E0F5] dark:border-slate-700">
                  <p className="text-xs sm:text-sm font-black text-[#061138] dark:text-white truncate">
                    {salonName}
                  </p>
                  <button
                    type="button"
                    onClick={closeMenu}
                    aria-label="بستن منوی پروفایل"
                    className="w-7 h-7 rounded-full hover:bg-[#EDE9FE] dark:hover:bg-slate-700 text-[#475569] dark:text-slate-300 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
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
                          ? `هدیه شروع (${toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت · ${toPersianDigits(quotaStatus.freeTrialDaysLimit)} روز)`
                          : quotaStatus.planTitle}
                      </span>
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#061138] tabular-nums">
                      <span>نوبت و مهلت باقی‌مانده</span>
                      <span
                        className={
                          quotaStatus.isQuotaExhausted
                            ? 'text-[#DC2626] font-black'
                            : 'font-black'
                        }
                      >
                        {toPersianDigits(quotaStatus.remainingBookingsCount)} از{' '}
                        {toPersianDigits(quotaStatus.quotaLimit)}
                        {quotaStatus.isFreeTrial
                          ? quotaStatus.isTrialStarted
                            ? ` · ${toPersianDigits(quotaStatus.trialDaysRemaining)} از ${toPersianDigits(quotaStatus.freeTrialDaysLimit)} روز`
                            : ' · شروع پس از تکمیل'
                          : ''}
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

                  {quotaStatus.isQuotaExhausted ? (
                    <p className="text-[10px] font-extrabold text-[#B91C1C]">
                      {quotaStatus.trialEndReason === 'TIME_EXPIRED'
                        ? 'مهلت ۷ روزه به پایان رسید؛ ثبت نوبت جدید متوقف است.'
                        : 'سهمیه هدیه تکمیل شد؛ ثبت نوبت جدید متوقف است.'}
                    </p>
                  ) : null}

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
                    to={`/me/book/${businessSlug}`}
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
                    to="/app/workshops"
                    onClick={closeMenu}
                    data-testid="business-mobile-drawer-workshops"
                    className="flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold text-[#061138] hover:bg-[#F3F6FC] transition-colors"
                  >
                    <GraduationCap className="w-4 h-4 text-[#0057FF]" />
                    <span>دوره‌ها و ورکشاپ‌های آموزشی</span>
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
                    to="/me"
                    onClick={closeMenu}
                    data-testid="business-mobile-switch-customer"
                    className="flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-extrabold text-[#061138] bg-[#EEF6FF] hover:bg-[#E0ECFF] transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-[#0057FF]" />
                    <span>بخش مشتریان و رزرو نوبت</span>
                  </Link>

                  <Link
                    to="/intro"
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
  const navigate = useNavigate();
  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/app';
  const activeGroup = resolveActiveBusinessGroup(normalizedPath);

  const handleBackToPreviousSection = (
    e: React.MouseEvent<HTMLAnchorElement>
  ) => {
    if (
      typeof window !== 'undefined' &&
      ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0
    ) {
      e.preventDefault();
      navigate(-1);
    }
  };

  // نوار بازگشت مینیمال برای زیرصفحه‌های داخل بخش «تنظیمات و مدیریت» در موبایل
  // صفحه استوری‌ساز هدر کپسولی مرحله‌ای اختصاصی خود را دارد؛ پس هدر تکراری بالا را نمایش نمی‌دهیم
  if (
    normalizedPath === '/app/story-maker' ||
    normalizedPath.startsWith('/app/story-maker/')
  ) {
    return null;
  }

  if (
    (activeGroup.id === 'more' && normalizedPath !== '/app/more') ||
    normalizedPath === '/app/customers'
  ) {
    let meta = SETTINGS_HUB_SUBPAGE_META[normalizedPath];
    if (normalizedPath === '/app/marketing') {
      const tab = new URLSearchParams(location.search).get('tab')?.toLowerCase();
      if (tab === 'discounts') {
        meta = SETTINGS_HUB_SUBPAGE_META['/app/discounts'];
      } else if (tab === 'campaigns') {
        meta = SETTINGS_HUB_SUBPAGE_META['/app/campaigns'];
      } else if (tab === 'sponsored') {
        meta = SETTINGS_HUB_SUBPAGE_META['/app/sponsored'];
      } else {
        meta = SETTINGS_HUB_SUBPAGE_META['/app/sms'];
      }
    }
    return (
      <div
        data-testid="mobile-settings-subpage-backbar"
        aria-label="سربرگ صفحه"
        className="px-3.5 sm:px-6 pt-3 pb-1 relative md:sticky md:top-0 z-10 lg:hidden"
      >
        <div className="max-w-[680px] mx-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-full border border-[#E8EEF6] dark:border-slate-800 shadow-[0_6px_20px_-14px_rgba(6,17,56,0.1)] px-3 py-1.5 flex items-center justify-between gap-2 transition-colors">
          <Link
            to="/app"
            onClick={handleBackToPreviousSection}
            aria-label="بازگشت به بخش قبل"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#475569] dark:text-slate-300 hover:bg-[#F3F6FC] dark:hover:bg-slate-800 hover:text-[#061138] dark:hover:text-white active:bg-[#E0ECFF] transition-colors shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </Link>
          <span className="text-sm font-black text-[#061138] dark:text-white truncate">
            {meta?.title || 'تنظیمات'}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {normalizedPath === '/app/settings' ? (
              <ThemeToggleIconButton testId="business-settings-mobile-theme-toggle" />
            ) : null}
            <Link
              to="/app"
              aria-label="بازگشت به پیشخوان"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#94A3B8] dark:text-slate-400 hover:bg-[#F3F6FC] dark:hover:bg-slate-800 hover:text-[#061138] dark:hover:text-white transition-colors shrink-0"
            >
              <Home className="w-4 h-4" />
            </Link>
          </div>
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
      className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-slate-800 px-3.5 sm:px-6 py-2 relative md:sticky md:top-[61px] z-10 lg:hidden transition-colors"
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
                  : 'bg-[#F3F6FC] dark:bg-slate-800 text-[#334155] dark:text-slate-200 border border-[#CBD5E1] dark:border-slate-700 hover:bg-[#E0ECFF] dark:hover:bg-slate-700 hover:text-[#0057FF] dark:hover:text-[#38BDF8]'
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
 * ۴ تب اصلی در موبایل: پیشخوان، رزروها، خدمات و تنظیمات — هم‌رنگ برند تایم‌تو با انیمیشن اسلاید نرم
 */
export const BusinessStickyBottomNav: React.FC = () => {
  const location = useLocation();
  const { authUser, currentBusiness, appointments, isBusinessServicesOverview } =
    usePrototypeData();

  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/app';
  if (
    !shouldShowBusinessShellChrome(normalizedPath, isBusinessServicesOverview)
  ) {
    return null;
  }

  const isStaffOnly = isStaffOnlyForBusiness(authUser, currentBusiness);
  const activeGroup = resolveActiveBusinessGroup(normalizedPath);

  const pendingCount = appointments.filter(
    (a) => a.status === AppointmentStatus.Pending
  ).length;

  const dockGroups: BusinessPrimaryNavGroup[] = isStaffOnly
    ? [
        BUSINESS_PRIMARY_NAV_GROUPS.find((g) => g.id === 'dashboard')!,
        BUSINESS_PRIMARY_NAV_GROUPS.find((g) => g.id === 'bookings')!,
        {
          id: 'services',
          label: 'بستن ساعت',
          defaultPath: '/app/time-blocker',
          matchPaths: ['/app/time-blocker'],
          icon: <CalendarDays className="w-5 h-5" />,
          subTabs: [],
        },
        {
          id: 'customers',
          label: 'مشتریان',
          defaultPath: '/app/customers',
          matchPaths: ['/app/customers'],
          icon: <Users className="w-5 h-5" />,
          subTabs: [],
        },
      ]
    : [
        BUSINESS_PRIMARY_NAV_GROUPS.find((g) => g.id === 'dashboard')!,
        BUSINESS_PRIMARY_NAV_GROUPS.find((g) => g.id === 'bookings')!,
        BUSINESS_PRIMARY_NAV_GROUPS.find((g) => g.id === 'services')!,
        BUSINESS_PRIMARY_NAV_GROUPS.find((g) => g.id === 'more')!,
      ];

  const activeIndex = Math.max(
    0,
    isStaffOnly
      ? dockGroups.findIndex((g) =>
          g.id === 'dashboard'
            ? normalizedPath === '/app'
            : g.matchPaths.some((p) => normalizedPath.startsWith(p))
        )
      : dockGroups.findIndex((g) => g.id === activeGroup.id)
  );

  const renderGroupItem = (group: BusinessPrimaryNavGroup) => {
    const isCurrentGroup = isStaffOnly
      ? group.id === 'dashboard'
        ? normalizedPath === '/app'
        : group.matchPaths.some((p) => normalizedPath.startsWith(p))
      : activeGroup.id === group.id;
    const targetHref =
      !isStaffOnly && group.id === 'more' && normalizedPath !== '/app/more'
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
        className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 min-h-[44px] rounded-xl transition-colors duration-200 ${
          isCurrentGroup
            ? 'text-white'
            : 'text-[#475569] dark:text-slate-400 hover:text-[#061138] dark:hover:text-white'
        }`}
      >
        <div
          className={`relative transition-transform duration-300 ease-out ${
            isCurrentGroup ? 'scale-105 -translate-y-0.5' : 'scale-100'
          }`}
        >
          {group.icon}
          {group.id === 'bookings' && pendingCount > 0 ? (
            <span
              className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center tabular-nums transition-colors ${
                isCurrentGroup
                  ? 'bg-[#00E5FF] text-[#061138]'
                  : 'bg-[#EF4444] text-white'
              }`}
            >
              {toPersianDigits(pendingCount)}
            </span>
          ) : null}
        </div>
        <span className="text-[10px] sm:text-[11px] font-extrabold truncate max-w-full">
          {group.label}
        </span>
      </Link>
    );
  };

  return (
    <nav
      data-testid="business-sticky-bottom-nav"
      aria-label="منوی چسبان پایین پنل کسب‌وکار"
      className="fixed bottom-2.5 inset-x-3 z-30 lg:hidden bg-white/85 dark:bg-slate-900/90 backdrop-blur-2xl rounded-2xl border border-[#BFDBFE]/90 dark:border-slate-700/80 shadow-[0_14px_34px_-10px_rgba(6,17,56,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.65)] px-2 py-1.5 transition-colors"
    >
      <div
        dir="rtl"
        className="relative max-w-[680px] mx-auto grid grid-cols-4 items-center"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/4 px-0.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: `translate3d(${-activeIndex * 100}%, 0, 0)`,
          }}
        >
          <div className="w-full h-full rounded-xl bg-gradient-to-tr from-[#061138] via-[#0B1E5B] to-[#0057FF] shadow-[0_6px_16px_-4px_rgba(0,87,255,0.48)]" />
        </div>

        {renderGroupItem(dockGroups[0])}
        {renderGroupItem(dockGroups[1])}
        {renderGroupItem(dockGroups[2])}
        {renderGroupItem(dockGroups[3])}
      </div>
    </nav>
  );
};

/** نگه داشتن خروجی سازگار برای ایمپورت‌های قبلی */
export const BusinessMobileNavigation: React.FC = () => {
  return <BusinessCategorySubTabs />;
};
