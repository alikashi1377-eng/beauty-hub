import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  LayoutGrid,
  LayoutTemplate,
  List,
} from 'lucide-react';
import { BlogArticle } from '../../data/blogArticles';
import { toPersianDigits } from '../../utils/formatters';

export type BlogLoopLayoutMode = 'featured' | 'grid' | 'list';

interface BlogCoverMediaProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
}

export const BlogCoverMedia: React.FC<BlogCoverMediaProps> = ({
  src,
  alt,
  title,
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#061138] via-[#0B1E5B] to-[#0057FF] flex flex-col items-center justify-center p-5 text-center text-white ${className}`}
      >
        <BookOpen className="w-7 h-7 text-[#60A5FA] mb-2" />
        <span className="text-xs font-extrabold leading-relaxed line-clamp-2 max-w-[220px]">
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={480}
      height={300}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};

interface BlogLayoutSwitcherProps {
  value: BlogLoopLayoutMode;
  onChange: (mode: BlogLoopLayoutMode) => void;
  testIdPrefix?: string;
}

export const BlogLayoutSwitcher: React.FC<BlogLayoutSwitcherProps> = ({
  value,
  onChange,
  testIdPrefix = 'blog-layout',
}) => {
  const modes: Array<{
    id: BlogLoopLayoutMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'featured', label: 'ویژه', icon: LayoutTemplate },
    { id: 'grid', label: 'گرید', icon: LayoutGrid },
    { id: 'list', label: 'لیستی', icon: List },
  ];

  return (
    <div
      role="group"
      aria-label="تغییر حالت نمایش مقالات"
      className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF3FB] border border-[#E2E8F0] shrink-0"
    >
      {modes.map((mode) => {
        const IconComp = mode.icon;
        const active = value === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            aria-pressed={active}
            data-testid={`${testIdPrefix}-${mode.id}`}
            onClick={() => onChange(mode.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              active
                ? 'bg-white text-[#061138] shadow-2xs'
                : 'text-[#334155] hover:text-[#061138]'
            }`}
          >
            <IconComp className="w-3.5 h-3.5 shrink-0" />
            <span>{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
};

interface BlogLoopGridProps {
  articles: BlogArticle[];
  layout: BlogLoopLayoutMode;
  testId?: string;
}

export const BlogLoopGrid: React.FC<BlogLoopGridProps> = ({
  articles,
  layout,
  testId = 'blog-loop-grid',
}) => {
  if (articles.length === 0) {
    return null;
  }

  if (layout === 'list') {
    return (
      <div
        data-testid={testId}
        data-layout="list"
        className="rounded-2xl border border-[#E6EDF7] bg-white divide-y divide-[#E6EDF7] overflow-hidden"
      >
        {articles.map((article) => (
          <article
            key={article.slug}
            className="group p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 hover:bg-[#FAFCFF] transition-colors"
          >
            <Link
              to={`/blog/${article.slug}`}
              className="block w-full sm:w-44 aspect-[16/10] sm:aspect-[4/3] rounded-xl overflow-hidden bg-[#F1F5F9] shrink-0"
            >
              <BlogCoverMedia
                src={article.coverImage}
                alt={article.coverAlt}
                title={article.shortTitle}
                className="transition-transform duration-500 group-hover:scale-105"
              />
            </Link>

            <div className="flex-1 min-w-0 space-y-2 text-right">
              <div className="flex items-center flex-wrap gap-2 text-xs text-[#475569]">
                <span className="font-bold text-[#0057FF]">
                  {article.categoryLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {toPersianDigits(article.readTimeMinutes)} دقیقه مطالعه
                </span>
                <span aria-hidden="true">·</span>
                <span>{article.publishedJalali}</span>
              </div>

              <h3 className="text-base sm:text-lg font-black text-[#061138] leading-snug">
                <Link
                  to={`/blog/${article.slug}`}
                  className="hover:text-[#0057FF] transition-colors"
                >
                  {article.title}
                </Link>
              </h3>

              <p className="text-[13px] leading-6 text-[#475569] line-clamp-2">
                {article.excerpt}
              </p>

              <div className="pt-1">
                <Link
                  to={`/blog/${article.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:text-[#061138] transition-colors"
                >
                  <span>مطالعه مقاله</span>
                  <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    );
  }

  if (layout === 'featured' && articles.length >= 2) {
    const [leadArticle, ...restArticles] = articles;
    const sideArticles = restArticles.slice(0, 3);
    const overflowArticles = restArticles.slice(3);

    return (
      <div data-testid={testId} data-layout="featured" className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* مقاله شاخص بزرگ */}
          <article className="lg:col-span-7 group rounded-2xl border border-[#E6EDF7] bg-white overflow-hidden flex flex-col justify-between hover:border-[#0057FF]/40 transition-colors">
            <div>
              <Link
                to={`/blog/${leadArticle.slug}`}
                className="block aspect-[16/10] w-full overflow-hidden bg-[#F1F5F9]"
              >
                <BlogCoverMedia
                  src={leadArticle.coverImage}
                  alt={leadArticle.coverAlt}
                  title={leadArticle.shortTitle}
                  className="transition-transform duration-500 group-hover:scale-105"
                />
              </Link>
              <div className="p-5 sm:p-6 space-y-3 text-right">
                <div className="flex items-center flex-wrap gap-2 text-xs text-[#475569]">
                  <span className="font-bold text-[#0057FF]">
                    {leadArticle.categoryLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {toPersianDigits(leadArticle.readTimeMinutes)} دقیقه مطالعه
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{leadArticle.publishedJalali}</span>
                </div>

                <h3 className="text-lg sm:text-2xl font-black text-[#061138] leading-snug">
                  <Link
                    to={`/blog/${leadArticle.slug}`}
                    className="hover:text-[#0057FF] transition-colors"
                  >
                    {leadArticle.title}
                  </Link>
                </h3>

                <p className="text-[13.5px] sm:text-[14px] leading-7 text-[#475569]">
                  {leadArticle.excerpt}
                </p>
              </div>
            </div>

            <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#475569] truncate">
                {leadArticle.authorName}
              </span>
              <Link
                to={`/blog/${leadArticle.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:text-[#061138] whitespace-nowrap shrink-0 transition-colors"
              >
                <span>مطالعه کامل</span>
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
              </Link>
            </div>
          </article>

          {/* ستون کناری مقالات منتخب */}
          <div className="lg:col-span-5 flex flex-col gap-4 justify-between">
            {sideArticles.map((article) => (
              <article
                key={article.slug}
                className="group flex-1 rounded-2xl border border-[#E6EDF7] bg-white p-4 flex items-center gap-3.5 hover:border-[#0057FF]/40 transition-colors"
              >
                <Link
                  to={`/blog/${article.slug}`}
                  className="block w-24 h-24 sm:w-28 sm:h-24 rounded-xl overflow-hidden bg-[#F1F5F9] shrink-0"
                >
                  <BlogCoverMedia
                    src={article.coverImage}
                    alt={article.coverAlt}
                    title={article.shortTitle}
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                </Link>
                <div className="flex-1 min-w-0 space-y-1.5 text-right">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#475569]">
                    <span className="font-bold text-[#0057FF] truncate">
                      {article.categoryLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">
                      {toPersianDigits(article.readTimeMinutes)} دقیقه
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-[#061138] leading-snug line-clamp-2">
                    <Link
                      to={`/blog/${article.slug}`}
                      className="hover:text-[#0057FF] transition-colors"
                    >
                      {article.title}
                    </Link>
                  </h3>
                  <Link
                    to={`/blog/${article.slug}`}
                    className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0057FF]"
                  >
                    <span>مطالعه</span>
                    <ArrowLeft className="w-3 h-3 transition-transform group-hover:-translate-x-0.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* ادامه مقالات در گرید ۳ ستونه اگر بیش از ۴ مورد باشد */}
        {overflowArticles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {overflowArticles.map((article) => (
              <BlogGridCard key={article.slug} article={article} />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      data-layout="grid"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
    >
      {articles.map((article) => (
        <BlogGridCard key={article.slug} article={article} />
      ))}
    </div>
  );
};

const BlogGridCard: React.FC<{ article: BlogArticle }> = ({ article }) => (
  <article className="group rounded-2xl border border-[#E6EDF7] bg-white overflow-hidden flex flex-col justify-between hover:border-[#0057FF]/40 transition-colors">
    <div>
      <Link
        to={`/blog/${article.slug}`}
        className="block aspect-[16/10] w-full overflow-hidden bg-[#F1F5F9]"
      >
        <BlogCoverMedia
          src={article.coverImage}
          alt={article.coverAlt}
          title={article.shortTitle}
          className="transition-transform duration-500 group-hover:scale-105"
        />
      </Link>

      <div className="p-5 space-y-2.5 text-right">
        <div className="flex items-center flex-wrap gap-1.5 text-[11.5px] text-[#475569]">
          <span className="font-bold text-[#0057FF]">
            {article.categoryLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {toPersianDigits(article.readTimeMinutes)} دقیقه مطالعه
          </span>
          <span aria-hidden="true">·</span>
          <span>{article.publishedJalali}</span>
        </div>

        <h3 className="text-[15.5px] font-black text-[#061138] leading-snug line-clamp-2">
          <Link
            to={`/blog/${article.slug}`}
            className="hover:text-[#0057FF] transition-colors"
          >
            {article.title}
          </Link>
        </h3>

        <p className="text-[13px] leading-6 text-[#475569] line-clamp-2">
          {article.excerpt}
        </p>
      </div>
    </div>

    <div className="px-5 pb-5 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
      <span className="text-[11px] font-medium text-[#475569] truncate">
        {article.audience === 'BUSINESS' ? 'ویژه صاحبان کسب‌وکار' : 'ویژه مشتریان'}
      </span>
      <Link
        to={`/blog/${article.slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF] hover:text-[#061138] whitespace-nowrap shrink-0 transition-colors"
      >
        <span>مطالعه مقاله</span>
        <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
      </Link>
    </div>
  </article>
);
