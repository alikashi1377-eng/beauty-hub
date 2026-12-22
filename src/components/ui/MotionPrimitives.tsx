import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { toPersianDigits } from '../../utils/formatters';

/**
 * توکن‌های مرکزی زبان حرکتی تایم‌تو (Apple / Stripe-refined)
 * فقط ویژگی‌های GPU-composited (transform / opacity) استفاده می‌شوند.
 */
export const TIMETO_EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const TIMETO_EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export const TIMETO_SPRING_PRESS = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 34,
  mass: 0.72,
};

export const TIMETO_SPRING_INDICATOR = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 36,
  mass: 0.8,
};

export const TIMETO_SPRING_PANEL = {
  type: 'spring' as const,
  stiffness: 390,
  damping: 34,
  mass: 0.85,
};

export const TIMETO_STAGGER_STEP = 0.036;
export const TIMETO_STAGGER_MAX_ITEMS = 8;

/** تشخیص امن اشاره‌گر دقیق (ماوس/دسکتاپ) برای فعال‌سازی تیلت بدون اختلال در تاچ موبایل */
export function useIsFinePointer(): boolean {
  const [isFine, setIsFine] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setIsFine(mq.matches);
    update();
    if (mq.addEventListener) {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  return isFine;
}

/** تشخیص شروع اسکرول برای سایه و شفافیت ظریف هدر */
export function useScrollElevated(threshold = 8): boolean {
  const [elevated, setElevated] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setElevated(window.scrollY > threshold);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);

  return elevated;
}

/** شمارنده نرم برای اعداد کلیدی پیشخوان با حفظ مقدار قبلی در همگام‌سازی‌های جزئی */
export function useAnimatedNumber(target: number, durationMs = 560): number {
  const prefersReduced = useReducedMotion();
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReduced ? safeTarget : 0
  );
  const previousRef = useRef<number>(prefersReduced ? safeTarget : 0);

  useEffect(() => {
    if (prefersReduced) {
      previousRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const from = previousRef.current;
    if (from === safeTarget) {
      setDisplayValue(safeTarget);
      return;
    }

    // اگر مقدار قبلی صفر است و عدد جدید کوچک است یا در آپدیت واقعی هستیم، انیمیشن روان اجرا شود
    const effectiveDuration =
      Math.abs(safeTarget - from) <= 2 ? Math.min(280, durationMs) : durationMs;

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / effectiveDuration);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (safeTarget - from) * eased);
      setDisplayValue(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        previousRef.current = safeTarget;
        setDisplayValue(safeTarget);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      previousRef.current = safeTarget;
    };
  }, [safeTarget, durationMs, prefersReduced]);

  return displayValue;
}

export interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  format?: (val: number) => string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 560,
  format = (v) => toPersianDigits(v),
  className = '',
}) => {
  const animated = useAnimatedNumber(value, durationMs);
  return <span className={`tabular-nums ${className}`}>{format(animated)}</span>;
};

/** شمارشگر触发 لرزش ظریف دوچرخه‌ای هنگام ورود خطای جدید در فرم */
export function useErrorShakeTrigger(hasError: boolean): number {
  const [shakeCount, setShakeCount] = useState(0);
  const prevRef = useRef(false);

  useEffect(() => {
    if (hasError && !prevRef.current) {
      setShakeCount((c) => c + 1);
    }
    prevRef.current = hasError;
  }, [hasError]);

  return shakeCount;
}

export interface TiltCardSurfaceProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
  sheen?: boolean;
  disabled?: boolean;
}

/**
 * سطح تیلت سه‌بعدی بسیار ظریف + بازتاب نور ابریشمی
 * فقط روی دستگاه‌های دسکتاپ دارای اشاره‌گر دقیق فعال می‌شود.
 */
export const TiltCardSurface: React.FC<TiltCardSurfaceProps> = ({
  children,
  className = '',
  maxTiltDeg = 3.2,
  sheen = true,
  disabled = false,
}) => {
  const isFinePointer = useIsFinePointer();
  const prefersReduced = useReducedMotion();
  const active = isFinePointer && !prefersReduced && !disabled;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawOpacity = useMotionValue(0);

  const rotateY = useSpring(rawX, { stiffness: 320, damping: 28, mass: 0.7 });
  const rotateX = useSpring(rawY, { stiffness: 320, damping: 28, mass: 0.7 });
  const sheenOpacity = useSpring(rawOpacity, { stiffness: 260, damping: 30 });

  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(50);
  const sheenBackground = useTransform(
    [sheenX, sheenY],
    ([x, y]) =>
      `radial-gradient(360px circle at ${x}% ${y}%, rgba(255,255,255,0.22), rgba(0,198,255,0.06) 38%, transparent 72%)`
  );

  if (!active) {
    return <div className={className}>{children}</div>;
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const nx = (px - 0.5) * 2; // -1..1
    const ny = (py - 0.5) * 2; // -1..1

    rawX.set(nx * maxTiltDeg);
    rawY.set(-ny * maxTiltDeg);
    sheenX.set(px * 100);
    sheenY.set(py * 100);
    rawOpacity.set(1);
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
    rawOpacity.set(0);
  };

  return (
    <div
      style={{ perspective: 980 }}
      className="h-full"
    >
      <motion.div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        className={`relative h-full will-change-transform ${className}`}
      >
        {children}
        {sheen ? (
          <motion.div
            aria-hidden="true"
            style={{
              opacity: sheenOpacity,
              background: sheenBackground,
            }}
            className="pointer-events-none absolute inset-0 rounded-[inherit] z-20"
          />
        ) : null}
      </motion.div>
    </div>
  );
};

