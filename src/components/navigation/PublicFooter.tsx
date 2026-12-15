import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  Instagram,
  Phone,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallGuideModal } from '../ui/PWAInstallPrompt';
import { TimetoIconMark, TimetoLogo } from '../ui/TimetoLogo';
import {
  getActiveSeoCities,
  SEO_SERVICE_DISCOVERY_LINKS,
} from '../../utils/seoEngine';

type FooterSectionId = 'discover' | 'customers' | 'businesses';

interface FooterLinkItem {
  to: string;
  label: string;
  accent?: boolean;
}

export const PublicFooter: React.FC = () => {
  const { authUser, businesses } = usePrototypeData();
  const { isInstalled, justInstalled, install, confirmInstalled } =
    usePWAInstall();
  const [pwaGuideOpen, setPwaGuideOpen] = useState(false);
  const [pwaStatusNote, setPwaStatusNote] = useState<string | null>(null);
  const [openMobileSection, setOpenMobileSection] =
    useState<FooterSectionId | null>(null);

  const isPlatformAdmin = Boolean(
    authUser?.isPlatformAdmin && authUser?.roles?.includes('PLATFORM_ADMIN')
  );
  const activeCities = getActiveSeoCities(businesses);
  const primaryCity = activeCities[0];
  const footerServices = SEO_SERVICE_DISCOVERY_LINKS.slice(0, 4);

  const handleFooterInstallClick = async () => {
    setPwaStatusNote(null);
    const result = await install();
    if (result === 'manual_guide') {
      setPwaGuideOpen(true);
    } else if (result === 'dismissed') {
      setPwaStatusNote('نصب لغو شد؛ هر زمان خواستید دوباره روی دکمه نصب بزنید.');
    }
  };

  const toggleMobileSection = (id: FooterSectionId) => {
    setOpenMobileSection((prev) => (prev === id ? null : id));
  };

  const footerColumns: {
    id: FooterSectionId;
    title: string;
    colSpanClass: string;
    links: FooterLinkItem[];
  }[] = [
    {
      id: 'discover',
      title: 'کشف سالن و خدمات',
      colSpanClass: 'lg:col-span-3',
      links: [
        { to: '/me?cat=all', label: 'جست‌وجوی سالن و متخصص' },
        { to: '/me', label: 'دسته‌بندی خدمات زیبایی' },
        { to: '/guides', label: 'راهنمای هزینه‌ها و انتخاب سالن' },
        ...footerServices.map((srv) => ({
          to: `/me?cat=${encodeURIComponent(srv.categorySlug)}`,
          label: srv.shortLabel,
        })),
      ],
    },
    {
      id: 'customers',
      title: 'مراجعان و نوبت‌دهی',
      colSpanClass: 'lg:col-span-3',
      links: [
        { to: '/login', label: 'ورود سریع با شماره موبایل' },
        { to: '/me/appointments', label: 'پیگیری و مدیریت نوبت‌ها' },
        { to: '/me/favorites', label: 'سالن‌های منتخب من' },
        { to: '/help', label: 'راهنمای رزرو و قوانین بیعانه' },
      ],
    },
    {
      id: 'businesses',
      title: 'مدیران سالن و متخصصان',
      colSpanClass: 'lg:col-span-2',
      links: [
        { to: '/business/register', label: 'ثبت‌نام رایگان کسب‌وکار' },
        { to: '/pricing', label: 'پلن‌ها و تعرفه اشتراک' },
        { to: '/app', label: 'ورود به پنل مدیریت سالن' },
        ...(isPlatformAdmin
          ? [{ to: '/admin', label: 'کنسول مدیریت پلتفرم', accent: true }]
          : []),
      ],
    },
  ];

  return (
    <footer className="bg-[#061138] text-white border-t border-[#1E293B] mt-10 lg:mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 xl:px-16 pt-8 pb-28 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 pb-6 lg:pb-8 border-b border-white/12">
          {/* ستون برند، نصب تعاملی اپلیکیشن و راه‌های ارتباطی */}
          <div className="lg:col-span-4 space-y-4">
            <div className="space-y-2.5">
              <Link
                to={authUser ? '/intro' : '/'}
                className="inline-flex items-center"
              >
                <TimetoLogo
                  size="md"
                  theme="dark"
                  subtitle="تایم تو · وقت زیبایی تو، به انتخاب تو"
                />
              </Link>
              <p className="text-xs font-medium text-slate-300 leading-relaxed max-w-sm">
                پلتفرم هوشمند رزرو آنلاین سالن‌های زیبایی، مراکز لیزر، آرایشگاه‌های مردانه و
                متخصصان برتر اصفهان.
              </p>
            </div>

            {/* کارت تعاملی دانلود و نصب نسخه وب‌اپلیکیشن (PWA) */}
            <div className="space-y-1.5">
              {isInstalled ? (
                <div
                  data-testid="footer-pwa-installed-badge"
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#10B981]/12 border border-[#34D399]/35"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#10B981]/20 text-[#34D399] flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">
                        {justInstalled
                          ? 'اپلیکیشن تایم تو نصب شد!'
                          : 'اپلیکیشن تایم تو نصب است'}
                      </p>
                      <p className="text-[11px] text-slate-300 truncate">
                        دسترسی سریع از صفحه اصلی گوشی فعال است
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-[#10B981]/20 text-[#6EE7B7] text-[11px] font-extrabold shrink-0">
                    نصب شده ✓
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="footer-pwa-install-btn"
                  onClick={() => void handleFooterInstallClick()}
                  aria-label="دانلود و نصب وب‌اپلیکیشن تایم تو روی آیفون و اندروید"
                  className="group w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] active:scale-[0.99] border border-[#00E5FF]/35 hover:border-[#00E5FF]/65 text-right transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TimetoIconMark size="md" className="shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white group-hover:text-[#00E5FF] transition-colors truncate">
                        نصب اپلیکیشن تایم تو (PWA)
                      </p>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        آیفون و اندروید · بدون نیاز به آپدیت
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00E5FF] group-hover:bg-[#38BDF8] text-[#061138] text-[11px] font-extrabold shrink-0 transition-colors">
                    <Download className="w-3.5 h-3.5" />
                    <span>نصب اپ</span>
                  </span>
                </button>
              )}

              {pwaStatusNote ? (
                <p className="text-[11px] text-slate-300 pr-1">
                  {pwaStatusNote}
                </p>
              ) : null}
            </div>

            {/* دکمه‌های ارتباطی متوازن ۲ ستونه در موبایل و ردیفی در دسکتاپ */}
            <div className="grid grid-cols-2 lg:flex lg:flex-wrap items-center gap-2.5 text-xs">
              <a
                href="tel:09138201042"
                className="flex items-center justify-center lg:justify-start gap-2 px-3 py-2.5 lg:py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-[#00E5FF] font-extrabold transition-colors"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline text-slate-200 font-bold">
                  پشتیبانی:
                </span>
                <span dir="ltr" className="font-mono text-[11px] sm:text-xs">
                  09138201042
                </span>
              </a>
              <a
                href="https://www.instagram.com/timeto24_app?srtk=bTUwbmx6NTRnMThk"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center lg:justify-start gap-2 px-3 py-2.5 lg:py-2 rounded-xl bg-gradient-to-r from-[#E1306C]/90 to-[#833AB4]/90 hover:from-[#E1306C] hover:to-[#833AB4] text-white font-extrabold transition-all"
              >
                <Instagram className="w-3.5 h-3.5 shrink-0" />
                <span dir="ltr" className="font-mono text-[11px] sm:text-xs truncate">
                  @timeto24_app
                </span>
              </a>
            </div>
          </div>

          {/* ستون‌های لینک: آکاردئون جمع‌شونده در موبایل (برای کاهش شلوغی) و بازِ کامل در دسکتاپ */}
          <div className="lg:col-span-8 divide-y divide-white/10 lg:divide-y-0 border-t border-white/10 lg:border-t-0 lg:grid lg:grid-cols-8 lg:gap-8">
            {footerColumns.map((col) => {
              const isOpen = openMobileSection === col.id;
              return (
                <div key={col.id} className={`${col.colSpanClass} lg:space-y-2.5`}>
                  {/* هدر آکاردئونی فقط برای موبایل */}
                  <button
                    type="button"
                    onClick={() => toggleMobileSection(col.id)}
                    aria-expanded={isOpen}
                    className="lg:hidden w-full flex items-center justify-between gap-3 py-3.5 text-right cursor-pointer"
                  >
                    <span className="text-xs font-extrabold text-[#00E5FF]">
                      {col.title}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#00E5FF]' : ''
                      }`}
                    />
                  </button>

                  {/* عنوان ثابت برای دسکتاپ */}
                  <h3 className="hidden lg:block text-xs font-extrabold text-[#00E5FF]">
                    {col.title}
                  </h3>

                  <ul
                    className={`${
                      isOpen
                        ? 'grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 pb-4'
                        : 'hidden'
                    } lg:block lg:space-y-2 text-xs text-slate-300`}
                  >
                    {col.links.map((item) => (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          className={`block py-1.5 lg:py-0 transition-colors ${
                            item.accent
                              ? 'hover:text-[#00E5FF] font-bold text-white'
                              : 'hover:text-white'
                          }`}
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        {/* نوار لینک‌سازی محلی آرام (فقط دسکتاپ برای جلوگیری از شلوغی موبایل) */}
        <div className="hidden lg:flex items-center flex-wrap gap-x-2.5 gap-y-1.5 py-4 border-b border-white/10 text-[11px] text-slate-300">
          <span className="font-bold text-[#00E5FF] ml-1">
            مناطق پرجست‌وجو در {primaryCity.nameFa}:
          </span>
          {primaryCity.neighborhoods.slice(0, 10).map((area, idx, arr) => (
            <React.Fragment key={area}>
              <Link
                to={`/me?cat=all&q=${encodeURIComponent(area)}`}
                className="hover:text-white hover:underline underline-offset-4 transition-colors"
              >
                {area}
              </Link>
              {idx < arr.length - 1 ? (
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
              ) : null}
            </React.Fragment>
          ))}
        </div>

        <div className="pt-5 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 text-[11px] sm:text-xs text-slate-400 text-center sm:text-right">
          <p>© ۱۴۰۵ Timeto (تایم تو) — کلیه حقوق محفوظ است.</p>
          <div className="flex items-center gap-4 sm:gap-5">
            <Link to="/about" className="hover:text-white transition-colors">
              درباره ما
            </Link>
            <span aria-hidden="true" className="text-slate-600 sm:hidden">
              ·
            </span>
            <Link to="/help" className="hover:text-white transition-colors">
              پشتیبانی و پرسش‌های متداول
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
