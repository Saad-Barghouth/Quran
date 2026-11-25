import { useLocation } from 'react-router-dom';
import { BellRing, Clock, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useReminders } from '@/context/ReminderContext';
import { useQuran } from '@/context/QuranContext';

export function ReminderBanner() {
  const { activeBanner, openReminderTarget, snoozeActiveReminder, dismissActiveBanner } = useReminders();
  const { darkMode } = useQuran();
  const location = useLocation();
  const isReaderRoute = location.pathname === '/reader';

  if (!activeBanner) {
    return null;
  }

  return (
    <aside
      role="alert"
      aria-live="assertive"
      aria-label="تذكير يومي"
      className={`fixed left-3 right-3 sm:right-auto sm:left-6 z-[70] sm:w-[440px] ${
        isReaderRoute ? 'top-28 sm:top-28' : 'bottom-20 sm:bottom-24'
      }`}
    >
      <div
        className={`rounded-2xl border p-4 shadow-2xl backdrop-blur-xl transition-all ${
          darkMode
            ? 'border-emerald-700/80 bg-slate-900/95 text-white'
            : 'border-emerald-200 bg-white/95 text-slate-800'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
            <BellRing className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold">{activeBanner.title}</h2>
              <button
                type="button"
                onClick={dismissActiveBanner}
                aria-label="إغلاق التذكير"
                className={`rounded-lg p-1 transition-colors ${
                  darkMode ? 'text-slate-400 hover:bg-slate-800 hover:text-white' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className={`mt-1 text-xs sm:text-sm leading-6 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              {activeBanner.body}
            </p>

            <div
              className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                darkMode ? 'bg-emerald-950/60 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{activeBanner.encouragement}</span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => openReminderTarget(activeBanner.url)}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {activeBanner.ctaLabel}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => snoozeActiveReminder(15)}
                className="gap-1.5"
              >
                <Clock className="h-3.5 w-3.5" />
                تأجيل 15 دقيقة
              </Button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
