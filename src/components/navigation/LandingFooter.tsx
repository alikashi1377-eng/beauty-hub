import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Download, Headphones, Instagram } from 'lucide-react';
import { TimetoLogo } from '../ui/TimetoLogo';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { isAutoPreviewDemoUser } from '../../utils/landingRedirectLogic';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallGuideModal } from '../ui/PWAInstallPrompt';

export const LandingFooter: React.FC = () => {
  const { authUser, ownedBusinessId } = usePrototypeData();
  const { isStandalone, install, confirmInstalled } = usePWAInstall();
  const [pwaGuideOpen, setPwaGuideOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isRealLoggedInUser = Boolean(
    authUser && !isAutoPreviewDemoUser(authUser)
  );
  const isOnIntroPage =
    location.pathname === '/' || location.pathname === '/intro';

  const handleBusinessStart = () => {
    if (
      isRealLoggedInUser &&
      (ownedBusinessId || authUser?.roles?.includes('BUSINESS_OWNER'))
    ) {
      navigate('/app');
      return;
    }
    navigate('/business/register');
  };

  const handleCustomerEnter = () => {
    if (isRealLoggedInUser) {
      navigate('/me');
      return;
    }
    navigate('/login');
  };

  const handleInstallApp = async () => {
    const result = await install();
    if (result === 'manual_guide') {
      setPwaGuideOpen(true);
    }
  };

  const handleIntroAnchor = (sectionId: string) => {
    if (isOnIntroPage) {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate(`/intro#${sectionId}`);
  };

  return (
    <footer className="bg-[#050B24] text-white pt-14 pb-8 px-4 sm:px-6 lg:px-8 border-t border-white/10">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b border-white/10">
          {/* ستون برند و گزینه دائمی نصب / نصب مجدد اپلیکیشن */}
          <div className="space-y-4">
            <Link
              to={isRealLoggedInUser ? '/intro' : '/'}
              aria-label="صفحه اصلی تایم تو"
              className="inline-flex items-center"
            >
              <TimetoLogo
                size="sm"
                theme="dark"
                showPersianSubtitle={false}
              />
            </Link>
            <p className="text-xs leading-6 text-[#CBD5E1]">
              پلتفرم هوشمند رزرو آنلاین نوبت و مدیریت سالن‌های زیبایی و
              متخصصان مستقل در سراسر ایران.
            </p>
            {!isStandalone ? (
              <button
                type="button"
                data-testid="landing-footer-pwa-install-btn"
                onClick={() => void handleInstallApp()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-white/10 hover:bg-white/16 border border-white/15 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span>نصب اپلیکیشن تایم تو</span>
              </button>
            ) : null}
          </div>

          {/* ستون دسته‌بندی خدمت‌دهنده‌ها */}
          <div className="space-y-3">
            <h3 className="text-xs font-black text-white/95">
              دسته‌بندی خدمت‌دهنده‌ها
            </h3>
            <ul className="space-y-2 text-xs text-[#CBD5E1]">
              <li>
                <Link
                  to="/me?cat=hair-beauty"
                  className="hover:text-white transition-colors"
                >
                  سالن‌های زیبایی
                </Link>
              </li>
              <li>
                <Link
                  to="/me?cat=barber"
                  className="hover:text-white transition-colors"
                >
                  آرایشگاه مردانه
                </Link>
              </li>
              <li>
                <Link
                  to="/me?cat=nails"
                  className="hover:text-white transition-colors"
                >
                  ناخن‌کارها و مراکز ناخن
                </Link>
              </li>
              <li>
                <Link
                  to="/me?cat=laser-skin"
                  className="hover:text-white transition-colors"
                >
                  پوست، فیشیال و لیزر
                </Link>
              </li>
            </ul>
          </div>

          {/* ستون تایم تو */}
          <div className="space-y-3">
            <h3 className="text-xs font-black text-white/95">تایم تو</h3>
            <ul className="space-y-2 text-xs text-[#CBD5E1]">
              <li>
                <button
                  type="button"
                  onClick={handleBusinessStart}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  ثبت‌نام کسب‌وکار
                </button>
              </li>
              <li>
                <Link
                  to="/for-business"
                  data-testid="footer-for-business-link"
                  className="hover:text-white transition-colors"
                >
                  چرا تایم تو؟
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleIntroAnchor('pricing')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  تعرفه پلن‌ها
                </button>
              </li>
              <li>
                <Link
                  to="/blog"
                  data-testid="footer-blog-link"
                  className="hover:text-white transition-colors"
                >
                  وبلاگ تایم تو
                </Link>
              </li>
              <li>
                <Link
                  to="/guides"
                  data-testid="footer-guides-link"
                  className="hover:text-white transition-colors"
                >
                  مرکز آموزش و راهنماها
                </Link>
              </li>
            </ul>
          </div>

          {/* ستون پشتیبانی و قوانین */}
          <div className="space-y-3">
            <h3 className="text-xs font-black text-white/95">
              پشتیبانی و قوانین
            </h3>
            <ul className="space-y-2 text-xs text-[#CBD5E1]">
              <li>
                <Link
                  to="/help"
                  data-testid="footer-help-link"
                  className="hover:text-white transition-colors"
                >
                  پشتیبانی و راهنما
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  data-testid="footer-about-link"
                  className="hover:text-white transition-colors"
                >
                  درباره تایم تو
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={handleCustomerEnter}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  ورود مشتری‌ها
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleIntroAnchor('faq')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  سوالات متداول
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#CBD5E1]">
          <p>© ۱۴۰۵ تایم تو (Timeto) — تمامی حقوق محفوظ است.</p>
          <div className="flex items-center gap-4">
            <a
              href="https://www.instagram.com/timeto24_app"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white transition-colors"
            >
              <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
              <span dir="ltr">@timeto24_app</span>
            </a>
            <Link
              to="/help"
              className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white transition-colors"
            >
              <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
              <span>پشتیبانی همه‌روزه</span>
            </Link>
          </div>
        </div>
      </div>

      <PWAInstallGuideModal
        isOpen={pwaGuideOpen}
        onClose={() => setPwaGuideOpen(false)}
        onConfirmInstalled={() => {
          confirmInstalled();
          setPwaGuideOpen(false);
        }}
      />
    </footer>
  );
};
