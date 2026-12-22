import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Scissors,
  Users,
  UserCircle2,
  Image,
  Store,
  Clock,
  Megaphone,
  BarChart3,
  CreditCard,
  Settings,
  ExternalLink,
  GraduationCap,
  Plus,
  Lock,
  Ban,
  Wand2,
  LogOut,
  Tag,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { TimetoLogo } from '../ui/TimetoLogo';
import { isWorkshopsAddonActive } from '../../utils/workshopLogic';
import {
  isStaffOnlyForBusiness,
  STAFF_ALLOWED_BUSINESS_PATHS,
} from '../../utils/businessResolution';
import { computeBusinessProfileCompletion } from '../business/BusinessProfileCompletionWidget';

export interface BusinessSidebarItem {
  to: string;
  label: string;
  end?: boolean;
  icon: React.ReactNode;
  group: string;
}

export const BUSINESS_NAV_ITEMS: BusinessSidebarItem[] = [
  // ۱. فعالیت روزانه
  {
    to: '/app',
    label: 'پیشخوان روزانه',
    end: true,
    icon: <LayoutDashboard className="w-4 h-4" />,
    group: 'فعالیت روزانه',
  },
  {
    to: '/app/calendar',
    label: 'تقویم نوبت‌ها',
    icon: <CalendarDays className="w-4 h-4" />,
    group: 'فعالیت روزانه',
  },
  {
    to: '/app/appointments',
    label: 'رزروها',
    icon: <ClipboardList className="w-4 h-4" />,
    group: 'فعالیت روزانه',
  },
  // ۲. کسب‌وکار
  {
    to: '/app/services',
    label: 'خدمات و تعرفه‌ها',
    icon: <Scissors className="w-4 h-4" />,
    group: 'کسب‌وکار',
  },
  {
    to: '/app/staff',
    label: 'متخصصان',
    icon: <Users className="w-4 h-4" />,
    group: 'کسب‌وکار',
  },
  {
    to: '/app/working-hours',
    label: 'ساعات کاری',
    icon: <Clock className="w-4 h-4" />,
    group: 'کسب‌وکار',
  },
  {
    to: '/app/time-blocker',
    label: 'بستن ساعت',
    icon: <Ban className="w-4 h-4" />,
    group: 'کسب‌وکار',
  },
  {
    to: '/app/gallery',
    label: 'نمونه‌کارها',
    icon: <Image className="w-4 h-4" />,
    group: 'کسب‌وکار',
  },
  // ۳. مشتریان
  {
    to: '/app/customers',
    label: 'پرونده و سوابق',
    icon: <UserCircle2 className="w-4 h-4" />,
    group: 'مشتریان',
  },
  {
    to: '/app/discounts',
    label: 'کدهای تخفیف',
    icon: <Tag className="w-4 h-4" />,
    group: 'مشتریان',
  },
  {
    to: '/app/sms',
    label: 'پیامک‌ها و اعلان‌ها',
    icon: <MessageSquare className="w-4 h-4" />,
    group: 'مشتریان',
  },
  {
    to: '/app/campaigns',
    label: 'کمپین‌های تخفیف',
    icon: <Megaphone className="w-4 h-4" />,
    group: 'مشتریان',
  },
  {
    to: '/app/story-maker',
    label: 'استوری‌ساز اینستاگرام',
    icon: <Wand2 className="w-4 h-4" />,
    group: 'مشتریان',
  },
  // ۴. مالی
  {
    to: '/app/analytics',
    label: 'گزارش‌ها و درآمد',
    icon: <BarChart3 className="w-4 h-4" />,
    group: 'مالی',
  },
  {
    to: '/app/subscription',
    label: 'شبا، بیعانه و تسویه',
    icon: <CreditCard className="w-4 h-4" />,
    group: 'مالی',
  },
  // ۵. تنظیمات
  {
    to: '/app/profile',
    label: 'اطلاعات سالن',
    icon: <Store className="w-4 h-4" />,
    group: 'تنظیمات',
  },
  {
    to: '/app/settings',
    label: 'قوانین و تنظیمات رزرو',
    icon: <Settings className="w-4 h-4" />,
    group: 'تنظیمات',
  },
  {
    to: '/app/sponsored',
    label: 'تبلیغات و جایگاه ویژه',
    icon: <Sparkles className="w-4 h-4" />,
    group: 'تنظیمات',
  },
  {
    to: '/app/workshops',
    label: 'دوره‌ها و ورکشاپ‌ها',
    icon: <GraduationCap className="w-4 h-4" />,
    group: 'تنظیمات',
  },
];

