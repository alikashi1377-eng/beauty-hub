import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, ChevronDown, Compass, MapPin } from 'lucide-react';
import { BusinessItem } from '../../types';
import { Button } from '../ui/Button';
import { LOCAL_SEO_GUIDES } from '../../data/seoGuides';
import { buildMinimalDiscoveryUrl } from '../../utils/customerPortalLogic';
import {
  getActiveSeoCities,
  HOME_SEO_FAQS,
  SEO_SERVICE_DISCOVERY_LINKS,
} from '../../utils/seoEngine';
import { toPersianDigits } from '../../utils/formatters';

function detectStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const standaloneMedia =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches);
    const iosStandalone = Boolean(
      (window.navigator as { standalone?: boolean }).standalone
    );
    return standaloneMedia || iosStandalone;
  } catch {
    return false;
  }
}

export interface HomeSeoDiscoverySectionProps {
  businesses: BusinessItem[];
}

/**
 * بخش سئوی محتوایی اختصاصی نسخه وب دسکتاپ:
 * - در موبایل (< lg) و در حالت اپلیکیشن نصب‌شده (PWA) کاملاً مخفی است تا هیچ شلوغی یا حس بدی ایجاد نکند.
 * - در دسکتاپ شامل:
 *   ۱) پرسش‌های متداول (هماهنگ با اسکیمای FAQPage)
 *   ۲) راهنماهای هدفمند هزینه، انتخاب سالن و مراقبت قبل/بعد (با لینک مستقیم به صفحات رزرو)
 *   ۳) دایرکتوری مدرن و مرتب کشف خدمات و محله‌های اصفهان
 */
