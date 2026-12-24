import { BarChart3, Home, ListChecks, Plus, User } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import type { AppRoute } from '../types';

interface UserBottomNavProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function UserBottomNav({ currentRoute, onNavigate }: UserBottomNavProps) {
  const { openQuickAdd } = useData();
  const isHome = currentRoute === '/user/dashboard';
  const isActivities =
    currentRoute === '/user/activity' ||
    currentRoute === '/user/history' ||
    currentRoute === '/user/calendar';
  const isInsights = currentRoute === '/user/insights';
  const isProfile = currentRoute === '/user/profile';

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-50 w-full max-w-[430px] border-t border-[var(--border-subtle)] pb-safe"
      style={{
        backgroundColor: 'var(--nav-bg)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      <div className="grid grid-cols-5 items-center h-[64px] px-1.5">
        <button
          type="button"
          onClick={() => onNavigate('/user/dashboard')}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors"
          style={{ color: isHome ? 'var(--accent-primary)' : 'var(--text-muted)' }}
          aria-current={isHome ? 'page' : undefined}
        >
          <Home className="w-[20px] h-[20px]" strokeWidth={isHome ? 2.25 : 1.75} />
          <span className="text-[10.5px] font-medium whitespace-nowrap">Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/user/activity')}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors"
          style={{ color: isActivities ? 'var(--accent-primary)' : 'var(--text-muted)' }}
          aria-current={isActivities ? 'page' : undefined}
        >
          <ListChecks className="w-[20px] h-[20px]" strokeWidth={isActivities ? 2.25 : 1.75} />
          <span className="text-[10.5px] font-medium whitespace-nowrap">Activities</span>
        </button>

        {/* Center Quick Add Activity */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => openQuickAdd()}
            aria-label="Log activity"
            className="w-[46px] h-[46px] -mt-3 rounded-2xl text-white flex items-center justify-center active:scale-95 transition-transform"
            style={{
              background: 'linear-gradient(135deg, #4D8DFF 0%, #3472EE 100%)',
              boxShadow: '0 8px 20px rgba(77, 141, 255, 0.38)',
            }}
          >
            <Plus className="w-[22px] h-[22px]" strokeWidth={2.4} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/user/insights')}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors"
          style={{ color: isInsights ? 'var(--accent-primary)' : 'var(--text-muted)' }}
          aria-current={isInsights ? 'page' : undefined}
        >
          <BarChart3 className="w-[20px] h-[20px]" strokeWidth={isInsights ? 2.25 : 1.75} />
          <span className="text-[10.5px] font-medium whitespace-nowrap">Insights</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/user/profile')}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors"
          style={{ color: isProfile ? 'var(--accent-primary)' : 'var(--text-muted)' }}
          aria-current={isProfile ? 'page' : undefined}
        >
          <User className="w-[20px] h-[20px]" strokeWidth={isProfile ? 2.25 : 1.75} />
          <span className="text-[10.5px] font-medium whitespace-nowrap">Profile</span>
        </button>
      </div>
    </nav>
  );
}