export interface StaggerItemProps {
  index: number;
  children: React.ReactNode;
  className?: string;
  offsetY?: number;
}

/** آیتم ورود پلکانی با سقف تاخیر (فقط اولین ۸ آیتم تاخیر می‌گیرند) */
export const StaggerItem: React.FC<StaggerItemProps> = ({
  index,
  children,
  className = '',
  offsetY = 10,
}) => {
  const prefersReduced = useReducedMotion();
  const cappedIndex = Math.min(Math.max(0, index), TIMETO_STAGGER_MAX_ITEMS);
  const delay = index < TIMETO_STAGGER_MAX_ITEMS ? cappedIndex * TIMETO_STAGGER_STEP : 0;

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: offsetY }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay,
        ease: TIMETO_EASE_OUT,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export interface RouteTransitionShellProps {
  routeKey: string;
  children: React.ReactNode;
  className?: string;
}

/** گذار نرم و بی‌معطلی بین صفحات */
export const RouteTransitionShell: React.FC<RouteTransitionShellProps> = ({
  routeKey,
  children,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.22,
        ease: TIMETO_EASE_OUT,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export interface SmoothCollapsibleProps {
  isOpen: boolean;
  children: React.ReactNode;
  className?: string;
}

/** باز و بسته شدن نرم آکاردئون و بخش‌های تاشو بدون جهش */
export const SmoothCollapsible: React.FC<SmoothCollapsibleProps> = ({
  isOpen,
  children,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return isOpen ? <div className={className}>{children}</div> : null;
  }

  return (
    <AnimatePresence initial={false}>
      {isOpen ? (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.22, ease: TIMETO_EASE_OUT }}
          style={{ overflow: 'hidden' }}
          className={className}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};

export interface GpuProgressBarProps {
  percent: number;
  className?: string;
  trackClassName?: string;
  fillClassName?: string;
  ariaLabel?: string;
  valueNow?: number;
  valueMin?: number;
  valueMax?: number;
}

/** نوار پیشرفت GPU-only با scaleX از راست به چپ (هماهنگ با RTL بدون بازچیدمان مرورگر) */
export const GpuProgressBar: React.FC<GpuProgressBarProps> = ({
  percent,
  className = '',
  trackClassName = 'h-1.5 rounded-full bg-white/15',
  fillClassName = 'bg-[#00E5FF]',
  ariaLabel,
  valueNow,
  valueMin = 0,
  valueMax = 100,
}) => {
  const prefersReduced = useReducedMotion();
  const clampedScale = useMemo(
    () => Math.min(1, Math.max(0, (Number.isFinite(percent) ? percent : 0) / 100)),
    [percent]
  );

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={valueNow ?? Math.round(clampedScale * 100)}
      aria-valuemin={valueMin}
      aria-valuemax={valueMax}
      className={`w-full overflow-hidden ${trackClassName} ${className}`}
    >
      <motion.div
        initial={prefersReduced ? false : { scaleX: 0 }}
        animate={{ scaleX: clampedScale }}
        transition={
          prefersReduced
            ? { duration: 0 }
            : { duration: 0.55, ease: TIMETO_EASE_OUT }
        }
        style={{ transformOrigin: 'right center' }}
        className={`h-full w-full rounded-full will-change-transform ${fillClassName}`}
      />
    </div>
  );
};

export interface SlidingIndicatorPillProps {
  layoutGroupId?: string;
  className?: string;
}

/** هوک کمکی برای تولید شناسه یکتای تب‌ها بدون تداخل در صفحات چندگروهی */
export function useSlidingTabId(prefix = 'timeto-tab-indicator'): string {
  const id = useId();
  return `${prefix}-${id.replace(/:/g, '')}`;
}

export const SlidingIndicatorPill: React.FC<SlidingIndicatorPillProps> = ({
  layoutGroupId,
  className = '',
}) => (
  <motion.span
    layoutId={layoutGroupId}
    transition={TIMETO_SPRING_INDICATOR}
    aria-hidden="true"
    className={`pointer-events-none absolute inset-0 rounded-[inherit] ${className}`}
  />
);
