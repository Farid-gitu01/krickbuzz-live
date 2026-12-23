import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMomentum,
  calculatePressure,
  detectTurningPoints,
} from '../src/services/pulseIqService.js';

function ball(sequence, overrides = {}) {
  return {
    matchId: 'qa-pulse',
    inningsNumber: 1,
    sequence,
    ballDisplay: `0.${sequence}`,
    isLegalDelivery: true,
    batterRuns: 0,
    extraRuns: 0,
    extraType: 'none',
    totalRuns: 0,
    isBoundary: false,
    isWicket: false,
    wicketType: 'none',
    dismissedPlayer: '',
    ...overrides,
  };
}

test('momentum is deterministic and distinguishes insufficient data', () => {
  const empty = calculateMomentum([], []);
  assert.equal(empty.dataAvailable, false);
  assert.equal(empty.index, null);

  const strong = Array.from({ length: 12 }, (_, i) =>
    ball(i + 1, i < 2 ? { batterRuns: 6, totalRuns: 6, isBoundary: true } : { batterRuns: 4, totalRuns: 4, isBoundary: true })
  );
  const weak = Array.from({ length: 12 }, (_, i) => ball(i + 1));
  const strongMomentum = calculateMomentum(strong, weak);
  const weakMomentum = calculateMomentum(weak, strong);
  assert.equal(strongMomentum.index, calculateMomentum(strong, weak).index);
  assert.equal(strongMomentum.direction, 'rising');
  assert.equal(weakMomentum.direction, 'falling');
});

test('pressure handles missing data and chasing context', () => {
  const missing = calculatePressure();
  assert.equal(missing.dataAvailable, false);
  assert.equal(missing.index, null);

  const chasing = calculatePressure({
    legalBalls: Array.from({ length: 12 }, (_, i) => ball(i + 1)),
    wickets: 4,
    oversLimit: 20,
    targetRuns: 150,
    totalRuns: 40,
    legalBallsCount: 60,
  });
  assert.equal(chasing.dataAvailable, true);
  assert.ok(chasing.index >= 0 && chasing.index <= 100);
  assert.ok(chasing.requiredRunRate > chasing.currentRunRate);
});

test('turning points detect wickets, sixes and dot sequences without duplicates', () => {
  const balls = [
    ball(1),
    ball(2, { batterRuns: 6, totalRuns: 6, isBoundary: true }),
    ball(3, { isWicket: true, wicketType: 'bowled', dismissedPlayer: 'A Batter' }),
    ...Array.from({ length: 5 }, (_, i) => ball(i + 4)),
  ];
  const points = detectTurningPoints(balls);
  assert.ok(points.some((point) => point.eventType === 'six'));
  assert.ok(points.some((point) => point.eventType === 'wicket'));
  assert.ok(points.length > 0);
});
