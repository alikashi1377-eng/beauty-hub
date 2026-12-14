import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Layers,
  LayoutGrid,
  Maximize2,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import bookingCalendarIcon from '../../assets/images/timeto_booking_calendar_1796730691657.webp';
import laserSkincareIcon from '../../assets/images/timeto_laser_skincare_1796730689784.webp';
import hairBeautyIcon from '../../assets/images/timeto_hair_beauty_1796730695403.webp';
import nailsGlamIcon from '../../assets/images/timeto_nails_glam_1796730692983.webp';
import walletPaymentIcon from '../../assets/images/timeto_wallet_payment_1796730693886.webp';
import storyStudioIcon from '../../assets/images/timeto_story_studio_1796730696504.webp';

import glassHairIcon from '../../assets/images/timeto_glass_hair_3d_1797264202302.jpg';
import glassSkinIcon from '../../assets/images/timeto_glass_skin_3d_1797264204722.jpg';
import glassNailsIcon from '../../assets/images/timeto_glass_nails_3d_1797264206255.jpg';

import matteHairIcon from '../../assets/images/timeto_matte_hair_3d_1797264206398.jpg';
import matteSkinIcon from '../../assets/images/timeto_matte_skin_3d_1797264205149.jpg';
import matteNailsIcon from '../../assets/images/timeto_matte_nails_3d_1797264207249.jpg';

type SampleStyleKey = 'current' | 'glass' | 'matte';

interface ComparisonCategory {
  id: string;
  title: string;
  subtitle: string;
  variants: Record<
    SampleStyleKey,
    {
      label: string;
      shortLabel: string;
      src: string;
      notes: string;
    }
  >;
}

const COMPARISON_CATEGORIES: ComparisonCategory[] = [
  {
    id: 'hair-beauty',
    title: 'زیبایی و مو',
    subtitle: 'سالن‌های زیبایی، رنگ، بالیاژ و استایلینگ',
    variants: {
      current: {
        label: 'نسخه فعلی',
        shortLabel: 'فعلی',
        src: hairBeautyIcon,
        notes: 'آیکون فعلی قیچی و شانه در دسته‌بندی اول داشبورد مشتری',
      },
      glass: {
        label: 'نمونه شیشه‌ای و شفاف',
        shortLabel: 'شیشه‌ای شفاف',
        src: glassHairIcon,
        notes:
          'قاب شیشه‌ای مات کریستالی با قیچی فلزی، برس شفاف و نور فیروزه‌ای مینیمال',
      },
      matte: {
        label: 'نمونه مات و نرم لوکس',
        shortLabel: 'مات لوکس',
        src: matteHairIcon,
        notes:
          'سشوار و شانه سه‌بعدی با بافت مخملی مات در سرمه‌ای و آبی رویال برند تایم‌تو',
      },
    },
  },
  {
    id: 'laser-skin',
    title: 'لیزر و پوست',
    subtitle: 'کلینیک پوست، فیشیال و خدمات لیزر',
    variants: {
      current: {
        label: 'نسخه فعلی',
        shortLabel: 'فعلی',
        src: laserSkincareIcon,
        notes: 'آیکون فعلی سرم پوستی در دسته‌بندی دوم داشبورد مشتری',
      },
      glass: {
        label: 'نمونه شیشه‌ای و شفاف',
        shortLabel: 'شیشه‌ای شفاف',
        src: glassSkinIcon,
        notes:
          'بطری سرم شیشه‌ای شفاف با درخشش کریستالی قطره و نورپردازی آبی-فیروزه‌ای',
      },
      matte: {
        label: 'نمونه مات و نرم لوکس',
        shortLabel: 'مات لوکس',
        src: matteSkinIcon,
        notes:
          'سرم مات سرامیکی با درپوش سرمه‌ای عمیق و گوی فیروزه‌ای نرم با سایه ملایم',
      },
    },
  },
  {
    id: 'nails',
    title: 'ناخن و مانیکور',
    subtitle: 'کاشت ناخن، لمینت، ژلیش و پدیکور',
    variants: {
      current: {
        label: 'نسخه فعلی',
        shortLabel: 'فعلی',
        src: nailsGlamIcon,
        notes: 'آیکون فعلی لاک ناخن در دسته‌بندی سوم داشبورد مشتری',
      },
      glass: {
        label: 'نمونه شیشه‌ای و شفاف',
        shortLabel: 'شیشه‌ای شفاف',
        src: glassNailsIcon,
        notes:
          'بطری لاک چندوجهی کریستالی با مایع درخشان آبی رویال و انعکاس نور شفاف',
      },
      matte: {
        label: 'نمونه مات و نرم لوکس',
        shortLabel: 'مات لوکس',
        src: matteNailsIcon,
        notes:
          'بطری لاک نرم و مات با منحنی‌های لطیف، درپوش سرمه‌ای و قطره فیروزه‌ای',
      },
    },
  },
];

