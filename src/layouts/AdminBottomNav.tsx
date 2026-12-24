import { CalendarDays, CalendarRange, LayoutDashboard, PieChart, Settings } from 'lucide-react';
import type { AppRoute } from '../types';

interface AdminBottomNavProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const ITEMS: Array<{ route: AppRoute; label: string; icon: typeof LayoutDashboard }> = [
  { route: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { route: '/admin/reports/daily', label: 'Daily', icon: CalendarDays },
  { route: '/admin/reports/weekly', label: 'Weekly', icon: CalendarRange },
  { route: '/admin/analytics', label: 'Analytics', icon: PieChart },
  { route: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminBottomNav({ currentRoute, onNavigate }: AdminBottomNavProps) {
  return (
    <nav
      aria-label="Administrator navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-50 w-full max-w-[430px] border-t border-[var(--border-subtle)] pb-safe"
      style={{
        backgroundColor: 'var(--nav-bg)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      <div className="grid grid-cols-5 items-center h-[64px] px-1">
        {ITEMS.map(({ route, label, icon: Icon }) => {
          const active = currentRoute === route;
          return (
            <button
              key={route}
              type="button"
              onClick={() => onNavigate(route)}
              aria-current={active ? 'page' : undefined}
              className="min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors"
              style={{ color: active ? 'var(--accent-secondary)' : 'var(--text-muted)' }}
            >
              <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.25 : 1.75} />
              <span className="text-[10.5px] font-medium whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
