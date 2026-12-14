import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useCustomerTheme } from '../../utils/customerTheme';

export interface ThemeToggleIconButtonProps {
  className?: string;
  testId?: string;
}

/**
 * دکمه آیکونی تک‌کلیکی برای جابه‌جایی مستقیم بین تم روشن و تیره
 * جهت استفاده اختصاصی در نوار بالای حساب کاربری مشتری و تنظیمات صاحب کسب‌وکار
 */
export const ThemeToggleIconButton: React.FC<ThemeToggleIconButtonProps> = ({
  className = '',
  testId = 'theme-toggle-icon-btn',
}) => {
  const { theme, setTheme } = useCustomerTheme();
  const isDark = theme === 'dark';

  const handleToggle = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      data-testid={testId}
      aria-pressed={isDark}
      aria-label={isDark ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
      title={isDark ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
      className={`w-9 h-9 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
        isDark
          ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700 hover:text-amber-200'
          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#0057FF] hover:border-[#BFDBFE]'
      } ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4" strokeWidth={2.2} />
      ) : (
        <Moon className="w-4 h-4" strokeWidth={2.2} />
      )}
    </button>
  );
};
