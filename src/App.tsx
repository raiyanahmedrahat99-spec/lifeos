import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DataProvider, useData } from './contexts/DataContext';
import { useRouter } from './hooks/useRouter';
import { LoginPage } from './pages/LoginPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { UserActivityPage } from './pages/UserActivityPage';
import { HistoryPage } from './pages/HistoryPage';
import { CalendarPage } from './pages/CalendarPage';
import { InsightsPage } from './pages/InsightsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminDailyReportPage } from './pages/admin/AdminDailyReportPage';
import { AdminWeeklyReportPage } from './pages/admin/AdminWeeklyReportPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { BottomSheet } from './components/BottomSheet';
import { ActivityForm } from './components/ActivityForm';
import {
  WelcomeIntro,
  consumeNewAccountWelcomePending,
  hasLoggedInBefore,
  markHasLoggedInBefore,
} from './components/WelcomeIntro';

function AppRoutes() {
  const { authReady, user, profile, role, emailVerified } = useAuth();
  const {
    allCategories,
    activities,
    addActivity,
    quickAddOpen,
    quickAddDate,
    closeQuickAdd,
  } = useData();
  const { route, navigate } = useRouter();
  const { showToast } = useToast();
  const [introDone, setIntroDone] = useState(false);
  const [introMode] = useState<'single' | 'onboarding'>(() =>
    hasLoggedInBefore() ? 'single' : 'onboarding',
  );
  const [postSignupOnboarding, setPostSignupOnboarding] = useState(false);
  const handleIntroComplete = useCallback(() => setIntroDone(true), []);

  useEffect(() => {
    if ((role === 'user' && emailVerified) || role === 'admin') {
      markHasLoggedInBefore();
    }
    if (role === 'user' && emailVerified && consumeNewAccountWelcomePending()) {
      setPostSignupOnboarding(true);
    }
  }, [role, emailVerified]);

  const isAdminLoginRoute = route === '/admin' || route === '/admin/login';

  // Strict route protection separating public User app and Admin Panel
  useEffect(() => {
    if (!authReady) return;

    if (!role) {
      if (route.startsWith('/admin') && !isAdminLoginRoute) {
        navigate('/admin/login', { replace: true });
      } else if (!isAdminLoginRoute && route !== '/login') {
        navigate('/login', { replace: true });
      }
      return;
    }

    const isAdminRoute = route.startsWith('/admin');
    const isUserRoute = route.startsWith('/user');

    if (route === '/login' || isAdminLoginRoute) {
      navigate(role === 'admin' ? '/admin/dashboard' : '/user/dashboard', { replace: true });
      return;
    }

    if (role === 'user' && (isAdminRoute || route === '/user/add-activity')) {
      navigate('/user/dashboard', { replace: true });
      return;
    }

    if (role === 'admin' && isUserRoute) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [authReady, user, role, route, isAdminLoginRoute, navigate]);

  if (!authReady) {
    return (
      <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[var(--bg-shell-outer)]">
        <div className="w-full max-w-[430px] min-h-[100dvh] bg-[var(--bg-primary)] flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-2xl border-2 border-[var(--border-subtle)] border-t-[var(--accent-primary)] animate-spin" />
          <p className="text-[13px] text-[var(--text-secondary)]">Loading...</p>
        </div>
      </div>
    );
  }

  // Skip public splash animation on dedicated Admin Panel login URL
  if (!role && !isAdminLoginRoute && !introDone) {
    return (
      <AnimatePresence mode="wait">
        <WelcomeIntro mode={introMode} onComplete={handleIntroComplete} />
      </AnimatePresence>
    );
  }

  // Mandatory email verification gate for all newly registered multi-user accounts
  if (role === 'user' && !emailVerified) {
    return <VerifyEmailPage onNavigate={navigate} />;
  }

  // Show the 3-page animated welcome once right after a brand-new user verifies their account
  if (role === 'user' && emailVerified && postSignupOnboarding) {
    return (
      <AnimatePresence mode="wait">
        <WelcomeIntro
          mode="onboarding"
          userName={profile?.displayName?.trim() || undefined}
          onComplete={() => setPostSignupOnboarding(false)}
        />
      </AnimatePresence>
    );
  }

  const renderScreen = () => {
    if (!role) {
      return isAdminLoginRoute ? (
        <AdminLoginPage onNavigate={navigate} />
      ) : (
        <LoginPage onNavigate={navigate} />
      );
    }

    if (route === '/login' || isAdminLoginRoute) {
      return role === 'admin' ? (
        <AdminLoginPage onNavigate={navigate} />
      ) : (
        <LoginPage onNavigate={navigate} />
      );
    }

    if (role === 'admin') {
      switch (route) {
        case '/admin/users':
          return <AdminUsersPage currentRoute={route} onNavigate={navigate} />;
        case '/admin/reports/daily':
          return <AdminDailyReportPage currentRoute={route} onNavigate={navigate} />;
        case '/admin/reports/weekly':
          return <AdminWeeklyReportPage currentRoute={route} onNavigate={navigate} />;
        case '/admin/analytics':
          return <AdminAnalyticsPage currentRoute={route} onNavigate={navigate} />;
        case '/admin/settings':
          return <AdminSettingsPage currentRoute={route} onNavigate={navigate} />;
        case '/admin/dashboard':
        default:
          return <AdminDashboardPage currentRoute="/admin/dashboard" onNavigate={navigate} />;
      }
    }

    switch (route) {
      case '/user/activity':
        return (
          <UserActivityPage
            currentRoute={route}
            onNavigate={navigate}
          />
        );
      case '/user/history':
        return (
          <HistoryPage
            currentRoute={route}
            onNavigate={navigate}
          />
        );
      case '/user/calendar':
        return (
          <CalendarPage
            currentRoute={route}
            onNavigate={navigate}
          />
        );
      case '/user/insights':
        return (
          <InsightsPage
            currentRoute={route}
            onNavigate={navigate}
          />
        );
      case '/user/profile':
        return (
          <ProfilePage
            currentRoute={route}
            onNavigate={navigate}
          />
        );
      case '/user/dashboard':
      default:
        return (
          <UserDashboardPage
            currentRoute="/user/dashboard"
            onNavigate={navigate}
          />
        );
    }
  };

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={route}
          initial={{ opacity: 0.92 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0.92 }}
          transition={{ duration: 0.14 }}
        >
          {renderScreen()}
        </motion.div>
      </AnimatePresence>

      {/* Global Quick Add Bottom Sheet — Users only (Admin is review & control only) */}
      {role === 'user' && (
        <BottomSheet
          open={quickAddOpen}
          onClose={closeQuickAdd}
          title="Log activity"
          subtitle="Select a category and record your time"
        >
          <ActivityForm
            categories={allCategories}
            existingActivities={activities}
            defaultDate={quickAddDate}
            onSubmit={async (input) => {
              await addActivity(input);
              showToast('Activity submitted.', 'success');
              closeQuickAdd();
            }}
            onCancel={closeQuickAdd}
          />
        </BottomSheet>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <DataProvider>
                <AppRoutes />
              </DataProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
