import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Maximize2, X, Layers, LayoutGrid, Sparkles } from 'lucide-react';
import bookingCalendarIcon from '../../assets/images/timeto_booking_calendar_1796730691657.webp';
import laserSkincareIcon from '../../assets/images/timeto_laser_skincare_1796730689784.webp';
import hairBeautyIcon from '../../assets/images/timeto_hair_beauty_1796730695403.webp';
import nailsGlamIcon from '../../assets/images/timeto_nails_glam_1796730692983.webp';
import walletPaymentIcon from '../../assets/images/timeto_wallet_payment_1796730693886.webp';
import storyStudioIcon from '../../assets/images/timeto_story_studio_1796730696504.webp';

interface Icon3DItem {
  id: string;
  title: string;
  englishName: string;
  usage: string;
  description: string;
  imageSrc: string;
  sampleMetric: string;
}

const TIMETO_3D_ICONS: Icon3DItem[] = [
  {
    id: 'booking-calendar',
    title: 'تقویم و نوبت‌دهی هوشمند',
    englishName: 'Smart Booking & Calendar',
    usage: 'صفحه اصلی، تقویم کسب‌وکار و دکمه رزرو آنی',
    description:
      'ترکیب تقویم شیشه مات، صفحه ساعت شفاف و تیک تایید نئونی برای انتقال حس دقت، سرعت و نظم رزرو.',
    imageSrc: bookingCalendarIcon,
    sampleMetric: 'رزرو آنی ۲۴ ساعته',
  },
  {
    id: 'laser-skincare',
    title: 'پوست، فیشیال و لیزر',
    englishName: 'Skincare & Laser Clinic',
    usage: 'کارت دسته‌بندی کلینیک‌ها و خدمات مراقبت پوستی',
    description:
      'قطره سرم کریستالی با درخشش الماس داخلی و اپلیکاتور آبی رویال متناسب با کلینیک‌های زیبایی و پوست.',
    imageSrc: laserSkincareIcon,
    sampleMetric: 'کلینیک و فیشیال',
  },
  {
    id: 'hair-beauty',
    title: 'مو، رنگ و استایلینگ',
    englishName: 'Hair, Color & Styling',
    usage: 'دسته‌بندی سالن‌های زیبایی و پیرایش حرفه‌ای',
    description:
      'قیچی فلزی صیقلی با دسته‌های آبی رویال در کنار شانه شیشه‌ای شفاف و گوی نورانی فیروزه‌ای.',
    imageSrc: hairBeautyIcon,
    sampleMetric: 'سالن‌های تخصصی مو',
  },
  {
    id: 'nails-glam',
    title: 'ناخن، مانیکور و طراحی',
    englishName: 'Nails & Manicure',
    usage: 'دسته‌بندی خدمات ناخن و پروفایل ناخن‌کاران',
    description:
      'بطری لاک کریستالی تراش‌خورده با رنگ آبی رویال درخشان و درپوش سرمه‌ای براق برند تایم تو.',
    imageSrc: nailsGlamIcon,
    sampleMetric: 'مانیکور و طراحی',
  },
  {
    id: 'wallet-payment',
    title: 'کیف پول، بیعانه و پرداخت',
    englishName: 'Wallet & Deposit Pay',
    usage: 'بخش مالی، کیف پول مشتری و تسویه حساب سالن',
    description:
      'کیف پول شیشه‌ای مات با حاشیه نورانی فیروزه‌ای، کارت بانکی آبی و سکه معلق برای بخش مالی.',
    imageSrc: walletPaymentIcon,
    sampleMetric: 'پرداخت امن و بیعانه',
  },
  {
    id: 'story-studio',
    title: 'استوری‌ساز و ویترین شبکه‌های اجتماعی',
    englishName: 'Story Studio & Showcase',
    usage: 'ابزار استوری‌ساز پنل کسب‌وکار و بازاریابی',
    description:
      'فریم شیشه‌ای موبایل با حلقه نوری فیروزه‌ای-آبی، لنز دوربین دقیق و ستاره‌های کریستالی.',
    imageSrc: storyStudioIcon,
    sampleMetric: 'استوری‌ساز آماده انتشار',
  },
];

