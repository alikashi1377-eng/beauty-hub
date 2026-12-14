import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Minus,
  Phone,
  Plus,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { TimetoLogo } from '../../components/ui/TimetoLogo';
import {
  isAutoPreviewDemoUser,
  resolveHomeLandingRedirect,
} from '../../utils/landingRedirectLogic';
import { readOnboardingProgressFromStorage } from '../../utils/businessOnboardingCatalog';
import { readCustomerAuthDraftFromStorage } from '../../utils/customerPortalLogic';
import { isBusinessOnboardingComplete } from '../../utils/businessResolution';
import { getSavedSessionToken } from '../../services/apiClient';
import {
  FREE_TRIAL_BOOKING_QUOTA,
  FREE_TRIAL_DAYS_QUOTA,
  TIMETO_MONTHLY_PACKAGES,
  TimetoMonthlyPackageSpec,
} from '../../utils/financialEngine';
import { toPersianDigits } from '../../utils/formatters';
import {
  BLOG_CATEGORIES,
  BlogCategoryId,
  filterBlogArticles,
} from '../../data/blogArticles';
import {
  BlogLayoutSwitcher,
  BlogLoopGrid,
  BlogLoopLayoutMode,
} from '../../components/public/BlogLoopGrid';
import bookingCalendar3DIcon from '../../assets/images/timeto_booking_calendar_96.webp';

interface CategoryTile {
  id: string;
  title: string;
  image: string;
  href: string;
}

interface TestimonialItem {
  id: string;
  quoteTitle: string;
  quoteBody: string;
  authorName: string;
  businessTitle: string;
  avatar?: string;
  featuredPhoto?: string;
}

interface KpiItem {
  id: string;
  metric: string;
  title: string;
  description: string;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const SERVICE_CATEGORIES: CategoryTile[] = [
  {
    id: 'salon',
    title: 'آرایشگر و سالن زیبایی',
    image: '/assets/beauty/salon-women-1-thumb.webp',
    href: '/me?cat=hair-beauty',
  },
  {
    id: 'barber',
    title: 'آرایشگاه مردانه',
    image: '/assets/beauty/barber-men-1-thumb.webp',
    href: '/me?cat=barber',
  },
  {
    id: 'nail',
    title: 'ناخن‌کارها',
    image: '/assets/beauty/nail-art-1-thumb.webp',
    href: '/me?cat=nails',
  },
  {
    id: 'skin',
    title: 'پوست، فیشیال و لیزر',
    image: '/assets/beauty/skin-facial-1-thumb.webp',
    href: '/me?cat=laser-skin',
  },
];

const CORE_VALUE_COLUMNS = [
  {
    id: 'book',
    title: 'نوبت بده',
    description:
      'خدمات، قیمت‌ها و مدت‌زمان هر کار رو یک‌بار وارد کن؛ از اون به بعد مشتری‌هات خودشون از روی وقت‌های خالیت نوبت می‌گیرن.',
  },
  {
    id: 'grow',
    title: 'مشتری بیشتر بگیر',
    description:
      'لینک رزروت رو توی بیو اینستاگرام و واتساپ بذار تا هر کسی کارت رو دید، همون لحظه بدون معطلی نوبت بگیره.',
  },
  {
    id: 'time',
    title: 'وقتت رو پس بگیر',
    description:
      'دیگه لازم نیست وسط کار جواب دایرکت و تلفن بدی؛ تایم تو نوبت‌ها رو هماهنگ می‌کنه و یادآوری پیامکی می‌فرسته.',
  },
];

const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 't-1',
    quoteTitle: 'دیگه وسط کار گوشی به دست نیستم',
    quoteBody:
      'از وقتی لینک تایم تو رو گذاشتم تو بیو، مشتری‌هام خودشون ساعت خالی رو می‌بینن و نوبت می‌گیرن. نظم سالن از این رو به اون رو شده.',
    authorName: 'زهرا ساروخی',
    businessTitle: 'مدیریت سالن زیبایی رُز طلایی',
    featuredPhoto: '/assets/beauty/specialist-w-1.webp',
  },
  {
    id: 't-2',
    quoteTitle: 'دیگه لازم نیست وسط اصلاح جواب تلفن بدم',
    quoteBody:
      'قبلاً وقتی مشغول اصلاح مشتری بودم، مدام تلفنم زنگ می‌خورد و برای هماهنگی نوبت کارم متوقف می‌شد. الان مشتری‌هام خودشون ساعت خالی رو می‌بینن و نوبت می‌گیرن.',
    authorName: 'محسن قدرتی',
    businessTitle: 'مدیر آرایشگاه حس خوب',
    avatar: '/assets/beauty/specialist-m-1.webp',
  },
  {
    id: 't-3',
    quoteTitle: 'مدیریت پرسنل خیلی راحت‌تر شده',
    quoteBody:
      'توی سالن ما هر کدوم از متخصصان خدمات و ساعت کاری متفاوتی دارن. با تایم تو برنامه هر نفر، خدمات و نوبت‌هاش جداگانه و دقیق مدیریت می‌شه و تداخلی پیش نمیاد.',
    authorName: 'سارا رضایی',
    businessTitle: 'مدیر سالن زیبایی نگار',
    avatar: '/assets/beauty/specialist-w-2.webp',
  },
  {
    id: 't-4',
    quoteTitle: 'مشتری‌هامون خیلی راضی‌تر شدن',
    quoteBody:
      'یادآوری خودکار پیامکی باعث شده کنسلی‌های لحظه آخری تقریباً صفر بشه. مشتری‌هام هم حس حرفه‌ای و راحتی بیشتری موقع رزرو آنلاین دارن.',
    authorName: 'فاطمه نیرومند',
    businessTitle: 'مدیر مرکز ناخن و پوست آوا',
    avatar: '/assets/beauty/specialist-w-3.webp',
  },
];

const KPI_CARDS: KpiItem[] = [
  {
    id: 'kpi-247',
    metric: '۲۴/۷',
    title: 'رزرو آنلاین شبانه‌روزی',
    description:
      'مشتری‌هات حتی خارج از ساعات کاری هم می‌تونن خدماتت رو ببینن و برای وقت‌های آزاد نوبت رزرو کنن.',
  },
  {
    id: 'kpi-360',
    metric: '۳۶۰°',
    title: 'دید کامل به مشتری‌هات',
    description:
      'اطلاعات مشتری‌ها، سوابق نوبت‌ها و خدمات دریافتی رو یکجا ببین و ارتباط بهتری با مراجعه‌کننده‌هات بساز.',
  },
  {
    id: 'kpi-100',
    metric: '۱۰۰٪',
    title: 'مدیریت آنلاین نوبت‌ها',
    description:
      'از ثبت و جابه‌جایی نوبت تا بستن ساعت‌های استراحت، همه‌چیز رو سریع از توی گوشیت انجام بده.',
  },
  {
    id: 'kpi-always',
    metric: '۲۴ ساعته',
    title: 'پنل همیشه همراه',
    description:
      'روی موبایل و دسکتاپ بدون نیاز به نصب سنگین، هر جا باشی تقویم و نوبت‌های امروز و فردا همراهته.',
  },
];

