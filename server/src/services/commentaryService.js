const DISMISSAL_LABELS = {
  bowled: 'Clean bowled',
  caught: 'Caught out',
  lbw: 'Trapped LBW',
  run_out: 'Run out',
  stumped: 'Stumped',
  hit_wicket: 'Hit wicket',
};

function formatMatchup(bowlerName, batterName) {
  const bowler = typeof bowlerName === 'string' ? bowlerName.trim() : '';
  const batter = typeof batterName === 'string' ? batterName.trim() : '';

  if (bowler && batter) {
    return `${bowler} to ${batter}`;
  }
  if (bowler) {
    return `${bowler} bowls`;
  }
  if (batter) {
    return `Delivery to ${batter}`;
  }
  return 'Delivery';
}

function formatDeliveryPrefix(ball) {
  const extraType = ball.extraType || 'none';
  const overNum = Number.isInteger(ball.overNumber) && ball.overNumber > 0 ? ball.overNumber : 1;

  if (extraType === 'wide' || ball.isLegalDelivery === false && extraType !== 'no_ball') {
    return `Over ${overNum} (Wide, extra delivery)`;
  }
  if (extraType === 'no_ball') {
    return `Over ${overNum} (No-ball, extra delivery)`;
  }

  const ballRef =
    typeof ball.ballDisplay === 'string' && ball.ballDisplay.trim()
      ? ball.ballDisplay.trim()
      : `${Math.max(0, overNum - 1)}.${ball.ballInOver ?? 1}`;

  return ballRef;
}

export function generateBallCommentary(ball) {
  if (!ball || typeof ball !== 'object') {
    return '';
  }

  const extraType = ball.extraType || 'none';
  const batterRuns = Math.max(0, Number(ball.batterRuns) || 0);
  const extraRuns = Math.max(0, Number(ball.extraRuns) || 0);
  const totalRuns = Math.max(0, Number(ball.totalRuns ?? ball.runs ?? batterRuns + extraRuns) || 0);
  const isWicket = Boolean(ball.isWicket) && ball.wicketType && ball.wicketType !== 'none';

  const prefix = formatDeliveryPrefix(ball);
  const matchup = formatMatchup(ball.bowlerName, ball.batterName);

  if (isWicket) {
    const dismissalText = DISMISSAL_LABELS[ball.wicketType] || 'Dismissed';
    const dismissed =
      (typeof ball.dismissedPlayer === 'string' && ball.dismissedPlayer.trim()) ||
      (typeof ball.batterName === 'string' && ball.batterName.trim()) ||
      '';
    const whoText = dismissed ? `, ${dismissed} departs` : '';

    if (extraType === 'wide') {
      return `${prefix} — ${matchup}, OUT! ${dismissalText}${whoText} off a wide (+${extraRuns} extra).`;
    }
    if (extraType === 'no_ball') {
      const batNote = batterRuns > 0 ? ` and ${batterRuns} off the bat` : '';
      return `${prefix} — ${matchup}, OUT! ${dismissalText}${whoText} on a no-ball (${extraRuns} extra${batNote}).`;
    }
    if (extraType === 'bye' || extraType === 'leg_bye') {
      const extraLabel = extraType === 'bye' ? 'bye' : 'leg-bye';
      return `${prefix} — ${matchup}, OUT! ${dismissalText}${whoText} (${extraRuns} ${extraLabel} run${extraRuns === 1 ? '' : 's'}).`;
    }
    if (batterRuns > 0) {
      return `${prefix} — ${matchup}, OUT! ${dismissalText}${whoText} (${batterRuns} run${batterRuns === 1 ? '' : 's'} completed).`;
    }
    return `${prefix} — ${matchup}, OUT! ${dismissalText}${whoText}.`;
  }

  if (extraType === 'wide') {
    const runWord = extraRuns === 1 ? 'extra run' : 'extra runs';
    return `${prefix} — ${matchup}, wide ball called, ${extraRuns} ${runWord} added and delivery to be re-bowled.`;
  }

  if (extraType === 'no_ball') {
    const extraWord = extraRuns === 1 ? '1 extra' : `${extraRuns} extras`;
    if (batterRuns === 6) {
      return `${prefix} — ${matchup}, no-ball! Launched for SIX off the bat (${totalRuns} total: 6 bat, ${extraWord}), delivery to be re-bowled.`;
    }
    if (batterRuns === 4) {
      return `${prefix} — ${matchup}, no-ball! Driven for FOUR (${totalRuns} total: 4 bat, ${extraWord}), delivery to be re-bowled.`;
    }
    if (batterRuns > 0) {
      return `${prefix} — ${matchup}, no-ball! ${batterRuns} run${batterRuns === 1 ? '' : 's'} off the bat plus ${extraWord} (${totalRuns} total), delivery to be re-bowled.`;
    }
    return `${prefix} — ${matchup}, no-ball! ${extraRuns} extra run${extraRuns === 1 ? '' : 's'} conceded, delivery to be re-bowled.`;
  }

  if (extraType === 'bye' || extraType === 'leg_bye') {
    const singular = extraType === 'bye' ? 'bye' : 'leg-bye';
    const plural = extraType === 'bye' ? 'byes' : 'leg-byes';
    if (extraRuns === 4) {
      return `${prefix} — ${matchup}, ${singular} boundary! ${extraRuns} ${plural} added to the total.`;
    }
    return `${prefix} — ${matchup}, ${extraRuns} ${extraRuns === 1 ? singular : plural} taken.`;
  }

  if (batterRuns === 0) {
    return `${prefix} — ${matchup}, dot ball, solidly defended for no run.`;
  }
  if (batterRuns === 1) {
    return `${prefix} — ${matchup}, worked away into a gap for 1 run.`;
  }
  if (batterRuns === 2) {
    return `${prefix} — ${matchup}, good running between the wickets for 2 runs.`;
  }
  if (batterRuns === 3) {
    return `${prefix} — ${matchup}, well placed in the outfield for 3 runs.`;
  }
  if (batterRuns === 4) {
    return `${prefix} — ${matchup}, FOUR! Driven crisply to the boundary for 4 runs.`;
  }
  if (batterRuns === 6) {
    return `${prefix} — ${matchup}, SIX! Struck cleanly over the boundary for 6 runs.`;
  }

  return `${prefix} — ${matchup}, ${totalRuns} runs scored.`;
}
