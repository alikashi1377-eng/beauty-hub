import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import {
  getLocalSeoGuideBySlug,
  LOCAL_SEO_GUIDES,
} from '../../data/seoGuides';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { Button } from '../../components/ui/Button';
import { BusinessCard } from '../../components/ui/MarketplaceComponents';
import { isBusinessReadyForPublicDisplay } from '../../components/business/BusinessProfileCompletionWidget';
import { toPersianDigits } from '../../utils/formatters';
import { buildMinimalDiscoveryUrl } from '../../utils/customerPortalLogic';

const resolveGuideMinimalHref = (href: string, fallbackCategorySlug: string): string => {
  if (!href.startsWith('/search')) return href;
  const queryPart = href.includes('?') ? href.slice(href.indexOf('?') + 1) : '';
  const params = new URLSearchParams(queryPart);
  return buildMinimalDiscoveryUrl({
    category: params.get('category') || fallbackCategorySlug,
    query: params.get('q'),
  });
};

export const GuidesIndexPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const categories = Array.from(
    new Map(
      LOCAL_SEO_GUIDES.map((g) => [g.categorySlug, g.categoryLabel])
    ).entries()
  );

  const visibleGuides =
    selectedCategory === 'ALL'
      ? LOCAL_SEO_GUIDES
      : LOCAL_SEO_GUIDES.filter((g) => g.categorySlug === selectedCategory);

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-8">
      {/* هدر آرام و تحریریه بدون شلوغی */}
      <header className="space-y-3 border-b border-[#E2E8F0] pb-6">
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <Link to="/" className="hover:text-[#0057FF] transition-colors">
            صفحه اصلی
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#061138] font-bold">راهنمای هزینه‌ها و انتخاب سالن</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-[#061138] leading-snug">
          راهنمای هزینه خدمات زیبایی، انتخاب سالن و مراقبت قبل و بعد در اصفهان
        </h1>
        <p className="text-sm text-[#475569] leading-7 max-w-3xl">
          به‌جای مطالب تکراری و عمومی، در این بخش فقط راهنماهای کاربردی برای تصمیم‌گیری
          هوشمندانه پیش از رزرو آنلاین (برآورد هزینه واقعی ۱۴۰۵، مقایسه روش‌ها و چک‌لیست
          مراقبت قبل و بعد) را می‌خوانید و مستقیم به صفحه رزرو همان خدمت دسترسی دارید.
        </p>

        {/* فیلتر دسته‌بندی تعاملی تمیز */}
        <div className="pt-2 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-[#061138] text-white'
                : 'bg-white border border-[#E2E8F0] text-[#334155] hover:border-[#0057FF] hover:text-[#0057FF]'
            }`}
          >
            همه راهنماها ({toPersianDigits(LOCAL_SEO_GUIDES.length)})
          </button>
          {categories.map(([slug, label]) => (
            <button
              key={slug}
              type="button"
              onClick={() => setSelectedCategory(slug)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === slug
                  ? 'bg-[#061138] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#334155] hover:border-[#0057FF] hover:text-[#0057FF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* فهرست مقالات هدفمند */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visibleGuides.map((guide) => (
          <article
            key={guide.slug}
            className="rounded-3xl border border-[#E2E8F0] bg-white p-6 flex flex-col justify-between gap-5 hover:border-[#0057FF]/40 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <span className="font-bold text-[#0057FF]">{guide.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{guide.city}</span>
                <span aria-hidden="true">·</span>
                <span>{toPersianDigits(guide.readTimeMinutes)} دقیقه مطالعه</span>
              </div>

              <h2 className="text-base sm:text-lg font-extrabold text-[#061138] leading-snug">
                <Link
                  to={`/guides/${guide.slug}`}
                  className="hover:text-[#0057FF] transition-colors"
                >
                  {guide.title}
                </Link>
              </h2>

              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                {guide.summary}
              </p>
            </div>

            <div className="pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
              <Link
                to={`/guides/${guide.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
              >
                <span>مطالعه راهنما و جدول هزینه</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
              <Link
                to={resolveGuideMinimalHref(guide.bookingHref, guide.categorySlug)}
                className="text-xs font-bold text-[#334155] hover:text-[#0057FF] transition-colors whitespace-nowrap shrink-0"
              >
                رزرو مستقیم ←
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const GuideDetailPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const guide = getLocalSeoGuideBySlug(slug);
  const {
    businesses,
    services,
    specialists,
    favoriteBusinessIds,
    toggleFavoriteBusiness,
  } = usePrototypeData();

  if (!guide) {
    return (
      <div className="max-w-xl mx-auto my-12 rounded-3xl border border-[#E2E8F0] bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-black text-[#061138]">
          راهنمای مورد نظر پیدا نشد
        </h1>
        <p className="text-xs sm:text-sm text-[#475569]">
          می‌توانید فهرست کامل راهنماهای هزینه و انتخاب سالن در اصفهان را مشاهده کنید.
        </p>
        <div className="pt-2">
          <Link to="/guides">
            <Button variant="primary" size="sm">
              مشاهده همه راهنماها
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const matchingBusinesses = businesses
    .filter((b) => {
      if (!isBusinessReadyForPublicDisplay({ business: b, services, specialists })) {
        return false;
      }
      const hasCategory =
        b.categorySlug === guide.categorySlug ||
        (b.categorySlugs || []).includes(guide.categorySlug);
      const hasMatchingService = services.some(
        (s) =>
          (s.businessId === b.id || s.businessId === b.slug) &&
          s.isActive !== false &&
          s.categorySlug === guide.categorySlug
      );
      return hasCategory || hasMatchingService;
    })
    .slice(0, 3);

  const relatedGuides = LOCAL_SEO_GUIDES.filter((g) => g.slug !== guide.slug).slice(
    0,
    3
  );

  return (
    <article className="max-w-4xl mx-auto space-y-8 pb-10">
      {/* مسیر راهنما (Breadcrumb) */}
      <nav
        aria-label="مسیر صفحه"
        className="flex items-center flex-wrap gap-2 text-xs text-[#64748B]"
      >
        <Link to="/" className="hover:text-[#0057FF] transition-colors">
          صفحه اصلی
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/guides" className="hover:text-[#0057FF] transition-colors">
          راهنمای هزینه‌ها و انتخاب سالن
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#061138] font-bold truncate">{guide.shortTitle}</span>
      </nav>

      {/* هدر مقاله */}
      <header className="space-y-4 border-b border-[#E2E8F0] pb-6">
        <div className="flex items-center flex-wrap gap-2.5 text-xs text-[#64748B]">
          <span className="font-bold text-[#0057FF]">{guide.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
            <span>{guide.city}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#64748B]" />
            <span>{toPersianDigits(guide.readTimeMinutes)} دقیقه مطالعه</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>بروزرسانی: {guide.updatedJalali}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-[#061138] leading-snug">
          {guide.title}
        </h1>

        <p className="text-sm sm:text-base text-[#334155] leading-8">
          {guide.summary}
        </p>

        <div className="pt-1 flex flex-wrap items-center gap-3">
          <Link to={resolveGuideMinimalHref(guide.bookingHref, guide.categorySlug)}>
            <Button variant="primary" size="md">
              <span>{guide.bookingCtaLabel}</span>
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <Link
            to="/guides"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#475569] hover:text-[#0057FF] transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست راهنماها</span>
          </Link>
        </div>
      </header>

      {/* جدول برآورد هزینه واقعی ۱۴۰۵ */}
      <section
        aria-label="حدود هزینه خدمات"
        className="rounded-3xl border border-[#E2E8F0] bg-white p-5 sm:p-7 space-y-4"
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-base sm:text-lg font-extrabold text-[#061138]">
            حدود هزینه {guide.categoryLabel} در {guide.city} (۱۴۰۵)
          </h2>
          <Link
            to={resolveGuideMinimalHref(guide.bookingHref, guide.categorySlug)}
            className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
          >
            مشاهده تعرفه دقیق سالن‌ها ←
          </Link>
        </div>

        <div className="divide-y divide-[#F1F5F9]">
          {guide.priceBreakdown.map((row) => (
            <div
              key={row.label}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#061138]">{row.label}</p>
                <p className="text-xs text-[#64748B]">{row.note}</p>
              </div>
              <p className="text-sm font-black text-[#0057FF] tabular-nums whitespace-nowrap shrink-0">
                {row.rangeToman}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* بدنه تحریریه مقاله با لینک‌های مستقیم به رزرو */}
      <div className="space-y-8">
        {guide.sections.map((sec) => (
          <section key={sec.heading} className="space-y-3.5">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#061138]">
              {sec.heading}
            </h2>
            {sec.paragraphs.map((p, idx) => (
              <p
                key={idx}
                className="text-sm sm:text-[15px] text-[#334155] leading-8"
              >
                {p}
              </p>
            ))}
            {sec.bullets && sec.bullets.length > 0 ? (
              <ul className="space-y-2 pt-1">
                {sec.bullets.map((b) => (
                  <li
                    key={b}
                    className="flex items-start gap-2 text-sm text-[#334155] leading-7"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#0057FF] shrink-0 mt-1.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {sec.inlineCta ? (
              <div className="mt-4 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-extrabold text-[#061138]">
                    {sec.inlineCta.label}
                  </p>
                  <p className="text-xs text-[#475569]">{sec.inlineCta.caption}</p>
                </div>
                <Link
                  to={resolveGuideMinimalHref(sec.inlineCta.href, guide.categorySlug)}
                  className="shrink-0"
                >
                  <Button variant="primary" size="sm">
                    <span>مشاهده و رزرو</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            ) : null}
          </section>
        ))}
      </div>

      {/* چک‌لیست مراقبت قبل و بعد از خدمت */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#061138]">
            <BookOpen className="w-4 h-4 text-[#0057FF]" />
            <h2 className="text-sm sm:text-base font-extrabold">
              نکات مهم پیش از مراجعه
            </h2>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm text-[#334155] leading-7">
            {guide.beforeCareChecklist.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-[#0057FF] font-black mt-0.5">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#061138]">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <h2 className="text-sm sm:text-base font-extrabold">
              مراقبت‌های بعد از انجام کار
            </h2>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm text-[#334155] leading-7">
            {guide.afterCareChecklist.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-[#10B981] font-black mt-0.5">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* اتصال مستقیم به سالن‌های فعال همین خدمت */}
      {matchingBusinesses.length > 0 ? (
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-extrabold text-[#061138]">
              مراکز پیشنهادی {guide.categoryLabel} در {guide.city}
            </h2>
            <Link
              to={resolveGuideMinimalHref(guide.bookingHref, guide.categorySlug)}
              className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
            >
              همه مراکز ←
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {matchingBusinesses.map((biz) => (
              <BusinessCard
                key={biz.id}
                business={biz}
                isFavorite={favoriteBusinessIds.includes(biz.id)}
                onToggleFavorite={toggleFavoriteBusiness}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* سایر راهنماهای مرتبط */}
      <section className="pt-6 border-t border-[#E2E8F0] space-y-4">
        <h2 className="text-sm sm:text-base font-extrabold text-[#061138]">
          سایر راهنماهای انتخاب و هزینه خدمات در اصفهان
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {relatedGuides.map((rel) => (
            <Link
              key={rel.slug}
              to={`/guides/${rel.slug}`}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#0057FF]/40 transition-colors space-y-1.5"
            >
              <p className="text-[11px] font-bold text-[#0057FF]">{rel.categoryLabel}</p>
              <p className="text-xs font-extrabold text-[#061138] leading-snug">
                {rel.shortTitle}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </article>
  );
};
