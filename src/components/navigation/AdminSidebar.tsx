import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Building2,
  Users,
  FolderTree,
  Crown,
  Receipt,
  PieChart,
  MessageSquare,
  Settings,
  Menu,
  X,
  ExternalLink,
  LogOut,
  TicketPercent,
} from 'lucide-react';

import { TimetoLogo } from '../ui/TimetoLogo';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { toPersianDigits } from '../../utils/formatters';
import {
  buildAdminNavBadges,
  resolveAdminMobileActiveNav,
} from '../../utils/panelBusinessLogic';

export type AdminNavCategory =
  | 'عملیات روزانه'
  | 'مالی و رشد'
  | 'پیکربندی سامانه';

export interface AdminNavItem {
  to: string;
  label: string;
  shortLabel: string;
  category: AdminNavCategory;
  end?: boolean;
  icon: React.ReactNode;
  badgeKey?:
    | 'unreadNotificationsCount'
    | 'pendingBusinessesCount'
    | 'openSupportTicketsCount'
    | 'reportedReviewsCount'
    | 'pendingFinanceCount';
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    to: '/admin',
    label: 'نمای کلی و عملیات',
    shortLabel: 'نمای کلی',
    category: 'عملیات روزانه',
    end: true,
    icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
    badgeKey: 'unreadNotificationsCount',
  },
  {
    to: '/admin/businesses',
    label: 'کسب‌وکارها و پیام‌ها',
    shortLabel: 'کسب‌وکارها',
    category: 'عملیات روزانه',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
    badgeKey: 'pendingBusinessesCount',
  },
  {
    to: '/admin/support',
    label: 'پشتیبانی و تیکت‌ها',
    shortLabel: 'پشتیبانی',
    category: 'عملیات روزانه',
    icon: <MessageSquare className="w-4 h-4 shrink-0" />,
    badgeKey: 'openSupportTicketsCount',
  },
  {
    to: '/admin/users',
    label: 'کاربران و دیدگاه‌ها',
    shortLabel: 'کاربران',
    category: 'عملیات روزانه',
    icon: <Users className="w-4 h-4 shrink-0" />,
    badgeKey: 'reportedReviewsCount',
  },
  {
    to: '/admin/payments',
    label: 'مالی و تسویه شبا',
    shortLabel: 'مالی و تسویه',
    category: 'مالی و رشد',
    icon: <Receipt className="w-4 h-4 shrink-0" />,
    badgeKey: 'pendingFinanceCount',
  },
  {
    to: '/admin/subscriptions',
    label: 'اشتراک‌ها و تبلیغات',
    shortLabel: 'اشتراک‌ها',
    category: 'مالی و رشد',
    icon: <Crown className="w-4 h-4 shrink-0" />,
  },
  {
    to: '/admin/referrals',
    label: 'کدهای تخفیف و معرفی',
    shortLabel: 'کدهای تخفیف',
    category: 'مالی و رشد',
    icon: <TicketPercent className="w-4 h-4 shrink-0" />,
  },
  {
    to: '/admin/reports',
    label: 'گزارش‌های تحلیلی',
    shortLabel: 'گزارش‌ها',
    category: 'مالی و رشد',
    icon: <PieChart className="w-4 h-4 shrink-0" />,
  },
  {
    to: '/admin/categories',
    label: 'دسته‌بندی خدمات',
    shortLabel: 'دسته‌بندی‌ها',
    category: 'پیکربندی سامانه',
    icon: <FolderTree className="w-4 h-4 shrink-0" />,
  },
  {
    to: '/admin/settings',
    label: 'تنظیمات و پیامک',
    shortLabel: 'تنظیمات',
    category: 'پیکربندی سامانه',
    icon: <Settings className="w-4 h-4 shrink-0" />,
  },
];

const ADMIN_NAV_CATEGORIES: AdminNavCategory[] = [
  'عملیات روزانه',
  'مالی و رشد',
  'پیکربندی سامانه',
];

