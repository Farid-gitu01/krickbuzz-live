export function formatMatchDate(isoDate) {
  if (!isoDate) return 'Schedule TBD';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Schedule TBD';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getStatusBadgeVariant(status) {
  if (status === 'live') return 'live';
  if (status === 'completed') return 'indigo';
  return 'neutral';
}

export function getBallAccent(ball) {
  if (ball?.isWicket) {
    return {
      dot: 'bg-wicket',
      pill: 'bg-[#FEECEC] text-wicket border border-wicket/25',
      label: 'W',
    };
  }
  if (ball?.extraType === 'wide' || ball?.extraType === 'no_ball') {
    return {
      dot: 'bg-rose-pink',
      pill: 'bg-[#FDE9F3] text-rose-pink border border-rose-pink/25',
      label: ball.extraType === 'wide' ? `${ball.extraRuns ?? 1}wd` : `${ball.totalRuns ?? ball.runs ?? 1}nb`,
    };
  }
  const runs = ball?.totalRuns ?? ball?.runs ?? 0;
  if (runs === 6) {
    return {
      dot: 'bg-soft-gold',
      pill: 'bg-[#FEF6E2] text-[#9A6500] border border-soft-gold/50',
      label: '6',
    };
  }
  if (runs === 4) {
    return {
      dot: 'bg-lavender',
      pill: 'bg-[#F5E8FF] text-lavender border border-lavender/30',
      label: '4',
    };
  }
  if (runs === 0) {
    return {
      dot: 'bg-silver',
      pill: 'bg-pearl text-ink-muted border border-border-subtle',
      label: '0',
    };
  }
  return {
    dot: 'bg-indigo-royal',
    pill: 'bg-[#ECE9FD] text-indigo-royal border border-indigo-royal/20',
    label: String(runs),
  };
}

export function buildRunRateSeries(balls = []) {
  const byInnings = { 1: [], 2: [] };
  const sorted = [...balls].sort((a, b) => (a.seq ?? a.sequence ?? 0) - (b.seq ?? b.sequence ?? 0));

  for (const ball of sorted) {
    const inn = ball.inningsNumber === 2 ? 2 : 1;
    const rr = ball.scoreSnapshot?.runRate;
    if (typeof rr === 'number') {
      byInnings[inn].push({
        seq: ball.seq ?? ball.sequence,
        overs: ball.ballDisplay || `${ball.overNumber}.${ball.ballInOver}`,
        runRate: rr,
      });
    }
  }
  return byInnings;
}
