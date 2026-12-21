import {
  calculateOversDisplay,
  calculateRunRate,
  computeMatchResult,
  VALID_WICKET_TYPES,
} from '../services/scoringService.js';

const SQUADS = {
  IND: [
    { id: 'ind-1', name: 'R. Sharma' },
    { id: 'ind-2', name: 'Y. Jaiswal' },
    { id: 'ind-3', name: 'V. Kohli' },
    { id: 'ind-4', name: 'S. Yadav' },
    { id: 'ind-5', name: 'R. Pant' },
    { id: 'ind-6', name: 'H. Pandya' },
    { id: 'ind-7', name: 'R. Jadeja' },
    { id: 'ind-8', name: 'A. Patel' },
    { id: 'ind-9', name: 'K. Yadav' },
    { id: 'ind-10', name: 'A. Singh' },
    { id: 'ind-11', name: 'J. Bumrah' },
  ],
  AUS: [
    { id: 'aus-1', name: 'T. Head' },
    { id: 'aus-2', name: 'M. Marsh' },
    { id: 'aus-3', name: 'S. Smith' },
    { id: 'aus-4', name: 'G. Maxwell' },
    { id: 'aus-5', name: 'M. Stoinis' },
    { id: 'aus-6', name: 'T. David' },
    { id: 'aus-7', name: 'J. Inglis' },
    { id: 'aus-8', name: 'P. Cummins' },
    { id: 'aus-9', name: 'M. Starc' },
    { id: 'aus-10', name: 'A. Zampa' },
    { id: 'aus-11', name: 'J. Hazlewood' },
  ],
};

export function getSquadForTeam(shortName) {
  const code = String(shortName || 'TEAM').toUpperCase();
  if (SQUADS[code]) {
    return SQUADS[code];
  }
  return Array.from({ length: 11 }, (_, idx) => ({
    id: `${code.toLowerCase()}-${idx + 1}`,
    name: `${code} Player ${idx + 1}`,
  }));
}

export function resolveInningsTeams(match, inningsNumber) {
  const teamA = match.teamA.shortName;
  const teamB = match.teamB.shortName;

  let firstBatting = teamA;
  let firstBowling = teamB;

  if (match.toss?.winnerShortName && match.toss?.decision) {
    const winner = match.toss.winnerShortName;
    const other = winner === teamA ? teamB : teamA;
    if (match.toss.decision === 'bat') {
      firstBatting = winner;
      firstBowling = other;
    } else {
      firstBatting = other;
      firstBowling = winner;
    }
  }

  return inningsNumber === 1
    ? { battingTeam: firstBatting, bowlingTeam: firstBowling }
    : { battingTeam: firstBowling, bowlingTeam: firstBatting };
}

export { calculateOversDisplay as formatOvers, calculateRunRate };