interface LegacyIconItem {
  id: string;
  title: string;
  usage: string;
  imageSrc: string;
}

const ALL_PLATFORM_3D_ICONS: LegacyIconItem[] = [
  {
    id: 'booking-calendar',
    title: 'تقویم و نوبت‌دهی هوشمند',
    usage: 'صفحه اصلی و دکمه رزرو آنی',
    imageSrc: bookingCalendarIcon,
  },
  {
    id: 'hair-beauty',
    title: 'زیبایی و مو',
    usage: 'دسته‌بندی اول داشبورد مشتری',
    imageSrc: hairBeautyIcon,
  },
  {
    id: 'laser-skincare',
    title: 'لیزر و پوست',
    usage: 'دسته‌بندی دوم داشبورد مشتری',
    imageSrc: laserSkincareIcon,
  },
  {
    id: 'nails-glam',
    title: 'ناخن و مانیکور',
    usage: 'دسته‌بندی سوم داشبورد مشتری',
    imageSrc: nailsGlamIcon,
  },
  {
    id: 'wallet-payment',
    title: 'کیف پول و پرداخت',
    usage: 'کیف پول مشتری و تسویه سالن',
    imageSrc: walletPaymentIcon,
  },
  {
    id: 'story-studio',
    title: 'استوری‌ساز',
    usage: 'ابزار بازاریابی پنل کسب‌وکار',
    imageSrc: storyStudioIcon,
  },
];

interface ZoomTarget {
  categoryTitle: string;
  styleLabel: string;
  src: string;
  notes: string;
}

const STYLE_OPTIONS: Array<{ id: SampleStyleKey; label: string; desc: string }> = [
  {
    id: 'current',
    label: 'نسخه فعلی',
    desc: 'آیکون‌های فعلی پلتفرم برای مقایسه مستقیم',
  },
  {
    id: 'glass',
    label: 'شیشه‌ای شفاف (مینیمال)',
    desc: 'کریستال شفاف با شکست نور آبی رویال و فیروزه‌ای',
  },
  {
    id: 'matte',
    label: 'مات و نرم (لوکس)',
    desc: 'بافت مخملی سرامیکی با فرم‌های نرم و کنتراست بالا',
  },
];