const SUPPORT_PILLARS = [
  {
    id: 'p-1',
    title: 'آموزش و راه‌اندازی آسان',
    description:
      'از ثبت کسب‌وکار تا دریافت اولین رزرو آنلاین، با راهنماهای قدم‌به‌قدم تایم تو کنارت هستیم.',
  },
  {
    id: 'p-2',
    title: 'متناسب با کار تو',
    description:
      'خدمات، قیمت‌ها، بیعانه و ساعت‌های کاریت رو دقیقاً همون‌طور که کار می‌کنی تنظیم کن؛ چه تنها باشی چه با تیم.',
  },
  {
    id: 'p-3',
    title: 'انتقال آسان به رزرو آنلاین',
    description:
      'با صفحه رزرو اختصاصی و ابزار استوری‌ساز وقت‌های خالی، مشتری‌هات رو خیلی سریع به رزرو آنلاین عادت بده.',
  },
  {
    id: 'p-4',
    title: 'توسعه بر اساس نیازهای تو',
    description:
      'ما به بازخورد سالن‌ها و متخصصان گوش می‌دیم و امکانات تایم تو رو هر روز کاربردی‌تر و ساده‌تر می‌کنیم.',
  },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'تایم تو چیه؟',
    answer:
      'تایم تو (Timeto) پلتفرم رزرو آنلاین نوبت و مدیریت هوشمند کسب‌وکارهای زیبایی و خدماتی است. با ساخت صفحه اختصاصی در تایم تو، مشتری‌ها در هر ساعت از شبانه‌روز وقت‌های خالی شما را می‌بینند و بدون تماس و دایرکت نوبت می‌گیرند.',
  },
  {
    id: 'faq-2',
    question: 'تایم تو چه کمکی به کسب‌وکار من می‌کنه؟',
    answer:
      'تایم تو تداخل نوبت‌ها را حذف می‌کند، پاسخ‌گویی تکراری در تلفن و اینستاگرام را به حداقل می‌رساند، با پیامک یادآوری از فراموشی نوبت جلوگیری می‌کند و گزارش منظمی از نوبت‌ها، پرسنل و درآمدتان در اختیارتان می‌گذارد.',
  },
  {
    id: 'faq-3',
    question: 'شروع کار با تایم تو رایگانه؟',
    answer:
      'بله! می‌توانید بدون نیاز به کارت بانکی ثبت‌نام کنید، صفحه رزرو اختصاصی خود را بسازید و اولین نوبت‌های آنلاین خود را رایگان تجربه کنید. هر زمان آماده بودید می‌توانید پلن متناسب با اندازه تیم‌تان را انتخاب کنید.',
  },
  {
    id: 'faq-4',
    question: 'آیا برای استفاده از تایم تو به دانش فنی نیاز دارم؟',
    answer:
      'اصلاً. تمام مراحل راه‌اندازی در پیشخوان تایم تو بسیار ساده و فارسی طراحی شده است و ظرف چند دقیقه می‌توانید خدمات، ساعت کاری و لینک رزرو خود را فعال کنید.',
  },
  {
    id: 'faq-5',
    question: 'تایم تو فقط برای سالن‌های بزرگه یا متخصص مستقل هم می‌تونه استفاده کنه؟',
    answer:
      'هر دو! چه به‌صورت مستقل به‌عنوان ناخن‌کار، آرایشگر، میکاپ‌آرتیست یا اسکین‌تراپیست کار کنید و چه سالنی با چند متخصص داشته باشید، تایم تو دقیقاً متناسب با ساختار کاری شما تنظیم می‌شود.',
  },
  {
    id: 'faq-6',
    question: 'مشتری‌ها چطور از طریق تایم تو نوبت می‌گیرن؟',
    answer:
      'کافی است لینک اختصاصی صفحه رزروتان را در بیو اینستاگرام، استوری یا واتساپ قرار دهید. مشتری روی لینک می‌زند، خدمت و ساعت خالی دلخواهش را انتخاب می‌کند و نوبتش در چند ثانیه ثبت می‌شود.',
  },
  {
    id: 'faq-7',
    question: 'آیا پرسنل به شماره تماس مشتریان و رزروهای سایر همکاران دسترسی دارند؟',
    answer:
      'خیر. سطح دسترسی هر متخصص در پنل مدیریت قابل کنترل است و هر همکار فقط برنامه و نوبت‌های مرتبط با خودش را مشاهده می‌کند تا حریم خصوصی مشتریان و کسب‌وکار شما کاملاً محفوظ بماند.',
  },
];

