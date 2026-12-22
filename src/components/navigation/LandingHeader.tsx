import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, Menu, X } from 'lucide-react';
import { TimetoLogo } from '../ui/TimetoLogo';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import {
  isAutoPreviewDemoUser,
  resolveLandingPanelShortcut,
} from '../../utils/landingRedirectLogic';
import { useScrollElevated } from '../ui/MotionPrimitives';

export const LandingHeader: React.FC = () => {
  const { authUser, ownedBusinessId, openAuthModal } = usePrototypeData();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isScrolled = useScrollElevated(12);

  const panelShortcut = resolveLandingPanelShortcut(authUser, ownedBusinessId);
  const isRealLoggedInUser = Boolean(
    authUser && !isAutoPreviewDemoUser(authUser)
  );
  const isOnIntroPage =
    location.pathname === '/' || location.pathname === '/intro';

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleBusinessSignup = () => {
    setMenuOpen(false);
    if (panelShortcut?.roleKind === 'BUSINESS') {
      navigate('/app');
      return;
    }
    navigate('/business/register');
  };

  const handlePanelLogin = () => {
    setMenuOpen(false);
    if (panelShortcut) {
      navigate(panelShortcut.to);
      return;
    }
    navigate('/login?mode=login&redirect=%2Fapp');
  };

  const handleCustomerLogin = () => {
    setMenuOpen(false);
    if (isRealLoggedInUser) {
      navigate('/me');
      return;
    }
    navigate('/login');
  };

  const scrollToSection = (sectionId: string) => {
    setMenuOpen(false);
    if (sectionId === 'top') {
      if (isOnIntroPage) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate(isRealLoggedInUser ? '/intro' : '/');
      }
      return;
    }
    const targetEl = document.getElementById(sectionId);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    navigate(`/intro#${sectionId}`);
  };

  const navigateAndClose = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  const isRouteActive = (prefix: string) =>
    location.pathname === prefix || location.pathname.startsWith(`${prefix}/`);

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full backdrop-blur-md border-b transition-[background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isScrolled
            ? 'bg-white/95 border-[#DCE5F2] shadow-[0_8px_24px_-14px_rgba(6,17,56,0.16)]'
            : 'bg-white/90 border-[#E9EEF6] shadow-none'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* راست: لوگوی مینیمال تایم تو */}
          <Link
            to={isRealLoggedInUser ? '/intro' : '/'}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="صفحه اصلی تایم تو"
            className="inline-flex items-center shrink-0 focus:outline-none"
          >
            <TimetoLogo
              size="sm"
              theme="light"
              showPersianSubtitle={false}
            />
          </Link>

          {/* مرکز (دسکتاپ): لینک‌های کلیدی ناوبری با تایپوگرافی تمیز */}
          <nav
            aria-label="ناوبری اصلی تایم تو"
            className="hidden md:flex items-center gap-6 text-[13px] font-bold text-[#334155]"
          >
            <Link
              to="/blog"
              data-testid="landing-nav-blog"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0057FF] ${
                isRouteActive('/blog')
                  ? 'text-[#0057FF] underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              وبلاگ
            </Link>
            <Link
              to="/guides"
              data-testid="landing-nav-guides"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0057FF] ${
                isRouteActive('/guides')
                  ? 'text-[#0057FF] underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              مرکز آموزش
            </Link>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0057FF] cursor-pointer"
            >
              تعرفه‌ها
            </button>
            <Link
              to="/help"
              data-testid="landing-nav-help"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0057FF] ${
                isRouteActive('/help')
                  ? 'text-[#0057FF] underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              پشتیبانی
            </Link>
            <Link
              to="/about"
              data-testid="landing-nav-about"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0057FF] ${
                isRouteActive('/about')
                  ? 'text-[#0057FF] underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              درباره ما
            </Link>
          </nav>

          {/* چپ: ثبت‌نام کسب‌وکار + ورود + منوی همبرگری */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {panelShortcut ? (
              <Link
                to={panelShortcut.to}
                data-testid="landing-panel-shortcut"
                className="px-3.5 sm:px-4 py-2 rounded-[9px] bg-[#061138] hover:bg-[#0057FF] text-white text-xs sm:text-[13px] font-bold transition-colors whitespace-nowrap shrink-0"
              >
                {panelShortcut.label}
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCustomerLogin}
                  data-testid="landing-header-login-btn"
                  className="px-2.5 sm:px-3 py-2 text-xs sm:text-[13px] font-bold text-[#0F172A] hover:text-[#0057FF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  ورود
                </button>
                <button
                  type="button"
                  onClick={handleBusinessSignup}
                  data-testid="landing-header-register-btn"
                  className="px-3.5 sm:px-4 py-2 rounded-[9px] bg-[#061138] hover:bg-[#0057FF] text-white text-xs sm:text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_4px_12px_rgba(6,17,56,0.14)]"
                >
                  ثبت‌نام کسب‌وکار
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              data-testid="landing-menu-trigger"
              aria-label="باز کردن منوی اصلی"
              aria-expanded={menuOpen}
              className="w-9 h-9 rounded-[9px] flex md:hidden items-center justify-center text-[#061138] hover:bg-[#F3F6FC] transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </header>

      {/* منوی همبرگری تمام‌صفحه مینیمال */}
      {menuOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="منوی اصلی تایم تو"
          data-testid="landing-hamburger-overlay"
          className="fixed inset-0 z-[70] bg-[#F6F8FC] overflow-y-auto"
        >
          <div className="max-w-[540px] mx-auto px-5 py-6 sm:py-10 min-h-full flex flex-col">
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                data-testid="landing-menu-close"
                aria-label="بستن منو"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#061138] hover:bg-[#E2E8F0]/70 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={2.2} />
              </button>
            </div>

            <h2 className="text-2xl sm:text-[28px] font-black text-[#061138] tracking-tight mt-6 mb-5 text-right">
              برای کسب‌وکارها
            </h2>

            {/* کارت اول: آیتم‌های اصلی پذیرندگان و ناوبری صفحه */}
            <nav
              aria-label="ناوبری کسب‌وکارها"
              className="bg-white rounded-2xl border border-[#EAEEF5] shadow-[0_2px_14px_rgba(6,17,56,0.03)] divide-y divide-[#F1F5F9] overflow-hidden"
            >
              <button
                type="button"
                onClick={handleBusinessSignup}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFF] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-extrabold text-[#0057FF]">
                  ثبت‌نام کسب‌وکار
                </span>
                <ArrowLeft className="w-4 h-4 text-[#0057FF] transition-transform group-hover:-translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={handlePanelLogin}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  {panelShortcut?.roleKind === 'BUSINESS'
                    ? 'ورود به پیشخوان کسب‌وکار'
                    : 'ورود به پنل'}
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('top')}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  خانه
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('business-types')}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  انواع کسب‌وکار
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  امکانات
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('pricing')}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  تعرفه‌ها
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => navigateAndClose('/blog')}
                data-testid="landing-menu-blog-btn"
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  وبلاگ تایم تو
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => navigateAndClose('/guides')}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  مرکز آموزش و راهنماها
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>
            </nav>

            {/* کارت دوم: پشتیبانی و درباره ما */}
            <div className="mt-4 bg-white rounded-2xl border border-[#EAEEF5] shadow-[0_2px_14px_rgba(6,17,56,0.03)] divide-y divide-[#F1F5F9] overflow-hidden">
              <button
                type="button"
                onClick={() => navigateAndClose('/help')}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  پشتیبانی و راهنما
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => navigateAndClose('/about')}
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#0F172A]">
                  درباره تایم تو
                </span>
                <ChevronLeft className="w-4 h-4 text-[#64748B] transition-transform group-hover:-translate-x-0.5" />
              </button>
            </div>

            {/* کارت سوم: مسیر اختصاصی مشتری‌ها */}
            <div className="mt-4 bg-white rounded-2xl border border-[#EAEEF5] shadow-[0_2px_14px_rgba(6,17,56,0.03)] overflow-hidden">
              <button
                type="button"
                onClick={handleCustomerLogin}
                data-testid="landing-menu-customer-btn"
                className="w-full px-5 py-4 flex items-center justify-between text-right hover:bg-[#F8FAFF] transition-colors cursor-pointer group"
              >
                <span className="text-[15px] font-bold text-[#061138]">
                  ورود مشتری‌ها برای نوبت گرفتن
                </span>
                <ArrowLeft className="w-4 h-4 text-[#061138] transition-transform group-hover:-translate-x-0.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};
