import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import { useNavigate } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { useAuth } from '@/context/AuthContext';
import { useQuran } from '@/context/QuranContext';
import {
  APP_STORAGE_CHANGED_EVENT,
  getStoredValue,
  setStoredValue
} from '@/lib/user-storage';
import {
  REMINDER_SETTINGS_STORAGE_KEY,
  buildReminderPayload,
  buildServiceWorkerSchedule,
  evaluateDueReminders,
  getDailyCompletionStatus,
  getNextTriggerDelayMs,
  getNextUpcomingReminder,
  markReminderTriggered,
  normalizeCustomMessage,
  normalizeReminderSettings,
  parseReminderSettings,
  serializeReminderSettings,
  snoozeReminder,
  updateSlotScheduleTime,
  type DailyCompletionStatus,
  type NotificationActionOption,
  type ReminderNotificationPayload,
  type ReminderSettings,
  type ReminderSlotId,
  type UpcomingReminderInfo
} from '@/lib/reminders';

export type NotificationPermissionState = NotificationPermission | 'unsupported';

interface ExtendedNotificationOptions extends NotificationOptions {
  actions?: NotificationActionOption[];
  renotify?: boolean;
  vibrate?: number[];
}

interface ReminderContextType {
  settings: ReminderSettings;
  completionStatus: DailyCompletionStatus;
  nextReminder: UpcomingReminderInfo | null;
  notificationPermission: NotificationPermissionState;
  swReady: boolean;
  pushManagerSupported: boolean;
  timestampTriggerSupported: boolean;
  activeBanner: ReminderNotificationPayload | null;
  lastActionFeedback: { ok: boolean; message: string } | null;
  toggleMasterEnabled: (enabled: boolean) => void;
  toggleSkipIfCompleted: (enabled: boolean) => void;
  toggleInAppBanner: (enabled: boolean) => void;
  toggleSound: (enabled: boolean) => void;
  toggleSlot: (slot: ReminderSlotId, enabled: boolean) => void;
  updateSlotTime: (slot: ReminderSlotId, time: string) => void;
  updateSlotCustomMessage: (slot: ReminderSlotId, customMessage: string) => void;
  toggleSlotRandomZikr: (slot: ReminderSlotId, includeRandomZikr: boolean) => void;
  updateDailyGoalVerses: (verses: number) => void;
  requestNotificationPermission: () => Promise<NotificationPermissionState>;
  sendTestNotification: (slot?: ReminderSlotId) => Promise<void>;
  snoozeActiveReminder: (minutes?: number) => void;
  dismissActiveBanner: () => void;
  openReminderTarget: (url: string) => void;
}

const ReminderContext = createContext<ReminderContextType | undefined>(undefined);

function getBrowserPermissionState(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function isTimestampTriggerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'showTrigger' in Notification.prototype &&
    'TimestampTrigger' in window
  );
}

function isPushManagerSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

function loadAzkarProgressMap(): Record<string, number> {
  try {
    const raw = getStoredValue('quranAzkarProgress');
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: Record<string, number> = {};
    Object.entries(parsed).forEach(([key, value]) => {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        result[key] = Math.trunc(value);
      }
    });
    return result;
  } catch {
    return {};
  }
}

function playGentleChime(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return;
  }
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.18);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 500);
  } catch {
    // Ignore autoplay restriction errors.
  }
}

