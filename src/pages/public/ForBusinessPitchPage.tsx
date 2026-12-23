import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import heroSalonImg from '../../assets/images/for_business_hero_1798031383281.jpg';
import ownerCalmImg from '../../assets/images/for_business_owner_calm_1798031381709.jpg';
import customerFlowImg from '../../assets/images/for_business_customer_flow_1798031382182.jpg';
import {
  AUDIENCE_PLAYBOOKS,
  AudienceSegmentId,
  ExperiencePerspective,
  NEWCOMER_FAQS,
  PERSPECTIVE_SUMMARIES,
  PITCH_FEATURES_BENTO,
} from '../../data/forBusinessPitchData';
import { TIMETO_MONTHLY_PACKAGES } from '../../utils/financialEngine';
import { toPersianDigits } from '../../utils/formatters';

gsap.registerPlugin(ScrollTrigger);

const formatToman = (amount: number) =>
  `${toPersianDigits(amount.toLocaleString('en-US'))} تومان`;

export const ForBusinessPitchPage: React.FC = () => {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const perspectivePanelRef = useRef<HTMLDivElement | null>(null);
  const audiencePanelRef = useRef<HTMLDivElement | null>(null);
  const hasMountedPerspective = useRef(false);
  const hasMountedAudience = useRef(false);

  const [perspective, setPerspective] =
    useState<ExperiencePerspective>('BUSINESS');
  const [selectedAudience, setSelectedAudience] =
    useState<AudienceSegmentId>('SALON_NAILS_SKIN');
  const [openFaqId, setOpenFaqId] = useState<string>(NEWCOMER_FAQS[0].id);

  const activePerspective = PERSPECTIVE_SUMMARIES[perspective];

  const activeAudience = useMemo(
    () =>
      AUDIENCE_PLAYBOOKS.find((item) => item.id === selectedAudience) ||
      AUDIENCE_PLAYBOOKS[0],
    [selectedAudience]
  );

  // انیمیشن‌های ورودی و اسکرول با GSAP و احترام به prefers-reduced-motion
  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        // ۱. ورود پلکانی آرام در بخش هیرو
        gsap.from('.gsap-hero-item', {
          y: 18,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });

        gsap.from('.gsap-hero-media', {
          scale: 0.985,
          opacity: 0,
          duration: 0.8,
          delay: 0.12,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });

        // ۲. پارالاکس ملایم تصویر هیرو روی اسکرول (دسکتاپ)
        const mmDesktop = gsap.matchMedia();
        mmDesktop.add('(min-width: 1024px)', () => {
          gsap.fromTo(
            '.gsap-hero-img',
            { yPercent: -3, scale: 1.06 },
            {
              yPercent: 4,
              scale: 1.06,
              ease: 'none',
              scrollTrigger: {
                trigger: '.gsap-hero-section',
                start: 'top top',
                end: 'bottom top',
                scrub: 0.6,
              },
            }
          );
        });

        // ۳. نمایش تدریجی بخش‌ها هنگام اسکرول
        gsap.utils.toArray<HTMLElement>('.gsap-reveal').forEach((el) => {
          gsap.from(el, {
            y: 22,
            opacity: 0,
            duration: 0.62,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          });
        });

        // ۴. استاگر نرم کارت‌های گروه‌بندی‌شده (بنتو و تعرفه‌ها)
        gsap.utils.toArray<HTMLElement>('.gsap-stagger-group').forEach((group) => {
          const items = group.querySelectorAll('.gsap-stagger-item');
          if (!items.length) return;
          gsap.from(items, {
            y: 20,
            opacity: 0,
            duration: 0.55,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: group,
              start: 'top 85%',
              once: true,
            },
          });
        });
      }, root);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  // گذار نرم هنگام جابه‌جایی بین مسیر مشتری و صاحب کسب‌وکار
  useEffect(() => {
    if (!hasMountedPerspective.current) {
      hasMountedPerspective.current = true;
      return;
    }
    const panel = perspectivePanelRef.current;
    if (!panel) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const anim = gsap.fromTo(
      panel,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.34,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      }
    );
    return () => {
      anim.kill();
    };
  }, [perspective]);

  // گذار نرم هنگام تعویض تب اصناف
  useEffect(() => {
    if (!hasMountedAudience.current) {
      hasMountedAudience.current = true;
      return;
    }
    const panel = audiencePanelRef.current;
    if (!panel) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const anim = gsap.fromTo(
      panel,
      { opacity: 0, y: 10 },
      {
        opacity: 1,
        y: 0,
        duration: 0.3,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      }
    );
    return () => {
      anim.kill();
    };
  }, [selectedAudience]);

  return (
    <div
      ref={pageRef}
      dir="rtl"
      data-testid="for-business-pitch-page"
      className="w-full bg-[#F5F7FA] text-[#1B2A44]"
    >
      {/* ۱. هیرو: معرفی شفاف و سریع برای هر دو مخاطب (مشتری و صاحب کسب‌وکار) */}
      <section className="gsap-hero-section w-full bg-white border-b border-[#DCE3EE]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-4">
                <p className="gsap-hero-item text-xs sm:text-[13px] font-medium text-[#56657D]">
                  پلتفرم رزرو آنلاین نوبت
                  <span aria-hidden="true" className="mx-2 text-[#B8C4D6]">
                    ·
                  </span>
                  مناسب مشتری‌ها و صاحبان کسب‌وکار
                </p>

                <h1
                  className="gsap-hero-item text-[clamp(1.85rem,3.4vw,2.9rem)] font-bold leading-[1.3] tracking-tight text-[#1B2A44]"
                  style={{ textWrap: 'balance' }}
                >
                  نوبت‌دهی ساده و شفاف؛ هم برای گرفتن وقت، هم برای مدیریت حرفه‌ای سالن
                </h1>

                <p className="gsap-hero-item text-[15px] sm:text-base text-[#3B4B64] leading-[1.9] max-w-[58ch]">
                  چه دنبال نزدیک‌ترین و بهترین سالن برای گرفتن نوبت ۲۴ ساعته باشی و
                  چه صاحب سالن، کلینیک یا متخصص مستقلی باشی که می‌خواهی بدون دایرکت و
                  کنسلی کار کنی، در تایم‌تو همه‌چیز در چند ثانیه روشن و آماده است.
                </p>
              </div>

              <div className="gsap-hero-item flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  to="/business/register"
                  data-testid="pitch-hero-business-cta"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#0B5FFF] hover:bg-[#084FD6] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>من صاحب کسب‌وکار هستم</span>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </Link>

                <Link
                  to="/me"
                  data-testid="pitch-hero-customer-cta"
                  className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl bg-[#EDF2F8] hover:bg-[#E2EAF4] text-[#1B2A44] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  دنبال نوبت آنلاین هستم
                </Link>
              </div>

              <ul className="gsap-hero-item pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-[13px] text-[#56657D] tabular-nums">
                <li className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Check className="w-3.5 h-3.5 text-[#0B5FFF] shrink-0" aria-hidden="true" />
                  <span>کارمزد ۰٪ نوبت‌ها</span>
                </li>
                <li className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Check className="w-3.5 h-3.5 text-[#0B5FFF] shrink-0" aria-hidden="true" />
                  <span>۱۰ نوبت رایگان (۷ روز اول)</span>
                </li>
                <li className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Check className="w-3.5 h-3.5 text-[#0B5FFF] shrink-0" aria-hidden="true" />
                  <span>تسویه هفتگی بیعانه به شبا</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6">
              <div className="gsap-hero-media relative w-full overflow-hidden rounded-2xl border border-[#DCE3EE] bg-[#EDF2F8] aspect-[16/10] lg:aspect-[5/4]">
                <img
                  src={heroSalonImg}
                  alt="محیط آرام و مدرن یک سالن زیبایی مجهز به تقویم آنلاین تایم تو"
                  loading="eager"
                  referrerPolicy="no-referrer"
                  className="gsap-hero-img w-full h-full object-cover"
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
      </section>

      {/* ۲. جابه‌جایی سریع بین دیدگاه مشتری و صاحب کسب‌وکار */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8">
        <div className="gsap-reveal flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#0B5FFF]">تایم تو چطور کار می‌کند؟</p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#1B2A44] leading-snug"
              style={{ textWrap: 'balance' }}
            >
              مسیر خودت را انتخاب کن و در ۱۰ ثانیه ببین چه چیزی به دست می‌آوری
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="انتخاب نقش کاربر"
            className="inline-flex items-center p-1 rounded-xl bg-white border border-[#DCE3EE] self-start md:self-auto shrink-0"
          >
            {(
              [
                { id: 'BUSINESS', label: 'صاحب کسب‌وکار هستم' },
                { id: 'CUSTOMER', label: 'مشتری هستم' },
              ] as const
            ).map((tab) => {
              const active = perspective === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`journey-tab-${tab.id}`}
                  onClick={() => setPerspective(tab.id)}
                  className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#152544] text-white'
                      : 'text-[#3B4B64] hover:text-[#1B2A44]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={perspectivePanelRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch"
        >
          <div className="lg:col-span-5 flex flex-col bg-white rounded-2xl border border-[#DCE3EE] overflow-hidden">
            <div className="relative w-full aspect-[4/3] bg-[#EDF2F8] overflow-hidden">
              <img
                src={perspective === 'BUSINESS' ? ownerCalmImg : customerFlowImg}
                alt={
                  perspective === 'BUSINESS'
                    ? 'مدیر سالن زیبایی در حال مدیریت آرام نوبت‌ها با گوشی'
                    : 'مشتری در حال انتخاب سالن و رزرو آنلاین نوبت با گوشی'
                }
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#152544]/80 via-[#152544]/30 to-transparent p-4 sm:p-5">
                <p className="text-xs sm:text-sm font-semibold text-white">
                  {activePerspective.imageCaption}
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <h3 className="text-lg font-bold text-[#1B2A44] leading-snug">
                  {activePerspective.headline}
                </h3>
                <p className="text-sm text-[#3B4B64] leading-[1.85]">
                  {activePerspective.subtitle}
                </p>
                <ul className="space-y-2.5 pt-1 text-xs sm:text-[13px] text-[#3B4B64] leading-relaxed">
                  {activePerspective.quickBenefits.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[#0B5FFF] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to={activePerspective.ctaTo}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5FFF] hover:bg-[#084FD6] text-white text-sm font-semibold whitespace-nowrap shrink-0 self-start transition-colors"
              >
                <span>{activePerspective.ctaLabel}</span>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE3EE] divide-y divide-[#EBF0F6] overflow-hidden flex flex-col justify-between">
            {activePerspective.steps.map((step) => (
              <div
                key={step.number}
                className="p-5 sm:p-6 flex items-start gap-4"
              >
                <span className="text-sm font-bold text-[#0B5FFF] tabular-nums pt-0.5 shrink-0">
                  {step.number}.
                </span>
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-base font-bold text-[#1B2A44]">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#3B4B64] leading-[1.8]">
                    {step.detail}
                  </p>
                  <p className="text-xs font-medium text-[#0B5FFF] pt-0.5">
                    نتیجه: {step.outcome}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ۳. امکانات کاربردی روزمره در نگاه اول */}
      <section className="w-full bg-white border-y border-[#DCE3EE]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8">
          <div className="gsap-reveal space-y-2.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#0B5FFF]">
              امکانات واقعی و کاربردی
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#1B2A44] leading-snug"
              style={{ textWrap: 'balance' }}
            >
              چیزهایی که هر روز به کار مشتری و صاحب کسب‌وکار می‌آید
            </h2>
          </div>

          <div className="gsap-stagger-group grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
            {PITCH_FEATURES_BENTO.map((feat, idx) => (
              <article
                key={feat.id}
                className={`gsap-stagger-item bg-[#F8FAFC] rounded-2xl border border-[#DCE3EE] p-6 sm:p-7 flex flex-col gap-3.5 transition-colors hover:border-[#B8C7DC] ${
                  feat.wide ? 'md:col-span-2' : 'md:col-span-1'
                }`}
              >
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#56657D] tabular-nums">
                    {toPersianDigits(String(idx + 1).padStart(2, '0'))}
                    <span aria-hidden="true" className="mx-2 text-[#B8C4D6]">
                      ·
                    </span>
                    {feat.audienceTag}
                  </p>
                  <h3 className="text-lg sm:text-xl font-bold text-[#1B2A44] leading-snug">
                    {feat.title}
                  </h3>
                  <p className="text-sm font-semibold text-[#0B5FFF] leading-relaxed">
                    {feat.benefit}
                  </p>
                </div>
                <p className="text-sm text-[#3B4B64] leading-[1.85] max-w-[62ch]">
                  {feat.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ۴. مقایسه متناسب با هر صنف (بدون متن‌های فروش یا دکمه کپی) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8">
        <div className="gsap-reveal space-y-2.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#0B5FFF]">
            متناسب با مدل کار تو
          </p>
          <h2
            className="text-2xl sm:text-3xl font-bold text-[#1B2A44] leading-snug"
            style={{ textWrap: 'balance' }}
          >
            اگر صاحب کسب‌وکار هستی، دقیقاً چه چیزی برای تو عوض می‌شود؟
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="گروه‌های کسب‌وکار"
          className="gsap-reveal flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white border border-[#DCE3EE] w-fit max-w-full"
        >
          {AUDIENCE_PLAYBOOKS.map((seg) => {
            const active = seg.id === selectedAudience;
            return (
              <button
                key={seg.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`audience-tab-${seg.id}`}
                onClick={() => setSelectedAudience(seg.id)}
                className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#152544] text-white'
                    : 'text-[#3B4B64] hover:text-[#1B2A44]'
                }`}
              >
                {seg.tabLabel}
              </button>
            );
          })}
        </div>

        <div
          ref={audiencePanelRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-1"
        >
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-xl sm:text-2xl font-bold text-[#1B2A44] leading-snug">
              {activeAudience.title}
            </h3>
            <p className="text-sm sm:text-[15px] text-[#3B4B64] leading-[1.85]">
              {activeAudience.subtitle}
            </p>
            <p className="text-sm text-[#3B4B64] leading-[1.85] pt-3 border-t border-[#DCE3EE]">
              <span className="font-bold text-[#1B2A44]">
                فرصتی که معمولاً از دست می‌رود:{' '}
              </span>
              {activeAudience.missedOpportunity}
            </p>
            <p className="text-xs text-[#56657D] pt-1 leading-7">
              ابزارهای کلیدی این بخش: {activeAudience.featuredTools.join(' · ')}
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-[#DCE3EE] p-5 sm:p-6 space-y-4">
              <h4 className="text-sm font-bold text-[#56657D]">
                روال فعلی بدون تایم تو
              </h4>
              <ul className="space-y-3 text-sm text-[#3B4B64] leading-relaxed">
                {activeAudience.withoutTimeto.map((line) => (
                  <li
                    key={line}
                    className="pb-3 border-b border-[#EBF0F6] last:border-b-0 last:pb-0"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[#EEF4FF] border border-[#C6DAFF] p-5 sm:p-6 space-y-4">
              <h4 className="text-sm font-bold text-[#0B5FFF]">
                تجربه جدید با تایم تو
              </h4>
              <ul className="space-y-3 text-sm text-[#1B2A44] leading-relaxed">
                {activeAudience.withTimeto.map((line) => (
                  <li
                    key={line}
                    className="pb-3 border-b border-[#D8E6FF] last:border-b-0 last:pb-0 flex items-start gap-2.5"
                  >
                    <Check
                      className="w-4 h-4 text-[#0B5FFF] shrink-0 mt-1"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ۵. تعرفه شفاف + توضیح دقیق دوره تست ۷ روزه و ثبت شبا برای واریز بیعانه */}
      <section className="w-full bg-white border-y border-[#DCE3EE]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8">
          <div className="gsap-reveal flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-semibold text-[#0B5FFF]">
                شفاف و بدون هزینه پنهان
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#1B2A44] leading-snug"
                style={{ textWrap: 'balance' }}
              >
                ۱۰ نوبت اول در ۷ روز اول بدون هزینه اشتراک
              </h2>
              <p className="text-sm text-[#3B4B64] leading-[1.85]">
                در دوره تست ۷ روزه هیچ هزینه اشتراکی پرداخت نمی‌کنید و کارمزد نوبت‌ها
                ۰٪ است. برای اینکه بیعانه‌های پرداخت‌شده مشتریان به‌صورت هفتگی به
                حساب شما واریز شود، شماره کارت یا شبای بانکی‌تان را در پنل ثبت
                می‌کنید.
              </p>
            </div>
            <Link
              to="/business/register"
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0B5FFF] hover:bg-[#084FD6] text-white text-sm font-semibold whitespace-nowrap shrink-0 self-start md:self-auto transition-colors"
            >
              <span>شروع تست ۷ روزه</span>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="gsap-stagger-group grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5 items-stretch">
            {TIMETO_MONTHLY_PACKAGES.map((pkg) => {
              const isPopular = Boolean(pkg.isRecommended);
              return (
                <div
                  key={pkg.id}
                  className={`gsap-stagger-item rounded-2xl p-6 flex flex-col justify-between gap-5 border ${
                    isPopular
                      ? 'bg-[#152544] text-[#F8FAFC] border-[#152544]'
                      : 'bg-[#F8FAFC] text-[#1B2A44] border-[#DCE3EE]'
                  }`}
                >
                  <div className="space-y-3">
                    <p
                      className={`text-xs font-medium ${
                        isPopular ? 'text-[#9EC0FF]' : 'text-[#56657D]'
                      }`}
                    >
                      {pkg.staffLimitLabel}
                      <span aria-hidden="true" className="mx-1.5 opacity-60">
                        ·
                      </span>
                      {pkg.monthlyBookingCapLabel}
                    </p>
                    <h3 className="text-lg font-bold">{pkg.name}</h3>
                    <div className="pt-1 flex items-baseline gap-2 tabular-nums">
                      <span className="text-2xl font-bold">
                        {formatToman(pkg.monthlyPriceToman)}
                      </span>
                      <span
                        className={`text-xs ${
                          isPopular ? 'text-[#CBD5E1]' : 'text-[#56657D]'
                        }`}
                      >
                        ماهانه
                      </span>
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        isPopular ? 'text-[#CBD5E1]' : 'text-[#3B4B64]'
                      }`}
                    >
                      {pkg.audience}
                    </p>
                  </div>

                  <ul
                    className={`space-y-2.5 text-xs leading-relaxed pt-4 border-t ${
                      isPopular
                        ? 'border-white/15 text-[#E8EEF6]'
                        : 'border-[#E2E8F0] text-[#3B4B64]'
                    }`}
                  >
                    {pkg.features.slice(0, 4).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            isPopular ? 'text-[#7AB0FF]' : 'text-[#0B5FFF]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ۶. سوالات رایج کاربران تازه‌وارد (مشتری و صاحب کسب‌وکار) */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8">
        <div className="gsap-reveal space-y-2.5">
          <p className="text-xs font-semibold text-[#0B5FFF]">
            پاسخ‌های کوتاه و روشن
          </p>
          <h2
            className="text-2xl sm:text-3xl font-bold text-[#1B2A44] leading-snug"
            style={{ textWrap: 'balance' }}
          >
            سوال‌هایی که معمولاً پیش از شروع پیش می‌آید
          </h2>
        </div>

        <div className="gsap-reveal divide-y divide-[#DCE3EE] border-y border-[#DCE3EE] bg-white rounded-2xl px-5 sm:px-7">
          {NEWCOMER_FAQS.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  data-testid={`faq-btn-${item.id}`}
                  onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-right cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-bold text-[#1B2A44] leading-relaxed">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#56657D] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#0B5FFF]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen ? (
                  <div className="pb-5 text-sm text-[#3B4B64] leading-[1.9] max-w-[68ch]">
                    {item.answer}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* ۷. دعوت پایانی دوتایی (برای هر دو مخاطب) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
        <div className="gsap-reveal rounded-3xl bg-[#152544] text-[#F8FAFC] px-6 py-11 sm:px-12 sm:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <h2
              className="text-2xl sm:text-3xl font-bold leading-snug"
              style={{ textWrap: 'balance' }}
            >
              آماده‌ای تجربه‌ات با تایم تو را شروع کنی؟
            </h2>
            <p className="text-sm sm:text-[15px] text-[#CBD5E1] leading-[1.85]">
              اگر صاحب کسب‌وکار هستی همین هفته روی ۱۰ نوبت واقعی نظم و کاهش کنسلی
              را ببین؛ و اگر مشتری هستی همین الان نزدیک‌ترین و خوش‌امتیازترین سالن
              اطرافت را پیدا کن.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/business/register"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#0B5FFF] hover:bg-[#084FD6] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <span>ثبت‌نام کسب‌وکار</span>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/me"
              className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl bg-white/10 hover:bg-white/18 border border-white/20 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              یافتن سالن و رزرو نوبت
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