export function generateDeliveryOutcome(rng = Math.random) {
  const roll = rng();

  if (roll < 0.32) {
    return { batterRuns: 0, extraType: 'none', extraRuns: 0, isWicket: false, wicketType: 'none' };
  }
  if (roll < 0.66) {
    return { batterRuns: 1, extraType: 'none', extraRuns: 0, isWicket: false, wicketType: 'none' };
  }
  if (roll < 0.75) {
    return { batterRuns: 2, extraType: 'none', extraRuns: 0, isWicket: false, wicketType: 'none' };
  }
  if (roll < 0.77) {
    return { batterRuns: 3, extraType: 'none', extraRuns: 0, isWicket: false, wicketType: 'none' };
  }
  if (roll < 0.87) {
    return { batterRuns: 4, extraType: 'none', extraRuns: 0, isWicket: false, wicketType: 'none' };
  }
  if (roll < 0.92) {
    return { batterRuns: 6, extraType: 'none', extraRuns: 0, isWicket: false, wicketType: 'none' };
  }
  if (roll < 0.96) {
    const wicketPick = rng();
    if (wicketPick < 0.25) {
      return { batterRuns: 0, extraType: 'none', extraRuns: 0, isWicket: true, wicketType: 'bowled' };
    }
    if (wicketPick < 0.65) {
      return { batterRuns: 0, extraType: 'none', extraRuns: 0, isWicket: true, wicketType: 'caught' };
    }
    if (wicketPick < 0.82) {
      return { batterRuns: 0, extraType: 'none', extraRuns: 0, isWicket: true, wicketType: 'lbw' };
    }
    if (wicketPick < 0.92) {
      return { batterRuns: 1, extraType: 'none', extraRuns: 0, isWicket: true, wicketType: 'run_out' };
    }
    return { batterRuns: 0, extraType: 'none', extraRuns: 0, isWicket: true, wicketType: 'stumped' };
  }
  if (roll < 0.98) {
    return { batterRuns: 0, extraType: 'wide', extraRuns: 1, isWicket: false, wicketType: 'none' };
  }
  if (roll < 0.99) {
    const nbRuns = rng() < 0.3 ? 4 : rng() < 0.6 ? 1 : 0;
    return { batterRuns: nbRuns, extraType: 'no_ball', extraRuns: 1, isWicket: false, wicketType: 'none' };
  }

  const byeType = rng() < 0.5 ? 'bye' : 'leg_bye';
  const byeRuns = rng() < 0.2 ? 4 : 1;
  return { batterRuns: 0, extraType: byeType, extraRuns: byeRuns, isWicket: false, wicketType: 'none' };
}

function normalizeOutcome(rawOutcome) {
  const extraType = rawOutcome.extraType || 'none';
  let batterRuns = Math.max(0, Number(rawOutcome.batterRuns ?? 0));
  let extraRuns = Math.max(0, Number(rawOutcome.extraRuns ?? 0));
  let isWicket = Boolean(rawOutcome.isWicket);
  let wicketType = isWicket ? String(rawOutcome.wicketType || 'caught') : 'none';

  // Reject invalid dismissal types rather than counting an invalid dismissal.
  if (isWicket && !VALID_WICKET_TYPES.has(wicketType)) {
    isWicket = false;
    wicketType = 'none';
  }

  if (extraType === 'wide') {
    batterRuns = 0;
    extraRuns = Math.max(1, extraRuns);
    if (isWicket && wicketType !== 'stumped' && wicketType !== 'run_out') {
      isWicket = false;
      wicketType = 'none';
    }
  } else if (extraType === 'no_ball') {
    extraRuns = Math.max(1, extraRuns);
    if (isWicket && wicketType !== 'run_out') {
      isWicket = false;
      wicketType = 'none';
    }
  } else if (extraType === 'bye' || extraType === 'leg_bye') {
    batterRuns = 0;
    extraRuns = Math.max(1, extraRuns);
    if (isWicket && wicketType !== 'run_out') {
      isWicket = false;
      wicketType = 'none';
    }
  } else {
    extraRuns = 0;
  }

  return {
    batterRuns,
    extraType,
    extraRuns,
    totalRuns: batterRuns + extraRuns,
    isLegalDelivery: extraType !== 'wide' && extraType !== 'no_ball',
    isWicket,
    wicketType,
  };
}

function buildDeliveryDescription({
  ballDisplay,
  bowlerName,
  batterName,
  normalized,
  dismissedPlayer,
}) {
  const prefix = `${ballDisplay}: ${bowlerName} to ${batterName}`;

  if (normalized.isWicket) {
    const runPart = normalized.totalRuns > 0 ? ` (${normalized.totalRuns} run)` : '';
    return `${prefix}, OUT! ${dismissedPlayer} (${normalized.wicketType.replace('_', ' ')})${runPart}.`;
  }
  if (normalized.extraType === 'wide') {
    return `${prefix}, Wide ball (+${normalized.extraRuns}).`;
  }
  if (normalized.extraType === 'no_ball') {
    return `${prefix}, No ball! ${normalized.totalRuns} run(s) added.`;
  }
  if (normalized.extraType === 'bye' || normalized.extraType === 'leg_bye') {
    const label = normalized.extraType === 'bye' ? 'Bye' : 'Leg bye';
    return `${prefix}, ${label} (${normalized.extraRuns} run${normalized.extraRuns > 1 ? 's' : ''}).`;
  }
  if (normalized.batterRuns === 6) {
    return `${prefix}, SIX! Launched cleanly over the ropes.`;
  }
  if (normalized.batterRuns === 4) {
    return `${prefix}, FOUR! Cracked away to the boundary.`;
  }
  if (normalized.batterRuns === 0) {
    return `${prefix}, no run.`;
  }
  return `${prefix}, ${normalized.batterRuns} run${normalized.batterRuns > 1 ? 's' : ''}.`;
}