async function dispatchBrowserNotification(payload: ReminderNotificationPayload): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return false;
  }

  const options: ExtendedNotificationOptions = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag,
    renotify: true,
    vibrate: [150, 80, 150],
    dir: 'rtl',
    lang: 'ar',
    actions: payload.actions,
    data: {
      url: payload.url,
      slot: payload.slot,
      title: payload.title,
      body: payload.body,
      actions: payload.actions
    }
  };

  if ('serviceWorker' in navigator) {
    try {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500))
      ]);
      if (registration && 'showNotification' in registration) {
        await registration.showNotification(payload.title, options as NotificationOptions);
        return true;
      }
    } catch {
      // Fall back to direct Notification constructor below.
    }
  }

  try {
    const notification = new Notification(payload.title, {
      body: options.body,
      icon: options.icon,
      badge: options.badge,
      tag: options.tag,
      dir: options.dir,
      lang: options.lang,
      data: options.data
    });
    notification.onclick = () => {
      window.focus();
      window.dispatchEvent(new CustomEvent('smart-quran-reminder-navigate', { detail: { url: payload.url } }));
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function ReminderProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { isAuthenticated, storageScope, storageVersion } = useAuth();
  const { userProgress, currentSurah } = useQuran();

  const [settings, setSettings] = useState<ReminderSettings>(() =>
    parseReminderSettings(getStoredValue(REMINDER_SETTINGS_STORAGE_KEY))
  );
  const [azkarProgress, setAzkarProgress] = useState<Record<string, number>>(() => loadAzkarProgressMap());
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionState>(() =>
    getBrowserPermissionState()
  );
  const [swReady, setSwReady] = useState<boolean>(false);
  const [activeBanner, setActiveBanner] = useState<ReminderNotificationPayload | null>(null);
  const [lastActionFeedback, setLastActionFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [clockTick, setClockTick] = useState<number>(() => Date.now());

  const pushManagerSupported = useMemo(() => isPushManagerSupported(), []);
  const timestampTriggerSupported = useMemo(() => isTimestampTriggerSupported(), []);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Reload scoped reminder & azkar progress whenever user storage scope changes.
  useEffect(() => {
    setSettings(parseReminderSettings(getStoredValue(REMINDER_SETTINGS_STORAGE_KEY)));
    setAzkarProgress(loadAzkarProgressMap());
  }, [storageScope, storageVersion]);

  // Listen to Azkar progress updates written by Azkar.tsx.
  useEffect(() => {
    const handleStorageChange = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string }>).detail;
      if (detail?.key === 'quranAzkarProgress') {
        setAzkarProgress(loadAzkarProgressMap());
      }
    };
    window.addEventListener(APP_STORAGE_CHANGED_EVENT, handleStorageChange);
    return () => {
      window.removeEventListener(APP_STORAGE_CHANGED_EVENT, handleStorageChange);
    };
  }, []);

  const persistSettings = useCallback((updater: (prev: ReminderSettings) => ReminderSettings) => {
    setSettings((prev) => {
      const next = normalizeReminderSettings(updater(prev));
      setStoredValue(REMINDER_SETTINGS_STORAGE_KEY, serializeReminderSettings(next));
      return next;
    });
  }, []);

  // Register PWA Service Worker & handle notification click/snooze messages.
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    try {
      registerSW({
        immediate: true,
        onRegisteredSW() {
          setSwReady(true);
        },
        onRegisterError() {
          setSwReady(false);
        }
      });
    } catch {
      // Ignore registration error in unsupported contexts.
    }

    void navigator.serviceWorker.ready
      .then(() => setSwReady(true))
      .catch(() => undefined);

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'REMINDER_NAVIGATE' && typeof event.data.url === 'string') {
        navigate(event.data.url);
        return;
      }

      if (event.data?.type === 'REMINDER_SNOOZED' && typeof event.data.slot === 'string') {
        const slot = event.data.slot as ReminderSlotId;
        const minutes = typeof event.data.minutes === 'number' ? event.data.minutes : 15;
        persistSettings((prev) => snoozeReminder(prev, slot, minutes, new Date()));
        setActiveBanner(null);
      }
    };

    const handleCustomNavigate = (event: Event) => {
      const url = (event as CustomEvent<{ url?: string }>).detail?.url;
      if (url) {
        navigate(url);
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    window.addEventListener('smart-quran-reminder-navigate', handleCustomNavigate);

    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      window.removeEventListener('smart-quran-reminder-navigate', handleCustomNavigate);
    };
  }, [navigate, persistSettings]);

  const completionStatus = useMemo(
    () =>
      getDailyCompletionStatus({
        readingHistory: userProgress.readingHistory,
        dailyGoalVerses: settings.quran.dailyGoalVerses,
        completedAzkar: azkarProgress,
        now: new Date(clockTick)
      }),
    [azkarProgress, clockTick, settings.quran.dailyGoalVerses, userProgress.readingHistory]
  );

  const nextReminder = useMemo(
    () => getNextUpcomingReminder(settings, completionStatus, new Date(clockTick)),
    [clockTick, completionStatus, settings]
  );

  // Sync the upcoming Azkar & Quran schedule to the Service Worker whenever settings or progress change.
  useEffect(() => {
    if (
      !isAuthenticated ||
      !swReady ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }

    const items = buildServiceWorkerSchedule({
      settings,
      status: completionStatus,
      currentSurah,
      streak: userProgress.streak
    });

    void navigator.serviceWorker.ready
      .then((registration) => {
        registration.active?.postMessage({
          type: 'SYNC_REMINDER_SCHEDULE',
          items
        });
      })
      .catch(() => undefined);
  }, [completionStatus, currentSurah, isAuthenticated, settings, swReady, userProgress.streak]);

  const checkDueReminders = useCallback(() => {
    if (!isAuthenticated) {
      return;
    }

    const now = new Date();
    setClockTick(now.getTime());
    setNotificationPermission(getBrowserPermissionState());

    const currentSettings = settingsRef.current;
    const status = getDailyCompletionStatus({
      readingHistory: userProgress.readingHistory,
      dailyGoalVerses: currentSettings.quran.dailyGoalVerses,
      completedAzkar: azkarProgress,
      now
    });

    const dueSlots = evaluateDueReminders(currentSettings, status, now);
    if (dueSlots.length === 0) {
      return;
    }

    persistSettings((prev) => markReminderTriggered(prev, dueSlots, now));

    // Deliver highest-priority due slot (prefer morning/evening azkar if due together with quran).
    const priorityOrder: ReminderSlotId[] = ['morning', 'evening', 'quran', 'sleep'];
    const primarySlot = priorityOrder.find((slot) => dueSlots.includes(slot)) ?? dueSlots[0];
    const payload = buildReminderPayload({
      slot: primarySlot,
      settings: currentSettings,
      status,
      currentSurah,
      streak: userProgress.streak,
      now
    });

    if (currentSettings.inAppBannerEnabled) {
      setActiveBanner(payload);
    }
    if (currentSettings.soundEnabled) {
      playGentleChime();
    }
    void dispatchBrowserNotification(payload);
  }, [azkarProgress, currentSurah, isAuthenticated, persistSettings, userProgress.readingHistory, userProgress.streak]);

  // Exact timer scheduling + 30s fallback + visibility/focus check so reminders fire at exact user-selected minute.
  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    const exactDelay = getNextTriggerDelayMs(settings, completionStatus, new Date());
    const exactTimer =
      exactDelay !== null
        ? window.setTimeout(() => {
            checkDueReminders();
          }, Math.min(exactDelay + 50, 2147483647))
        : null;

    const initialTimer = window.setTimeout(() => {
      checkDueReminders();
    }, 1500);

    const intervalId = window.setInterval(() => {
      checkDueReminders();
    }, 30000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkDueReminders();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (exactTimer !== null) {
        window.clearTimeout(exactTimer);
      }
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [checkDueReminders, completionStatus, isAuthenticated, settings]);

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermissionState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      setLastActionFeedback({
        ok: false,
        message: 'المتصفح الحالي لا يدعم إشعارات النظام؛ ستصلك التنبيهات اللطيفة داخل التطبيق.'
      });
      return 'unsupported';
    }

    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      if (result === 'granted') {
        setLastActionFeedback({
          ok: true,
          message: 'تم تفعيل إشعارات الدفع (Push) بنجاح! ستصلك أذكار الصباح والمساء في المواعيد المحددة.'
        });
      } else if (result === 'denied') {
        setLastActionFeedback({
          ok: false,
          message: 'تم حظر إشعارات المتصفح. يمكنك السماح بها من إعدادات المتصفح، وستبقى التنبيهات داخل التطبيق تعمل.'
        });
      } else {
        setLastActionFeedback({
          ok: false,
          message: 'لم يتم منح الإذن بعد. يمكنك إعادة المحاولة في أي وقت.'
        });
      }
      return result;
    } catch {
      const fallback = getBrowserPermissionState();
      setNotificationPermission(fallback);
      return fallback;
    }
  }, []);

  const sendTestNotification = useCallback(
    async (slot: ReminderSlotId = 'morning') => {
      const now = new Date();
      const status = getDailyCompletionStatus({
        readingHistory: userProgress.readingHistory,
        dailyGoalVerses: settingsRef.current.quran.dailyGoalVerses,
        completedAzkar: azkarProgress,
        now
      });
      const payload = buildReminderPayload({
        slot,
        settings: settingsRef.current,
        status,
        currentSurah,
        streak: userProgress.streak,
        now
      });

      setActiveBanner(payload);
      if (settingsRef.current.soundEnabled) {
        playGentleChime();
      }

      const pushedToBrowser = await dispatchBrowserNotification(payload);
      setLastActionFeedback({
        ok: true,
        message: pushedToBrowser
          ? `تم إرسال إشعار الدفع لـ (${payload.title}) والتنبيه داخل التطبيق بنجاح.`
          : 'تم عرض التذكير داخل التطبيق! لتظهر كإشعار دفع خارج المتصفح أيضًا، امنح إذن الإشعارات أعلاه.'
      });
    },
    [azkarProgress, currentSurah, userProgress.readingHistory, userProgress.streak]
  );

  const snoozeActiveReminder = useCallback(
    (minutes = 15) => {
      if (!activeBanner) {
        return;
      }
      const targetSlot = activeBanner.slot;
      persistSettings((prev) => snoozeReminder(prev, targetSlot, minutes, new Date()));
      setActiveBanner(null);
      setLastActionFeedback({
        ok: true,
        message: `تم تأجيل التذكير لمدة ${minutes} دقيقة.`
      });
    },
    [activeBanner, persistSettings]
  );

  const dismissActiveBanner = useCallback(() => {
    setActiveBanner(null);
  }, []);

  const openReminderTarget = useCallback(
    (url: string) => {
      setActiveBanner(null);
      navigate(url);
    },
    [navigate]
  );

  const value = useMemo<ReminderContextType>(
    () => ({
      settings,
      completionStatus,
      nextReminder,
      notificationPermission,
      swReady,
      pushManagerSupported,
      timestampTriggerSupported,
      activeBanner,
      lastActionFeedback,
      toggleMasterEnabled: (enabled) => persistSettings((prev) => ({ ...prev, masterEnabled: enabled })),
      toggleSkipIfCompleted: (enabled) =>
        persistSettings((prev) => ({ ...prev, skipIfCompletedToday: enabled })),
      toggleInAppBanner: (enabled) => persistSettings((prev) => ({ ...prev, inAppBannerEnabled: enabled })),
      toggleSound: (enabled) => persistSettings((prev) => ({ ...prev, soundEnabled: enabled })),
      toggleSlot: (slot, enabled) =>
        persistSettings((prev) => ({
          ...prev,
          [slot]: {
            ...prev[slot],
            enabled
          }
        })),
      updateSlotTime: (slot, time) =>
        persistSettings((prev) => updateSlotScheduleTime(prev, slot, time, new Date())),
      updateSlotCustomMessage: (slot, customMessage) =>
        persistSettings((prev) => ({
          ...prev,
          [slot]: {
            ...prev[slot],
            customMessage: normalizeCustomMessage(customMessage)
          }
        })),
      toggleSlotRandomZikr: (slot, includeRandomZikr) =>
        persistSettings((prev) => ({
          ...prev,
          [slot]: {
            ...prev[slot],
            includeRandomZikr
          }
        })),
      updateDailyGoalVerses: (verses) =>
        persistSettings((prev) => ({
          ...prev,
          quran: {
            ...prev.quran,
            dailyGoalVerses: verses
          }
        })),
      requestNotificationPermission,
      sendTestNotification,
      snoozeActiveReminder,
      dismissActiveBanner,
      openReminderTarget
    }),
    [
      activeBanner,
      completionStatus,
      dismissActiveBanner,
      lastActionFeedback,
      nextReminder,
      notificationPermission,
      openReminderTarget,
      persistSettings,
      pushManagerSupported,
      requestNotificationPermission,
      sendTestNotification,
      settings,
      snoozeActiveReminder,
      swReady,
      timestampTriggerSupported
    ]
  );

  return <ReminderContext.Provider value={value}>{children}</ReminderContext.Provider>;
}

export function useReminders(): ReminderContextType {
  const context = useContext(ReminderContext);
  if (!context) {
    throw new Error('useReminders must be used within a ReminderProvider');
  }
  return context;
}
