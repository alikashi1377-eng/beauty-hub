import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { TimetoLogo } from '../ui/TimetoLogo';
import {
  TIMETO_CUSTOMER_EXPERIENCE_BANNER,
  TIMETO_CUSTOMER_HERO_BANNER,
  TIMETO_CUSTOMER_SLOGAN_BANNER,
} from '../../data/timetoAvatars';
import { toPersianDigits } from '../../utils/formatters';

interface CustomerHeroSlide {
  id: string;
  imageSrc: string;
  imageAlt: string;
  kicker?: string;
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  hasTextOverlay: boolean;
}

const HERO_SLIDES: CustomerHeroSlide[] = [
  {
    id: 'timeto-showcase',
    imageSrc: TIMETO_CUSTOMER_HERO_BANNER,
    imageAlt: 'تایم تو — همه رزروهای زیبایی اینجاست',
    hasTextOverlay: false,
  },
  {
    id: 'timeto-slogan',
    imageSrc: TIMETO_CUSTOMER_SLOGAN_BANNER,
    imageAlt: 'وقت زیبایی تو، به انتخاب تو — تایم تو',
    kicker: 'شعار تایم‌تو',
    title: 'وقت زیبایی تو، به انتخاب تو',
    subtitle: 'انتخاب آزاد سالن، متخصص و ساعت دلخواه بدون تماس و معطلی',
    hasTextOverlay: true,
  },
  {
    id: 'timeto-smart-booking-academy',
    imageSrc: TIMETO_CUSTOMER_EXPERIENCE_BANNER,
    imageAlt: 'رزرو ۲۴ ساعته نوبت زیبایی و دوره‌های آموزشی در تایم تو',
    kicker: 'نوبت‌گیری هوشمند و آکادمی',
    title: 'رزرو ۲۴ ساعته نوبت و دوره‌های تخصصی',
    subtitle: 'تایید آنی، قیمت شفاف و دسترسی مستقیم به ورکشاپ‌های زیبایی',
    ctaLabel: 'مشاهده دوره‌ها و ورکشاپ‌ها',
    hasTextOverlay: true,
  },
];

const AUTOPLAY_INTERVAL_MS = 5200;

interface CustomerHeroSliderProps {
  onSelectWorkshops?: () => void;
}

