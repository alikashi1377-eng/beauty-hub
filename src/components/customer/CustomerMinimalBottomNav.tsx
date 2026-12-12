import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { CalendarCheck, LayoutGrid, User } from 'lucide-react';
import { useCustomerTheme } from '../../utils/customerTheme';

export const CustomerMinimalBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  useCustomerTheme();

  const isAccountSection =
    pathname.startsWith('/me/profile') ||
    pathname.startsWith('/me/wallet') ||
    pathname.startsWith('/me/transactions') ||
    pathname.startsWith('/me/referral') ||
    pathname.startsWith('/me/favorites') ||
    pathname.startsWith('/me/rewards');

  const isDashboardSection =
    pathname === '/me' || pathname.startsWith('/me/book');

  const isBookingsSection = pathname.startsWith('/me/appointments');

  const navItems = [
    {
      to: '/me/appointments',
      label: 'رزروهای قبلی',
      icon: CalendarCheck,
      isActive: isBookingsSection,
      testId: 'customer-nav-bookings',
    },
    {
      to: '/me',
      label: 'داشبورد',
      icon: LayoutGrid,
      isActive: isDashboardSection,
      testId: 'customer-nav-dashboard',
    },
    {
      to: '/me/profile',
      label: 'حساب کاربری',
      icon: User,
      isActive: isAccountSection,
      testId: 'customer-nav-profile',
    },
  ];

  return (
    <nav
      aria-label="منوی پایین حساب مشتری"
      data-testid="customer-minimal-bottom-nav"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[340px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-full border border-[#E6EDF7] dark:border-slate-800 shadow-[0_14px_38px_-10px_rgba(6,17,56,0.16)] p-1.5 transition-colors"
    >
      <div className="grid grid-cols-3 gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              data-testid={item.testId}
              className={() =>
                `flex flex-col items-center justify-center gap-0.5 py-2 px-2 rounded-full transition-colors whitespace-nowrap ${
                  item.isActive
                    ? 'bg-[#EEF3FA] dark:bg-slate-800 text-[#061138] dark:text-white font-extrabold'
                    : 'text-[#94A3B8] dark:text-slate-400 hover:text-[#475569] dark:hover:text-slate-200 font-semibold'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={2.1} />
              <span className="text-[10.5px] leading-tight">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
