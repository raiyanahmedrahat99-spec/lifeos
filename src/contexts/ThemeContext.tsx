import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import type { ThemeMode } from '../types';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('dark');
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', '#080D18');
    }
    try {
      localStorage.setItem('app_theme', 'dark');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: 'dark',
      setTheme: () => {},
      toggleTheme: () => {},
    }),
    [],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
