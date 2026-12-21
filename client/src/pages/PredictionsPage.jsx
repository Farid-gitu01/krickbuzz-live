import { useEffect, useState } from 'react';
import { MessageSquareMore } from 'lucide-react';
import { PredictionPanel } from '../components/predictions/PredictionPanel.jsx';
import { Badge, Card, EmptyState, ErrorState, SectionHeader, Skeleton } from '../components/ui/index.js';
import { useLiveMatchData } from '../hooks/useLiveMatchData.js';
import { fetchMatches } from '../services/matchService.js';

export function PredictionsPage() {
  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [loadError, setLoadError] = useState('');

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
        if (active) setLoadError(err?.message || 'Unable to load matches.');
      })
      .finally(() => {
        if (active) setLoadingMatches(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const { scoreData, lastPredictionEvent } = useLiveMatchData(selectedMatchId || null);

  if (loadingMatches) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (loadError) {
    return <ErrorState title="Could Not Load Matches" message={loadError} />;
  }

  if (matches.length === 0) {
    return (
      <EmptyState
        icon={MessageSquareMore}
        title="No Matches Available"
        description="Matches will appear here for over-by-over predictions once available."
      />
    );
  }

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader
          title="Over Predictions"
          subtitle="Predict total runs scored in the upcoming over (0-5, 6-10, 11+)"
          icon={MessageSquareMore}
          actionSlot={<Badge variant="gold">10 pts exact • 3 pts adjacent</Badge>}
        />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {matches.map((m) => {
            const active = m.id === selectedMatchId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMatchId(m.id)}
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

        {scoreData?.currentScore ? (
          <p className="mt-3 text-xs text-ink-muted">
            Current Score: <strong className="text-ink">{scoreData.currentScore.battingTeam}</strong>{' '}
            {scoreData.currentScore.totalRuns}/{scoreData.currentScore.wickets} (
            {scoreData.currentScore.oversDisplay} ov)
          </p>
        ) : null}
      </Card>

      {selectedMatchId ? (
        <PredictionPanel
          matchId={selectedMatchId}
          lastPredictionEvent={lastPredictionEvent}
          showHistory
        />
      ) : null}
    </div>
  );
}
