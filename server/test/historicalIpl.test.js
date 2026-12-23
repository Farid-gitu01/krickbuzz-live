import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { parseMatch } from '../src/scripts/importIplHistory.js';
import {
  isBatterDismissal,
  summarizeVenueDeliveries,
} from '../src/services/historicalIplService.js';

test('Cricsheet match parser preserves innings, deliveries and registry IDs', () => {
  const file = path.resolve(process.cwd(), '../data/ipl_male/336012.json');
  const parsed = parseMatch(file);

  assert.equal(parsed.matchDoc.cricsheetId, '336012');
  assert.equal(parsed.matchDoc.venue, 'M Chinnaswamy Stadium, Bangalore');
  assert.equal(parsed.inningsDocs.length, 2);
  assert.ok(parsed.deliveryDocs.length > 200);

  const first = parsed.deliveryDocs[0];
  assert.equal(first.actualDelivery, '0.1');
  assert.equal(first.batter, 'MV Boucher');
  assert.equal(first.batterId, parsed.matchDoc.registry.people['MV Boucher']);
  assert.equal(first.bowler, 'SM Pollock');
  assert.equal(first.bowlerId, parsed.matchDoc.registry.people['SM Pollock']);
  assert.equal(first.sequence, 1);
  assert.equal(first.isLegal, true);
});

test('Cricsheet parser handles wides and no-balls where present', () => {
  const file = path.resolve(process.cwd(), '../data/ipl_male/336012.json');
  const parsed = parseMatch(file);
  const invalid = parsed.deliveryDocs.filter((delivery) => delivery.isWide || delivery.isNoBall);
  for (const delivery of invalid) {
    assert.equal(delivery.isLegal, false);
  }
});

test('historical batting average counts retired out but not retired hurt as dismissals', () => {
  assert.equal(isBatterDismissal('retired hurt'), false);
  assert.equal(isBatterDismissal('retired out'), true);
  assert.equal(isBatterDismissal('run out'), true);
});

test('venue aggregates and sample size cover all supplied matching deliveries', () => {
  const summary = summarizeVenueDeliveries(
    [
      { totalRuns: 5, isLegal: true, wickets: [] },
      { totalRuns: 2, isLegal: false, wickets: [{ kind: 'run out' }] },
      { totalRuns: 1, isLegal: true, wickets: [{ kind: 'retired out' }, { kind: 'bowled' }] },
    ],
    2
  );

  assert.equal(summary.runs, 8);
  assert.equal(summary.wickets, 3);
  assert.equal(summary.legalBalls, 2);
  assert.equal(summary.sampleSize.matches, 2);
  assert.equal(summary.sampleSize.deliveries, 3);
  assert.equal(summary.inningsAverage, 2);
});
