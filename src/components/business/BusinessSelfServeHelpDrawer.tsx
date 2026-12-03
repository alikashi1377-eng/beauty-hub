import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  HelpCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { toPersianDigits } from '../../utils/formatters';
import type { BusinessProfileCompletionSummary } from './BusinessProfileCompletionWidget';

interface ContextualGuideSection {
  routeMatch: string;
  title: string;
  summary: string;
  steps: string[];
  quickTip: string;
}

const CONTEXTUAL_GUIDES: ContextualGuideSection[] = [
  {
    routeMatch: '/app/profile',
    title: 'راهنمای مشخصات، عکس پروفایل و لاین‌ها',
    summary:
      'اطلاعات هویتی، عکس پروفایل/بنر و موقعیت نقشه شما در ویترین عمومی نمایش داده می‌شود.',
    steps: [
      'روی دایره عکس پروفایل یا کادر بنر بزنید و تصویر را انتخاب و برش دهید (در این صفحه جابه‌جایی با کشیدن غیرفعال است تا اشتباهاً صفحه عوض نشود).',
      'نشانی دقیق متنی را بنویسید و پین نقشه را روی موقعیت واقعی مجموعه قرار دهید.',
      'لاین‌هایی که در ثبت‌نام انتخاب کردید ذخیره شده‌اند؛ هر زمان خواستید از دکمه «ویرایش یا افزودن لاین» می‌توانید لاین جدید یا دلخواه اضافه کنید.',
    ],
    quickTip:
      'اگر متخصص مستقل هستید و در سالن یا کلینیک فعالیت می‌کنید، از بخش پایین همین صفحه می‌توانید نمایش یا مخفی‌کردن نام سالن را تنظیم کنید.',
  },
  {
    routeMatch: '/app/services',
    title: 'راهنمای تعریف خدمات، پکیج‌ها و تعرفه‌ها',
    summary:
      'فقط خدمات مرتبط با حوزه‌ها و لاین‌های انتخابی خودتان در کیت آماده و لیست دسته‌بندی‌ها نمایش داده می‌شود.',
    steps: [
      'برای سرعت بالا، دکمه «کیت آماده» را بزنید تا خدمات پیشنهادی دقیقاً متناسب با لاین‌های شما باز شود.',
      'برای هر خدمت می‌توانید مدل قیمت مقطوع، بازه‌ای (از-تا) یا از پایه تعیین کنید و زمان دقیق انجام را بزنید.',
      'اگر لاین دلخواه تعریف کرده‌اید، مستقیم با دکمه «افزودن خدمت تکی» یا «پکیج جدید» خدمات آن لاین را بسازید.',
    ],
    quickTip:
      'مدت زمان هر خدمت مستقیماً روی زمان‌های خالی تقویم شما اثر می‌گذارد تا تداخل نوبت رخ ندهد.',
  },
  {
    routeMatch: '/app/working-hours',
    title: 'راهنمای ساعات کاری و بازه استراحت',
    summary:
      'مشتریان فقط در روزهای باز و خارج از بازه استراحت شما می‌توانند نوبت رزرو کنند.',
    steps: [
      'روزهای تعطیل را خاموش کنید تا هیچ نوبتی در آن روزها قابل انتخاب نباشد.',
      'اگر بین روز استراحت دارید، حالت «دو شیفته (با استراحت بین روز)» را فعال کرده و ساعت شروع و پایان هر دو شیفت را تنظیم کنید.',
      'در پایان حتماً دکمه ذخیره را بزنید تا بلافاصله روی صفحه رزرو مشتریان اعمال شود.',
    ],
    quickTip:
      'بازه‌های استراحت به صورت خودکار در تقویم رزرو مسدود می‌شوند و مشتری امکان انتخاب ساعت استراحت را نخواهد داشت.',
  },
  {
    routeMatch: '/app/staff',
    title: 'راهنمای مدیریت تیم، متخصصان مستقل و تخصیص لاین',
    summary:
      'در سالن‌ها و کلینیک‌ها هم می‌توانید پرسنل داخلی تعریف کنید و هم متخصصان دارای پنل مستقل را متصل نمایید.',
    steps: [
      'در کارت «تخصیص لاین‌های خدماتی به متخصصان»، روی هر لاین بزنید و متخصصان همان لاین را با ۱ کلیک انتخاب کنید.',
      'اگر متخصص پنل شخصی در تایم‌تو دارد، از تب «متخصصان متصل» شماره او را دعوت کنید تا نوبت‌ها و پیام‌هایش جدا از مدیر مدیریت شود.',
      'برای هر متخصص همکار می‌توانید تعیین کنید تسویه بیعانه مستقل به حساب خودش باشد یا از طریق حساب مجموعه با درصد توافقی.',
    ],
    quickTip:
      'تغییر درصد یا تغییر تسویه از مستقل به حساب مجموعه برای متخصص فعال، نیازمند تایید خود متخصص در پنلش است.',
  },
  {
    routeMatch: '/app/calendar',
    title: 'راهنمای تقویم و ثبت نوبت دستی',
    summary:
      'تمام نوبت‌های آنلاین و دستی (تلفنی/حضوری) به تفکیک هر متخصص در تقویم همگام هستند.',
    steps: [
      'از فیلتر بالای تقویم می‌توانید نوبت‌های همه تیم یا یک متخصص خاص را ببینید.',
      'با دکمه «ثبت نوبت دستی» نوبت مشتریان حضوری/تلفنی را ثبت کنید تا هم آن ساعت برای بقیه پر شود و هم پیامک یادآور برای مشتری ارسال گردد.',
      'روی هر نوبت کلیک کنید تا جزئیات، تایید، لغو یا ثبت تسویه حضوری الباقی را انجام دهید.',
    ],
    quickTip:
      'اگر شماره موبایل مشتری را در نوبت دستی درست وارد کنید، این نوبت به صورت خودکار در بخش «نوبت‌های من» خود مشتری نیز ظاهر می‌شود.',
  },
  {
    routeMatch: '/app/appointments',
    title: 'راهنمای مدیریت فهرست نوبت‌ها',
    summary:
      'نوبت‌های در انتظار تایید، تاییدشده و انجام‌شده را یکجا فیلتر و مدیریت کنید.',
    steps: [
      'نوبت‌های جدید در انتظار تایید را با یک کلیک تایید کنید تا پیامک قطعی برای مشتری ارسال شود.',
      'پس از حضور مشتری و دریافت الباقی مبلغ، دکمه تسویه حضوری را بزنید تا آمار دخل روزانه شما دقیق ثبت شود.',
      'می‌توانید نوبت‌ها را بر اساس وضعیت، تاریخ و نام متخصص فیلتر کنید.',
    ],
    quickTip:
      'در صورتی که نمی‌خواهید هر نوبت را دستی تایید کنید، گزینه «تایید خودکار نوبت‌ها» را در صفحه تقویم فعال نمایید.',
  },
  {
    routeMatch: '/app/analytics',
    title: 'راهنمای گزارش مالی، تفکیک متخصصان و تسویه شبا',
    summary:
      'شفافیت کامل بیعانه‌های آنلاین، دریافتی‌های حضوری و سهم هر متخصص.',
    steps: [
      'در کارت «عملکرد و تفکیک مالی به ازای هر متخصص» می‌توانید درآمد، تعداد نوبت و بیعانه هر متخصص را جداگانه ببینید.',
      'بیعانه متخصصان همکار با تسویه مستقل، جدا از کیف پول مجموعه محاسبه می‌شود تا حسابداری شما دقیق بماند.',
      'پس از انجام شدن هر نوبت، بیعانه آن آزاد شده و با دکمه «تسویه شبا» در سیکل پایا به حساب شما واریز می‌گردد.',
    ],
    quickTip:
      'درآمدهای حضوری خارج از نوبت آنلاین را هم می‌توانید سریع از بخش «ثبت دخل روزانه» وارد کنید.',
  },
  {
    routeMatch: '/app/subscription',
    title: 'راهنمای شماره شبا، درصد بیعانه و اشتراک',
    summary:
      'برای تکمیل مرحله ۵ و فعال‌شدن ویترین عمومی، ثبت دقیق شماره شبا ۲۴ رقمی الزامی است.',
    steps: [
      'شماره شبای ۲۴ رقمی بانکی (بدون خط تیره و پس از IR) و نام صاحب حساب را دقیق وارد کنید.',
      'درصد بیعانه آنلاین دلخواه را انتخاب کنید تا از کنسلی لحظه‌آخری و نیامدن مشتری جلوگیری شود.',
      'قوانین لغو نوبت (حداقل ساعت مجاز برای لغو قبل از نوبت) را تنظیم و ذخیره کنید.',
    ],
    quickTip:
      'بدون ثبت کامل ۲۴ رقم شماره شبا، مرحله ۵ تیک تکمیل نمی‌خورد و امکان تسویه هفتگی فعال نمی‌شود.',
  },
  {
    routeMatch: '/app',
    title: 'راهنمای پیشخوان مدیریت کسب‌وکار',
    summary:
      'تمام کارهای روزمره (نوبت‌های امروز، تایید نوبت‌های جدید و تخصیص لاین‌ها به متخصصان) در همین صفحه در دسترس است.',
    steps: [
      'در بالای صفحه خلاصه نوبت‌های امروز و نوبت‌های در انتظار تایید را ببینید و با ۱ کلیک مدیریت کنید.',
      'در کارت «تخصیص لاین‌های خدماتی به متخصصان» مشخص کنید هر لاین توسط کدام متخصص ارائه می‌شود.',
      'برای ثبت نوبت تلفنی یا حضوری کافی است دکمه «ثبت نوبت دستی» را بزنید.',
    ],
    quickTip:
      'در هر صفحه‌ای از پنل که سوال داشتید، دکمه «راهنما» بالای صفحه دقیقاً آموزش همان بخش را نشان می‌دهد.',
  },
];

