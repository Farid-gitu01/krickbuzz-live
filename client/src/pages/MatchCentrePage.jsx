import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CircleDot,
  ClipboardList,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { MatchChatPanel } from '../components/chat/MatchChatPanel.jsx';
import { TeamBadge } from '../components/match/MatchCard.jsx';
import { RunRateChart } from '../components/match/RunRateChart.jsx';
import { PulseIqPanel } from '../components/match/PulseIqPanel.jsx';
import { PredictionPanel } from '../components/predictions/PredictionPanel.jsx';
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
import { refreshPulseIqExplanation } from '../services/pulseIqService.js';
import { getBallAccent, getStatusBadgeVariant } from '../utils/formatters.js';

function mapWsStatusToIndicator(wsStatus, matchStatus) {
  if (matchStatus === 'completed') return { status: 'offline', label: 'Completed' };
  if (wsStatus === 'connected' || wsStatus === 'replaying') {
    return {
      status: 'live',
      label: wsStatus === 'replaying' ? 'Replaying' : 'WS Live',
    };
  }
  if (wsStatus === 'connecting' || wsStatus === 'reconnecting') {
    return {
      status: 'connecting',
      label: wsStatus === 'reconnecting' ? 'Reconnecting' : 'Connecting',
    };
  }
  if (wsStatus === 'error') return { status: 'error', label: 'WS Error' };
  return { status: 'offline', label: 'Offline' };
}