export const AdminSidebar: React.FC = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const {
    authUser,
    logoutUser,
    businesses,
    adminNotifications,
    supportTickets,
    reviews,
    paymentOrders,
    settlementRequests,
    adminNotificationSettings,
  } = usePrototypeData();

  const badges = buildAdminNavBadges({
    businesses,
    adminNotifications,
    supportTickets,
    reviews,
    paymentOrders,
    settlementRequests,
  });

  const activeMobileKey = resolveAdminMobileActiveNav(location.pathname);
  const activeRouteItem =
    ADMIN_NAV_ITEMS.find((item) =>
      item.end
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to)
    ) || ADMIN_NAV_ITEMS[0];

  const adminName =
    adminNotificationSettings.adminDisplayName ||
    authUser?.fullName ||
    'مدیر کل پلتفرم';
  const adminPhone =
    authUser?.phone || adminNotificationSettings.adminPhone || '09138201042';

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [drawerOpen]);

  const handleLogout = () => {
    setDrawerOpen(false);
    navigate('/', { replace: true });
    void logoutUser();
  };

  const getBadgeToneClass = (
    key: AdminNavItem['badgeKey'],
    isActive: boolean
  ) => {
    if (isActive) return 'bg-white/20 text-white';
    if (key === 'pendingBusinessesCount' || key === 'openSupportTicketsCount') {
      return 'bg-amber-400/20 text-amber-300';
    }
    if (key === 'reportedReviewsCount') {
      return 'bg-rose-500/25 text-rose-200';
    }
    return 'bg-[#0057FF]/30 text-[#7DD3FC]';
  };

  const renderGroupedNav = (onSelect?: () => void) => (
    <nav
      aria-label="بخش‌های پنل مدیریت کلان"
      className="flex-1 lg:flex-none overflow-y-auto px-3 py-3 space-y-3.5"
    >
      {ADMIN_NAV_CATEGORIES.map((category) => (
        <div key={category} className="space-y-0.5">
          <p className="px-3 pb-1 text-[11px] font-bold text-slate-400">
            {category}
          </p>
          {ADMIN_NAV_ITEMS.filter((i) => i.category === category).map(
            (item) => {
              const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onSelect}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#0057FF] text-white font-bold'
                        : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount > 0 ? (
                        <span
                          className={`min-w-[20px] h-5 px-1.5 rounded-md text-[11px] font-bold inline-flex items-center justify-center tabular-nums shrink-0 ${getBadgeToneClass(
                            item.badgeKey,
                            isActive
                          )}`}
                        >
                          {toPersianDigits(badgeCount)}
                        </span>
                      ) : null}
                    </>
                  )}
                </NavLink>
              );
            }
          )}
        </div>
      ))}
    </nav>
  );

  const renderSidebarFooter = (onSelect?: () => void) => (
    <div className="p-3.5 border-t border-white/10 space-y-2.5 shrink-0">
      <div className="px-2 space-y-0.5">
        <p className="text-xs font-bold text-white truncate">{adminName}</p>
        <p
          dir="ltr"
          className="text-[11px] font-mono text-slate-400 text-right tabular-nums"
        >
          {adminPhone}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/"
          onClick={onSelect}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          <span>وب‌سایت</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>خروج</span>
        </button>
      </div>
    </div>
  );

  const urgentSummaryParts: string[] = [];
  if (badges.pendingBusinessesCount > 0) {
    urgentSummaryParts.push(
      `${toPersianDigits(badges.pendingBusinessesCount)} سالن در انتظار`
    );
  }
  if (badges.openSupportTicketsCount > 0) {
    urgentSummaryParts.push(
      `${toPersianDigits(badges.openSupportTicketsCount)} تیکت باز`
    );
  }
  if (badges.pendingFinanceCount > 0) {
    urgentSummaryParts.push(
      `${toPersianDigits(badges.pendingFinanceCount)} مورد مالی`
    );
  }

  return (
    <>
      {/* هدر فشرده موبایل و تبلت (غیرچسبان برای حفظ فضای مطالعه و رعایت سقف ۱۵٪ چسبان) */}
      <header className="lg:hidden bg-[#061138] text-white h-[54px] px-3.5 flex items-center justify-between gap-3 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to="/admin" className="shrink-0">
            <TimetoLogo size="sm" theme="dark" />
          </Link>
          <span aria-hidden="true" className="text-slate-600 text-xs">
            /
          </span>
          <span className="text-xs font-bold text-slate-200 truncate">
            {activeRouteItem.shortLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          aria-expanded={drawerOpen}
          aria-label="باز کردن منوی مدیریت"
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {drawerOpen ? (
            <X className="w-4 h-4 shrink-0" />
          ) : (
            <Menu className="w-4 h-4 shrink-0" />
          )}
          <span>منو</span>
          {badges.totalUrgentCount > 0 ? (
            <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-amber-400 text-[#061138] text-[10px] font-black inline-flex items-center justify-center tabular-nums">
              {toPersianDigits(badges.totalUrgentCount)}
            </span>
          ) : null}
        </button>
      </header>

      {/* کشوی همبرگری کشویی سمت راست (موبایل و تبلت) */}
      {drawerOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              data-testid="admin-mobile-drawer-backdrop"
              className="fixed inset-0 z-50 lg:hidden flex justify-start bg-[#061138]/60 backdrop-blur-xs"
              onClick={(e) => {
                if (e.target === e.currentTarget) setDrawerOpen(false);
              }}
            >
              <aside
                role="dialog"
                aria-modal="true"
                aria-label="منوی کشویی مدیریت کلان"
                data-testid="admin-mobile-drawer"
                className="w-[292px] max-w-[85vw] h-full bg-[#061138] text-white border-l border-white/10 shadow-2xl flex flex-col"
              >
                <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
                  <TimetoLogo
                    size="sm"
                    theme="dark"
                    subtitle="مدیریت کلان سامانه"
                  />
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="بستن منوی مدیریت"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {urgentSummaryParts.length > 0 ? (
                  <div className="px-4 py-2.5 bg-amber-400/10 border-b border-white/10 text-[11px] font-semibold text-amber-200 tabular-nums">
                    {urgentSummaryParts.join(' · ')}
                  </div>
                ) : null}

                {renderGroupedNav(() => setDrawerOpen(false))}
                {renderSidebarFooter(() => setDrawerOpen(false))}
              </aside>
            </div>,
            document.body
          )
        : null}

      {/* نوار چسبان پایین صفحه در موبایل و تبلت (دسترسی ۱-لمسی به ۴ بخش اصلی + منوی کامل) */}
      <nav
        aria-label="ناوبری پایین پنل مدیریت"
        data-testid="admin-mobile-bottom-nav"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-[#061138]/96 backdrop-blur-lg border-t border-white/10 px-1.5 pt-1.5 pb-[max(0.35rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1">
          {[
            {
              key: 'dashboard' as const,
              to: '/admin',
              label: 'پیشخوان',
              icon: <ShieldCheck className="w-4 h-4" />,
              badge: 0,
            },
            {
              key: 'businesses' as const,
              to: '/admin/businesses',
              label: 'کسب‌وکارها',
              icon: <Building2 className="w-4 h-4" />,
              badge: badges.pendingBusinessesCount,
            },
            {
              key: 'payments' as const,
              to: '/admin/payments',
              label: 'مالی',
              icon: <Receipt className="w-4 h-4" />,
              badge: badges.pendingFinanceCount,
            },
            {
              key: 'support' as const,
              to: '/admin/support',
              label: 'پشتیبانی',
              icon: <MessageSquare className="w-4 h-4" />,
              badge: badges.openSupportTicketsCount,
            },
          ].map((item) => {
            const isActive = activeMobileKey === item.key && !drawerOpen;
            return (
              <Link
                key={item.key}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] px-1 py-1 rounded-xl transition-colors ${
                  isActive
                    ? 'bg-[#0057FF] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  {item.icon}
                  {item.badge > 0 ? (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-amber-400 text-[#061138] text-[9px] font-black inline-flex items-center justify-center tabular-nums">
                      {toPersianDigits(item.badge)}
                    </span>
                  ) : null}
                </span>
                <span className="text-[10px] font-bold truncate max-w-full whitespace-nowrap">
                  {item.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-label="سایر بخش‌های مدیریت"
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] px-1 py-1 rounded-xl transition-colors cursor-pointer ${
              drawerOpen || activeMobileKey === 'more'
                ? 'bg-[#0057FF] text-white'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              {drawerOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
              {badges.moreDrawerAlertCount > 0 ? (
                <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black inline-flex items-center justify-center tabular-nums">
                  {toPersianDigits(badges.moreDrawerAlertCount)}
                </span>
              ) : null}
            </span>
            <span className="text-[10px] font-bold whitespace-nowrap">
              بیشتر
            </span>
          </button>
        </div>
      </nav>

      {/* سایدبار حرفه‌ای چسبان سمت راست ویژه دسکتاپ */}
      <aside
        aria-label="منوی پنل مدیریت پلتفرم"
        data-testid="admin-desktop-sidebar"
        className="hidden lg:flex lg:flex-col w-[264px] shrink-0 bg-[#061138] text-white border-l border-slate-800/80 lg:sticky lg:top-0 lg:h-screen"
      >
        <div className="px-5 py-4 border-b border-white/10 shrink-0">
          <Link to="/admin" className="block">
            <TimetoLogo
              size="sm"
              theme="dark"
              subtitle="مدیریت کلان سامانه"
            />
          </Link>
        </div>

        {renderGroupedNav()}
        {renderSidebarFooter()}
      </aside>
    </>
  );
};