interface BusinessFaqItem {
  id: string;
  question: string;
  answer: string;
  keywords: string;
  actionHref?: string;
  actionLabel?: string;
}

const BUSINESS_FAQS: BusinessFaqItem[] = [
  {
    id: 'faq-custom-line',
    question: 'لاین خدماتی ما در لیست آماده نیست؛ چطور دستی اضافه کنیم؟',
    answer:
      'در بخش «پروفایل سالن ← ویرایش یا افزودن لاین» یا مستقیم در کارت «تخصیص لاین‌ها به متخصصان» داخل پیشخوان، نام لاین دلخواه خود را تایپ کرده و روی دکمه افزودن بزنید. سپس در صفحه «خدمات» می‌توانید تعرفه‌های آن لاین را تعریف کنید.',
    keywords: 'لاین دلخواه دستی اضافه جدید خدمت',
    actionHref: '/app/profile',
    actionLabel: 'رفتن به پروفایل و لاین‌ها',
  },
  {
    id: 'faq-assign-specialist',
    question: 'چطور هر لاین را به متخصص خودش وصل کنیم تا مشتری درست انتخاب کند؟',
    answer:
      'در پیشخوان اصلی (/app) یا صفحه «تیم و متخصصان» کارت «تخصیص لاین‌های خدماتی به متخصصان» را باز کنید، روی هر لاین کلیک کنید و نام متخصصان همان لاین را انتخاب نمایید. بلافاصله در صفحه رزرو عمومی مشتریان، وقتی آن لاین انتخاب شود فقط متخصصان مرتبط نمایش داده می‌شوند.',
    keywords: 'تخصیص لاین متخصص کلینیک سالن ویترین',
    actionHref: '/app/staff',
    actionLabel: 'مدیریت تیم و لاین‌ها',
  },
  {
    id: 'faq-sheba-step5',
    question: 'چرا مرحله ۵ (شبا و بیعانه) تیک تکمیل نخورده است؟',
    answer:
      'برای تسویه امن بانکی، ثبت دقیق ۲۴ رقم عددی شماره شبا (بعد از IR) و نام صاحب حساب الزامی است. وارد کردن شماره کارت به تنهایی کافی نیست؛ پس از وارد کردن شماره شبا ۲۴ رقمی و ذخیره، تیک مرحله ۵ بلافاصله سبز می‌شود.',
    keywords: 'شبا کارت بانکی مرحله ۵ تیک تکمیل بیعانه',
    actionHref: '/app/subscription',
    actionLabel: 'تکمیل شماره شبا',
  },
  {
    id: 'faq-break-hours',
    question: 'چطور ساعات استراحت و روزهای تعطیل را ببندیم که مشتری نوبت نگیرد؟',
    answer:
      'وارد بخش «ساعات کاری» شوید. روزهای تعطیل را غیرفعال کنید و برای روزهایی که استراحت بین روز دارید گزینه «دو شیفته» را فعال نمایید. ساعت‌های استراحت و روزهای تعطیل به صورت خودکار در تقویم رزرو مشتری بسته می‌شوند.',
    keywords: 'استراحت تعطیل ساعت کاری شیفت نوبت بسته',
    actionHref: '/app/working-hours',
    actionLabel: 'تنظیم ساعات کاری',
  },
  {
    id: 'faq-independent-specialist',
    question:
      'متخصصی که در سالن ما کار می‌کند پنل خودش را دارد؛ نوبت‌ها و حساب مالی‌اش چطور می‌شود؟',
    answer:
      'در بخش «تیم و متخصصان ← متخصصان متصل»، شماره او را دعوت کنید (یا درخواست عضویتش را تایید نمایید). پیام‌ها و تقویم او کاملاً در پنل خودش مدیریت می‌شود تا مدیر درگیر پیام‌هایش نشود. از نظر مالی هم می‌توانید با توافق او انتخاب کنید بیعانه مستقیم به حساب خودش برود یا به حساب سالن با سهم درصدی مشخص.',
    keywords: 'متخصص مستقل درصدی کلینیک پیام تسویه مالی',
    actionHref: '/app/staff',
    actionLabel: 'بخش متخصصان متصل',
  },
  {
    id: 'faq-manual-booking',
    question: 'اگر نوبت دستی ثبت کنم، برای مشتری پیام می‌رود و در نوبت‌هایش می‌آید؟',
    answer:
      'بله! هنگام ثبت نوبت دستی، کافی است نام و شماره موبایل مشتری را وارد کنید. این نوبت بلافاصله در تقویم شما و نوبت‌های پیش‌رو ثبت می‌شود، ساعت آن برای بقیه بسته می‌شود، پیام یادآور برای مشتری می‌رود و در بخش «نوبت‌های من» پنل همان مشتری نیز نمایش داده می‌شود.',
    keywords: 'نوبت دستی پیامک نوبت های من تقویم حضوری',
    actionHref: '/app/calendar',
    actionLabel: 'باز کردن تقویم',
  },
  {
    id: 'faq-app-updates',
    question: 'وقتی آپدیت جدیدی منتشر می‌شود چطور مطمئن شویم آخرین نسخه را داریم؟',
    answer:
      'سامانه به صورت خودکار هنگام باز کردن اپ یا برگشتن به صفحه، نسخه جدید را بررسی می‌کند و در صورت وجود آپدیت، نوار «نسخه جدید تایم‌تو آماده است · بروزرسانی» را در پایین صفحه نمایش می‌دهد که با یک کلیک نسخه جدید بدون کش قدیمی بارگذاری می‌شود.',
    keywords: 'آپدیت بروزرسانی نسخه جدید کش refresh',
  },
];

interface BusinessSelfServeHelpDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  completionSummary: BusinessProfileCompletionSummary;
}

export const BusinessSelfServeHelpDrawer: React.FC<
  BusinessSelfServeHelpDrawerProps
> = ({ isOpen, onClose, completionSummary }) => {
  const { pathname } = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(
    BUSINESS_FAQS[0].id
  );

  const activeGuide = useMemo(() => {
    const exact = CONTEXTUAL_GUIDES.find((g) => g.routeMatch === pathname);
    if (exact) return exact;
    const prefix = CONTEXTUAL_GUIDES.find(
      (g) => g.routeMatch !== '/app' && pathname.startsWith(g.routeMatch)
    );
    return prefix || CONTEXTUAL_GUIDES[CONTEXTUAL_GUIDES.length - 1];
  }, [pathname]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return BUSINESS_FAQS;
    return BUSINESS_FAQS.filter((item) =>
      `${item.question} ${item.answer} ${item.keywords}`
        .toLowerCase()
        .includes(q)
    );
  }, [searchQuery]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex justify-end bg-[#061138]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="مرکز راهنمای خودآموز پنل کسب‌وکار"
      data-testid="business-self-serve-help-drawer"
      data-no-swipe="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col overflow-hidden">
        {/* هدر کشو */}
        <div className="px-5 py-4 bg-gradient-to-l from-[#061138] to-[#0B1E5B] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#0057FF] text-[#00E5FF] flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-black truncate">
                راهنمای سریع و خودآموز پنل
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                آموزش گام‌به‌گام همین صفحه + پاسخ سوالات پرتکرار
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن راهنما"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* بدنه اسکرول‌پذیر */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* ۱. راهنمای دقیق همین صفحه‌ای که کاربر داخلش هست */}
          <section className="rounded-2xl border border-[#BFDBFE] bg-[#F8FAFF] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0057FF] shrink-0" />
              <h3 className="text-xs sm:text-sm font-black text-[#061138]">
                {activeGuide.title}
              </h3>
            </div>
            <p className="text-[11px] sm:text-xs text-[#475569] leading-relaxed">
              {activeGuide.summary}
            </p>
            <ol className="space-y-2">
              {activeGuide.steps.map((stepText, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-[11px] sm:text-xs font-semibold text-[#061138] leading-relaxed"
                >
                  <span className="w-5 h-5 rounded-lg bg-[#0057FF] text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {toPersianDigits(idx + 1)}
                  </span>
                  <span>{stepText}</span>
                </li>
              ))}
            </ol>
            <div className="rounded-xl bg-white border border-[#BFDBFE] px-3 py-2 text-[11px] font-bold text-[#1E3A8A] leading-relaxed">
              نکته کلیدی: {activeGuide.quickTip}
            </div>
          </section>

          {/* ۲. چک‌لیست وضعیت راه‌اندازی ۵ مرحله‌ای (دسترسی ۱-کلیکی) */}
          {completionSummary.steps.length > 0 &&
          !completionSummary.isReadyForPublicShowcase ? (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#061138]">
                  چک‌لیست راه‌اندازی شما
                </span>
                <span className="text-[11px] font-black text-[#0057FF] tabular-nums">
                  {toPersianDigits(completionSummary.totalPercent)}٪ تکمیل
                </span>
              </div>
              <div className="space-y-1.5">
                {completionSummary.steps.map((step) => (
                  <Link
                    key={step.id}
                    to={step.href}
                    onClick={onClose}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-extrabold transition ${
                      step.completed
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                        : 'border-slate-200 bg-slate-50 text-[#061138] hover:border-[#0057FF]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 text-[10px] font-black ${
                          step.completed
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {step.completed ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          toPersianDigits(step.stepNumber)
                        )}
                      </span>
                      <span className="truncate">{step.shortLabel}</span>
                    </span>
                    <ChevronLeft className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* ۳. جست‌وجو در سوالات پرتکرار صاحبان کسب‌وکار و متخصصان */}
          <section className="space-y-3">
            <div className="flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-[#0057FF]" />
              <h3 className="text-xs sm:text-sm font-black text-[#061138]">
                پاسخ سریع به سوالات پرتکرار
              </h3>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جست‌وجوی موضوع (مثلاً شبا، لاین، استراحت، نوبت دستی...)"
                aria-label="جست‌وجو در راهنمای پنل"
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pr-9 pl-3 py-2 text-xs font-bold text-[#061138] placeholder:text-slate-400 focus:border-[#0057FF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              {filteredFaqs.map((faq) => {
                const isExpanded = expandedFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedFaqId((prev) =>
                          prev === faq.id ? null : faq.id
                        )
                      }
                      aria-expanded={isExpanded}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right text-xs font-extrabold text-[#061138] hover:bg-slate-50 cursor-pointer transition"
                    >
                      <span className="leading-snug">{faq.question}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isExpanded ? 'rotate-180 text-[#0057FF]' : ''
                        }`}
                      />
                    </button>
                    {isExpanded ? (
                      <div className="px-3.5 pb-3 pt-1 border-t border-slate-100 space-y-2">
                        <p className="text-[11px] text-[#475569] leading-relaxed">
                          {faq.answer}
                        </p>
                        {faq.actionHref && faq.actionLabel ? (
                          <Link
                            to={faq.actionHref}
                            onClick={onClose}
                            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0057FF] hover:underline"
                          >
                            <span>{faq.actionLabel}</span>
                            <ChevronLeft className="w-3 h-3" />
                          </Link>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {filteredFaqs.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  موردی با این عبارت پیدا نشد.
                </p>
              ) : null}
            </div>
          </section>
        </div>

        {/* فوتر دسترسی سریع به پشتیبانی تیکتی در صورت حل‌نشدن موضوع */}
        <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-bold text-[#64748B]">
            همچنان سوالی دارید؟
          </span>
          <Link
            to="/app/settings"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-[#061138] hover:bg-[#0057FF] text-white text-[11px] font-extrabold transition"
          >
            ارسال تیکت پشتیبانی ←
          </Link>
        </div>
      </div>
    </div>
  );
};
