import { azkar } from '../data/quran';
import { getLocalDateKey } from './reminders';
import { getStoredValue, setStoredValue } from './user-storage';

export const MONTHLY_STATS_STORAGE_KEY = 'quranMonthlyStats';
export type MonthlyChartRange = '7d' | '30d' | 'month';

export interface MonthlyStats {
  dailyMemorizedVerses: Record<string, number>;
  dailyAzkarRepetitions: Record<string, number>;
}

export interface MonthlyChartPoint {
  dateKey: string;
  label: string;
  fullDateLabel: string;
  memorizedVerses: number;
  cumulativeMemorized: number;
  azkarRepetitions: number;
}

export interface AzkarCategoryDistributionItem {
  key: 'morning' | 'evening' | 'afterPrayer' | 'sleep';
  name: string;
  completed: number;
  total: number;
  percent: number;
}

export interface MonthlyStatsSummary {
  totalMemorizedVerses: number;
  totalAzkarRepetitions: number;
  activeDaysCount: number;
  bestDayLabel: string | null;
  bestDayScore: number;
  averageDailyAzkar: number;
  totalLifetimeMemorizedVerses: number;
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_STORED_DAYS = 90;

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر'
];

export const DEFAULT_MONTHLY_STATS: MonthlyStats = {
  dailyMemorizedVerses: {},
  dailyAzkarRepetitions: {}
};

function sanitizeDateCounterMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(([key, value]) => DATE_KEY_PATTERN.test(key) && typeof value === 'number' && Number.isFinite(value) && value > 0)
    .map(([key, value]) => [key, Math.min(100_000, Math.trunc(value as number))] as const)
    .sort(([a], [b]) => a.localeCompare(b));

  const trimmed = entries.slice(-MAX_STORED_DAYS);
  const result: Record<string, number> = {};
  for (const [key, value] of trimmed) {
    result[key] = value;
  }
  return result;
}

export function normalizeMonthlyStats(raw: unknown): MonthlyStats {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      dailyMemorizedVerses: {},
      dailyAzkarRepetitions: {}
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    dailyMemorizedVerses: sanitizeDateCounterMap(obj.dailyMemorizedVerses),
    dailyAzkarRepetitions: sanitizeDateCounterMap(obj.dailyAzkarRepetitions)
  };
}

export function parseMonthlyStats(rawJson: string | null | undefined): MonthlyStats {
  if (!rawJson) {
    return normalizeMonthlyStats(null);
  }
  try {
    return normalizeMonthlyStats(JSON.parse(rawJson));
  } catch {
    return normalizeMonthlyStats(null);
  }
}

export function serializeMonthlyStats(stats: MonthlyStats): string {
  return JSON.stringify(normalizeMonthlyStats(stats));
}

export function applyMonthlyDelta(
  stats: MonthlyStats,
  kind: 'memorized' | 'azkar',
  delta: number,
  now: Date = new Date()
): MonthlyStats {
  if (!Number.isFinite(delta) || Math.trunc(delta) === 0) {
    return stats;
  }

  const dateKey = getLocalDateKey(now);
  const normalized = normalizeMonthlyStats(stats);
  const targetMap =
    kind === 'memorized' ? { ...normalized.dailyMemorizedVerses } : { ...normalized.dailyAzkarRepetitions };

  const currentVal = targetMap[dateKey] || 0;
  const nextVal = Math.max(0, currentVal + Math.trunc(delta));

  if (nextVal === 0) {
    delete targetMap[dateKey];
  } else {
    targetMap[dateKey] = nextVal;
  }

  const updated =
    kind === 'memorized'
      ? { ...normalized, dailyMemorizedVerses: targetMap }
      : { ...normalized, dailyAzkarRepetitions: targetMap };

  return normalizeMonthlyStats(updated);
}

export function recordDailyMemorizedDelta(delta: number, now: Date = new Date()): MonthlyStats {
  const current = parseMonthlyStats(getStoredValue(MONTHLY_STATS_STORAGE_KEY));
  const next = applyMonthlyDelta(current, 'memorized', delta, now);
  setStoredValue(MONTHLY_STATS_STORAGE_KEY, serializeMonthlyStats(next));
  return next;
}

export function recordDailyAzkarDelta(delta: number, now: Date = new Date()): MonthlyStats {
  const current = parseMonthlyStats(getStoredValue(MONTHLY_STATS_STORAGE_KEY));
  const next = applyMonthlyDelta(current, 'azkar', delta, now);
  setStoredValue(MONTHLY_STATS_STORAGE_KEY, serializeMonthlyStats(next));
  return next;
}

export function countMemorizedVersesTotal(memorizedBySurah: Record<number, number[]>): number {
  let total = 0;
  for (const verses of Object.values(memorizedBySurah)) {
    if (Array.isArray(verses)) {
      total += verses.length;
    }
  }
  return total;
}

export function countAzkarRepetitionsTotal(completedAzkar: Record<string, number>): number {
  let total = 0;
  for (const value of Object.values(completedAzkar)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      total += Math.trunc(value);
    }
  }
  return total;
}

