import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { loadEnv } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { HistoricalMatch } from '../models/HistoricalMatch.js';
import { HistoricalInnings } from '../models/HistoricalInnings.js';
import { HistoricalDelivery } from '../models/HistoricalDelivery.js';
import { HistoricalImportStatus } from '../models/HistoricalImportStatus.js';

const SOURCE_DEFAULT = path.resolve(process.cwd(), '../data/ipl_male');

function safeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeWickets(wickets = [], registry = {}) {
  const people = registry?.people || {};
  return (Array.isArray(wickets) ? wickets : []).map((wicket) => ({
    kind: String(wicket?.kind || 'unknown'),
    playerOut: String(wicket?.player_out || ''),
    playerOutId: people[wicket?.player_out] || '',
    fielders: (Array.isArray(wicket?.fielders) ? wicket.fielders : []).map((fielder) =>
      typeof fielder === 'string'
        ? { name: fielder, registryId: people[fielder] || '' }
        : {
            name: String(fielder?.name || ''),
            registryId: people[fielder?.name] || '',
          }
    ),
  }));
}

export function parseMatch(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  const matchId = path.basename(filePath, '.json');
  const info = parsed.info || {};
  const registry = info.registry || {};
  const people = registry.people || {};
  const dates = Array.isArray(info.dates) ? info.dates : [];
  const result = info.outcome || {};
  let deliveryCount = 0;
  let superOverCount = 0;
  const inningsDocs = [];
  const deliveryDocs = [];
  let matchSequence = 0;

  for (const [inningIndexZero, inning] of (parsed.innings || []).entries()) {
    const inningsIndex = inningIndexZero + 1;
    const superOver = Boolean(inning.super_over);
    if (superOver) superOverCount += 1;
    const team = String(inning.team || '');
    let inningDeliveryCount = 0;

    for (const over of inning.overs || []) {
      const overIndex = Number(over.over);
      for (const [deliveryIndexZero, delivery] of (over.deliveries || []).entries()) {
        deliveryIndexZero;
        const deliveryIndex = deliveryIndexZero + 1;
        matchSequence += 1;
        inningDeliveryCount += 1;
        deliveryCount += 1;
        const runs = delivery.runs || {};
        const batterRuns = Math.max(0, Number(runs.batter) || 0);
        const extraRuns = Math.max(0, Number(runs.extras) || 0);
        const totalRuns = Math.max(0, Number(runs.total) || batterRuns + extraRuns);
        const extras = delivery.extras || {};
        const isWide = Object.prototype.hasOwnProperty.call(extras, 'wides');
        const isNoBall = Object.prototype.hasOwnProperty.call(extras, 'noballs');
        const isBye = Object.prototype.hasOwnProperty.call(extras, 'byes');
        const isLegBye = Object.prototype.hasOwnProperty.call(extras, 'legbyes');
        const isLegal = !isWide && !isNoBall;
        const batter = String(delivery.batter || '');
        const bowler = String(delivery.bowler || '');
        const nonStriker = String(delivery.non_striker || '');

        deliveryDocs.push({
          matchId,
          inningsIndex,
          superOver,
          team,
          overIndex: Number.isFinite(overIndex) ? overIndex : 0,
          deliveryIndex,
          sequence: matchSequence,
          actualDelivery: String(delivery.actual_delivery || ''),
          batter,
          batterId: people[batter] || '',
          bowler,
          bowlerId: people[bowler] || '',
          nonStriker,
          nonStrikerId: people[nonStriker] || '',
          batterRuns,
          extraRuns,
          totalRuns,
          extras,
          wickets: normalizeWickets(delivery.wickets, registry),
          isLegal,
          isWide,
          isNoBall,
          isBye,
          isLegBye,
        });
      }
    }

    inningsDocs.push({
      matchId,
      inningsIndex,
      team,
      superOver,
      ballsPerOver: Number(info.balls_per_over) || 6,
      deliveryCount: inningDeliveryCount,
    });
  }

  const matchDoc = {
    cricsheetId: matchId,
    dataVersion: String(info.data_version || parsed.meta?.data_version || ''),
    season: String(info.season || ''),
    matchType: String(info.match_type || ''),
    gender: String(info.gender || ''),
    eventName: String(info.event?.name || ''),
    matchNumber: info.event?.match_number ?? null,
    dateStart: safeDate(dates[0]),
    dateEnd: safeDate(dates[dates.length - 1]),
    venue: String(info.venue || ''),
    city: String(info.city || ''),
    teams: Array.isArray(info.teams) ? info.teams.map(String) : [],
    tossWinner: String(info.toss?.winner || ''),
    tossDecision: String(info.toss?.decision || ''),
    winner: String(result.winner || ''),
    result,
    playerOfMatch: Array.isArray(info.player_of_match) ? info.player_of_match.map(String) : [],
    players: info.players || {},
    registry,
    officials: info.officials || {},
    inningsCount: inningsDocs.length,
    deliveryCount,
  };

  return { matchDoc, inningsDocs, deliveryDocs, superOverCount };
}

