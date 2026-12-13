import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Minus,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  BLOG_ARTICLES,
  BLOG_CATEGORIES,
  BlogCategoryId,
  filterBlogArticles,
  getBlogArticleBySlug,
  getRelatedBlogArticles,
} from '../../data/blogArticles';
import {
  BlogCoverMedia,
  BlogLayoutSwitcher,
  BlogLoopGrid,
  BlogLoopLayoutMode,
} from '../../components/public/BlogLoopGrid';
import { toPersianDigits } from '../../utils/formatters';
import { usePrototypeData } from '../../context/PrototypeDataContext';

/** صفحه اختصاصی آرشیو وبلاگ سئوشده تایم تو (/blog) */
export const BlogIndexPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | BlogCategoryId
  >('all');
  const [query, setQuery] = useState('');
  const [layoutMode, setLayoutMode] = useState<BlogLoopLayoutMode>('featured');

  const filteredArticles = useMemo(
    () => filterBlogArticles({ categoryId: selectedCategory, query }),
    [selectedCategory, query]
  );

  return (
    <div
      data-testid="timeto-blog-index-page"
      className="w-full bg-white text-[#061138]"
    >
      {/* هدر تحریریه بلاگ روی باند یخی تایم تو */}
      <section className="bg-[#F3F6FC] border-b border-[#E6EDF7] py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <nav
            aria-label="مسیر صفحه"
            className="flex items-center gap-2 text-xs text-[#64748B]"
          >
            <Link to="/intro" className="hover:text-[#0057FF] transition-colors">
              صفحه اصلی
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#061138] font-bold">وبلاگ تایم تو</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-3 text-right">
              <h1 className="text-2xl sm:text-4xl font-black text-[#061138] tracking-tight leading-snug">
                وبلاگ و مجله تخصصی تایم تو
              </h1>
              <p className="text-sm sm:text-[15px] leading-7 text-[#475569] max-w-2xl">
                راهنماهای عملی برای رشد سالن‌های زیبایی، کاهش کنسلی نوبت‌ها و
                افزایش رزرو آنلاین؛ به‌همراه نکات تخصصی انتخاب مراکز استاندارد
                برای مشتریان.
              </p>
            </div>

            {/* جعبه جست‌وجوی لحظه‌ای مقالات */}
            <div className="lg:col-span-5">
              <div className="flex items-center gap-2.5 bg-white border border-[#D8E1EE] focus-within:border-[#0057FF] rounded-xl px-3.5 h-12 transition-colors">
                <Search className="w-4 h-4 text-[#64748B] shrink-0" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="جست‌وجو در مقالات بلاگ..."
                  aria-label="جست‌وجو در مقالات وبلاگ تایم تو"
                  data-testid="blog-search-input"
                  className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#061138] placeholder:text-[#94A3B8] focus:outline-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="پاک کردن جست‌وجو"
                    className="p-1 rounded-lg text-[#64748B] hover:text-[#061138] hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          {/* لینک متقابل به راهنمای تعرفه و هزینه‌ها */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0]">
            <p className="text-xs text-[#475569]">
              به دنبال برآورد هزینه واقعی خدمات زیبایی (لیزر، کراتین، ناخن و
              عروس) هستید؟
            </p>
            <Link
              to="/guides"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:text-[#061138] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>مشاهده مرکز آموزش و راهنمای هزینه‌ها</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* نوار فیلتر دسته‌بندی + انتخابگر چیدمان لوپ گرید + لیست مقالات */}
      <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6EDF7]">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {BLOG_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`blog-cat-tab-${cat.id}`}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#061138] text-white'
                        : 'bg-[#F3F6FC] text-[#334155] hover:bg-[#E6EEF9] hover:text-[#061138]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
              <span className="text-xs font-medium text-[#64748B] tabular-nums whitespace-nowrap">
                {toPersianDigits(filteredArticles.length)} از{' '}
                {toPersianDigits(BLOG_ARTICLES.length)} مقاله
              </span>
              <BlogLayoutSwitcher
                value={layoutMode}
                onChange={setLayoutMode}
                testIdPrefix="blog-page-layout"
              />
            </div>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="rounded-2xl border border-[#E6EDF7] bg-[#F8FAFC] p-10 text-center space-y-3">
              <p className="text-base font-black text-[#061138]">
                مقاله‌ای با این عبارت پیدا نشد
              </p>
              <p className="text-xs sm:text-sm text-[#64748B]">
                عبارت جست‌وجو را کوتاه‌تر کنید یا همه دسته‌بندی‌ها را نمایش
                دهید.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedCategory('all');
                  }}
                  className="px-5 py-2.5 rounded-[10px] bg-[#061138] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  نمایش همه مقالات
                </button>
              </div>
            </div>
          ) : (
            <BlogLoopGrid
              articles={filteredArticles}
              layout={layoutMode}
              testId="blog-archive-loop"
            />
          )}
        </div>
      </section>

      {/* بنر دعوت به اقدام یکپارچه با ظاهر برند جدید */}
      <section className="py-14 sm:py-18 px-4 sm:px-6 lg:px-8 bg-[#F3F6FC] border-t border-[#E6EDF7]">
        <div className="max-w-5xl mx-auto rounded-3xl bg-[#061138] text-white p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 text-right max-w-xl">
            <h2 className="text-xl sm:text-2xl font-black leading-snug">
              آماده‌ای نوبت‌دهی کسب‌وکارت رو آنلاین و بی‌دردسر کنی؟
            </h2>
            <p className="text-xs sm:text-sm text-white/80 leading-7">
              همین حالا با هدیه ۱۰ نوبت رایگان در ۷ روز اول و کارمزد ۰٪ صفحه
              رزرو اختصاصی خودت رو در تایم‌تو بساز.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/business/register"
              className="px-6 py-3 rounded-[10px] bg-[#0057FF] hover:bg-[#1E6BFF] text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap"
            >
              راه‌اندازی رایگان پنل
            </Link>
            <Link
              to="/me"
              className="px-5 py-3 rounded-[10px] bg-white/10 hover:bg-white/18 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
            >
              مشاهده سالن‌ها و رزرو
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

