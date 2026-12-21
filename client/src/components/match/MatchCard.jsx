import { Calendar, MapPin, PlayCircle, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card } from '../ui/index.js';
import { formatMatchDate, getStatusBadgeVariant } from '../../utils/formatters.js';

export function TeamBadge({ shortName = 'TM', size = 'md' }) {
  const code = String(shortName).toUpperCase().slice(0, 4);
  const sizeClass =
    size === 'lg'
      ? 'h-12 w-12 text-xs sm:h-14 sm:w-14 sm:text-sm'
      : size === 'sm'
        ? 'h-8 w-8 text-[10px]'
        : 'h-10 w-10 text-xs';

  const colorMap = {
    IND: 'bg-linear-to-b from-[#FF9933] via-white to-[#138808] text-ink border border-border-subtle',
    AUS: 'bg-[#0B2D71] text-soft-gold border border-white/30',
    PAK: 'bg-[#01411C] text-white border border-white/25',
    ENG: 'bg-white text-wicket border border-border-subtle',
  };

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-extrabold shadow-xs ${sizeClass} ${
        colorMap[code] || 'bg-[#ECE9FD] text-indigo-royal border border-indigo-royal/20'
      }`}
    >
      {code}
    </span>
  );
}

export function MatchCard({ match, scoreSummary }) {
  const innings1 = scoreSummary?.innings?.find((i) => i.inningsNumber === 1);
  const innings2 = scoreSummary?.innings?.find((i) => i.inningsNumber === 2);

  const getTeamScoreText = (shortName) => {
    const inn = [innings2, innings1].find((item) => item?.battingTeam === shortName);
    if (!inn) return null;
    return `${inn.totalRuns}/${inn.wickets} (${inn.oversDisplay})`;
  };

  const scoreA = getTeamScoreText(match.teamA?.shortName);
  const scoreB = getTeamScoreText(match.teamB?.shortName);

  return (
    <Card className="flex flex-col justify-between gap-4 transition hover:border-indigo-royal/35">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={getStatusBadgeVariant(match.status)}>
              {match.status === 'live' ? (
                <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
              ) : null}
              {String(match.status || 'upcoming').toUpperCase()}
            </Badge>
            <Badge variant="indigo">{match.format || 'T20'}</Badge>
            {match.isDemo || match.id === 'demo' ? <Badge variant="gold">Demo</Badge> : null}
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {formatMatchDate(match.scheduledAt)}
          </span>
        </div>

        <div>
          <h3 className="text-base font-bold text-ink">{match.title}</h3>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink-muted">
            <Trophy className="h-3.5 w-3.5 text-soft-gold" aria-hidden="true" />
            <span>{match.tournament}</span>
            <span aria-hidden="true">•</span>
            <MapPin className="h-3.5 w-3.5 text-rose-pink" aria-hidden="true" />
            <span>{match.venue}</span>
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-border-subtle bg-pearl/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamBadge shortName={match.teamA?.shortName} size="sm" />
              <span className="truncate text-sm font-semibold text-ink">{match.teamA?.name}</span>
            </div>
            <span className="text-sm font-extrabold text-ink">
              {scoreA || (match.status === 'upcoming' ? 'Yet to bat' : '—')}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamBadge shortName={match.teamB?.shortName} size="sm" />
              <span className="truncate text-sm font-semibold text-ink">{match.teamB?.name}</span>
            </div>
            <span className="text-sm font-extrabold text-ink">
              {scoreB || (match.status === 'upcoming' ? 'Yet to bat' : '—')}
            </span>
          </div>
        </div>

        {scoreSummary?.resultSummary ? (
          <p className="text-xs font-semibold text-indigo-royal">{scoreSummary.resultSummary}</p>
        ) : null}
      </div>

      <Link to={`/matches/${encodeURIComponent(match.id)}`} className="block">
        <Button variant={match.status === 'live' ? 'gradient' : 'primary'} size="md" className="w-full">
          <PlayCircle className="h-4 w-4" aria-hidden="true" />
          Open Match Centre
        </Button>
      </Link>
    </Card>
  );
}
