import { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Lock, MessageSquareMore, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  fetchMatchPredictionHistory,
  fetchMatchPredictions,
  submitMatchPrediction,
} from '../../services/predictionService.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
} from '../ui/index.js';

const BUCKETS = ['0-5', '6-10', '11+'];

function getStatusBadge(status) {
  if (status === 'open') return { variant: 'success', label: 'Open' };
  if (status === 'locked') return { variant: 'gold', label: 'Locked' };
  if (status === 'settled') return { variant: 'indigo', label: 'Settled' };
  return { variant: 'neutral', label: status || 'Closed' };
}

export function PredictionPanel({
  matchId,
  lastPredictionEvent = null,
  showHistory = true,
  compact = false,
}) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const isFan = isAuthenticated && user?.role === 'fan';

  const [state, setState] = useState(null);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState({ totalPredictions: 0, settledCount: 0, totalPoints: 0 });
  const [selectedBucket, setSelectedBucket] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadPredictions = useCallback(async () => {
    if (!matchId || !isFan) return;
    setLoading(true);
    setError('');
    try {
      const [predRes, histRes] = await Promise.all([
        fetchMatchPredictions(matchId),
        fetchMatchPredictionHistory(matchId),
      ]);
      setState(predRes);
      setHistory(histRes.predictions || []);
      setSummary(histRes.summary || { totalPredictions: 0, settledCount: 0, totalPoints: 0 });

      if (predRes?.currentPrediction?.bucket) {
        setSelectedBucket(predRes.currentPrediction.bucket);
      } else {
        setSelectedBucket((prev) => (BUCKETS.includes(prev) ? prev : '6-10'));
      }
    } catch (err) {
      setError(err?.message || 'Unable to load predictions.');
    } finally {
      setLoading(false);
    }
  }, [matchId, isFan]);

  useEffect(() => {
    loadPredictions();
  }, [loadPredictions]);

  useEffect(() => {
    if (lastPredictionEvent && isFan && lastPredictionEvent.matchId === matchId) {
      loadPredictions();
    }
  }, [lastPredictionEvent, isFan, matchId, loadPredictions]);

  const handleSubmit = async () => {
    if (!state?.openWindow?.canPredict || !state.openWindow.over || !selectedBucket) {
      return;
    }
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const res = await submitMatchPrediction(matchId, {
        innings: state.openWindow.innings,
        over: state.openWindow.over,
        bucket: selectedBucket,
      });
      setFeedback(
        res.created
          ? `Prediction submitted for Innings ${state.openWindow.innings}, Over ${state.openWindow.over}.`
          : `Prediction updated to ${selectedBucket} for Innings ${state.openWindow.innings}, Over ${state.openWindow.over}.`
      );
      await loadPredictions();
    } catch (err) {
      setError(err?.message || 'Could not submit prediction.');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <Card className="space-y-3">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }

  if (!isAuthenticated) {
    return (
      <Card className="space-y-3">
        <SectionHeader
          title="Over Predictions"
          subtitle="Predict total runs in the next over (10 pts exact, 3 pts adjacent)"
          icon={MessageSquareMore}
          actionSlot={<Badge variant="gold">Fan Feature</Badge>}
        />
        <p className="text-xs text-ink-muted">
          Sign in as a fan on your Profile page to place and track over predictions for this match.
        </p>
        <Link to="/profile" className="inline-block">
          <Button variant="gradient" size="sm">
            Sign In as Fan
          </Button>
        </Link>
      </Card>
    );
  }

  if (user?.role !== 'fan') {
    return (
      <Card className="space-y-2">
        <SectionHeader title="Over Predictions" icon={MessageSquareMore} />
        <p className="text-xs text-ink-muted">
          Predictions are restricted to fan accounts. Signed in as <strong>{user?.role}</strong>.
        </p>
      </Card>
    );
  }

  if (loading && !state) {
    return (
      <Card className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }

  if (error && !state) {
    return <ErrorState title="Predictions Unavailable" message={error} onRetry={loadPredictions} />;
  }

  const openWindow = state?.openWindow;
  const currentPred = state?.currentPrediction;
  const isLocked = currentPred && currentPred.status !== 'open';
  const canSubmit = Boolean(openWindow?.canPredict && !isLocked && !submitting);

  const activeBadge = currentPred
    ? getStatusBadge(currentPred.status)
    : openWindow?.canPredict
      ? { variant: 'success', label: 'Window Open' }
      : { variant: 'neutral', label: 'Closed' };

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <SectionHeader
          title="Over Predictions"
          subtitle={
            openWindow?.canPredict
              ? `Target: Innings ${openWindow.innings} • Over ${openWindow.over}`
              : openWindow?.reason || 'No open prediction window'
          }
          icon={MessageSquareMore}
          actionSlot={<Badge variant={activeBadge.variant}>{activeBadge.label}</Badge>}
        />

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-wicket/30 bg-[#FFF5F5] px-3 py-2 text-xs font-medium text-wicket"
          >
            {error}
          </div>
        ) : null}

        {feedback ? (
          <div className="flex items-center gap-2 rounded-xl border border-live/30 bg-[#E8FAF3] px-3 py-2 text-xs font-medium text-ink">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-live" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        ) : null}

        {openWindow?.canPredict ? (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              {BUCKETS.map((bucket) => {
                const isSelected = selectedBucket === bucket;
                return (
                  <button
                    key={bucket}
                    type="button"
                    disabled={!canSubmit}
                    onClick={() => setSelectedBucket(bucket)}
                    className={`cursor-pointer rounded-2xl border px-3 py-3 text-center transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected
                        ? 'kb-brand-gradient border-transparent text-white shadow-(--shadow-nav)'
                        : 'border-border-subtle bg-pearl text-ink hover:border-indigo-royal/40'
                    }`}
                  >
                    <span className="block text-base font-extrabold sm:text-lg">{bucket}</span>
                    <span className={`text-[11px] ${isSelected ? 'text-white/85' : 'text-ink-muted'}`}>
                      runs
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-pearl px-3.5 py-2.5">
              <div className="text-xs text-ink-muted">
                {isLocked ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Lock className="h-3.5 w-3.5 text-soft-gold" aria-hidden="true" />
                    Locked for Over {openWindow.over} ({currentPred.bucket})
                  </span>
                ) : currentPred ? (
                  <span>
                    Saved: <strong className="text-indigo-royal">{currentPred.bucket}</strong> (editable
                    until over starts)
                  </span>
                ) : (
                  <span>Exact: 10 pts • Adjacent: 3 pts</span>
                )}
              </div>

              <Button
                variant="gradient"
                size="sm"
                disabled={!canSubmit || !selectedBucket}
                onClick={handleSubmit}
              >
                {submitting
                  ? 'Saving...'
                  : currentPred
                    ? 'Update Prediction'
                    : 'Submit Prediction'}
              </Button>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-border-subtle bg-pearl/70 px-4 py-4 text-xs text-ink-muted">
            {openWindow?.reason || 'Predictions are currently closed for this match.'}
          </div>
        )}

        {state?.latestSettled ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-royal/20 bg-[#F4F2FE] px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Sparkles className="h-3.5 w-3.5 text-indigo-royal" aria-hidden="true" />
              Last settled: Inn {state.latestSettled.innings}, Ov {state.latestSettled.over} (
              {state.latestSettled.bucket} vs actual {state.latestSettled.actualRuns} runs)
            </span>
            <Badge variant={state.latestSettled.points > 0 ? 'goldSolid' : 'neutral'}>
              +{state.latestSettled.points} pts
            </Badge>
          </div>
        ) : null}
      </Card>

      {showHistory ? (
        <Card className="space-y-3">
          <SectionHeader
            title="Your Prediction History"
            subtitle={`${summary.settledCount} settled • ${summary.totalPoints} total points`}
            icon={Award}
            actionSlot={<Badge variant="indigo">{summary.totalPoints} pts</Badge>}
          />

          {history.length === 0 ? (
            <EmptyState
              icon={MessageSquareMore}
              title="No Predictions Yet"
              description="Submit an over prediction above to track your accuracy and points."
              className="py-6"
            />
          ) : (
            <ul className={`space-y-2 ${compact ? 'max-h-64 overflow-y-auto pr-1' : ''}`}>
              {history.map((item) => {
                const badge = getStatusBadge(item.status);
                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-pearl/60 px-3 py-2.5 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-ink">
                        Inn {item.innings} • Over {item.over}{' '}
                        <span className="ml-1 font-semibold text-indigo-royal">
                          [{item.bucket}]
                        </span>
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {item.status === 'settled'
                          ? `Actual: ${item.actualRuns} run${item.actualRuns === 1 ? '' : 's'}`
                          : item.status === 'locked'
                            ? 'Over in progress — awaiting over completion'
                            : 'Open — editable until first ball of over'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      {item.status === 'settled' ? (
                        <Badge variant={item.points > 0 ? 'goldSolid' : 'neutral'}>
                          +{item.points} pts
                        </Badge>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
