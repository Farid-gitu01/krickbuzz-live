import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header.jsx';
import { Sidebar } from './Sidebar.jsx';

const ROUTE_TITLES = {
  '/': 'Home Dashboard',
  '/live-matches': 'Live Matches',
  '/my-matches': 'My Matches',
  '/fixtures': 'Fixtures',
  '/leaderboard': 'Leaderboard',
  '/predictions': 'Predictions',
  '/ask-match': 'Ask the Match',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/admin': 'Admin Console',
};

export function MainLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const pageTitle = location.pathname.startsWith('/matches/')
    ? 'Live Match Centre'
    : ROUTE_TITLES[location.pathname] || 'Krikbuzz Live';

  return (
    <div className="kb-ambient-header flex min-h-screen w-full text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-indigo-royal focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          pageTitle={pageTitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:py-6"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
