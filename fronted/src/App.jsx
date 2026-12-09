import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/common/ErrorBoundary';
import {
  GuestOnlyRoute,
  HomeLandingRoute,
  PermissionProtectedRoute,
  ProtectedRoute,
} from './components/common/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import { HybridShell } from './components/layout/PublicShell';
import LoadingScreen from './components/brand/LoadingScreen';
import Preloader from './components/brand/Preloader';
import { AuthProvider } from './context/AuthContext';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { BootContext } from './context/bootHook';
import { CookieConsentProvider } from './context/CookieConsentContext';
import { useCookieConsent } from './context/cookieConsentHook';
import { useAuth } from './context/hooks';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import CookieConsentManager from './components/privacy/CookieConsentManager';
import { RouteTitleUpdater } from './hooks/useDocumentTitle';

const HomePage = lazy(() => import('./pages/HomePage'));
const AuthSlider = lazy(() => import('./components/auth/AuthSlider'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'));
const AuthCallbackPage = lazy(() => import('./pages/auth/AuthCallbackPage'));
const ResendVerificationPage = lazy(() => import('./pages/auth/ResendVerificationPage'));
const TwoFactorVerifyPage = lazy(() => import('./pages/auth/TwoFactorVerifyPage'));
const AccountRecoveryPage = lazy(() => import('./pages/auth/AccountRecoveryPage'));

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const NetproAiPage = lazy(() => import('./pages/NetproAiPage'));
const ProtocolsPage = lazy(() => import('./pages/ProtocolsPage'));
const ProtocolDetailPage = lazy(() => import('./pages/ProtocolDetailPage'));
const LanguagesPage = lazy(() => import('./pages/LanguagesPage'));
const TechnologiesPage = lazy(() => import('./pages/TechnologiesPage'));
const ToolsPage = lazy(() => import('./pages/ToolsPage'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const ExamsPage = lazy(() => import('./pages/ExamsPage'));
const BookmarksPage = lazy(() => import('./pages/BookmarksPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const ProfileSettingsPage = lazy(() => import('./pages/ProfileSettingsPage'));
const SecuritySettingsPage = lazy(() => import('./pages/SecuritySettingsPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const TopologySimulatorPage = lazy(() => import('./pages/simulators/TopologySimulatorPage'));
const ProtocolSimulatorsPage = lazy(() => import('./pages/simulators/ProtocolSimulatorsPage'));
const PacketInspectorPage = lazy(() => import('./pages/PacketInspectorPage'));
const ApiPlaygroundPage = lazy(() => import('./pages/ApiPlaygroundPage'));
const WebDevLabPage = lazy(() => import('./pages/WebDevLabPage'));
const NotFoundPage = lazy(() => import('./pages/errors/NotFoundPage'));
const ForbiddenPage = lazy(() => import('./pages/errors/ForbiddenPage'));
const CookiePolicyPage = lazy(() => import('./pages/CookiePolicyPage'));
const ControlCenterLoginPage = lazy(() => import('./pages/controlCenter/ControlCenterLoginPage'));
const ControlCenterPortal = lazy(() => import('./pages/controlCenter/ControlCenterPortal'));
const BitcoinOverviewPage = lazy(() => import('./pages/bitcoin/BitcoinOverviewPage'));
const BitcoinLessonDetailPage = lazy(() => import('./pages/bitcoin/BitcoinLessonDetailPage'));
const BitcoinAlgorithmLabsPage = lazy(() => import('./pages/bitcoin/BitcoinAlgorithmLabsPage'));
const Bitcoin3DAlgorithmLabPage = lazy(() => import('./pages/bitcoin/Bitcoin3DAlgorithmLabPage'));

const ADMIN_BASE = (import.meta.env.VITE_ADMIN_BASE_PATH || '/control-center').replace(/\/+$/, '');

function BootAwareSuspenseFallback({ isBooting, onSuspendingChange }) {
  useEffect(() => {
    if (!isBooting) return undefined;
    onSuspendingChange(true);
    return () => onSuspendingChange(false);
  }, [isBooting, onSuspendingChange]);

  if (isBooting) {
    return <div className="min-h-screen bg-[#080d1a]" aria-hidden="true" />;
  }

  return <LoadingScreen message="Loading module..." />;
}

function RouteSuspense({ isBooting, onSuspendingChange, children }) {
  return (
    <Suspense
      fallback={
        <BootAwareSuspenseFallback
          isBooting={isBooting}
          onSuspendingChange={onSuspendingChange}
        />
      }
    >
      {children}
    </Suspense>
  );
}

function AppRuntime() {
  const { loading: authLoading } = useAuth();
  const { loading: consentLoading } = useCookieConsent();
  const [bootCompleted, setBootCompleted] = useState(false);
  const [routeSuspending, setRouteSuspending] = useState(false);

  const handlePreloadComplete = useCallback(() => {
    setBootCompleted(true);
  }, []);

  const bootContextValue = useMemo(
    () => ({ isPreloading: !bootCompleted }),
    [bootCompleted]
  );

  return (
    <BootContext.Provider value={bootContextValue}>
      {!bootCompleted && (
        <Preloader
          authReady={!authLoading}
          consentReady={!consentLoading}
          routeSuspending={routeSuspending}
          onComplete={handlePreloadComplete}
        />
      )}
      <BrowserRouter>
        <RouteTitleUpdater />
        <CookieConsentManager />
        <RouteSuspense
          isBooting={!bootCompleted}
          onSuspendingChange={setRouteSuspending}
        >
                <Routes>
                  {/* Guest-only authentication entry routes */}
                  <Route element={<GuestOnlyRoute />}>
                    <Route element={<AuthSlider />}>
                      <Route path="/login" element={null} />
                      <Route path="/register" element={null} />
                    </Route>
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/resend-verification" element={<ResendVerificationPage />} />
                    <Route path="/2fa-verify" element={<TwoFactorVerifyPage />} />
                    <Route path="/account-recovery" element={<AccountRecoveryPage />} />
                  </Route>

                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                  <Route path="/auth/callback" element={<AuthCallbackPage />} />
                  <Route path="/unauthorized" element={<ForbiddenPage />} />
                  <Route path="/cookie-policy" element={<CookiePolicyPage />} />

                  {/* Isolated Separate Admin Panel (Part 16) */}
                  <Route
                    path={`${ADMIN_BASE}/login`}
                    element={
                      <AdminAuthProvider>
                        <ControlCenterLoginPage basePath={ADMIN_BASE} />
                      </AdminAuthProvider>
                    }
                  />
                  <Route
                    path={`${ADMIN_BASE}/*`}
                    element={
                      <AdminAuthProvider>
                        <ControlCenterPortal basePath={ADMIN_BASE} />
                      </AdminAuthProvider>
                    }
                  />

                  {/* Hybrid Public/Authenticated Curriculum & Discovery Routes */}
                  <Route element={<HybridShell />}>
                    <Route
                      path="/"
                      element={
                        <HomeLandingRoute>
                          <HomePage />
                        </HomeLandingRoute>
                      }
                    />
                    <Route path="/protocols" element={<ProtocolsPage />} />
                    <Route path="/protocol-explorer" element={<Navigate to="/protocols" replace />} />
                    <Route path="/protocols/:slug" element={<ProtocolDetailPage />} />
                    <Route path="/simulators/topology" element={<TopologySimulatorPage />} />
                    <Route path="/topology-simulator" element={<Navigate to="/simulators/topology" replace />} />
                    <Route path="/simulators/protocols" element={<ProtocolSimulatorsPage />} />
                    <Route path="/protocol-simulators" element={<Navigate to="/simulators/protocols" replace />} />
                    <Route path="/packet-inspector" element={<PacketInspectorPage />} />
                    <Route path="/languages" element={<LanguagesPage />} />
                    <Route path="/technologies" element={<TechnologiesPage />} />
                    <Route path="/api-explorer" element={<Navigate to="/technologies" replace />} />
                    <Route path="/web-dev-lab" element={<WebDevLabPage />} />
                    <Route path="/tools" element={<ToolsPage />} />
                    <Route path="/projects" element={<ProjectsPage />} />
                    <Route path="/netpro-ai" element={<NetproAiPage />} />

                    {/* Bitcoin Dedicated Full Pages inside same HybridShell as Simulators */}
                    <Route path="/bitcoin" element={<BitcoinOverviewPage />} />
                    <Route path="/bitcoin/lessons" element={<BitcoinOverviewPage />} />
                    <Route path="/bitcoin/lessons/:lessonId" element={<BitcoinLessonDetailPage />} />
                    <Route path="/bitcoin/algorithms" element={<Bitcoin3DAlgorithmLabPage />} />
                    <Route path="/bitcoin/algorithms/:algoSlug" element={<Bitcoin3DAlgorithmLabPage />} />
                    <Route path="/bitcoin/hash-lab" element={<Bitcoin3DAlgorithmLabPage />} />
                    <Route path="/bitcoin/utxo-lab" element={<Bitcoin3DAlgorithmLabPage />} />
                    <Route path="/bitcoin/transaction-lab" element={<Bitcoin3DAlgorithmLabPage />} />
                    <Route path="/bitcoin/mining-lab" element={<Bitcoin3DAlgorithmLabPage />} />
                    <Route path="/bitcoin/block-explorer" element={<Bitcoin3DAlgorithmLabPage />} />
                    <Route path="/bitcoin/simulator" element={<BitcoinAlgorithmLabsPage />} />
                    <Route path="/bitcoin/mempool" element={<BitcoinAlgorithmLabsPage />} />
                    <Route path="/bitcoin/final-lab" element={<BitcoinAlgorithmLabsPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>

                  {/* Strictly Authenticated Personal & Privileged Routes */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppShell />}>
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/api-playground" element={<ApiPlaygroundPage />} />
                      <Route path="/exams" element={<ExamsPage />} />
                      <Route path="/bookmarks" element={<BookmarksPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/profile" element={<ProfileSettingsPage />} />
                      <Route path="/account" element={<ProfileSettingsPage />} />
                      <Route path="/security-settings" element={<SecuritySettingsPage />} />
                      <Route path="/sessions" element={<SecuritySettingsPage />} />
                      <Route path="/403" element={<ForbiddenPage />} />

                      <Route
                        element={
                          <PermissionProtectedRoute
                            permissions={['admin.dashboard.view', 'users.view', 'roles.view', 'audit.view']}
                          />
                        }
                      >
                        <Route path="/admin" element={<AdminPage />} />
                      </Route>
                    </Route>
                  </Route>
                </Routes>
              </RouteSuspense>
            </BrowserRouter>
    </BootContext.Provider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CookieConsentProvider>
              <AppRuntime />
            </CookieConsentProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
