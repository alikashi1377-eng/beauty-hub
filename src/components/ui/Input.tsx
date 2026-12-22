import React, { useEffect, useRef, useState } from 'react';

function useTransientErrorShake(hasError: boolean): boolean {
  const [isShaking, setIsShaking] = useState(false);
  const prevErrorRef = useRef(false);

  useEffect(() => {
    if (hasError && !prevErrorRef.current) {
      setIsShaking(true);
      const timer = window.setTimeout(() => setIsShaking(false), 300);
      prevErrorRef.current = hasError;
      return () => window.clearTimeout(timer);
    }
    prevErrorRef.current = hasError;
  }, [hasError]);

  return isShaking;
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ hasError = false, className = '', ...props }, ref) => {
    const isShaking = useTransientErrorShake(hasError);

    return (
      <input
        ref={ref}
        className={`w-full font-sans font-normal rounded-2xl border px-4 py-2.5 text-sm text-[#1E1B2E] dark:text-slate-100 bg-white dark:bg-slate-950 placeholder:text-[#6B6480]/75 dark:placeholder:text-slate-500 transition-[border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] focus:outline-none focus:ring-2 min-h-[44px] ${
          hasError
            ? `border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/15 ${
                isShaking ? 'animate-timeto-error-shake' : ''
              }`
            : 'border-[#E6E0F5] dark:border-slate-700 hover:border-[#A78BFA] dark:hover:border-[#38BDF8] focus:border-[#8B5CF6] dark:focus:border-[#38BDF8] focus:ring-[#8B5CF6]/18 dark:focus:ring-[#38BDF8]/20'
        } ${className}`}
        {...props}
      />
    );
  }
);

Input.displayName = 'Input';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ hasError = false, className = '', rows = 3, ...props }, ref) => {
    const isShaking = useTransientErrorShake(hasError);

    return (
      <textarea
        ref={ref}
        rows={rows}
        className={`w-full font-sans font-normal rounded-2xl border px-4 py-2.5 text-sm text-[#1E1B2E] dark:text-slate-100 bg-white dark:bg-slate-950 placeholder:text-[#6B6480]/75 dark:placeholder:text-slate-500 transition-[border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] focus:outline-none focus:ring-2 ${
          hasError
            ? `border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/15 ${
                isShaking ? 'animate-timeto-error-shake' : ''
              }`
            : 'border-[#E6E0F5] dark:border-slate-700 hover:border-[#A78BFA] dark:hover:border-[#38BDF8] focus:border-[#8B5CF6] dark:focus:border-[#38BDF8] focus:ring-[#8B5CF6]/18 dark:focus:ring-[#38BDF8]/20'
        } ${className}`}
        {...props}
      />
    );
  }
);

Textarea.displayName = 'Textarea';