export function MatchCentrePage() {
  const { id: matchId = 'demo' } = useParams();
  const {
    scoreData,
    balls,
    aiCommentaryBySeq,
    loading,
    error,
    wsStatus,
    wsLastSeq,
    canLoadEarlier,
    loadingEarlier,
    loadEarlierBalls,
    lastPredictionEvent,
    lastChatEvent,
    reload,
    pulseIqSnapshot,
    pulseIqExplanation,
    setPulseIqExplanation,
  } = useLiveMatchData(matchId);

  const [otherMatches, setOtherMatches] = useState([]);
  const [activeInningsTab, setActiveInningsTab] = useState('1');

  useEffect(() => {
    let active = true;
    fetchMatches({ limit: 6 })
      .then((res) => {
        if (active) {
          setOtherMatches(res.matches || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [matchId]);

  useEffect(() => {
    if (scoreData?.currentInnings) {
      setActiveInningsTab(String(scoreData.currentInnings));
    }
  }, [scoreData?.currentInnings]);

  if (loading) {
    return (
      <div className="space-y-5">
        <Card className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-14 w-full" />
        </Card>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/live-matches" className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-royal">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Matches
        </Link>
        <ErrorState title="Match Unavailable" message={error} onRetry={reload} />
      </div>
    );
  }

  if (!scoreData) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Match Not Found"
        description="No match details were returned for this identifier."
      />
    );
  }

  const wsIndicator = mapWsStatusToIndicator(wsStatus, scoreData.status);
  const currentScore = scoreData.currentScore;
  const inningsList = scoreData.innings || [];
  const selectedInnings =
    inningsList.find((i) => String(i.inningsNumber) === activeInningsTab) || inningsList[0] || null;
  const newestFirstBalls = [...balls].sort(
    (a, b) => (b.seq ?? b.sequence ?? 0) - (a.seq ?? a.sequence ?? 0)
  );

  const chaseProgress =
    currentScore?.targetRuns && currentScore.targetRuns > 0
      ? Math.min(100, Math.round((currentScore.totalRuns / currentScore.targetRuns) * 100))
      : null;

  const refreshPulseIq = () => {
    refreshPulseIqExplanation(matchId)
      .then((next) => setPulseIqExplanation(next))
      .catch(() => {});
  };

  return (
    <div className="space-y-5">
      {/* Match Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/live-matches"
          className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-royal hover:border-indigo-royal/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All Matches
        </Link>

        {otherMatches.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-muted">Switch match:</span>
            {otherMatches.map((m) => (
              <Link
                key={m.id}
                to={`/matches/${encodeURIComponent(m.id)}`}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  m.id === matchId
                    ? 'kb-accent-gradient text-white shadow-xs'
                    : 'border border-border-subtle bg-white text-ink-muted hover:text-indigo-royal'
                }`}
              >
                {m.teamA?.shortName} vs {m.teamB?.shortName}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      {/* Match Header + Large Live Scoreboard */}
      <section className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#141738] via-[#26206E] to-[#111530] p-5 text-white shadow-(--shadow-card) sm:p-6">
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
            <Badge variant={getStatusBadgeVariant(scoreData.status)}>
              {scoreData.status === 'live' ? (
                <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
              ) : null}
              {String(scoreData.status || 'upcoming').toUpperCase()}
            </Badge>
            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-xs font-medium">
              {scoreData.format} ({scoreData.oversLimit} overs)
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-0.5 font-mono text-[11px] text-white/85">
              ID: {scoreData.matchId}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <StatusIndicator status={wsIndicator.status} label={wsIndicator.label} />
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-[11px] text-white/85">
              seq #{wsLastSeq}
            </span>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-1 items-center gap-5 text-center sm:grid-cols-[auto_1fr_auto] sm:gap-6">
          <div className="flex flex-col items-center gap-2">
            <TeamBadge shortName={scoreData.teamA?.shortName} size="lg" />
            <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">
              {scoreData.teamA?.name}
            </span>
          </div>

          <div className="space-y-2.5">
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              {scoreData.teamA?.name} <span className="text-soft-gold">vs</span>{' '}
              {scoreData.teamB?.name}
            </h1>

            <p className="text-xs text-white/80">
              {scoreData.title}
            </p>

            {currentScore ? (
              <div className="pt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-soft-gold">
                  {currentScore.battingTeam} • Innings {currentScore.inningsNumber} (
                  {currentScore.status.replace('_', ' ')})
                </p>
                <div className="mt-1 flex flex-wrap items-baseline justify-center gap-3">
                  <span className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                    {currentScore.totalRuns}/{currentScore.wickets}
                  </span>
                  <span className="text-sm text-white/80">
                    ({currentScore.oversDisplay} ov)
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">
                    CRR: {Number(currentScore.runRate || 0).toFixed(2)}
                  </span>
                </div>

                {currentScore.targetRuns ? (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
                    <span className="kb-accent-gradient rounded-full px-3.5 py-1 text-white shadow-sm">
                      Target: {currentScore.targetRuns}
                    </span>
                    <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">
                      Need {currentScore.runsRequired} in {currentScore.ballsRemaining} balls
                    </span>
                    {currentScore.requiredRunRate !== null ? (
                      <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">
                        RRR: {Number(currentScore.requiredRunRate).toFixed(2)}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="pt-2 text-sm text-white/80">
                Match has not started yet — scoreboard will populate on the first delivery.
              </p>
            )}
          </div>

          <div className="flex flex-col items-center gap-2">
            <TeamBadge shortName={scoreData.teamB?.shortName} size="lg" />
            <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">
              {scoreData.teamB?.name}
            </span>
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Column: Batting/Bowling + Status + Run Rate + Ball-by-Ball */}
        <div className="min-w-0 space-y-5">
          {/* Batting & Bowling Crease Card + Match Status */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Card>
              <SectionHeader title="Crease & Bowler" icon={UserCheck} />
              {currentScore &&
              (currentScore.currentStriker ||
                currentScore.currentNonStriker ||
                currentScore.currentBowler) ? (
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between rounded-xl bg-pearl px-3.5 py-2">
                    <dt className="text-xs font-semibold text-ink-muted">Striker</dt>
                    <dd className="font-bold text-indigo-royal">
                      {currentScore.currentStriker || 'Unavailable'} *
                    </dd>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-pearl px-3.5 py-2">
                    <dt className="text-xs font-semibold text-ink-muted">Non-Striker</dt>
                    <dd className="font-semibold text-ink">
                      {currentScore.currentNonStriker || 'Unavailable'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-pearl px-3.5 py-2">
                    <dt className="text-xs font-semibold text-ink-muted">Current Bowler</dt>
                    <dd className="font-semibold text-rose-pink">
                      {currentScore.currentBowler || 'Unavailable'}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-4 text-xs text-ink-muted">
                  Active batter and bowler information is not available for this match state.
                </p>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECE9FD] text-indigo-royal">
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2 className="text-sm font-bold text-ink">Match Status</h2>
                </div>
                <Badge variant={scoreData.status === 'live' ? 'success' : 'indigo'}>
                  {String(scoreData.status || 'upcoming').toUpperCase()}
                </Badge>
              </div>

              <div className="mt-4 space-y-2.5">
                <p className="text-sm font-bold text-ink">
                  {scoreData.resultSummary
                    ? scoreData.resultSummary
                    : currentScore?.targetRuns
                      ? `${currentScore.battingTeam} need ${currentScore.runsRequired} runs in ${currentScore.ballsRemaining} balls`
                      : scoreData.status === 'live'
                        ? `Innings ${scoreData.currentInnings || 1} in progress (${currentScore?.battingTeam || ''} batting)`
                        : 'Match scheduled — waiting for play to begin'}
                </p>

                {scoreData.toss ? (
                  <p className="text-xs text-ink-muted">
                    Toss: <strong className="text-ink">{scoreData.toss.winnerShortName}</strong>{' '}
                    elected to <strong className="text-ink">{scoreData.toss.decision}</strong> first
                  </p>
                ) : null}

                {chaseProgress !== null ? (
                  <div className="pt-1">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-pearl">
                      <div
                        className="kb-accent-gradient h-full rounded-full transition-all duration-300"
                        style={{ width: `${chaseProgress}%` }}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </Card>
          </div>

          {/* Run Rate Progression from Persisted Balls */}
          <RunRateChart
            balls={balls}
            team1Label={inningsList[0]?.battingTeam || 'Innings 1'}
            team2Label={inningsList[1]?.battingTeam || 'Innings 2'}
          />

          <PulseIqPanel
            snapshot={pulseIqSnapshot}
            explanation={pulseIqExplanation}
            onRefreshExplanation={refreshPulseIq}
          />

          {/* Ball-by-Ball Feed */}
          <Card>
            <SectionHeader
              title="Ball-by-Ball Feed"
              subtitle={`Showing ${newestFirstBalls.length} latest persisted deliveries`}
              icon={CircleDot}
              actionSlot={
                <Button variant="secondary" size="sm" onClick={reload}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh
                </Button>
              }
            />

            {newestFirstBalls.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-border-subtle bg-pearl/60 px-4 py-8 text-center">
                <p className="text-sm font-semibold text-ink">No deliveries recorded yet</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Live deliveries will stream automatically as soon as the first ball is bowled.
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {newestFirstBalls.map((ball, index) => {
                  const accent = getBallAccent(ball);
                  const seq = ball.seq ?? ball.sequence;
                  const isNewest = index === 0;
                  const totalRuns = ball.totalRuns ?? ball.runs ?? 0;
                  const extrasCount = ball.extraRuns ?? ball.extras ?? 0;

                  const itemHighlightClass = ball.isWicket
                    ? 'border-wicket/40 bg-[#FFF5F5]'
                    : totalRuns === 6 && !ball.extraType?.includes('wide')
                      ? 'border-soft-gold/60 bg-[#FFFCF2]'
                      : ball.isBoundary
                        ? 'border-lavender/45 bg-[#FAF5FF]'
                        : isNewest
                          ? 'border-indigo-royal/35 bg-[#F4F2FE]'
                          : 'border-border-subtle bg-white hover:bg-pearl/60';

                  return (
                    <li
                      key={seq}
                      className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-3.5 transition sm:flex-nowrap ${itemHighlightClass}`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`inline-flex h-9 min-w-10 shrink-0 items-center justify-center rounded-xl px-2 text-xs font-extrabold ${accent.pill}`}
                        >
                          {accent.label}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-indigo-royal">
                              Ov {ball.ballDisplay}
                            </span>
                            <span className="text-[11px] text-ink-muted">
                              Inn {ball.inningsNumber} • #{seq}
                            </span>
                            {ball.bowlerName || ball.batterName ? (
                              <span className="rounded-full bg-pearl px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                                {ball.bowlerName || 'Bowler'} → {ball.batterName || 'Batter'}
                              </span>
                            ) : null}
                            {isNewest ? <Badge variant="rose">Latest</Badge> : null}
                            {ball.isWicket ? <Badge variant="danger">Wicket</Badge> : null}
                            {totalRuns === 6 && ball.isBoundary ? (
                              <Badge variant="gold">Six</Badge>
                            ) : ball.isBoundary ? (
                              <Badge variant="lavender">Boundary</Badge>
                            ) : null}
                            {extrasCount > 0 ? (
                              <Badge variant="indigo">+{extrasCount} Extra</Badge>
                            ) : null}
                          </div>
                          <p className="break-words text-sm font-medium leading-relaxed text-ink">
                            {ball.commentary || ball.description}
                          </p>
                          {aiCommentaryBySeq?.[seq]?.commentary ? (
                            <div className="mt-1.5 flex items-start gap-2 rounded-xl border border-lavender/30 bg-[#F8F3FF] px-3 py-2">
                              <Sparkles
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lavender"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <span className="mr-1.5 inline-block text-[10px] font-bold uppercase tracking-wider text-lavender">
                                  AI Commentary
                                </span>
                                <span className="break-words text-xs font-medium leading-relaxed text-ink">
                                  {aiCommentaryBySeq[seq].commentary}
                                </span>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {ball.scoreSnapshot ? (
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-extrabold text-ink">
                            {ball.scoreSnapshot.totalRuns}/{ball.scoreSnapshot.wickets}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            RR {Number(ball.scoreSnapshot.runRate || 0).toFixed(2)}
                          </p>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}

            {canLoadEarlier ? (
              <div className="mt-4 text-center">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={loadEarlierBalls}
                  disabled={loadingEarlier}
                >
                  {loadingEarlier ? 'Loading Earlier Balls...' : 'Load Earlier Deliveries'}
                </Button>
              </div>
            ) : null}
          </Card>
        </div>

        {/* Right Column: Predictions, Fan Chat, Scorecard & Details */}
        <div className="space-y-5">
          <PredictionPanel
            matchId={matchId}
            lastPredictionEvent={lastPredictionEvent}
            showHistory
            compact
          />
          <MatchChatPanel
            matchId={matchId}
            lastChatEvent={lastChatEvent}
            wsStatus={wsStatus}
          />
          <Card>
            <SectionHeader title="Match Scorecard" icon={ClipboardList} />

            {inningsList.length === 0 ? (
              <p className="mt-4 text-xs text-ink-muted">
                Innings scorecard details will appear once play starts.
              </p>
            ) : (
              <div className="mt-3 space-y-4">
                <Tabs
                  variant="underline"
                  activeKey={activeInningsTab}
                  onChange={setActiveInningsTab}
                  ariaLabel="Scorecard innings tabs"
                  items={inningsList.map((inn) => ({
                    key: String(inn.inningsNumber),
                    label: `${inn.inningsNumber === 1 ? '1st' : '2nd'} Innings (${inn.battingTeam})`,
                  }))}
                />

                {selectedInnings ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl bg-pearl px-3.5 py-3">
                      <div>
                        <p className="text-xs font-semibold text-ink-muted">
                          {selectedInnings.battingTeam} vs {selectedInnings.bowlingTeam}
                        </p>
                        <p className="mt-0.5 text-2xl font-extrabold text-ink">
                          {selectedInnings.totalRuns}/{selectedInnings.wickets}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-indigo-royal">
                          {selectedInnings.oversDisplay} overs
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          RR: {Number(selectedInnings.runRate || 0).toFixed(2)}
                        </p>
                      </div>
                    </div>

                    <dl className="space-y-2 text-xs">
                      <div className="flex justify-between border-b border-border-subtle pb-2">
                        <dt className="text-ink-muted">Innings Status</dt>
                        <dd className="font-semibold capitalize text-ink">
                          {String(selectedInnings.status || '').replace('_', ' ')}
                        </dd>
                      </div>
                      <div className="flex justify-between border-b border-border-subtle pb-2">
                        <dt className="text-ink-muted">Batting Runs</dt>
                        <dd className="font-semibold text-ink">
                          {selectedInnings.battingRuns ?? 0}
                        </dd>
                      </div>
                      <div className="flex justify-between border-b border-border-subtle pb-2">
                        <dt className="text-ink-muted">Legal Balls</dt>
                        <dd className="font-semibold text-ink">{selectedInnings.legalBalls}</dd>
                      </div>
                      <div className="flex justify-between border-b border-border-subtle pb-2">
                        <dt className="text-ink-muted">Extras Breakdown</dt>
                        <dd className="font-semibold text-ink">
                          {selectedInnings.extras?.total ?? 0} (wd {selectedInnings.extras?.wides ?? 0}, nb{' '}
                          {selectedInnings.extras?.noBalls ?? 0}, b {selectedInnings.extras?.byes ?? 0}, lb{' '}
                          {selectedInnings.extras?.legByes ?? 0})
                        </dd>
                      </div>
                      {selectedInnings.targetRuns ? (
                        <>
                          <div className="flex justify-between border-b border-border-subtle pb-2">
                            <dt className="text-ink-muted">Target</dt>
                            <dd className="font-bold text-indigo-royal">
                              {selectedInnings.targetRuns}
                            </dd>
                          </div>
                          <div className="flex justify-between border-b border-border-subtle pb-2">
                            <dt className="text-ink-muted">Runs Required</dt>
                            <dd className="font-semibold text-ink">
                              {selectedInnings.runsRequired}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-ink-muted">Balls Remaining</dt>
                            <dd className="font-semibold text-ink">
                              {selectedInnings.ballsRemaining}
                            </dd>
                          </div>
                        </>
                      ) : null}
                    </dl>
                  </div>
                ) : null}
              </div>
            )}
          </Card>

          <Card>
            <SectionHeader title="Match Details" icon={Activity} />
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">Format</dt>
                <dd className="font-semibold text-ink">{scoreData.format}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">Overs Limit</dt>
                <dd className="font-semibold text-ink">{scoreData.oversLimit} overs / innings</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">Last Persisted Seq</dt>
                <dd className="font-mono font-semibold text-indigo-royal">#{scoreData.lastSequence}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
