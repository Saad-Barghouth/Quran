import { surahs } from '../data/quran';
import {
  countAzkarRepetitionsTotal,
  countMemorizedVersesTotal,
  normalizeMonthlyStats,
  type MonthlyStats
} from './monthly-stats';
import { MAX_DISPLAY_NAME_LENGTH, MAX_USER_ID_LENGTH, USER_ID_PATTERN, sanitizeDisplayName } from './profile-sanitizer';

export type LeaderboardMetric = 'combined' | 'azkar' | 'memorized';

export const MAX_LEADERBOARD_MEMORIZED_VERSES = 6236;
export const MAX_LEADERBOARD_AZKAR_REPETITIONS = 10_000_000;
export const MAX_LEADERBOARD_POINTS = 10_000_000;
export const MAX_LEADERBOARD_LEVEL = 1000;
export const MAX_LEADERBOARD_STREAK = 10_000;
export const MAX_LEADERBOARD_TITLE_LENGTH = 40;

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  memorizedVerses: number;
  azkarRepetitions: number;
  points: number;
  level: number;
  streak: number;
  title: string;
  updatedAtMs?: number;
}

export interface RankedLeaderboardEntry extends LeaderboardEntry {
  rank: number;
  combinedScore: number;
  isCurrentUser: boolean;
}

export interface ComputeUserLeaderboardMetricsInput {
  userProgress?: {
    points?: number;
    level?: number;
    streak?: number;
    title?: string;
    memorizedSurahs?: number[];
  } | null;
  memorizedBySurah?: Record<number, number[]>;
  completedAzkar?: Record<string, number>;
  monthlyStats?: MonthlyStats | null;
}

export interface ComputedLeaderboardMetrics {
  memorizedVerses: number;
  azkarRepetitions: number;
  points: number;
  level: number;
  streak: number;
  title: string;
}

const SURAH_VERSES_MAP = new Map<number, number>(surahs.map((surah) => [surah.number, surah.verses]));