export const HomeSeoDiscoverySection: React.FC<HomeSeoDiscoverySectionProps> = ({
  businesses,
}) => {
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(() =>
    detectStandalonePwa()
  );
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia('(display-mode: standalone)');
    const sync = () => setIsStandalonePwa(detectStandalonePwa());
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    return undefined;
  }, []);

  if (isStandalonePwa) {
    return null;
  }

  const activeCities = getActiveSeoCities(businesses);
  const primaryCity = activeCities[0];

  return (
    <div
      data-testid="home-seo-discovery-wrapper"
      className="hidden lg:block space-y-12 pt-4"
    >
      {/* ۱. راهنماهای هدفمند هزینه، انتخاب سالن و مراقبت قبل/بعد (بلاگ محلی تبدیل‌محور) */}
      <section aria-label="راهنمای هزینه و انتخاب خدمات زیبایی" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#0057FF] inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>راهنمای تصمیم‌گیری پیش از رزرو</span>
            </p>
            <h2 className="text-xl font-extrabold text-[#061138]">
              برآورد هزینه ۱۴۰۵ و راهنمای انتخاب سالن در {primaryCity.nameFa}
            </h2>
          </div>
          <Link
            to="/guides"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
          >
            <span>مشاهده همه راهنماها</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-4">
          {LOCAL_SEO_GUIDES.map((guide) => (
            <article
              key={guide.slug}
              className="group rounded-2xl border border-[#E2E8F0] bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#0057FF]/40 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                  <span className="font-bold text-[#0057FF]">
                    {guide.categoryLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{toPersianDigits(guide.readTimeMinutes)} دقیقه</span>
                </div>
                <h3 className="text-sm font-extrabold text-[#061138] leading-snug group-hover:text-[#0057FF] transition-colors">
                  <Link to={`/guides/${guide.slug}`}>{guide.shortTitle}</Link>
                </h3>
                <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                  {guide.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs">
                <Link
                  to={`/guides/${guide.slug}`}
                  className="font-extrabold text-[#061138] hover:text-[#0057FF] transition-colors whitespace-nowrap"
                >
                  مطالعه راهنما
                </Link>
                <Link
                  to={buildMinimalDiscoveryUrl({ category: guide.categorySlug })}
                  className="inline-flex items-center gap-1 font-bold text-[#0057FF] hover:underline whitespace-nowrap"
                >
                  <span>رزرو</span>
                  <ArrowLeft className="w-3 h-3" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ۲. پرسش‌های متداول رزرو آنلاین (هماهنگ با اسکیمای FAQPage) */}
      <section
        aria-label="پرسش‌های متداول رزرو آنلاین"
        className="grid grid-cols-12 gap-8 items-start"
      >
        <div className="col-span-4 space-y-2.5">
          <p className="text-xs font-bold text-[#0057FF]">پاسخ به سوالات رایج</p>
          <h2 className="text-xl font-extrabold text-[#061138]">
            پرسش‌های متداول درباره رزرو نوبت
          </h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            پاسخ شفاف درباره تعرفه‌ها، امنیت بیعانه و نحوه ثبت سالن در تایم تو.
          </p>
          <div className="pt-2">
            <Link to="/help">
              <Button variant="outline" size="sm">
                مرکز راهنما و پشتیبانی
              </Button>
            </Link>
          </div>
        </div>

        <div className="col-span-8 space-y-2.5">
          {HOME_SEO_FAQS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full min-h-[48px] px-5 py-3.5 text-right flex items-center justify-between gap-4 text-sm font-bold text-[#061138] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#475569] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#0057FF]' : ''
                    }`}
                  />
                </button>
                {isOpen ? (
                  <div className="px-5 pb-4 text-sm text-[#334155] leading-relaxed border-t border-[#F1F5F9] pt-3">
                    {item.a}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* ۳. دایرکتوری مدرن و مینیمال کشف خدمات و محله‌های اصفهان (فقط دسکتاپ) */}
      <section
        aria-label="راهنمای محلی خدمات زیبایی اصفهان"
        className="rounded-3xl border border-[#E2E8F0] bg-white p-8 space-y-7"
      >
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-bold text-[#0057FF] inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              <span>کشف محلی در {primaryCity.nameFa}</span>
            </p>
            <h2 className="text-lg font-extrabold text-[#061138]">
              رزرو آنلاین سالن زیبایی، مراکز لیزر و متخصصان در {primaryCity.nameFa}
            </h2>
            <p className="text-xs text-[#475569] leading-6">
              مقایسه تعرفه واقعی، نمونه‌کارها و نظرات مراجعان در محله‌های مختلف{' '}
              {primaryCity.nameFa} با رزرو آنی و بدون نیاز به تماس تلفنی.
            </p>
          </div>
          <Link
            to="/me?cat=all"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-extrabold text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] transition-colors whitespace-nowrap shrink-0"
          >
            <span>همه سالن‌ها و متخصصان</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* شبکه منظم ۳ ستونه خدمات پرطرفدار */}
        <div className="grid grid-cols-3 gap-3">
          {SEO_SERVICE_DISCOVERY_LINKS.map((item) => (
            <Link
              key={item.categorySlug}
              to={buildMinimalDiscoveryUrl({ category: item.categorySlug })}
              className="group flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-transparent hover:border-[#0057FF]/20 transition-colors"
            >
              <span className="text-xs font-bold text-[#1E293B] group-hover:text-[#0057FF] truncate">
                {item.shortLabel}
              </span>
              <ArrowLeft className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0057FF] shrink-0 transition-transform group-hover:-translate-x-0.5" />
            </Link>
          ))}
        </div>

        {/* ردیف تمیز محله‌های اصفهان با جداکننده تایپوگرافی بدون تکرار اضافی */}
        <div className="pt-5 border-t border-[#F1F5F9] space-y-2.5">
          {activeCities.map((city) => (
            <div
              key={city.slug}
              className="flex items-baseline flex-wrap gap-x-3 gap-y-2 text-xs"
            >
              <span className="inline-flex items-center gap-1 font-extrabold text-[#061138] shrink-0 ml-1">
                <MapPin className="w-3.5 h-3.5 text-[#0057FF]" />
                <span>محله‌های منتخب {city.nameFa}:</span>
              </span>
              <nav
                aria-label={`محله‌های تحت پوشش ${city.nameFa}`}
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[#475569]"
              >
                {city.neighborhoods.map((area, index) => (
                  <React.Fragment key={`${city.slug}-${area}`}>
                    <Link
                      to={`/me?cat=all&q=${encodeURIComponent(area)}`}
                      className="font-medium hover:text-[#0057FF] hover:underline underline-offset-4 transition-colors"
                    >
                      {area}
                    </Link>
                    {index < city.neighborhoods.length - 1 ? (
                      <span aria-hidden="true" className="text-[#CBD5E1]">
                        ·
                      </span>
                    ) : null}
                  </React.Fragment>
                ))}
              </nav>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
