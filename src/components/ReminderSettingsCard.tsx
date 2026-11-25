import { useMemo } from 'react';
import {
  Bell,
  BellRing,
  BookOpen,
  CheckCircle2,
  Clock,
  MessageSquareText,
  Moon,
  Sparkles,
  Sun,
  Volume2
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { useReminders } from '@/context/ReminderContext';
import { useQuran } from '@/context/QuranContext';
import {
  EVENING_TIME_PRESETS,
  MAX_CUSTOM_MESSAGE_LENGTH,
  MORNING_TIME_PRESETS,
  REMINDER_SLOT_META,
  buildReminderPayload,
  formatMinutesCountdownArabic,
  formatTimeArabic12h,
  getSlotNextOccurrence,
  type ReminderSlotId
} from '@/lib/reminders';

const SLOT_ICONS: Record<ReminderSlotId, typeof BookOpen> = {
  quran: BookOpen,
  morning: Sun,
  evening: Moon,
  sleep: Sparkles
};

const DAILY_GOAL_OPTIONS = [10, 20, 30, 50, 100];
const AZKAR_PUSH_SLOTS: Array<'morning' | 'evening'> = ['morning', 'evening'];
const OTHER_SLOTS: Array<'quran' | 'sleep'> = ['quran', 'sleep'];

export function ReminderSettingsCard({ darkMode }: { darkMode: boolean }) {
  const { currentSurah, userProgress } = useQuran();
  const {
    settings,
    completionStatus,
    nextReminder,
    notificationPermission,
    swReady,
    activeBanner,
    lastActionFeedback,
    toggleMasterEnabled,
    toggleSkipIfCompleted,
    toggleInAppBanner,
    toggleSound,
    toggleSlot,
    updateSlotTime,
    updateSlotCustomMessage,
    toggleSlotRandomZikr,
    updateDailyGoalVerses,
    requestNotificationPermission,
    sendTestNotification
  } = useReminders();

  const permissionBadge =
    notificationPermission === 'granted'
      ? { label: 'إشعارات الدفع مفعّلة', className: 'bg-emerald-600 text-white' }
      : notificationPermission === 'denied'
        ? { label: 'محظورة من المتصفح', className: 'bg-rose-600 text-white' }
        : notificationPermission === 'unsupported'
          ? { label: 'تنبيهات داخل التطبيق', className: 'bg-amber-600 text-white' }
          : { label: 'تحتاج إذن المتصفح', className: 'bg-amber-500 text-white' };

  const azkarPayloads = useMemo(
    () => ({
      morning: buildReminderPayload({
        slot: 'morning',
        settings,
        status: completionStatus,
        currentSurah,
        streak: userProgress.streak
      }),
      evening: buildReminderPayload({
        slot: 'evening',
        settings,
        status: completionStatus,
        currentSurah,
        streak: userProgress.streak
      })
    }),
    [completionStatus, currentSurah, settings, userProgress.streak]
  );

  return (
    <Card
      id="reminders"
      data-testid="azkar-push-settings-card"
      className={`mb-6 scroll-mt-24 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100'}`}
    >
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-500" />
            إشعارات الدفع المخصصة للأذكار والتلاوة
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            {swReady && (
              <Badge variant="outline" className="border-emerald-300 text-emerald-700 dark:text-emerald-300">
                الجدولة التلقائية نشطة
              </Badge>
            )}
            <Badge className={permissionBadge.className}>{permissionBadge.label}</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div
          className={`rounded-xl border p-3.5 sm:p-4 ${
            darkMode ? 'border-slate-700 bg-slate-900/50' : 'border-amber-200 bg-amber-50/70'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-sm sm:text-base">
                إشعارات دفع أذكار الصباح والمساء (Push Notifications)
              </p>
              <p className={`text-xs sm:text-sm mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                {notificationPermission === 'granted'
                  ? 'إشعارات المتصفح مفعّلة! سيصلك إشعار دفع في الموعد المحدد لأذكار الصباح والمساء مع زر فتح الأذكار أو التأجيل 15 دقيقة.'
                  : notificationPermission === 'denied'
                    ? 'متصفحك يحظر الإشعارات حاليًا؛ اسمح بها من إعدادات الموقع بجانب شريط العنوان، وستظل التنبيهات داخل التطبيق تعمل.'
                    : 'فعّل إذن المتصفح لاستقبال إشعارات الدفع في المواقيت التي تحددها لأذكار الصباح والمساء حتى عند تصغير الصفحة.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {notificationPermission === 'default' && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void requestNotificationPermission()}
                  className="bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5"
                >
                  <BellRing className="w-4 h-4" />
                  تفعيل إشعارات الدفع
                </Button>
              )}
              <PWAInstallButton />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">تفعيل نظام الإشعارات والتذكير</p>
              <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                تشغيل أو إيقاف جميع مواعيد إشعارات الأذكار والورد اليومي
              </p>
            </div>
            <Switch
              aria-label="تفعيل التذكير اليومي"
              checked={settings.masterEnabled}
              onCheckedChange={toggleMasterEnabled}
            />
          </div>

          <Separator />

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">تخطي الإشعار إذا أتممت الأذكار اليوم</p>
              <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                عدم إرسال تذكير للأذكار أو الورد الذي أكملته اليوم بالفعل
              </p>
            </div>
            <Switch
              aria-label="تخطي التذكير إذا اكتمل اليوم"
              checked={settings.skipIfCompletedToday}
              onCheckedChange={toggleSkipIfCompleted}
              disabled={!settings.masterEnabled}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              className={`flex items-center justify-between rounded-xl border p-3 ${
                darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-emerald-100 bg-emerald-50/40'
              }`}
            >
              <div>
                <p className="text-sm font-semibold">لافتة تذكير داخل التطبيق</p>
                <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  عرض بطاقة تذكير تفاعلية أثناء التصفح
                </p>
              </div>
              <Switch
                aria-label="لافتة تذكير داخل التطبيق"
                checked={settings.inAppBannerEnabled}
                onCheckedChange={toggleInAppBanner}
                disabled={!settings.masterEnabled}
              />
            </div>

            <div
              className={`flex items-center justify-between rounded-xl border p-3 ${
                darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-emerald-100 bg-emerald-50/40'
              }`}
            >
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">نغمة هادئة مع التنبيه</p>
                  <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>صوت لطيف عند حلول الموعد</p>
                </div>
              </div>
              <Switch
                aria-label="نغمة هادئة مع التنبيه"
                checked={settings.soundEnabled}
                onCheckedChange={toggleSound}
                disabled={!settings.masterEnabled}
              />
            </div>
          </div>
        </div>

        <Separator />

        {/* Dedicated Morning & Evening Adhkar Custom Push Notifications */}
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                تخصيص مواعيد إشعارات أذكار الصباح والمساء
              </h3>
              <p className={`text-xs mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                اختر الوقت المحدد، واكتب نص الإشعار المفضل، واضغط للاختبار الفوري.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {AZKAR_PUSH_SLOTS.map((slot) => {
              const meta = REMINDER_SLOT_META[slot];
              const Icon = SLOT_ICONS[slot];
              const slotConfig = settings[slot];
              const isMorning = slot === 'morning';
              const presets = isMorning ? MORNING_TIME_PRESETS : EVENING_TIME_PRESETS;
              const isCompleted = isMorning
                ? completionStatus.morningCompleted
                : completionStatus.eveningCompleted;
              const occurrence = getSlotNextOccurrence(settings, slot, completionStatus);
              const previewPayload = azkarPayloads[slot];

              return (
                <div
                  key={slot}
                  data-testid={`azkar-push-slot-${slot}`}
                  className={`rounded-2xl border p-4 transition-opacity space-y-3.5 ${
                    !settings.masterEnabled ? 'opacity-60' : ''
                  } ${
                    darkMode
                      ? 'border-slate-700 bg-slate-900/50'
                      : isMorning
                        ? 'border-amber-200 bg-gradient-to-br from-amber-50/75 to-white'
                        : 'border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-white'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isMorning
                            ? darkMode
                              ? 'bg-amber-950/60 text-amber-300'
                              : 'bg-amber-100 text-amber-700'
                            : darkMode
                              ? 'bg-indigo-950/60 text-indigo-300'
                              : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-sm sm:text-base">{meta.label}</p>
                          {slotConfig.enabled && settings.masterEnabled && occurrence && (
                            <Badge
                              variant="outline"
                              className={
                                isMorning
                                  ? 'border-amber-300 text-amber-700 dark:text-amber-300 text-[11px]'
                                  : 'border-indigo-300 text-indigo-700 dark:text-indigo-300 text-[11px]'
                              }
                            >
                              {occurrence.isTomorrow ? 'غدًا • ' : ''}
                              {formatMinutesCountdownArabic(occurrence.minutesUntil)}
                            </Badge>
                          )}
                          {isCompleted && (
                            <Badge className="bg-emerald-600 text-white text-[11px] gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              مكتمل اليوم
                            </Badge>
                          )}
                        </div>
                        <p className={`text-xs mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                          {meta.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <div className="flex items-center gap-2">
                        <Label htmlFor={`reminder-time-${slot}`} className="text-xs font-semibold whitespace-nowrap">
                          الموعد
                        </Label>
                        <input
                          id={`reminder-time-${slot}`}
                          type="time"
                          dir="ltr"
                          value={slotConfig.time}
                          onChange={(event) => {
                            if (event.target.value) {
                              updateSlotTime(slot, event.target.value);
                            }
                          }}
                          disabled={!settings.masterEnabled || !slotConfig.enabled}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            darkMode
                              ? 'border-slate-700 bg-slate-800 text-white'
                              : 'border-emerald-200 bg-white text-slate-800'
                          }`}
                        />
                      </div>

                      <Switch
                        aria-label={`تفعيل ${meta.label}`}
                        checked={slotConfig.enabled}
                        onCheckedChange={(checked) => toggleSlot(slot, checked)}
                        disabled={!settings.masterEnabled}
                      />
                    </div>
                  </div>

                  {/* Quick suggested time presets */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[11px] ml-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      مواقيت مقترحة:
                    </span>
                    {presets.map((presetTime) => {
                      const isCurrent = slotConfig.time === presetTime;
                      return (
                        <button
                          key={presetTime}
                          type="button"
                          disabled={!settings.masterEnabled || !slotConfig.enabled}
                          onClick={() => updateSlotTime(slot, presetTime)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            isCurrent
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : darkMode
                                ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                                : 'border-emerald-100 bg-white text-slate-700 hover:bg-emerald-50'
                          }`}
                        >
                          {formatTimeArabic12h(presetTime)}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom notification text + zikr snippet toggle */}
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
                    <div className="space-y-1">
                      <Label
                        htmlFor={`reminder-message-${slot}`}
                        className="text-xs font-medium flex items-center gap-1.5"
                      >
                        <MessageSquareText className="w-3.5 h-3.5 text-emerald-600" />
                        رسالة الإشعار المخصصة (اختياري)
                      </Label>
                      <Input
                        id={`reminder-message-${slot}`}
                        value={slotConfig.customMessage}
                        onChange={(event) => updateSlotCustomMessage(slot, event.target.value)}
                        placeholder={meta.defaultCustomMessage}
                        maxLength={MAX_CUSTOM_MESSAGE_LENGTH}
                        disabled={!settings.masterEnabled || !slotConfig.enabled}
                        className="h-9 text-xs sm:text-sm"
                      />
                    </div>

                    <div
                      className={`flex items-center justify-between sm:justify-start gap-2.5 rounded-xl border px-3 py-2 ${
                        darkMode ? 'border-slate-700 bg-slate-800/70' : 'border-emerald-100 bg-white/80'
                      }`}
                    >
                      <Label htmlFor={`include-zikr-${slot}`} className="text-xs cursor-pointer">
                        إرفاق ذكر مختار في الإشعار
                      </Label>
                      <Switch
                        id={`include-zikr-${slot}`}
                        aria-label={`إرفاق ذكر مختار في إشعار ${meta.label}`}
                        checked={slotConfig.includeRandomZikr}
                        onCheckedChange={(checked) => toggleSlotRandomZikr(slot, checked)}
                        disabled={!settings.masterEnabled || !slotConfig.enabled}
                      />
                    </div>
                  </div>

                  {/* Live notification preview + instant test trigger */}
                  <div
                    className={`rounded-xl border px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      darkMode ? 'border-slate-700 bg-slate-800/60' : 'border-emerald-100 bg-white/90'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-emerald-600">
                        معاينة الإشعار ({formatTimeArabic12h(slotConfig.time)})
                      </p>
                      <p className={`text-xs truncate mt-0.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                        {previewPayload.body}
                      </p>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void sendTestNotification(slot)}
                      className="shrink-0 gap-1.5 text-xs"
                    >
                      <BellRing className="w-3.5 h-3.5 text-amber-500" />
                      اختبار {meta.shortLabel}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <Separator />

        {/* Additional Daily Slots: Quran & Sleep */}
        <div className="space-y-3">
          <p className="font-semibold text-sm">مواعيد إضافية (الورد القرآني وأذكار النوم)</p>

          {OTHER_SLOTS.map((slot) => {
            const meta = REMINDER_SLOT_META[slot];
            const Icon = SLOT_ICONS[slot];
            const slotConfig = settings[slot];
            const isCompleted =
              slot === 'quran' ? completionStatus.quranGoalMet : completionStatus.sleepCompleted;

            return (
              <div
                key={slot}
                className={`rounded-xl border p-3.5 transition-opacity ${
                  !settings.masterEnabled ? 'opacity-60' : ''
                } ${darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-emerald-100 bg-slate-50/70'}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        darkMode ? 'bg-slate-800 text-emerald-400' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-sm sm:text-base">{meta.label}</p>
                        {isCompleted && (
                          <Badge className="bg-emerald-600 text-white text-[11px] gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            مكتمل اليوم
                          </Badge>
                        )}
                      </div>
                      <p className={`text-xs mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        {meta.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`reminder-time-${slot}`} className="text-xs whitespace-nowrap">
                        الوقت
                      </Label>
                      <input
                        id={`reminder-time-${slot}`}
                        type="time"
                        dir="ltr"
                        value={slotConfig.time}
                        onChange={(event) => {
                          if (event.target.value) {
                            updateSlotTime(slot, event.target.value);
                          }
                        }}
                        disabled={!settings.masterEnabled || !slotConfig.enabled}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          darkMode
                            ? 'border-slate-700 bg-slate-800 text-white'
                            : 'border-emerald-200 bg-white text-slate-800'
                        }`}
                      />
                    </div>
                    <Switch
                      aria-label={`تفعيل ${meta.label}`}
                      checked={slotConfig.enabled}
                      onCheckedChange={(checked) => toggleSlot(slot, checked)}
                      disabled={!settings.masterEnabled}
                    />
                  </div>
                </div>

                {slot === 'quran' && (
                  <div className="mt-3 pt-3 border-t border-emerald-100/70 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Label htmlFor="daily-quran-goal" className="text-xs sm:text-sm font-medium">
                        الهدف اليومي للورد القرآني
                      </Label>
                      <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        المقروء اليوم: {completionStatus.versesReadToday} / {settings.quran.dailyGoalVerses} آية
                      </p>
                    </div>
                    <Select
                      value={String(settings.quran.dailyGoalVerses)}
                      onValueChange={(value) => updateDailyGoalVerses(Number.parseInt(value, 10))}
                      disabled={!settings.masterEnabled || !settings.quran.enabled}
                    >
                      <SelectTrigger id="daily-quran-goal" aria-label="الهدف اليومي للورد القرآني" className="w-36">
                        <SelectValue placeholder="اختر الهدف" />
                      </SelectTrigger>
                      <SelectContent>
                        {DAILY_GOAL_OPTIONS.map((goal) => (
                          <SelectItem key={goal} value={String(goal)}>
                            {goal} آية يوميًا
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div
          className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            darkMode ? 'border-slate-700 bg-slate-900/50' : 'border-emerald-100 bg-emerald-50/60'
          }`}
        >
          <div className="flex items-center gap-2.5 text-sm">
            <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {nextReminder
                ? `الإشعار القادم: ${nextReminder.label} (${formatTimeArabic12h(nextReminder.time)}${
                    nextReminder.isTomorrow ? ' غدًا' : ' اليوم'
                  } • ${formatMinutesCountdownArabic(nextReminder.minutesUntil)})`
                : 'لا توجد إشعارات مفعّلة حاليًا'}
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void sendTestNotification('quran')}
            className="gap-1.5 self-start sm:self-auto"
          >
            <BellRing className="w-4 h-4 text-amber-500" />
            إشعار تجريبي للورد
          </Button>
        </div>

        {lastActionFeedback && (
          <p
            role="status"
            data-testid="reminder-action-feedback"
            className={`rounded-lg border px-3 py-2 text-sm ${
              lastActionFeedback.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
            }`}
          >
            {lastActionFeedback.message}
          </p>
        )}

        {activeBanner && (
          <p className="sr-only" data-testid="active-reminder-banner-state">
            {activeBanner.title} — {activeBanner.body}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
