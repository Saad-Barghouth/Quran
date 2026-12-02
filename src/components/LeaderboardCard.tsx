import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, BookMarked, Crown, Flame, Medal, Sparkles, Trophy, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  rankLeaderboardEntries,
  type LeaderboardEntry,
  type LeaderboardMetric
} from '@/lib/leaderboard';
import { readCurrentUserLeaderboardMetrics, subscribeToLeaderboard } from '@/lib/leaderboard-service';
import { MONTHLY_STATS_STORAGE_KEY } from '@/lib/monthly-stats';
import { APP_STORAGE_CHANGED_EVENT } from '@/lib/user-storage';

interface LeaderboardCardProps {
  darkMode: boolean;
}

const METRIC_OPTIONS: Array<{ value: LeaderboardMetric; label: string; hint: string }> = [
  { value: 'combined', label: 'المنافسة الشاملة', hint: 'يجمع الحفظ والأذكار' },
  { value: 'azkar', label: 'الأذكار المقروءة', hint: 'ترتيب بعدد الأذكار' },
  { value: 'memorized', label: 'الآيات المحفوظة', hint: 'ترتيب بعدد الآيات' }
];

const RELEVANT_STORAGE_KEYS = new Set([
  'quranUserProgress',
  'quranMemorizeProgressBySurah',
  'quranAzkarProgress',
  MONTHLY_STATS_STORAGE_KEY
]);

function getRankBadgeVisual(rank: number, darkMode: boolean): {
  wrapperClass: string;
  label: string;
  showCrown: boolean;
} {
  if (rank === 1) {
    return {
      wrapperClass:
        'bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-sm ring-2 ring-amber-300/60',
      label: '1',
      showCrown: true
    };
  }
  if (rank === 2) {
    return {
      wrapperClass:
        'bg-gradient-to-br from-slate-300 to-slate-500 text-white shadow-sm ring-2 ring-slate-200/70',
      label: '2',
      showCrown: false
    };
  }
  if (rank === 3) {
    return {
      wrapperClass:
        'bg-gradient-to-br from-orange-400 to-amber-700 text-white shadow-sm ring-2 ring-orange-200/70',
      label: '3',
      showCrown: false
    };
  }
  return {
    wrapperClass: darkMode ? 'bg-slate-700 text-slate-200' : 'bg-emerald-100 text-emerald-800',
    label: `${rank}`,
    showCrown: false
  };
}

