import { Activity, Gauge, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { Badge, Card, EmptyState, SectionHeader } from '../ui/index.js';

function MomentumIcon({ direction }) {
  if (direction === 'rising') return <TrendingUp className="h-4 w-4" aria-hidden="true" />;
  if (direction === 'falling') return <TrendingDown className="h-4 w-4" aria-hidden="true" />;
  return <Activity className="h-4 w-4" aria-hidden="true" />;
}

export function PulseIqPanel({ snapshot, explanation, onRefreshExplanation }) {
  if (!snapshot) {
    return (
      <Card>
        <EmptyState title="PulseIQ Unavailable" description="Verified match analytics could not be loaded." />
      </Card>
    );
  }

  const momentum = snapshot.momentum;
  const pressure = snapshot.pressure;
  const latest = snapshot.recentPhases?.latest;
  const previous = snapshot.recentPhases?.previous;

  return (
    <section className="space-y-5" aria-label="PulseIQ match intelligence">
      <Card>
        <SectionHeader
          title="PulseIQ"
          subtitle="Verified match intelligence — momentum is not win probability"
          icon={Gauge}
        />
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border-subtle bg-pearl/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Momentum</p>
              <Badge variant={momentum.direction === 'rising' ? 'success' : momentum.direction === 'falling' ? 'danger' : 'indigo'}>
                <MomentumIcon direction={momentum.direction} />
                {momentum.direction}
              </Badge>
            </div>
            <p className="mt-3 text-4xl font-extrabold text-indigo-royal">
              {momentum.index ?? '—'}<span className="text-base text-ink-muted">/100</span>
            </p>
            <p className="mt-2 text-xs text-ink-muted">
              {momentum.team || 'Batting team'} • {momentum.legalDeliveriesAnalyzed} legal deliveries • seq #{snapshot.sourceSequence?.last ?? 0}
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
              <div className="kb-accent-gradient h-full rounded-full" style={{ width: `${momentum.index ?? 0}%` }} />
            </div>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-pearl/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Batting Pressure</p>
              <Badge variant={pressure.index !== null && pressure.index >= 70 ? 'danger' : 'lavender'}>
                {pressure.dataAvailable ? `${pressure.index}/100` : 'No data'}
              </Badge>
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              {pressure.wicketsRemaining} wickets remaining
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-white p-2">
                <dt className="text-ink-muted">Dot balls</dt>
                <dd className="mt-1 font-bold">{pressure.dotBallPercentage ?? '—'}%</dd>
              </div>
              <div className="rounded-xl bg-white p-2">
                <dt className="text-ink-muted">CRR</dt>
                <dd className="mt-1 font-bold">{pressure.currentRunRate ?? '—'}</dd>
              </div>
              <div className="rounded-xl bg-white p-2">
                <dt className="text-ink-muted">RRR</dt>
                <dd className="mt-1 font-bold">{pressure.requiredRunRate ?? '—'}</dd>
              </div>
              <div className="rounded-xl bg-white p-2">
                <dt className="text-ink-muted">Overs left</dt>
                <dd className="mt-1 font-bold">{pressure.oversRemaining ?? '—'}</dd>
              </div>
            </dl>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <SectionHeader title="Recent Phases" subtitle="Rolling 12-legal-ball comparison" icon={Activity} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[['Latest', latest], ['Previous', previous]].map(([label, phase]) => (
              <div key={label} className="rounded-2xl border border-border-subtle p-3">
                <p className="text-xs font-bold text-ink-muted">{label}</p>
                {phase?.dataAvailable ? (
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between"><dt>Runs</dt><dd className="font-bold">{phase.runs}</dd></div>
                    <div className="flex justify-between"><dt>Wickets</dt><dd className="font-bold">{phase.wickets}</dd></div>
                    <div className="flex justify-between"><dt>Run rate</dt><dd className="font-bold">{phase.runRate}</dd></div>
                    <div className="flex justify-between"><dt>Boundaries</dt><dd className="font-bold">{phase.boundaries}</dd></div>
                    <div className="flex justify-between"><dt>Dots</dt><dd className="font-bold">{phase.dotBalls}</dd></div>
                  </dl>
                ) : (
                  <p className="mt-3 text-xs text-ink-muted">Insufficient persisted deliveries.</p>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <SectionHeader title="Turning Points" subtitle="Latest 20 meaningful persisted events" icon={Sparkles} />
          {snapshot.turningPoints?.length ? (
            <ol className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {snapshot.turningPoints.slice(-8).reverse().map((point) => (
                <li key={`${point.sequence}-${point.eventType}`} className="rounded-xl border border-border-subtle bg-pearl/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-indigo-royal">#{point.sequence} • {point.ballDisplay}</span>
                    <Badge variant={point.impact === 'major' ? 'danger' : 'lavender'}>{point.eventType}</Badge>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink">{point.explanation}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-xs text-ink-muted">No meaningful turning points detected in the available deliveries.</p>
          )}
        </Card>
      </div>

      {snapshot.historicalContext ? (
        <Card>
          <SectionHeader
            title="Historical IPL Context"
            subtitle="Supplementary Cricsheet data — not current-match facts"
            icon={Activity}
          />
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {snapshot.historicalContext.teamHeadToHead ? (
              <div className="rounded-2xl border border-border-subtle p-3">
                <p className="text-xs font-bold text-ink-muted">Team head-to-head</p>
                <p className="mt-2 text-sm font-semibold text-ink">
                  {snapshot.historicalContext.teamHeadToHead.teamA} vs{' '}
                  {snapshot.historicalContext.teamHeadToHead.teamB}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {snapshot.historicalContext.teamHeadToHead.matches} matches
                  {snapshot.historicalContext.teamHeadToHead.dateCoverage?.first
                    ? ` • ${String(snapshot.historicalContext.teamHeadToHead.dateCoverage.first).slice(0, 10)}`
                    : ''}
                  {snapshot.historicalContext.teamHeadToHead.dateCoverage?.last
                    ? ` to ${String(snapshot.historicalContext.teamHeadToHead.dateCoverage.last).slice(0, 10)}`
                    : ''}
                </p>
              </div>
            ) : null}
            {snapshot.historicalContext.venue ? (
              <div className="rounded-2xl border border-border-subtle p-3">
                <p className="text-xs font-bold text-ink-muted">Venue history</p>
                <p className="mt-2 text-sm font-semibold text-ink">
                  {snapshot.historicalContext.venue.venue}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {snapshot.historicalContext.venue.sampleSize?.matches || 0} matches
                  {snapshot.historicalContext.venue.dateCoverage?.first
                    ? ` • ${String(snapshot.historicalContext.venue.dateCoverage.first).slice(0, 10)}`
                    : ''}
                  {snapshot.historicalContext.venue.dateCoverage?.last
                    ? ` to ${String(snapshot.historicalContext.venue.dateCoverage.last).slice(0, 10)}`
                    : ''}
                </p>
              </div>
            ) : (
              <p className="text-xs text-ink-muted">No sufficiently reliable venue history is available.</p>
            )}
          </div>
          <p className="mt-3 text-[11px] text-ink-muted">
            {snapshot.historicalContext.attribution}
          </p>
        </Card>
      ) : null}

      <Card>
        <SectionHeader title="AI Match Explainer" subtitle="Factual fallback remains available if Gemini is unavailable" icon={Sparkles} />
        <div className="mt-4 rounded-2xl border border-lavender/30 bg-[#F8F3FF] p-4">
          <p className="text-sm leading-relaxed text-ink">
            {explanation?.explanation || 'Verified PulseIQ statistics are available; AI explanation has not loaded yet.'}
          </p>
          {explanation?.supportingSequences?.length ? (
            <p className="mt-3 text-xs text-ink-muted">
              Supporting sequences: {explanation.supportingSequences.join(', ')}
            </p>
          ) : null}
          {explanation?.status === 'failed' || explanation?.fallback ? (
            <Badge variant="gold" className="mt-3">AI unavailable — deterministic fallback</Badge>
          ) : null}
          {onRefreshExplanation ? (
            <button type="button" onClick={onRefreshExplanation} className="mt-3 text-xs font-bold text-indigo-royal underline">
              Refresh AI explanation
            </button>
          ) : null}
        </div>
      </Card>
    </section>
  );
}
