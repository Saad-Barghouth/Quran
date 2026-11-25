import { azkar, surahs } from '../data/quran';

export type ReminderSlotId = 'quran' | 'morning' | 'evening' | 'sleep';

export interface ReminderSlotConfig {
  enabled: boolean;
  time: string; // HH:MM (24-hour local time)
  customMessage: string;
  includeRandomZikr: boolean;
}

export interface QuranReminderConfig extends ReminderSlotConfig {
  dailyGoalVerses: number;
}

export interface ReminderSettings {
  masterEnabled: boolean;
  skipIfCompletedToday: boolean;
  inAppBannerEnabled: boolean;
  soundEnabled: boolean;
  quran: QuranReminderConfig;
  morning: ReminderSlotConfig;
  evening: ReminderSlotConfig;
  sleep: ReminderSlotConfig;
  lastTriggeredBySlot: Partial<Record<ReminderSlotId, string>>;
  snoozeUntilBySlot: Partial<Record<ReminderSlotId, string>>;
}

export interface DailyCompletionStatus {
  todayKey: string;
  versesReadToday: number;
  quranGoalMet: boolean;
  morningCompleted: boolean;
  morningRemainingItems: number;
  eveningCompleted: boolean;
  eveningRemainingItems: number;
  sleepCompleted: boolean;
  sleepRemainingItems: number;
}

export interface NotificationActionOption {
  action: 'open' | 'snooze';
  title: string;
}

export interface ReminderNotificationPayload {
  slot: ReminderSlotId;
  title: string;
  body: string;
  ctaLabel: string;
  url: string;
  tag: string;
  encouragement: string;
  actions: NotificationActionOption[];
}

export interface UpcomingReminderInfo {
  slot: ReminderSlotId;
  label: string;
  time: string;
  isTomorrow: boolean;
  minutesUntil: number;
  url: string;
}

export interface ScheduledServiceWorkerReminder {
  slot: ReminderSlotId;
  triggerAtMs: number;
  title: string;
  body: string;
  ctaLabel: string;
  url: string;
  tag: string;
  actions: NotificationActionOption[];
}

export const REMINDER_SETTINGS_STORAGE_KEY = 'quranReminderSettings';
export const MIN_DAILY_VERSE_GOAL = 5;
export const MAX_DAILY_VERSE_GOAL = 200;
export const MAX_CUSTOM_MESSAGE_LENGTH = 140;

export const MORNING_TIME_PRESETS = ['05:30', '06:00', '06:30', '07:30'] as const;
export const EVENING_TIME_PRESETS = ['16:30', '17:30', '18:00', '19:00'] as const;

export const REMINDER_SLOT_META: Record<
  ReminderSlotId,
  {
    label: string;
    shortLabel: string;
    description: string;
    defaultTime: string;
    defaultCustomMessage: string;
    url: string;
    ctaLabel: string;
  }
> = {
  quran: {
    label: 'الورد القرآني اليومي',
    shortLabel: 'ورد القرآن',
    description: 'تذكير يومي لقراءة وردك من القرآن الكريم',
    defaultTime: '20:00',
    defaultCustomMessage: '',
    url: '/reader',
    ctaLabel: 'افتح القراءة الآن'
  },
  morning: {
    label: 'أذكار الصباح',
    shortLabel: 'أذكار الصباح',
    description: 'بداية يومك بالتحصين والذكر والطمأنينة',
    defaultTime: '06:30',
    defaultCustomMessage: 'حصّن يومك بأذكار الصباح وابدأه بذكر الله.',
    url: '/azkar?tab=morning',
    ctaLabel: 'افتح أذكار الصباح'
  },
  evening: {
    label: 'أذكار المساء',
    shortLabel: 'أذكار المساء',
    description: 'تذكير هادئ لإتمام أذكار المساء قبل نهاية اليوم',
    defaultTime: '17:30',
    defaultCustomMessage: 'حان وقت أذكار المساء؛ سكينة وطمأنينة لقلبك.',
    url: '/azkar?tab=evening',
    ctaLabel: 'افتح أذكار المساء'
  },
  sleep: {
    label: 'أذكار النوم',
    shortLabel: 'أذكار النوم',
    description: 'اختم يومك بذكر الله قبل النوم',
    defaultTime: '22:00',
    defaultCustomMessage: 'اختم يومك بأذكار النوم على طمأنينة.',
    url: '/azkar?tab=sleep',
    ctaLabel: 'افتح أذكار النوم'
  }
};

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  masterEnabled: true,
  skipIfCompletedToday: true,
  inAppBannerEnabled: true,
  soundEnabled: true,
  quran: {
    enabled: true,
    time: '20:00',
    dailyGoalVerses: 20,
    customMessage: '',
    includeRandomZikr: false
  },
  morning: {
    enabled: true,
    time: '06:30',
    customMessage: '',
    includeRandomZikr: true
  },
  evening: {
    enabled: true,
    time: '17:30',
    customMessage: '',
    includeRandomZikr: true
  },
  sleep: {
    enabled: false,
    time: '22:00',
    customMessage: '',
    includeRandomZikr: true
  },
  lastTriggeredBySlot: {},
  snoozeUntilBySlot: {}
};

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidTimeString(value: unknown): value is string {
  return typeof value === 'string' && TIME_PATTERN.test(value.trim());
}

