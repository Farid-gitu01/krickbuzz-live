import { useCallback, useEffect, useState } from 'react';
import { Activity, Pause, Play, RefreshCw, RotateCcw, Square } from 'lucide-react';
import {
  controlAdminSimulator,
  fetchAdminSimulatorStatus,
} from '../../services/adminService.js';
import { Badge, Button, Card, ErrorState, Modal, SectionHeader, Skeleton } from '../ui/index.js';

function getSimBadgeVariant(simStatus) {
  if (simStatus === 'running') return 'live';
  if (simStatus === 'paused') return 'gold';
  return 'neutral';
}

export function AdminSimulatorPanel({ match, onStatusChanged }) {
  const matchId = match?.id || '';
  const [simStatus, setSimStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [confirmStopOpen, setConfirmStopOpen] = useState(false);

  const loadStatus = useCallback(async () => {
    if (!matchId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminSimulatorStatus(matchId);
      setSimStatus(res);
    } catch (err) {
      setError(err?.message || 'Unable to fetch simulator status.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    setFeedback('');
    loadStatus();
  }, [loadStatus]);

  const executeControl = async (action) => {
    if (!matchId || acting) return;
    setActing(action);
    setError('');
    setFeedback('');
    try {
      const res = await controlAdminSimulator(matchId, action);
      if (res?.status) {
        setSimStatus(res.status);
      } else {
        await loadStatus();
      }
      setFeedback(`Simulator action "${action}" completed for ${matchId}.`);
      if (onStatusChanged) {
        onStatusChanged();
      }
    } catch (err) {
      setError(err?.message || `Failed to ${action} simulator.`);
    } finally {
      setActing('');
      setConfirmStopOpen(false);
    }
  };

  if (!matchId) {
    return (
      <Card>
        <p className="text-xs text-ink-muted">Select a match to manage its live simulator.</p>
      </Card>
    );
  }

  const currentSimState = simStatus?.simulationStatus || (simStatus?.isRunning ? 'running' : 'idle');
  const isCompleted = simStatus?.matchStatus === 'completed';

  return (
    <Card className="space-y-4">
      <SectionHeader
        title="Live Simulator Controls"
        subtitle={`${match.title} (${matchId})`}
        icon={Activity}
        actionSlot={
          <div className="flex items-center gap-2">
            <Badge variant={getSimBadgeVariant(currentSimState)}>
              {currentSimState.toUpperCase()}
            </Badge>
            <Button type="button" variant="secondary" size="sm" onClick={loadStatus} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </Button>
          </div>
        }
      />

      {loading && !simStatus ? (
        <Skeleton className="h-24 w-full" />
      ) : error && !simStatus ? (
        <ErrorState title="Simulator Status Unavailable" message={error} onRetry={loadStatus} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-semibold text-ink-muted">Match Status</p>
              <p className="mt-0.5 text-sm font-bold capitalize text-ink">
                {simStatus?.matchStatus || match.status}
              </p>
            </div>
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-semibold text-ink-muted">Innings</p>
              <p className="mt-0.5 text-sm font-bold text-ink">
                {simStatus?.currentInnings ? `Innings ${simStatus.currentInnings}` : 'Not started'}
              </p>
            </div>
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-semibold text-ink-muted">Score</p>
              <p className="mt-0.5 text-sm font-bold text-indigo-royal">
                {simStatus?.score
                  ? `${simStatus.score.battingTeam} ${simStatus.score.totalRuns}/${simStatus.score.wickets} (${simStatus.score.oversDisplay})`
                  : '0/0 (0.0)'}
              </p>
            </div>
            <div className="rounded-xl bg-pearl p-3">
              <p className="text-[11px] font-semibold text-ink-muted">Last Ball Seq</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-ink">
                #{simStatus?.lastSequence ?? 0}
              </p>
            </div>
          </div>

          {match.isDemo || matchId === 'demo' ? (
            <p className="rounded-xl border border-indigo-royal/20 bg-[#F4F2FE] px-3 py-2 text-[11px] font-medium text-indigo-royal">
              Permanent demo match: keep continuous simulation active for fan testing.
            </p>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-xl border border-wicket/30 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-wicket">
              {error}
            </p>
          ) : null}
          {feedback ? (
            <p role="status" className="rounded-xl border border-[#16B879]/30 bg-[#ECFDF5] px-3 py-2 text-xs font-medium text-[#117A50]">
              {feedback}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={Boolean(acting) || isCompleted || currentSimState === 'running' || currentSimState === 'paused'}
              onClick={() => executeControl('start')}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {acting === 'start' ? 'Starting...' : 'Start'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={Boolean(acting) || isCompleted || currentSimState !== 'running'}
              onClick={() => executeControl('pause')}
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              {acting === 'pause' ? 'Pausing...' : 'Pause'}
            </Button>

            <Button
              type="button"
              variant="gradient"
              size="sm"
              disabled={Boolean(acting) || isCompleted || currentSimState !== 'paused'}
              onClick={() => executeControl('resume')}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {acting === 'resume' ? 'Resuming...' : 'Resume'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={Boolean(acting) || (currentSimState !== 'running' && currentSimState !== 'paused')}
              onClick={() => setConfirmStopOpen(true)}
            >
              <Square className="h-3.5 w-3.5 text-wicket" aria-hidden="true" />
              {acting === 'stop' ? 'Stopping...' : 'Stop'}
            </Button>
          </div>
        </>
      )}

      <Modal
        isOpen={confirmStopOpen}
        onClose={() => setConfirmStopOpen(false)}
        title="Stop Match Simulator?"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">
            Stopping the simulator halts automatic delivery generation for <span className="font-semibold text-ink">{matchId}</span> without altering persisted ball history.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmStopOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={() => executeControl('stop')}>
              Confirm Stop
            </Button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}
