import { useCallback, useEffect, useState } from 'react';
import type { AppRoute } from '../types';

const VALID_ROUTES = new Set<string>([
  '/login',
  '/admin',
  '/admin/login',
  '/user/dashboard',
  '/user/activity',
  '/user/add-activity',
  '/user/history',
  '/user/calendar',
  '/user/insights',
  '/user/profile',
  '/admin/dashboard',
  '/admin/users',
  '/admin/reports/daily',
  '/admin/reports/weekly',
  '/admin/analytics',
  '/admin/settings',
]);

function normalizePath(pathname: string): AppRoute {
  const trimmed = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (trimmed === '/admin') {
    return '/admin/login';
  }
  if (VALID_ROUTES.has(trimmed)) {
    return trimmed as AppRoute;
  }
  return '/login';
}

export function useRouter() {
  const [route, setRoute] = useState<AppRoute>(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute, options?: { replace?: boolean }) => {
    const normalized = normalizePath(nextRoute);
    if (window.location.pathname !== normalized) {
      if (options?.replace) {
        window.history.replaceState({}, '', normalized);
      } else {
        window.history.pushState({}, '', normalized);
      }
    }
    setRoute(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return { route, navigate };
}