export const BUSINESS_NAV_GROUPS = [
  'فعالیت روزانه',
  'کسب‌وکار',
  'مشتریان',
  'مالی',
  'تنظیمات',
];

export const BusinessSidebar: React.FC = () => {
  const navigate = useNavigate();
  const {
    isLoadingInitialData,
    authUser,
    currentBusiness,
    services,
    specialists,
    affiliations,
    gallery,
    plans,
    logoutUser,
  } = usePrototypeData();
  const isWaitingForBusiness = isLoadingInitialData && !currentBusiness;
  const isStaffOnly = isStaffOnlyForBusiness(authUser, currentBusiness);
  const incompleteRoutePaths = React.useMemo(() => {
    if (isStaffOnly || !currentBusiness) return new Set<string>();
    const summary = computeBusinessProfileCompletion({
      business: currentBusiness,
      services,
      specialists,
      affiliations,
      gallery,
      plans,
    });
    return new Set(summary.incompleteSteps.map((s) => s.routePath));
  }, [isStaffOnly, currentBusiness, services, specialists, affiliations, gallery, plans]);
  const visibleNavItems = isStaffOnly
    ? BUSINESS_NAV_ITEMS.filter((i) => STAFF_ALLOWED_BUSINESS_PATHS.has(i.to))
    : BUSINESS_NAV_ITEMS;
  const visibleNavGroups = BUSINESS_NAV_GROUPS.filter((g) =>
    visibleNavItems.some((i) => i.group === g)
  );
  const businessName = currentBusiness?.name || (isStaffOnly ? 'میز کار متخصص' : 'پنل مدیریت کسب‌وکار');
  const businessSlug = currentBusiness?.slug || '';
  const workshopsActive = isWorkshopsAddonActive(currentBusiness);

  return (
    <aside
      aria-label="منوی پنل کسب‌وکار"
      className="hidden lg:flex lg:flex-col w-[264px] shrink-0 bg-white dark:bg-slate-900 border-l border-[#CBD5E1] dark:border-slate-800 min-h-screen transition-colors"
    >
      {/* هدر برند سایدبار */}
      <div className="p-5 border-b border-[#CBD5E1] dark:border-slate-800 bg-[#061138] text-white">
        <div className="flex items-center justify-between gap-2">
          <Link to="/intro" className="min-w-0">
            <TimetoLogo
              size="sm"
              theme="dark"
              subtitle={isStaffOnly ? 'میز کار متخصص' : 'پنل مدیریت سالن'}
            />
          </Link>
          {isWaitingForBusiness ? (
            <span className="h-5 w-14 rounded-full bg-white/15 animate-pulse shrink-0" />
          ) : (
            <span className="whitespace-nowrap shrink-0 text-[10px] font-bold text-[#10B981] bg-[#10B981]/15 px-2.5 py-0.5 rounded-full border border-[#10B981]/40">
              فعال
            </span>
          )}
        </div>

        <div className="mt-4 p-3 rounded-2xl bg-white/10 border border-white/15">
          {isWaitingForBusiness ? (
            <div className="space-y-2 animate-pulse" aria-label="در حال بارگذاری اطلاعات سالن">
              <div className="h-3.5 w-32 rounded bg-white/25" />
              <div className="h-3 w-24 rounded bg-white/15" />
            </div>
          ) : (
            <>
              <p className="text-xs font-extrabold text-white truncate">
                {businessName}
              </p>
              {businessSlug ? (
                <Link
                  to={`/me/book/${businessSlug}`}
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#00E5FF] hover:text-white transition-colors"
                >
                  <span>مشاهده ویترین آنلاین</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* آیتم‌های ناوبری کامل پیشخوان (از همان ابتدا بدون قفل در دسترس) */}
      <nav className="flex-1 p-3.5 space-y-4 overflow-y-auto">
        {visibleNavGroups.map((groupName) => {
          const groupItems = visibleNavItems.filter(
            (i) => i.group === groupName
          );
          return (
            <div key={groupName} className="space-y-1">
              <p className="px-3 text-[11px] font-extrabold text-[#334155] dark:text-slate-400">
                {groupName}
              </p>
              {groupItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs transition-all ${
                      isActive
                        ? 'bg-[#E0ECFF] dark:bg-[#0057FF]/20 text-[#0057FF] dark:text-[#38BDF8] font-extrabold border-r-4 border-[#0057FF] dark:border-[#38BDF8] shadow-2xs'
                        : 'text-[#334155] dark:text-slate-300 font-semibold hover:bg-[#F3F6FC] dark:hover:bg-slate-800 hover:text-[#061138] dark:hover:text-white'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {incompleteRoutePaths.has(item.to) ? (
                    <span
                      title="نیازمند تکمیل برای نمایش عمومی پروفایل"
                      aria-label="نیازمند تکمیل"
                      className="relative flex h-2.5 w-2.5 shrink-0"
                    >
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-80" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#DC2626]" />
                    </span>
                  ) : item.to === '/app/workshops' && !workshopsActive ? (
                    <span className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-500 dark:text-slate-400">
                      <Lock className="w-2.5 h-2.5" />
                      <span>افزونه</span>
                    </span>
                  ) : null}
                </NavLink>
              ))}
            </div>
          );
        })}
      </nav>

      {/* دکمه‌های اقدام سریع و خروج از پیشخوان در پایین سایدبار */}
      <div className="p-4 border-t border-[#CBD5E1] dark:border-slate-800 bg-[#F3F6FC] dark:bg-slate-950/70 space-y-2 transition-colors">
        {!isStaffOnly ? (
          <Link
            to="/app/customers?add=1"
            className="w-full py-2 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>ثبت دستی / گروهی مشتری</span>
          </Link>
        ) : null}
        <Link
          to="/app/calendar"
          className="w-full py-2.5 px-3.5 rounded-full bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-[0_6px_16px_-4px_rgba(0,87,255,0.38)]"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت نوبت و تقویم</span>
        </Link>
        <Link
          to="/me"
          data-testid="business-sidebar-switch-customer"
          className="w-full py-2 px-3.5 rounded-full bg-white dark:bg-slate-900 hover:bg-[#E0ECFF] dark:hover:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[#061138] dark:text-slate-100 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
        >
          <UserCircle2 className="w-3.5 h-3.5 text-[#0057FF]" />
          <span>بخش مشتریان و رزرو نوبت</span>
        </Link>
        <Link
          to="/intro"
          className="w-full py-2 px-3.5 rounded-full bg-white dark:bg-slate-900 hover:bg-[#E0ECFF] dark:hover:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[#0057FF] dark:text-[#38BDF8] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>بازگشت به صفحه اصلی سایت</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            navigate('/', { replace: true });
            void logoutUser();
          }}
          className="w-full py-2 px-3.5 rounded-full bg-white dark:bg-slate-900 hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 border border-[#CBD5E1] dark:border-slate-700 hover:border-[#EF4444]/40 dark:hover:border-red-800/70 text-[#DC2626] dark:text-red-400 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>خروج از حساب کاربری</span>
        </button>
      </div>
    </aside>
  );
};