/** صفحه اختصاصی مطالعه هر مقاله بلاگ (/blog/:slug) */
export const BlogArticlePage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const { showToast } = usePrototypeData();
  const article = getBlogArticleBySlug(slug);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [copied, setCopied] = useState(false);

  if (!article) {
    return (
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-lg mx-auto rounded-3xl border border-[#E6EDF7] bg-[#F8FAFC] p-8 text-center space-y-4">
          <h1 className="text-xl font-black text-[#061138]">
            مقاله مورد نظر پیدا نشد
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] leading-7">
            ممکن است آدرس مقاله تغییر کرده باشد. می‌توانید تمام مقالات تخصصی
            تایم‌تو را در صفحه اصلی وبلاگ مطالعه کنید.
          </p>
          <div className="pt-2">
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-[#061138] hover:bg-[#0057FF] text-white text-xs font-extrabold transition-colors"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>بازگشت به وبلاگ تایم تو</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const relatedArticles = getRelatedBlogArticles(
    article.slug,
    article.categoryId,
    3
  );

  const handleCopyArticleUrl = () => {
    const url =
      typeof window !== 'undefined'
        ? window.location.href
        : `https://timeto24.ir/blog/${article.slug}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url);
    }
    setCopied(true);
    showToast('لینک مقاله کپی شد.');
    window.setTimeout(() => setCopied(false), 2200);
  };

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <article
      data-testid="timeto-blog-article-page"
      className="w-full bg-white text-[#061138]"
    >
      {/* هدر مقاله */}
      <header className="bg-[#F3F6FC] border-b border-[#E6EDF7] py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-5">
          <nav
            aria-label="مسیر صفحه"
            className="flex items-center flex-wrap gap-2 text-xs text-[#64748B]"
          >
            <Link to="/intro" className="hover:text-[#0057FF] transition-colors">
              صفحه اصلی
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/blog" className="hover:text-[#0057FF] transition-colors">
              وبلاگ تایم تو
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#061138] font-bold truncate">
              {article.shortTitle}
            </span>
          </nav>

          <div className="flex items-center flex-wrap gap-2.5 text-xs text-[#64748B]">
            <span className="font-bold text-[#0057FF]">
              {article.categoryLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>{toPersianDigits(article.readTimeMinutes)} دقیقه مطالعه</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>انتشار: {article.publishedJalali}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#061138] leading-snug tracking-tight">
            {article.title}
          </h1>

          <p className="text-sm sm:text-base leading-8 text-[#475569]">
            {article.excerpt}
          </p>

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <span className="font-extrabold text-[#061138]">
                {article.authorName}
              </span>
              <span className="text-[#64748B] mr-2">
                — {article.authorRole}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyArticleUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D8E1EE] hover:border-[#0057FF] text-xs font-bold text-[#061138] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#059669]" />
                  <span>لینک کپی شد</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#0057FF]" />
                  <span>کپی لینک مقاله</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* تصویر شاخص + بدنه دو ستونه خوانا */}
      <div className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-10">
          <div className="max-w-4xl mx-auto aspect-[16/9] rounded-3xl overflow-hidden bg-[#F1F5F9] border border-[#E6EDF7]">
            <BlogCoverMedia
              src={article.coverImage}
              alt={article.coverAlt}
              title={article.title}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* ستون اصلی متن مقاله */}
            <div className="lg:col-span-8 space-y-9 text-right">
              {/* خلاصه نکات کلیدی */}
              {article.keyTakeaways.length > 0 ? (
                <section
                  aria-label="نکات کلیدی مقاله"
                  className="rounded-2xl bg-[#F3F6FC] border border-[#E2E8F0] p-5 sm:p-6 space-y-3"
                >
                  <h2 className="text-sm sm:text-base font-black text-[#061138]">
                    خلاصه نکات کلیدی این مقاله
                  </h2>
                  <ul className="space-y-2.5">
                    {article.keyTakeaways.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#334155] leading-7"
                      >
                        <span className="mt-1.5 w-4 h-4 rounded-full bg-[#E0ECFF] text-[#0057FF] flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" strokeWidth={2.8} />
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {/* بخش‌های محتوایی مقاله */}
              <div className="space-y-8">
                {article.sections.map((section) => (
                  <section
                    key={section.id}
                    id={section.id}
                    className="space-y-3.5 scroll-mt-24"
                  >
                    <h2 className="text-lg sm:text-2xl font-black text-[#061138] leading-snug">
                      {section.heading}
                    </h2>
                    {section.paragraphs.map((paragraph, pIdx) => (
                      <p
                        key={pIdx}
                        className="text-sm sm:text-[15.5px] leading-8 text-[#334155]"
                      >
                        {paragraph}
                      </p>
                    ))}
                    {section.bullets && section.bullets.length > 0 ? (
                      <ul className="space-y-2.5 pt-1">
                        {section.bullets.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2.5 text-sm leading-7 text-[#334155]"
                          >
                            <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#0057FF] shrink-0" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </section>
                ))}
              </div>

              {/* سوالات متداول اختصاصی مقاله (هماهنگ با اسکیمای FAQPage) */}
              {article.faqs.length > 0 ? (
                <section
                  aria-label="سوالات متداول این مقاله"
                  className="pt-6 border-t border-[#E6EDF7] space-y-4"
                >
                  <h2 className="text-lg sm:text-xl font-black text-[#061138]">
                    سوالات متداول
                  </h2>
                  <div className="space-y-2.5">
                    {article.faqs.map((faq, idx) => {
                      const isOpen = openFaqIdx === idx;
                      return (
                        <div
                          key={faq.question}
                          className="rounded-xl bg-[#F6F8FC] border border-[#EDF1F8] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenFaqIdx(isOpen ? null : idx)
                            }
                            aria-expanded={isOpen}
                            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-right cursor-pointer hover:bg-[#EFF4FB] transition-colors"
                          >
                            <span className="text-sm font-bold text-[#061138]">
                              {faq.question}
                            </span>
                            <span className="w-6 h-6 rounded-full flex items-center justify-center text-[#061138] shrink-0">
                              {isOpen ? (
                                <Minus className="w-4 h-4" />
                              ) : (
                                <Plus className="w-4 h-4" />
                              )}
                            </span>
                          </button>
                          {isOpen ? (
                            <div className="px-5 pb-4 pt-1 text-[13.5px] leading-7 text-[#475569] border-t border-[#E6ECF5]">
                              {faq.answer}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {/* کارت دعوت به اقدام متناسب با مخاطب مقاله */}
              <section className="rounded-2xl bg-[#061138] text-white p-6 sm:p-7 space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-lg sm:text-xl font-black leading-snug">
                    {article.cta.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-white/80 leading-7">
                    {article.cta.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={article.cta.href}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#0057FF] hover:bg-[#1E6BFF] text-white text-xs sm:text-sm font-extrabold transition-colors"
                  >
                    <span>{article.cta.buttonLabel}</span>
                    <ArrowLeft className="w-4 h-4" />
                  </Link>
                  {article.relatedGuideSlug ? (
                    <Link
                      to={`/guides/${article.relatedGuideSlug}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-white/10 hover:bg-white/18 text-white text-xs font-bold transition-colors"
                    >
                      <span>مشاهده جدول هزینه مرتبط</span>
                    </Link>
                  ) : null}
                </div>
              </section>
            </div>

            {/* ستون کناری چسبان: فهرست مطالب و اقدام سریع */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
              <div className="rounded-2xl border border-[#E6EDF7] bg-[#F8FAFC] p-5 space-y-3 text-right">
                <h2 className="text-xs font-black text-[#061138]">
                  فهرست سرفصل‌های مقاله
                </h2>
                <ul className="space-y-2">
                  {article.sections.map((section, idx) => (
                    <li key={section.id}>
                      <button
                        type="button"
                        onClick={() => scrollToHeading(section.id)}
                        className="w-full text-right text-xs font-semibold text-[#475569] hover:text-[#0057FF] leading-6 transition-colors cursor-pointer"
                      >
                        {toPersianDigits(idx + 1)}. {section.heading}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#E6EDF7] bg-white p-5 space-y-3 text-right">
                <h3 className="text-sm font-black text-[#061138]">
                  همه مطالب آموزشی در یک جا
                </h3>
                <p className="text-xs leading-6 text-[#64748B]">
                  از مدیریت تقویم سالن تا راهنمای انتخاب مراکز زیبایی و برآورد
                  تعرفه‌های سال ۱۴۰۵.
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  <Link
                    to="/blog"
                    className="inline-flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F3F6FC] hover:bg-[#E8F0FE] text-xs font-extrabold text-[#061138] transition-colors"
                  >
                    <span>همه مقالات وبلاگ</span>
                    <ArrowLeft className="w-3.5 h-3.5 text-[#0057FF]" />
                  </Link>
                  <Link
                    to="/guides"
                    className="inline-flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F3F6FC] hover:bg-[#E8F0FE] text-xs font-extrabold text-[#061138] transition-colors"
                  >
                    <span>راهنمای هزینه‌ها و انتخاب سالن</span>
                    <ArrowLeft className="w-3.5 h-3.5 text-[#0057FF]" />
                  </Link>
                </div>
              </div>
            </aside>
          </div>

          {/* مقالات مرتبط */}
          {relatedArticles.length > 0 ? (
            <section className="pt-10 border-t border-[#E6EDF7] space-y-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg sm:text-2xl font-black text-[#061138]">
                  مقالات مرتبط برای مطالعه بیشتر
                </h2>
                <Link
                  to="/blog"
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:text-[#061138] whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>مشاهده همه</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
              <BlogLoopGrid
                articles={relatedArticles}
                layout="grid"
                testId="blog-related-loop"
              />
            </section>
          ) : null}
        </div>
      </div>
    </article>
  );
};
