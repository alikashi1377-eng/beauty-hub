import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { TIMETO_EASE_OUT, TIMETO_SPRING_PRESS } from './MotionPrimitives';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  isLoading?: boolean;
  isSuccess?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  isLoading = false,
  isSuccess = false,
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}) => {
  const prefersReduced = useReducedMotion();
  const isDisabled = Boolean(disabled || isLoading);

  const baseStyles =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-full transition-[background-color,border-color,color,box-shadow,opacity] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0057FF] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer select-none';

  const variantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#0057FF] text-white hover:bg-[#0044CC] border border-[#0044CC] shadow-[0_6px_18px_-4px_rgba(0,87,255,0.42)] hover:shadow-[0_10px_24px_-4px_rgba(0,68,204,0.52)]',
    accent:
      'bg-gradient-to-r from-[#0057FF] to-[#00C6FF] text-white hover:opacity-95 border border-transparent shadow-[0_6px_18px_-4px_rgba(0,198,255,0.45)]',
    secondary:
      'bg-[#E0ECFF] text-[#0057FF] hover:bg-[#CCE0FF] border border-[#93C5FD] font-bold',
    outline:
      'border border-[#CBD5E1] bg-white text-[#061138] hover:bg-[#F3F6FC] hover:border-[#0057FF] hover:text-[#0057FF]',
    ghost:
      'bg-transparent text-[#334155] hover:bg-[#E0ECFF]/70 hover:text-[#061138] border border-transparent',
    danger:
      'bg-[#EF4444] text-white hover:bg-[#DC2626] border border-transparent shadow-[0_6px_16px_-4px_rgba(239,68,68,0.32)]',
  };

  const sizeStyles: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-4 py-1.5 text-xs min-h-[36px]',
    md: 'px-5 py-2 text-xs sm:text-sm min-h-[42px]',
    lg: 'px-6.5 py-2.5 text-sm sm:text-base min-h-[48px]',
  };

  const motionProps = props as Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'
  >;

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      whileTap={prefersReduced || isDisabled ? undefined : { scale: 0.972 }}
      whileHover={
        prefersReduced || isDisabled || variant === 'ghost'
          ? undefined
          : { y: -0.75 }
      }
      transition={TIMETO_SPRING_PRESS}
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...motionProps}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {isLoading ? (
          <motion.span
            key="loading"
            initial={prefersReduced ? false : { opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.16, ease: TIMETO_EASE_OUT }}
            className="inline-flex items-center justify-center shrink-0"
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          </motion.span>
        ) : isSuccess ? (
          <motion.span
            key="success"
            initial={prefersReduced ? false : { opacity: 0, scale: 0.65 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.18, ease: TIMETO_EASE_OUT }}
            className="inline-flex items-center justify-center shrink-0"
          >
            <Check className="w-4 h-4 stroke-[2.75] shrink-0" />
          </motion.span>
        ) : null}
      </AnimatePresence>
      {children}
    </motion.button>
  );
};
