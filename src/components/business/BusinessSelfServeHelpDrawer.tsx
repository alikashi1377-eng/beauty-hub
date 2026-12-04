import React, { useEffect, useMemo, useState } from 'react';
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
import { ClickPopover } from '../ui/ClickPopover';
import type { BusinessProfileCompletionSummary } from './BusinessProfileCompletionWidget';

interface ContextualGuideStep {
  heading: string;
  detail: string;
}

interface ContextualGuideSection {
  routeMatch: string;
  sectionLabel: string;
  title: string;
  summary: string;
  steps: ContextualGuideStep[];
  quickTip: string;
}

const CONTEXTUAL_GUIDES: ContextualGuideSection[] = [
  {
    routeMatch: '/app/more',
    sectionLabel: 'مدیریت و تنظیمات کسب‌وکار',
    title: 'راهنمای دسته‌بندی تنظیمات و مدیریت سالن',
    summary:
      'تمامی بخش‌های مالی، خدمات، تیم، بازاریابی و قوانین سالن به‌صورت دسته‌بندی‌شده در این صفحه قرار دارند تا نوار پایین موبایل خلوت و سریع بماند.',
    steps: [
      {
        heading: 'دسترسی سریع به مالی و دخل روزانه',
        detail:
          'در بالای این صفحه، بخش «مالی، درآمد و تسویه» قرار دارد تا پایان هر روز سریع گزارش درآمد، شبا و وضعیت بیعانه‌ها را ببینید.',
      },
      {
        heading: 'مدیریت ویترین، خدمات، تیم و ساعات کاری',
        detail:
          'هر زمان نیاز به تغییر قیمت خدمات، افزودن متخصص، تغییر ساعات کاری یا آپلود نمونه‌کار داشتید از بخش «ویترین، خدمات و تیم سالن» وارد شوید.',
      },
      {
        heading: 'کدهای تخفیف، پیامک‌ها و قوانین رزرو',
        detail:
          'در بخش «بازاریابی و وفاداری مشتریان» کدهای تخفیف زمان‌دار و پیامک‌ها را تنظیم کنید و از بخش «تنظیمات و قوانین» یادآور خودکار و تیکت پشتیبانی را مدیریت نمایید.',
      },
    ],
    quickTip:
      'وقتی وارد هر زیرصفحه‌ای از تنظیمات می‌شوید، با دکمه «بازگشت به تنظیمات» در بالای صفحه یا لمس دوباره تب «تنظیمات» در پایین صفحه، فوری به همین فهرست برمی‌گردید.',
  },
  {
    routeMatch: '/app/marketing',
    sectionLabel: 'باشگاه مشتریان و کدهای تخفیف',
    title: 'راهنمای ساخت کد تخفیف و ارسال پیامک مشتریان',
    summary:
      'در این بخش می‌توانید برای خدمات خود کد تخفیف زمان‌دار یا ویژه ساعات خلوت تعریف کنید و برای مشتریان پیامک هدفمند بفرستید.',
    steps: [
      {
        heading: 'انتخاب قالب آماده یا تعریف کد دلخواه',
        detail:
          'یکی از ۴ قالب آماده (مثل ساعات خلوت یا بازگشت مشتری) را انتخاب کنید یا مستقیم کد و عنوان دلخواه خودتان را بنویسید. حتی پس از انتخاب قالب هم متن و درصد قابل ویرایش است.',
      },
      {
        heading: 'تعیین مقدار تخفیف و مدت اعتبار خودکار',
        detail:
          'تخفیف را به‌صورت درصدی یا مبلغ ثابت تومانی مشخص کنید و بازه اعتبار (۲۴ ساعته، ۷ روزه، ۳۰ روزه یا تاریخ دلخواه) را ببندید تا پس از پایان زمان به‌طور خودکار غیرفعال شود.',
      },
      {
        heading: 'تنظیم خدمات مشمول و شرایط هوشمند',
        detail:
          'از آکاردئون «خدمات مشمول» می‌توانید کد را به خدمات خاص محدود کنید و در «شرایط هوشمند» روزها و ساعات خلوت، سقف استفاده یا محدودیت اولین مراجعه را فعال نمایید.',
      },
    ],
    quickTip:
      'کد تخفیف هنگام پرداخت آنلاین مشتری به‌صورت خودکار بررسی و از مبلغ خدمات و بیعانه کسر می‌شود و گزارش مالی آن در بخش گزارش‌ها و درآمد ثبت می‌گردد.',
  },
  {
    routeMatch: '/app/customers',
    sectionLabel: 'پرونده مشتریان',
    title: 'راهنمای مدیریت پرونده و سوابق مشتریان',
    summary:
      'اطلاعات تماس، تاریخچه مراجعات، سطح وفاداری و یادداشت‌های اختصاصی هر مشتری در این بخش یکپارچه نگهداری می‌شود.',
    steps: [
      {
        heading: 'ثبت مشتری جدید به‌صورت تکی یا گروهی',
        detail:
          'می‌توانید مشتریان قدیمی سالن را دستی یا یکجا وارد کنید تا هنگام ثبت نوبت و ارسال پیامک همیشه در دسترس باشند.',
      },
      {
        heading: 'مشاهده سابقه مراجعات و سطح وفاداری',
        detail:
          'با کلیک روی هر مشتری، لیست نوبت‌های قبلی، خدمات دریافتی و سطح وفاداری (برنزی، نقره‌ای یا طلایی) نمایش داده می‌شود.',
      },
      {
        heading: 'جست‌وجو و فیلتر سریع مشتریان',
        detail:
          'بر اساس نام، شماره موبایل یا سطح وفاداری جست‌وجو کنید تا سریعاً پرونده مورد نظر را پیدا نمایید.',
      },
    ],
    quickTip:
      'مشتریانی که نوبت آنلاین یا دستی با شماره موبایل ثبت می‌کنند به‌طور خودکار به فهرست مشتریان شما اضافه می‌شوند.',
  },
  {
    routeMatch: '/app/profile',
    sectionLabel: 'مشخصات و پروفایل سالن',
    title: 'راهنمای مشخصات، عکس پروفایل و لاین‌ها',
    summary:
      'اطلاعات هویتی، عکس پروفایل و بنر و موقعیت نقشه شما مستقیماً در ویترین عمومی مشتریان نمایش داده می‌شود.',
    steps: [
      {
        heading: 'بارگذاری عکس پروفایل و بنر مجموعه',
        detail:
          'روی دایره عکس پروفایل یا کادر بنر بزنید و تصویر را انتخاب و برش دهید. در این صفحه جابه‌جایی با کشیدن غیرفعال است تا هنگام ویرایش صفحه عوض نشود.',
      },
      {
        heading: 'ثبت نشانی دقیق و موقعیت روی نقشه',
        detail:
          'نشانی متنی را کامل بنویسید و پین نقشه را دقیقاً روی موقعیت واقعی مجموعه قرار دهید تا مشتریان راحت‌تر مسیریابی کنند.',
      },
      {
        heading: 'مدیریت لاین‌های خدماتی و افزودن لاین دلخواه',
        detail:
          'لاین‌هایی که در ثبت‌نام انتخاب کردید ذخیره شده‌اند؛ هر زمان خواستید از دکمه «ویرایش یا افزودن لاین» می‌توانید لاین جدید یا دلخواه اضافه کنید.',
      },
    ],
    quickTip:
      'اگر متخصص مستقل هستید و در سالن یا کلینیک فعالیت می‌کنید، از بخش پایین همین صفحه می‌توانید نمایش یا مخفی‌کردن نام سالن را تنظیم کنید.',
  },
  {
    routeMatch: '/app/services',
    sectionLabel: 'خدمات و تعرفه‌ها',
    title: 'راهنمای تعریف خدمات، پکیج‌ها و تعرفه‌ها',
    summary:
      'فقط خدمات مرتبط با حوزه‌ها و لاین‌های انتخابی خودتان در کیت آماده و لیست دسته‌بندی‌ها نمایش داده می‌شود.',
    steps: [
      {
        heading: 'استفاده سریع از کیت آماده خدمات',
        detail:
          'برای سرعت بیشتر، دکمه «کیت آماده» را بزنید تا خدمات پیشنهادی دقیقاً متناسب با لاین‌های شما باز شود و با چند کلیک اضافه گردند.',
      },
      {
        heading: 'تعیین مدل قیمت‌گذاری و مدت زمان دقیق',
        detail:
          'برای هر خدمت می‌توانید مدل قیمت مقطوع، بازه‌ای (از-تا) یا از پایه تعیین کنید و مدت زمان دقیق انجام را وارد نمایید.',
      },
      {
        heading: 'ساخت خدمت اختصاصی یا پکیج ترکیبی',
        detail:
          'اگر لاین دلخواه تعریف کرده‌اید، مستقیم با دکمه «افزودن خدمت تکی» یا «پکیج جدید» خدمات آن لاین را بسازید.',
      },
    ],
    quickTip:
      'مدت زمان هر خدمت مستقیماً روی زمان‌های خالی تقویم شما اثر می‌گذارد تا تداخل نوبت رخ ندهد.',
  },
  {
    routeMatch: '/app/working-hours',
    sectionLabel: 'ساعات کاری و استراحت',
    title: 'راهنمای ساعات کاری و بازه استراحت',
    summary:
      'مشتریان فقط در روزهای باز و خارج از بازه استراحت شما می‌توانند نوبت رزرو کنند.',
    steps: [
      {
        heading: 'مشخص کردن روزهای کاری و تعطیل',
        detail:
          'روزهای تعطیل هفته را خاموش کنید تا هیچ نوبتی در آن روزها در تقویم رزرو مشتریان قابل انتخاب نباشد.',
      },
      {
        heading: 'تنظیم استراحت بین روز (حالت دو شیفته)',
        detail:
          'اگر بین روز استراحت دارید، حالت «دو شیفته» را فعال کرده و ساعت شروع و پایان شیفت صبح و عصر را جداگانه وارد کنید.',
      },
      {
        heading: 'ذخیره و اعمال فوری روی ویترین رزرو',
        detail:
          'در پایان حتماً دکمه ذخیره را بزنید تا ساعات جدید بلافاصله روی صفحه نوبت‌دهی مشتریان اعمال شود.',
      },
    ],
    quickTip:
      'بازه‌های استراحت به‌صورت خودکار در تقویم رزرو مسدود می‌شوند و مشتری امکان انتخاب ساعت استراحت را نخواهد داشت.',
  },
  {
    routeMatch: '/app/staff',
    sectionLabel: 'تیم و متخصصان',
    title: 'راهنمای مدیریت تیم، متخصصان مستقل و تخصیص لاین',
    summary:
      'در سالن‌ها و کلینیک‌ها هم می‌توانید پرسنل داخلی تعریف کنید و هم متخصصان دارای پنل مستقل را متصل نمایید.',
    steps: [
      {
        heading: 'تخصیص هر لاین به متخصصان مرتبط',
        detail:
          'در بخش «تخصیص لاین‌های خدماتی به متخصصان»، روی هر لاین بزنید و متخصصان همان لاین را انتخاب کنید تا مشتری در ویترین رزرو درست راهنمایی شود.',
      },
      {
        heading: 'اتصال متخصصان مستقل دارای پنل شخصی',
        detail:
          'اگر متخصص پنل شخصی در تایم‌تو دارد، از تب «متخصصان متصل» شماره او را دعوت کنید تا نوبت‌ها و پیام‌هایش جدا از مدیر مدیریت شود.',
      },
      {
        heading: 'تنظیم مدل تسویه مالی توافقی',
        detail:
          'برای هر متخصص همکار می‌توانید تعیین کنید تسویه بیعانه مستقل به حساب خودش باشد یا از طریق حساب مجموعه با درصد توافقی.',
      },
    ],
    quickTip:
      'تغییر درصد یا تغییر تسویه از مستقل به حساب مجموعه برای متخصص فعال، نیازمند تایید خود متخصص در پنلش است.',
  },
  {
    routeMatch: '/app/calendar',
    sectionLabel: 'تقویم نوبت‌ها',
    title: 'راهنمای تقویم و ثبت نوبت دستی',
    summary:
      'تمام نوبت‌های آنلاین و دستی (تلفنی و حضوری) به تفکیک هر متخصص در تقویم به‌صورت لحظه‌ای همگام هستند.',
    steps: [
      {
        heading: 'فیلتر تقویم بر اساس کل تیم یا یک متخصص',
        detail:
          'از فیلتر بالای تقویم می‌توانید برنامه روزانه و هفتگی همه تیم یا فقط یک متخصص خاص را بررسی کنید.',
      },
      {
        heading: 'ثبت سریع نوبت دستی (تلفنی یا حضوری)',
        detail:
          'با دکمه «ثبت نوبت دستی» نوبت مشتریان حضوری را ثبت کنید تا هم آن ساعت برای بقیه بسته شود و هم پیامک یادآور برای مشتری برود.',
      },
      {
        heading: 'مدیریت وضعیت و تسویه حضوری روی هر نوبت',
        detail:
          'روی هر نوبت کلیک کنید تا جزئیات، تایید، لغو یا ثبت تسویه حضوری الباقی مبلغ را انجام دهید.',
      },
    ],
    quickTip:
      'اگر شماره موبایل مشتری را در نوبت دستی درست وارد کنید، این نوبت به‌صورت خودکار در بخش «نوبت‌های من» خود مشتری نیز ظاهر می‌شود.',
  },
  {
    routeMatch: '/app/appointments',
    sectionLabel: 'مدیریت رزروها',
    title: 'راهنمای مدیریت فهرست نوبت‌ها',
    summary:
      'نوبت‌های در انتظار تایید، تاییدشده و انجام‌شده را یکجا فیلتر، بررسی و مدیریت کنید.',
    steps: [
      {
        heading: 'تایید فوری نوبت‌های جدید',
        detail:
          'نوبت‌های در انتظار تایید را با یک کلیک تایید کنید تا پیامک قطعی و یادآور برای مشتری ارسال شود.',
      },
      {
        heading: 'ثبت تسویه حضوری پس از انجام خدمت',
        detail:
          'پس از حضور مشتری و دریافت الباقی مبلغ، دکمه تسویه حضوری را بزنید تا آمار دخل روزانه شما دقیق ثبت شود.',
      },
      {
        heading: 'جست‌وجو و فیلتر دقیق رزروها',
        detail:
          'می‌توانید نوبت‌ها را بر اساس وضعیت، تاریخ و نام متخصص فیلتر کنید تا هیچ رزروی از قلم نیفتد.',
      },
    ],
    quickTip:
      'در صورتی که نمی‌خواهید هر نوبت را دستی تایید کنید، گزینه «تایید خودکار نوبت‌ها» را در پیشخوان یا صفحه تقویم فعال نمایید.',
  },
  {
    routeMatch: '/app/analytics',
    sectionLabel: 'گزارش‌ها و دخل روزانه',
    title: 'راهنمای گزارش مالی، تفکیک متخصصان و تسویه شبا',
    summary:
      'شفافیت کامل بیعانه‌های آنلاین، دریافتی‌های حضوری، تخفیف‌های اعمال‌شده و سهم هر متخصص.',
    steps: [
      {
        heading: 'مشاهده عملکرد مالی به تفکیک هر متخصص',
        detail:
          'در بخش «عملکرد و تفکیک مالی متخصصان» می‌توانید درآمد، تعداد نوبت و بیعانه هر متخصص را جداگانه بررسی کنید.',
      },
      {
        heading: 'جداسازی حساب متخصصان مستقل',
        detail:
          'بیعانه متخصصان همکار با تسویه مستقل، جدا از کیف پول مجموعه محاسبه می‌شود تا حسابداری شما کاملاً شفاف بماند.',
      },
      {
        heading: 'آزادسازی بیعانه و تسویه پایا به شماره شبا',
        detail:
          'پس از انجام شدن هر نوبت، بیعانه آن آزاد شده و با دکمه «تسویه شبا» در سیکل پایا به حساب شما واریز می‌گردد.',
      },
    ],
    quickTip:
      'درآمدهای حضوری خارج از نوبت آنلاین را هم می‌توانید سریع از بخش «ثبت دخل روزانه» وارد کنید.',
  },
  {
    routeMatch: '/app/subscription',
    sectionLabel: 'شبا، بیعانه و تسویه',
    title: 'راهنمای شماره شبا، درصد بیعانه و اشتراک',
    summary:
      'برای تکمیل مرحله ۵ و فعال‌شدن ویترین عمومی، ثبت دقیق شماره شبا ۲۴ رقمی الزامی است.',
    steps: [
      {
        heading: 'وارد کردن شماره شبا ۲۴ رقمی بانکی',
        detail:
          'شماره شبای ۲۴ رقمی (بدون خط تیره و پس از IR) و نام دقیق صاحب حساب را وارد کنید.',
      },
      {
        heading: 'انتخاب درصد بیعانه آنلاین مناسب',
        detail:
          'درصد بیعانه دلخواه را تنظیم کنید تا از کنسلی لحظه‌آخری و نیامدن مشتری جلوگیری شود.',
      },
      {
        heading: 'تنظیم قوانین لغو نوبت',
        detail:
          'حداقل ساعت مجاز برای لغو نوبت قبل از زمان رزرو را مشخص و ذخیره کنید تا هنگام رزرو به مشتری نمایش داده شود.',
      },
    ],
    quickTip:
      'بدون ثبت کامل ۲۴ رقم شماره شبا، مرحله ۵ تیک تکمیل نمی‌خورد و امکان تسویه هفتگی فعال نمی‌شود.',
  },
  {
    routeMatch: '/app',
    sectionLabel: 'پیشخوان روزانه',
    title: 'راهنمای پیشخوان مدیریت کسب‌وکار',
    summary:
      'تمام کارهای روزمره شامل نوبت‌های امروز، تایید رزروهای جدید و تخصیص لاین‌ها به متخصصان در همین صفحه در دسترس است.',
    steps: [
      {
        heading: 'بررسی نوبت‌های امروز و تاییدهای فوری',
        detail:
          'در بالای صفحه خلاصه نوبت‌های امروز و رزروهای در انتظار تایید را ببینید و با یک کلیک تایید یا تسویه کنید.',
      },
      {
        heading: 'تخصیص لاین‌های خدماتی به متخصصان',
        detail:
          'در بخش «تخصیص لاین‌های خدماتی به متخصصان» مشخص کنید هر لاین توسط کدام متخصص ارائه می‌شود یا لاین جدید اضافه کنید.',
      },
      {
        heading: 'ثبت سریع نوبت دستی و دسترسی به گزارش‌ها',
        detail:
          'برای ثبت نوبت تلفنی یا حضوری از دکمه «ثبت نوبت دستی» استفاده کنید و در پایین صفحه به دخل روزانه، باشگاه مشتریان و کدهای تخفیف دسترسی سریع دارید.',
      },
    ],
    quickTip:
      'در هر صفحه‌ای از پنل که سوال داشتید، دکمه «راهنمای این بخش» بالای صفحه دقیقاً آموزش همان صفحه را نمایش می‌دهد.',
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
      'در پیشخوان اصلی یا صفحه «تیم و متخصصان» بخش «تخصیص لاین‌های خدماتی به متخصصان» را باز کنید، روی هر لاین کلیک کنید و نام متخصصان همان لاین را انتخاب نمایید. بلافاصله در صفحه رزرو عمومی مشتریان، وقتی آن لاین انتخاب شود فقط متخصصان مرتبط نمایش داده می‌شوند.',
    keywords: 'تخصیص لاین متخصص کلینیک سالن ویترین',
    actionHref: '/app/staff',
    actionLabel: 'مدیریت تیم و لاین‌ها',
  },
  {
    id: 'faq-discount-code',
    question: 'چطور کد تخفیف زمان‌دار یا ویژه ساعات خلوت تعریف کنیم؟',
    answer:
      'وارد بخش «باشگاه و کمپین‌ها ← کد تخفیف خدمات» شوید. می‌توانید از قالب‌های آماده یک‌کلیکی استفاده کنید، عنوان و درصد آن را دلخواه عوض کنید و مدت اعتبار یا روزها و ساعات خلوت را مشخص نمایید تا پس از اتمام زمان به‌صورت خودکار غیرفعال شود.',
    keywords: 'تخفیف کد تخفیف ساعات خلوت زمان دار کمپین',
    actionHref: '/app/marketing?tab=discounts',
    actionLabel: 'رفتن به تنظیمات کد تخفیف',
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
      'وارد بخش «ساعات کاری» شوید. روزهای تعطیل را غیرفعال کنید و برای روزهایی که استراحت بین روز دارید گزینه «دو شیفته» را فعال نمایید. ساعت‌های استراحت و روزهای تعطیل به‌صورت خودکار در تقویم رزرو مشتری بسته می‌شوند.',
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
      'سامانه به‌صورت خودکار هنگام باز کردن اپ یا برگشتن به صفحه، نسخه جدید را بررسی می‌کند و در صورت وجود آپدیت، نوار «نسخه جدید تایم‌تو آماده است · بروزرسانی» را در پایین صفحه نمایش می‌دهد که با یک کلیک نسخه جدید بدون کش قدیمی بارگذاری می‌شود.',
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

  // بستن با کلید Escape و قفل کردن اسکرول صفحه پشت پاپ‌آپ
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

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
      className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-5 bg-[#061138]/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-help-modal-title"
      data-testid="business-self-serve-help-drawer"
      data-no-swipe="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="business-help-modal-panel"
        className="w-[92vw] sm:w-[90vw] max-w-[1060px] h-[90vh] max-h-[820px] bg-white rounded-2xl sm:rounded-3xl shadow-[0_28px_80px_rgba(2,6,23,0.5)] flex flex-col overflow-hidden"
      >
        {/* هدر پاپ‌آپ با همان اندازه و استایل جمع‌وجور */}
        <div className="px-5 py-4 bg-gradient-to-l from-[#061138] to-[#0B1E5B] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#0057FF] text-[#00E5FF] flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <h2
                id="business-help-modal-title"
                className="text-sm font-black truncate"
              >
                راهنمای سریع و خودآموز پنل
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {activeGuide.sectionLabel} · آموزش گام‌به‌گام همین صفحه + پاسخ
                سوالات پرتکرار
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن راهنما"
            data-testid="business-help-close-btn"
            className="h-8 px-2.5 sm:px-3 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center gap-1 text-white text-[11px] font-bold cursor-pointer transition shrink-0"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">بستن</span>
          </button>
        </div>

        {/* بدنه اسکرول‌پذیر با همان فونت جمع‌وجور قبلی و چیدمان منظم در پاپ‌آپ ۹۰ درصدی */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* ستون راست: راهنمای دقیق همین صفحه + نکته آیکون پاپ‌اور + چک‌لیست */}
            <div className="lg:col-span-7 space-y-4">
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
                <ol className="space-y-2.5">
                  {activeGuide.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-[11px] sm:text-xs text-[#334155] leading-relaxed"
                    >
                      <span className="w-5 h-5 rounded-lg bg-[#0057FF] text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {toPersianDigits(idx + 1)}
                      </span>
                      <span className="min-w-0">
                        <strong className="font-extrabold text-[#061138]">
                          {step.heading}:
                        </strong>{' '}
                        {step.detail}
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="rounded-xl bg-white border border-[#BFDBFE] px-3 py-2 text-[11px] font-bold text-[#1E3A8A] leading-relaxed">
                  نکته کلیدی: {activeGuide.quickTip}
                </div>
              </section>

              {/* توضیح کاربرد آیکون پاپ‌اور (i) در سراسر پنل — با امکان کلیک و تست مستقیم */}
              <div
                data-testid="help-popover-icon-tip"
                className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 flex items-start gap-2.5"
              >
                <div className="pt-0.5 shrink-0">
                  <ClickPopover
                    iconOnly
                    title="نمونه پاپ‌اور راهنمای سریع"
                    tone="blue"
                  >
                    <p>
                      دقیقاً به همین شکل! هر جا در صفحات پنل کنار یک تیتر یا
                      گزینه این آیکون را دیدید، با کلیک روی آن توضیح کوتاه و
                      کاربردی همان بخش باز می‌شود.
                    </p>
                  </ClickPopover>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-extrabold text-[#061138]">
                    راهنمای سریع بخش‌ها با آیکون اطلاعات
                  </p>
                  <p className="text-[11px] text-[#475569] leading-relaxed">
                    در تمام صفحات پنل، هر جا کنار تیتر یا گزینه‌ای این آیکون را
                    دیدید، کافی است روی آن بزنید تا توضیح کوتاه همان قسمت
                    به‌صورت پاپ‌اور باز شود. برای امتحان، همین الان روی آیکون
                    کنار این متن بزنید.
                  </p>
                </div>
              </div>

              {/* چک‌لیست وضعیت راه‌اندازی ۵ مرحله‌ای (دسترسی ۱-کلیکی) */}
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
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
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 text-[10px] font-black tabular-nums ${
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
            </div>

            {/* ستون چپ: جست‌وجو و پاسخ سریع به سوالات پرتکرار */}
            <section className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-[#0057FF] shrink-0" />
                  <h3 className="text-xs sm:text-sm font-black text-[#061138]">
                    پاسخ سریع به سوالات پرتکرار
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                  {toPersianDigits(filteredFaqs.length)} مورد
                </span>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جست‌وجوی موضوع (مثلاً شبا، لاین، کد تخفیف، نوبت دستی...)"
                  aria-label="جست‌وجو در راهنمای پنل"
                  data-testid="business-help-faq-search"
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
                        <div className="px-3.5 pb-3 pt-1.5 border-t border-slate-100 space-y-2">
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
        </div>

        {/* فوتر دسترسی سریع به پشتیبانی تیکتی */}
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
