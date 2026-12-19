import React, { useEffect, useState } from 'react';
import {
  BellRing,
  CalendarCheck,
  Check,
  Clock,
  Lock,
  MessageSquareText,
  Sparkles,
} from 'lucide-react';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

const HERO_SERVICES = [
  { name: 'کاشت و طراحی ناخن', time: '۶۰ دقیقه', price: '۴۵۰,۰۰۰' },
  { name: 'پاکسازی و فیشیال پوست', time: '۷۵ دقیقه', price: '۶۸۰,۰۰۰' },
  { name: 'رنگ و لایت تخصصی', time: '۱۲۰ دقیقه', price: '۱,۹۰۰,۰۰۰' },
];

const HERO_WEEK_BARS = [
  [42, 64, 52, 80, 68, 92, 58],
  [48, 72, 58, 86, 76, 98, 66],
  [44, 68, 62, 78, 84, 94, 70],
];

const HERO_APPOINTMENTS_BASE = [
  {
    id: 'a-1',
    time: '۱۰:۳۰',
    name: 'مهسا کریمی',
    service: 'ترمیم ناخن و ژلیش',
    status: 'تایید شده',
  },
  {
    id: 'a-2',
    time: '۱۲:۰۰',
    name: 'نیلوفر احمدی',
    service: 'فیشیال کلاسیک پوست',
    status: 'یادآوری ارسال شد',
  },
  {
    id: 'a-3',
    time: '۱۵:۳۰',
    name: 'پریسا راد',
    service: 'اصلاح و براشینگ',
    status: 'رزرو آنلاین',
  },
];

const HERO_INCOMING_APPOINTMENT = {
  id: 'a-new',
  time: '۱۶:۴۵',
  name: 'سارا مرادی',
  service: 'کاشت و طراحی ناخن',
  status: 'رزرو جدید',
};

const QUICK_POINTS = [
  'لینک رزرو اختصاصی برای بیو اینستاگرام',
  'مشتری خودش وقت خالی رو می‌بینه و نوبت می‌گیره',
  'یادآوری پیامکی تا مشتری نوبتش رو فراموش نکنه',
  'اگه همکار داری، هر کس برنامه خودش رو می‌بینه',
];

