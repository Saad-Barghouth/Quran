import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from './firebase';
import {
  computeUserLeaderboardMetrics,
  sanitizeLeaderboardEntry,
  type ComputedLeaderboardMetrics,
  type LeaderboardEntry
} from './leaderboard';
import { MONTHLY_STATS_STORAGE_KEY, parseMonthlyStats } from './monthly-stats';
import { sanitizeDisplayName } from './profile-sanitizer';
import { getStoredJson, getStoredValue } from './user-storage';

export function readCurrentUserLeaderboardMetrics(): ComputedLeaderboardMetrics {
  const userProgress = getStoredJson<{
    points?: number;
    level?: number;
    streak?: number;
    title?: string;
    memorizedSurahs?: number[];
  }>('quranUserProgress', {});
  const memorizedBySurah = getStoredJson<Record<number, number[]>>('quranMemorizeProgressBySurah', {});
  const completedAzkar = getStoredJson<Record<string, number>>('quranAzkarProgress', {});
  const monthlyStats = parseMonthlyStats(getStoredValue(MONTHLY_STATS_STORAGE_KEY));

  return computeUserLeaderboardMetrics({
    userProgress,
    memorizedBySurah,
    completedAzkar,
    monthlyStats
  });
}

export async function publishUserLeaderboardEntry(targetUser: User, nextDisplayName?: string): Promise<void> {
  if (!isFirebaseConfigured || !targetUser || !targetUser.emailVerified) {
    return;
  }

  const cleanName = sanitizeDisplayName(nextDisplayName ?? targetUser.displayName, targetUser.email);
  const metrics = readCurrentUserLeaderboardMetrics();
  const docPath = `leaderboard/${targetUser.uid}`;

  try {
    await setDoc(doc(db, 'leaderboard', targetUser.uid), {
      userId: targetUser.uid,
      displayName: cleanName,
      memorizedVerses: metrics.memorizedVerses,
      azkarRepetitions: metrics.azkarRepetitions,
      points: metrics.points,
      level: metrics.level,
      streak: metrics.streak,
      title: metrics.title,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export function subscribeToLeaderboard(
  onEntries: (entries: LeaderboardEntry[]) => void,
  onError?: (errorMessage: string) => void
): () => void {
  if (!isFirebaseConfigured) {
    onEntries([]);
    return () => {};
  }

  const leaderboardQuery = query(
    collection(db, 'leaderboard'),
    orderBy('updatedAt', 'desc'),
    limit(100)
  );

  return onSnapshot(
    leaderboardQuery,
    (snapshot) => {
      const entries: LeaderboardEntry[] = [];
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data();
        const entry = sanitizeLeaderboardEntry({
          ...raw,
          userId: typeof raw.userId === 'string' ? raw.userId : docSnap.id
        });
        if (entry) {
          entries.push(entry);
        }
      });
      onEntries(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'leaderboard');
      } catch {
        onError?.('تعذر تحميل لوحة الصدارة السحابية حاليًا. يتم عرض ترتيبك المحلي مؤقتًا.');
      }
    }
  );
}
