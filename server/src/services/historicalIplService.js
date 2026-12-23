import { ApiError } from '../utils/ApiError.js';
import { HistoricalMatch } from '../models/HistoricalMatch.js';
import { HistoricalDelivery } from '../models/HistoricalDelivery.js';
import { HistoricalImportStatus } from '../models/HistoricalImportStatus.js';

const BOWLER_WICKET_KINDS = new Set([
  'bowled',
  'caught',
  'caught and bowled',
  'hit wicket',
  'lbw',
  'stumped',
]);

function normalizeLimit(limit, maximum = 100) {
  const parsed = Number(limit);
  if (!Number.isInteger(parsed) || parsed < 1) return 20;
  return Math.min(parsed, maximum);
}

function normalizePage(page) {
  const parsed = Number(page);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

function dateCoverage(matches) {
  const dates = matches.map((match) => match.dateStart).filter(Boolean).sort((a, b) => a - b);
  return {
    first: dates.length ? dates[0] : null,
    last: dates.length ? dates[dates.length - 1] : null,
  };
}

export function isBatterDismissal(kind) {
  return kind !== 'retired hurt';
}

export function summarizeVenueDeliveries(deliveries, matchCount) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  for (const delivery of deliveries) {
    runs += delivery.totalRuns || 0;
    if (delivery.isLegal) legalBalls += 1;
    wickets += (delivery.wickets || []).filter((wicket) => wicket.kind !== 'retired hurt').length;
  }

  return {
    inningsAverage: matchCount > 0 ? Number((runs / (matchCount * 2)).toFixed(2)) : 0,
    runs,
    wickets,
    legalBalls,
    averageRunsPerOver: legalBalls > 0 ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
    sampleSize: { deliveries: deliveries.length, matches: matchCount },
  };
}

export async function getHistoricalCoverage() {
  const [status, matches, latest] = await Promise.all([
    HistoricalImportStatus.findOne({ source: 'ipl_male_json' }).lean(),
    HistoricalMatch.find({}).select('_id dateStart').lean(),
    HistoricalMatch.find({}).sort({ dateStart: -1 }).limit(1).select('_id').lean(),
  ]);
  const coverage = dateCoverage(matches);
  return {
    dataset: 'Cricsheet IPL male JSON 1.3.0',
    attribution: 'Contains information from Cricsheet, available under the ODC Attribution License.',
    license: 'ODC-By',
    status: status
      ? {
          status: status.status,
          startedAt: status.startedAt,
          completedAt: status.completedAt,
          sourceFileCount: status.sourceFileCount,
          matchCount: status.matchCount,
          inningsCount: status.inningsCount,
          deliveryCount: status.deliveryCount,
          superOverCount: status.superOverCount,
          failedFiles: status.failedFiles?.length || 0,
        }
      : { status: 'not_imported', matchCount: 0 },
    sampleSize: {
      matches: matches.length,
      latestMatchImported: Boolean(latest.length),
    },
    dateCoverage: {
      first: coverage.first,
      last: coverage.last,
    },
  };
}

function resolvePlayerFilter(name, registryId = null) {
  const cleanName = String(name || '').trim();
  const cleanId = String(registryId || '').trim();
  if (!cleanName && !cleanId) throw new ApiError(400, 'Player name or registry ID is required');
  if (cleanId) return { batterId: cleanId };
  return { batter: cleanName };
}

