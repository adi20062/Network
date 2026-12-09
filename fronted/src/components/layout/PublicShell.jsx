import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/hooks';
import AppShell from './AppShell';
import PublicNavbar from './PublicNavbar';
import Footer from './Footer';
import FloatingNetproAi from '../ai/FloatingNetproAi';
import { RouteContentSkeleton } from '../ui/Skeleton';

export function PublicShell({ children = null }) {
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-primary)] np-bg-grid text-[var(--text-primary)]">
      <PublicNavbar />
      <main id="main-content" key={location.pathname} className="np-page-enter mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <Suspense fallback={<RouteContentSkeleton pathname={location.pathname} />}>
          {children || <Outlet />}
        </Suspense>
      </main>
      <Footer />
      <FloatingNetproAi />
    </div>
  );
}

/**
 * Renders full Sidebar AppShell for authenticated users and crisp PublicShell for guests.
 */
export function HybridShell() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <AppShell /> : <PublicShell />;
}
