import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  FileWarning,
  Home,
  Inbox,
  Loader2,
  Search,
} from 'lucide-react';
import { Button } from './Button';
import { TimetoLogo } from './TimetoLogo';
import { useCustomerTheme } from '../../utils/customerTheme';
import { UIStateMode } from '../../types';

export interface StateBlockProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** ۱. حالت در حال بارگذاری (LoadingState) */
export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'در حال بارگذاری اطلاعات...',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-3xl border border-[#E6E0F5] bg-white p-8 text-center space-y-4 shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)]"
    >
      <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#EDE9FE] text-[#8B5CF6]">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
      <p className="text-sm font-semibold text-[#1E1B2E]">{label}</p>
      <div className="max-w-md mx-auto space-y-2.5 pt-2">
        <div className="h-3 bg-[#F3EEFF] rounded-full animate-pulse w-full" />
        <div className="h-3 bg-[#F3EEFF] rounded-full animate-pulse w-4/5 mx-auto" />
        <div className="h-3 bg-[#F3EEFF] rounded-full animate-pulse w-3/5 mx-auto" />
      </div>
    </div>
  );
};

/** ۲. حالت بدون داده (EmptyState) */
export const EmptyState: React.FC<StateBlockProps> = ({
  title = 'موردی برای نمایش یافت نشد',
  description = 'هنوز موردی در این بخش ثبت نشده یا فیلترهای انتخابی نتیجه‌ای ندارند.',
  actionLabel = 'بازنشانی فیلترها',
  onAction,
}) => {
  return (
    <div className="rounded-3xl border border-[#E6E0F5] bg-white p-8 sm:p-10 text-center space-y-3 shadow-[0_4px_20px_-4px_rgba(139,92,246,0.06)]">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#EDE9FE] text-[#8B5CF6]">
        <Inbox className="w-5 h-5" />
      </div>
      <h3 className="text-base font-semibold text-[#1E1B2E]">{title}</h3>
      <p className="text-xs sm:text-sm font-normal text-[#6B6480] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {onAction ? (
        <div className="pt-2">
          <Button variant="outline" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
};

/** ۳. حالت خطا در دریافت اطلاعات (ErrorState) */
export const ErrorState: React.FC<StateBlockProps> = ({
  title = 'خطا در دریافت اطلاعات',
  description = 'ارتباط با سرور برقرار نشد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
  actionLabel = 'تلاش مجدد',
  onAction,
}) => {
  return (
    <div
      role="alert"
      className="rounded-3xl border border-[#EF4444]/30 bg-[#FEF2F2]/80 p-6 sm:p-8 text-center space-y-3"
    >
      <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#FEE2E2] text-[#EF4444]">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <h3 className="text-base font-semibold text-[#1E1B2E]">{title}</h3>
      <p className="text-sm font-normal text-[#6B6480] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {onAction ? (
        <div className="pt-2">
          <Button variant="danger" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
};

/** ۴. حالت موفقیت عملیات (SuccessState) */
export const SuccessState: React.FC<StateBlockProps> = ({
  title = 'عملیات با موفقیت انجام شد',
  description = 'اطلاعات شما با موفقیت ثبت و به‌روزرسانی شد.',
  actionLabel = 'بازگشت',
  onAction,
}) => {
  return (
    <div
      role="status"
      className="rounded-3xl border border-[#10B981]/30 bg-[#ECFDF5]/70 p-6 sm:p-8 text-center space-y-3"
    >
      <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#D1FAE5] text-[#10B981]">
        <CheckCircle2 className="w-5 h-5" />
      </div>
      <h3 className="text-base font-semibold text-[#1E1B2E]">{title}</h3>
      <p className="text-sm font-normal text-[#6B6480] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {onAction ? (
        <div className="pt-2">
          <Button variant="outline" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
};

/** ۵. حالت فرم ناقص (IncompleteFormState) */
export const IncompleteFormState: React.FC<{
  errors?: string[];
  onDismiss?: () => void;
}> = ({
  errors = [
    'نام یا مشخصات الزامی وارد نشده است.',
    'فرمت شماره موبایل معتبر نیست (۱۱ رقم با شروع ۰۹).',
    'خدمت یا بازه زمانی مورد نظر انتخاب نشده است.',
  ],
  onDismiss,
}) => {
  return (
    <div
      role="alert"
      className="rounded-3xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-5 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-[#D97706] font-bold text-sm">
          <FileWarning className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <span>لطفاً موارد زیر را بررسی و تکمیل کنید:</span>
        </div>
        {onDismiss ? (
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            بستن
          </Button>
        ) : null}
      </div>
      <ul className="list-disc list-inside text-xs text-[#92400E] space-y-1.5 pr-1">
        {errors.map((err, i) => (
          <li key={i}>{err}</li>
        ))}
      </ul>
    </div>
  );
};

/** ۶. حالت صفحه یافت نشد (NotFoundState - 404) — طراحی مینیمال یکپارچه با ظاهر جدید تایم‌تو */
export const NotFoundState: React.FC<{ attemptedPath?: string }> = ({
  attemptedPath,
}) => {
  const navigate = useNavigate();
  const { theme } = useCustomerTheme();

  const handleGoBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate('/intro');
  };

  const cleanAttemptedPath =
    attemptedPath && attemptedPath !== '/' ? attemptedPath : '';

  return (
    <div
      data-testid="timeto-404-page"
      className="min-h-screen w-full bg-[#F6F8FC] dark:bg-[#070D1F] flex flex-col justify-between px-4 py-6 sm:py-10 transition-colors"
    >
      {/* نوار بالای مینیمال اختصاصی بدون منوی قدیمی */}
      <div className="w-full max-w-[520px] mx-auto">
        <div className="flex items-center justify-between mb-6 px-1">
          <button
            type="button"
            onClick={handleGoBack}
            data-testid="not-found-back-btn"
            aria-label="بازگشت به صفحه قبل"
            className="w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-[#E6EDF7] dark:border-slate-800 text-[#061138] dark:text-white hover:border-[#0057FF] hover:text-[#0057FF] flex items-center justify-center shadow-[0_4px_14px_rgba(6,17,56,0.05)] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <Link to="/intro" aria-label="صفحه اصلی تایم تو">
            <TimetoLogo
              size="sm"
              theme={theme === 'dark' ? 'dark' : 'light'}
              showPersianSubtitle={false}
            />
          </Link>
        </div>

        {/* کارت مرکزی مینیمال ۴۰۴ */}
        <section
          aria-labelledby="timeto-404-title"
          className="bg-white dark:bg-slate-900 rounded-[28px] border border-[#E6EDF7] dark:border-slate-800 shadow-[0_18px_50px_-24px_rgba(6,17,56,0.12)] px-6 py-9 sm:px-9 sm:py-11 text-center space-y-6"
        >
          {/* نشان گرافیکی مینیمال تقویم و مسیر */}
          <div className="mx-auto w-16 h-16 rounded-2xl bg-[#F0F5FF] dark:bg-slate-800 border border-[#DBE7FF] dark:border-slate-700 flex items-center justify-center">
            <svg
              viewBox="0 0 48 48"
              fill="none"
              aria-hidden="true"
              className="w-9 h-9"
            >
              <rect
                x="7"
                y="11"
                width="34"
                height="29"
                rx="8"
                stroke="#0057FF"
                strokeWidth="2.5"
              />
              <path
                d="M15 7V14M33 7V14M7 20H41"
                stroke="#0057FF"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M19.5 26.5L28.5 35.5M28.5 26.5L19.5 35.5"
                stroke="#061138"
                className="dark:stroke-white"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="space-y-2.5">
            <p
              aria-hidden="true"
              className="text-[58px] sm:text-[68px] font-black leading-none tracking-tight tabular-nums text-[#061138] dark:text-white"
            >
              ۴<span className="text-[#0057FF]">۰</span>۴
            </p>
            <h1
              id="timeto-404-title"
              className="text-xl sm:text-[23px] font-black text-[#061138] dark:text-white leading-snug text-balance"
            >
              صفحه مورد نظر پیدا نشد
            </h1>
            <p className="text-xs sm:text-[13.5px] leading-6 text-[#64748B] dark:text-slate-400 max-w-sm mx-auto">
              ممکن است لینک نوبت‌دهی تغییر کرده باشد یا آدرس صفحه اشتباه وارد
              شده باشد.
            </p>
            {cleanAttemptedPath ? (
              <p
                dir="ltr"
                className="text-[11px] font-mono text-[#94A3B8] dark:text-slate-500 pt-0.5 truncate max-w-xs mx-auto"
              >
                {cleanAttemptedPath}
              </p>
            ) : null}
          </div>

          {/* دکمه‌های اصلی با ارتفاع لمسی استاندارد */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <Link
              to="/intro"
              data-testid="not-found-home-btn"
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-[14px] bg-[#061138] dark:bg-[#0057FF] hover:bg-[#0057FF] text-white text-xs sm:text-[13px] font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors shadow-[0_10px_24px_-10px_rgba(6,17,56,0.35)]"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>بازگشت به صفحه اصلی</span>
            </Link>
            <Link
              to="/me?cat=all"
              data-testid="not-found-explore-btn"
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-[14px] bg-[#F1F5F9] dark:bg-slate-800 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 text-[#061138] dark:text-white text-xs sm:text-[13px] font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <Search className="w-4 h-4 text-[#0057FF] dark:text-[#38BDF8] shrink-0" />
              <span>مشاهده سالن‌ها</span>
            </Link>
          </div>

          {/* پیوندهای متنی کمکی زیر کارت */}
          <div className="pt-4 border-t border-[#F1F5F9] dark:border-slate-800 flex items-center justify-center gap-3 text-xs font-bold text-[#64748B] dark:text-slate-400">
            <button
              type="button"
              onClick={handleGoBack}
              className="inline-flex items-center gap-1 hover:text-[#0057FF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>صفحه قبل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-700">
              ·
            </span>
            <Link
              to="/me/help"
              className="hover:text-[#0057FF] transition-colors whitespace-nowrap"
            >
              ارتباط با پشتیبانی
            </Link>
          </div>
        </section>
      </div>

      {/* امضای مینیمال پایین صفحه */}
      <footer className="pt-8 text-center">
        <p
          dir="ltr"
          className="text-[11px] font-semibold text-[#94A3B8] tracking-wide"
        >
          POWERED BY <span className="font-extrabold text-[#475569]">timeto24.ir</span>
        </p>
      </footer>
    </div>
  );
};

export const StateSimulatorToolbar: React.FC<{
  mode: UIStateMode;
  onChange: (mode: UIStateMode) => void;
}> = ({ mode, onChange }) => {
  const options: { value: UIStateMode; label: string }[] = [
    { value: 'normal', label: 'نمای عادی' },
    { value: 'loading', label: 'در حال بارگذاری' },
    { value: 'empty', label: 'بدون داده' },
    { value: 'error', label: 'خطا' },
    { value: 'success', label: 'موفقیت' },
    { value: 'incomplete_form', label: 'فرم ناقص' },
  ];

  return (
    <div className="mb-6 rounded-3xl border border-[#E6E0F5] bg-[#F3EEFF] p-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
      <div className="text-xs font-medium text-[#6B6480]">
        پیش‌نمایش وضعیت‌های صفحه:
      </div>
      <div
        role="group"
        aria-label="تغییر وضعیت نمایش صفحه"
        className="flex flex-wrap items-center gap-1"
      >
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
              mode === opt.value
                ? 'bg-[#8B5CF6] text-white'
                : 'bg-white text-[#6B6480] hover:bg-[#EDE9FE] border border-[#E6E0F5]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
};