export async function getPlayerHistoricalStats({ name, registryId = null, role = 'all' }) {
  const filter = resolvePlayerFilter(name, registryId);
  const playerName = String(name || '').trim();
  const playerId = String(registryId || '').trim();

  const bowlingFilter = playerId
    ? { bowlerId: playerId }
    : { bowler: playerName };
  const deliveryProjection = 'matchId inningsIndex batter batterId batterRuns isWide isLegal isNoBall isBye isLegBye bowler bowlerId totalRuns extras wickets';
  const [battingDeliveries, bowlingDeliveries] = await Promise.all([
    HistoricalDelivery.find(filter).select(deliveryProjection).lean().maxTimeMS(10000),
    HistoricalDelivery.find(bowlingFilter).select(deliveryProjection).lean().maxTimeMS(10000),
  ]);

  let battingRuns = 0;
  let ballsFaced = 0;
  let fours = 0;
  let sixes = 0;
  let dismissals = 0;
  const battingMatchIds = new Set();
  const battingInningsIds = new Set();

  for (const delivery of battingDeliveries) {
    battingRuns += delivery.batterRuns || 0;
    battingMatchIds.add(delivery.matchId);
    battingInningsIds.add(`${delivery.matchId}:${delivery.inningsIndex}`);
    if (!delivery.isWide) ballsFaced += 1;
    if (delivery.batterRuns === 4) fours += 1;
    if (delivery.batterRuns === 6) sixes += 1;
    for (const wicket of delivery.wickets || []) {
      const isSamePlayer =
        (playerId && wicket.playerOutId === playerId) ||
        (playerName && wicket.playerOut === playerName);
      if (isSamePlayer && isBatterDismissal(wicket.kind)) dismissals += 1;
    }
  }

  let bowlingRuns = 0;
  let legalBallsBowled = 0;
  let bowlingWickets = 0;
  let wides = 0;
  let noBalls = 0;
  const bowlingMatchIds = new Set();
  const bowlingInningsIds = new Set();

  for (const delivery of bowlingDeliveries) {
    bowlingMatchIds.add(delivery.matchId);
    bowlingInningsIds.add(`${delivery.matchId}:${delivery.inningsIndex}`);
    if (delivery.isLegal) legalBallsBowled += 1;
    if (delivery.isWide) wides += 1;
    if (delivery.isNoBall) noBalls += 1;
    if (!delivery.isBye && !delivery.isLegBye && !(delivery.extras?.penalty > 0)) {
      bowlingRuns += delivery.totalRuns || 0;
    }
    for (const wicket of delivery.wickets || []) {
      if (BOWLER_WICKET_KINDS.has(wicket.kind)) bowlingWickets += 1;
    }
  }

  const matchCoverage = await HistoricalMatch.find({
    cricsheetId: { $in: Array.from(new Set([...battingMatchIds, ...bowlingMatchIds])) },
  }).select('dateStart').lean();
  const coverage = dateCoverage(matchCoverage);

  const batting = {
    matches: battingMatchIds.size,
    innings: battingInningsIds.size,
    runs: battingRuns,
    ballsFaced,
    fours,
    sixes,
    dismissals,
    average: dismissals > 0 ? Number((battingRuns / dismissals).toFixed(2)) : null,
    strikeRate: ballsFaced > 0 ? Number(((battingRuns * 100) / ballsFaced).toFixed(2)) : 0,
  };
  const overs = legalBallsBowled > 0
    ? `${Math.floor(legalBallsBowled / 6)}.${legalBallsBowled % 6}`
    : '0.0';
  const bowling = {
    matches: bowlingMatchIds.size,
    innings: bowlingInningsIds.size,
    balls: legalBallsBowled,
    overs,
    runsConceded: bowlingRuns,
    wickets: bowlingWickets,
    economy: legalBallsBowled > 0 ? Number(((bowlingRuns * 6) / legalBallsBowled).toFixed(2)) : 0,
    wides,
    noBalls,
  };

  return {
    player: {
      name: playerName || null,
      registryId: playerId || null,
    },
    role,
    batting,
    bowling,
    sampleSize: {
      battingDeliveries: battingDeliveries.length,
      bowlingDeliveries: bowlingDeliveries.length,
      matches: Math.max(battingMatchIds.size, bowlingMatchIds.size),
    },
    dateCoverage: {
      first: coverage.first,
      last: coverage.last,
    },
  };
}