function clampNonNegativeInt(value: unknown, max: number, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export function sanitizeLeaderboardTitle(rawTitle: unknown): string {
  if (typeof rawTitle !== 'string') {
    return 'المنطلق';
  }
  const trimmed = rawTitle.trim();
  if (!trimmed) {
    return 'المنطلق';
  }
  return trimmed.slice(0, MAX_LEADERBOARD_TITLE_LENGTH);
}

export function computeCombinedCompetitorScore(
  entry: Pick<LeaderboardEntry, 'memorizedVerses' | 'azkarRepetitions'>
): number {
  return entry.memorizedVerses * 10 + entry.azkarRepetitions;
}

export function computeUserLeaderboardMetrics(
  input: ComputeUserLeaderboardMetricsInput
): ComputedLeaderboardMetrics {
  const userProgress = input.userProgress ?? {};
  const memorizedBySurah = input.memorizedBySurah ?? {};
  const completedAzkar = input.completedAzkar ?? {};
  const normalizedMonthly = normalizeMonthlyStats(input.monthlyStats);

  const completedSurahSet = new Set<number>(
    Array.isArray(userProgress.memorizedSurahs)
      ? userProgress.memorizedSurahs.filter((n) => Number.isInteger(n) && SURAH_VERSES_MAP.has(n))
      : []
  );

  let memorizedFromSurahs = 0;
  for (const surahNumber of completedSurahSet) {
    memorizedFromSurahs += SURAH_VERSES_MAP.get(surahNumber) ?? 0;
  }

  for (const [surahKey, versesList] of Object.entries(memorizedBySurah)) {
    const surahNumber = Number.parseInt(surahKey, 10);
    if (!Number.isInteger(surahNumber) || completedSurahSet.has(surahNumber) || !Array.isArray(versesList)) {
      continue;
    }
    const maxVerses = SURAH_VERSES_MAP.get(surahNumber) ?? 286;
    const uniqueValidVerses = new Set(
      versesList
        .filter((verse): verse is number => typeof verse === 'number' && Number.isFinite(verse))
        .map((verse) => Math.trunc(verse))
        .filter((verse) => verse >= 1 && verse <= maxVerses)
    );
    memorizedFromSurahs += uniqueValidVerses.size;
  }

  const snapshotMemorizedTotal = countMemorizedVersesTotal(memorizedBySurah);
  const recordedMemorizedTotal = Object.values(normalizedMonthly.dailyMemorizedVerses).reduce(
    (sum, val) => sum + val,
    0
  );

  const memorizedVerses = clampNonNegativeInt(
    Math.max(memorizedFromSurahs, snapshotMemorizedTotal, recordedMemorizedTotal),
    MAX_LEADERBOARD_MEMORIZED_VERSES
  );

  const snapshotAzkarTotal = countAzkarRepetitionsTotal(completedAzkar);
  const recordedAzkarTotal = Object.values(normalizedMonthly.dailyAzkarRepetitions).reduce(
    (sum, val) => sum + val,
    0
  );

  const azkarRepetitions = clampNonNegativeInt(
    Math.max(snapshotAzkarTotal, recordedAzkarTotal),
    MAX_LEADERBOARD_AZKAR_REPETITIONS
  );

  return {
    memorizedVerses,
    azkarRepetitions,
    points: clampNonNegativeInt(userProgress.points, MAX_LEADERBOARD_POINTS),
    level: clampNonNegativeInt(userProgress.level, MAX_LEADERBOARD_LEVEL, 1),
    streak: clampNonNegativeInt(userProgress.streak, MAX_LEADERBOARD_STREAK),
    title: sanitizeLeaderboardTitle(userProgress.title === 'المبتدئ' ? 'المنطلق' : userProgress.title)
  };
}

export function sanitizeLeaderboardEntry(raw: unknown): LeaderboardEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const obj = raw as Record<string, unknown>;
  const userId = typeof obj.userId === 'string' ? obj.userId.trim() : '';
  if (!userId || userId.length > MAX_USER_ID_LENGTH || !USER_ID_PATTERN.test(userId)) {
    return null;
  }

  let updatedAtMs: number | undefined;
  const rawUpdatedAt = obj.updatedAt;
  if (typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs)) {
    updatedAtMs = obj.updatedAtMs;
  } else if (
    rawUpdatedAt &&
    typeof rawUpdatedAt === 'object' &&
    'toMillis' in rawUpdatedAt &&
    typeof (rawUpdatedAt as { toMillis?: unknown }).toMillis === 'function'
  ) {
    updatedAtMs = (rawUpdatedAt as { toMillis: () => number }).toMillis();
  }

  return {
    userId,
    displayName: sanitizeDisplayName(typeof obj.displayName === 'string' ? obj.displayName : ''),
    memorizedVerses: clampNonNegativeInt(obj.memorizedVerses, MAX_LEADERBOARD_MEMORIZED_VERSES),
    azkarRepetitions: clampNonNegativeInt(obj.azkarRepetitions, MAX_LEADERBOARD_AZKAR_REPETITIONS),
    points: clampNonNegativeInt(obj.points, MAX_LEADERBOARD_POINTS),
    level: clampNonNegativeInt(obj.level, MAX_LEADERBOARD_LEVEL, 1),
    streak: clampNonNegativeInt(obj.streak, MAX_LEADERBOARD_STREAK),
    title: sanitizeLeaderboardTitle(obj.title),
    updatedAtMs
  };
}

export function getMetricSortValue(entry: LeaderboardEntry, metric: LeaderboardMetric): number {
  if (metric === 'azkar') {
    return entry.azkarRepetitions;
  }
  if (metric === 'memorized') {
    return entry.memorizedVerses;
  }
  return computeCombinedCompetitorScore(entry);
}

