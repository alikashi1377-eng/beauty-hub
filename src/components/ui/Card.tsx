import React from 'react';
import { TiltCardSurface } from './MotionPrimitives';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  id?: string;
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  variant?: 'default' | 'muted' | 'interactive' | 'dark';
  /** فعال‌سازی تیلت سه‌بعدی بسیار ظریف فقط روی دسکتاپ */
  tilt?: boolean;
}

export const Card: React.FC<CardProps> = ({
  id,
  children,
  className = '',
  padding = 'md',
  variant = 'default',
  tilt = false,
  ...rest
}) => {
  const paddingMap = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  };

  const hasCustomBg = /\bbg-\[|#061138|bg-slate-9|bg-indigo-9/.test(className);
  const resolvedVariant = hasCustomBg && variant === 'default' ? 'dark' : variant;

  const variantMap = {
    default:
      'bg-[#FFFFFF] dark:bg-slate-900 border-[#CBD5E1] dark:border-slate-800 text-[#061138] dark:text-slate-100 shadow-[0_4px_20px_-4px_rgba(6,17,56,0.06)]',
    muted:
      'bg-[#E8EFFA] dark:bg-slate-800/80 border-[#CBD5E1] dark:border-slate-700 text-[#061138] dark:text-slate-100',
    interactive:
      'bg-[#FFFFFF] dark:bg-slate-900 border-[#CBD5E1] dark:border-slate-800 text-[#061138] dark:text-slate-100 shadow-[0_6px_24px_-6px_rgba(6,17,56,0.08)] hover:border-[#0057FF] dark:hover:border-[#38BDF8] hover:shadow-[0_14px_34px_-8px_rgba(0,87,255,0.18)] hover:-translate-y-0.5 transition-[transform,border-color,box-shadow] duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)]',
    dark: 'bg-[#061138] border-[#1E293B] text-white shadow-[0_12px_32px_-8px_rgba(6,17,56,0.35)]',
  };

  const cardNode = (
    <div
      id={id}
      {...rest}
      className={`rounded-3xl border ${variantMap[resolvedVariant]} ${paddingMap[padding]} ${className}`}
    >
      {children}
    </div>
  );

  if (!tilt) {
    return cardNode;
  }

  return (
    <TiltCardSurface className="rounded-3xl" maxTiltDeg={3.2}>
      {cardNode}
    </TiltCardSurface>
  );
};