export function normalizeTimeString(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (TIME_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

export function normalizeCustomMessage(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_CUSTOM_MESSAGE_LENGTH);
}

export function getMinutesFromTime(time: string): number {
  const match = TIME_PATTERN.exec(time.trim());
  if (!match) {
    return 0;
  }
  const hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  return hours * 60 + minutes;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimeArabic12h(time: string): string {
  if (!isValidTimeString(time)) {
    return time;
  }
  const [hourStr, minuteStr] = time.split(':');
  const hour24 = Number.parseInt(hourStr, 10);
  const period = hour24 >= 12 ? 'م' : 'ص';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minuteStr} ${period}`;
}

export function formatMinutesCountdownArabic(minutesUntil: number): string {
  const clamped = Math.max(0, Math.round(minutesUntil));
  if (clamped <= 1) {
    return 'خلال دقيقة';
  }
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  if (hours === 0) {
    return `بعد ${mins} دقيقة`;
  }
  if (mins === 0) {
    return hours === 1 ? 'بعد ساعة' : hours === 2 ? 'بعد ساعتين' : `بعد ${hours} ساعات`;
  }
  return `بعد ${hours} س و ${mins} د`;
}

function clampDailyGoal(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_REMINDER_SETTINGS.quran.dailyGoalVerses;
  }
  return Math.min(MAX_DAILY_VERSE_GOAL, Math.max(MIN_DAILY_VERSE_GOAL, Math.round(value)));
}

function sanitizeSlotDateMap(raw: unknown): Partial<Record<ReminderSlotId, string>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const record = raw as Record<string, unknown>;
  const result: Partial<Record<ReminderSlotId, string>> = {};
  (['quran', 'morning', 'evening', 'sleep'] as ReminderSlotId[]).forEach((slot) => {
    const value = record[slot];
    if (typeof value === 'string' && DATE_KEY_PATTERN.test(value)) {
      result[slot] = value;
    }
  });
  return result;
}

function sanitizeSnoozeMap(raw: unknown): Partial<Record<ReminderSlotId, string>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const record = raw as Record<string, unknown>;
  const result: Partial<Record<ReminderSlotId, string>> = {};
  (['quran', 'morning', 'evening', 'sleep'] as ReminderSlotId[]).forEach((slot) => {
    const value = record[slot];
    if (typeof value === 'string' && Number.isFinite(Date.parse(value))) {
      result[slot] = value;
    }
  });
  return result;
}

export function normalizeReminderSettings(raw: unknown): ReminderSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...DEFAULT_REMINDER_SETTINGS,
      quran: { ...DEFAULT_REMINDER_SETTINGS.quran },
      morning: { ...DEFAULT_REMINDER_SETTINGS.morning },
      evening: { ...DEFAULT_REMINDER_SETTINGS.evening },
      sleep: { ...DEFAULT_REMINDER_SETTINGS.sleep },
      lastTriggeredBySlot: {},
      snoozeUntilBySlot: {}
    };
  }

  const obj = raw as Record<string, unknown>;
  const quranRaw = (obj.quran && typeof obj.quran === 'object' ? obj.quran : {}) as Record<string, unknown>;
  const morningRaw = (obj.morning && typeof obj.morning === 'object' ? obj.morning : {}) as Record<string, unknown>;
  const eveningRaw = (obj.evening && typeof obj.evening === 'object' ? obj.evening : {}) as Record<string, unknown>;
  const sleepRaw = (obj.sleep && typeof obj.sleep === 'object' ? obj.sleep : {}) as Record<string, unknown>;

  return {
    masterEnabled:
      typeof obj.masterEnabled === 'boolean' ? obj.masterEnabled : DEFAULT_REMINDER_SETTINGS.masterEnabled,
    skipIfCompletedToday:
      typeof obj.skipIfCompletedToday === 'boolean'
        ? obj.skipIfCompletedToday
        : DEFAULT_REMINDER_SETTINGS.skipIfCompletedToday,
    inAppBannerEnabled:
      typeof obj.inAppBannerEnabled === 'boolean'
        ? obj.inAppBannerEnabled
        : DEFAULT_REMINDER_SETTINGS.inAppBannerEnabled,
    soundEnabled:
      typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : DEFAULT_REMINDER_SETTINGS.soundEnabled,
    quran: {
      enabled:
        typeof quranRaw.enabled === 'boolean' ? quranRaw.enabled : DEFAULT_REMINDER_SETTINGS.quran.enabled,
      time: normalizeTimeString(quranRaw.time, DEFAULT_REMINDER_SETTINGS.quran.time),
      dailyGoalVerses: clampDailyGoal(quranRaw.dailyGoalVerses),
      customMessage: normalizeCustomMessage(quranRaw.customMessage),
      includeRandomZikr:
        typeof quranRaw.includeRandomZikr === 'boolean'
          ? quranRaw.includeRandomZikr
          : DEFAULT_REMINDER_SETTINGS.quran.includeRandomZikr
    },
    morning: {
      enabled:
        typeof morningRaw.enabled === 'boolean' ? morningRaw.enabled : DEFAULT_REMINDER_SETTINGS.morning.enabled,
      time: normalizeTimeString(morningRaw.time, DEFAULT_REMINDER_SETTINGS.morning.time),
      customMessage: normalizeCustomMessage(morningRaw.customMessage),
      includeRandomZikr:
        typeof morningRaw.includeRandomZikr === 'boolean'
          ? morningRaw.includeRandomZikr
          : DEFAULT_REMINDER_SETTINGS.morning.includeRandomZikr
    },
    evening: {
      enabled:
        typeof eveningRaw.enabled === 'boolean' ? eveningRaw.enabled : DEFAULT_REMINDER_SETTINGS.evening.enabled,
      time: normalizeTimeString(eveningRaw.time, DEFAULT_REMINDER_SETTINGS.evening.time),
      customMessage: normalizeCustomMessage(eveningRaw.customMessage),
      includeRandomZikr:
        typeof eveningRaw.includeRandomZikr === 'boolean'
          ? eveningRaw.includeRandomZikr
          : DEFAULT_REMINDER_SETTINGS.evening.includeRandomZikr
    },
    sleep: {
      enabled:
        typeof sleepRaw.enabled === 'boolean' ? sleepRaw.enabled : DEFAULT_REMINDER_SETTINGS.sleep.enabled,
      time: normalizeTimeString(sleepRaw.time, DEFAULT_REMINDER_SETTINGS.sleep.time),
      customMessage: normalizeCustomMessage(sleepRaw.customMessage),
      includeRandomZikr:
        typeof sleepRaw.includeRandomZikr === 'boolean'
          ? sleepRaw.includeRandomZikr
          : DEFAULT_REMINDER_SETTINGS.sleep.includeRandomZikr
    },
    lastTriggeredBySlot: sanitizeSlotDateMap(obj.lastTriggeredBySlot),
    snoozeUntilBySlot: sanitizeSnoozeMap(obj.snoozeUntilBySlot)
  };
}

export function parseReminderSettings(rawJson: string | null | undefined): ReminderSettings {
  if (!rawJson) {
    return normalizeReminderSettings(null);
  }
  try {
    return normalizeReminderSettings(JSON.parse(rawJson));
  } catch {
    return normalizeReminderSettings(null);
  }
}

export function serializeReminderSettings(settings: ReminderSettings): string {
  return JSON.stringify(normalizeReminderSettings(settings));
}

export function getTodayVersesRead(
  readingHistory: ReadonlyArray<{ date: string; surah: number; verses: number }>,
  now: Date = new Date()
): number {
  const todayKey = getLocalDateKey(now);
  let total = 0;

  for (const entry of readingHistory) {
    if (!entry || typeof entry.date !== 'string' || typeof entry.verses !== 'number') {
      continue;
    }
    const parsedDate = new Date(entry.date);
    if (Number.isNaN(parsedDate.getTime())) {
      continue;
    }
    if (getLocalDateKey(parsedDate) === todayKey) {
      total += Math.max(0, Math.trunc(entry.verses));
    }
  }

  return total;
}

function countRemainingAzkarItems(
  category: 'morning' | 'evening' | 'sleep',
  completedAzkar: Record<string, number>
): number {
  const items = azkar[category];
  let remaining = 0;
  items.forEach((item, index) => {
    const key = `${category}-${index}`;
    const done = Math.min(item.count, Math.max(0, completedAzkar[key] || 0));
    if (done < item.count) {
      remaining += 1;
    }
  });
  return remaining;
}

export function getDailyCompletionStatus(params: {
  readingHistory: ReadonlyArray<{ date: string; surah: number; verses: number }>;
  dailyGoalVerses: number;
  completedAzkar: Record<string, number>;
  now?: Date;
}): DailyCompletionStatus {
  const now = params.now ?? new Date();
  const todayKey = getLocalDateKey(now);
  const versesReadToday = getTodayVersesRead(params.readingHistory, now);
  const goal = clampDailyGoal(params.dailyGoalVerses);

  const morningRemainingItems = countRemainingAzkarItems('morning', params.completedAzkar);
  const eveningRemainingItems = countRemainingAzkarItems('evening', params.completedAzkar);
  const sleepRemainingItems = countRemainingAzkarItems('sleep', params.completedAzkar);

  return {
    todayKey,
    versesReadToday,
    quranGoalMet: versesReadToday >= goal,
    morningCompleted: morningRemainingItems === 0,
    morningRemainingItems,
    eveningCompleted: eveningRemainingItems === 0,
    eveningRemainingItems,
    sleepCompleted: sleepRemainingItems === 0,
    sleepRemainingItems
  };
}

export function isSlotCompletedToday(slot: ReminderSlotId, status: DailyCompletionStatus): boolean {
  switch (slot) {
    case 'quran':
      return status.quranGoalMet;
    case 'morning':
      return status.morningCompleted;
    case 'evening':
      return status.eveningCompleted;
    case 'sleep':
      return status.sleepCompleted;
  }
}

export function getDailyZikrSnippet(slot: 'morning' | 'evening' | 'sleep', date: Date = new Date()): string {
  const pool = azkar[slot];
  if (!pool || pool.length === 0) {
    return '';
  }
  const dayIndex = (date.getDate() - 1) % pool.length;
  const rawText = pool[dayIndex]?.text ?? pool[0].text;
  return rawText.length > 95 ? `${rawText.slice(0, 92).trim()}...` : rawText;
}

export function evaluateDueReminders(
  settings: ReminderSettings,
  status: DailyCompletionStatus,
  now: Date = new Date()
): ReminderSlotId[] {
  if (!settings.masterEnabled) {
    return [];
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowMs = now.getTime();
  const todayKey = getLocalDateKey(now);
  const slots: ReminderSlotId[] = ['morning', 'evening', 'quran', 'sleep'];
  const due: ReminderSlotId[] = [];

  for (const slot of slots) {
    const config = settings[slot];
    if (!config.enabled) {
      continue;
    }

    if (settings.skipIfCompletedToday && isSlotCompletedToday(slot, status)) {
      continue;
    }

    const snoozeIso = settings.snoozeUntilBySlot[slot];
    if (snoozeIso) {
      const snoozeMs = Date.parse(snoozeIso);
      if (Number.isFinite(snoozeMs)) {
        if (nowMs < snoozeMs) {
          continue;
        }
        if (getLocalDateKey(new Date(snoozeMs)) === todayKey) {
          due.push(slot);
          continue;
        }
      }
    }

    if (settings.lastTriggeredBySlot[slot] === todayKey) {
      continue;
    }

    const scheduledMinutes = getMinutesFromTime(config.time);
    if (nowMinutes >= scheduledMinutes) {
      due.push(slot);
    }
  }

  return due;
}

export function getSlotNextOccurrence(
  settings: ReminderSettings,
  slot: ReminderSlotId,
  status: DailyCompletionStatus,
  now: Date = new Date()
): { triggerAtMs: number; isTomorrow: boolean; minutesUntil: number } | null {
  if (!settings.masterEnabled || !settings[slot].enabled) {
    return null;
  }

  const nowMs = now.getTime();
  const snoozeIso = settings.snoozeUntilBySlot[slot];
  if (snoozeIso) {
    const snoozeMs = Date.parse(snoozeIso);
    if (Number.isFinite(snoozeMs) && snoozeMs > nowMs) {
      const minutesUntil = Math.max(1, Math.ceil((snoozeMs - nowMs) / 60000));
      return {
        triggerAtMs: snoozeMs,
        isTomorrow: getLocalDateKey(new Date(snoozeMs)) !== getLocalDateKey(now),
        minutesUntil
      };
    }
  }

  const todayKey = getLocalDateKey(now);
  const [hoursStr, minutesStr] = settings[slot].time.split(':');
  const targetHours = Number.parseInt(hoursStr, 10);
  const targetMinutes = Number.parseInt(minutesStr, 10);

  const todayCandidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    targetHours,
    targetMinutes,
    0,
    0
  );

  const alreadyTriggeredToday = settings.lastTriggeredBySlot[slot] === todayKey;
  const completedToday = settings.skipIfCompletedToday && isSlotCompletedToday(slot, status);

  if (!alreadyTriggeredToday && !completedToday && todayCandidate.getTime() > nowMs) {
    return {
      triggerAtMs: todayCandidate.getTime(),
      isTomorrow: false,
      minutesUntil: Math.max(1, Math.round((todayCandidate.getTime() - nowMs) / 60000))
    };
  }

  const tomorrowCandidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    targetHours,
    targetMinutes,
    0,
    0
  );

  return {
    triggerAtMs: tomorrowCandidate.getTime(),
    isTomorrow: true,
    minutesUntil: Math.max(1, Math.round((tomorrowCandidate.getTime() - nowMs) / 60000))
  };
}

export function getNextUpcomingReminder(
  settings: ReminderSettings,
  status: DailyCompletionStatus,
  now: Date = new Date()
): UpcomingReminderInfo | null {
  if (!settings.masterEnabled) {
    return null;
  }

  const slots: ReminderSlotId[] = ['morning', 'evening', 'quran', 'sleep'];
  let best: UpcomingReminderInfo | null = null;

  for (const slot of slots) {
    const occurrence = getSlotNextOccurrence(settings, slot, status, now);
    if (!occurrence) {
      continue;
    }

    if (!best || occurrence.minutesUntil < best.minutesUntil) {
      best = {
        slot,
        label: REMINDER_SLOT_META[slot].label,
        time: settings[slot].time,
        isTomorrow: occurrence.isTomorrow,
        minutesUntil: occurrence.minutesUntil,
        url: REMINDER_SLOT_META[slot].url
      };
    }
  }

  return best;
}

export function getNextTriggerDelayMs(
  settings: ReminderSettings,
  status: DailyCompletionStatus,
  now: Date = new Date()
): number | null {
  if (!settings.masterEnabled) {
    return null;
  }

  const dueNow = evaluateDueReminders(settings, status, now);
  if (dueNow.length > 0) {
    return 0;
  }

  const slots: ReminderSlotId[] = ['morning', 'evening', 'quran', 'sleep'];
  let earliestMs: number | null = null;

  for (const slot of slots) {
    const occurrence = getSlotNextOccurrence(settings, slot, status, now);
    if (!occurrence) {
      continue;
    }
    const delta = Math.max(0, occurrence.triggerAtMs - now.getTime());
    if (earliestMs === null || delta < earliestMs) {
      earliestMs = delta;
    }
  }

  return earliestMs;
}

export function buildReminderPayload(params: {
  slot: ReminderSlotId;
  settings: ReminderSettings;
  status: DailyCompletionStatus;
  currentSurah: number;
  streak: number;
  now?: Date;
}): ReminderNotificationPayload {
  const { slot, settings, status, currentSurah, streak } = params;
  const now = params.now ?? new Date();
  const meta = REMINDER_SLOT_META[slot];
  const surahName = surahs.find((item) => item.number === currentSurah)?.name ?? 'الفاتحة';
  const actions: NotificationActionOption[] = [
    { action: 'open', title: meta.ctaLabel },
    { action: 'snooze', title: 'تأجيل 15 دقيقة' }
  ];

  if (slot === 'quran') {
    const remainingVerses = Math.max(0, settings.quran.dailyGoalVerses - status.versesReadToday);
    const streakNote = streak > 0 ? ` حافظ على سلسلتك (${streak} يوم).` : '';
    const customMsg = normalizeCustomMessage(settings.quran.customMessage);
    const baseBody =
      remainingVerses > 0
        ? `تبقى لك ${remainingVerses} آية لإتمام وردك اليومي (${settings.quran.dailyGoalVerses} آية). ابدأ الآن من سورة ${surahName}.${streakNote}`
        : `ما شاء الله! وصلت إلى هدفك اليومي (${status.versesReadToday} آية). يمكنك مواصلة التدبر من سورة ${surahName}.`;

    return {
      slot,
      title: 'حان وقت وردك القرآني اليومي 📖',
      body: customMsg ? `${customMsg} — ${baseBody}` : baseBody,
      ctaLabel: meta.ctaLabel,
      url: meta.url,
      tag: `smart-quran-reminder-${slot}`,
      encouragement: '﴿ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا ﴾',
      actions
    };
  }

  if (slot === 'morning') {
    const remaining = status.morningRemainingItems;
    const customMsg = normalizeCustomMessage(settings.morning.customMessage);
    const snippet = settings.morning.includeRandomZikr ? getDailyZikrSnippet('morning', now) : '';
    const progressText =
      remaining > 0
        ? `تبقى ${remaining} أذكار لإتمام ورد الصباح.`
        : 'أحسنت! أتممت أذكار الصباح اليوم، بارك الله في يومك.';
    const leadText = customMsg || 'ابدأ صباحك بطمأنينة وذكر الله';
    const body = snippet ? `${leadText} — ${progressText} «${snippet}»` : `${leadText} — ${progressText}`;

    return {
      slot,
      title: 'تذكير أذكار الصباح ☀️',
      body,
      ctaLabel: meta.ctaLabel,
      url: meta.url,
      tag: `smart-quran-reminder-${slot}`,
      encouragement: '﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾',
      actions
    };
  }

  if (slot === 'evening') {
    const remaining = status.eveningRemainingItems;
    const customMsg = normalizeCustomMessage(settings.evening.customMessage);
    const snippet = settings.evening.includeRandomZikr ? getDailyZikrSnippet('evening', now) : '';
    const progressText =
      remaining > 0
        ? `تبقى ${remaining} أذكار لإتمام ورد المساء.`
        : 'ما شاء الله! أتممت أذكار المساء اليوم، تقبّل الله منك.';
    const leadText = customMsg || 'حصّن مساءك بالذكر والدعاء';
    const body = snippet ? `${leadText} — ${progressText} «${snippet}»` : `${leadText} — ${progressText}`;

    return {
      slot,
      title: 'تذكير أذكار المساء 🌙',
      body,
      ctaLabel: meta.ctaLabel,
      url: meta.url,
      tag: `smart-quran-reminder-${slot}`,
      encouragement: '﴿ فَاذْكُرُونِي أَذْكُرْكُمْ ﴾',
      actions
    };
  }

  const remaining = status.sleepRemainingItems;
  const customMsg = normalizeCustomMessage(settings.sleep.customMessage);
  const snippet = settings.sleep.includeRandomZikr ? getDailyZikrSnippet('sleep', now) : '';
  const progressText =
    remaining > 0
      ? `تبقى ${remaining} أذكار قبل النوم.`
      : 'بارك الله فيك! أتممت أذكار النوم اليوم، تصبح على خير.';
  const leadText = customMsg || 'اختم يومك بسكينة وطمأنينة';
  const body = snippet ? `${leadText} — ${progressText} «${snippet}»` : `${leadText} — ${progressText}`;

  return {
    slot,
    title: 'تذكير أذكار النوم ✨',
    body,
    ctaLabel: meta.ctaLabel,
    url: meta.url,
    tag: `smart-quran-reminder-${slot}`,
    encouragement: 'باسمك اللهم أموت وأحيا',
    actions
  };
}

export function buildServiceWorkerSchedule(params: {
  settings: ReminderSettings;
  status: DailyCompletionStatus;
  currentSurah: number;
  streak: number;
  now?: Date;
}): ScheduledServiceWorkerReminder[] {
  const { settings, status, currentSurah, streak } = params;
  const now = params.now ?? new Date();
  if (!settings.masterEnabled) {
    return [];
  }

  const slots: ReminderSlotId[] = ['morning', 'evening', 'quran', 'sleep'];
  const scheduled: ScheduledServiceWorkerReminder[] = [];

  for (const slot of slots) {
    const occurrence = getSlotNextOccurrence(settings, slot, status, now);
    if (!occurrence) {
      continue;
    }

    const payload = buildReminderPayload({
      slot,
      settings,
      status,
      currentSurah,
      streak,
      now: new Date(occurrence.triggerAtMs)
    });

    scheduled.push({
      slot,
      triggerAtMs: occurrence.triggerAtMs,
      title: payload.title,
      body: payload.body,
      ctaLabel: payload.ctaLabel,
      url: payload.url,
      tag: payload.tag,
      actions: payload.actions
    });
  }

  return scheduled.sort((a, b) => a.triggerAtMs - b.triggerAtMs);
}

export function updateSlotScheduleTime(
  settings: ReminderSettings,
  slot: ReminderSlotId,
  time: string,
  now: Date = new Date()
): ReminderSettings {
  const validTime = normalizeTimeString(time, settings[slot].time);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nextMinutes = getMinutesFromTime(validTime);

  const nextTriggered = { ...settings.lastTriggeredBySlot };
  const nextSnooze = { ...settings.snoozeUntilBySlot };

  // If the user reschedules a slot to a later time today, clear today's lock so the new time fires!
  if (nextMinutes > nowMinutes) {
    delete nextTriggered[slot];
    delete nextSnooze[slot];
  }

  return {
    ...settings,
    [slot]: {
      ...settings[slot],
      time: validTime
    },
    lastTriggeredBySlot: nextTriggered,
    snoozeUntilBySlot: nextSnooze
  };
}

export function markReminderTriggered(
  settings: ReminderSettings,
  slots: ReadonlyArray<ReminderSlotId>,
  now: Date = new Date()
): ReminderSettings {
  const todayKey = getLocalDateKey(now);
  const nextTriggered = { ...settings.lastTriggeredBySlot };
  const nextSnooze = { ...settings.snoozeUntilBySlot };

  for (const slot of slots) {
    nextTriggered[slot] = todayKey;
    delete nextSnooze[slot];
  }

  return {
    ...settings,
    lastTriggeredBySlot: nextTriggered,
    snoozeUntilBySlot: nextSnooze
  };
}

export function snoozeReminder(
  settings: ReminderSettings,
  slot: ReminderSlotId,
  minutes = 15,
  now: Date = new Date()
): ReminderSettings {
  const snoozeDate = new Date(now.getTime() + Math.max(1, minutes) * 60 * 1000);
  return {
    ...settings,
    snoozeUntilBySlot: {
      ...settings.snoozeUntilBySlot,
      [slot]: snoozeDate.toISOString()
    }
  };
}