export function rankLeaderboardEntries(params: {
  entries: LeaderboardEntry[];
  metric: LeaderboardMetric;
  currentUserEntry?: LeaderboardEntry | null;
}): {
  rankedEntries: RankedLeaderboardEntry[];
  currentUserRank: number | null;
  currentUserRankedEntry: RankedLeaderboardEntry | null;
} {
  const deduped = new Map<string, LeaderboardEntry>();
  for (const entry of params.entries) {
    const clean = sanitizeLeaderboardEntry(entry);
    if (clean) {
      deduped.set(clean.userId, clean);
    }
  }

  const currentUserId = params.currentUserEntry?.userId ?? null;
  if (params.currentUserEntry) {
    const cleanCurrent = sanitizeLeaderboardEntry(params.currentUserEntry);
    if (cleanCurrent) {
      deduped.set(cleanCurrent.userId, cleanCurrent);
    }
  }

  const sorted = Array.from(deduped.values()).sort((a, b) => {
    const metricDiff = getMetricSortValue(b, params.metric) - getMetricSortValue(a, params.metric);
    if (metricDiff !== 0) {
      return metricDiff;
    }

    const combinedDiff = computeCombinedCompetitorScore(b) - computeCombinedCompetitorScore(a);
    if (combinedDiff !== 0) {
      return combinedDiff;
    }

    const pointsDiff = b.points - a.points;
    if (pointsDiff !== 0) {
      return pointsDiff;
    }

    const streakDiff = b.streak - a.streak;
    if (streakDiff !== 0) {
      return streakDiff;
    }

    return a.displayName.localeCompare(b.displayName, 'ar');
  });

  const rankedEntries: RankedLeaderboardEntry[] = sorted.map((entry, index) => ({
    ...entry,
    rank: index + 1,
    combinedScore: computeCombinedCompetitorScore(entry),
    isCurrentUser: Boolean(currentUserId && entry.userId === currentUserId)
  }));

  const currentUserRankedEntry = rankedEntries.find((entry) => entry.isCurrentUser) ?? null;

  return {
    rankedEntries,
    currentUserRank: currentUserRankedEntry?.rank ?? null,
    currentUserRankedEntry
  };
}

export function validateLeaderboardWritePayload(payload: {
  authUid?: string;
  emailVerified?: boolean;
  docId?: string;
  data?: Record<string, unknown>;
}): { valid: boolean; reason?: string } {
  if (!payload.emailVerified) {
    return { valid: false, reason: 'PERMISSION_DENIED: email_verified must be true' };
  }

  const docId = payload.docId ?? '';
  if (!docId || docId.length > MAX_USER_ID_LENGTH || !USER_ID_PATTERN.test(docId)) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid document userId' };
  }

  if (!payload.authUid || payload.authUid !== docId) {
    return { valid: false, reason: 'PERMISSION_DENIED: owner mismatch' };
  }

  const data = payload.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid payload object' };
  }

  const requiredKeys = [
    'userId',
    'displayName',
    'memorizedVerses',
    'azkarRepetitions',
    'points',
    'level',
    'streak',
    'title',
    'updatedAt'
  ];
  const allowedSet = new Set(requiredKeys);
  const keys = Object.keys(data);

  if (!requiredKeys.every((key) => keys.includes(key))) {
    return { valid: false, reason: 'PERMISSION_DENIED: missing required keys' };
  }
  if (keys.some((key) => !allowedSet.has(key))) {
    return { valid: false, reason: 'PERMISSION_DENIED: disallowed shadow key' };
  }

  if (data.userId !== docId || data.userId !== payload.authUid) {
    return { valid: false, reason: 'PERMISSION_DENIED: userId spoofing' };
  }
  if (
    typeof data.displayName !== 'string' ||
    data.displayName.length < 1 ||
    data.displayName.length > MAX_DISPLAY_NAME_LENGTH
  ) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid displayName' };
  }
  if (
    typeof data.memorizedVerses !== 'number' ||
    !Number.isInteger(data.memorizedVerses) ||
    data.memorizedVerses < 0 ||
    data.memorizedVerses > MAX_LEADERBOARD_MEMORIZED_VERSES
  ) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid memorizedVerses' };
  }
  if (
    typeof data.azkarRepetitions !== 'number' ||
    !Number.isInteger(data.azkarRepetitions) ||
    data.azkarRepetitions < 0 ||
    data.azkarRepetitions > MAX_LEADERBOARD_AZKAR_REPETITIONS
  ) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid azkarRepetitions' };
  }
  if (
    typeof data.points !== 'number' ||
    !Number.isInteger(data.points) ||
    data.points < 0 ||
    data.points > MAX_LEADERBOARD_POINTS
  ) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid points' };
  }
  if (
    typeof data.level !== 'number' ||
    !Number.isInteger(data.level) ||
    data.level < 1 ||
    data.level > MAX_LEADERBOARD_LEVEL
  ) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid level' };
  }
  if (
    typeof data.streak !== 'number' ||
    !Number.isInteger(data.streak) ||
    data.streak < 0 ||
    data.streak > MAX_LEADERBOARD_STREAK
  ) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid streak' };
  }
  if (typeof data.title !== 'string' || data.title.length < 1 || data.title.length > MAX_LEADERBOARD_TITLE_LENGTH) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid title' };
  }
  if (!data.updatedAt) {
    return { valid: false, reason: 'PERMISSION_DENIED: missing server timestamp' };
  }

  return { valid: true };
}
