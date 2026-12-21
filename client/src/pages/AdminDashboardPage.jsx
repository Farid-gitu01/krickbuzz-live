import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CircleDot,
  Edit3,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminMatchFormModal } from '../components/admin/AdminMatchFormModal.jsx';
import { AdminSimulatorPanel } from '../components/admin/AdminSimulatorPanel.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  SectionHeader,
  Skeleton,
  Tabs,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  deleteAdminMatch,
  fetchAdminChat,
  fetchAdminOverview,
  fetchAdminUsers,
  updateAdminUserStatus,
} from '../services/adminService.js';
import { fetchMatches } from '../services/matchService.js';
import { formatMatchDate, getStatusBadgeVariant } from '../utils/formatters.js';

const ADMIN_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'matches', label: 'Matches & Simulator' },
  { key: 'users', label: 'Users' },
  { key: 'chat', label: 'Chat Monitor' },
];

export function AdminDashboardPage() {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [toast, setToast] = useState('');

  // Overview state
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');

  // Matches & Simulator state
  const [matches, setMatches] = useState([]);
  const [matchesPagination, setMatchesPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState('');
  const [matchSearch, setMatchSearch] = useState('');
  const [matchStatusFilter, setMatchStatusFilter] = useState('all');
  const [matchPage, setMatchPage] = useState(1);
  const [selectedMatchId, setSelectedMatchId] = useState('demo');
  const [matchFormOpen, setMatchFormOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Users state
  const [users, setUsers] = useState([]);
  const [usersPagination, setUsersPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [userPage, setUserPage] = useState(1);
  const [userActionTarget, setUserActionTarget] = useState(null);
  const [updatingUser, setUpdatingUser] = useState(false);

  // Chat monitor state
  const [chatMessages, setChatMessages] = useState([]);
  const [chatPagination, setChatPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [chatMatchFilter, setChatMatchFilter] = useState('all');
  const [chatSearch, setChatSearch] = useState('');
  const [chatPage, setChatPage] = useState(1);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3500);
  };

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError('');
    try {
      const res = await fetchAdminOverview();
      setOverview(res);
    } catch (err) {
      setOverviewError(err?.message || 'Unable to load admin overview.');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadMatches = useCallback(async () => {
    setMatchesLoading(true);
    setMatchesError('');
    try {
      const res = await fetchMatches({
        status: matchStatusFilter,
        search: matchSearch.trim(),
        page: matchPage,
        limit: 10,
      });
      const list = res.matches || [];
      setMatches(list);
      setMatchesPagination(res.pagination || { page: 1, totalPages: 1, total: list.length });
      if (list.length > 0 && !list.some((m) => m.id === selectedMatchId)) {
        setSelectedMatchId(list.find((m) => m.id === 'demo')?.id || list[0].id);
      }
    } catch (err) {
      setMatchesError(err?.message || 'Unable to load matches.');
    } finally {
      setMatchesLoading(false);
    }
  }, [matchStatusFilter, matchSearch, matchPage, selectedMatchId]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError('');
    try {
      const res = await fetchAdminUsers({
        search: userSearch.trim(),
        role: userRoleFilter,
        status: userStatusFilter,
        page: userPage,
        limit: 10,
      });
      setUsers(res.users || []);
      setUsersPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setUsersError(err?.message || 'Unable to load users.');
    } finally {
      setUsersLoading(false);
    }
  }, [userSearch, userRoleFilter, userStatusFilter, userPage]);

  const loadChat = useCallback(async () => {
    setChatLoading(true);
    setChatError('');
    try {
      const res = await fetchAdminChat({
        matchId: chatMatchFilter,
        search: chatSearch.trim(),
        page: chatPage,
        limit: 15,
      });
      setChatMessages(res.messages || []);
      setChatPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setChatError(err?.message || 'Unable to load chat messages.');
    } finally {
      setChatLoading(false);
    }
  }, [chatMatchFilter, chatSearch, chatPage]);

  useEffect(() => {
    loadOverview();
    loadMatches();
  }, [loadOverview, loadMatches]);

  useEffect(() => {
    if (activeTab === 'users') {
      loadUsers();
    } else if (activeTab === 'chat') {
      loadChat();
    }
  }, [activeTab, loadUsers, loadChat]);

  const handleConfirmDeleteMatch = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAdminMatch(deleteTarget.id);
      showToast(`Deleted match "${deleteTarget.title}".`);
      setDeleteTarget(null);
      await Promise.all([loadMatches(), loadOverview()]);
    } catch (err) {
      setMatchesError(err?.message || 'Could not delete match.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmToggleUser = async () => {
    if (!userActionTarget) return;
    const nextActive = !userActionTarget.isActive;
    setUpdatingUser(true);
    try {
      await updateAdminUserStatus(userActionTarget.id, nextActive);
      showToast(
        `${userActionTarget.name} is now ${nextActive ? 'active' : 'deactivated'}.`
      );
      setUserActionTarget(null);
      await Promise.all([loadUsers(), loadOverview()]);
    } catch (err) {
      setUsersError(err?.message || 'Could not update user status.');
      setUserActionTarget(null);
    } finally {
      setUpdatingUser(false);
    }
  };

  const selectedMatch = matches.find((m) => m.id === selectedMatchId) || matches[0] || null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeader
            title="Admin Operations Console"
            subtitle="Manage matches, live cricket simulator, user accounts, and platform chat telemetry"
            icon={ShieldCheck}
          />
          <div className="flex items-center gap-2">
            <Badge variant="indigo">Admin: {currentUser?.name}</Badge>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                loadOverview();
                if (activeTab === 'matches') loadMatches();
                if (activeTab === 'users') loadUsers();
                if (activeTab === 'chat') loadChat();
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        <div className="mt-4">
          <Tabs
            items={ADMIN_TABS}
            activeKey={activeTab}
            onChange={setActiveTab}
            ariaLabel="Admin console sections"
          />
        </div>
      </Card>

      {toast ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-[#16B879]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#117A50]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      ) : null}

      {/* SECTION 1: OVERVIEW */}
      {activeTab === 'overview' ? (
        <div className="space-y-5">
          {overviewLoading && !overview ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : overviewError ? (
            <ErrorState title="Overview Unavailable" message={overviewError} onRetry={loadOverview} />
          ) : overview ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Card className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-muted">Registered Users</span>
                    <Users className="h-4 w-4 text-indigo-royal" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-ink">{overview.users.total}</p>
                  <p className="text-[11px] text-ink-muted">
                    {overview.users.active} active • {overview.users.fans} fans • {overview.users.admins} admins
                  </p>
                </Card>

                <Card className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-muted">Total Matches</span>
                    <Trophy className="h-4 w-4 text-indigo-royal" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-ink">{overview.matches.total}</p>
                  <p className="text-[11px] text-ink-muted">
                    {overview.matches.live} live • {overview.matches.upcoming} upcoming • {overview.matches.completed} completed
                  </p>
                </Card>

                <Card className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-muted">Live Matches</span>
                    <Activity className="h-4 w-4 text-live" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-live">{overview.matches.live}</p>
                  <p className="text-[11px] text-ink-muted">
                    Active live fixtures tracked on platform
                  </p>
                </Card>

                <Card className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-muted">Persisted Deliveries</span>
                    <CircleDot className="h-4 w-4 text-lavender" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-ink">{overview.balls.total}</p>
                  <p className="text-[11px] text-ink-muted">Ball events saved in MongoDB</p>
                </Card>

                <Card className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-muted">Approved Chat Messages</span>
                    <MessageCircle className="h-4 w-4 text-rose-pink" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-ink">{overview.chatMessages.total}</p>
                  <p className="text-[11px] text-ink-muted">Moderation-verified fan messages</p>
                </Card>

                <Card className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-muted">Completed / Upcoming</span>
                    <BarChart3 className="h-4 w-4 text-soft-gold" aria-hidden="true" />
                  </div>
                  <p className="text-2xl font-extrabold text-ink">
                    {overview.matches.completed} / {overview.matches.upcoming}
                  </p>
                  <p className="text-[11px] text-ink-muted">Finished vs scheduled matches</p>
                </Card>
              </div>

              <Card>
                <SectionHeader
                  title="Recent Match Activity"
                  subtitle="Latest updated fixtures and simulator states from MongoDB"
                  icon={Activity}
                />
                {overview.recentActivity.length === 0 ? (
                  <EmptyState
                    icon={Trophy}
                    title="No Matches Recorded"
                    description="Create a match in the Matches & Simulator tab to see activity."
                  />
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {overview.recentActivity.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-pearl/70 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-ink">{item.title}</span>
                            <Badge variant={getStatusBadgeVariant(item.status)}>
                              {item.status}
                            </Badge>
                            {item.isDemo ? <Badge variant="gold">Demo</Badge> : null}
                          </div>
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            {item.teamA} vs {item.teamB} • {item.format} • Sim: {item.simulationStatus} • Seq #{item.lastSequence}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setSelectedMatchId(item.id);
                              setActiveTab('matches');
                            }}
                          >
                            Controls
                          </Button>
                          <Link
                            to={`/matches/${encodeURIComponent(item.id)}`}
                            className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-indigo-royal border border-border-subtle hover:border-indigo-royal/40"
                          >
                            View Live
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          ) : null}
        </div>
      ) : null}

      {/* SECTION 2: MATCHES & SIMULATOR */}
      {activeTab === 'matches' ? (
        <div className="space-y-5">
          <AdminSimulatorPanel
            match={selectedMatch}
            onStatusChanged={() => {
              loadMatches();
              loadOverview();
            }}
          />

          <Card className="space-y-4">
            <SectionHeader
              title="Match Management"
              subtitle={`${matchesPagination.total} total matches`}
              icon={Trophy}
              actionSlot={
                <Button
                  type="button"
                  variant="gradient"
                  size="sm"
                  onClick={() => {
                    setEditingMatch(null);
                    setMatchFormOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Match
                </Button>
              }
            />

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-52">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search matches"
                  value={matchSearch}
                  onChange={(e) => {
                    setMatchSearch(e.target.value);
                    setMatchPage(1);
                  }}
                  placeholder="Search by title, team, venue, or ID..."
                  className="w-full rounded-xl border border-border-subtle bg-pearl pl-9 pr-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter matches by status"
                value={matchStatusFilter}
                onChange={(e) => {
                  setMatchStatusFilter(e.target.value);
                  setMatchPage(1);
                }}
                className="rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs font-semibold text-ink focus:border-indigo-royal focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="live">Live</option>
                <option value="upcoming">Upcoming</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            {matchesLoading && matches.length === 0 ? (
              <Skeleton className="h-44 w-full" />
            ) : matchesError ? (
              <ErrorState title="Match List Error" message={matchesError} onRetry={loadMatches} />
            ) : matches.length === 0 ? (
              <EmptyState
                icon={Trophy}
                title="No Matches Match Filter"
                description="Try clearing your search filter or create a new match."
              />
            ) : (
              <>
                <div className="space-y-2.5">
                  {matches.map((m) => {
                    const isDemoMatch = m.id === 'demo' || m.isDemo;
                    const isSelected = m.id === selectedMatch?.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs transition ${
                          isSelected
                            ? 'border-indigo-royal/40 bg-[#F4F2FE]'
                            : 'border-border-subtle bg-white'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-ink">{m.title}</span>
                            <Badge variant={getStatusBadgeVariant(m.status)}>{m.status}</Badge>
                            {isDemoMatch ? <Badge variant="gold">Protected Demo</Badge> : null}
                            <span className="font-mono text-[11px] text-ink-muted">#{m.id}</span>
                          </div>
                          <p className="text-[11px] text-ink-muted">
                            {m.teamA?.shortName} vs {m.teamB?.shortName} • {m.format} ({m.oversLimit || 20} ov) • {m.venue} • {formatMatchDate(m.scheduledAt)} • Seq #{m.lastSequence ?? 0}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant={isSelected ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={() => setSelectedMatchId(m.id)}
                          >
                            Simulator
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingMatch(m);
                              setMatchFormOpen(true);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isDemoMatch || m.status === 'live'}
                            title={
                              isDemoMatch
                                ? 'Permanent demo match cannot be deleted'
                                : m.status === 'live'
                                  ? 'Update live match status before deleting'
                                  : 'Delete match'
                            }
                            onClick={() => setDeleteTarget(m)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-wicket" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {matchesPagination.totalPages > 1 ? (
                  <div className="flex items-center justify-between pt-2 text-xs text-ink-muted">
                    <span>
                      Page {matchesPagination.page} of {matchesPagination.totalPages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={matchPage <= 1}
                        onClick={() => setMatchPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={matchPage >= matchesPagination.totalPages}
                        onClick={() => setMatchPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </Card>
        </div>
      ) : null}

      {/* SECTION 3: USER MANAGEMENT */}
      {activeTab === 'users' ? (
        <Card className="space-y-4">
          <SectionHeader
            title="User Account Management"
            subtitle={`${usersPagination.total} registered accounts`}
            icon={Users}
          />

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-52">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search users"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUserPage(1);
                }}
                placeholder="Search by name or email..."
                className="w-full rounded-xl border border-border-subtle bg-pearl pl-9 pr-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter users by role"
              value={userRoleFilter}
              onChange={(e) => {
                setUserRoleFilter(e.target.value);
                setUserPage(1);
              }}
              className="rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs font-semibold text-ink focus:border-indigo-royal focus:outline-none"
            >
              <option value="all">All Roles</option>
              <option value="fan">Fans</option>
              <option value="admin">Admins</option>
            </select>

            <select
              aria-label="Filter users by active status"
              value={userStatusFilter}
              onChange={(e) => {
                setUserStatusFilter(e.target.value);
                setUserPage(1);
              }}
              className="rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs font-semibold text-ink focus:border-indigo-royal focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {usersLoading && users.length === 0 ? (
            <Skeleton className="h-44 w-full" />
          ) : usersError ? (
            <ErrorState title="User Directory Error" message={usersError} onRetry={loadUsers} />
          ) : users.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No Matching Users"
              description="Adjust your search or role filter to view user accounts."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border-subtle text-[11px] uppercase tracking-wide text-ink-muted">
                      <th className="py-2.5 pr-3">Name</th>
                      <th className="py-2.5 pr-3">Email</th>
                      <th className="py-2.5 pr-3">Role</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {users.map((u) => {
                      const isSelf = String(u.id) === String(currentUser?.id);
                      return (
                        <tr key={u.id}>
                          <td className="py-3 pr-3 font-semibold text-ink">
                            {u.name} {isSelf ? <Badge variant="indigo">You</Badge> : null}
                          </td>
                          <td className="py-3 pr-3 text-ink-muted">{u.email}</td>
                          <td className="py-3 pr-3">
                            <Badge variant={u.role === 'admin' ? 'gold' : 'neutral'}>
                              {u.role}
                            </Badge>
                          </td>
                          <td className="py-3 pr-3">
                            <Badge variant={u.isActive ? 'live' : 'danger'}>
                              {u.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="py-3 text-right">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={isSelf}
                              title={isSelf ? 'Cannot deactivate your own account' : undefined}
                              onClick={() => setUserActionTarget(u)}
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {usersPagination.totalPages > 1 ? (
                <div className="flex items-center justify-between pt-2 text-xs text-ink-muted">
                  <span>
                    Page {usersPagination.page} of {usersPagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={userPage <= 1}
                      onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={userPage >= usersPagination.totalPages}
                      onClick={() => setUserPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </Card>
      ) : null}

      {/* SECTION 4: CHAT MONITORING */}
      {activeTab === 'chat' ? (
        <Card className="space-y-4">
          <SectionHeader
            title="Approved Fan Chat Monitoring"
            subtitle={`${chatPagination.total} persisted approved messages`}
            icon={MessageCircle}
          />

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter chat by match"
              value={chatMatchFilter}
              onChange={(e) => {
                setChatMatchFilter(e.target.value);
                setChatPage(1);
              }}
              className="rounded-xl border border-border-subtle bg-pearl px-3 py-2 text-xs font-semibold text-ink focus:border-indigo-royal focus:outline-none"
            >
              <option value="all">All Matches</option>
              {matches.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.id})
                </option>
              ))}
            </select>

            <div className="relative flex-1 min-w-52">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search approved chat messages"
                value={chatSearch}
                onChange={(e) => {
                  setChatSearch(e.target.value);
                  setChatPage(1);
                }}
                placeholder="Search fan name or message text..."
                className="w-full rounded-xl border border-border-subtle bg-pearl pl-9 pr-3 py-2 text-xs text-ink focus:border-indigo-royal focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {chatLoading && chatMessages.length === 0 ? (
            <Skeleton className="h-44 w-full" />
          ) : chatError ? (
            <ErrorState title="Chat Monitor Error" message={chatError} onRetry={loadChat} />
          ) : chatMessages.length === 0 ? (
            <EmptyState
              icon={MessageCircle}
              title="No Approved Chat Messages"
              description="Approved fan chat messages matching your filter will appear here."
            />
          ) : (
            <>
              <div className="space-y-2.5">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-2xl border border-border-subtle bg-pearl/70 px-4 py-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-ink">{msg.displayName}</span>
                        <Badge variant="indigo">#{msg.matchId}</Badge>
                        <Badge variant="live">{msg.moderationStatus}</Badge>
                        <Badge variant="neutral">Source: {msg.moderationSource}</Badge>
                      </div>
                      <span className="text-[11px] text-ink-muted">
                        {formatMatchDate(msg.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 break-words text-sm text-ink">{msg.text}</p>
                  </div>
                ))}
              </div>

              {chatPagination.totalPages > 1 ? (
                <div className="flex items-center justify-between pt-2 text-xs text-ink-muted">
                  <span>
                    Page {chatPagination.page} of {chatPagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={chatPage <= 1}
                      onClick={() => setChatPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={chatPage >= chatPagination.totalPages}
                      onClick={() => setChatPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </Card>
      ) : null}

      {/* Match Create/Edit Modal */}
      <AdminMatchFormModal
        isOpen={matchFormOpen}
        onClose={() => setMatchFormOpen(false)}
        initialMatch={editingMatch}
        onSaved={(savedMatch, verb) => {
          showToast(`Match "${savedMatch.title}" ${verb} successfully.`);
          if (savedMatch?.id) {
            setSelectedMatchId(savedMatch.id);
          }
          loadMatches();
          loadOverview();
        }}
      />

      {/* Delete Match Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Match Deletion"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">
            Are you sure you want to delete <span className="font-semibold text-ink">{deleteTarget?.title}</span> ({deleteTarget?.id})?
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleConfirmDeleteMatch} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete Match'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* User Status Confirmation Modal */}
      <Modal
        isOpen={Boolean(userActionTarget)}
        onClose={() => setUserActionTarget(null)}
        title={userActionTarget?.isActive ? 'Deactivate User Account?' : 'Activate User Account?'}
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">
            {userActionTarget?.isActive
              ? `Deactivating ${userActionTarget?.name} (${userActionTarget?.email}) will immediately block their API access.`
              : `Reactivating ${userActionTarget?.name} (${userActionTarget?.email}) will restore their account access.`}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setUserActionTarget(null)} disabled={updatingUser}>
              Cancel
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleConfirmToggleUser} disabled={updatingUser}>
              {updatingUser ? 'Updating...' : 'Confirm'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