export function applyDeliveryToState({
  match,
  innings,
  outcome,
  battingSquad,
  bowlingSquad,
  sequence,
}) {
  const oversLimit = match.oversLimit || 20;
  const maxBalls = oversLimit * 6;

  if (innings.status !== 'in_progress') {
    throw new Error(`Innings ${innings.inningsNumber} is not in progress`);
  }
  if (innings.wickets >= 10 || innings.legalBalls >= maxBalls) {
    throw new Error(`Innings ${innings.inningsNumber} has already reached completion`);
  }

  const normalized = normalizeOutcome(outcome);
  const priorLegalBalls = innings.legalBalls;
  const overNumber = Math.floor(priorLegalBalls / 6) + 1;

  let ballInOver;
  let ballDisplay;
  let newLegalBalls;

  if (normalized.isLegalDelivery) {
    newLegalBalls = priorLegalBalls + 1;
    ballInOver = (priorLegalBalls % 6) + 1;
    ballDisplay = `${Math.floor(priorLegalBalls / 6)}.${ballInOver}`;
  } else {
    newLegalBalls = priorLegalBalls;
    ballInOver = priorLegalBalls % 6;
    const suffix = normalized.extraType === 'wide' ? 'wd' : 'nb';
    ballDisplay = `${Math.floor(priorLegalBalls / 6)}.${(priorLegalBalls % 6) + 1}${suffix}`;
  }

  const striker = battingSquad[innings.strikerIndex] || battingSquad[0];
  const nonStriker = battingSquad[innings.nonStrikerIndex] || battingSquad[1];
  const bowler = bowlingSquad[innings.bowlerIndex] || bowlingSquad[bowlingSquad.length - 1];

  const newTotalRuns = innings.totalRuns + normalized.totalRuns;
  const newBattingRuns = (innings.battingRuns || 0) + normalized.batterRuns;
  const newWickets = Math.min(10, innings.wickets + (normalized.isWicket ? 1 : 0));
  const oversDisplay = calculateOversDisplay(newLegalBalls);
  const runRate = calculateRunRate(newTotalRuns, newLegalBalls);

  const nextExtras = {
    wides: innings.extras.wides + (normalized.extraType === 'wide' ? normalized.extraRuns : 0),
    noBalls: innings.extras.noBalls + (normalized.extraType === 'no_ball' ? normalized.extraRuns : 0),
    byes: innings.extras.byes + (normalized.extraType === 'bye' ? normalized.extraRuns : 0),
    legByes: innings.extras.legByes + (normalized.extraType === 'leg_bye' ? normalized.extraRuns : 0),
    total: innings.extras.total + normalized.extraRuns,
  };

  let strikerIndex = innings.strikerIndex;
  let nonStrikerIndex = innings.nonStrikerIndex;
  let nextBatterIndex = innings.nextBatterIndex;
  let bowlerIndex = innings.bowlerIndex;

  const dismissedPlayer = normalized.isWicket ? striker.name : '';

  if (normalized.isWicket && newWickets < 10 && nextBatterIndex < battingSquad.length) {
    strikerIndex = nextBatterIndex;
    nextBatterIndex += 1;
  }

  // Rotate strike on odd running runs (batter runs or byes/leg-byes).
  const runningRuns =
    normalized.extraType === 'wide'
      ? Math.max(0, normalized.extraRuns - 1)
      : normalized.extraType === 'no_ball'
        ? normalized.batterRuns
        : normalized.totalRuns;
  if (runningRuns % 2 === 1) {
    [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
  }

  // Rotate strike and bowler at the completion of an over.
  const overCompleted = normalized.isLegalDelivery && newLegalBalls % 6 === 0;
  if (overCompleted) {
    [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
    const minBowlerIdx = Math.min(6, Math.max(0, bowlingSquad.length - 1));
    const bowlerPoolSize = bowlingSquad.length - minBowlerIdx;
    if (bowlerPoolSize > 1) {
      const offset = bowlerIndex - minBowlerIdx;
      bowlerIndex = minBowlerIdx + ((offset + 1) % bowlerPoolSize);
    }
  }

  const targetReached =
    innings.inningsNumber === 2 &&
    innings.targetRuns !== null &&
    newTotalRuns >= innings.targetRuns;

  const inningsCompleted = newWickets >= 10 || newLegalBalls >= maxBalls || targetReached;

  const nextStriker = battingSquad[strikerIndex] || striker;
  const nextNonStriker = battingSquad[nonStrikerIndex] || nonStriker;
  const nextBowler = bowlingSquad[bowlerIndex] || bowler;

  const ballDoc = {
    matchId: match._id,
    inningsId: innings._id,
    inningsNumber: innings.inningsNumber,
    sequence,
    overNumber,
    ballInOver,
    ballDisplay,
    isLegalDelivery: normalized.isLegalDelivery,
    batterId: striker.id,
    batterName: striker.name,
    nonStrikerId: nonStriker.id,
    nonStrikerName: nonStriker.name,
    bowlerId: bowler.id,
    bowlerName: bowler.name,
    batterRuns: normalized.batterRuns,
    extraType: normalized.extraType,
    extraRuns: normalized.extraRuns,
    totalRuns: normalized.totalRuns,
    isBoundary: normalized.batterRuns === 4 || normalized.batterRuns === 6,
    isWicket: normalized.isWicket,
    wicketType: normalized.wicketType,
    dismissedPlayer,
    description: buildDeliveryDescription({
      ballDisplay,
      bowlerName: bowler.name,
      batterName: striker.name,
      normalized,
      dismissedPlayer,
    }),
    scoreSnapshot: {
      totalRuns: newTotalRuns,
      wickets: newWickets,
      oversDisplay,
      runRate,
    },
  };

  let matchCompleted = false;
  let resultSummary = '';

  if (inningsCompleted && innings.inningsNumber === 2) {
    matchCompleted = true;
    resultSummary = computeMatchResult({
      battingTeam: innings.battingTeam,
      bowlingTeam: innings.bowlingTeam,
      secondInningsRuns: newTotalRuns,
      secondInningsWickets: newWickets,
      targetRuns: innings.targetRuns,
    });
  }

  return {
    ballDoc,
    inningsUpdates: {
      totalRuns: newTotalRuns,
      battingRuns: newBattingRuns,
      wickets: newWickets,
      legalBalls: newLegalBalls,
      oversDisplay,
      runRate,
      extras: nextExtras,
      currentStrikerId: nextStriker.id,
      currentStriker: nextStriker.name,
      currentNonStrikerId: nextNonStriker.id,
      currentNonStriker: nextNonStriker.name,
      currentBowlerId: nextBowler.id,
      currentBowler: nextBowler.name,
      strikerIndex,
      nonStrikerIndex,
      nextBatterIndex,
      bowlerIndex,
      status: inningsCompleted ? 'completed' : 'in_progress',
    },
    inningsCompleted,
    transitionToSecondInnings: inningsCompleted && innings.inningsNumber === 1,
    nextTargetRuns: inningsCompleted && innings.inningsNumber === 1 ? newTotalRuns + 1 : null,
    matchCompleted,
    resultSummary,
  };
}
