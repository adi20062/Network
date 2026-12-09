import { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import Footer from './Footer';
import FloatingNetproAi from '../ai/FloatingNetproAi';
import { RouteContentSkeleton } from '../ui/Skeleton';

export default function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary)] np-bg-grid text-[var(--text-primary)]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar onOpenSidebar={() => setSidebarOpen(true)} />
        <main id="main-content" key={location.pathname} className="np-page-enter mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          <Suspense fallback={<RouteContentSkeleton pathname={location.pathname} />}>
            <Outlet />
          </Suspense>
        </main>
        <Footer />
      </div>
      <FloatingNetproAi />
    </div>
  );
}
