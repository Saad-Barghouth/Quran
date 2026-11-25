import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EVALUATION_STATE,
  calculateEvaluationPoints,
  generateJuzQuizQuestions,
  getMasteryTier,
  getMemorizedJuzSummaries,
  getPeriodKey,
  normalizeMemorizeEvaluationState,
  recordJuzEvaluationResult,
  setEvaluationCadence
} from './memorize-evaluation';

function makeSeededRandom(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('getPeriodKey produces distinct daily keys and shared weekly ISO keys within the same week', () => {
  const wednesday = new Date(2026, 10, 25, 10, 0, 0); // Wed Nov 25, 2026
  const fridaySameWeek = new Date(2026, 10, 27, 15, 0, 0); // Fri Nov 27, 2026
  const mondayNextWeek = new Date(2026, 10, 30, 9, 0, 0); // Mon Nov 30, 2026

  assert.equal(getPeriodKey('daily', wednesday), '2026-11-25');
  assert.equal(getPeriodKey('daily', fridaySameWeek), '2026-11-27');
  assert.equal(
    getPeriodKey('weekly', wednesday),
    getPeriodKey('weekly', fridaySameWeek)
  );
  assert.notEqual(
    getPeriodKey('weekly', wednesday),
    getPeriodKey('weekly', mondayNextWeek)
  );
});

test('getMemorizedJuzSummaries merges verse-level progress and completed surahs into memorized Juz summaries', () => {
  const summaries = getMemorizedJuzSummaries({
    memorizedBySurah: {
      1: [1, 2, 3], // Juz 1
      112: [1, 2] // Juz 30
    },
    memorizedSurahs: [18], // Al-Kahf spans Juz 15 & 16
    evaluations: DEFAULT_EVALUATION_STATE,
    now: new Date(2026, 10, 25, 10, 0, 0)
  });

  assert.deepEqual(
    summaries.map((item) => item.juz),
    [1, 15, 16, 30]
  );

  const juz1 = summaries.find((item) => item.juz === 1);
  assert.ok(juz1);
  assert.equal(juz1.memorizedVersesCount, 3);
  assert.deepEqual(juz1.surahNames, ['الفاتحة']);
  assert.equal(juz1.isDue, true);
  assert.equal(juz1.masteryTier, 'جديد');
});

test('generateJuzQuizQuestions creates valid 4-option quizzes for both real-verse Juzs and metadata-only Juzs', () => {
  const rng = makeSeededRandom(123);

  const juz1Questions = generateJuzQuizQuestions({
    juz: 1,
    memorizedBySurah: { 1: [1, 2, 3, 4] },
    questionCount: 5,
    randomFn: rng
  });

  assert.equal(juz1Questions.length, 5);
  assert.ok(juz1Questions.some((q) => q.type === 'fill-blank'));
  juz1Questions.forEach((question) => {
    assert.equal(question.juz, 1);
    assert.equal(question.options.length, 4);
    assert.equal(new Set(question.options).size, 4);
    assert.ok(question.options.includes(question.correctAnswer));
  });

  const juz18Questions = generateJuzQuizQuestions({
    juz: 18,
    memorizedBySurah: { 23: [1, 2, 3] }, // Al-Mu'minun (Juz 18) without versesData text
    questionCount: 5,
    randomFn: rng
  });

  assert.equal(juz18Questions.length, 5);
  juz18Questions.forEach((question) => {
    assert.equal(question.juz, 18);
    assert.equal(question.options.length, 4);
    assert.equal(new Set(question.options).size, 4);
    assert.ok(question.options.includes(question.correctAnswer));
    assert.ok(!question.arabicVerse?.includes('آية 1 من سورة'));
  });
});

test('recordJuzEvaluationResult updates due status, best score, mastery tier, and respects daily vs weekly cadence', () => {
  const dayOne = new Date(2026, 10, 25, 11, 0, 0);
  const dayTwoSameWeek = new Date(2026, 10, 26, 11, 0, 0);
  const nextWeekDay = new Date(2026, 11, 2, 11, 0, 0);

  let state = setEvaluationCadence(DEFAULT_EVALUATION_STATE, 'daily');
  const firstResult = recordJuzEvaluationResult(
    state,
    { juz: 30, correctCount: 4, totalQuestions: 5 },
    dayOne
  );
  state = firstResult.nextState;

  assert.equal(firstResult.record.scorePercent, 80);
  assert.equal(firstResult.record.masteryTier, 'جيد جدًا');
  assert.equal(firstResult.record.pointsEarned, calculateEvaluationPoints(80));

  // Same day under daily cadence -> NOT due anymore
  const sameDaySummaries = getMemorizedJuzSummaries({
    memorizedBySurah: { 112: [1, 2, 3, 4] },
    evaluations: state,
    now: dayOne
  });
  assert.equal(sameDaySummaries[0]?.isDue, false);
  assert.equal(sameDaySummaries[0]?.lastScorePercent, 80);
  assert.equal(sameDaySummaries[0]?.masteryTier, 'جيد جدًا');

  // Next day under daily cadence -> due again
  const nextDaySummaries = getMemorizedJuzSummaries({
    memorizedBySurah: { 112: [1, 2, 3, 4] },
    evaluations: state,
    now: dayTwoSameWeek
  });
  assert.equal(nextDaySummaries[0]?.isDue, true);

  // Switch to weekly cadence on dayTwoSameWeek -> already evaluated this week, so NOT due until next week
  const weeklyState = setEvaluationCadence(state, 'weekly');
  const sameWeekSummaries = getMemorizedJuzSummaries({
    memorizedBySurah: { 112: [1, 2, 3, 4] },
    evaluations: weeklyState,
    now: dayTwoSameWeek
  });
  assert.equal(sameWeekSummaries[0]?.isDue, false);

  const nextWeekSummaries = getMemorizedJuzSummaries({
    memorizedBySurah: { 112: [1, 2, 3, 4] },
    evaluations: weeklyState,
    now: nextWeekDay
  });
  assert.equal(nextWeekSummaries[0]?.isDue, true);
});

test('getMasteryTier and normalizeMemorizeEvaluationState sanitize bounds and malformed inputs', () => {
  assert.equal(getMasteryTier(null, 0), 'جديد');
  assert.equal(getMasteryTier(95, 1), 'متقن');
  assert.equal(getMasteryTier(78, 1), 'جيد جدًا');
  assert.equal(getMasteryTier(65, 1), 'جيد');
  assert.equal(getMasteryTier(40, 1), 'بحاجة لمراجعة');

  const sanitized = normalizeMemorizeEvaluationState({
    cadence: 'invalid-cadence',
    records: [
      { bad: true },
      {
        id: 'ok-1',
        juz: 1,
        cadence: 'weekly',
        scorePercent: 140,
        correctCount: 5,
        totalQuestions: 5,
        evaluatedAt: '2026-11-25T10:00:00.000Z'
      }
    ],
    byJuz: {
      99: { lastScorePercent: 50 },
      1: { lastScorePercent: 92, bestScorePercent: 80, attempts: 2, evaluatedAt: '2026-11-25T10:00:00.000Z' }
    }
  });

  assert.equal(sanitized.cadence, 'daily');
  assert.equal(sanitized.records.length, 1);
  assert.equal(sanitized.records[0].scorePercent, 100);
  assert.equal(sanitized.byJuz[99], undefined);
  assert.equal(sanitized.byJuz[1]?.bestScorePercent, 92);
});
