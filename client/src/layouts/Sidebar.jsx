import {
  BarChart3,
  Calendar,
  Home,
  MessageSquareMore,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, NavLinkItem } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';

export const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  {
    to: '/live-matches',
    label: 'Live Matches',
    icon: PlayCircle,
    badge: <Badge variant="live">Live</Badge>,
  },
  { to: '/my-matches', label: 'My Matches', icon: Trophy },
  { to: '/fixtures', label: 'Fixtures', icon: Calendar },
  { to: '/leaderboard', label: 'Leaderboard', icon: BarChart3 },
  {
    to: '/predictions',
    label: 'Predictions',
    icon: MessageSquareMore,
    badge: <Badge variant="gold">New</Badge>,
  },
  { to: '/ask-match', label: 'Ask the Match', icon: Sparkles },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function BrandLogo({ collapsed }) {
  return (
    <Link
      to="/"
      className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'justify-center' : ''}`}
      aria-label="Krikbuzz Live Home"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECE9FD] text-indigo-royal">
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="19" cy="7" r="2.5" fill="#3926C8" />
          <path
            d="M15 11.5L19.5 13L22 18.5L18.5 26M15 11.5L11.5 16L14 21.5M11.5 16L6 23.5"
            stroke="#3926C8"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="11" r="2" fill="#F05A9D" />
        </svg>
      </span>
      {!collapsed ? (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-lg font-extrabold tracking-tight text-indigo-royal">
              Krikbuzz
            </span>
            <span className="kb-accent-gradient rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white">
              Live
            </span>
          </div>
          <p className="truncate text-[11px] font-medium text-ink-muted">Feel the Live Cricket</p>
        </div>
      ) : null}
    </Link>
  );
}

export function Sidebar({
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) {
  const { isAuthenticated, user } = useAuth();
  const isAdmin = isAuthenticated && user?.role === 'admin';

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between bg-white px-3.5 py-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-2 px-1">
          <BrandLogo collapsed={!isMobile && collapsed} />

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-xl p-1.5 text-ink-muted hover:bg-pearl hover:text-ink cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden rounded-xl p-1.5 text-silver hover:bg-pearl hover:text-indigo-royal lg:inline-flex cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <nav aria-label="Main navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLinkItem
              key={item.to}
              to={item.to}
              label={item.label}
              icon={item.icon}
              badge={item.badge}
              collapsed={!isMobile && collapsed}
              onClick={isMobile ? onCloseMobile : undefined}
            />
          ))}
          {isAdmin ? (
            <NavLinkItem
              to="/admin"
              label="Admin Console"
              icon={ShieldCheck}
              badge={<Badge variant="indigo">Admin</Badge>}
              collapsed={!isMobile && collapsed}
              onClick={isMobile ? onCloseMobile : undefined}
            />
          ) : null}
        </nav>
      </div>

      {isMobile || !collapsed ? (
        <div className="mt-6 space-y-4">
          <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#23196D] via-[#3926C8] to-[#171633] p-4 text-white shadow-md">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold leading-snug">
                  Cricket
                  <br />
                  Like Never Before!
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-soft-gold">
                <Trophy className="h-6 w-6" aria-hidden="true" />
              </span>
            </div>
            <Link
              to="/live-matches"
              onClick={isMobile ? onCloseMobile : undefined}
              className="kb-gold-gradient mt-3 inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold text-ink transition hover:brightness-95"
            >
              Explore More →
            </Link>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-pearl px-3 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Sun className="h-4 w-4 text-soft-gold" aria-hidden="true" />
              Pearl Light
            </span>
            <span
              aria-hidden="true"
              className="flex h-5 w-9 items-center rounded-full bg-indigo-royal/15 p-0.5"
            >
              <span className="h-4 w-4 rounded-full bg-indigo-royal shadow-xs" />
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-border-subtle bg-white transition-all duration-200 lg:block ${
          collapsed ? 'w-[78px]' : 'w-[244px]'
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent(false)}</div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-[264px] max-w-[82vw] border-r border-border-subtle bg-white shadow-2xl overflow-y-auto">
            {sidebarContent(true)}
          </div>
        </div>
      ) : null}
    </>
  );
}