export async function getMatchupHistoricalStats({ batter, bowler, batterId = null, bowlerId = null }) {
  if (!batter || !bowler) throw new ApiError(400, 'Both batter and bowler names are required');
  const filter = resolvePlayerFilter(batter, batterId);
  const bowlerFilter = bowlerId ? { bowlerId } : { bowler };
  const deliveries = await HistoricalDelivery.find({
    ...filter,
    ...bowlerFilter,
  })
    .select('matchId batterRuns isWide wickets')
    .lean()
    .maxTimeMS(10000);

  let runs = 0;
  let balls = 0;
  let boundaries = 0;
  let wickets = 0;
  const matchIds = new Set();
  for (const delivery of deliveries) {
    matchIds.add(delivery.matchId);
    runs += delivery.batterRuns || 0;
    if (!delivery.isWide) balls += 1;
    if (delivery.batterRuns === 4 || delivery.batterRuns === 6) boundaries += 1;
    for (const wicket of delivery.wickets || []) {
      if (BOWLER_WICKET_KINDS.has(wicket.kind)) wickets += 1;
    }
  }
  const matches = await HistoricalMatch.find({ cricsheetId: { $in: Array.from(matchIds) } }).select('dateStart').lean();
  const coverage = dateCoverage(matches);

  return {
    batter,
    bowler,
    batterId: batterId || null,
    bowlerId: bowlerId || null,
    runs,
    balls,
    dismissals: wickets,
    boundaries,
    strikeRate: balls > 0 ? Number(((runs * 100) / balls).toFixed(2)) : 0,
    average: wickets > 0 ? Number((runs / wickets).toFixed(2)) : null,
    sampleSize: { deliveries: deliveries.length, matches: matchIds.size },
    dateCoverage: {
      first: coverage.first,
      last: coverage.last,
    },
  };
}

export async function getVenueHistoricalStats({ venue, page = 1, limit = 20 }) {
  if (!venue) throw new ApiError(400, 'Venue is required');
  const cleanVenue = String(venue).trim();
  const query = { venue: new RegExp(cleanVenue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') };
  const normalizedPage = normalizePage(page);
  const normalizedLimit = normalizeLimit(limit);
  const [matches, total] = await Promise.all([
    HistoricalMatch.find(query)
      .sort({ dateStart: -1 })
      .skip((normalizedPage - 1) * normalizedLimit)
      .limit(normalizedLimit)
      .select('cricsheetId dateStart')
      .lean(),
    HistoricalMatch.countDocuments(query),
  ]);
  const ids = matches.map((match) => match.cricsheetId);
  const deliveries = await HistoricalDelivery.find({ matchId: { $in: ids } }).lean();
  const coverage = dateCoverage(matches);

  return {
    venue: cleanVenue,
    matches: matches.length,
    totalMatches: total,
    ...summarizeVenueDeliveries(deliveries, matches.length),
    dateCoverage: {
      first: coverage.first,
      last: coverage.last,
    },
  };
}

export async function getTeamHeadToHead({ teamA, teamB }) {
  if (!teamA || !teamB) throw new ApiError(400, 'Both team names are required');
  const a = String(teamA).trim();
  const b = String(teamB).trim();
  const matches = await HistoricalMatch.find({ teams: { $all: [a, b] } }).lean();
  const wins = { [a]: 0, [b]: 0, tied: 0, noResult: 0 };
  for (const match of matches) {
    if (!match.winner) wins.noResult += 1;
    else if (match.winner === a) wins[a] += 1;
    else if (match.winner === b) wins[b] += 1;
    else wins.tied += 1;
  }
  const coverage = dateCoverage(matches);
  return {
    teamA: a,
    teamB: b,
    matches: matches.length,
    wins,
    sampleSize: { matches: matches.length },
    dateCoverage: {
      first: coverage.first,
      last: coverage.last,
    },
  };
}
