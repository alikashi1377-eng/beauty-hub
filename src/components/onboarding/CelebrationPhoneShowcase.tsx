import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Clock, MapPin } from 'lucide-react';
import { toPersianDigits } from '../../utils/formatters';

export interface CelebrationPreviewService {
  id: string;
  title: string;
  priceToman?: number;
}

export interface CelebrationPhoneShowcaseProps {
  businessName: string;
  coverUrl: string;
  avatarUrl: string;
  city: string;
  neighborhood?: string;
  services: CelebrationPreviewService[];
}

const SIMULATED_SLOTS = ['۱۰:۰۰', '۱۱:۳۰', '۱۴:۰۰'] as const;

const AMBIENT_PARTICLES: ReadonlyArray<{
  id: string;
  kind: 'dot' | 'ring' | 'spark';
  posClass: string;
  sizeClass: string;
  colorClass: string;
  delay: string;
  duration: string;
}> = [
  {
    id: 'p1',
    kind: 'spark',
    posClass: 'top-6 right-3 sm:right-2',
    sizeClass: 'w-3.5 h-3.5',
    colorClass: 'text-[#0057FF]/60',
    delay: '0s',
    duration: '3.8s',
  },
  {
    id: 'p2',
    kind: 'dot',
    posClass: 'top-14 left-4 sm:left-2',
    sizeClass: 'w-2 h-2',
    colorClass: 'bg-[#00E5FF]/75',
    delay: '0.7s',
    duration: '3.4s',
  },
  {
    id: 'p3',
    kind: 'ring',
    posClass: 'top-1/3 right-1 sm:right-0',
    sizeClass: 'w-2.5 h-2.5',
    colorClass: 'border-[#0057FF]/45 bg-white/80',
    delay: '1.3s',
    duration: '4.2s',
  },
  {
    id: 'p4',
    kind: 'spark',
    posClass: 'top-1/2 left-2 sm:left-0',
    sizeClass: 'w-3 h-3',
    colorClass: 'text-[#38BDF8]/80',
    delay: '1.9s',
    duration: '3.9s',
  },
  {
    id: 'p5',
    kind: 'dot',
    posClass: 'bottom-24 right-4 sm:right-2',
    sizeClass: 'w-1.5 h-1.5',
    colorClass: 'bg-[#0057FF]/50',
    delay: '0.4s',
    duration: '3.6s',
  },
  {
    id: 'p6',
    kind: 'dot',
    posClass: 'bottom-16 left-5 sm:left-3',
    sizeClass: 'w-2 h-2',
    colorClass: 'bg-[#0057FF]/35',
    delay: '2.1s',
    duration: '4.4s',
  },
  {
    id: 'p7',
    kind: 'spark',
    posClass: 'bottom-10 right-8 sm:right-6',
    sizeClass: 'w-2.5 h-2.5',
    colorClass: 'text-[#0057FF]/55',
    delay: '1.1s',
    duration: '4.0s',
  },
  {
    id: 'p8',
    kind: 'ring',
    posClass: 'top-4 left-10',
    sizeClass: 'w-2 h-2',
    colorClass: 'border-[#38BDF8]/65 bg-white/70',
    delay: '2.5s',
    duration: '4.5s',
  },
];

