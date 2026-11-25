import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MONTHLY_STATS,
  applyMonthlyDelta,
  buildMonthlyChartData,
  parseMonthlyStats,
  serializeMonthlyStats
} from './monthly-stats';
import { getLocalDateKey } from './reminders';

test('parseMonthlyStats sanitizes malformed entries and caps history cleanly', () => {
  const empty = parseMonthlyStats('bad-json');
  assert.deepEqual(empty, DEFAULT_MONTHLY_STATS);

  const parsed = parseMonthlyStats(
    JSON.stringify({
      dailyMemorizedVerses: { '2026-11-20': 4, 'invalid-date': 10, '2026-11-21': -5 },
      dailyAzkarRepetitions: { '2026-11-25': 33 }
    })
  );
  assert.deepEqual(parsed.dailyMemorizedVerses, { '2026-11-20': 4 });
  assert.deepEqual(parsed.dailyAzkarRepetitions, { '2026-11-25': 33 });

  const roundTrip = parseMonthlyStats(serializeMonthlyStats(parsed));
  assert.deepEqual(roundTrip, parsed);
});

test('applyMonthlyDelta increments and decrements safely without going negative', () => {
  const now = new Date(2026, 10, 25, 11, 0, 0);
  const key = getLocalDateKey(now);

  const step1 = applyMonthlyDelta(DEFAULT_MONTHLY_STATS, 'memorized', 3, now);
  assert.equal(step1.dailyMemorizedVerses[key], 3);

  const step2 = applyMonthlyDelta(step1, 'memorized', -5, now);
  assert.equal(step2.dailyMemorizedVerses[key], undefined);

  const step3 = applyMonthlyDelta(step2, 'azkar', 33, now);
  assert.equal(step3.dailyAzkarRepetitions[key], 33);
});

test('buildMonthlyChartData builds 30-day cumulative memorization and azkar repetition points', () => {
  const now = new Date(2026, 10, 25, 11, 0, 0);
  const earlierDay = new Date(2026, 10, 10, 11, 0, 0);
  const todayKey = getLocalDateKey(now);
  const earlierKey = getLocalDateKey(earlierDay);

  const stats = {
    dailyMemorizedVerses: {
      [earlierKey]: 5,
      [todayKey]: 3
    },
    dailyAzkarRepetitions: {
      [earlierKey]: 40,
      [todayKey]: 100
    }
  };

  const result = buildMonthlyChartData({
    stats,
    range: '30d',
    memorizedBySurah: { 1: [1, 2, 3, 4, 5, 6, 7], 114: [1] },
    completedAzkar: { 'morning-0': 3, 'evening-0': 1 },
    now
  });

  assert.equal(result.points.length, 30);
  assert.equal(result.summary.totalMemorizedVerses, 8);
  assert.equal(result.summary.totalAzkarRepetitions, 140);
  assert.equal(result.summary.activeDaysCount, 2);
  assert.equal(result.points[result.points.length - 1].cumulativeMemorized, 8);
  assert.equal(result.points[result.points.length - 1].azkarRepetitions, 100);
  assert.equal(result.azkarCategoryDistribution.length, 4);
});

test('buildMonthlyChartData backfills today from existing snapshot when monthly stats are empty', () => {
  const now = new Date(2026, 10, 25, 11, 0, 0);
  const result = buildMonthlyChartData({
    stats: DEFAULT_MONTHLY_STATS,
    range: '7d',
    memorizedBySurah: { 1: [1, 2, 3] },
    completedAzkar: { 'morning-0': 5 },
    now
  });

  assert.equal(result.points.length, 7);
  assert.equal(result.summary.totalMemorizedVerses, 3);
  assert.equal(result.summary.totalAzkarRepetitions, 5);
});