async function replaceMatchData(matchDoc, inningsDocs, deliveryDocs) {
  const matchId = matchDoc.cricsheetId;
  await HistoricalMatch.findOneAndUpdate(
    { cricsheetId: matchId },
    { $set: matchDoc },
    { upsert: true, returnDocument: 'after' }
  );

  await Promise.all([
    HistoricalInnings.deleteMany({ matchId }),
    HistoricalDelivery.deleteMany({ matchId }),
  ]);

  if (inningsDocs.length) await HistoricalInnings.insertMany(inningsDocs, { ordered: true });
  if (deliveryDocs.length) await HistoricalDelivery.insertMany(deliveryDocs, { ordered: true });
}

async function flushImportBatch(batch) {
  if (!batch.length) return;
  const matchIds = batch.map((item) => item.matchDoc.cricsheetId);
  const matchOperations = batch.map((item) => ({
    updateOne: {
      filter: { cricsheetId: item.matchDoc.cricsheetId },
      update: { $set: item.matchDoc },
      upsert: true,
    },
  }));
  await HistoricalMatch.bulkWrite(matchOperations, { ordered: false });
  await Promise.all([
    HistoricalInnings.deleteMany({ matchId: { $in: matchIds } }),
    HistoricalDelivery.deleteMany({ matchId: { $in: matchIds } }),
  ]);
  const inningsDocs = batch.flatMap((item) => item.inningsDocs);
  const deliveryDocs = batch.flatMap((item) => item.deliveryDocs);
  if (inningsDocs.length) await HistoricalInnings.insertMany(inningsDocs, { ordered: false });
  if (deliveryDocs.length) await HistoricalDelivery.insertMany(deliveryDocs, { ordered: false });
}

export async function importIplHistory({ sourceDir = SOURCE_DEFAULT, limit = null } = {}) {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`IPL source directory not found: ${sourceDir}`);
  }

  const files = fs.readdirSync(sourceDir)
    .filter((file) => file.toLowerCase().endsWith('.json'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const selected = limit ? files.slice(0, limit) : files;
  const startedAt = new Date();

  await HistoricalImportStatus.findOneAndUpdate(
    { source: 'ipl_male_json' },
    {
      $set: {
        status: 'running',
        startedAt,
        completedAt: null,
        sourceFileCount: selected.length,
        matchCount: 0,
        inningsCount: 0,
        deliveryCount: 0,
        superOverCount: 0,
        failedFiles: [],
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  let matchCount = 0;
  let inningsCount = 0;
  let deliveryCount = 0;
  let superOverCount = 0;
  const failedFiles = [];
  let batch = [];

  for (let index = 0; index < selected.length; index += 1) {
    const file = selected[index];
    const filePath = path.join(sourceDir, file);
    try {
      const parsed = parseMatch(filePath);
      batch.push(parsed);
      matchCount += 1;
      inningsCount += parsed.inningsDocs.length;
      deliveryCount += parsed.deliveryDocs.length;
      superOverCount += parsed.superOverCount;
      if (batch.length >= 50) {
        await flushImportBatch(batch);
        batch = [];
      }
      if ((index + 1) % 100 === 0 || index + 1 === selected.length) {
        console.log(
          JSON.stringify({
            level: 'info',
            event: 'ipl_import_progress',
            processed: index + 1,
            total: selected.length,
            matches: matchCount,
            deliveries: deliveryCount,
            timestamp: new Date().toISOString(),
          })
        );
      }
    } catch (error) {
      failedFiles.push({
        file,
        error: error?.message ? String(error.message).slice(0, 500) : 'Unknown import error',
      });
    }
  }

  await flushImportBatch(batch);

  const status = failedFiles.length ? 'failed' : 'completed';
  const summary = {
    status,
    sourceFileCount: selected.length,
    matchCount,
    inningsCount,
    deliveryCount,
    superOverCount,
    failedFiles,
  };

  await HistoricalImportStatus.findOneAndUpdate(
    { source: 'ipl_male_json' },
    {
      $set: {
        ...summary,
        completedAt: new Date(),
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  return summary;
}

const direct = process.argv[1] && path.resolve(process.argv[1]).endsWith('importIplHistory.js');
if (direct) {
  const args = new Map();
  for (let i = 2; i < process.argv.length; i += 1) {
    const arg = process.argv[i];
    if (arg === '--source' || arg === '--limit') {
      args.set(arg, process.argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--limit=')) {
      args.set('--limit', arg.split('=')[1]);
    } else if (/^\d+$/.test(arg)) {
      args.set('--limit', arg);
    }
  }
  const config = loadEnv();
  connectDatabase(config.mongoUri)
    .then(() => importIplHistory({
      sourceDir: args.get('--source') ? path.resolve(args.get('--source')) : SOURCE_DEFAULT,
      limit: args.get('--limit') ? Number(args.get('--limit')) : null,
    }))
    .then((summary) => {
      console.log(JSON.stringify({ level: 'info', event: 'ipl_import_complete', ...summary }));
      return disconnectDatabase();
    })
    .catch((error) => {
      console.error(JSON.stringify({ level: 'error', event: 'ipl_import_failed', message: error.message }));
      return disconnectDatabase().finally(() => process.exitCode = 1);
    });
}