export const CustomerHeroSlider: React.FC<CustomerHeroSliderProps> = ({
  onSelectWorkshops,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [brokenSlides, setBrokenSlides] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);

  const totalSlides = HERO_SLIDES.length;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(media.matches);
    const handleChange = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion || totalSlides <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, totalSlides]);

  const goToSlide = (nextIndex: number) => {
    setActiveIndex(((nextIndex % totalSlides) + totalSlides) % totalSlides);
  };

  const handleNext = () => goToSlide(activeIndex + 1);
  const handlePrev = () => goToSlide(activeIndex - 1);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX;
    touchStartXRef.current = null;
    setIsPaused(false);
    if (startX === null || typeof endX !== 'number') return;
    const delta = endX - startX;
    if (Math.abs(delta) < 36) return;
    if (delta < 0) {
      handleNext();
    } else {
      handlePrev();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handlePrev();
    }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="بنر معرفی تایم تو"
      data-testid="customer-hero-slider"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative rounded-[26px] overflow-hidden bg-[#061138] shadow-[0_18px_42px_-16px_rgba(6,17,56,0.34)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0057FF]"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden">
        {/* برند و لوگوی تایم تو در گوشه بالا سمت چپ */}
        <div
          dir="ltr"
          data-testid="customer-hero-brand-top-left"
          className="absolute top-3 left-3 sm:top-3.5 sm:left-3.5 z-20 pointer-events-none"
        >
          <div className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#061138]/55 backdrop-blur-md border border-white/15 shadow-sm">
            <TimetoLogo
              size="sm"
              theme="dark"
              showPersianSubtitle={false}
            />
          </div>
        </div>

        {/* ترک اسلایدر افقی با پشتیبانی از کاهش انیمیشن */}
        <div
          dir="ltr"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          className={`flex w-full h-full ${
            prefersReducedMotion
              ? ''
              : 'transition-transform duration-500 ease-out'
          }`}
        >
          {HERO_SLIDES.map((slide, idx) => {
            const isBroken = Boolean(brokenSlides[slide.id]);
            const isActive = idx === activeIndex;
            return (
              <div
                key={slide.id}
                dir="rtl"
                role="group"
                aria-roledescription="slide"
                aria-label={`اسلاید ${toPersianDigits(idx + 1)} از ${toPersianDigits(totalSlides)}`}
                aria-hidden={!isActive}
                data-testid={`customer-hero-slide-${slide.id}`}
                className="relative w-full h-full shrink-0 bg-gradient-to-br from-[#040C2A] via-[#061138] to-[#0057FF]"
              >
                {!isBroken ? (
                  <img
                    src={slide.imageSrc}
                    alt={slide.imageAlt}
                    onError={() =>
                      setBrokenSlides((prev) => ({
                        ...prev,
                        [slide.id]: true,
                      }))
                    }
                    className="w-full h-full object-cover select-none"
                    draggable={false}
                  />
                ) : null}

                {slide.hasTextOverlay ? (
                  <>
                    {/* گرادیانت خوانایی متن فارسی سمت راست */}
                    <div className="absolute inset-0 bg-gradient-to-l from-[#040C2A]/90 via-[#040C2A]/45 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#040C2A]/75 via-transparent to-transparent" />

                    <div className="absolute inset-y-0 right-0 flex flex-col justify-center items-start text-right pr-3.5 sm:pr-5 pl-2 pt-2 pb-8 max-w-[62%] sm:max-w-[60%]">
                      {slide.kicker ? (
                        <span className="text-[9.5px] sm:text-[11px] font-extrabold text-[#4DF0FF] tracking-wide mb-0.5 sm:mb-1">
                          {slide.kicker}
                        </span>
                      ) : null}
                      {slide.title ? (
                        <h2
                          style={{ textWrap: 'balance' }}
                          className="text-[13.5px] sm:text-[18px] font-black text-white leading-snug drop-shadow-xs"
                        >
                          {slide.title}
                        </h2>
                      ) : null}
                      {slide.subtitle ? (
                        <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs font-medium text-slate-200/95 leading-relaxed line-clamp-2">
                          {slide.subtitle}
                        </p>
                      ) : null}
                      {slide.ctaLabel && onSelectWorkshops ? (
                        <button
                          type="button"
                          onClick={onSelectWorkshops}
                          tabIndex={isActive ? 0 : -1}
                          data-testid="customer-hero-slide-cta"
                          className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] text-white text-[10.5px] sm:text-[11px] font-extrabold border border-[#4DF0FF]/35 shadow-sm transition-colors cursor-pointer"
                        >
                          <span>{slide.ctaLabel}</span>
                          <ArrowLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-b from-[#061138]/40 via-transparent to-[#061138]/55 pointer-events-none" />
                )}
              </div>
            );
          })}
        </div>

        {/* نوار کنترل اسلایدر (نقطه‌های وضعیت + دکمه‌های جابه‌جایی) در پایین بنر */}
        <div className="absolute bottom-2.5 inset-x-3 z-20 flex items-center justify-between">
          {/* نشانگرهای اسلاید */}
          <div
            role="tablist"
            aria-label="انتخاب اسلاید"
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#061138]/55 backdrop-blur-md border border-white/15"
          >
            {HERO_SLIDES.map((slide, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`نمایش اسلاید ${toPersianDigits(idx + 1)} از ${toPersianDigits(totalSlides)}`}
                  data-testid={`customer-hero-dot-${idx}`}
                  onClick={() => goToSlide(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    isSelected
                      ? 'w-5 bg-[#4DF0FF]'
                      : 'w-1.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              );
            })}
          </div>

          {/* دکمه‌های قبلی و بعدی */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="اسلاید قبلی"
              data-testid="customer-hero-prev"
              className="w-7 h-7 rounded-full bg-[#061138]/55 hover:bg-[#0057FF] backdrop-blur-md border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="اسلاید بعدی"
              data-testid="customer-hero-next"
              className="w-7 h-7 rounded-full bg-[#061138]/55 hover:bg-[#0057FF] backdrop-blur-md border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