export default function LeaderboardCard({ darkMode }: LeaderboardCardProps) {
  const navigate = useNavigate();
  const { user, displayName, emailVerified, isGuestMode, storageScope, storageVersion } = useAuth();
  const [selectedMetric, setSelectedMetric] = useState<LeaderboardMetric>('combined');
  const [remoteEntries, setRemoteEntries] = useState<LeaderboardEntry[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(true);
  const [remoteIssue, setRemoteIssue] = useState<string | null>(null);
  const [localRevision, setLocalRevision] = useState(0);

  useEffect(() => {
    const handleStorageChanged = (event: Event) => {
      const changedKey = (event as CustomEvent<{ key?: string }>).detail?.key;
      if (!changedKey || RELEVANT_STORAGE_KEYS.has(changedKey)) {
        setLocalRevision((prev) => prev + 1);
      }
    };
    window.addEventListener(APP_STORAGE_CHANGED_EVENT, handleStorageChanged as EventListener);
    return () => {
      window.removeEventListener(APP_STORAGE_CHANGED_EVENT, handleStorageChanged as EventListener);
    };
  }, []);

  useEffect(() => {
    setLoadingRemote(true);
    setRemoteIssue(null);
    const unsubscribe = subscribeToLeaderboard(
      (entries) => {
        setRemoteEntries(entries);
        setLoadingRemote(false);
        setRemoteIssue(null);
      },
      (message) => {
        setLoadingRemote(false);
        setRemoteIssue(message);
      }
    );
    return () => {
      unsubscribe();
    };
  }, []);

  const currentUserEntry = useMemo<LeaderboardEntry>(() => {
    void localRevision;
    void storageVersion;
    const metrics = readCurrentUserLeaderboardMetrics();
    return {
      userId: user?.uid || (isGuestMode ? 'guest-local' : storageScope || 'local-user'),
      displayName: displayName || 'أنت',
      memorizedVerses: metrics.memorizedVerses,
      azkarRepetitions: metrics.azkarRepetitions,
      points: metrics.points,
      level: metrics.level,
      streak: metrics.streak,
      title: metrics.title
    };
  }, [displayName, isGuestMode, localRevision, storageScope, storageVersion, user?.uid]);

  const { rankedEntries, currentUserRank, currentUserRankedEntry } = useMemo(
    () =>
      rankLeaderboardEntries({
        entries: remoteEntries,
        metric: selectedMetric,
        currentUserEntry
      }),
    [currentUserEntry, remoteEntries, selectedMetric]
  );

  const isPublishingEligible = Boolean(user && emailVerified);

  return (
    <Card className={`mb-5 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100 shadow-sm'}`}>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                darkMode ? 'bg-amber-900/35 text-amber-300' : 'bg-amber-100 text-amber-700'
              }`}
            >
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base sm:text-lg">لوحة الصدارة والتنافس</CardTitle>
              <p className={`text-xs sm:text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                منافسة يومية في عدد الأذكار المقروءة والآيات المحفوظة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Badge
              variant="outline"
              className={
                darkMode
                  ? 'border-emerald-700 bg-emerald-900/20 text-emerald-300'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }
            >
              <Users className="ml-1 h-3.5 w-3.5" />
              {rankedEntries.length} متنافس
            </Badge>
          </div>
        </div>

        {/* Metric filter selector */}
        <div className="mt-3 flex flex-wrap gap-2">
          {METRIC_OPTIONS.map((option) => {
            const active = selectedMetric === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSelectedMetric(option.value)}
                data-leaderboard-metric={option.value}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                    : darkMode
                      ? 'border-slate-700 bg-slate-900/50 text-slate-300 hover:bg-slate-700/60'
                      : 'border-emerald-100 bg-emerald-50/60 text-slate-700 hover:bg-emerald-100/70'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Current user summary */}
        {currentUserRankedEntry && (
          <div
            data-testid="leaderboard-current-user-summary"
            className={`rounded-2xl border p-3.5 sm:p-4 ${
              darkMode
                ? 'border-emerald-700/60 bg-emerald-950/30'
                : 'border-emerald-200 bg-gradient-to-l from-emerald-50/90 via-white to-amber-50/60'
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm">
                  #{currentUserRank ?? 1}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm sm:text-base">{currentUserRankedEntry.displayName}</span>
                    <Badge className="bg-emerald-600 text-white text-[11px]">ترتيبك الحالي</Badge>
                  </div>
                  <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    {currentUserRankedEntry.title} • المستوى {currentUserRankedEntry.level}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center sm:min-w-[260px]">
                <div className={`rounded-xl border px-2 py-1.5 ${darkMode ? 'border-slate-700 bg-slate-900/60' : 'border-emerald-100 bg-white/90'}`}>
                  <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>الأذكار</p>
                  <p className="text-sm font-bold text-teal-600 dark:text-teal-400" data-testid="leaderboard-my-azkar">
                    {currentUserRankedEntry.azkarRepetitions}
                  </p>
                </div>
                <div className={`rounded-xl border px-2 py-1.5 ${darkMode ? 'border-slate-700 bg-slate-900/60' : 'border-emerald-100 bg-white/90'}`}>
                  <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>الآيات</p>
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400" data-testid="leaderboard-my-verses">
                    {currentUserRankedEntry.memorizedVerses}
                  </p>
                </div>
                <div className={`rounded-xl border px-2 py-1.5 ${darkMode ? 'border-slate-700 bg-slate-900/60' : 'border-emerald-100 bg-white/90'}`}>
                  <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>النقاط</p>
                  <p className="text-sm font-bold text-amber-600 dark:text-amber-400">
                    {currentUserRankedEntry.points}
                  </p>
                </div>
              </div>
            </div>

            {!isPublishingEligible && (
              <div
                className={`mt-3 flex flex-col gap-2 rounded-xl border px-3 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
                  darkMode
                    ? 'border-amber-700/50 bg-amber-950/30 text-amber-200'
                    : 'border-amber-200 bg-amber-50/80 text-amber-900'
                }`}
              >
                <span>
                  {isGuestMode || !user
                    ? 'سجّل الدخول بحساب Google لمزامنة ترتيبك ومنافستك مع بقية المستخدمين.'
                    : 'فعّل بريدك الإلكتروني لتظهر نتيجتك وتنافسك على اللوحة العامة.'}
                </span>
                {(isGuestMode || !user) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigate('/auth')}
                    className="h-8 shrink-0 border-amber-300 bg-white text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
                  >
                    تسجيل الدخول للمنافسة
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {remoteIssue && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            {remoteIssue}
          </p>
        )}

        {/* Ranked list */}
        <div className="space-y-2.5" data-testid="leaderboard-list">
          {rankedEntries.map((entry) => {
            const rankVisual = getRankBadgeVisual(entry.rank, darkMode);
            return (
              <div
                key={entry.userId}
                data-testid={`leaderboard-row-${entry.rank}`}
                className={`flex flex-col gap-2.5 rounded-2xl border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                  entry.isCurrentUser
                    ? darkMode
                      ? 'border-emerald-500/80 bg-emerald-900/20'
                      : 'border-emerald-300 bg-emerald-50/70'
                    : darkMode
                      ? 'border-slate-700 bg-slate-900/40'
                      : 'border-slate-200/80 bg-slate-50/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${rankVisual.wrapperClass}`}
                  >
                    {rankVisual.showCrown ? <Crown className="h-4 w-4" /> : rankVisual.label}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="truncate text-sm font-bold">{entry.displayName}</p>
                      {entry.isCurrentUser && (
                        <Badge className="bg-emerald-600 text-white text-[10px]">أنت</Badge>
                      )}
                      {entry.rank <= 3 && (
                        <Badge
                          variant="secondary"
                          className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 text-[10px]"
                        >
                          <Medal className="ml-1 h-3 w-3" />
                          المركز {entry.rank}
                        </Badge>
                      )}
                    </div>
                    <div className={`mt-0.5 flex items-center gap-2.5 text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3 w-3 text-amber-500" />
                        {entry.title}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3 w-3 text-orange-500" />
                        {entry.streak} يوم
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3">
                  <div
                    className={`rounded-xl border px-2.5 py-1.5 text-center sm:min-w-[84px] ${
                      selectedMetric === 'azkar'
                        ? 'border-teal-400 bg-teal-50/90 dark:border-teal-600 dark:bg-teal-900/30'
                        : darkMode
                          ? 'border-slate-700 bg-slate-800/80'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <p className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>الأذكار</p>
                    <p className="inline-flex items-center justify-center gap-1 text-xs sm:text-sm font-bold text-teal-600 dark:text-teal-400">
                      <Sparkles className="h-3 w-3" />
                      {entry.azkarRepetitions}
                    </p>
                  </div>

                  <div
                    className={`rounded-xl border px-2.5 py-1.5 text-center sm:min-w-[84px] ${
                      selectedMetric === 'memorized'
                        ? 'border-emerald-400 bg-emerald-50/90 dark:border-emerald-600 dark:bg-emerald-900/30'
                        : darkMode
                          ? 'border-slate-700 bg-slate-800/80'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <p className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>الآيات</p>
                    <p className="inline-flex items-center justify-center gap-1 text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      <BookMarked className="h-3 w-3" />
                      {entry.memorizedVerses}
                    </p>
                  </div>

                  <div
                    className={`rounded-xl border px-2.5 py-1.5 text-center sm:min-w-[78px] ${
                      selectedMetric === 'combined'
                        ? 'border-amber-400 bg-amber-50/90 dark:border-amber-600 dark:bg-amber-900/30'
                        : darkMode
                          ? 'border-slate-700 bg-slate-800/80'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <p className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>النقاط</p>
                    <p className="text-xs sm:text-sm font-bold text-amber-600 dark:text-amber-400">
                      {entry.points}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {!loadingRemote && remoteEntries.length <= 1 && (
          <p className={`text-center text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            تظهر نتائج المتنافسين المسجلين تلقائيًا هنا فور حفظهم للآيات أو قراءة الأذكار.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