export const Icons3DShowcasePage: React.FC = () => {
  const [viewMode, setViewMode] = useState<'compare' | 'simulator' | 'legacy'>(
    'compare'
  );
  const [activeSampleStyle, setActiveSampleStyle] =
    useState<SampleStyleKey>('glass');
  const [previewSurface, setPreviewSurface] = useState<'light' | 'dark'>(
    'light'
  );
  const [zoomedTarget, setZoomedTarget] = useState<ZoomTarget | null>(null);

  return (
    <div
      dir="rtl"
      className="max-w-[1120px] mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-6"
    >
      {/* هدر صفحه مقایسه و پیش‌نمایش */}
      <header className="rounded-3xl bg-[#061138] text-white p-5 sm:p-7 border border-[#0057FF]/30 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00E5FF]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>استودیو مقایسه آیکون‌های ۳بعدی اختصاصی تایم‌تو</span>
            </div>
            <h1 className="text-lg sm:text-2xl font-black tracking-tight text-balance">
              بررسی و مقایسه نمونه‌های شیشه‌ای شفاف و مات لوکس پیش از جایگزینی
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              دو نمونه طراحی اختصاصی در پالت برند تایم‌تو (سرمه‌ای، آبی رویال و
              فیروزه‌ای) برای ۳ دسته‌بندی اصلی آماده شده است. ابتدا نمونه‌ها را در
              کنار نسخه فعلی و روی کارت‌های واقعی «صفحه من» بررسی کنید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/me"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-4 h-4 shrink-0" />
              <span>مشاهده صفحه من</span>
            </Link>
          </div>
        </div>

        {/* تب‌های تغییر نما */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-white/10 w-fit max-w-full">
          <button
            type="button"
            onClick={() => setViewMode('compare')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'compare'
                ? 'bg-[#00C6FF] text-[#061138]'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>مقایسه سه‌گانه سبک‌ها</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('simulator')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'simulator'
                ? 'bg-[#00C6FF] text-[#061138]'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>پیش‌نمایش روی کارت‌های واقعی</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('legacy')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'legacy'
                ? 'bg-[#00C6FF] text-[#061138]'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            <span>سایر آیکون‌های فعلی پلتفرم</span>
          </button>
        </div>
      </header>

      {/* بخش ۱: مقایسه مستقیم سه حالت برای هر دسته‌بندی */}
      {viewMode === 'compare' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-[#061138]">
                مقایسه کنارهم (فعلی / شیشه‌ای شفاف / مات لوکس)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                برای مشاهده جزئیات نورپردازی و بافت در ابعاد بزرگ روی هر تصویر بزنید.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('simulator')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0057FF] text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
            >
              تست در کارت‌های داشبورد مشتری ←
            </button>
          </div>

          <div className="space-y-4">
            {COMPARISON_CATEGORIES.map((category) => (
              <article
                key={category.id}
                className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
                  <div className="flex items-center gap-2 text-sm font-black text-[#061138]">
                    <span>{category.title}</span>
                    <span aria-hidden="true" className="text-[#94A3B8]">
                      ·
                    </span>
                    <span className="text-xs font-semibold text-[#64748B]">
                      {category.subtitle}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {(['current', 'glass', 'matte'] as SampleStyleKey[]).map(
                    (styleKey) => {
                      const variant = category.variants[styleKey];
                      const isSample = styleKey !== 'current';
                      return (
                        <div
                          key={styleKey}
                          className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                            isSample
                              ? 'border-[#BFDBFE] bg-[#F8FAFF]'
                              : 'border-[#E2E8F0] bg-[#FAFBFD]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-extrabold ${
                                isSample ? 'text-[#0057FF]' : 'text-[#475569]'
                              }`}
                            >
                              {variant.label}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setZoomedTarget({
                                  categoryTitle: category.title,
                                  styleLabel: variant.label,
                                  src: variant.src,
                                  notes: variant.notes,
                                })
                              }
                              aria-label={`بزرگ‌نمایی ${category.title} - ${variant.label}`}
                              className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0057FF] flex items-center justify-center cursor-pointer shrink-0"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setZoomedTarget({
                                categoryTitle: category.title,
                                styleLabel: variant.label,
                                src: variant.src,
                                notes: variant.notes,
                              })
                            }
                            className="aspect-square w-full max-w-[220px] mx-auto rounded-2xl bg-[#EEF3FA] border border-[#DCE6F7] overflow-hidden cursor-pointer group"
                          >
                            <img
                              src={variant.src}
                              alt={`${category.title} - ${variant.label}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                          </button>

                          <p className="text-[11px] text-[#475569] leading-relaxed">
                            {variant.notes}
                          </p>
                        </div>
                      );
                    }
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {/* بخش ۲: شبیه‌ساز زنده کارت‌های واقعی صفحه من (/me) */}
      {viewMode === 'simulator' ? (
        <section className="space-y-5">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-black text-[#061138]">
                پیش‌نمایش زنده در گرید ۳ ستونه «صفحه من»
              </h2>
              <p className="text-xs text-[#64748B]">
                بین سبک فعلی، شیشه‌ای شفاف و مات لوکس جابه‌جا شوید و خوانایی آیکون‌ها را در ابعاد واقعی موبایل بسنجید.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="inline-flex items-center p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
                {STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActiveSampleStyle(opt.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                      activeSampleStyle === opt.id
                        ? 'bg-[#061138] text-white'
                        : 'text-[#475569] hover:text-[#061138]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setPreviewSurface((prev) =>
                    prev === 'light' ? 'dark' : 'light'
                  )
                }
                aria-label="تغییر تم پیش‌نمایش"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] hover:bg-[#F1F5F9] text-xs font-extrabold text-[#061138] whitespace-nowrap cursor-pointer"
              >
                {previewSurface === 'light' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[#0057FF]" />
                    <span>پیش‌نمایش تیره</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>پیش‌نمایش روشن</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* قاب موبایل دقیقاً مشابه /me */}
            <div className="lg:col-span-5">
              <div
                className={`max-w-[400px] mx-auto rounded-[28px] border p-5 space-y-5 transition-colors ${
                  previewSurface === 'dark'
                    ? 'bg-slate-950 border-slate-800 text-white'
                    : 'bg-white border-[#E2E8F0] text-[#061138]'
                }`}
              >
                <div className="flex items-center gap-3 px-1">
                  <div
                    className={`h-px flex-1 ${
                      previewSurface === 'dark' ? 'bg-slate-800' : 'bg-[#E2E8F0]'
                    }`}
                  />
                  <span
                    className={`text-xs font-extrabold whitespace-nowrap ${
                      previewSurface === 'dark'
                        ? 'text-slate-300'
                        : 'text-[#475569]'
                    }`}
                  >
                    همه رزروهای زیبایی اینجاست
                  </span>
                  <div
                    className={`h-px flex-1 ${
                      previewSurface === 'dark' ? 'bg-slate-800' : 'bg-[#E2E8F0]'
                    }`}
                  />
                </div>

                {/* گرید ۳ ستونه واقعی صفحه من */}
                <div className="grid grid-cols-3 gap-x-3.5 gap-y-5 px-1">
                  {COMPARISON_CATEGORIES.map((category) => {
                    const variant = category.variants[activeSampleStyle];
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() =>
                          setZoomedTarget({
                            categoryTitle: category.title,
                            styleLabel: variant.label,
                            src: variant.src,
                            notes: variant.notes,
                          })
                        }
                        className="group flex flex-col items-center gap-2 text-center cursor-pointer"
                      >
                        <div
                          className={`w-[78px] h-[78px] sm:w-[84px] sm:h-[84px] rounded-[22px] border p-1.5 transition-all overflow-hidden group-hover:-translate-y-0.5 ${
                            previewSurface === 'dark'
                              ? 'bg-slate-800 border-slate-700 group-hover:border-[#38BDF8]'
                              : 'bg-[#EEF3FA] border-[#E3EBF6] group-hover:border-[#0057FF]/45'
                          }`}
                        >
                          <img
                            src={variant.src}
                            alt={category.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full rounded-[16px] object-cover"
                          />
                        </div>
                        <span
                          className={`text-[12px] font-bold leading-snug ${
                            previewSurface === 'dark'
                              ? 'text-slate-100'
                              : 'text-[#061138]'
                          }`}
                        >
                          {category.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* جدول ارزیابی کنار شبیه‌ساز */}
            <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-black text-[#061138]">
                  مشخصات سبک انتخابی:{' '}
                  <span className="text-[#0057FF]">
                    {
                      STYLE_OPTIONS.find((s) => s.id === activeSampleStyle)
                        ?.label
                    }
                  </span>
                </h3>
                <p className="text-xs text-[#64748B]">
                  {STYLE_OPTIONS.find((s) => s.id === activeSampleStyle)?.desc}
                </p>
              </div>

              <div className="divide-y divide-[#F1F5F9]">
                {COMPARISON_CATEGORIES.map((cat) => {
                  const v = cat.variants[activeSampleStyle];
                  return (
                    <div
                      key={cat.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={v.src}
                          alt={cat.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover border border-[#E2E8F0] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#061138] truncate">
                            {cat.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                            {v.notes}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setZoomedTarget({
                            categoryTitle: cat.title,
                            styleLabel: v.label,
                            src: v.src,
                            notes: v.notes,
                          })
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] font-extrabold text-[#0057FF] hover:bg-[#EFF6FF] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        بزرگ‌نمایی
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* بخش ۳: سایر آیکون‌های فعلی پلتفرم */}
      {viewMode === 'legacy' ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ALL_PLATFORM_3D_ICONS.map((icon) => (
            <article
              key={icon.id}
              className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() =>
                  setZoomedTarget({
                    categoryTitle: icon.title,
                    styleLabel: 'آیکون فعلی پلتفرم',
                    src: icon.imageSrc,
                    notes: icon.usage,
                  })
                }
                className="relative aspect-square w-full bg-[#EEF3FA] p-4 flex items-center justify-center cursor-pointer group"
              >
                <img
                  src={icon.imageSrc}
                  alt={icon.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-2xl transition-transform duration-200 group-hover:scale-105"
                />
              </button>
              <div className="p-4 border-t border-[#F1F5F9] space-y-1">
                <h2 className="text-sm font-black text-[#061138]">
                  {icon.title}
                </h2>
                <p className="text-xs text-[#64748B]">{icon.usage}</p>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      {/* مودال بزرگ‌نمایی */}
      {zoomedTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#061138]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedTarget(null)}
        >
          <div
            className="max-w-lg w-full rounded-3xl bg-white border border-[#E2E8F0] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#F1F5F9]">
              <div>
                <h3 className="text-sm sm:text-base font-black text-[#061138]">
                  {zoomedTarget.categoryTitle}
                </h3>
                <p className="text-xs font-bold text-[#0057FF] mt-0.5">
                  {zoomedTarget.styleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomedTarget(null)}
                className="w-10 h-10 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#061138] flex items-center justify-center cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#EEF3FA] p-6">
              <img
                src={zoomedTarget.src}
                alt={`${zoomedTarget.categoryTitle} - ${zoomedTarget.styleLabel}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-[400px] object-contain rounded-2xl mx-auto"
              />
            </div>
            <div className="p-5 text-xs text-[#475569] leading-relaxed">
              {zoomedTarget.notes}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