export const CelebrationPhoneShowcase: React.FC<CelebrationPhoneShowcaseProps> = ({
  businessName,
  coverUrl,
  avatarUrl,
  city,
  neighborhood,
  services,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [simulationPhase, setSimulationPhase] = useState<0 | 1 | 2>(0);
  const [manualTick, setManualTick] = useState(0);

  const displayedServices: CelebrationPreviewService[] =
    services.length > 0
      ? services.slice(0, 2)
      : [
          {
            id: 'preview-1',
            title: 'خدمات تخصصی زیبایی',
            priceToman: 450000,
          },
        ];

  const primaryService = displayedServices[0];

  useEffect(() => {
    if (shouldReduceMotion) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setSimulationPhase((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
    }, 2300);

    return () => {
      window.clearInterval(timer);
    };
  }, [shouldReduceMotion, manualTick]);

  const handleCyclePhase = () => {
    setSimulationPhase((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
    setManualTick((prev) => prev + 1);
  };

  return (
    <div className="relative mx-auto w-full max-w-[340px] py-3 flex flex-col items-center justify-center">
      {/* هاله نورانی آبی پس‌زمینه */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-full bg-[#0057FF]/18 blur-3xl animate-timeto-aura-breathe" />
        <div
          className="absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-[#00E5FF]/16 blur-2xl animate-timeto-aura-breathe"
          style={{ animationDelay: '1.1s' }}
        />
      </div>

      {/* ذرات جشن مینیمال اطراف قاب */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {AMBIENT_PARTICLES.map((particle) =>
          particle.kind === 'spark' ? (
            <svg
              key={particle.id}
              viewBox="0 0 24 24"
              fill="currentColor"
              className={`absolute ${particle.posClass} ${particle.sizeClass} ${particle.colorClass} animate-timeto-particle-rise`}
              style={{
                animationDelay: particle.delay,
                animationDuration: particle.duration,
              }}
            >
              <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
            </svg>
          ) : (
            <span
              key={particle.id}
              className={`absolute rounded-full ${
                particle.kind === 'ring' ? 'border' : ''
              } ${particle.posClass} ${particle.sizeClass} ${particle.colorClass} animate-timeto-particle-rise`}
              style={{
                animationDelay: particle.delay,
                animationDuration: particle.duration,
              }}
            />
          )
        )}
      </div>

      {/* قاب موبایل سه‌بعدی شناور */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleCyclePhase}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCyclePhase();
          }
        }}
        aria-label="پیش‌نمایش زنده رزرو نوبت؛ برای نمایش مرحله بعدی کلیک کنید"
        className="relative z-10 w-64 sm:w-72 mx-auto rounded-[36px] border-[6px] border-[#061138] bg-[#F8FAFC] shadow-[0_28px_56px_-16px_rgba(0,87,255,0.24),0_20px_38px_-14px_rgba(6,17,56,0.3)] overflow-hidden animate-timeto-phone-3d cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0057FF]"
      >
        {/* برق شیشه‌ای عبورکننده روی نمایشگر */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          <div className="w-24 h-[145%] -top-[22%] bg-gradient-to-r from-transparent via-white/30 to-transparent animate-timeto-phone-gloss" />
        </div>

        {/* نوار بالای گوشی */}
        <div className="bg-[#061138] px-4 py-1.5 flex items-center justify-between text-[10px] font-mono text-white/80">
          <span>9:41</span>
          <span className="w-14 h-2.5 rounded-full bg-black/50" />
          <span dir="ltr">timeto24.ir</span>
        </div>

        {/* کاور و آواتار واقعی کسب‌وکار */}
        <div className="relative h-24 bg-[#061138]">
          <img
            src={coverUrl}
            alt={businessName}
            className="w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#061138]/35 to-transparent" />
          <img
            src={avatarUrl}
            alt={businessName}
            className="w-14 h-14 rounded-full object-cover border-4 border-white shadow-md absolute -bottom-6 right-4 bg-white"
          />
        </div>

        <div className="pt-8 pb-3 px-3.5 space-y-2.5 text-right relative z-10">
          <div>
            <h3 className="text-sm font-black text-[#061138] truncate">
              {businessName}
            </h3>
            <p className="text-[11px] font-semibold text-[#64748B] mt-0.5 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[#0057FF] shrink-0" />
              <span className="truncate">
                {city || 'اصفهان'}
                {neighborhood ? `، ${neighborhood}` : ''}
              </span>
            </p>
          </div>

          {/* فضای با ارتفاع ثابت برای شبیه‌ساز ۳ مرحله‌ای رزرو */}
          <div className="h-[112px] relative overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              {simulationPhase === 0 && (
                <motion.div
                  key="sim-phase-0"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="space-y-1.5"
                >
                  {displayedServices.map((srv, idx) => {
                    const isActiveRow = idx === 0;
                    return (
                      <div
                        key={srv.id}
                        className={`rounded-xl border px-2.5 py-2 flex items-center justify-between text-[10px] transition-colors ${
                          isActiveRow
                            ? 'bg-[#EFF6FF]/75 border-[#0057FF] shadow-[0_4px_12px_-4px_rgba(0,87,255,0.22)]'
                            : 'bg-white border-[#E2E8F0]'
                        }`}
                      >
                        <span className="font-extrabold text-[#061138] truncate">
                          {srv.title}
                        </span>
                        <span className="relative inline-flex items-center shrink-0 mr-1.5">
                          {isActiveRow && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 rounded-lg bg-[#0057FF]/30 animate-timeto-tap-ripple"
                            />
                          )}
                          <span
                            className={`relative px-2 py-0.5 rounded-lg font-extrabold ${
                              isActiveRow
                                ? 'bg-[#0057FF] text-white'
                                : 'text-[#0057FF]'
                            }`}
                          >
                            رزرو نوبت
                          </span>
                        </span>
                      </div>
                    );
                  })}
                  <p className="text-[9.5px] font-bold text-[#64748B] text-center pt-0.5">
                    انتخاب خدمت از لیست آنلاین برند شما
                  </p>
                </motion.div>
              )}

              {simulationPhase === 1 && (
                <motion.div
                  key="sim-phase-1"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="space-y-2"
                >
                  <div className="rounded-xl bg-white border border-[#E2E8F0] px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                    <span className="font-extrabold text-[#061138] truncate">
                      {primaryService.title}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-[#0057FF] shrink-0">
                      <Clock className="w-3 h-3" />
                      <span>انتخاب زمان</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {SIMULATED_SLOTS.map((slot) => {
                      const isPicked = slot === '۱۱:۳۰';
                      return (
                        <div
                          key={slot}
                          className={`relative rounded-xl py-2 text-center text-[10.5px] font-black border ${
                            isPicked
                              ? 'bg-[#0057FF] text-white border-[#0057FF] shadow-[0_6px_14px_-4px_rgba(0,87,255,0.45)]'
                              : 'bg-white text-[#061138] border-[#E2E8F0]'
                          }`}
                        >
                          {isPicked && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 rounded-xl border-2 border-[#0057FF]/55 animate-timeto-tap-ripple"
                            />
                          )}
                          <span className="relative">{toPersianDigits(slot)}</span>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-[9.5px] font-bold text-[#0057FF] text-center">
                    انتخاب سریع ساعت خالی توسط مشتری
                  </p>
                </motion.div>
              )}

              {simulationPhase === 2 && (
                <motion.div
                  key="sim-phase-2"
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.98, y: -4 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="h-full flex flex-col justify-center"
                >
                  <div className="rounded-2xl bg-gradient-to-br from-[#EFF6FF] via-white to-[#ECFEFF] border border-[#0057FF]/30 px-3 py-2.5 text-center space-y-1.5 shadow-sm">
                    <div className="w-7 h-7 rounded-full bg-[#0057FF] text-white mx-auto flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(0,87,255,0.5)]">
                      <Check className="w-4 h-4 stroke-[2.75]" />
                    </div>
                    <p className="text-[11px] font-black text-[#061138]">
                      نوبت با موفقیت ثبت شد
                    </p>
                    <p className="text-[9.5px] font-bold text-[#475569] truncate">
                      {primaryService.title} · ساعت ۱۱:۳۰
                    </p>
                    <div className="inline-block rounded-lg bg-[#0057FF]/10 px-2 py-0.5 text-[9px] font-extrabold text-[#0057FF]">
                      پیامک تایید برای مشتری ارسال شد
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* نشانگر پیشرفت ۳ مرحله شبیه‌ساز + نوار خانه گوشی */}
          <div className="pt-0.5 flex flex-col items-center gap-2">
            <div className="flex items-center justify-center gap-1" aria-hidden="true">
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`h-1 rounded-full transition-all duration-300 ${
                    simulationPhase === idx
                      ? 'w-5 bg-[#0057FF]'
                      : 'w-1.5 bg-[#CBD5E1]'
                  }`}
                />
              ))}
            </div>
            <div className="w-16 h-1 rounded-full bg-[#061138]/18" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* سایه نرم سه‌بعدی زیر گوشی */}
      <div
        aria-hidden="true"
        className="w-44 sm:w-52 h-3.5 rounded-full bg-[#061138]/12 blur-md mt-3 animate-timeto-aura-breathe pointer-events-none"
      />
    </div>
  );
};
