import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { TIMETO_EASE_OUT } from './MotionPrimitives';

export interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  optionalLabel?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  id,
  label,
  hint,
  error,
  required = false,
  optionalLabel,
  children,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs sm:text-sm font-semibold text-[#1E1B2E]"
        >
          {label}
          {required ? (
            <span className="text-[#8B5CF6] mr-1" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
        {optionalLabel ? (
          <span className="text-[11px] text-[#6B6480]">{optionalLabel}</span>
        ) : null}
      </div>
      {children}
      <AnimatePresence mode="wait" initial={false}>
        {error ? (
          <motion.p
            key="error"
            role="alert"
            initial={prefersReduced ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -2 }}
            transition={{ duration: 0.18, ease: TIMETO_EASE_OUT }}
            className="text-xs font-medium text-[#EF4444]"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <motion.p
            key="hint"
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16, ease: TIMETO_EASE_OUT }}
            className="text-xs text-[#6B6480] leading-relaxed"
          >
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
