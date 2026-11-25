import { lazy, Suspense, useEffect, useMemo } from 'react';
import {
  BrowserRouter,
  HashRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation
} from 'react-router-dom';
import {
  BookOpen,
  Brain,
  Gamepad2,
  Home as HomeIcon,
  Settings as SettingsIcon,
  Sparkles,
  Trophy
} from 'lucide-react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { QuranProvider, useQuran } from '@/context/QuranContext';
import { ReminderProvider } from '@/context/ReminderContext';
import { ReminderBanner } from '@/components/ReminderBanner';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { isNativePlatform } from '@/lib/platform';

const Home = lazy(() => import('@/pages/Home'));
const Reader = lazy(() => import('@/pages/Reader'));
const Memorize = lazy(() => import('@/pages/Memorize'));
const Azkar = lazy(() => import('@/pages/Azkar'));
const Challenges = lazy(() => import('@/pages/Challenges'));
const Kids = lazy(() => import('@/pages/Kids'));
const Settings = lazy(() => import('@/pages/Settings'));
const AuthPage = lazy(() => import('@/pages/Auth'));

function Navigation() {
  const { darkMode } = useQuran();
  const navItems = useMemo(
    () => [
      { path: '/', icon: HomeIcon, label: 'الرئيسية', mobileLabel: 'رئيسية', end: true },
      { path: '/reader', icon: BookOpen, label: 'القراءة', mobileLabel: 'قراءة' },
      { path: '/memorize', icon: Brain, label: 'التحفيظ', mobileLabel: 'تحفيظ' },
      { path: '/azkar', icon: Sparkles, label: 'الأذكار', mobileLabel: 'أذكار' },
      { path: '/challenges', icon: Trophy, label: 'التحديات', mobileLabel: 'تحديات' },
      { path: '/kids', icon: Gamepad2, label: 'الأطفال', mobileLabel: 'أطفال' },
      { path: '/settings', icon: SettingsIcon, label: 'الإعدادات', mobileLabel: 'إعدادات' }
    ],
    []
  );

  return (
    <nav
      aria-label="التنقل الرئيسي"
      className={`fixed bottom-0 left-0 right-0 z-50 border-t ${
        darkMode
          ? 'border-slate-700 bg-slate-900'
          : 'border-amber-200 bg-[#fff8eb] shadow-[0_-8px_20px_rgba(127,93,22,0.08)]'
      }`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto max-w-7xl px-1.5 sm:px-2">
        <div className="grid grid-cols-7 gap-0.5 py-1 sm:py-2">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              className={({ isActive }) =>
                `w-full rounded-xl px-1 py-1.5 sm:py-2 transition-colors flex flex-col items-center justify-center gap-1 ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/25'
                    : darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-500 hover:text-slate-700'
                }`
              }
            >
              <item.icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
              <span className="whitespace-nowrap text-[9px] leading-none sm:text-xs">
                <span className="sm:hidden">{item.mobileLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </span>
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  );
}

function RouteLoading({ darkMode }: { darkMode: boolean }) {
  return (
    <div className="flex items-center justify-center py-16">
      <div
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${
          darkMode
            ? 'border-slate-700 bg-slate-800 text-slate-200'
            : 'border-emerald-100 bg-white text-slate-600'
        }`}
      >
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
        جاري تحميل الصفحة...
      </div>
    </div>
  );
}

function RequireAuth() {
  const { isAuthenticated, authReady } = useAuth();
  if (!authReady) {
    return <RouteLoading darkMode={false} />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return <Outlet />;
}

function AuthEntryRoute() {
  const { isAuthenticated, authReady } = useAuth();
  if (!authReady) {
    return <RouteLoading darkMode={false} />;
  }
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <AuthPage />;
}

function AppContent() {
  const { darkMode } = useQuran();
  const { isAuthenticated, authReady, continueAsGuest } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (!authReady || isAuthenticated) {
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.get('autostart') === '1') {
      continueAsGuest();
    }
  }, [authReady, continueAsGuest, isAuthenticated, location.search]);

  const isAuthRoute = location.pathname === '/auth';
  const showNavigation = !isAuthRoute && isAuthenticated;

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-[100dvh] overflow-x-hidden spiritual-page-bg">
        <Suspense fallback={<RouteLoading darkMode={darkMode} />}>
          <Routes>
            <Route path="/auth" element={<AuthEntryRoute />} />
            <Route element={<RequireAuth />}>
              <Route path="/" element={<Home />} />
              <Route path="/reader" element={<Reader />} />
              <Route path="/memorize" element={<Memorize />} />
              <Route path="/azkar" element={<Azkar />} />
              <Route path="/challenges" element={<Challenges />} />
              <Route path="/kids" element={<Kids />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <ReminderBanner />
        <OfflineIndicator />
        {showNavigation && <Navigation />}
      </div>
    </div>
  );
}

function AppWithProviders() {
  const { storageScope, storageVersion } = useAuth();
  const RouterComponent = isNativePlatform() ? HashRouter : BrowserRouter;

  return (
    <QuranProvider key={`${storageScope}:${storageVersion}`}>
      <RouterComponent>
        <ReminderProvider>
          <AppContent />
        </ReminderProvider>
      </RouterComponent>
    </QuranProvider>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppWithProviders />
    </AuthProvider>
  );
}

export default App;
