import { useState } from 'react';
import { Bell, Menu } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Modal,
  SearchInput,
  StatusIndicator,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';

export function Header({ onOpenMobileMenu, pageTitle = 'Match Centre' }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/live-matches?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/live-matches');
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle/80 bg-pearl/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-white text-indigo-royal hover:bg-pearl lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <span className="hidden text-sm font-bold text-ink sm:inline-block lg:hidden">
            {pageTitle}
          </span>
        </div>

        <form onSubmit={handleSearchSubmit} className="min-w-0 flex-1 max-w-md">
          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
            placeholder="Search matches, teams..."
          />
        </form>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <StatusIndicator status="live" label="Live" className="hidden sm:inline-flex" />

          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            aria-label="Open notifications"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-subtle bg-white text-ink hover:border-indigo-royal/40 cursor-pointer"
          >
            <Bell className="h-4.5 w-4.5 text-ink" aria-hidden="true" />
            <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-wicket px-1 text-[10px] font-bold text-white">
              3
            </span>
          </button>

          <Link to="/profile" aria-label="Go to profile" className="rounded-full">
            <Avatar name={user?.name || 'Fan'} size="md" />
          </Link>
        </div>
      </div>

      <Modal
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title="Match Notifications"
        maxWidth="max-w-md"
      >
        <div className="space-y-3 text-sm">
          <div className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-pearl p-3">
            <div>
              <p className="font-semibold text-ink">Demo Match Foundation Ready</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Live WebSocket stream integration activates in Phase 12.
              </p>
            </div>
            <Badge variant="indigo">UI</Badge>
          </div>
          <div className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-pearl p-3">
            <div>
              <p className="font-semibold text-ink">Over Predictions Coming Soon</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Prediction scoring and leaderboard launch in Phases 14–15.
              </p>
            </div>
            <Badge variant="gold">New</Badge>
          </div>
          <div className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-pearl p-3">
            <div>
              <p className="font-semibold text-ink">Ask the Match AI Assistant</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Match Q&amp;A grounded in MongoDB records launches in Phase 17.
              </p>
            </div>
            <Badge variant="lavender">AI</Badge>
          </div>
        </div>
      </Modal>
    </header>
  );
}