export const Icons3DShowcasePage: React.FC = () => {
  const [viewMode, setViewMode] = useState<'gallery' | 'in-ui'>('gallery');
  const [zoomedIcon, setZoomedIcon] = useState<Icon3DItem | null>(null);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {/* هدر معرفی هویت بصری آیکون‌ها */}
      <section className="rounded-3xl bg-[#061138] text-white p-6 sm:p-8 border border-[#0057FF]/30 shadow-lg relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#00C6FF]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-16 w-72 h-72 rounded-full bg-[#0057FF]/25 blur-3xl"
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#00E5FF]">
              <Sparkles className="w-4 h-4" />
              <span>پکیج اختصاصی آیکون‌های ۳بعدی تایم تو (Timeto)</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight">
              نمونه آیکون‌های سه‌بعدی متناسب با برند و رنگ‌بندی پلتفرم
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              طراحی‌شده با متریال یکپارچه شیشه مات کریستالی، آبی رویال، درخشش فیروزه‌ای و
              جزئیات سرمه‌ای عمیق تا در صفحه اصلی، دسته‌بندی‌ها و داشبورد کسب‌وکار کاملاً
              اختصاصی و متمایز دیده شوند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('gallery')}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold cursor-pointer transition-colors ${
                viewMode === 'gallery'
                  ? 'bg-[#00C6FF] text-[#061138]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>نمای گالری بزرگ</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('in-ui')}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold cursor-pointer transition-colors ${
                viewMode === 'in-ui'
                  ? 'bg-[#00C6FF] text-[#061138]'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>پیش‌نمایش داخل UI اپ</span>
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت</span>
            </Link>
          </div>
        </div>
      </section>

      {viewMode === 'gallery' ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {TIMETO_3D_ICONS.map((icon) => (
            <article
              key={icon.id}
              className="group rounded-3xl bg-white border border-[#DCE6F7] overflow-hidden shadow-xs hover:shadow-md hover:border-[#0057FF]/40 transition-all flex flex-col"
            >
              <button
                type="button"
                onClick={() => setZoomedIcon(icon)}
                className="relative aspect-square w-full bg-[#F3F6FC] overflow-hidden cursor-pointer flex items-center justify-center p-4"
                aria-label={`بزرگ‌نمایی ${icon.title}`}
              >
                <img
                  src={icon.imageSrc}
                  alt={icon.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-2xl transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute top-3 left-3 w-8 h-8 rounded-xl bg-white/90 text-[#061138] border border-[#DCE6F7] flex items-center justify-center shadow-xs opacity-90 group-hover:opacity-100">
                  <Maximize2 className="w-4 h-4" />
                </span>
              </button>

              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#061138]">
                      {icon.title}
                    </h2>
                    <span className="text-[11px] font-semibold text-[#0057FF] font-latin">
                      3D Glass
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {icon.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#EEF3FA] text-[11px] text-[#64748B]">
                  <span className="font-semibold text-[#061138]">کاربرد پیشنهادی: </span>
                  {icon.usage}
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="space-y-6">
          {/* شبیه‌سازی کارت‌های دسته‌بندی و ابزارهای داشبورد در تم روشن */}
          <div className="rounded-3xl bg-white border border-[#DCE6F7] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#061138]">
                  پیش‌نمایش در کارت‌های دسته‌بندی و ابزارهای سریع (تم روشن)
                </h2>
                <p className="text-xs text-[#64748B]">
                  نحوه نشستن آیکون‌های ۳بعدی روی پس‌زمینه کارت‌های واقعی تایم تو
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {TIMETO_3D_ICONS.map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  onClick={() => setZoomedIcon(icon)}
                  className="rounded-2xl bg-[#F3F6FC] hover:bg-[#E8EFFA] border border-[#DCE6F7] p-3.5 text-center space-y-2.5 cursor-pointer transition-all hover:-translate-y-0.5"
                >
                  <div className="w-16 h-16 mx-auto rounded-2xl overflow-hidden bg-white shadow-xs p-1">
                    <img
                      src={icon.imageSrc}
                      alt={icon.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#061138] line-clamp-1">
                      {icon.title}
                    </div>
                    <div className="text-[10px] text-[#64748B] line-clamp-1">
                      {icon.sampleMetric}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* شبیه‌سازی کارت‌های پنل کسب‌وکار در پس‌زمینه سرمه‌ای برند */}
          <div className="rounded-3xl bg-[#061138] text-white border border-[#0057FF]/30 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-white">
                پیش‌نمایش در هدر و بنرهای سرمه‌ای پنل کسب‌وکار
              </h2>
              <p className="text-xs text-slate-300">
                نمایش کنتراست آیکون‌ها در کنار رنگ سرمه‌ای اصلی برند
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {TIMETO_3D_ICONS.map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  onClick={() => setZoomedIcon(icon)}
                  className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/8 hover:bg-white/12 border border-white/10 text-right cursor-pointer transition-colors"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#F3F6FC] p-1 shrink-0 overflow-hidden shadow-sm">
                    <img
                      src={icon.imageSrc}
                      alt={icon.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-bold text-white truncate">
                      {icon.title}
                    </div>
                    <div className="text-[11px] text-[#93C5FD] truncate">
                      {icon.sampleMetric}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* مودال بزرگ‌نمایی */}
      {zoomedIcon ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#061138]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedIcon(null)}
        >
          <div
            className="max-w-lg w-full rounded-3xl bg-white border border-[#DCE6F7] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EEF3FA]">
              <div>
                <h3 className="text-base font-bold text-[#061138]">
                  {zoomedIcon.title}
                </h3>
                <p className="text-[11px] text-[#64748B] font-latin">
                  {zoomedIcon.englishName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomedIcon(null)}
                className="w-9 h-9 rounded-xl bg-[#F3F6FC] hover:bg-[#E8EFFA] text-[#061138] flex items-center justify-center cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#F3F6FC] p-6">
              <img
                src={zoomedIcon.imageSrc}
                alt={zoomedIcon.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[420px] object-contain rounded-2xl mx-auto"
              />
            </div>
            <div className="p-5 space-y-1.5 text-xs text-[#475569]">
              <p>{zoomedIcon.description}</p>
              <p className="text-[#0057FF] font-semibold">
                کاربرد پیشنهادی: {zoomedIcon.usage}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
