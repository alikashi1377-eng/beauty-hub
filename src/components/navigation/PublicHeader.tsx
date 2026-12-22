import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  Heart,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { TimetoLogo } from '../ui/TimetoLogo';
import { TIMETO_EASE_OUT } from '../ui/MotionPrimitives';
import { PWAProfileInstallRow } from '../ui/PWAInstallPrompt';
import { toPersianDigits } from '../../utils/formatters';
import { canCustomerUpgradeToBusiness } from '../../utils/panelBusinessLogic';
import { BusinessType } from '../../types';

export const PublicHeader: React.FC = () => {
  const navigate = useNavigate();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const {
    authUser,
    ownedBusinessId,
    favoriteBusinessIds,
    favoriteSpecialistIds,
    adminNotifications,
    openAuthModal,
    logoutUser,
    businesses,
  } = usePrototypeData();

  const totalFavs = favoriteBusinessIds.length + favoriteSpecialistIds.length;
  const cleanUserPhone = (authUser?.phone || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\D/g, '');
  const matchedRegisteredBusiness = cleanUserPhone
    ? businesses.find((b) => {
        if (b.isSampleShowcase || /^biz-[1-8]$/.test(b.id)) return false;
        const bPhone = String(b.ownerPhone || b.phoneDisplay || '')
          .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
          .replace(/\D/g, '');
        return bPhone === cleanUserPhone;
      })
    : undefined;
  const ownedBusiness =
    (ownedBusinessId
      ? businesses.find((b) => b.id === ownedBusinessId)
      : undefined) || matchedRegisteredBusiness;

  const hasRegisteredSalonForPhone = Boolean(matchedRegisteredBusiness);
  const isBusinessOwner =
    Boolean(ownedBusinessId) ||
    Boolean(authUser?.roles?.includes('BUSINESS_OWNER')) ||
    Boolean(authUser?.businessMemberships?.length) ||
    hasRegisteredSalonForPhone;
  const isIndependentSpecialist =
    ownedBusiness?.type === BusinessType.IndependentSpecialist;
  const isLoggedInCustomerOnly = Boolean(authUser && !isBusinessOwner);
  const isPlatformAdmin = Boolean(
    authUser?.isPlatformAdmin && authUser?.roles?.includes('PLATFORM_ADMIN')
  );
  const unreadAdminCount = isPlatformAdmin
    ? adminNotifications.filter((n) => !n.isRead).length
    : 0;

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [profileMenuOpen]);

  const navItems = [
    { to: '/me?cat=all', label: 'سالن‌ها', requiresAuth: false },
    { to: '/me', label: 'دسته‌بندی‌ها', requiresAuth: false },
    { to: '/me/appointments', label: 'نوبت‌های من', requiresAuth: true },
    ...(!isLoggedInCustomerOnly
      ? [{ to: '/pricing', label: 'ویژه سالن‌داران', requiresAuth: false }]
      : []),
    { to: '/help', label: 'پشتیبانی', requiresAuth: false },
  ];

  const userInitial =
    authUser?.fullName?.trim()?.charAt(0) ||
    (isPlatformAdmin ? 'م' : isBusinessOwner ? 'س' : 'ک');

  const roleBadgeLabel = isPlatformAdmin
    ? 'مدیر کل پلتفرم'
    : isBusinessOwner
      ? isIndependentSpecialist
        ? 'متخصص مستقل'
        : 'مدیر سالن زیبایی'
      : 'مشتری تایم تو';

  const businessPanelTitle = isIndependentSpecialist
    ? 'پنل مدیریت متخصص'
    : 'پنل مدیریت سالن';

  const businessPanelSubtitle = ownedBusiness?.name
    ? `${ownedBusiness.name} · تقویم و نوبت مشتریان`
    : 'تقویم، نوبت‌های مشتریان و خدمات';

  return (
    <header className="bg-[#061138] text-white border-b border-[#1E293B] relative md:sticky md:top-0 z-30 shadow-[0_4px_20px_-6px_rgba(6,17,56,0.45)] pt-safe-top">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 lg:px-12 xl:px-16 py-2.5 sm:py-3">
        {/* بخش پروفایل کاربری در سمت راست برای دسترسی راحت‌تر کاربران راست‌دست */}
        <div
          ref={menuContainerRef}
          className="relative flex items-center gap-1.5 sm:gap-2 shrink-0"
        >
          {/* دکمه یکپارچه پروفایل کاربری (موبایل و دسکتاپ) */}
          {authUser ? (
            <button
              type="button"
              id="public-header-profile-trigger"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-expanded={profileMenuOpen}
              aria-label="باز کردن منوی حساب و پنل مدیریت"
              className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 transition-all cursor-pointer"
            >
              <span className="relative w-8 h-8 rounded-full bg-gradient-to-tr from-[#0057FF] to-[#00E5FF] text-[#061138] font-black text-xs inline-flex items-center justify-center shadow-inner shrink-0">
                {userInitial}
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#061138]" />
                {unreadAdminCount > 0 ? (
                  <span className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full bg-[#EF4444] text-[9px] text-white font-extrabold flex items-center justify-center">
                    {toPersianDigits(unreadAdminCount)}
                  </span>
                ) : null}
              </span>
              <span className="text-xs font-extrabold text-white max-w-[105px] sm:max-w-[130px] truncate">
                {authUser.fullName || 'حساب من'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-300 shrink-0 transition-transform duration-200 ${
                  profileMenuOpen ? 'rotate-180 text-[#00E5FF]' : ''
                }`}
              />
            </button>
          ) : (
            <button
              type="button"
              id="public-header-profile-trigger"
              onClick={() => navigate('/login')}
              aria-label="ورود یا ثبت‌نام حساب کاربری"
              className="inline-flex items-center gap-1.5 sm:gap-2 pl-2.5 pr-1 sm:pl-3 sm:pr-1.5 py-1 rounded-full bg-white/10 hover:bg-white/18 border border-[#00E5FF]/35 transition-all cursor-pointer shrink-0"
            >
              <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#0057FF]/30 border border-[#00E5FF]/40 text-[#00E5FF] inline-flex items-center justify-center shrink-0">
                <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
              <span className="text-[11px] sm:text-xs font-extrabold text-white whitespace-nowrap">
                ورود / ثبت‌نام
              </span>
            </button>
          )}

          {isPlatformAdmin ? (
            <Link
              to="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold text-[#061138] bg-[#00E5FF] rounded-full hover:opacity-95 transition-all whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>پنل مدیریت کلان</span>
              {unreadAdminCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold tabular-nums">
                  {toPersianDigits(unreadAdminCount)}
                </span>
              ) : null}
            </Link>
          ) : null}

          {!isBusinessOwner && !isPlatformAdmin && !isLoggedInCustomerOnly ? (
            <button
              type="button"
              onClick={() =>
                openAuthModal({
                  initialScreen: authUser
                    ? 'REGISTER_STEP_4_SALON'
                    : 'ROLE_PICKER',
                  defaultRole: 'BUSINESS_OWNER',
                  redirectTo: '/app',
                })
              }
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-extrabold text-white bg-gradient-to-r from-[#0057FF] to-[#00A3FF] rounded-full hover:opacity-95 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_12px_-3px_rgba(0,87,255,0.5)]"
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>ثبت سالن</span>
            </button>
          ) : null}

          {/* پاپ‌اور تفکیک‌شده: فضای مدیریت کسب‌وکار در برابر بخش شخصی (مشتری) */}
          <AnimatePresence>
            {authUser && profileMenuOpen ? (
              <motion.div
                key="public-header-profile-menu"
                role="dialog"
                aria-label="منوی حساب کاربری"
                initial={{ opacity: 0, scale: 0.96, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -4 }}
                transition={{ duration: 0.18, ease: TIMETO_EASE_OUT }}
                style={{ transformOrigin: 'top right' }}
                className="absolute right-0 top-[calc(100%+10px)] w-[19rem] sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-3xl bg-white text-[#061138] border border-[#CBD5E1] shadow-[0_24px_60px_-15px_rgba(6,17,56,0.38)] p-3.5 z-50 space-y-3 will-change-transform"
              >
              {/* مشخصات فرد واردشده */}
              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#0057FF] to-[#00E5FF] text-white font-black text-sm flex items-center justify-center shrink-0">
                  {userInitial}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs sm:text-sm font-extrabold text-[#061138] truncate">
                    {authUser.fullName || 'کاربر تایم تو'}
                  </p>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span
                      dir="ltr"
                      className="font-mono font-bold text-[#0057FF] tabular-nums"
                    >
                      {authUser.phone}
                    </span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span className="font-bold text-[#475569] truncate">
                      {roleBadgeLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* بخش ۱: پنل‌های مدیریتی (مدیریت کلان / مدیریت سالن یا متخصص) — کاملاً جدا از رزرو شخصی */}
              {isPlatformAdmin || isBusinessOwner ? (
                <div className="space-y-2">
                  <p className="px-1 text-[10px] font-extrabold text-[#64748B]">
                    {isPlatformAdmin && !isBusinessOwner
                      ? 'بخش مدیریت پلتفرم'
                      : 'بخش مدیریت کسب‌وکار شما'}
                  </p>

                  {isPlatformAdmin ? (
                    <Link
                      to="/admin"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#061138] text-white hover:opacity-95 transition-opacity"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-white/10 text-[#00E5FF] flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-white truncate">
                            پنل مدیریت کلان تایم تو
                          </p>
                          <p className="text-[10px] text-slate-300 truncate">
                            تایید سالن‌ها، تسویه‌ها و گزارش کل
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        {unreadAdminCount > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold tabular-nums">
                            {toPersianDigits(unreadAdminCount)}
                          </span>
                        ) : null}
                        <ChevronLeft className="w-4 h-4 text-[#00E5FF]" />
                      </span>
                    </Link>
                  ) : null}

                  {isBusinessOwner ? (
                    <Link
                      to="/app"
                      data-testid="header-menu-business-panel-link"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-gradient-to-l from-[#0057FF] to-[#0088FF] text-white hover:opacity-95 transition-opacity shadow-[0_8px_18px_-6px_rgba(0,87,255,0.5)]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-white/18 text-white flex items-center justify-center shrink-0">
                          {isIndependentSpecialist ? (
                            <LayoutDashboard className="w-4 h-4" />
                          ) : (
                            <Store className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-white truncate">
                            {businessPanelTitle}
                          </p>
                          <p className="text-[10px] text-blue-100 truncate">
                            {businessPanelSubtitle}
                          </p>
                        </div>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-white shrink-0" />
                    </Link>
                  ) : null}
                </div>
              ) : canCustomerUpgradeToBusiness({
                  authUser,
                  ownedBusinessId,
                  businesses,
                }) ? (
                <div className="p-2 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openAuthModal({
                        initialScreen: 'REGISTER_STEP_4_SALON',
                        defaultRole: 'BUSINESS_OWNER',
                        defaultProviderSubType: 'SALON',
                        redirectTo: '/app/profile?setup=1',
                        promptReason:
                          'تکمیل مشخصات سالن زیبایی و ورود به مراحل تکمیل اطلاعات سالن',
                      });
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#0057FF] hover:bg-[#0046CC] text-white text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Store className="w-4 h-4 text-[#00E5FF]" />
                      <span>ثبت سالن زیبایی (سالن‌دار)</span>
                    </span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openAuthModal({
                        initialScreen: 'REGISTER_STEP_4_SALON',
                        defaultRole: 'BUSINESS_OWNER',
                        defaultProviderSubType: 'SPECIALIST',
                        redirectTo: '/app/profile?setup=1',
                        promptReason:
                          'تکمیل مشخصات پروفایل متخصص مستقل و ورود به مراحل راه‌اندازی پیشخوان',
                      });
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white hover:bg-[#DBEAFE]/50 border border-[#BFDBFE] text-[#061138] text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#0057FF]" />
                      <span>ثبت‌نام به عنوان متخصص مستقل</span>
                    </span>
                    <ChevronLeft className="w-3.5 h-3.5 text-[#0057FF]" />
                  </button>
                </div>
              ) : null}

              {/* بخش ۲: حساب شخصی و رزرو به‌عنوان مشتری (با برچسب شفاف برای جلوگیری از اشتباه گرفتن با پنل مدیریت) */}
              <div
                className={`space-y-1 ${
                  isBusinessOwner || isPlatformAdmin
                    ? 'pt-2.5 border-t border-[#E2E8F0]'
                    : ''
                }`}
              >
                <p className="px-1 pb-0.5 text-[10px] font-extrabold text-[#64748B]">
                  {isBusinessOwner
                    ? 'بخش شخصی من (به‌عنوان مشتری)'
                    : 'حساب شخصی و نوبت‌ها'}
                </p>

                {!isBusinessOwner ? (
                  <Link
                    to="/me"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#F1F5F9] text-xs font-bold text-[#061138] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <User className="w-4 h-4 text-[#0057FF]" />
                      <span>صفحه حساب شخصی من</span>
                    </span>
                    <ChevronLeft className="w-3.5 h-3.5 text-[#64748B]" />
                  </Link>
                ) : null}

                <Link
                  to="/me/appointments"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#F1F5F9] text-xs font-bold text-[#061138] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <CalendarCheck className="w-4 h-4 text-[#0057FF]" />
                    <span>
                      {isBusinessOwner
                        ? 'نوبت‌هایی که رزرو کرده‌ام'
                        : 'نوبت‌های من'}
                    </span>
                  </span>
                  <ChevronLeft className="w-3.5 h-3.5 text-[#64748B]" />
                </Link>

                <Link
                  to="/me/favorites"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#F1F5F9] text-xs font-bold text-[#061138] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Heart className="w-4 h-4 text-[#0057FF]" />
                    <span>سالن‌های ذخیره‌شده</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] tabular-nums">
                    {totalFavs > 0 ? toPersianDigits(totalFavs) : null}
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </span>
                </Link>

                <Link
                  to="/me/profile"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#F1F5F9] text-xs font-bold text-[#061138] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Settings className="w-4 h-4 text-[#0057FF]" />
                    <span>ویرایش نام و شماره موبایل</span>
                  </span>
                  <ChevronLeft className="w-3.5 h-3.5 text-[#64748B]" />
                </Link>

                {/* آیتم کوچک نصب اپ در پروفایل (اگر قبلاً نصب شده باشد خودکار مخفی می‌شود) */}
                <PWAProfileInstallRow variant="menu-row" />
              </div>

              {/* دکمه خروج از حساب و ورود با شماره یا نقش دیگر */}
              <div className="pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    navigate('/', { replace: true });
                    void logoutUser();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <LogOut className="w-4 h-4" />
                    <span>خروج از حساب کاربری</span>
                  </span>
                  <span className="text-[10px] font-semibold text-[#EF4444]">
                    تغییر حساب / نقش
                  </span>
                </button>
              </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* ناوبری اصلی دسکتاپ */}
        <nav
          aria-label="ناوبری اصلی عمومی"
          className="hidden lg:flex items-center gap-1.5 text-xs sm:text-sm font-semibold"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={(e) => {
                if (item.requiresAuth && !authUser) {
                  e.preventDefault();
                  navigate(`/login?redirect=${encodeURIComponent(item.to)}`);
                }
              }}
              className={({ isActive }) =>
                `px-3.5 py-2 rounded-full transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#0057FF] text-white font-extrabold shadow-[0_4px_14px_rgba(0,87,255,0.45)]'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* برند و لوگوی Timeto در سمت چپ */}
        <Link to="/" className="inline-flex items-center shrink-0">
          <TimetoLogo size="md" theme="dark" />
        </Link>
      </div>
    </header>
  );
};