export const HeroPlatformShowcase: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();
  // 0..5 looping storyboard phase (~1.75s per beat)
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      setStep(2);
      return;
    }
    const timer = window.setInterval(() => {
      setStep((prev) => (prev + 1) % 6);
    }, 1750);
    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  const activeServiceIndex = step % HERO_SERVICES.length;
  const activeService = HERO_SERVICES[activeServiceIndex];
  const hasNewBooking = step >= 2 && step <= 4;
  const showIncomingToast = step === 2 || step === 3;
  const breakClosed = step >= 1 && step <= 4;
  const storyHighlight = step === 4 || step === 5;
  const barSeries = HERO_WEEK_BARS[step % HERO_WEEK_BARS.length];

  const todayCount = hasNewBooking ? '۱۳ نوبت' : '۱۲ نوبت';
  const freeHours = hasNewBooking ? '۲ ساعت' : '۳ ساعت';
  const visibleAppointments = hasNewBooking
    ? [HERO_INCOMING_APPOINTMENT, ...HERO_APPOINTMENTS_BASE.slice(0, 2)]
    : HERO_APPOINTMENTS_BASE;

  return (
    <div
      data-gsap="hero-showcase"
      className="mt-7 sm:mt-10 max-w-[960px] mx-auto rounded-[24px] sm:rounded-[28px] overflow-hidden bg-gradient-to-b from-[#EDF4FF] via-[#4D8CFF] to-[#0044DD] px-4 sm:px-8 pt-6 sm:pt-11 pb-5 sm:pb-8 shadow-[0_24px_60px_-24px_rgba(0,87,255,0.35)]"
    >
      {/* ردیف ۳ موکاپ متحرک شبیه گیف زنده از محیط واقعی تایم تو */}
      <div className="grid grid-cols-1 md:grid-cols-12 items-end gap-4 sm:gap-5 max-w-[820px] mx-auto">
        {/* گوشی راست — صفحه رزرو اختصاصی مشتری (فقط دسکتاپ) */}
        <div
          data-gsap="hero-phone-right"
          className="hidden md:block md:col-span-4 bg-[#0B1229] p-[7px] rounded-[26px] shadow-[0_18px_40px_rgba(6,17,56,0.28)] translate-y-2 will-change-transform"
        >
          <div className="bg-white rounded-[20px] overflow-hidden text-right">
            <div className="relative h-24 overflow-hidden">
              <img
                src="/assets/beauty/salon-women-1-hero.webp"
                alt="صفحه رزرو اختصاصی سالن در تایم تو"
                width={480}
                height={200}
                fetchPriority="high"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-[1800ms] ease-out"
                style={{
                  transform: `scale(${step % 2 === 0 ? 1.0 : 1.07})`,
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/85 via-transparent to-transparent" />
              <div className="absolute bottom-2 right-2.5 left-2.5 flex items-end justify-between text-white">
                <div>
                  <p className="text-[11px] font-black leading-tight">
                    سالن زیبایی رُز طلایی
                  </p>
                  <p className="text-[9px] text-white/90">اصفهان · ۱.۲ کیلومتر</p>
                </div>
                <span className="text-[10px] font-extrabold tabular-nums">
                  ۴.۹ ★
                </span>
              </div>
            </div>

            <div className="p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-extrabold text-[#061138]">
                  انتخاب خدمت آنلاین
                </p>
                <span className="text-[9px] font-bold text-[#0057FF]">
                  زنده
                </span>
              </div>
              <div className="space-y-1.5">
                {HERO_SERVICES.map((srv, idx) => {
                  const isActive = idx === activeServiceIndex;
                  return (
                    <div
                      key={srv.name}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-xl border transition-all duration-500 ${
                        isActive
                          ? 'bg-[#EBF2FF] border-[#0057FF] scale-[1.02] shadow-[0_6px_14px_-8px_rgba(0,87,255,0.45)]'
                          : 'bg-[#F8FAFC] border-[#EDF2F7]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-[10px] font-bold truncate transition-colors duration-300 ${
                            isActive ? 'text-[#0044DD]' : 'text-[#061138]'
                          }`}
                        >
                          {srv.name}
                        </p>
                        <p className="text-[9px] text-[#475569] tabular-nums">
                          {srv.time}
                        </p>
                      </div>
                      <span className="text-[10px] font-extrabold text-[#0057FF] tabular-nums shrink-0 mr-1">
                        {srv.price}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-0.5">
                <div className="w-full rounded-xl bg-[#061138] text-white px-2.5 py-1.5 flex items-center justify-between text-[9.5px] font-bold">
                  <span className="truncate">{activeService.name}</span>
                  <span className="text-[#4DF0FF] shrink-0 mr-1">ادامه ←</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* گوشی وسط — پیشخوان و تقویم هوشمند تایم تو (نقطه کانونی موبایل و دسکتاپ) */}
        <div
          data-gsap="hero-phone-center"
          className="md:col-span-4 max-w-[300px] sm:max-w-[320px] md:max-w-none w-full mx-auto bg-[#061138] p-[7px] sm:p-[8px] rounded-[28px] sm:rounded-[30px] shadow-[0_24px_48px_rgba(6,17,56,0.36)] z-10 will-change-transform"
        >
          <div className="bg-white rounded-[22px] sm:rounded-[23px] overflow-hidden text-right relative">
            <div className="bg-[#061138] text-white px-4 pt-3.5 pb-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#60A5FA] font-bold">
                  پیشخوان امروز
                </span>
                <span className="text-[10px] font-bold text-white/75 tabular-nums">
                  دوشنبه ۱۸ آذر
                </span>
              </div>
              <p className="text-[13.5px] sm:text-sm font-black mt-1">
                تایم تو · تقویم هوشمند
              </p>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div
                  className={`rounded-xl p-2 transition-colors duration-500 ${
                    hasNewBooking ? 'bg-[#0057FF]/45' : 'bg-white/10'
                  }`}
                >
                  <p className="text-[9px] text-white/85">نوبت‌های امروز</p>
                  <p className="text-[13.5px] sm:text-sm font-black tabular-nums mt-0.5 transition-transform duration-300">
                    {todayCount}
                  </p>
                </div>
                <div className="bg-white/10 rounded-xl p-2">
                  <p className="text-[9px] text-white/85">وقت‌های خالی</p>
                  <p className="text-[13.5px] sm:text-sm font-black text-[#4DF0FF] tabular-nums mt-0.5">
                    {freeHours}
                  </p>
                </div>
              </div>

              {/* اعلان کشویی رزرو آنلاین جدید */}
              <div
                aria-hidden={!showIncomingToast}
                className={`mt-2.5 rounded-xl bg-[#0057FF] border border-white/20 px-2.5 py-1.5 flex items-center gap-2 transition-all duration-500 ease-out ${
                  showIncomingToast
                    ? 'opacity-100 translate-y-0 max-h-12'
                    : 'opacity-0 -translate-y-2 max-h-0 py-0 mt-0 border-0 overflow-hidden pointer-events-none'
                }`}
              >
                <BellRing className="w-3.5 h-3.5 text-[#4DF0FF] shrink-0" />
                <p className="text-[9.5px] font-bold text-white truncate">
                  رزرو آنلاین جدید ثبت شد · ۱۶:۴۵
                </p>
              </div>
            </div>

            <div className="p-3 sm:p-3.5 space-y-2 min-h-[192px]">
              {visibleAppointments.map((item) => {
                const isNew = item.id === 'a-new';
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all duration-500 ${
                      isNew
                        ? 'bg-[#EBF2FF] border-[#93C5FD] shadow-[0_6px_16px_-10px_rgba(0,87,255,0.45)]'
                        : 'bg-[#F8FAFC] border-[#E9EEF6]'
                    }`}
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
                      <p
                        className={`text-[9px] font-bold ${
                          isNew ? 'text-[#0044DD]' : 'text-[#047857]'
                        }`}
                      >
                        {item.status}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* نوار پیشرفت بسیار ظریف برای حس گیف/پخش پیوسته */}
              <div className="pt-1 flex items-center justify-center gap-1.5" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((dot) => (
                  <span
                    key={dot}
                    className={`h-1 rounded-full transition-all duration-500 ${
                      step === dot ? 'w-5 bg-[#0057FF]' : 'w-1.5 bg-[#CBD5E1]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* گوشی چپ — ابزارهای هوشمند: نمودار درآمد، بستن ساعت، استوری‌ساز (فقط دسکتاپ) */}
        <div
          data-gsap="hero-phone-left"
          className="hidden md:block md:col-span-4 bg-[#0B1229] p-[7px] rounded-[26px] shadow-[0_18px_40px_rgba(6,17,56,0.28)] translate-y-2 will-change-transform"
        >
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
              <p className="text-sm font-black text-[#0057FF] tabular-nums transition-all duration-500">
                {hasNewBooking ? '۱۸,۹۰۰,۰۰۰ تومان' : '۱۸,۴۵۰,۰۰۰ تومان'}
              </p>
              <div className="flex items-end gap-1.5 h-11 pt-1">
                {barSeries.map((bar, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${bar}%` }}
                    className={`flex-1 rounded-t-md transition-all duration-700 ease-out ${
                      idx === 5 ? 'bg-[#0057FF]' : 'bg-[#BFDBFE]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-2.5 py-2 rounded-xl border border-[#E6EDF7] bg-white">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-[#061138] block">
                    بستن ساعت استراحت
                  </span>
                  <span className="text-[8.5px] font-bold text-[#475569] tabular-nums">
                    ۱۳ تا ۱۴ · {breakClosed ? 'مسدود' : 'آزاد'}
                  </span>
                </div>
                <span
                  aria-hidden="true"
                  className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors duration-500 shrink-0 ${
                    breakClosed ? 'bg-[#0057FF] justify-end' : 'bg-[#CBD5E1] justify-start'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                </span>
              </div>

              <div
                className={`flex items-center justify-between px-2.5 py-2 rounded-xl transition-all duration-500 ${
                  storyHighlight
                    ? 'bg-[#0057FF] text-white shadow-[0_10px_20px_-10px_rgba(0,87,255,0.65)] scale-[1.02]'
                    : 'bg-[#061138] text-white'
                }`}
              >
                <span className="text-[10px] font-bold">
                  {storyHighlight ? 'استوری آماده انتشار است' : 'استوری‌ساز وقت‌های خالی'}
                </span>
                <Sparkles className="w-3.5 h-3.5 text-[#4DF0FF] shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* مزایای سریع زیر گوشی‌ها — خلوت‌تر در موبایل (۲ مورد)، کامل در دسکتاپ (۴ مورد) */}
      <div className="mt-5 sm:mt-7 grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 max-w-[780px] mx-auto">
        {QUICK_POINTS.map((point, idx) => (
          <div
            key={point}
            className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-white/14 backdrop-blur-xs border border-white/18 text-white text-[11.5px] sm:text-[13px] font-bold text-center ${
              idx >= 2 ? 'hidden sm:block' : ''
            }`}
          >
            {point}
          </div>
        ))}
      </div>
    </div>
  );
};

const BOOKING_DAYS = [
  { day: 'شنبه', num: '۱۶' },
  { day: 'یکشنبه', num: '۱۷' },
  { day: 'دوشنبه', num: '۱۸' },
  { day: 'سه‌شنبه', num: '۱۹' },
];

const BOOKING_SLOTS = ['۱۰:۰۰', '۱۱:۳۰', '۱۳:۰۰', '۱۵:۰۰', '۱۶:۳۰', '۱۸:۰۰'];

export const BookingFlowDualShowcase: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();
  // 0: initial day=17, 1: select day=18, 2: slot 13:00 shows live hold + select 11:30,
  // 3: 5-min hold active + CTA pressed, 4: confirmed + SMS reminder shown
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      setPhase(4);
      return;
    }
    const durations = [1400, 1500, 1900, 1900, 2600];
    const timeout = window.setTimeout(() => {
      setPhase((prev) => (prev + 1) % 5);
    }, durations[phase]);
    return () => window.clearTimeout(timeout);
  }, [phase, reducedMotion]);

  const activeDayIndex = phase === 0 ? 1 : 2;
  const selectedSlotIndex = phase >= 2 ? 1 : -1;
  const showConcurrentHoldOnOtherSlot = phase >= 1 && phase <= 3;
  const isHoldActive = phase === 3;
  const isConfirmed = phase === 4;

  return (
    <div className="lg:col-span-6 flex items-end justify-center gap-3 sm:gap-4">
      {/* گوشی جلو — انتخاب روز، ساعت خالی، قفل هم‌زمان و تایید نوبت */}
      <div
        data-gsap="dual-phone-front"
        className="w-full max-w-[270px] sm:max-w-none sm:w-[258px] bg-[#061138] p-[7px] rounded-[28px] shadow-[0_24px_50px_-18px_rgba(6,17,56,0.28)] will-change-transform"
      >
        <div className="bg-white rounded-[22px] p-4 space-y-3 text-right overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
            <div>
              <p className="text-[10px] font-bold text-[#475569]">
                {isConfirmed ? 'تکمیل شد · ۳ از ۳' : isHoldActive ? 'مرحله ۳ از ۳' : 'مرحله ۲ از ۳'}
              </p>
              <p className="text-xs font-black text-[#061138]">
                {isConfirmed ? 'رزرو با موفقیت ثبت شد' : 'انتخاب روز و ساعت خالی'}
              </p>
            </div>
            <CalendarCheck className="w-4 h-4 text-[#0057FF] shrink-0" />
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-center">
            {BOOKING_DAYS.map((d, idx) => {
              const active = idx === activeDayIndex;
              return (
                <div
                  key={d.num}
                  className={`py-2 rounded-xl text-[10px] font-bold tabular-nums transition-all duration-400 ${
                    active
                      ? 'bg-[#0057FF] text-white scale-[1.04] shadow-[0_6px_14px_-8px_rgba(0,87,255,0.65)]'
                      : 'bg-[#F3F6FC] text-[#334155]'
                  }`}
                >
                  <div className="text-[9px] opacity-90">{d.day}</div>
                  <div className="text-xs font-black mt-0.5">{d.num}</div>
                </div>
              );
            })}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-bold text-[#475569]">
                ساعت‌های آزاد متخصص
              </p>
              {showConcurrentHoldOnOtherSlot ? (
                <span className="inline-flex items-center gap-1 text-[8.5px] font-bold text-[#B45309]">
                  <Lock className="w-2.5 h-2.5" />
                  جلوگیری از تداخل
                </span>
              ) : null}
            </div>
            <div className="grid grid-cols-3 gap-1.5 tabular-nums">
              {BOOKING_SLOTS.map((slot, idx) => {
                const isSelected = idx === selectedSlotIndex;
                const isHeldByOther = showConcurrentHoldOnOtherSlot && idx === 2;
                return (
                  <div
                    key={slot}
                    className={`py-2 rounded-lg text-center text-[11px] font-extrabold transition-all duration-400 border ${
                      isSelected
                        ? 'bg-[#061138] border-[#061138] text-white scale-[1.04]'
                        : isHeldByOther
                        ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]'
                    }`}
                  >
                    <span>{slot}</span>
                    {isHeldByOther ? (
                      <span className="block text-[7.5px] font-bold leading-none mt-0.5">
                        در حال رزرو
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {/* نوار قفل موقت ۵ دقیقه‌ای واقعی تایم تو */}
          <div
            className={`rounded-xl border px-2.5 py-2 flex items-center justify-between text-[9.5px] font-bold transition-all duration-500 ${
              isHoldActive
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8] opacity-100 max-h-12'
                : isConfirmed
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857] opacity-100 max-h-12'
                : 'bg-[#F8FAFC] border-transparent text-[#64748B] opacity-80 max-h-12'
            }`}
          >
            <span className="truncate">
              {isConfirmed
                ? 'پیامک یادآوری خودکار زمان‌بندی شد'
                : isHoldActive
                ? 'ساعت ۱۱:۳۰ برای شما رزرو موقت شد'
                : 'بدون تداخل هم‌زمان با سایر کاربران'}
            </span>
            <span className="tabular-nums shrink-0 mr-1">
              {isConfirmed ? '✓' : isHoldActive ? '۰۴:۵۸' : ''}
            </span>
          </div>

          <div className="pt-0.5">
            <div
              className={`w-full py-2.5 rounded-xl text-white text-center text-[11px] font-extrabold transition-all duration-300 ${
                isConfirmed
                  ? 'bg-[#059669]'
                  : isHoldActive
                  ? 'bg-[#0044DD] scale-[0.98]'
                  : 'bg-[#0057FF]'
              }`}
            >
              {isConfirmed ? 'نوبت ثبت شد · مشاهده رسید' : 'تایید و ثبت نوبت آنلاین'}
            </div>
          </div>

          {/* نوار وضعیت هماهنگ فقط در موبایل */}
          <div className="flex items-center justify-center gap-1.5 pt-0.5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((idx) => (
              <span
                key={idx}
                className={`h-1 rounded-full transition-all duration-400 ${
                  phase === idx ? 'w-4 bg-[#0057FF]' : 'w-1.5 bg-[#CBD5E1]'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* گوشی کنار — تایید آنی و پیامک یادآوری (هماهنگ با گوشی جلو) */}
      <div
        data-gsap="dual-phone-side"
        className="hidden sm:block w-[192px] bg-[#0F172A] p-[6px] rounded-[24px] shadow-[0_18px_36px_-14px_rgba(6,17,56,0.24)] mb-3 will-change-transform"
      >
        <div className="bg-[#F8FAFC] rounded-[19px] p-3.5 space-y-3 text-right min-h-[214px] flex flex-col justify-between">
          <div className="space-y-2.5">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                isConfirmed
                  ? 'bg-[#DCFCE7] text-[#15803D] scale-105'
                  : isHoldActive
                  ? 'bg-[#DBEAFE] text-[#0057FF]'
                  : 'bg-[#E2E8F0] text-[#475569]'
              }`}
            >
              {isConfirmed ? (
                <Check className="w-5 h-5" strokeWidth={2.8} />
              ) : isHoldActive ? (
                <Lock className="w-4 h-4" />
              ) : (
                <Clock className="w-4 h-4" />
              )}
            </div>

            <div>
              <p className="text-xs font-black text-[#061138]">
                {isConfirmed
                  ? 'نوبت شما ثبت شد'
                  : isHoldActive
                  ? 'در حال نهایی‌سازی...'
                  : 'انتخاب ساعت زنده'}
              </p>
              <p className="text-[10px] text-[#475569] mt-0.5 leading-5 tabular-nums">
                {isConfirmed
                  ? 'دوشنبه ۱۸ آذر ساعت ۱۱:۳۰ · سالن زیبایی رُز طلایی'
                  : isHoldActive
                  ? 'ساعت ۱۱:۳۰ تا ۵ دقیقه اختصاصاً برای شما قفل است.'
                  : 'به محض انتخاب، وقت شما از لیست دیگران قفل می‌شود.'}
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl border p-2.5 text-[9.5px] leading-5 transition-all duration-500 ${
              isConfirmed
                ? 'bg-white border-[#BBF7D0] text-[#166534] translate-y-0 opacity-100'
                : 'bg-white border-[#E6EDF7] text-[#475569] translate-y-1 opacity-90'
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold mb-0.5">
              <MessageSquareText className="w-3 h-3 shrink-0" />
              <span>{isConfirmed ? 'پیامک تایید ارسال شد' : 'یادآوری هوشمند'}</span>
            </div>
            {isConfirmed
              ? 'یادآوری ۲ ساعت پیش از شروع نوبت ارسال خواهد شد.'
              : 'پیامک یادآوری ۲ ساعت پیش از شروع نوبت به‌صورت خودکار ارسال می‌شود.'}
          </div>
        </div>
      </div>
    </div>
  );
};