export const HomePage: React.FC = () => {
  const {
    authUser,
    ownedBusinessId,
    currentBusiness,
    isLoadingInitialData,
  } = usePrototypeData();
  const navigate = useNavigate();
  const location = useLocation();

  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-1');
  const [selectedPlan, setSelectedPlan] =
    useState<TimetoMonthlyPackageSpec['id']>('plan-professional');
  const [blogCategory, setBlogCategory] = useState<'all' | BlogCategoryId>('all');
  const [blogLayout, setBlogLayout] = useState<BlogLoopLayoutMode>('featured');
  const [consultationOpen, setConsultationOpen] = useState(false);
  const [consultName, setConsultName] = useState('');
  const [consultPhone, setConsultPhone] = useState('');
  const [consultError, setConsultError] = useState('');
  const [consultSubmitted, setConsultSubmitted] = useState(false);

  const filteredIntroBlogPosts = filterBlogArticles({
    categoryId: blogCategory,
  });
  const visibleIntroBlogPosts =
    blogLayout === 'grid'
      ? filteredIntroBlogPosts.slice(0, 3)
      : filteredIntroBlogPosts.slice(0, 4);

  const testimonialsRef = useRef<HTMLDivElement | null>(null);
  const kpiRef = useRef<HTMLDivElement | null>(null);

  const onboardingProgress = readOnboardingProgressFromStorage();
  const customerAuthDraft = readCustomerAuthDraftFromStorage();
  const ownedBusinessIsCompleted = isBusinessOnboardingComplete(currentBusiness);

  const redirectTarget = resolveHomeLandingRedirect({
    pathname: location.pathname,
    search: location.search,
    authUser,
    ownedBusinessId,
    isLoadingInitialData,
    onboardingProgress,
    customerAuthDraft,
    ownedBusinessIsCompleted,
  });

  useEffect(() => {
    if (redirectTarget) {
      navigate(redirectTarget, { replace: true });
    }
  }, [redirectTarget, navigate]);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const isRootPath = location.pathname === '/' || location.pathname === '';
  const wantsExplicitLanding =
    location.pathname === '/intro' ||
    new URLSearchParams(location.search).get('landing') === '1';
  const hasPendingSessionRestore = Boolean(
    isRootPath &&
      !wantsExplicitLanding &&
      isLoadingInitialData &&
      ((authUser && !isAutoPreviewDemoUser(authUser)) ||
        getSavedSessionToken() ||
        onboardingProgress?.phase === 'ONBOARDING')
  );

  if (redirectTarget || hasPendingSessionRestore) {
    return (
      <div
        data-testid="landing-auto-redirecting"
        className="min-h-screen flex items-center justify-center bg-white"
      >
        <div className="flex flex-col items-center gap-5">
          <TimetoLogo variant="light" size="lg" />
          <div className="w-7 h-7 rounded-full border-2 border-[#061138]/15 border-t-[#0057FF] animate-spin" />
        </div>
      </div>
    );
  }

  const isRealLoggedInUser = Boolean(authUser && !isAutoPreviewDemoUser(authUser));

  const handleBusinessStart = () => {
    if (
      isRealLoggedInUser &&
      (ownedBusinessId || authUser?.roles?.includes('BUSINESS_OWNER'))
    ) {
      navigate(ownedBusinessIsCompleted ? '/app' : '/business/onboarding');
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

  const scrollTrack = (
    ref: React.RefObject<HTMLDivElement | null>,
    direction: 'next' | 'prev'
  ) => {
    if (!ref.current) return;
    const delta = direction === 'next' ? -320 : 320;
    ref.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleConsultSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanedPhone = consultPhone.replace(/[^\d۰-۹]/g, '');
    if (consultName.trim().length < 2) {
      setConsultError('لطفاً نام خود یا نام سالن را وارد کنید.');
      return;
    }
    if (cleanedPhone.length < 10) {
      setConsultError('لطفاً شماره موبایل معتبر ۱۱ رقمی وارد کنید.');
      return;
    }
    setConsultError('');
    setConsultSubmitted(true);
  };

  const closeConsultationModal = () => {
    setConsultationOpen(false);
    setTimeout(() => {
      setConsultSubmitted(false);
      setConsultError('');
    }, 200);
  };

  return (
    <div id="top" className="w-full bg-white text-[#061138] overflow-x-clip">
      {/* ۱. بخش هیرو (Hero) — سفید، تمیز، مینیمال با موکاپ‌های تایم تو */}
      <section className="pt-7 pb-14 sm:pt-11 sm:pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center">
          <h1 className="text-[32px] sm:text-[44px] lg:text-[50px] font-black text-[#061138] leading-[1.26] tracking-tight">
            تایم تو: پلتفرم
            <br />
            رزرو آنلاین نوبت
            <br />
            برای هر خدمت‌دهنده
          </h1>

          <p className="mt-4 max-w-xl mx-auto text-[14px] sm:text-[15.5px] leading-7 text-[#475569] font-medium">
            برای آرایشگرها، ناخن‌کارها، سالن‌های زیبایی و مراکز پوست و لیزر؛ لینک
            رزروت رو بذار تا مشتری‌هات خودشون وقت خالی رو ببینن و نوبت بگیرن.
          </p>

          {/* دو دکمه اصلی هیرو */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleBusinessStart}
              data-testid="hero-quick-start-btn"
              className="px-6 py-2.5 rounded-[10px] bg-[#061138] hover:bg-[#0057FF] text-white text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap shadow-[0_10px_24px_-8px_rgba(6,17,56,0.35)]"
            >
              راه‌اندازی سریع!
            </button>
            <a
              href="tel:09138201042"
              data-testid="hero-consult-btn"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-[10px] bg-white hover:bg-[#F3F6FC] text-[#061138] border border-[#D8E1EE] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              درخواست مشاوره فوری
            </a>
          </div>

          {/* باکس فشرده و شفاف ورود مشتری‌ها */}
          <div className="mt-6 max-w-[430px] mx-auto bg-[#F8FAFC] border border-[#E6EDF7] rounded-[14px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-right">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={bookingCalendar3DIcon}
                alt="رزرو آنلاین مشتری تایم تو"
                width={40}
                height={40}
                fetchPriority="high"
                decoding="async"
                className="w-10 h-10 rounded-[10px] object-cover shrink-0 border border-[#E2E8F0]"
              />
              <div className="min-w-0">
                <p className="text-[13px] font-extrabold text-[#061138] leading-snug">
                  می‌خوای نوبت بگیری؟
                </p>
                <p className="text-[11px] font-medium text-[#475569] leading-5">
                  خدمت‌دهنده‌ت رو پیدا کن و رزرو کن
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCustomerEnter}
              data-testid="hero-customer-login-btn"
              className="px-3.5 py-2 rounded-[9px] bg-[#061138] hover:bg-[#0057FF] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              ورود مشتری
            </button>
          </div>

          {/* لینک مستقیم و آرام به بلاگ سئوشده تایم تو */}
          <div className="mt-4 flex items-center justify-center">
            <Link
              to="/blog"
              data-testid="hero-blog-link"
              className="group inline-flex items-center gap-2 text-xs sm:text-[13px] font-bold text-[#475569] hover:text-[#0057FF] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#0057FF] shrink-0" />
              <span>وبلاگ تایم تو: راهنمای رشد سالن و رزرو آنلاین</span>
              <ArrowLeft className="w-3.5 h-3.5 text-[#0057FF] transition-transform group-hover:-translate-x-0.5 shrink-0" />
            </Link>
          </div>
        </div>

        {/* کارت بصری سه گوشی + ۴ مزیت کلیدی روی گرادیان آبی تایم تو */}
        <div className="mt-8 sm:mt-10 max-w-[960px] mx-auto rounded-[28px] overflow-hidden bg-gradient-to-b from-[#EDF4FF] via-[#4D8CFF] to-[#0044DD] px-4 sm:px-8 pt-8 sm:pt-11 pb-6 sm:pb-8 shadow-[0_24px_60px_-24px_rgba(0,87,255,0.35)]">
          {/* ردیف ۳ موکاپ موبایل واقعی رابط کاربری تایم تو */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-end gap-4 sm:gap-5 max-w-[820px] mx-auto">
            {/* گوشی راست (پروفایل عمومی و خدمات) */}
            <div className="hidden md:block md:col-span-4 bg-[#0B1229] p-[7px] rounded-[26px] shadow-[0_18px_40px_rgba(6,17,56,0.28)] translate-y-2">
              <div className="bg-white rounded-[20px] overflow-hidden text-right">
                <div className="relative h-24 overflow-hidden">
                  <img
                    src="/assets/beauty/salon-women-1-hero.webp"
                    alt="صفحه رزرو اختصاصی سالن در تایم تو"
                    width={480}
                    height={200}
                    fetchPriority="high"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/85 via-transparent to-transparent" />
                  <div className="absolute bottom-2 right-2.5 left-2.5 flex items-end justify-between text-white">
                    <div>
                      <p className="text-[11px] font-black leading-tight">
                        سالن زیبایی رُز طلایی
                      </p>
                      <p className="text-[9px] text-white/90">تهران · الهیه</p>
                    </div>
                    <span className="text-[10px] font-extrabold tabular-nums">
                      ۴.۹ ★
                    </span>
                  </div>
                </div>
                <div className="p-3 space-y-2">
                  <p className="text-[10px] font-extrabold text-[#061138]">
                    انتخاب خدمت آنلاین
                  </p>
                  <div className="space-y-1.5">
                    {[
                      { name: 'کاشت و طراحی ناخن', time: '۶۰ دقیقه', price: '۴۵۰,۰۰۰' },
                      { name: 'پاکسازی و فیشیال پوست', time: '۷۵ دقیقه', price: '۶۸۰,۰۰۰' },
                      { name: 'رنگ و لایت تخصصی', time: '۱۲۰ دقیقه', price: '۱,۹۰۰,۰۰۰' },
                    ].map((srv) => (
                      <div
                        key={srv.name}
                        className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#EDF2F7]"
                      >
                        <div>
                          <p className="text-[10px] font-bold text-[#061138]">
                            {srv.name}
                          </p>
                          <p className="text-[9px] text-[#475569] tabular-nums">
                            {srv.time}
                          </p>
                        </div>
                        <span className="text-[10px] font-extrabold text-[#0057FF] tabular-nums">
                          {srv.price}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* گوشی وسط (بزرگ‌تر — پیشخوان و تقویم روزانه تایم تو) */}
            <div className="md:col-span-4 bg-[#061138] p-[8px] rounded-[30px] shadow-[0_24px_48px_rgba(6,17,56,0.36)] z-10">
              <div className="bg-white rounded-[23px] overflow-hidden text-right">
                <div className="bg-[#061138] text-white px-4 pt-4 pb-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-[#60A5FA] font-bold">
                      پیشخوان امروز
                    </span>
                    <span className="text-[10px] font-bold text-white/75 tabular-nums">
                      دوشنبه ۱۸ آذر
                    </span>
                  </div>
                  <p className="text-sm font-black mt-1">تایم تو · تقویم هوشمند</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="bg-white/10 rounded-xl p-2">
                      <p className="text-[9px] text-white/85">نوبت‌های امروز</p>
                      <p className="text-sm font-black tabular-nums mt-0.5">
                        ۱۲ نوبت
                      </p>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2">
                      <p className="text-[9px] text-white/85">وقت‌های خالی</p>
                      <p className="text-sm font-black text-[#4DF0FF] tabular-nums mt-0.5">
                        ۳ ساعت
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 space-y-2">
                  {[
                    {
                      time: '۱۰:۳۰',
                      name: 'مهسا کریمی',
                      service: 'ترمیم ناخن و ژلیش',
                      status: 'تایید شده',
                    },
                    {
                      time: '۱۲:۰۰',
                      name: 'نیلوفر احمدی',
                      service: 'فیشیال کلاسیک پوست',
                      status: 'یادآوری ارسال شد',
                    },
                    {
                      time: '۱۵:۳۰',
                      name: 'پریسا راد',
                      service: 'اصلاح و براشینگ',
                      status: 'رزرو آنلاین',
                    },
                  ].map((item) => (
                    <div
                      key={item.time}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E9EEF6]"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-[#061138] truncate">
                          {item.name}
                        </p>
                        <p className="text-[9.5px] text-[#475569] truncate">
                          {item.service}
                        </p>
                      </div>
                      <div className="text-left shrink-0">
                        <p className="text-[11px] font-black text-[#0057FF] tabular-nums">
                          {item.time}
                        </p>
                        <p className="text-[9px] font-bold text-[#047857]">
                          {item.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* گوشی چپ (ابزارهای هوشمند: بستن ساعت و استوری‌ساز) */}
            <div className="hidden md:block md:col-span-4 bg-[#0B1229] p-[7px] rounded-[26px] shadow-[0_18px_40px_rgba(6,17,56,0.28)] translate-y-2">
              <div className="bg-white rounded-[20px] overflow-hidden text-right p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-[#061138]">
                    مدیریت سریع وقت‌ها
                  </span>
                  <Clock className="w-3.5 h-3.5 text-[#0057FF]" />
                </div>
                <div className="rounded-xl bg-[#F3F6FC] p-2.5 space-y-1.5">
                  <p className="text-[10px] font-extrabold text-[#061138]">
                    درآمد هفتگی ثبت‌شده
                  </p>
                  <p className="text-sm font-black text-[#0057FF] tabular-nums">
                    ۱۸,۴۵۰,۰۰۰ تومان
                  </p>
                  <div className="flex items-end gap-1.5 h-10 pt-1">
                    {[42, 68, 55, 85, 74, 96, 62].map((bar, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${bar}%` }}
                        className={`flex-1 rounded-t-md ${
                          idx === 5 ? 'bg-[#0057FF]' : 'bg-[#BFDBFE]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-2.5 py-2 rounded-xl border border-[#E6EDF7] bg-white">
                    <span className="text-[10px] font-bold text-[#061138]">
                      بستن ساعت استراحت
                    </span>
                    <span className="text-[9.5px] font-extrabold text-[#0057FF] tabular-nums">
                      ۱۳ تا ۱۴
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-[#061138] text-white">
                    <span className="text-[10px] font-bold">
                      استوری‌ساز وقت‌های خالی
                    </span>
                    <Sparkles className="w-3.5 h-3.5 text-[#4DF0FF]" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ۴ مزیت سریع زیر گوشی‌ها */}
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-[780px] mx-auto">
            {[
              'لینک رزرو اختصاصی برای بیو اینستاگرام',
              'مشتری خودش وقت خالی رو می‌بینه و نوبت می‌گیره',
              'یادآوری پیامکی تا مشتری نوبتش رو فراموش نکنه',
              'اگه همکار داری، هر کس برنامه خودش رو می‌بینه',
            ].map((point) => (
              <div
                key={point}
                className="px-4 py-2.5 rounded-xl bg-white/14 backdrop-blur-xs border border-white/18 text-white text-xs sm:text-[13px] font-bold text-center"
              >
                {point}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ۲. رزرو آنلاین برای هر خدمتی — ۴ کارت دسته‌بندی با عکاسی واقعی */}
      <section
        id="business-types"
        className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white scroll-mt-16"
      >
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-2xl sm:text-[32px] font-black text-[#061138] tracking-tight">
            رزرو آنلاین برای هر خدمتی
          </h2>
          <p className="mt-3.5 max-w-xl mx-auto text-[14px] sm:text-[15px] leading-7 text-[#475569]">
            چه تنها کار کنی، چه با یک تیم حرفه‌ای؛ از زیبایی و پوست و مو تا
            ناخن، آرایشگاه مردانه و کلینیک‌ها. تایم تو صفحه رزرو تو می‌سازه تا
            با خیال راحت روی کاری که بهترینش هستی تمرکز کنی.
          </p>

          <div className="mt-6">
            <button
              type="button"
              onClick={handleBusinessStart}
              className="px-6 py-2.5 rounded-[10px] bg-[#061138] hover:bg-[#0057FF] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
            >
              راه‌اندازی سریع!
            </button>
          </div>

          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 max-w-4xl mx-auto">
            {SERVICE_CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                to={cat.href}
                className="group relative aspect-square rounded-2xl overflow-hidden bg-[#F1F5F9] shadow-[0_8px_24px_-12px_rgba(6,17,56,0.22)] focus:outline-none focus:ring-2 focus:ring-[#0057FF]"
              >
                <img
                  src={cat.image}
                  alt={cat.title}
                  width={420}
                  height={420}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/85 via-[#061138]/20 to-transparent" />
                <div className="absolute bottom-3.5 right-3.5 left-3.5 text-right">
                  <span className="text-[13px] sm:text-[15px] font-extrabold text-white leading-snug block">
                    {cat.title}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ۳. هرچی برای نوبت آنلاین لازم داری — باند یخی خلوت با ۳ ستون تایپوگرافی */}
      <section
        id="features"
        className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#F3F6FC] scroll-mt-16"
      >
        <div className="max-w-5xl mx-auto">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-[32px] font-black text-[#061138] tracking-tight">
              هرچی برای نوبت آنلاین لازم داری
            </h2>
            <p className="mt-3 text-[14px] sm:text-[15px] leading-7 text-[#475569]">
              تایم تو هم برای تو ساخته شده هم برای مشتری‌هات؛ برنامه‌ت رو منظم
              نگه می‌داره و مشتری بدون تماس و دایرکت، خودش نوبت می‌گیره.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            {CORE_VALUE_COLUMNS.map((col) => (
              <div key={col.id} className="space-y-2.5">
                <h3 className="text-base sm:text-lg font-black text-[#061138]">
                  {col.title}
                </h3>
                <p className="text-[13.5px] sm:text-[14px] leading-7 text-[#475569]">
                  {col.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ۴. رزرو آنلاین مشتری‌هات، در یک پلتفرم — دوتایی متن + موکاپ رزرو */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12">
          {/* ستون متن (سمت راست در RTL) */}
          <div className="lg:col-span-6 space-y-5 text-right">
            <h2 className="text-2xl sm:text-[32px] font-black text-[#061138] leading-snug tracking-tight">
              رزرو آنلاین مشتری‌هات، در یک پلتفرم
            </h2>
            <p className="text-[14px] sm:text-[15px] leading-7 text-[#475569]">
              تایم تو پلتفرم رزرو آنلاین برای خدمت‌دهنده‌هاست؛ یک طرفش تویی با
              تقویم و پنلت، یک طرفش مشتری که از صفحه رزروت خدمت و ساعتش رو
              انتخاب می‌کنه.
            </p>

            <ul className="space-y-3.5 pt-1">
              {[
                'با تقویم تایم تو همیشه نوبت‌هات یکجاست؛ ساعت کاری، استراحت و روزهای تعطیلت رو تعیین کن تا فقط وقت‌های واقعی خالی به مشتری نشون داده بشه.',
                'مشتری‌هات از صفحه رزروت خدمت، قیمت و ساعت خالی رو می‌بینن و با شماره موبایل نوبت می‌گیرن؛ بدون تماس و بدون منتظر موندن برای جواب دایرکت.',
                'سابقه هر مشتری، کارهایی که براش انجام دادی و درآمدت رو بدون یادداشت کاغذی، همیشه مرتب و دقیق پیش خودت داری.',
              ].map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-3 text-[13.5px] sm:text-[14px] leading-7 text-[#334155]"
                >
                  <span className="mt-1.5 w-5 h-5 rounded-full bg-[#EBF2FF] text-[#0057FF] flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                  </span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* ستون بصری موکاپ دوگانه (سمت چپ در RTL) */}
          <div className="lg:col-span-6 flex items-end justify-center gap-3 sm:gap-4">
            {/* گوشی جلو (انتخاب ساعت خالی توسط مشتری) */}
            <div className="w-[230px] sm:w-[255px] bg-[#061138] p-[7px] rounded-[28px] shadow-[0_24px_50px_-18px_rgba(6,17,56,0.28)]">
              <div className="bg-white rounded-[22px] p-4 space-y-3.5 text-right">
                <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                  <div>
                    <p className="text-[10px] font-bold text-[#475569]">
                      مرحله ۲ از ۳
                    </p>
                    <p className="text-xs font-black text-[#061138]">
                      انتخاب روز و ساعت خالی
                    </p>
                  </div>
                  <CalendarCheck className="w-4 h-4 text-[#0057FF]" />
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-center">
                  {[
                    { day: 'شنبه', num: '۱۶', active: false },
                    { day: 'یکشنبه', num: '۱۷', active: false },
                    { day: 'دوشنبه', num: '۱۸', active: true },
                    { day: 'سه‌شنبه', num: '۱۹', active: false },
                  ].map((d) => (
                    <div
                      key={d.num}
                      className={`py-2 rounded-xl text-[10px] font-bold tabular-nums ${
                        d.active
                          ? 'bg-[#0057FF] text-white'
                          : 'bg-[#F3F6FC] text-[#334155]'
                      }`}
                    >
                      <div className="text-[9px] opacity-90">{d.day}</div>
                      <div className="text-xs font-black mt-0.5">{d.num}</div>
                    </div>
                  ))}
                </div>

                <div>
                  <p className="text-[10px] font-bold text-[#475569] mb-2">
                    ساعت‌های آزاد متخصص
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                    {['۱۰:۰۰', '۱۱:۳۰', '۱۳:۰۰', '۱۵:۰۰', '۱۶:۳۰', '۱۸:۰۰'].map(
                      (slot, idx) => (
                        <div
                          key={slot}
                          className={`py-2 rounded-lg text-center text-[11px] font-extrabold ${
                            idx === 1
                              ? 'bg-[#061138] text-white'
                              : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]'
                          }`}
                        >
                          {slot}
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div className="pt-1">
                  <div className="w-full py-2.5 rounded-xl bg-[#0057FF] text-white text-center text-[11px] font-extrabold">
                    تایید و ثبت نوبت آنلاین
                  </div>
                </div>
              </div>
            </div>

            {/* گوشی کنار (تایید پیامکی مشتری) */}
            <div className="hidden sm:block w-[185px] bg-[#0F172A] p-[6px] rounded-[24px] shadow-[0_18px_36px_-14px_rgba(6,17,56,0.24)] mb-3">
              <div className="bg-[#F8FAFC] rounded-[19px] p-3.5 space-y-3 text-right">
                <div className="w-9 h-9 rounded-2xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
                  <Check className="w-5 h-5" strokeWidth={2.8} />
                </div>
                <div>
                  <p className="text-xs font-black text-[#061138]">
                    نوبت شما ثبت شد
                  </p>
                  <p className="text-[10px] text-[#475569] mt-0.5 leading-5">
                    دوشنبه ۱۸ آذر ساعت ۱۱:۳۰ · سالن زیبایی رُز طلایی
                  </p>
                </div>
                <div className="rounded-xl bg-white border border-[#E6EDF7] p-2.5 text-[9.5px] text-[#475569] leading-5">
                  پیامک یادآوری ۲ ساعت پیش از شروع نوبت به‌صورت خودکار ارسال
                  می‌شود.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ۵. کسب‌وکارهایی که به تایم تو اعتماد کردند — اسلایدر نظرات واقعی */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-[32px] font-black text-[#061138] tracking-tight">
                کسب‌وکارهایی که به{' '}
                <span className="text-[#0057FF]">تایم تو</span> اعتماد کردند
              </h2>
              <p className="mt-2.5 text-[14px] text-[#475569]">
                تایم تو با گوش دادن به آرایشگرها و خدمت‌دهنده‌ها ساخته شده تا
                نوبت دادن برای تو و نوبت گرفتن برای مشتری‌هات ساده بشه.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollTrack(testimonialsRef, 'prev')}
                aria-label="دیدگاه قبلی"
                className="w-9 h-9 rounded-full border border-[#DCE5F2] text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack(testimonialsRef, 'next')}
                aria-label="دیدگاه بعدی"
                className="w-9 h-9 rounded-full border border-[#DCE5F2] text-[#061138] hover:border-[#0057FF] hover:text-[#0057FF] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={testimonialsRef}
            className="mt-8 flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar"
          >
            {TESTIMONIALS.map((item) =>
              item.featuredPhoto ? (
                <article
                  key={item.id}
                  className="relative w-[260px] sm:w-[280px] min-h-[300px] shrink-0 snap-start rounded-2xl overflow-hidden bg-[#061138] text-white flex flex-col justify-end p-5"
                >
                  <img
                    src={item.featuredPhoto}
                    alt={item.authorName}
                    width={280}
                    height={300}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/92 via-[#061138]/35 to-transparent" />
                  <div className="relative z-10 space-y-2 text-right">
                    <p className="text-[13px] font-bold leading-6 text-white/95">
                      «{item.quoteBody}»
                    </p>
                    <div className="pt-1">
                      <p className="text-sm font-black">{item.authorName}</p>
                      <p className="text-[11px] text-white/90">
                        {item.businessTitle}
                      </p>
                    </div>
                  </div>
                </article>
              ) : (
                <article
                  key={item.id}
                  className="w-[270px] sm:w-[295px] min-h-[300px] shrink-0 snap-start rounded-2xl bg-[#F6F8FC] border border-[#EAEFF7] p-5 flex flex-col justify-between text-right"
                >
                  <div className="space-y-3">
                    <div
                      role="img"
                      className="flex items-center gap-0.5 text-[#061138]"
                      aria-label="امتیاز ۵ از ۵"
                    >
                      {[0, 1, 2, 3, 4].map((starIdx) => (
                        <Star
                          key={starIdx}
                          aria-hidden="true"
                          className="w-3.5 h-3.5 fill-[#061138] text-[#061138]"
                        />
                      ))}
                    </div>
                    <h3 className="text-[15px] font-black text-[#061138] leading-snug">
                      {item.quoteTitle}
                    </h3>
                    <p className="text-[13px] leading-6 text-[#475569]">
                      {item.quoteBody}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#E6ECF5] flex items-center gap-2.5">
                    {item.avatar ? (
                      <img
                        src={item.avatar}
                        alt={item.authorName}
                        width={36}
                        height={36}
                        loading="lazy"
                        decoding="async"
                        className="w-9 h-9 rounded-full object-cover shrink-0 border border-white"
                      />
                    ) : null}
                    <div>
                      <p className="text-xs font-extrabold text-[#061138]">
                        {item.authorName}
                      </p>
                      <p className="text-[11px] text-[#475569]">
                        {item.businessTitle}
                      </p>
                    </div>
                  </div>
                </article>
              )
            )}
          </div>
        </div>
      </section>

      {/* ۶. نوبت بیشتر، دردسر کمتر — ۴ کارت عددی KPI */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-[32px] font-black text-[#061138] tracking-tight">
                نوبت بیشتر، دردسر کمتر
              </h2>
              <p className="mt-2.5 text-[14px] text-[#475569]">
                وقتی مشتری‌ها هر ساعتی بتونن نوبت بگیرن، هیچ وقت خالی‌ای از دست
                نمیره و مراجعه‌کننده‌هات راحت‌تر برمی‌گردن.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 md:hidden">
              <button
                type="button"
                onClick={() => scrollTrack(kpiRef, 'prev')}
                aria-label="آمار قبلی"
                className="w-9 h-9 rounded-full border border-[#DCE5F2] text-[#061138] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack(kpiRef, 'next')}
                aria-label="آمار بعدی"
                className="w-9 h-9 rounded-full border border-[#DCE5F2] text-[#061138] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={kpiRef}
            className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {KPI_CARDS.map((card) => (
              <div
                key={card.id}
                className="rounded-2xl bg-[#F6F9FE] border border-[#EAF0FA] p-5 text-right space-y-2.5"
              >
                <p className="text-3xl sm:text-[34px] font-black text-[#0057FF] tabular-nums tracking-tight">
                  {card.metric}
                </p>
                <h3 className="text-[15px] font-black text-[#061138]">
                  {card.title}
                </h3>
                <p className="text-[13px] leading-6 text-[#475569]">
                  {card.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ۷. کنارت هستیم تا اولین رزرو آنلاین — باند یخی با ۴ ستون */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#F3F6FC]">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-[32px] font-black text-[#061138] tracking-tight">
              کنارت هستیم تا اولین رزرو آنلاین
            </h2>
            <p className="mt-3 text-[14px] sm:text-[15px] leading-7 text-[#475569]">
              از ساختن صفحه رزروت تا اولین نوبتی که مشتری خودش می‌گیره، با آموزش
              و پشتیبانی کنارت هستیم.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
            {SUPPORT_PILLARS.map((pillar) => (
              <div key={pillar.id} className="space-y-2 text-right">
                <h3 className="text-[15px] font-black text-[#061138]">
                  {pillar.title}
                </h3>
                <p className="text-[13px] leading-6 text-[#475569]">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ۸. در هر قدم، کنار تو هستیم... پشتیبانی ۲۴ ساعته ۷ روز هفته */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl sm:text-[34px] font-black text-[#061138] leading-[1.35] tracking-tight max-w-md">
            در هر قدم،
            <br />
            کنار تو هستیم...
            <br />
            <span className="text-[#0057FF]">پشتیبانی ۲۴ ساعته</span>
            <br />۷ روز هفته
          </h2>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link
              to="/blog"
              data-testid="support-blog-card-link"
              className="group rounded-2xl border border-[#E6EDF7] bg-white hover:border-[#0057FF]/40 hover:bg-[#FAFCFF] p-6 transition-colors flex flex-col justify-between gap-5 text-right"
            >
              <div className="space-y-2">
                <h3 className="text-base font-black text-[#061138]">
                  وبلاگ و مرکز آموزش تایم تو
                </h3>
                <p className="text-[13.5px] leading-6 text-[#475569]">
                  با مقالات کاربردی، آموزش‌های قدم‌به‌قدم و راهکارهای کاهش کنسلی،
                  کسب‌وکارت رو حرفه‌ای‌تر مدیریت کن.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF]">
                <span>مشاهده مقالات بلاگ</span>
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setConsultationOpen(true)}
              className="group rounded-2xl border border-[#E6EDF7] bg-white hover:border-[#0057FF]/40 hover:bg-[#FAFCFF] p-6 transition-colors flex flex-col justify-between gap-5 text-right cursor-pointer"
            >
              <div className="space-y-2">
                <h3 className="text-base font-black text-[#061138]">
                  ارتباط با پشتیبانی
                </h3>
                <p className="text-[13.5px] leading-6 text-[#475569]">
                  سوال یا مشکلی داری؟ با تیم پشتیبانی تایم تو در ارتباط باش تا
                  برای راه‌اندازی و استفاده بهتر راهنماییت کنیم.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0057FF]">
                <span>تماس با پشتیبانی</span>
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ۸.۵. وبلاگ و مجله تایم تو — لوپ گرید چندحالته (ویژه، گرید ۳ ستونه، لیستی) */}
      <section
        id="blog"
        data-testid="intro-blog-section"
        className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#F3F6FC] scroll-mt-16"
      >
        <div className="max-w-5xl mx-auto space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl text-right space-y-2">
              <h2 className="text-2xl sm:text-[32px] font-black text-[#061138] tracking-tight">
                وبلاگ و مجله <span className="text-[#0057FF]">تایم تو</span>
              </h2>
              <p className="text-[14px] leading-7 text-[#475569]">
                مقالات کاربردی برای افزایش نوبت آنلاین سالن‌ها، کاهش کنسلی‌ها و
                راهنمای انتخاب بهترین مراکز زیبایی.
              </p>
            </div>
            <Link
              to="/blog"
              data-testid="intro-blog-view-all"
              className="group inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-extrabold text-[#0057FF] hover:text-[#061138] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>مشاهده همه مقالات بلاگ</span>
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            </Link>
          </div>

          {/* نوار فیلتر دسته‌بندی + سوییچ ۳ حالت لوپ گرید */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {BLOG_CATEGORIES.map((cat) => {
                const active = blogCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`intro-blog-cat-${cat.id}`}
                    onClick={() => setBlogCategory(cat.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#061138] text-white'
                        : 'bg-white border border-[#E2E8F0] text-[#334155] hover:border-[#0057FF] hover:text-[#0057FF]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <BlogLayoutSwitcher
              value={blogLayout}
              onChange={setBlogLayout}
              testIdPrefix="intro-blog-layout"
            />
          </div>

          <BlogLoopGrid
            articles={visibleIntroBlogPosts}
            layout={blogLayout}
            testId="intro-blog-loop-grid"
          />
        </div>
      </section>

      {/* ۹. سوالات متداول (FAQ Accordion) */}
      <section
        id="faq"
        className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white scroll-mt-16"
      >
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-[32px] font-black text-[#061138] text-center tracking-tight">
            سوالات متداول
          </h2>

          <div className="mt-8 space-y-2.5">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#F6F8FC] border border-[#EDF1F8] overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    data-testid={`faq-toggle-${item.id}`}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-right cursor-pointer hover:bg-[#EFF4FB] transition-colors"
                  >
                    <span className="text-[14px] sm:text-[15px] font-bold text-[#061138]">
                      {item.question}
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
                    <div className="px-5 pb-4 pt-0.5 text-[13.5px] leading-7 text-[#475569] border-t border-[#E6ECF5]">
                      {item.answer}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ۱۰. بنر گرادیانی تمام‌عرض CTA («منتظر چی هستی؟») */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-l from-[#061138] via-[#0057FF] to-[#00B8FF] text-white text-center">
        <div className="max-w-2xl mx-auto space-y-4">
          <h2 className="text-2xl sm:text-[36px] font-black tracking-tight">
            منتظر چی هستی؟
          </h2>
          <p className="text-[14px] sm:text-[15px] text-white/90 leading-7">
            همین امروز صفحه رزروت رو بساز و لینکش رو برای مشتری‌هات بفرست؛ از
            فردا خودشون آنلاین نوبت می‌گیرن.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleBusinessStart}
              className="px-7 py-3 rounded-[10px] bg-white hover:bg-[#F3F6FC] text-[#061138] text-sm font-black transition-colors cursor-pointer shadow-[0_12px_28px_rgba(6,17,56,0.22)]"
            >
              همین حالا شروع کن
            </button>
          </div>
        </div>
      </section>

      {/* ۱۱. اشتراک‌های تایم تو — کارت انتخابگر مینیمال و شفاف */}
      <section
        id="pricing"
        className="py-16 sm:py-22 px-4 sm:px-6 lg:px-8 bg-white scroll-mt-16"
      >
        <div className="max-w-[460px] mx-auto">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-[30px] font-black text-[#061138] tracking-tight">
              اشتراک‌های تایم تو
            </h2>
            <p className="text-[13.5px] text-[#475569]">
              مدیریت حرفه‌ای کسب‌وکار با تعرفه شفاف و منعطف
            </p>
          </div>

          <div className="mt-8 space-y-3">
            {/* کارت هدیه شروع: ۱۰ نوبت رایگان در ۷ روز اول */}
            <div
              data-testid="pricing-free-trial-gift"
              className="rounded-2xl border border-[#C7DBFF] bg-[#F4F8FF] p-4 sm:p-5 text-right"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 w-8 h-8 rounded-xl bg-[#0057FF] text-white flex items-center justify-center shrink-0">
                    <Gift className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-[15px] font-black text-[#061138]">
                      هدیه شروع:{' '}
                      {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت رایگان در{' '}
                      {toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز اول
                    </p>
                    <p className="text-[11.5px] leading-5 text-[#475569] mt-0.5">
                      بدون نیاز به کارت بانکی ثبت‌نام کن، از تمام امکانات رزرو
                      آنلاین با کارمزد ۰٪ استفاده کن و پس از تکمیل{' '}
                      {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت یا مهلت{' '}
                      {toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روزه پلن خودت رو
                      انتخاب کن.
                    </p>
                  </div>
                </div>
                <div className="text-left shrink-0 tabular-nums">
                  <p className="text-sm font-black text-[#0057FF]">رایگان</p>
                  <p className="text-[10px] font-bold text-[#475569]">
                    کارمزد ۰٪
                  </p>
                </div>
              </div>
            </div>

            {/* ۳ پلن واقعی اشتراک ماهانه تایم تو */}
            {TIMETO_MONTHLY_PACKAGES.map((pkg) => {
              const isSelected = selectedPlan === pkg.id;
              return (
                <div
                  key={pkg.id}
                  onClick={() => setSelectedPlan(pkg.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPlan(pkg.id);
                    }
                  }}
                  data-testid={`pricing-${pkg.id}`}
                  className={`rounded-2xl border p-5 text-right transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#0057FF] bg-white shadow-[0_10px_28px_-14px_rgba(0,87,255,0.28)]'
                      : 'border-[#E2E8F0] bg-[#FAFCFF] hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'border-[#0057FF] bg-[#0057FF] text-white'
                            : 'border-[#CBD5E1] bg-white'
                        }`}
                      >
                        {isSelected ? (
                          <Check className="w-3 h-3" strokeWidth={3} />
                        ) : null}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-black text-[#061138]">
                          {pkg.name}
                        </p>
                        <p className="text-[11px] font-semibold text-[#0057FF] mt-0.5 tabular-nums">
                          {pkg.staffLimitLabel} · {pkg.monthlyBookingCapLabel}
                        </p>
                      </div>
                    </div>
                    <div className="text-left shrink-0 tabular-nums">
                      <p className="text-sm font-black text-[#061138]">
                        {toPersianDigits(
                          pkg.monthlyPriceToman.toLocaleString('en-US')
                        )}{' '}
                        تومان
                      </p>
                      <p className="text-[10px] text-[#475569]">ماهانه</p>
                    </div>
                  </div>

                  {isSelected ? (
                    <div className="mt-4 pt-4 border-t border-[#EEF2F7] space-y-2.5">
                      <p className="text-[11.5px] leading-5 text-[#475569]">
                        {pkg.audience}
                      </p>
                      <ul className="space-y-2">
                        {pkg.features.map((feat) => (
                          <li
                            key={feat}
                            className="flex items-start gap-2.5 text-[12px] sm:text-[12.5px] font-medium text-[#334155] leading-5"
                          >
                            <Check className="w-3.5 h-3.5 text-[#0057FF] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleBusinessStart}
              data-testid="pricing-start-btn"
              className="w-full mt-4 py-3.5 rounded-[10px] bg-[#061138] hover:bg-[#0057FF] text-white text-sm font-extrabold transition-colors cursor-pointer shadow-[0_10px_24px_-10px_rgba(6,17,56,0.35)]"
            >
              شروع با {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت رایگان
            </button>

            <p className="text-center text-[11.5px] font-medium text-[#475569] pt-1">
              {toPersianDigits(FREE_TRIAL_BOOKING_QUOTA)} نوبت رایگان هدیه در{' '}
              {toPersianDigits(FREE_TRIAL_DAYS_QUOTA)} روز اول · کارمزد ۰٪ روی
              نوبت‌ها · بدون نیاز به کارت بانکی
            </p>
          </div>
        </div>
      </section>

      {/* مودال درخواست مشاوره فوری */}
      {consultationOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="درخواست مشاوره فوری تایم تو"
          data-testid="landing-consultation-modal"
          className="fixed inset-0 z-[75] bg-[#061138]/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl p-6 text-right relative">
            <button
              type="button"
              onClick={closeConsultationModal}
              aria-label="بستن پنجره مشاوره"
              className="absolute top-4 left-4 w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {consultSubmitted ? (
              <div className="py-5 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
                  <Check className="w-6 h-6" strokeWidth={2.6} />
                </div>
                <h3 className="text-lg font-black text-[#061138]">
                  درخواست شما ثبت شد
                </h3>
                <p className="text-xs leading-6 text-[#475569]">
                  کارشناسان راه‌اندازی تایم تو در کمتر از ۱۵ دقیقه با شماره{' '}
                  <span className="font-bold text-[#061138] tabular-nums" dir="ltr">
                    {consultPhone}
                  </span>{' '}
                  تماس می‌گیرند.
                </p>
                <button
                  type="button"
                  onClick={closeConsultationModal}
                  className="mt-2 px-6 py-2.5 rounded-xl bg-[#061138] text-white text-xs font-extrabold cursor-pointer"
                >
                  بسیار خب
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-1.5 pr-1">
                  <h3 className="text-lg font-black text-[#061138]">
                    درخواست مشاوره فوری
                  </h3>
                  <p className="text-xs leading-6 text-[#475569]">
                    شماره‌ت رو وارد کن تا همکاران ما برای راه‌اندازی رایگان صفحه
                    رزروت راهنماییت کنن.
                  </p>
                </div>

                <form onSubmit={handleConsultSubmit} className="mt-5 space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">
                      نام شما یا نام سالن
                    </label>
                    <input
                      type="text"
                      value={consultName}
                      onChange={(e) => setConsultName(e.target.value)}
                      placeholder="مثلاً سارا محمدی / سالن نگار"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm text-[#061138] focus:outline-none focus:border-[#0057FF]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">
                      شماره موبایل
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        dir="ltr"
                        value={consultPhone}
                        onChange={(e) => setConsultPhone(e.target.value)}
                        placeholder="09123456789"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm text-[#061138] text-left tabular-nums focus:outline-none focus:border-[#0057FF]"
                      />
                      <Phone className="w-4 h-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {consultError ? (
                    <p className="text-xs font-bold text-[#DC2626]">
                      {consultError}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#0057FF] hover:bg-[#061138] text-white text-sm font-extrabold transition-colors cursor-pointer"
                  >
                    ثبت درخواست تماس رایگان
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
