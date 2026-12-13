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
  Sparkles,
  Star,
} from 'lucide-react';
import {
  getLocalSeoGuideBySlug,
  LOCAL_SEO_GUIDES,
} from '../../data/seoGuides';
import { BLOG_ARTICLES } from '../../data/blogArticles';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { isBusinessReadyForPublicDisplay } from '../../components/business/BusinessProfileCompletionWidget';
import { formatPriceToman, toPersianDigits } from '../../utils/formatters';
import { buildMinimalDiscoveryUrl } from '../../utils/customerPortalLogic';
import { BusinessItem } from '../../types';

const resolveGuideMinimalHref = (href: string, fallbackCategorySlug: string): string => {
  if (!href.startsWith('/search')) return href;
  const queryPart = href.includes('?') ? href.slice(href.indexOf('?') + 1) : '';
  const params = new URLSearchParams(queryPart);
  return buildMinimalDiscoveryUrl({
    category: params.get('category') || fallbackCategorySlug,
    query: params.get('q'),
  });
};

const ModernSalonPreviewCard: React.FC<{ business: BusinessItem }> = ({ business }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <Link
      to={`/me/book/${business.slug}`}
      className="group rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col hover:border-[#0057FF]/40 hover:shadow-[0_14px_30px_-18px_rgba(6,17,56,0.22)] transition-all"
    >
      <div className="relative aspect-[16/10] w-full bg-[#EEF3FB] overflow-hidden">
        {business.coverUrl && !imgError ? (
          <img
            src={business.coverUrl}
            alt={business.name}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#061138] via-[#0B246A] to-[#0057FF] flex flex-col items-center justify-center gap-1.5 text-white/90 p-4">
            <Sparkles className="w-6 h-6" />
            <span className="text-[11px] font-bold truncate max-w-full">
              {business.typeLabel}
            </span>
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-[#64748B]">
            <span className="font-bold text-[#0057FF]">{business.typeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="w-3 h-3" />
              {business.neighborhood || business.city}
            </span>
            {business.rating > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-bold text-[#061138] tabular-nums">
                  <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                  {toPersianDigits(business.rating.toFixed(1))}
                </span>
              </>
            ) : null}
          </div>

          <h3 className="text-sm font-black text-[#061138] group-hover:text-[#0057FF] transition-colors leading-snug line-clamp-1">
            {business.name}
          </h3>

          {business.shortDescription ? (
            <p className="text-xs text-[#64748B] leading-relaxed line-clamp-2">
              {business.shortDescription}
            </p>
          ) : null}
        </div>

        <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs">
          {business.startingPriceToman ? (
            <span className="font-bold text-[#475569] tabular-nums">
              شروع از {formatPriceToman(business.startingPriceToman)}
            </span>
          ) : (
            <span className="font-medium text-[#64748B]">رزرو آنلاین فعال</span>
          )}
          <span className="inline-flex items-center gap-1 font-extrabold text-[#0057FF] whitespace-nowrap shrink-0">
            رزرو نوبت
            <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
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

  const highlightedBlogArticles = BLOG_ARTICLES.slice(0, 2);

  return (
    <div dir="rtl" className="bg-white min-h-[70vh]">
      {/* هدر مدرن و یکپارچه با برند جدید تایم‌تو */}
      <section className="bg-[#F3F6FC] border-b border-[#E6ECF7] pt-10 pb-10 sm:pt-14 sm:pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-5">
          <nav
            aria-label="مسیر صفحه"
            className="flex items-center gap-2 text-xs text-[#64748B]"
          >
            <Link to="/" className="hover:text-[#0057FF] transition-colors">
              صفحه اصلی
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#061138] font-bold">مرکز آموزش و راهنماها</span>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-extrabold text-[#0057FF]">
                راهنمای هزینه‌ها، انتخاب سالن و مراقبت‌های زیبایی
              </p>
              <h1 className="text-2xl sm:text-4xl font-black text-[#061138] leading-tight tracking-tight">
                مرکز آموزش و راهنمای انتخاب خدمات زیبایی
              </h1>
              <p className="text-sm sm:text-[15px] text-[#475569] leading-7">
                پیش از رزرو آنلاین، برآورد شفاف هزینه‌های ۱۴۰۵، مقایسه روش‌ها و
                چک‌لیست مراقبت قبل و بعد هر خدمت را بخوانید و مستقیم به صفحه رزرو
                سالن‌های تاییدشده بروید.
              </p>
            </div>

            <Link
              to="/blog"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-xs font-extrabold text-[#061138] hover:text-[#0057FF] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              <BookOpen className="w-4 h-4 text-[#0057FF]" />
              <span>مشاهده وبلاگ تایم‌تو</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* تب‌های فیلتر دسته‌بندی */}
          <div className="pt-2 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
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
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === slug
                    ? 'bg-[#061138] text-white'
                    : 'bg-white border border-[#E2E8F0] text-[#334155] hover:border-[#0057FF] hover:text-[#0057FF]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* فهرست راهنماهای تخصصی */}
      <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-5xl mx-auto space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visibleGuides.map((guide) => {
              const firstPrice = guide.priceBreakdown[0];
              return (
                <article
                  key={guide.slug}
                  className="group rounded-3xl border border-[#E2E8F0] bg-white p-6 flex flex-col justify-between gap-5 hover:border-[#0057FF]/40 hover:shadow-[0_14px_34px_-20px_rgba(6,17,56,0.22)] transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center flex-wrap gap-2 text-xs text-[#64748B]">
                      <span className="font-extrabold text-[#0057FF]">
                        {guide.categoryLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{guide.city}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {toPersianDigits(guide.readTimeMinutes)} دقیقه مطالعه
                      </span>
                    </div>

                    <h2 className="text-base sm:text-lg font-black text-[#061138] leading-snug">
                      <Link
                        to={`/guides/${guide.slug}`}
                        className="group-hover:text-[#0057FF] transition-colors"
                      >
                        {guide.title}
                      </Link>
                    </h2>

                    <p className="text-xs sm:text-sm text-[#475569] leading-7">
                      {guide.summary}
                    </p>

                    {firstPrice ? (
                      <div className="pt-2 flex items-center justify-between gap-2 text-xs text-[#64748B] border-t border-[#F1F5F9]">
                        <span className="truncate">{firstPrice.label}</span>
                        <span className="font-extrabold text-[#061138] tabular-nums whitespace-nowrap shrink-0">
                          {firstPrice.rangeToman}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
                    <Link
                      to={`/guides/${guide.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:text-[#061138] transition-colors whitespace-nowrap shrink-0"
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
              );
            })}
          </div>

          {/* پیوند متقابل به مقالات وبلاگ تایم‌تو */}
          <div className="rounded-3xl bg-[#F3F6FC] border border-[#E2E8F0] p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-[#0057FF]">
                  از وبلاگ تایم‌تو
                </p>
                <h2 className="text-lg sm:text-xl font-black text-[#061138]">
                  مقالات مدیریت سالن، رشد درآمد و آموزش نوبت‌دهی آنلاین
                </h2>
              </div>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:text-[#061138] transition-colors whitespace-nowrap shrink-0"
              >
                <span>مشاهده همه مقالات وبلاگ</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {highlightedBlogArticles.map((art) => (
                <Link
                  key={art.slug}
                  to={`/blog/${art.slug}`}
                  className="rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0057FF]/40 p-4 flex flex-col justify-between gap-2.5 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                      <span className="font-bold text-[#0057FF]">
                        {art.categoryLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {toPersianDigits(art.readTimeMinutes)} دقیقه مطالعه
                      </span>
                    </div>
                    <h3 className="text-sm font-black text-[#061138] leading-snug">
                      {art.title}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0057FF]">
                    مطالعه مقاله
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export const GuideDetailPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const guide = getLocalSeoGuideBySlug(slug);
  const { businesses, services, specialists } = usePrototypeData();

  if (!guide) {
    return (
      <div dir="rtl" className="bg-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-lg mx-auto rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center space-y-4">
          <h1 className="text-xl font-black text-[#061138]">
            راهنمای مورد نظر پیدا نشد
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] leading-7">
            می‌توانید فهرست کامل راهنماهای هزینه و انتخاب سالن یا مقالات وبلاگ
            تایم‌تو را مشاهده کنید.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/guides"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors whitespace-nowrap"
            >
              مشاهده همه راهنماها
            </Link>
            <Link
              to="/blog"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-[#061138] text-xs font-extrabold transition-colors whitespace-nowrap"
            >
              وبلاگ تایم‌تو
            </Link>
          </div>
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

  const relatedBlogArticle = BLOG_ARTICLES.find(
    (a) => a.relatedGuideSlug === guide.slug
  );

  return (
    <article dir="rtl" className="bg-white">
      {/* هدر تحریریه مدرن */}
      <header className="bg-[#F3F6FC] border-b border-[#E6ECF7] pt-10 pb-10 sm:pt-14 sm:pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-5">
          <nav
            aria-label="مسیر صفحه"
            className="flex items-center flex-wrap gap-2 text-xs text-[#64748B]"
          >
            <Link to="/" className="hover:text-[#0057FF] transition-colors">
              صفحه اصلی
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/guides" className="hover:text-[#0057FF] transition-colors">
              مرکز آموزش و راهنماها
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#061138] font-bold truncate">
              {guide.shortTitle}
            </span>
          </nav>

          <div className="flex items-center flex-wrap gap-2.5 text-xs text-[#64748B]">
            <span className="font-extrabold text-[#0057FF]">
              {guide.categoryLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
              <span>{guide.city}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#64748B]" />
              <span>{toPersianDigits(guide.readTimeMinutes)} دقیقه مطالعه</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>بروزرسانی: {guide.updatedJalali}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#061138] leading-tight tracking-tight">
            {guide.title}
          </h1>

          <p className="text-sm sm:text-base text-[#334155] leading-8">
            {guide.summary}
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <Link
              to={resolveGuideMinimalHref(guide.bookingHref, guide.categorySlug)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap"
            >
              <span>{guide.bookingCtaLabel}</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Link
              to="/guides"
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0057FF] text-xs font-extrabold text-[#334155] hover:text-[#0057FF] transition-colors whitespace-nowrap"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>همه راهنماها</span>
            </Link>
          </div>
        </div>
      </header>

      {/* محتوای اصلی */}
      <div className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-10">
          {/* جدول برآورد هزینه واقعی ۱۴۰۵ */}
          <section
            aria-label="حدود هزینه خدمات"
            className="rounded-3xl border border-[#E2E8F0] bg-[#FAFCFF] p-5 sm:p-7 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-base sm:text-lg font-black text-[#061138]">
                حدود هزینه {guide.categoryLabel} در {guide.city} (۱۴۰۵)
              </h2>
              <Link
                to={resolveGuideMinimalHref(guide.bookingHref, guide.categorySlug)}
                className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
              >
                مشاهده تعرفه دقیق سالن‌ها ←
              </Link>
            </div>

            <div className="divide-y divide-[#E6ECF7]">
              {guide.priceBreakdown.map((row) => (
                <div
                  key={row.label}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-extrabold text-[#061138]">
                      {row.label}
                    </p>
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
                <h2 className="text-lg sm:text-xl font-black text-[#061138]">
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
                  <ul className="space-y-2.5 pt-1">
                    {sec.bullets.map((b) => (
                      <li
                        key={b}
                        className="flex items-start gap-2.5 text-sm text-[#334155] leading-7"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#0057FF] shrink-0 mt-1.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {sec.inlineCta ? (
                  <div className="mt-4 rounded-2xl border border-[#CBD5E1] bg-[#F3F6FC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <p className="text-sm font-black text-[#061138]">
                        {sec.inlineCta.label}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {sec.inlineCta.caption}
                      </p>
                    </div>
                    <Link
                      to={resolveGuideMinimalHref(
                        sec.inlineCta.href,
                        guide.categorySlug
                      )}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>مشاهده و رزرو</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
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
                <h2 className="text-sm sm:text-base font-black">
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
                <h2 className="text-sm sm:text-base font-black">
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

          {/* پیوند متقابل به مقاله مرتبط در وبلاگ */}
          {relatedBlogArticle ? (
            <div className="rounded-3xl bg-[#061138] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-[#60A5FA]">
                  مقاله تکمیلی در وبلاگ تایم‌تو
                </p>
                <p className="text-sm sm:text-base font-black leading-snug">
                  {relatedBlogArticle.title}
                </p>
              </div>
              <Link
                to={`/blog/${relatedBlogArticle.slug}`}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0057FF] hover:bg-[#1D6BFF] text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
              >
                <span>مطالعه مقاله</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : null}

          {/* اتصال مستقیم به سالن‌های فعال همین خدمت با کارت مدرن */}
          {matchingBusinesses.length > 0 ? (
            <section className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base sm:text-lg font-black text-[#061138]">
                  مراکز پیشنهادی {guide.categoryLabel} در {guide.city}
                </h2>
                <Link
                  to={resolveGuideMinimalHref(
                    guide.bookingHref,
                    guide.categorySlug
                  )}
                  className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
                >
                  همه مراکز ←
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {matchingBusinesses.map((biz) => (
                  <ModernSalonPreviewCard key={biz.id} business={biz} />
                ))}
              </div>
            </section>
          ) : null}

          {/* سایر راهنماهای مرتبط */}
          <section className="pt-8 border-t border-[#E2E8F0] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm sm:text-base font-black text-[#061138]">
                سایر راهنماهای انتخاب و هزینه خدمات
              </h2>
              <Link
                to="/blog"
                className="text-xs font-extrabold text-[#0057FF] hover:underline whitespace-nowrap shrink-0"
              >
                وبلاگ تایم‌تو ←
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedGuides.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/guides/${rel.slug}`}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#0057FF]/40 transition-colors space-y-1.5"
                >
                  <p className="text-[11px] font-extrabold text-[#0057FF]">
                    {rel.categoryLabel}
                  </p>
                  <p className="text-xs font-extrabold text-[#061138] leading-snug">
                    {rel.shortTitle}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </article>
  );
};
