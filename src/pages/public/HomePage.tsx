import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Gift,
  Minus,
  Phone,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { usePrototypeData } from '../../context/PrototypeDataContext';
import { TimetoLogo } from '../../components/ui/TimetoLogo';
import {
  isAutoPreviewDemoUser,
  isBusinessAccountUser,
  isExplicitLandingBypass,
  resolveHomeLandingRedirect,
} from '../../utils/landingRedirectLogic';
import {
  doesBusinessBelongToUser,
  hasPassedBusinessOnboarding,
} from '../../utils/businessResolution';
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
import { BookingFlowDualShowcase } from '../../components/public/IntroMotionShowcases';
import homeHeroSalonImg from '../../assets/images/for_business_hero_1798031383281.jpg';
import reviewZahraPhoto from '../../assets/images/review_zahra_featured_1797702729892.jpg';
import reviewMohsenAvatar from '../../assets/images/review_mohsen_avatar_1797702729743.jpg';
import reviewSaraAvatar from '../../assets/images/review_sara_avatar_1797702729829.jpg';
import reviewFatemehAvatar from '../../assets/images/review_fatemeh_avatar_1797702730527.jpg';

gsap.registerPlugin(ScrollTrigger);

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
    featuredPhoto: reviewZahraPhoto,
  },
  {
    id: 't-2',
    quoteTitle: 'دیگه لازم نیست وسط اصلاح جواب تلفن بدم',
    quoteBody:
      'قبلاً وقتی مشغول اصلاح مشتری بودم، مدام تلفنم زنگ می‌خورد و برای هماهنگی نوبت کارم متوقف می‌شد. الان مشتری‌هام خودشون ساعت خالی رو می‌بینن و نوبت می‌گیرن.',
    authorName: 'محسن قدرتی',
    businessTitle: 'مدیر آرایشگاه حس خوب',
    avatar: reviewMohsenAvatar,
  },
  {
    id: 't-3',
    quoteTitle: 'مدیریت پرسنل خیلی راحت‌تر شده',
    quoteBody:
      'توی سالن ما هر کدوم از متخصصان خدمات و ساعت کاری متفاوتی دارن. با تایم تو برنامه هر نفر، خدمات و نوبت‌هاش جداگانه و دقیق مدیریت می‌شه و تداخلی پیش نمیاد.',
    authorName: 'سارا رضایی',
    businessTitle: 'مدیر سالن زیبایی نگار',
    avatar: reviewSaraAvatar,
  },
  {
    id: 't-4',
    quoteTitle: 'مشتری‌هامون خیلی راضی‌تر شدن',
    quoteBody:
      'یادآوری خودکار پیامکی باعث شده کنسلی‌های لحظه آخری تقریباً صفر بشه. مشتری‌هام هم حس حرفه‌ای و راحتی بیشتری موقع رزرو آنلاین دارن.',
    authorName: 'فاطمه نیرومند',
    businessTitle: 'مدیر مرکز ناخن و پوست آوا',
    avatar: reviewFatemehAvatar,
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
    businesses,
    isLoadingInitialData,
    isBusinessWorkspaceLoading,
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

  const rootRef = useRef<HTMLDivElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const testimonialsRef = useRef<HTMLDivElement | null>(null);
  const kpiRef = useRef<HTMLDivElement | null>(null);

  const ownedBusinessIsCompleted =
    hasPassedBusinessOnboarding(currentBusiness) ||
    (Boolean(authUser) &&
      businesses.some(
        (b) =>
          doesBusinessBelongToUser(b, authUser!) &&
          hasPassedBusinessOnboarding(b)
      ));

  const isKnownBusinessSession = isBusinessAccountUser(
    authUser,
    ownedBusinessId
  );

  const redirectTarget = resolveHomeLandingRedirect({
    pathname: location.pathname,
    search: location.search,
    authUser,
    ownedBusinessId,
    isLoadingInitialData: isKnownBusinessSession
      ? false
      : isLoadingInitialData || isBusinessWorkspaceLoading,
    ownedBusinessIsCompleted:
      isLoadingInitialData || isBusinessWorkspaceLoading
        ? null
        : ownedBusinessIsCompleted,
  });

  useEffect(() => {
    if (redirectTarget) {
      navigate(redirectTarget, { replace: true });
    }
  }, [redirectTarget, navigate]);

  const normalizedPath = (location.pathname || '/').replace(/\/+$/, '') || '/';
  const isRootPath = normalizedPath === '/';
  const wantsExplicitLanding = isExplicitLandingBypass(
    normalizedPath,
    location.search
  );
  const hasPendingSessionRestore = Boolean(
    isRootPath &&
      !wantsExplicitLanding &&
      (isLoadingInitialData || isBusinessWorkspaceLoading) &&
      ((authUser && !isAutoPreviewDemoUser(authUser)) ||
        getSavedSessionToken())
  );

  // Smooth scrolling (Lenis) synced with GSAP ScrollTrigger + purposeful reveals
  useEffect(() => {
    if (redirectTarget || hasPendingSessionRestore) return;
    const container = rootRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.2,
    });
    lenisRef.current = lenis;

    const handleLenisScroll = () => ScrollTrigger.update();
    lenis.on('scroll', handleLenisScroll);

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      // Hero crisp staggered entrance
      const heroItems = container.querySelectorAll('[data-gsap="hero-enter"]');
      if (heroItems.length > 0) {
        gsap.fromTo(
          heroItems,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
          }
        );
      }

      const heroMedia = container.querySelector('[data-gsap="hero-media"]');
      if (heroMedia) {
        gsap.fromTo(
          heroMedia,
          { scale: 0.985, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.8,
            delay: 0.12,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
          }
        );
      }

      // Desktop-only subtle parallax scrub on hero photo & booking mockups
      const mm = gsap.matchMedia();
      mm.add('(min-width: 768px)', () => {
        const heroImg = container.querySelector('[data-gsap="hero-img"]');
        const heroSection = container.querySelector('[data-gsap="hero-section"]');
        const dualFront = container.querySelector('[data-gsap="dual-phone-front"]');
        const dualSide = container.querySelector('[data-gsap="dual-phone-side"]');

        if (heroImg && heroSection) {
          gsap.fromTo(
            heroImg,
            { yPercent: -3, scale: 1.05 },
            {
              yPercent: 4,
              scale: 1.05,
              ease: 'none',
              scrollTrigger: {
                trigger: heroSection,
                start: 'top top',
                end: 'bottom top',
                scrub: 0.7,
              },
            }
          );
        }
        if (dualFront) {
          gsap.to(dualFront, {
            y: -14,
            ease: 'none',
            scrollTrigger: {
              trigger: dualFront,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.1,
            },
          });
        }
        if (dualSide) {
          gsap.to(dualSide, {
            y: -28,
            ease: 'none',
            scrollTrigger: {
              trigger: dualSide,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.1,
            },
          });
        }
      });

      // Scroll-triggered section reveals
      const revealGroups = container.querySelectorAll('[data-gsap-group]');
      revealGroups.forEach((group) => {
        const items = group.querySelectorAll('[data-gsap-item]');
        if (items.length === 0) return;
        gsap.fromTo(
          items,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'opacity,transform',
            scrollTrigger: {
              trigger: group,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });
    }, container);

    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 180);

    return () => {
      window.clearTimeout(refreshTimer);
      ctx.revert();
      gsap.ticker.remove(onTick);
      lenis.off('scroll', handleLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [redirectTarget, hasPendingSessionRestore]);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { offset: -64 });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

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
      navigate('/app');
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
    <div
      id="top"
      ref={rootRef}
      className="w-full bg-white text-[#061138] overflow-x-clip"
    >
      {/* ۱. هیرو تمام‌صفحه (100vh) — چیدمان محبوب قبلی با شعار «وقت تو، زیبایی تو، به انتخاب تو» به فونت شیک Markazi Text */}
      <section
        data-gsap="hero-section"
        className="w-full min-h-[calc(100svh-4rem)] lg:h-[calc(100vh-4rem)] lg:min-h-[600px] lg:max-h-[960px] flex flex-col justify-between bg-white border-b border-[#DCE3EE]"
      >
        <div className="max-w-6xl mx-auto w-full flex-1 flex items-center px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center w-full">
            {/* ستون متن، شعار و دکمه‌ها (راست در RTL) */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5 sm:space-y-6 text-right">
              <div className="space-y-3.5">
                <p
                  data-gsap="hero-enter"
                  className="font-['Markazi_Text','Estedad',serif] text-[clamp(1.45rem,2.4vw,2rem)] font-semibold tracking-normal text-[#0B5FFF] leading-[1.4]"
                >
                  وقت تو، زیبایی تو، به انتخاب تو
                </p>

                <h1
                  data-gsap="hero-enter"
                  className="text-[clamp(1.85rem,3.1vw,2.75rem)] font-black leading-[1.28] tracking-tight text-[#1B2A44]"
                  style={{ textWrap: 'balance' }}
                >
                  نوبت‌دهی ساده و شفاف؛
                  <br />
                  هم برای گرفتن وقت، هم
                  <br />
                  برای مدیریت حرفه‌ای سالن
                </h1>

                <p
                  data-gsap="hero-enter"
                  className="text-[15px] sm:text-base text-[#3B4B64] leading-[1.7] max-w-[46ch]"
                >
                  رزرو آنلاین ۲۴ ساعته برای مشتری‌ها، مدیریت بی‌دردسر برای سالن‌ها.
                </p>
              </div>

              <div
                data-gsap="hero-enter"
                className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1"
              >
                <button
                  type="button"
                  onClick={handleBusinessStart}
                  data-testid="hero-quick-start-btn"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#0B5FFF] hover:bg-[#084FD6] text-white text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <span>من صاحب کسب‌وکار هستم</span>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleCustomerEnter}
                  data-testid="hero-customer-login-btn"
                  className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl bg-[#EDF2F8] hover:bg-[#E2EAF4] text-[#1B2A44] text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  دنبال نوبت آنلاین هستم
                </button>
              </div>

              <div
                data-gsap="hero-enter"
                className="flex flex-col items-start gap-2.5 pt-1"
              >
                <Link
                  to="/for-business"
                  data-testid="hero-why-timeto-link"
                  className="group inline-flex items-center gap-1.5 text-sm font-bold text-[#1B2A44] hover:text-[#0B5FFF] transition-colors"
                >
                  <span className="border-b border-[#1B2A44]/25 group-hover:border-[#0B5FFF]/50 pb-0.5 transition-colors">
                    چرا تایم تو؟ آشنایی سریع با مزایا و امکانات
                  </span>
                  <ArrowLeft
                    className="w-4 h-4 text-[#0B5FFF] transition-transform group-hover:-translate-x-1 shrink-0"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>

            {/* ستون تصویر سالن آرام و مدرن (چپ در RTL) */}
            <div className="lg:col-span-6">
              <div
                data-gsap="hero-media"
                className="relative w-full overflow-hidden rounded-2xl border border-[#DCE3EE] bg-[#EDF2F8] aspect-[16/10] lg:aspect-[5/4] max-h-[540px]"
              >
                <img
                  data-gsap="hero-img"
                  src={homeHeroSalonImg}
                  alt="محیط آرام و مدرن یک سالن زیبایی مجهز به تقویم آنلاین تایم تو"
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#152544]/80 via-[#152544]/35 to-transparent p-5 sm:p-6">
                  <p className="text-xs font-medium text-white/85">
                    تجربه‌ای آرام برای هر دو طرف
                  </p>
                  <p className="text-sm sm:text-base font-bold text-white mt-1">
                    پیدا کردن سریع سالن، بیعانه آنلاین و پیامک یادآوری دوطرفه
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* دعوت آرام به اسکرول در دسکتاپ */}
        <div className="hidden lg:flex items-center justify-center pb-5">
          <a
            href="#business-types"
            onClick={(e) => {
              e.preventDefault();
              const target = document.getElementById('business-types');
              if (target) {
                if (lenisRef.current) {
                  lenisRef.current.scrollTo(target, { offset: -64 });
                } else {
                  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }
            }}
            aria-label="مشاهده بخش بعدی"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#56657D] hover:text-[#1B2A44] transition-colors"
          >
            <span>آشنایی با دسته‌بندی‌ها</span>
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </a>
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

          <div
            data-gsap-group
            className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 max-w-4xl mx-auto"
          >
            {SERVICE_CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                to={cat.href}
                data-gsap-item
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
          <div className="max-w-xl" data-gsap-group>
            <h2
              data-gsap-item
              className="text-2xl sm:text-[32px] font-black text-[#061138] tracking-tight"
            >
              هرچی برای نوبت آنلاین لازم داری
            </h2>
            <p
              data-gsap-item
              className="mt-3 text-[14px] sm:text-[15px] leading-7 text-[#475569]"
            >
              تایم تو هم برای تو ساخته شده هم برای مشتری‌هات؛ برنامه‌ت رو منظم
              نگه می‌داره و مشتری بدون تماس و دایرکت، خودش نوبت می‌گیره.
            </p>
          </div>

          <div
            data-gsap-group
            className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10"
          >
            {CORE_VALUE_COLUMNS.map((col) => (
              <div key={col.id} data-gsap-item className="space-y-2.5">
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

          {/* ستون بصری موکاپ دوگانه متحرک (سمت چپ در RTL) */}
          <BookingFlowDualShowcase />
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
            data-lenis-prevent
            data-gsap-group
            className="mt-8 flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar"
          >
            {TESTIMONIALS.map((item) =>
              item.featuredPhoto ? (
                <article
                  key={item.id}
                  data-gsap-item
                  className="group relative w-[265px] sm:w-[285px] min-h-[320px] shrink-0 snap-start rounded-2xl overflow-hidden bg-[#061138] text-white flex flex-col justify-end p-5 shadow-[0_14px_34px_-16px_rgba(6,17,56,0.35)]"
                >
                  <img
                    src={item.featuredPhoto}
                    alt={`تصویر ${item.authorName} - ${item.businessTitle}`}
                    width={285}
                    height={320}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/92 via-[#061138]/30 to-transparent" />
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
                  data-gsap-item
                  className="w-[270px] sm:w-[295px] min-h-[320px] shrink-0 snap-start rounded-2xl bg-[#F6F8FC] border border-[#EAEFF7] p-5 flex flex-col justify-between text-right transition-colors hover:border-[#CBD5E1]"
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
                        alt={`تصویر ${item.authorName}`}
                        width={40}
                        height={40}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover object-top shrink-0 border border-white shadow-xs"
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
            data-gsap-group
            className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {KPI_CARDS.map((card) => (
              <div
                key={card.id}
                data-gsap-item
                className="rounded-2xl bg-[#F6F9FE] border border-[#EAF0FA] p-5 text-right space-y-2.5 transition-transform duration-300 hover:-translate-y-1"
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
          <div className="max-w-xl" data-gsap-group>
            <h2
              data-gsap-item
              className="text-2xl sm:text-[32px] font-black text-[#061138] tracking-tight"
            >
              کنارت هستیم تا اولین رزرو آنلاین
            </h2>
            <p
              data-gsap-item
              className="mt-3 text-[14px] sm:text-[15px] leading-7 text-[#475569]"
            >
              از ساختن صفحه رزروت تا اولین نوبتی که مشتری خودش می‌گیره، با آموزش
              و پشتیبانی کنارت هستیم.
            </p>
          </div>

          <div
            data-gsap-group
            className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7"
          >
            {SUPPORT_PILLARS.map((pillar) => (
              <div key={pillar.id} data-gsap-item className="space-y-2 text-right">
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
          <div data-gsap-group>
            <h2
              data-gsap-item
              className="text-2xl sm:text-[34px] font-black text-[#061138] leading-[1.35] tracking-tight max-w-md"
            >
              در هر قدم،
              <br />
              کنار تو هستیم...
              <br />
              <span className="text-[#0057FF]">پشتیبانی ۲۴ ساعته</span>
              <br />۷ روز هفته
            </h2>
          </div>

          <div
            data-gsap-group
            className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <Link
              to="/blog"
              data-gsap-item
              data-testid="support-blog-card-link"
              className="group rounded-2xl border border-[#E6EDF7] bg-white hover:border-[#0057FF]/40 hover:bg-[#FAFCFF] p-6 transition-all flex flex-col justify-between gap-5 text-right hover:-translate-y-0.5"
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
              data-gsap-item
              onClick={() => setConsultationOpen(true)}
              className="group rounded-2xl border border-[#E6EDF7] bg-white hover:border-[#0057FF]/40 hover:bg-[#FAFCFF] p-6 transition-all flex flex-col justify-between gap-5 text-right cursor-pointer hover:-translate-y-0.5"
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
          <div
            data-gsap-group
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
          >
            <div data-gsap-item className="max-w-xl text-right space-y-2">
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
              data-gsap-item
              data-testid="intro-blog-view-all"
              className="group inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-extrabold text-[#0057FF] hover:text-[#061138] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>مشاهده همه مقالات بلاگ</span>
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            </Link>
          </div>

          {/* نوار فیلتر دسته‌بندی + سوییچ ۳ حالت لوپ گرید */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              data-lenis-prevent
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
            >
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

          <div data-gsap-group className="mt-8 space-y-2.5">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  data-gsap-item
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
        <div data-gsap-group className="max-w-2xl mx-auto space-y-4">
          <h2
            data-gsap-item
            className="text-2xl sm:text-[36px] font-black tracking-tight"
          >
            منتظر چی هستی؟
          </h2>
          <p
            data-gsap-item
            className="text-[14px] sm:text-[15px] text-white/90 leading-7"
          >
            همین امروز صفحه رزروت رو بساز و لینکش رو برای مشتری‌هات بفرست؛ از
            فردا خودشون آنلاین نوبت می‌گیرن.
          </p>
          <div data-gsap-item className="pt-2">
            <button
              type="button"
              onClick={handleBusinessStart}
              className="px-7 py-3 rounded-[10px] bg-white hover:bg-[#F3F6FC] text-[#061138] text-sm font-black transition-all cursor-pointer shadow-[0_12px_28px_rgba(6,17,56,0.22)] hover:-translate-y-0.5"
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
          <div data-gsap-group className="text-center space-y-2">
            <h2
              data-gsap-item
              className="text-2xl sm:text-[30px] font-black text-[#061138] tracking-tight"
            >
              اشتراک‌های تایم تو
            </h2>
            <p data-gsap-item className="text-[13.5px] text-[#475569]">
              مدیریت حرفه‌ای کسب‌وکار با تعرفه شفاف و منعطف
            </p>
          </div>

          <div data-gsap-group className="mt-8 space-y-3">
            {/* کارت هدیه شروع: ۱۰ نوبت رایگان در ۷ روز اول */}
            <div
              data-gsap-item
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
          data-lenis-prevent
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
