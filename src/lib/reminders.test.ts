import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REMINDER_SETTINGS,
  buildReminderPayload,
  buildServiceWorkerSchedule,
  evaluateDueReminders,
  formatMinutesCountdownArabic,
  getDailyCompletionStatus,
  getLocalDateKey,
  getNextTriggerDelayMs,
  getNextUpcomingReminder,
  markReminderTriggered,
  parseReminderSettings,
  serializeReminderSettings,
  snoozeReminder,
  updateSlotScheduleTime
} from './reminders';

test('parseReminderSettings falls back safely on malformed input and clamps dailyGoalVerses', () => {
  const fallback = parseReminderSettings('not-valid-json');
  assert.deepEqual(fallback.quran, DEFAULT_REMINDER_SETTINGS.quran);

  const custom = parseReminderSettings(
    JSON.stringify({
      masterEnabled: true,
      quran: { enabled: true, time: '21:15', dailyGoalVerses: 999 },
      morning: {
        enabled: false,
        time: '99:99',
        customMessage: '   أذكار الصباح   المباركة  ',
        includeRandomZikr: false
      }
    })
  );
  assert.equal(custom.quran.time, '21:15');
  assert.equal(custom.quran.dailyGoalVerses, 200);
  assert.equal(custom.morning.enabled, false);
  assert.equal(custom.morning.time, DEFAULT_REMINDER_SETTINGS.morning.time);
  assert.equal(custom.morning.customMessage, 'أذكار الصباح المباركة');
  assert.equal(custom.morning.includeRandomZikr, false);

  const serialized = serializeReminderSettings(custom);
  assert.equal(parseReminderSettings(serialized).quran.time, '21:15');
  assert.equal(parseReminderSettings(serialized).morning.customMessage, 'أذكار الصباح المباركة');
});

test('evaluateDueReminders triggers enabled slots after scheduled time once per day', () => {
  const now = new Date(2026, 10, 25, 20, 30, 0); // 20:30 local
  const status = getDailyCompletionStatus({
    readingHistory: [],
    dailyGoalVerses: 20,
    completedAzkar: {},
    now
  });

  const due = evaluateDueReminders(DEFAULT_REMINDER_SETTINGS, status, now);
  assert.deepEqual(due, ['morning', 'evening', 'quran']);

  const afterTrigger = markReminderTriggered(DEFAULT_REMINDER_SETTINGS, due, now);
  assert.deepEqual(evaluateDueReminders(afterTrigger, status, now), []);
  assert.equal(afterTrigger.lastTriggeredBySlot.quran, getLocalDateKey(now));
});

test('skipIfCompletedToday suppresses Quran reminder once daily verse goal is reached', () => {
  const now = new Date(2026, 10, 25, 21, 0, 0);
  const status = getDailyCompletionStatus({
    readingHistory: [{ date: now.toISOString(), surah: 2, verses: 25 }],
    dailyGoalVerses: 20,
    completedAzkar: {},
    now
  });

  assert.equal(status.quranGoalMet, true);
  const due = evaluateDueReminders(DEFAULT_REMINDER_SETTINGS, status, now);
  assert.equal(due.includes('quran'), false);
  assert.equal(due.includes('morning'), true);

  const withoutSkip = { ...DEFAULT_REMINDER_SETTINGS, skipIfCompletedToday: false };
  const dueWithoutSkip = evaluateDueReminders(withoutSkip, status, now);
  assert.equal(dueWithoutSkip.includes('quran'), true);
});

test('snoozeReminder defers firing until snooze deadline passes', () => {
  const triggeredAt = new Date(2026, 10, 25, 20, 5, 0);
  const status = getDailyCompletionStatus({
    readingHistory: [],
    dailyGoalVerses: 20,
    completedAzkar: {},
    now: triggeredAt
  });

  const triggered = markReminderTriggered(DEFAULT_REMINDER_SETTINGS, ['morning', 'evening', 'quran'], triggeredAt);
  const snoozed = snoozeReminder(triggered, 'quran', 15, triggeredAt);

  const fiveMinutesLater = new Date(2026, 10, 25, 20, 10, 0);
  assert.deepEqual(evaluateDueReminders(snoozed, status, fiveMinutesLater), []);

  const sixteenMinutesLater = new Date(2026, 10, 25, 20, 21, 0);
  assert.deepEqual(evaluateDueReminders(snoozed, status, sixteenMinutesLater), ['quran']);
});

test('getNextUpcomingReminder finds nearest upcoming slot and buildReminderPayload injects custom Azkar message', () => {
  const now = new Date(2026, 10, 25, 10, 0, 0); // 10:00 AM
  const status = getDailyCompletionStatus({
    readingHistory: [{ date: now.toISOString(), surah: 1, verses: 5 }],
    dailyGoalVerses: 20,
    completedAzkar: {},
    now
  });

  const next = getNextUpcomingReminder(DEFAULT_REMINDER_SETTINGS, status, now);
  assert.ok(next);
  assert.equal(next.slot, 'evening');
  assert.equal(next.time, '17:30');
  assert.equal(next.isTomorrow, false);

  const customized = {
    ...DEFAULT_REMINDER_SETTINGS,
    morning: {
      ...DEFAULT_REMINDER_SETTINGS.morning,
      customMessage: 'رسالة صباحية مخصصة'
    }
  };
  const morningPayload = buildReminderPayload({
    slot: 'morning',
    settings: customized,
    status,
    currentSurah: 1,
    streak: 2,
    now
  });
  assert.equal(morningPayload.url, '/azkar?tab=morning');
  assert.match(morningPayload.body, /رسالة صباحية مخصصة/);
  assert.equal(morningPayload.actions.length, 2);

  const quranPayload = buildReminderPayload({
    slot: 'quran',
    settings: DEFAULT_REMINDER_SETTINGS,
    status,
    currentSurah: 18,
    streak: 4,
    now
  });
  assert.equal(quranPayload.url, '/reader');
  assert.match(quranPayload.body, /15 آية/);
  assert.match(quranPayload.body, /الكهف/);
  assert.match(quranPayload.body, /4 يوم/);
});

test('updateSlotScheduleTime resets today lock when moving to a future time and computes exact trigger delay', () => {
  const now = new Date(2026, 10, 25, 10, 0, 0);
  const status = getDailyCompletionStatus({
    readingHistory: [],
    dailyGoalVerses: 20,
    completedAzkar: {},
    now
  });

  const triggered = markReminderTriggered(DEFAULT_REMINDER_SETTINGS, ['morning'], now);
  assert.equal(triggered.lastTriggeredBySlot.morning, getLocalDateKey(now));

  const rescheduled = updateSlotScheduleTime(triggered, 'morning', '10:30', now);
  assert.equal(rescheduled.morning.time, '10:30');
  assert.equal(rescheduled.lastTriggeredBySlot.morning, undefined);

  const delayMs = getNextTriggerDelayMs(rescheduled, status, now);
  assert.equal(delayMs, 30 * 60 * 1000);

  const swSchedule = buildServiceWorkerSchedule({
    settings: rescheduled,
    status,
    currentSurah: 1,
    streak: 0,
    now
  });
  assert.equal(swSchedule[0]?.slot, 'morning');
  assert.equal(swSchedule[0]?.url, '/azkar?tab=morning');
  assert.equal(formatMinutesCountdownArabic(30), 'بعد 30 دقيقة');
});
