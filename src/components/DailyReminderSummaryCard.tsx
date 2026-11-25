import { Link } from 'react-router-dom';
import { Bell, BellRing, BookOpen, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useReminders } from '@/context/ReminderContext';
import { formatTimeArabic12h } from '@/lib/reminders';

export function DailyReminderSummaryCard({ darkMode }: { darkMode: boolean }) {
  const {
    settings,
    completionStatus,
    nextReminder,
    notificationPermission,
    requestNotificationPermission
  } = useReminders();

  const quranGoal = settings.quran.dailyGoalVerses;
  const quranPercent = Math.min(100, Math.round((completionStatus.versesReadToday / Math.max(1, quranGoal)) * 100));

  return (
    <Card className={`${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100'}`}>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Bell className="h-5 w-5 text-amber-500" />
            الورد اليومي والتذكير الذكي
          </CardTitle>
          <Badge
            className={
              settings.masterEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
            }
          >
            {settings.masterEnabled ? 'التذكير مفعّل' : 'التذكير متوقف'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div
          className={`rounded-xl border p-3.5 ${
            darkMode ? 'border-slate-700 bg-slate-900/60' : 'border-emerald-100 bg-emerald-50/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-sm mb-2">
            <span className="font-semibold flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-emerald-600" />
              ورد القراءة اليومي
            </span>
            <span className="font-bold text-emerald-600">
              {completionStatus.versesReadToday} / {quranGoal} آية
            </span>
          </div>
          <Progress value={quranPercent} className="h-2.5" />
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className={darkMode ? 'text-slate-400' : 'text-slate-600'}>
              {completionStatus.quranGoalMet
                ? 'أتممت وردك القرآني اليوم، تقبّل الله منك!'
                : `تبقى ${Math.max(0, quranGoal - completionStatus.versesReadToday)} آية للهدف اليومي`}
            </span>
            {completionStatus.quranGoalMet && (
              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                مكتمل
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <Link
            to="/azkar?tab=morning"
            className={`rounded-xl border p-2.5 transition-colors ${
              completionStatus.morningCompleted
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                : darkMode
                  ? 'border-slate-700 bg-slate-900/40 hover:bg-slate-700'
                  : 'border-amber-100 bg-amber-50/60 hover:bg-amber-50'
            }`}
          >
            <p className="font-semibold">أذكار الصباح</p>
            <p className="mt-1 opacity-80">
              {completionStatus.morningCompleted ? 'مكتمل ✓' : `متبقي ${completionStatus.morningRemainingItems}`}
            </p>
          </Link>

          <Link
            to="/azkar?tab=evening"
            className={`rounded-xl border p-2.5 transition-colors ${
              completionStatus.eveningCompleted
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                : darkMode
                  ? 'border-slate-700 bg-slate-900/40 hover:bg-slate-700'
                  : 'border-amber-100 bg-amber-50/60 hover:bg-amber-50'
            }`}
          >
            <p className="font-semibold">أذكار المساء</p>
            <p className="mt-1 opacity-80">
              {completionStatus.eveningCompleted ? 'مكتمل ✓' : `متبقي ${completionStatus.eveningRemainingItems}`}
            </p>
          </Link>

          <Link
            to="/azkar?tab=sleep"
            className={`rounded-xl border p-2.5 transition-colors ${
              completionStatus.sleepCompleted
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                : darkMode
                  ? 'border-slate-700 bg-slate-900/40 hover:bg-slate-700'
                  : 'border-amber-100 bg-amber-50/60 hover:bg-amber-50'
            }`}
          >
            <p className="font-semibold">أذكار النوم</p>
            <p className="mt-1 opacity-80">
              {completionStatus.sleepCompleted ? 'مكتمل ✓' : `متبقي ${completionStatus.sleepRemainingItems}`}
            </p>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className={`flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span>
              {nextReminder
                ? `التذكير القادم: ${nextReminder.label} (${formatTimeArabic12h(nextReminder.time)}${
                    nextReminder.isTomorrow ? ' غدًا' : ''
                  })`
                : 'لم يتم تفعيل أي تذكير'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notificationPermission === 'default' && (
              <Button
                type="button"
                size="sm"
                onClick={() => void requestNotificationPermission()}
                className="h-7 px-2.5 text-xs bg-amber-600 text-white hover:bg-amber-700 gap-1"
              >
                <BellRing className="h-3.5 w-3.5" />
                فعّل الإشعارات
              </Button>
            )}
            <Link to="/settings#reminders">
              <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 text-xs gap-1">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                ضبط المواعيد
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