export function getAzkarCategoryDistribution(
  completedAzkar: Record<string, number>
): AzkarCategoryDistributionItem[] {
  const categories: Array<{
    key: 'morning' | 'evening' | 'afterPrayer' | 'sleep';
    name: string;
    items: ReadonlyArray<{ count: number }>;
  }> = [
    { key: 'morning', name: 'الصباح', items: azkar.morning },
    { key: 'evening', name: 'المساء', items: azkar.evening },
    { key: 'afterPrayer', name: 'بعد الصلاة', items: azkar.afterPrayer },
    { key: 'sleep', name: 'النوم', items: azkar.sleep }
  ];

  return categories.map((cat) => {
    let completed = 0;
    let total = 0;
    cat.items.forEach((item, index) => {
      const done = Math.min(item.count, Math.max(0, completedAzkar[`${cat.key}-${index}`] || 0));
      completed += done;
      total += item.count;
    });
    return {
      key: cat.key,
      name: cat.name,
      completed,
      total,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0
    };
  });
}

function getDateWindow(range: MonthlyChartRange, now: Date): Date[] {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dates: Date[] = [];

  if (range === 'month') {
    const dayOfMonth = end.getDate();
    for (let day = 1; day <= dayOfMonth; day += 1) {
      dates.push(new Date(end.getFullYear(), end.getMonth(), day));
    }
    return dates;
  }

  const daysCount = range === '7d' ? 7 : 30;
  for (let offset = daysCount - 1; offset >= 0; offset -= 1) {
    const date = new Date(end);
    date.setDate(end.getDate() - offset);
    dates.push(date);
  }
  return dates;
}

function formatShortDayLabel(date: Date): string {
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

function formatArabicDateLabel(date: Date): string {
  return `${date.getDate()} ${ARABIC_MONTHS[date.getMonth()]}`;
}

export function buildMonthlyChartData(params: {
  stats: MonthlyStats;
  range: MonthlyChartRange;
  memorizedBySurah?: Record<number, number[]>;
  completedAzkar?: Record<string, number>;
  now?: Date;
}): {
  points: MonthlyChartPoint[];
  summary: MonthlyStatsSummary;
  azkarCategoryDistribution: AzkarCategoryDistributionItem[];
} {
  const now = params.now ?? new Date();
  const normalized = normalizeMonthlyStats(params.stats);
  const memorizedBySurah = params.memorizedBySurah ?? {};
  const completedAzkar = params.completedAzkar ?? {};

  const snapshotMemorizedTotal = countMemorizedVersesTotal(memorizedBySurah);
  const snapshotAzkarTotal = countAzkarRepetitionsTotal(completedAzkar);
  const todayKey = getLocalDateKey(now);

  // If the user already had memorized verses or azkar before monthly daily logs existed,
  // fold that baseline cleanly into today's entry so existing progress is reflected accurately.
  const effectiveMemorizedMap = { ...normalized.dailyMemorizedVerses };
  if (Object.keys(effectiveMemorizedMap).length === 0 && snapshotMemorizedTotal > 0) {
    effectiveMemorizedMap[todayKey] = snapshotMemorizedTotal;
  }

  const effectiveAzkarMap = { ...normalized.dailyAzkarRepetitions };
  if (Object.keys(effectiveAzkarMap).length === 0 && snapshotAzkarTotal > 0) {
    effectiveAzkarMap[todayKey] = snapshotAzkarTotal;
  }

  const dates = getDateWindow(params.range, now);
  const windowStartKey = getLocalDateKey(dates[0]);

  let priorMemorized = 0;
  for (const [dateKey, count] of Object.entries(effectiveMemorizedMap)) {
    if (dateKey < windowStartKey) {
      priorMemorized += count;
    }
  }

  let runningCumulative = priorMemorized;
  let totalMemorizedVerses = 0;
  let totalAzkarRepetitions = 0;
  let activeDaysCount = 0;
  let bestDayLabel: string | null = null;
  let bestDayScore = 0;

  const points: MonthlyChartPoint[] = dates.map((date) => {
    const dateKey = getLocalDateKey(date);
    const memorizedVerses = effectiveMemorizedMap[dateKey] || 0;
    const azkarRepetitions = effectiveAzkarMap[dateKey] || 0;

    runningCumulative += memorizedVerses;
    totalMemorizedVerses += memorizedVerses;
    totalAzkarRepetitions += azkarRepetitions;

    if (memorizedVerses > 0 || azkarRepetitions > 0) {
      activeDaysCount += 1;
    }

    const dayScore = memorizedVerses * 10 + azkarRepetitions;
    const fullDateLabel = formatArabicDateLabel(date);
    if (dayScore > bestDayScore) {
      bestDayScore = dayScore;
      bestDayLabel = fullDateLabel;
    }

    return {
      dateKey,
      label: formatShortDayLabel(date),
      fullDateLabel,
      memorizedVerses,
      cumulativeMemorized: runningCumulative,
      azkarRepetitions
    };
  });

  const recordedLifetimeMemorized = Object.values(effectiveMemorizedMap).reduce((sum, val) => sum + val, 0);

  return {
    points,
    summary: {
      totalMemorizedVerses,
      totalAzkarRepetitions,
      activeDaysCount,
      bestDayLabel,
      bestDayScore,
      averageDailyAzkar: points.length > 0 ? Math.round(totalAzkarRepetitions / points.length) : 0,
      totalLifetimeMemorizedVerses: Math.max(snapshotMemorizedTotal, recordedLifetimeMemorized)
    },
    azkarCategoryDistribution: getAzkarCategoryDistribution(completedAzkar)
  };
}
