import { useCallback, useEffect, useState } from 'react';
import { Award, BarChart3, RefreshCw, Trophy } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLiveMatchData } from '../hooks/useLiveMatchData.js';
import {
  fetchMatchLeaderboard,
  fetchMyLeaderboardStats,
} from '../services/leaderboardService.js';
import { fetchMatches } from '../services/matchService.js';

function getRankBadge(rank) {
  if (rank === 1) return <Badge variant="goldSolid">#1</Badge>;
  if (rank === 2) return <Badge variant="indigo">#2</Badge>;
  if (rank === 3) return <Badge variant="rose">#3</Badge>;
  return <Badge variant="neutral">#{rank}</Badge>;
}

export function LeaderboardPage() {
  const { user, isAuthenticated } = useAuth();
  const isFan = isAuthenticated && user?.role === 'fan';

  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [page, setPage] = useState(1);
  const [leaderboardData, setLeaderboardData] = useState(null);
  const [myStats, setMyStats] = useState(null);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingMatches(true);
    fetchMatches({ limit: 20 })
      .then((res) => {
        if (!active) return;
        const list = res.matches || [];
        setMatches(list);
        const preferred =
          list.find((m) => m.status === 'live') ||
          list.find((m) => m.id === 'demo') ||
          list[0];
        if (preferred) {
          setSelectedMatchId(preferred.id);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load matches.');
      })
      .finally(() => {
        if (active) setLoadingMatches(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const { lastLeaderboardEvent } = useLiveMatchData(selectedMatchId || null);

  const loadLeaderboard = useCallback(async () => {
    if (!selectedMatchId) return;
    setLoadingBoard(true);
    setError('');
    try {
      const boardPromise = fetchMatchLeaderboard(selectedMatchId, { page, limit: 20 });
      const myPromise = isFan ? fetchMyLeaderboardStats().catch(() => null) : Promise.resolve(null);
      const [boardRes, myRes] = await Promise.all([boardPromise, myPromise]);
      setLeaderboardData(boardRes);
      setMyStats(myRes);
    } catch (err) {
      setError(err?.message || 'Unable to load leaderboard.');
    } finally {
      setLoadingBoard(false);
    }
  }, [selectedMatchId, page, isFan]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  useEffect(() => {
    if (lastLeaderboardEvent && lastLeaderboardEvent.matchId === selectedMatchId) {
      loadLeaderboard();
    }
  }, [lastLeaderboardEvent, selectedMatchId, loadLeaderboard]);

  if (loadingMatches) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  const entries = leaderboardData?.leaderboard || [];
  const pagination = leaderboardData?.pagination || {
    page: 1,
    totalEntries: 0,
    totalPages: 1,
  };

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader
          title="Prediction Leaderboard"
          subtitle="Match-wise rankings from settled predictions (10 pts exact, 3 pts adjacent)"
          icon={BarChart3}
          actionSlot={
            <Button variant="secondary" size="sm" onClick={loadLeaderboard}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          }
        />

        {matches.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {matches.map((m) => {
              const active = m.id === selectedMatchId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMatchId(m.id);
                    setPage(1);
                  }}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'kb-accent-gradient text-white shadow-xs'
                      : 'border border-border-subtle bg-pearl text-ink-muted hover:text-indigo-royal'
                  }`}
                >
                  {m.teamA?.shortName} vs {m.teamB?.shortName} ({m.status})
                </button>
              );
            })}
          </div>
        ) : null}
      </Card>

      {isFan && myStats ? (
        <Card>
          <SectionHeader
            title="Your Overall Prediction Stats"
            subtitle={`Across ${myStats.summary.matchesParticipated} match(es)`}
            icon={Award}
            actionSlot={<Badge variant="gold">{myStats.summary.totalPoints} pts</Badge>}
          />

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-medium text-ink-muted">Total Points</p>
              <p className="mt-0.5 text-lg font-extrabold text-indigo-royal">
                {myStats.summary.totalPoints}
              </p>
            </div>
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-medium text-ink-muted">Settled</p>
              <p className="mt-0.5 text-lg font-extrabold text-ink">
                {myStats.summary.settledPredictions}
              </p>
            </div>
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-medium text-ink-muted">Exact (10)</p>
              <p className="mt-0.5 text-lg font-extrabold text-live">
                {myStats.summary.exactPredictions}
              </p>
            </div>
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-medium text-ink-muted">Adjacent (3)</p>
              <p className="mt-0.5 text-lg font-extrabold text-lavender">
                {myStats.summary.adjacentPredictions}
              </p>
            </div>
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-medium text-ink-muted">Incorrect (0)</p>
              <p className="mt-0.5 text-lg font-extrabold text-ink-muted">
                {myStats.summary.incorrectPredictions}
              </p>
            </div>
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-medium text-ink-muted">Exact Accuracy</p>
              <p className="mt-0.5 text-lg font-extrabold text-rose-pink">
                {myStats.summary.accuracyPercentage}%
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {error ? (
        <ErrorState title="Unable to Load Leaderboard" message={error} onRetry={loadLeaderboard} />
      ) : loadingBoard && !leaderboardData ? (
        <Card className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No Settled Predictions Yet"
          description="Rankings appear as soon as at least one over prediction settles for this match."
        />
      ) : (
        <Card className="space-y-4">
          <SectionHeader
            title="Match Standings"
            subtitle={`${pagination.totalEntries} ranked fan${pagination.totalEntries === 1 ? '' : 's'} (competition ranking)`}
            icon={Trophy}
          />

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-xs font-semibold text-ink-muted">
                  <th className="py-3 pr-3">Rank</th>
                  <th className="py-3 pr-3">Fan</th>
                  <th className="py-3 pr-3 text-right">Points</th>
                  <th className="py-3 pr-3 text-right">Settled</th>
                  <th className="py-3 pr-3 text-right">Exact</th>
                  <th className="py-3 pr-3 text-right">Adjacent</th>
                  <th className="py-3 pr-3 text-right">Incorrect</th>
                  <th className="py-3 text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {entries.map((entry) => {
                  const isMe = user?.id && entry.userId === user.id;
                  return (
                    <tr
                      key={entry.userId}
                      className={isMe ? 'bg-[#F4F2FE]' : 'hover:bg-pearl/60'}
                    >
                      <td className="py-3 pr-3">{getRankBadge(entry.rank)}</td>
                      <td className="py-3 pr-3 font-bold text-ink">
                        <span>{entry.displayName}</span>
                        {isMe ? (
                          <Badge variant="indigo" className="ml-2">
                            You
                          </Badge>
                        ) : null}
                      </td>
                      <td className="py-3 pr-3 text-right font-extrabold text-indigo-royal">
                        {entry.totalPoints}
                      </td>
                      <td className="py-3 pr-3 text-right text-ink-muted">
                        {entry.settledPredictions}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-live">
                        {entry.exactPredictions}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-lavender">
                        {entry.adjacentPredictions}
                      </td>
                      <td className="py-3 pr-3 text-right text-ink-muted">
                        {entry.incorrectPredictions}
                      </td>
                      <td className="py-3 text-right font-semibold text-rose-pink">
                        {entry.accuracyPercentage}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <ul className="space-y-2.5 md:hidden">
            {entries.map((entry) => {
              const isMe = user?.id && entry.userId === user.id;
              return (
                <li
                  key={entry.userId}
                  className={`rounded-2xl border p-3.5 ${
                    isMe
                      ? 'border-indigo-royal/40 bg-[#F4F2FE]'
                      : 'border-border-subtle bg-pearl/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {getRankBadge(entry.rank)}
                      <span className="text-sm font-bold text-ink">{entry.displayName}</span>
                      {isMe ? <Badge variant="indigo">You</Badge> : null}
                    </div>
                    <span className="text-base font-extrabold text-indigo-royal">
                      {entry.totalPoints} pts
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink-muted">
                    <span>Settled: {entry.settledPredictions}</span>
                    <span>Exact: {entry.exactPredictions}</span>
                    <span>Adjacent: {entry.adjacentPredictions}</span>
                    <span>Incorrect: {entry.incorrectPredictions}</span>
                    <span className="font-semibold text-rose-pink">
                      Acc: {entry.accuracyPercentage}%
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs">
              <span className="text-ink-muted">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      )}
    </div>
  );
}
