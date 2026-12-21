import { useCallback, useEffect, useMemo, useState } from 'react';
import { PlayCircle, Radio, RefreshCw } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { MatchCard } from '../components/match/MatchCard.jsx';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
  Tabs,
} from '../components/ui/index.js';
import { fetchMatches, fetchMatchScore } from '../services/matchService.js';

export function LiveMatchesPage() {
  const [searchParams] = useSearchParams();
  const queryText = (searchParams.get('q') || '').trim().toLowerCase();

  const [filterTab, setFilterTab] = useState('all');
  const [matches, setMatches] = useState([]);
  const [scoresById, setScoresById] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchMatches({ limit: 50 });
      const list = res.matches || [];
      setMatches(list);

      const scorePairs = await Promise.all(
        list.map(async (m) => {
          try {
            const score = await fetchMatchScore(m.id);
            return [m.id, score];
          } catch {
            return [m.id, null];
          }
        })
      );
      setScoresById(Object.fromEntries(scorePairs));
    } catch (err) {
      setError(err?.message || 'Unable to load matches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (filterTab !== 'all' && m.status !== filterTab) {
        return false;
      }
      if (queryText) {
        const haystack = [
          m.id,
          m.title,
          m.tournament,
          m.venue,
          m.teamA?.name,
          m.teamA?.shortName,
          m.teamB?.name,
          m.teamB?.shortName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(queryText);
      }
      return true;
    });
  }, [matches, filterTab, queryText]);

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader
          title="Live Matches & Match Centre"
          subtitle={
            queryText
              ? `Filtered by "${queryText}"`
              : 'Select any match to open its live scoreboard and real-time ball stream'
          }
          icon={PlayCircle}
          actionSlot={
            <Button variant="secondary" size="sm" onClick={loadMatches}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          }
        />

        <div className="mt-4">
          <Tabs
            activeKey={filterTab}
            onChange={setFilterTab}
            ariaLabel="Filter matches by status"
            items={[
              { key: 'all', label: `All (${matches.length})` },
              { key: 'live', label: 'Live' },
              { key: 'upcoming', label: 'Upcoming' },
              { key: 'completed', label: 'Completed' },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[1, 2].map((item) => (
            <Card key={item} className="space-y-3">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-10 w-full rounded-full" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Failed to Load Matches" message={error} onRetry={loadMatches} />
      ) : filteredMatches.length === 0 ? (
        <EmptyState
          icon={Radio}
          title="No Matching Matches Found"
          description="Try switching the status filter or clearing your search query."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredMatches.map((match) => (
            <MatchCard
              key={match.id}
              match={match}
              scoreSummary={scoresById[match.id] || null}
            />
          ))}
        </div>
      )}
    </div>
  );
}
