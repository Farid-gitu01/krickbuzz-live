import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CircleDot,
  ClipboardList,
  Info,
  PlayCircle,
  Radio,
  Trophy,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { MatchCard, TeamBadge } from '../components/match/MatchCard.jsx';
import { RunRateChart } from '../components/match/RunRateChart.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
  StatusIndicator,
  Tabs,
} from '../components/ui/index.js';
import { useLiveMatchData } from '../hooks/useLiveMatchData.js';
import { fetchMatches } from '../services/matchService.js';
import { formatMatchDate, getBallAccent, getStatusBadgeVariant } from '../utils/formatters.js';

const MATCH_TABS = [
  { key: 'live', label: 'Live Match', icon: Radio },
  { key: 'scorecard', label: 'Scorecard', icon: ClipboardList },
  { key: 'balls', label: 'Ball-by-Ball', icon: CircleDot },
  { key: 'stats', label: 'Run Rate', icon: BarChart3 },
  { key: 'info', label: 'Match Info', icon: Info },
];

export function HomePage() {
  const [matches, setMatches] = useState([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesError, setMatchesError] = useState('');
  const [activeTab, setActiveTab] = useState('live');
  const [activeInnings, setActiveInnings] = useState('1');

  const loadMatches = useCallback(async () => {
    setMatchesLoading(true);
    setMatchesError('');
    try {
      const res = await fetchMatches({ limit: 12 });
      setMatches(res.matches || []);
    } catch (err) {
      setMatchesError(err?.message || 'Unable to load matches from server.');
    } finally {
      setMatchesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const featuredMatch =
    matches.find((m) => m.id === 'demo') ||
    matches.find((m) => m.status === 'live') ||
    matches[0] ||
    null;

  const otherMatches = featuredMatch ? matches.filter((m) => m.id !== featuredMatch.id) : [];

  const {
    scoreData,
    balls,
    loading: scoreLoading,
    error: scoreError,
    wsStatus,
    reload: reloadFeatured,
  } = useLiveMatchData(featuredMatch?.id || null);

  useEffect(() => {
    if (scoreData?.currentInnings) {
      setActiveInnings(String(scoreData.currentInnings));
    }
  }, [scoreData?.currentInnings]);

  if (matchesLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
        <div className="space-y-5">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (matchesError) {
    return <ErrorState title="Could Not Load Matches" message={matchesError} onRetry={loadMatches} />;
  }

  if (!featuredMatch) {
    return (
      <EmptyState
        icon={Trophy}
        title="No Matches Available"
        description="No matches were found in MongoDB yet. Seed the demo match or create a match as an admin."
      />
    );
  }

  const inningsList = scoreData?.innings || [];
  const innings1 = inningsList.find((i) => i.inningsNumber === 1);
  const innings2 = inningsList.find((i) => i.inningsNumber === 2);
  const currentScore = scoreData?.currentScore || null;
  const selectedInnings =
    inningsList.find((i) => String(i.inningsNumber) === activeInnings) || inningsList[0] || null;
  const recentBalls = [...balls]
    .sort((a, b) => (b.seq ?? b.sequence ?? 0) - (a.seq ?? a.sequence ?? 0))
    .slice(0, 5);

  const findTeamSummary = (shortName) => {
    const inn = [innings2, innings1].find((i) => i?.battingTeam === shortName);
    return inn ? `${inn.totalRuns}/${inn.wickets}` : '—';
  };
  const findTeamOvers = (shortName) => {
    const inn = [innings2, innings1].find((i) => i?.battingTeam === shortName);
    return inn ? `(${inn.oversDisplay} overs)` : featuredMatch.status === 'upcoming' ? '(Yet to bat)' : '';
  };

  const chaseProgress =
    currentScore?.targetRuns && currentScore.targetRuns > 0
      ? Math.min(100, Math.round((currentScore.totalRuns / currentScore.targetRuns) * 100))
      : null;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      {/* Left / Main Column */}
      <div className="min-w-0 space-y-5">
        {/* Hero Featured Match Banner (Real Backend Data) */}
        <section
          aria-label="Featured live match"
          className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#141738] via-[#26206E] to-[#111530] p-5 text-white shadow-(--shadow-card) sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-lavender/20 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-12 h-52 w-52 rounded-full bg-rose-pink/20 blur-2xl"
          />

          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={getStatusBadgeVariant(scoreData?.status || featuredMatch.status)}>
                {(scoreData?.status || featuredMatch.status) === 'live' ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
                ) : null}
                {String(scoreData?.status || featuredMatch.status || 'upcoming').toUpperCase()}
              </Badge>
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-xs font-medium">
                {featuredMatch.format} • {featuredMatch.tournament}
              </span>
            </div>

            <StatusIndicator
              status={wsStatus === 'connected' || wsStatus === 'replaying' ? 'live' : wsStatus === 'connecting' || wsStatus === 'reconnecting' ? 'connecting' : 'offline'}
              label={wsStatus === 'connected' ? 'WS Live' : wsStatus === 'replaying' ? 'Replaying' : wsStatus === 'connecting' ? 'Connecting' : 'Snapshot'}
            />
          </div>

          <div className="relative mt-4 grid grid-cols-1 items-center gap-4 text-center sm:grid-cols-[auto_1fr_auto] sm:gap-6">
            <div className="flex flex-col items-center gap-2">
              <TeamBadge shortName={featuredMatch.teamA?.shortName} size="lg" />
              <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">
                {featuredMatch.teamA?.name}
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                {featuredMatch.teamA?.name} <span className="text-soft-gold">vs</span>{' '}
                {featuredMatch.teamB?.name}
              </h1>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-white/85">
                <Trophy className="h-3.5 w-3.5 text-soft-gold" aria-hidden="true" />
                <span>{featuredMatch.venue}</span>
              </div>

              {scoreLoading ? (
                <p className="text-xs text-white/75">Loading live score...</p>
              ) : (
                <div className="flex items-center justify-center gap-5 pt-1 sm:gap-8">
                  <div>
                    <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {findTeamSummary(featuredMatch.teamA?.shortName)}
                    </p>
                    <p className="text-xs text-white/75">
                      {findTeamOvers(featuredMatch.teamA?.shortName)}
                    </p>
                  </div>
                  <div className="h-10 w-px bg-white/20" aria-hidden="true" />
                  <div>
                    <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {findTeamSummary(featuredMatch.teamB?.shortName)}
                    </p>
                    <p className="text-xs text-white/75">
                      {findTeamOvers(featuredMatch.teamB?.shortName)}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-xs font-semibold">
                {currentScore?.targetRuns ? (
                  <span className="kb-accent-gradient rounded-full px-3.5 py-1 text-white shadow-sm">
                    Target: {currentScore.targetRuns}
                  </span>
                ) : null}
                {currentScore ? (
                  <span className="text-white/90">
                    RR: {Number(currentScore.runRate || 0).toFixed(2)}
                  </span>
                ) : null}
                <Link to={`/matches/${encodeURIComponent(featuredMatch.id)}`}>
                  <Button variant="gold" size="sm">
                    <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Open Match Centre
                  </Button>
                </Link>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2">
              <TeamBadge shortName={featuredMatch.teamB?.shortName} size="lg" />
              <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">
                {featuredMatch.teamB?.name}
              </span>
            </div>
          </div>
        </section>

        {scoreError ? (
          <ErrorState title="Score Sync Issue" message={scoreError} onRetry={reloadFeatured} />
        ) : null}

        <Tabs
          items={MATCH_TABS}
          activeKey={activeTab}
          onChange={setActiveTab}
          ariaLabel="Home match centre tabs"
        />

        {activeTab === 'live' ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECE9FD] text-indigo-royal">
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2 className="text-sm font-bold text-ink">Match Status</h2>
                </div>
                <Badge variant={scoreData?.status === 'live' ? 'success' : 'indigo'}>
                  {String(scoreData?.status || featuredMatch.status).toUpperCase()}
                </Badge>
              </div>

              <p className="mt-4 text-base font-bold text-ink">
                {scoreData?.resultSummary
                  ? scoreData.resultSummary
                  : currentScore?.targetRuns
                    ? `${currentScore.battingTeam} need ${currentScore.runsRequired} runs in ${currentScore.ballsRemaining} balls`
                    : currentScore
                      ? `Innings ${currentScore.inningsNumber}: ${currentScore.battingTeam} ${currentScore.totalRuns}/${currentScore.wickets} (${currentScore.oversDisplay})`
                      : 'Match scheduled — awaiting first delivery'}
              </p>

              {chaseProgress !== null ? (
                <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-pearl">
                  <div
                    className="kb-accent-gradient h-full rounded-full transition-all duration-300"
                    style={{ width: `${chaseProgress}%` }}
                  />
                </div>
              ) : null}

              <div className="mt-4">
                <Link
                  to={`/matches/${encodeURIComponent(featuredMatch.id)}`}
                  className="text-xs font-semibold text-indigo-royal hover:text-lavender"
                >
                  Open full ball-by-ball match centre →
                </Link>
              </div>
            </Card>

            <RunRateChart
              balls={balls}
              team1Label={innings1?.battingTeam || 'Innings 1'}
              team2Label={innings2?.battingTeam || 'Innings 2'}
            />
          </div>
        ) : null}

        {activeTab === 'scorecard' ? (
          <Card>
            <SectionHeader
              title="Innings Summary"
              subtitle="Persisted totals from /api/matches/:id/score"
              actionLabel="Full Match Centre →"
              actionTo={`/matches/${encodeURIComponent(featuredMatch.id)}`}
            />
            {inningsList.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">No innings totals recorded yet.</p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {inningsList.map((inn) => (
                  <div key={inn.inningsNumber} className="rounded-xl border border-border-subtle bg-pearl p-4">
                    <p className="text-xs font-semibold text-ink-muted">
                      Innings {inn.inningsNumber} • {inn.battingTeam}
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-ink">
                      {inn.totalRuns}/{inn.wickets}{' '}
                      <span className="text-sm font-medium text-ink-muted">({inn.oversDisplay} ov)</span>
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      RR: {Number(inn.runRate || 0).toFixed(2)} • Extras: {inn.extras?.total ?? 0}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ) : null}

        {activeTab === 'balls' ? (
          <Card>
            <SectionHeader
              title="Latest Deliveries"
              actionLabel="Open Full Feed →"
              actionTo={`/matches/${encodeURIComponent(featuredMatch.id)}`}
            />
            {recentBalls.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">No deliveries recorded yet.</p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {recentBalls.map((ball) => {
                  const accent = getBallAccent(ball);
                  return (
                    <li
                      key={ball.seq ?? ball.sequence}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`inline-flex h-6 min-w-7 items-center justify-center rounded-lg px-1.5 font-bold ${accent.pill}`}>
                          {accent.label}
                        </span>
                        <span className="font-mono text-ink-muted">{ball.ballDisplay}</span>
                        <span className="truncate font-medium text-ink">
                          {ball.commentary || ball.description}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        ) : null}

        {activeTab === 'stats' ? (
          <RunRateChart
            balls={balls}
            team1Label={innings1?.battingTeam || 'Innings 1'}
            team2Label={innings2?.battingTeam || 'Innings 2'}
          />
        ) : null}

        {activeTab === 'info' ? (
          <Card>
            <SectionHeader title="Match Information" icon={Info} />
            <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-pearl p-3">
                <dt className="text-ink-muted">Tournament</dt>
                <dd className="mt-0.5 font-bold text-ink">{featuredMatch.tournament}</dd>
              </div>
              <div className="rounded-xl bg-pearl p-3">
                <dt className="text-ink-muted">Venue</dt>
                <dd className="mt-0.5 font-bold text-ink">
                  {featuredMatch.venue}
                  {featuredMatch.location ? `, ${featuredMatch.location}` : ''}
                </dd>
              </div>
              <div className="rounded-xl bg-pearl p-3">
                <dt className="text-ink-muted">Scheduled Start</dt>
                <dd className="mt-0.5 font-bold text-ink">
                  {formatMatchDate(featuredMatch.scheduledAt)}
                </dd>
              </div>
              <div className="rounded-xl bg-pearl p-3">
                <dt className="text-ink-muted">Toss</dt>
                <dd className="mt-0.5 font-bold text-ink">
                  {featuredMatch.toss
                    ? `${featuredMatch.toss.winnerShortName} elected to ${featuredMatch.toss.decision}`
                    : 'Not recorded'}
                </dd>
              </div>
            </dl>
          </Card>
        ) : null}
      </div>

      {/* Right Rail Column */}
      <div className="space-y-5">
        {/* Live Scorecard Card */}
        <Card padding="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECE9FD] text-indigo-royal">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-bold text-ink">Match Scorecard</h2>
            </div>
            <Link
              to={`/matches/${encodeURIComponent(featuredMatch.id)}`}
              className="text-xs font-semibold text-indigo-royal hover:text-lavender"
            >
              View Full →
            </Link>
          </div>

          {inningsList.length > 0 ? (
            <>
              <div className="mt-3">
                <Tabs
                  variant="underline"
                  activeKey={activeInnings}
                  onChange={setActiveInnings}
                  ariaLabel="Innings selector"
                  items={inningsList.map((inn) => ({
                    key: String(inn.inningsNumber),
                    label: inn.inningsNumber === 1 ? '1st Innings' : '2nd Innings',
                  }))}
                />
              </div>

              {selectedInnings ? (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <TeamBadge shortName={selectedInnings.battingTeam} size="sm" />
                      <div>
                        <p className="text-sm font-bold text-ink">{selectedInnings.battingTeam}</p>
                        <p className="text-[11px] text-ink-muted">
                          RR: {Number(selectedInnings.runRate || 0).toFixed(2)} | Extras:{' '}
                          {selectedInnings.extras?.total ?? 0}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-ink">
                      {selectedInnings.totalRuns}/{selectedInnings.wickets} ({selectedInnings.oversDisplay})
                    </span>
                  </div>

                  {selectedInnings.targetRuns ? (
                    <div className="flex items-center justify-between rounded-xl bg-pearl px-3.5 py-2.5">
                      <span className="text-xs font-semibold text-ink-muted">Target</span>
                      <span className="text-base font-extrabold text-indigo-royal">
                        {selectedInnings.targetRuns}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <p className="mt-4 text-xs text-ink-muted">No innings totals recorded yet.</p>
          )}
        </Card>

        {/* Ball-by-Ball Card */}
        <Card padding="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FDE9F3] text-rose-pink">
                <CircleDot className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-bold text-ink">Ball-by-Ball</h2>
            </div>
            <Link
              to={`/matches/${encodeURIComponent(featuredMatch.id)}`}
              className="text-xs font-semibold text-indigo-royal hover:text-lavender"
            >
              View All →
            </Link>
          </div>

          {recentBalls.length === 0 ? (
            <p className="mt-4 text-xs text-ink-muted">Awaiting first delivery.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {recentBalls.map((ball) => {
                const accent = getBallAccent(ball);
                return (
                  <li
                    key={ball.seq ?? ball.sequence}
                    className="flex items-center gap-3 rounded-xl px-1.5 py-1 text-xs transition hover:bg-pearl"
                  >
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${accent.dot}`} />
                    <span className="w-10 shrink-0 font-mono text-ink-muted">
                      {ball.ballDisplay}
                    </span>
                    <span className="truncate font-semibold text-ink">
                      {ball.commentary || ball.description}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Other Matches / Empty State */}
        <Card padding="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECE9FD] text-indigo-royal">
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-bold text-ink">More Matches</h2>
            </div>
            <Link
              to="/live-matches"
              className="text-xs font-semibold text-indigo-royal hover:text-lavender"
            >
              View All →
            </Link>
          </div>

          {otherMatches.length === 0 ? (
            <p className="mt-4 text-xs text-ink-muted">
              No additional matches are currently scheduled. The permanent demo match is active
              above.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {otherMatches.slice(0, 2).map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
