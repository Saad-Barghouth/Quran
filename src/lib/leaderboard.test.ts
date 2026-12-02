import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCombinedCompetitorScore,
  computeUserLeaderboardMetrics,
  rankLeaderboardEntries,
  sanitizeLeaderboardEntry,
  type LeaderboardEntry
} from './leaderboard';

test('computeUserLeaderboardMetrics accurately merges surahs, individual verses, and azkar repetitions', () => {
  const metrics = computeUserLeaderboardMetrics({
    userProgress: {
      points: 420,
      level: 5,
      streak: 9,
      title: 'حافظ',
      memorizedSurahs: [1] // Al-Fatiha = 7 verses
    },
    memorizedBySurah: {
      1: [1, 2, 3], // Should not double count Al-Fatiha since surah 1 is already marked complete
      114: [1, 2, 3, 4] // 4 verses from An-Nas
    },
    completedAzkar: {
      'morning-0': 3,
      'evening-2': 10
    },
    monthlyStats: {
      dailyMemorizedVerses: {
        '2026-12-01': 11
      },
      dailyAzkarRepetitions: {
        '2026-11-30': 45,
        '2026-12-01': 13
      }
    }
  });

  assert.equal(metrics.memorizedVerses, 11); // 7 + 4 = 11
  assert.equal(metrics.azkarRepetitions, 58); // 45 + 13 from monthly logs > 13 current snapshot
  assert.equal(metrics.points, 420);
  assert.equal(metrics.level, 5);
  assert.equal(metrics.streak, 9);
  assert.equal(metrics.title, 'حافظ');
});

test('rankLeaderboardEntries sorts cleanly across combined, azkar, and memorized metrics and resolves current user rank', () => {
  const entries: LeaderboardEntry[] = [
    {
      userId: 'user_a',
      displayName: 'عمر',
      memorizedVerses: 25,
      azkarRepetitions: 120,
      points: 300,
      level: 4,
      streak: 5,
      title: 'مجتهد'
    },
    {
      userId: 'user_b',
      displayName: 'فاطمة',
      memorizedVerses: 8,
      azkarRepetitions: 450,
      points: 520,
      level: 6,
      streak: 12,
      title: 'حافظ'
    },
    {
      userId: 'user_c',
      displayName: 'خالد',
      memorizedVerses: 60,
      azkarRepetitions: 40,
      points: 600,
      level: 7,
      streak: 10,
      title: 'متقن'
    }
  ];

  // Combined score: user_c = 60*10+40=640, user_b = 8*10+450=530, user_a = 25*10+120=370
  const combinedResult = rankLeaderboardEntries({
    entries,
    metric: 'combined',
    currentUserEntry: {
      userId: 'user_a',
      displayName: 'عمر',
      memorizedVerses: 25,
      azkarRepetitions: 120,
      points: 300,
      level: 4,
      streak: 5,
      title: 'مجتهد'
    }
  });

  assert.deepEqual(
    combinedResult.rankedEntries.map((item) => item.userId),
    ['user_c', 'user_b', 'user_a']
  );
  assert.equal(combinedResult.currentUserRank, 3);
  assert.equal(combinedResult.currentUserRankedEntry?.isCurrentUser, true);
  assert.equal(computeCombinedCompetitorScore(entries[2]), 640);

  // Azkar metric: user_b (450) > user_a (120) > user_c (40)
  const azkarResult = rankLeaderboardEntries({
    entries,
    metric: 'azkar'
  });
  assert.deepEqual(
    azkarResult.rankedEntries.map((item) => item.userId),
    ['user_b', 'user_a', 'user_c']
  );

  // Memorized metric: user_c (60) > user_a (25) > user_b (8)
  const memorizedResult = rankLeaderboardEntries({
    entries,
    metric: 'memorized'
  });
  assert.deepEqual(
    memorizedResult.rankedEntries.map((item) => item.userId),
    ['user_c', 'user_a', 'user_b']
  );
});

test('sanitizeLeaderboardEntry rejects malformed IDs and clamps out-of-range numeric stats', () => {
  assert.equal(sanitizeLeaderboardEntry({ userId: 'bad$id', displayName: 'سعد' }), null);

  const sanitized = sanitizeLeaderboardEntry({
    userId: 'valid_user_1',
    displayName: '   يوسف   ',
    memorizedVerses: 99999,
    azkarRepetitions: -10,
    points: 250,
    level: 0,
    streak: 14,
    title: '  '
  });

  assert.ok(sanitized);
  assert.equal(sanitized.displayName, 'يوسف');
  assert.equal(sanitized.memorizedVerses, 6236);
  assert.equal(sanitized.azkarRepetitions, 0);
  assert.equal(sanitized.level, 1);
  assert.equal(sanitized.title, 'المنطلق');
});
