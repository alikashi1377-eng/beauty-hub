import { useCallback, useEffect, useState } from 'react';

export type CustomerThemeMode = 'light' | 'dark';

export const CUSTOMER_THEME_STORAGE_KEY = 'timeto_customer_theme_v1';
const CUSTOMER_THEME_EVENT = 'timeto-customer-theme-change';

export function readStoredCustomerTheme(): CustomerThemeMode {
  try {
    const raw = window.localStorage.getItem(CUSTOMER_THEME_STORAGE_KEY);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyCustomerThemeClass(theme: CustomerThemeMode): void {
  if (typeof document === 'undefined') return;
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

export function clearCustomerThemeClass(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.remove('dark');
}

export function useCustomerTheme() {
  const [theme, setThemeState] = useState<CustomerThemeMode>(() =>
    readStoredCustomerTheme()
  );

  const setTheme = useCallback((nextTheme: CustomerThemeMode) => {
    setThemeState(nextTheme);
    try {
      window.localStorage.setItem(CUSTOMER_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore storage errors
    }
    applyCustomerThemeClass(nextTheme);
    window.dispatchEvent(
      new CustomEvent<CustomerThemeMode>(CUSTOMER_THEME_EVENT, {
        detail: nextTheme,
      })
    );
  }, []);

  useEffect(() => {
    applyCustomerThemeClass(theme);

    const handleSync = (event: Event) => {
      const customEvt = event as CustomEvent<CustomerThemeMode>;
      if (customEvt.detail === 'dark' || customEvt.detail === 'light') {
        setThemeState(customEvt.detail);
        applyCustomerThemeClass(customEvt.detail);
      }
    };

    window.addEventListener(CUSTOMER_THEME_EVENT, handleSync);
    return () => {
      window.removeEventListener(CUSTOMER_THEME_EVENT, handleSync);
    };
  }, [theme]);

  return { theme, setTheme };
}
